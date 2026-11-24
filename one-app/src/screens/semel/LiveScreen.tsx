import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, AppState, Image, Modal, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, CameraView } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  Aperture, ArrowRight, ArrowUpRight, Camera as CameraIcon, ChevronDown, Circle, Clock3,
  Eye, Globe2, Heart, ImagePlus, LogOut, Users, X,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../../theme';
import { useTheme } from '../../ThemeContext';
import { useSemelQueue } from '../../lib/useSemelQueue';
import {
  canJoinOneShot, getOneShotPhotoUrl, oneShotErrorMessage,
} from '../../lib/oneShot';
import CountdownRing from '../../components/CountdownRing';
import BrandMomentMedia from '../../components/BrandMomentMedia';
import Button from '../../components/Button';

type Props = {
  userId: string;
  userIdentity: string | null;
  userEmail: string | null;
  phoneVerified: boolean;
  onAccount: () => void;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatLaunchCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainder = seconds % 60;
  return `${days}:${pad(hours)}:${pad(minutes)}:${pad(remainder)}`;
}

function formatLaunchDate(value: string | null, language: string): string {
  if (!value) return '--.--.----';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--.--.----';
  return date.toLocaleDateString(language, { day: '2-digit', month: 'short', year: 'numeric' });
}

// Signed-URL photo with a 45s refresh and an AppState reload, mirroring the
// original PhotoImage so the live moment always shows a fresh, valid image.
function PhotoImage({ path, onPress }: { path: string; onPress?: () => void }) {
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
          setUrl(null);
          setError(oneShotErrorMessage(failure));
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
  return <View>
    {url ? <Pressable accessibilityRole="button" accessibilityLabel={t('photoCard.open')} onPress={onPress}>
      <Image source={{ uri: url }} accessibilityLabel={t('photo.label')}
        style={styles.photo} resizeMode="contain"
        onError={() => { setUrl(null); setError(t('photo.unavailable')); }} />
    </Pressable>
      : error ? <Text accessibilityRole="alert" style={styles.photoError}>{error}</Text>
        : <View style={styles.photo}><ActivityIndicator color={colors.accent} /></View>}
    {error && <Button label={t('photo.retry')} variant="orange" onPress={() => setRetry((value) => value + 1)} />}
  </View>;
}

// Live screen: the real queue flow (join, wait, shoot, publish) rendered in the
// semel. design. The status row carries the LIVE badge and the queue clock; the
// queue card drives the turn; the latest-moment card shows the current shot.
export default function LiveScreen({ userId, onAccount }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const styles = getStyles(colors);
  const queue = useSemelQueue(userId);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const {
    state, photo, brandBroadcast, loading, busy, error, notice,
    seconds, visibleSeconds, launchSeconds, launchAt, pendingEntry,
  } = queue;
  const entry = state?.entry ?? null;
  const account = state?.account ?? null;
  const active = entry?.status === 'active';
  const waiting = entry?.status === 'waiting';
  const consumed = account?.kind === 'private' && account.consumed;
  const eligible = canJoinOneShot(account);
  const canVote = !!account?.eligible && !!photo && !photo.is_own && !photo.has_voted && visibleSeconds > 0;
  const canLike = !!account?.eligible && !!photo && !photo.is_own && !photo.has_liked;
  const beforeLaunch = launchSeconds > 0;
  const preparedBrandTurn = active && brandBroadcast?.entry_id === entry?.id;
  const remaining = visibleSeconds >= 3600
    ? t('live.hoursLeft', { count: Math.ceil(visibleSeconds / 3600) })
    : t('live.minutesLeft', { count: Math.ceil(visibleSeconds / 60) });
  const displayError = error ?? localError;

  const choosePhoto = async (camera: boolean) => {
    setLocalError(null);
    if (camera) {
      const permission = await Camera.requestCameraPermissionsAsync();
      if (!permission.granted) { setLocalError(t('errors.permissionDenied')); return; }
      setCameraReady(false);
      setCameraOpen(true);
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setLocalError(t('errors.permissionDenied')); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    await queue.uploadPhoto(result.assets[0].uri);
  };

  const capturePhoto = async () => {
    if (!cameraReady || busy) return;
    try {
      const picture = await cameraRef.current?.takePictureAsync({ quality: 1, shutterSound: false });
      if (!picture?.uri) throw new Error(t('errors.prepareFailed'));
      setCameraOpen(false);
      await queue.uploadPhoto(picture.uri);
    } catch (failure) {
      setCameraOpen(false);
      setLocalError(oneShotErrorMessage(failure));
    }
  };

  const clockLabel = active
    ? `${seconds} ${t('queue.secondsUnit')}`
    : beforeLaunch
      ? formatLaunchCountdown(launchSeconds)
      : t('queue.connecting');

  const queueCard = <View style={styles.queueCard}>
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><Users size={16} color={colors.onAccent} /><Text style={styles.eyebrow}>{t('queue.yourTurn')}</Text></View>
      <Text style={styles.small}>{state ? t('queue.waiting', { count: state.waiting_count }) : t('queue.connecting')}</Text>
    </View>
    {active ? <>
      <View style={styles.activeHeader}>
        <Text style={styles.queueTitle}>{seconds > 0 ? t('queue.activeTitle') : t('queue.timeUpTitle')}</Text>
        <Text style={styles.muted}>{seconds > 0 ? t('queue.activeSubtitle') : t('queue.timeUpSubtitle')}</Text>
      </View>
      <CountdownRing seconds={seconds} unitLabel={t('queue.secondsUnit')}
        accessibilityLabel={t('queue.secondsRemaining', { count: seconds })} />
      {preparedBrandTurn
        ? <Text style={styles.muted}>{t('brandContent.preparedTurn')}</Text>
        : <View style={styles.captureActions}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('queue.takePhoto')} disabled={busy || !seconds}
            onPress={() => void choosePhoto(true)} style={[styles.capture, (busy || !seconds) && styles.dim]}>
            <CameraIcon size={24} color={colors.onInverse} /><Text style={styles.actionText}>{t('queue.takePhoto')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('queue.upload')} disabled={busy || !seconds}
            onPress={() => void choosePhoto(false)} style={[styles.capture, styles.captureSecondary, (busy || !seconds) && styles.dim]}>
            <ImagePlus size={24} color={colors.text} /><Text style={styles.secondaryText}>{t('queue.upload')}</Text>
          </Pressable>
        </View>}
    </> : waiting ? <>
      <View style={styles.timerRow}><View style={styles.flex}>
        <Text style={styles.queueTitle}>{entry.position === 1 ? t('queue.nextTitle') : t('queue.comingTitle')}</Text>
        <Text style={styles.muted}>{entry.position === 1 ? t('queue.nextSubtitle') : t('queue.comingSubtitle')}</Text>
      </View><Text style={styles.position}>#{entry.position ?? '-'}</Text></View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void queue.leave()} style={styles.leave}>
        <LogOut size={16} color={colors.onAccent} /><Text style={styles.small}>{t('queue.leave')}</Text>
      </Pressable>
    </> : entry ? <Text style={styles.muted}>{t('queue.updating')}</Text> : <>
      <Text style={styles.queueTitle}>{consumed ? t('queue.consumedTitle') : t('queue.newTitle')}</Text>
      <Text style={styles.muted}>{consumed ? t('queue.consumedSubtitle')
        : account?.kind === 'business' ? t('queue.businessSubtitle')
          : t('queue.newSubtitle')}</Text>
      {!consumed && <Button label={beforeLaunch ? t('queue.launchComing') : eligible ? t('queue.join') : t('queue.signInToJoin')}
        variant="dark" disabled={busy || !state || beforeLaunch}
        onPress={() => (eligible ? void queue.join() : onAccount())} />}
      {!consumed && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: rulesOpen }} onPress={() => setRulesOpen(!rulesOpen)} style={styles.rulesToggle}>
          <Text style={styles.small}>{t('queue.beforeJoin')}</Text><ChevronDown size={16} color={colors.onAccent} style={rulesOpen && styles.rotated} />
        </Pressable>
        {beforeLaunch ? <View style={styles.launchBlock}>
          <Text style={styles.launch}>{t('queue.launchAt', { date: formatLaunchDate(launchAt, i18n.language) })}</Text>
          <Text accessibilityLabel={t('queue.launchCountdownAccessibility')} style={styles.launchCountdown}>
            {formatLaunchCountdown(launchSeconds)}
          </Text>
          <Text style={styles.small}>{t('queue.countdownUnits')}</Text>
        </View>
          : <Text style={styles.small}>{t('queue.autoStart')}</Text>}
        {state?.waiting_count === 0 && <Text style={styles.small}>{t('queue.emptyQueue')}</Text>}
        {rulesOpen && <View style={styles.rules}>
          <Text style={styles.muted}>{t('queue.rule1')}</Text>
          <Text style={styles.muted}>{t('queue.rule2')}</Text>
          <Text style={styles.muted}>{t('queue.rule3')}</Text>
          <Text style={styles.muted}>{t('queue.rule4')}</Text>
        </View>}
      </>}
    </>}
  </View>;

  const latestMoment = <View>
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><View style={styles.liveDot} /><Text style={styles.eyebrowDark}>{t('live.latestMoment')}</Text></View>
      <View style={styles.inline}><Globe2 size={14} color={colors.textMuted} /><Text style={styles.smallDark}>{t('live.worldwide')}</Text></View>
    </View>
    {brandBroadcast ? <BrandMomentMedia key={brandBroadcast.id} broadcast={brandBroadcast} />
      : photo ? <View>
        <View style={styles.photoFrame}>
          <PhotoImage path={photo.storage_path} onPress={() => queue.openPhoto(photo)} />
          <Pressable accessibilityRole="button" accessibilityLabel={photo.has_liked ? t('engagement.likeGiven') : t('engagement.reactLive')}
            accessibilityState={{ disabled: busy || !canLike, selected: photo.has_liked }}
            disabled={busy || !canLike} onPress={() => void queue.like()}
            style={[styles.likeOverlay, photo.has_liked && styles.likeOverlayGiven]}>
            <Heart size={20} color={photo.has_liked ? colors.danger : colors.text} fill={photo.has_liked ? colors.danger : 'transparent'} />
          </Pressable>
        </View>
        <View style={styles.photoActions}>
          <View style={styles.inline}>
            <Pressable accessibilityRole="button" accessibilityLabel={photo.is_own ? t('live.yourPhoto') : photo.has_voted ? t('live.alreadyLiked') : t('live.likePhoto')}
              accessibilityState={{ disabled: busy || !canVote }} disabled={busy || !canVote} onPress={() => void queue.vote()} style={styles.iconAction}>
              <Aperture size={25} color={photo.has_voted ? colors.accent : colors.text} />
              <Text style={styles.count}>{photo.votes.toLocaleString()}</Text>
            </Pressable>
            <View style={styles.iconAction}><Eye size={23} color={colors.textMuted} /><Text style={styles.count}>{photo.views.toLocaleString()}</Text></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('live.openDetails')} onPress={() => queue.openPhoto(photo)} disabled={busy} style={styles.iconAction}>
            <ArrowUpRight size={25} color={colors.text} />
          </Pressable>
        </View>
        <View style={styles.sectionLabel}>
          <Text style={styles.photoByline}>{photo.is_own ? t('live.yourMoment') : t('live.onePersonOneShot')}</Text>
          <View style={styles.inline}><Clock3 size={13} color={colors.textMuted} /><Text style={styles.smallDark}>{remaining}</Text></View>
        </View>
        {!account?.eligible && <Pressable accessibilityRole="button" onPress={onAccount} style={styles.signInLink}><Text style={styles.link}>{t('live.signInToLike')}</Text><ArrowRight size={14} color={colors.accentPressed} /></Pressable>}
      </View>
      : <View style={styles.empty}>
        <View style={styles.emptyFrame}><CameraIcon size={38} strokeWidth={1.2} color={colors.onPop} /></View>
        {loading ? <ActivityIndicator color={colors.accent} /> : <>
          <Text style={styles.emptyTitle}>{t('live.emptyTitle')}</Text>
          <Text style={styles.emptyText}>{t('live.emptyText')}</Text>
        </>}
      </View>}
  </View>;

  return <View style={styles.content}>
    <View style={styles.statusRow}>
      <View style={styles.liveBadge}>
        <Text style={styles.liveBadgeText}>{t('semel.live.badge')}</Text>
      </View>
      <View style={styles.countdownPill}>
        <Clock3 size={15} color={colors.text} />
        <Text style={styles.countdownText}>{clockLabel}</Text>
      </View>
    </View>

    {active && queueCard}

    {latestMoment}

    {!active && queueCard}

    {pendingEntry && <View style={styles.pendingCard}>
      <Text style={styles.mutedDark}>{t('queue.retryPublishInfo')}</Text>
      <Button label={t('queue.retryPublish')} variant="orange" disabled={busy} onPress={() => void queue.retryPublish()} />
    </View>}
    {entry?.status === 'active' && !entry.is_ad && pendingEntry !== entry.id && <Button
      label={t('queue.recoverUpload')} variant="dark" disabled={busy} onPress={() => void queue.recoverUpload()} />}

    {notice && <View style={styles.notice}><Text style={styles.noticeText}>{notice}</Text></View>}
    {displayError && <View style={styles.errorBox}><Text style={styles.errorText}>{displayError}</Text></View>}

    <View style={styles.footer}><Clock3 size={14} color={colors.textSubtle} /><Text style={styles.smallDark}>{t('live.footer')}</Text></View>

    <Modal visible={cameraOpen} animationType="slide" onRequestClose={() => setCameraOpen(false)}>
      <View style={styles.cameraScreen}>
        <CameraView ref={cameraRef} style={styles.cameraPreview} facing="back" mode="picture"
          onCameraReady={() => setCameraReady(true)}
          onMountError={() => { setCameraOpen(false); setLocalError(t('errors.cameraUnavailable')); }} />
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
            onPress={() => void capturePhoto()} style={[styles.cameraShutter, (!cameraReady || busy) && styles.dim]}>
            {busy ? <ActivityIndicator color={colors.accent} /> : <Circle size={38} color="#FFFFFF" fill="#FFFFFF" />}
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  content: { gap: 16 },
  flex: { flex: 1, gap: 6 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  liveBadge: { backgroundColor: colors.lilac, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  liveBadgeText: { fontFamily: fonts.displayBold, fontSize: 14, color: colors.onPop, letterSpacing: 1 },
  countdownPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, shadowColor: colors.shadow, shadowOffset: { width: 3, height: 3 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  countdownText: { fontSize: 13, fontFamily: fonts.bodyBold, color: colors.text, fontVariant: ['tabular-nums'] },

  sectionLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  eyebrow: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.onAccent, letterSpacing: 1.2, textTransform: 'uppercase' },
  eyebrowDark: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.text, letterSpacing: 1.2, textTransform: 'uppercase' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  small: { color: colors.onAccent, fontSize: 12, lineHeight: 18, fontFamily: fonts.body },
  smallDark: { color: colors.textMuted, fontSize: 12, lineHeight: 18, fontFamily: fonts.body },
  muted: { color: colors.onAccent, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  mutedDark: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },

  queueCard: { backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.border, borderRadius: 22, padding: 20, gap: 12, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  queueTitle: { color: colors.onAccent, fontSize: 28, lineHeight: 32, fontFamily: fonts.display },
  activeHeader: { gap: 6 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  position: { fontSize: 44, fontFamily: fonts.displayBold, color: colors.onPop, backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 16, paddingVertical: 4, maxWidth: '45%', borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  captureActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  capture: { minWidth: 120, flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.inverse, borderRadius: 999, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  captureSecondary: { backgroundColor: colors.surface },
  actionText: { color: colors.onInverse, fontSize: 16, fontFamily: fonts.display, flexShrink: 1 },
  secondaryText: { color: colors.text, fontSize: 15, fontFamily: fonts.bodySemiBold },
  dim: { opacity: 0.45 },
  leave: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  rulesToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 6 },
  rotated: { transform: [{ rotate: '180deg' }] },
  rules: { gap: 10 },
  launch: { color: colors.onAccent, fontSize: 14, fontFamily: fonts.bodySemiBold },
  launchBlock: { gap: 3 },
  launchCountdown: { color: colors.onAccent, fontSize: 32, fontFamily: fonts.displayBold, fontVariant: ['tabular-nums'] },

  photoFrame: { position: 'relative' },
  photo: { width: '100%', aspectRatio: 1, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoError: { color: colors.textMuted, fontSize: 14, fontFamily: fonts.body, paddingVertical: 20, textAlign: 'center' },
  likeOverlay: { position: 'absolute', top: 12, right: 12, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  likeOverlayGiven: { backgroundColor: colors.accentSoft, borderColor: colors.danger },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60, marginTop: 12 },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, minWidth: 44, justifyContent: 'center' },
  count: { color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 14, fontVariant: ['tabular-nums'] },
  photoByline: { color: colors.text, fontSize: 16, fontFamily: fonts.display },
  signInLink: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44 },
  link: { color: colors.accentPressed, fontSize: 12, fontFamily: fonts.bodySemiBold },

  empty: { aspectRatio: 1.15, minHeight: 230, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: colors.lilac, borderRadius: 22, padding: 28, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 5, height: 5 }, elevation: 4 },
  emptyFrame: { width: 76, height: 88, borderRadius: 18, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-7deg' }], marginBottom: 10, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  emptyTitle: { fontSize: 24, fontFamily: fonts.display, textAlign: 'center', color: colors.onPop, lineHeight: 29 },
  emptyText: { fontSize: 13, textAlign: 'center', color: colors.onPop, fontFamily: fonts.body },

  pendingCard: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, borderRadius: 22, padding: 18, gap: 12, shadowColor: colors.shadow, shadowOffset: { width: 5, height: 5 }, shadowOpacity: 1, shadowRadius: 0, elevation: 0 },
  notice: { backgroundColor: colors.successSoft, borderWidth: 2, borderColor: colors.border, borderRadius: 16, padding: 14 },
  noticeText: { color: colors.text, fontSize: 13, lineHeight: 19, fontFamily: fonts.body },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 2, borderColor: colors.border, borderRadius: 16, padding: 14 },
  errorText: { color: colors.text, fontSize: 13, lineHeight: 19, fontFamily: fonts.body },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },

  cameraScreen: { flex: 1, backgroundColor: '#000000' },
  cameraPreview: { ...StyleSheet.absoluteFill },
  cameraOverlay: { flex: 1, justifyContent: 'space-between', padding: 20 },
  cameraTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cameraClose: { alignSelf: 'flex-end', width: 48, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 24 },
  cameraShutter: { width: 76, height: 76, alignSelf: 'center', borderRadius: 38, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.onAccent, marginBottom: 12 },
  cameraTimer: { color: '#FFFFFF', fontSize: 20, fontFamily: fonts.displayBold, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)' },
}));
