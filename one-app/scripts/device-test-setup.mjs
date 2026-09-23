// P5: Setup fuer den nativen Android-Geraetetest (einzelnes Geraet, zwei Business-Konten).
//
// Legt zwei Business-Testkonten an (E-Mail + Passwort, sofort bestaetigt,
// operator-gebilligt) und oeffnet das fail-closed E2E-Fenster, damit die
// globale Queue auch VOR dem Launch (01.01.2027) betreten werden kann.
// Das Launch-Datum wird NICHT veraendert; das Fenster laeuft automatisch ab.
//
// Alle Secrets werden NUR aus der Umgebung gelesen und nie gespeichert.
// Das Service-Role-Key wird nie ausgegeben. Die Test-Konten-Passwoerder sind
// niedrig sensible Test-Credentials und werden zum Eintippen auf dem Geraet
// ausgegeben.
//
// Benoetigte Umgebungsvariablen:
//   SUPABASE_SERVICE_ROLE_KEY   Service-Role-Key des Dev-Projekts
//                               (Supabase-Dashboard > Settings > API, nie in Chat/Git)
//
// Aufruf:  node scripts/device-test-setup.mjs
// Idempotent: Bestehende Konten werden wiederverwendet, das Passwort wird
// jeden Lauf neu gesetzt (damit der Nutzer immer ein frisches, bekanntes hat).

import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = fileURLToPath(new URL("../", import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

function fail(message) {
  console.error(`[device-test] FEHLER: ${message}`);
  process.exit(1);
}

if (!url) fail("EXPO_PUBLIC_SUPABASE_URL fehlt.");
if (!serviceRoleKey) fail("SUPABASE_SERVICE_ROLE_KEY fehlt (Supabase-Dashboard > Settings > API, nie in Chat/Git).");

const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const accounts = [
  { email: "device-test-a@one-app.local", label: "A" },
  { email: "device-test-b@one-app.local", label: "B" },
];

function randomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 16; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const results = [];
for (const { email, label } of accounts) {
  const password = randomPassword();
  let userId = null;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (created?.user?.id) {
    userId = created.user.id;
    console.log(`[device-test] Auth-Konto erstellt: ${email}`);
  } else if (createError && /already (been )?registered/i.test(createError.message)) {
    const { data: found, error: findError } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (findError) fail(`Bestehendes Konto nicht auffindbar: ${findError.message}`);
    const existing = (found?.users ?? []).find((u) => u.email === email);
    if (!existing) fail(`Konto ${email} existiert, konnte aber nicht aufgelöst werden.`);
    userId = existing.id;
    const { error: updateError } = await admin.auth.admin.updateUserById(userId, { password });
    if (updateError) fail(`Passwort-Reset für ${email} fehlgeschlagen: ${updateError.message}`);
    console.log(`[device-test] Auth-Konto vorhanden (Passwort neu gesetzt): ${email}`);
  } else {
    fail(`Auth-Konto ${email} konnte nicht erstellt werden: ${createError?.message ?? "unbekannter Fehler"}`);
  }

  const { error: approvalError } = await admin
    .from("one_shot_business_approvals")
    .upsert({ user_id: userId, operator_note: "P5 device test account" }, { onConflict: "user_id" });
  if (approvalError) fail(`Business-Approval für ${email} fehlgeschlagen: ${approvalError.message}`);

  results.push({ label, email, password, userId });
}

// E2E-Fenster oeffnen (fail-closed, laeuft automatisch ab). Damit erlaubt
// join_one_shot/advance() die Queue auch vor launch_at.
const windowMinutes = 120;
const until = new Date(Date.now() + windowMinutes * 60 * 1000).toISOString();
const { error: windowError } = await admin
  .from("one_shot_settings")
  .update({ e2e_enabled: true, e2e_enabled_until: until })
  .eq("singleton", true);
if (windowError) fail(`E2E-Fenster konnte nicht geöffnet werden: ${windowError.message}`);

console.log(`[device-test] Setup fertig. E2E-Fenster geoeffnet (auto-expired in ${windowMinutes} min).`);
console.log("[device-test] Test-Konten (in der App: Tab 'Account' > Business-Login):");
for (const r of results) {
  console.log(`  ${r.label}: ${r.email}  /  ${r.password}`);
}
console.log("[device-test] Nach dem Test: node scripts/device-test-cleanup.mjs");
