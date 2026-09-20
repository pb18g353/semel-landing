import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, Modal, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Globe2, Grid2X2, Trophy, UserRound, ArrowUpDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import LiveMoment from '../components/LiveMoment';
import { StatusBar } from 'expo-status-bar';
import { SUPPORTED_LANGUAGES, changeLanguage } from '../i18n';
import {
  buyOneShotPosition, cancelOneShotListing, canJoinOneShot, engageOneShotPhoto, getOneShotGallery,
  getOneShotHistory, getOneShotMarket, getOneShotPhotoUrl, getOneShotTestTradeEnabled, getTimedOneShotState, getOneShotLatestPhoto, getOneShotPhoto,
  joinOneShot, leaveOneShot, listOneShotPosition, normalizeOneShotPhone, oneShotErrorMessage,
  OneShotListing, OneShotPhoto, OneShotState, OneShotUploadError, publishOneShot,
  remainingSeconds, sendOneShotOtp, signInOneShotBusiness, signOutOneShot,
  uploadAndPublishOneShot, verifyOneShotOtp,
} from '../lib/oneShot';
import { oneShotColors as colors } from '../theme';

type Tab = 'Queue' | 'Gallery' | 'Top 100' | 'My photos' | 'Market' | 'Account';
const tabs: Tab[] = ['Queue', 'Gallery', 'My photos', 'Market'];
const tabIcons = { Queue: Globe2, Gallery: Grid2X2, 'Top 100': Trophy, 'My photos': Grid2X2, Market: ArrowUpDown, Account: UserRound };
const tabLabelKeys: Record<Tab, string> = { Queue: 'tabs.live', Gallery: 'tabs.gallery', 'Top 100': 'tabs.top100', 'My photos': 'tabs.myShot', Market: 'tabs.market', Account: 'tabs.profile' };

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
      {Icon ? <Icon size={18} color={isPrimary ? '#FFFFFF' : colors.text} /> : null}
      <Text style={[styles.buttonText, !isPrimary && styles.buttonTextSecondary]}>{title}</Text>
    </Pressable>
  );
}

function Field({ label, value, onChangeText, placeholder, secure = false, keyboardType, autoComplete, editable = true, accessibilityLabel }: {
  label: string; value: string; onChangeText: (value: string) => void; placeholder: string;
  secure?: boolean; keyboardType?: 'phone-pad' | 'email-address' | 'number-pad';
  autoComplete?: 'tel' | 'email' | 'current-password' | 'sms-otp'; editable?: boolean; accessibilityLabel: string;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput accessibilityLabel={accessibilityLabel} placeholder={placeholder}
        placeholderTextColor={colors.textSubtle}
        style={[styles.input, focused && styles.inputFocused]}
        value={value} onChangeText={onChangeText}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        keyboardType={keyboardType} autoComplete={autoComplete}
        secureTextEntry={secure} editable={editable} />
    </View>
  );
}

function PhotoImage({ path, large = false }: { path: string; large?: boolean }) {
  const { t } = useTranslation();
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
      {url ? <Image source={{ uri: url }} accessibilityLabel={t('photo.label')}
        style={[styles.photo, large && styles.largePhoto]} resizeMode="contain"
        onError={() => { setUrl(null); setError(t('photo.unavailable')); }} />
        : error ? <Text accessibilityRole="alert" style={styles.muted}>{error}</Text>
          : <ActivityIndicator color={colors.accent} />}
      {error && <Button title={t('photo.retry')} onPress={() => setRetry((value) => value + 1)} />}
    </View>
  );
}

export default function OneShotScreen({ userId }: { userId: string | null }) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>('Queue');
  const [language, setLanguage] = useState<string>(i18n.language);
  const [galleryView, setGalleryView] = useState<'latest' | 'top'>('latest');
  const [state, setState] = useState<OneShotState | null>(null);
  const [photos, setPhotos] = useState<OneShotPhoto[]>([]);
  const [latestPhoto, setLatestPhoto] = useState<OneShotPhoto | null>(null);
  const [latestError, setLatestError] = useState<string | null>(null);
  const [listings, setListings] = useState<OneShotListing[]>([]);
  const [testTradeEnabled, setTestTradeEnabled] = useState(false);
  const [pendingBuy, setPendingBuy] = useState<OneShotListing | null>(null);
  const [detail, setDetail] = useState<OneShotPhoto | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailSelection = useRef<{ id: string } | null>(null);
  const detailInFlight = useRef<{ generation: number; selection: { id: string } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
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
  const request = useRef(0);
  const inFlight = useRef<number | null>(null);
  const stateInFlight = useRef<number | null>(null);
  const latestInFlight = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    const work: Promise<void>[] = [];
    // Each feed has its own in-flight guard: a slow gallery must not hold up
    // subsequent queue clock updates or discovery of a new publication.
    if (stateInFlight.current !== current) {
      stateInFlight.current = current;
      work.push(getTimedOneShotState().then((result) => {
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
    }
    if (latestInFlight.current !== current) {
      latestInFlight.current = current;
      work.push(getOneShotLatestPhoto().then((photo) => {
        if (current !== request.current) return;
        setLatestPhoto(photo);
        setLatestError(null);
      }, (failure) => {
        if (current !== request.current) return;
        setLatestPhoto(null);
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
      const contentResult = tab === 'Gallery' ? getOneShotGallery(galleryView === 'top' ? 'votes' : 'latest')
        : tab === 'Top 100' ? getOneShotGallery('votes')
        : tab === 'My photos' && userId ? getOneShotHistory()
          : tab === 'Market' ? getOneShotMarket() : Promise.resolve(null);
      work.push(contentResult.then((content) => {
        if (current !== request.current) return;
        setContentError(null);
        if (tab === 'Market') setListings((content ?? []) as OneShotListing[]);
        if (tab === 'Gallery' || tab === 'Top 100' || tab === 'My photos') {
          const nextPhotos = (content ?? []) as OneShotPhoto[];
          setPhotos(nextPhotos);
        }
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
      }
    }
    await Promise.allSettled(work);
    if (current !== request.current) return;
    setLoading(false);
  }, [tab, galleryView, userId]);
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

  async function switchLanguage(code: string) {
    try {
      await changeLanguage(code);
      setLanguage(i18n.language);
    } catch (failure) {
      setError(oneShotErrorMessage(failure));
    }
  }

  const entry = state?.entry;
  const account = state?.account;
  const until = entry?.deadline ?? null;
  const seconds = remainingSeconds(until, now, offset);
  const launchSeconds = remainingSeconds(state?.launch_at ?? null, now, offset);
  const isExpired = (photo: OneShotPhoto) => remainingSeconds(photo.visible_until, now, offset) === 0;
  const eligibleToJoin = canJoinOneShot(account ?? null);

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
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error(t('errors.permissionDenied'));
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result = camera ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return;
    try {
      await uploadAndPublishOneShot(result.assets[0].uri, userId, active, offset);
      setPendingEntry(null);
      setNotice(t('queue.publishedNotice'));
    } catch (failure) {
      if (failure instanceof OneShotUploadError && failure.stage !== 'prepare') {
        setPendingEntry(active.id);
        setNotice(t('queue.uploadUnconfirmed'));
      }
      throw failure;
    }
  }

  function openPhoto(photo: OneShotPhoto) {
    detailSelection.current = { id: photo.id };
    setDetail(photo);
    setDetailError(null);
    // Only a deliberate detail opening can count a view, never list rendering.
    if (account?.eligible && !isExpired(photo)) {
      void engageOneShotPhoto(photo.id, 'view').finally(() => { void refresh(); });
    } else void refresh();
  }

  function closePhoto() {
    detailSelection.current = null;
    setDetail(null);
    setDetailError(null);
  }

  function photoList() {
    const visible = tab === 'My photos' ? photos : photos.filter((photo) => !isExpired(photo));
    return <>
      {visible.length === 0 && !loading && <Text style={styles.muted}>{t('photoCard.empty')}</Text>}
      {visible.map((photo, index) => (
        <View style={styles.card} key={photo.id}>
          <Text style={styles.label}>{tab === 'Top 100' ? t('photoCard.rank', { rank: index + 1 }) : ''}{photo.is_own ? t('photoCard.own') : t('photoCard.oneShot')}</Text>
          <PhotoImage path={photo.storage_path} />
          <Text style={styles.text}>{t('photoCard.votesViews', { votes: photo.votes, views: photo.views })}</Text>
          <Text style={styles.muted}>{isExpired(photo) ? t('photoCard.ended') : t('photoCard.visibleUntil', { date: formatDateTime(photo.visible_until, language) })}</Text>
          <Button title={t('photoCard.open')} disabled={busy} onPress={() => openPhoto(photo)} />
        </View>
      ))}
    </>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text numberOfLines={1} style={styles.heading}>one shot<Text style={styles.brandDot}>.</Text></Text>
        <View style={styles.headerActions}>
          <View style={styles.worldLabel}><Globe2 size={15} color={colors.textMuted} /><Text style={styles.caption}>{t('header.worldwide')}</Text></View>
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

        {tab === 'Gallery' && <View style={styles.galleryHeader}>
          <View style={styles.segmented}>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: galleryView === 'latest' }}
              onPress={() => setGalleryView('latest')} style={[styles.segment, galleryView === 'latest' && styles.segmentSelected]}>
              <Text style={[styles.segmentText, galleryView === 'latest' && styles.segmentTextSelected]}>{t('gallery.latest')}</Text>
            </Pressable>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: galleryView === 'top' }}
              onPress={() => setGalleryView('top')} style={[styles.segment, galleryView === 'top' && styles.segmentSelected]}>
              <Text style={[styles.segmentText, galleryView === 'top' && styles.segmentTextSelected]}>{t('gallery.top')}</Text>
            </Pressable>
          </View>
          <Text style={styles.muted}>{galleryView === 'latest' ? t('gallery.latestInfo') : t('gallery.topInfo')}</Text>
        </View>}

        {tab === 'Queue' && <>
          <LiveMoment state={state} photo={latestPhoto && !isExpired(latestPhoto) ? latestPhoto : null}
            image={latestPhoto ? <PhotoImage path={latestPhoto.storage_path} /> : null}
            loading={loading} photoError={!!latestError} busy={busy} seconds={seconds}
            visibleSeconds={remainingSeconds(latestPhoto?.visible_until ?? null, now, offset)}
            launchSeconds={launchSeconds} launchAt={state?.launch_at ?? null}
            onAccount={() => setTab('Account')}
            onJoin={() => void act(async () => {
              const result = await joinOneShot();
              setNotice(result.notificationWarning ?? 'Joined. Stay ready: your 60 seconds start automatically.');
            })}
            onLeave={() => void act(async () => { await leaveOneShot(); setNotice('You left the waiting queue.'); })}
            onCamera={() => void act(() => choosePhoto(true))}
            onUpload={() => void act(() => choosePhoto(false))}
            onOpen={() => { if (latestPhoto) openPhoto(latestPhoto); }}
            onVote={() => void act(async () => { if (latestPhoto) await engageOneShotPhoto(latestPhoto.id, 'vote'); })}
          />
          {pendingEntry && <View style={styles.card}>
            <Text style={styles.muted}>Already uploaded? Retry only the publication, even after reconnecting. This never purchases, overwrites, or deletes anything.</Text>
            <Button title="Retry publication of stored photo" disabled={busy} onPress={() => void act(async () => {
              await publishOneShot(pendingEntry); setPendingEntry(null);
              setNotice('Publication confirmed. Check My photos for your photo.');
            })} />
          </View>}
          {entry?.status === 'active' && pendingEntry !== entry.id && <Button
            title="Recover an already uploaded photo" disabled={busy}
            onPress={() => void act(async () => {
              await publishOneShot(entry.id); setNotice('Publication confirmed.'); setPendingEntry(null);
            })} />}
        </>}

        {tab === 'Gallery' && <>
          <Text style={styles.title}>{galleryView === 'latest' ? 'Latest gallery' : 'Top 100 · votes'}</Text>
          {photoList()}
        </>}
        {tab === 'Top 100' && <>
          <Text style={styles.title}>Global Top 100 · votes</Text>
          <Text style={styles.muted}>Every published photo is visible to everyone for 24 hours. Voting ends at the same time. Verified accounts can vote once per photo (not their own). Views are statistics only: a deliberate detail opening counts at most one view per account, not each list impression.</Text>
          {photoList()}
        </>}
        {tab === 'My photos' && <>
          <Text style={styles.title}>Your photo history</Text>
          <Text style={styles.muted}>Your own photos remain accessible here after their public 24 hours end, with their vote and view counts.</Text>
          <Text style={styles.muted}>After 24 hours, the photo leaves the shared gallery and voting ends. Your photo remains in My shot. The image is not deleted automatically.</Text>
          {!userId ? <Button title="Sign in to see your history" onPress={() => setTab('Account')} /> : photoList()}
        </>}
        {tab === 'Market' && <>
          <Text style={styles.title}>{testTradeEnabled ? 'Queue position market' : 'Queue interest listings'}</Text>
          {testTradeEnabled
            ? <View style={styles.testTradeNotice}><Text style={styles.testTradeNoticeText}>Test trade is active: simulated position swap. No payment, no price, no charge.</Text></View>
            : <>
              <Text style={styles.warning}>Payments and buying are DISABLED. These are provisional expressions of interest only: no price, charge, purchase, or queue transfer.</Text>
              <View style={styles.disabledNotice}><Text style={styles.disabledNoticeText}>Payments are disabled — interest only. No price, charge, or transfer.</Text></View>
            </>}
          <Text style={styles.muted}>Purchases swap exactly two existing waiting positions. The first ten positions are protected and cannot be sold or auctioned; position 11 is the first tradable place. Buyers may buy repeatedly to improve their one waiting spot, but after the first successful buy they can never sell. Approved companies may buy and publish, but can never list or sell. Selling changes your position, not your right to take your photo.</Text>
          <Button title={testTradeEnabled ? 'List my waiting position' : 'List my waiting position (interest only)'} variant="secondary" disabled={busy || !account?.eligible || account.sold || (account.kind !== 'business' && account.bought) || account.kind === 'business' || entry?.status !== 'waiting' || listings.some((listing) => listing.is_own)}
            onPress={() => void act(async () => {
              await listOneShotPosition(); setNotice(testTradeEnabled ? 'Position listed. It is now visible in the market.' : 'Interest listed. No payment or transfer has occurred.');
            })} />
          {listings.length === 0 && !loading && <Text style={styles.muted}>No current listings.</Text>}
          {listings.map((listing) => <View key={listing.id} style={styles.card}>
            <Text style={styles.text}>Position {listing.position}{listing.is_own ? ' · yours' : ''}</Text>
            <Text style={styles.muted}>Listed {new Date(listing.created_at).toLocaleString()}</Text>
            {listing.is_own
              ? <Button title="Cancel my listing" variant="secondary" disabled={busy} onPress={() => void act(async () => {
                  await cancelOneShotListing(); setNotice('Listing cancelled.');
                })} />
              : testTradeEnabled && <Button title="Buy this position" disabled={busy || !account?.eligible || entry?.status !== 'waiting'} onPress={() => setPendingBuy(listing)} />}
          </View>)}
        </>}
        {tab === 'Account' && <>
          <View style={styles.card}>
            <Text style={styles.title}>{account?.kind === 'business' ? 'Approved company' : account?.eligible ? 'Verified private account' : 'Public browsing / unapproved account'}</Text>
            <Text style={styles.muted}>{userId ? 'Signed in. Participation rights come only from the server.' : 'No sign-in is needed to browse current photos and listings.'}</Text>
            {account && <Text style={styles.text}>Eligible: {account.eligible ? 'yes' : 'no'} · Shot consumed: {account.consumed ? 'yes' : 'no'} · Bought: {account.bought ? 'yes' : 'no'} · Sold: {account.sold ? 'yes' : 'no'}</Text>}
            {userId && <Button title="Sign out to public browsing" disabled={busy} onPress={() => void act(signOutOneShot)} />}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Private · SMS login</Text>
            <Text style={styles.muted}>Use your real phone in E.164 format. Verification is required; private participation is once per lifetime.</Text>
            <Field label="Phone number" accessibilityLabel="Phone number in E.164 format" placeholder="+491701234567"
              value={phone} onChangeText={(value) => { setPhone(value); setSentPhone(null); setCode(''); }}
              keyboardType="phone-pad" autoComplete="tel" editable={!busy} />
            <Button title={sentPhone ? 'Resend SMS code' : 'Send SMS code'} disabled={busy} onPress={() => void act(async () => {
              const normalizedPhone = normalizeOneShotPhone(phone);
              await sendOneShotOtp(normalizedPhone); setSentPhone(normalizedPhone); setNotice('SMS sent. Enter the verification code.');
            })} />
            {sentPhone && <>
              <Field label="SMS code" accessibilityLabel="SMS verification code" placeholder="SMS code"
                value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" editable={!busy} />
              <Button title="Verify phone and sign in" disabled={busy} onPress={() => void act(async () => {
                await verifyOneShotOtp(sentPhone, code); setCode(''); setNotice('Phone verified.');
              })} />
            </>}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Existing company · email login</Text>
            <Text style={styles.muted}>Sign in with an existing email/password account. Only separately approved companies can repeat. This form never creates or approves a business.</Text>
            <Field label="Company email" accessibilityLabel="Company email" placeholder="Email"
              value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" editable={!busy} />
            <Field label="Password" accessibilityLabel="Company password" placeholder="Password"
              value={password} onChangeText={setPassword} secure autoComplete="current-password" editable={!busy} />
            <Button title="Sign in (approval checked by server)" disabled={busy} onPress={() => void act(async () => {
              await signInOneShotBusiness(email, password); setPassword('');
            })} />
          </View>
        </>}
      </ScrollView>
      <View style={styles.tabs}>{tabs.map((name) => {
        const Icon = tabIcons[name];
        const selected = tab === name;
        return <Pressable key={name} accessibilityRole="tab" accessibilityLabel={tabLabels[name]}
          accessibilityState={{ selected }} onPress={() => setTab(name)}
          style={[styles.tab, selected && styles.activeTab]}>
          <Icon size={22} strokeWidth={selected ? 2.4 : 1.7} color={selected ? colors.accent : colors.textMuted} />
          <Text numberOfLines={1} style={[styles.tabText, selected && styles.selectedText]}>{tabLabels[name]}</Text>
        </Pressable>;
      })}</View>
      <Modal visible={!!detail} animationType="slide" onRequestClose={closePhoto}>
        <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}>
          <Button title="Close photo" onPress={closePhoto} />
          {detail && <>
            <Text style={styles.title}>Photo details</Text>
            {!isExpired(detail) || detail.is_own ? <PhotoImage path={detail.storage_path} large />
              : <Text style={styles.warning}>This photo's 24-hour gallery window has ended.</Text>}
            <Text style={styles.text}>{detail.votes} votes · {detail.views} views</Text>
            <Text style={styles.muted}>Published {new Date(detail.created_at).toLocaleString()}</Text>
            <Text style={styles.muted}>{isExpired(detail) ? 'Expired · voting closed' : `Voting closes ${new Date(detail.visible_until).toLocaleString()}`}</Text>
            {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
            {detailError && <>
              <Text accessibilityRole="alert" style={styles.warning}>{detailError}</Text>
              <Button title="Retry photo details" onPress={() => void refresh()} />
            </>}
            {!account?.eligible && <Text style={styles.muted}>Verify your phone or use an approved company account to record a view or vote.</Text>}
            <Button title={detail.is_own ? 'Cannot vote for your own photo' : detail.has_voted ? 'Already voted' : 'Vote once'}
              disabled={busy || !!detailError || !account?.eligible || detail.is_own || detail.has_voted || isExpired(detail)}
              onPress={() => void act(async () => { await engageOneShotPhoto(detail.id, 'vote'); })} />
          </>}
        </ScrollView></SafeAreaView>
      </Modal>
      <Modal visible={!!pendingBuy} animationType="fade" transparent onRequestClose={() => setPendingBuy(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => !busy && setPendingBuy(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Buy position {pendingBuy?.position}?</Text>
            <Text style={styles.modalText}>You will swap your waiting position {entry?.position ?? '—'} with position {pendingBuy?.position}. The seller moves to your old position. This is a simulated test trade: no payment, no price, no charge.</Text>
            {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
            <View style={styles.modalActions}>
              <Button title="Cancel" variant="secondary" flex disabled={busy} onPress={() => setPendingBuy(null)} />
              <Button title="Confirm test trade" flex disabled={busy} onPress={() => void act(async () => {
                if (!pendingBuy) return;
                const result = await buyOneShotPosition(pendingBuy.id);
                setPendingBuy(null);
                setNotice(`Test trade complete. You are now at position ${result.new_position}.`);
              })} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, minHeight: 68, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
  heading: { color: colors.text, fontSize: 30, fontFamily: 'DMSans_700Bold', letterSpacing: 0, flexShrink: 1 },
  brandDot: { color: colors.accent },
  headerActions: { flexDirection: 'row', gap: 14, alignItems: 'center', flexShrink: 0 },
  worldLabel: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  profileButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  galleryHeader: { gap: 10 },
  segmented: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 8, padding: 3 },
  segment: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  segmentSelected: { backgroundColor: colors.background },
  segmentText: { color: colors.textMuted, fontSize: 14, fontFamily: 'DMSans_600SemiBold' },
  segmentTextSelected: { color: colors.text },
  caption: { color: colors.textMuted, fontSize: 10, fontFamily: 'DMSans_600SemiBold', letterSpacing: 0 },
  subtitle: { color: colors.textMuted, paddingHorizontal: 20, paddingBottom: 12 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background, paddingHorizontal: 8 },
  tab: { flex: 1, minWidth: 0, minHeight: 68, justifyContent: 'center', alignItems: 'center', gap: 5, borderTopWidth: 2, borderTopColor: 'transparent' },
  activeTab: { borderTopColor: colors.accent },
  tabText: { color: colors.textMuted, fontSize: 10, fontFamily: 'DMSans_600SemiBold' },
  selectedText: { color: colors.accent, fontWeight: '700' },
  content: { padding: 20, gap: 16, paddingBottom: 28, width: '100%', maxWidth: 620, alignSelf: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: 12, padding: 16, gap: 12 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  label: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  text: { color: colors.text, fontSize: 14, lineHeight: 21 },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  warning: { color: '#A43C2E', fontSize: 14, lineHeight: 22 },
  notice: { color: colors.accent, fontSize: 14, lineHeight: 22 },
  disabledNotice: { backgroundColor: colors.surface, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: colors.border },
  disabledNoticeText: { color: colors.textMuted, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  button: { backgroundColor: colors.accent, padding: 14, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonFlex: { flex: 1 },
  buttonSecondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  buttonPressed: { backgroundColor: colors.accentPressed },
  buttonSecondaryPressed: { backgroundColor: colors.accentSoft },
  buttonText: { color: '#FFFFFF', fontWeight: '700', textAlign: 'center', fontSize: 15, fontFamily: 'DMSans_600SemiBold' },
  buttonTextSecondary: { color: colors.text },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  countdown: { color: colors.accent, fontSize: 48, fontWeight: '900' },
  field: { gap: 6 },
  fieldLabel: { color: colors.text, fontSize: 13, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  input: { color: colors.text, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 14, fontSize: 16 },
  inputFocused: { borderColor: colors.accent, borderWidth: 2, padding: 13 },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.surface },
  largePhoto: { aspectRatio: 0.8 },
  testTradeNotice: { backgroundColor: colors.accentSoft, borderRadius: 8, padding: 12, borderWidth: 1, borderColor: colors.accent },
  testTradeNoticeText: { color: colors.accentPressed, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalCard: { backgroundColor: colors.background, borderRadius: 12, padding: 20, gap: 14, width: '100%', maxWidth: 420 },
  modalTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  modalText: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  modalActions: { flexDirection: 'row', gap: 10 },
});
