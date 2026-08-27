begin;

do $$
declare
  existing_job_id bigint;
begin
  select jobid into existing_job_id
  from cron.job
  where jobname = 'one-app-clean-cron-history';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'one-app-clean-cron-history',
    '15 3 * * *',
    $command$delete from cron.job_run_details where end_time < now() - interval '24 hours'$command$
  );
end;
$$;

commit;