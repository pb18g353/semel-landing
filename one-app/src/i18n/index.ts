import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from './en';
import de from './de';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'de', label: 'Deutsch' },
] as const;

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const STORAGE_KEY = 'one_app_language';

function isSupported(code: string | undefined | null): code is AppLanguage {
  return !!code && SUPPORTED_LANGUAGES.some((entry) => entry.code === code);
}

/**
 * Resolves the initial language: stored user choice wins, then the device
 * locale, then English. Never throws — a broken preference must not block
 * app startup.
 */
export async function resolveInitialLanguage(): Promise<AppLanguage> {
  try {
    const stored = await AsyncStorage.getItem(STORAGE_KEY);
    if (isSupported(stored)) return stored;
  } catch {
    // Storage unavailable (e.g. web without persistence) — fall through.
  }
  const device = Localization.getLocales()[0]?.languageCode;
  if (isSupported(device)) return device;
  return 'en';
}

export async function changeLanguage(code: AppLanguage): Promise<void> {
  await i18n.changeLanguage(code);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Non-fatal: the language still applies for this session.
  }
}

export async function initI18n(): Promise<void> {
  const initial = await resolveInitialLanguage();
  await i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      de: { translation: de },
    },
    lng: initial,
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LANGUAGES.map((entry) => entry.code),
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export default i18n;
