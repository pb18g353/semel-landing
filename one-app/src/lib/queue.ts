import { supabase } from './supabase';
import { Queue, Slot } from '../types';

export interface FinishSlotPhoto {
  storageUrl: string;
  city?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
}

const JWT_PROPAGATION_DELAY_MS = 3000;

async function waitForJwtPropagation(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, JWT_PROPAGATION_DELAY_MS));
}

export async function ensureAuth(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) throw error;
    return data.session?.user.id ?? null;
  }

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error('Auth error:', error.message);
    return null;
  }
  return data.user?.id ?? null;
}

export async function withJwtClockSkewRetry<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!(error && typeof error === 'object' && 'code' in error && error.code === 'PGRST303')) {
      throw error;
    }

    const { error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw refreshError;
    await waitForJwtPropagation();
    return operation();
  }
}

export async function ensureUser(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from('users')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  if (data) return;

  const { error: insertError } = await supabase.from('users').insert({
    id: userId,
    username: `user_${userId.slice(0, 6)}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  if (insertError) throw insertError;
}

export async function getActiveSlot(): Promise<Slot | null> {
  const { data, error } = await supabase
    .from('slots')
    .select('*')
    .eq('status', 'active')
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getMyQueueEntry(userId: string): Promise<Queue | null> {
  const { data, error } = await supabase
    .from('queue')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['waiting', 'notified', 'active'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getQueueLength(): Promise<number> {
  const { count, error } = await supabase
    .from('queue')
    .select('*', { count: 'exact', head: true })
    .in('status', ['waiting', 'notified', 'active']);

  if (error) throw error;
  return count ?? 0;
}

async function dispatchPendingPushes(): Promise<void> {
  const { error } = await supabase.functions.invoke('push-outbox-dispatch', { body: {} });
  if (error) console.warn('Push dispatch error:', error.message);
}

export async function refreshQueue(): Promise<Queue | null> {
  const { data, error } = await supabase.rpc('refresh_queue');
  if (error) throw error;
  await dispatchPendingPushes();
  return data;
}

export async function joinQueue(): Promise<Queue | null> {
  const { data, error } = await supabase.rpc('join_queue');
  if (error) throw error;
  await dispatchPendingPushes();
  return data;
}

export async function leaveQueue(): Promise<boolean> {
  const { data, error } = await supabase.rpc('leave_queue');
  if (error) throw error;
  await dispatchPendingPushes();
  return data;
}

export async function activateSlot(queueId: string): Promise<Slot | null> {
  const { data, error } = await supabase.rpc('activate_slot', { p_queue_id: queueId });
  if (error) throw error;
  return data;
}

export async function finishSlot(slotId: string, photo?: FinishSlotPhoto): Promise<boolean> {
  const { data, error } = await supabase.rpc('finish_slot', {
    p_slot_id: slotId,
    p_storage_url: photo?.storageUrl ?? null,
    p_city: photo?.city ?? null,
    p_country: photo?.country ?? null,
    p_latitude: photo?.latitude ?? null,
    p_longitude: photo?.longitude ?? null,
  });

  if (error) throw error;
  await dispatchPendingPushes();
  return data;
}

export function subscribeToQueue(channelName: string, onUpdate: () => void) {
  return supabase
    .channel(channelName)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'slots' }, onUpdate)
    .subscribe();
}