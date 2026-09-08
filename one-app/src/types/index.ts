export type QueueStatus = 'waiting' | 'notified' | 'active' | 'expired' | 'completed';
export type SlotStatus = 'active' | 'completed' | 'expired';
export type PurchaseType = 'skip_one' | 'skip_top' | 'extend';
export type Region = 'bern' | 'zurich' | 'gurtenfestival' | 'street_parade';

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
  position: number;
  status: QueueStatus;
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
