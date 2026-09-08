begin;

create table if not exists public.locations (
  key text primary key,
  display_name text not null,
  kind text not null check (kind in ('region', 'event')),
  parent_key text references public.locations(key) on delete restrict,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (key ~ '^[a-z][a-z0-9_]*$'),
  check ((kind = 'region' and parent_key is null) or (kind = 'event' and parent_key is not null))
);

insert into public.locations (key, display_name, kind, parent_key, sort_order)
values
  ('bern', 'Bern', 'region', null, 10),
  ('zurich', 'Zürich', 'region', null, 20),
  ('gurtenfestival', 'Gurtenfestival', 'event', 'bern', 30),
  ('street_parade', 'Street Parade', 'event', 'zurich', 40)
on conflict (key) do update
set display_name = excluded.display_name,
    kind = excluded.kind,
    parent_key = excluded.parent_key,
    active = true,
    sort_order = excluded.sort_order;

alter table public.locations enable row level security;
drop policy if exists "Authenticated users can read locations" on public.locations;
create policy "Authenticated users can read locations"
  on public.locations for select to authenticated
  using (active);

alter table public.queue drop constraint if exists queue_region_supported;
alter table public.slots drop constraint if exists slots_region_supported;
alter table public.photos drop constraint if exists photos_region_supported;

alter table public.queue drop constraint if exists queue_region_location_fkey;
alter table public.queue add constraint queue_region_location_fkey
  foreign key (region) references public.locations(key) on update cascade on delete restrict;

alter table public.slots drop constraint if exists slots_region_location_fkey;
alter table public.slots add constraint slots_region_location_fkey
  foreign key (region) references public.locations(key) on update cascade on delete restrict;

alter table public.photos drop constraint if exists photos_region_location_fkey;
alter table public.photos add constraint photos_region_location_fkey
  foreign key (region) references public.locations(key) on update cascade on delete restrict;

create or replace function public.assert_active_location(p_location text)
returns void
language plpgsql
security definer
stable
set search_path = public, pg_temp
as $$
begin
  if not exists (
    select 1 from public.locations
    where key = p_location and active
  ) then
    raise exception 'Unsupported location' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.assert_active_location(text) from public, anon, authenticated;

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

create or replace function public.refresh_queue(p_region text)
returns public.queue
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_entry public.queue;
begin
  perform public.assert_active_location(p_region);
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

  perform public.assert_active_location(p_region);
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

create or replace function public.process_queue_timeouts()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_location text;
begin
  for current_location in
    select key from public.locations where active order by sort_order, key
  loop
    perform pg_advisory_xact_lock(hashtext('one-app-queue:' || current_location));

    with expired_slots as (
      update public.slots slots
      set status = 'expired', ended_at = now()
      where slots.region = current_location
        and slots.status = 'active'
        and slots.started_at + make_interval(secs => slots.timer_secs + slots.extended_secs) <= now()
      returning slots.queue_id
    )
    update public.queue queue_entry
    set status = 'expired'
    from expired_slots
    where queue_entry.id = expired_slots.queue_id
      and queue_entry.status = 'active';

    perform public.advance_queue_internal(current_location);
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

  perform public.assert_active_location(p_region);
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
revoke all on function public.redeem_purchase(text, text) from public, anon;
grant execute on function public.redeem_purchase(text, text) to authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_locations;
revoke all on function public.check_database_contracts_before_locations() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_locations() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_locations() || jsonb_build_object(
    'location_catalog',
      (select count(*) = 4 from public.locations where active)
      and exists (
        select 1 from public.locations
        where key = 'gurtenfestival' and kind = 'event' and parent_key = 'bern'
      )
      and exists (
        select 1 from public.locations
        where key = 'street_parade' and kind = 'event' and parent_key = 'zurich'
      )
      and not has_function_privilege('authenticated', 'public.assert_active_location(text)', 'execute')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;
