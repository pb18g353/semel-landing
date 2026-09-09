import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { Camera as CameraIcon, RefreshCw, X } from 'lucide-react-native';
import { uploadPhoto, getLocation, isPhotoCommitted, removeUploadedPhoto } from '../lib/photo';
import { shouldRemoveUploadedPhoto } from '../lib/photoRules';
import { finishSlot } from '../lib/queue';
import SponsorCampaignBanner from '../components/SponsorCampaignBanner';
import { colors, radii, spacing, type } from '../theme';
import { Slot, SponsorCampaign } from '../types';

interface CameraScreenProps {
  userId: string;
  slot: Slot;
  sponsorCampaign: SponsorCampaign | null;
  onDone: () => void;
}

export default function CameraScreen({ userId, slot, sponsorCampaign, onDone }: CameraScreenProps) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [timer, setTimer] = useState(slot.timer_secs);
  const [uploading, setUploading] = useState(false);
  const [photoTaken, setPhotoTaken] = useState(false);
  const cameraRef = useRef<CameraView>(null);
  const finishingRef = useRef(false);

  // Countdown Timer
  useEffect(() => {
    const started = new Date(slot.started_at).getTime();
    const total = slot.timer_secs;

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      const remaining = Math.max(0, total - elapsed);
      setTimer(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        void finishWithoutPhoto();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [slot]);

  async function finishWithoutPhoto() {
    if (finishingRef.current) return;
    finishingRef.current = true;

    try {
      await finishSlot(slot.id);
      onDone();
    } catch (error) {
      console.error('Finish slot error:', error);
      finishingRef.current = false;
      Alert.alert(t('camera.error'), t('camera.somethingWrong'));
    }
  }

  async function takePicture() {
    if (!cameraRef.current || finishingRef.current) return;

    finishingRef.current = true;
    setPhotoTaken(true);
    setUploading(true);
    let uploadedPath: string | null = null;

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        shutterSound: false,
      });

      if (!photo?.uri) {
        Alert.alert(t('camera.error'), t('camera.photoFailed'));
        finishingRef.current = false;
        setPhotoTaken(false);
        setUploading(false);
        return;
      }

      // Parallel: Upload + Location
      const [uploadResult, location] = await Promise.all([
        uploadPhoto(photo.uri, userId, slot.id),
        getLocation(),
      ]);

      if (!uploadResult.url) {
        Alert.alert(t('camera.uploadError'), uploadResult.error ?? t('camera.somethingWrong'));
        finishingRef.current = false;
        setPhotoTaken(false);
        setUploading(false);
        return;
      }

      uploadedPath = uploadResult.path;
      const completed = await finishSlot(slot.id, {
        storageUrl: uploadResult.url,
        city: location?.city,
        country: location?.country,
        latitude: location?.latitude,
        longitude: location?.longitude,
      });

      if (!completed && uploadedPath) await removeUploadedPhoto(uploadedPath);

      onDone();
    } catch (error) {
      if (uploadedPath) {
        const commitCheck = await isPhotoCommitted(slot.id)
          .then((committed) => committed ? 'committed' as const : 'not-committed' as const)
          .catch(() => 'unknown' as const);
        if (shouldRemoveUploadedPhoto(commitCheck)) await removeUploadedPhoto(uploadedPath);
      }
      console.error('Take picture error:', error);
      Alert.alert(t('camera.error'), t('camera.somethingWrong'));
      finishingRef.current = false;
      setPhotoTaken(false);
      setUploading(false);
    }
  }

  // Permission nicht erteilt
  if (!permission) return <ActivityIndicator style={styles.loader} color={colors.accent} />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <View style={styles.permissionIcon}>
          <CameraIcon color={colors.accent} size={34} strokeWidth={2.5} />
        </View>
        <Text style={styles.permissionText}>{t('camera.cameraAccessNeeded')}</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>{t('camera.allow')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Timer */}
      <View style={styles.timerBar}>
        <Text style={[styles.timerText, timer <= 10 && styles.timerWarning]}>
          {timer}s
        </Text>
        <View style={styles.timerProgress}>
          <View
            style={[
              styles.timerFill,
              { width: `${(timer / slot.timer_secs) * 100}%` },
              timer <= 10 && styles.timerFillWarning,
            ]}
          />
        </View>
      </View>

      {sponsorCampaign && <SponsorCampaignBanner campaign={sponsorCampaign} compact />}

      {/* Camera */}
      <View style={styles.cameraContainer}>
        <CameraView ref={cameraRef} style={styles.camera} facing={facing} />
        {uploading && (
          <View style={styles.uploadingOverlay}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text style={styles.uploadingText}>{t('camera.uploading')}</Text>
          </View>
        )}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        {/* Flip */}
        <TouchableOpacity
          style={styles.flipButton}
          onPress={() => setFacing(f => f === 'back' ? 'front' : 'back')}
        >
          <RefreshCw color={colors.text} size={26} strokeWidth={2.5} />
        </TouchableOpacity>

        {/* Shutter */}
        <TouchableOpacity
          style={[styles.shutterButton, uploading && styles.shutterDisabled]}
          onPress={takePicture}
          disabled={uploading || photoTaken}
        >
          <View style={styles.shutterInner} />
        </TouchableOpacity>

        {/* Cancel */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => void finishWithoutPhoto()}
          disabled={uploading}
        >
          <X color={colors.textMuted} size={28} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1, backgroundColor: colors.background },

  // Timer
  timerBar: { paddingTop: 60, paddingHorizontal: spacing.xl, paddingBottom: spacing.md, backgroundColor: colors.background, borderBottomWidth: 2, borderBottomColor: colors.border },
  timerText: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  timerWarning: { color: colors.accent },
  timerProgress: { height: 6, backgroundColor: colors.surfaceRaised, marginTop: spacing.sm, borderWidth: 2, borderColor: colors.border },
  timerFill: { height: '100%', backgroundColor: colors.accent },
  timerFillWarning: { backgroundColor: colors.accent },

  // Camera
  cameraContainer: { flex: 1 },
  camera: { flex: 1 },

  // Uploading
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    alignItems: 'center', justifyContent: 'center',
  },
  uploadingText: { color: colors.text, fontSize: type.label, fontWeight: '900', marginTop: spacing.md },

  // Controls
  controls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    paddingVertical: 30, paddingBottom: 50, backgroundColor: colors.background,
    borderTopWidth: 2, borderTopColor: colors.border,
  },
  flipButton: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, borderRadius: radii.sm },
  shutterButton: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 4, borderColor: colors.text,
    alignItems: 'center', justifyContent: 'center',
  },
  shutterInner: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accent,
  },
  shutterDisabled: { opacity: 0.4 },
  cancelButton: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, borderRadius: radii.sm },

  // Permission
  permissionContainer: {
    flex: 1, backgroundColor: colors.background,
    alignItems: 'center', justifyContent: 'center', padding: spacing.xl,
  },
  permissionIcon: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, marginBottom: spacing.lg },
  permissionText: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: spacing.xl, textAlign: 'center' },
  permissionButton: {
    backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.accent, borderRadius: radii.sm,
    paddingVertical: 14, paddingHorizontal: 30,
  },
  permissionButtonText: { color: colors.background, fontSize: type.label, fontWeight: '900' },
});
