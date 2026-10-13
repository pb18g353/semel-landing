import { afterEach, describe, expect, it, vi } from 'vitest';
import { createImageHandler } from '../supabase/functions/one-shot-image/handler';

const config = { url: 'https://project.example.invalid', anonKey: 'public-test-key', serviceKey: 'server-test-key' };
const path = '10000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001.jpg';
const brandPath = 'brand/10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001.mp4';
const now = Date.parse('2026-09-14T00:00:00Z');
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const request = (input: unknown = { path }, authorization?: string) => new Request('https://edge.example.invalid', {
  method: 'POST', headers: authorization ? { Authorization: authorization } : {}, body: JSON.stringify(input),
});
const signed = (expires: number) => {
  const payload = btoa(JSON.stringify({ exp: expires / 1000 }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return json({
    signedURL: `/object/sign/one-shot-photos/${path}?token=header.${payload}.signature`,
  });
};
const signedBrand = (expires: number) => {
  const payload = btoa(JSON.stringify({ exp: expires / 1000 }))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return json({ signedURL: `/object/sign/one-shot-brand-media/${brandPath}?token=header.${payload}.signature` });
};
const permission = (remaining = 60_000) => json({
  path, server_now: new Date(now).toISOString(), expires_at: new Date(now + remaining).toISOString(),
});
const brandPermission = (remaining = 60_000) => json({
  path: brandPath, bucket: 'one-shot-brand-media',
  server_now: new Date(now).toISOString(), expires_at: new Date(now + remaining).toISOString(),
});

describe('server-controlled one-shot image endpoint', () => {
  afterEach(() => { vi.useRealTimers(); });

  it.each([60_000, 8000])('caps anonymous image signing to the DB window (%i ms)', async (remaining) => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetcher = vi.fn().mockResolvedValueOnce(permission(remaining)).mockResolvedValueOnce(signed(now + remaining - 1000));
    const result = await createImageHandler(config, fetcher)(request());
    expect(result.status).toBe(200);
    expect(result.headers.get('cache-control')).toBe('no-store');
    const body = await result.json();
    expect(body.validForMs).toBe(remaining - 1000);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ p_path: path, p_user_id: null });
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ expiresIn: remaining / 1000 - 1 });
    expect(JSON.stringify(body)).not.toContain(config.serviceKey);
  });

  it('uses verified Auth identity, never JWT claims supplied by the caller', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetcher = vi.fn().mockResolvedValueOnce(json({ id: 'verified-owner' }))
      .mockResolvedValueOnce(permission()).mockResolvedValueOnce(signed(now + 59_000));
    const result = await createImageHandler(config, fetcher)(request({ path }, ['Bearer', 'test-user-token'].join(' ')));
    expect(result.status).toBe(200);
    expect(fetcher.mock.calls[0][0]).toBe(`${config.url}/auth/v1/user`);
    expect(JSON.parse(fetcher.mock.calls[1][1].body).p_user_id).toBe('verified-owner');
  });

  it('allows the public project token without treating it as an owner', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(null));
    expect((await createImageHandler(config, fetcher)(request({ path }, ['Bearer', config.anonKey].join(' ')))).status).toBe(404);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('signs Brand media only through the live/review resolver and Brand bucket', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetcher = vi.fn().mockResolvedValueOnce(brandPermission()).mockResolvedValueOnce(signedBrand(now + 59_000));
    const result = await createImageHandler(config, fetcher)(request({ path: brandPath }));
    expect(result.status).toBe(200);
    expect(fetcher.mock.calls[0][0]).toBe(`${config.url}/rest/v1/rpc/resolve_one_shot_brand_media`);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({ p_path: brandPath, p_user_id: null });
    expect(fetcher.mock.calls[1][0]).toBe(`${config.url}/storage/v1/object/sign/one-shot-brand-media/${brandPath}`);
  });

  it.each([{ path: '../private.jpg' }, { path: 'brand/../private.mp4' }, { path, expiresIn: 86400 }, { path, userId: 'foreign' }, { path, server_now: '2099-01-01' }, { photoId: path }, null])(
    'rejects arbitrary paths and caller-controlled authorization/time fields: %j', async (input) => {
      const fetcher = vi.fn();
      expect((await createImageHandler(config, fetcher)(request(input))).status).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it.each([json({}, 401), json({ id: 'guest', is_anonymous: true }), json({})])('rejects invalid or guest auth before lookup', async (authResponse) => {
    const fetcher = vi.fn().mockResolvedValueOnce(authResponse);
    expect((await createImageHandler(config, fetcher)(request({ path }, ['Bearer', 'unverified'].join(' ')))).status).toBe(401);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it.each([null, { path: 'foreign/path.jpg' }])('does not sign denied/mismatched database lookup %j', async (lookup) => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(lookup));
    expect((await createImageHandler(config, fetcher)(request())).status).toBe(404);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it.each([0, -1000, 500])('rejects expired and sub-second public windows (%i)', async (remaining) => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetcher = vi.fn().mockResolvedValueOnce(permission(remaining));
    expect((await createImageHandler(config, fetcher)(request())).status).toBe(404);
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('deducts lookup latency and refuses a Storage token exceeding the trusted cutoff', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const fetcher = vi.fn().mockImplementationOnce(async () => {
      vi.setSystemTime(now + 3000);
      return permission(8000);
    }).mockResolvedValueOnce(signed(now + 9000));
    expect((await createImageHandler(config, fetcher)(request())).status).toBe(404);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ expiresIn: 4 });
  });

  it('fails closed on network failures without exposing internal errors', async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error(config.serviceKey));
    const result = await createImageHandler(config, fetcher)(request());
    expect(result.status).toBe(503);
    expect(await result.text()).not.toContain(config.serviceKey);
  });
});
