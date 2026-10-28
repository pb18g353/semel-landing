import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);
if (existsSync(`${root}.env.beta.local`)) process.loadEnvFile(`${root}.env.beta.local`);

const projectRef = 'evtqswcjkpleoianiztd';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const action = process.argv[2];
if (process.env.ONE_APP_CLOUD_TEST_PROJECT !== projectRef
    || !url || new URL(url).hostname !== `${projectRef}.supabase.co`
    || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error('Only the approved Dev project with a local SUPABASE_SERVICE_ROLE_KEY is allowed.');
}
if (!['verify', 'open', 'market', 'reset', 'finish', 'close'].includes(action)) {
  throw new Error('Usage: node scripts/beta-test.mjs verify|open|market|reset|finish|close');
}

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const testerEmails = (process.env.ONE_APP_BETA_TEST_EMAILS ?? '')
  .split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);

async function checked(request, description) {
  const { data, error } = await request;
  if (error) throw new Error(`${description}: ${error.message}`);
  return data;
}

async function settings() {
  return checked(admin.from('one_shot_settings')
    .select('beta_enabled_until,test_trade_enabled,e2e_enabled,e2e_enabled_until,launch_at')
    .eq('singleton', true).single(), 'Read beta settings');
}

async function enrolled() {
  return checked(admin.from('one_shot_beta_testers').select('user_id,is_fixture,expires_at'), 'Read beta allowlist');
}

async function usersByEmail() {
  const found = new Map();
  for (let page = 1; ; page += 1) {
    const result = await checked(admin.auth.admin.listUsers({ page, perPage: 200 }), 'Find tester accounts');
    for (const user of result.users) if (user.email) found.set(user.email.toLowerCase(), user);
    if (result.users.length < 200) break;
  }
  return found;
}

async function testers() {
  if (testerEmails.length !== 10 || new Set(testerEmails).size !== 10) {
    throw new Error('ONE_APP_BETA_TEST_EMAILS must list exactly ten distinct existing account emails.');
  }
  const found = await usersByEmail();
  return testerEmails.map((email) => {
    const user = found.get(email);
    if (!user || !user.email_confirmed_at || user.phone || user.phone_confirmed_at || user.is_anonymous) {
      throw new Error('Each tester must have a confirmed email and no phone; check the ten admin-created accounts.');
    }
    return user;
  });
}

async function requireClosedPayment() {
  const gate = await checked(admin.from('one_shot_payment_gate').select('enabled')
    .eq('singleton', true).single(), 'Read payment gate');
  if (gate.enabled) throw new Error('Real payment gate must remain closed.');
}

async function requireNoE2E(config) {
  if (config.e2e_enabled || (config.e2e_enabled_until && Date.parse(config.e2e_enabled_until) > Date.now())) {
    throw new Error('Close the broad E2E window before running the closed beta.');
  }
}

async function verify() {
  const [config, rows] = await Promise.all([settings(), enrolled()]);
  await requireClosedPayment();
  await requireNoE2E(config);
  if (config.beta_enabled_until || config.test_trade_enabled || rows.length) {
    throw new Error('Dev beta and simulated trading must be closed with an empty allowlist.');
  }
  await testers();
  console.log('Dev service-role access and closed beta verified.');
}

async function updateSettings(values) {
  await checked(admin.from('one_shot_settings').update(values).eq('singleton', true), 'Update beta settings');
}

async function listObjects(bucket, prefix) {
  const paths = [];
  for (let offset = 0; ; offset += 100) {
    const objects = await checked(admin.storage.from(bucket).list(prefix, { limit: 100, offset }), `List ${bucket}`);
    for (const object of objects) {
      if (!object.id) throw new Error(`Unexpected nested folder under ${bucket}/${prefix}`);
      paths.push(`${prefix}/${object.name}`);
    }
    if (objects.length < 100) break;
  }
  return paths;
}

async function removeObjects(bucket, paths) {
  for (let index = 0; index < paths.length; index += 100) {
    const batch = paths.slice(index, index + 100);
    const removed = await checked(admin.storage.from(bucket).remove(batch), `Remove ${bucket} test objects`);
    if (removed.length !== batch.length) throw new Error(`Incomplete ${bucket} removal; beta remains closed.`);
  }
}

async function open() {
  const [config, rows, accounts] = await Promise.all([settings(), enrolled(), testers()]);
  await requireClosedPayment();
  await requireNoE2E(config);
  if (config.beta_enabled_until || rows.length || Date.now() >= Date.parse(config.launch_at)) {
    throw new Error('Beta already opened or previously enrolled; reset/close it before a new 30-day program.');
  }
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  await checked(admin.from('one_shot_beta_testers').insert(accounts.map((user) => ({
    user_id: user.id, expires_at: expiresAt,
  }))), 'Enroll ten testers');
  await updateSettings({ beta_enabled_until: expiresAt, test_trade_enabled: false });
  console.log(`Closed Dev beta open for ten email accounts until ${expiresAt}; simulated trade disabled, real payment closed.`);
}

async function close() {
  await updateSettings({ beta_enabled_until: null, test_trade_enabled: false });
  console.log('Beta and simulated trading are closed; tester identities are unchanged.');
}

async function reset() {
  const [config, rows, accounts] = await Promise.all([settings(), enrolled(), testers()]);
  await requireClosedPayment();
  await requireNoE2E(config);
  const testerIds = new Set(accounts.map((user) => user.id));
  if (rows.filter((row) => !row.is_fixture).length !== 10
      || rows.some((row) => !row.is_fixture && !testerIds.has(row.user_id))) {
    throw new Error('Allowlist differs from the ten named tester accounts; reset aborted.');
  }
  const expiresAt = config.beta_enabled_until;
  await close();
  const ids = rows.map((row) => row.user_id);
  const unrelatedTurns = await checked(admin.from('one_shot_entries').select('user_id')
    .in('status', ['waiting', 'offered', 'active'])
    .not('user_id', 'in', `(${ids.join(',')})`).limit(1), 'Check unrelated active turns');
  if (unrelatedTurns.length) throw new Error('Unrelated active turns must finish before deleting test media; beta remains closed.');
  for (const userId of ids) {
    await removeObjects('one-shot-photos', await listObjects('one-shot-photos', userId));
    await removeObjects('one-shot-brand-media', await listObjects('one-shot-brand-media', `brand/${userId}`));
  }
  await checked(admin.rpc('beta_reset_testers', { p_user_ids: ids }), 'Reset tester DB data');
  for (const table of ['one_shot_accounts', 'one_shot_entries', 'one_shot_photos', 'one_shot_brand_assets']) {
    const ownerColumn = table === 'one_shot_brand_assets' ? 'owner_id' : 'user_id';
    const remaining = await checked(admin.from(table).select(ownerColumn)
      .in(ownerColumn, ids).limit(1), `Check ${table}`);
    if (remaining.length) throw new Error(`Reset left ${table} rows; beta remains closed.`);
  }
  const after = await usersByEmail();
  if (accounts.some((account) => after.get(account.email.toLowerCase())?.id !== account.id)) {
    throw new Error('Tester Auth identity changed; beta remains closed.');
  }
  const fixtureIds = rows.filter((row) => row.is_fixture).map((row) => row.user_id);
  if (fixtureIds.length) {
    await checked(admin.from('one_shot_beta_testers').delete().in('user_id', fixtureIds), 'Remove fixture allowlist');
    for (const userId of fixtureIds) {
      await checked(admin.auth.admin.deleteUser(userId), 'Delete temporary market fixture');
    }
  }
  if (expiresAt && Date.parse(expiresAt) > Date.now()) {
    await updateSettings({ beta_enabled_until: expiresAt, test_trade_enabled: false });
    console.log(`Ten tester logins preserved and beta reopened until ${expiresAt}; simulated trade disabled.`);
  } else console.log('Tester logins preserved; beta has expired and stays closed.');
}

async function finish() {
  const [config, rows, accounts] = await Promise.all([settings(), enrolled(), testers()]);
  await requireClosedPayment();
  await requireNoE2E(config);
  const ids = accounts.map((account) => account.id);
  const testerIds = new Set(ids);
  if (config.beta_enabled_until || config.test_trade_enabled || rows.length !== ids.length
      || rows.some((row) => row.is_fixture || !testerIds.has(row.user_id))) {
    throw new Error('Finish requires a closed beta and exactly the ten named testers without fixtures.');
  }
  for (const table of ['one_shot_accounts', 'one_shot_entries', 'one_shot_photos', 'one_shot_brand_assets']) {
    const ownerColumn = table === 'one_shot_brand_assets' ? 'owner_id' : 'user_id';
    const remaining = await checked(admin.from(table).select(ownerColumn)
      .in(ownerColumn, ids).limit(1), `Check ${table} before finish`);
    if (remaining.length) throw new Error(`Finish requires reset test data in ${table}.`);
  }
  const removed = await checked(admin.from('one_shot_beta_testers').delete().in('user_id', ids)
    .select('user_id'), 'Remove ten tester allowlist entries');
  if (removed.length !== ids.length || (await enrolled()).length) {
    throw new Error('Incomplete allowlist cleanup; beta remains closed.');
  }
  console.log('Dev beta finished; ten tester Auth identities preserved and allowlist empty.');
}

async function market() {
  const [config, rows, accounts] = await Promise.all([settings(), enrolled(), testers()]);
  await requireClosedPayment();
  await requireNoE2E(config);
  if (!config.beta_enabled_until || Date.parse(config.beta_enabled_until) <= Date.now()
      || config.test_trade_enabled || rows.length !== 10
      || rows.some((row) => row.is_fixture || !accounts.some((user) => user.id === row.user_id))) {
    throw new Error('Market preparation requires an active ten-tester beta with trading disabled and no leftover fixtures.');
  }
  const live = await checked(admin.from('one_shot_entries').select('id')
    .in('status', ['waiting', 'offered', 'active']).limit(1), 'Check active queue');
  if (live.length) throw new Error('Market preparation requires an empty active queue; reset first.');
  const fixtureIds = [];
  let seedAttempted = false;
  try {
    for (let index = 0; index < 20; index += 1) {
      const fixtureEmail = `beta-fixture-${randomUUID()}@e2e.invalid`;
      const phone = `+4179${randomBytes(4).readUInt32BE() % 90000000 + 10000000}`;
      const { user } = await checked(admin.auth.admin.createUser({
        email: fixtureEmail, password: randomUUID() + randomUUID(), phone,
        email_confirm: true, phone_confirm: true,
      }), 'Create temporary market fixture');
      if (!user) throw new Error('Market fixture has no Auth user.');
      fixtureIds.push(user.id);
      await checked(admin.from('one_shot_beta_testers').insert({
        user_id: user.id,
        expires_at: new Date(Math.min(Date.now() + 15 * 60 * 1000, Date.parse(config.beta_enabled_until))).toISOString(),
        is_fixture: true,
      }), 'Enroll temporary market fixture');
    }
    await updateSettings({ test_trade_enabled: true });
    seedAttempted = true;
    await checked(admin.rpc('beta_seed_market', { p_fixture_ids: fixtureIds }), 'Seed market positions');
  } catch (error) {
    await updateSettings({ test_trade_enabled: false }).catch(() => {});
    if (!seedAttempted) {
      for (const userId of fixtureIds) {
        await admin.from('one_shot_beta_testers').delete().eq('user_id', userId);
        await admin.auth.admin.deleteUser(userId);
      }
    }
    throw error;
  }
  console.log('Twenty short-lived market positions are ready. Two testers must join now: seller and buyer enter after the fixture buffer. Run reset before another market round.');
}

try {
  if (action === 'verify') await verify();
  if (action === 'open') await open();
  if (action === 'close') await close();
  if (action === 'reset') await reset();
  if (action === 'finish') await finish();
  if (action === 'market') await market();
} catch (error) {
  console.error(`[beta:${action}] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}