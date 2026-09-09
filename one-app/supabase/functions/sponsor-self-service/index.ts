import { createClient } from 'jsr:@supabase/supabase-js@2';

type SelfServiceAction =
  | { action: 'listLocations' }
  | { action: 'listRequests' }
  | { action: 'previewQuote'; startsAt?: unknown; endsAt?: unknown }
  | {
      action: 'saveDraft';
      requestId?: unknown;
      booking?: {
        locationKey?: unknown;
        brandName?: unknown;
        challengeText?: unknown;
        rewardText?: unknown;
        startsAt?: unknown;
        endsAt?: unknown;
        participantLimit?: unknown;
      };
    }
  | { action: 'submitRequest'; requestId?: unknown }
  | { action: 'cancelRequest'; requestId?: unknown };

const localOrigins = new Set([
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
]);

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);
  if (origin && !corsHeaders) return response(403, { error: 'Origin not allowed' });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders ?? {} });
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed' }, corsHeaders, { Allow: 'POST, OPTIONS' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('authorization');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return response(500, { error: 'Missing Supabase environment variables' }, corsHeaders);
  }
  if (!authorization?.startsWith('Bearer ')) {
    return response(401, { error: 'Authentication required' }, corsHeaders);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser();
  if (userError || !userData.user?.email) {
    return response(401, { error: 'Valid email account required' }, corsHeaders);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    await ensurePartnerProfile(serviceClient, userData.user.id);
    const payload = await request.json() as SelfServiceAction;

    if (payload.action === 'listLocations') {
      const { data, error } = await serviceClient.from('locations').select('key, name').order('name');
      if (error) throw error;
      return response(200, { locations: data }, corsHeaders);
    }

    if (payload.action === 'listRequests') {
      const { data, error } = await serviceClient
        .from('sponsor_booking_requests')
        .select('*')
        .eq('partner_user_id', userData.user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return response(200, { requests: data }, corsHeaders);
    }

    if (payload.action === 'previewQuote') {
      const startsAt = parseDate(payload.startsAt, 'startsAt');
      const endsAt = parseDate(payload.endsAt, 'endsAt');
      const { data, error } = await serviceClient.rpc('calculate_sponsor_campaign_quote', {
        p_starts_at: startsAt.toISOString(),
        p_ends_at: endsAt.toISOString(),
      });
      if (error) throw error;
      return response(200, { quote: data }, corsHeaders);
    }

    if (payload.action === 'saveDraft') {
      const booking = payload.booking ?? {};
      const startsAt = parseDate(booking.startsAt, 'startsAt');
      const endsAt = parseDate(booking.endsAt, 'endsAt');
      const values = {
        partner_user_id: userData.user.id,
        location_key: requiredText(booking.locationKey, 'locationKey', 80),
        brand_name: requiredText(booking.brandName, 'brandName', 80),
        challenge_text: requiredText(booking.challengeText, 'challengeText', 240),
        reward_text: optionalText(booking.rewardText, 'rewardText', 160),
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        participant_limit: optionalPositiveInteger(booking.participantLimit, 'participantLimit'),
        updated_at: new Date().toISOString(),
      };

      if (payload.requestId) {
        const requestId = requiredUuid(payload.requestId, 'requestId');
        const { data, error } = await serviceClient
          .from('sponsor_booking_requests')
          .update(values)
          .eq('id', requestId)
          .eq('partner_user_id', userData.user.id)
          .eq('status', 'draft')
          .select()
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new RequestError(409, 'Only your own draft can be changed');
        return response(200, { request: data }, corsHeaders);
      }

      const { data, error } = await serviceClient
        .from('sponsor_booking_requests')
        .insert(values)
        .select()
        .single();
      if (error) throw error;
      return response(201, { request: data }, corsHeaders);
    }

    if (payload.action === 'submitRequest') {
      const requestId = requiredUuid(payload.requestId, 'requestId');
      const { data, error } = await serviceClient.rpc('submit_sponsor_booking_request', {
        p_request_id: requestId,
        p_partner_user_id: userData.user.id,
      });
      if (error) throw error;
      return response(200, { request: data }, corsHeaders);
    }

    if (payload.action === 'cancelRequest') {
      const requestId = requiredUuid(payload.requestId, 'requestId');
      const { data, error } = await serviceClient
        .from('sponsor_booking_requests')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('partner_user_id', userData.user.id)
        .in('status', ['draft', 'submitted'])
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new RequestError(409, 'This request can no longer be cancelled');
      return response(200, { request: data }, corsHeaders);
    }

    throw new RequestError(400, 'Unknown action');
  } catch (error) {
    if (error instanceof RequestError) return response(error.status, { error: error.message }, corsHeaders);
    const databaseError = error as { code?: string; message?: string };
    console.error('Sponsor self-service action failed', databaseError);
    const status = databaseError.code === 'P0002' ? 404 : databaseError.code === '22023' ? 409 : 400;
    return response(status, { error: databaseError.message ?? 'Sponsor self-service action failed' }, corsHeaders);
  }
});

class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function getCorsHeaders(origin: string | null): Record<string, string> | null {
  if (!origin) return {};
  const productionOrigin = Deno.env.get('SPONSOR_PORTAL_ORIGIN');
  if (!localOrigins.has(origin) && origin !== productionOrigin) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function response(
  status: number,
  body: Record<string, unknown>,
  corsHeaders: Record<string, string> | null = {},
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...(corsHeaders ?? {}), ...extraHeaders },
  });
}

function requiredText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new RequestError(400, `${field} must contain 1-${maxLength} characters`);
  }
  return value.trim();
}

function optionalText(value: unknown, field: string, maxLength: number): string | null {
  if (value === undefined || value === null || value === '') return null;
  return requiredText(value, field, maxLength);
}

function requiredUuid(value: unknown, field: string): string {
  const text = requiredText(value, field, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(text)) {
    throw new RequestError(400, `${field} must be a UUID`);
  }
  return text;
}

function parseDate(value: unknown, field: string): Date {
  const date = new Date(requiredText(value, field, 64));
  if (Number.isNaN(date.getTime())) throw new RequestError(400, `${field} must be a valid date`);
  return date;
}

function optionalPositiveInteger(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(number) || number <= 0) throw new RequestError(400, `${field} must be a positive integer`);
  return number;
}

async function ensurePartnerProfile(serviceClient: ReturnType<typeof createClient>, userId: string) {
  const { data, error } = await serviceClient.from('users').select('id').eq('id', userId).maybeSingle();
  if (error) throw error;
  if (data) return;

  const { error: insertError } = await serviceClient.from('users').insert({
    id: userId,
    username: `sponsor_${userId.replaceAll('-', '').slice(0, 16)}`,
    timezone: 'Europe/Zurich',
  });
  if (insertError && insertError.code !== '23505') throw insertError;
}