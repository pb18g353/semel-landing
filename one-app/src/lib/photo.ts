import { supabase } from './supabase';
import * as ImageManipulator from 'expo-image-manipulator';
import * as Location from 'expo-location';
import { decode } from 'base64-arraybuffer';

const PHOTO_BUCKET = 'photos';
const MAX_WIDTH = 1080;

/**
 * Foto komprimieren und hochladen
 */
export async function uploadPhoto(
  uri: string,
  userId: string,
  slotId: string,
): Promise<{ url: string | null; error: string | null }> {
  try {
    // Bild komprimieren + direkt als base64 ausgeben
    const manipulated = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: MAX_WIDTH } }],
      { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );

    if (!manipulated.base64) {
      return { url: null, error: 'Base64 conversion failed' };
    }

    // Pfad: userId/timestamp.jpg
    const fileName = `${userId}/${Date.now()}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(fileName, decode(manipulated.base64), {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      return { url: null, error: `Storage: ${uploadError.message}` };
    }

    // Public URL holen
    const { data: urlData } = supabase.storage
      .from(PHOTO_BUCKET)
      .getPublicUrl(fileName);

    return { url: urlData.publicUrl, error: null };
  } catch (e: any) {
    return { url: null, error: e?.message ?? 'Unknown error' };
  }
}

/**
 * Standort holen (Stadt + Land) – nur wenn Permission bereits erteilt
 */
export async function getLocation(): Promise<{ city: string; country: string; latitude: number; longitude: number } | null> {
  try {
    // Prüfe ob Permission bereits erteilt (kein Dialog!)
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;

    const location = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const [geo] = await Location.reverseGeocodeAsync({
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    });

    return {
      city: geo?.city ?? geo?.district ?? 'Unknown',
      country: geo?.country ?? 'Unknown',
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch {
    return null;
  }
}

/**
 * Location-Permission anfordern (beim App-Start aufrufen)
 */
export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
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
  latitude?: number,
  longitude?: number,
): Promise<boolean> {
  const { error } = await supabase.from('photos').insert({
    slot_id: slotId,
    user_id: userId,
    storage_url: storageUrl,
    city: city ?? null,
    country: country ?? null,
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    taken_at: new Date().toISOString(),
  });

  if (error) {
    console.error('Save photo error:', error.message);
    return false;
  }
  return true;
}
