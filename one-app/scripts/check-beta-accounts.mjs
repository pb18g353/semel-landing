import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = fileURLToPath(new URL('../', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);
if (existsSync(`${root}.env.beta.local`)) process.loadEnvFile(`${root}.env.beta.local`);

const projectRef = 'evtqswcjkpleoianiztd';
const emails = (process.env.ONE_APP_BETA_TEST_EMAILS ?? '')
  .split(',').map((email) => email.trim().toLowerCase()).filter(Boolean);
if (process.env.ONE_APP_CLOUD_TEST_PROJECT !== projectRef
    || new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://invalid.example').hostname !== `${projectRef}.supabase.co`
    || emails.length !== 10 || new Set(emails).size !== 10) {
  throw new Error('Dev project and exactly ten distinct tester emails are required.');
}

const command = `npx --yes supabase@latest db dump --project-ref ${projectRef} --dry-run`;
const login = process.platform === 'win32'
  ? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', command], { cwd: root, encoding: 'utf8' })
  : spawnSync('npx', ['--yes', 'supabase@latest', 'db', 'dump', '--project-ref', projectRef, '--dry-run'], { cwd: root, encoding: 'utf8' });
if (login.status !== 0) throw new Error('Could not obtain temporary CLI database credentials. Check Supabase CLI login.');
const environment = Object.fromEntries([...login.stdout.matchAll(/^export (PG[A-Z]+)="([^"\r\n]*)"/gm)]
  .map((match) => [match[1], match[2]]));
for (const name of ['PGHOST', 'PGPORT', 'PGUSER', 'PGPASSWORD', 'PGDATABASE']) {
  if (!environment[name]) throw new Error(`CLI connection output is missing ${name}; no credentials were printed.`);
}

const client = new pg.Client({
  host: environment.PGHOST,
  port: Number(environment.PGPORT),
  user: environment.PGUSER,
  password: environment.PGPASSWORD,
  database: environment.PGDATABASE,
  ssl: { rejectUnauthorized: true },
  connectionTimeoutMillis: 15_000,
  statement_timeout: 30_000,
});

try {
  await client.connect();
  await client.query('begin read only');
  await client.query('set local role postgres');
  const users = await client.query(`
    select lower(email) as email, email_confirmed_at, phone, phone_confirmed_at
    from auth.users where lower(email) = any($1::text[])
  `, [emails]);
  const found = new Map(users.rows.map((user) => [user.email, user]));
  const inventory = await client.query(`
    select count(*)::int as total,
      count(*) filter (where lower(email) like '%@simplelogin.com')::int as simplelogin
    from auth.users
  `);
  console.log(`Dev Auth users: ${inventory.rows[0].total}; SimpleLogin addresses: ${inventory.rows[0].simplelogin}`);
  if (process.argv.includes('--inventory')) {
    const accounts = await client.query(`
      select u.id, u.email, u.created_at, u.last_sign_in_at,
        coalesce(u.is_anonymous, false) as anonymous, u.phone_confirmed_at is not null as phone_verified,
        exists(select 1 from public.one_shot_accounts a where a.user_id = u.id) as one_shot_account,
        (select count(*)::int from one_shot_private.phone_claims c where c.user_id = u.id) as phone_claims,
        (select count(*)::int from public.one_shot_entries e where e.user_id = u.id) as entries,
        (select count(*)::int from public.one_shot_photos p where p.user_id = u.id) as photos,
        (select count(*)::int from public.photos p where p.user_id = u.id) as legacy_photos,
        exists(select 1 from public.one_shot_business_approvals b where b.user_id = u.id) as business,
        exists(select 1 from public.one_shot_beta_testers b where b.user_id = u.id) as beta,
        exists(select 1 from public.one_shot_moderators m where m.user_id = u.id) as moderator,
        exists(select 1 from public.one_shot_e2e_operators o where o.user_id = u.id) as e2e_operator,
        exists(select 1 from public.sponsor_operators o where o.user_id = u.id) as sponsor_operator
      from auth.users u order by u.created_at, u.id
    `);
    for (const account of accounts.rows) {
      console.log(JSON.stringify(account));
    }
  }
  for (const [index, email] of emails.entries()) {
    const user = found.get(email);
    const state = !user ? 'missing' : !user.email_confirmed_at ? 'email unconfirmed'
      : user.phone || user.phone_confirmed_at ? 'phone present (not resettable)' : 'ready';
    console.log(`Tester ${index + 1}: ${state}`);
  }
  const migrations = await client.query(`
    select version from supabase_migrations.schema_migrations
    where version in ('20261020010000', '20261020020000')
  `);
  console.log(`Pending beta/auth migrations deployed: ${migrations.rows.length}/2`);
  const settings = await client.query(`
    select beta_enabled_until, e2e_enabled, e2e_enabled_until, test_trade_enabled
    from public.one_shot_settings where singleton
  `);
  const gate = await client.query('select enabled from public.one_shot_payment_gate where singleton');
  const allowlist = await client.query('select count(*)::int as total from public.one_shot_beta_testers');
  const state = settings.rows[0];
  const gatesClosed = settings.rows.length === 1 && gate.rows.length === 1
    && !state.beta_enabled_until && !state.test_trade_enabled && !state.e2e_enabled
    && (!state.e2e_enabled_until || Date.parse(state.e2e_enabled_until) <= Date.now())
    && !gate.rows[0].enabled && allowlist.rows[0].total === 0;
  console.log(`Beta, E2E, simulated trade and real payment closed; allowlist empty: ${gatesClosed}`);
  const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '' },
  });
  if (!response.ok) throw new Error(`Read Auth settings: HTTP ${response.status}`);
  const auth = await response.json();
  console.log(`Email sign-in enabled: ${auth.external?.email === true}; auto-confirm (Dev beta only): ${auth.mailer_autoconfirm === true}`);
  if (found.size !== 10 || users.rows.some((user) => !user.email_confirmed_at || user.phone || user.phone_confirmed_at)
      || migrations.rows.length !== 2 || !gatesClosed || auth.external?.email !== true) process.exitCode = 1;
} catch (error) {
  console.error(`Read-only beta check failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await client.query('rollback').catch(() => {});
  await client.end();
}