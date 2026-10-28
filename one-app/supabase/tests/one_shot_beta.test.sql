begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select pg_advisory_xact_lock(71024, 1);
do $$
begin
  if exists (select 1 from public.one_shot_entries where status in ('waiting', 'offered', 'active')) then
    raise exception 'Beta test requires an empty active queue';
  end if;
end;
$$;
create or replace function public.dispatch_pending_pushes()
returns bigint language sql security definer set search_path = '' as $$ select null::bigint; $$;
update public.one_shot_settings set launch_at = clock_timestamp() + interval '1 day',
  e2e_enabled = false, e2e_enabled_until = null, beta_enabled_until = null,
  test_trade_enabled = true where singleton;
insert into auth.users(id, phone, phone_confirmed_at, is_anonymous, raw_user_meta_data) values
  ('20000000-0000-0000-0000-000000000001', '15550000101', clock_timestamp(), false, '{}'),
  ('20000000-0000-0000-0000-000000000002', '15550000102', clock_timestamp(), false, '{}');
insert into auth.users(id, email, email_confirmed_at, is_anonymous, raw_user_meta_data) values
  ('20000000-0000-0000-0000-000000000003', 'beta-phonefree@example.invalid', clock_timestamp(), false, '{}'),
  ('20000000-0000-0000-0000-000000000004', 'beta-unconfirmed@example.invalid', null, false, '{}');
select no_plan();
select ok(not has_table_privilege('authenticated', 'public.one_shot_beta_testers', 'select')
  and not has_table_privilege('authenticated', 'public.one_shot_beta_testers', 'insert'),
  'client cannot read or enroll beta accounts');
select ok(not has_function_privilege('authenticated', 'public.test_trade_one_shot_position_internal(uuid)', 'execute'),
  'client cannot bypass the guarded simulated trade');
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'default prelaunch queue is closed');
select is(public.one_shot_test_trade_enabled(), false, 'no trade outside beta window');
select throws_ok('select public.test_trade_one_shot_position(gen_random_uuid())', '42501', null,
  'direct trade call is blocked outside beta window');
reset role;
update public.one_shot_settings set beta_enabled_until = clock_timestamp() + interval '30 minutes' where singleton;
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'window without enrolment is closed');
select is(public.one_shot_test_trade_enabled(), false, 'unlisted account cannot trade');
select throws_ok('select public.test_trade_one_shot_position(gen_random_uuid())', '42501', null,
  'direct trade call is blocked for unlisted accounts');
reset role;
insert into public.one_shot_beta_testers(user_id, expires_at) values
  ('20000000-0000-0000-0000-000000000001', clock_timestamp() + interval '30 minutes'),
  ('20000000-0000-0000-0000-000000000002', clock_timestamp() - interval '1 second');
update public.one_shot_beta_testers set is_fixture = true
  where user_id in ('20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000002');
insert into public.one_shot_beta_testers(user_id, expires_at) values
  ('20000000-0000-0000-0000-000000000003', clock_timestamp() + interval '30 days'),
  ('20000000-0000-0000-0000-000000000004', clock_timestamp() + interval '30 days');
set local role authenticated;
select is(public.one_shot_test_trade_enabled(), true, 'listed user can see bankless trade');
reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'expired tester cannot join');
select is(public.one_shot_test_trade_enabled(), false, 'expired tester cannot trade');
reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select lives_ok('select public.join_one_shot()', 'enrolled tester joins before launch');
select is(public.one_shot_state()->'entry'->>'status', 'active', 'enrolled tester gets active turn');
reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select is(public.one_shot_state()->'account'->>'eligible', 'true', 'email-confirmed tester is eligible without a phone');
select lives_ok('select public.join_one_shot()', 'phone-free tester can join the closed beta queue');
select is(public.one_shot_state()->'entry'->>'status', 'waiting', 'phone-free tester waits behind the active turn');
reset role;
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', '42501', null, 'unconfirmed email cannot use the phone exception');
reset role;
update public.one_shot_settings set beta_enabled_until = null where singleton;
select ok(not one_shot_private.beta_active(), 'closing window disables beta');
select is((select count(*) from public.one_shot_entries where status = 'active'), 1::bigint,
  'active turn is not cancelled by closing the admission window');
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', '42501', null, 'phone-free tester loses access after beta closes');
reset role;
update public.one_shot_settings set test_trade_enabled = false where singleton;
select throws_ok('select public.beta_reset_testers(array[''20000000-0000-0000-0000-000000000003''::uuid])',
  '42501', null, 'partial reset cannot leave another tester turn or trade behind');
select lives_ok('select public.beta_reset_testers(array[
  ''20000000-0000-0000-0000-000000000001''::uuid,
  ''20000000-0000-0000-0000-000000000002''::uuid,
  ''20000000-0000-0000-0000-000000000003''::uuid,
  ''20000000-0000-0000-0000-000000000004''::uuid])',
  'paused beta resets the entire test group');
select is((select count(*) from public.one_shot_entries where user_id in (
  '20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003')),
  0::bigint, 'reset removes only test queue entries');
select is((select count(*) from auth.users where id in (
  '20000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000003')),
  2::bigint, 'reset preserves tester Auth accounts');
update public.one_shot_settings set beta_enabled_until = clock_timestamp() + interval '30 minutes',
  test_trade_enabled = true where singleton;
insert into auth.users(id, email, email_confirmed_at, phone, phone_confirmed_at, is_anonymous, raw_user_meta_data)
  select ('90000000-0000-0000-0000-' || lpad(num::text, 12, '0'))::uuid,
    'beta-fixture-' || num || '@e2e.invalid', clock_timestamp(),
    '+417900010' || lpad(num::text, 2, '0'), clock_timestamp(), false, '{}'
    from generate_series(10, 29) as fixtures(num);
insert into public.one_shot_beta_testers(user_id, expires_at, is_fixture)
  select ('90000000-0000-0000-0000-' || lpad(num::text, 12, '0'))::uuid,
    clock_timestamp() + interval '15 minutes', true
    from generate_series(10, 29) as fixtures(num);
select lives_ok('select public.beta_seed_market(array(
    select (''90000000-0000-0000-0000-'' || lpad(num::text, 12, ''0''))::uuid
    from generate_series(10, 29) as fixtures(num)))',
  'market seed accepts twenty temporary fixtures');
select is((select count(*) from public.users
  where id::text like '90000000-0000-0000-0000-%'),
  20::bigint, 'market fixtures have legacy push recipients');
select set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select lives_ok('select public.one_shot_state()', 'fixture queue loads without push-outbox foreign-key failure');
reset role;
select * from finish();
rollback;