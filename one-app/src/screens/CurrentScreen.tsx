import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { supabase } from '../lib/supabase';
import { Photo } from '../types';

export default function CurrentScreen() {
  const [currentPhoto, setCurrentPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadCurrentPhoto();

    const subscription = supabase
      .channel('photos')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photos' },
        () => loadCurrentPhoto()
      )
      .subscribe();

    return () => { subscription.unsubscribe(); };
  }, []);

  async function loadCurrentPhoto() {
    const { data } = await supabase
      .from('photos')
      .select('*, users(username)')
      .order('taken_at', { ascending: false })
      .limit(1)
      .single();

    setCurrentPhoto(data);
    setLoading(false);
  }

  if (loading) return <ActivityIndicator style={{ flex: 1 }} color="#FF3B30" />;

  return (
    <View style={styles.container}>
      {currentPhoto ? (
        <>
          <Image source={{ uri: currentPhoto.storage_url }} style={styles.photo} />
          <Text style={styles.username}>@{currentPhoto.users?.username}</Text>
          <Text style={styles.location}>{currentPhoto.city}, {currentPhoto.country}</Text>
        </>
      ) : (
        <Text style={styles.empty}>Noch kein Foto – sei der Erste!</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '80%', resizeMode: 'cover' },
  username: { color: '#fff', fontSize: 18, marginTop: 10, fontWeight: 'bold' },
  location: { color: '#888', fontSize: 14 },
  empty: { color: '#fff', fontSize: 16 },
});
