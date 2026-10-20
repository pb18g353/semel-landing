import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { parse } from 'pgsql-parser';

const projectRef = 'evtqswcjkpleoianiztd';
if (process.env.ONE_APP_CLOUD_TEST_PROJECT !== projectRef) {
  throw new Error(`Set ONE_APP_CLOUD_TEST_PROJECT=${projectRef} only for the approved development database.`);
}
const root = fileURLToPath(new URL('../', import.meta.url));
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
let assertions = 0;
let plan = null;
try {
  await client.connect();
  await client.query('set role postgres');
  const suite = process.argv[2] === '--beta' ? '../supabase/tests/one_shot_beta.test.sql' : '../supabase/tests/one_shot.test.sql';
  const source = readFileSync(new URL(suite, import.meta.url));
  const parsed = await parse(source.toString('utf8'));
  for (const statement of parsed.stmts) {
    const start = statement.stmt_location ?? 0;
    const end = statement.stmt_len ? start + statement.stmt_len : source.length;
    const roleChange = statement.stmt.VariableSetStmt;
    const sql = roleChange?.kind === 'VAR_RESET' && roleChange.name === 'role'
      ? 'set local role postgres'
      : source.subarray(start, end).toString('utf8');
    const result = await client.query(sql);
    for (const row of result.rows) {
      for (const value of Object.values(row)) {
        if (typeof value !== 'string') continue;
        if (/^not ok\b/m.test(value)) throw new Error(value);
        if (/^ok \d+\b/.test(value)) { assertions++; console.log(value); }
        const match = /^1\.\.(\d+)$/.exec(value);
        if (match) plan = Number(match[1]);
      }
    }
  }
  if (!assertions || plan !== assertions) throw new Error('Missing or inconsistent pgTAP completion plan.');
  console.log(`Cloud pgTAP: ${assertions} assertions passed; test transaction rolled back.`);
} catch (error) {
  await client.query('rollback').catch(() => {});
  console.error(error instanceof Error ? error.message : 'Cloud database test failed.');
  process.exitCode = 1;
} finally {
  await client.end();
}