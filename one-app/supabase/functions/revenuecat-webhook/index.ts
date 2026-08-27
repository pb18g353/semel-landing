import { createClient } from 'jsr:@supabase/supabase-js@2';

type RevenueCatEvent = {
  id?: string;
  type?: string;
  app_user_id?: string;
  product_id?: string;
  price_in_purchased_currency?: number;
  currency?: string;
};

const jsonHeaders = { 'Content-Type': 'application/json' };
const purchaseEventTypes = new Set(['INITIAL_PURCHASE', 'NON_RENEWING_PURCHASE']);

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return response(405, { error: 'Method not allowed' }, { Allow: 'POST' });
  }

  const webhookSecret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET');
  const authorization = request.headers.get('authorization');
  if (!webhookSecret || !authorization || !(await secretsMatch(authorization, `Bearer ${webhookSecret}`))) {
    return response(401, { error: 'Unauthorized' });
  }

  let payload: { event?: RevenueCatEvent };
  try {
    payload = await request.json();
  } catch {
    return response(400, { error: 'Invalid JSON' });
  }

  const event = payload.event;
  if (!event?.type || !purchaseEventTypes.has(event.type)) {
    return response(200, { processed: false });
  }
  if (!event.id || !event.app_user_id || !event.product_id) {
    return response(400, { error: 'Missing purchase event fields' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return response(500, { error: 'Missing Supabase environment variables' });

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc('record_revenuecat_purchase', {
    p_event_id: event.id,
    p_user_id: event.app_user_id,
    p_product_id: event.product_id,
    p_amount: event.price_in_purchased_currency ?? 0,
    p_currency: event.currency ?? null,
  });

  if (error) {
    console.error('Could not record RevenueCat purchase', error);
    return response(400, { error: 'Could not record purchase' });
  }

  return response(200, { processed: true, purchaseId: data });
});

function response(status: number, body: Record<string, unknown>, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...jsonHeaders, ...extraHeaders },
  });
}

async function secretsMatch(left: string, right: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(left)),
    crypto.subtle.digest('SHA-256', encoder.encode(right)),
  ]);
  const leftBytes = new Uint8Array(leftHash);
  const rightBytes = new Uint8Array(rightHash);
  return leftBytes.every((value, index) => value === rightBytes[index]);
}