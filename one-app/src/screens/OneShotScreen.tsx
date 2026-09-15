import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, Modal, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {
  cancelOneShotListing, canJoinOneShot, engageOneShotPhoto, getOneShotGallery,
  getOneShotHistory, getOneShotMarket, getOneShotPhotoUrl, getTimedOneShotState, getOneShotLatestPhoto, getOneShotPhoto,
  joinOneShot, leaveOneShot, listOneShotPosition, normalizeOneShotPhone, oneShotErrorMessage,
  OneShotListing, OneShotPhoto, OneShotState, OneShotUploadError, publishOneShot,
  remainingSeconds, sendOneShotOtp, signInOneShotBusiness, signOutOneShot,
  uploadAndPublishOneShot, verifyOneShotOtp,
} from '../lib/oneShot';
import { colors } from '../theme';

type Tab = 'Queue' | 'Top 100' | 'My photos' | 'Market' | 'Account';
const tabs: Tab[] = ['Queue', 'Top 100', 'My photos', 'Market', 'Account'];

function Button({ title, onPress, disabled = false }: {
  title: string; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }}
      disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}>
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}

function PhotoImage({ path, large = false }: { path: string; large?: boolean }) {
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
            setError('Photo link expired. Retry to refresh it.');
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
  }, [path, retry]);
  return (
    <View>
      {url ? <Image source={{ uri: url }} accessibilityLabel="One-shot photograph"
        style={[styles.photo, large && styles.largePhoto]} resizeMode="contain"
        onError={() => { setUrl(null); setError('Photo link expired or unavailable. Retry to refresh it.'); }} />
        : error ? <Text accessibilityRole="alert" style={styles.muted}>{error}</Text>
          : <ActivityIndicator color={colors.accent} />}
      {error && <Button title="Retry photo" onPress={() => setRetry((value) => value + 1)} />}
    </View>
  );
}

export default function OneShotScreen({ userId }: { userId: string | null }) {
  const [tab, setTab] = useState<Tab>('Queue');
  const [sort, setSort] = useState<'votes' | 'views'>('votes');
  const [state, setState] = useState<OneShotState | null>(null);
  const [photos, setPhotos] = useState<OneShotPhoto[]>([]);
  const [latestPhoto, setLatestPhoto] = useState<OneShotPhoto | null>(null);
  const [latestError, setLatestError] = useState<string | null>(null);
  const [listings, setListings] = useState<OneShotListing[]>([]);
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
      const contentResult = tab === 'Top 100' ? getOneShotGallery(sort)
        : tab === 'My photos' && userId ? getOneShotHistory()
          : tab === 'Market' ? getOneShotMarket() : Promise.resolve(null);
      work.push(contentResult.then((content) => {
        if (current !== request.current) return;
        setContentError(null);
        if (tab === 'Market') setListings((content ?? []) as OneShotListing[]);
        if (tab === 'Top 100' || tab === 'My photos') {
          const nextPhotos = (content ?? []) as OneShotPhoto[];
          setPhotos(nextPhotos);
        }
      }, (failure) => {
        if (current !== request.current) return;
        setContentError(oneShotErrorMessage(failure));
      }).finally(() => {
        if (inFlight.current === current) inFlight.current = null;
      }));
    }
    await Promise.allSettled(work);
    if (current !== request.current) return;
    setLoading(false);
  }, [tab, sort, userId]);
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

  const entry = state?.entry;
  const account = state?.account;
  const until = entry?.deadline ?? null;
  const seconds = remainingSeconds(until, now, offset);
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
      throw new Error('Your 60 seconds have ended. The server will advance the queue.');
    }
    const permission = camera ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) throw new Error('Photo permission was denied. You can try the other photo option while time remains.');
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    const result = camera ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets[0]) return;
    try {
      await uploadAndPublishOneShot(result.assets[0].uri, userId, active, offset);
      setPendingEntry(null);
      setNotice('Published! Your photo is in the gallery for 24 hours. The next turn starts now.');
    } catch (failure) {
      if (failure instanceof OneShotUploadError && failure.stage !== 'prepare') {
        setPendingEntry(active.id);
        setNotice('Upload/publication was not confirmed. No photo was deleted or overwritten. Retry publication to reconcile the stored photo; the server decides whether it arrived in time.');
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
      {visible.length === 0 && !loading && <Text style={styles.muted}>No photos to show yet.</Text>}
      {visible.map((photo, index) => (
        <View style={styles.card} key={photo.id}>
          <Text style={styles.label}>{tab === 'Top 100' ? `#${index + 1} · ` : ''}{photo.is_own ? 'Your photo' : 'One shot'}</Text>
          <PhotoImage path={photo.storage_path} />
          <Text style={styles.text}>{photo.votes} votes · {photo.views} views</Text>
          <Text style={styles.muted}>{isExpired(photo) ? 'Expired · private history only' : `Gallery until ${new Date(photo.visible_until).toLocaleString()}`}</Text>
          <Button title="Open photo details" disabled={busy} onPress={() => openPhoto(photo)} />
        </View>
      ))}
    </>;
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.heading}>ONE SHOT</Text>
      <Text style={styles.subtitle}>One worldwide queue. One moment.</Text>
      <View style={styles.tabs}>{tabs.map((name) => (
        <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }}
          onPress={() => setTab(name)} style={[styles.tab, tab === name && styles.activeTab]}>
          <Text style={tab === name ? styles.selectedText : styles.text}>{name}</Text>
        </Pressable>
      ))}</View>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} tintColor={colors.accent} />}>
        {(stateError || contentError || latestError) && <View style={styles.card}>
          <Text style={styles.warning}>{stateError && `Account/queue unavailable: ${stateError}\n`}{contentError}{latestError && `\nLatest photo unavailable: ${latestError}`}</Text>
          <Text style={styles.muted}>Public browsing does not require an eligible account.</Text>
          <Button title="Retry connection" onPress={() => void refresh()} />
        </View>}
        {error && <Text accessibilityRole="alert" style={styles.warning}>{error}</Text>}
        {notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
        {busy && <ActivityIndicator accessibilityLabel="Working" color={colors.accent} />}

        {(tab === 'Queue' || tab === 'Top 100') && <View style={styles.card}>
          <Text style={styles.title}>Global latest photo</Text>
          <Text style={styles.muted}>The newest worldwide publication, independent of Top 100 scores.</Text>
          {latestPhoto && !isExpired(latestPhoto) ? <>
            <PhotoImage path={latestPhoto.storage_path} />
            <Text style={styles.text}>{latestPhoto.votes} votes · {latestPhoto.views} views</Text>
            <Text style={styles.muted}>Gallery until {new Date(latestPhoto.visible_until).toLocaleString()}</Text>
            <Button title="Open latest photo details" disabled={busy} onPress={() => openPhoto(latestPhoto)} />
          </> : <Text style={styles.muted}>{latestError ? 'Could not load the latest photo.' : 'No current public photo.'}</Text>}
        </View>}

        {tab === 'Queue' && <>
          <View style={styles.card}>
            <Text style={styles.title}>Your global turn</Text>
            <Text style={styles.text}>{state ? `${state.waiting_count} waiting worldwide` : 'Connecting to the queue…'}</Text>
            <Text style={styles.muted}>Private accounts get one lifetime shot. Only server-approved companies may repeat. You can leave while waiting without using your shot. Once your turn starts automatically, your shot is consumed.</Text>
            <Text style={styles.muted}>Be ready when you are next. Your predecessor may finish at any moment; the heads-up does not guarantee 60 seconds of preparation. You then have 60 seconds to capture OR upload and publish, with no acceptance step. A missed or delayed push does not pause your timer.</Text>
            <Text style={styles.muted}>If the queue is empty, joining starts your 60 seconds immediately.</Text>
            <Text style={styles.muted}>Publication immediately advances the queue. Photos stay in the gallery and accept votes for 24 hours only; that is not a 24-hour turn.</Text>
          </View>
          {!entry && <View style={styles.card}>
            <Text style={styles.text}>{!account ? 'Verify your phone or sign in to an approved company account to join.'
              : account.kind === 'private' && account.consumed ? 'Your lifetime shot has been used. You can still browse and engage with photos.'
                  : !account.eligible ? 'This account is not eligible. Email sign-in alone does not approve a company.'
                    : 'Ready to join the worldwide queue.'}</Text>
            <Button title="Join worldwide queue" disabled={busy || !eligibleToJoin} onPress={() => void act(async () => {
              const result = await joinOneShot();
              setNotice(result.notificationWarning ?? 'Joined. Stay ready: your 60 seconds start automatically when your turn arrives.');
            })} />
            {!eligibleToJoin && <Button title="Go to account" onPress={() => setTab('Account')} />}
          </View>}
          {entry && <View style={styles.card}>
            <Text style={styles.title}>{entry.status.toUpperCase()}</Text>
            {entry.status === 'waiting' ? <>
              <Text style={styles.text}>Position: {entry.position ?? 'updating'}</Text>
              <Text style={styles.muted}>{entry.position === 1
                ? 'You are next. Be ready: your 60 seconds start as soon as the current shot ends.'
                : 'Watch your position. The next turn starts automatically on publication or expiry.'}</Text>
              <Button title="Leave queue without consuming shot" disabled={busy} onPress={() => void act(async () => {
                await leaveOneShot(); setNotice('You left the waiting queue.');
              })} />
            </> : <>
              <Text style={styles.countdown}>{seconds}s</Text>
              {entry.status === 'offered' ? <Text style={styles.warning}>This server still uses the old acceptance flow. The direct-handoff backend must be deployed before using this client.</Text>
                : seconds === 0 ? <Text style={styles.warning}>The deadline has ended. Refreshing the server outcome; late actions cannot restore a shot.</Text>
                : entry.status === 'active' ? <>
                  <Text style={styles.text}>Capture or upload now. Preparation and upload must fit within the deadline.</Text>
                  <Button title="Take photo and publish" disabled={busy} onPress={() => void act(() => choosePhoto(true))} />
                  <Button title="Choose photo and publish" disabled={busy} onPress={() => void act(() => choosePhoto(false))} />
                </> : <Text style={styles.warning}>This server still uses the old acceptance flow. The direct-handoff backend must be deployed before using this client.</Text>}
            </>}
          </View>}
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

        {tab === 'Top 100' && <>
          <Text style={styles.title}>Global Top 100 · {sort}</Text>
          <Text style={styles.muted}>Public photos and voting expire after 24 hours. Verified accounts can vote once per photo (not their own). A deliberate detail opening counts at most one view per account, not each list impression.</Text>
          <View style={styles.row}>
            <Button title="Rank by votes" disabled={sort === 'votes'} onPress={() => setSort('votes')} />
            <Button title="Rank by views" disabled={sort === 'views'} onPress={() => setSort('views')} />
          </View>
          {photoList()}
        </>}
        {tab === 'My photos' && <>
          <Text style={styles.title}>Your photo history</Text>
          <Text style={styles.muted}>Your own photos remain accessible here after their public 24 hours end, with their vote and view counts.</Text>
          <Text style={styles.muted}>Expiry removes the public gallery entry; it does not delete storage or guarantee erasure of cached images or short-lived links. Historical data is retained.</Text>
          {!userId ? <Button title="Sign in to see your history" onPress={() => setTab('Account')} /> : photoList()}
        </>}
        {tab === 'Market' && <>
          <Text style={styles.title}>Queue interest listings</Text>
          <Text style={styles.warning}>Payments and buying are DISABLED. These are provisional expressions of interest only: no price, charge, purchase, or queue transfer.</Text>
          <Text style={styles.muted}>Future purchases will swap exactly two existing waiting positions. Buyers may buy repeatedly to improve their one waiting spot, but after the first successful buy they can never sell. Approved companies may buy and publish, but can never list or sell. Selling changes your position, not your right to take your photo.</Text>
          <Button title="Buy / pay — disabled" disabled onPress={() => {}} />
          <Button title="List my waiting position (interest only)" disabled={busy || !account?.eligible || account.sold || (account.kind !== 'business' && account.bought) || account.kind === 'business' || entry?.status !== 'waiting' || listings.some((listing) => listing.is_own)}
            onPress={() => void act(async () => {
              await listOneShotPosition(); setNotice('Interest listed. No payment or transfer has occurred.');
            })} />
          {listings.length === 0 && !loading && <Text style={styles.muted}>No current listings.</Text>}
          {listings.map((listing) => <View key={listing.id} style={styles.card}>
            <Text style={styles.text}>Position {listing.position}{listing.is_own ? ' · yours' : ''}</Text>
            <Text style={styles.muted}>Listed {new Date(listing.created_at).toLocaleString()} · interest only</Text>
            {listing.is_own && <Button title="Cancel my listing" disabled={busy} onPress={() => void act(async () => {
              await cancelOneShotListing(); setNotice('Listing cancelled.');
            })} />}
          </View>)}
        </>}
        {tab === 'Account' && <>
          <View style={styles.card}>
            <Text style={styles.title}>{account?.kind === 'business' ? 'Approved company' : account?.eligible ? 'Verified private account' : 'Public browsing / unapproved account'}</Text>
            <Text style={styles.muted}>{userId ? 'Signed in. Participation rights come only from the server.' : 'No sign-in is needed to browse public photos and listings.'}</Text>
            {account && <Text style={styles.text}>Eligible: {account.eligible ? 'yes' : 'no'} · Shot consumed: {account.consumed ? 'yes' : 'no'} · Bought: {account.bought ? 'yes' : 'no'} · Sold: {account.sold ? 'yes' : 'no'}</Text>}
            {userId && <Button title="Sign out to public browsing" disabled={busy} onPress={() => void act(signOutOneShot)} />}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Private · SMS login</Text>
            <Text style={styles.muted}>Use your real phone in E.164 format. Verification is required; private participation is once per lifetime.</Text>
            <TextInput accessibilityLabel="Phone number in E.164 format" placeholder="+491701234567"
              placeholderTextColor={colors.textSubtle} style={styles.input} value={phone}
              onChangeText={(value) => { setPhone(value); setSentPhone(null); setCode(''); }}
              keyboardType="phone-pad" autoComplete="tel" editable={!busy} />
            <Button title={sentPhone ? 'Resend SMS code' : 'Send SMS code'} disabled={busy} onPress={() => void act(async () => {
              const normalizedPhone = normalizeOneShotPhone(phone);
              await sendOneShotOtp(normalizedPhone); setSentPhone(normalizedPhone); setNotice('SMS sent. Enter the verification code.');
            })} />
            {sentPhone && <>
              <TextInput accessibilityLabel="SMS verification code" placeholder="SMS code" placeholderTextColor={colors.textSubtle}
                style={styles.input} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="sms-otp" editable={!busy} />
              <Button title="Verify phone and sign in" disabled={busy} onPress={() => void act(async () => {
                await verifyOneShotOtp(sentPhone, code); setCode(''); setNotice('Phone verified.');
              })} />
            </>}
          </View>
          <View style={styles.card}>
            <Text style={styles.title}>Existing company · email login</Text>
            <Text style={styles.muted}>Sign in with an existing email/password account. Only separately approved companies can repeat. This form never creates or approves a business.</Text>
            <TextInput accessibilityLabel="Company email" placeholder="Email" placeholderTextColor={colors.textSubtle}
              style={styles.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" editable={!busy} />
            <TextInput accessibilityLabel="Company password" placeholder="Password" placeholderTextColor={colors.textSubtle}
              style={styles.input} value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" editable={!busy} />
            <Button title="Sign in (approval checked by server)" disabled={busy} onPress={() => void act(async () => {
              await signInOneShotBusiness(email, password); setPassword('');
            })} />
          </View>
        </>}
      </ScrollView>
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  heading: { color: colors.accent, fontSize: 32, fontWeight: '900', paddingHorizontal: 20, paddingTop: 12 },
  subtitle: { color: colors.textMuted, paddingHorizontal: 20, paddingBottom: 12 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12, paddingBottom: 10 },
  tab: { padding: 10, borderWidth: 1, borderColor: colors.textSubtle, borderRadius: 6 },
  activeTab: { backgroundColor: colors.accent, borderColor: colors.accent },
  selectedText: { color: colors.background, fontWeight: '800' },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  card: { backgroundColor: colors.surfaceRaised, borderRadius: 8, padding: 16, gap: 12 },
  title: { color: colors.text, fontSize: 22, fontWeight: '800' },
  label: { color: colors.accent, fontSize: 16, fontWeight: '800' },
  text: { color: colors.text, fontSize: 14, lineHeight: 21 },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  warning: { color: '#FFD28A', fontSize: 14, lineHeight: 22 },
  notice: { color: colors.accent, fontSize: 14, lineHeight: 22 },
  button: { backgroundColor: colors.accent, padding: 14, borderRadius: 6 },
  buttonText: { color: colors.background, fontWeight: '800', textAlign: 'center' },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  countdown: { color: colors.accent, fontSize: 48, fontWeight: '900' },
  input: { color: colors.text, borderWidth: 1, borderColor: colors.textSubtle, borderRadius: 6, padding: 14, fontSize: 16 },
  photo: { width: '100%', height: 230, backgroundColor: colors.surface },
  largePhoto: { height: 420 },
});
