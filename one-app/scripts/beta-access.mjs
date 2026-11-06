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

const [action, identifier] = process.argv.slice(2);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!['add', 'remove', 'list'].includes(action) || (action !== 'list' && !identifier)) {
  throw new Error('Usage: node scripts/beta-access.mjs add|remove <email-or-auth-uuid> | list');
}

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function checked(request, description) {
  const { data, error } = await request;
  if (error) throw new Error(`${description}: ${error.message}`);
  return data;
}

async function resolveUser() {
  if (uuidPattern.test(identifier)) {
    const { data, error } = await admin.auth.admin.getUserById(identifier);
    if (error || !data?.user) throw new Error(`No Auth user with id ${identifier}.`);
    return data.user;
  }
  const email = identifier.toLowerCase();
  for (let page = 1; ; page += 1) {
    const result = await checked(admin.auth.admin.listUsers({ page, perPage: 200 }), 'List Auth users');
    const match = result.users.find((user) => user.email?.toLowerCase() === email);
    if (match) return match;
    if (result.users.length < 200) break;
  }
  throw new Error(`No Auth user with email ${identifier}.`);
}

async function listTesters() {
  const rows = await checked(
    admin.from('one_shot_beta_testers').select('user_id, expires_at, is_fixture, added_at').order('added_at'),
    'List beta testers',
  );
  const found = new Map();
  for (let page = 1; ; page += 1) {
    const result = await checked(admin.auth.admin.listUsers({ page, perPage: 200 }), 'List Auth users');
    for (const user of result.users) found.set(user.id, user.email ?? '(no email)');
    if (result.users.length < 200) break;
  }
  console.log(`Beta testers: ${rows.length}`);
  for (const row of rows) {
    const flag = row.is_fixture ? ' [fixture]' : '';
    console.log(`  ${found.get(row.user_id) ?? row.user_id}  expires ${row.expires_at}${flag}`);
  }
}

if (action === 'list') {
  await listTesters();
} else if (action === 'remove') {
  const user = await resolveUser();
  await checked(admin.from('one_shot_beta_testers').delete().eq('user_id', user.id), 'Remove beta tester');
  console.log(`Removed phone-free beta access: ${user.email ?? user.id}`);
  await listTesters();
} else {
  const user = await resolveUser();
  if (!user.email_confirmed_at || user.is_anonymous) {
    throw new Error('Phone-free beta needs a confirmed, non-anonymous email account.');
  }
  const settings = await checked(
    admin.from('one_shot_settings').select('beta_enabled_until, launch_at').eq('singleton', true).single(),
    'Read beta window',
  );
  const windowEnd = settings.beta_enabled_until ? Date.parse(settings.beta_enabled_until) : 0;
  if (!windowEnd || windowEnd <= Date.now()) {
    throw new Error('Beta window is closed; set one_shot_settings.beta_enabled_until to a future time first.');
  }
  if (settings.launch_at && Date.parse(settings.launch_at) <= Date.now()) {
    throw new Error('App already launched; phone-free beta exemption only applies before launch_at.');
  }
  await checked(
    admin.from('one_shot_beta_testers')
      .upsert({ user_id: user.id, expires_at: settings.beta_enabled_until, is_fixture: false }, { onConflict: 'user_id' }),
    'Add beta tester',
  );
  console.log(`Granted phone-free beta access until ${settings.beta_enabled_until}: ${user.email ?? user.id}`);
  await listTesters();
}
