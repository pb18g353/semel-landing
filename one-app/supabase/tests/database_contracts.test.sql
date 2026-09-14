begin;

select plan(46);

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
  not has_function_privilege('authenticated', 'public.join_queue(text)', 'execute'),
  'legacy regional joining is disabled after the global pivot'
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
      and policyname = 'One-shot immutable deadline-bound upload'
  ),
  'new storage inserts are deadline-bound to the active one-shot entry'
);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Users update own photo files'
  ),
  'legacy storage overwrites are disabled'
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
  not has_function_privilege('authenticated', 'public.redeem_purchase(text,text)', 'execute'),
  'legacy purchase credits cannot bypass global queue fairness'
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
    like '%one_shot_private.advance%'
    and pg_get_functiondef(to_regprocedure('public.process_queue_timeouts()'))
      not like '%location_record%',
  'cron advances only the new global queue and freezes legacy event history'
);

select ok(
  to_regclass('public.sponsor_campaigns') is not null
    and exists (
      select 1 from information_schema.columns
      where table_schema = 'public'
        and table_name = 'photos'
        and column_name = 'sponsor_campaign_id'
    ),
  'sponsor campaigns are linked to photos'
);

select ok(
  not has_function_privilege('anon', 'public.get_active_sponsor_campaign(text)', 'execute')
    and has_function_privilege('authenticated', 'public.get_active_sponsor_campaign(text)', 'execute'),
  'only authenticated users can read active sponsor campaigns'
);

select ok(
  pg_get_functiondef(to_regprocedure(
    'public.finish_slot(uuid,text,text,text,double precision,double precision)'
  )) like '%joined_campaign_id is not null%',
  'slot completion assigns active sponsor campaigns atomically'
);

select ok(
  to_regclass('public.sponsor_reward_redemptions') is not null
    and exists (
      select 1 from pg_constraint
      where conrelid = 'public.sponsor_reward_redemptions'::regclass
        and contype = 'u'
        and pg_get_constraintdef(oid) like '%campaign_id, user_id%'
    ),
  'sponsor rewards allow one claim per campaign and user'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.sponsor_reward_redemptions'::regclass)
    and has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'select')
    and not has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'insert'),
  'sponsor rewards use RLS without direct client inserts'
);

select ok(
  not has_function_privilege('anon', 'public.redeem_sponsor_reward(uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.redeem_sponsor_reward(uuid)', 'execute'),
  'only authenticated users can claim sponsor rewards'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'sponsor_campaigns'
      and column_name = 'partner_user_id'
  ),
  'sponsor campaigns support assigned partner accounts'
);

select ok(
  not has_function_privilege('anon', 'public.get_partner_campaign_dashboard()', 'execute')
    and has_function_privilege('authenticated', 'public.get_partner_campaign_dashboard()', 'execute'),
  'partner metrics require authentication'
);

select ok(
  not has_function_privilege('anon', 'public.confirm_sponsor_reward_claim(text)', 'execute')
    and has_function_privilege('authenticated', 'public.confirm_sponsor_reward_claim(text)', 'execute'),
  'partner reward confirmation requires authentication'
);

select ok(
  not has_table_privilege('authenticated', 'public.sponsor_campaigns', 'update')
    and not has_table_privilege('authenticated', 'public.sponsor_reward_redemptions', 'update'),
  'partner clients cannot bypass sponsor RPC validation'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'queue' and column_name = 'sponsor_campaign_id'
  )
    and pg_get_functiondef(to_regprocedure('public.join_queue(text)')) like '%active_campaign_id%',
  'queue joins freeze the active sponsor campaign'
);

select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'queue' and column_name = 'exit_reason'
  )
    and pg_get_functiondef(to_regprocedure('public.leave_queue(text)')) like '%user_left%'
    and not has_function_privilege('authenticated', 'public.leave_queue(text)', 'execute'),
  'historical sponsor exit reasons are preserved without live regional writes'
);

select ok(
  pg_get_functiondef(to_regprocedure(
    'public.finish_slot(uuid,text,text,text,double precision,double precision)'
  )) like '%joined_campaign_id%',
  'finished photos retain the campaign joined in the queue'
);

select ok(
  to_regclass('public.sponsor_operators') is not null
    and (select relrowsecurity from pg_class where oid = 'public.sponsor_operators'::regclass)
    and not has_table_privilege('authenticated', 'public.sponsor_operators', 'select')
    and not has_table_privilege('authenticated', 'public.sponsor_operators', 'insert'),
  'sponsor operator identities are private and server-managed'
);

select ok(
  exists (
    select 1 from pg_constraint
    where conrelid = 'public.sponsor_campaigns'::regclass
      and conname = 'sponsor_campaigns_no_published_overlap'
      and contype = 'x'
  ),
  'published sponsor campaigns cannot overlap in one location'
);

select ok(
  to_regclass('public.sponsor_booking_requests') is not null
    and (select relrowsecurity from pg_class where oid = 'public.sponsor_booking_requests'::regclass)
    and not has_table_privilege('authenticated', 'public.sponsor_booking_requests', 'select')
    and not has_table_privilege('authenticated', 'public.sponsor_booking_requests', 'insert'),
  'sponsor booking requests are private and server-managed'
);

select ok(
  not has_function_privilege('authenticated', 'public.calculate_sponsor_campaign_quote(timestamptz,timestamptz,timestamptz)', 'execute')
    and not has_function_privilege('authenticated', 'public.submit_sponsor_booking_request(uuid,uuid)', 'execute'),
  'sponsor quote calculation and submission are server-owned'
);

select is(
  public.calculate_sponsor_campaign_quote(now() + interval '61 days', now() + interval '61 days 10 minutes')->>'pricingVersion',
  'pilot-chf-v1',
  'sponsor quotes have an explicit pricing version'
);

select ok(
  (public.calculate_sponsor_campaign_quote(now() + interval '61 days', now() + interval '61 days 10 minutes')->>'totalPriceChf')::numeric
    < (public.calculate_sponsor_campaign_quote(now() + interval '12 hours', now() + interval '12 hours 10 minutes')->>'totalPriceChf')::numeric,
  'advance booking costs less than an urgent booking of equal duration'
);

select ok(
  not has_function_privilege('authenticated', 'public.review_sponsor_booking_request(uuid,uuid,text,text)', 'execute'),
  'sponsor booking review is restricted to the server'
);

select * from finish();

rollback;