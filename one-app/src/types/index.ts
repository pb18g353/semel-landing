export type QueueStatus = 'waiting' | 'notified' | 'active' | 'expired' | 'completed';
export type SlotStatus = 'active' | 'completed' | 'expired';
export type PurchaseType = 'skip_one' | 'skip_top' | 'extend';
export type Region = string;
export type SponsorCampaignStatus = 'draft' | 'published' | 'completed' | 'cancelled';
export type QueueExitReason =
  | 'completed'
  | 'user_left'
  | 'notification_timeout'
  | 'slot_timeout'
  | 'location_closed';

export interface SponsorCampaign {
  id: string;
  location_key: Region;
  brand_name: string;
  challenge_text: string;
  reward_text?: string;
  starts_at: string;
  ends_at: string;
  participant_limit?: number;
  status: SponsorCampaignStatus;
  created_at: string;
}

export interface SponsorRewardRedemption {
  id: string;
  campaign_id: string;
  photo_id: string;
  user_id: string;
  reward_text: string;
  claim_code: string;
  claimed_at: string;
  redeemed_at?: string;
  redeemed_by?: string;
}

export interface SponsorCampaignDashboard {
  campaign_id: string;
  brand_name: string;
  challenge_text: string;
  location_key: Region;
  starts_at: string;
  ends_at: string;
  campaign_status: SponsorCampaignStatus;
  queue_joins: number;
  abandoned_joins: number;
  participants: number;
  completed_photos: number;
  claimed_rewards: number;
  redeemed_rewards: number;
}

export interface User {
  id: string;
  username: string;
  device_token?: string;
  active_from: string;
  active_until: string;
  timezone: string;
  created_at: string;
}

export interface Queue {
  id: string;
  user_id: string;
  region: Region;
  sponsor_campaign_id?: string;
  position: number;
  status: QueueStatus;
  exit_reason?: QueueExitReason;
  notified_at?: string;
  expires_at?: string;
  created_at: string;
}

export interface Slot {
  id: string;
  user_id: string;
  queue_id: string;
  region: Region;
  status: SlotStatus;
  started_at: string;
  ended_at?: string;
  extended_secs: number;
  timer_secs: number;
}

export interface Photo {
  id: string;
  slot_id: string;
  user_id: string;
  region?: Region;
  storage_url: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  view_count: number;
  sponsored: boolean;
  sponsor_campaign_id?: string;
  sponsor_brand_name?: string;
  sponsor_challenge_text?: string;
  sponsor_reward_text?: string;
  taken_at: string;
  username?: string;
}

export interface Purchase {
  id: string;
  user_id: string;
  type: PurchaseType;
  amount_chf: number;
  revenuecat_id?: string;
  product_id?: string;
  currency?: string;
  used_at?: string;
  created_at: string;
}
