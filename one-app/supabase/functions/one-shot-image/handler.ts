type Config = { url: string; anonKey: string; serviceKey: string };
const photoPathPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
const brandMediaPathPattern = /^brand\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|mp4)$/;
const messagePathPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/messages\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
};
const response = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

export function createImageHandler(config: Config, requestFetch: typeof fetch = fetch) {
  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return response(405, { error: 'POST required' });
    if (!config.url || !config.anonKey || !config.serviceKey) return response(503, { error: 'Image service unavailable' });
    try {
      const text = await request.text();
      if (text.length > 256) return response(400, { error: 'Invalid image request' });
      const input = JSON.parse(text);
      if (!input || Object.keys(input).length !== 1 || typeof input.path !== 'string'
        || (!photoPathPattern.test(input.path) && !brandMediaPathPattern.test(input.path) && !messagePathPattern.test(input.path))) {
        return response(400, { error: 'Invalid image request' });
      }
      const isBrandMedia = brandMediaPathPattern.test(input.path);
      const isMessage = messagePathPattern.test(input.path);
      let userId: string | null = null;
      const authorization = request.headers.get('authorization');
      if (authorization && authorization !== ['Bearer', config.anonKey].join(' ')) {
        if (!authorization.startsWith('Bearer ')) return response(401, { error: 'Invalid session' });
        const verified = await requestFetch(`${config.url}/auth/v1/user`, {
          headers: { apikey: config.anonKey, Authorization: authorization },
          signal: AbortSignal.timeout(10_000),
        });
        if (!verified.ok) return response(401, { error: 'Invalid session' });
        const user = await verified.json();
        if (typeof user.id !== 'string' || user.is_anonymous) return response(401, { error: 'Invalid session' });
        userId = user.id;
      }
      const serviceHeaders = {
        apikey: config.serviceKey, Authorization: ['Bearer', config.serviceKey].join(' '), 'Content-Type': 'application/json',
      };
      const started = Date.now();
      const bucket = isMessage ? 'one-shot-messages' : isBrandMedia ? 'one-shot-brand-media' : 'one-shot-photos';
      const resolver = isMessage ? 'resolve_one_shot_message_image' : isBrandMedia ? 'resolve_one_shot_brand_media' : 'resolve_one_shot_image';
      const lookup = await requestFetch(`${config.url}/rest/v1/rpc/${resolver}`, {
        method: 'POST', headers: serviceHeaders, body: JSON.stringify({ p_path: input.path, p_user_id: userId }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!lookup.ok) return response(503, { error: 'Image service unavailable' });
      const permission = await lookup.json();
      if (!permission || permission.path !== input.path || (permission.bucket && permission.bucket !== bucket)) {
        return response(404, { error: 'Media unavailable' });
      }
      const serverNow = Date.parse(permission.server_now);
      const cutoff = Date.parse(permission.expires_at);
      // Subtract the entire lookup round trip and a second for Storage rounding.
      const expiresIn = Math.min(60, Math.floor((cutoff - serverNow - (Date.now() - started)) / 1000) - 1);
      if (!Number.isFinite(expiresIn) || expiresIn < 1) return response(404, { error: 'Photo unavailable' });
      const signed = await requestFetch(`${config.url}/storage/v1/object/sign/${bucket}/${permission.path}`, {
        method: 'POST', headers: serviceHeaders, body: JSON.stringify({ expiresIn }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!signed.ok) return response(503, { error: 'Image service unavailable' });
      const result = await signed.json();
      const expectedPath = `/object/sign/${bucket}/${permission.path}`;
      const signedUrl = new URL(`${config.url}/storage/v1${result.signedURL}`);
      if (signedUrl.pathname !== `/storage/v1${expectedPath}`) throw new Error('Unexpected signing response');
      const token = signedUrl.searchParams.get('token')?.split('.')[1];
      if (!token) throw new Error('Missing signature');
      const payload = token.replace(/-/g, '+').replace(/_/g, '/');
      const paddedPayload = payload + '='.repeat((4 - (payload.length % 4)) % 4);
      const expiration = JSON.parse(atob(paddedPayload)).exp * 1000;
      // Do not release a token minted too late or with a longer lifetime by Storage.
      const validForMs = Math.min(expiration, cutoff) - serverNow - (Date.now() - started);
      if (!Number.isFinite(expiration) || expiration > cutoff || validForMs <= 0) {
        return response(404, { error: 'Photo unavailable' });
      }
      return response(200, { signedUrl: signedUrl.href, validForMs: Math.min(60_000, validForMs) });
    } catch {
      return response(503, { error: 'Image service unavailable' });
    }
  };
}
