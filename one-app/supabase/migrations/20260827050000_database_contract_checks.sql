begin;

create or replace function public.check_database_contracts()
returns jsonb
language sql
security definer
set search_path = public, cron, pg_temp
as $$
  select jsonb_build_object(
    'queue_functions',
      to_regprocedure('public.advance_queue_internal()') is not null
      and to_regprocedure('public.process_queue_timeouts()') is not null,
    'one_live_queue_entry',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'one_active_queue_entry_per_user'),
    'one_active_slot',
      exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'one_active_slot'),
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
      not has_function_privilege('anon', 'public.join_queue()', 'execute'),
    'authenticated_join_allowed',
      has_function_privilege('authenticated', 'public.join_queue()', 'execute'),
    'internal_advance_denied',
      not has_function_privilege('authenticated', 'public.advance_queue_internal()', 'execute'),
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
      )
  );
$$;

revoke all on function public.check_database_contracts() from public, anon, authenticated;
grant execute on function public.check_database_contracts() to service_role;

commit;