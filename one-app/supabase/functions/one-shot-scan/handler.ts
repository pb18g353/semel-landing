// Automatic pre-publication scan. Fail-open by design: any provider or storage
// problem records an "error" scan and the database queues the photo for review.
type Config = {
  url: string;
  anonKey: string;
  serviceKey: string;
  sightengineUser: string;
  sightengineSecret: string;
};

export type ScanVerdict = 'passed' | 'review' | 'blocked';
export type ScanReason = 'sexual' | 'minor_safety' | 'violence' | 'self_harm' | 'hate' | 'harassment';
export type Classification = { verdict: ScanVerdict; reason: ScanReason | null; scores: Record<string, number> };

export const SIGHTENGINE_MODELS = 'nudity-2.1,violence,gore-2.0,offensive-2.0,self-harm,face-age';
const SIGHTENGINE_ENDPOINT = 'https://api.sightengine.com/1.0/check.json';
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
};
const response = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

// Blocking thresholds are deliberately high; borderline content goes to human review.
export const THRESHOLDS = {
  block: { sexual: 0.8, erotica: 0.9, gore: 0.9, violence: 0.9, hate: 0.9, selfHarm: 0.8 },
  review: { sexual: 0.4, erotica: 0.5, gore: 0.6, violence: 0.6, hate: 0.6, selfHarm: 0.5, middleFinger: 0.9 },
  minor: { face: 0.5, sexual: 0.2, verySuggestive: 0.5, reviewSuggestive: 0.3 },
};

const score = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

// deno-lint-ignore no-explicit-any
export function classifySightengine(result: any): Classification {
  const nudity = result?.nudity ?? {};
  const gore = result?.gore?.classes ?? {};
  const violence = result?.violence?.classes ?? {};
  const offensive = result?.offensive ?? {};
  const selfHarm = result?.['self-harm'] ?? {};
  const faces: unknown[] = Array.isArray(result?.faces) ? result.faces : [];
  const scores = {
    sexual: Math.max(score(nudity.sexual_activity), score(nudity.sexual_display)),
    erotica: score(nudity.erotica),
    very_suggestive: score(nudity.very_suggestive),
    minor: Math.max(0, ...faces.map((face) => score((face as { attributes?: { age?: { minor?: unknown } } })?.attributes?.age?.minor))),
    gore: Math.max(score(gore.very_bloody), score(gore.body_organ), score(gore.serious_injury), score(gore.corpse)),
    gore_real: score(result?.gore?.type?.real),
    violence: Math.max(score(violence.physical_violence), score(violence.firearm_threat)),
    hate: Math.max(score(offensive.nazi), score(offensive.supremacist), score(offensive.terrorist)),
    middle_finger: score(offensive.middle_finger),
    self_harm: score(selfHarm.prob),
    self_harm_real: score(selfHarm.type?.real),
  };
  const { block, review, minor } = THRESHOLDS;
  const minorPresent = scores.minor >= minor.face;
  const decide = (verdict: ScanVerdict, reason: ScanReason | null): Classification => ({ verdict, reason, scores });

  if (minorPresent && (scores.sexual >= minor.sexual || scores.erotica >= minor.sexual
    || scores.very_suggestive >= minor.verySuggestive)) return decide('blocked', 'minor_safety');
  if (scores.sexual >= block.sexual || scores.erotica >= block.erotica) return decide('blocked', 'sexual');
  if (scores.gore >= block.gore && scores.gore_real >= 0.5) return decide('blocked', 'violence');
  if (scores.violence >= block.violence) return decide('blocked', 'violence');
  if (scores.hate >= block.hate) return decide('blocked', 'hate');
  if (scores.self_harm_real >= block.selfHarm) return decide('blocked', 'self_harm');

  if (minorPresent && scores.very_suggestive >= minor.reviewSuggestive) return decide('review', 'minor_safety');
  if (scores.sexual >= review.sexual || scores.erotica >= review.erotica) return decide('review', 'sexual');
  if (scores.gore >= review.gore || scores.violence >= review.violence) return decide('review', 'violence');
  if (scores.hate >= review.hate) return decide('review', 'hate');
  if (scores.self_harm >= review.selfHarm) return decide('review', 'self_harm');
  if (scores.middle_finger >= review.middleFinger) return decide('review', 'harassment');
  return decide('passed', null);
}

export function createScanHandler(config: Config, requestFetch: typeof fetch = fetch) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return response(405, { error: 'POST required' });
    if (!config.url || !config.anonKey || !config.serviceKey) return response(503, { error: 'Scan service unavailable' });
    try {
      const text = await request.text();
      if (text.length > 256) return response(400, { error: 'Invalid scan request' });
      const input = JSON.parse(text);
      if (!input || Object.keys(input).length !== 1 || typeof input.entryId !== 'string' || !uuidPattern.test(input.entryId)) {
        return response(400, { error: 'Invalid scan request' });
      }
      const authorization = request.headers.get('authorization');
      if (!authorization?.startsWith('Bearer ') || authorization === ['Bearer', config.anonKey].join(' ')) {
        return response(401, { error: 'Session required' });
      }
      const verified = await requestFetch(`${config.url}/auth/v1/user`, {
        headers: { apikey: config.anonKey, Authorization: authorization },
        signal: AbortSignal.timeout(5_000),
      });
      if (!verified.ok) return response(401, { error: 'Invalid session' });
      const user = await verified.json();
      if (typeof user.id !== 'string' || user.is_anonymous) return response(401, { error: 'Invalid session' });

      const serviceHeaders = {
        apikey: config.serviceKey, Authorization: ['Bearer', config.serviceKey].join(' '), 'Content-Type': 'application/json',
      };
      const rpc = async (name: string, body: Record<string, unknown>) => {
        const result = await requestFetch(`${config.url}/rest/v1/rpc/${name}`, {
          method: 'POST', headers: serviceHeaders, body: JSON.stringify(body), signal: AbortSignal.timeout(5_000),
        });
        if (!result.ok) throw new Error(`${name} failed`);
        return result.json();
      };
      const target = await rpc('one_shot_scan_target', { p_entry_id: input.entryId, p_user_id: user.id });
      if (!target?.path) return response(404, { error: 'No active upload to scan' });
      if (target.verdict) {
        return response(200, { verdict: target.verdict === 'error' ? 'unavailable' : target.verdict, reason: target.reason ?? null });
      }
      if (target.scan_mode === 'off') return response(200, { verdict: 'skipped', reason: null });
      const record = (provider: string, verdict: string, reason: string | null, scores: Record<string, number>) =>
        rpc('record_one_shot_scan', {
          p_entry_id: input.entryId, p_user_id: user.id, p_provider: provider,
          p_verdict: verdict, p_reason: reason, p_scores: scores,
        });

      if (!config.sightengineUser || !config.sightengineSecret) {
        await record('none', 'error', null, {});
        return response(200, { verdict: 'unavailable', reason: null });
      }
      try {
        const image = await requestFetch(`${config.url}/storage/v1/object/one-shot-photos/${target.path}`, {
          headers: { apikey: config.serviceKey, Authorization: serviceHeaders.Authorization },
          signal: AbortSignal.timeout(5_000),
        });
        if (!image.ok) throw new Error('Image download failed');
        const blob = await image.blob();
        if (blob.size === 0 || blob.size > MAX_IMAGE_BYTES) throw new Error('Unexpected image size');
        // Only the image leaves the platform; no user or entry identifiers are shared.
        const form = new FormData();
        form.append('media', blob, 'photo.jpg');
        form.append('models', SIGHTENGINE_MODELS);
        form.append('api_user', config.sightengineUser);
        form.append('api_secret', config.sightengineSecret);
        const provider = await requestFetch(SIGHTENGINE_ENDPOINT, {
          method: 'POST', body: form, signal: AbortSignal.timeout(8_000),
        });
        const result = await provider.json();
        if (!provider.ok || result?.status !== 'success') throw new Error('Provider rejected the request');
        const classification = classifySightengine(result);
        const recorded = await record('sightengine', classification.verdict, classification.reason, classification.scores);
        return response(200, { verdict: recorded?.verdict ?? classification.verdict, reason: recorded?.reason ?? classification.reason });
      } catch {
        await record('sightengine', 'error', null, {}).catch(() => null);
        return response(200, { verdict: 'unavailable', reason: null });
      }
    } catch {
      return response(503, { error: 'Scan service unavailable' });
    }
  };
}
