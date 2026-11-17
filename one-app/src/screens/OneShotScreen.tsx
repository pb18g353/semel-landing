import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, AppState, Image, Modal, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, CameraView } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  Aperture, ArrowRight, ArrowUpRight, ArrowUpDown, Bell, Check, ChevronDown, Circle, Clock3,
  Croissant, Eye, EyeOff, Flame, Globe2, Grid2X2, Hand, Heart, ImagePlus, LogOut, MessageCircle,
  Pause, Play, RefreshCw, Search, Send, Star, Trash2, Trophy, UserRound, Users, Video, Volume2,
  VolumeX, X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import LiveMoment from '../components/LiveMoment';
import BrandContentPanel from '../components/BrandContentPanel';
import BrandMomentMedia from '../components/BrandMomentMedia';
import { StatusBar } from 'expo-status-bar';
import { SUPPORTED_LANGUAGES, changeLanguage, type AppLanguage } from '../i18n';
import {
  appealOneShotPhoto, appealOneShotSuspension, blockOneShotAuthor, buyOneShotAdSlot, buyOneShotPosition, cancelOneShotListing, canJoinOneShot, engageOneShotPhoto, getOneShotAdBuyingEnabled, getOneShotAdMarket, getOneShotBlocks, getOneShotConversation, getOneShotConversations, getOneShotGallery,
  getOneShotHandle, getOneShotHistory, getOneShotMarket, getOneShotMarketPricing, getOneShotNotifications, getOneShotPhotoUrl, getOneShotTestTradeEnabled, getTimedOneShotState, getOneShotLatestPhoto, getOneShotPhoto,
  getOneShotCurrentBrandBroadcast, getOneShotTop100,
  joinOneShot, leaveOneShot, listOneShotPosition, markOneShotNotificationsRead, normalizeOneShotPhone, ONE_SHOT_REPORT_REASONS, oneShotErrorMessage,
  OneShotAdListing, OneShotBlock, OneShotBrandBroadcast, OneShotConversation, OneShotListing, OneShotMarketPricing, OneShotMessage, OneShotNotification, OneShotPhoto, OneShotReportReason, OneShotState, OneShotTop100Entry, OneShotUploadError, publishOneShot, publishOneShotBrandLivePhoto,
  remainingSeconds, reportOneShotPhoto, registerOneShotPrivate, searchOneShotHandles, sendOneShotMessage, sendOneShotMessageImage, sendOneShotPhoneConfirmation,
  setOneShotHandle, signInOneShotBusiness, signOutOneShot, unblockOneShotUser, upgradeOneShotPhoneAccount,
  uploadAndPublishOneShot, verifyOneShotPhoneConfirmation,
} from '../lib/oneShot';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme, THEME_PREFERENCES } from '../ThemeContext';

type Tab = 'Queue' | 'Gallery' | 'Top 100' | 'Market' | 'Account';
const privateTabs: Tab[] = ['Queue', 'Gallery', 'Top 100', 'Market'];
const publicTabs: Tab[] = ['Gallery', 'Top 100'];
export const visibleOneShotTabs = (eligible: boolean): Tab[] => eligible ? privateTabs : publicTabs;
const tabIcons = { Queue: Globe2, Gallery: Grid2X2, 'Top 100': Trophy, Market: ArrowUpDown, Account: UserRound };
const tabLabelKeys: Record<Tab, string> = { Queue: 'tabs.live', Gallery: 'tabs.gallery', 'Top 100': 'tabs.top100', Market: 'tabs.market', Account: 'tabs.me' };

function formatDateTime(value: string | null, language: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
}

function Button({ title, onPress, disabled = false, variant = 'primary', icon: Icon, flex = false }: {
  title: string; onPress: () => void; disabled?: boolean;
  variant?: 'primary' | 'secondary'; icon?: React.ComponentType<{ size?: number; color?: string }>; flex?: boolean;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const isPrimary = variant === 'primary';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        flex && styles.buttonFlex,
        !isPrimary && styles.buttonSecondary,
        pressed && !disabled && (isPrimary ? styles.buttonPressed : styles.buttonSecondaryPressed),
        disabled && styles.disabled,
      ]}>
      {Icon ? <Icon size={18} color={isPrimary ? colors.onAccent : colors.text} /> : null}
      <Text style={[styles.buttonText, !isPrimary && styles.buttonTextSecondary]}>{title}</Text>
    </Pressable>
  );
}

function Field({ label, value, onChangeText, placeholder, secure = false, showPasswordLabel, hidePasswordLabel, keyboardType, autoComplete, editable = true, accessibilityLabel, multiline = false, maxLength }: {
  label?: string; value: string; onChangeText: (value: string) => void; placeholder: string;
  secure?: boolean; keyboardType?: 'phone-pad' | 'email-address' | 'number-pad';
  showPasswordLabel?: string; hidePasswordLabel?: string;
  autoComplete?: 'tel' | 'email' | 'current-password' | 'sms-otp'; editable?: boolean; accessibilityLabel: string;
  multiline?: boolean; maxLength?: number;
}) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [focused, setFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const input = <TextInput accessibilityLabel={accessibilityLabel} placeholder={placeholder}
    placeholderTextColor={colors.textMuted}
    style={secure ? styles.secureInput : [styles.input, multiline && styles.inputMultiline, focused && styles.inputFocused]}
    value={value} onChangeText={onChangeText}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    keyboardType={keyboardType} autoComplete={autoComplete}
    secureTextEntry={secure && !passwordVisible} editable={editable} multiline={multiline} maxLength={maxLength} />;
  return (
    <View style={styles.field}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      {secure ? <View style={[styles.secureInputContainer, focused && styles.secureInputContainerFocused]}>
        {input}
        <Pressable accessibilityRole="button"
          accessibilityLabel={passwordVisible ? hidePasswordLabel : showPasswordLabel}
          accessibilityState={{ selected: passwordVisible }} disabled={!editable}
          onPress={() => setPasswordVisible((visible) => !visible)} style={styles.passwordToggle}>
          {passwordVisible ? <EyeOff size={20} color={colors.textMuted} /> : <Eye size={20} color={colors.textMuted} />}
        </Pressable>
      </View> : input}
    </View>
  );
}

function PhotoImage({ path, large = false, onPress }: { path: string; large?: boolean; onPress?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    let sequence = 0;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    setUrl(null);
    setError(null);
    const load = async () => {
      const current = ++sequence;
      try {
        const image = await getOneShotPhotoUrl(path);
        if (alive && current === sequence) {
          clearTimeout(expiry);
          setUrl(image.signedUrl);
          setError(null);
          expiry = setTimeout(() => {
            setUrl(null);
            setError(t('photo.expired'));
          }, image.validForMs);
        }
      } catch (failure) {
        if (alive && current === sequence) {
          clearTimeout(expiry);
          setUrl(null); setError(oneShotErrorMessage(failure));
        }
      }
    };
    void load();
    const interval = setInterval(() => void load(), 45_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void load();
    });
    return () => { alive = false; clearTimeout(expiry); clearInterval(interval); listener.remove(); };
  }, [path, retry, t]);
  return (
    <View>
      {url ? onPress ? <Pressable accessibilityRole="button" accessibilityLabel={t('photoCard.open')} onPress={onPress}>
        <Image source={{ uri: url }} accessibilityLabel={t('photo.label')}
          style={[styles.photo, large && styles.largePhoto]} resizeMode="contain"
          onError={() => { setUrl(null); setError(t('photo.unavailable')); }} />
      </Pressable> : <Image source={{ uri: url }} accessibilityLabel={t('photo.label')}
        style={[styles.photo, large && styles.largePhoto]} resizeMode="contain"
        onError={() => { setUrl(null); setError(t('photo.unavailable')); }} />
        : error ? <Text accessibilityRole="alert" style={styles.muted}>{error}</Text>
          : <ActivityIndicator color={colors.accent} />}
      {error && <Button title={t('photo.retry')} onPress={() => setRetry((value) => value + 1)} />}
    </View>
  );
}

export default function OneShotScreen({ userId, userIdentity, userEmail = null, phoneVerified = false, onPhoneVerified }: {
  userId: string | null; userIdentity: string | null; userEmail?: string | null; phoneVerified?: boolean;
  onPhoneVerified?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors, scheme, preference: themePreference, setPreference: setThemePreference } = useTheme();
  const styles = getStyles(colors);
  const [tab, setTab] = useState<Tab>('Gallery');
  const [language, setLanguage] = useState<string>(i18n.language);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [state, setState] = useState<OneShotState | null>(null);
  const [photos, setPhotos] = useState<OneShotPhoto[]>([]);
  const [latestPhoto, setLatestPhoto] = useState<OneShotPhoto | null>(null);
  const [brandBroadcast, setBrandBroadcast] = useState<OneShotBrandBroadcast | null>(null);
  const [latestError, setLatestError] = useState<string | null>(null);
  const [listings, setListings] = useState<OneShotListing[]>([]);
  const [pricing, setPricing] = useState<OneShotMarketPricing | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [testTradeEnabled, setTestTradeEnabled] = useState(false);
  const [pendingBuy, setPendingBuy] = useState<OneShotListing | null>(null);
  const [adBuyingEnabled, setAdBuyingEnabled] = useState(false);
  const [adListings, setAdListings] = useState<OneShotAdListing[]>([]);
  const [pendingAdBuy, setPendingAdBuy] = useState<OneShotAdListing | null>(null);
  const [detail, setDetail] = useState<OneShotPhoto | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailSelection = useRef<{ id: string } | null>(null);
  const detailInFlight = useRef<{ generation: number; selection: { id: string } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const cameraRef = useRef<CameraView>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stateError, setStateError] = useState<string | null>(null);
  const [contentError, setContentError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [offset, setOffset] = useState(0);
  const [pendingEntry, setPendingEntry] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [sentPhone, setSentPhone] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [handle, setHandle] = useState<string | null>(null);
  const [handleInput, setHandleInput] = useState('');
  const [handleQuery, setHandleQuery] = useState('');
  const [handleResults, setHandleResults] = useState<string[] | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const request = useRef(0);
  const inFlight = useRef<number | null>(null);
  const stateInFlight = useRef<number | null>(null);
  const latestInFlight = useRef<number | null>(null);
  const accountKindRef = useRef<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<OneShotReportReason | null>(null);
  const [reportDetails, setReportDetails] = useState('');
  const [appealText, setAppealText] = useState('');
  const [blocks, setBlocks] = useState<OneShotBlock[] | null>(null);
  const [gallerySort, setGallerySort] = useState<'latest' | 'votes'>('latest');
  const [notifications, setNotifications] = useState<OneShotNotification[] | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [top100, setTop100] = useState<OneShotTop100Entry[] | null>(null);
  const [top100Period, setTop100Period] = useState<'all' | 'month' | 'week'>('all');
  const [conversations, setConversations] = useState<OneShotConversation[] | null>(null);
  const [activeConversation, setActiveConversation] = useState<OneShotConversation | null>(null);
  const [messages, setMessages] = useState<OneShotMessage[] | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setHandle(null);
    setHandleInput('');
    setHandleQuery('');
    setHandleResults(null);
    if (userId) void getOneShotHandle().then((current) => {
      if (active) { setHandle(current); setHandleInput(current ?? ''); }
    }).catch(() => {});
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    const work: Promise<void>[] = [];
    // Each feed has its own in-flight guard: a slow gallery must not hold up
    // subsequent queue clock updates or discovery of a new publication.
    if (stateInFlight.current !== current) {
      stateInFlight.current = current;
      const stateRequest = getTimedOneShotState();
      work.push(stateRequest.then((result) => {
        if (current !== request.current) return;
        setState(result.state);
        setOffset(result.offset);
        setNow(result.receivedAt);
        setStateError(null);
      }, (failure) => {
        if (current !== request.current) return;
        setState(null);
        setStateError(oneShotErrorMessage(failure));
      }).finally(() => {
        if (stateInFlight.current === current) stateInFlight.current = null;
      }));
      work.push(stateRequest.catch(() => null).then(() => getOneShotCurrentBrandBroadcast()).then((broadcast) => {
        if (current === request.current) setBrandBroadcast(broadcast);
      }, () => {
        if (current === request.current) setBrandBroadcast(null);
      }));
    }
    if (latestInFlight.current !== current) {
      latestInFlight.current = current;
      work.push(getOneShotLatestPhoto().then((photo) => {
        if (current !== request.current) return;
        setLatestPhoto(photo);
        setLatestError(null);
      }, (failure) => {
        if (current !== request.current) return;
        setLatestError(oneShotErrorMessage(failure));
      }).finally(() => {
        if (latestInFlight.current === current) latestInFlight.current = null;
      }));
    }
    const selection = detailSelection.current;
    if (selection && (detailInFlight.current?.generation !== current
      || detailInFlight.current.selection !== selection)) {
      const flight = { generation: current, selection };
      detailInFlight.current = flight;
      work.push(getOneShotPhoto(selection.id).then((photo) => {
        if (current !== request.current || detailSelection.current !== selection) return;
        setDetail(photo);
        setDetailError(null);
        if (!photo) detailSelection.current = null;
      }, (failure) => {
        if (current !== request.current || detailSelection.current !== selection) return;
        setDetailError(oneShotErrorMessage(failure));
      }).finally(() => {
        if (detailInFlight.current === flight) detailInFlight.current = null;
      }));
    }
    if (inFlight.current !== current) {
      inFlight.current = current;
      const contentResult = tab === 'Gallery' ? getOneShotGallery(gallerySort)
        : tab === 'Top 100' ? getOneShotTop100(top100Period)
          : tab === 'Market' ? getOneShotMarket() : Promise.resolve(null);
      work.push(contentResult.then((content) => {
        if (current !== request.current) return;
        setContentError(null);
        if (tab === 'Market') setListings((content ?? []) as OneShotListing[]);
        if (tab === 'Gallery') setPhotos((content ?? []) as OneShotPhoto[]);
        if (tab === 'Top 100') setTop100((content ?? []) as OneShotTop100Entry[]);
      }, (failure) => {
        if (current !== request.current) return;
        setContentError(oneShotErrorMessage(failure));
      }).finally(() => {
        if (inFlight.current === current) inFlight.current = null;
      }));
      if (tab === 'Market') {
        work.push(getOneShotTestTradeEnabled().then((enabled) => {
          if (current !== request.current) return;
          setTestTradeEnabled(enabled);
        }, () => {
          if (current !== request.current) return;
          setTestTradeEnabled(false);
        }));
        work.push(getOneShotMarketPricing().then((info) => {
          if (current !== request.current) return;
          setPricing(info);
        }, () => {
          if (current !== request.current) return;
          setPricing(null);
        }));
        if (accountKindRef.current === 'business') {
          work.push(getOneShotAdBuyingEnabled().then((enabled) => {
            if (current !== request.current) return;
            setAdBuyingEnabled(enabled);
          }, () => {
            if (current !== request.current) return;
            setAdBuyingEnabled(false);
          }));
          work.push(getOneShotAdMarket().then((result) => {
            if (current !== request.current) return;
            setAdListings((result ?? []) as OneShotAdListing[]);
          }, () => {
            if (current !== request.current) return;
            setAdListings([]);
          }));
        }
      }
    }
    await Promise.allSettled(work);
    if (current !== request.current) return;
    setLoading(false);
  }, [tab, userId, gallerySort, top100Period]);
  const latestRefresh = useRef(refresh);
  latestRefresh.current = refresh;

  useEffect(() => {
    setPhotos([]);
    setLatestPhoto(null);
    setListings([]);
    detailSelection.current = null;
    setDetail(null);
    setDetailError(null);
    setLoading(true);
    void refresh();
    const interval = setInterval(() => void refresh(), 5_000);
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') { setNow(Date.now()); void refresh(); }
    });
    const focus = () => { setNow(Date.now()); void refresh(); };
    if (typeof window !== 'undefined') window.addEventListener?.('focus', focus);
    return () => {
      request.current++;
      clearInterval(interval);
      listener.remove();
      if (typeof window !== 'undefined') window.removeEventListener?.('focus', focus);
    };
  }, [refresh]);

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    accountKindRef.current = state?.account?.kind ?? null;
  }, [state?.account?.kind]);

  useEffect(() => { setBlocks(null); }, [userId]);

  async function switchLanguage(code: AppLanguage) {
    try {
      await changeLanguage(code);
      // Set the requested code directly: i18n.language can lag behind the
      // awaited change, which would leave the switcher highlight out of sync.
      setLanguage(code);
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    }
  }

  const entry = state?.entry;
  const account = state?.account;
  const tabs = visibleOneShotTabs(!!account?.eligible);
  useEffect(() => {
    // "Account" is no longer a bottom-bar tab but stays reachable via the
    // header profile button, so it must not be reset by this guard.
    if (tab !== 'Account' && !tabs.includes(tab)) setTab('Gallery');
  }, [tab, tabs]);
  const until = entry?.deadline ?? null;
  const seconds = remainingSeconds(until, now, offset);
  const launchSeconds = remainingSeconds(state?.launch_at ?? null, now, offset);
  const isExpired = (photo: OneShotPhoto) => remainingSeconds(photo.visible_until, now, offset) === 0;
  const eligibleToJoin = canJoinOneShot(account ?? null);
  const formatChf = (value: number | null) =>
    value == null || !Number.isFinite(value) ? '—' : value.toLocaleString(language, { style: 'currency', currency: 'CHF' });
  const priceValue = Number(priceInput.trim().replace(',', '.'));
  const priceValid = priceInput.trim() !== '' && Number.isFinite(priceValue) && priceValue > 0
    && (pricing == null || priceValue >= pricing.min_price);

  async function act(work: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try { await work(); }
    catch (failure) { setError(oneShotErrorMessage(failure)); }
    finally {
      await latestRefresh.current();
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function choosePhoto(camera: boolean) {
    const active = state?.entry;
    if (!active || active.status !== 'active' || !userId) return;
    if (remainingSeconds(active.deadline, Date.now(), offset) === 0) {
      throw new Error(t('errors.timeEndedQueue'));
    }
    if (camera) {
      const permission = await Camera.requestCameraPermissionsAsync();
      if (!permission.granted) throw new Error(t('errors.permissionDenied'));
      setCameraReady(false);
      setCameraOpen(true);
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error(t('errors.permissionDenied'));
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result = await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return;
    try {
      await uploadAndPublishOneShot(result.assets[0].uri, userId, active, offset);
      setPendingEntry(null);
      setNotice(t(active.is_ad ? 'brandContent.livePublished' : 'queue.publishedNotice'));
    } catch (failure) {
      // A blocked upload ended the turn; retrying publication cannot succeed.
      if (failure instanceof OneShotUploadError && failure.stage !== 'prepare' && failure.stage !== 'blocked') {
        setPendingEntry(active.id);
        setNotice(t('queue.uploadUnconfirmed'));
      }
      throw failure;
    }
  }

  async function capturePhoto() {
    const active = state?.entry;
    if (!cameraReady || busyRef.current || !active || active.status !== 'active' || !userId) return;
    await act(async () => {
      try {
        if (remainingSeconds(active.deadline, Date.now(), offset) === 0) {
          throw new Error(t('errors.timeEndedQueue'));
        }
        const picture = await cameraRef.current?.takePictureAsync({ quality: 1, shutterSound: false });
        if (!picture?.uri) throw new Error(t('errors.prepareFailed'));
        setCameraOpen(false);
        await uploadAndPublishOneShot(picture.uri, userId, active, offset);
        setPendingEntry(null);
        setNotice(t(active.is_ad ? 'brandContent.livePublished' : 'queue.publishedNotice'));
      } catch (failure) {
        setCameraOpen(false);
        if (failure instanceof OneShotUploadError && failure.stage !== 'prepare' && failure.stage !== 'blocked') {
          setPendingEntry(active.id);
          setNotice(t('queue.uploadUnconfirmed'));
        }
        throw failure;
      }
    });
  }

  function openPhoto(photo: OneShotPhoto) {
    detailSelection.current = { id: photo.id };
    setDetail(photo);
    setDetailError(null);
    setReporting(null);
    setAppealText('');
    // Only a deliberate detail opening can count a view, never list rendering.
    if (account?.eligible && !isExpired(photo)) {
      void engageOneShotPhoto(photo.id, 'view').finally(() => { void refresh(); });
    } else void refresh();
  }

  function closePhoto() {
    detailSelection.current = null;
    setDetail(null);
    setDetailError(null);
    setReporting(null);
    setAppealText('');
  }

  function startReport(photoId: string) {
    setReporting(photoId);
    setReportReason(null);
    setReportDetails('');
  }

  const reasonLabel = (reason: OneShotReportReason) => t(`report.reasons.${reason}`);

  async function openNotifications() {
    setNotificationsOpen(true);
    if (!userId) return;
    try {
      const result = await getOneShotNotifications();
      setNotifications(result);
    } catch {
      setNotifications([]);
    }
  }

  async function closeNotifications() {
    setNotificationsOpen(false);
    if (notifications?.some((item) => !item.read)) {
      try { await markOneShotNotificationsRead(); } catch { /* best effort */ }
    }
  }

  async function openChat() {
    setChatOpen(true);
    setActiveConversation(null);
    setMessages(null);
    if (!userId) return;
    try {
      const result = await getOneShotConversations();
      setConversations(result);
    } catch {
      setConversations([]);
    }
  }

  async function openConversation(conversation: OneShotConversation) {
    setActiveConversation(conversation);
    setMessages(null);
    try {
      const result = await getOneShotConversation(conversation.user_id);
      setMessages(result);
    } catch {
      setMessages([]);
    }
  }

  async function sendTextMessage() {
    const body = messageInput.trim();
    if (!body || !activeConversation || busyRef.current) return;
    setMessageInput('');
    await act(async () => {
      await sendOneShotMessage(activeConversation.user_id, 'text', body);
      const result = await getOneShotConversation(activeConversation.user_id);
      setMessages(result);
    });
  }

  async function sendImageMessage() {
    if (!activeConversation || busyRef.current) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error(t('errors.permissionDenied'));
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    await act(async () => {
      await sendOneShotMessageImage(activeConversation.user_id, result.assets[0].uri);
      const refreshed = await getOneShotConversation(activeConversation.user_id);
      setMessages(refreshed);
    });
  }

  function engage(photo: OneShotPhoto, action: 'like' | 'applause' | 'semel' | 'fire') {
    if (!account?.eligible || photo.is_own) return;
    const already = action === 'like' ? photo.has_liked
      : action === 'applause' ? photo.has_applauded
        : action === 'semel' ? photo.has_semel : photo.has_fired;
    if (already) return;
    void act(async () => { await engageOneShotPhoto(photo.id, action); });
  }

  function engagementChips(photo: OneShotPhoto) {
    const chips: { action: 'like' | 'applause' | 'semel' | 'fire'; icon: React.ReactNode; count: number; given: boolean; label: string }[] = [
      { action: 'like', icon: <Heart size={15} color={photo.has_liked ? colors.danger : colors.textMuted} />, count: photo.likes, given: photo.has_liked, label: t('engagement.likeGiven') },
      { action: 'applause', icon: <Hand size={15} color={photo.has_applauded ? colors.accent : colors.textMuted} />, count: photo.applause, given: photo.has_applauded, label: t('engagement.applauseGiven') },
      { action: 'semel', icon: <Croissant size={15} color={photo.has_semel ? colors.accent : colors.textMuted} />, count: photo.semel, given: photo.has_semel, label: t('engagement.semelGiven') },
      { action: 'fire', icon: <Flame size={15} color={photo.has_fired ? colors.accent : colors.textMuted} />, count: photo.fire, given: photo.has_fired, label: t('engagement.fireGiven') },
    ];
    return <View style={styles.engagementRow}>
      {chips.map((chip) => (
        <Pressable key={chip.action} accessibilityRole="button" accessibilityLabel={chip.given ? chip.label : t('engagement.reactLive')}
          disabled={busy || photo.is_own || chip.given}
          onPress={() => engage(photo, chip.action)}
          style={[styles.engagementChip, chip.given && styles.engagementChipGiven]}>
          {chip.icon}<Text style={styles.engagementChipText}>{chip.count}</Text>
        </Pressable>
      ))}
    </View>;
  }

  function photoList() {
    const visible = photos.filter((photo) => !isExpired(photo));
    return <>
      {visible.length === 0 && !loading && <Text style={styles.muted}>{t('photoCard.empty')}</Text>}
      <View style={styles.grid}>
        {visible.map((photo) => (
          <View style={styles.gridItem} key={photo.id}>
            <View style={styles.feedMedia}>
              <PhotoImage path={photo.storage_path} onPress={() => openPhoto(photo)} />
              <Pressable accessibilityRole="button" accessibilityLabel={photo.has_liked ? t('engagement.likeGiven') : t('engagement.reactLive')}
                accessibilityState={{ disabled: busy || photo.is_own || photo.has_liked, selected: photo.has_liked }}
                disabled={busy || photo.is_own || photo.has_liked}
                onPress={() => engage(photo, 'like')}
                style={[styles.likeButton, photo.has_liked && styles.likeButtonGiven]}>
                <Heart size={18} color={photo.has_liked ? colors.danger : colors.text} fill={photo.has_liked ? colors.danger : 'transparent'} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t(photo.is_own ? 'photoCard.ownShot'
                : photo.has_voted ? 'photoCard.shotGiven'
                  : account?.eligible ? 'photoCard.shotAction' : 'photoCard.shotSignIn', { count: photo.votes })}
                accessibilityState={{ disabled: busy || photo.is_own || photo.has_voted, selected: photo.has_voted }}
                disabled={busy || photo.is_own || photo.has_voted}
                onPress={() => account?.eligible
                  ? void act(async () => { await engageOneShotPhoto(photo.id, 'vote'); })
                  : setTab('Account')}
                style={[styles.feedShot, photo.has_voted && styles.feedShotGiven]}>
                <Aperture size={19} color={photo.has_voted ? colors.onAccent : colors.onInverse} />
                <Text style={[styles.feedShotText, photo.has_voted && styles.feedShotTextGiven]}>{t('photoCard.shot')}  {photo.votes}</Text>
              </Pressable>
            </View>
            {engagementChips(photo)}
            <Text style={styles.muted}>{isExpired(photo) ? t('photoCard.ended') : t('photoCard.visibleUntil', { date: formatDateTime(photo.visible_until, language) })}</Text>
          </View>
        ))}
      </View>
    </>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={styles.header}>
        <Text numberOfLines={1} style={styles.heading}>{t('header.brand')}</Text>
        <View style={styles.headerActions}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('chat.title')} onPress={() => void openChat()} style={styles.profileButton}>
            <MessageCircle size={21} color={colors.text} strokeWidth={1.8} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('header.notifications')} onPress={() => void openNotifications()} style={styles.profileButton}>
            <Bell size={21} color={colors.text} strokeWidth={1.8} />
            {notifications?.some((item) => !item.read) && <View style={styles.notificationDot} />}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('header.openProfile')} onPress={() => setTab('Account')} style={styles.profileButton}>
            <UserRound size={21} color={tab === 'Account' ? colors.accent : colors.text} strokeWidth={1.8} />
          </Pressable>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} tintColor={colors.accent} />}>
        {(stateError || contentError || latestError) && <View style={styles.card}>
          <Text style={styles.warning}>{stateError && `${t('connection.accountUnavailable', { error: stateError })}\n`}{contentError}{latestError && `\n${t('connection.latestUnavailable', { error: latestError })}`}</Text>
          <Text style={styles.muted}>{t('connection.publicBrowsing')}</Text>
          <Button title={t('connection.retry')} onPress={() => void refresh()} />
        </View>}
        {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
        {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
        {busy && <ActivityIndicator accessibilityLabel={t('app.working')} color={colors.accent} />}

        {tab === 'Gallery' && <>
          <View style={styles.pillRow}>
            <View style={styles.livePill}><View style={styles.liveDot} /><Text style={styles.livePillText}>{t('gallery.last24h')}</Text></View>
            {(() => {
              const today = new Date().toDateString();
              const todayCount = photos.filter((photo) => new Date(photo.created_at).toDateString() === today).length;
              return todayCount > 0 ? <View style={styles.livePill}><Text style={styles.livePillText}>{t('gallery.todayCount', { count: todayCount })}</Text></View> : null;
            })()}
          </View>
          <Text style={styles.title}>{t('gallery.latestTitle')}</Text>
          <View style={styles.filterRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('gallery.latest')} onPress={() => setGallerySort('latest')} style={[styles.filterPill, gallerySort === 'latest' && styles.filterPillActive]}>
              <Text style={[styles.filterPillText, gallerySort === 'latest' && styles.filterPillTextActive]}>{t('gallery.latest')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('gallery.popular')} onPress={() => setGallerySort('votes')} style={[styles.filterPill, gallerySort === 'votes' && styles.filterPillActive]}>
              <Flame size={14} color={gallerySort === 'votes' ? colors.onPop : colors.textMuted} /><Text style={[styles.filterPillText, gallerySort === 'votes' && styles.filterPillTextActive]}>{t('gallery.popular')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('gallery.highlights')} style={styles.filterPill}>
              <Star size={14} color={colors.textMuted} /><Text style={styles.filterPillText}>{t('gallery.highlights')}</Text>
            </Pressable>
          </View>
          {brandBroadcast && <View style={styles.card}><Text style={styles.label}>{t('gallery.liveStudio')}</Text></View>}
          {photoList()}
          {photos.length > 0 && !loading && <View style={styles.card}>
            <Text style={styles.text}>{t('gallery.upToDate')}</Text>
            {account?.eligible && entry?.status === 'active' && !entry.is_ad && <Button title={t('gallery.sharePhoto')} disabled={busy} onPress={() => void act(() => choosePhoto(false))} />}
          </View>}
        </>}

        {account?.eligible && tab === 'Queue' && <>
          <LiveMoment state={state} brandBroadcast={brandBroadcast}
            brandMedia={brandBroadcast ? <BrandMomentMedia key={brandBroadcast.id} broadcast={brandBroadcast} /> : null}
            photo={!brandBroadcast && latestPhoto && !isExpired(latestPhoto) ? latestPhoto : null}
            image={!brandBroadcast && latestPhoto ? <PhotoImage path={latestPhoto.storage_path} /> : null}
            loading={loading} photoError={!!latestError} busy={busy} seconds={seconds}
            visibleSeconds={remainingSeconds(latestPhoto?.visible_until ?? null, now, offset)}
            launchSeconds={launchSeconds} launchAt={state?.launch_at ?? null}
            onAccount={() => setTab('Account')}
            onJoin={() => void act(async () => {
              const result = await joinOneShot();
              setNotice(result.notificationWarning ?? t('queue.joined'));
            })}
            onLeave={() => void act(async () => { await leaveOneShot(); setNotice(t('queue.left')); })}
            onCamera={() => void act(() => choosePhoto(true))}
            onUpload={() => void act(() => choosePhoto(false))}
            onOpen={() => { if (latestPhoto) openPhoto(latestPhoto); }}
            onVote={() => void act(async () => { if (latestPhoto) await engageOneShotPhoto(latestPhoto.id, 'vote'); })}
            onLike={() => void act(async () => { if (latestPhoto) await engageOneShotPhoto(latestPhoto.id, 'like'); })}
          />
          {pendingEntry && <View style={styles.card}>
            <Text style={styles.muted}>{t('queue.retryPublishInfo')}</Text>
            <Button title={t('queue.retryPublish')} disabled={busy} onPress={() => void act(async () => {
              await (entry?.is_ad ? publishOneShotBrandLivePhoto(pendingEntry) : publishOneShot(pendingEntry)); setPendingEntry(null);
              setNotice(t('queue.publishedCheck'));
            })} />
          </View>}
          {entry?.status === 'active' && !entry.is_ad && pendingEntry !== entry.id && <Button
            title={t('queue.recoverUpload')} disabled={busy}
            onPress={() => void act(async () => {
              await publishOneShot(entry.id); setNotice(t('queue.published')); setPendingEntry(null);
            })} />}
        </>}

        {tab === 'Top 100' && <>
          <View style={styles.pillRow}><View style={styles.hallBadge}><Text style={styles.hallBadgeText}>{t('hallOfFame.badge')}</Text></View></View>
          <Text style={styles.title}>{t('hallOfFame.title')}</Text>
          <Text style={styles.muted}>{t('hallOfFame.subtitle')}</Text>
          <View style={styles.filterRow}>
            {([['all', 'hallOfFame.all'], ['month', 'hallOfFame.month'], ['week', 'hallOfFame.week']] as const).map(([period, key]) => (
              <Pressable key={period} accessibilityRole="button" accessibilityLabel={t(key)} onPress={() => setTop100Period(period)} style={[styles.filterPill, top100Period === period && styles.filterPillActive]}>
                <Text style={[styles.filterPillText, top100Period === period && styles.filterPillTextActive]}>{t(key)}</Text>
              </Pressable>
            ))}
          </View>
          {top100 == null && !loading && <Text style={styles.muted}>{t('photoCard.empty')}</Text>}
          {top100?.map((item) => (
            <View style={styles.card} key={item.photo.id}>
              <Text style={styles.label}>{t('hallOfFame.place', { rank: item.rank })}{item.rank === 1 ? ` ${t('hallOfFame.gold')}` : item.rank === 2 ? ` ${t('hallOfFame.silver')}` : item.rank === 3 ? ` ${t('hallOfFame.bronze')}` : ''}</Text>
              <PhotoImage path={item.photo.storage_path} onPress={() => openPhoto(item.photo)} />
              <Text style={styles.text}>{item.handle ? `@${item.handle}` : t('photoCard.oneShot')}</Text>
              <View style={styles.engagementRow}>
                <Pressable accessibilityRole="button" accessibilityLabel={item.photo.has_liked ? t('engagement.likeGiven') : t('engagement.reactLive')}
                  accessibilityState={{ disabled: busy || item.photo.is_own || item.photo.has_liked, selected: item.photo.has_liked }}
                  disabled={busy || item.photo.is_own || item.photo.has_liked}
                  onPress={() => engage(item.photo, 'like')}
                  style={[styles.engagementChip, item.photo.has_liked && styles.engagementChipGiven]}>
                  <Heart size={14} color={item.photo.has_liked ? colors.danger : colors.textMuted} fill={item.photo.has_liked ? colors.danger : 'transparent'} /><Text style={styles.engagementChipText}>{item.photo.likes}</Text>
                </Pressable>
                <View style={styles.engagementChip}><Aperture size={14} color={colors.textMuted} /><Text style={styles.engagementChipText}>{item.photo.votes}</Text></View>
              </View>
              {item.rank === 1 && <Button icon={Heart} title={t('hallOfFame.respect')} disabled={busy || item.photo.is_own || item.photo.has_liked} onPress={() => engage(item.photo, 'like')} />}
            </View>
          ))}
          {top100 && top100.length > 0 && <View style={styles.card}>
            <Text style={styles.label}>{t('hallOfFame.risers')}</Text>
            {top100.filter((item) => item.rank >= 4 && item.rank <= 10).map((item) => (
              <View style={styles.riserRow} key={item.photo.id}>
                <Text style={styles.riserRank}>{t('hallOfFame.place', { rank: item.rank })}</Text>
                <Text style={styles.riserHandle}>{item.handle ? `@${item.handle}` : t('photoCard.oneShot')}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={item.photo.has_liked ? t('engagement.likeGiven') : t('engagement.reactLive')}
                  accessibilityState={{ disabled: busy || item.photo.is_own || item.photo.has_liked, selected: item.photo.has_liked }}
                  disabled={busy || item.photo.is_own || item.photo.has_liked}
                  onPress={() => engage(item.photo, 'like')}
                  style={[styles.engagementChip, item.photo.has_liked && styles.engagementChipGiven]}>
                  <Heart size={14} color={item.photo.has_liked ? colors.danger : colors.textMuted} fill={item.photo.has_liked ? colors.danger : 'transparent'} /><Text style={styles.engagementChipText}>{item.photo.likes}</Text>
                </Pressable>
              </View>
            ))}
          </View>}
          <View style={styles.card}>
            <Text style={styles.label}>{t('ranking.bestSpot')}</Text>
            {entry ? <Text style={styles.text}>{t('hallOfFame.place', { rank: entry.position })}</Text> : <Text style={styles.muted}>{t('ranking.notPlaced')}</Text>}
          </View>
        </>}
        {account?.eligible && tab === 'Market' && account.kind === 'business' && <>
          <Text style={styles.title}>{t('adMarket.title')}</Text>
          <Text style={styles.muted}>{t('adMarket.info')}</Text>
          {adBuyingEnabled
            ? <View style={styles.testTradeNotice}><Text style={styles.testTradeNoticeText}>{t('adMarket.rules')}</Text></View>
            : <Text style={styles.warning}>{t('adMarket.disabled')}</Text>}
          {adBuyingEnabled && adListings.length === 0 && !loading && <Text style={styles.muted}>{t('adMarket.none')}</Text>}
          {adBuyingEnabled && adListings.map((listing) => <View key={listing.id} style={styles.card}>
            <Text style={styles.text}>{t('adMarket.position', { position: listing.position })}</Text>
            <Text style={styles.text}>{t('market.price', { price: formatChf(listing.price) })}</Text>
            <Text style={styles.muted}>{t('market.listedAt', { date: formatDateTime(listing.created_at, language) })}</Text>
            <Button title={t('adMarket.buy')} disabled={busy || !account?.eligible || entry?.status !== 'waiting' || listing.price == null} onPress={() => setPendingAdBuy(listing)} />
          </View>)}
        </>}
        {account?.eligible && tab === 'Market' && account.kind !== 'business' && <>
          <Text style={styles.title}>{testTradeEnabled ? t('market.titleTest') : t('market.titleInterest')}</Text>
          {testTradeEnabled
            ? <View style={styles.testTradeNotice}><Text style={styles.testTradeNoticeText}>{t('market.testActive')}</Text></View>
            : <>
              <Text style={styles.warning}>{t('market.disabledWarning')}</Text>
              <View style={styles.disabledNotice}><Text style={styles.disabledNoticeText}>{t('market.disabledNotice')}</Text></View>
            </>}
          <Text style={styles.muted}>{t('market.rules')}</Text>
          {testTradeEnabled && !listings.some((listing) => listing.is_own) && <>
            <Field label={t('market.priceLabel')} value={priceInput} onChangeText={setPriceInput}
              placeholder={t('market.pricePlaceholder')} keyboardType="number-pad" accessibilityLabel={t('market.priceLabel')} />
            <Text style={styles.muted}>{t('market.priceHint', { min: formatChf(pricing?.min_price ?? null), fee: pricing?.fee_percent ?? '—' })}</Text>
            <Button title={t('market.list')} variant="secondary" disabled={busy || !account?.eligible || account.sold || account.bought || entry?.status !== 'waiting' || !priceValid}
              onPress={() => void act(async () => {
                await listOneShotPosition(priceValue); setPriceInput(''); setNotice(t('market.listed'));
              })} />
          </>}
          {!testTradeEnabled && <Button title={t('market.listInterest')} variant="secondary" disabled={busy || !account?.eligible || account.sold || account.bought || entry?.status !== 'waiting' || listings.some((listing) => listing.is_own)}
            onPress={() => void act(async () => {
              await listOneShotPosition(); setNotice(t('market.interestListed'));
            })} />}
          {listings.length === 0 && !loading && <Text style={styles.muted}>{t('market.none')}</Text>}
          {listings.map((listing) => <View key={listing.id} style={styles.card}>
            <Text style={styles.text}>{t('market.position', { position: listing.position })}{listing.is_own ? t('market.yours') : ''}</Text>
            <Text style={styles.text}>{t('market.price', { price: formatChf(listing.price) })}</Text>
            <Text style={styles.muted}>{t('market.listedAt', { date: formatDateTime(listing.created_at, language) })}</Text>
            {listing.is_own
              ? <Button title={t('market.cancel')} variant="secondary" disabled={busy} onPress={() => void act(async () => {
                  await cancelOneShotListing(); setNotice(t('market.cancelled'));
                })} />
              : testTradeEnabled && listing.price != null && <Button title={t('market.buy')} disabled={busy || !account?.eligible || entry?.status !== 'waiting'} onPress={() => setPendingBuy(listing)} />}
          </View>)}
        </>}
        {tab === 'Account' && <>
          {userId && <View style={styles.card}>
            <View style={styles.profileRow}>
              <View style={styles.profileAvatar}><UserRound size={26} color={colors.accent} /></View>
              <View style={styles.profileMeta}>
                <Text style={styles.title}>{userIdentity ?? t('account.signedIn')}</Text>
                {account?.kind === 'business' && <Text style={styles.label}>{t('account.business')}</Text>}
              </View>
            </View>
          </View>}
          {userId && entry && <View style={styles.card}>
            <Text style={styles.label}>{t('me.title')}</Text>
            <Text style={styles.muted}>{t('me.active', { count: 1, total: 1 })}</Text>
            {entry.status === 'active' && <Text style={styles.label}>{t('me.rank', { rank: entry.position })}</Text>}
            <Text style={styles.text}>{t('me.yourShot')}</Text>
            {account?.eligible && entry.status === 'active' && !entry.is_ad && <Button icon={ImagePlus} title={t('account.newEntry')} disabled={busy} onPress={() => void act(() => choosePhoto(true))} />}
          </View>}
          {account?.suspended && account.suspension && <View style={[styles.card, styles.alertCard]}>
            <Text style={styles.title}>{t('suspension.title')}</Text>
            <Text style={styles.muted}>{t('suspension.info')}</Text>
            <Text style={styles.text}>{t('suspension.reason', { reason: reasonLabel(account.suspension.reason) })}</Text>
            <Text style={styles.muted}>{account.suspension.ends_at
              ? t('suspension.until', { date: formatDateTime(account.suspension.ends_at, language) })
              : t('suspension.permanent')}</Text>
            {account.suspension.appeal_status
              ? <Text style={styles.text}>{t(`moderation.appealStatus.${account.suspension.appeal_status}`)}</Text>
              : <>
                <Field label={t('moderation.appealLabel')} accessibilityLabel={t('moderation.appealLabel')}
                  placeholder={t('moderation.appealPlaceholder')} value={appealText} onChangeText={setAppealText}
                  multiline maxLength={1000} editable={!busy} />
                <Button title={t('moderation.appealSubmit')} disabled={busy || appealText.trim().length < 10}
                  onPress={() => void act(async () => {
                    await appealOneShotSuspension(appealText); setAppealText(''); setNotice(t('moderation.appealSent'));
                  })} />
              </>}
          </View>}
          <View style={styles.card}>
            <Text style={styles.title}>{account?.kind === 'business' ? t('account.business') : account?.eligible ? t('account.verified') : t('account.public')}</Text>
            <Text style={styles.muted}>{userId
              ? userIdentity ? t('account.signedInAs', { identity: userIdentity }) : t('account.signedIn')
              : t('account.noSignIn')}</Text>
            {account && <Text style={styles.text}>{t('account.eligible', {
              eligible: account.eligible ? t('account.yes') : t('account.no'),
              consumed: account.consumed ? t('account.yes') : t('account.no'),
              bought: account.bought ? t('account.yes') : t('account.no'),
              sold: account.sold ? t('account.yes') : t('account.no'),
            })}</Text>}
            {userId && <Button title={t('account.signOut')} disabled={busy} onPress={() => void act(signOutOneShot)} />}
          </View>
          {userId && <View style={styles.card}>
            <Text style={styles.title}>{t('account.settingsTitle')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('account.settingsNotifications')}
              disabled={busy} onPress={() => void openNotifications()}
              style={({ pressed }) => [styles.settingsRow, pressed && !busy && styles.settingsRowPressed]}>
              <Bell size={18} color={colors.text} />
              <Text style={styles.settingsRowText}>{t('account.settingsNotifications')}</Text>
              <ArrowRight size={18} color={colors.textMuted} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('account.signOutShort')}
              disabled={busy} onPress={() => void act(signOutOneShot)}
              style={({ pressed }) => [styles.settingsRow, pressed && !busy && styles.settingsRowPressed]}>
              <LogOut size={18} color={colors.danger} />
              <Text style={[styles.settingsRowText, styles.settingsRowTextDanger]}>{t('account.signOutShort')}</Text>
              <ArrowRight size={18} color={colors.textMuted} />
            </Pressable>
          </View>}
          {account?.kind === 'business' && !account.suspended &&
            <BrandContentPanel entry={entry ?? null} disabled={busy} onChanged={() => { void refresh(); }} />}
          {userId && <View style={styles.card}>
            <Text style={styles.title}>{t('account.handleTitle')}</Text>
            <Text style={styles.muted}>{handle ? `@${handle}` : t('account.handleUnset')}</Text>
            <Field label={t('account.handleLabel')} accessibilityLabel={t('account.handleLabel')}
              placeholder={t('account.handlePlaceholder')} value={handleInput}
              onChangeText={setHandleInput} editable={!busy} maxLength={25} />
            <Button title={t('account.handleSave')} disabled={busy || !/^[a-z][a-z0-9_]{2,23}$/.test(handleInput.trim().replace(/^@/, '').toLowerCase()) || handleInput.trim().replace(/^@/, '').toLowerCase() === handle}
              onPress={() => void act(async () => {
                const saved = await setOneShotHandle(handleInput);
                setHandle(saved); setHandleInput(saved); setNotice(t('account.handleSaved'));
              })} />
            <Field label={t('account.handleSearchLabel')} accessibilityLabel={t('account.handleSearchLabel')}
              placeholder={t('account.handleSearchPlaceholder')} value={handleQuery}
              onChangeText={(value) => { setHandleQuery(value); setHandleResults(null); }} editable={!busy} maxLength={25} />
            <Button title={t('account.handleSearch')} icon={Search} variant="secondary"
              disabled={busy || !/^[a-z][a-z0-9_]{1,23}$/.test(handleQuery.trim().replace(/^@/, '').toLowerCase())}
              onPress={() => void act(async () => {
                setHandleResults(await searchOneShotHandles(handleQuery.trim().replace(/^@/, '')));
              })} />
            {handleResults?.length === 0 && <Text style={styles.muted}>{t('account.handleNoResults')}</Text>}
            {handleResults?.map((result) => <Text key={result} style={styles.text}>@{result}</Text>)}
          </View>}
          <View style={styles.card}>
            <Text style={styles.title}>{t('account.languageTitle')}</Text>
            <Text style={styles.muted}>{t('account.languageInfo')}</Text>
            <View style={styles.row}>
              {SUPPORTED_LANGUAGES.map((option) => (
                <Pressable key={option.code} accessibilityRole="button"
                  accessibilityState={{ selected: language === option.code }}
                  disabled={busy} onPress={() => void switchLanguage(option.code)}
                  style={[styles.languageOption, language === option.code && styles.languageOptionSelected]}>
                  <Text style={[styles.languageOptionText, language === option.code && styles.languageOptionTextSelected]}>{option.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>{t('account.themeTitle')}</Text>
            <Text style={styles.muted}>{t('account.themeInfo')}</Text>
            <View style={styles.row}>
              {THEME_PREFERENCES.map((option) => (
                <Pressable key={option} accessibilityRole="radio"
                  aria-checked={themePreference === option}
                  onPress={() => setThemePreference(option)}
                  style={[styles.languageOption, themePreference === option && styles.languageOptionSelected]}>
                  <Text style={[styles.languageOptionText, themePreference === option && styles.languageOptionTextSelected]}>{t(`account.theme.${option}`)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          {userId && <View style={styles.card}>
            <Text style={styles.title}>{t('block.title')}</Text>
            <Text style={styles.muted}>{t('block.info')}</Text>
            {blocks === null
              ? <Button title={t('block.load')} variant="secondary" disabled={busy}
                onPress={() => void act(async () => { setBlocks(await getOneShotBlocks()); })} />
              : blocks.length === 0 ? <Text style={styles.muted}>{t('block.none')}</Text>
                : blocks.map((block) => <View key={block.id} style={styles.blockRow}>
                  <Text style={[styles.text, styles.blockText]}>{t('block.item', { date: formatDateTime(block.created_at, language) })}</Text>
                  <Button title={t('block.unblock')} variant="secondary" disabled={busy} onPress={() => void act(async () => {
                    await unblockOneShotUser(block.id);
                    setBlocks((current) => current?.filter((item) => item.id !== block.id) ?? null);
                    setNotice(t('block.unblocked'));
                  })} />
                </View>)}
          </View>}
          {userId && account?.kind !== 'business' && !userEmail && phoneVerified && <View style={styles.card}>
            <Text style={styles.title}>{t('account.upgradeTitle')}</Text>
            <Text style={styles.muted}>{t('account.upgradeInfo')}</Text>
            <Field label={t('account.emailLabel')} accessibilityLabel={t('account.emailLabel')} placeholder={t('account.emailPlaceholder')}
              value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" editable={!busy} />
            <Field label={t('account.passwordLabel')} accessibilityLabel={t('account.passwordLabel')} placeholder={t('account.passwordPlaceholder')}
              value={password} onChangeText={setPassword} secure showPasswordLabel={t('account.showPassword')}
              hidePasswordLabel={t('account.hidePassword')} autoComplete="current-password" editable={!busy} />
            <Button title={t('account.upgrade')} disabled={busy || !email.trim() || !password} onPress={() => void act(async () => {
              await upgradeOneShotPhoneAccount(email, password); setPassword(''); setNotice(t('account.upgradeDone'));
            })} />
          </View>}
          {userId && account?.kind !== 'business' && userEmail && !phoneVerified && <View style={styles.card}>
            <Text style={styles.title}>{account?.eligible ? t('account.betaAccessTitle') : t('account.confirmPhoneTitle')}</Text>
            <Text style={styles.muted}>{account?.eligible ? t('account.betaAccessInfo') : t('account.confirmPhoneInfo')}</Text>
            <Field label={t('account.phoneLabel')} accessibilityLabel={t('account.phoneLabel')} placeholder={t('account.phonePlaceholder')}
              value={phone} onChangeText={(value) => { setPhone(value); setSentPhone(null); setCode(''); }}
              keyboardType="phone-pad" autoComplete="tel" editable={!busy} />
            <Button title={sentPhone ? t('account.resendCode') : t('account.sendCode')} disabled={busy} onPress={() => void act(async () => {
              const normalizedPhone = normalizeOneShotPhone(phone);
              await sendOneShotPhoneConfirmation(normalizedPhone); setSentPhone(normalizedPhone); setNotice(t('account.codeSent'));
            })} />
            {sentPhone && <>
              <Field label={t('account.codeLabel')} accessibilityLabel={t('account.codeLabel')} placeholder={t('account.codePlaceholder')}
                value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" editable={!busy} />
              <Button title={t('account.verifyPhone')} disabled={busy} onPress={() => void act(async () => {
                await verifyOneShotPhoneConfirmation(sentPhone, code); setCode(''); setSentPhone(null);
                onPhoneVerified?.();
                setNotice(t('account.verifiedNotice'));
              })} />
            </>}
          </View>}
          {!userId && <View style={styles.card}>
            <Text style={styles.title}>{t('account.privateTitle')}</Text>
            <View style={styles.row}>
              {(['login', 'register'] as const).map((mode) => <Pressable key={mode} accessibilityRole="button"
                accessibilityState={{ selected: authMode === mode }} disabled={busy}
                onPress={() => setAuthMode(mode)}
                style={[styles.languageOption, authMode === mode && styles.languageOptionSelected]}>
                <Text style={[styles.languageOptionText, authMode === mode && styles.languageOptionTextSelected]}>{t(`account.mode.${mode}`)}</Text>
              </Pressable>)}
            </View>
            <Text style={styles.muted}>{t(authMode === 'register' ? 'account.registerInfo' : 'account.loginInfo')}</Text>
            <Field label={t('account.emailLabel')} accessibilityLabel={t('account.emailLabel')} placeholder={t('account.emailPlaceholder')}
              value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" editable={!busy} />
            <Field label={t('account.passwordLabel')} accessibilityLabel={t('account.passwordLabel')} placeholder={t('account.passwordPlaceholder')}
              value={password} onChangeText={setPassword} secure showPasswordLabel={t('account.showPassword')}
              hidePasswordLabel={t('account.hidePassword')} autoComplete="current-password" editable={!busy} />
            <Button title={t(authMode === 'register' ? 'account.register' : 'account.signIn')}
              disabled={busy || !email.trim() || !password} onPress={() => void act(async () => {
                if (authMode === 'register') {
                  const signedIn = await registerOneShotPrivate(email, password);
                  setNotice(t(signedIn ? 'account.confirmPhoneInfo' : 'account.confirmEmail'));
                } else await signInOneShotBusiness(email, password);
                setPassword('');
              })} />
          </View>}
        </>}
      </ScrollView>
      <Modal visible={cameraOpen} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setCameraOpen(false)}>
        <View style={styles.cameraScreen}>
          <CameraView ref={cameraRef} style={styles.cameraPreview} facing="back" mode="picture"
            onCameraReady={() => setCameraReady(true)}
            onMountError={() => { setCameraOpen(false); setError(t('errors.cameraUnavailable')); }} />
          <SafeAreaView pointerEvents="box-none" style={styles.cameraOverlay}>
            <View style={styles.cameraTop}>
              <Pressable accessibilityRole="button" accessibilityLabel={t('camera.close')}
                onPress={() => setCameraOpen(false)} style={styles.cameraClose}>
                <X size={24} color="#FFFFFF" />
              </Pressable>
              <Text style={styles.cameraTimer}>{t('camera.secondsLeft', { seconds })}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={t('camera.capture')}
              accessibilityState={{ disabled: !cameraReady || busy }} disabled={!cameraReady || busy}
              onPress={() => void capturePhoto()} style={[styles.cameraShutter, (!cameraReady || busy) && styles.disabled]}>
              {busy ? <ActivityIndicator color={colors.accent} /> : <Circle size={38} color="#FFFFFF" fill="#FFFFFF" />}
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
      <View style={styles.tabs}>{tabs.map((name) => {
        const Icon = tabIcons[name];
        const selected = tab === name;
        return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={t(tabLabelKeys[name])}
          accessibilityState={{ selected }} onPress={() => setTab(name)}
          style={[styles.tab, selected && styles.activeTab]}>
          <Icon size={22} strokeWidth={selected ? 2.4 : 1.7} color={selected ? colors.tabActive : colors.tabInactive} />
          <Text numberOfLines={1} style={[styles.tabText, selected && styles.selectedText]}>{t(tabLabelKeys[name])}</Text>
        </Pressable>;
      })}</View>
      <Modal visible={!!detail} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={closePhoto}>
        <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
          <Button title={t('detail.close')} onPress={closePhoto} />
          {detail && <>
            <Text style={styles.title}>{t('detail.title')}</Text>
            {(!isExpired(detail) || detail.is_own) && detail.moderation_status !== 'removed'
              ? <PhotoImage path={detail.storage_path} large />
              : <Text style={styles.warning}>{detail.moderation_status === 'removed' ? t('moderation.removed') : t('detail.expired')}</Text>}
            <Text style={styles.text}>{t('detail.votesViews', { votes: detail.votes, views: detail.views })}</Text>
            {engagementChips(detail)}
            <Text style={styles.muted}>{t('detail.publishedAt', { date: formatDateTime(detail.created_at, language) })}</Text>
            <Text style={styles.muted}>{isExpired(detail) ? t('detail.votingClosed') : t('detail.votingCloses', { date: formatDateTime(detail.visible_until, language) })}</Text>
            {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
            {detailError && <>
              <Text accessibilityRole="alert" style={styles.warning}>{detailError}</Text>
              <Button title={t('detail.retry')} onPress={() => void refresh()} />
            </>}
            {!account?.eligible && <Text style={styles.muted}>{t('detail.verifyHint')}</Text>}
            <Button title={detail.is_own ? t('detail.ownPhoto') : detail.has_voted ? t('detail.alreadyVoted') : t('detail.vote')}
              disabled={busy || !!detailError || !account?.eligible || detail.is_own || detail.has_voted || isExpired(detail)}
              onPress={() => void act(async () => { await engageOneShotPhoto(detail.id, 'vote'); })} />
            {detail.is_own && detail.moderation_status && detail.moderation_status !== 'visible' && <View style={styles.alertCard}>
              <Text style={styles.warning}>{detail.moderation_status === 'hidden' ? t('moderation.hiddenInfo') : t('moderation.removedInfo')}</Text>
              {detail.moderation_reason && <Text style={styles.muted}>{t('moderation.reason', { reason: reasonLabel(detail.moderation_reason) })}</Text>}
              {detail.appeal_status
                ? <Text style={styles.text}>{t(`moderation.appealStatus.${detail.appeal_status}`)}</Text>
                : <>
                  <Field label={t('moderation.appealLabel')} accessibilityLabel={t('moderation.appealLabel')}
                    placeholder={t('moderation.appealPlaceholder')} value={appealText} onChangeText={setAppealText}
                    multiline maxLength={1000} editable={!busy} />
                  <Button title={t('moderation.appealSubmit')} disabled={busy || appealText.trim().length < 10}
                    onPress={() => void act(async () => {
                      await appealOneShotPhoto(detail.id, appealText); setAppealText(''); setNotice(t('moderation.appealSent'));
                    })} />
                </>}
            </View>}
            {!detail.is_own && account?.eligible && !isExpired(detail) && reporting !== detail.id && <>
              <Button title={detail.has_reported ? t('report.reported') : t('report.action')} variant="secondary"
                disabled={busy || !!detailError || !!detail.has_reported} onPress={() => startReport(detail.id)} />
              <Button title={t('block.action')} variant="secondary" disabled={busy} onPress={() => void act(async () => {
                await blockOneShotAuthor(detail.id); closePhoto(); setBlocks(null); setNotice(t('block.done'));
              })} />
            </>}
            {reporting === detail.id && <View style={styles.alertCard}>
              <Text style={styles.modalTitle}>{t('report.title')}</Text>
              <Text style={styles.modalText}>{t('report.info')}</Text>
              <Text style={styles.fieldLabel}>{t('report.reasonLabel')}</Text>
              <View style={styles.row}>
                {ONE_SHOT_REPORT_REASONS.map((reason) => (
                  <Pressable key={reason} accessibilityRole="radio" accessibilityState={{ checked: reportReason === reason }}
                    disabled={busy} onPress={() => setReportReason(reason)}
                    style={[styles.reasonOption, reportReason === reason && styles.languageOptionSelected]}>
                    <Text style={[styles.languageOptionText, reportReason === reason && styles.languageOptionTextSelected]}>{reasonLabel(reason)}</Text>
                  </Pressable>
                ))}
              </View>
              <Field label={t('report.detailsLabel')} accessibilityLabel={t('report.detailsLabel')}
                placeholder={t('report.detailsPlaceholder')} value={reportDetails} onChangeText={setReportDetails}
                multiline maxLength={500} editable={!busy} />
              <Text style={styles.muted}>{t('report.urgent')}</Text>
              <View style={styles.modalActions}>
                <Button title={t('report.cancel')} variant="secondary" flex disabled={busy} onPress={() => setReporting(null)} />
                <Button title={t('report.submit')} flex disabled={busy || !reportReason} onPress={() => void act(async () => {
                  if (!reportReason) return;
                  const result = await reportOneShotPhoto(detail.id, reportReason, reportDetails);
                  setReporting(null);
                  setNotice(result.status === 'already_reported' ? t('report.already') : t('report.sent'));
                })} />
              </View>
            </View>}
          </>}
        </ScrollView></SafeAreaView>
      </Modal>
      <Modal visible={notificationsOpen} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => void closeNotifications()}>
        <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
          <View style={styles.modalHeaderRow}>
            <Text style={styles.title}>{t('notifications.title')}</Text>
            <Button title={t('notifications.markRead')} variant="secondary" disabled={busy} onPress={() => void closeNotifications()} />
          </View>
          {notifications == null && <ActivityIndicator accessibilityLabel={t('app.working')} color={colors.accent} />}
          {notifications?.length === 0 && <Text style={styles.muted}>{t('notifications.empty')}</Text>}
          {notifications?.map((item) => (
            <View style={styles.card} key={item.id}>
              <Text style={styles.text}>{t(`notifications.${item.kind}`, { handle: item.actor_handle ?? '—' })}</Text>
              <Text style={styles.muted}>{formatDateTime(item.created_at, language)}</Text>
              {item.photo && item.photo.moderation_status !== 'removed' && <PhotoImage path={item.photo.storage_path} onPress={() => { void closeNotifications(); openPhoto(item.photo!); }} />}
            </View>
          ))}
        </ScrollView></SafeAreaView>
      </Modal>
      <Modal visible={chatOpen} animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={() => setChatOpen(false)}>
        <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
          <View style={styles.modalHeaderRow}>
            <Text style={styles.title}>{t('chat.title')}</Text>
            <Button title={t('detail.close')} variant="secondary" onPress={() => setChatOpen(false)} />
          </View>
          {!activeConversation && <>
            {conversations == null && <ActivityIndicator accessibilityLabel={t('app.working')} color={colors.accent} />}
            {conversations?.length === 0 && <Text style={styles.muted}>{t('chat.empty')}</Text>}
            {conversations?.map((conversation) => (
              <Pressable key={conversation.user_id} accessibilityRole="button" accessibilityLabel={conversation.handle ? `@${conversation.handle}` : t('chat.title')}
                onPress={() => void openConversation(conversation)} style={styles.card}>
                <Text style={styles.text}>{conversation.handle ? `@${conversation.handle}` : t('photoCard.oneShot')}</Text>
                <Text style={styles.muted}>{formatDateTime(conversation.last_at, language)}</Text>
              </Pressable>
            ))}
          </>}
          {activeConversation && <>
            <Button title={t('detail.close')} variant="secondary" onPress={() => { setActiveConversation(null); setMessages(null); }} />
            {messages?.map((message) => (
              <View key={message.id} style={[styles.card, message.is_own && styles.messageOwn]}>
                {message.kind === 'image' && message.storage_path
                  ? <PhotoImage path={message.storage_path} />
                  : <Text style={styles.text}>{message.body ?? ''}</Text>}
                <Text style={styles.muted}>{formatDateTime(message.created_at, language)}</Text>
              </View>
            ))}
            <View style={styles.chatInputRow}>
              <Field value={messageInput} onChangeText={setMessageInput} placeholder={t('chat.placeholder')} accessibilityLabel={t('chat.placeholder')} />
              <Pressable accessibilityRole="button" accessibilityLabel={t('chat.image')} onPress={() => void act(() => sendImageMessage())} style={styles.profileButton}>
                <ImagePlus size={20} color={colors.text} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('chat.send')} disabled={busy || messageInput.trim() === ''} onPress={() => void sendTextMessage()} style={styles.profileButton}>
                <Send size={20} color={colors.text} />
              </Pressable>
            </View>
          </>}
        </ScrollView></SafeAreaView>
      </Modal>
      <Modal visible={!!pendingBuy} animationType={reduceMotion ? 'none' : 'fade'} transparent onRequestClose={() => setPendingBuy(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => !busy && setPendingBuy(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>{t('buy.title', { position: pendingBuy?.position ?? '—' })}</Text>
            <Text style={styles.modalText}>{t('buy.text', { from: entry?.position ?? '—', to: pendingBuy?.position ?? '—' })}</Text>
            {pendingBuy?.price != null && <>
              <Text style={styles.modalText}>{t('buy.priceLine', { price: formatChf(pendingBuy.price) })}</Text>
              <Text style={styles.modalText}>{t('buy.feeLine', { fee: formatChf(pendingBuy.price * ((pricing?.fee_percent ?? 0) / 100)), net: formatChf(pendingBuy.price * (1 - (pricing?.fee_percent ?? 0) / 100)) })}</Text>
            </>}
            {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
            <View style={styles.modalActions}>
              <Button title={t('buy.cancel')} variant="secondary" flex disabled={busy} onPress={() => setPendingBuy(null)} />
              <Button title={t('buy.confirm')} flex disabled={busy} onPress={() => void act(async () => {
                if (!pendingBuy) return;
                const result = await buyOneShotPosition(pendingBuy.id);
                setPendingBuy(null);
                setNotice(t('buy.complete', { position: result.new_position }));
              })} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <Modal visible={!!pendingAdBuy} animationType={reduceMotion ? 'none' : 'fade'} transparent onRequestClose={() => setPendingAdBuy(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => !busy && setPendingAdBuy(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>{t('adMarket.buyTitle', { position: pendingAdBuy?.position ?? '—' })}</Text>
            <Text style={styles.modalText}>{t('adMarket.buyText', { from: entry?.position ?? '—', to: pendingAdBuy?.position ?? '—' })}</Text>
            {pendingAdBuy?.price != null && <>
              <Text style={styles.modalText}>{t('buy.priceLine', { price: formatChf(pendingAdBuy.price) })}</Text>
              <Text style={styles.modalText}>{t('buy.feeLine', { fee: formatChf(pendingAdBuy.price * ((pricing?.fee_percent ?? 0) / 100)), net: formatChf(pendingAdBuy.price * (1 - (pricing?.fee_percent ?? 0) / 100)) })}</Text>
            </>}
            {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
            <View style={styles.modalActions}>
              <Button title={t('buy.cancel')} variant="secondary" flex disabled={busy} onPress={() => setPendingAdBuy(null)} />
              <Button title={t('adMarket.buyConfirm')} flex disabled={busy} onPress={() => void act(async () => {
                if (!pendingAdBuy) return;
                const result = await buyOneShotAdSlot(pendingAdBuy.id);
                setPendingAdBuy(null);
                setNotice(t('adMarket.buyComplete', { position: result.new_position }));
              })} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, minHeight: 68, gap: 10 },
  heading: { color: colors.accent, fontSize: 30, fontFamily: fonts.displayBold, flexShrink: 0 },
  brandDot: { color: colors.text },
  headerActions: { flexDirection: 'row', gap: 12, alignItems: 'center', flexShrink: 1 },
  worldLabel: { flexDirection: 'row', gap: 6, alignItems: 'center', flexShrink: 1 },
  profileButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  shrink: { flexShrink: 1 },
  caption: { color: colors.textMuted, fontSize: 10, fontFamily: fonts.bodySemiBold, letterSpacing: 1, textTransform: 'uppercase' },
  subtitle: { color: colors.textMuted, paddingHorizontal: 20, paddingBottom: 12 },
  tabs: { flexDirection: 'row', backgroundColor: colors.tabBar, borderRadius: 999, marginHorizontal: 14, marginBottom: 14, paddingHorizontal: 6, paddingVertical: 4, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  tab: { flex: 1, minWidth: 0, minHeight: 58, justifyContent: 'center', alignItems: 'center', gap: 4 },
  activeTab: {},
  tabText: { color: colors.tabInactive, fontSize: 11, fontFamily: fonts.bodySemiBold },
  selectedText: { color: colors.tabActive, fontFamily: fonts.bodyBold },
  content: { padding: 20, gap: 16, paddingBottom: 28, width: '100%', maxWidth: 620, alignSelf: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 12, borderWidth: 2, borderColor: colors.border, elevation: 3, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 } },
  feedItem: { gap: 10, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: colors.border },
  feedMedia: { position: 'relative', aspectRatio: 1, justifyContent: 'center', backgroundColor: colors.surface, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: colors.border },
  feedShot: { position: 'absolute', right: 12, bottom: 12, minHeight: 44, paddingHorizontal: 16, borderRadius: 999, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.inverse, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  feedShotGiven: { backgroundColor: colors.accent },
  feedShotText: { color: colors.onInverse, fontSize: 14, fontFamily: fonts.bodyBold },
  feedShotTextGiven: { color: colors.onAccent },
  title: { color: colors.text, fontSize: 26, lineHeight: 30, fontFamily: fonts.display },
  label: { color: colors.accentPressed, fontSize: 16, fontFamily: fonts.bodyBold },
  text: { color: colors.text, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  warning: { color: colors.danger, fontSize: 14, lineHeight: 22, fontFamily: fonts.body },
  notice: { color: colors.accentPressed, fontSize: 14, lineHeight: 22, fontFamily: fonts.body },
  disabledNotice: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, borderWidth: 2, borderColor: colors.border },
  disabledNoticeText: { color: colors.textMuted, fontSize: 13, lineHeight: 19, fontFamily: fonts.bodySemiBold },
  button: { backgroundColor: colors.accent, paddingVertical: 15, paddingHorizontal: 20, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  buttonFlex: { flex: 1 },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  buttonPressed: { shadowOpacity: 0, shadowOffset: { width: 0, height: 0 }, transform: [{ translateX: 3 }, { translateY: 3 }], elevation: 0 },
  buttonSecondaryPressed: { backgroundColor: colors.accentSoft, shadowOpacity: 0, shadowOffset: { width: 0, height: 0 }, transform: [{ translateX: 3 }, { translateY: 3 }], elevation: 0 },
  buttonText: { color: colors.onAccent, textAlign: 'center', fontSize: 16, fontFamily: fonts.display },
  buttonTextSecondary: { color: colors.text },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  languageOption: { flex: 1, minHeight: 44, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.border },
  languageOptionSelected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  languageOptionText: { color: colors.textMuted, fontSize: 14, fontFamily: fonts.bodySemiBold },
  languageOptionTextSelected: { color: colors.accentPressed },
  countdown: { color: colors.accent, fontSize: 52, fontFamily: fonts.displayBold, letterSpacing: -1 },
  field: { gap: 6 },
  fieldLabel: { color: colors.text, fontSize: 13, fontFamily: fonts.bodySemiBold },
  input: { color: colors.text, fontFamily: fonts.body, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 16, padding: 14, fontSize: 16 },
  cameraScreen: { flex: 1, backgroundColor: '#000000' },
  cameraPreview: { ...StyleSheet.absoluteFill },
  cameraOverlay: { flex: 1, justifyContent: 'space-between', padding: 20 },
  cameraTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cameraClose: { alignSelf: 'flex-end', width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24 },
  cameraShutter: { width: 76, height: 76, alignSelf: 'center', borderRadius: 38, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.onAccent, marginBottom: 12 },
  cameraTimer: { color: '#FFFFFF', fontSize: 20, fontFamily: fonts.displayBold, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)' },
  secureInputContainer: { minHeight: 52, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 16 },
  secureInputContainerFocused: { borderColor: colors.accent, borderWidth: 2 },
  secureInput: { flex: 1, color: colors.text, padding: 14, fontSize: 16, fontFamily: fonts.body },
  passwordToggle: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  alertCard: { backgroundColor: colors.surface, borderRadius: 22, padding: 16, gap: 12, borderWidth: 2, borderColor: colors.danger },
  reasonOption: { minHeight: 44, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.border },
  blockRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  blockText: { flex: 1 },
  inputFocused: { borderColor: colors.accent, borderWidth: 2, padding: 13 },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 2, borderColor: colors.border },
  largePhoto: { aspectRatio: 0.8 },
  testTradeNotice: { backgroundColor: colors.accentSoft, borderRadius: 16, padding: 12, borderWidth: 2, borderColor: colors.accent },
  testTradeNoticeText: { color: colors.accentPressed, fontSize: 13, lineHeight: 19, fontFamily: fonts.bodySemiBold },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 24, padding: 22, gap: 14, width: '100%', maxWidth: 420, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 5, height: 5 }, elevation: 4 },
  modalTitle: { color: colors.text, fontSize: 22, lineHeight: 26, fontFamily: fonts.display },
  modalText: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  modalActions: { flexDirection: 'row', gap: 10 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  pillRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.liveSoft, borderWidth: 2, borderColor: colors.border },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  livePillText: { color: colors.live, fontSize: 13, fontFamily: fonts.bodySemiBold },
  hallBadge: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.accentSoft, borderWidth: 2, borderColor: colors.border, transform: [{ rotate: '-2deg' }] },
  hallBadgeText: { color: colors.accentPressed, fontSize: 13, fontFamily: fonts.bodyBold, letterSpacing: 1, textTransform: 'uppercase' },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border },
  filterPillActive: { backgroundColor: colors.live, borderColor: colors.live },
  filterPillText: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.bodySemiBold },
  filterPillTextActive: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginHorizontal: -6 },
  gridItem: { width: '48%', gap: 8 },
  engagementRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  engagementChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.border },
  engagementChipGiven: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  engagementChipText: { color: colors.text, fontSize: 12, fontFamily: fonts.bodySemiBold },
  notificationDot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.surface },
  messageOwn: { alignSelf: 'flex-end', maxWidth: '80%' },
  chatInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileAvatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft, borderWidth: 2, borderColor: colors.border },
  profileMeta: { flex: 1, gap: 2 },
  likeButton: { position: 'absolute', top: 12, right: 12, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  likeButtonGiven: { backgroundColor: colors.accentSoft, borderColor: colors.danger },
  riserRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  riserRank: { color: colors.accentPressed, fontSize: 13, fontFamily: fonts.bodyBold, minWidth: 84 },
  riserHandle: { flex: 1, color: colors.text, fontSize: 14, fontFamily: fonts.bodySemiBold },
  settingsRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.background, borderWidth: 2, borderColor: colors.border },
  settingsRowPressed: { backgroundColor: colors.accentSoft, transform: [{ translateX: 2 }, { translateY: 2 }] },
  settingsRowText: { flex: 1, color: colors.text, fontSize: 15, fontFamily: fonts.bodySemiBold },
  settingsRowTextDanger: { color: colors.danger },
}));
