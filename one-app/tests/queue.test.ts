import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, invoke } = vi.hoisted(() => ({
  rpc: vi.fn(),
  invoke: vi.fn(),
}));

vi.mock('../src/lib/supabase', () => ({
  supabase: {
    rpc,
    functions: { invoke },
  },
}));

import { activateSlot, finishSlot, joinQueue, leaveQueue, refreshQueue } from '../src/lib/queue';

describe('queue RPC contract', () => {
  beforeEach(() => {
    rpc.mockReset();
    invoke.mockReset();
    invoke.mockResolvedValue({ error: null });
  });

  it.each([
    ['refreshQueue', refreshQueue, 'refresh_queue'],
    ['joinQueue', joinQueue, 'join_queue'],
    ['leaveQueue', leaveQueue, 'leave_queue'],
  ] as const)('%s calls its RPC and dispatches pending pushes', async (_name, action, rpcName) => {
    rpc.mockResolvedValue({ data: { id: 'result' }, error: null });

    await action();

    expect(rpc).toHaveBeenCalledWith(rpcName);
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

    await expect(joinQueue()).rejects.toBe(error);
    expect(invoke).not.toHaveBeenCalled();
  });

  it('keeps a successful queue result when push dispatch fails', async () => {
    rpc.mockResolvedValue({ data: { id: 'queue-1' }, error: null });
    invoke.mockResolvedValue({ error: new Error('push unavailable') });

    await expect(joinQueue()).resolves.toEqual({ id: 'queue-1' });
  });
});