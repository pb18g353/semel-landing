// Diagnose fuer den One-Shot E2E (nur fuer die Cloud-Entwicklungsumgebung).
//
// (a) Ruft die one-shot-e2e Function direkt auf und gibt die ROHE Antwort aus
//     (Status, Content-Type, roher Body-Text) — so sehen wir, was die Plattform
//     wirklich zurueckgibt, wenn der Runner nur "{}" sieht.
// (b) Prueft den DB-Zustand (service_role), um zu sehen, wie weit der Lauf
//     gekommen ist und ob Reste geblieben sind.
//
// Alle Secrets werden NUR aus der Umgebung gelesen und nie ausgegeben.
//
// Aufruf:  node scripts/e2e-diagnose.mjs

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = fileURLToPath(new URL("../", import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const e2eSecret = process.env.ONE_APP_E2E_SECRET;
const operatorEmail = process.env.ONE_APP_E2E_OPERATOR_EMAIL;
const operatorPassword = process.env.ONE_APP_E2E_OPERATOR_PASSWORD;

function fail(message) {
  console.error(`[e2e-diag] FEHLER: ${message}`);
  process.exit(1);
}
if (!url || !anonKey) fail("EXPO_PUBLIC_SUPABASE_URL / ANON_KEY fehlt.");
if (!serviceRoleKey) fail("SUPABASE_SERVICE_ROLE_KEY fehlt.");
if (!e2eSecret) fail("ONE_APP_E2E_SECRET fehlt.");
if (!operatorEmail || !operatorPassword) fail("Operator-Credentials fehlen.");

const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

// --- (b) DB-Zustand zuerst (vor einem neuen Lauf) ---
console.log("=== DB-ZUSTAND (vor Lauf) ===");
const settings = await admin.from("one_shot_settings").select("e2e_enabled, e2e_enabled_until, launch_at").maybeSingle();
console.log("one_shot_settings:", JSON.stringify(settings.data ?? settings.error));

async function count(table, filter) {
  let q = admin.from(table).select("*", { count: "exact", head: true });
  if (filter) q = filter(q);
  const { count, error } = await q;
  return error ? `ERR ${error.message}` : count;
}
console.log("one_shot_entries:", await count("one_shot_entries"));
console.log("one_shot_accounts:", await count("one_shot_accounts"));
console.log("one_shot_photos:", await count("one_shot_photos"));
console.log("one_shot_listings:", await count("one_shot_listings"));
console.log("one_shot_trade_authorizations:", await count("one_shot_trade_authorizations"));
console.log("one_shot_engagements:", await count("one_shot_engagements"));
console.log("one_shot_e2e_operators:", await count("one_shot_e2e_operators"));

const { data: storageObjects, error: storageError } = await admin.storage.from("one-shot-photos").list("", { limit: 1000 });
console.log("storage one-shot-photos:", storageError ? `ERR ${storageError.message}` : `${storageObjects?.length ?? 0} Objekte`);

const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
const e2eUsers = (users?.users ?? []).filter((u) => /e2e-(p|biz)-/.test(u.email ?? ""));
console.log(`auth e2e-* Nutzer: ${e2eUsers.length}`);
if (e2eUsers.length) console.log("  Beispiel:", e2eUsers.slice(0, 5).map((u) => u.email).join(", "));

// --- (a) Function direkt aufrufen, ROHE Antwort ausgeben ---
console.log("\n=== FUNCTION-AUFRUF (roh) ===");
const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: signIn, error: signInError } = await anon.auth.signInWithPassword({ email: operatorEmail, password: operatorPassword });
if (signInError || !signIn.session?.access_token) fail(`Operator sign-in fehlgeschlagen: ${signInError?.message ?? "keine Session"}`);
const operatorToken = signIn.session.access_token;

const startedAt = Date.now();
let res;
try {
  res = await fetch(`${url}/functions/v1/one-shot-e2e`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${operatorToken}`,
      "x-e2e-secret": e2eSecret,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
    signal: AbortSignal.timeout(180_000),
  });
} catch (error) {
  fail(`Fetch fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
}
const elapsedMs = Date.now() - startedAt;
const rawText = await res.text();
console.log(`HTTP ${res.status} nach ${elapsedMs}ms`);
console.log("Content-Type:", res.headers.get("content-type"));
console.log("Roh-Body (max. 4000 Zeichen):");
console.log(rawText.slice(0, 4000));
console.log(rawText.length > 4000 ? `… (${rawText.length} Zeichen gesamt)` : "");
