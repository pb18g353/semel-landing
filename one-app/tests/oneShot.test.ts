import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import React from 'react';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(), getSession: vi.fn(), signInWithOtp: vi.fn(), verifyOtp: vi.fn(),
  signInWithPassword: vi.fn(), signUp: vi.fn(), updateUser: vi.fn(), getUser: vi.fn(), refreshSession: vi.fn(),
  signOut: vi.fn(), signInAnonymously: vi.fn(),
  from: vi.fn(), upload: vi.fn(), createSignedUrl: vi.fn(), remove: vi.fn(),
  manipulateAsync: vi.fn(), registerForPushNotifications: vi.fn(), invoke: vi.fn(),
  getReduceMotion: vi.fn(), addReduceMotionListener: vi.fn(),
}));

// react-i18next mock: useTranslation must not consume the manually-driven React
// hook cursor, so it resolves keys from the English bundle with {{var}} interpolation.
const i18nMocks = vi.hoisted(() => {
  let resources: Record<string, unknown> = {};
  const resolve = (key: string): unknown => {
    let node: unknown = resources;
    for (const part of key.split('.')) {
      if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) node = (node as Record<string, unknown>)[part];
      else return undefined;
    }
    return node;
  };
  const t = (key: string, values?: Record<string, unknown>): string => {
    const resolved = resolve(key);
    if (typeof resolved !== 'string') return key;
    let value: string = resolved;
    if (values) for (const [name, val] of Object.entries(values)) value = value.split(`{{${name}}}`).join(String(val));
    return value;
  };
  return {
    setResources: (next: unknown) => { resources = next as Record<string, unknown>; },
    useTranslation: () => ({ t, i18n: { language: 'en' } }),
    initReactI18next: { type: '3rdParty', init: () => {} },
  };
});

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  const hooks = { useState: vi.fn(), useRef: vi.fn(), useCallback: vi.fn(), useEffect: vi.fn() };
  return { ...actual, ...hooks, default: { ...actual, ...hooks } };
});
vi.mock('react-i18next', () => ({
  useTranslation: i18nMocks.useTranslation,
  initReactI18next: i18nMocks.initReactI18next,
}));
vi.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc: mocks.rpc,
    auth: {
      getSession: mocks.getSession, signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp, signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp, updateUser: mocks.updateUser, getUser: mocks.getUser, refreshSession: mocks.refreshSession,
      signOut: mocks.signOut, signInAnonymously: mocks.signInAnonymously,
    },
    storage: { from: mocks.from },
    functions: { invoke: mocks.invoke },
  },
}));
vi.mock('expo-image-manipulator', () => ({
  manipulateAsync: mocks.manipulateAsync, SaveFormat: { JPEG: 'jpeg' },
}));
vi.mock('expo-file-system', () => ({ File: class {} }));
vi.mock('../src/lib/notifications', () => ({
  registerForPushNotifications: mocks.registerForPushNotifications,
}));
vi.mock('react-native', () => ({
  ActivityIndicator: 'ActivityIndicator', Image: 'Image', Modal: 'Modal', Pressable: 'Pressable',
  RefreshControl: 'RefreshControl', ScrollView: 'ScrollView', Text: 'Text', TextInput: 'TextInput',
  View: 'View', StyleSheet: { create: (styles: unknown) => styles },
  AccessibilityInfo: { isReduceMotionEnabled: mocks.getReduceMotion, addEventListener: mocks.addReduceMotionListener },
  AppState: { addEventListener: () => ({ remove: () => {} }) },
}));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
vi.mock('expo-image-picker', () => ({}));
vi.mock('expo-camera', () => ({ Camera: { requestCameraPermissionsAsync: vi.fn() }, CameraView: 'CameraView' }));
vi.mock('expo-status-bar', () => ({ StatusBar: 'StatusBar' }));
vi.mock('expo-video', () => ({ VideoView: 'VideoView', useVideoPlayer: () => ({ loop: false, muted: true, play: () => {}, pause: () => {} }) }));
vi.mock('react-native-svg', () => ({ default: 'Svg', Circle: 'Circle' }));
vi.mock('../src/ThemeContext', async () => {
  const { lightColors } = await import('../src/theme');
  return {
    THEME_PREFERENCES: ['system', 'light', 'dark'],
    useTheme: () => ({ scheme: 'light', colors: lightColors, preference: 'system', setPreference: () => {} }),
  };
});
vi.mock('lucide-react-native', () => Object.fromEntries([
  'Aperture', 'Globe2', 'Grid2X2', 'Trophy', 'UserRound', 'ArrowUpDown', 'Search', 'Eye', 'EyeOff', 'Circle', 'X', 'ArrowRight', 'ArrowUpRight',
  'Camera', 'ChevronDown', 'Clock3', 'Eye', 'Heart', 'ImagePlus', 'LogOut', 'Users', 'Check', 'RefreshCw', 'Trash2', 'Video',
  'Pause', 'Play', 'Volume2', 'VolumeX', 'Bell', 'Croissant', 'Flame', 'Hand', 'MessageCircle', 'Send', 'Star',
].map((name) => [name, name])));
import OneShotScreen, { visibleOneShotTabs } from '../src/screens/OneShotScreen';
import en from '../src/i18n/en';
import de from '../src/i18n/de';

i18nMocks.setResources(en);

import {
  acceptOneShot, appealOneShotPhoto, appealOneShotSuspension, blockOneShotAuthor, buyOneShotAdSlot, cancelOneShotListing, canJoinOneShot, engageOneShotPhoto, getOneShotAdBuyingEnabled, getOneShotAdMarket, getOneShotBlocks, getOneShotGallery, getOneShotHandle,
  getOneShotHistory, getOneShotMarket, getOneShotMarketPricing, getOneShotPhotoUrl, getOneShotState, getOneShotLatestPhoto, getTimedOneShotState, getOneShotPhoto,
  joinOneShot, leaveOneShot, listOneShotPosition, OneShotEntry, OneShotPhoto, publishOneShot,
  remainingSeconds, reportOneShotPhoto, restoreOneShotSession, signInOneShotBusiness,
  registerOneShotPrivate, searchOneShotHandles, searchOneShotPeople, sendOneShotPhoneConfirmation, setOneShotHandle, upgradeOneShotPhoneAccount, verifyOneShotPhoneConfirmation,
  validateOneShotBrandVideo,
  signOutOneShot, unblockOneShotUser, uploadAndPublishOneShot,
} from '../src/lib/oneShot';

const activeEntry: OneShotEntry = {
  id: 'entry-1', status: 'active', position: null, offered_until: null,
  deadline: '2099-01-01T00:01:00.000Z', is_ad: false,
};

describe('global one-shot mobile service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mocks.signInWithOtp.mockResolvedValue({ error: null });
    mocks.verifyOtp.mockResolvedValue({ error: null });
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.signUp.mockResolvedValue({ data: { user: { id: 'private', identities: [{}] }, session: null }, error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'private' } }, error: null });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.refreshSession.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.from.mockReturnValue({
      upload: mocks.upload, createSignedUrl: mocks.createSignedUrl, remove: mocks.remove,
    });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.manipulateAsync.mockResolvedValue({ base64: 'aGVsbG8=' });
    mocks.registerForPushNotifications.mockResolvedValue('push-token');
    mocks.getReduceMotion.mockResolvedValue(false);
    mocks.addReduceMotionListener.mockReturnValue({ remove: vi.fn() });
  });

  it('restores public browsing without ever creating an anonymous session', async () => {
    expect(await restoreOneShotSession()).toBeNull();
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
    const session = { user: { id: 'verified-user' } };
    mocks.getSession.mockResolvedValue({ data: { session }, error: null });
    expect(await restoreOneShotSession()).toBe(session);
  });

  it('shows only Gallery and Top 100 until server eligibility is granted', () => {
    expect(visibleOneShotTabs(false)).toEqual(['Gallery', 'Top 100']);
    expect(visibleOneShotTabs(true)).toEqual(['Queue', 'Gallery', 'Top 100', 'Market']);
  });

  it('surfaces startup errors for retry rather than anonymous fallback', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: new Error('Offline') });
    await expect(restoreOneShotSession()).rejects.toThrow('Offline');
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });

  it('selling a position does not consume the photo right or block business repeat joins', () => {
    expect(canJoinOneShot({ user_id: 'u', kind: 'private', eligible: true, consumed: false, sold: true, bought: false })).toBe(true);
    expect(canJoinOneShot({ user_id: 'u', kind: 'private', eligible: true, consumed: true, sold: false, bought: true })).toBe(false);
    expect(canJoinOneShot({ user_id: 'u', kind: 'business', eligible: true, consumed: true, sold: true, bought: true })).toBe(true);
    expect(canJoinOneShot({ user_id: 'u', kind: 'business', eligible: false, consumed: false, sold: false, bought: false })).toBe(false);
    expect(canJoinOneShot(null)).toBe(false);
  });

  it('enforces Brand video duration, size, and MP4 format limits', () => {
    expect(() => validateOneShotBrandVideo(50 * 1024 * 1024, 30_000, 'video/mp4')).not.toThrow();
    expect(() => validateOneShotBrandVideo(50 * 1024 * 1024 + 1, 30_000, 'video/mp4'))
      .toThrow(en.errors.brandMediaTooLarge);
    expect(() => validateOneShotBrandVideo(1, 30_001, 'video/mp4')).toThrow(en.errors.brandVideoTooLong);
    expect(() => validateOneShotBrandVideo(1, 30_000, 'video/quicktime')).toThrow(en.errors.brandVideoFormat);
  });

  it('requires Storage to confirm deletion of a retired Brand asset', async () => {
    const path = 'brand/owner/asset.jpg';
    mocks.remove.mockResolvedValueOnce({ data: [{ name: path }], error: null });
    const { deleteRetiredOneShotBrandAssetMedia } = await import('../src/lib/oneShot');
    await expect(deleteRetiredOneShotBrandAssetMedia(path)).resolves.toBeUndefined();
    mocks.remove.mockResolvedValueOnce({ data: [], error: null });
    await expect(deleteRetiredOneShotBrandAssetMedia(path)).rejects.toThrow(en.errors.brandDeleteUnconfirmed);
  });

  it('times out stalled startup and RPC requests without inventing a successful outcome', async () => {
    vi.useFakeTimers();
    try {
      mocks.getSession.mockReturnValue(new Promise(() => {}));
      mocks.rpc.mockReturnValue(new Promise(() => {}));
      const sessionFailure = expect(restoreOneShotSession()).rejects.toThrow('Connection timed out');
      const rpcFailure = expect(getOneShotGallery('votes')).rejects.toThrow('server may still have received');
      await vi.advanceTimersByTimeAsync(15_000);
      await Promise.all([sessionFailure, rpcFailure]);
      expect(mocks.signInAnonymously).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each(['01701234567', '+0123456789', '+49 1701234567', '+1', '+1234567890123456'])(
    'rejects invalid E.164 phone %s', async (phone) => {
      await expect(sendOneShotPhoneConfirmation(phone)).rejects.toThrow('E.164');
      expect(mocks.updateUser).not.toHaveBeenCalled();
    },
  );

  it('rejects invalid SMS codes and forwards provider verification failures', async () => {
    await expect(verifyOneShotPhoneConfirmation('+491701234567', 'oops')).rejects.toThrow('verification code');
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    mocks.verifyOtp.mockResolvedValue({ error: new Error('Expired OTP') });
    await expect(verifyOneShotPhoneConfirmation('+491701234567', '123456')).rejects.toThrow(en.errors.smsCodeExpired);
  });

  it('translates SMS provider rate limits and network failures', async () => {
    mocks.updateUser.mockResolvedValue({
      error: Object.assign(new Error('Too many requests'), { code: 'over_sms_send_rate_limit', status: 429 }),
    });
    await expect(sendOneShotPhoneConfirmation('+491701234567')).rejects.toThrow(en.errors.smsRateLimited);
    mocks.updateUser.mockResolvedValue({ error: new Error('Failed to fetch') });
    await expect(sendOneShotPhoneConfirmation('+491701234567')).rejects.toThrow(en.errors.smsUnavailable);
    mocks.updateUser.mockResolvedValue({
      error: Object.assign(new Error('SMS provider failed'), { code: 'sms_send_failed', status: 500 }),
    });
    await expect(sendOneShotPhoneConfirmation('+491701234567')).rejects.toThrow(en.errors.smsUnavailable);
    mocks.verifyOtp.mockResolvedValue({ error: Object.assign(new Error('Invalid token'), { code: 'invalid_otp' }) });
    await expect(verifyOneShotPhoneConfirmation('+491701234567', '123456')).rejects.toThrow(en.errors.smsCodeInvalid);
  });

  it('uses localized accessibility descriptions for queue countdowns', () => {
    expect(en.queue.secondsRemaining_one).toContain('{{count}}');
    expect(en.queue.launchCountdownAccessibility).toMatch(/days, hours, minutes and seconds/);
    expect(de.queue.secondsRemaining_one).toContain('{{count}}');
    expect(de.queue.launchCountdownAccessibility).toMatch(/Tagen, Stunden, Minuten und Sekunden/);
    const liveMoment = readFileSync(new URL('../src/components/LiveMoment.tsx', import.meta.url), 'utf8');
    expect(liveMoment).toContain("t('queue.secondsRemaining', { count: seconds })");
    expect(liveMoment).toContain("t('queue.launchCountdownAccessibility')");
    expect(liveMoment).toContain('signInLink: { flexDirection:');
    expect(liveMoment).toContain('minHeight: 44');
    const screen = readFileSync(new URL('../src/screens/OneShotScreen.tsx', import.meta.url), 'utf8');
    expect(screen).toContain('placeholderTextColor={colors.textMuted}');
    expect(screen).toContain('profileButton: { width: 44, height: 44');
    expect(screen).toContain("const publicTabs: Tab[] = ['Gallery', 'Top 100']");
  });

  it('uses only existing email sign-in, without self-approving businesses', async () => {
    await signInOneShotBusiness(' company@example.com ', 'password');
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: 'company@example.com', password: 'password',
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('registers private email without assuming an unconfirmed address is signed in', async () => {
    expect(await registerOneShotPrivate(' user@example.com ', 'secret')).toBe(false);
    expect(mocks.signUp).toHaveBeenCalledWith({ email: 'user@example.com', password: 'secret' });
    mocks.signUp.mockResolvedValueOnce({ data: { user: { identities: [] }, session: null }, error: null });
    await expect(registerOneShotPrivate('taken@example.com', 'secret')).rejects.toThrow(en.errors.accountExists);
  });

  it('attaches a phone only to the signed-in UID and confirms it as a phone change', async () => {
    await sendOneShotPhoneConfirmation('+491701234567');
    expect(mocks.updateUser).toHaveBeenCalledWith({ phone: '+491701234567' });
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
    await verifyOneShotPhoneConfirmation('+491701234567', '123456');
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ phone: '+491701234567', token: '123456', type: 'phone_change' });
    expect(mocks.refreshSession).toHaveBeenCalledOnce();
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await expect(sendOneShotPhoneConfirmation('+491701234567')).rejects.toThrow(en.errors.signInRequired);
    expect(mocks.updateUser).toHaveBeenCalledTimes(1);
  });

  it('does not verify or switch accounts when a phone is already in use', async () => {
    mocks.updateUser.mockResolvedValueOnce({ error: new Error('Phone number already registered') });
    await expect(sendOneShotPhoneConfirmation('+491701234567')).rejects.toThrow('Phone number already registered');
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });

  it('upgrades only the original verified phone account without creating another UID', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: {
      user: { id: 'original', phone: '+491701234567', phone_confirmed_at: '2026-10-20', email: null },
    }, error: null });
    await upgradeOneShotPhoneAccount(' original@example.com ', 'secret');
    expect(mocks.updateUser).toHaveBeenCalledWith({ email: 'original@example.com', password: 'secret' });
    expect(mocks.signUp).not.toHaveBeenCalled();
    mocks.getUser.mockResolvedValueOnce({ data: {
      user: { id: 'unverified', phone: '+491701234567', phone_confirmed_at: null, email: null },
    }, error: null });
    await expect(upgradeOneShotPhoneAccount('other@example.com', 'secret')).rejects.toThrow(en.errors.phoneAccountRequired);
    expect(mocks.updateUser).toHaveBeenCalledTimes(1);
  });

  it('signs out to public browsing, including no fallback on errors', async () => {
    await signOutOneShot();
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    mocks.signOut.mockResolvedValue({ error: new Error('Sign-out failed') });
    await expect(signOutOneShot()).rejects.toThrow('Sign-out failed');
    expect(mocks.signInAnonymously).not.toHaveBeenCalled();
  });

  it('uses server account state as-is, including unapproved email ineligibility', async () => {
    const state = { server_now: '2026-01-01Z', account: null, entry: null, waiting_count: 12 };
    mocks.rpc.mockResolvedValue({ data: state, error: null });
    expect(await getOneShotState()).toBe(state);
    expect(mocks.rpc).toHaveBeenCalledWith('one_shot_state');
  });

  it('initializes state, registers push, then joins the global queue', async () => {
    expect(await joinOneShot()).toEqual({ notificationWarning: null });
    expect(mocks.rpc.mock.calls).toEqual([['one_shot_state'], ['join_one_shot']]);
    expect(mocks.rpc.mock.invocationCallOrder[0]).toBeLessThan(mocks.registerForPushNotifications.mock.invocationCallOrder[0]);
    expect(mocks.registerForPushNotifications.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[1]);
  });

  it.each(['unavailable', 'denied'])('warns but still joins when push is %s', async (mode) => {
    if (mode === 'denied') mocks.registerForPushNotifications.mockRejectedValue(new Error('Denied'));
    else mocks.registerForPushNotifications.mockResolvedValue(null);
    const result = await joinOneShot();
    expect(result.notificationWarning).toContain('your 60 seconds start automatically');
    expect(result.notificationWarning).toContain('missing your turn consumes your shot');
    expect(mocks.rpc).toHaveBeenLastCalledWith('join_one_shot');
  });

  it('propagates join failures and uses parameterless leave/accept RPCs', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: {}, error: null })
      .mockResolvedValueOnce({ data: null, error: new Error('Not eligible') });
    await expect(joinOneShot()).rejects.toThrow('Not eligible');
    await leaveOneShot();
    expect(mocks.rpc).toHaveBeenLastCalledWith('leave_one_shot');
    await acceptOneShot();
    expect(mocks.rpc).toHaveBeenLastCalledWith('accept_one_shot');
  });

  it('requests the vote-ranked Top 100 without counting views on list retrieval', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: 'photo-1', votes: 3, views: 4 }], error: null });
    expect(await getOneShotGallery('votes')).toEqual([{ id: 'photo-1', votes: 3, views: 4 }]);
    expect(mocks.rpc).toHaveBeenCalledWith('one_shot_gallery', { p_sort: 'votes' });
  });

  it('can browse the gallery even if account eligibility lookup fails', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: new Error('Account unavailable') })
      .mockResolvedValueOnce({ data: [], error: null });
    await expect(getOneShotState()).rejects.toThrow('Account unavailable');
    expect(await getOneShotGallery('votes')).toEqual([]);
  });

  it('delegates deliberate views and idempotent votes to the server', async () => {
    await engageOneShotPhoto('photo-1', 'view');
    await engageOneShotPhoto('photo-1', 'vote');
    expect(mocks.rpc.mock.calls).toEqual([
      ['engage_one_shot_photo', { p_photo_id: 'photo-1', p_action: 'view' }],
      ['engage_one_shot_photo', { p_photo_id: 'photo-1', p_action: 'vote' }],
    ]);
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Cannot vote for own photo') });
    await expect(engageOneShotPhoto('photo-1', 'vote')).rejects.toThrow('Cannot vote for own photo');
  });

  it('reads authoritative details by ID and preserves unavailable/error responses', async () => {
    expect(await getOneShotPhoto('photo-a')).toBeNull();
    expect(mocks.rpc).toHaveBeenLastCalledWith('one_shot_photo', { p_photo_id: 'photo-a' });
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Offline') });
    await expect(getOneShotPhoto('photo-a')).rejects.toThrow('Offline');
  });

  it('refreshes open Queue photo A after latest advances to B, including votes, errors and expiry', async () => {
    vi.useFakeTimers();
    mocks.getReduceMotion.mockResolvedValue(true);
    // Drive the screen's hooks and event handlers without requiring a native renderer.
    const slots: unknown[] = [];
    let cursor = 0;
    let mounting = true;
    const effects: React.EffectCallback[] = [];
    const cleanups: (() => void)[] = [];
    vi.mocked(React.useState).mockImplementation((initial?: unknown): [unknown, React.Dispatch<unknown>] => {
      const index = cursor++;
      if (mounting) slots[index] = initial;
      return [slots[index], (value: unknown) => {
        slots[index] = typeof value === 'function' ? value(slots[index]) : value;
      }];
    });
    vi.mocked(React.useRef).mockImplementation((initial: unknown) => {
      const index = cursor++;
      if (mounting) slots[index] = { current: initial };
      return slots[index] as React.RefObject<unknown>;
    });
    vi.mocked(React.useCallback).mockImplementation((callback) => callback);
    vi.mocked(React.useEffect).mockImplementation((effect) => {
      if (mounting) effects.push(effect);
    });
    const render = () => { cursor = 0; return OneShotScreen({ userId: 'viewer', userIdentity: 'viewer@example.com', phoneVerified: true }); };
    type Node = { type?: unknown; props?: { title?: string; disabled?: boolean; accessibilityLabel?: string; secureTextEntry?: boolean; animationType?: string; onPress?: () => void; onOpen?: () => void; photo?: OneShotPhoto | null; children?: unknown } };
    const nodes = (tree: unknown): Node[] => {
      if (Array.isArray(tree)) return tree.flatMap(nodes);
      if (!tree || typeof tree !== 'object') return [];
      const node = tree as Node;
      return [node, ...nodes(node.props?.children)];
    };
    const button = (title: string) => {
      const node = nodes(render()).find((node) => node.props?.title === title);
      expect(node, `button ${title}`).toBeDefined();
      return node!.props!;
    };
    const text = (tree: unknown): string => Array.isArray(tree) ? tree.map(text).join('')
      : tree && typeof tree === 'object' ? text((tree as Node).props?.children)
        : typeof tree === 'string' || typeof tree === 'number' ? String(tree) : '';
    const a: OneShotPhoto = {
      id: 'photo-a', storage_path: 'a.jpg', created_at: new Date().toISOString(),
      visible_until: new Date(Date.now() + 86_400_000).toISOString(),
      votes: 0, views: 0, likes: 0, applause: 0, semel: 0, fire: 0,
      is_own: false, has_voted: false, has_liked: false, has_applauded: false, has_semel: false, has_fired: false,
    };
    const galleryPhoto = { ...a, id: 'gallery-photo' };
    const b = { ...a, id: 'photo-b', storage_path: 'b.jpg' };
    let latest = a;
    let latestOffline = false;
    let available = true;
    let offline = false;
    mocks.rpc.mockImplementation(async (name: string, params?: { p_photo_id: string; p_action?: string }) => {
      if (name === 'one_shot_state') return { data: {
        server_now: new Date().toISOString(), entry: null, waiting_count: 0,
        account: { user_id: 'viewer', kind: 'private', eligible: true, consumed: false, sold: false, bought: false },
      }, error: null };
      if (name === 'one_shot_latest_photo') return latestOffline
        ? { data: null, error: new Error('Offline latest') }
        : { data: { ...latest }, error: null };
      if (name === 'one_shot_gallery') return { data: [{ ...galleryPhoto }], error: null };
      if (name === 'one_shot_photo') {
        expect(params?.p_photo_id).toBe('photo-a');
        return { data: available ? { ...a } : null, error: offline ? new Error('Offline details') : null };
      }
      if (name === 'engage_one_shot_photo') {
        if (params?.p_photo_id === 'gallery-photo') {
          galleryPhoto.votes = 1; galleryPhoto.has_voted = true;
          return { data: null, error: null };
        }
        expect(params?.p_photo_id).toBe('photo-a');
        if (params?.p_action === 'vote') { a.votes = 7; a.has_voted = true; }
        else a.views = 12;
        return { data: null, error: null };
      }
      throw new Error(`Unexpected RPC ${name}`);
    });
    try {
      render();
      mounting = false;
      for (const effect of effects) {
        const cleanup = effect();
        if (cleanup) cleanups.push(cleanup);
      }
      await vi.advanceTimersByTimeAsync(0);
      expect(nodes(render()).filter((node) => node.type === 'Modal').map((node) => node.props?.animationType))
        .toEqual(['none', 'none', 'none', 'none', 'none', 'none']);
      const galleryShot = nodes(render()).find((node) => node.props?.accessibilityLabel === 'Give a shot. Total so far: 0');
      expect(galleryShot?.props?.disabled).toBe(false);
      mocks.rpc.mockClear();
      galleryShot!.props!.onPress!();
      await vi.advanceTimersByTimeAsync(0);
      expect(mocks.rpc).toHaveBeenCalledWith('engage_one_shot_photo', { p_photo_id: 'gallery-photo', p_action: 'vote' });
      expect(mocks.rpc).not.toHaveBeenCalledWith('engage_one_shot_photo', { p_photo_id: 'gallery-photo', p_action: 'view' });
      expect(nodes(render()).find((node) => node.props?.accessibilityLabel === 'Shot already given. Total so far: 1')?.props?.disabled).toBe(true);
      nodes(render()).find((node) => node.props?.accessibilityLabel === 'Open profile')?.props?.onPress?.();
      expect(text(render())).toContain('Signed in as viewer@example.com');
      expect(nodes(render()).some((node) => node.props?.accessibilityLabel === 'Find users by @username')).toBe(true);
      expect(button('Save username').disabled).toBe(true);
      expect(button('Search').disabled).toBe(true);
      const screen = readFileSync(new URL('../src/screens/OneShotScreen.tsx', import.meta.url), 'utf8');
      expect(screen).toContain('secureTextEntry={secure && !passwordVisible}');
      expect(screen).toContain("accessibilityLabel={passwordVisible ? hidePasswordLabel : showPasswordLabel}");
      expect(screen).toContain('takePictureAsync({ quality: 1, shutterSound: false })');
      expect(screen).not.toContain('launchCameraAsync');
      nodes(render()).find((node) => node.props?.accessibilityLabel === 'Live')?.props?.onPress?.();
      mocks.rpc.mockClear();
      const live = nodes(render()).find((node) => node.props?.onOpen);
      expect(live).toBeDefined();
      live!.props!.onOpen!();
      await vi.advanceTimersByTimeAsync(0);
      expect(text(render())).toContain('0 shots · 12 views');
      latest = b;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(nodes(render()).find((node) => node.props?.onOpen)?.props?.photo).toMatchObject({ id: 'photo-b' });
      latestOffline = true;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(nodes(render()).find((node) => node.props?.onOpen)?.props?.photo).toMatchObject({ id: 'photo-b' });
      expect(text(render())).toContain('Offline latest');
      latestOffline = false;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(text(render())).not.toContain('Offline latest');
      button('Give a shot').onPress!();
      await vi.advanceTimersByTimeAsync(0);
      expect(button('Shot already given').disabled).toBe(true);
      expect(text(render())).toContain('7 shots · 12 views');
      offline = true;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(text(render())).toContain('Offline details');
      expect(button('Shot already given').disabled).toBe(true);
      offline = false;
      button('Retry photo details').onPress!();
      await vi.advanceTimersByTimeAsync(0);
      expect(text(render())).not.toContain('Offline details');
      available = false;
      await vi.advanceTimersByTimeAsync(5_000);
      expect(text(render())).not.toContain('Photo details');
    } finally {
      cleanups.forEach((cleanup) => cleanup());
      vi.restoreAllMocks();
      vi.useRealTimers();
    }
  });

  it('retrieves private history and lists interest without any buyer/payment/swap call', async () => {
    await getOneShotHistory();
    await getOneShotMarket();
    await listOneShotPosition();
    await cancelOneShotListing();
    expect(mocks.rpc.mock.calls).toEqual([
      ['one_shot_my_photos'], ['one_shot_market'],
      ['list_one_shot_position', { p_price: null }], ['cancel_one_shot_listing'],
    ]);
  });

  it('lists a priced position and reads server-side market pricing', async () => {
    await listOneShotPosition(100);
    expect(mocks.rpc).toHaveBeenLastCalledWith('list_one_shot_position', { p_price: 100 });

    mocks.rpc.mockResolvedValue({ data: { currency: 'CHF', fee_percent: 10, min_price: 10 }, error: null });
    expect(await getOneShotMarketPricing()).toEqual({ currency: 'CHF', fee_percent: 10, min_price: 10 });
    expect(mocks.rpc).toHaveBeenLastCalledWith('one_shot_market_pricing');
  });

  it('reads the ad market, ad-buying flag, and buys an ad slot via dedicated RPCs', async () => {
    mocks.rpc.mockResolvedValue({ data: [{ id: 'ad-1', position: 11, is_own: false, price: 100, created_at: '2026-01-01T00:00:00Z' }], error: null });
    expect(await getOneShotAdMarket()).toEqual([{ id: 'ad-1', position: 11, is_own: false, price: 100, created_at: '2026-01-01T00:00:00Z' }]);
    expect(mocks.rpc).toHaveBeenLastCalledWith('one_shot_ad_market');

    mocks.rpc.mockResolvedValue({ data: true, error: null });
    expect(await getOneShotAdBuyingEnabled()).toBe(true);
    expect(mocks.rpc).toHaveBeenLastCalledWith('one_shot_ad_buying_enabled');

    mocks.rpc.mockResolvedValue({ data: { new_position: 11, seller_new_position: 42, authorization_id: 'auth-1', simulated: true, currency: 'CHF', price: 100, fee: 10, seller_net: 90 }, error: null });
    expect(await buyOneShotAdSlot('ad-1')).toMatchObject({ new_position: 11, simulated: true, fee: 10, seller_net: 90 });
    expect(mocks.rpc).toHaveBeenLastCalledWith('buy_one_shot_ad_slot', { p_listing_id: 'ad-1' });
  });

  it('propagates ad-slot purchase failures without inventing a result', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Ad slot no longer available') });
    await expect(buyOneShotAdSlot('ad-1')).rejects.toThrow('Ad slot no longer available');
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Ad buying is not enabled') });
    await expect(getOneShotAdBuyingEnabled()).rejects.toThrow('Ad buying is not enabled');
  });

  it('requests server-controlled image links without client storage signing or expiry input', async () => {
    mocks.invoke.mockResolvedValue({ data: { signedUrl: 'https://example.com/signed', validForMs: 50_000 }, error: null });
    expect(await getOneShotPhotoUrl('user/entry.jpg')).toMatchObject({ signedUrl: 'https://example.com/signed' });
    expect(mocks.invoke).toHaveBeenCalledWith('one-shot-image', { body: { path: 'user/entry.jpg' }, headers: { Authorization: '' } });
    expect(mocks.createSignedUrl).not.toHaveBeenCalled();
    mocks.invoke.mockResolvedValue({ data: null, error: new Error('Expired photo') });
    await expect(getOneShotPhotoUrl('user/entry.jpg')).rejects.toThrow('Expired photo');
  });

  it('forwards the current session for server-verified own history', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'test-session' } }, error: null });
    mocks.invoke.mockResolvedValue({ data: { signedUrl: 'https://example.com/signed', validForMs: 50_000 }, error: null });
    await getOneShotPhotoUrl('user/entry.jpg');
    expect(mocks.invoke.mock.calls[0][1].headers.Authorization).toBe(['Bearer', 'test-session'].join(' '));
  });

  it('rejects expired links in transit and times out stalled image requests', async () => {
    vi.useFakeTimers();
    try {
      mocks.invoke.mockImplementationOnce(async () => {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return { data: { signedUrl: 'https://example.com/signed', validForMs: 1000 }, error: null };
      });
      const expired = expect(getOneShotPhotoUrl('user/entry.jpg')).rejects.toThrow('no longer available');
      await vi.advanceTimersByTimeAsync(2000);
      await expired;
      mocks.invoke.mockReturnValue(new Promise(() => {}));
      const stalled = expect(getOneShotPhotoUrl('user/entry.jpg')).rejects.toThrow('Connection timed out');
      await vi.advanceTimersByTimeAsync(15_000);
      await stalled;
    } finally { vi.useRealTimers(); }
  });

  it('fetches global latest independently of ranked gallery and personal eligibility', async () => {
    const newest = { id: 'new-zero-score', votes: 0, views: 0, is_own: false };
    mocks.rpc.mockResolvedValueOnce({ data: newest, error: null });
    expect(await getOneShotLatestPhoto()).toEqual(newest);
    expect(mocks.rpc).toHaveBeenCalledWith('one_shot_latest_photo');
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it('timestamps state at arrival with request midpoint, not after a slow gallery', async () => {
    vi.useFakeTimers();
    const start = Date.parse('2026-01-01T00:00:00Z');
    vi.setSystemTime(start);
    try {
      mocks.rpc.mockImplementation(async (name) => {
        await new Promise((resolve) => setTimeout(resolve, name === 'one_shot_state' ? 200 : 8000));
        return { data: name === 'one_shot_state' ? { server_now: new Date(start + 5100).toISOString() } : [], error: null };
      });
      const state = getTimedOneShotState();
      const gallery = getOneShotGallery('votes');
      await vi.advanceTimersByTimeAsync(200);
      expect(await state).toMatchObject({ offset: 5000, receivedAt: start + 200 });
      await vi.advanceTimersByTimeAsync(7800);
      await gallery;
      expect(remainingSeconds(new Date(start + 65_000).toISOString(), Date.now(), (await state).offset)).toBe(52);
      mocks.rpc.mockResolvedValue({ data: { server_now: 'invalid' }, error: null });
      await expect(getTimedOneShotState()).rejects.toThrow('Invalid server time');
    } finally { vi.useRealTimers(); }
  });

  it('compresses JPEG, uploads once without upsert, and publishes only its entry id', async () => {
    mocks.rpc.mockResolvedValue({ data: 'photo-uuid', error: null });
    expect(await uploadAndPublishOneShot('file://photo', 'user-1', activeEntry)).toBe('photo-uuid');
    expect(mocks.manipulateAsync).toHaveBeenCalledWith('file://photo',
      [{ resize: { width: 1080 } }], { compress: 0.8, format: 'jpeg', base64: true });
    expect(mocks.from).toHaveBeenCalledWith('one-shot-photos');
    expect(mocks.upload).toHaveBeenCalledWith('user-1/entry-1.jpg', expect.any(ArrayBuffer),
      { contentType: 'image/jpeg', upsert: false });
    expect(mocks.rpc).toHaveBeenCalledWith('publish_one_shot', { p_entry_id: 'entry-1' });
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('routes live photos from Brand ad slots to the non-gallery broadcast RPC', async () => {
    mocks.rpc.mockResolvedValue({ data: 'broadcast-uuid', error: null });
    expect(await uploadAndPublishOneShot('file://photo', 'user-1', { ...activeEntry, is_ad: true }))
      .toBe('broadcast-uuid');
    expect(mocks.rpc).toHaveBeenCalledWith('publish_one_shot_brand_live_photo', { p_entry_id: 'entry-1' });
    expect(mocks.rpc).not.toHaveBeenCalledWith('publish_one_shot', { p_entry_id: 'entry-1' });
  });

  it('does not upload or publish if image conversion fails', async () => {
    mocks.manipulateAsync.mockResolvedValue({ base64: null });
    await expect(uploadAndPublishOneShot('file://photo', 'user-1', activeEntry))
      .rejects.toMatchObject({ stage: 'prepare' });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('does not publish or delete after an ambiguous storage failure', async () => {
    mocks.upload.mockResolvedValue({ error: new Error('Network response lost') });
    await expect(uploadAndPublishOneShot('file://photo', 'user-1', activeEntry))
      .rejects.toMatchObject({ stage: 'upload', message: 'Network response lost' });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it('keeps the upload on failed publication and can retry only publication', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: new Error('Lost publication response') });
    await expect(uploadAndPublishOneShot('file://photo', 'user-1', activeEntry))
      .rejects.toMatchObject({ stage: 'publish' });
    expect(mocks.remove).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: 'photo-uuid', error: null });
    expect(await publishOneShot('entry-1')).toBe('photo-uuid');
    expect(mocks.upload).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenLastCalledWith('publish_one_shot', { p_entry_id: 'entry-1' });
  });

  it('reports, blocks, unblocks and appeals only through server RPCs', async () => {
    mocks.rpc.mockResolvedValue({ data: { status: 'reported' }, error: null });
    expect(await reportOneShotPhoto('photo-1', 'spam', '  looks fake  ')).toEqual({ status: 'reported' });
    await reportOneShotPhoto('photo-1', 'minor_safety');
    await blockOneShotAuthor('photo-1');
    await getOneShotBlocks();
    await unblockOneShotUser('block-1');
    await appealOneShotPhoto('photo-1', '  Please review this again  ');
    await appealOneShotSuspension(' This was a mistake ');
    expect(mocks.rpc.mock.calls).toEqual([
      ['report_one_shot_photo', { p_photo_id: 'photo-1', p_reason: 'spam', p_details: 'looks fake' }],
      ['report_one_shot_photo', { p_photo_id: 'photo-1', p_reason: 'minor_safety', p_details: null }],
      ['block_one_shot_author', { p_photo_id: 'photo-1' }],
      ['one_shot_my_blocks'],
      ['unblock_one_shot_user', { p_block_id: 'block-1' }],
      ['appeal_one_shot_photo', { p_photo_id: 'photo-1', p_statement: 'Please review this again' }],
      ['appeal_one_shot_suspension', { p_statement: 'This was a mistake' }],
    ]);
    expect(() => reportOneShotPhoto('photo-1', 'nope' as never)).toThrow('Unsupported report reason');
  });

  it('loads, saves and finds public handles without reading private account fields', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: 'sample_user', error: null })
      .mockResolvedValueOnce({ data: ['sample_user2'], error: null });
    expect(await getOneShotHandle()).toBeNull();
    expect(await setOneShotHandle('@sample_user')).toBe('sample_user');
    expect(await searchOneShotHandles('sample')).toEqual(['sample_user2']);
    expect(mocks.rpc.mock.calls).toEqual([
      ['one_shot_my_handle'],
      ['set_one_shot_handle', { p_handle: 'sample_user' }],
      ['search_one_shot_handles', { p_query: 'sample' }],
    ]);
  });

  it('finds people by handle and returns handle plus user id for starting chats', async () => {
    mocks.rpc.mockResolvedValueOnce({
      data: [{ handle: 'sample_user2', user_id: 'user-2' }],
      error: null,
    });
    expect(await searchOneShotPeople('sample')).toEqual([
      { handle: 'sample_user2', user_id: 'user-2' },
    ]);
    expect(mocks.rpc).toHaveBeenLastCalledWith('search_one_shot_people', { p_query: 'sample' });
  });

  it('explains username collisions without exposing the database error', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'unique constraint' } });
    await expect(setOneShotHandle('taken')).rejects.toThrow(en.errors.handleTaken);
  });

  it('stops before publication when the automatic scan blocks the upload', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'test-session' } }, error: null });
    mocks.invoke.mockResolvedValue({ data: { verdict: 'blocked', reason: 'sexual' }, error: null });
    await expect(uploadAndPublishOneShot('file://photo', 'user-1', activeEntry))
      .rejects.toMatchObject({ stage: 'blocked', message: expect.stringContaining('safety check blocked') });
    expect(mocks.invoke).toHaveBeenCalledWith('one-shot-scan', {
      body: { entryId: 'entry-1' }, headers: { Authorization: ['Bearer', 'test-session'].join(' ') },
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it.each([
    ['provider unavailable', () => mocks.invoke.mockResolvedValue({ data: { verdict: 'unavailable', reason: null }, error: null })],
    ['function error', () => mocks.invoke.mockResolvedValue({ data: null, error: new Error('Edge down') })],
    ['network failure', () => mocks.invoke.mockRejectedValue(new Error('Offline'))],
  ])('publishes fail-open when the scan fails (%s)', async (_label, setup) => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'test-session' } }, error: null });
    setup();
    mocks.rpc.mockResolvedValue({ data: 'photo-uuid', error: null });
    expect(await uploadAndPublishOneShot('file://photo', 'user-1', activeEntry)).toBe('photo-uuid');
    expect(mocks.rpc).toHaveBeenCalledWith('publish_one_shot', { p_entry_id: 'entry-1' });
  });

  it('skips the scan when it could push publication past the deadline', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2099-01-01T00:00:55Z'));
    try {
      mocks.getSession.mockResolvedValue({ data: { session: { access_token: 'test-session' } }, error: null });
      mocks.rpc.mockResolvedValue({ data: 'photo-uuid', error: null });
      expect(await uploadAndPublishOneShot('file://photo', 'user-1', activeEntry)).toBe('photo-uuid');
      expect(mocks.invoke).not.toHaveBeenCalled();
    } finally { now.mockRestore(); }
  });

  it('rejects expired or not-yet-accepted entries before preparing an image', async () => {
    await expect(uploadAndPublishOneShot('file://photo', 'user-1',
      { ...activeEntry, deadline: '2000-01-01T00:00:00Z' })).rejects.toThrow('60 seconds have ended');
    await expect(uploadAndPublishOneShot('file://photo', 'user-1',
      { ...activeEntry, status: 'offered' })).rejects.toThrow('60 seconds have ended');
    expect(mocks.manipulateAsync).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('rechecks the deadline after compression', async () => {
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValueOnce(Date.parse('2099-01-01T00:00:59Z'))
      .mockReturnValue(Date.parse('2099-01-01T00:01:00Z'));
    try {
      await expect(uploadAndPublishOneShot('file://photo', 'user-1', activeEntry))
        .rejects.toThrow('60 seconds have ended');
      expect(mocks.upload).not.toHaveBeenCalled();
    } finally { now.mockRestore(); }
  });

  it('calculates countdowns from the server clock with safe expiry boundaries', () => {
    const now = Date.parse('2026-01-01T00:00:00Z');
    expect(remainingSeconds('2026-01-01T00:01:00Z', now)).toBe(60);
    expect(remainingSeconds('2026-01-01T00:05:00Z', now)).toBe(300);
    expect(remainingSeconds('2026-01-01T00:01:00Z', now, 30_000)).toBe(30);
    expect(remainingSeconds('2026-01-01T00:01:00Z', now, 60_000)).toBe(0);
    expect(remainingSeconds('2025-01-01T00:00:00Z', now)).toBe(0);
    expect(remainingSeconds(null, now)).toBe(0);
    expect(remainingSeconds('invalid', now)).toBe(0);
    expect(remainingSeconds('2026-01-01T00:01:00Z', now, Number.NaN)).toBe(0);
  });

  it('keeps the active entry free of legacy regions, sponsors, and purchase screens', () => {
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
    expect(app).toContain('SemelApp');
    expect(app).not.toMatch(/RegionProvider|RegionSelector|ShopScreen|CurrentScreen|signInAnonymously|RevenueCat/);
    // Payment/interest copy now lives in the English i18n bundle.
    const enBundle = readFileSync(new URL('../src/i18n/en.ts', import.meta.url), 'utf8');
    expect(enBundle).toContain('Payments are disabled — interest only');
    expect(enBundle).toContain('after the first successful buy they can never sell');
    expect(enBundle).toContain('companies may buy and publish, but can never list or sell');
    const screen = readFileSync(new URL('../src/screens/OneShotScreen.tsx', import.meta.url), 'utf8');
    expect(screen).not.toMatch(/purchasePackage|purchaseProduct|swap_queue|buy_one_shot/);
  });
});

describe('theme preference', () => {
  it('follows the device only when the user chose system', async () => {
    const { resolveScheme } = await vi.importActual<typeof import('../src/ThemeContext')>('../src/ThemeContext');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
});
