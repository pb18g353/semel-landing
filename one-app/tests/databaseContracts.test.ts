import { beforeAll, describe, expect, it } from 'vitest';

describe('remote database contracts', () => {
  beforeAll(() => {
    process.loadEnvFile('.env');
  });

  it('keeps all queue, RLS, and upload protections active', async () => {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    expect(supabaseUrl).toBeTruthy();
    expect(anonKey).toBeTruthy();

    const response = await fetch(`${supabaseUrl}/functions/v1/database-contracts`, {
      method: 'POST',
      headers: {
        apikey: anonKey!,
        Authorization: `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    const payload = await response.json() as { checks?: Record<string, boolean>; error?: string };

    expect(response.ok, payload.error).toBe(true);
    expect(payload.checks).toBeTruthy();
    expect(Object.keys(payload.checks!)).toHaveLength(22);
    expect(Object.entries(payload.checks!).filter(([, passed]) => !passed)).toEqual([]);
  });
});