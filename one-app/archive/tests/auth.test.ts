import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUser, updateUser, signInWithPassword, signOut, signInAnonymously } = vi.hoisted(() => ({
  getUser: vi.fn(), updateUser: vi.fn(), signInWithPassword: vi.fn(), signOut: vi.fn(), signInAnonymously: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({
  supabase: { auth: { getUser, updateUser, signInWithPassword, signOut, signInAnonymously } },
}));

import { signInWithEmail, signOutToGuest, upgradeAnonymousAccount } from '../src/lib/auth';

describe('account auth contract', () => {
  beforeEach(() => vi.clearAllMocks());

  it('upgrades an anonymous account without changing its user id', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'guest-1', is_anonymous: true } }, error: null });
    updateUser.mockResolvedValue({ data: { user: { id: 'guest-1', is_anonymous: false } }, error: null });
    await upgradeAnonymousAccount('person@example.com', 'secret12');
    expect(updateUser).toHaveBeenCalledWith({ email: 'person@example.com', password: 'secret12' });
  });

  it('rejects an upgrade if the provider changes the user identity', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'guest-1', is_anonymous: true } }, error: null });
    updateUser.mockResolvedValue({ data: { user: { id: 'different-user' } }, error: null });
    await expect(upgradeAnonymousAccount('person@example.com', 'secret12')).rejects.toThrow('changed the user identity');
  });

  it('signs in existing accounts with email and password', async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await signInWithEmail('person@example.com', 'secret12');
    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'person@example.com', password: 'secret12' });
  });

  it('creates a fresh guest only after sign-out succeeds', async () => {
    signOut.mockResolvedValue({ error: null });
    signInAnonymously.mockResolvedValue({ error: null });
    await signOutToGuest();
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(signInAnonymously).toHaveBeenCalledOnce();
  });

  it('does not create a guest when sign-out fails', async () => {
    const error = new Error('sign-out failed');
    signOut.mockResolvedValue({ error });

    await expect(signOutToGuest()).rejects.toBe(error);
    expect(signInAnonymously).not.toHaveBeenCalled();
  });
});