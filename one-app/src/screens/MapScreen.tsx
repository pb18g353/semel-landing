import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image, FlatList, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { Camera, MapPin, UserRound } from 'lucide-react-native';
import { supabase } from '../lib/supabase';
import { colors, radii, spacing, type } from '../theme';
import { Photo } from '../types';
import { useRegion } from '../regions';

let MapView: any = null;
let Marker: any = null;
let Callout: any = null;
const GOOGLE_MAPS_CONFIGURED = Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY);
try {
  if (GOOGLE_MAPS_CONFIGURED) {
    const maps = require('react-native-maps');
    MapView = maps.default;
    Marker = maps.Marker;
    Callout = maps.Callout;
  }
} catch (e) {
  console.warn('react-native-maps not available');
}

export default function MapScreen() {
  const { t } = useTranslation();
  const { region } = useRegion();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadPhotos();
      const sub = supabase
        .channel(`map-photos-${region}`)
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
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .order('taken_at', { ascending: false })
      .limit(200);

    setPhotos(data ?? []);
    setLoading(false);
  }

  if (loading) return <ActivityIndicator style={styles.loader} color={colors.accent} />;

  // Fallback: Foto-Liste mit Standorten (wenn MapView nicht verfügbar oder crasht)
  if (!MapView || mapError) {
    return (
      <View style={styles.container}>
        <View style={styles.fallbackHeader}>
          <View style={styles.fallbackTitleRow}>
            <MapPin color={colors.accent} size={25} strokeWidth={2.8} />
            <Text style={styles.fallbackTitle}>{t('map.photoLocations')}</Text>
          </View>
          <Text style={styles.fallbackSub}>
            {t('map.photosWithLocation', { count: photos.length })}
          </Text>
        </View>
        {photos.length === 0 ? (
          <View style={styles.emptyOverlay}>
            <Text style={styles.emptyText}>{t('map.noPhotosWithLocation')}</Text>
          </View>
        ) : (
          <FlatList
            data={photos}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Image source={{ uri: item.storage_url }} style={styles.listImage} />
                <View style={styles.listInfo}>
                  <View style={styles.userRow}>
                    <UserRound color={colors.accent} size={15} strokeWidth={2.5} />
                    <Text style={styles.listUser}>@{item.username || 'anonym'}</Text>
                  </View>
                  <View style={styles.locationRow}>
                    <MapPin color={colors.accent} size={14} strokeWidth={2.5} />
                    <Text numberOfLines={1} style={styles.listLocation}>
                      {item.city ? `${item.city}, ${item.country}` : `${item.latitude?.toFixed(4)}°, ${item.longitude?.toFixed(4)}°`}
                    </Text>
                  </View>
                  <Text style={styles.listDate}>
                    {new Date(item.taken_at).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              </View>
            )}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={{
          latitude: 47.37,
          longitude: 8.54,
          latitudeDelta: 30,
          longitudeDelta: 30,
        }}
        onMapReady={() => setMapError(false)}
      >
        {photos.map((photo) => (
          <Marker
            key={photo.id}
            coordinate={{
              latitude: photo.latitude!,
              longitude: photo.longitude!,
            }}
            tracksViewChanges={false}
          >
            <View style={styles.markerContainer}>
              <View style={styles.markerBubble}>
                <Camera color={colors.background} size={14} strokeWidth={3} />
                <Text style={styles.markerUsername} numberOfLines={1}>
                  {photo.username || '?'}
                </Text>
              </View>
              <View style={styles.markerArrow} />
            </View>
            <Callout tooltip={false}>
              <View style={styles.callout}>
                <Image source={{ uri: photo.storage_url }} style={styles.calloutImage} />
                <Text style={styles.calloutUser}>@{photo.username}</Text>
                {photo.city && (
                  <Text style={styles.calloutLocation}>{photo.city}, {photo.country}</Text>
                )}
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {photos.length === 0 && (
        <View style={styles.emptyOverlay}>
          <Text style={styles.emptyText}>{t('map.noPhotosWithLocation')}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  loader: { flex: 1, backgroundColor: colors.background },
  map: { flex: 1 },
  markerContainer: { alignItems: 'center' },
  markerBubble: {
    backgroundColor: colors.accent,
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.background,
    gap: spacing.xs,
  },
  markerUsername: {
    color: colors.background,
    fontSize: 11,
    fontWeight: '900',
  },
  markerArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.background,
  },
  callout: { width: 150, alignItems: 'center', padding: 4 },
  calloutImage: { width: 140, height: 140, borderRadius: radii.sm },
  calloutUser: { fontWeight: '900', fontSize: 13, marginTop: spacing.xs },
  calloutLocation: { fontSize: 11, color: colors.textSubtle },
  emptyOverlay: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  emptyText: { color: colors.textMuted, fontSize: type.label, fontWeight: '700' },
  fallbackHeader: { padding: spacing.xl, borderBottomWidth: 2, borderBottomColor: colors.border },
  fallbackTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fallbackTitle: { color: colors.text, fontSize: type.title, fontWeight: '900' },
  fallbackSub: { color: colors.textMuted, fontSize: type.body, marginTop: spacing.xs },
  listItem: { flexDirection: 'row', padding: spacing.md, borderBottomWidth: 2, borderBottomColor: colors.border },
  listImage: { width: 72, height: 72, borderWidth: 2, borderColor: colors.border },
  listInfo: { marginLeft: spacing.md, justifyContent: 'center', flex: 1 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  listUser: { color: colors.text, fontWeight: '900', fontSize: 15 },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  listLocation: { flexShrink: 1, color: colors.textMuted, fontSize: 13 },
  listDate: { color: colors.textSubtle, fontSize: 11, marginTop: spacing.xs },
});
