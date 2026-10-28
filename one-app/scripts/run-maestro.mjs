import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
for (const name of ['.env', '.env.beta.local']) {
  if (existsSync(join(root, name))) process.loadEnvFile(join(root, name));
}

const mode = process.argv[2];
if (!['public', 'login', 'market'].includes(mode)) {
  throw new Error('Usage: node scripts/run-maestro.mjs public|login|market');
}

const projectRef = 'evtqswcjkpleoianiztd';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
if (process.env.ONE_APP_CLOUD_TEST_PROJECT !== projectRef
    || !url || new URL(url).hostname !== `${projectRef}.supabase.co`) {
  throw new Error('Maestro runs only against the approved Supabase Dev project.');
}

const ca = process.env.NODE_EXTRA_CA_CERTS ?? join(tmpdir(), 'one-app-supabase-ca.crt');
if (!existsSync(ca)) throw new Error('The public Supabase CA file is required for the read-only preflight.');
const maestro = process.env.MAESTRO_BIN ?? join(process.env.LOCALAPPDATA ?? '', 'MaestroCli', 'maestro', 'bin', 'maestro.bat');
if (!existsSync(maestro)) throw new Error('Install Maestro CLI first (see One APP/MAESTRO-TESTS.md).');

const output = join(root, '.maestro', 'output');
mkdirSync(output, { recursive: true });
const environment = {
  ...process.env,
  NODE_EXTRA_CA_CERTS: ca,
  JAVA_HOME: process.env.JAVA_HOME ?? join(process.env.LOCALAPPDATA ?? '', 'jdk17', 'jdk-17.0.20.1+1'),
  ANDROID_HOME: process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA ?? '', 'Android', 'Sdk'),
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
};

function execute(label, executable, args, env = environment) {
  const command = process.platform === 'win32' && executable.endsWith('.bat')
    ? spawnSync(process.env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `""${executable}" ${args.join(' ')}"`],
      { cwd: root, env, encoding: 'utf8', timeout: 900_000, windowsVerbatimArguments: true })
    : spawnSync(executable, args, { cwd: root, env, encoding: 'utf8', timeout: 900_000 });
  if (command.error || command.status !== 0) {
    if (label === 'Dev service-role access' && command.stderr?.includes('Invalid API key')) {
      throw new Error('Dev service-role access failed: invalid API key; no beta changes were started.');
    }
    throw new Error(`${label} failed (exit ${command.status ?? 'none'}, process ${command.error?.code ?? 'none'}); inspect local test output (do not share logs containing credentials).`);
  }
  console.log(`${label}: passed`);
}

function preflight() {
  execute('Closed Dev gates and ten test accounts', process.execPath, ['scripts/check-beta-accounts.mjs']);
}

function flow(name) {
  execute(`Maestro ${name}`, maestro, ['test', `--debug-output=.maestro/output/${name}`,
    `.maestro/flows/${name}.yaml`]);
}

if (mode === 'public') {
  preflight();
  flow('public');
}
if (mode === 'login') {
  preflight();
  if (!environment.MAESTRO_TEST_EMAIL || !environment.MAESTRO_TEST_PASSWORD) {
    throw new Error('MAESTRO_TEST_EMAIL and MAESTRO_TEST_PASSWORD are required in the local terminal.');
  }
  flow('login-closed');
}
if (mode === 'market') {
  if (!environment.SUPABASE_SERVICE_ROLE_KEY || environment.ONE_APP_ENABLE_MARKET_RUN !== 'YES'
      || !environment.MAESTRO_SELLER_EMAIL || !environment.MAESTRO_SELLER_PASSWORD
      || !environment.MAESTRO_BUYER_EMAIL || !environment.MAESTRO_BUYER_PASSWORD
      || environment.MAESTRO_SELLER_EMAIL === environment.MAESTRO_BUYER_EMAIL) {
    throw new Error('Market requires service role, explicit YES and two distinct tester logins in the local terminal.');
  }
  const testers = new Set((environment.ONE_APP_BETA_TEST_EMAILS ?? '')
    .split(',').map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (!testers.has(environment.MAESTRO_SELLER_EMAIL.trim().toLowerCase())
      || !testers.has(environment.MAESTRO_BUYER_EMAIL.trim().toLowerCase())) {
    throw new Error('Seller and buyer must be two of the ten configured Dev beta testers.');
  }
  preflight();
  execute('Dev service-role access', process.execPath, ['scripts/beta-test.mjs', 'verify']);
  let failure;
  let openAttempted = false;
  const cleanupFailures = [];
  try {
    openAttempted = true;
    execute('Open closed Dev beta', process.execPath, ['scripts/beta-test.mjs', 'open']);
    execute('Prepare simulated market', process.execPath, ['scripts/beta-test.mjs', 'market']);
    flow('market-seller');
    flow('market-buyer');
  } catch (error) {
    failure = error;
  } finally {
    if (openAttempted) {
      for (const action of ['close', 'reset']) {
        try {
          execute(`Beta ${action}`, process.execPath, ['scripts/beta-test.mjs', action]);
        } catch (error) {
          cleanupFailures.push(error);
        }
      }
      if (!cleanupFailures.length) {
        try {
          execute('Beta finish', process.execPath, ['scripts/beta-test.mjs', 'finish']);
        } catch (error) {
          cleanupFailures.push(error);
        }
      }
      try { preflight(); } catch (error) { cleanupFailures.push(error); }
    }
  }
  if (cleanupFailures.length) throw new AggregateError(
    failure ? [failure, ...cleanupFailures] : cleanupFailures,
    'Market cleanup or closed-gate verification failed; inspect Dev gates before another run.',
  );
  if (failure) throw failure;
}