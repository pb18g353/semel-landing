import { beforeAll, describe, expect, it } from 'vitest';

describe('remote database contracts', () => {
  beforeAll(() => {
    process.loadEnvFile('.env');
  });

  it('keeps all queue, RLS, and upload protections active', async () => {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    const e2eSecret = process.env.ONE_APP_E2E_SECRET;
    expect(supabaseUrl).toBeTruthy();
    expect(anonKey).toBeTruthy();
    expect(e2eSecret).toBeTruthy();

    const endpoint = `${supabaseUrl}/functions/v1/database-contracts`;
    const publicHeaders = {
      apikey: anonKey!,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
    };
    const readOnlyResponse = await fetch(endpoint, {
      method: 'POST',
      headers: publicHeaders,
      body: '{}',
    });
    const readOnlyPayload = await readOnlyResponse.json() as { checks?: Record<string, boolean>; e2e?: unknown };
    expect(readOnlyResponse.ok).toBe(true);
    expect(readOnlyPayload.checks).toBeTruthy();
    expect(readOnlyPayload.e2e).toBeUndefined();

    const unauthorizedResponse = await fetch(endpoint, {
      method: 'POST',
      headers: publicHeaders,
      body: JSON.stringify({ runE2e: true }),
    });
    expect(unauthorizedResponse.status).toBe(403);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        ...publicHeaders,
        'x-e2e-secret': e2eSecret!,
      },
      body: JSON.stringify({ runE2e: true }),
    });
    const payload = await response.json() as {
      checks?: Record<string, boolean>;
      e2e?: {
        simultaneousActivation: boolean;
        independentQueues: boolean;
        independentSlots: boolean;
        photosInCorrectFeeds: boolean;
        sponsorCampaignAssigned: boolean;
        rewardClaimIdempotent: boolean;
        rewardClaimBoundToOwner: boolean;
        partnerDashboardScoped: boolean;
        sponsorQueueConversionTracked: boolean;
        partnerConfirmationIdempotent: boolean;
        partnerConfirmationProtected: boolean;
        sponsorAdminRejectsNonOperator: boolean;
        sponsorAdminAllowsOperator: boolean;
        sponsorSelfServiceQuoteFrozen: boolean;
        sponsorSelfServiceOwnerScoped: boolean;
        sponsorSelfServiceApprovalScheduled: boolean;
        testedLocations: string[];
      };
      error?: string;
      detail?: string;
    };

    expect(response.ok, [payload.error, payload.detail].filter(Boolean).join(': ')).toBe(true);
    expect(payload.checks).toBeTruthy();
    expect(Object.keys(payload.checks!)).toHaveLength(45);
    expect(Object.entries(payload.checks!).filter(([, passed]) => !passed)).toEqual([]);
    expect(payload.e2e).toEqual({
      simultaneousActivation: true,
      independentQueues: true,
      independentSlots: true,
      photosInCorrectFeeds: true,
      sponsorCampaignAssigned: true,
      rewardClaimIdempotent: true,
      rewardClaimBoundToOwner: true,
      partnerDashboardScoped: true,
      sponsorQueueConversionTracked: true,
      partnerConfirmationIdempotent: true,
      partnerConfirmationProtected: true,
      sponsorAdminRejectsNonOperator: true,
      sponsorAdminAllowsOperator: true,
      sponsorSelfServiceQuoteFrozen: true,
      sponsorSelfServiceOwnerScoped: true,
      sponsorSelfServiceApprovalScheduled: true,
      testedLocations: ['bern', 'gurtenfestival'],
    });
  }, 20_000);
});