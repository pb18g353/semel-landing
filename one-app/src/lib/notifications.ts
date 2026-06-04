import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Erkennung ob wir in Expo Go laufen (Notifications nicht verfügbar seit SDK 53)
const isExpoGo = Constants.appOwnership === 'expo';

// Lazy-load expo-notifications um den Import-Error in Expo Go zu vermeiden
let Notifications: typeof import('expo-notifications') | null = null;
let Device: typeof import('expo-device') | null = null;

if (!isExpoGo) {
  try {
    Notifications = require('expo-notifications');
    Device = require('expo-device');
    Notifications!.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch (e) {
    console.warn('expo-notifications not available:', e);
  }
}

/**
 * Push-Token registrieren und in DB speichern
 */
export async function registerForPushNotifications(userId: string): Promise<string | null> {
  if (isExpoGo || !Notifications || !Device) {
    console.log('Push notifications not available in Expo Go (SDK 53+). Use a development build.');
    return null;
  }

  if (!Device.isDevice) {
    console.log('Push notifications only work on physical devices');
    return null;
  }

  // Permission
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  // Android-Kanal
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('queue', {
      name: 'Queue',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  // Token holen
  const { data: tokenData } = await Notifications.getExpoPushTokenAsync({
    projectId: '13327fa2-37a2-4806-ad4f-3a2fdb32855a',
  });

  const token = tokenData;

  // In DB speichern
  await supabase
    .from('users')
    .update({ device_token: token })
    .eq('id', userId);

  return token;
}

/**
 * Lokale Notification senden (wenn App im Vordergrund)
 */
export async function sendLocalNotification(title: string, body: string) {
  if (isExpoGo || !Notifications) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body, sound: 'default' },
    trigger: null, // sofort
  });
}

/**
 * Push an User senden (via Expo Push Service)
 * Wird aufgerufen wenn ein User "notified" wird
 */
export async function sendPushToUser(userId: string, title: string, body: string) {
  // Token aus DB holen
  const { data: user } = await supabase
    .from('users')
    .select('device_token')
    .eq('id', userId)
    .single();

  if (!user?.device_token) return;

  // Expo Push API
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: user.device_token,
      title,
      body,
      sound: 'default',
      channelId: 'queue',
    }),
  });
}
