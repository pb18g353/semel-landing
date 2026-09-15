import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const validUrl = (() => {
  try { return ['https:', 'http:'].includes(new URL(supabaseUrl ?? '').protocol); }
  catch { return false; }
})();
export const supabaseConfigurationError = !validUrl || !supabaseAnonKey
  ? 'App setup is incomplete: configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
  : null;

// Sicherer Token-Speicher für mobile
const ExpoSecureStoreAdapter = {
  getItem: async (key: string) => await SecureStore.isAvailableAsync()
    ? SecureStore.getItemAsync(key) : typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null,
  setItem: async (key: string, value: string) => {
    if (await SecureStore.isAvailableAsync()) await SecureStore.setItemAsync(key, value);
    else if (typeof window !== 'undefined') window.sessionStorage.setItem(key, value);
  },
  removeItem: async (key: string) => {
    if (await SecureStore.isAvailableAsync()) await SecureStore.deleteItemAsync(key);
    else if (typeof window !== 'undefined') window.sessionStorage.removeItem(key);
  },
};

export const supabase = createClient(
  validUrl ? supabaseUrl! : 'https://not-configured.invalid',
  supabaseAnonKey || 'not-configured',
  {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  },
);
