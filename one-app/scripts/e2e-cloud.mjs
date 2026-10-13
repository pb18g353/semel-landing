// ============================================================================
// e2e-cloud.mjs
//
// Runner for the global One-Shot E2E (P0). It signs in as a registered E2E
// operator and invokes the `one-shot-e2e` Edge Function, which exercises the
// full production flow against the cloud and cleans up after itself.
//
// Fail-closed: refuses to run unless ALL of the following hold.
//   1. ONE_APP_CLOUD_TEST_PROJECT === the approved dev project ref
//   2. ONE_APP_E2E_SECRET is set (matches the function's env secret)
//   3. ONE_APP_E2E_OPERATOR_EMAIL + ONE_APP_E2E_OPERATOR_PASSWORD are set
//      (an account registered in public.one_shot_e2e_operators)
//   4. EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY are present
//
// Secrets are read from the environment / .env only — never committed.
//
// Usage:
//   $env:ONE_APP_CLOUD_TEST_PROJECT='evtqswcjkpleoianiztd'
//   $env:ONE_APP_E2E_SECRET='<secret>'
//   $env:ONE_APP_E2E_OPERATOR_EMAIL='<operator@example.com>'
//   $env:ONE_APP_E2E_OPERATOR_PASSWORD='<password>'
//   npm run e2e:cloud
// ============================================================================
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const DEV_PROJECT_REF = 'evtqswcjkpleoianiztd';

function fail(message) {
  console.error(`[e2e:cloud] ${message}`);
  process.exit(1);
}

// Gate 1: only the approved dev project.
const projectRef = process.env.ONE_APP_CLOUD_TEST_PROJECT;
if (projectRef !== DEV_PROJECT_REF) {
  fail(`Set ONE_APP_CLOUD_TEST_PROJECT=${DEV_PROJECT_REF} only for the approved development database.`);
}

// Gate 2: shared E2E secret (set only in dev, never committed).
const e2eSecret = process.env.ONE_APP_E2E_SECRET;
if (!e2eSecret) fail('ONE_APP_E2E_SECRET is not set.');

// Gate 3: operator credentials (an account in one_shot_e2e_operators).
const operatorEmail = process.env.ONE_APP_E2E_OPERATOR_EMAIL;
const operatorPassword = process.env.ONE_APP_E2E_OPERATOR_PASSWORD;
if (!operatorEmail || !operatorPassword) {
  fail('ONE_APP_E2E_OPERATOR_EMAIL and ONE_APP_E2E_OPERATOR_PASSWORD are required.');
}

// Gate 4: Supabase URL + anon key.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!supabaseUrl || !anonKey) fail('EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are required.');
if (!supabaseUrl.includes(DEV_PROJECT_REF)) {
  fail('EXPO_PUBLIC_SUPABASE_URL does not point at the approved development project.');
}

const supabase = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Sign in as the operator to obtain a real, non-anonymous access token.
const { data: signIn, error: signInError } = await supabase.auth.signInWithPassword({
  email: operatorEmail,
  password: operatorPassword,
});
if (signInError || !signIn.session?.access_token) {
  fail(`Operator sign-in failed: ${signInError?.message ?? 'no session'}`);
}
const operatorToken = signIn.session.access_token;

console.log('[e2e:cloud] Invoking one-shot-e2e (this can take a minute)…');
const startedAt = Date.now();

let response;
try {
  response = await fetch(`${supabaseUrl}/functions/v1/one-shot-e2e`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${operatorToken}`,
      'x-e2e-secret': e2eSecret,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(180_000),
  });
} catch (error) {
  fail(`Request to one-shot-e2e failed: ${error instanceof Error ? error.message : String(error)}`);
}

const elapsedMs = Date.now() - startedAt;
const body = await response.json().catch(() => ({}));

if (!response.ok) {
  console.error(`[e2e:cloud] FAILED (HTTP ${response.status}) after ${elapsedMs}ms`);
  console.error(JSON.stringify(body, null, 2));
  process.exit(1);
}

console.log(`[e2e:cloud] OK after ${elapsedMs}ms`);
console.log(JSON.stringify(body, null, 2));

// Inventory proof: the run must leave the global queue and storage exactly as
// it found them.
const inventory = body.inventory;
if (!inventory) fail('Response is missing the inventory proof.');
if (inventory.entriesBefore !== inventory.entriesAfter) {
  fail(`Inventory mismatch: entries ${inventory.entriesBefore} -> ${inventory.entriesAfter}`);
}
if (inventory.objectsBefore !== inventory.objectsAfter) {
  fail(`Inventory mismatch: storage objects ${inventory.objectsBefore} -> ${inventory.objectsAfter}`);
}
if (inventory.brandObjectsBefore !== inventory.brandObjectsAfter) {
  fail(`Inventory mismatch: Brand storage objects ${inventory.brandObjectsBefore} -> ${inventory.brandObjectsAfter}`);
}
if (inventory.fixtureUsersAfter !== 0) {
  fail(`Inventory mismatch: ${inventory.fixtureUsersAfter} fixture accounts remain`);
}
const storage = body.storage;
if (!storage) fail('Response is missing the storage HTTP proof.');
for (const key of ['httpUpload', 'foreignDraftDenied', 'signedLinkShortLived', 'publishedImageDownloaded', 'expiredPublicAccessDenied']) {
  if (storage[key] !== true) fail(`Storage HTTP check failed (${key} !== true).`);
}
if (body.market?.settled !== true) fail('Market settlement was not confirmed.');
if (body.market?.pricing?.currency !== 'CHF') fail('Market currency was not CHF.');
if (body.market?.pricing?.fee !== 10) fail(`Market fee was not 10 (got ${body.market?.pricing?.fee}).`);
if (body.market?.pricing?.sellerNet !== 90) fail(`Market seller_net was not 90 (got ${body.market?.pricing?.sellerNet}).`);
if (body.market?.pricing?.simulated !== true) fail('Market trade was not marked simulated.');
if (body.market?.interestOnlyNotBuyable !== true) fail('Interest-only listing was not blocked as expected.');
const engagement = body.engagement;
if (!engagement) fail('Response is missing the engagement proof.');
const engagementChecks = [
  ['galleryLoadNoView', 'Gallery load must not count a view'],
  ['singleView', 'Detail opening must count exactly one view'],
  ['repeatViewIdempotent', 'Repeated view must be idempotent'],
  ['selfViewNoEffect', 'Self-view must have no counter effect'],
  ['singleVote', 'User must vote exactly once'],
  ['repeatVoteIdempotent', 'Repeated vote must be idempotent'],
  ['selfVoteBlocked', 'Self-vote must be blocked'],
  ['anonVoteBlocked', 'Anonymous vote must be blocked'],
  ['viewsDontReorder', 'Views must not reorder the Top 100'],
  ['expiredEngageBlocked', 'Expired photo must reject new engagement'],
  ['expiredHiddenFromGallery', 'Expired photo must leave the public gallery'],
  ['expiredVisibleInMyShot', 'Expired photo must stay in owner My Shot'],
  ['concurrentVotesCounted', 'Concurrent votes must each be counted'],
];
for (const [key, label] of engagementChecks) {
  if (engagement[key] !== true) fail(`${label} (engagement.${key} !== true).`);
}
const concurrency = body.market?.concurrency;
if (!concurrency) fail('Response is missing the market concurrency proof.');
const concurrencyChecks = [
  ['raceWinnerCounted', 'Race must yield exactly one winner'],
  ['raceLoserBlocked', 'Race loser must be blocked'],
  ['raceListingSold', 'Race listing must end sold'],
  ['raceSingleAuthorization', 'Race must create exactly one authorization'],
  ['staleSettlementBlocked', 'Stale settlement must be blocked'],
  ['staleListingStillOpen', 'Stale listing must remain open'],
  ['retryAfterDropBlocked', 'Retry after drop must be blocked'],
  ['retryNoSecondAuthorization', 'Retry must not create a second authorization'],
  ['idempotentFulfillNoOp', 'Re-fulfilling a settled trade must be a no-op'],
];
for (const [key, label] of concurrencyChecks) {
  if (concurrency[key] !== true) fail(`${label} (market.concurrency.${key} !== true).`);
}
if (body.business?.listBlocked !== true) fail('Business listing was not blocked as expected.');
const brandContent = body.brandContent;
if (!brandContent) fail('Response is missing the Brand content proof.');
const brandChecks = [
  'nonBrandCreateBlocked', 'privateBeforeBroadcast', 'selfApprovalBlocked', 'reviewRequiredBeforeAssignment',
  'preparedBroadcastCreated', 'preparedBroadcastSigned', 'preparedBrandPhotoExcludedFromGallery',
  'liveFallbackBroadcastCreated', 'liveFallbackKeptTurnActive', 'liveFallbackPhotoExcludedFromGallery',
  'liveFallbackDeniedAfterSlot', 'assetReusedInLaterSlot', 'assetDeletedAfterLastUse',
];
for (const key of brandChecks) {
  if (brandContent[key] !== true) fail(`Brand content check failed (brandContent.${key} !== true).`);
}
const moderation = body.moderation;
if (!moderation) fail('Response is missing the moderation proof.');
const moderationChecks = [
  'selfReportBlocked', 'belowThresholdVisible', 'duplicateReportIgnored', 'thresholdHidesPhoto',
  'hiddenLeavesDetails', 'hiddenEngageBlocked', 'ownerSeesHiddenStatus', 'ownerAppealFiled',
  'nonModeratorQueueBlocked', 'queueListsReportedPhoto', 'restoreMakesVisible', 'restoreGrantsAppeal',
  'blockHidesAuthor', 'blockOnlyForBlocker', 'unblockRestores', 'restoredPhotoStartsFresh',
  'minorReportHidesImmediately', 'removedImageDeniedToOwner', 'moderatorCanSignRemoved',
  'suspendedStateVisible', 'suspensionBlocksJoin', 'suspendedCanAppeal', 'sameModeratorAppealBlocked',
  'secondModeratorLiftsSuspension', 'scanBlockedEndsTurn', 'scanBlockedPublishRejected',
  'queueListsBlockedUpload', 'unscannedPublishNeedsReview',
];
for (const key of moderationChecks) {
  if (moderation[key] !== true) fail(`Moderation check failed (moderation.${key} !== true).`);
}

console.log('[e2e:cloud] Inventory proof passed: queue and storage are back to baseline.');
