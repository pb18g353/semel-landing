// Einmaliges Setup des E2E-Operator-Kontos (nur fuer die Cloud-Entwicklungsumgebung).
//
// Legt ein Auth-Konto an (E-Mail + Passwort, sofort bestaetigt) und registriert es in
// public.one_shot_e2e_operators. Alle Secrets werden NUR aus der Umgebung gelesen und
// nie ausgegeben oder gespeichert.
//
// Benoetigte Umgebungsvariablen (alle drei):
//   SUPABASE_SERVICE_ROLE_KEY      Service-Role-Key des Dev-Projekts (Supabase-Dashboard > Settings > API)
//   ONE_APP_E2E_OPERATOR_EMAIL     E-Mail des Operator-Kontos (z. B. e2e-operator@one-app.local)
//   ONE_APP_E2E_OPERATOR_PASSWORD  Passwort des Operator-Kontos (frei waehlbar)
//
// Aufruf:  node scripts/create-e2e-operator.mjs
// Idempotent: Ein zweiter Lauf findet das bestehende Konto und stellt nur sicher, dass es registriert ist.

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = fileURLToPath(new URL("../", import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ONE_APP_E2E_OPERATOR_EMAIL;
const password = process.env.ONE_APP_E2E_OPERATOR_PASSWORD;

function fail(message) {
  console.error(`[e2e-operator] FEHLER: ${message}`);
  process.exit(1);
}

if (!url) fail("EXPO_PUBLIC_SUPABASE_URL fehlt.");
if (!serviceRoleKey) fail("SUPABASE_SERVICE_ROLE_KEY fehlt (aus dem Supabase-Dashboard, nie in Chat/Git).");
if (!email) fail("ONE_APP_E2E_OPERATOR_EMAIL fehlt.");
if (!password) fail("ONE_APP_E2E_OPERATOR_PASSWORD fehlt.");

const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// 1) Auth-Konto anlegen (sofort bestaetigt, kein E-Mail-Versand).
let userId = null;
const { data: created, error: createError } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (created?.user?.id) {
  userId = created.user.id;
  console.log(`[e2e-operator] Auth-Konto erstellt: ${email}`);
} else if (createError && /already registered/i.test(createError.message)) {
  // Bestehendes Konto wiederverwenden.
  const { data: found, error: findError } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (findError) fail(`Bestehendes Konto nicht auffindbar: ${findError.message}`);
  const existing = (found?.users ?? []).find((u) => u.email === email);
  if (!existing) fail(`Konto ${email} existiert, konnte aber nicht aufgelost werden.`);
  userId = existing.id;
  console.log(`[e2e-operator] Auth-Konto existiert bereits: ${email}`);
} else {
  fail(`Auth-Konto konnte nicht erstellt werden: ${createError?.message ?? "unbekannter Fehler"}`);
}

// 2) In one_shot_e2e_operators registrieren (idempotent via upsert).
const { error: upsertError } = await admin.from("one_shot_e2e_operators").upsert(
  { user_id: userId },
  { onConflict: "user_id" },
);
if (upsertError) fail(`Operator-Registrierung fehlgeschlagen: ${upsertError.message}`);

console.log(`[e2e-operator] Operator registriert: ${email} (user_id ${userId})`);
console.log("[e2e-operator] Fertig. Das Konto kann jetzt E2E-Laeufe ausloesen.");
