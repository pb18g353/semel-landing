import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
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
import CameraScreen from './CameraScreen';

export default function WaitingScreen() {
  const { t } = useTranslation();
  const [userId, setUserId] = useState<string | null>(null);
  const [myEntry, setMyEntry] = useState<Queue | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [timer, setTimer] = useState(0);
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

          queueSub = subscribeToQueue('waiting-queue-changes', () => {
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
    }, [userId]),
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
  }, [myEntry?.id, myEntry?.status, myEntry?.expires_at, userId]);

  async function refreshState(uid: string) {
    await refreshQueue();
    const entry = await getMyQueueEntry(uid);
    setMyEntry(entry);

    const slot = await getActiveSlot();
    setActiveSlot(slot);

    const len = await getQueueLength();
    setQueueLength(len);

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
      await leaveQueue();
      setMyEntry(null);
      setIsMyTurn(false);
    } catch (error) {
      console.error('Leave queue error:', error);
    }
  }

  // Kamera-Modus
  if (showCamera && activeSlot && userId) {
    return (
      <CameraScreen
        userId={userId}
        slot={activeSlot}
        onDone={handleCameraDone}
      />
    );
  }

  // Kein Queue-Eintrag
  if (!myEntry) {
    return (
      <View style={styles.container}>
        <Text style={styles.emptyIcon}>⏳</Text>
        <Text style={styles.emptyText}>{t('waiting.notInQueue')}</Text>
        <Text style={styles.hint}>{t('waiting.goToCurrent')}</Text>
      </View>
    );
  }

  // Warten oder dran
  return (
    <View style={styles.container}>
      {isMyTurn ? (
        <>
          <Animated.View style={[styles.turnBox, { transform: [{ scale: pulseAnim }] }]}>
            <Text style={styles.turnIcon}>🎉</Text>
            <Text style={styles.turnText}>{t('waiting.yourTurn')}</Text>
          </Animated.View>
          <TouchableOpacity style={styles.goButton} onPress={handleActivate}>
            <Text style={styles.goButtonText}>{t('waiting.openCamera')}</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View style={styles.positionCircle}>
            <Text style={styles.positionHash}>#</Text>
            <Text style={styles.positionNumber}>{myEntry.position}</Text>
          </View>
          <Text style={styles.waitingText}>{t('waiting.yourPosition')}</Text>
          <Text style={styles.queueInfo}>
            {t('waiting.personWaiting', { count: queueLength })}
          </Text>
        </>
      )}

      {!isMyTurn && (
        <TouchableOpacity style={styles.leaveButton} onPress={handleLeave}>
          <Text style={styles.leaveButtonText}>{t('waiting.leaveQueue')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1, backgroundColor: '#000',
    alignItems: 'center', justifyContent: 'center', padding: 20,
  },
  emptyIcon: { fontSize: 50, marginBottom: 16 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  hint: { color: '#888', fontSize: 14, marginTop: 8 },
  positionCircle: {
    width: 140, height: 140, borderRadius: 70,
    borderWidth: 3, borderColor: '#FF3B30',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 20,
  },
  positionHash: { color: '#888', fontSize: 20 },
  positionNumber: { color: '#FF3B30', fontSize: 52, fontWeight: 'bold' },
  waitingText: { color: '#fff', fontSize: 16, marginTop: 8 },
  queueInfo: { color: '#888', fontSize: 14, marginTop: 4 },
  leaveButton: {
    marginTop: 40, paddingVertical: 12, paddingHorizontal: 30,
    borderRadius: 8, borderWidth: 1, borderColor: '#444',
  },
  leaveButtonText: { color: '#888', fontSize: 14 },
  turnBox: { alignItems: 'center', marginBottom: 30 },
  turnIcon: { fontSize: 60, marginBottom: 12 },
  turnText: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  goButton: {
    backgroundColor: '#FF3B30', borderRadius: 12,
    paddingVertical: 18, paddingHorizontal: 40,
  },
  goButtonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  activeIcon: { fontSize: 60, marginBottom: 16 },
  activeText: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  timerText: { color: '#FF3B30', fontSize: 64, fontWeight: 'bold', marginTop: 16 },
});
