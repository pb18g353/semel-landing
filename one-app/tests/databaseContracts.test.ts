import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

if (existsSync('.env')) process.loadEnvFile('.env');

describe('global database/mobile contracts', () => {
  const migration = readFileSync('supabase/migrations/20260914000000_global_one_shot.sql', 'utf8')
    + readFileSync('supabase/migrations/20260914010000_one_shot_discovery_and_signing.sql', 'utf8')
    + readFileSync('supabase/migrations/20260914020000_one_shot_photo_details.sql', 'utf8')
    + readFileSync('supabase/migrations/20260914120000_one_shot_trade_guardrails.sql', 'utf8')
    + readFileSync('supabase/migrations/20260915000000_one_shot_direct_handoff.sql', 'utf8')
    + readFileSync('supabase/migrations/20260915010000_block_legacy_storage_writes.sql', 'utf8')
    + readFileSync('supabase/migrations/20260915020000_one_shot_launch_and_retry.sql', 'utf8')
    + readFileSync('supabase/migrations/20260915030000_protect_top_ten_positions.sql', 'utf8')
    + readFileSync('supabase/migrations/20260915040000_latest_gallery_feed.sql', 'utf8')
    + readFileSync('supabase/migrations/20260918120000_one_shot_test_trade.sql', 'utf8')
    + readFileSync('supabase/migrations/20260922000000_one_shot_ad_slots.sql', 'utf8')
    + readFileSync('supabase/migrations/20260922120000_one_shot_market_pricing.sql', 'utf8')
    + readFileSync('supabase/migrations/20260928000000_one_shot_moderation.sql', 'utf8')
    + readFileSync('supabase/migrations/20261013000000_one_shot_brand_content.sql', 'utf8')
    + readFileSync('supabase/migrations/20261013010000_one_shot_brand_retired_media_delete.sql', 'utf8')
    + readFileSync('supabase/migrations/20261020000000_one_shot_closed_beta.sql', 'utf8')
    + readFileSync('supabase/migrations/20261020010000_one_shot_business_phone_verification.sql', 'utf8')
    + readFileSync('supabase/migrations/20261020020000_one_shot_phone_free_beta.sql', 'utf8')
    + readFileSync('supabase/migrations/20261106000000_pause_public_launch.sql', 'utf8')
    + readFileSync('supabase/migrations/20261106010000_one_shot_handles.sql', 'utf8')
    + readFileSync('supabase/migrations/20261106020000_one_shot_engagement_and_messaging.sql', 'utf8');
  const service = readFileSync('src/lib/oneShot.ts', 'utf8');

  it('keeps public handles separate from private login and filters user discovery', () => {
    const handles = readFileSync('supabase/migrations/20261106010000_one_shot_handles.sql', 'utf8');
    expect(handles).toContain('handle text not null unique');
    expect(handles).toContain('alter table public.one_shot_handles enable row level security');
    expect(handles).toContain('revoke all on public.one_shot_handles from public, anon, authenticated');
    expect(handles).toContain('u.email_confirmed_at is not null or u.phone_confirmed_at is not null');
    expect(handles).toContain('one_shot_private.is_suspended(actor_id)');
    expect(handles).toContain('one_shot_private.is_suspended(h.user_id)');
    expect(handles).toContain('starts_with(h.handle, prefix)');
    expect(handles).toContain('b.blocker_id = viewer_id and b.blocked_id = h.user_id');
    expect(handles).toContain('b.blocker_id = h.user_id and b.blocked_id = viewer_id');
    expect(handles).toContain('order by h.handle limit 10');
    expect(handles).toContain('to authenticated;');
    expect(handles).not.toContain('public.users');
  });

  it('limits phone-free access to expiring, email-confirmed prelaunch beta accounts', () => {
    const beta = readFileSync('supabase/migrations/20261020020000_one_shot_phone_free_beta.sql', 'utf8');
    expect(beta).toContain('one_shot_private.beta_allowed(p_user_id)');
    expect(beta).toContain('clock_timestamp() < (select launch_at from public.one_shot_settings where singleton)');
    expect(beta).toContain('u.email_confirmed_at is not null');
    expect(beta).toContain('and not one_shot_private.beta_phone_exempt(u.id)');
    expect(beta).toContain("if u.phone_confirmed_at is not null and coalesce(u.phone, '') <> '' then");
    expect(beta).toContain('one_shot_private.is_suspended(u.id)');
    expect(beta).toContain('create or replace function one_shot_private.is_business(p_user uuid)');
    expect(beta).toContain('create or replace function one_shot_private.warn_next()');
    expect(beta).toContain('create or replace function one_shot_private.advance()');
    expect(beta).toContain('one_shot_private.beta_phone_exempt(account_user.id)');
    expect(beta).toContain('revoke all on function public.beta_reset_testers(uuid[]) from public, anon, authenticated');
    expect(beta).toContain('one_shot_private.beta_active() or one_shot_private.e2e_active()');
    expect(beta).toContain('delete from public.one_shot_entries where user_id = any(p_user_ids)');
    expect(beta).toContain('tester.user_id <> all(p_user_ids)');
    expect(beta).not.toContain('delete from auth.users');
    expect(beta).toContain('create function public.beta_seed_market(p_fixture_ids uuid[])');
    expect(beta).toContain("array_length(p_fixture_ids, 1), 0) <> 11");
    expect(beta).toContain("where status in ('waiting', 'offered', 'active')");
    expect(beta).toContain('revoke all on function public.beta_seed_market(uuid[]) from public, anon, authenticated');
  });

  it('creates legacy user rows for market fixtures before queue positions', () => {
    const fix = readFileSync('supabase/migrations/20261028000000_one_shot_market_fixture_users.sql', 'utf8');
    expect(fix).toContain('create or replace function public.beta_seed_market(p_fixture_ids uuid[])');
    expect(fix.indexOf('insert into public.users(id, username)'))
      .toBeLessThan(fix.indexOf('insert into public.one_shot_entries(user_id)'));
    expect(fix).toContain("'one_' || replace(fixture.id::text, '-', '')");
    expect(fix).toContain('revoke all on function public.beta_seed_market(uuid[]) from public, anon, authenticated');
    const buffer = readFileSync('supabase/migrations/20261028010000_one_shot_market_fixture_buffer.sql', 'utf8');
    expect(buffer).toContain('create or replace function public.beta_seed_market(p_fixture_ids uuid[])');
    expect(buffer).toContain('array_length(p_fixture_ids, 1), 0) <> 20');
    expect(buffer.indexOf('insert into public.users(id, username)'))
      .toBeLessThan(buffer.indexOf('insert into public.one_shot_entries(user_id)'));
    expect(buffer).toContain('revoke all on function public.beta_seed_market(uuid[]) from public, anon, authenticated');
  });

  it('requires a confirmed phone for private accounts but operator approval for businesses', () => {
    const approval = readFileSync('supabase/migrations/20261020010000_one_shot_business_phone_verification.sql', 'utf8');
    expect(approval).not.toContain('u.phone_confirmed_at');
    expect(approval).toContain('u.email_confirmed_at is not null');
    const beta = readFileSync('supabase/migrations/20261020020000_one_shot_phone_free_beta.sql', 'utf8');
    expect(beta).toContain('and not one_shot_private.is_business(u.id)');
    const moderation = readFileSync('supabase/migrations/20260928000000_one_shot_moderation.sql', 'utf8');
    const actor = moderation.split('create or replace function one_shot_private.actor()')[1].split('$$;')[0];
    expect(actor).toContain('not one_shot_private.is_business(u.id)');
    expect(actor).toContain("u.phone_confirmed_at is null or coalesce(u.phone, '') = ''");
    expect(migration).toContain('one_shot_private.photo_publicly_visible(p, auth.uid())');
  });

  it('limits prelaunch beta joins and simulated trades to expiring enrolled accounts', () => {
    const beta = readFileSync('supabase/migrations/20261020000000_one_shot_closed_beta.sql', 'utf8');
    expect(beta).toContain('beta_enabled_until > clock_timestamp()');
    expect(beta).toContain('expires_at > clock_timestamp()');
    expect(beta).toContain('enable row level security');
    expect(beta).toContain('not one_shot_private.beta_allowed(actor_id)');
    expect(beta).toContain('not one_shot_private.beta_active() then return');
    expect(beta).toContain('not one_shot_private.beta_allowed(buyer_id)');
    expect(beta).toContain('not one_shot_private.beta_allowed(seller_account_id)');
    expect(beta).toContain('revoke all on function public.test_trade_one_shot_position_internal(uuid)');
    expect(beta).toContain('test_trade_one_shot_position_internal(p_listing_id)');
  });

  it('hides reported photos, enforces suspensions and keeps moderation server-side', () => {
    const moderation = readFileSync('supabase/migrations/20260928000000_one_shot_moderation.sql', 'utf8');
    expect(moderation).toContain('moderation_report_threshold integer not null default 3');
    expect(moderation).toContain('moderation_minor_threshold integer not null default 1');
    expect(moderation).toContain("created_at > coalesce(p.reviewed_at, '-infinity'::timestamptz)");
    expect(moderation).toContain('unique (photo_id, reporter_id)');
    // Suspension is enforced at the single identity gate used by every write RPC.
    const actor = moderation.split('create or replace function one_shot_private.actor()')[1].split('$$;')[0];
    expect(actor).toContain('one_shot_private.is_suspended(u.id)');
    // Every public read path filters moderation state and viewer blocks.
    for (const reader of ['one_shot_latest_photo()', 'one_shot_photo(p_photo_id uuid)', "one_shot_gallery(p_sort text default 'votes')"]) {
      const body = moderation.split(`create or replace function public.${reader}`)[1].split('$$;')[0];
      expect(body).toContain('one_shot_private.photo_publicly_visible(p, auth.uid())');
    }
    const resolver = moderation.split('create or replace function public.resolve_one_shot_image')[1].split('$$;')[0];
    expect(resolver).toContain("if photo.moderation_status = 'removed' then return null; end if;");
    expect(moderation).toContain('A different moderator must decide this appeal');
    // Scan outages never block publishing; they queue the photo for review.
    const publish = moderation.split('create or replace function public.publish_one_shot')[1].split('$$;')[0];
    expect(publish).toContain("coalesce(scan.verdict, 'missing') <> 'passed'");
    expect(publish).toContain("if scan.verdict = 'blocked' then");
    // Scan recording is service-role only; appeals avoid actor() so suspended users can appeal.
    expect(moderation).toMatch(/grant execute on function\s+public\.one_shot_scan_target\(uuid, uuid\),\s+public\.record_one_shot_scan\(uuid, uuid, text, text, text, jsonb\)\s+to service_role;/);
    const appeal = moderation.split('create function public.appeal_one_shot_suspension')[1].split('$$;')[0];
    expect(appeal).not.toContain('one_shot_private.actor()');
    // Fixture cleanup removes moderation rows before the photos/accounts they reference.
    const cleanup = moderation.split('create or replace function public.e2e_cleanup')[1].split('$$;')[0];
    expect(cleanup.indexOf('one_shot_reports')).toBeLessThan(cleanup.indexOf('delete from public.one_shot_photos'));
  });

  it('blocks legacy storage writers even when old permissive policies remain', () => {
    const storage = readFileSync('supabase/migrations/20260915010000_block_legacy_storage_writes.sql', 'utf8');
    expect(storage).toContain('drop policy if exists "Authenticated users can upload photos"');
    for (const operation of ['insert', 'update', 'delete']) {
      expect(storage).toContain(`as restrictive for ${operation} to anon, authenticated`);
    }
  });

  it('starts turns automatically and deduplicates deadline-bound prewarnings', () => {
    const handoff = readFileSync('supabase/migrations/20260915000000_one_shot_direct_handoff.sql', 'utf8');
    expect(handoff).toContain("set status = 'active', offered_until = null, deadline = capture_end");
    expect(handoff).not.toContain("interval '5 minutes'");
    expect(handoff).toContain('primary key (predecessor_id, entry_id)');
    expect(handoff).toContain('current_entry.deadline');
    expect(handoff).toContain('after insert or update or delete on public.one_shot_entries');
    const accept = handoff.split('create or replace function public.accept_one_shot()')[1].split('$$;')[0];
    expect(accept).not.toContain('update public.one_shot_entries');
    const screen = readFileSync('src/screens/OneShotScreen.tsx', 'utf8');
    expect(screen).not.toContain('acceptOneShot');
    expect(screen).not.toContain('5 minutes');
    // The queue rule copy now lives in the English i18n bundle (queue.rule1).
    const enBundle = readFileSync('src/i18n/en.ts', 'utf8');
    expect(enBundle).toContain('joining starts your 60 seconds immediately');
  });

  it('gates joining until launch and restores a missed private turn', () => {
    const launch = readFileSync('supabase/migrations/20260915020000_one_shot_launch_and_retry.sql', 'utf8');
    expect(launch).toContain("make_timestamptz(2027, 1, 1, 0, 1, 0, 'Europe/Zurich')");
    expect(launch).toContain("raise exception 'ONE SHOT has not launched yet'");
    expect(launch).toContain('set consumed_at = null');
    expect(launch).toContain('not exists (select 1 from public.one_shot_photos photo');
    expect(launch).toContain("'launch_at', launch_time");
  });

  it('keeps the public launch closed until a reviewed date is chosen', () => {
    const pause = readFileSync('supabase/migrations/20261106000000_pause_public_launch.sql', 'utf8');
    expect(pause).toContain("is distinct from timestamptz '2027-01-01 00:01:00 Europe/Zurich'");
    expect(pause).toContain("set launch_at = timestamptz '9999-12-31 00:00:00+00'");
    expect(pause).not.toContain('beta_enabled_until =');
  });

  it('protects the first ten waiting positions from every trade path', () => {
    const trade = readFileSync('supabase/migrations/20260915030000_protect_top_ten_positions.sql', 'utf8');
    expect(trade).toContain('waiting_position(entry_id) <= 10');
    expect(trade).toContain('waiting_position(e.id) > 10');
    expect(trade).toContain('waiting_position(seller.id) <= 10');
    expect(trade).toContain('first ten queue positions are protected');
  });

  it('keeps the complete latest gallery separate from the ranked top 100', () => {
    const gallery = readFileSync('supabase/migrations/20260915040000_latest_gallery_feed.sql', 'utf8');
    expect(gallery).toContain("p_sort not in ('latest', 'votes', 'views')");
    expect(gallery).toContain('order by p.created_at desc, p.id');
    expect(gallery).toContain('limit 100');
    // The Gallery tab keeps its own (translated) label, separate from Top 100.
    expect(readFileSync('src/screens/OneShotScreen.tsx', 'utf8')).toContain("Gallery: 'tabs.gallery'");
  });

  it('implements every global mobile RPC in the additive migration', () => {
    const calls = [...service.matchAll(/rpc(?:<[^>]+>)?\('([a-z_]+)'/g)].map((match) => match[1]);
    expect(calls.length).toBeGreaterThan(10);
    for (const name of calls) expect(migration).toContain(`function public.${name}(`);
  });

  it('uses locked server time and blocks payments independently of the client UI', () => {
    expect(migration).toContain('pg_advisory_xact_lock(71024, 1)');
    expect(migration).toContain("clock_timestamp() + interval '60 seconds'");
    expect(migration).toContain("published_at + interval '24 hours'");
    expect(migration).toContain('check (enabled = false)');
    expect(migration).toContain('revoke all on all functions in schema one_shot_private');
    expect(migration).toContain('buyer.ticket <= seller.ticket');
    expect(migration).toContain('Approved companies can buy and publish but cannot sell');
    expect(migration).toContain('Accounts with a successful buy cannot sell later');
  });

  it('keeps private phone claims and legacy source separate from public gallery data', () => {
    expect(migration).toContain('extensions.hmac(');
    expect(migration).toContain('create table one_shot_private.phone_claims');
    expect(migration).not.toMatch(/drop table.*(?:public\.(?:photos|queue|slots)|auth\.users)/i);
    expect(migration).toContain("'redeem_purchase', 'advance_queue_internal'");
    const app = readFileSync('App.tsx', 'utf8');
    expect(app).not.toMatch(/RegionProvider|ShopScreen|signInAnonymously/);
  });

  it('keeps reusable Brand media private and publishes only approved assets on ad-slot activation', () => {
    const brand = readFileSync('supabase/migrations/20261013000000_one_shot_brand_content.sql', 'utf8');
    expect(brand).toContain("values ('one-shot-brand-media', 'one-shot-brand-media', false, 52428800");
    expect(brand).toContain("status in ('uploading', 'pending_review', 'ready', 'rejected', 'retired')");
    expect(brand).toContain("declared_duration_ms > 30000");
    expect(brand).toContain("asset.status = 'ready' and new.is_ad");
    expect(brand).toContain('on conflict (entry_id) do nothing');
    expect(brand).toContain('visible_until');
    expect(brand).toContain('publish_one_shot_brand_live_photo(p_entry_id uuid)');
    expect(brand).toContain("values (entry.id, null, actor_id, 'photo', 'one-shot-photos', expected_path");
    expect(brand).toContain('public.one_shot_brand_broadcasts broadcast');
    expect(brand).toContain("entry.status in ('waiting', 'offered', 'active')");
    expect(brand).toContain('public.one_shot_moderators where user_id = reviewer_id');
    expect(brand).toContain('public.one_shot_brand_asset_reviews(asset_id, moderator_id, decision, note)');
    for (const helper of ['e2e_activate_brand_slot', 'e2e_mark_brand_slot', 'e2e_finish_brand_slot']) {
      const body = brand.split(`create function public.${helper}`)[1].split('$$;')[0];
      expect(body).toContain('one_shot_private.e2e_active()');
    }
    expect(brand).toContain('public.one_shot_brand_upload_allowed(name)');
    expect(brand).toContain('public.one_shot_brand_delete_allowed(name)');
    expect(migration).toContain('Brand owners can select retired media for deletion');
    expect(brand).toContain('revoke all on table public.one_shot_brand_assets');
  });
});

// Never run the old mutating regional E2E against a production database.
describe.skipIf(process.env.ONE_APP_RUN_REMOTE_CONTRACTS !== '1')('opt-in read-only deployed contracts', () => {
  it('reports global protections and refuses legacy mutating diagnostics', async () => {
    const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    expect(Boolean(url && key)).toBe(true);
    const request = (body: object) => fetch(`${url}/functions/v1/database-contracts`, {
      method: 'POST',
      headers: { apikey: key!, Authorization: ['Bearer', key!].join(' '), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    const response = await request({});
    expect(response.ok).toBe(true);
    const result = await response.json() as { mode: string; checks: Record<string, boolean>; e2e?: unknown };
    expect(result.mode).toBe('global-one-shot');
    expect(Object.keys(result.checks)).toHaveLength(12);
    expect(Object.entries(result.checks).filter(([, passed]) => !passed)).toEqual([]);
    expect(result.e2e).toBeUndefined();
    expect((await request({ runE2e: true })).status).toBe(409);
  }, 25_000);
});
