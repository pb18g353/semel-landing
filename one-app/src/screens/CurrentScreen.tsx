import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { Photo, Slot } from '../types';
import {
  ensureAuth,
  ensureUser,
  getActiveSlot,
  getQueueLength,
  getMyQueueEntry,
  joinQueue,
  subscribeToQueue,
} from '../lib/queue';
import { requestLocationPermission } from '../lib/photo';
import { registerForPushNotifications } from '../lib/notifications';

export default function CurrentScreen() {
  const { t } = useTranslation();
  const [currentPhoto, setCurrentPhoto] = useState<Photo | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [myPosition, setMyPosition] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    init();
  }, []);

  async function init() {
    let uid: string | null = null;
    try {
      // Auth
      uid = await ensureAuth();
      if (uid) {
        setUserId(uid);
        await ensureUser(uid);
      }

      // Location Permission frühzeitig anfordern
      try { await requestLocationPermission(); } catch (e) { console.warn('Location permission error:', e); }

      // Push Notifications registrieren
      try { if (uid) await registerForPushNotifications(uid); } catch (e) { console.warn('Push registration error:', e); }

      await refreshState(uid);
    } catch (e) {
      console.error('Init error:', e);
    } finally {
      setLoading(false);
    }

    // Realtime
    const sub = subscribeToQueue(() => refreshState(uid));
    const photoSub = supabase
      .channel('photos-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' },
        () => loadCurrentPhoto()
      )
      .subscribe();

    return () => {
      sub.unsubscribe();
      photoSub.unsubscribe();
    };
  }

  async function refreshState(uid: string | null) {
    await loadCurrentPhoto();
    const slot = await getActiveSlot();
    setActiveSlot(slot);
    const len = await getQueueLength();
    setQueueLength(len);

    if (uid) {
      const entry = await getMyQueueEntry(uid);
      setMyPosition(entry?.position ?? null);
    }
  }

  async function loadCurrentPhoto() {
    const { data } = await supabase
      .from('photos')
      .select('*, users(username)')
      .order('taken_at', { ascending: false })
      .limit(1)
      .single();

    setCurrentPhoto(data);
  }

  async function handleJoinQueue() {
    if (!userId) return;
    setJoining(true);
    const entry = await joinQueue(userId);
    if (entry) setMyPosition(entry.position);
    setJoining(false);
  }

  if (loading) return <ActivityIndicator style={styles.loader} color="#FF3B30" />;

  return (
    <View style={styles.container}>
      {/* Aktuelles Foto */}
      {currentPhoto ? (
        <View style={styles.photoContainer}>
          <Image source={{ uri: currentPhoto.storage_url }} style={styles.photo} />
          <View style={styles.overlay}>
            <Text style={styles.username}>@{currentPhoto.users?.username}</Text>
            {currentPhoto.city && (
              <Text style={styles.location}>{currentPhoto.city}, {currentPhoto.country}</Text>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📷</Text>
          <Text style={styles.empty}>{t('current.noPhoto')}</Text>
          <Text style={styles.emptySub}>{t('current.beFirst')}</Text>
        </View>
      )}

      {/* Status Bar */}
      <View style={styles.statusBar}>
        {activeSlot ? (
          <View style={styles.statusRow}>
            <View style={styles.liveDot} />
            <Text style={styles.statusText}>{t('current.someonePhotographing')}</Text>
          </View>
        ) : (
          <Text style={styles.statusText}>{t('current.cameraFree')}</Text>
        )}
        <Text style={styles.queueCount}>
          {t('current.personInQueue', { count: queueLength })}
        </Text>
      </View>

      {/* Join Button */}
      <View style={styles.buttonContainer}>
        {myPosition ? (
          <View style={styles.positionBox}>
            <Text style={styles.positionLabel}>{t('current.yourPosition')}</Text>
            <Text style={styles.positionNumber}>#{myPosition}</Text>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.joinButton}
            onPress={handleJoinQueue}
            disabled={joining}
          >
            <Text style={styles.joinButtonText}>
              {joining ? t('current.joining') : t('current.joinQueue')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loader: { flex: 1, backgroundColor: '#000' },
  photoContainer: { flex: 1, position: 'relative' },
  photo: { width: '100%', height: '100%', resizeMode: 'cover' },
  overlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 20, paddingBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  username: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  location: { color: '#aaa', fontSize: 14, marginTop: 2 },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { fontSize: 60, marginBottom: 16 },
  empty: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  emptySub: { color: '#888', fontSize: 14, marginTop: 4 },
  statusBar: {
    paddingHorizontal: 20, paddingVertical: 12,
    borderTopWidth: 1, borderTopColor: '#222',
  },
  statusRow: { flexDirection: 'row', alignItems: 'center' },
  liveDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#FF3B30', marginRight: 8,
  },
  statusText: { color: '#fff', fontSize: 14 },
  queueCount: { color: '#888', fontSize: 12, marginTop: 4 },
  buttonContainer: { padding: 20, paddingBottom: 30 },
  joinButton: {
    backgroundColor: '#FF3B30', borderRadius: 12,
    paddingVertical: 16, alignItems: 'center',
  },
  joinButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  positionBox: {
    backgroundColor: '#1a1a1a', borderRadius: 12,
    paddingVertical: 16, alignItems: 'center',
    borderWidth: 1, borderColor: '#333',
  },
  positionLabel: { color: '#888', fontSize: 14 },
  positionNumber: { color: '#FF3B30', fontSize: 36, fontWeight: 'bold', marginTop: 4 },
});
