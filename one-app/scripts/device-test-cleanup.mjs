// P5: Cleanup nach dem nativen Android-Geraetetest.
//
// Schliesst das E2E-Fenster, loescht alle DB-Daten der zwei Business-Testkonten
// (ueber den fail-closed e2e_cleanup-Helfer) und loescht die Auth-Konten.
//
// Alle Secrets werden NUR aus der Umgebung gelesen und nie gespeichert.
//
// Benoetigte Umgebungsvariablen:
//   SUPABASE_SERVICE_ROLE_KEY   Service-Role-Key des Dev-Projekts
//
// Aufruf:  node scripts/device-test-cleanup.mjs
// Idempotent: Funktioniert auch, wenn das Fenster bereits abgelaufen ist oder
// die Konten schon geloesch wurden.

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

const emails = ["device-test-a@one-app.local", "device-test-b@one-app.local"];

const { data: found, error: findError } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
if (findError) fail(`Konten konnten nicht aufgelistet werden: ${findError.message}`);
const userIds = (found?.users ?? []).filter((u) => emails.includes(u.email)).map((u) => u.id);
if (userIds.length === 0) {
  console.log("[device-test] Keine Test-Konten gefunden. Nur E2E-Fenster wird geschlossen.");
}

// Fenster (neu) oeffnen, damit e2e_cleanup laufen darf (erfordert e2e_active).
const until = new Date(Date.now() + 5 * 60 * 1000).toISOString();
const { error: openError } = await admin
  .from("one_shot_settings")
  .update({ e2e_enabled: true, e2e_enabled_until: until })
  .eq("singleton", true);
if (openError) fail(`E2E-Fenster konnte nicht geöffnet werden: ${openError.message}`);

if (userIds.length > 0) {
  const { error: cleanupError } = await admin.rpc("e2e_cleanup", { p_user_ids: userIds });
  if (cleanupError) fail(`e2e_cleanup fehlgeschlagen: ${cleanupError.message}`);
  console.log(`[device-test] DB-Daten für ${userIds.length} Test-Konten gelöscht.`);
}

const { error: closeError } = await admin
  .from("one_shot_settings")
  .update({ e2e_enabled: false, e2e_enabled_until: null })
  .eq("singleton", true);
if (closeError) fail(`E2E-Fenster konnte nicht geschlossen werden: ${closeError.message}`);
console.log("[device-test] E2E-Fenster geschlossen.");

for (const userId of userIds) {
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) fail(`Auth-Konto ${userId} konnte nicht gelöscht werden: ${deleteError.message}`);
}
if (userIds.length > 0) console.log(`[device-test] ${userIds.length} Auth-Konten gelöscht.`);
console.log("[device-test] Cleanup fertig.");
