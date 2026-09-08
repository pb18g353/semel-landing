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
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { Clock3, Images, MapPin, X } from 'lucide-react-native';
import EmptyState from '../components/EmptyState';
import { supabase } from '../lib/supabase';
import { colors, spacing, type } from '../theme';
import { Photo } from '../types';
import { useRegion } from '../regions';

const COLUMN_COUNT = 2;
const GRID_GAP = spacing.sm;
const GRID_PADDING = spacing.md;

export default function DatabaseScreen() {
  const { t } = useTranslation();
  const { region } = useRegion();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const tileSize = (width - GRID_PADDING * 2 - GRID_GAP) / COLUMN_COUNT;

  useFocusEffect(
    useCallback(() => {
      void loadPhotos();
      const sub = supabase
        .channel(`db-photos-${region}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos', filter: `region=eq.${region}` }, () =>
          void loadPhotos(),
        )
        .subscribe();

      return () => {
        void supabase.removeChannel(sub);
      };
    }, [region]),
  );

  async function loadPhotos() {
    const { data } = await supabase
      .from('photo_feed')
      .select('*')
      .eq('region', region)
      .order('taken_at', { ascending: false })
      .limit(100);

    setPhotos(data ?? []);
    setLoading(false);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPhotos();
    setRefreshing(false);
  }, [region]);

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
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );
  }

  if (photos.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <EmptyState
          icon={Images}
          title={t('database.noPhotos')}
          description={t('database.photosAppearHere')}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t('tabs.database').toUpperCase()}</Text>
        <View style={styles.countTag}>
          <Text style={styles.countTagText}>{String(photos.length).padStart(2, '0')}</Text>
        </View>
      </View>

      <FlatList
        data={photos}
        keyExtractor={(item) => item.id}
        numColumns={COLUMN_COUNT}
        columnWrapperStyle={styles.gridRow}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
        }
        renderItem={({ item, index }) => (
          <TouchableOpacity
            style={[styles.tile, { width: tileSize, height: tileSize }]}
            onPress={() => setSelectedPhoto(item)}
            activeOpacity={0.8}
          >
            <Image source={{ uri: item.storage_url }} style={styles.tileImage} />
            <View style={styles.indexTag}>
              <Text style={styles.indexTagText}>{String(index + 1).padStart(2, '0')}</Text>
            </View>
            {item.city && (
              <View style={styles.locationTag}>
                <Text numberOfLines={1} style={styles.locationTagText}>
                  {item.city.toUpperCase()}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}
        contentContainerStyle={styles.gridContent}
      />

      <Modal visible={!!selectedPhoto} animationType="fade" transparent>
        <SafeAreaView style={styles.modalContainer}>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.modalClose, { top: insets.top + spacing.sm }]}
            onPress={() => setSelectedPhoto(null)}
          >
            <X color={colors.background} size={24} strokeWidth={3} />
          </TouchableOpacity>

          {selectedPhoto && (
            <View style={styles.modalContent}>
              <View style={styles.modalImageFrame}>
                <Image
                  source={{ uri: selectedPhoto.storage_url }}
                  style={styles.modalImage}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.modalInfo}>
                {selectedPhoto.username && (
                  <Text style={styles.modalUsername}>@{selectedPhoto.username}</Text>
                )}
                <View style={styles.modalMeta}>
                  {selectedPhoto.city && (
                    <View style={styles.metaItem}>
                      <MapPin color={colors.accent} size={16} strokeWidth={2.5} />
                      <Text numberOfLines={1} style={styles.modalMetaText}>
                        {selectedPhoto.city}
                        {selectedPhoto.country ? `, ${selectedPhoto.country}` : ''}
                      </Text>
                    </View>
                  )}
                  <View style={styles.metaItem}>
                    <Clock3 color={colors.accent} size={16} strokeWidth={2.5} />
                    <Text style={styles.modalMetaText}>{formatTime(selectedPhoto.taken_at)}</Text>
                  </View>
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
  container: { flex: 1, backgroundColor: colors.background },
  loaderContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    minHeight: 72,
    paddingHorizontal: GRID_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 2,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    color: colors.text,
    fontSize: type.title,
    fontWeight: '900',
  },
  countTag: {
    minWidth: 44,
    height: 32,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  countTagText: { color: colors.background, fontSize: type.body, fontWeight: '900' },
  gridContent: { padding: GRID_PADDING, gap: GRID_GAP },
  gridRow: { gap: GRID_GAP },
  tile: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tileImage: { width: '100%', height: '100%' },
  indexTag: {
    position: 'absolute',
    top: 0,
    left: 0,
    minWidth: 34,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: colors.border,
  },
  indexTagText: { color: colors.text, fontSize: type.caption, fontWeight: '900' },
  locationTag: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
    minHeight: 26,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    backgroundColor: colors.accent,
  },
  locationTagText: {
    color: colors.background,
    fontSize: 10,
    fontWeight: '900',
  },
  modalContainer: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center' },
  modalClose: {
    position: 'absolute',
    right: spacing.lg,
    zIndex: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  modalContent: { flex: 1, justifyContent: 'center', padding: spacing.md },
  modalImageFrame: {
    width: '100%',
    height: '68%',
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  modalImage: { width: '100%', height: '100%' },
  modalInfo: {
    padding: spacing.lg,
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  modalUsername: { color: colors.text, fontSize: type.title, fontWeight: '900' },
  modalMeta: { marginTop: spacing.md, gap: spacing.sm },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  modalMetaText: { flexShrink: 1, color: colors.textMuted, fontSize: type.body, fontWeight: '700' },
});
