import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useTranslation } from 'react-i18next';
import { uploadPhoto, getLocation, savePhotoRecord } from '../lib/photo';
import { completeSlot, advanceQueue } from '../lib/queue';
import { Slot } from '../types';

interface CameraScreenProps {
  userId: string;
  slot: Slot;
  onDone: () => void;
}

export default function CameraScreen({ userId, slot, onDone }: CameraScreenProps) {
  const { t } = useTranslation();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('back');
  const [timer, setTimer] = useState(slot.timer_secs);
  const [uploading, setUploading] = useState(false);
  const [photoTaken, setPhotoTaken] = useState(false);
  const cameraRef = useRef<CameraView>(null);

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
        handleTimeUp();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [slot]);

  async function handleTimeUp() {
    if (!photoTaken) {
      await completeSlot(slot.id);
      await advanceQueue();
      onDone();
    }
  }

  async function takePicture() {
    if (!cameraRef.current || uploading || photoTaken) return;

    setPhotoTaken(true);
    setUploading(true);

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        shutterSound: false,
      });

      if (!photo?.uri) {
        Alert.alert(t('camera.error'), t('camera.photoFailed'));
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
        setPhotoTaken(false);
        setUploading(false);
        return;
      }

      // DB-Eintrag
      await savePhotoRecord(
        uploadResult.url,
        userId,
        slot.id,
        location?.city,
        location?.country,
        location?.latitude,
        location?.longitude,
      );

      // Slot abschliessen & nächsten User aktivieren
      await completeSlot(slot.id);
      await advanceQueue();

      onDone();
    } catch (e) {
      console.error('Take picture error:', e);
      Alert.alert(t('camera.error'), t('camera.somethingWrong'));
      setPhotoTaken(false);
      setUploading(false);
    }
  }

  // Permission nicht erteilt
  if (!permission) return <ActivityIndicator style={styles.loader} color="#FF3B30" />;

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionIcon}>📷</Text>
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

      {/* Camera */}
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
      >
        {/* Uploading Overlay */}
        {uploading && (
          <View style={styles.uploadingOverlay}>
            <ActivityIndicator size="large" color="#FF3B30" />
            <Text style={styles.uploadingText}>{t('camera.uploading')}</Text>
          </View>
        )}
      </CameraView>

      {/* Controls */}
      <View style={styles.controls}>
        {/* Flip */}
        <TouchableOpacity
          style={styles.flipButton}
          onPress={() => setFacing(f => f === 'back' ? 'front' : 'back')}
        >
          <Text style={styles.flipText}>🔄</Text>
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
          onPress={async () => {
            await completeSlot(slot.id);
            await advanceQueue();
            onDone();
          }}
        >
          <Text style={styles.cancelText}>✕</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loader: { flex: 1, backgroundColor: '#000' },

  // Timer
  timerBar: { paddingTop: 60, paddingHorizontal: 20, paddingBottom: 10, backgroundColor: '#000' },
  timerText: { color: '#fff', fontSize: 28, fontWeight: 'bold', textAlign: 'center' },
  timerWarning: { color: '#FF3B30' },
  timerProgress: { height: 4, backgroundColor: '#333', borderRadius: 2, marginTop: 8 },
  timerFill: { height: '100%', backgroundColor: '#FF3B30', borderRadius: 2 },
  timerFillWarning: { backgroundColor: '#FF3B30' },

  // Camera
  camera: { flex: 1 },

  // Uploading
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center', justifyContent: 'center',
  },
  uploadingText: { color: '#fff', fontSize: 16, marginTop: 12 },

  // Controls
  controls: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    paddingVertical: 30, paddingBottom: 50, backgroundColor: '#000',
  },
  flipButton: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  flipText: { fontSize: 28 },
  shutterButton: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 4, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  shutterInner: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: '#FF3B30',
  },
  shutterDisabled: { opacity: 0.4 },
  cancelButton: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 28, color: '#888' },

  // Permission
  permissionContainer: {
    flex: 1, backgroundColor: '#000',
    alignItems: 'center', justifyContent: 'center', padding: 20,
  },
  permissionIcon: { fontSize: 60, marginBottom: 16 },
  permissionText: { color: '#fff', fontSize: 18, marginBottom: 20, textAlign: 'center' },
  permissionButton: {
    backgroundColor: '#FF3B30', borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 30,
  },
  permissionButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});
