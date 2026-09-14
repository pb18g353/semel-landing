import { createClient } from 'jsr:@supabase/supabase-js@2';

const jsonHeaders = { 'Content-Type': 'application/json' };

async function cleanupStaleSponsorE2e(serviceClient: ReturnType<typeof createClient>) {
  const { data: campaigns, error: campaignError } = await serviceClient
    .from('sponsor_campaigns')
    .select('id, partner_user_id')
    .eq('brand_name', 'ONE APP E2E')
    .lt('created_at', new Date(Date.now() - 60_000).toISOString());
  if (campaignError) throw campaignError;

  const campaignIds = campaigns?.map((campaign) => campaign.id) ?? [];
  if (campaignIds.length === 0) return;

  const { data: photos, error: photoError } = await serviceClient
    .from('photos')
    .select('user_id')
    .in('sponsor_campaign_id', campaignIds);
  if (photoError) throw photoError;

  const { error: redemptionError } = await serviceClient
    .from('sponsor_reward_redemptions')
    .delete()
    .in('campaign_id', campaignIds);
  if (redemptionError) throw redemptionError;

  const { error: stalePhotoError } = await serviceClient
    .from('photos')
    .delete()
    .in('sponsor_campaign_id', campaignIds);
  if (stalePhotoError) throw stalePhotoError;

  const staleUserIds = new Set([
    ...(photos?.map((photo) => photo.user_id) ?? []),
    ...(campaigns?.map((campaign) => campaign.partner_user_id).filter(Boolean) ?? []),
  ]);
  for (const userId of staleUserIds) {
    const { error: userError } = await serviceClient.auth.admin.deleteUser(userId);
    if (userError && !userError.message.includes('User not found')) throw userError;

    const { error: profileError } = await serviceClient.from('users').delete().eq('id', userId);
    if (profileError) throw profileError;
  }

  const { error: deleteCampaignError } = await serviceClient
    .from('sponsor_campaigns')
    .delete()
    .in('id', campaignIds);
  if (deleteCampaignError) throw deleteCampaignError;
}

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
  let campaignId: string | null = null;

  try {
    await cleanupStaleSponsorE2e(serviceClient);

    const { data: campaign, error: campaignError } = await serviceClient
      .from('sponsor_campaigns')
      .insert({
        location_key: 'bern',
        brand_name: 'ONE APP E2E',
        challenge_text: 'Capture a test moment in Bern',
        reward_text: 'E2E reward',
        starts_at: new Date(Date.now() - 60_000).toISOString(),
        ends_at: new Date(Date.now() + 10 * 60_000).toISOString(),
        participant_limit: 2,
        status: 'published',
      })
      .select('id')
      .single();
    if (campaignError || !campaign) throw campaignError ?? new Error('Sponsor campaign was not created');
    campaignId = campaign.id;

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

    const { data: partnerUser, error: partnerCreateError } = await serviceClient.auth.admin.createUser({
      email: `partner-${suffix}@e2e.invalid`,
      password,
      email_confirm: true,
    });
    if (partnerCreateError || !partnerUser.user) {
      throw partnerCreateError ?? new Error('Partner test user was not created');
    }
    userIds.push(partnerUser.user.id);

    const { error: partnerProfileError } = await serviceClient.from('users').insert({
      id: partnerUser.user.id,
      username: `e2e_partner_${suffix.slice(0, 8)}`,
      timezone: 'Europe/Zurich',
    });
    if (partnerProfileError) throw partnerProfileError;

    const partnerClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: partnerSignInError } = await partnerClient.auth.signInWithPassword({
      email: `partner-${suffix}@e2e.invalid`,
      password,
    });
    if (partnerSignInError) throw partnerSignInError;

    const { error: partnerAssignmentError } = await serviceClient
      .from('sponsor_campaigns')
      .update({ partner_user_id: partnerUser.user.id })
      .eq('id', campaign.id);
    if (partnerAssignmentError) throw partnerAssignmentError;

    const { data: abandonedEntry, error: abandonedJoinError } = await partnerClient.rpc('join_queue', {
      p_region: 'bern',
    });
    if (abandonedJoinError || !abandonedEntry) {
      throw abandonedJoinError ?? new Error('Abandoned sponsor queue entry was not created');
    }
    const { data: leftQueue, error: abandonedLeaveError } = await partnerClient.rpc('leave_queue', {
      p_region: 'bern',
    });
    if (abandonedLeaveError || !leftQueue) {
      throw abandonedLeaveError ?? new Error('Sponsor queue entry was not abandoned');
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
      serviceClient
        .from('photos')
        .select('id, slot_id, user_id, region, sponsored, sponsor_campaign_id')
        .in('user_id', userIds),
    ]);
    if (queueError || slotError || photoError) throw queueError ?? slotError ?? photoError;

    const bernFlow = flows.find((flow) => flow.location === 'bern');
    const gurtenFlow = flows.find((flow) => flow.location === 'gurtenfestival');
    const bernPhoto = photoRows?.find((row) => row.slot_id === bernFlow?.slotId);
    if (!bernFlow || !gurtenFlow || !bernPhoto) throw new Error('Sponsor reward test data is incomplete');

    const [firstClaim, repeatedClaim] = await Promise.all([
      bernFlow.userClient.rpc('redeem_sponsor_reward', { p_photo_id: bernPhoto.id }),
      bernFlow.userClient.rpc('redeem_sponsor_reward', { p_photo_id: bernPhoto.id }),
    ]);
    if (firstClaim.error || repeatedClaim.error || !firstClaim.data || !repeatedClaim.data) {
      throw firstClaim.error ?? repeatedClaim.error ?? new Error('Sponsor reward was not claimed');
    }

    const { error: foreignClaimError } = await gurtenFlow.userClient.rpc('redeem_sponsor_reward', {
      p_photo_id: bernPhoto.id,
    });
    const { data: redemptionRows, error: redemptionError } = await serviceClient
      .from('sponsor_reward_redemptions')
      .select('id, campaign_id, photo_id, user_id, claim_code')
      .eq('campaign_id', campaignId);
    if (redemptionError) throw redemptionError;

    const { data: dashboardBefore, error: dashboardBeforeError } = await partnerClient.rpc(
      'get_partner_campaign_dashboard',
    );
    if (dashboardBeforeError) throw dashboardBeforeError;

    const claimCode = redemptionRows?.[0]?.claim_code;
    if (!claimCode) throw new Error('Sponsor reward claim code is missing');
    const [firstConfirmation, repeatedConfirmation] = await Promise.all([
      partnerClient.rpc('confirm_sponsor_reward_claim', { p_claim_code: claimCode.toLowerCase() }),
      partnerClient.rpc('confirm_sponsor_reward_claim', { p_claim_code: ` ${claimCode} ` }),
    ]);
    if (
      firstConfirmation.error
      || repeatedConfirmation.error
      || !firstConfirmation.data
      || !repeatedConfirmation.data
    ) {
      throw firstConfirmation.error
        ?? repeatedConfirmation.error
        ?? new Error('Sponsor reward claim was not confirmed');
    }

    const { error: unauthorizedConfirmationError } = await gurtenFlow.userClient.rpc(
      'confirm_sponsor_reward_claim',
      { p_claim_code: claimCode },
    );
    const { data: dashboardAfter, error: dashboardAfterError } = await partnerClient.rpc(
      'get_partner_campaign_dashboard',
    );
    if (dashboardAfterError) throw dashboardAfterError;

    const beforeMetrics = dashboardBefore?.[0];
    const afterMetrics = dashboardAfter?.[0];
    const { data: campaignQueueRows, error: campaignQueueError } = await serviceClient
      .from('queue')
      .select('id, sponsor_campaign_id, status, exit_reason')
      .eq('sponsor_campaign_id', campaignId);
    if (campaignQueueError) throw campaignQueueError;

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
      sponsorCampaignAssigned: flows.every((flow) => photoRows?.some((row) =>
        row.slot_id === flow.slotId
        && row.sponsored === (flow.location === 'bern')
        && row.sponsor_campaign_id === (flow.location === 'bern' ? campaignId : null)
      )),
      rewardClaimIdempotent:
        firstClaim.data.id === repeatedClaim.data.id
        && firstClaim.data.claim_code === repeatedClaim.data.claim_code
        && redemptionRows?.length === 1,
      rewardClaimBoundToOwner:
        foreignClaimError?.code === '42501'
        && redemptionRows?.[0]?.user_id === bernFlow.userId
        && redemptionRows?.[0]?.photo_id === bernPhoto.id,
      partnerDashboardScoped:
        dashboardBefore?.length === 1
        && beforeMetrics?.campaign_id === campaignId
        && beforeMetrics?.queue_joins === 2
        && beforeMetrics?.abandoned_joins === 1
        && beforeMetrics?.participants === 1
        && beforeMetrics?.completed_photos === 1
        && beforeMetrics?.claimed_rewards === 1
        && beforeMetrics?.redeemed_rewards === 0,
      sponsorQueueConversionTracked:
        campaignQueueRows?.length === 2
        && campaignQueueRows.some((entry) =>
          entry.id === abandonedEntry.id
          && entry.status === 'expired'
          && entry.exit_reason === 'user_left'
        )
        && campaignQueueRows.some((entry) =>
          entry.status === 'completed' && entry.exit_reason === 'completed'
        ),
      partnerConfirmationIdempotent:
        firstConfirmation.data.id === repeatedConfirmation.data.id
        && firstConfirmation.data.redeemed_at === repeatedConfirmation.data.redeemed_at
        && afterMetrics?.redeemed_rewards === 1,
      partnerConfirmationProtected: unauthorizedConfirmationError?.code === '42501',
      testedLocations: flows.map((flow) => flow.location),
    };
  } finally {
    let cleanupError: unknown;
    if (campaignId) {
      const { error: redemptionDeleteError } = await serviceClient
        .from('sponsor_reward_redemptions')
        .delete()
        .eq('campaign_id', campaignId);
      cleanupError = redemptionDeleteError ?? cleanupError;
    }
    if (storagePaths.length > 0) {
      const { error: removeError } = await serviceClient.storage.from('photos').remove(storagePaths);
      cleanupError = removeError ?? cleanupError;
    }
    for (const userId of userIds) {
      const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
      cleanupError = deleteError ?? cleanupError;
    }
    if (campaignId) {
      const { error: campaignDeleteError } = await serviceClient
        .from('sponsor_campaigns')
        .delete()
        .eq('id', campaignId);
      cleanupError = campaignDeleteError ?? cleanupError;
    }
    if (cleanupError) throw cleanupError;
  }
}

async function runSponsorAdminAuthorizationE2e(
  supabaseUrl: string,
  anonKey: string,
  serviceClient: ReturnType<typeof createClient>,
) {
  const suffix = crypto.randomUUID();
  const password = `E2e-${crypto.randomUUID()}!`;
  const userIds: string[] = [];

  try {
    const sessions = [];
    for (const role of ['user', 'operator']) {
      const email = `sponsor-admin-${role}-${suffix}@e2e.invalid`;
      const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createError || !created.user) throw createError ?? new Error('Admin E2E user was not created');
      userIds.push(created.user.id);

      const client = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: signedIn, error: signInError } = await client.auth.signInWithPassword({ email, password });
      if (signInError || !signedIn.session) throw signInError ?? new Error('Admin E2E user could not sign in');
      sessions.push({ userId: created.user.id, token: signedIn.session.access_token });
    }

    const { error: operatorError } = await serviceClient
      .from('sponsor_operators')
      .insert({ user_id: sessions[1].userId });
    if (operatorError) throw operatorError;

    const endpoint = `${supabaseUrl}/functions/v1/sponsor-pilot-admin`;
    const invoke = (token: string) => fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'listCampaigns' }),
    });
    const [userResponse, operatorResponse] = await Promise.all([
      invoke(sessions[0].token),
      invoke(sessions[1].token),
    ]);
    const operatorPayload = await operatorResponse.json() as { campaigns?: unknown[] };

    return {
      sponsorAdminRejectsNonOperator: userResponse.status === 403,
      sponsorAdminAllowsOperator: operatorResponse.ok && Array.isArray(operatorPayload.campaigns),
    };
  } finally {
    if (userIds.length > 0) {
      const { error: operatorDeleteError } = await serviceClient
        .from('sponsor_operators')
        .delete()
        .in('user_id', userIds);
      if (operatorDeleteError) throw operatorDeleteError;
    }
    for (const userId of userIds) {
      const { error: deleteError } = await serviceClient.auth.admin.deleteUser(userId);
      if (deleteError && !deleteError.message.includes('User not found')) throw deleteError;
    }
  }
}

async function runSponsorSelfServiceE2e(
  supabaseUrl: string,
  anonKey: string,
  serviceClient: ReturnType<typeof createClient>,
) {
  const suffix = crypto.randomUUID();
  const password = `E2e-${crypto.randomUUID()}!`;
  const userIds: string[] = [];
  let requestId: string | null = null;
  let campaignId: string | null = null;

  try {
    const sessions: Array<{ userId: string; token: string; role: string }> = [];
    for (const role of ['sponsor', 'stranger', 'operator']) {
      const email = `self-service-${role}-${suffix}@e2e.invalid`;
      const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createError || !created.user) throw createError ?? new Error('Self-service E2E user was not created');
      userIds.push(created.user.id);

      const client = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: signedIn, error: signInError } = await client.auth.signInWithPassword({ email, password });
      if (signInError || !signedIn.session) throw signInError ?? new Error('Self-service E2E user could not sign in');
      sessions.push({ userId: created.user.id, token: signedIn.session.access_token, role });
    }

    const sponsor = sessions.find((session) => session.role === 'sponsor')!;
    const stranger = sessions.find((session) => session.role === 'stranger')!;
    const operator = sessions.find((session) => session.role === 'operator')!;
    const { error: operatorError } = await serviceClient
      .from('sponsor_operators')
      .insert({ user_id: operator.userId });
    if (operatorError) throw operatorError;

    const selfServiceEndpoint = `${supabaseUrl}/functions/v1/sponsor-self-service`;
    const adminEndpoint = `${supabaseUrl}/functions/v1/sponsor-pilot-admin`;
    const invoke = async (endpoint: string, token: string, body: Record<string, unknown>) => {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      return { response, payload };
    };

    const start = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000 + Math.floor(Math.random() * 3600_000));
    const end = new Date(start.getTime() + 10 * 60_000);
    const created = await invoke(selfServiceEndpoint, sponsor.token, {
      action: 'saveDraft',
      booking: {
        locationKey: 'zurich',
        brandName: 'ONE APP SELF SERVICE E2E',
        challengeText: 'Capture a scheduled sponsor moment',
        rewardText: 'E2E reward',
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        participantLimit: 50,
      },
    });
    if (!created.response.ok) throw new Error(`Could not create self-service draft: ${JSON.stringify(created.payload)}`);
    requestId = created.payload.request?.id;
    if (!requestId) throw new Error('Self-service draft returned no request ID');

    const submitted = await invoke(selfServiceEndpoint, sponsor.token, {
      action: 'submitRequest',
      requestId,
    });
    if (!submitted.response.ok) throw new Error(`Could not submit self-service request: ${JSON.stringify(submitted.payload)}`);

    const foreignCancel = await invoke(selfServiceEndpoint, stranger.token, {
      action: 'cancelRequest',
      requestId,
    });
    const reviewed = await invoke(adminEndpoint, operator.token, {
      action: 'reviewBookingRequest',
      requestId,
      decision: 'approved',
      reviewNote: 'Automated E2E approval',
    });
    if (!reviewed.response.ok) throw new Error(`Could not approve self-service request: ${JSON.stringify(reviewed.payload)}`);
    campaignId = reviewed.payload.request?.campaign_id;

    const { data: campaign, error: campaignError } = await serviceClient
      .from('sponsor_campaigns')
      .select('id, status, starts_at, partner_user_id')
      .eq('id', campaignId)
      .single();
    if (campaignError) throw campaignError;

    return {
      sponsorSelfServiceQuoteFrozen:
        submitted.payload.request?.status === 'submitted'
        && submitted.payload.request?.pricing_version === 'pilot-chf-v1'
        && Number(submitted.payload.request?.quoted_price_chf) > 0,
      sponsorSelfServiceOwnerScoped: foreignCancel.response.status === 409,
      sponsorSelfServiceApprovalScheduled:
        reviewed.payload.request?.status === 'approved'
        && campaign?.status === 'published'
        && campaign?.partner_user_id === sponsor.userId
        && new Date(campaign.starts_at).getTime() > Date.now(),
    };
  } finally {
    if (requestId) {
      const { error } = await serviceClient.from('sponsor_booking_requests').delete().eq('id', requestId);
      if (error) throw error;
    }
    if (campaignId) {
      const { error } = await serviceClient.from('sponsor_campaigns').delete().eq('id', campaignId);
      if (error) throw error;
    }
    if (userIds.length > 0) {
      const { error } = await serviceClient.from('sponsor_operators').delete().in('user_id', userIds);
      if (error) throw error;
    }
    for (const userId of userIds) {
      const { error } = await serviceClient.auth.admin.deleteUser(userId);
      if (error && !error.message.includes('User not found')) throw error;
    }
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
  const globalContracts = await supabase.rpc('check_one_shot_database_contracts');
  if (!globalContracts.error) {
    if (body.runE2e) {
      return new Response(JSON.stringify({
        error: 'Legacy mutating regional E2E is disabled after the global pivot. Use local pgTAP tests.',
      }), { status: 409, headers: jsonHeaders });
    }
    return new Response(JSON.stringify({ mode: 'global-one-shot', checks: globalContracts.data }), {
      headers: jsonHeaders,
    });
  }
  // Only pre-pivot databases may use the historical diagnostic implementation.
  if (!['PGRST202', '42883'].includes(globalContracts.error.code)) {
    return new Response(JSON.stringify({ error: 'Global database contract check failed' }), {
      status: 500, headers: jsonHeaders,
    });
  }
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
      const [queueE2e, sponsorAdminE2e, sponsorSelfServiceE2e] = await Promise.all([
        runQueueIsolationE2e(supabaseUrl, anonKey, supabase),
        runSponsorAdminAuthorizationE2e(supabaseUrl, anonKey, supabase),
        runSponsorSelfServiceE2e(supabaseUrl, anonKey, supabase),
      ]);
      e2e = { ...queueE2e, ...sponsorAdminE2e, ...sponsorSelfServiceE2e };
    } catch (e2eError) {
      console.error('Queue isolation E2E failed', e2eError);
      return new Response(JSON.stringify({
        error: 'Queue isolation E2E failed',
        detail: e2eError instanceof Error ? e2eError.message : JSON.stringify(e2eError),
      }), {
        status: 500,
        headers: jsonHeaders,
      });
    }
  }

  return new Response(JSON.stringify({ checks: data, e2e }), { headers: jsonHeaders });
});