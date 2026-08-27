import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image, FlatList, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

// MapView wird nur geladen wenn verfügbar UND ein API Key konfiguriert ist
// Ohne Google Maps API Key zeigt die Karte nur grau an
let MapView: any = null;
let Marker: any = null;
let Callout: any = null;
const GOOGLE_MAPS_CONFIGURED = false; // Auf true setzen wenn API Key in app.json eingetragen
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
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadPhotos();
      const sub = supabase
        .channel('map-photos')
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
      .not('latitude', 'is', null)
      .not('longitude', 'is', null)
      .order('taken_at', { ascending: false })
      .limit(200);

    setPhotos(data ?? []);
    setLoading(false);
  }

  if (loading) return <ActivityIndicator style={styles.loader} color="#FF3B30" />;

  // Fallback: Foto-Liste mit Standorten (wenn MapView nicht verfügbar oder crasht)
  if (!MapView || mapError) {
    return (
      <View style={styles.container}>
        <View style={styles.fallbackHeader}>
          <Text style={styles.fallbackTitle}>{t('map.photoLocations')}</Text>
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
                    <Text style={styles.userIcon}>👤</Text>
                    <Text style={styles.listUser}>@{item.username || 'anonym'}</Text>
                  </View>
                  <Text style={styles.listLocation}>
                    📍 {item.city ? `${item.city}, ${item.country}` : `${item.latitude?.toFixed(4)}°, ${item.longitude?.toFixed(4)}°`}
                  </Text>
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
                <Text style={styles.markerIcon}>📷</Text>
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
  container: { flex: 1, backgroundColor: '#000' },
  loader: { flex: 1, backgroundColor: '#000' },
  map: { flex: 1 },
  markerContainer: { alignItems: 'center' },
  markerBubble: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FF3B30',
  },
  markerIcon: {
    fontSize: 14,
    marginRight: 4,
  },
  markerUsername: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  markerArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF3B30',
  },
  callout: { width: 150, alignItems: 'center', padding: 4 },
  calloutImage: { width: 140, height: 140, borderRadius: 8 },
  calloutUser: { fontWeight: 'bold', fontSize: 13, marginTop: 4 },
  calloutLocation: { fontSize: 11, color: '#888' },
  emptyOverlay: {
    position: 'absolute',
    top: '50%',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  emptyText: { color: '#888', fontSize: 16 },
  fallbackHeader: { padding: 20, borderBottomWidth: 1, borderBottomColor: '#222' },
  fallbackTitle: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  fallbackSub: { color: '#888', fontSize: 14, marginTop: 4 },
  listItem: { flexDirection: 'row', padding: 12, borderBottomWidth: 1, borderBottomColor: '#181818' },
  listImage: { width: 70, height: 70, borderRadius: 10 },
  listInfo: { marginLeft: 12, justifyContent: 'center', flex: 1 },
  userRow: { flexDirection: 'row', alignItems: 'center' },
  userIcon: { fontSize: 14, marginRight: 4 },
  listUser: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  listLocation: { color: '#aaa', fontSize: 13, marginTop: 4 },
  listDate: { color: '#666', fontSize: 11, marginTop: 2 },
});
