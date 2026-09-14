import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn(() => ({})) }));
vi.mock('@supabase/supabase-js', () => ({ createClient }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(), setItemAsync: vi.fn(), deleteItemAsync: vi.fn(),
}));

describe('recoverable application configuration', () => {
  beforeEach(() => { vi.resetModules(); createClient.mockClear(); });
  afterEach(() => vi.unstubAllEnvs());

  it.each(['', 'not-a-url'])('reports missing/invalid URL %s instead of crashing before App renders', async (url) => {
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', url);
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', '');
    const { supabaseConfigurationError } = await import('../src/lib/supabase');
    expect(supabaseConfigurationError).toContain('App setup is incomplete');
    expect(createClient).toHaveBeenCalledWith('https://not-configured.invalid', 'not-configured', expect.any(Object));
  });

  it('uses configured values without a configuration error', async () => {
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_URL', 'https://project.example.invalid');
    vi.stubEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'test-public-key');
    const { supabaseConfigurationError } = await import('../src/lib/supabase');
    expect(supabaseConfigurationError).toBeNull();
    expect(createClient).toHaveBeenCalledWith('https://project.example.invalid', 'test-public-key', expect.any(Object));
  });
});
