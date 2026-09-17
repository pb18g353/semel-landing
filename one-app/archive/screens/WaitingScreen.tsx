import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Camera, Clock3, UsersRound, X } from 'lucide-react-native';
import ActionButton from '../components/ActionButton';
import EmptyState from '../components/EmptyState';
import SponsorCampaignBanner from '../components/SponsorCampaignBanner';
import { supabase } from '../lib/supabase';
import {
  ensureAuth,
  getMyQueueEntry,
  getActiveSlot,
  getQueueLength,
  leaveQueue,
  activateSlot,
  refreshQueue,
  subscribeToQueue,
  withJwtClockSkewRetry,
} from '../lib/queue';
import { Queue, Slot } from '../types';
import { SponsorCampaign } from '../types';
import { getActiveSponsorCampaign } from '../lib/sponsors';
import { colors, radii, spacing, type } from '../theme';
import CameraScreen from './CameraScreen';
import { useRegion } from '../regions';

export default function WaitingScreen() {
  const { t } = useTranslation();
  const { region } = useRegion();
  const [userId, setUserId] = useState<string | null>(null);
  const [myEntry, setMyEntry] = useState<Queue | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [timer, setTimer] = useState(0);
  const [sponsorCampaign, setSponsorCampaign] = useState<SponsorCampaign | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let mounted = true;

    async function start() {
      try {
        const uid = await ensureAuth();
        if (!uid || !mounted) return;

        setUserId(uid);
          await withJwtClockSkewRetry(() => refreshState(uid));
      } catch (error) {
        console.error('Waiting screen init error:', error);
      }
    }

    void start();
    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let queueSub: ReturnType<typeof subscribeToQueue> | null = null;

      async function focus() {
        try {
          const uid = userId ?? await ensureAuth();
          if (!uid || !active) return;

          if (!userId) setUserId(uid);
          await withJwtClockSkewRetry(() => refreshState(uid));
          if (!active) return;

          queueSub = subscribeToQueue('waiting-queue-changes', region, () => {
            void withJwtClockSkewRetry(() => refreshState(uid))
              .catch((error) => console.error('Queue refresh error:', error));
          });
        } catch (error) {
          console.error('Focus refresh error:', error);
        }
      }

      void focus();

      return () => {
        active = false;
        if (queueSub) void supabase.removeChannel(queueSub);
      };
    }, [userId, region]),
  );

  // Pulse animation wenn man dran ist
  useEffect(() => {
    if (isMyTurn) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.1, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    }
  }, [isMyTurn]);

  // Timer für aktiven Slot
  useEffect(() => {
    if (!activeSlot || activeSlot.user_id !== userId) return;
    const started = new Date(activeSlot.started_at).getTime();
    const total = activeSlot.timer_secs;

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      const remaining = Math.max(0, total - elapsed);
      setTimer(remaining);
      if (remaining <= 0) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSlot, userId]);

  useEffect(() => {
    if (!userId || myEntry?.status !== 'notified' || !myEntry.expires_at) return;

    const delay = Math.max(0, new Date(myEntry.expires_at).getTime() - Date.now()) + 100;
    const timeout = setTimeout(() => {
      void refreshState(userId).catch((error) => console.error('Queue expiry refresh error:', error));
    }, delay);

    return () => clearTimeout(timeout);
  }, [myEntry?.id, myEntry?.status, myEntry?.expires_at, userId, region]);

  async function refreshState(uid: string) {
    await refreshQueue(region);
    const entry = await getMyQueueEntry(uid, region);
    setMyEntry(entry);

    const slot = await getActiveSlot(region);
    setActiveSlot(slot);

    const len = await getQueueLength(region);
    setQueueLength(len);
    setSponsorCampaign(await getActiveSponsorCampaign(region));

    // Bin ich dran? (notified oder kein aktiver Slot und ich bin #1)
    if (entry?.status === 'notified') {
      setIsMyTurn(true);
    } else if (!slot && entry?.position === 1) {
      setIsMyTurn(true);
    } else {
      setIsMyTurn(false);
    }
  }

  async function handleActivate() {
    if (!userId || !myEntry) return;
    try {
      const slot = await activateSlot(myEntry.id);
      if (slot) {
        setActiveSlot(slot);
        setIsMyTurn(false);
        setShowCamera(true);
      }
    } catch (error) {
      console.error('Activate slot error:', error);
      await refreshState(userId);
    }
  }

  function handleCameraDone() {
    setShowCamera(false);
    setActiveSlot(null);
    setMyEntry(null);
  }

  async function handleLeave() {
    if (!userId) return;
    try {
      await leaveQueue(region);
      setMyEntry(null);
      setIsMyTurn(false);
    } catch (error) {
      console.error('Leave queue error:', error);
    }
  }

  if (showCamera && activeSlot && userId) {
    return (
      <CameraScreen
        userId={userId}
        slot={activeSlot}
        sponsorCampaign={sponsorCampaign}
        onDone={handleCameraDone}
      />
    );
  }

  if (!myEntry) {
    return (
      <View style={styles.container}>
        <EmptyState
          icon={Clock3}
          title={t('waiting.notInQueue')}
          description={t('waiting.goToCurrent')}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {sponsorCampaign && (
        <View style={styles.sponsorBanner}>
          <SponsorCampaignBanner campaign={sponsorCampaign} compact />
        </View>
      )}
      {isMyTurn ? (
        <View style={styles.turnContent}>
          <Animated.View style={[styles.turnBox, { transform: [{ scale: pulseAnim }] }]}>
            <View style={styles.turnIconBox}>
              <Camera color={colors.accent} size={36} strokeWidth={1.8} />
            </View>
            <Text style={styles.turnText}>{t('waiting.yourTurn')}</Text>
            <Text style={styles.turnHint}>{t('waiting.openCameraHint')}</Text>
          </Animated.View>
          <ActionButton
            label={t('waiting.openCamera')}
            onPress={handleActivate}
            icon={<Camera color={colors.background} size={20} strokeWidth={2.5} />}
          />
        </View>
      ) : (
        <View style={styles.waitingContent}>
          <View style={styles.positionPanel}>
            <Text style={styles.positionEyebrow}>{t('waiting.yourPosition')}</Text>
            <Text style={styles.positionNumber}>#{myEntry.position}</Text>
            <View style={styles.queueInfoRow}>
              <UsersRound color={colors.info} size={17} />
              <Text style={styles.queueInfo}>
                {t('waiting.personWaiting', { count: queueLength })}
              </Text>
            </View>
          </View>
        </View>
      )}

      {!isMyTurn && (
        <View style={styles.leaveAction}>
          <ActionButton
            label={t('waiting.leaveQueue')}
            onPress={handleLeave}
            variant="secondary"
            icon={<X color={colors.textMuted} size={18} />}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  sponsorBanner: {
    position: 'absolute',
    top: spacing.xl,
    left: spacing.xl,
    right: spacing.xl,
    borderWidth: 2,
    borderColor: colors.sponsor,
  },
  waitingContent: { width: '100%', maxWidth: 360 },
  positionPanel: {
    minHeight: 238,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  positionEyebrow: {
    color: colors.textMuted,
    fontSize: type.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  positionNumber: { color: colors.accent, fontSize: type.display, fontWeight: '900', marginTop: spacing.sm },
  queueInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.md,
    minHeight: 34,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.info,
    backgroundColor: colors.infoSoft,
  },
  queueInfo: { color: colors.info, fontSize: type.body, fontWeight: '600' },
  leaveAction: { width: '100%', maxWidth: 360, marginTop: spacing.xxl },
  turnContent: { width: '100%', maxWidth: 360 },
  turnBox: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  turnIconBox: {
    width: 72,
    height: 72,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 2,
    borderColor: colors.accent,
    marginBottom: spacing.xl,
  },
  turnText: { color: colors.text, fontSize: type.title, fontWeight: '900' },
  turnHint: { color: colors.textMuted, fontSize: type.body, textAlign: 'center', marginTop: spacing.sm },
});
