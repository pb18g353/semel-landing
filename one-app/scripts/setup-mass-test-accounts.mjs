// Creates test11-test20 auth users (confirmed email, no phone) and resets the
// password of all 20 mass-test accounts (test1-test20) to a known value.
// Idempotent: existing users are reused, missing ones are created.
// Prints a JSON map of email -> { id, created } for the SQL setup step.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);
if (existsSync(`${root}.env.beta.local`)) process.loadEnvFile(`${root}.env.beta.local`);

const projectRef = 'evtqswcjkpleoianiztd';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
if (process.env.ONE_APP_CLOUD_TEST_PROJECT !== projectRef
    || !url || new URL(url).hostname !== `${projectRef}.supabase.co`
    || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Only the approved Dev project with a local SUPABASE_SERVICE_ROLE_KEY is allowed.');
}

const PASSWORD = 'SemelTest2026!';
const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
const emails = NUMBERS.map((n) => `oneapp-test-${n}@simplelogin.com`);

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function checked(request, description) {
  const { data, error } = await request;
  if (error) throw new Error(`${description}: ${error.message}`);
  return data;
}

// Collect all existing users by email (paged).
const byEmail = new Map();
for (let page = 1; ; page += 1) {
  const result = await checked(admin.auth.admin.listUsers({ page, perPage: 200 }), 'List auth users');
  for (const user of result.users) if (user.email) byEmail.set(user.email.toLowerCase(), user);
  if (result.users.length < 200) break;
}

const report = {};
for (const email of emails) {
  const existing = byEmail.get(email);
  let id;
  let created = false;
  if (existing) {
    id = existing.id;
  } else {
    const { user } = await checked(admin.auth.admin.createUser({
      email, password: PASSWORD, email_confirm: true,
    }), `Create ${email}`);
    if (!user) throw new Error(`No user returned for ${email}`);
    id = user.id;
    created = true;
  }
  // Reset the password so every account uses the same known value.
  await checked(admin.auth.admin.updateUserById(id, { password: PASSWORD }), `Reset password for ${email}`);
  report[email] = { id, created };
}

console.log(JSON.stringify(report, null, 2));
console.log(`\nPASSWORD for all 20 accounts: ${PASSWORD}`);
