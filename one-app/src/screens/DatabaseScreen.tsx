import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

export default function DatabaseScreen() {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPhotos();
  }, []);

  async function loadPhotos() {
    const { data } = await supabase
      .from('photos')
      .select('*, users(username)')
      .order('taken_at', { ascending: false })
      .limit(50);

    setPhotos(data ?? []);
    setLoading(false);
  }

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#FF3B30" />;

  return (
    <View style={styles.container}>
      <FlatList
        data={photos}
        keyExtractor={(item) => item.id}
        numColumns={2}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image source={{ uri: item.storage_url }} style={styles.thumbnail} />
            <Text style={styles.username}>@{item.users?.username}</Text>
            <Text style={styles.location}>{item.city}</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  card: { flex: 1, margin: 4 },
  thumbnail: { width: '100%', aspectRatio: 1 },
  username: { color: '#fff', fontSize: 12, marginTop: 4 },
  location: { color: '#888', fontSize: 11 },
});
