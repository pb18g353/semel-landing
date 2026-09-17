import { beforeEach, describe, expect, it, vi } from 'vitest';

const { configure, getAppUserID, getOfferings, logIn, purchasePackageMock, restorePurchasesMock } = vi.hoisted(() => ({
  configure: vi.fn(),
  getAppUserID: vi.fn(),
  getOfferings: vi.fn(),
  logIn: vi.fn(),
  purchasePackageMock: vi.fn(),
  restorePurchasesMock: vi.fn(),
}));
const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('react-native-purchases', () => ({
  default: { configure, getAppUserID, getOfferings, logIn, purchasePackage: purchasePackageMock, restorePurchases: restorePurchasesMock },
}));
vi.mock('../src/lib/supabase', () => ({ supabase: { from, rpc } }));

import {
  getAvailablePurchaseCredits,
  getPurchasePackages,
  purchasePackage,
  redeemPurchase,
  restorePurchases,
  syncRevenueCatUser,
} from '../src/lib/purchases';

describe('RevenueCat client contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY', 'goog_test_key');
  });

  it('configures RevenueCat with the Supabase user id', async () => {
    await expect(syncRevenueCatUser('user-1')).resolves.toBe(true);
    expect(configure).toHaveBeenCalledWith({ apiKey: 'goog_test_key', appUserID: 'user-1' });
  });

  it('switches the RevenueCat identity when the Supabase user changes', async () => {
    getAppUserID.mockResolvedValue('user-1');
    await syncRevenueCatUser('user-2');
    expect(logIn).toHaveBeenCalledWith('user-2');
  });

  it('returns packages from the current offering', async () => {
    const packages = [{ identifier: 'skip_one' }];
    getOfferings.mockResolvedValue({ current: { availablePackages: packages } });
    await expect(getPurchasePackages()).resolves.toBe(packages);
  });

  it('treats a cancelled purchase as a non-error', async () => {
    purchasePackageMock.mockRejectedValue({ userCancelled: true });
    await expect(purchasePackage({} as never)).resolves.toBeNull();
  });

  it('restores purchases through RevenueCat', async () => {
    restorePurchasesMock.mockResolvedValue({});
    await restorePurchases();
    expect(restorePurchasesMock).toHaveBeenCalledOnce();
  });

  it('counts only available server-confirmed credits', async () => {
    const is = vi.fn().mockResolvedValue({ data: [{ type: 'skip_one' }, { type: 'skip_one' }, { type: 'extend' }], error: null });
    from.mockReturnValue({ select: vi.fn().mockReturnValue({ is }) });
    await expect(getAvailablePurchaseCredits()).resolves.toEqual({ skip_one: 2, skip_top: 0, extend: 1 });
  });

  it('redeems credits only through the protected database RPC', async () => {
    rpc.mockResolvedValue({ error: null });
    await redeemPurchase('skip_top', 'street_parade');
    expect(rpc).toHaveBeenCalledWith('redeem_purchase', { p_type: 'skip_top', p_region: 'street_parade' });
  });
});