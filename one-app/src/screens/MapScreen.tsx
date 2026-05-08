import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Image } from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

export default function MapScreen() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);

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
});
