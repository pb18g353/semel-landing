import { supabase } from './supabase';

export async function upgradeAnonymousAccount(email: string, password: string): Promise<void> {
  const { data: current, error: currentError } = await supabase.auth.getUser();
  if (currentError) throw currentError;
  if (!current.user?.is_anonymous) throw new Error('Only anonymous accounts can be upgraded');

  const originalUserId = current.user.id;
  const { data, error } = await supabase.auth.updateUser({ email, password });
  if (error) throw error;
  if (!data.user || data.user.id !== originalUserId) {
    throw new Error('Account upgrade changed the user identity');
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signOutToGuest(): Promise<void> {
  const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
  if (signOutError) throw signOutError;

  const { error: guestError } = await supabase.auth.signInAnonymously();
  if (guestError) throw guestError;
}