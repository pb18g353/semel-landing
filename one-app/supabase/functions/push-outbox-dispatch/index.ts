import { createClient } from 'jsr:@supabase/supabase-js@2';

type OutboxMessage = {
  id: string;
  token: string | null;
  title: string;
  body: string;
};

type ExpoTicket = {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
};

const jsonHeaders = { 'Content-Type': 'application/json' };
const permanentExpoErrors = new Set(['DeviceNotRegistered']);

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...jsonHeaders, Allow: 'POST' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase environment variables' }), {
      status: 500,
      headers: jsonHeaders,
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.rpc('claim_push_outbox_batch', { p_limit: 25 });

  if (error) {
    console.error('Could not claim push messages', error);
    return new Response(JSON.stringify({ error: 'Could not claim push messages' }), {
      status: 500,
      headers: jsonHeaders,
    });
  }

  const messages = (data ?? []) as OutboxMessage[];
  const results = await Promise.allSettled(messages.map((message) => dispatchMessage(supabase, message)));
  const failed = results.filter((result) => result.status === 'rejected').length;

  return new Response(JSON.stringify({ claimed: messages.length, failed }), {
    status: failed > 0 ? 207 : 200,
    headers: jsonHeaders,
  });
});

async function dispatchMessage(
  supabase: ReturnType<typeof createClient>,
  message: OutboxMessage,
): Promise<void> {
  if (!message.token) {
    await markFailed(supabase, message.id, 'No registered push token', true);
    return;
  }

  try {
    const headers: Record<string, string> = { ...jsonHeaders, Accept: 'application/json' };
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
    if (expoAccessToken) headers.Authorization = `Bearer ${expoAccessToken}`;

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        to: message.token,
        title: message.title,
        body: message.body,
        sound: 'default',
        channelId: 'queue',
        data: { type: 'queue-ready' },
      }),
    });

    if (!response.ok) {
      const responseBody = await response.text();
      await markFailed(supabase, message.id, `Expo HTTP ${response.status}: ${responseBody}`, false);
      return;
    }

    const payload = (await response.json()) as { data?: ExpoTicket };
    const ticket = payload.data;
    if (ticket?.status === 'ok') {
      const { error } = await supabase.rpc('mark_push_outbox_sent', {
        p_id: message.id,
        p_ticket_id: ticket.id ?? null,
      });
      if (error) throw error;
      return;
    }

    const expoError = ticket?.details?.error;
    await markFailed(
      supabase,
      message.id,
      ticket?.message ?? expoError ?? 'Invalid Expo response',
      expoError ? permanentExpoErrors.has(expoError) : false,
    );
  } catch (error) {
    await markFailed(supabase, message.id, error instanceof Error ? error.message : String(error), false);
  }
}

async function markFailed(
  supabase: ReturnType<typeof createClient>,
  id: string,
  errorMessage: string,
  permanent: boolean,
): Promise<void> {
  const { error } = await supabase.rpc('mark_push_outbox_failed', {
    p_id: id,
    p_error: errorMessage,
    p_permanent: permanent,
  });
  if (error) throw error;
}