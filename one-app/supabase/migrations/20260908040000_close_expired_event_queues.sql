begin;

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
      set status = 'expired'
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
    set status = 'expired'
    from expired_slots
    where queue_entry.id = expired_slots.queue_id
      and queue_entry.status = 'active';

    perform public.advance_queue_internal(location_record.key);
  end loop;

  perform public.dispatch_pending_pushes();
end;
$$;

revoke all on function public.process_queue_timeouts() from public, anon, authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_event_cleanup;
revoke all on function public.check_database_contracts_before_event_cleanup() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_event_cleanup() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_event_cleanup() || jsonb_build_object(
    'expired_event_cleanup',
      pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()')) like '%if not location_record.available%'
      and pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()')) like '%status in (''waiting'', ''notified'', ''active'')%'
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;
