import { describe, expect, it, vi } from 'vitest';
import { classifySightengine, createScanHandler, SIGHTENGINE_MODELS } from '../supabase/functions/one-shot-scan/handler';

const config = {
  url: 'https://project.example.invalid', anonKey: 'public-test-key', serviceKey: 'server-test-key',
  sightengineUser: 'provider-user', sightengineSecret: 'provider-test-secret',
};
const entryId = '20000000-0000-0000-0000-000000000001';
const path = `10000000-0000-0000-0000-000000000001/${entryId}.jpg`;
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status });
const request = (input: unknown = { entryId }, authorization: string | null = ['Bearer', 'user-token'].join(' ')) =>
  new Request('https://edge.example.invalid', {
    method: 'POST', headers: authorization ? { Authorization: authorization } : {}, body: JSON.stringify(input),
  });
const user = () => json({ id: 'verified-user' });
const target = (extra: Record<string, unknown> = {}) => json({ path, verdict: null, reason: null, scan_mode: 'enforce', ...extra });
const image = () => new Response(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }));
const recordBody = (fetcher: ReturnType<typeof vi.fn>) => {
  const call = fetcher.mock.calls.find(([url]) => String(url).endsWith('/rpc/record_one_shot_scan'));
  return call ? JSON.parse(call[1].body) : null;
};

describe('automatic one-shot scan classification', () => {
  it('passes ordinary photos, including photos with children', () => {
    expect(classifySightengine({ nudity: { none: 0.99 }, faces: [{ attributes: { age: { minor: 0.95 } } }] }))
      .toMatchObject({ verdict: 'passed', reason: null });
  });

  it.each([
    [{ nudity: { sexual_activity: 0.9 } }, 'sexual'],
    [{ nudity: { erotica: 0.95 } }, 'sexual'],
    [{ nudity: { very_suggestive: 0.6 }, faces: [{ attributes: { age: { minor: 0.8 } } }] }, 'minor_safety'],
    [{ gore: { classes: { very_bloody: 0.95 }, type: { real: 0.9 } } }, 'violence'],
    [{ violence: { classes: { firearm_threat: 0.95 } } }, 'violence'],
    [{ offensive: { nazi: 0.95 } }, 'hate'],
    [{ 'self-harm': { prob: 0.9, type: { real: 0.9 } } }, 'self_harm'],
  ])('blocks clear violations %j', (result, reason) => {
    expect(classifySightengine(result)).toMatchObject({ verdict: 'blocked', reason });
  });

  it.each([
    [{ nudity: { erotica: 0.6 } }, 'sexual'],
    [{ gore: { classes: { very_bloody: 0.95 }, type: { fake: 0.9, real: 0.1 } } }, 'violence'],
    [{ offensive: { middle_finger: 0.95 } }, 'harassment'],
    [{ nudity: { very_suggestive: 0.4 }, faces: [{ attributes: { age: { minor: 0.8 } } }] }, 'minor_safety'],
  ])('sends borderline content to human review %j', (result, reason) => {
    expect(classifySightengine(result)).toMatchObject({ verdict: 'review', reason });
  });

  it('ignores malformed provider values', () => {
    expect(classifySightengine({ nudity: { sexual_activity: 'high', erotica: Number.NaN }, faces: 'none' }))
      .toMatchObject({ verdict: 'passed' });
  });
});

describe('automatic one-shot scan endpoint', () => {
  it.each([{ entryId: '../x' }, { entryId, userId: 'foreign' }, { path }, null])('rejects arbitrary input %j', async (input) => {
    const fetcher = vi.fn();
    expect((await createScanHandler(config, fetcher)(request(input))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([null, ['Bearer', config.anonKey].join(' ')])('requires a real user session (%s)', async (authorization) => {
    const fetcher = vi.fn();
    expect((await createScanHandler(config, fetcher)(request({ entryId }, authorization))).status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('only scans the verified owner active upload resolved by the database', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(json(null));
    expect((await createScanHandler(config, fetcher)(request())).status).toBe(404);
    expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ p_entry_id: entryId, p_user_id: 'verified-user' });
  });

  it('returns an existing verdict without calling the provider again', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(target({ verdict: 'blocked', reason: 'sexual' }));
    const result = await createScanHandler(config, fetcher)(request());
    expect(await result.json()).toEqual({ verdict: 'blocked', reason: 'sexual' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('records an error verdict (fail-open) when the provider is not configured', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(target())
      .mockResolvedValueOnce(json({ verdict: 'error', reason: null }));
    const result = await createScanHandler({ ...config, sightengineSecret: '' }, fetcher)(request());
    expect(await result.json()).toEqual({ verdict: 'unavailable', reason: null });
    expect(recordBody(fetcher)).toMatchObject({ p_provider: 'none', p_verdict: 'error' });
  });

  it('sends only the image to the provider and records its verdict', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(target()).mockResolvedValueOnce(image())
      .mockResolvedValueOnce(json({ status: 'success', nudity: { sexual_display: 0.97 } }))
      .mockResolvedValueOnce(json({ verdict: 'blocked', reason: 'sexual' }));
    const result = await createScanHandler(config, fetcher)(request());
    expect(await result.json()).toEqual({ verdict: 'blocked', reason: 'sexual' });
    expect(fetcher.mock.calls[2][0]).toBe(`${config.url}/storage/v1/object/one-shot-photos/${path}`);
    const form = fetcher.mock.calls[3][1].body as FormData;
    expect(form.get('models')).toBe(SIGHTENGINE_MODELS);
    expect([...form.keys()].sort()).toEqual(['api_secret', 'api_user', 'media', 'models']);
    expect(recordBody(fetcher)).toMatchObject({ p_provider: 'sightengine', p_verdict: 'blocked', p_reason: 'sexual' });
    expect(JSON.stringify(recordBody(fetcher))).not.toContain(config.sightengineSecret);
  });

  it('fails open without leaking secrets when the provider errors', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(target()).mockResolvedValueOnce(image())
      .mockRejectedValueOnce(new Error(config.sightengineSecret))
      .mockResolvedValueOnce(json({ verdict: 'error', reason: null }));
    const result = await createScanHandler(config, fetcher)(request());
    const text = await result.text();
    expect(result.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ verdict: 'unavailable', reason: null });
    expect(text).not.toContain(config.sightengineSecret);
    expect(recordBody(fetcher)).toMatchObject({ p_verdict: 'error' });
  });

  it('skips the provider when scanning is switched off', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(user()).mockResolvedValueOnce(target({ scan_mode: 'off' }));
    expect(await (await createScanHandler(config, fetcher)(request())).json()).toEqual({ verdict: 'skipped', reason: null });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});
