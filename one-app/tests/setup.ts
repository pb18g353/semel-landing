import { vi } from 'vitest';

// Node test environment: expo-localization and AsyncStorage are native modules.
// Mock them so the i18n bootstrap (device locale + persisted choice) runs.
vi.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en', languageTag: 'en-US' }],
}));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
}));

// Initialize the global i18n instance (English fallback) so library code that
// calls i18n.t directly produces the real English strings in tests.
const { initI18n } = await import('../src/i18n');
await initI18n();
