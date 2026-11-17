import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Aperture, ArrowRight, ArrowUpRight, Camera, ChevronDown, Clock3, Eye, Globe2, Heart, ImagePlus, LogOut, Users } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type { OneShotBrandBroadcast, OneShotPhoto, OneShotState } from '../lib/oneShot';
import { canJoinOneShot } from '../lib/oneShot';
import { oneShotFonts as fonts, themedStyles, type ThemeColors } from '../theme';
import { useTheme } from '../ThemeContext';
import CountdownRing from './CountdownRing';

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

type Props = {
  state: OneShotState | null;
  brandBroadcast: OneShotBrandBroadcast | null;
  brandMedia: React.ReactNode;
  photo: OneShotPhoto | null;
  image: React.ReactNode;
  loading: boolean;
  photoError: boolean;
  busy: boolean;
  seconds: number;
  visibleSeconds: number;
  launchSeconds: number;
  launchAt: string | null;
  onJoin: () => void;
  onLeave: () => void;
  onAccount: () => void;
  onCamera: () => void;
  onUpload: () => void;
  onOpen: () => void;
  onVote: () => void;
  onLike: () => void;
};

export default function LiveMoment(props: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [rulesOpen, setRulesOpen] = useState(false);
  const { state, photo, busy, seconds } = props;
  const entry = state?.entry;
  const account = state?.account;
  const active = entry?.status === 'active';
  const preparedBrandTurn = active && props.brandBroadcast?.entry_id === entry?.id;
  const waiting = entry?.status === 'waiting';
  const consumed = account?.kind === 'private' && account.consumed;
  const eligible = canJoinOneShot(account ?? null);
  const canVote = !!account?.eligible && !!photo && !photo.is_own && !photo.has_voted && props.visibleSeconds > 0;
  const canLike = !!account?.eligible && !!photo && !photo.is_own && !photo.has_liked;
  const beforeLaunch = props.launchSeconds > 0;
  const remaining = props.visibleSeconds >= 3600
    ? t('live.hoursLeft', { count: Math.ceil(props.visibleSeconds / 3600) })
    : t('live.minutesLeft', { count: Math.ceil(props.visibleSeconds / 60) });

  const queue = <View style={styles.queue}>
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><Users size={16} color={colors.textMuted} /><Text style={styles.eyebrow}>{t('queue.yourTurn')}</Text></View>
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
            onPress={props.onCamera} style={[styles.capture, (busy || !seconds) && styles.dim]}>
            <Camera size={24} color={colors.onAccent} /><Text style={styles.actionText}>{t('queue.takePhoto')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('queue.upload')} disabled={busy || !seconds}
            onPress={props.onUpload} style={[styles.capture, styles.secondary, (busy || !seconds) && styles.dim]}>
            <ImagePlus size={24} color={colors.text} /><Text style={styles.secondaryText}>{t('queue.upload')}</Text>
          </Pressable>
        </View>}
    </> : waiting ? <>
      <View style={styles.timerRow}><View style={styles.flex}>
        <Text style={styles.queueTitle}>{entry.position === 1 ? t('queue.nextTitle') : t('queue.comingTitle')}</Text>
        <Text style={styles.muted}>{entry.position === 1 ? t('queue.nextSubtitle') : t('queue.comingSubtitle')}</Text>
      </View><Text style={styles.position}>#{entry.position ?? '-'}</Text></View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={props.onLeave} style={styles.leave}>
        <LogOut size={16} color={colors.textMuted} /><Text style={styles.small}>{t('queue.leave')}</Text>
      </Pressable>
    </> : entry ? <Text style={styles.muted}>{t('queue.updating')}</Text> : <>
      <Text style={styles.queueTitle}>{consumed ? t('queue.consumedTitle') : t('queue.newTitle')}</Text>
      <Text style={styles.muted}>{consumed ? t('queue.consumedSubtitle')
        : account?.kind === 'business' ? t('queue.businessSubtitle')
          : t('queue.newSubtitle')}</Text>
      {!consumed && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !state || beforeLaunch }}
        disabled={busy || !state || beforeLaunch} onPress={eligible ? props.onJoin : props.onAccount}
        style={({ pressed }) => [styles.action, (busy || !state || pressed) && styles.dim]}>
        <Text style={styles.actionInverseText}>{beforeLaunch ? t('queue.launchComing') : eligible ? t('queue.join') : t('queue.signInToJoin')}</Text><ArrowRight size={18} color={colors.onInverse} />
      </Pressable>}
      {!consumed && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: rulesOpen }} onPress={() => setRulesOpen(!rulesOpen)} style={styles.rulesToggle}>
          <Text style={styles.small}>{t('queue.beforeJoin')}</Text><ChevronDown size={16} color={colors.textMuted} style={rulesOpen && styles.rotated} />
        </Pressable>
        {beforeLaunch ? <View style={styles.launchBlock}>
          <Text style={styles.launch}>{t('queue.launchAt', { date: formatLaunchDate(props.launchAt, i18n.language) })}</Text>
          <Text accessibilityLabel={t('queue.launchCountdownAccessibility')} style={styles.launchCountdown}>
            {formatLaunchCountdown(props.launchSeconds)}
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

  return <View style={styles.content}>
    {active && queue}
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><View style={styles.liveDot} /><Text style={styles.eyebrow}>{t('live.latestMoment')}</Text></View>
      <View style={styles.inline}><Globe2 size={14} color={colors.textMuted} /><Text style={styles.small}>{t('live.worldwide')}</Text></View>
    </View>
    {props.brandBroadcast ? props.brandMedia : photo ? <View>
      <View style={styles.photoFrame}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('live.openLatest')} disabled={busy} onPress={props.onOpen}>
          {props.image}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={photo.has_liked ? t('engagement.likeGiven') : t('engagement.reactLive')}
          accessibilityState={{ disabled: busy || !canLike, selected: photo.has_liked }}
          disabled={busy || !canLike} onPress={props.onLike}
          style={[styles.likeOverlay, photo.has_liked && styles.likeOverlayGiven]}>
          <Heart size={20} color={photo.has_liked ? colors.danger : colors.text} fill={photo.has_liked ? colors.danger : 'transparent'} />
        </Pressable>
      </View>
      <View style={styles.photoActions}>
        <View style={styles.inline}>
          <Pressable accessibilityRole="button" accessibilityLabel={photo.is_own ? t('live.yourPhoto') : photo.has_voted ? t('live.alreadyLiked') : t('live.likePhoto')}
            accessibilityState={{ disabled: busy || !canVote }} disabled={busy || !canVote} onPress={props.onVote} style={styles.iconAction}>
            <Aperture size={25} color={photo.has_voted ? colors.accent : colors.text} />
            <Text style={styles.count}>{photo.votes.toLocaleString()}</Text>
          </Pressable>
          <View style={styles.iconAction}><Eye size={23} color={colors.textMuted} /><Text style={styles.count}>{photo.views.toLocaleString()}</Text></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('live.openDetails')} onPress={props.onOpen} disabled={busy} style={styles.iconAction}>
          <ArrowUpRight size={25} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.sectionLabel}>
        <Text style={styles.photoByline}>{photo.is_own ? t('live.yourMoment') : t('live.onePersonOneShot')}</Text>
        <View style={styles.inline}><Clock3 size={13} color={colors.textMuted} /><Text style={styles.small}>{remaining}</Text></View>
      </View>
      {!account?.eligible && <Pressable accessibilityRole="button" onPress={props.onAccount} style={styles.signInLink}><Text style={styles.link}>{t('live.signInToLike')}</Text><ArrowRight size={14} color={colors.accentPressed} /></Pressable>}
    </View> : <View style={styles.empty}>
      <View style={styles.emptyFrame}><Camera size={38} strokeWidth={1.2} color={colors.textMuted} /></View>
      {props.loading ? <ActivityIndicator color={colors.accent} /> : <>
        <Text style={styles.emptyTitle}>{props.photoError ? t('live.errorTitle') : t('live.emptyTitle')}</Text>
        <Text style={styles.emptyText}>{props.photoError ? t('live.errorText') : t('live.emptyText')}</Text>
      </>}
    </View>}
    {!active && queue}
    <View style={styles.footer}><Clock3 size={14} color={colors.textSubtle} /><Text style={styles.small}>{t('live.footer')}</Text></View>
  </View>;
}

const getStyles = themedStyles((colors: ThemeColors) => StyleSheet.create({
  content: { gap: 16 },
  flex: { flex: 1, gap: 6 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  eyebrow: { fontSize: 11, fontFamily: fonts.bodyBold, color: colors.text, letterSpacing: 1.2, textTransform: 'uppercase' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 18, fontFamily: fonts.body },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  queue: { padding: 20, gap: 12, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, elevation: 3, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 } },
  queueTitle: { color: colors.text, fontSize: 28, lineHeight: 32, fontFamily: fonts.display },
  activeHeader: { gap: 6 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  position: { fontSize: 44, fontFamily: fonts.displayBold, color: colors.onPop, backgroundColor: colors.lime, borderRadius: 999, overflow: 'hidden', paddingHorizontal: 16, paddingVertical: 4, maxWidth: '45%', borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  captureActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  capture: { minWidth: 120, flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.accent, borderRadius: 999, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  action: { backgroundColor: colors.inverse, minHeight: 54, borderRadius: 999, paddingVertical: 14, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  actionText: { color: colors.onAccent, fontSize: 16, fontFamily: fonts.display, flexShrink: 1 },
  actionInverseText: { color: colors.onInverse, fontSize: 16, fontFamily: fonts.display, flexShrink: 1 },
  secondary: { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 4, height: 4 }, elevation: 3 },
  secondaryText: { color: colors.text, fontSize: 15, fontFamily: fonts.bodySemiBold },
  dim: { opacity: 0.45 },
  leave: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  rulesToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 6 },
  rotated: { transform: [{ rotate: '180deg' }] },
  rules: { gap: 10 },
  photoFrame: { position: 'relative' },
  likeOverlay: { position: 'absolute', top: 12, right: 12, width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  likeOverlayGiven: { backgroundColor: colors.accentSoft, borderColor: colors.danger },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60 },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, minWidth: 44, justifyContent: 'center' },
  count: { color: colors.text, fontFamily: fonts.bodySemiBold, fontSize: 14, fontVariant: ['tabular-nums'] },
  photoByline: { color: colors.text, fontSize: 16, fontFamily: fonts.display },
  signInLink: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44 },
  link: { color: colors.accentPressed, fontSize: 12, fontFamily: fonts.bodySemiBold },
  launch: { color: colors.accentPressed, fontSize: 14, fontFamily: fonts.bodySemiBold },
  launchBlock: { gap: 3 },
  launchCountdown: { color: colors.text, fontSize: 32, fontFamily: fonts.displayBold, fontVariant: ['tabular-nums'] },
  empty: { aspectRatio: 1.15, minHeight: 230, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: colors.lilac, borderRadius: 24, padding: 28, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 5, height: 5 }, elevation: 4 },
  emptyFrame: { width: 76, height: 88, borderRadius: 18, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-7deg' }], marginBottom: 10, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.border, shadowColor: colors.shadow, shadowOpacity: 1, shadowRadius: 0, shadowOffset: { width: 3, height: 3 }, elevation: 3 },
  emptyTitle: { fontSize: 24, fontFamily: fonts.display, textAlign: 'center', color: colors.onPop, lineHeight: 29 },
  emptyText: { fontSize: 13, textAlign: 'center', color: colors.onPop, fontFamily: fonts.body },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
}));
