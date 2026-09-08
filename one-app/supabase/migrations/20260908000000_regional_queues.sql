begin;

alter table public.queue add column if not exists region text;
alter table public.slots add column if not exists region text;
alter table public.photos add column if not exists region text;

alter table public.queue drop constraint if exists queue_region_supported;
alter table public.queue add constraint queue_region_supported
  check (region is null or region in ('bern', 'zurich'));

alter table public.slots drop constraint if exists slots_region_supported;
alter table public.slots add constraint slots_region_supported
  check (region is null or region in ('bern', 'zurich'));

alter table public.photos drop constraint if exists photos_region_supported;
alter table public.photos add constraint photos_region_supported
  check (region is null or region in ('bern', 'zurich'));

update public.photos
set region = case
  when lower(coalesce(city, '')) = 'bern' then 'bern'
  when lower(coalesce(city, '')) in ('zürich', 'zurich') then 'zurich'
  else null
end
where region is null;

update public.slots slots
set region = photos.region
from public.photos photos
where photos.slot_id = slots.id
  and slots.region is null
  and photos.region is not null;

update public.queue queue_entry
set region = slots.region
from public.slots slots
where slots.queue_id = queue_entry.id
  and queue_entry.region is null
  and slots.region is not null;

update public.slots
set status = 'expired', ended_at = coalesce(ended_at, now())
where status = 'active' and region is null;

update public.queue
set status = 'expired'
where status in ('waiting', 'notified', 'active') and region is null;

alter table public.queue drop constraint if exists queue_live_region_required;
alter table public.queue add constraint queue_live_region_required
  check (region is not null or status not in ('waiting', 'notified', 'active'));

alter table public.slots drop constraint if exists slots_active_region_required;
alter table public.slots add constraint slots_active_region_required
  check (region is not null or status <> 'active');

drop index if exists public.one_active_slot;
drop index if exists public.queue_next_waiting;

create unique index one_active_slot
  on public.slots (region)
  where status = 'active';

create index queue_next_waiting
  on public.queue (region, position, created_at)
  where status = 'waiting';

create index if not exists queue_region_status
  on public.queue (region, status);

create index if not exists slots_region_status
  on public.slots (region, status);

create index if not exists photos_region_taken_at
  on public.photos (region, taken_at desc);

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
  photos.region
from public.photos photos;

revoke all on public.photo_feed from public, anon;
grant select on public.photo_feed to authenticated;

create or replace function public.advance_queue_internal(p_region text)
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_entry public.queue;
begin
  if p_region not in ('bern', 'zurich') then
    raise exception 'Unsupported region' using errcode = '22023';
  end if;

  update public.queue
  set status = 'expired'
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

  insert into public.push_outbox (user_id, title, body)
  values (
    next_entry.user_id,
    'Du bist dran!',
    'Oeffne die App und mach dein Foto in ' || case p_region when 'bern' then 'Bern' else 'Zuerich' end || '!'
  );

  return next_entry;
end;
$$;

create or replace function public.refresh_queue(p_region text)
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_entry public.queue;
begin
  if p_region not in ('bern', 'zurich') then
    raise exception 'Unsupported region' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || p_region));
  current_entry := public.advance_queue_internal(p_region);

  if current_entry.id is not null then
    return current_entry;
  end if;

  select * into current_entry
  from public.queue
  where region = p_region and status in ('notified', 'active')
  order by created_at
  limit 1;

  return current_entry;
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
  next_position integer;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_region not in ('bern', 'zurich') then
    raise exception 'Unsupported region' using errcode = '22023';
  end if;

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
      raise exception 'Leave the current regional queue before switching regions' using errcode = '55000';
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

  insert into public.queue (user_id, position, status, region)
  values (caller_id, next_position, 'waiting', p_region)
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

  if p_region not in ('bern', 'zurich') then
    raise exception 'Unsupported region' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || p_region));

  update public.queue
  set status = 'expired'
  where user_id = caller_id
    and region = p_region
    and status in ('waiting', 'notified');

  changed := found;
  perform public.advance_queue_internal(p_region);
  return changed;
end;
$$;

create or replace function public.activate_slot(p_queue_id uuid)
returns public.slots
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  entry public.queue;
  new_slot public.slots;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into entry from public.queue where id = p_queue_id;
  if entry.id is null or entry.region is null then
    raise exception 'Queue entry is not activatable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || entry.region));
  perform public.advance_queue_internal(entry.region);

  select * into entry
  from public.queue
  where id = p_queue_id
  for update;

  if entry.user_id is distinct from caller_id
     or entry.status <> 'notified'
     or entry.expires_at <= now() then
    raise exception 'Queue entry is not activatable' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.slots
    where region = entry.region and status = 'active'
  ) then
    raise exception 'A slot is already active in this region' using errcode = '23505';
  end if;

  insert into public.slots (
    user_id, queue_id, status, started_at, timer_secs, extended_secs, region
  ) values (
    caller_id, entry.id, 'active', now(), 60, 0, entry.region
  ) returning * into new_slot;

  update public.queue set status = 'active' where id = entry.id;
  return new_slot;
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

    insert into public.photos (
      slot_id, user_id, storage_url, city, country, latitude, longitude, taken_at, region
    ) values (
      current_slot.id,
      caller_id,
      p_storage_url,
      p_city,
      p_country,
      case when p_latitude is null then null else round(p_latitude::numeric, 2)::double precision end,
      case when p_longitude is null then null else round(p_longitude::numeric, 2)::double precision end,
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

create or replace function public.process_queue_timeouts()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_region text;
begin
  foreach current_region in array array['bern', 'zurich']
  loop
    perform pg_advisory_xact_lock(hashtext('one-app-queue:' || current_region));

    with expired_slots as (
      update public.slots slots
      set status = 'expired', ended_at = now()
      where slots.region = current_region
        and slots.status = 'active'
        and slots.started_at + make_interval(secs => slots.timer_secs + slots.extended_secs) <= now()
      returning slots.queue_id
    )
    update public.queue queue_entry
    set status = 'expired'
    from expired_slots
    where queue_entry.id = expired_slots.queue_id
      and queue_entry.status = 'active';

    perform public.advance_queue_internal(current_region);
  end loop;

  perform public.dispatch_pending_pushes();
end;
$$;

create or replace function public.redeem_purchase(p_type text, p_region text)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  caller_id uuid := auth.uid();
  credit public.purchases;
  entry public.queue;
  target_position integer;
  active_slot public.slots;
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_type not in ('skip_one', 'skip_top', 'extend') then
    raise exception 'Unsupported purchase type' using errcode = '22023';
  end if;

  if p_region not in ('bern', 'zurich') then
    raise exception 'Unsupported region' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtext('one-app-queue:' || p_region));

  select * into credit
  from public.purchases
  where user_id = caller_id and type = p_type and used_at is null
  order by created_at, id
  for update skip locked
  limit 1;

  if credit.id is null then
    raise exception 'No available purchase credit' using errcode = 'P0002';
  end if;

  if p_type in ('skip_one', 'skip_top') then
    select * into entry
    from public.queue
    where user_id = caller_id and region = p_region and status = 'waiting'
    order by created_at desc
    for update
    limit 1;

    if entry.id is null or entry.position <= 1 then
      raise exception 'A waiting queue position above 1 is required' using errcode = '55000';
    end if;

    target_position := case when p_type = 'skip_top' then 1 else entry.position - 1 end;

    update public.queue
    set position = position + 1
    where region = p_region
      and status = 'waiting'
      and id <> entry.id
      and position >= target_position
      and position < entry.position;

    update public.queue set position = target_position where id = entry.id;
  else
    select * into active_slot
    from public.slots
    where user_id = caller_id and region = p_region and status = 'active'
    for update;

    if active_slot.id is null then
      raise exception 'An active slot is required' using errcode = '55000';
    end if;

    update public.slots set extended_secs = extended_secs + 30 where id = active_slot.id;
  end if;

  update public.purchases set used_at = now() where id = credit.id;
  return p_type;
end;
$$;

revoke all on function public.advance_queue_internal(text) from public, anon, authenticated;
revoke all on function public.process_queue_timeouts() from public, anon, authenticated;

revoke all on function public.refresh_queue(text) from public, anon;
grant execute on function public.refresh_queue(text) to authenticated;
revoke all on function public.join_queue(text) from public, anon;
grant execute on function public.join_queue(text) to authenticated;
revoke all on function public.leave_queue(text) from public, anon;
grant execute on function public.leave_queue(text) to authenticated;
revoke all on function public.activate_slot(uuid) from public, anon;
grant execute on function public.activate_slot(uuid) to authenticated;
revoke all on function public.finish_slot(uuid, text, text, text, double precision, double precision) from public, anon;
grant execute on function public.finish_slot(uuid, text, text, text, double precision, double precision) to authenticated;
revoke all on function public.redeem_purchase(text, text) from public, anon;
grant execute on function public.redeem_purchase(text, text) to authenticated;

drop function if exists public.refresh_queue();
drop function if exists public.join_queue();
drop function if exists public.leave_queue();
drop function if exists public.advance_queue_internal();
drop function if exists public.redeem_purchase(text);

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select jsonb_build_object(
    'queue_functions',
      to_regprocedure('public.advance_queue_internal(text)') is not null
      and to_regprocedure('public.process_queue_timeouts()') is not null,
    'one_live_queue_entry',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'one_active_queue_entry_per_user'),
    'one_active_slot_per_region',
      exists (
        select 1 from pg_indexes
        where schemaname = 'public'
          and indexname = 'one_active_slot'
          and indexdef like '%(region)%'
      ),
    'timeout_cron',
      exists (select 1 from cron.job where jobname = 'one-app-process-queue-timeouts' and schedule = '10 seconds' and active),
    'sensitive_tables_rls',
      not exists (
        select 1
        from pg_class tables
        join pg_namespace schemas on schemas.oid = tables.relnamespace
        where schemas.nspname = 'public'
          and tables.relname = any(array['users', 'queue', 'slots', 'photos', 'push_tokens', 'push_outbox', 'photo_locations'])
          and not tables.relrowsecurity
      ),
    'anon_join_denied',
      not has_function_privilege('anon', 'public.join_queue(text)', 'execute'),
    'authenticated_join_allowed',
      has_function_privilege('authenticated', 'public.join_queue(text)', 'execute'),
    'internal_advance_denied',
      not has_function_privilege('authenticated', 'public.advance_queue_internal(text)', 'execute'),
    'push_tables_private',
      not exists (select 1 from pg_policies where schemaname = 'public' and tablename in ('push_tokens', 'push_outbox')),
    'one_photo_per_slot',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'one_photo_per_slot'),
    'photo_storage_trigger',
      exists (select 1 from pg_trigger where tgname = 'validate_photo_storage_object' and not tgisinternal),
    'storage_insert_policy',
      exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users upload to own photo folder'),
    'storage_update_policy',
      exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'Users update own photo files'),
    'photo_feed_security_invoker',
      exists (
        select 1
        from pg_class views
        join pg_namespace schemas on schemas.oid = views.relnamespace
        where schemas.nspname = 'public'
          and views.relname = 'photo_feed'
          and 'security_invoker=true' = any(views.reloptions)
      ),
    'purchase_event_id_unique',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'purchases_revenuecat_event_id'),
    'purchase_recording_private',
      not has_function_privilege('authenticated', 'public.record_revenuecat_purchase(text,uuid,text,numeric,text)', 'execute'),
    'purchase_redemption_authenticated',
      has_function_privilege('authenticated', 'public.redeem_purchase(text,text)', 'execute'),
    'timeout_push_dispatch',
      to_regprocedure('public.dispatch_pending_pushes()') is not null
      and exists (select 1 from pg_extension where extname = 'pg_net')
      and (
        select count(*) = 2
        from vault.secrets
        where name in ('one_app_project_url', 'one_app_publishable_key')
      )
      and not has_function_privilege('authenticated', 'public.dispatch_pending_pushes()', 'execute'),
    'regional_columns',
      (select count(*) = 3 from information_schema.columns where table_schema = 'public' and column_name = 'region' and table_name in ('queue', 'slots', 'photos')),
    'regional_queue_rpc_contract',
      to_regprocedure('public.refresh_queue(text)') is not null
      and to_regprocedure('public.join_queue(text)') is not null
      and to_regprocedure('public.leave_queue(text)') is not null
      and to_regprocedure('public.redeem_purchase(text,text)') is not null,
    'legacy_global_queue_rpcs_removed',
      to_regprocedure('public.refresh_queue()') is null
      and to_regprocedure('public.join_queue()') is null
      and to_regprocedure('public.leave_queue()') is null,
    'regional_photo_feed',
      exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'photo_feed' and column_name = 'region'
      )
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;
