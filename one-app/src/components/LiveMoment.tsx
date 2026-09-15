import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, ArrowUpRight, Camera, ChevronDown, Clock3, Eye, Globe2, Heart, ImagePlus, LogOut, Users } from 'lucide-react-native';
import type { OneShotPhoto, OneShotState } from '../lib/oneShot';
import { canJoinOneShot } from '../lib/oneShot';
import { oneShotColors as colors } from '../theme';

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

function formatLaunchDate(value: string | null): string {
  if (!value) return '--.--.----';
  const date = new Date(value);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
  return `${pad(date.getDate())} ${month} ${date.getFullYear()}`;
}

type Props = {
  state: OneShotState | null;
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
};

export default function LiveMoment(props: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const { state, photo, busy, seconds } = props;
  const entry = state?.entry;
  const account = state?.account;
  const active = entry?.status === 'active';
  const waiting = entry?.status === 'waiting';
  const consumed = account?.kind === 'private' && account.consumed;
  const eligible = canJoinOneShot(account ?? null);
  const canVote = !!account?.eligible && !!photo && !photo.is_own && !photo.has_voted && props.visibleSeconds > 0;
  const beforeLaunch = props.launchSeconds > 0;
  const remaining = props.visibleSeconds >= 3600
    ? `${Math.ceil(props.visibleSeconds / 3600)}h left`
    : `${Math.ceil(props.visibleSeconds / 60)}m left`;

  const queue = <View style={styles.queue}>
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><Users size={16} color={colors.textMuted} /><Text style={styles.eyebrow}>YOUR TURN</Text></View>
      <Text style={styles.small}>{state ? `${state.waiting_count.toLocaleString()} waiting` : 'Connecting...'}</Text>
    </View>
    {active ? <>
      <View style={styles.timerRow}>
        <View style={styles.flex}><Text style={styles.queueTitle}>{seconds > 0 ? 'Make it yours.' : 'Time is up.'}</Text>
          <Text style={styles.muted}>{seconds > 0 ? 'Capture or choose. Publish before zero.' : 'Checking your final result...'}</Text></View>
        <Text accessibilityLabel={`${seconds} seconds remaining`} style={[styles.timer, seconds <= 10 && styles.urgent]}>{String(seconds).padStart(2, '0')}<Text style={styles.timerUnit}>s</Text></Text>
      </View>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 60, now: Math.min(seconds, 60) }} style={styles.track}>
        <View style={[styles.progress, { width: `${Math.min(100, Math.max(0, seconds / 60 * 100))}%` }, seconds <= 10 && styles.urgentTrack]} />
      </View>
      <View style={styles.captureActions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Take photo and publish" disabled={busy || !seconds}
          onPress={props.onCamera} style={[styles.capture, (busy || !seconds) && styles.dim]}>
          <Camera size={24} color="#FFFFFF" /><Text style={styles.actionText}>Take photo</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Choose photo and publish" disabled={busy || !seconds}
          onPress={props.onUpload} style={[styles.capture, styles.secondary, (busy || !seconds) && styles.dim]}>
          <ImagePlus size={24} color={colors.text} /><Text style={styles.secondaryText}>Upload</Text>
        </Pressable>
      </View>
    </> : waiting ? <>
      <View style={styles.timerRow}><View style={styles.flex}>
        <Text style={styles.queueTitle}>{entry.position === 1 ? "You're next." : 'Your moment is coming.'}</Text>
        <Text style={styles.muted}>{entry.position === 1 ? 'Stay ready. Your 60 seconds can start any moment.' : 'We will notify you when you are next.'}</Text>
      </View><Text style={styles.position}>#{entry.position ?? '-'}</Text></View>
      <Pressable accessibilityRole="button" disabled={busy} onPress={props.onLeave} style={styles.leave}>
        <LogOut size={16} color={colors.textMuted} /><Text style={styles.small}>Leave queue</Text>
      </Pressable>
    </> : entry ? <Text style={styles.muted}>Your queue status is updating. Pull down to refresh.</Text> : <>
      <Text style={styles.queueTitle}>{consumed ? 'You had your moment.' : 'One chance. All yours.'}</Text>
      <Text style={styles.muted}>{consumed ? 'Your shot lives on in your personal history.'
        : account?.kind === 'business' ? 'Your next moment starts in the worldwide queue.'
          : 'One lifetime shot. 60 seconds to publish.'}</Text>
      {!consumed && <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy || !state || beforeLaunch }}
        disabled={busy || !state || beforeLaunch} onPress={eligible ? props.onJoin : props.onAccount}
        style={({ pressed }) => [styles.action, (busy || !state || pressed) && styles.dim]}>
        <Text style={styles.actionText}>{beforeLaunch ? 'Launch is coming' : eligible ? 'Join the queue' : 'Sign in to join'}</Text><ArrowRight size={18} color="#FFFFFF" />
      </Pressable>}
      {!consumed && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: rulesOpen }} onPress={() => setRulesOpen(!rulesOpen)} style={styles.rulesToggle}>
          <Text style={styles.small}>Before you join</Text><ChevronDown size={16} color={colors.textMuted} style={rulesOpen && styles.rotated} />
        </Pressable>
        {beforeLaunch ? <View style={styles.launchBlock}>
          <Text style={styles.launch}>Launch {formatLaunchDate(props.launchAt)} / 00:01:00</Text>
          <Text accessibilityLabel="Time until launch in days, hours, minutes and seconds" style={styles.launchCountdown}>
            {formatLaunchCountdown(props.launchSeconds)}
          </Text>
          <Text style={styles.small}>Days : Hours : Minutes : Seconds</Text>
        </View>
          : <Text style={styles.small}>Your turn starts automatically. Missing it ends this turn; you can rejoin at the back.</Text>}
        {state?.waiting_count === 0 && <Text style={styles.small}>An empty queue can start your shot immediately.</Text>}
        {rulesOpen && <View style={styles.rules}>
          <Text style={styles.muted}>If the queue is empty, joining starts your 60 seconds immediately. Preparation, upload and publication must finish before zero.</Text>
          <Text style={styles.muted}>Your turn starts when the previous shot ends. A heads-up is not a guaranteed preparation minute. A late or missing push does not pause your timer.</Text>
          <Text style={styles.muted}>If you miss your 60-second slot, this turn expires and the queue moves on. You may join again at the back; your lifetime participation claim is not consumed by a miss.</Text>
          <Text style={styles.muted}>You can leave while waiting without using your shot. Approved companies may participate again.</Text>
        </View>}
      </>}
    </>}
  </View>;

  return <View style={styles.content}>
    {active && queue}
    <View style={styles.sectionLabel}>
      <View style={styles.inline}><View style={styles.liveDot} /><Text style={styles.eyebrow}>THE LATEST MOMENT</Text></View>
      <View style={styles.inline}><Globe2 size={14} color={colors.textMuted} /><Text style={styles.small}>Worldwide</Text></View>
    </View>
    {photo ? <View>
      <Pressable accessibilityRole="button" accessibilityLabel="Open latest photo details" disabled={busy} onPress={props.onOpen}>
        {props.image}
      </Pressable>
      <View style={styles.photoActions}>
        <View style={styles.inline}>
          <Pressable accessibilityRole="button" accessibilityLabel={photo.is_own ? 'Your photo' : photo.has_voted ? 'Already liked' : 'Like photo'}
            accessibilityState={{ disabled: busy || !canVote }} disabled={busy || !canVote} onPress={props.onVote} style={styles.iconAction}>
            <Heart size={25} color={photo.has_voted ? '#E04466' : colors.text} fill={photo.has_voted ? '#E04466' : 'none'} />
            <Text style={styles.count}>{photo.votes.toLocaleString()}</Text>
          </Pressable>
          <View style={styles.iconAction}><Eye size={23} color={colors.textMuted} /><Text style={styles.count}>{photo.views.toLocaleString()}</Text></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open photo details" onPress={props.onOpen} disabled={busy} style={styles.iconAction}>
          <ArrowUpRight size={25} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.sectionLabel}>
        <Text style={styles.photoByline}>{photo.is_own ? 'Your moment' : 'One person. One shot.'}</Text>
        <View style={styles.inline}><Clock3 size={13} color={colors.textMuted} /><Text style={styles.small}>{remaining}</Text></View>
      </View>
      {!account?.eligible && <Pressable accessibilityRole="button" onPress={props.onAccount} style={styles.signInLink}><Text style={styles.link}>Sign in to like</Text><ArrowRight size={14} color={colors.accent} /></Pressable>}
    </View> : <View style={styles.empty}>
      <View style={styles.emptyFrame}><Camera size={38} strokeWidth={1.2} color={colors.textMuted} /></View>
      {props.loading ? <ActivityIndicator color={colors.accent} /> : <>
        <Text style={styles.emptyTitle}>{props.photoError ? 'A little out of focus.' : 'The next moment is unwritten.'}</Text>
        <Text style={styles.emptyText}>{props.photoError ? 'Pull down to reconnect.' : 'No public shot right now.'}</Text>
      </>}
    </View>}
    {!active && queue}
    <View style={styles.footer}><Clock3 size={14} color={colors.textSubtle} /><Text style={styles.small}>Visible to everyone for 24 hours. Yours to remember.</Text></View>
  </View>;
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  flex: { flex: 1, gap: 6 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionLabel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  eyebrow: { fontSize: 11, fontWeight: '700', color: colors.text, letterSpacing: 0 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.live },
  small: { color: colors.textMuted, fontSize: 12, lineHeight: 18, fontFamily: 'DMSans_400Regular' },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 21, fontFamily: 'DMSans_400Regular' },
  queue: { paddingVertical: 22, gap: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  queueTitle: { color: colors.text, fontSize: 24, lineHeight: 30, fontFamily: 'DMSans_700Bold', letterSpacing: 0 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  timer: { color: colors.accent, fontSize: 60, fontFamily: 'DMSans_700Bold', fontVariant: ['tabular-nums'], minWidth: 104, textAlign: 'right' },
  timerUnit: { fontSize: 20, color: colors.textMuted },
  position: { fontSize: 36, fontWeight: '700', color: colors.accent, maxWidth: '45%' },
  track: { height: 4, backgroundColor: colors.accentSoft, overflow: 'hidden' },
  progress: { height: 4, backgroundColor: colors.accent },
  urgent: { color: '#C9324E' },
  urgentTrack: { backgroundColor: '#C9324E' },
  captureActions: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  capture: { minWidth: 120, flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.accent, borderRadius: 8 },
  action: { backgroundColor: colors.accent, minHeight: 50, borderRadius: 8, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  actionText: { color: '#FFFFFF', fontSize: 15, fontFamily: 'DMSans_700Bold', flexShrink: 1 },
  secondary: { backgroundColor: colors.surface },
  secondaryText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  dim: { opacity: 0.45 },
  leave: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  rulesToggle: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, gap: 6 },
  rotated: { transform: [{ rotate: '180deg' }] },
  rules: { gap: 10 },
  photoActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 60 },
  iconAction: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, minWidth: 44, justifyContent: 'center' },
  count: { color: colors.text, fontWeight: '600', fontSize: 14, fontVariant: ['tabular-nums'] },
  photoByline: { color: colors.text, fontSize: 14, fontWeight: '600' },
  signInLink: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 32 },
  link: { color: colors.accent, fontSize: 12, fontWeight: '600' },
  launch: { color: colors.accent, fontSize: 14, fontFamily: 'DMSans_600SemiBold' },
  launchBlock: { gap: 3 },
  launchCountdown: { color: colors.text, fontSize: 28, fontFamily: 'DMSans_700Bold', fontVariant: ['tabular-nums'], letterSpacing: 1 },
  empty: { aspectRatio: 1.15, minHeight: 230, justifyContent: 'center', alignItems: 'center', gap: 12, backgroundColor: colors.surface, padding: 28 },
  emptyFrame: { borderWidth: 1, borderColor: colors.border, width: 76, height: 88, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-7deg' }], marginBottom: 10, backgroundColor: colors.background },
  emptyTitle: { fontSize: 20, fontFamily: 'DMSans_600SemiBold', textAlign: 'center', color: colors.text, lineHeight: 27 },
  emptyText: { fontSize: 13, textAlign: 'center', color: colors.textMuted },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
});