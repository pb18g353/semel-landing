import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, from, select, eq, maybeSingle } = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({ supabase: { rpc, from } }));

import {
  getActiveSponsorCampaign,
  getPartnerCampaignDashboard,
  getSponsorRewardRedemption,
  confirmSponsorRewardClaim,
  redeemSponsorReward,
} from '../src/lib/sponsors';

describe('sponsor campaign RPC contract', () => {
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
    select.mockReset();
    eq.mockReset();
    maybeSingle.mockReset();
    from.mockReturnValue({ select });
    select.mockReturnValue({ eq });
    eq.mockReturnValue({ maybeSingle });
  });

  it('loads the active campaign for one location', async () => {
    const campaign = { id: 'campaign-1', location_key: 'bern' };
    rpc.mockResolvedValue({ data: [campaign], error: null });

    await expect(getActiveSponsorCampaign('bern')).resolves.toEqual(campaign);
    expect(rpc).toHaveBeenCalledWith('get_active_sponsor_campaign', { p_location: 'bern' });
  });

  it('returns null when no campaign is active', async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await expect(getActiveSponsorCampaign('gurtenfestival')).resolves.toBeNull();
  });

  it('surfaces sponsor RPC failures', async () => {
    const error = new Error('campaign unavailable');
    rpc.mockResolvedValue({ data: null, error });

    await expect(getActiveSponsorCampaign('bern')).rejects.toBe(error);
  });

  it('loads an existing reward claim by photo', async () => {
    const redemption = { id: 'redemption-1', photo_id: 'photo-1', claim_code: 'ABCD123456' };
    maybeSingle.mockResolvedValue({ data: redemption, error: null });

    await expect(getSponsorRewardRedemption('photo-1')).resolves.toEqual(redemption);
    expect(from).toHaveBeenCalledWith('sponsor_reward_redemptions');
    expect(eq).toHaveBeenCalledWith('photo_id', 'photo-1');
  });

  it('redeems a reward using only the photo id', async () => {
    const redemption = { id: 'redemption-1', photo_id: 'photo-1', claim_code: 'ABCD123456' };
    rpc.mockResolvedValue({ data: redemption, error: null });

    await expect(redeemSponsorReward('photo-1')).resolves.toEqual(redemption);
    expect(rpc).toHaveBeenCalledWith('redeem_sponsor_reward', { p_photo_id: 'photo-1' });
  });

  it('loads only the server-filtered partner dashboard', async () => {
    const dashboard = [{ campaign_id: 'campaign-1', participants: 4 }];
    rpc.mockResolvedValue({ data: dashboard, error: null });

    await expect(getPartnerCampaignDashboard()).resolves.toEqual(dashboard);
    expect(rpc).toHaveBeenCalledWith('get_partner_campaign_dashboard');
  });

  it('normalizes and confirms a partner claim code', async () => {
    const redemption = { id: 'redemption-1', redeemed_at: '2026-09-09T12:00:00Z' };
    rpc.mockResolvedValue({ data: redemption, error: null });

    await expect(confirmSponsorRewardClaim(' abcd123456 ')).resolves.toEqual(redemption);
    expect(rpc).toHaveBeenCalledWith('confirm_sponsor_reward_claim', {
      p_claim_code: 'ABCD123456',
    });
  });
});