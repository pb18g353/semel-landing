import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image, FlatList } from 'react-native';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

// MapView wird nur geladen wenn verfügbar (crasht ohne Google Maps API Key)
let MapView: any = null;
let Marker: any = null;
let Callout: any = null;
try {
  const maps = require('react-native-maps');
  MapView = maps.default;
  Marker = maps.Marker;
  Callout = maps.Callout;
} catch (e) {
  console.warn('react-native-maps not available');
}

export default function MapScreen() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    loadPhotos();

    const sub = supabase
      .channel('map-photos')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' }, () =>
        loadPhotos(),
      )
      .subscribe();

    return () => { sub.unsubscribe(); };
  }, []);

  async function loadPhotos() {
    const { data } = await supabase
      .from('photos')
      .select('*, users(username)')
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
          <Text style={styles.fallbackTitle}>📍 Foto-Standorte</Text>
          <Text style={styles.fallbackSub}>
            {photos.length} {photos.length === 1 ? 'Foto' : 'Fotos'} mit Standort
          </Text>
        </View>
        {photos.length === 0 ? (
          <View style={styles.emptyOverlay}>
            <Text style={styles.emptyText}>Noch keine Fotos mit Standort</Text>
          </View>
        ) : (
          <FlatList
            data={photos}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={styles.listItem}>
                <Image source={{ uri: item.storage_url }} style={styles.listImage} />
                <View style={styles.listInfo}>
                  <Text style={styles.listUser}>@{item.users?.username}</Text>
                  <Text style={styles.listLocation}>
                    {item.city ? `${item.city}, ${item.country}` : `${item.latitude?.toFixed(2)}°, ${item.longitude?.toFixed(2)}°`}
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
            pinColor="#FF3B30"
          >
            <Callout>
              <View style={styles.callout}>
                <Image source={{ uri: photo.storage_url }} style={styles.calloutImage} />
                <Text style={styles.calloutUser}>@{photo.users?.username}</Text>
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
          <Text style={styles.emptyText}>Noch keine Fotos mit Standort</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  loader: { flex: 1, backgroundColor: '#000' },
  map: { flex: 1 },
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
  listImage: { width: 60, height: 60, borderRadius: 8 },
  listInfo: { marginLeft: 12, justifyContent: 'center', flex: 1 },
  listUser: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  listLocation: { color: '#888', fontSize: 13, marginTop: 2 },
});
