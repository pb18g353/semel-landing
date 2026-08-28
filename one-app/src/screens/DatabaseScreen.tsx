import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const COLUMN_COUNT = 3;
const TILE_SIZE = SCREEN_WIDTH / COLUMN_COUNT - 2;

export default function DatabaseScreen() {
  const { t } = useTranslation();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);

  useFocusEffect(
    useCallback(() => {
      void loadPhotos();
      const sub = supabase
        .channel('db-photos')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, () =>
          void loadPhotos(),
        )
        .subscribe();

      return () => {
        void supabase.removeChannel(sub);
      };
    }, []),
  );

  async function loadPhotos() {
    const { data } = await supabase
      .from('photo_feed')
      .select('*')
      .order('taken_at', { ascending: false })
      .limit(100);

    setPhotos(data ?? []);
    setLoading(false);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPhotos();
    setRefreshing(false);
  }, []);

  function formatTime(dateStr: string) {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t('database.justNow');
    if (mins < 60) return t('database.minutesAgo', { count: mins });
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t('database.hoursAgo', { count: hours });
    const days = Math.floor(hours / 24);
    return t('database.daysAgo', { count: days });
  }

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#FF3B30" />
      </View>
    );
  }

  if (photos.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>📸</Text>
        <Text style={styles.emptyText}>{t('database.noPhotos')}</Text>
        <Text style={styles.emptySubtext}>{t('database.photosAppearHere')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerCount}>{t('database.photosCount', { count: photos.length })}</Text>
      </View>

      {/* Grid */}
      <FlatList
        data={photos}
        keyExtractor={(item) => item.id}
        numColumns={COLUMN_COUNT}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FF3B30" />
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.tile}
            onPress={() => setSelectedPhoto(item)}
            activeOpacity={0.8}
          >
            <Image source={{ uri: item.storage_url }} style={styles.tileImage} />
          </TouchableOpacity>
        )}
        contentContainerStyle={styles.gridContent}
      />

      {/* Vollbild-Modal */}
      <Modal visible={!!selectedPhoto} animationType="fade" transparent>
        <SafeAreaView style={styles.modalContainer}>
          <TouchableOpacity style={styles.modalClose} onPress={() => setSelectedPhoto(null)}>
            <Text style={styles.modalCloseText}>✕</Text>
          </TouchableOpacity>

          {selectedPhoto && (
            <View style={styles.modalContent}>
              <Image
                source={{ uri: selectedPhoto.storage_url }}
                style={styles.modalImage}
                resizeMode="contain"
              />
              <View style={styles.modalInfo}>
                <Text style={styles.modalUsername}>@{selectedPhoto.username}</Text>
                <View style={styles.modalMeta}>
                  {selectedPhoto.city && (
                    <Text style={styles.modalLocation}>
                      📍 {selectedPhoto.city}, {selectedPhoto.country}
                    </Text>
                  )}
                  <Text style={styles.modalTime}>
                    🕐 {formatTime(selectedPhoto.taken_at)}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loaderContainer: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  emptySubtext: { color: '#888', fontSize: 14, marginTop: 4, textAlign: 'center' },
  header: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#222' },
  headerCount: { color: '#888', fontSize: 13 },
  gridContent: { paddingTop: 1 },
  tile: { width: TILE_SIZE, height: TILE_SIZE, margin: 1 },
  tileImage: { width: '100%', height: '100%' },
  // Modal
  modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  modalClose: { position: 'absolute', top: 50, right: 20, zIndex: 10, padding: 8 },
  modalCloseText: { color: '#fff', fontSize: 28 },
  modalContent: { flex: 1, justifyContent: 'center', paddingHorizontal: 8 },
  modalImage: { width: '100%', height: '70%', borderRadius: 12 },
  modalInfo: { paddingHorizontal: 16, paddingTop: 16 },
  modalUsername: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  modalMeta: { flexDirection: 'row', marginTop: 8, gap: 16 },
  modalLocation: { color: '#aaa', fontSize: 14 },
  modalTime: { color: '#aaa', fontSize: 14 },
});
