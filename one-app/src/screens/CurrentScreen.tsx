import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { CalendarDays, Camera, ListOrdered, MapPin, Radio, UsersRound } from 'lucide-react-native';
import ActionButton from '../components/ActionButton';
import EmptyState from '../components/EmptyState';
import SponsorBadge from '../components/SponsorBadge';
import SponsorCampaignBanner from '../components/SponsorCampaignBanner';
import { supabase } from '../lib/supabase';
import { Photo, Slot, SponsorCampaign } from '../types';
import {
  ensureAuth,
  ensureUser,
  getActiveSlot,
  getQueueLength,
  getMyQueueEntry,
  joinQueue,
  refreshQueue,
  subscribeToQueue,
  withJwtClockSkewRetry,
} from '../lib/queue';
import { requestLocationPermission } from '../lib/photo';
import { registerForPushNotifications } from '../lib/notifications';
import { getActiveSponsorCampaign } from '../lib/sponsors';
import { colors, radii, spacing, type } from '../theme';
import { useRegion } from '../regions';

export default function CurrentScreen() {
  const { t } = useTranslation();
  const { region, activeLocation } = useRegion();
  const [currentPhoto, setCurrentPhoto] = useState<Photo | null>(null);
  const [activeSlot, setActiveSlot] = useState<Slot | null>(null);
  const [queueLength, setQueueLength] = useState(0);
  const [userId, setUserId] = useState<string | null>(null);
  const [myPosition, setMyPosition] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [sponsorCampaign, setSponsorCampaign] = useState<SponsorCampaign | null>(null);

  useEffect(() => {
    let mounted = true;

    async function start() {
      try {
        const uid = await ensureAuth();
        if (!uid || !mounted) return;

        setUserId(uid);
          await withJwtClockSkewRetry(() => ensureUser(uid));
        await requestLocationPermission().catch((error) => console.warn('Location permission error:', error));
        await registerForPushNotifications().catch((error) => {
          console.warn('Push registration error:', error);
          Alert.alert(t('current.pushSetupFailed'), t('current.pushSetupFailedDescription'));
        });
        await withJwtClockSkewRetry(() => refreshState(uid));
      } catch (error) {
        console.error('Init error:', error);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void start();

    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;

      void withJwtClockSkewRetry(() => refreshState(userId))
        .catch((error) => console.error('Focus refresh error:', error));
      const queueSub = subscribeToQueue('current-queue-changes', region, () => {
        void withJwtClockSkewRetry(() => refreshState(userId))
          .catch((error) => console.error('Queue refresh error:', error));
      });
      const photoSub = supabase
        .channel(`current-photos-live-${region}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos', filter: `region=eq.${region}` }, () => {
          void withJwtClockSkewRetry(loadCurrentPhoto)
            .catch((error) => console.error('Photo refresh error:', error));
        })
        .subscribe();
      const sponsorSub = supabase
        .channel(`current-sponsor-live-${region}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'sponsor_campaigns', filter: `location_key=eq.${region}` }, () => {
          void withJwtClockSkewRetry(loadSponsorCampaign)
            .catch((error) => console.error('Sponsor refresh error:', error));
        })
        .subscribe();

      return () => {
        void supabase.removeChannel(queueSub);
        void supabase.removeChannel(photoSub);
        void supabase.removeChannel(sponsorSub);
      };
    }, [userId, region]),
  );

  async function refreshState(uid: string | null) {
    await refreshQueue(region);
    await Promise.all([loadCurrentPhoto(), loadSponsorCampaign()]);
    const slot = await getActiveSlot(region);
    setActiveSlot(slot);
    const len = await getQueueLength(region);
    setQueueLength(len);

    if (uid) {
      const entry = await getMyQueueEntry(uid, region);
      setMyPosition(entry?.position ?? null);
    }
  }

  async function loadCurrentPhoto() {
    const { data, error } = await supabase
      .from('photo_feed')
      .select('*')
      .eq('region', region)
      .order('taken_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    setCurrentPhoto(data);
  }

  async function loadSponsorCampaign() {
    setSponsorCampaign(await getActiveSponsorCampaign(region));
  }

  async function handleJoinQueue() {
    if (!userId) return;
    setJoining(true);
    try {
      const entry = await joinQueue(region);
      if (entry) setMyPosition(entry.position);
    } catch (error) {
      console.error('Join queue error:', error);
    } finally {
      setJoining(false);
    }
  }

  if (loading) return <ActivityIndicator style={styles.loader} color={colors.accent} />;

  return (
    <View style={styles.container}>
      <View style={[styles.locationBanner, activeLocation.kind === 'event' && styles.eventBanner]}>
        <View style={styles.locationIconBox}>
          {activeLocation.kind === 'event' ? (
            <CalendarDays color={colors.accent} size={22} strokeWidth={2.5} />
          ) : (
            <MapPin color={colors.text} size={22} strokeWidth={2.5} />
          )}
        </View>
        <View style={styles.locationBannerCopy}>
          <Text style={styles.locationEyebrow}>
            {activeLocation.kind === 'event' ? t('current.activeEvent') : t('current.activeRegion')}
          </Text>
          <Text numberOfLines={1} style={styles.locationTitle}>{activeLocation.label}</Text>
        </View>
        {activeLocation.parent && (
          <Text style={styles.locationParent}>{activeLocation.parent}</Text>
        )}
      </View>

      {sponsorCampaign && <SponsorCampaignBanner campaign={sponsorCampaign} />}

      {currentPhoto ? (
        <View style={styles.photoContainer}>
          <Image source={{ uri: currentPhoto.storage_url }} style={styles.photo} />
          <View style={styles.overlay}>
            {currentPhoto.sponsored && (
              <SponsorBadge
                label={currentPhoto.sponsor_brand_name
                  ? t('current.sponsoredBy', { brand: currentPhoto.sponsor_brand_name })
                  : t('current.sponsored')}
              />
            )}
            <Text style={styles.username}>@{currentPhoto.username}</Text>
            {currentPhoto.city && (
              <View style={styles.locationRow}>
                <MapPin color={colors.textMuted} size={14} />
                <Text style={styles.location}>{currentPhoto.city}, {currentPhoto.country}</Text>
              </View>
            )}
          </View>
        </View>
      ) : (
        <View style={styles.emptyContainer}>
          <EmptyState
            icon={Camera}
            title={t('current.noPhoto')}
            description={t('current.beFirst')}
          />
        </View>
      )}

      <View style={styles.statusPanel}>
        <View style={[styles.statusBadge, !activeSlot && styles.statusBadgeFree]}>
          {activeSlot ? (
            <Radio color={colors.live} size={16} />
          ) : (
            <Camera color={colors.success} size={16} />
          )}
          <Text style={[styles.statusText, !activeSlot && styles.statusTextFree]}>
            {activeSlot ? t('current.someonePhotographing') : t('current.cameraFree')}
          </Text>
        </View>
        <View style={styles.queueMetric}>
          <UsersRound color={colors.textMuted} size={16} />
          <Text style={styles.queueCount}>{t('current.personInQueue', { count: queueLength })}</Text>
        </View>
      </View>

      <View style={styles.buttonContainer}>
        {myPosition ? (
          <View style={styles.positionBox}>
            <View style={styles.positionLabelRow}>
              <ListOrdered color={colors.textMuted} size={16} />
              <Text style={styles.positionLabel}>{t('current.yourPosition')}</Text>
            </View>
            <Text style={styles.positionNumber}>#{myPosition}</Text>
          </View>
        ) : (
          <ActionButton
            label={joining ? t('current.joining') : t('current.joinQueue')}
            onPress={handleJoinQueue}
            disabled={joining}
            loading={joining}
            icon={<ListOrdered color={colors.background} size={19} strokeWidth={2.5} />}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1, backgroundColor: colors.background },
  locationBanner: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.text,
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  eventBanner: {
    backgroundColor: colors.accent,
  },
  locationIconBox: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderRadius: radii.sm,
  },
  locationBannerCopy: {
    flex: 1,
    minWidth: 0,
  },
  locationEyebrow: {
    color: colors.background,
    fontSize: type.caption,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  locationTitle: {
    color: colors.background,
    fontSize: 22,
    fontWeight: '900',
  },
  locationParent: {
    color: colors.background,
    fontSize: type.body,
    fontWeight: '900',
    textTransform: 'uppercase',
  },
  photoContainer: { flex: 1, position: 'relative' },
  photo: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  overlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: spacing.xl,
    backgroundColor: colors.overlay,
  },
  username: { color: colors.text, fontSize: 20, fontWeight: '900' },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  location: { color: colors.textMuted, fontSize: type.body },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  statusPanel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 2,
    borderTopColor: colors.border,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    borderWidth: 2,
    borderColor: colors.live,
    backgroundColor: colors.liveSoft,
  },
  statusBadgeFree: { backgroundColor: colors.successSoft, borderColor: colors.success },
  statusText: { color: colors.live, fontSize: type.caption, fontWeight: '900' },
  statusTextFree: { color: colors.success },
  queueMetric: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  queueCount: { color: colors.textMuted, fontSize: type.caption },
  buttonContainer: { padding: spacing.xl, paddingBottom: spacing.xxl },
  positionBox: {
    minHeight: 82,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 2,
    borderColor: colors.border,
  },
  positionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  positionLabel: { color: colors.textMuted, fontSize: type.body, fontWeight: '700' },
  positionNumber: { color: colors.accent, fontSize: 36, fontWeight: '900' },
});
