import {
  SponsorCampaign,
  SponsorCampaignDashboard,
  SponsorRewardRedemption,
} from '../types';
import { supabase } from './supabase';

export async function getActiveSponsorCampaign(location: string): Promise<SponsorCampaign | null> {
  const { data, error } = await supabase.rpc('get_active_sponsor_campaign', {
    p_location: location,
  });

  if (error) throw error;
  if (!Array.isArray(data)) return data ?? null;
  return data[0] ?? null;
}

export async function getSponsorRewardRedemption(
  photoId: string,
): Promise<SponsorRewardRedemption | null> {
  const { data, error } = await supabase
    .from('sponsor_reward_redemptions')
    .select('*')
    .eq('photo_id', photoId)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

export async function redeemSponsorReward(photoId: string): Promise<SponsorRewardRedemption> {
  const { data, error } = await supabase.rpc('redeem_sponsor_reward', {
    p_photo_id: photoId,
  });

  if (error) throw error;
  if (!data) throw new Error('Sponsor reward redemption returned no data');
  return data;
}

export async function getPartnerCampaignDashboard(): Promise<SponsorCampaignDashboard[]> {
  const { data, error } = await supabase.rpc('get_partner_campaign_dashboard');
  if (error) throw error;
  return data ?? [];
}

export async function confirmSponsorRewardClaim(
  claimCode: string,
): Promise<SponsorRewardRedemption> {
  const { data, error } = await supabase.rpc('confirm_sponsor_reward_claim', {
    p_claim_code: claimCode.trim().toUpperCase(),
  });

  if (error) throw error;
  if (!data) throw new Error('Sponsor reward confirmation returned no data');
  return data;
}