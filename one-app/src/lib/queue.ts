import { supabase } from './supabase';
import { Queue, Slot } from '../types';
import { sendPushToUser } from './notifications';

const SLOT_DURATION_SECS = 60; // 60 Sekunden pro User

/**
 * Aktuelle User-ID holen (Anonymous Session)
 */
export async function ensureAuth(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) return session.user.id;

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.error('Auth error:', error.message);
    return null;
  }
  return data.user?.id ?? null;
}

/**
 * User in DB registrieren (falls noch nicht vorhanden)
 */
export async function ensureUser(userId: string): Promise<void> {
  const { data } = await supabase
    .from('users')
    .select('id')
    .eq('id', userId)
    .single();

  if (!data) {
    await supabase.from('users').insert({
      id: userId,
      username: `user_${userId.slice(0, 6)}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  }
}

/**
 * Aktiven Slot holen (wer gerade dran ist)
 */
export async function getActiveSlot(): Promise<Slot | null> {
  const { data } = await supabase
    .from('slots')
    .select('*')
    .eq('status', 'active')
    .single();

  return data;
}

/**
 * Queue-Position des Users holen
 */
export async function getMyQueueEntry(userId: string): Promise<Queue | null> {
  const { data } = await supabase
    .from('queue')
    .select('*')
    .eq('user_id', userId)
    .in('status', ['waiting', 'notified'])
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  return data;
}

/**
 * Anzahl wartende User
 */
export async function getQueueLength(): Promise<number> {
  const { count } = await supabase
    .from('queue')
    .select('*', { count: 'exact', head: true })
    .in('status', ['waiting', 'notified']);

  return count ?? 0;
}

/**
 * In Queue einreihen
 */
export async function joinQueue(userId: string): Promise<Queue | null> {
  // Prüfe ob User schon in Queue ist
  const existing = await getMyQueueEntry(userId);
  if (existing) return existing;

  // Nächste Position bestimmen
  const { data: last } = await supabase
    .from('queue')
    .select('position')
    .order('position', { ascending: false })
    .limit(1)
    .single();

  const nextPosition = (last?.position ?? 0) + 1;

  const { data, error } = await supabase
    .from('queue')
    .insert({
      user_id: userId,
      position: nextPosition,
      status: 'waiting',
    })
    .select()
    .single();

  if (error) {
    console.error('Join queue error:', error.message);
    return null;
  }

  // Auto-advance: Wenn keine aktive Slot und User ist #1 → sofort notifyen
  const activeSlot = await getActiveSlot();
  if (!activeSlot && nextPosition === 1) {
    await advanceQueue();
    // Entry mit neuem Status zurückgeben
    return await getMyQueueEntry(userId);
  }

  return data;
}

/**
 * Queue verlassen
 */
export async function leaveQueue(userId: string): Promise<void> {
  await supabase
    .from('queue')
    .update({ status: 'expired' })
    .eq('user_id', userId)
    .in('status', ['waiting', 'notified']);
}

/**
 * Slot aktivieren (User ist dran)
 */
export async function activateSlot(userId: string, queueId: string): Promise<Slot | null> {
  const { data, error } = await supabase
    .from('slots')
    .insert({
      user_id: userId,
      queue_id: queueId,
      status: 'active',
      started_at: new Date().toISOString(),
      timer_secs: SLOT_DURATION_SECS,
      extended_secs: 0,
    })
    .select()
    .single();

  if (error) {
    console.error('Activate slot error:', error.message);
    return null;
  }

  // Queue-Eintrag updaten
  await supabase
    .from('queue')
    .update({ status: 'active' })
    .eq('id', queueId);

  return data;
}

/**
 * Slot abschliessen (Foto gemacht oder Zeit abgelaufen)
 */
export async function completeSlot(slotId: string): Promise<void> {
  await supabase
    .from('slots')
    .update({
      status: 'completed',
      ended_at: new Date().toISOString(),
    })
    .eq('id', slotId);
}

/**
 * Nächsten User in der Queue benachrichtigen / aktivieren
 */
export async function advanceQueue(): Promise<Queue | null> {
  const { data: next } = await supabase
    .from('queue')
    .select('*')
    .eq('status', 'waiting')
    .order('position', { ascending: true })
    .limit(1)
    .single();

  if (!next) return null;

  // Status auf "notified" setzen
  await supabase
    .from('queue')
    .update({
      status: 'notified',
      notified_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 30_000).toISOString(), // 30s zum Reagieren
    })
    .eq('id', next.id);

  // Push Notification senden
  sendPushToUser(next.user_id, '📷 Du bist dran!', 'Öffne die App und mach dein Foto!');

  return { ...next, status: 'notified' };
}

/**
 * Realtime-Subscription auf Queue-Änderungen
 */
export function subscribeToQueue(onUpdate: () => void) {
  return supabase
    .channel('queue-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'queue' }, onUpdate)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'slots' }, onUpdate)
    .subscribe();
}
