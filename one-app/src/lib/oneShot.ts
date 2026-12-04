import * as ImageManipulator from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import i18n from '../i18n';
import { supabase } from './supabase';
import { registerForPushNotifications } from './notifications';

export type OneShotReportReason =
  | 'sexual' | 'minor_safety' | 'violence' | 'self_harm' | 'hate' | 'harassment' | 'illegal' | 'spam' | 'other';
export const ONE_SHOT_REPORT_REASONS: readonly OneShotReportReason[] = [
  'sexual', 'minor_safety', 'violence', 'self_harm', 'hate', 'harassment', 'illegal', 'spam', 'other',
];
export type OneShotDecisionStatus = 'pending' | 'granted' | 'denied';

export type OneShotSuspension = {
  id: string;
  reason: OneShotReportReason;
  created_at: string;
  ends_at: string | null;
  appeal_status: OneShotDecisionStatus | null;
};

export type OneShotAccount = {
  user_id: string;
  kind: 'private' | 'business';
  eligible: boolean;
  consumed: boolean;
  sold: boolean;
  bought: boolean;
  suspended?: boolean;
  suspension?: OneShotSuspension | null;
};

export type OneShotEntry = {
  id: string;
  status: 'waiting' | 'offered' | 'active';
  position: number | null;
  offered_until: string | null;
  deadline: string | null;
  is_ad: boolean;
};

export type OneShotState = {
  server_now: string;
  launch_at: string;
  account: OneShotAccount | null;
  entry: OneShotEntry | null;
  waiting_count: number;
};

export type OneShotPhoto = {
  id: string;
  storage_path: string;
  created_at: string;
  visible_until: string;
  votes: number;
  views: number;
  likes: number;
  applause: number;
  semel: number;
  fire: number;
  is_own: boolean;
  has_voted: boolean;
  has_liked: boolean;
  has_applauded: boolean;
  has_semel: boolean;
  has_fired: boolean;
  has_reported?: boolean;
  moderation_status?: 'visible' | 'hidden' | 'removed';
  moderation_reason?: OneShotReportReason | null;
  appeal_status?: OneShotDecisionStatus | null;
};

export type OneShotEngagementAction = 'view' | 'vote' | 'like' | 'applause' | 'semel' | 'fire';

export type OneShotNotification = {
  id: string;
  kind: 'like' | 'applause' | 'semel' | 'fire';
  photo_id: string | null;
  read: boolean;
  created_at: string;
  actor_handle: string | null;
  photo: OneShotPhoto | null;
};

export type OneShotConversation = {
  user_id: string;
  handle: string | null;
  last_at: string;
  last_kind: 'text' | 'image';
};

export type OneShotMessage = {
  id: string;
  kind: 'text' | 'image';
  body: string | null;
  storage_path: string | null;
  is_own: boolean;
  created_at: string;
};

export type OneShotTop100Entry = {
  rank: number;
  photo: OneShotPhoto;
  handle: string | null;
};

export type OneShotBlock = { id: string; created_at: string };
export type OneShotReportResult = { status: 'reported' | 'already_reported' };
export type OneShotAppealResult = { id: string; status: OneShotDecisionStatus };
export type OneShotScanResult = {
  verdict: 'passed' | 'review' | 'blocked' | 'unavailable' | 'skipped';
  reason: OneShotReportReason | null;
};

export type OneShotListing = {
  id: string;
  position: number;
  is_own: boolean;
  price: number | null;
  created_at: string;
};

export type OneShotTradeResult = {
  new_position: number;
  seller_new_position: number;
  authorization_id: string;
  simulated: boolean;
  currency: string;
  price: number;
  fee: number;
  seller_net: number;
};

export type OneShotAdListing = {
  id: string;
  position: number;
  is_own: boolean;
  price: number | null;
  created_at: string;
};

export type OneShotBrandAssetAssignment = { entry_id: string; status: string };
export type OneShotBrandAsset = {
  id: string;
  media_type: 'photo' | 'video';
  storage_path: string;
  declared_size_bytes: number;
  declared_duration_ms: number | null;
  status: 'uploading' | 'pending_review' | 'ready' | 'rejected' | 'retired';
  created_at: string;
  review_note: string | null;
  assignments: OneShotBrandAssetAssignment[];
};
export type OneShotBrandBroadcast = {
  id: string;
  entry_id: string;
  media_type: 'photo' | 'video';
  storage_path: string;
  started_at: string;
  visible_until: string;
};
export const ONE_SHOT_BRAND_VIDEO_MAX_BYTES = 50 * 1024 * 1024;
export const ONE_SHOT_BRAND_VIDEO_MAX_DURATION_MS = 30_000;

export type OneShotMarketPricing = {
  currency: string;
  fee_percent: number;
  min_price: number;
};

export function canJoinOneShot(account: OneShotAccount | null): boolean {
  return !!account?.eligible && (account.kind === 'business' || !account.consumed);
}

export function validateOneShotBrandVideo(size: number, durationMs: number, mimeType: string): void {
  if (!Number.isSafeInteger(size) || size < 1 || size > ONE_SHOT_BRAND_VIDEO_MAX_BYTES) {
    throw new Error(i18n.t('errors.brandMediaTooLarge'));
  }
  if (!Number.isFinite(durationMs) || durationMs < 1 || durationMs > ONE_SHOT_BRAND_VIDEO_MAX_DURATION_MS) {
    throw new Error(i18n.t('errors.brandVideoTooLong'));
  }
  if (mimeType.toLowerCase() !== 'video/mp4') throw new Error(i18n.t('errors.brandVideoFormat'));
}

async function withNetworkDeadline<T>(request: PromiseLike<T>, timeoutMs = 15_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(i18n.t('errors.timeout'))), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await withNetworkDeadline(params
    ? supabase.rpc(name, params)
    : supabase.rpc(name));
  if (error) throw error;
  return data as T;
}

export async function restoreOneShotSession() {
  const { data, error } = await withNetworkDeadline(supabase.auth.getSession());
  if (error) throw error;
  return data.session;
}

function e164(phone: string): string {
  const value = phone.trim();
  if (!/^\+[1-9]\d{7,14}$/.test(value)) {
    throw new Error(i18n.t('errors.invalidPhone'));
  }
  return value;
}

export function normalizeOneShotPhone(phone: string): string {
  return e164(phone);
}

function oneShotAuthErrorMessage(error: unknown): string {
  const details = typeof error === 'object' && error !== null
    ? error as { code?: unknown; message?: unknown; status?: unknown }
    : null;
  const normalized = `${String(details?.code ?? '')} ${String(details?.message ?? error ?? '')}`.toLowerCase();
  if (details?.status === 429 || /rate.?limit|too many requests/.test(normalized)) {
    return i18n.t('errors.smsRateLimited');
  }
  if (/otp_expired|expired.*(?:otp|token)|(?:otp|token).*expired/.test(normalized)) {
    return i18n.t('errors.smsCodeExpired');
  }
  if (/invalid_otp|invalid.*(?:otp|verification code)|(?:otp|verification code).*invalid/.test(normalized)) {
    return i18n.t('errors.smsCodeInvalid');
  }
  if ((typeof details?.status === 'number' && details.status >= 500)
    || /sms_send_failed|phone_provider_disabled|sms provider|error sending sms|could not send sms/.test(normalized)
    || /failed to fetch|fetch failed|network request failed|network error|connection timed out|timeout/.test(normalized)) {
    return i18n.t('errors.smsUnavailable');
  }
  return oneShotErrorMessage(error);
}

export async function registerOneShotPrivate(email: string, password: string): Promise<boolean> {
  const { data, error } = await withNetworkDeadline(supabase.auth.signUp({ email: email.trim(), password }));
  if (error) throw error;
  if (!data.user || data.user.identities?.length === 0) throw new Error(i18n.t('errors.accountExists'));
  return !!data.session;
}

export async function sendOneShotPhoneConfirmation(phone: string): Promise<void> {
  const { data: { user }, error: sessionError } = await withNetworkDeadline(supabase.auth.getUser());
  if (sessionError) throw sessionError;
  if (!user) throw new Error(i18n.t('errors.signInRequired'));
  const { error } = await withNetworkDeadline(supabase.auth.updateUser({ phone: normalizeOneShotPhone(phone) }));
  if (error) throw new Error(oneShotAuthErrorMessage(error));
}

export async function verifyOneShotPhoneConfirmation(phone: string, token: string): Promise<void> {
  if (!/^\d{6,10}$/.test(token.trim())) throw new Error(i18n.t('errors.invalidCode'));
  const { error } = await withNetworkDeadline(supabase.auth.verifyOtp({
    phone: normalizeOneShotPhone(phone), token: token.trim(), type: 'phone_change',
  }));
  if (error) throw new Error(oneShotAuthErrorMessage(error));
  const { error: refreshError } = await withNetworkDeadline(supabase.auth.refreshSession());
  if (refreshError) throw refreshError;
}

export async function upgradeOneShotPhoneAccount(email: string, password: string): Promise<void> {
  const { data: { user }, error: sessionError } = await withNetworkDeadline(supabase.auth.getUser());
  if (sessionError) throw sessionError;
  if (!user?.phone_confirmed_at || !user.phone || user.email) throw new Error(i18n.t('errors.phoneAccountRequired'));
  const { error } = await withNetworkDeadline(supabase.auth.updateUser({ email: email.trim(), password }));
  if (error) throw error;
}

export async function signInOneShotBusiness(email: string, password: string): Promise<void> {
  const { error } = await withNetworkDeadline(supabase.auth.signInWithPassword({ email: email.trim(), password }));
  if (error) throw error;
}

export async function signOutOneShot(): Promise<void> {
  const { error } = await withNetworkDeadline(supabase.auth.signOut({ scope: 'local' }));
  if (error) throw error;
}

export const getOneShotState = () => rpc<OneShotState>('one_shot_state');
export const getOneShotLatestPhoto = () => rpc<OneShotPhoto | null>('one_shot_latest_photo');
export const getOneShotPhoto = (photoId: string) =>
  rpc<OneShotPhoto | null>('one_shot_photo', { p_photo_id: photoId });
export async function getTimedOneShotState() {
  const started = Date.now();
  const state = await getOneShotState();
  const receivedAt = Date.now();
  const offset = Date.parse(state.server_now) - (started + receivedAt) / 2;
  if (!Number.isFinite(offset)) throw new Error(i18n.t('errors.invalidServerTime'));
  return { state, offset, receivedAt };
}
export const leaveOneShot = () => rpc<void>('leave_one_shot');
export const acceptOneShot = () => rpc<void>('accept_one_shot');
export const getOneShotHistory = () => rpc<OneShotPhoto[]>('one_shot_my_photos');
export const getOneShotMarket = () => rpc<OneShotListing[]>('one_shot_market');
export const getOneShotMarketPricing = () => rpc<OneShotMarketPricing>('one_shot_market_pricing');
export const listOneShotPosition = (price?: number) =>
  rpc<string>('list_one_shot_position', { p_price: price ?? null });
export const cancelOneShotListing = () => rpc<void>('cancel_one_shot_listing');
export const buyOneShotPosition = (listingId: string) =>
  rpc<OneShotTradeResult>('test_trade_one_shot_position', { p_listing_id: listingId });
export const getOneShotTestTradeEnabled = () => rpc<boolean>('one_shot_test_trade_enabled');
export const getOneShotAdMarket = () => rpc<OneShotAdListing[]>('one_shot_ad_market');
export const buyOneShotAdSlot = (listingId: string) =>
  rpc<OneShotTradeResult>('buy_one_shot_ad_slot', { p_listing_id: listingId });
export const getOneShotAdBuyingEnabled = () => rpc<boolean>('one_shot_ad_buying_enabled');
export const getOneShotBrandAssets = () => rpc<OneShotBrandAsset[]>('one_shot_my_brand_assets');
export const getOneShotCurrentBrandBroadcast = () => rpc<OneShotBrandBroadcast | null>('one_shot_current_brand_broadcast');
export const assignOneShotBrandAsset = (entryId: string, assetId: string | null) =>
  rpc<void>('assign_one_shot_brand_asset', { p_entry_id: entryId, p_asset_id: assetId });
export const submitOneShotBrandAsset = (assetId: string) =>
  rpc<void>('submit_one_shot_brand_asset', { p_asset_id: assetId });
export const retireOneShotBrandAsset = async (assetId: string): Promise<void> => {
  const path = await rpc<string>('retire_one_shot_brand_asset', { p_asset_id: assetId });
  await deleteRetiredOneShotBrandAssetMedia(path);
};
export const deleteRetiredOneShotBrandAssetMedia = async (path: string): Promise<void> => {
  const { data, error } = await withNetworkDeadline(supabase.storage.from('one-shot-brand-media').remove([path]));
  if (error) throw error;
  const fileName = path.split('/').at(-1);
  if (!fileName || !data?.some((file) => file.name === path || file.name === fileName || file.name.endsWith(`/${fileName}`))) {
    throw new Error(i18n.t('errors.brandDeleteUnconfirmed'));
  }
};

export async function uploadOneShotBrandAsset(
  uri: string, mediaType: 'photo' | 'video', durationMs: number | null, pickerMimeType: string | null,
  existingAsset?: Pick<OneShotBrandAsset, 'id' | 'storage_path'>,
): Promise<void> {
  let body: ArrayBuffer | Blob;
  let contentType: string;
  let size: number;
  if (mediaType === 'photo') {
    const image = await ImageManipulator.manipulateAsync(
      uri, [{ resize: { width: 1080 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!image.base64) throw new Error(i18n.t('errors.prepareFailed'));
    body = decode(image.base64);
    size = body.byteLength;
    contentType = 'image/jpeg';
  } else {
    if (!pickerMimeType || pickerMimeType.toLowerCase() !== 'video/mp4') {
      throw new Error(i18n.t('errors.brandVideoFormat'));
    }
    const file = new File(uri);
    if (!file.exists) throw new Error(i18n.t('errors.brandUploadFailed'));
    body = file;
    size = file.size;
    contentType = pickerMimeType.toLowerCase();
    validateOneShotBrandVideo(size, durationMs ?? 0, contentType);
  }

  if (size < 1 || size > ONE_SHOT_BRAND_VIDEO_MAX_BYTES) throw new Error(i18n.t('errors.brandMediaTooLarge'));
  const duration = mediaType === 'video' ? durationMs : null;
  const created = existingAsset ?? await rpc<{ id: string; storage_path: string }>('create_one_shot_brand_asset', {
    p_media_type: mediaType, p_declared_size_bytes: size, p_declared_duration_ms: duration,
  });
  const { error } = await withNetworkDeadline(supabase.storage.from('one-shot-brand-media').upload(
    created.storage_path, body, { contentType, upsert: false },
  ));
  if (error) {
    // Reconcile a previous upload whose response was lost before retrying the immutable object write.
    await submitOneShotBrandAsset(created.id);
    return;
  }
  await submitOneShotBrandAsset(created.id);
}

export function reportOneShotPhoto(photoId: string, reason: OneShotReportReason, details?: string) {
  if (!ONE_SHOT_REPORT_REASONS.includes(reason)) throw new Error('Unsupported report reason');
  return rpc<OneShotReportResult>('report_one_shot_photo', {
    p_photo_id: photoId, p_reason: reason, p_details: details?.trim() || null,
  });
}
export const blockOneShotAuthor = (photoId: string) => rpc<void>('block_one_shot_author', { p_photo_id: photoId });
export const getOneShotBlocks = () => rpc<OneShotBlock[]>('one_shot_my_blocks');
export const getOneShotHandle = () => rpc<string | null>('one_shot_my_handle');
export async function setOneShotHandle(handle: string): Promise<string> {
  try {
    return await rpc<string>('set_one_shot_handle', { p_handle: handle.trim().replace(/^@/, '') });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new Error(i18n.t('errors.handleTaken'));
    if ((error as { code?: string }).code === '22023') throw new Error(i18n.t('errors.handleInvalid'));
    throw error;
  }
}
export const searchOneShotHandles = (query: string) => rpc<string[]>('search_one_shot_handles', { p_query: query });
export type OneShotPersonSearchResult = { handle: string; user_id: string };
export const searchOneShotPeople = (query: string) =>
  rpc<OneShotPersonSearchResult[]>('search_one_shot_people', { p_query: query });
export const unblockOneShotUser = (blockId: string) => rpc<void>('unblock_one_shot_user', { p_block_id: blockId });
export const appealOneShotPhoto = (photoId: string, statement: string) =>
  rpc<OneShotAppealResult>('appeal_one_shot_photo', { p_photo_id: photoId, p_statement: statement.trim() });
export const appealOneShotSuspension = (statement: string) =>
  rpc<OneShotAppealResult>('appeal_one_shot_suspension', { p_statement: statement.trim() });

export async function scanOneShotUpload(entryId: string, timeoutMs = 10_000): Promise<OneShotScanResult> {
  const session = await restoreOneShotSession();
  if (!session) return { verdict: 'unavailable', reason: null };
  const { data, error } = await withNetworkDeadline(supabase.functions.invoke('one-shot-scan', {
    body: { entryId },
    headers: { Authorization: ['Bearer', session.access_token].join(' ') },
  }), timeoutMs);
  if (error || !data?.verdict) return { verdict: 'unavailable', reason: null };
  return { verdict: data.verdict, reason: data.reason ?? null };
}

export async function joinOneShot(): Promise<{ notificationWarning: string | null }> {
  // State initializes the verified account before push-token registration.
  await getOneShotState();
  let notificationWarning: string | null = null;
  try {
    if (!await registerForPushNotifications()) throw new Error('Push unavailable');
  } catch {
    notificationWarning = i18n.t('errors.pushUnavailable');
  }
  await rpc<void>('join_one_shot');
  return { notificationWarning };
}

export function getOneShotGallery(sort: 'latest' | 'votes') {
  if (sort !== 'latest' && sort !== 'votes') throw new Error('Unsupported gallery sort');
  return rpc<OneShotPhoto[]>('one_shot_gallery', { p_sort: sort });
}

export function engageOneShotPhoto(photoId: string, action: OneShotEngagementAction) {
  if (!['view', 'vote', 'like', 'applause', 'semel', 'fire'].includes(action)) {
    throw new Error('Unsupported photo action');
  }
  return rpc<void>('engage_one_shot_photo', { p_photo_id: photoId, p_action: action });
}

export const getOneShotNotifications = () => rpc<OneShotNotification[]>('one_shot_notifications');
export const markOneShotNotificationsRead = () => rpc<void>('mark_one_shot_notifications_read');
export const getOneShotConversations = () => rpc<OneShotConversation[]>('one_shot_conversations');
export const getOneShotConversation = (userId: string) =>
  rpc<OneShotMessage[]>('one_shot_conversation', { p_user_id: userId });
export const getOneShotUnreadCount = () => rpc<number>('one_shot_unread_count');
export const markOneShotMessagesRead = () => rpc<void>('mark_one_shot_messages_read');
export const sendOneShotMessage = (userId: string, kind: 'text' | 'image', body: string) =>
  rpc<{ id: string }>('send_one_shot_message', { p_user_id: userId, p_kind: kind, p_body: body });
export const getOneShotTop100 = (period: 'all' | 'month' | 'week' = 'all') =>
  rpc<OneShotTop100Entry[]>('one_shot_top100', { p_period: period });

function newMessageId(): string {
  const bytes = new Uint8Array(16);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function sendOneShotMessageImage(userId: string, uri: string): Promise<void> {
  const image = await ImageManipulator.manipulateAsync(
    uri, [{ resize: { width: 1080 } }],
    { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
  );
  if (!image.base64) throw new Error(i18n.t('errors.prepareFailed'));
  const session = await restoreOneShotSession();
  if (!session?.user) throw new Error(i18n.t('errors.signInRequired'));
  const path = `${session.user.id}/messages/${newMessageId()}.jpg`;
  const { error } = await withNetworkDeadline(supabase.storage.from('one-shot-messages').upload(
    path, decode(image.base64), { contentType: 'image/jpeg', upsert: false },
  ));
  if (error) throw error;
  await sendOneShotMessage(userId, 'image', path);
}

export function remainingSeconds(until: string | null, now = Date.now(), serverOffset = 0): number {
  if (!until) return 0;
  const deadline = Date.parse(until);
  if (!Number.isFinite(deadline) || !Number.isFinite(now) || !Number.isFinite(serverOffset)) return 0;
  return Math.max(0, Math.ceil((deadline - now - serverOffset) / 1000));
}

export function publishOneShot(entryId: string): Promise<string> {
  return rpc<string>('publish_one_shot', { p_entry_id: entryId });
}
export function publishOneShotBrandLivePhoto(entryId: string): Promise<string> {
  return rpc<string>('publish_one_shot_brand_live_photo', { p_entry_id: entryId });
}

export class OneShotUploadError extends Error {
  constructor(message: string, public readonly stage: 'prepare' | 'upload' | 'blocked' | 'publish') {
    super(message);
    this.name = 'OneShotUploadError';
  }
}

export function oneShotErrorMessage(error: unknown): string {
  return typeof error === 'object' && error !== null && 'message' in error
    ? String(error.message)
    : i18n.t('errors.generic');
}

export async function uploadAndPublishOneShot(
  uri: string, userId: string, entry: OneShotEntry, serverOffset = 0,
): Promise<string> {
  const assertActive = () => {
    if (entry.status !== 'active' || remainingSeconds(entry.deadline, Date.now(), serverOffset) === 0) {
      throw new OneShotUploadError(i18n.t('errors.timeEnded'), 'prepare');
    }
  };
  assertActive();
  let base64: string;
  try {
    const image = await ImageManipulator.manipulateAsync(
      uri, [{ resize: { width: 1080 } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );
    if (!image.base64) throw new Error(i18n.t('errors.prepareFailed'));
    base64 = image.base64;
  } catch (error) {
    throw new OneShotUploadError(oneShotErrorMessage(error), 'prepare');
  }
  assertActive();
  try {
    const { error } = await withNetworkDeadline(supabase.storage.from('one-shot-photos')
      .upload(`${userId}/${entry.id}.jpg`, decode(base64), { contentType: 'image/jpeg', upsert: false }));
    if (error) throw error;
  } catch (error) {
    // A lost response may hide a successful upload; never delete or overwrite it.
    throw new OneShotUploadError(oneShotErrorMessage(error), 'upload');
  }
  // Fail-open: without a scan result the server publishes and queues the photo for review.
  const scanBudgetMs = remainingSeconds(entry.deadline, Date.now(), serverOffset) * 1000 - 5_000;
  if (scanBudgetMs >= 2_000) {
    let scan: OneShotScanResult = { verdict: 'unavailable', reason: null };
    try {
      scan = await scanOneShotUpload(entry.id, Math.min(10_000, scanBudgetMs));
    } catch {
      // Network failure or timeout: continue with publication.
    }
    if (scan.verdict === 'blocked') throw new OneShotUploadError(i18n.t('errors.photoBlocked'), 'blocked');
  }
  try {
    return await (entry.is_ad ? publishOneShotBrandLivePhoto(entry.id) : publishOneShot(entry.id));
  } catch (error) {
    throw new OneShotUploadError(oneShotErrorMessage(error), 'publish');
  }
}

export async function getOneShotPhotoUrl(path: string): Promise<{ signedUrl: string; validForMs: number }> {
  const session = await restoreOneShotSession();
  const started = Date.now();
  const { data, error } = await withNetworkDeadline(supabase.functions.invoke('one-shot-image', {
    body: { path },
    headers: { Authorization: session ? ['Bearer', session.access_token].join(' ') : '' },
  }));
  if (error) throw error;
  const validForMs = Math.min(60_000, Number(data?.validForMs)) - (Date.now() - started);
  if (!data?.signedUrl || !Number.isFinite(validForMs) || validForMs <= 0) {
    throw new Error(i18n.t('errors.photoUnavailable'));
  }
  return { signedUrl: data.signedUrl, validForMs };
}
