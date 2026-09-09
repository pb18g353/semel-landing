begin;

alter table public.queue
  add column sponsor_campaign_id uuid references public.sponsor_campaigns(id) on delete set null,
  add column exit_reason text check (
    exit_reason is null
    or exit_reason in ('completed', 'user_left', 'notification_timeout', 'slot_timeout', 'location_closed')
  );

create index queue_sponsor_campaign_created
  on public.queue (sponsor_campaign_id, created_at)
  where sponsor_campaign_id is not null;

create or replace function public.advance_queue_internal(p_region text)
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_entry public.queue;
  location_name text;
begin
  perform public.assert_active_location(p_region);

  update public.queue
  set status = 'expired', exit_reason = 'notification_timeout'
  where region = p_region
    and status = 'notified'
    and expires_at <= now();

  if exists (
       select 1 from public.slots
       where region = p_region and status = 'active'
     ) or exists (
       select 1 from public.queue
       where region = p_region and status = 'notified' and expires_at > now()
     ) then
    return null;
  end if;

  select * into next_entry
  from public.queue
  where region = p_region and status = 'waiting'
  order by position, created_at
  for update skip locked
  limit 1;

  if next_entry.id is null then
    return null;
  end if;

  update public.queue
  set status = 'notified',
      notified_at = now(),
      expires_at = now() + interval '2 minutes'
  where id = next_entry.id
  returning * into next_entry;

  select display_name into location_name
  from public.locations
  where key = p_region;

  insert into public.push_outbox (user_id, title, body)
  values (
    next_entry.user_id,
    'Du bist dran!',
    'Oeffne die App und mach dein Foto bei ' || location_name || '!'
  );

  return next_entry;
end;
$$;

create or replace function public.join_queue(p_region text)
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  entry public.queue;
  active_campaign_id uuid;
  next_position integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform public.assert_active_location(p_region);
  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || p_region));
  perform public.advance_queue_internal(p_region);

  select * into entry
  from public.queue
  where user_id = caller_id
    and status in ('waiting', 'notified', 'active')
  order by created_at desc
  limit 1;

  if entry.id is not null then
    if entry.region <> p_region then
      raise exception 'Leave the current location queue before switching locations' using errcode = '55000';
    end if;
    return entry;
  end if;

  with ranked_entries as (
    select
      id,
      row_number() over (order by position, created_at)::integer as compact_position
    from public.queue
    where region = p_region and status in ('waiting', 'notified', 'active')
  )
  update public.queue as queue_entry
  set position = ranked_entries.compact_position
  from ranked_entries
  where queue_entry.id = ranked_entries.id
    and queue_entry.position is distinct from ranked_entries.compact_position;

  select coalesce(max(position), 0) + 1 into next_position
  from public.queue
  where region = p_region and status in ('waiting', 'notified', 'active');

  select campaigns.id into active_campaign_id
  from public.sponsor_campaigns campaigns
  where campaigns.location_key = p_region
    and campaigns.status = 'published'
    and campaigns.starts_at <= now()
    and campaigns.ends_at > now()
    and (
      campaigns.participant_limit is null
      or (
        select count(distinct campaign_queue.user_id)
        from public.queue campaign_queue
        where campaign_queue.sponsor_campaign_id = campaigns.id
      ) < campaigns.participant_limit
    )
  order by campaigns.starts_at desc, campaigns.created_at desc
  limit 1;

  insert into public.queue (user_id, position, status, region, sponsor_campaign_id)
  values (caller_id, next_position, 'waiting', p_region, active_campaign_id)
  returning * into entry;

  perform public.advance_queue_internal(p_region);

  select * into entry from public.queue where id = entry.id;
  return entry;
end;
$$;

create or replace function public.leave_queue(p_region text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  changed boolean;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform public.assert_active_location(p_region);
  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || p_region));

  update public.queue
  set status = 'expired', exit_reason = 'user_left'
  where user_id = caller_id
    and region = p_region
    and status in ('waiting', 'notified');

  changed := found;
  perform public.advance_queue_internal(p_region);
  return changed;
end;
$$;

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
  joined_campaign_id uuid;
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

  select sponsor_campaign_id into joined_campaign_id
  from public.queue
  where id = current_slot.queue_id;

  if p_storage_url is not null then
    if position('/object/public/photos/' || caller_id::text || '/' in p_storage_url) = 0 then
      raise exception 'Photo URL does not belong to caller' using errcode = '42501';
    end if;

    insert into public.photos (
      slot_id, user_id, storage_url, city, country, latitude, longitude,
      sponsored, sponsor_campaign_id, taken_at, region
    ) values (
      current_slot.id,
      caller_id,
      p_storage_url,
      p_city,
      p_country,
      case when p_latitude is null then null else round(p_latitude::numeric, 2)::double precision end,
      case when p_longitude is null then null else round(p_longitude::numeric, 2)::double precision end,
      joined_campaign_id is not null,
      joined_campaign_id,
      now(),
      current_slot.region
    ) returning id into new_photo_id;

    if p_latitude is not null and p_longitude is not null then
      insert into public.photo_locations (photo_id, latitude, longitude)
      values (new_photo_id, p_latitude, p_longitude);
    end if;
  end if;

  update public.slots set status = 'completed', ended_at = now() where id = current_slot.id;
  update public.queue
  set status = 'completed', exit_reason = 'completed'
  where id = current_slot.queue_id;

  perform public.advance_queue_internal(current_slot.region);
  return true;
end;
$$;

create or replace function public.process_queue_timeouts()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  location_record record;
begin
  for location_record in
    select
      key,
      public.location_is_available(active, starts_at, ends_at) as available
    from public.locations
    order by sort_order, key
  loop
    perform pg_advisory_xact_lock(hashtext('one-app-queue:' || location_record.key));

    if not location_record.available then
      update public.slots
      set status = 'expired', ended_at = now()
      where region = location_record.key and status = 'active';

      update public.queue
      set status = 'expired', exit_reason = 'location_closed'
      where region = location_record.key
        and status in ('waiting', 'notified', 'active');
      continue;
    end if;

    with expired_slots as (
      update public.slots slots
      set status = 'expired', ended_at = now()
      where slots.region = location_record.key
        and slots.status = 'active'
        and slots.started_at + make_interval(secs => slots.timer_secs + slots.extended_secs) <= now()
      returning slots.queue_id
    )
    update public.queue queue_entry
    set status = 'expired', exit_reason = 'slot_timeout'
    from expired_slots
    where queue_entry.id = expired_slots.queue_id
      and queue_entry.status = 'active';

    perform public.advance_queue_internal(location_record.key);
  end loop;

  perform public.dispatch_pending_pushes();
end;
$$;

drop function public.get_partner_campaign_dashboard();
create function public.get_partner_campaign_dashboard()
returns table (
  campaign_id uuid,
  brand_name text,
  challenge_text text,
  location_key text,
  starts_at timestamptz,
  ends_at timestamptz,
  campaign_status text,
  queue_joins bigint,
  abandoned_joins bigint,
  participants bigint,
  completed_photos bigint,
  claimed_rewards bigint,
  redeemed_rewards bigint
)
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select
    campaigns.id,
    campaigns.brand_name,
    campaigns.challenge_text,
    campaigns.location_key,
    campaigns.starts_at,
    campaigns.ends_at,
    campaigns.status,
    count(distinct queue_entries.id),
    count(distinct queue_entries.id) filter (where queue_entries.status = 'expired'),
    count(distinct photos.user_id),
    count(distinct photos.id),
    count(distinct redemptions.id),
    count(distinct redemptions.id) filter (where redemptions.redeemed_at is not null)
  from public.sponsor_campaigns campaigns
  left join public.queue queue_entries on queue_entries.sponsor_campaign_id = campaigns.id
  left join public.photos photos on photos.sponsor_campaign_id = campaigns.id
  left join public.sponsor_reward_redemptions redemptions
    on redemptions.campaign_id = campaigns.id
  where auth.uid() is not null
    and campaigns.partner_user_id = auth.uid()
  group by campaigns.id
  order by campaigns.starts_at desc, campaigns.id;
$$;

revoke all on function public.advance_queue_internal(text) from public, anon, authenticated;
revoke all on function public.process_queue_timeouts() from public, anon, authenticated;
revoke all on function public.join_queue(text) from public, anon;
grant execute on function public.join_queue(text) to authenticated;
revoke all on function public.leave_queue(text) from public, anon;
grant execute on function public.leave_queue(text) to authenticated;
revoke all on function public.finish_slot(uuid, text, text, text, double precision, double precision)
  from public, anon;
grant execute on function public.finish_slot(uuid, text, text, text, double precision, double precision)
  to authenticated;
revoke all on function public.get_partner_campaign_dashboard() from public, anon;
grant execute on function public.get_partner_campaign_dashboard() to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_sponsor_conversion;
revoke all on function public.check_database_contracts_before_sponsor_conversion() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_sponsor_conversion() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_sponsor_conversion() || jsonb_build_object(
    'sponsor_queue_attribution',
      exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'queue' and column_name = 'sponsor_campaign_id'
      )
      and pg_get_functiondef(to_regprocedure('public.join_queue(text)')) like '%active_campaign_id%',
    'sponsor_queue_exit_reasons',
      exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'queue' and column_name = 'exit_reason'
      )
      and pg_get_functiondef(to_regprocedure('public.leave_queue(text)')) like '%user_left%'
      and pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()')) like '%slot_timeout%',
    'sponsor_finish_uses_joined_campaign',
      pg_get_functiondef(to_regprocedure(
        'public.finish_slot(uuid,text,text,text,double precision,double precision)'
      )) like '%joined_campaign_id%',
    'sponsor_finish_slot_assignment',
      pg_get_functiondef(to_regprocedure(
        'public.finish_slot(uuid,text,text,text,double precision,double precision)'
      )) like '%joined_campaign_id is not null%'
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;