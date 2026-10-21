import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

// ============================================================================
// one-shot-e2e
//
// Fail-closed, operator-gated end-to-end test for the global One-Shot flow.
// It exercises the REAL production path (queue join, 60s slot activation,
// photo publish via storage, vote/view engagement, market settlement) against
// the cloud BEFORE launch, then cleans up every trace it created.
//
// Authorization chain (ALL gates must hold, fail-closed):
//   1. x-e2e-secret header === ONE_APP_E2E_SECRET env (set only in dev)
//   2. Bearer JWT is a valid, non-anonymous session
//   3. That user is registered in public.one_shot_e2e_operators
//   4. SUPABASE_URL points at the approved dev project
//   5. DB flag one_shot_settings.e2e_enabled is true inside its time window
//      (set by this function at run start, auto-expires if the run crashes)
//
// Fixtures: 20 private admin accounts (fake E.164 phone + phone_confirm) that
// run the real private path (phone verification, lifetime shot, phone-claim),
// plus 2 approved business accounts for the secondary and Brand-content checks.
// No SMS is ever sent.
// ============================================================================

const jsonHeaders = { 'Content-Type': 'application/json' };
const DEV_PROJECT_REF = 'evtqswcjkpleoianiztd';
const E2E_WINDOW_MINUTES = 15;
// 20 private fixtures: p1 becomes active on join, so p12 lands at waiting
// position 11 (seller) and p13 at position 12 (buyer) — both > 10 (protected).
// p14..p20 are the P4 concurrency fixtures (sellers at 13..15, buyers behind them).
const PRIVATE_FIXTURE_COUNT = 20;

// Minimal valid 1x1 JPEG (well under the 10MB bucket limit, image/jpeg).
const TINY_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

function response(status: number, body: unknown, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...jsonHeaders, ...extra } });
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function makeUserClient(url: string, anonKey: string, accessToken: string): SupabaseClient {
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

interface FixtureUser {
  userId: string;
  email: string;
  phone: string | null;
  kind: 'private' | 'business';
  accessToken: string;
  client: SupabaseClient;
  entryId: string | null;
  entryStatus: string | null;
}

interface E2eResult {
  fixtures: number;
  published: number;
  engagement: {
    galleryLoadNoView: boolean;
    singleView: boolean;
    repeatViewIdempotent: boolean;
    selfViewNoEffect: boolean;
    singleVote: boolean;
    repeatVoteIdempotent: boolean;
    selfVoteBlocked: boolean;
    anonVoteBlocked: boolean;
    viewsDontReorder: boolean;
    expiredEngageBlocked: boolean;
    expiredHiddenFromGallery: boolean;
    expiredVisibleInMyShot: boolean;
    concurrentVotesCounted: boolean;
    photo1Votes: number;
    photo1Views: number;
    photo2Views: number;
  };
  market: {
    sellerId: string;
    buyerId: string;
    authorizationId: string;
    settled: boolean;
    pricing: {
      currency: string;
      feePercent: number;
      minPrice: number;
      price: number;
      fee: number;
      sellerNet: number;
      simulated: boolean;
    };
    interestOnlyNotBuyable: boolean;
    concurrency: {
      raceWinnerCounted: boolean;
      raceLoserBlocked: boolean;
      raceListingSold: boolean;
      raceSingleAuthorization: boolean;
      staleSettlementBlocked: boolean;
      staleListingStillOpen: boolean;
      retryAfterDropBlocked: boolean;
      retryNoSecondAuthorization: boolean;
      idempotentFulfillNoOp: boolean;
    };
  };
  business: { userId: string; kind: string; listBlocked: boolean };
  brandContent: BrandContentResult;
  storage: {
    httpUpload: boolean;
    foreignDraftDenied: boolean;
    signedLinkShortLived: boolean;
    publishedImageDownloaded: boolean;
    expiredPublicAccessDenied: boolean;
  };
  moderation: ModerationResult;
  inventory: {
    entriesBefore: number;
    entriesAfter: number;
    objectsBefore: number;
    objectsAfter: number;
    brandObjectsBefore: number;
    brandObjectsAfter: number;
    fixtureUsersAfter: number;
  };
}

interface BrandContentResult {
  nonBrandCreateBlocked: boolean;
  privateBeforeBroadcast: boolean;
  selfApprovalBlocked: boolean;
  reviewRequiredBeforeAssignment: boolean;
  preparedBroadcastCreated: boolean;
  preparedBroadcastSigned: boolean;
  preparedBrandPhotoExcludedFromGallery: boolean;
  liveFallbackBroadcastCreated: boolean;
  liveFallbackKeptTurnActive: boolean;
  liveFallbackPhotoExcludedFromGallery: boolean;
  liveFallbackDeniedAfterSlot: boolean;
  assetReusedInLaterSlot: boolean;
  assetDeletedAfterLastUse: boolean;
}

async function rpcOrThrow<T>(client: SupabaseClient, name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = params ? await client.rpc(name, params) : await client.rpc(name);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data as T;
}

async function countStorageFiles(serviceClient: SupabaseClient, bucket: string, prefix = ''): Promise<number> {
  const { data, error } = await serviceClient.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error) throw new Error(`inventory(${bucket}/${prefix}): ${error.message}`);
  let count = 0;
  for (const item of data ?? []) {
    if (item.id) count++;
    else count += await countStorageFiles(serviceClient, bucket, prefix ? `${prefix}/${item.name}` : item.name);
  }
  return count;
}

interface ModerationResult {
  selfReportBlocked: boolean;
  belowThresholdVisible: boolean;
  duplicateReportIgnored: boolean;
  thresholdHidesPhoto: boolean;
  hiddenLeavesDetails: boolean;
  hiddenEngageBlocked: boolean;
  ownerSeesHiddenStatus: boolean;
  ownerAppealFiled: boolean;
  nonModeratorQueueBlocked: boolean;
  queueListsReportedPhoto: boolean;
  restoreMakesVisible: boolean;
  restoreGrantsAppeal: boolean;
  blockHidesAuthor: boolean;
  blockOnlyForBlocker: boolean;
  unblockRestores: boolean;
  restoredPhotoStartsFresh: boolean;
  minorReportHidesImmediately: boolean;
  removedImageDeniedToOwner: boolean;
  moderatorCanSignRemoved: boolean;
  suspendedStateVisible: boolean;
  suspensionBlocksJoin: boolean;
  suspendedCanAppeal: boolean;
  sameModeratorAppealBlocked: boolean;
  secondModeratorLiftsSuspension: boolean;
  scanBlockedEndsTurn: boolean;
  scanBlockedPublishRejected: boolean;
  queueListsBlockedUpload: boolean;
  unscannedPublishNeedsReview: boolean;
}

function check(ok: boolean, message: string): true {
  if (!ok) throw new Error(`moderation: ${message}`);
  return true;
}

async function rejects(work: Promise<unknown>, pattern: RegExp): Promise<boolean> {
  try {
    await work;
    return false;
  } catch (error) {
    return error instanceof Error && pattern.test(error.message);
  }
}

async function latestGalleryIds(fixture: FixtureUser): Promise<string[]> {
  const gallery = await rpcOrThrow<Array<{ id: string }>>(fixture.client, 'one_shot_gallery', { p_sort: 'latest' });
  return gallery.map((photo) => photo.id);
}

async function moderationStatus(serviceClient: SupabaseClient, photoId: string) {
  const { data, error } = await serviceClient.from('one_shot_photos')
    .select('moderation_status, moderation_reason, needs_review').eq('id', photoId).single();
  if (error || !data) throw new Error(`moderation: photo read failed: ${error?.message ?? ''}`);
  return data as { moderation_status: string; moderation_reason: string | null; needs_review: boolean };
}

async function activeFixture(serviceClient: SupabaseClient, fixtures: FixtureUser[]) {
  const { data, error } = await serviceClient.from('one_shot_entries').select('id, user_id')
    .eq('status', 'active').in('user_id', fixtures.map((f) => f.userId)).maybeSingle();
  if (error || !data) throw new Error(`moderation: no active fixture entry (${error?.message ?? 'none'})`);
  const fixture = fixtures.find((f) => f.userId === data.user_id);
  if (!fixture) throw new Error('moderation: active entry does not belong to a fixture');
  return { fixture, entryId: data.id as string };
}

async function uploadTinyJpeg(fixture: FixtureUser, entryId: string, storagePaths: string[]): Promise<void> {
  const path = `${fixture.userId}/${entryId}.jpg`;
  const { error } = await fixture.client.storage.from('one-shot-photos')
    .upload(path, base64ToBytes(TINY_JPEG_BASE64), { contentType: 'image/jpeg', upsert: false });
  if (error) throw new Error(`moderation: upload(${fixture.email}): ${error.message}`);
  storagePaths.push(path);
}

// Uses photo1 (owned by p1, still publicly visible). p19/p20 become moderators.
async function runModerationChecks(
  serviceClient: SupabaseClient, fixtures: FixtureUser[], photo1: string, storagePaths: string[],
): Promise<ModerationResult> {
  const owner = fixtures[0];
  const [reporter1, reporter2, reporter3] = [fixtures[2], fixtures[3], fixtures[4]];
  const viewer = fixtures[5];
  const minorReporter = fixtures[6];
  const blocker = fixtures[7];
  const bystander = fixtures[8];
  const lateReporter = fixtures[9];
  const moderatorB = fixtures[18];
  const moderatorA = fixtures[19];
  const photo1Path = `${owner.userId}/${owner.entryId}.jpg`;
  const report = (fixture: FixtureUser, reason: string) =>
    rpcOrThrow<{ status: string }>(fixture.client, 'report_one_shot_photo', { p_photo_id: photo1, p_reason: reason });

  // Reports and automatic hiding.
  const selfReportBlocked = check(await rejects(report(owner, 'spam'), /own photo/), 'owner could report own photo');
  await report(reporter1, 'spam');
  const belowThresholdVisible = check((await latestGalleryIds(viewer)).includes(photo1), 'hidden below threshold');
  const duplicate = await report(reporter1, 'spam');
  const duplicateReportIgnored = check(duplicate.status === 'already_reported', `duplicate report status ${duplicate.status}`);
  await report(reporter2, 'harassment');
  await report(reporter3, 'spam');
  const afterThreshold = await moderationStatus(serviceClient, photo1);
  const thresholdHidesPhoto = check(afterThreshold.moderation_status === 'hidden'
    && !(await latestGalleryIds(viewer)).includes(photo1), `threshold did not hide (${afterThreshold.moderation_status})`);
  const hiddenLeavesDetails = check(
    (await rpcOrThrow<unknown>(viewer.client, 'one_shot_photo', { p_photo_id: photo1 })) === null, 'hidden photo details still public');
  const hiddenEngageBlocked = check(await rejects(
    rpcOrThrow(viewer.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'view' }), /under review/),
    'hidden photo still accepted a view');
  const ownerHistory = await rpcOrThrow<Array<{ id: string; moderation_status: string; moderation_reason: string | null }>>(
    owner.client, 'one_shot_my_photos');
  const ownHidden = ownerHistory.find((photo) => photo.id === photo1);
  const ownerSeesHiddenStatus = check(ownHidden?.moderation_status === 'hidden' && ownHidden.moderation_reason === 'spam',
    `owner status ${ownHidden?.moderation_status}/${ownHidden?.moderation_reason}`);
  const photoAppeal = await rpcOrThrow<{ status: string }>(owner.client, 'appeal_one_shot_photo',
    { p_photo_id: photo1, p_statement: 'E2E appeal: this is an ordinary holiday photo.' });
  const ownerAppealFiled = check(photoAppeal.status === 'pending', `photo appeal status ${photoAppeal.status}`);

  // Moderator review and restore.
  const { error: moderatorError } = await serviceClient.from('one_shot_moderators')
    .insert({ user_id: moderatorA.userId, role: 'owner', note: 'E2E moderator A' });
  if (moderatorError) throw new Error(`moderation: add moderator A: ${moderatorError.message}`);
  const nonModeratorQueueBlocked = check(await rejects(
    rpcOrThrow(viewer.client, 'one_shot_moderation_queue'), /Moderator access required/), 'non-moderator read the queue');
  type Queue = {
    photos: Array<{ id: string; reports: { open: number }; appeal: unknown }>;
    blocked_uploads: Array<{ entry_id: string }>;
  };
  const queue = await rpcOrThrow<Queue>(moderatorA.client, 'one_shot_moderation_queue');
  const queued = queue.photos.find((item) => item.id === photo1);
  const queueListsReportedPhoto = check(queued?.reports.open === 3 && !!queued.appeal,
    `queue entry reports=${queued?.reports.open} appeal=${!!queued?.appeal}`);
  await rpcOrThrow(moderatorA.client, 'moderate_one_shot_photo',
    { p_photo_id: photo1, p_action: 'restore', p_note: 'E2E restore' });
  const restoreMakesVisible = check((await latestGalleryIds(viewer)).includes(photo1), 'restore did not make the photo visible');
  const restoredHistory = await rpcOrThrow<Array<{ id: string; appeal_status: string | null }>>(owner.client, 'one_shot_my_photos');
  const restoreGrantsAppeal = check(restoredHistory.find((photo) => photo.id === photo1)?.appeal_status === 'granted',
    'restore did not settle the appeal');

  // Blocks affect only the blocker.
  await rpcOrThrow(blocker.client, 'block_one_shot_author', { p_photo_id: photo1 });
  const blockHidesAuthor = check(!(await latestGalleryIds(blocker)).includes(photo1), 'blocked author still visible');
  const blockOnlyForBlocker = check((await latestGalleryIds(bystander)).includes(photo1), 'block leaked to another viewer');
  const blocks = await rpcOrThrow<Array<{ id: string }>>(blocker.client, 'one_shot_my_blocks');
  if (blocks.length !== 1) throw new Error(`moderation: expected 1 block, got ${blocks.length}`);
  await rpcOrThrow(blocker.client, 'unblock_one_shot_user', { p_block_id: blocks[0].id });
  const unblockRestores = check((await latestGalleryIds(blocker)).includes(photo1), 'unblock did not restore visibility');

  // Reports before the review no longer count; a minor-safety report hides immediately.
  await report(lateReporter, 'violence');
  const restoredPhotoStartsFresh = check((await moderationStatus(serviceClient, photo1)).moderation_status === 'visible',
    'old reports still counted after restore');
  await report(minorReporter, 'minor_safety');
  const afterMinor = await moderationStatus(serviceClient, photo1);
  const minorReportHidesImmediately = check(afterMinor.moderation_status === 'hidden' && afterMinor.moderation_reason === 'minor_safety',
    `minor report status ${afterMinor.moderation_status}/${afterMinor.moderation_reason}`);

  // Removal: owner loses image access, moderators keep it for evidence.
  await rpcOrThrow(moderatorA.client, 'moderate_one_shot_photo',
    { p_photo_id: photo1, p_action: 'remove', p_reason: 'minor_safety', p_note: 'E2E removal' });
  const removedImageDeniedToOwner = check((await rpcOrThrow<unknown>(serviceClient, 'resolve_one_shot_image',
    { p_path: photo1Path, p_user_id: owner.userId })) === null, 'owner can still sign a removed photo');
  const moderatorImage = await rpcOrThrow<{ path: string } | null>(serviceClient, 'resolve_one_shot_image',
    { p_path: photo1Path, p_user_id: moderatorA.userId });
  const moderatorCanSignRemoved = check(moderatorImage?.path === photo1Path, 'moderator cannot sign a removed photo');

  // Suspension, appeal and the different-moderator rule.
  if (!owner.entryId) throw new Error('moderation: owner entry missing');
  const suspensionId = await rpcOrThrow<string>(moderatorA.client, 'suspend_one_shot_author',
    { p_entry_id: owner.entryId, p_reason: 'minor_safety', p_note: 'E2E suspension', p_days: 7 });
  type AccountState = { account: { eligible: boolean; suspended: boolean; suspension: { id: string } | null } | null };
  const suspendedState = await rpcOrThrow<AccountState>(owner.client, 'one_shot_state');
  const suspendedStateVisible = check(suspendedState.account?.suspended === true && suspendedState.account.eligible === false
    && suspendedState.account.suspension?.id === suspensionId, 'suspension not visible in account state');
  const suspensionBlocksJoin = check(await rejects(rpcOrThrow(owner.client, 'join_one_shot'), /suspended/),
    'suspended account could join');
  const suspensionAppeal = await rpcOrThrow<{ id: string; status: string }>(owner.client, 'appeal_one_shot_suspension',
    { p_statement: 'E2E appeal: please review this suspension.' });
  const suspendedCanAppeal = check(suspensionAppeal.status === 'pending', `suspension appeal status ${suspensionAppeal.status}`);
  const { error: moderatorBError } = await serviceClient.from('one_shot_moderators')
    .insert({ user_id: moderatorB.userId, role: 'moderator', note: 'E2E moderator B' });
  if (moderatorBError) throw new Error(`moderation: add moderator B: ${moderatorBError.message}`);
  const sameModeratorAppealBlocked = check(await rejects(rpcOrThrow(moderatorA.client, 'decide_one_shot_appeal',
    { p_appeal_id: suspensionAppeal.id, p_decision: 'granted' }), /different moderator/),
    'original moderator decided the appeal');
  await rpcOrThrow(moderatorB.client, 'decide_one_shot_appeal',
    { p_appeal_id: suspensionAppeal.id, p_decision: 'granted', p_note: 'E2E second review' });
  const liftedState = await rpcOrThrow<AccountState>(owner.client, 'one_shot_state');
  const secondModeratorLiftsSuspension = check(liftedState.account?.suspended === false, 'granted appeal did not lift the suspension');

  // Automatic scan: a blocked verdict ends the turn and cannot be published.
  const scanned = await activeFixture(serviceClient, fixtures);
  await uploadTinyJpeg(scanned.fixture, scanned.entryId, storagePaths);
  const target = await rpcOrThrow<{ path: string } | null>(serviceClient, 'one_shot_scan_target',
    { p_entry_id: scanned.entryId, p_user_id: scanned.fixture.userId });
  if (!target?.path) throw new Error('moderation: scan target not resolved');
  await rpcOrThrow(serviceClient, 'record_one_shot_scan', {
    p_entry_id: scanned.entryId, p_user_id: scanned.fixture.userId, p_provider: 'e2e',
    p_verdict: 'blocked', p_reason: 'sexual', p_scores: { sexual: 0.99 },
  });
  const { data: blockedEntry, error: blockedEntryError } = await serviceClient.from('one_shot_entries')
    .select('status').eq('id', scanned.entryId).single();
  if (blockedEntryError || !blockedEntry) throw new Error(`moderation: blocked entry read failed: ${blockedEntryError?.message ?? ''}`);
  const scanBlockedEndsTurn = check(blockedEntry.status === 'expired', `blocked entry status ${blockedEntry.status}`);
  const scanBlockedPublishRejected = check(await rejects(rpcOrThrow(scanned.fixture.client, 'publish_one_shot',
    { p_entry_id: scanned.entryId }), /blocked by the automatic safety check/), 'blocked upload was published');
  const afterScanQueue = await rpcOrThrow<Queue>(moderatorA.client, 'one_shot_moderation_queue');
  const queueListsBlockedUpload = check(afterScanQueue.blocked_uploads.some((item) => item.entry_id === scanned.entryId),
    'blocked upload missing from moderation queue');

  // Fail-open: publishing without any scan succeeds but is queued for review.
  const unscanned = await activeFixture(serviceClient, fixtures);
  await uploadTinyJpeg(unscanned.fixture, unscanned.entryId, storagePaths);
  const unscannedPhoto = await rpcOrThrow<string>(unscanned.fixture.client, 'publish_one_shot', { p_entry_id: unscanned.entryId });
  const unscannedPublishNeedsReview = check((await moderationStatus(serviceClient, unscannedPhoto)).needs_review === true,
    'unscanned photo was not queued for review');

  return {
    selfReportBlocked, belowThresholdVisible, duplicateReportIgnored, thresholdHidesPhoto, hiddenLeavesDetails,
    hiddenEngageBlocked, ownerSeesHiddenStatus, ownerAppealFiled, nonModeratorQueueBlocked, queueListsReportedPhoto,
    restoreMakesVisible, restoreGrantsAppeal, blockHidesAuthor, blockOnlyForBlocker, unblockRestores,
    restoredPhotoStartsFresh, minorReportHidesImmediately, removedImageDeniedToOwner, moderatorCanSignRemoved,
    suspendedStateVisible, suspensionBlocksJoin, suspendedCanAppeal, sameModeratorAppealBlocked,
    secondModeratorLiftsSuspension, scanBlockedEndsTurn, scanBlockedPublishRejected, queueListsBlockedUpload,
    unscannedPublishNeedsReview,
  };
}

async function runBrandContentChecks(
  serviceClient: SupabaseClient,
  url: string,
  anonKey: string,
  fixtures: FixtureUser[],
  userIds: string[],
  storagePaths: string[],
  brandStoragePaths: string[],
): Promise<BrandContentResult> {
  const preparedBrand = fixtures[20];
  const liveBrand = fixtures[21];
  const moderator = fixtures[19];
  if (!preparedBrand?.entryId || !liveBrand?.entryId) throw new Error('brand: business fixture entries missing');

  const blockedCreate = await rejects(rpcOrThrow(preparedBrand.client, 'create_one_shot_brand_asset', {
    p_media_type: 'photo', p_declared_size_bytes: 4, p_declared_duration_ms: null,
  }), /Only approved brands/);
  if (blockedCreate) throw new Error('brand: approved business was blocked from creating an asset');
  const nonBrandCreateBlocked = await rejects(rpcOrThrow(fixtures[0].client, 'create_one_shot_brand_asset', {
    p_media_type: 'photo', p_declared_size_bytes: 4, p_declared_duration_ms: null,
  }), /Only approved brands/);
  if (!nonBrandCreateBlocked) throw new Error('brand: private account created Brand media');

  const initialState = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(
    preparedBrand.client, 'one_shot_state');
  const preparedEntryId = initialState.entry?.id;
  if (!preparedEntryId || initialState.entry?.status !== 'waiting') {
    throw new Error(`brand: prepared Brand entry must wait (status=${initialState.entry?.status ?? 'none'})`);
  }
  await rpcOrThrow(serviceClient, 'e2e_mark_brand_slot', { p_entry_id: preparedEntryId, p_user_ids: userIds });

  const jpeg = base64ToBytes(TINY_JPEG_BASE64);
  const asset = await rpcOrThrow<{ id: string; storage_path: string; status: string }>(
    preparedBrand.client, 'create_one_shot_brand_asset', {
      p_media_type: 'photo', p_declared_size_bytes: jpeg.byteLength, p_declared_duration_ms: null,
    });
  brandStoragePaths.push(asset.storage_path);
  const { error: uploadError } = await preparedBrand.client.storage.from('one-shot-brand-media')
    .upload(asset.storage_path, jpeg, { contentType: 'image/jpeg', upsert: false });
  if (uploadError) throw new Error(`brand: prepared asset upload failed: ${uploadError.message}`);
  await rpcOrThrow(preparedBrand.client, 'submit_one_shot_brand_asset', { p_asset_id: asset.id });

  const privateBeforeBroadcast = (await requestImageUrl(url, anonKey, asset.storage_path)).status === 404;
  if (!privateBeforeBroadcast) throw new Error('brand: unapproved asset was publicly signable');
  const selfApprovalBlocked = await rejects(rpcOrThrow(preparedBrand.client, 'review_one_shot_brand_asset', {
    p_asset_id: asset.id, p_decision: 'ready', p_note: 'self-approval E2E check',
  }), /Only approved moderators/);
  if (!selfApprovalBlocked) throw new Error('brand: asset owner approved their own media');
  const reviewRequiredBeforeAssignment = await rejects(rpcOrThrow(preparedBrand.client, 'assign_one_shot_brand_asset', {
    p_entry_id: preparedEntryId, p_asset_id: asset.id,
  }), /approved before assignment/);
  if (!reviewRequiredBeforeAssignment) throw new Error('brand: unreviewed asset was assigned');
  const pendingModeratorPreview = await requestImageUrl(url, anonKey, asset.storage_path, moderator.accessToken);
  if (!pendingModeratorPreview.ok) throw new Error(`brand: moderator preview failed (${pendingModeratorPreview.status})`);
  await rpcOrThrow(moderator.client, 'review_one_shot_brand_asset', {
    p_asset_id: asset.id, p_decision: 'ready', p_note: 'E2E manual approval',
  });
  const { data: reviewedAsset, error: reviewedAssetError } = await serviceClient.from('one_shot_brand_assets')
    .select('status').eq('id', asset.id).single();
  if (reviewedAssetError || reviewedAsset?.status !== 'ready') {
    throw new Error(`brand: moderator approval did not set ready (${reviewedAssetError?.message ?? reviewedAsset?.status})`);
  }
  const { count: reviewCount, error: reviewCountError } = await serviceClient.from('one_shot_brand_asset_reviews')
    .select('*', { count: 'exact', head: true }).eq('asset_id', asset.id).eq('decision', 'ready');
  if (reviewCountError || reviewCount !== 1) throw new Error(`brand: expected one audit row (${reviewCountError?.message ?? reviewCount})`);
  await rpcOrThrow(preparedBrand.client, 'assign_one_shot_brand_asset', {
    p_entry_id: preparedEntryId, p_asset_id: asset.id,
  });

  await rpcOrThrow(serviceClient, 'e2e_activate_brand_slot', { p_entry_id: preparedEntryId, p_user_ids: userIds });
  const preparedBroadcast = await rpcOrThrow<{
    id: string; entry_id: string; media_type: string; storage_bucket: string; storage_path: string; visible_until: string;
  } | null>(preparedBrand.client, 'one_shot_current_brand_broadcast');
  const preparedBroadcastCreated = !!preparedBroadcast && preparedBroadcast.entry_id === preparedEntryId
    && preparedBroadcast.media_type === 'photo' && preparedBroadcast.storage_bucket === 'one-shot-brand-media'
    && preparedBroadcast.storage_path === asset.storage_path;
  if (!preparedBroadcastCreated) throw new Error('brand: prepared asset was not broadcast on slot activation');
  const preparedLink = await requestImageUrl(url, anonKey, asset.storage_path);
  const preparedBroadcastSigned = preparedLink.ok;
  if (!preparedBroadcastSigned) throw new Error(`brand: active prepared media could not be signed (${preparedLink.status})`);
  const { data: preparedPhoto, error: preparedPhotoError } = await serviceClient.from('one_shot_photos')
    .select('id').eq('entry_id', preparedEntryId).maybeSingle();
  if (preparedPhotoError) throw new Error(`brand: prepared photo lookup failed: ${preparedPhotoError.message}`);
  const preparedGallery = await latestGalleryIds(preparedBrand);
  const preparedBrandPhotoExcludedFromGallery = !preparedPhoto && !preparedGallery.includes(preparedBroadcast.id);
  if (!preparedBrandPhotoExcludedFromGallery) throw new Error('brand: prepared asset entered user photo discovery');

  await rpcOrThrow(liveBrand.client, 'join_one_shot');
  const liveWaitingState = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(liveBrand.client, 'one_shot_state');
  const liveEntryId = liveWaitingState.entry?.id;
  if (!liveEntryId || liveWaitingState.entry?.status !== 'waiting') {
    throw new Error(`brand: second business did not wait behind first slot (${liveWaitingState.entry?.status ?? 'none'})`);
  }
  await rpcOrThrow(serviceClient, 'e2e_mark_brand_slot', { p_entry_id: liveEntryId, p_user_ids: userIds });
  await rpcOrThrow(serviceClient, 'e2e_finish_brand_slot', { p_entry_id: preparedEntryId, p_user_ids: userIds });
  if ((await requestImageUrl(url, anonKey, asset.storage_path)).status !== 404) {
    throw new Error('brand: prepared media remained signable after its first slot');
  }

  const liveState = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(liveBrand.client, 'one_shot_state');
  if (liveState.entry?.id !== liveEntryId || liveState.entry.status !== 'active') {
    throw new Error(`brand: live fallback slot did not activate (${liveState.entry?.status ?? 'none'})`);
  }
  const livePath = `${liveBrand.userId}/${liveEntryId}.jpg`;
  storagePaths.push(livePath);
  const { error: liveUploadError } = await liveBrand.client.storage.from('one-shot-photos')
    .upload(livePath, jpeg, { contentType: 'image/jpeg', upsert: false });
  if (liveUploadError) throw new Error(`brand: live photo upload failed: ${liveUploadError.message}`);
  await rpcOrThrow(serviceClient, 'record_one_shot_scan', {
    p_entry_id: liveEntryId, p_user_id: liveBrand.userId, p_provider: 'e2e',
    p_verdict: 'passed', p_reason: null, p_scores: {},
  });
  await rpcOrThrow(liveBrand.client, 'publish_one_shot_brand_live_photo', { p_entry_id: liveEntryId });
  const liveAfterPublish = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(liveBrand.client, 'one_shot_state');
  const liveFallbackKeptTurnActive = liveAfterPublish.entry?.id === liveEntryId && liveAfterPublish.entry.status === 'active';
  if (!liveFallbackKeptTurnActive) throw new Error('brand: live photo ended the 60-second slot early');
  const { data: livePhotoRow, error: livePhotoError } = await serviceClient.from('one_shot_photos')
    .select('id').eq('entry_id', liveEntryId).maybeSingle();
  if (livePhotoError) throw new Error(`brand: live photo gallery lookup failed: ${livePhotoError.message}`);
  const liveGallery = await latestGalleryIds(liveBrand);
  const liveFallbackPhotoExcludedFromGallery = !livePhotoRow && !liveGallery.includes(liveEntryId);
  if (!liveFallbackPhotoExcludedFromGallery) throw new Error('brand: live fallback entered user photo discovery');
  const liveSigned = await requestImageUrl(url, anonKey, livePath);
  const liveFallbackBroadcastCreated = liveSigned.ok;
  if (!liveFallbackBroadcastCreated) throw new Error(`brand: live fallback was not signable (${liveSigned.status})`);

  await rpcOrThrow(preparedBrand.client, 'join_one_shot');
  const reusedWaiting = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(
    preparedBrand.client, 'one_shot_state');
  const reusedEntryId = reusedWaiting.entry?.id;
  if (!reusedEntryId || reusedWaiting.entry?.status !== 'waiting') {
    throw new Error(`brand: original brand could not rejoin behind live slot (${reusedWaiting.entry?.status ?? 'none'})`);
  }
  await rpcOrThrow(serviceClient, 'e2e_mark_brand_slot', { p_entry_id: reusedEntryId, p_user_ids: userIds });
  await rpcOrThrow(preparedBrand.client, 'assign_one_shot_brand_asset', {
    p_entry_id: reusedEntryId, p_asset_id: asset.id,
  });
  await rpcOrThrow(serviceClient, 'e2e_finish_brand_slot', { p_entry_id: liveEntryId, p_user_ids: userIds });
  await rpcOrThrow(serviceClient, 'e2e_finish_brand_slot', { p_entry_id: reusedEntryId, p_user_ids: userIds });
  const { data: broadcasts, error: broadcastsError } = await serviceClient.from('one_shot_brand_broadcasts')
    .select('id, asset_id').eq('asset_id', asset.id);
  if (broadcastsError) throw new Error(`brand: broadcast reuse lookup failed: ${broadcastsError.message}`);
  const assetReusedInLaterSlot = broadcasts?.length === 2 && broadcasts[0].id !== broadcasts[1].id
    && broadcasts.every((broadcast) => broadcast.asset_id === asset.id);
  if (!assetReusedInLaterSlot) throw new Error(`brand: expected two separate uses of one asset, got ${broadcasts?.length ?? 0}`);
  const liveFallbackDeniedAfterSlot = (await requestImageUrl(url, anonKey, livePath)).status === 404;
  if (!liveFallbackDeniedAfterSlot) throw new Error('brand: live fallback remained signable after its slot ended');

  const retiredPath = await rpcOrThrow<string>(preparedBrand.client, 'retire_one_shot_brand_asset', { p_asset_id: asset.id });
  if (retiredPath !== asset.storage_path) throw new Error('brand: retired asset path did not match its original object');
  const { error: deleteError } = await preparedBrand.client.storage.from('one-shot-brand-media').remove([retiredPath]);
  if (deleteError) throw new Error(`brand: post-use media delete failed: ${deleteError.message}`);
  const { data: remainingFiles, error: remainingFilesError } = await serviceClient.storage
    .from('one-shot-brand-media').list(`brand/${preparedBrand.userId}`, { limit: 1000 });
  if (remainingFilesError) throw new Error(`brand: deleted file inventory failed: ${remainingFilesError.message}`);
  const assetDeletedAfterLastUse = !(remainingFiles ?? []).some((file) => file.name === `${asset.id}.jpg`);
  if (!assetDeletedAfterLastUse) throw new Error('brand: reusable asset file remained after final use');

  return {
    nonBrandCreateBlocked, privateBeforeBroadcast, selfApprovalBlocked, reviewRequiredBeforeAssignment,
    preparedBroadcastCreated, preparedBroadcastSigned, preparedBrandPhotoExcludedFromGallery,
    liveFallbackBroadcastCreated, liveFallbackKeptTurnActive, liveFallbackPhotoExcludedFromGallery,
    liveFallbackDeniedAfterSlot, assetReusedInLaterSlot, assetDeletedAfterLastUse,
  };
}

async function createFixtureUsers(
  serviceClient: SupabaseClient,
  url: string,
  anonKey: string,
  suffix: string,
): Promise<FixtureUser[]> {
  const password = `E2e-${crypto.randomUUID()}!`;
  const fixtures: FixtureUser[] = [];
  // Derive a per-run 2-digit seed so fixture phone numbers (and therefore their
  // HMAC phone_claims fingerprints) are unique across runs. This prevents a
  // stale phone_claims row from a previously crashed run from colliding.
  const runSeed = (parseInt(suffix.slice(0, 4), 16) % 90) + 10; // 10..99

  for (let i = 1; i <= PRIVATE_FIXTURE_COUNT; i++) {
    const email = `e2e-p${i}-${suffix}@e2e.invalid`;
    const phone = `+4179${runSeed}000${String(i).padStart(2, '0')}`;
    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      phone,
      email_confirm: true,
      phone_confirm: true,
    });
    if (error || !data.user) throw new Error(`createUser(p${i}): ${error?.message ?? 'no user'}`);
    // Sign in to obtain a real access token for the user-scoped client.
    const probe = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signIn, error: signInError } = await probe.auth.signInWithPassword({ email, password });
    if (signInError || !signIn.session?.access_token) {
      throw new Error(`signIn(p${i}): ${signInError?.message ?? 'no session'}`);
    }
    fixtures.push({
      userId: data.user.id,
      email,
      phone,
      kind: 'private',
      accessToken: signIn.session.access_token,
      client: makeUserClient(url, anonKey, signIn.session.access_token),
      entryId: null,
      entryStatus: null,
    });
  }

  // Business account: email- and phone-confirmed, then operator-approved.
  const bizEmail = `e2e-biz-${suffix}@e2e.invalid`;
  const bizPhone = `+4179${runSeed}00098`;
  const { data: biz, error: bizError } = await serviceClient.auth.admin.createUser({
    email: bizEmail,
    password,
    phone: bizPhone,
    email_confirm: true,
    phone_confirm: true,
  });
  if (bizError || !biz.user) throw new Error(`createUser(biz): ${bizError?.message ?? 'no user'}`);
  const { error: approvalError } = await serviceClient
    .from('one_shot_business_approvals')
    .insert({ user_id: biz.user.id, operator_note: 'E2E business fixture' });
  if (approvalError) throw new Error(`business approval: ${approvalError.message}`);
  const bizProbe = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: bizSignIn, error: bizSignInError } = await bizProbe.auth.signInWithPassword({ email: bizEmail, password });
  if (bizSignInError || !bizSignIn.session?.access_token) {
    throw new Error(`signIn(biz): ${bizSignInError?.message ?? 'no session'}`);
  }
  fixtures.push({
    userId: biz.user.id,
    email: bizEmail,
    phone: bizPhone,
    kind: 'business',
    accessToken: bizSignIn.session.access_token,
    client: makeUserClient(url, anonKey, bizSignIn.session.access_token),
    entryId: null,
    entryStatus: null,
  });

  const secondBizEmail = `e2e-biz-live-${suffix}@e2e.invalid`;
  const secondBizPhone = `+4179${runSeed}00099`;
  const { data: secondBiz, error: secondBizError } = await serviceClient.auth.admin.createUser({
    email: secondBizEmail,
    password,
    phone: secondBizPhone,
    email_confirm: true,
    phone_confirm: true,
  });
  if (secondBizError || !secondBiz.user) throw new Error(`createUser(second biz): ${secondBizError?.message ?? 'no user'}`);
  const { error: secondApprovalError } = await serviceClient
    .from('one_shot_business_approvals')
    .insert({ user_id: secondBiz.user.id, operator_note: 'E2E Brand live fallback fixture' });
  if (secondApprovalError) throw new Error(`second business approval: ${secondApprovalError.message}`);
  const secondBizProbe = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: secondBizSignIn, error: secondBizSignInError } = await secondBizProbe.auth.signInWithPassword({
    email: secondBizEmail, password,
  });
  if (secondBizSignInError || !secondBizSignIn.session?.access_token) {
    throw new Error(`signIn(second biz): ${secondBizSignInError?.message ?? 'no session'}`);
  }
  fixtures.push({
    userId: secondBiz.user.id,
    email: secondBizEmail,
    phone: secondBizPhone,
    kind: 'business',
    accessToken: secondBizSignIn.session.access_token,
    client: makeUserClient(url, anonKey, secondBizSignIn.session.access_token),
    entryId: null,
    entryStatus: null,
  });

  return fixtures;
}

async function joinAndReadState(fixtures: FixtureUser[]): Promise<void> {
  for (const fixture of fixtures) {
    const state = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(fixture.client, 'one_shot_state');
    fixture.entryId = state.entry?.id ?? null;
    fixture.entryStatus = state.entry?.status ?? null;
    await rpcOrThrow(fixture.client, 'join_one_shot');
    const after = await rpcOrThrow<{ entry: { id: string; status: string } | null }>(fixture.client, 'one_shot_state');
    fixture.entryId = after.entry?.id ?? fixture.entryId;
    fixture.entryStatus = after.entry?.status ?? fixture.entryStatus;
  }
}

async function requestImageUrl(url: string, anonKey: string, path: string, accessToken?: string): Promise<Response> {
  const headers: Record<string, string> = { apikey: anonKey, 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(`${url}/functions/v1/one-shot-image`, {
    method: 'POST', headers, body: JSON.stringify({ path }),
  });
}

async function publishForFixture(
  fixture: FixtureUser,
  url: string,
  anonKey: string,
  storagePaths: string[],
  draftViewer?: FixtureUser,
): Promise<{ photoId: string; foreignDraftDenied: boolean }> {
  if (!fixture.entryId) throw new Error(`publish: ${fixture.email} has no entry`);
  const state = await rpcOrThrow<{ entry: { id: string; status: string; deadline: string | null } | null }>(
    fixture.client, 'one_shot_state');
  const entry = state.entry;
  if (!entry || entry.status !== 'active') {
    throw new Error(`publish: ${fixture.email} entry is not active (status=${entry?.status ?? 'none'})`);
  }
  const path = `${fixture.userId}/${entry.id}.jpg`;
  storagePaths.push(path);
  const uploadResponse = await fetch(`${url}/storage/v1/object/one-shot-photos/${path}`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${fixture.accessToken}`,
      'Content-Type': 'image/jpeg',
      'x-upsert': 'false',
    },
    body: base64ToBytes(TINY_JPEG_BASE64),
  });
  if (!uploadResponse.ok) throw new Error(`upload(${fixture.email}) returned HTTP ${uploadResponse.status}`);
  let foreignDraftDenied = false;
  if (draftViewer) {
    const draftResponse = await requestImageUrl(url, anonKey, path, draftViewer.accessToken);
    foreignDraftDenied = draftResponse.status === 404;
    if (!foreignDraftDenied) throw new Error(`storage: foreign draft returned HTTP ${draftResponse.status}, expected 404`);
  }
  const photoId = await rpcOrThrow<string>(fixture.client, 'publish_one_shot', { p_entry_id: entry.id });
  return { photoId, foreignDraftDenied };
}

async function runE2e(
  serviceClient: SupabaseClient,
  url: string,
  anonKey: string,
): Promise<E2eResult> {
  const suffix = crypto.randomUUID().slice(0, 8);

  // Inventory baseline (global, before any fixture exists).
  const { count: entriesBefore, error: countBeforeError } = await serviceClient
    .from('one_shot_entries').select('*', { count: 'exact', head: true });
  if (countBeforeError) throw new Error(`inventory(before): ${countBeforeError.message}`);
  const objectsBefore = await countStorageFiles(serviceClient, 'one-shot-photos');
  const brandObjectsBefore = await countStorageFiles(serviceClient, 'one-shot-brand-media');

  // Precondition: no live (offered/active) entry may exist, otherwise p1 would
  // not be first to activate and all waiting positions would shift.
  const { count: liveBefore, error: liveBeforeError } = await serviceClient
    .from('one_shot_entries').select('*', { count: 'exact', head: true })
    .in('status', ['offered', 'active']);
  if (liveBeforeError) throw new Error(`precondition(live): ${liveBeforeError.message}`);
  if ((liveBefore ?? 0) > 0) {
    throw new Error(`Precondition failed: ${liveBefore} live queue entries exist; the global queue must be idle`);
  }
  const { count: waitingBefore, error: waitingBeforeError } = await serviceClient
    .from('one_shot_entries').select('*', { count: 'exact', head: true }).eq('status', 'waiting');
  if (waitingBeforeError) throw new Error(`precondition(waiting): ${waitingBeforeError.message}`);
  if ((waitingBefore ?? 0) > 0) {
    throw new Error(`Precondition failed: ${waitingBefore} waiting entries exist; the global queue must be empty`);
  }

  const fixtures = await createFixtureUsers(serviceClient, url, anonKey, suffix);
  const userIds = fixtures.map((f) => f.userId);
  const storagePaths: string[] = [];
  const brandStoragePaths: string[] = [];
  let expiredPublicAccessDenied = false;

  try {
    await joinAndReadState(fixtures);

    // --- Market pricing + settlement (positions 11/12, before any photo is published) ---
    // p1 is active, so waiting positions are p2..p13 = 1..12.
    const seller = fixtures[11]; // p12 -> waiting position 11
    const buyer = fixtures[12]; // p13 -> waiting position 12
    if (!seller.entryId || !buyer.entryId) throw new Error('market: seller/buyer entry missing');

    // Pricing info RPC (read-only, anon+authenticated): verify the configured
    // fee and minimum price that the UI displays.
    const pricing = await rpcOrThrow<{ currency: string; fee_percent: number; min_price: number }>(
      buyer.client, 'one_shot_market_pricing');
    if (pricing.currency !== 'CHF') throw new Error(`market: expected currency CHF, got ${pricing.currency}`);
    if (pricing.fee_percent !== 10) throw new Error(`market: expected fee_percent 10, got ${pricing.fee_percent}`);
    if (pricing.min_price !== 10) throw new Error(`market: expected min_price 10, got ${pricing.min_price}`);

    // Negative check: an interest-only listing (no price) must NOT be buyable.
    const interestOnlyListingId = await rpcOrThrow<string>(seller.client, 'list_one_shot_position');
    let interestOnlyNotBuyable = false;
    try {
      await rpcOrThrow(buyer.client, 'test_trade_one_shot_position', { p_listing_id: interestOnlyListingId });
    } catch (error) {
      interestOnlyNotBuyable = error instanceof Error && error.message.includes('no price');
    }
    if (!interestOnlyNotBuyable) throw new Error('market: interest-only listing was unexpectedly buyable');
    // Cancel the interest-only listing so the seller can list a priced one.
    await rpcOrThrow(seller.client, 'cancel_one_shot_listing');

    // Positive check: seller lists with a price, buyer buys via the real
    // test-trade RPC (simulated fee: buyer pays full price, seller nets price - fee).
    const tradePrice = 100;
    const listingId = await rpcOrThrow<string>(seller.client, 'list_one_shot_position', { p_price: tradePrice });
    const market = await rpcOrThrow<Array<{ id: string; position: number; price: number | null }>>(
      buyer.client, 'one_shot_market');
    const ownListing = market.find((l) => l.id === listingId);
    if (!ownListing) throw new Error('market: seller listing not visible in market');
    if (ownListing.price !== tradePrice) {
      throw new Error(`market: listing price mismatch (expected ${tradePrice}, got ${ownListing.price})`);
    }

    const trade = await rpcOrThrow<{
      authorization_id: string;
      simulated: boolean;
      currency: string;
      price: number;
      fee: number;
      seller_net: number;
    }>(buyer.client, 'test_trade_one_shot_position', { p_listing_id: listingId });
    if (trade.simulated !== true) throw new Error('market: trade was not marked simulated');
    if (trade.currency !== 'CHF') throw new Error(`market: expected currency CHF, got ${trade.currency}`);
    if (trade.price !== tradePrice) throw new Error(`market: expected price ${tradePrice}, got ${trade.price}`);
    if (trade.fee !== 10) throw new Error(`market: expected fee 10, got ${trade.fee}`);
    if (trade.seller_net !== 90) throw new Error(`market: expected seller_net 90, got ${trade.seller_net}`);

    // Settlement proof: the authorization row must be fulfilled.
    const { data: settled, error: settledError } = await serviceClient
      .from('one_shot_trade_authorizations').select('fulfilled_at').eq('id', trade.authorization_id).single();
    if (settledError || !settled?.fulfilled_at) {
      throw new Error(`market: settlement not recorded (${settledError?.message ?? 'null fulfilled_at'})`);
    }

    // --- Market concurrency (P4: race, stale settlement, retry, idempotency) ---
    // p14..p20 are all waiting positions > 10 (protected) and every buyer stands
    // behind its seller, so all guardrails hold. The race is serialized by the
    // `for update` row locks in test_trade_one_shot_position + the advisory lock
    // in swap_positions; exactly one buyer may win.
    const raceSeller = fixtures[13]; // p14 -> waiting position 13
    const raceWinner = fixtures[14]; // p15 -> waiting position 14
    const raceLoser = fixtures[15]; // p16 -> waiting position 15
    const staleSeller = fixtures[16]; // p17 -> waiting position 16
    const staleBuyer = fixtures[17]; // p18 -> waiting position 17
    const retrySeller = fixtures[18]; // p19 -> waiting position 18
    const retryBuyer = fixtures[19]; // p20 -> waiting position 19
    for (const f of [raceSeller, raceWinner, raceLoser, staleSeller, staleBuyer, retrySeller, retryBuyer]) {
      if (!f.entryId) throw new Error('concurrency: fixture entry missing');
    }

    // (1) Two buyers race for the same listing: exactly one wins.
    const raceListingId = await rpcOrThrow<string>(raceSeller.client, 'list_one_shot_position', { p_price: 50 });
    const raceResults = await Promise.allSettled([
      rpcOrThrow<{ authorization_id: string }>(raceWinner.client, 'test_trade_one_shot_position', { p_listing_id: raceListingId }),
      rpcOrThrow<{ authorization_id: string }>(raceLoser.client, 'test_trade_one_shot_position', { p_listing_id: raceListingId }),
    ]);
    const raceWins = raceResults.filter((r) => r.status === 'fulfilled');
    const raceLosses = raceResults.filter((r) => r.status === 'rejected');
    const raceWinnerCounted = raceWins.length === 1 && raceLosses.length === 1;
    if (!raceWinnerCounted) {
      throw new Error(`concurrency: race must yield exactly 1 winner, got ${raceWins.length} wins / ${raceLosses.length} losses`);
    }
    const raceLoserBlocked = raceLosses.every(
      (r) => r.reason instanceof Error && /no longer available|no longer waiting|standing behind|waiting position/i.test(r.reason.message));
    if (!raceLoserBlocked) {
      const msg = raceLosses[0].reason instanceof Error ? raceLosses[0].reason.message : String(raceLosses[0].reason);
      throw new Error(`concurrency: race loser was not blocked as expected (${msg})`);
    }
    const { data: raceListing, error: raceListingError } = await serviceClient
      .from('one_shot_listings').select('status').eq('id', raceListingId).single();
    if (raceListingError || !raceListing) throw new Error(`concurrency: race listing read failed: ${raceListingError?.message ?? ''}`);
    const raceListingSold = raceListing.status === 'sold';
    if (!raceListingSold) throw new Error(`concurrency: race listing not sold (status=${raceListing.status})`);
    const { count: raceAuthCount, error: raceAuthError } = await serviceClient
      .from('one_shot_trade_authorizations').select('*', { count: 'exact', head: true })
      .eq('listing_id', raceListingId);
    if (raceAuthError) throw new Error(`concurrency: race authorization count failed: ${raceAuthError.message}`);
    const raceSingleAuthorization = (raceAuthCount ?? 0) === 1;
    if (!raceSingleAuthorization) {
      throw new Error(`concurrency: race created ${raceAuthCount} authorizations, expected exactly 1`);
    }

    // (2) Position change during confirmation: a stale authorization (recorded
    //     seller_ticket no longer matches the seller's current ticket) must be
    //     rejected by swap_positions' re-validation — no settlement, listing open.
    const staleListingId = await rpcOrThrow<string>(staleSeller.client, 'list_one_shot_position', { p_price: 50 });
    const { data: staleSellerEntry, error: staleSellerEntryError } = await serviceClient
      .from('one_shot_entries').select('id, ticket').eq('user_id', staleSeller.userId).single();
    if (staleSellerEntryError || !staleSellerEntry) throw new Error(`concurrency: stale seller entry read failed: ${staleSellerEntryError?.message ?? ''}`);
    const { data: staleBuyerEntry, error: staleBuyerEntryError } = await serviceClient
      .from('one_shot_entries').select('id, ticket').eq('user_id', staleBuyer.userId).single();
    if (staleBuyerEntryError || !staleBuyerEntry) throw new Error(`concurrency: stale buyer entry read failed: ${staleBuyerEntryError?.message ?? ''}`);
    const { data: staleAuth, error: staleAuthError } = await serviceClient
      .from('one_shot_trade_authorizations')
      .insert({
        listing_id: staleListingId,
        buyer_id: staleBuyer.userId,
        buyer_entry_id: staleBuyerEntry.id,
        seller_ticket: staleSellerEntry.ticket + 1, // stale: seller "moved" after verification
        buyer_ticket: staleBuyerEntry.ticket,
        provider_reference: `sim-stale-${crypto.randomUUID()}`,
        verified_at: new Date().toISOString(),
      })
      .select('id')
      .single();
    if (staleAuthError || !staleAuth) throw new Error(`concurrency: stale authorization insert failed: ${staleAuthError?.message ?? ''}`);
    let staleSettlementBlocked = false;
    try {
      await rpcOrThrow(serviceClient, 'e2e_fulfill_one_shot_trade', { p_authorization_id: staleAuth.id });
    } catch (error) {
      staleSettlementBlocked = error instanceof Error && error.message.includes('changed; settlement must not proceed');
    }
    if (!staleSettlementBlocked) throw new Error('concurrency: stale settlement was not blocked');
    const { data: staleListingAfter, error: staleListingAfterError } = await serviceClient
      .from('one_shot_listings').select('status').eq('id', staleListingId).single();
    if (staleListingAfterError || !staleListingAfter) throw new Error(`concurrency: stale listing read failed: ${staleListingAfterError?.message ?? ''}`);
    const staleListingStillOpen = staleListingAfter.status === 'open';
    if (!staleListingStillOpen) throw new Error(`concurrency: stale listing was modified (status=${staleListingAfter.status})`);

    // (3) Retry after network drop: the buyer's second attempt on the already
    //     sold listing must be blocked (no double settlement, no 2nd auth row).
    const retryListingId = await rpcOrThrow<string>(retrySeller.client, 'list_one_shot_position', { p_price: 50 });
    const firstTrade = await rpcOrThrow<{ authorization_id: string }>(
      retryBuyer.client, 'test_trade_one_shot_position', { p_listing_id: retryListingId });
    let retryAfterDropBlocked = false;
    try {
      await rpcOrThrow(retryBuyer.client, 'test_trade_one_shot_position', { p_listing_id: retryListingId });
    } catch (error) {
      retryAfterDropBlocked = error instanceof Error && error.message.includes('no longer available');
    }
    if (!retryAfterDropBlocked) throw new Error('concurrency: retry after drop was not blocked');
    const { count: retryAuthCount, error: retryAuthError } = await serviceClient
      .from('one_shot_trade_authorizations').select('*', { count: 'exact', head: true })
      .eq('listing_id', retryListingId);
    if (retryAuthError) throw new Error(`concurrency: retry authorization count failed: ${retryAuthError.message}`);
    const retryNoSecondAuthorization = (retryAuthCount ?? 0) === 1;
    if (!retryNoSecondAuthorization) {
      throw new Error(`concurrency: retry created ${retryAuthCount} authorizations, expected exactly 1`);
    }

    // (4) Idempotent settlement: re-fulfilling an already settled authorization
    //     is a no-op (fulfilled_at guard) — no error, no state change.
    const { data: beforeFulfill, error: beforeFulfillError } = await serviceClient
      .from('one_shot_trade_authorizations').select('fulfilled_at').eq('id', firstTrade.authorization_id).single();
    if (beforeFulfillError || !beforeFulfill?.fulfilled_at) {
      throw new Error(`concurrency: pre-fulfill read failed (${beforeFulfillError?.message ?? 'null fulfilled_at'})`);
    }
    await rpcOrThrow(serviceClient, 'e2e_fulfill_one_shot_trade', { p_authorization_id: firstTrade.authorization_id });
    const { data: afterFulfill, error: afterFulfillError } = await serviceClient
      .from('one_shot_trade_authorizations').select('fulfilled_at').eq('id', firstTrade.authorization_id).single();
    if (afterFulfillError || !afterFulfill) throw new Error(`concurrency: post-fulfill read failed: ${afterFulfillError?.message ?? ''}`);
    const idempotentFulfillNoOp = afterFulfill.fulfilled_at === beforeFulfill.fulfilled_at;
    if (!idempotentFulfillNoOp) {
      throw new Error(`concurrency: re-fulfill changed state (${beforeFulfill.fulfilled_at} -> ${afterFulfill.fulfilled_at})`);
    }

    // --- Photo publishing (p1, p2) ---
    const photo1Result = await publishForFixture(fixtures[0], url, anonKey, storagePaths, fixtures[1]);
    const photo1 = photo1Result.photoId;
    const photo2Result = await publishForFixture(fixtures[1], url, anonKey, storagePaths);
    const photo2 = photo2Result.photoId;
    const photo1StoragePath = `${fixtures[0].userId}/${fixtures[0].entryId}.jpg`;
    const imageLinkResponse = await requestImageUrl(url, anonKey, photo1StoragePath);
    if (!imageLinkResponse.ok) throw new Error(`storage: published image signing returned HTTP ${imageLinkResponse.status}`);
    const imageLink = await imageLinkResponse.json() as { signedUrl?: unknown; validForMs?: unknown };
    const signedLinkShortLived = typeof imageLink.signedUrl === 'string'
      && typeof imageLink.validForMs === 'number'
      && imageLink.validForMs > 0
      && imageLink.validForMs <= 60_000
      && new URL(imageLink.signedUrl).origin === new URL(url).origin;
    if (!signedLinkShortLived) throw new Error('storage: signed image link was invalid or exceeded 60 seconds');
    const imageResponse = await fetch(imageLink.signedUrl as string);
    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    const expectedImageBytes = base64ToBytes(TINY_JPEG_BASE64);
    const publishedImageDownloaded = imageResponse.ok
      && (imageResponse.headers.get('content-type') ?? '').toLowerCase().startsWith('image/jpeg')
      && imageBytes.length === expectedImageBytes.length
      && imageBytes.every((byte, index) => byte === expectedImageBytes[index]);
    if (!publishedImageDownloaded) throw new Error(`storage: signed JPEG download returned HTTP ${imageResponse.status} or unexpected content`);

    // --- Vote/view engagement (P3: real-account semantics) ---
    // photo1 is owned by p1, photo2 by p2. The client only fires a 'view' on
    // deliberate detail opening, never on list rendering — we mirror that here.
    const owner1 = fixtures[0]; // p1, owns photo1
    const owner2 = fixtures[1]; // p2, owns photo2
    const engager = fixtures[2]; // p3, primary engager on photo1

    // (a) Loading the gallery must NOT count a view.
    const galleryBefore = await rpcOrThrow<Array<{ id: string; votes: number; views: number }>>(
      engager.client, 'one_shot_gallery', { p_sort: 'votes' });
    const photo1Before = galleryBefore.find((p) => p.id === photo1);
    if (!photo1Before) throw new Error('engage: photo1 not visible in gallery');
    const galleryLoadNoView = photo1Before.views === 0;
    if (!galleryLoadNoView) throw new Error(`engage: gallery load counted a view (views=${photo1Before.views})`);

    // (b) Deliberate detail opening counts exactly one view.
    await rpcOrThrow(engager.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'view' });
    // (c) Repeated opening is idempotent (no second view).
    await rpcOrThrow(engager.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'view' });
    // (d) Self-view has no counter effect (owner opening own photo).
    await rpcOrThrow(owner1.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'view' });
    const { data: photo1ViewRow, error: p1ViewsError } = await serviceClient
      .from('one_shot_photos').select('votes, views').eq('id', photo1).single();
    if (p1ViewsError || !photo1ViewRow) throw new Error(`engage: photo1 read failed: ${p1ViewsError?.message ?? ''}`);
    const singleView = photo1ViewRow.views === 1;
    const repeatViewIdempotent = photo1ViewRow.views === 1;
    const selfViewNoEffect = photo1ViewRow.views === 1;
    if (!singleView) throw new Error(`engage: expected exactly 1 view on photo1, got ${photo1ViewRow.views}`);

    // (e) Vote: exactly once, idempotent on repeat, self-vote blocked, anon blocked.
    await rpcOrThrow(engager.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' });
    await rpcOrThrow(engager.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' }); // idempotent
    let selfVoteBlocked = false;
    try {
      await rpcOrThrow(owner1.client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' });
    } catch (error) {
      selfVoteBlocked = error instanceof Error && error.message.includes('own photo');
    }
    if (!selfVoteBlocked) throw new Error('engage: self-vote was not blocked');
    let anonVoteBlocked = false;
    try {
      const anonClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      await rpcOrThrow(anonClient, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' });
    } catch (error) {
      // Blocked either at the GRANT level (function is not granted to anon) or
      // inside actor() (no verified phone / business approval). Both are valid.
      anonVoteBlocked = error instanceof Error && /verified|required|permission denied/i.test(error.message);
    }
    if (!anonVoteBlocked) throw new Error('engage: anonymous vote was not blocked');
    const { data: photo1VoteRow, error: p1VoteError } = await serviceClient
      .from('one_shot_photos').select('votes, views').eq('id', photo1).single();
    if (p1VoteError || !photo1VoteRow) throw new Error(`engage: photo1 vote read failed: ${p1VoteError?.message ?? ''}`);
    const singleVote = photo1VoteRow.votes === 1;
    const repeatVoteIdempotent = photo1VoteRow.votes === 1;
    if (!singleVote) throw new Error(`engage: expected exactly 1 vote on photo1, got ${photo1VoteRow.votes}`);

    // (f) Top 100 ranks by votes only; views are visible but never reorder.
    // Give photo2 eight views (0 votes) from p4..p11; photo1 has 1 vote.
    for (let i = 3; i <= 10; i++) {
      await rpcOrThrow(fixtures[i].client, 'engage_one_shot_photo', { p_photo_id: photo2, p_action: 'view' });
    }
    const galleryRanked = await rpcOrThrow<Array<{ id: string; votes: number; views: number }>>(
      engager.client, 'one_shot_gallery', { p_sort: 'votes' });
    const ranked1 = galleryRanked.find((p) => p.id === photo1);
    const ranked2 = galleryRanked.find((p) => p.id === photo2);
    if (!ranked1 || !ranked2) throw new Error('engage: ranking photos missing from gallery');
    const idx1 = galleryRanked.findIndex((p) => p.id === photo1);
    const idx2 = galleryRanked.findIndex((p) => p.id === photo2);
    const viewsDontReorder = ranked2.views === 8 && ranked2.votes === 0 && idx1 < idx2;
    if (!viewsDontReorder) {
      throw new Error(`engage: ranking wrong (photo1 idx=${idx1}, photo2 idx=${idx2}, photo2 views=${ranked2.views}, votes=${ranked2.votes})`);
    }

    // (g) After 24h: no new vote/view, hidden from public gallery, still in My Shot.
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    const { error: backdateError } = await serviceClient
      .from('one_shot_photos').update({ visible_until: pastIso }).eq('id', photo2);
    if (backdateError) throw new Error(`engage: backdate photo2 failed: ${backdateError.message}`);
    const expiredImageResponse = await requestImageUrl(
      url, anonKey, `${fixtures[1].userId}/${fixtures[1].entryId}.jpg`,
    );
    expiredPublicAccessDenied = expiredImageResponse.status === 404;
    if (!expiredPublicAccessDenied) {
      throw new Error(`storage: expired public image returned HTTP ${expiredImageResponse.status}, expected 404`);
    }
    let expiredEngageBlocked = false;
    try {
      await rpcOrThrow(fixtures[11].client, 'engage_one_shot_photo', { p_photo_id: photo2, p_action: 'view' });
    } catch (error) {
      expiredEngageBlocked = error instanceof Error && error.message.includes('24 hours');
    }
    if (!expiredEngageBlocked) throw new Error('engage: expired photo still accepted a view');
    const galleryAfterExpiry = await rpcOrThrow<Array<{ id: string }>>(
      engager.client, 'one_shot_gallery', { p_sort: 'votes' });
    const expiredHiddenFromGallery = !galleryAfterExpiry.some((p) => p.id === photo2);
    if (!expiredHiddenFromGallery) throw new Error('engage: expired photo still visible in public gallery');
    const myPhotos = await rpcOrThrow<Array<{ id: string }>>(owner2.client, 'one_shot_my_photos');
    const expiredVisibleInMyShot = myPhotos.some((p) => p.id === photo2);
    if (!expiredVisibleInMyShot) throw new Error('engage: expired photo missing from owner My Shot');

    // (h) Counters reflect immediately (no restart) and concurrent engages from
    //     two devices are each counted exactly once (no lost updates).
    const { data: votesBeforeConcurrent, error: concBeforeError } = await serviceClient
      .from('one_shot_photos').select('votes').eq('id', photo1).single();
    if (concBeforeError || !votesBeforeConcurrent) throw new Error(`engage: concurrent baseline read failed: ${concBeforeError?.message ?? ''}`);
    await Promise.all([
      rpcOrThrow(fixtures[3].client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' }),
      rpcOrThrow(fixtures[4].client, 'engage_one_shot_photo', { p_photo_id: photo1, p_action: 'vote' }),
    ]);
    const { data: photo1Concurrent, error: p1ConcError } = await serviceClient
      .from('one_shot_photos').select('votes').eq('id', photo1).single();
    if (p1ConcError || !photo1Concurrent) throw new Error(`engage: concurrent read failed: ${p1ConcError?.message ?? ''}`);
    const concurrentVotesCounted = photo1Concurrent.votes === votesBeforeConcurrent.votes + 2;
    if (!concurrentVotesCounted) {
      throw new Error(`engage: concurrent votes lost (expected ${votesBeforeConcurrent.votes + 2}, got ${photo1Concurrent.votes})`);
    }

    const photo1Votes = photo1Concurrent.votes;
    const photo1Views = photo1ViewRow.views;
    const photo2Views = ranked2.views;

    // --- Moderation (P6) ---
    const moderation = await runModerationChecks(serviceClient, fixtures, photo1, storagePaths);

    // --- Business secondary check (can join, cannot sell) ---
    const business = fixtures[fixtures.length - 1];
    const bizState = await rpcOrThrow<{ account: { kind: string } | null }>(business.client, 'one_shot_state');
    let listBlocked = false;
    try {
      await rpcOrThrow(business.client, 'list_one_shot_position');
    } catch {
      listBlocked = true;
    }
    if (bizState.account?.kind !== 'business') {
      throw new Error(`business: expected kind=business, got ${bizState.account?.kind ?? 'none'}`);
    }
    if (!listBlocked) throw new Error('business: listing was not blocked for a business account');

    const brandContent = await runBrandContentChecks(
      serviceClient, url, anonKey, fixtures, userIds, storagePaths, brandStoragePaths,
    );

    // --- Cleanup (DB rows, storage objects, auth users) ---
    await rpcOrThrow(serviceClient, 'e2e_cleanup', { p_user_ids: userIds });
    for (const path of storagePaths) {
      const { error: deleteError } = await serviceClient.storage.from('one-shot-photos').remove([path]);
      if (deleteError) throw new Error(`cleanup storage(${path}): ${deleteError.message}`);
    }
    for (const path of brandStoragePaths) {
      const { error: deleteError } = await serviceClient.storage.from('one-shot-brand-media').remove([path]);
      if (deleteError) throw new Error(`cleanup Brand storage(${path}): ${deleteError.message}`);
    }
    for (const userId of userIds) {
      const { error: userError } = await serviceClient.auth.admin.deleteUser(userId);
      if (userError && !userError.message.includes('User not found')) {
        throw new Error(`cleanup user(${userId}): ${userError.message}`);
      }
    }

    // --- Inventory proof (must match the baseline) ---
    const { count: entriesAfter, error: countAfterError } = await serviceClient
      .from('one_shot_entries').select('*', { count: 'exact', head: true });
    if (countAfterError) throw new Error(`inventory(after): ${countAfterError.message}`);
    const objectsAfter = await countStorageFiles(serviceClient, 'one-shot-photos');
    const brandObjectsAfter = await countStorageFiles(serviceClient, 'one-shot-brand-media');
    const { count: fixtureUsersAfter, error: fixtureCountError } = await serviceClient
      .from('one_shot_accounts').select('*', { count: 'exact', head: true })
      .in('user_id', userIds);
    if (fixtureCountError) throw new Error(`inventory(fixture users): ${fixtureCountError.message}`);

    return {
      fixtures: fixtures.length,
      published: 2,
      engagement: {
        galleryLoadNoView,
        singleView,
        repeatViewIdempotent,
        selfViewNoEffect,
        singleVote,
        repeatVoteIdempotent,
        selfVoteBlocked,
        anonVoteBlocked,
        viewsDontReorder,
        expiredEngageBlocked,
        expiredHiddenFromGallery,
        expiredVisibleInMyShot,
        concurrentVotesCounted,
        photo1Votes,
        photo1Views,
        photo2Views,
      },
      market: {
        sellerId: seller.userId,
        buyerId: buyer.userId,
        authorizationId: trade.authorization_id,
        settled: true,
        pricing: {
          currency: trade.currency,
          feePercent: pricing.fee_percent,
          minPrice: pricing.min_price,
          price: trade.price,
          fee: trade.fee,
          sellerNet: trade.seller_net,
          simulated: trade.simulated,
        },
        interestOnlyNotBuyable,
        concurrency: {
          raceWinnerCounted,
          raceLoserBlocked,
          raceListingSold,
          raceSingleAuthorization,
          staleSettlementBlocked,
          staleListingStillOpen,
          retryAfterDropBlocked,
          retryNoSecondAuthorization,
          idempotentFulfillNoOp,
        },
      },
      business: { userId: business.userId, kind: bizState.account?.kind ?? 'unknown', listBlocked },
      brandContent,
      storage: {
        httpUpload: true,
        foreignDraftDenied: photo1Result.foreignDraftDenied,
        signedLinkShortLived,
        publishedImageDownloaded,
        expiredPublicAccessDenied,
      },
      moderation,
      inventory: {
        entriesBefore: entriesBefore ?? 0,
        entriesAfter: entriesAfter ?? 0,
        objectsBefore,
        objectsAfter,
        brandObjectsBefore,
        brandObjectsAfter,
        fixtureUsersAfter: fixtureUsersAfter ?? 0,
      },
    };
  } catch (error) {
    // Best-effort cleanup on failure so a crashed run leaves no residue.
    try {
      await rpcOrThrow(serviceClient, 'e2e_cleanup', { p_user_ids: userIds });
    } catch { /* ignore secondary cleanup failure */ }
    for (const path of storagePaths) {
      await serviceClient.storage.from('one-shot-photos').remove([path]).catch(() => {});
    }
    for (const path of brandStoragePaths) {
      await serviceClient.storage.from('one-shot-brand-media').remove([path]).catch(() => {});
    }
    for (const userId of userIds) {
      await serviceClient.auth.admin.deleteUser(userId).catch(() => {});
    }
    throw error;
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed' }, { Allow: 'POST' });
  }

  try {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const e2eSecret = Deno.env.get('ONE_APP_E2E_SECRET');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response(500, { error: 'Missing Supabase environment variables' });
  }
  // Gate 4: only the approved dev project.
  if (!supabaseUrl.includes(DEV_PROJECT_REF)) {
    return response(403, { error: 'E2E is only enabled in the approved development project' });
  }
  // Gate 1: shared secret (set only in dev).
  if (!e2eSecret || request.headers.get('x-e2e-secret') !== e2eSecret) {
    return response(403, { error: 'E2E mode is not authorized' });
  }
  // Gate 2: valid non-anonymous session.
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return response(401, { error: 'Operator session required' });
  }
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  if (userError || !userData.user || userData.user.is_anonymous) {
    return response(401, { error: 'Invalid operator session' });
  }
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Gate 3: registered operator.
  const { data: operator, error: operatorError } = await serviceClient
    .from('one_shot_e2e_operators').select('user_id').eq('user_id', userData.user.id).maybeSingle();
  if (operatorError) {
    console.error('Could not verify E2E operator', operatorError);
    return response(500, { error: 'Could not verify operator' });
  }
  if (!operator) {
    return response(403, { error: 'User is not a registered E2E operator' });
  }

  // Gate 5: open the DB E2E window (auto-expires if this run crashes).
  const windowEnd = new Date(Date.now() + E2E_WINDOW_MINUTES * 60_000).toISOString();
  const { error: flagError } = await serviceClient
    .from('one_shot_settings').update({ e2e_enabled: true, e2e_enabled_until: windowEnd, test_trade_enabled: true })
    .eq('singleton', true);
  if (flagError) {
    return response(500, { error: `Could not open E2E window: ${flagError.message}` });
  }

  try {
    const result = await runE2e(serviceClient, supabaseUrl, anonKey);
    return response(200, { ok: true, ...result });
  } catch (error) {
    console.error('One-Shot E2E failed', error);
    return response(500, {
      ok: false,
      error: 'One-Shot E2E failed',
      detail: error instanceof Error ? error.message : JSON.stringify(error),
    });
  } finally {
    // Always close the window (fail-closed). The supabase query builder is a
    // thenable (not a Promise), so use await + try/catch — NOT .catch().
    try {
      await serviceClient
        .from('one_shot_settings')
        .update({ e2e_enabled: false, e2e_enabled_until: null, test_trade_enabled: false })
        .eq('singleton', true);
    } catch {
      // best effort — never mask the real result
    }
  }
  } catch (error) {
    // Outer safety net: any unexpected error (including gate logic) is returned
    // as JSON with a stack trace instead of the platform's opaque 500.
    console.error('one-shot-e2e unhandled error', error);
    return response(500, {
      ok: false,
      error: 'one-shot-e2e unhandled error',
      detail: error instanceof Error ? error.message : JSON.stringify(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
});
