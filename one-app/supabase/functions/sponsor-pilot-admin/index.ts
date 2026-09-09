import { createClient } from 'jsr:@supabase/supabase-js@2';

type CampaignStatus = 'draft' | 'published' | 'completed' | 'cancelled';
type AdminAction =
  | { action: 'listCampaigns' }
  | { action: 'listBookingRequests' }
  | { action: 'listLocations' }
  | {
      action: 'createCampaign';
      campaign: {
        locationKey?: unknown;
        brandName?: unknown;
        challengeText?: unknown;
        rewardText?: unknown;
        startsAt?: unknown;
        endsAt?: unknown;
        participantLimit?: unknown;
        partnerEmail?: unknown;
      };
    }
  | { action: 'assignPartnerByEmail'; campaignId?: unknown; partnerEmail?: unknown }
  | { action: 'reviewBookingRequest'; requestId?: unknown; decision?: unknown; reviewNote?: unknown }
  | { action: 'updateCampaignStatus'; campaignId?: unknown; status?: unknown };

const allowedOrigins = new Set([
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
]);
const transitions: Record<CampaignStatus, CampaignStatus[]> = {
  draft: ['published', 'cancelled'],
  published: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

Deno.serve(async (request) => {
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);
  if (origin && !corsHeaders) return response(403, { error: 'Origin not allowed' });
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders ?? {} });
  }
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
  if (userError || !userData.user) {
    return response(401, { error: 'Invalid session' }, corsHeaders);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: operator, error: operatorError } = await serviceClient
    .from('sponsor_operators')
    .select('user_id')
    .eq('user_id', userData.user.id)
    .maybeSingle();
  if (operatorError) {
    console.error('Could not verify sponsor operator', operatorError);
    return response(500, { error: 'Could not verify operator' }, corsHeaders);
  }
  if (!operator) return response(403, { error: 'Sponsor operator access required' }, corsHeaders);

  let payload: AdminAction;
  try {
    payload = await request.json();
  } catch {
    return response(400, { error: 'Invalid JSON' }, corsHeaders);
  }

  try {
    if (payload.action === 'listCampaigns') {
      const { data, error } = await serviceClient
        .from('sponsor_campaigns')
        .select('id, location_key, brand_name, challenge_text, reward_text, starts_at, ends_at, participant_limit, status, partner_user_id, created_at')
        .order('starts_at', { ascending: false });
      if (error) throw error;
      return response(200, { campaigns: data }, corsHeaders);
    }

    if (payload.action === 'listBookingRequests') {
      const { data, error } = await serviceClient
        .from('sponsor_booking_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return response(200, { requests: data }, corsHeaders);
    }

    if (payload.action === 'listLocations') {
      const { data, error } = await serviceClient.from('locations').select('key, name').order('name');
      if (error) throw error;
      return response(200, { locations: data }, corsHeaders);
    }

    if (payload.action === 'createCampaign') {
      const campaign = payload.campaign ?? {};
      const startsAt = parseDate(campaign.startsAt, 'startsAt');
      const endsAt = parseDate(campaign.endsAt, 'endsAt');
      if (endsAt <= startsAt) throw new RequestError(400, 'End time must be after start time');

      const partnerEmail = optionalText(campaign.partnerEmail, 'partnerEmail', 254);
      const partnerUserId = partnerEmail
        ? await findUserIdByEmail(serviceClient, partnerEmail)
        : null;
      const participantLimit = optionalPositiveInteger(campaign.participantLimit, 'participantLimit');
      const { data, error } = await serviceClient
        .from('sponsor_campaigns')
        .insert({
          location_key: requiredText(campaign.locationKey, 'locationKey', 80),
          brand_name: requiredText(campaign.brandName, 'brandName', 80),
          challenge_text: requiredText(campaign.challengeText, 'challengeText', 240),
          reward_text: optionalText(campaign.rewardText, 'rewardText', 160),
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
          participant_limit: participantLimit,
          partner_user_id: partnerUserId,
          status: 'draft',
        })
        .select()
        .single();
      if (error) throw error;
      return response(201, { campaign: data }, corsHeaders);
    }

    if (payload.action === 'assignPartnerByEmail') {
      const campaignId = requiredUuid(payload.campaignId, 'campaignId');
      const partnerEmail = requiredText(payload.partnerEmail, 'partnerEmail', 254);
      const partnerUserId = await findUserIdByEmail(serviceClient, partnerEmail);
      const { data, error } = await serviceClient
        .from('sponsor_campaigns')
        .update({ partner_user_id: partnerUserId })
        .eq('id', campaignId)
        .in('status', ['draft', 'published'])
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new RequestError(409, 'Only draft or published campaigns can be reassigned');
      return response(200, { campaign: data }, corsHeaders);
    }

    if (payload.action === 'updateCampaignStatus') {
      const campaignId = requiredUuid(payload.campaignId, 'campaignId');
      const requestedStatus = requiredStatus(payload.status);
      const { data: current, error: readError } = await serviceClient
        .from('sponsor_campaigns')
        .select('status')
        .eq('id', campaignId)
        .maybeSingle();
      if (readError) throw readError;
      if (!current) throw new RequestError(404, 'Campaign not found');
      const currentStatus = current.status as CampaignStatus;
      if (!transitions[currentStatus].includes(requestedStatus)) {
        throw new RequestError(409, `Cannot change campaign from ${currentStatus} to ${requestedStatus}`);
      }
      const { data, error } = await serviceClient
        .from('sponsor_campaigns')
        .update({ status: requestedStatus })
        .eq('id', campaignId)
        .eq('status', currentStatus)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new RequestError(409, 'Campaign changed concurrently; reload and try again');
      return response(200, { campaign: data }, corsHeaders);
    }

    if (payload.action === 'reviewBookingRequest') {
      const requestId = requiredUuid(payload.requestId, 'requestId');
      const decision = requiredText(payload.decision, 'decision', 8);
      if (!['approved', 'rejected'].includes(decision)) throw new RequestError(400, 'Invalid booking decision');
      const reviewNote = optionalText(payload.reviewNote, 'reviewNote', 500);
      const { data, error } = await serviceClient.rpc('review_sponsor_booking_request', {
        p_request_id: requestId,
        p_operator_id: userData.user.id,
        p_decision: decision,
        p_review_note: reviewNote,
      });
      if (error) throw error;
      return response(200, { request: data }, corsHeaders);
    }

    throw new RequestError(400, 'Unknown action');
  } catch (error) {
    if (error instanceof RequestError) return response(error.status, { error: error.message }, corsHeaders);
    const databaseError = error as { code?: string; message?: string };
    console.error('Sponsor admin action failed', databaseError);
    if (databaseError.code === '23P01') {
      return response(409, { error: 'A published campaign already overlaps this location and time' }, corsHeaders);
    }
    return response(400, { error: databaseError.message ?? 'Sponsor admin action failed' }, corsHeaders);
  }
});

class RequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function getCorsHeaders(origin: string | null): Record<string, string> | null {
  if (!origin) return {};
  if (!allowedOrigins.has(origin)) return null;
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
  if (!Number.isInteger(number) || number <= 0) {
    throw new RequestError(400, `${field} must be a positive integer`);
  }
  return number;
}

function requiredStatus(value: unknown): CampaignStatus {
  if (typeof value !== 'string' || !['draft', 'published', 'completed', 'cancelled'].includes(value)) {
    throw new RequestError(400, 'Invalid campaign status');
  }
  return value as CampaignStatus;
}

async function findUserIdByEmail(serviceClient: ReturnType<typeof createClient>, email: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  let page = 1;
  while (page <= 10) {
    const { data, error } = await serviceClient.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === normalizedEmail);
    if (user) return user.id;
    if (data.users.length < 1000) break;
    page += 1;
  }
  throw new RequestError(404, 'No registered user found for this partner email');
}