begin;

select plan(26);

select ok(
  to_regprocedure('public.advance_queue_internal(text)') is not null
    and to_regprocedure('public.process_queue_timeouts()') is not null,
  'queue transition functions exist'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'one_active_queue_entry_per_user'
      and indexdef like '%WHERE (status = ANY%'
  ),
  'users can have only one live queue entry'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'one_active_slot'
      and indexdef like '%(region)%'
  ),
  'each region can have only one active slot'
);

select ok(
  exists (
    select 1 from cron.job
    where jobname = 'one-app-process-queue-timeouts'
      and schedule = '10 seconds'
      and active
  ),
  'queue timeout cron runs every ten seconds'
);

select ok(
  to_regprocedure('public.dispatch_pending_pushes()') is not null
    and exists (select 1 from pg_extension where extname = 'pg_net')
    and pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()')) like '%dispatch_pending_pushes%'
    and not has_function_privilege('authenticated', 'public.dispatch_pending_pushes()', 'execute'),
  'queue timeouts can dispatch pushes without client access'
);

select ok(
  not exists (
    select 1
    from pg_class tables
    join pg_namespace schemas on schemas.oid = tables.relnamespace
    where schemas.nspname = 'public'
      and tables.relname = any(array[
        'users', 'queue', 'slots', 'photos', 'push_tokens', 'push_outbox', 'photo_locations'
      ])
      and not tables.relrowsecurity
  ),
  'all sensitive public tables have RLS enabled'
);

select ok(
  not has_function_privilege('anon', 'public.join_queue(text)', 'execute'),
  'anon cannot execute join_queue'
);

select ok(
  has_function_privilege('authenticated', 'public.join_queue(text)', 'execute'),
  'authenticated users can execute join_queue'
);

select ok(
  not has_function_privilege('authenticated', 'public.advance_queue_internal(text)', 'execute'),
  'clients cannot execute internal queue advancement'
);

select ok(
  (select count(*) = 3 from pg_policies where schemaname = 'public' and tablename = 'users'),
  'users table exposes only the three own-profile policies'
);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename in ('push_tokens', 'push_outbox')
  ),
  'push tokens and outbox have no client policies'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public'
      and indexname = 'one_photo_per_slot'
      and indexdef like 'CREATE UNIQUE INDEX%'
  ),
  'each slot can have at most one photo'
);

select ok(
  exists (
    select 1
    from pg_trigger
    where tgname = 'validate_photo_storage_object' and not tgisinternal
  ),
  'photo storage integrity trigger is active'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users upload to own photo folder'
  ),
  'storage inserts are restricted to the user folder'
);

select ok(
  exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users update own photo files'
  ),
  'idempotent storage updates are restricted to the user folder'
);

select ok(
  exists (
    select 1
    from pg_class views
    join pg_namespace schemas on schemas.oid = views.relnamespace
    where schemas.nspname = 'public'
      and views.relname = 'photo_feed'
      and 'security_invoker=true' = any(views.reloptions)
  ),
  'photo feed uses caller RLS through security invoker'
);

select ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'purchases_revenuecat_event_id'
  ),
  'RevenueCat event ids are idempotent'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.record_revenuecat_purchase(text,uuid,text,numeric,text)',
    'execute'
  ),
  'clients cannot record RevenueCat purchases'
);

select ok(
  has_function_privilege('authenticated', 'public.redeem_purchase(text,text)', 'execute'),
  'authenticated users can redeem their server-confirmed credits'
);

select ok(
  (select count(*) = 3
   from information_schema.columns
   where table_schema = 'public'
     and table_name in ('queue', 'slots', 'photos')
     and column_name = 'region'),
  'queue, slots, and photos carry their region'
);

select ok(
  to_regprocedure('public.refresh_queue(text)') is not null
    and to_regprocedure('public.join_queue(text)') is not null
    and to_regprocedure('public.leave_queue(text)') is not null,
  'public queue RPCs require a region'
);

select ok(
  to_regprocedure('public.refresh_queue()') is null
    and to_regprocedure('public.join_queue()') is null
    and to_regprocedure('public.leave_queue()') is null,
  'legacy global queue RPCs are removed'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'photo_feed'
      and column_name = 'region'
  ),
  'photo feed exposes the server-assigned region'
);

select ok(
  (select count(*) = 4 from public.locations where active)
    and exists (
      select 1 from public.locations
      where key = 'gurtenfestival' and kind = 'event' and parent_key = 'bern'
    )
    and exists (
      select 1 from public.locations
      where key = 'street_parade' and kind = 'event' and parent_key = 'zurich'
    )
    and not has_function_privilege('authenticated', 'public.assert_active_location(text)', 'execute'),
  'active location catalog contains both regions and their events'
);

select ok(
  (select count(*) = 3
   from information_schema.columns
   where table_schema = 'public'
     and table_name = 'locations'
     and column_name in ('short_name', 'starts_at', 'ends_at'))
    and to_regprocedure(
      'public.location_is_available(boolean,timestamp with time zone,timestamp with time zone)'
    ) is not null
    and not has_function_privilege(
      'authenticated',
      'public.location_is_available(boolean,timestamp with time zone,timestamp with time zone)',
      'execute'
    ),
  'locations support private server-validated availability windows'
);

select ok(
  pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()'))
    like '%if not location_record.available%'
    and pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()'))
      like '%status in (''waiting'', ''notified'', ''active'')%',
  'expired events close their active slots and live queue entries'
);

select * from finish();

rollback;