begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select pg_advisory_xact_lock(71024, 1);
update public.one_shot_settings set launch_at = clock_timestamp() where singleton;
do $$
begin
  if exists (select 1 from public.one_shot_entries)
    or exists (select 1 from storage.objects where bucket_id = 'one-shot-photos') then
    raise exception 'One-shot tests require an empty global queue, history and photo bucket';
  end if;
end;
$$;
create or replace function public.dispatch_pending_pushes()
returns bigint language sql security definer set search_path = '' as $$ select null::bigint; $$;
select no_plan();

select ok(
  (select bool_and(value::boolean) from jsonb_each_text(public.check_one_shot_database_contracts())),
  'all global one-shot database contracts hold'
);
select ok(not has_function_privilege('anon', 'public.join_one_shot()', 'execute'), 'anonymous role cannot join');
select ok(not has_function_privilege('anon', 'public.resolve_one_shot_image(text,uuid)', 'execute'), 'anonymous clients cannot call privileged image resolver');
select ok(not has_function_privilege('authenticated', 'public.resolve_one_shot_image(text,uuid)', 'execute'), 'authenticated clients cannot forge image owner identity');
select ok(has_function_privilege('service_role', 'public.resolve_one_shot_image(text,uuid)', 'execute'), 'only server can resolve image authorization');
select ok(not has_table_privilege('authenticated', 'public.one_shot_brand_assets', 'select'), 'clients cannot read Brand asset rows directly');
select ok(not has_function_privilege('anon', 'public.resolve_one_shot_brand_media(text,uuid)', 'execute'), 'anonymous clients cannot call privileged Brand media resolver');
select ok(not has_function_privilege('authenticated', 'public.resolve_one_shot_brand_media(text,uuid)', 'execute'), 'authenticated clients cannot forge Brand media authorization');
select ok(has_function_privilege('service_role', 'public.resolve_one_shot_brand_media(text,uuid)', 'execute'), 'only server can resolve Brand media authorization');
select ok(has_function_privilege('service_role', 'public.e2e_activate_brand_slot(uuid,uuid[])', 'execute')
  and has_function_privilege('service_role', 'public.e2e_mark_brand_slot(uuid,uuid[])', 'execute')
  and has_function_privilege('service_role', 'public.e2e_finish_brand_slot(uuid,uuid[])', 'execute'),
  'server-only E2E Brand helpers are granted');
select ok(not has_function_privilege('authenticated', 'public.e2e_activate_brand_slot(uuid,uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.e2e_mark_brand_slot(uuid,uuid[])', 'execute')
  and not has_function_privilege('authenticated', 'public.e2e_finish_brand_slot(uuid,uuid[])', 'execute'),
  'clients cannot call E2E Brand helpers');
select ok(exists (select 1 from storage.buckets where id = 'one-shot-brand-media' and not public
  and file_size_limit = 52428800 and allowed_mime_types = array['image/jpeg', 'video/mp4']), 'Brand media bucket is private and bounded');
select ok(not has_function_privilege('authenticated', 'public.fulfill_one_shot_trade(uuid)', 'execute'), 'clients cannot fulfill a trade');
select ok(not has_function_privilege('service_role', 'one_shot_private.swap_positions(uuid)', 'execute'), 'service callers cannot bypass the payment gate');
select ok(not has_table_privilege('authenticated', 'public.one_shot_accounts', 'update'), 'clients cannot reset consumed/sold flags');
select ok(not has_table_privilege('authenticated', 'public.one_shot_entries', 'update'), 'clients cannot edit tickets or deadlines');
select ok(not has_table_privilege('authenticated', 'public.one_shot_photos', 'update'), 'clients cannot edit engagement counters');
select ok(not has_table_privilege('authenticated', 'public.one_shot_business_approvals', 'insert'), 'business approval cannot be self-assigned');
select throws_ok('update public.one_shot_payment_gate set enabled = true', '23514', null, 'this release cannot enable payments via configuration');

insert into auth.users(id, phone, phone_confirmed_at, email, email_confirmed_at, is_anonymous, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000001', '15550000001', now(), null, null, false, '{}'),
  ('10000000-0000-0000-0000-000000000002', '15550000002', now(), null, null, false, '{}'),
  ('10000000-0000-0000-0000-000000000003', '15550000003', now(), null, null, false, '{}'),
  ('10000000-0000-0000-0000-000000000004', null, null, 'business@example.invalid', now(), false, '{"kind":"business","approved":true}'),
  ('10000000-0000-0000-0000-000000000005', null, null, null, null, true, '{}'),
  ('10000000-0000-0000-0000-000000000006', '15550000006', null, null, null, false, '{}');

update public.one_shot_settings set launch_at = clock_timestamp() + interval '1 day',
  e2e_enabled = false, e2e_enabled_until = null where singleton;
select ok(not has_table_privilege('authenticated', 'public.one_shot_beta_testers', 'select')
  and not has_table_privilege('authenticated', 'public.one_shot_beta_testers', 'insert'),
  'clients cannot inspect or edit the beta enrolment');
select ok(not has_function_privilege('authenticated', 'public.test_trade_one_shot_position_internal(uuid)', 'execute'),
  'clients cannot call the unguarded simulated trade');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'prelaunch join is closed by default');
reset role;
update public.one_shot_settings set beta_enabled_until = clock_timestamp() + interval '1 hour',
  test_trade_enabled = true where singleton;
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'window alone cannot admit a user');
select is(public.one_shot_test_trade_enabled(), false, 'unlisted buyer cannot see simulated trading');
reset role;
insert into public.one_shot_beta_testers(user_id, expires_at) values
  ('10000000-0000-0000-0000-000000000001', clock_timestamp() + interval '1 hour'),
  ('10000000-0000-0000-0000-000000000002', clock_timestamp() - interval '1 second');
set local role authenticated;
select is(public.one_shot_test_trade_enabled(), true, 'enrolled buyer sees simulated trading');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', 'P0001', null, 'expired enrolment cannot join');
select is(public.one_shot_test_trade_enabled(), false, 'expired enrolment cannot see simulated trading');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000005', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', '42501', null, 'anonymous auth sessions cannot join');
select throws_ok('select public.engage_one_shot_photo(gen_random_uuid(), ''vote'')', '42501', null, 'anonymous sessions cannot vote');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000006', true);
set local role authenticated;
select throws_ok('select public.join_one_shot()', '42501', null, 'an unconfirmed phone cannot join');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select is(public.one_shot_state()->'account'->>'eligible', 'false', 'email and user metadata do not confer company eligibility');
select throws_ok('select public.join_one_shot()', '42501', null, 'unapproved company login cannot join');
select throws_ok('select public.join_queue(''bern'')', '42501', null, 'old regional RPC is actually denied');
select throws_ok('select public.redeem_purchase(''skip_top'', ''bern'')', '42501', null, 'old purchased skip is actually denied');
reset role;

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select lives_ok('select public.join_one_shot()', 'verified private user joins');
select is(public.one_shot_state()->'entry'->>'status', 'active', 'empty queue starts sixty seconds immediately without acceptance');
select is(public.one_shot_state()->'account'->>'consumed', 'true', 'automatic activation consumes the lifetime shot');
select lives_ok('select public.join_one_shot()', 'join retries do not create extra entries');
select throws_ok('select public.list_one_shot_position()', 'P0001', null, 'an active turn cannot be listed');
reset role;
update public.one_shot_settings set launch_at = clock_timestamp(), beta_enabled_until = null,
  test_trade_enabled = false where singleton;
select ok(not one_shot_private.beta_active(), 'expired beta window closes prelaunch handoff');
select is((select count(*) from public.one_shot_entries), 1::bigint, 'join retry retains exactly one entry');
select ok(exists(select 1 from public.push_outbox where user_id = '10000000-0000-0000-0000-000000000001' and expires_at > clock_timestamp()), 'notification uses the existing expiring outbox');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
set local role authenticated;
select lives_ok('select public.join_one_shot()', 'second user joins the same queue');
select is(public.one_shot_state()->'entry'->>'position', '1', 'first waiting position is shown');
select lives_ok('select public.list_one_shot_position()', 'waiting position can be listed without a payment');
select lives_ok('select public.list_one_shot_position()', 'listing is idempotent');
reset role;
select is((select count(*) from one_shot_private.prewarnings), 1::bigint, 'first waiting user gets one prewarning during the active turn');
select ok((select consumed_at is null from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000002'), 'prewarning does not consume the waiting shot');
select ok((select outbox.expires_at = predecessor.deadline
  from one_shot_private.prewarnings warning
  join public.push_outbox outbox on outbox.id = warning.outbox_id
  join public.one_shot_entries predecessor on predecessor.id = warning.predecessor_id), 'prewarning expires with its predecessor');
select public.process_queue_timeouts();
select public.process_queue_timeouts();
select is((select count(*) from one_shot_private.prewarnings), 1::bigint, 'repeated cron and status calls do not repeat the prewarning');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select lives_ok('select public.join_one_shot()', 'third user joins the same queue');
select is(public.one_shot_state()->'entry'->>'position', '2', 'second waiting position is shown');
select lives_ok('select public.leave_one_shot()', 'waiting cancellation is permitted');
select is(public.one_shot_state()->'account'->>'consumed', 'false', 'leaving while waiting preserves the shot');
select lives_ok('select public.join_one_shot()', 'waiting private user can rejoin');
select lives_ok('select public.list_one_shot_position()', 'buyer may have a preexisting listing');
reset role;
select is((select count(*) from public.one_shot_listings where status = 'open'), 2::bigint, 'no duplicate open listings');
select ok(not (public.one_shot_market()::text like '%1555000%'), 'market responses contain no phone numbers');

insert into public.one_shot_trade_authorizations(
  id, listing_id, buyer_id, buyer_entry_id, seller_ticket, buyer_ticket, provider_reference, verified_at
)
select '20000000-0000-0000-0000-000000000001', l.id, b.user_id, b.id, s.ticket, b.ticket, 'local-pgtap-fixture-only', now()
from public.one_shot_listings l join public.one_shot_entries s on s.id = l.entry_id
cross join public.one_shot_entries b
where l.seller_id = '10000000-0000-0000-0000-000000000002' and l.status = 'open'
  and b.user_id = '10000000-0000-0000-0000-000000000003' and b.status = 'waiting';
set local role service_role;
select throws_ok('select public.fulfill_one_shot_trade(''20000000-0000-0000-0000-000000000001'')', '42501', null, 'even privileged fulfillment remains disabled without payment integration');
reset role;
select is((select count(*) from public.one_shot_trade_authorizations where fulfilled_at is not null), 0::bigint, 'disabled fulfillment creates no successful trade');
-- Test the isolated invariant as the migration owner, not as an application/payment caller.
select lives_ok('select one_shot_private.swap_positions(''20000000-0000-0000-0000-000000000001'')', 'internal foundation swaps existing waiting tickets atomically');
select lives_ok('select one_shot_private.swap_positions(''20000000-0000-0000-0000-000000000001'')', 'internal fulfillment retry is idempotent');
select is((select count(*) from public.one_shot_entries where status = 'waiting'), 2::bigint, 'swap creates no extra waiting entry or shot');
select is((select count(*) from public.one_shot_entries), 4::bigint, 'swap does not insert new queue records');
select ok((select sold_at is not null from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000002'), 'seller lifetime sale is consumed');
select ok((select sold_at is null from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000003'), 'buying does not consume a sale');
select ok((select bought_at is not null from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000003'), 'successful buying is persisted');
select ok(not exists(select 1 from public.one_shot_listings where status = 'open'), 'both changed positions invalidate outstanding listings');
select is((select count(*) from one_shot_private.prewarnings), 2::bigint, 'ticket swap warns the new next user');
select ok(not exists (
  select 1 from one_shot_private.prewarnings warning join public.push_outbox outbox on outbox.id = warning.outbox_id
  where outbox.user_id = '10000000-0000-0000-0000-000000000002' and outbox.expires_at > clock_timestamp()
), 'obsolete prewarning expires when the next position changes');
set local role authenticated;
select is(public.one_shot_state()->'entry'->>'position', '1', 'buyer holds the seller original position');
select is(public.one_shot_state()->'account'->>'bought', 'true', 'buyer state exposes the persistent buy lock');
select throws_ok('select public.list_one_shot_position()', '42501', null, 'a successful buyer cannot sell later');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
set local role authenticated;
select is(public.one_shot_state()->'entry'->>'position', '2', 'seller holds the buyer original position');
select throws_ok('select public.list_one_shot_position()', '42501', null, 'a seller cannot sell a second time');
reset role;

update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select lives_ok('select public.process_queue_timeouts()', 'cron advances without a connected client');
select is((select status from public.one_shot_entries where user_id = '10000000-0000-0000-0000-000000000001'), 'expired', 'missed notification expires');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select is(public.one_shot_state()->'account'->>'consumed', 'false', 'missed active turn restores the private lifetime claim');
select lives_ok('select public.join_one_shot()', 'private user may rejoin at the back after missing a turn');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select is(public.one_shot_state()->'entry'->>'status', 'active', 'timeout activates the next user without acceptance');
select set_config('one_shot_test.original_deadline', public.one_shot_state()->'entry'->>'deadline', true);
select lives_ok('select public.accept_one_shot()', 'legacy acceptance is harmless for an already active turn');
select lives_ok('select public.accept_one_shot()', 'accept retry cannot extend the timer');
select is(public.one_shot_state()->'entry'->>'deadline', current_setting('one_shot_test.original_deadline'), 'legacy acceptance never changes the deadline');
reset role;
select ok((select deadline <= clock_timestamp() + interval '60 seconds' and deadline > clock_timestamp() + interval '55 seconds'
  from public.one_shot_entries where status = 'active'), 'capture/upload deadline is 60 server seconds');
select throws_ok($sql$insert into public.one_shot_entries(user_id, status, offered_until)
  values ('10000000-0000-0000-0000-000000000001', 'offered', now() + interval '1 minute')$sql$,
  '23505', null, 'database uniqueness forbids overlapping offered/active turns');
set local role authenticated;
select is(public.one_shot_can_upload('wrong/file.jpg'), false, 'upload path must match user and active entry');
select throws_ok($sql$insert into storage.objects(bucket_id, name) values ('photos', auth.uid()::text || '/legacy.jpg')$sql$,
  '42501', null, 'legacy bucket no longer accepts uploads');
select lives_ok($sql$insert into storage.objects(bucket_id, name)
  values ('one-shot-photos', auth.uid()::text || '/' || (public.one_shot_state()->'entry'->>'id') || '.jpg') returning id$sql$,
  'valid immutable storage insert requires the active deadline');
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 1::bigint, 'active owner can read their draft for Storage INSERT RETURNING');
with changed as (update storage.objects set metadata = '{"changed":true}' where bucket_id = 'one-shot-photos' returning id)
select is(count(*), 0::bigint, 'client cannot overwrite an uploaded object') from changed;
select set_config('storage.allow_delete_query', 'true', true);
with changed as (delete from storage.objects where bucket_id = 'one-shot-photos' returning id)
select is(count(*), 0::bigint, 'client cannot delete an uploaded object') from changed;
reset role;
select ok(public.resolve_one_shot_image(
  (select name from storage.objects where bucket_id = 'one-shot-photos'),
  '10000000-0000-0000-0000-000000000003') is not null, 'server can sign own active uploaded draft');
select is(public.resolve_one_shot_image(
  (select name from storage.objects where bucket_id = 'one-shot-photos')), null::jsonb, 'anonymous draft signing is denied');
select is(public.resolve_one_shot_image(
  (select name from storage.objects where bucket_id = 'one-shot-photos'),
  '10000000-0000-0000-0000-000000000001'), null::jsonb, 'foreign owner draft signing is denied');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 0::bigint, 'other users cannot read unpublished drafts');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select lives_ok($sql$select public.publish_one_shot((public.one_shot_state()->'entry'->>'id')::uuid)$sql$, 'active uploaded photo publishes');
reset role;
select ok(current_setting('one_shot_test.original_deadline')::timestamptz > clock_timestamp(), 'early publication advances before the predecessor deadline');
select is((select count(*) from public.one_shot_entries where status = 'offered'), 0::bigint, 'handoff creates no acceptance window');
select ok((select deadline > clock_timestamp() + interval '55 seconds' and deadline <= clock_timestamp() + interval '60 seconds'
  from public.one_shot_entries where status = 'active'), 'successor receives a fresh sixty seconds even after an early finish');
select is((select count(*) from public.one_shot_photos), 1::bigint, 'exactly one photo was published');
select ok(public.resolve_one_shot_image((select storage_path from public.one_shot_photos)) is not null, 'published photo can be resolved for anonymous signing');
select ok((select (r->>'expires_at')::timestamptz <= (r->>'server_now')::timestamptz + interval '60 seconds'
  from (select public.resolve_one_shot_image(storage_path) r from public.one_shot_photos) permissions), 'public signing never authorizes more than sixty seconds');
set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 0::bigint, 'anonymous direct Storage SELECT and signing are denied even for public photos');
reset role;
set local role authenticated;
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 0::bigint, 'even owner cannot directly sign a published original');
reset role;
select ok((select visible_until = created_at + interval '24 hours' from public.one_shot_photos), 'gallery/voting lifetime is exactly 24 hours');
select is((select status from public.one_shot_entries where user_id = '10000000-0000-0000-0000-000000000002'), 'active', 'publication immediately starts the next shot instead of blocking 24 hours');
select lives_ok(format('select public.publish_one_shot(%L)', (select entry_id from public.one_shot_photos)), 'lost publication response can be retried idempotently');
set local role authenticated;
select throws_ok('select public.join_one_shot()', '42501', null, 'successful private publication also exhausts the shot');
select throws_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'vote')$sql$,
  '42501', null, 'self-voting is forbidden');
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'view')$sql$, 'own view is a harmless no-op');
reset role;
select is((select views from public.one_shot_photos), 0::bigint, 'own views cannot inflate counters');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
set local role authenticated;
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'view')$sql$, 'verified viewer can register a view');
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'view')$sql$, 'repeat view is idempotent');
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'vote')$sql$, 'verified viewer can vote');
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_gallery()->0->>'id')::uuid, 'vote')$sql$, 'repeat vote is idempotent');
reset role;
select is((select views from public.one_shot_photos), 1::bigint, 'one account contributes only one view');
select is((select votes from public.one_shot_photos), 1::bigint, 'one account contributes only one vote');
select ok(not (public.one_shot_gallery()::text like '%1555000%'), 'gallery never exposes a phone');
update public.one_shot_photos set visible_until = clock_timestamp() + interval '8 seconds';
select is((public.resolve_one_shot_image((select storage_path from public.one_shot_photos))->>'expires_at')::timestamptz,
  (select visible_until from public.one_shot_photos), 'near-expiry anonymous signing is capped to the remaining public window');
update public.one_shot_photos set visible_until = clock_timestamp() - interval '1 second';
select is(jsonb_array_length(public.one_shot_gallery()), 0, 'expired photos disappear from public gallery');
select is(public.one_shot_latest_photo(), null::jsonb, 'expired photo disappears from global latest');
select is(public.one_shot_photo((select id from public.one_shot_photos)), null::jsonb,
  'expired foreign photo details are unavailable');
select is(public.one_shot_photo(gen_random_uuid()), null::jsonb, 'unknown photo details are unavailable');
select is(public.resolve_one_shot_image((select storage_path from public.one_shot_photos)), null::jsonb, 'expired public photo cannot get a signed URL');
select is(public.resolve_one_shot_image((select storage_path from public.one_shot_photos),
  '10000000-0000-0000-0000-000000000001'), null::jsonb, 'foreign retained history cannot get a signed URL');
select ok(public.resolve_one_shot_image((select storage_path from public.one_shot_photos),
  '10000000-0000-0000-0000-000000000003') is not null, 'verified owner can sign retained history');
select is(public.resolve_one_shot_image('../anything.jpg'), null::jsonb, 'arbitrary paths fail closed');
select is(public.resolve_one_shot_image('10000000-0000-0000-0000-000000000003/ffffffff-ffff-ffff-ffff-ffffffffffff.jpg',
  '10000000-0000-0000-0000-000000000003'), null::jsonb, 'missing objects cannot be signed');
select throws_ok(format('select public.engage_one_shot_photo(%L, ''vote'')', (select id from public.one_shot_photos)), 'P0001', null, 'expired photo cannot be voted on');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
set local role authenticated;
select is(jsonb_array_length(public.one_shot_my_photos()), 1, 'expired own history and counters remain accessible');
select is(public.one_shot_photo((public.one_shot_my_photos()->0->>'id')::uuid),
  public.one_shot_my_photos()->0, 'expired own details retain authoritative history and counters');
reset role;
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 1::bigint, 'expiry does not delete stored photos');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select public.accept_one_shot();
update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select is(public.one_shot_can_upload('10000000-0000-0000-0000-000000000002/' ||
  (select id::text from public.one_shot_entries where status = 'active') || '.jpg'), false, 'server refuses uploads after sixty seconds');
select throws_ok(format('select public.publish_one_shot(%L)', (select id from public.one_shot_entries where status = 'active')),
  'P0001', null, 'late publication is rejected even if cron has not run');
select public.process_queue_timeouts();
select lives_ok('select public.join_one_shot()', 'missed active slot can be joined again at the back');

insert into public.one_shot_business_approvals(user_id, operator_note)
  values ('10000000-0000-0000-0000-000000000004', 'pgTAP operator approval fixture');
update public.one_shot_entries set status = 'cancelled', ended_at = clock_timestamp() where status = 'waiting';
update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select public.process_queue_timeouts();
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select is(public.one_shot_state()->'account'->>'eligible', 'false', 'approved business without a verified phone can only browse');
select throws_ok('select public.join_one_shot()', '42501', null, 'approved business must verify a phone before joining');
reset role;
update auth.users set phone = '15550000004', phone_confirmed_at = now()
  where id = '10000000-0000-0000-0000-000000000004';
set local role authenticated;
select is(public.one_shot_state()->'account'->>'kind', 'business', 'only server-approved confirmed email gets company role');
select throws_ok('select public.list_one_shot_position()', '42501', null, 'approved business accounts cannot list or sell');
select lives_ok('select public.join_one_shot()', 'approved business joins normally');
select is(public.one_shot_state()->'entry'->>'status', 'active', 'approved business starts automatically without acceptance');
reset role;
insert into storage.objects(bucket_id, name)
  select 'one-shot-photos', user_id::text || '/' || id::text || '.jpg' from public.one_shot_entries where status = 'active';
select public.publish_one_shot((public.one_shot_state()->'entry'->>'id')::uuid);
select lives_ok('select public.join_one_shot()', 'approved business may publish repeatedly');
update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select public.process_queue_timeouts();
select lives_ok('select public.join_one_shot()', 'business may rejoin after a missed turn too');
update auth.users set phone_confirmed_at = now() where id = '10000000-0000-0000-0000-000000000006';
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000006', true);
select public.join_one_shot();
update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select public.process_queue_timeouts();
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
select public.join_one_shot();
select is(public.one_shot_state()->'entry'->>'status', 'waiting', 'company cannot skip a private user already active in the global turn');
delete from public.one_shot_business_approvals where user_id = '10000000-0000-0000-0000-000000000004';
select is(public.one_shot_state()->'account'->>'eligible', 'false', 'operator can withdraw business eligibility');

delete from auth.users where id = '10000000-0000-0000-0000-000000000001';
select ok(exists(select 1 from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000001'), 'auth deletion does not erase account history');
insert into auth.users(id, phone, phone_confirmed_at, is_anonymous)
  values ('10000000-0000-0000-0000-000000000007', '15550000001', now(), false);
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000007', true);
select throws_ok('select public.join_one_shot()', '42501', null, 'recreating an account with the same phone remains bound to the original identity');

-- Exercise top-100 ordering and actual per-account server quotas on isolated fixture history.
with entries as (
  insert into public.one_shot_entries(user_id, status)
    select '10000000-0000-0000-0000-000000000002', 'completed' from generate_series(1, 105)
    returning id, user_id, ticket
)
insert into public.one_shot_photos(entry_id, user_id, storage_path, votes, views)
  select id, user_id, user_id::text || '/' || id::text || '.jpg', ticket, 10000 - ticket from entries;
select is(jsonb_array_length(public.one_shot_gallery('votes')), 100, 'gallery returns at most 100 photos');
select is((public.one_shot_gallery('votes')->0->>'votes')::bigint,
  (select max(votes) from public.one_shot_photos where visible_until > now()), 'vote sort returns highest votes first');
select is((public.one_shot_gallery('views')->0->>'views')::bigint,
  (select max(views) from public.one_shot_photos where visible_until > now()), 'view sort returns highest views first');
select throws_ok('select public.one_shot_gallery(''invalid'')', 'P0001', null, 'invalid sort is rejected');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
select public.engage_one_shot_photo(id, 'vote') from public.one_shot_photos
  where user_id = '10000000-0000-0000-0000-000000000002' order by id limit 30;
select throws_ok(format('select public.engage_one_shot_photo(%L, ''vote'')', (
  select id from public.one_shot_photos where user_id = '10000000-0000-0000-0000-000000000002'
    and id not in (select photo_id from public.one_shot_engagements where user_id = auth.uid() and action = 'vote') limit 1
)), 'P0001', null, 'server caps new votes at 30 per minute');
select lives_ok(format('select public.engage_one_shot_photo(%L, ''vote'')', (
  select photo_id from public.one_shot_engagements where user_id = auth.uid() and action = 'vote' limit 1
)), 'idempotent retry still works after reaching the quota');

-- Publish through the real user flow after >100 popular photos exist.
insert into public.one_shot_business_approvals(user_id, operator_note)
  values ('10000000-0000-0000-0000-000000000004', 'pgTAP latest discovery fixture');
update public.one_shot_entries set deadline = clock_timestamp() - interval '1 second' where status = 'active';
select public.process_queue_timeouts();
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select public.accept_one_shot();
insert into storage.objects(bucket_id, name)
  values ('one-shot-photos', auth.uid()::text || '/' || (public.one_shot_state()->'entry'->>'id') || '.jpg');
select public.publish_one_shot((public.one_shot_state()->'entry'->>'id')::uuid);
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select is((public.one_shot_latest_photo()->>'votes')::int, 0, 'anonymous global latest discovers actual user publication with zero votes');
select is((public.one_shot_latest_photo()->>'views')::int, 0, 'anonymous global latest discovers actual user publication with zero views');
select is(public.one_shot_latest_photo()->>'is_own', 'false', 'discovery is global, not personal history');
select is(jsonb_array_length(public.one_shot_gallery('votes')), 100, 'ranked Top 100 remains separate');
select ok(not exists(select 1 from jsonb_array_elements(public.one_shot_gallery('votes')) photo
  where photo->>'id' = public.one_shot_latest_photo()->>'id'), 'zero-score latest is discoverable despite exclusion from popular Top 100');
select is(public.one_shot_photo((public.one_shot_latest_photo()->>'id')::uuid),
  public.one_shot_latest_photo(), 'anonymous details match visible latest without exposing private fields');
select is((select count(*) from storage.objects where bucket_id = 'one-shot-photos'), 0::bigint, 'anonymous cannot directly sign any published original');
reset role;
select set_config('test.open_photo_id', public.one_shot_latest_photo()->>'id', true);
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000006', true);
set local role authenticated;
select lives_ok($sql$select public.engage_one_shot_photo((public.one_shot_latest_photo()->>'id')::uuid, 'view')$sql$, 'latest detail can record a verified view');
reset role;
with entry as (
  insert into public.one_shot_entries(user_id, status)
    values ('10000000-0000-0000-0000-000000000004', 'completed') returning id, user_id
)
insert into public.one_shot_photos(entry_id, user_id, storage_path, created_at, visible_until)
  select id, user_id, user_id::text || '/' || id::text || '.jpg',
    clock_timestamp(), clock_timestamp() + interval '24 hours' from entry;
set local role authenticated;
select isnt(public.one_shot_latest_photo()->>'id', current_setting('test.open_photo_id'),
  'current publication advances to B while A remains open');
select lives_ok($sql$select public.engage_one_shot_photo(current_setting('test.open_photo_id')::uuid, 'vote')$sql$,
  'previously opened A can accept a verified vote after B becomes latest');
select is(public.one_shot_photo(current_setting('test.open_photo_id')::uuid)->>'has_voted', 'true',
  'A detail refresh reports the committed vote independently of latest B');
select is((public.one_shot_photo(current_setting('test.open_photo_id')::uuid)->>'votes')::int, 1,
  'A detail refresh returns the authoritative vote count');
select is((public.one_shot_photo(current_setting('test.open_photo_id')::uuid)->>'views')::int, 1,
  'A detail refresh returns the authoritative view count');
select ok(not exists(select 1 from jsonb_array_elements(public.one_shot_gallery('votes')) photo
  where photo->>'id' = current_setting('test.open_photo_id')), 'A details refresh even outside ranked Top 100');
reset role;
update public.one_shot_photos set created_at = clock_timestamp() + interval '1 hour'
  where id = (public.one_shot_latest_photo()->>'id')::uuid;
select is(public.resolve_one_shot_image((select storage_path from public.one_shot_photos where created_at > clock_timestamp())),
  null::jsonb, 'future-dated publication is not authorized');
select ok((public.one_shot_latest_photo()->>'created_at')::timestamptz <= clock_timestamp(), 'future-dated photo is not global latest');
select is(public.one_shot_photo((select id from public.one_shot_photos where created_at > clock_timestamp())),
  null::jsonb, 'future-dated photo details are unavailable');

-- Exercise the separate Brand asset lifecycle and ensure Brand media never enters photo discovery.
update public.one_shot_entries set status = 'completed', ended_at = clock_timestamp()
  where status = 'active';
update public.one_shot_entries set status = 'cancelled', ended_at = clock_timestamp()
  where status in ('waiting', 'offered');
insert into public.one_shot_business_approvals(user_id, operator_note)
  values ('10000000-0000-0000-0000-000000000004', 'Brand asset lifecycle fixture')
  on conflict (user_id) do nothing;
insert into auth.users(id, email, email_confirmed_at, is_anonymous)
  values ('10000000-0000-0000-0000-000000000011', 'brand-moderator@example.invalid', now(), false);
insert into public.one_shot_moderators(user_id, role, note)
  values ('10000000-0000-0000-0000-000000000011', 'moderator', 'Brand moderation fixture');
insert into public.one_shot_entries(user_id, status, is_ad)
  values ('10000000-0000-0000-0000-000000000004', 'waiting', true);
select set_config('test.brand_entry_id', (select id::text from public.one_shot_entries
  where user_id = '10000000-0000-0000-0000-000000000004' and status = 'waiting'), true);
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select set_config('test.brand_asset', public.create_one_shot_brand_asset('video', 4, 30000)->>'id', true);
select set_config('test.brand_path', public.one_shot_my_brand_assets()->0->>'storage_path', true);
select lives_ok($sql$insert into storage.objects(bucket_id, name, metadata)
  values ('one-shot-brand-media', current_setting('test.brand_path'), '{"mimetype":"video/mp4","size":"4"}')$sql$,
  'approved Brand can upload its bounded private MP4 asset');
select lives_ok('select public.submit_one_shot_brand_asset(current_setting(''test.brand_asset'')::uuid)',
  'Brand can submit its complete upload for review');
select throws_ok(format('select public.review_one_shot_brand_asset(%L, ''ready'', null)', current_setting('test.brand_asset')::uuid),
  '42501', null, 'Brand cannot self-approve its own media');
reset role;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000011', true);
set local role authenticated;
select lives_ok(format('select public.review_one_shot_brand_asset(%L, ''ready'', ''Duration checked'')', current_setting('test.brand_asset')::uuid),
  'moderator can approve a reviewed Brand asset');
reset role;
select is((select status from public.one_shot_brand_assets where id = current_setting('test.brand_asset')::uuid),
  'ready', 'approved Brand asset is reusable');
select is((select count(*) from public.one_shot_brand_asset_reviews
  where asset_id = current_setting('test.brand_asset')::uuid and decision = 'ready'), 1::bigint,
  'Brand approval is recorded in the moderator audit trail');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select lives_ok(format('select public.assign_one_shot_brand_asset(%L, %L)',
  current_setting('test.brand_entry_id')::uuid, current_setting('test.brand_asset')::uuid),
  'Brand can assign an approved asset to its waiting ad slot');
reset role;
select one_shot_private.advance();
select is((select count(*) from public.one_shot_brand_broadcasts
  where entry_id = current_setting('test.brand_entry_id')::uuid), 1::bigint,
  'activation atomically creates one Brand broadcast');
select ok(public.resolve_one_shot_brand_media(current_setting('test.brand_path'), null) is not null,
  'only active Brand broadcast can be signed for public playback');
select ok(not exists (
  select 1 from jsonb_array_elements(public.one_shot_gallery('latest')) photo
  where photo->>'storage_path' = current_setting('test.brand_path')
), 'Brand broadcast is absent from the user photo gallery');
select throws_ok(format('select public.retire_one_shot_brand_asset(%L)', current_setting('test.brand_asset')::uuid),
  'P0001', null, 'Brand media cannot be removed during an active broadcast');
update public.one_shot_entries set status = 'completed', ended_at = clock_timestamp()
  where id = current_setting('test.brand_entry_id')::uuid;
select is(public.resolve_one_shot_brand_media(current_setting('test.brand_path'), null), null::jsonb,
  'Brand media stops signing immediately after its sixty-second slot ends');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select is(public.retire_one_shot_brand_asset(current_setting('test.brand_asset')::uuid),
  current_setting('test.brand_path'), 'Brand can retire media after its final scheduled slot');
select is((select count(*) from storage.objects where bucket_id = 'one-shot-brand-media'
  and name = current_setting('test.brand_path')), 1::bigint, 'owner can select retired object for delete confirmation');
select lives_ok($sql$delete from storage.objects
  where bucket_id = 'one-shot-brand-media' and name = current_setting('test.brand_path')$sql$,
  'retired Brand media file can be deleted');
reset role;
select is((select status from public.one_shot_brand_assets where id = current_setting('test.brand_asset')::uuid),
  'retired', 'deleted Brand asset retains only its lifecycle metadata');

insert into public.one_shot_entries(user_id, status, is_ad)
  values ('10000000-0000-0000-0000-000000000004', 'waiting', true);
select set_config('test.brand_live_entry_id', (select id::text from public.one_shot_entries
  where user_id = '10000000-0000-0000-0000-000000000004' and status = 'waiting'), true);
select one_shot_private.advance();
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
set local role authenticated;
select lives_ok($sql$insert into storage.objects(bucket_id, name, metadata)
  values ('one-shot-photos', auth.uid()::text || '/' || current_setting('test.brand_live_entry_id') || '.jpg',
    '{"mimetype":"image/jpeg","size":"4"}')$sql$,
  'Brand can upload a live-photo fallback in its active ad slot');
select lives_ok('select public.publish_one_shot_brand_live_photo(current_setting(''test.brand_live_entry_id'')::uuid)',
  'live Brand photo publishes as a separate broadcast');
reset role;
select is((select status from public.one_shot_entries where id = current_setting('test.brand_live_entry_id')::uuid),
  'active', 'live Brand photo does not end the sixty-second turn early');
select is((select count(*) from public.one_shot_photos where entry_id = current_setting('test.brand_live_entry_id')::uuid),
  0::bigint, 'live Brand photo is not inserted into user gallery or voting tables');
select ok(public.resolve_one_shot_image(
  (select storage_path from public.one_shot_brand_broadcasts where entry_id = current_setting('test.brand_live_entry_id')::uuid), null
) is not null, 'live Brand fallback can be signed during its active slot');
update public.one_shot_entries set status = 'completed', ended_at = clock_timestamp()
  where id = current_setting('test.brand_live_entry_id')::uuid;
select is(public.resolve_one_shot_image(
  (select storage_path from public.one_shot_brand_broadcasts where entry_id = current_setting('test.brand_live_entry_id')::uuid), null
), null::jsonb, 'live Brand fallback is no longer signable after the slot');

insert into auth.users(id, phone, phone_confirmed_at, email, email_confirmed_at, is_anonymous, raw_user_meta_data) values
  ('10000000-0000-0000-0000-000000000008', '15550000008', now(), null, null, false, '{}'),
  ('10000000-0000-0000-0000-000000000009', '15550000009', now(), null, null, false, '{}'),
  ('10000000-0000-0000-0000-000000000010', '15550000010', now(), null, null, false, '{}');
insert into public.one_shot_accounts(user_id) values
  ('10000000-0000-0000-0000-000000000008'),
  ('10000000-0000-0000-0000-000000000009'),
  ('10000000-0000-0000-0000-000000000010')
on conflict do nothing;
insert into public.one_shot_entries(id, user_id, ticket, status, created_at)
overriding system value values
  ('30000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000008', 9002, 'waiting', clock_timestamp()),
  ('30000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000009', 9003, 'waiting', clock_timestamp()),
  ('30000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000010', 9001, 'waiting', clock_timestamp());
insert into public.one_shot_listings(id, seller_id, entry_id, status, created_at) values
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000008', 'open', clock_timestamp());
insert into public.one_shot_trade_authorizations(
  id, listing_id, buyer_id, buyer_entry_id, seller_ticket, buyer_ticket, provider_reference, verified_at
) values (
  '50000000-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000008',
  '10000000-0000-0000-0000-000000000009', '30000000-0000-0000-0000-000000000009',
  9002, 9003, 'local-sale-before-buy-fixture', clock_timestamp()
);
select lives_ok('select one_shot_private.swap_positions(''50000000-0000-0000-0000-000000000008'')', 'selling before buying remains allowed');
insert into public.one_shot_listings(id, seller_id, entry_id, status, created_at) values
  ('40000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000010', '30000000-0000-0000-0000-000000000010', 'open', clock_timestamp());
insert into public.one_shot_trade_authorizations(
  id, listing_id, buyer_id, buyer_entry_id, seller_ticket, buyer_ticket, provider_reference, verified_at
) values (
  '50000000-0000-0000-0000-000000000010', '40000000-0000-0000-0000-000000000010',
  '10000000-0000-0000-0000-000000000008', '30000000-0000-0000-0000-000000000008',
  9001, 9003, 'local-buy-after-sale-fixture', clock_timestamp()
);
select lives_ok('select one_shot_private.swap_positions(''50000000-0000-0000-0000-000000000010'')', 'buying after a prior sale remains allowed');
select ok((select sold_at is not null and bought_at is not null from public.one_shot_accounts where user_id = '10000000-0000-0000-0000-000000000008'),
  'sale followed by buy marks both persistent limits');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000009', true);
set local role authenticated;
select throws_ok('select public.list_one_shot_position()', '42501', null, 'buying first permanently blocks later selling');
reset role;
update auth.users set email = 'buyer9@example.invalid', email_confirmed_at = now()
  where id = '10000000-0000-0000-0000-000000000009';
insert into public.one_shot_business_approvals(user_id, operator_note)
  values ('10000000-0000-0000-0000-000000000009', 'role-toggle fixture');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000009', true);
set local role authenticated;
select throws_ok('select public.list_one_shot_position()', '42501', null, 'business status cannot bypass no-sell rules');
reset role;
delete from public.one_shot_business_approvals where user_id = '10000000-0000-0000-0000-000000000009';
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000009', true);
set local role authenticated;
select throws_ok('select public.list_one_shot_position()', '42501', null, 'removing company approval still cannot reset buy-based sell lock');
reset role;

select * from finish();
rollback;
