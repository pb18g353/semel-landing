begin;

alter table public.locations
  add column if not exists short_name text,
  add column if not exists starts_at timestamptz,
  add column if not exists ends_at timestamptz;

update public.locations
set short_name = case key
  when 'gurtenfestival' then 'Gurten'
  when 'street_parade' then 'Parade'
  else display_name
end
where short_name is null;

alter table public.locations alter column short_name set not null;
alter table public.locations drop constraint if exists locations_schedule_valid;
alter table public.locations add constraint locations_schedule_valid
  check (starts_at is null or ends_at is null or ends_at > starts_at);

create or replace function public.location_is_available(
  p_active boolean,
  p_starts_at timestamptz,
  p_ends_at timestamptz
)
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select p_active
    and (p_starts_at is null or p_starts_at <= now())
    and (p_ends_at is null or p_ends_at > now());
$$;

revoke all on function public.location_is_available(boolean, timestamptz, timestamptz) from public, anon, authenticated;

drop policy if exists "Authenticated users can read locations" on public.locations;
create policy "Authenticated users can read locations"
  on public.locations for select to authenticated
  using (
    active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  );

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
    where key = p_location
      and public.location_is_available(active, starts_at, ends_at)
  ) then
    raise exception 'Unsupported or inactive location' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.assert_active_location(text) from public, anon, authenticated;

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
    select key
    from public.locations
    where public.location_is_available(active, starts_at, ends_at)
    order by sort_order, key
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

revoke all on function public.process_queue_timeouts() from public, anon, authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_location_schedules;
revoke all on function public.check_database_contracts_before_location_schedules() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_location_schedules() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_location_schedules() || jsonb_build_object(
    'location_schedules',
      (select count(*) = 3
       from information_schema.columns
       where table_schema = 'public'
         and table_name = 'locations'
         and column_name in ('short_name', 'starts_at', 'ends_at'))
      and to_regprocedure('public.location_is_available(boolean,timestamp with time zone,timestamp with time zone)') is not null
      and not has_function_privilege(
        'authenticated',
        'public.location_is_available(boolean,timestamp with time zone,timestamp with time zone)',
        'execute'
      )
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;
