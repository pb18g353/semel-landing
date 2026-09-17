import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, invoke, getSession, refreshSession, signInAnonymously } = vi.hoisted(() => ({
  rpc: vi.fn(),
  invoke: vi.fn(),
  getSession: vi.fn(),
  refreshSession: vi.fn(),
  signInAnonymously: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc,
    functions: { invoke },
    auth: { getSession, refreshSession, signInAnonymously },
  },
}));

import {
  activateSlot,
  ensureAuth,
  finishSlot,
  joinQueue,
  leaveQueue,
  refreshQueue,
  withJwtClockSkewRetry,
} from '../src/lib/queue';

describe('queue auth bootstrap', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getSession.mockReset();
    refreshSession.mockReset();
    signInAnonymously.mockReset();
  });

  afterEach(() => vi.useRealTimers());

  it('refreshes a persisted session before returning its user', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'stale-user' } } } });
    refreshSession.mockResolvedValue({
      data: { session: { user: { id: 'refreshed-user' } } },
      error: null,
    });

    await expect(ensureAuth()).resolves.toBe('refreshed-user');
    expect(refreshSession).toHaveBeenCalledOnce();
    expect(signInAnonymously).not.toHaveBeenCalled();
  });

  it('refreshes and retries once when PostgREST rejects a future JWT', async () => {
    const operation = vi.fn()
      .mockRejectedValueOnce({ code: 'PGRST303', message: 'JWT issued at future' })
      .mockResolvedValue('ready');
    refreshSession.mockResolvedValue({ data: { session: {} }, error: null });

    const result = withJwtClockSkewRetry(operation);
    await vi.runAllTimersAsync();

    await expect(result).resolves.toBe('ready');
    expect(refreshSession).toHaveBeenCalledOnce();
    expect(operation).toHaveBeenCalledTimes(2);
  });
});

describe('queue RPC contract', () => {
  beforeEach(() => {
    rpc.mockReset();
    invoke.mockReset();
    invoke.mockResolvedValue({ error: null });
  });

  it.each([
    ['refreshQueue', refreshQueue, 'refresh_queue', 'bern'],
    ['joinQueue', joinQueue, 'join_queue', 'gurtenfestival'],
    ['leaveQueue', leaveQueue, 'leave_queue', 'street_parade'],
  ] as const)('%s calls its regional RPC and dispatches pending pushes', async (_name, action, rpcName, region) => {
    rpc.mockResolvedValue({ data: { id: 'result' }, error: null });

    await action(region);

    expect(rpc).toHaveBeenCalledWith(rpcName, { p_region: region });
    expect(invoke).toHaveBeenCalledWith('push-outbox-dispatch', { body: {} });
  });

  it('activates only the requested queue entry', async () => {
    rpc.mockResolvedValue({ data: { id: 'slot-1' }, error: null });

    await activateSlot('queue-1');

    expect(rpc).toHaveBeenCalledWith('activate_slot', { p_queue_id: 'queue-1' });
    expect(invoke).not.toHaveBeenCalled();
  });

  it('passes the complete photo contract to finish_slot', async () => {
    rpc.mockResolvedValue({ data: true, error: null });

    await finishSlot('slot-1', {
      storageUrl: 'https://example.test/object/public/photos/user-1/slot-1.jpg',
      city: 'Bern',
      country: 'Switzerland',
      latitude: 46.948,
      longitude: 7.4474,
    });

    expect(rpc).toHaveBeenCalledWith('finish_slot', {
      p_slot_id: 'slot-1',
      p_storage_url: 'https://example.test/object/public/photos/user-1/slot-1.jpg',
      p_city: 'Bern',
      p_country: 'Switzerland',
      p_latitude: 46.948,
      p_longitude: 7.4474,
    });
    expect(invoke).toHaveBeenCalledOnce();
  });

  it('does not hide queue RPC failures or dispatch after them', async () => {
    const error = new Error('queue failed');
    rpc.mockResolvedValue({ data: null, error });

    await expect(joinQueue('bern')).rejects.toBe(error);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('keeps a successful queue result when push dispatch fails', async () => {
    rpc.mockResolvedValue({ data: { id: 'queue-1' }, error: null });
    invoke.mockResolvedValue({ error: new Error('push unavailable') });

    await expect(joinQueue('zurich')).resolves.toEqual({ id: 'queue-1' });
  });
});