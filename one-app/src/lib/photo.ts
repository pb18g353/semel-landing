import { supabase } from './supabase';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';

const PHOTO_BUCKET = 'photos';
const MAX_WIDTH = 1080;

/**
 * Foto komprimieren und hochladen
 */
export async function uploadPhoto(
  uri: string,
  userId: string,
  slotId: string,
): Promise<string | null> {
  try {
    // Bild komprimieren
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: MAX_WIDTH } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
    );

    // Datei lesen
    const response = await fetch(manipulated.uri);
    const blob = await response.blob();

    // Pfad: userId/timestamp.jpg
    const fileName = `${userId}/${Date.now()}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(fileName, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError.message);
      return null;
    }

    // Public URL holen
    const { data: urlData } = supabase.storage
      .from(PHOTO_BUCKET)
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  } catch (e) {
    console.error('Upload failed:', e);
    return null;
  }
}

/**
 * Standort holen (Stadt + Land)
 */
export async function getLocation(): Promise<{ city: string; country: string } | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const [geo] = await Location.reverseGeocodeAsync({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    });

    if (!geo) return null;

    return {
      city: geo.city ?? geo.district ?? 'Unknown',
      country: geo.country ?? 'Unknown',
    };
  } catch {
    return null;
  }
}

/**
 * Foto in DB speichern
 */
export async function savePhotoRecord(
  storageUrl: string,
  userId: string,
  slotId: string,
  city?: string,
  country?: string,
): Promise<boolean> {
  const { error } = await supabase.from('photos').insert({
    slot_id: slotId,
    user_id: userId,
    storage_url: storageUrl,
    city: city ?? null,
    country: country ?? null,
    taken_at: new Date().toISOString(),
  });

  if (error) {
    console.error('Save photo error:', error.message);
    return false;
  }
  return true;
}
