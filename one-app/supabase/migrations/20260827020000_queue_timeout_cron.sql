begin;

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.process_queue_timeouts()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtext('one-app-queue'));

  with expired_slots as (
    update public.slots
    set status = 'expired',
        ended_at = now()
    where status = 'active'
      and started_at + make_interval(secs => timer_secs + extended_secs) <= now()
    returning queue_id
  )
  update public.queue queue_entry
  set status = 'expired'
  from expired_slots
  where queue_entry.id = expired_slots.queue_id
    and queue_entry.status = 'active';

  perform public.advance_queue_internal();
end;
$$;

revoke all on function public.process_queue_timeouts() from public, anon, authenticated;

do $$
declare
  existing_job_id bigint;
begin
  select jobid into existing_job_id
  from cron.job
  where jobname = 'one-app-process-queue-timeouts';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'one-app-process-queue-timeouts',
    '10 seconds',
    'select public.process_queue_timeouts()'
  );

  if not exists (
    select 1
    from cron.job
    where jobname = 'one-app-process-queue-timeouts'
      and schedule = '10 seconds'
      and active
  ) then
    raise exception 'Queue timeout cron job was not activated';
  end if;
end;
$$;

commit;