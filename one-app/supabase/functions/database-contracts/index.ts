import { createClient } from 'jsr:@supabase/supabase-js@2';

const jsonHeaders = { 'Content-Type': 'application/json' };

async function runQueueIsolationE2e(
  supabaseUrl: string,
  anonKey: string,
  serviceClient: ReturnType<typeof createClient>,
) {
  const suffix = crypto.randomUUID();
  const password = `E2e-${crypto.randomUUID()}!`;
  const users = [
    { email: `bern-${suffix}@e2e.invalid`, username: `e2e_bern_${suffix.slice(0, 8)}`, location: 'bern' },
    { email: `gurten-${suffix}@e2e.invalid`, username: `e2e_gurten_${suffix.slice(0, 8)}`, location: 'gurtenfestival' },
  ];
  const userIds: string[] = [];
  const storagePaths: string[] = [];

  try {
    const flows: Array<{
      userId: string;
      location: string;
      queueId: string;
      slotId: string;
      storagePath: string;
      publicUrl: string;
      userClient: ReturnType<typeof createClient>;
    }> = [];
    for (const testUser of users) {
      const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
        email: testUser.email,
        password,
        email_confirm: true,
      });
      if (createError || !created.user) throw createError ?? new Error('Test user was not created');
      userIds.push(created.user.id);

      const { error: profileError } = await serviceClient.from('users').insert({
        id: created.user.id,
        username: testUser.username,
        timezone: 'Europe/Zurich',
      });
      if (profileError) throw profileError;

      const userClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: signInError } = await userClient.auth.signInWithPassword({
        email: testUser.email,
        password,
      });
      if (signInError) throw signInError;

      const { data: queueEntry, error: joinError } = await userClient.rpc('join_queue', {
        p_region: testUser.location,
      });
      if (joinError || !queueEntry) throw joinError ?? new Error('Queue entry was not created');

      const { data: slot, error: activateError } = await userClient.rpc('activate_slot', {
        p_queue_id: queueEntry.id,
      });
      if (activateError || !slot) throw activateError ?? new Error('Slot was not activated');

      const storagePath = `${created.user.id}/${slot.id}.jpg`;
      storagePaths.push(storagePath);
      const { error: uploadError } = await userClient.storage
        .from('photos')
        .upload(storagePath, new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), {
          contentType: 'image/jpeg',
          upsert: true,
        });
      if (uploadError) throw uploadError;

      const { data: publicUrl } = userClient.storage.from('photos').getPublicUrl(storagePath);
      flows.push({
        userId: created.user.id,
        location: testUser.location,
        queueId: queueEntry.id,
        slotId: slot.id,
        storagePath,
        publicUrl: publicUrl.publicUrl,
        userClient,
      });
    }

    const { data: simultaneousSlots, error: simultaneousError } = await serviceClient
      .from('slots')
      .select('id, region, status')
      .in('id', flows.map((flow) => flow.slotId));
    if (simultaneousError) throw simultaneousError;
    const simultaneousActivation = flows.every((flow) => simultaneousSlots?.some((slot) =>
      slot.id === flow.slotId && slot.region === flow.location && slot.status === 'active'
    ));
    if (!simultaneousActivation) throw new Error('Regional slots were not active simultaneously');

    for (const flow of flows) {
      const { data: finished, error: finishError } = await flow.userClient.rpc('finish_slot', {
        p_slot_id: flow.slotId,
        p_storage_url: flow.publicUrl,
        p_city: flow.location === 'bern' ? 'Bern' : 'Köniz',
        p_country: 'Switzerland',
        p_latitude: null,
        p_longitude: null,
      });
      if (finishError || !finished) throw finishError ?? new Error('Slot was not finished');
    }

    const [{ data: queueRows, error: queueError }, { data: slotRows, error: slotError }, { data: photoRows, error: photoError }] = await Promise.all([
      serviceClient.from('queue').select('id, user_id, region, status').in('user_id', userIds),
      serviceClient.from('slots').select('id, user_id, region, status').in('user_id', userIds),
      serviceClient.from('photos').select('slot_id, user_id, region').in('user_id', userIds),
    ]);
    if (queueError || slotError || photoError) throw queueError ?? slotError ?? photoError;

    return {
      simultaneousActivation,
      independentQueues: flows.every((flow) => queueRows?.some((row) =>
        row.id === flow.queueId && row.region === flow.location && row.status === 'completed'
      )),
      independentSlots: flows.every((flow) => slotRows?.some((row) =>
        row.id === flow.slotId && row.region === flow.location && row.status === 'completed'
      )),
      photosInCorrectFeeds: flows.every((flow) => photoRows?.some((row) =>
        row.slot_id === flow.slotId && row.region === flow.location
      )),
      testedLocations: flows.map((flow) => flow.location),
    };
  } finally {
    let cleanupError: unknown;
    if (storagePaths.length > 0) {
      const { error: removeError } = await serviceClient.storage.from('photos').remove(storagePaths);
      cleanupError = removeError ?? cleanupError;
    }
    for (const userId of userIds) {
      const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
      cleanupError = deleteError ?? cleanupError;
    }
    if (cleanupError) throw cleanupError;
  }
}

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
  const body = await request.json().catch(() => ({})) as { runE2e?: boolean };
  const { data, error } = await supabase.rpc('check_database_contracts');

  if (error) {
    console.error('Database contract check failed', error);
    return new Response(JSON.stringify({ error: 'Database contract check failed' }), {
      status: 500,
      headers: jsonHeaders,
    });
  }

  let e2e;
  if (body.runE2e) {
    const e2eSecret = Deno.env.get('ONE_APP_E2E_SECRET');
    if (!e2eSecret || request.headers.get('x-e2e-secret') !== e2eSecret) {
      return new Response(JSON.stringify({ error: 'E2E mode is not authorized' }), {
        status: 403,
        headers: jsonHeaders,
      });
    }

    const anonKey = request.headers.get('apikey');
    if (!anonKey) {
      return new Response(JSON.stringify({ error: 'Missing API key for E2E client' }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    try {
      e2e = await runQueueIsolationE2e(supabaseUrl, anonKey, supabase);
    } catch (e2eError) {
      console.error('Queue isolation E2E failed', e2eError);
      return new Response(JSON.stringify({ error: 'Queue isolation E2E failed' }), {
        status: 500,
        headers: jsonHeaders,
      });
    }
  }

  return new Response(JSON.stringify({ checks: data, e2e }), { headers: jsonHeaders });
});