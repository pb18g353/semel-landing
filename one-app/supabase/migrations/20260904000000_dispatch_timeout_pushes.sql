begin;

create extension if not exists pg_net with schema extensions;

create or replace function public.dispatch_pending_pushes()
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  project_url text;
  publishable_key text;
  request_id bigint;
begin
  if not exists (
    select 1
    from public.push_outbox
    where sent_at is null
      and attempts < 6
      and next_attempt_at <= now()
      and (locked_at is null or locked_at < now() - interval '5 minutes')
  ) then
    return null;
  end if;

  select
    max(decrypted_secret) filter (where name = 'one_app_project_url'),
    max(decrypted_secret) filter (where name = 'one_app_publishable_key')
  into project_url, publishable_key
  from vault.decrypted_secrets
  where name in ('one_app_project_url', 'one_app_publishable_key');

  if project_url is null or publishable_key is null then
    raise warning 'Push dispatcher Vault configuration is incomplete';
    return null;
  end if;

  select net.http_post(
    url := rtrim(project_url, '/') || '/functions/v1/push-outbox-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', publishable_key,
      'Authorization', 'Bearer ' || publishable_key
    ),
    body := '{}'::jsonb
  ) into request_id;

  return request_id;
exception
  when others then
    raise warning 'Could not invoke push dispatcher: %', sqlerrm;
    return null;
end;
$$;

revoke all on function public.dispatch_pending_pushes() from public, anon, authenticated;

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
  perform public.dispatch_pending_pushes();
end;
$$;

revoke all on function public.process_queue_timeouts() from public, anon, authenticated;

alter function public.check_database_contracts() rename to check_database_contracts_before_timeout_dispatch;
revoke all on function public.check_database_contracts_before_timeout_dispatch() from public, anon, authenticated;
grant execute on function public.check_database_contracts_before_timeout_dispatch() to service_role;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, vault, pg_temp
as $$
  select public.check_database_contracts_before_timeout_dispatch() || jsonb_build_object(
    'timeout_push_dispatch',
      to_regprocedure('public.dispatch_pending_pushes()') is not null
      and exists (select 1 from pg_extension where extname = 'pg_net')
      and (
        select count(*) = 2
        from vault.secrets
        where name in ('one_app_project_url', 'one_app_publishable_key')
      )
      and not has_function_privilege('authenticated', 'public.dispatch_pending_pushes()', 'execute')
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;