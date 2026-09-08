import { Platform } from 'react-native';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { supabase } from './supabase';
import { Region } from '../types';

export type PurchaseCreditType = 'skip_one' | 'skip_top' | 'extend';
export type PurchaseCreditCounts = Record<PurchaseCreditType, number>;

let configured = false;

function getApiKey(): string | undefined {
  if (Platform.OS === 'ios') return process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
  if (Platform.OS === 'android') return process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;
  return undefined;
}

export async function syncRevenueCatUser(userId: string): Promise<boolean> {
  const apiKey = getApiKey();
  if (!apiKey) return false;

  if (!configured) {
    Purchases.configure({ apiKey, appUserID: userId });
    configured = true;
    return true;
  }

  const currentUserId = await Purchases.getAppUserID();
  if (currentUserId !== userId) await Purchases.logIn(userId);
  return true;
}

export async function getPurchasePackages(): Promise<PurchasesPackage[]> {
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages ?? [];
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<string | null> {
  try {
    const result = await Purchases.purchasePackage(pkg);
    return result.productIdentifier;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'userCancelled' in error && error.userCancelled) {
      return null;
    }
    throw error;
  }
}

export async function restorePurchases(): Promise<void> {
  await Purchases.restorePurchases();
}

export async function getAvailablePurchaseCredits(): Promise<PurchaseCreditCounts> {
  const { data, error } = await supabase
    .from('purchases')
    .select('type')
    .is('used_at', null);
  if (error) throw error;

  return (data ?? []).reduce<PurchaseCreditCounts>((counts, credit) => {
    const type = credit.type as PurchaseCreditType;
    if (type in counts) counts[type] += 1;
    return counts;
  }, { skip_one: 0, skip_top: 0, extend: 0 });
}

export async function redeemPurchase(type: PurchaseCreditType, region: Region): Promise<void> {
  const { error } = await supabase.rpc('redeem_purchase', { p_type: type, p_region: region });
  if (error) throw error;
}