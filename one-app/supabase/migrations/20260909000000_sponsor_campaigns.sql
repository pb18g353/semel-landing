begin;

create table public.sponsor_campaigns (
  id uuid primary key default gen_random_uuid(),
  location_key text not null references public.locations(key) on update cascade on delete restrict,
  brand_name text not null check (length(trim(brand_name)) between 1 and 80),
  challenge_text text not null check (length(trim(challenge_text)) between 1 and 240),
  reward_text text check (reward_text is null or length(trim(reward_text)) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  participant_limit integer check (participant_limit is null or participant_limit > 0),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);

create index sponsor_campaigns_active_window
  on public.sponsor_campaigns (location_key, starts_at, ends_at)
  where status = 'published';

alter table public.photos
  add column sponsor_campaign_id uuid
  references public.sponsor_campaigns(id) on delete set null;

create index photos_sponsor_campaign
  on public.photos (sponsor_campaign_id)
  where sponsor_campaign_id is not null;

alter table public.sponsor_campaigns enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'sponsor_campaigns'
  ) then
    alter publication supabase_realtime add table public.sponsor_campaigns;
  end if;
end;
$$;

create policy "Authenticated users can read published sponsor campaigns"
  on public.sponsor_campaigns for select to authenticated
  using (status in ('published', 'completed'));

create or replace function public.get_active_sponsor_campaign(p_location text)
returns setof public.sponsor_campaigns
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform public.assert_active_location(p_location);

  return query
  select campaigns.*
  from public.sponsor_campaigns campaigns
  where campaigns.location_key = p_location
    and campaigns.status = 'published'
    and campaigns.starts_at <= now()
    and campaigns.ends_at > now()
    and (
      campaigns.participant_limit is null
      or (
        select count(*)
        from public.photos photos
        where photos.sponsor_campaign_id = campaigns.id
      ) < campaigns.participant_limit
    )
  order by campaigns.starts_at desc, campaigns.created_at desc
  limit 1;
end;
$$;

revoke all on function public.get_active_sponsor_campaign(text) from public, anon;
grant execute on function public.get_active_sponsor_campaign(text) to authenticated;

create or replace function public.finish_slot(
  p_slot_id uuid,
  p_storage_url text default null,
  p_city text default null,
  p_country text default null,
  p_latitude double precision default null,
  p_longitude double precision default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  current_slot public.slots;
  active_campaign_id uuid;
  new_photo_id uuid;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into current_slot from public.slots where id = p_slot_id;
  if current_slot.id is null or current_slot.region is null then
    raise exception 'Slot does not belong to a supported region' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || current_slot.region));

  select * into current_slot
  from public.slots
  where id = p_slot_id
  for update;

  if current_slot.user_id is distinct from caller_id then
    raise exception 'Slot does not belong to caller' using errcode = '42501';
  end if;

  if current_slot.status <> 'active' then
    return false;
  end if;

  if p_storage_url is not null then
    if position('/object/public/photos/' || caller_id::text || '/' in p_storage_url) = 0 then
      raise exception 'Photo URL does not belong to caller' using errcode = '42501';
    end if;

    select campaigns.id into active_campaign_id
    from public.sponsor_campaigns campaigns
    where campaigns.location_key = current_slot.region
      and campaigns.status = 'published'
      and campaigns.starts_at <= now()
      and campaigns.ends_at > now()
      and (
        campaigns.participant_limit is null
        or (
          select count(*)
          from public.photos campaign_photos
          where campaign_photos.sponsor_campaign_id = campaigns.id
        ) < campaigns.participant_limit
      )
    order by campaigns.starts_at desc, campaigns.created_at desc
    limit 1;

    insert into public.photos (
      slot_id,
      user_id,
      storage_url,
      city,
      country,
      latitude,
      longitude,
      sponsored,
      sponsor_campaign_id,
      taken_at,
      region
    ) values (
      current_slot.id,
      caller_id,
      p_storage_url,
      p_city,
      p_country,
      case when p_latitude is null then null else round(p_latitude::numeric, 2)::double precision end,
      case when p_longitude is null then null else round(p_longitude::numeric, 2)::double precision end,
      active_campaign_id is not null,
      active_campaign_id,
      now(),
      current_slot.region
    ) returning id into new_photo_id;

    if p_latitude is not null and p_longitude is not null then
      insert into public.photo_locations (photo_id, latitude, longitude)
      values (new_photo_id, p_latitude, p_longitude);
    end if;
  end if;

  update public.slots set status = 'completed', ended_at = now() where id = current_slot.id;
  update public.queue set status = 'completed' where id = current_slot.queue_id;

  perform public.advance_queue_internal(current_slot.region);
  return true;
end;
$$;

revoke all on function public.finish_slot(uuid, text, text, text, double precision, double precision)
  from public, anon;
grant execute on function public.finish_slot(uuid, text, text, text, double precision, double precision)
  to authenticated;

create or replace view public.photo_feed
with (security_invoker = true)
as
select
  photos.id,
  photos.slot_id,
  photos.user_id,
  photos.storage_url,
  photos.city,
  photos.country,
  photos.latitude,
  photos.longitude,
  photos.view_count,
  photos.sponsored,
  photos.taken_at,
  photos.username,
  photos.region,
  photos.sponsor_campaign_id,
  campaigns.brand_name as sponsor_brand_name,
  campaigns.challenge_text as sponsor_challenge_text,
  campaigns.reward_text as sponsor_reward_text
from public.photos photos
left join public.sponsor_campaigns campaigns on campaigns.id = photos.sponsor_campaign_id;

revoke all on public.photo_feed from public, anon;
grant select on public.photo_feed to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_campaigns;
revoke all on function public.check_database_contracts_before_sponsor_campaigns() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_campaigns() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_campaigns() || jsonb_build_object(
    'sponsor_campaign_schema',
      to_regclass('public.sponsor_campaigns') is not null
      and exists (
        select 1 from information_schema.columns
        where table_schema = 'public'
          and table_name = 'photos'
          and column_name = 'sponsor_campaign_id'
      ),
    'sponsor_campaign_rpc_protected',
      not has_function_privilege('anon', 'public.get_active_sponsor_campaign(text)', 'execute')
      and has_function_privilege('authenticated', 'public.get_active_sponsor_campaign(text)', 'execute'),
    'sponsor_finish_slot_assignment',
      pg_get_functiondef(to_regprocedure(
        'public.finish_slot(uuid,text,text,text,double precision,double precision)'
      )) like '%active_campaign_id is not null%'
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;