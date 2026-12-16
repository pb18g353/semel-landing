# ONE App - Projektfortschritt

## Checkpoint: Landingpage LIVE auf GitHub Pages (Supabase kann kein HTML) - 16.12.2026

- **Ziel:** Oeffentliche Landingpage, damit sich User kuenftig ueber Mobile-App ODER Webapp verbinden koennen. Phase 1 = Landingpage; die echte Webapp (Login + Semel-UI im Browser) spaeter als eigener Checkpoint.
- **WICHTIG (User-Entscheid 16.12.):** „Neo-Brutalism" ist VERWORFEN — die Landingpage nutzt die Semel-Tokens aus `theme.ts`: Cream `#FAF6EC`, Ink `#121214`, Teal `#00B2A9`, Orange `#FFA500`, Gold `#B28E4C`, Fonts Rubik + Plus Jakarta Sans.
- **Ergebnis — LIVE: https://pb18g353.github.io/semel-landing/** (GitHub Pages, oeffentliches Repo `pb18g353/semel-landing`, Branch `main`, Root-Verzeichnis). Statische Seite `one-app/landing/index.html` im Hauptrepo = Quelle; Aenderung einspielen = Datei im Pages-Repo pushen.
- **Seite:** Hero „One Shot. One Chance.", So-funktions-schritte 1-2-3, APK-Download-Button (EAS-Preview-APK), Stats-Karten. **Keine Warteliste, keine Live-Statistik** (bewusst verworfen — statische Seite).
- **Technische Erkenntnis (wichtig fuer spaeter):** Supabase kann **kein HTML ausliefern** — weder Edge Functions noch Storage:
  - Edge Functions: Gateway rewrite `text/html` → `text/plain` + `nosniff` (offiziell dokumentiert: „HTML content is not supported").
  - Storage: liefert ebenfalls `text/plain` + `nosniff`, auch mit explizitem `--content-type text/html` beim Upload und `allowed_mime_types` im Bucket. Browser zeigen dann Quelltext statt Seite.
  - CLI-Bugs (v2.116.0): `storage rm` ist No-Op (`deleted: []`), `cp -r` verschachtelt den lokalen Ordner, `storage ls` zeigt nur Prefixes. Bereinigung des `landing`-Buckets nur manuell im Dashboard moeglich.
- **Aufgeraeumt:** Edge Function `landing` geloescht, Tabelle `landing_signups` gedroppt, Migration + Function-Code aus dem Repo entfernt (Commits `f3a54ab`, `97181e5`). Restmuell in Supabase: Storage-Bucket `landing` (4 Objekte, oeffentlich, enthaelt nur die Landing-HTML) — im Dashboard loeschen, wenn gewuenscht.
- **Verifiziert (16.12., User):** Live-URL geoeffnet — Seite wird grafisch gerendert, APK-Download startet. ✅
- **Nächster Schritt:**
  1. Optional: Custom Domain (z. B. semel.app) fuer GitHub Pages.
  3. Spaeter: echte Webapp (Expo Web / separates Web-Frontend) als eigener Checkpoint.
- **Offen (unveraendert):** APK-Installation + Badge-Test, Massentest, Zahlungsmechanismus, "enaff"-Rename, Telefon-/SMS-Registrierungsdienst.

## Checkpoint: Stand-Verifizierung (alles synchron) + Übersicht erledigt/offen - 10.12.2026

- **Ziel:** Sicherstellen, dass Code, Git und Live-DB auf dem neuesten Stand sind, und den aktuellen Stand als klare Übersicht festhalten.
- **Verifiziert (10.12.):**
  - **Git:** `master` = `origin/master` (`1473a7c`), Working Tree sauber, nichts zu pushen/pullen.
  - **Live-DB (Supabase `evtqswcjkpleoianiztd`):** Alle Änderungen der letzten Checkpoints sind live — `one_shot_messages.read_at` vorhanden, RPCs `one_shot_unread_count()` + `mark_one_shot_messages_read()` + `mark_one_shot_notifications_read()` vorhanden, Top-50-Logik in `list_one_shot_position()`, `one_shot_market()` und `one_shot_private.swap_positions()` verifiziert, 103 Accounts in `one_shot_accounts`.
  - **Hinweis CLI:** `supabase migration list --linked` zeigt `20261204000000` und `20261208000000` als "nicht remote" — das ist ein **Falsch-Alarm**: Es gibt keine `supabase_migrations`-Tabelle auf der DB (Migrations wurden per `db query` angewendet, nicht per `db push`). Inhaltlich ist alles deployed (siehe oben).
- **Übersicht — erledigt (Stand 09.12.):**
  1. Verkaufs-Flow end-to-end getestet (2 User, echte DB): Verkauf → Kauf → Positions-Tausch, `sold_at`/`bought_at` korrekt.
  2. Chat end-to-end getestet: Handle-Suche → Chat starten → Nachricht senden/empfangen.
  3. Ungelesen-Badge am Chat-Icon implementiert (Migration + RPCs + `Header.tsx` `chatBadge` + 30s-Polling in `SemelApp.tsx`), Typecheck ✓, 109/109 Tests ✓.
  4. Android-Touch-Freeze-Regression behoben (MarketScreen aus gemeinsamem ScrollView).
  5. Top-50-Schutzzone live (Test-Verkäufe ab Position 52).
  6. Mass-Test-Setup live: 20 Accounts (test1–test20, Positionen 52–71), 50 Dummy-Wartende (Tickets 900–949), 1 aktiver Eintrag (950, Queue eingefroren), `setup_mass_test.sql` + `reset_test.sql` (idempotent) angewendet + getestet.
  7. Neue EAS-APK mit Badge gebaut: Build `2ffd8181` (Commit `342b08e`) — Download: https://expo.dev/artifacts/eas/NuZgLWgIet3LfLoBKNPDSpjXMnjn7sFWTBqjQ3mE-Jo.apk
  8. `TEST_LOGINS.md` für die Kollegen erstellt.
- **Übersicht — offen (in Prioritätsreihenfolge):**
  1. Neue APK auf Emulatoren/Handys installieren (alte APK `b4ee2f7f` läuft noch — Badge ist dort NICHT drauf).
  2. Ungelesen-Badge live testen: A sendet Nachricht → B sieht "1" am Chat-Icon (≤30s) → B öffnet Chat → Badge 0. DB-Check: `read_at` in `one_shot_messages` gesetzt.
  3. Massentest mit Kollegen (Logins aus `TEST_LOGINS.md`), Verkauf ab Position 52 testbar.
  4. Reset bei Bedarf: `npx supabase db query --linked --file reset_test.sql`.
  5. Zahlungsmechanismus (noch komplett offen).
  6. "enaff"-Rename (App-Name/Branding).
  7. Echter Telefon-/SMS-Registrierungsdienst (erst nach der Beta nötig): Konzept verlangt "ein Los pro Person" — Mehrfachkonten sollen über `phone_claims` + echte SMS-Verifikation ausgeschlossen werden. Aktuell ist die SMS-Verifikation im `AccountScreen` nur simuliert (Code `123456`); die Beta läuft bewusst telefonfrei über `one_shot_beta_testers` (`beta_phone_exempt()`, bis 31.12.2026). Empfohlener Weg: **Supabase Phone Auth** (Twilio integriert) — `phone_confirmed_at` existiert bereits im Schema, UI ("JETZT PER SMS VERIFIZIEREN →") steht schon; Alternativen: Twilio Verify direkt oder Firebase Phone Auth. Kostenposition laut Businessplan: Twilio-SMS pro Nutzer (~0,05–0,10 CHF/SMS CH).
  8. **Eigene Domain vor dem Launch (User-Fix 16.12.):** Domain kaufen (z. B. semel.app) und auf GitHub Pages zeigen lassen (CNAME + HTTPS via Let's Encrypt). Betroffen: Landingpage-URL `pb18g353.github.io/semel-landing` → z. B. `semel.app`; APK-Link in der App/ausgespielten Kommunikation ebenfalls auf die eigene Domain umleiten, sobald Launch ansteht.
  9. **iOS-Version (User-Fix 16.12.):** Aktuell existiert nur die Android-APK (EAS Preview). Vor dem Launch eine iOS-Build-Pipeline aufsetzen: `eas build --platform ios` (Ad-hoc/TestFlight für Tests, App Store Build fuer den Launch). Voraussetzungen: Apple Developer Account (99 USD/Jahr), Bundle Identifier, APNs-Keys fuer Push (expo-notifications), `eas.json` um iOS-Profil erweitern. Pruefen, ob Expo-Go-/EAS-Build unter iOS laueft (alle nativen Modules der App: Camera, Notifications, SecureStore, RevenueCat).

## Checkpoint: Mass-Test-Setup fertig (20 Accounts, Top-50-Zone, Reset-Skript) + neue APK im Build - 09.12.2026

- **Ziel:** Massentest mit 20 Test-Accounts (test1–test20) + Kollegen auf eigenen Handys. Alle Accounts von mir angelegt (User hat seine eigenen 10 Test-Accounts gelöscht bzw. darf sie löschen — die 20 sind unabhängig davon).
- **Top-50-Schutzzone (live):** Migration `20261208000000_protect_top_fifty_positions.sql` — `list_one_shot_position` wirft ab Position 50 (statt 10) die Exception. Test-Verkäufe sind ab Position 52 möglich. Auf Live-DB angewendet + verifiziert.
- **20 Test-Accounts (alle existieren, verifiziert):** E-Mail `oneapp-test-N@simplelogin.com` (N=1..20), Passwort für alle: `SemelTest2026!`. Jeder Account hat: `one_shot_beta_testers`-Zeile (is_fixture=false, expires 2026-12-31 22:59:59+00), `one_shot_accounts`-Zeile, `one_shot_handles`-Zeile (test1–test20), bestätigte E-Mail, kein Telefon, nicht anonym. UUIDs in der Session-DB (`test_accounts`-Tabelle) + in `scripts/setup-mass-test-accounts.mjs`.
- **`setup_mass_test.sql` (idempotent, 7 Sektionen) — auf Live-DB angewendet + verifiziert:**
  - Sektion 4c: 31 Lightweight-Accounts (`md5('semel-dummy-N')::uuid`, N=1..31) — `one_shot_accounts` hat KEINE FK zu `auth.users`, daher sind Accounts ohne Auth-User legal.
  - Sektion 5 (PL/pgSQL-Loop): Tickets 900–919 → je 1 der 20 Beta-Fixture-Owner (UUIDs in der Datei), Tickets 920–949 → `md5('semel-dummy-' || (ticket-919))`. **Jeder Dummy hat einen eigenen Owner** — nötig wegen des Partial Unique Index `one_shot_one_live_entry` (max. 1 Live-Eintrag pro User).
  - Sektion 6: Ticket 950 = `active` (Queue eingefroren), Owner `md5('semel-dummy-31')`, Deadline `9999-12-31`.
  - Sektion 7: Tickets 951–970 = test1–test20 (waiting).
  - **Wichtig:** `one_shot_market()` liefert nur offene Listings joined auf `one_shot_accounts` → Dummy-Owner ohne Handle tauchen im Market NICHT auf → keine Handles für Dummies nötig.
  - **Verifiziert (Live-DB):** 20 beta_testers, 20 handles, 31 lightweight accounts, 50 waiting dummies (900–949), 1 active (950), 20 waiting test users (951–970), 0 listings, 0 trade_authorizations. **Positionen exakt 52–71** (test1=52 … test20=71).
- **`reset_test.sql` (ein Befehl, idempotent) — erstellt + getestet:** FK-sicheres Cleanup Tickets 900–970 (trade_authorizations → listings → photo_scans → photos → prewarnings → entries), Reset von sold_at/bought_at/consumed_at der 20 Test-Accounts, Rebuild der kompletten Test-Queue. Berührt NICHT: beta_testers, handles, auth users. **Testlauf erfolgreich:** Positionen danach wieder exakt 52–71.
- **FK-Mappe (verifiziert, für Cleanup-Order):** → `one_shot_entries`: brand_asset_assignments, brand_broadcasts, listings.entry_id, photo_scans, photos, trade_authorizations.buyer_entry_id, prewarnings (entry_id + predecessor_id). → `one_shot_listings`: trade_authorizations.listing_id. **Delete-Order:** trade_authorizations → listings → photo_scans → photos → prewarnings → entries.
- **Neue EAS-APK fertig:** `2ffd8181-09ea-4536-8066-a916e44dab58` (Profile `preview`, Commit `342b08e` — enthält den Ungelesen-Badge). Build 14:01–14:24 (~22 min). **APK-Download:** https://expo.dev/artifacts/eas/NuZgLWgIet3LfLoBKNPDSpjXMnjn7sFWTBqjQ3mE-Jo.apk — Logs: https://expo.dev/accounts/enaff/projects/one-app/builds/2ffd8181-09ea-4536-8066-a916e44dab58
- **`TEST_LOGINS.md` (neu):** Login-Liste für die 20 Accounts (E-Mail + Passwort + Start-Position) — für die Kollegen.
- **Nächster Schritt:**
  1. Neue APK (URL oben) auf Emulatoren/Handys installieren.
  2. Badge live testen (neue APK): A sendet Nachricht an B → B sieht "1" am Chat-Icon (≤30s oder beim Foreground) → B öffnet Chat → Badge auf 0.
  3. Massentest: Kollegen loggen sich mit ihren Accounts ein, Verkauf ab Position 52 testbar.
  4. Reset bei Bedarf: `npx supabase db query --linked --file reset_test.sql`.
- **Offen (später):** Zahlungsmechanismus, "enaff"-Rename.

## Checkpoint: 2-User-Tests bestanden (Verkauf + Chat) + Ungelesen-Badge implementiert - 04.12.2026

- **Verkaufs-Test BESTANDEN (2 Emulatoren, echtes Backend):** User A (test9, Platz 22) verkauft seine Position → User B (test10, Platz 21) kauft → Plätze getauscht, `sold_at`/`bought_at` in der Live-DB korrekt gesetzt.
- **Market "Deine Holding" 1284 = Mock-Platzhalter (kein Bug):** `semelMock.ts:222` — wird angezeigt, solange der User kein offenes Listing hat. Nach dem Verkauf (Listing aktiv) zeigt der Market-Screen die echten Daten.
- **Chat-Test BESTANDEN:** A sucht B per Handle → Chat starten → Nachricht senden → B sieht die Nachricht.
- **Ungelesen-Badge (Chat-Icon) implementiert — vom User gewünscht, da keine Push-Notification:**
  - **Migration `20261204000000_one_shot_message_unread.sql`** (auf Live-DB angewendet + verifiziert): Spalte `one_shot_messages.read_at timestamptz`, Partial Index `one_shot_messages_unread_idx`, `one_shot_unread_count()` (bigint, security definer, `set search_path = ''`, 0 bei null `auth.uid()`), `mark_one_shot_messages_read()` (void, security definer, setzt `read_at = clock_timestamp()`), Grants (revoke all, grant execute to authenticated).
  - **`oneShot.ts`:** `getOneShotUnreadCount()` (RPC `one_shot_unread_count`) + `markOneShotMessagesRead()` (RPC `mark_one_shot_messages_read`).
  - **`Header.tsx`:** neuer Prop `chatBadge?: number` — Badge-Bubble am Chat-Icon (accent-Hintergrund, onAccent-Text, "99+"-Cap, 2px-Surface-Rand).
  - **`SemelApp.tsx`:** `chatUnread`-State, Polling alle 30s + Refresh bei AppState 'active' (gleiches Muster wie `LiveScreen.tsx`), beim Öffnen des Chats `markOneShotMessagesRead()` → Badge auf 0.
  - **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (109/109).
- **WICHTIG (Badge noch NICHT live getestet):** Die Emulatoren laufen die alte EAS-Release-APK (`semel-fix.apk`, Build `b4ee2f7f`) — kein Dev-Client, Metro läuft nicht. Der Badge-Code ist also noch NICHT auf den Emulatoren.
- **Test-Setup (aktuell in Live-DB, temporär):** Ticket 927 = `active` mit Deadline `9999-12-31` (Queue eingefroren, damit die Test-User nicht vorrücken), Dummy-Tickets 863/909–926 + 928 = 20 Wartende vor den Test-Usern, `test_trade_enabled = true`, `launch_at = 9999-12-31`.
- **Nächster Schritt (neue Session):**
  1. Neue APK bauen (EAS) ODER Dev-Client + Metro → auf beide Emulatoren installieren.
  2. Badge live testen: A sendet Nachricht an B → B sieht "1" am Chat-Icon (≤30s oder beim Foreground) → B öffnet Chat → Badge verschwindet. DB-Check: `select recipient_id, read_at from one_shot_messages order by created_at;` (erwartet: `read_at` gesetzt nach Chat-Öffnung).
  3. Danach temporäre DB-Änderungen rückgängig machen (Ticket 927 Deadline, Dummy-Tickets).
- **Offen (später):** Zahlungsmechanismus, "enaff"-Rename.

## Checkpoint: Regression verifiziert + Multi-Geräte-Testsetup (2 Emulatoren) - 03.12.2026

- **Regression behoben & vom User verifiziert:** Neue APK `b4ee2f7f` (Commit `dc1806d`) installiert — Scrollen + Buttons funktionieren wieder. User-Bestätigung: „Scrolling geht."
- **Multi-Geräte-Setup für Chat-/Verkaufs-Test (2 User) eingerichtet:**
  - Emulator 1: AVD `Pixel_8` (ADB `emulator-5554`) — User A.
  - Emulator 2: AVD `Pixel_8_UserB` (ADB `emulator-5556`) — neu angelegt (API 34, x86_64, System-Image war bereits installiert), neue APK installiert, App gestartet.
  - Start-Commands: `emulator -avd Pixel_8_UserB -no-snapshot -no-boot-anim`; APK lokal unter `%TEMP%\semel-fix.apk` (122 MB).
- **Testplan für morgen (Chat + Verkauf mit 2 Usern):**
  1. User A (Emulator 1) einloggen, User B (Emulator 2) mit zweitem Account einloggen.
  2. Chat: A sucht B → Chat starten → Nachricht senden → B prüft Eingang + Notification.
  3. Verkauf: A kauft Position (Buy) → A verkauft (braucht aktiven Queue-Eintrag `status = 'waiting'`, nicht Top 10) → B kauft.
- **Offen:** Chat-End-to-End-Test mit 2 Usern, Verkaufs-Flow mit echtem aktiven Queue-Eintrag, Zahlungsmechanismus, "enaff"-Rename.

## Checkpoint: Regression-Fix — Android-Touch-Freeze nach Verkaufs-Modal - 03.12.2026

- **Ziel:** Regression aus APK `c8cb4e46` (03.12) beheben: nach Öffnen des Verkaufs-Modals auf dem Market-Screen konnte die App nicht mehr gescrollt werden und diverse Buttons reagierten nicht mehr (Screen-Recording des Users, 58s). Prinzip: „wenn etwas funktioniert hat, soll das so belassen werden" — nur der neue Code (Commit `9f60e53`) ist der Verdächtige, da die APK vom 01.12 (`ede0a6b3`) noch lief.
- **Video-Analyse (alle 58 Frames @1fps):** 0–30s normale Navigation (Market, Top 100, Gallery, Account) → ~31s SELL-Tap → 32s Verkaufs-Modal öffnet normal (zeigt bereits den RPC-Fehler „Selling is not possible…") → 34s Modal geschlossen, Navigation auf Account funktioniert NOCH → 38–58s App komplett eingefroren auf dem Account-Screen (kein Scrollen, tote Buttons).
- **Root Cause:** Der Freeze PERSISTIERT auf dem Account-Screen nach dem Verlassen von Market → nicht MarketScreen-State, sondern App-Level. Der neue Verkaufs-Modal ist der EINZIGE Modal mit `TextInput` (Preis-Eingabe) und `MarketScreen` wurde im `ScrollView` von `SemelApp.tsx` gerendert. Auf Android kann ein `TextInput` in einem `Modal`, der in einem `ScrollView` verschachtelt ist, Touch-Events app-weit blockieren. Der alte Kauf-Modal (ohne TextInput) lief problemlos.
- **Fix (2 Dateien, minimal):**
  - **`SemelApp.tsx`** — `MarketScreen` aus dem gemeinsamen `ScrollView` herausgezogen (als eigenes Sibling-Element). Die anderen 4 Screens (live, gallery, top100, account) bleiben unverändert im `ScrollView`.
  - **`MarketScreen.tsx`** — eigener interner `ScrollView` für den Content (gleiche Padding-Styles wie der äußere: `paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120`), damit der Market-Screen weiter scrollt. Neue `closeSellModal()`-Funktion mit `Keyboard.dismiss()` — wird beim Schließen des Verkaufs-Modals verwendet (Cancel-Button, Android-Back via `onRequestClose`, nach erfolgreichem Verkauf) als Sicherheitsnetz gegen hängende Tastatur/Fokus.
- **Unverändert:** Kauf-Modal, Abbrechen-Modal, Buy/Sell-Logik, `semelData.ts`, `Button.tsx`, alle anderen Screens.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (109/109).
- **Verkaufs-RPC-Fehler (geklärt, kein Bug):** `list_one_shot_position` (aktuelle Version in `20260915030000_protect_top_ten_positions.sql`) wirft bewusst eine Exception, wenn: Konto bereits verkauft (`sold_at`) oder gekauft (`bought_at`), kein aktiver Queue-Eintrag mit `status = 'waiting'`, Position in den geschützten Top 10, oder Listing-Limit (10/Stunde) erreicht. Der Test-User im Video hat vermutlich keinen aktiven „waiting"-Queue-Eintrag oder ist in den Top 10. Frontend zeigt den Fehler korrekt an — keine Änderung nötig.
- **Commit + Push:** `dc1806d` „fix: move MarketScreen out of shared ScrollView to unblock Android touch" → origin/master.
- **APK gebaut:** `b4ee2f7f-07f6-4cf6-8a07-d84ea3e95df6` — https://expo.dev/accounts/enaff/projects/one-app/builds/b4ee2f7f-07f6-4cf6-8a07-d84ea3e95df6 (direkt: https://expo.dev/artifacts/eas/STIPT-sFKj5FlPBFVU490G8PbsURzQrdx-jVq2WzSoE.apk)
- **Nächster Schritt:** Neue APK auf dem Emulator installieren und verifizieren: Market → SELL → Modal öffnen → schließen → scrollen + Buttons funktionieren wieder (Original-Regression).

## Checkpoint: Deployment Messaging-Migration + SQL-Bugfixes + APK-Build - 03.12.2026

- **Ziel:** Die nie deployed gewesene Messaging-Migration `20261106020000_one_shot_engagement_and_messaging.sql` auf das live Supabase-Projekt (`evtqswcjkpleoianiztd`) anwenden und eine neue Android-APK bauen.
- **Deployment:** `supabase db push --linked` — die Migration enthielt drei SQL-Bugs, die nur gegen eine echte Datenbank auffallen (Unit-Tests mocken `supabase.rpc`, SQL wird nie geparst):
  1. **`one_shot_conversations()`:** `jsonb_agg(...)`-Subquery wurde zu früh geschlossen (klammerungleich) → Syntax-Fehler beim Push.
  2. **`one_shot_top100()`:** gleicher Klammer-Bug.
  3. **`one_shot_top100()`:** `both` ist ein reserviertes PostgreSQL-Keyword und darf nicht als Subquery-Alias verwendet werden → `both` → `msgs`.
  4. **`one_shot_top100()` (Runtime-Bug, nach Deployment gefunden):** Feldzugriff auf eine Composite-Spalte (`ranked.photo.user_id`) ist in PostgreSQL ILLEGAL → `42P01: missing FROM-clause entry for table "photo"`. Fix: innere Subquery wählt nur `p.id as photo_id`, äußere Query joined zurück auf `one_shot_photos` (selbes Muster wie `one_shot_notifications()`).
- **Neue Migration `20261203000000_one_shot_top100_fix.sql`:** `create or replace function public.one_shot_top100(p_period text default 'all')` mit korrigiertem Code + revoke/grant — nötig, weil die alte Migration auf dem Live-DB bereits angewendet war und eine Edit dort nicht neu ausgeführt wird.
- **Verifiziert (Live-DB):** Alle 5 Funktionen existieren und laufen: `one_shot_conversations()` → `[]` ✓, `one_shot_top100('all')` → 4 Einträge ✓, `one_shot_notifications()`, `search_one_shot_people()`, `send_one_shot_message()` vorhanden ✓.
- **Commit:** `e5555d4` — `fix: correct one_shot_top100 composite column access and messaging migration syntax` (beide Migrations-Dateien), gepusht nach origin/master.
- **APK gebaut:** `c8cb4e46-7274-4cb0-93af-54ea2267cafd` — https://expo.dev/accounts/enaff/projects/one-app/builds/c8cb4e46-7274-4cb0-93af-54ea2267cafd
- **CLI-Lesson:** `supabase db query --linked "$sql"` scheitert, wenn das SQL mit einer `--`-Kommentarzeile beginnt (CLI parst es als Flag) → Workaround: `supabase db query --linked --file <pfad>`.
- **Nächster Schritt:** APK-URL dokumentieren, End-to-End-Test auf dem Emulator (Chat + Notifications + Verkaufen gegen echtes Backend). Offen: Zahlungsanbieter, "enaff"-Rename.

## Checkpoint: Punkt 1 + 2 — Verkaufen (Market) + Neuen Chat starten (Personensuche) - 02.12.2026

- **Ziel:** Die zwei offenen Punkte aus FORTSCHRITT.md umsetzen: (1) der tote „VERKAUFEN"-Button auf dem Market-Screen führt jetzt in einen echten Verkaufs-Flow (Backend-RPCs existierten bereits — reines Frontend-Wiring + Adapter-Erweiterung); (2) im Chat kann man per @Benutzername eine Person suchen und einen neuen Chat starten (erforderte eine NEUE Supabase-Funktion, weil `search_one_shot_handles` nur Handles zurückgibt, Messaging aber `user_id` braucht).
- **Punkt 1 — Verkaufen (Market):**
  - **Neu Migration `20261202000000_one_shot_people_search.sql`** — `search_one_shot_people(p_query text)` (security definer, `set search_path = ''`), gleiche Filter wie `search_one_shot_handles` (Präfix-Match `^[a-z][a-z0-9_]{1,23}$`, sich selbst ausschließen, gesperrte via `one_shot_private.is_suspended` ausschließen, geblockte via `one_shot_blocks` in beide Richtungen ausschließen, limit 10), gibt `jsonb_agg(jsonb_build_object('handle', h.handle, 'user_id', h.user_id) order by handle)` zurück; revoke + grant execute to authenticated; in begin/commit.
  - **`oneShot.ts`** — neuer Typ `OneShotPersonSearchResult = { handle: string; user_id: string }` + Wrapper `searchOneShotPeople(query)` (RPC `search_one_shot_people`, `{ p_query }`). `searchOneShotHandles` bewusst UNVERÄNDERT gelassen (Dead-Code `OneShotScreen.tsx`/`LiveMoment.tsx` nutzt es und wird typechecked).
  - **`semelData.ts`** — `SemelMarketData` um `sell(price?)`, `cancelSell()`, `ownListing: OneShotListing | null` erweitert. `useSemelMarket` neu geschrieben: neuer `ownListing`-State (aus `listings.find(l => l.is_own)`, bei Mock-Fallback auf null), `sell`-Callback (`listOneShotPosition(price)` → `refresh()` → true / catch → false), `cancelSell`-Callback (`cancelOneShotListing()` → `refresh()` → true / catch → false).
  - **`MarketScreen.tsx`** — `sell`/`cancelSell`/`ownListing` aus dem Hook entpackt. VERKAUFEN-Button jetzt klickbar → Verkaufs-Modal (Preis-`TextInput` + Hinweis „leer = nur Interesse" + Bestätigen via `sell(price)`). Wenn `ownListing` vorhanden: aktiver-Verkauf-Zustand (Badge „ZUM VERKAUF" + Preis) mit „ABBRECHEN"-Option (`cancelSell()`). Erfolgs-Banner für Verkauf. `TextInput`-Import + neue Styles (sellActiveRow/Badge/Price, sellCancelBtn/Text, sellPriceLabel/Input/Hint, sellErrorText).
- **Punkt 2 — Neuen Chat starten (Personensuche):**
  - **`ChatNotifications.tsx`** — Suchzeile (TextInput + Suchen-Button) oben in der Konversationsliste. `runSearch()` → `searchOneShotPeople(query)` (stript `@`, lowercases) → Ergebnisliste (Karten mit `@handle`). Tap auf Ergebnis → `openSearchResult()` → synthetisierte Konversation `{ user_id, handle, last_at: now, last_kind: 'text' }` → `openConversation()`. Such-State wird beim Schließen/Öffnen des Chats und beim Öffnen einer Konversation zurückgesetzt.
- **i18n (de + en, synchron):** Chat-Such-Keys (`chat.searchPlaceholder`, `chat.search`, `chat.searching`, `chat.noResults`, `chat.results`) + Market-Verkaufs-Keys (`sellTitle`, `sellText`, `sellPriceLabel`, `sellPricePlaceholder`, `sellPriceHint`, `sellConfirm`, `sellCancel`, `sellSuccess`, `sellActive`, `sellCancelTitle`, `sellCancelText`, `sellCancelConfirm`, `sellError`). Ungenutzter `sellInfo`-Key aus beiden entfernt.
- **Test:** `oneShot.test.ts` — neuer Test „finds people by handle and returns handle plus user id for starting chats" (mockt RPC, erwartet `[{handle, user_id}]`-Shape + korrekten RPC-Call).
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (109/109 Tests, +1 neu).
- **WICHTIG (Deployment):** Die neue Migration `20261202000000_one_shot_people_search.sql` muss auf das live Supabase-Projekt angewendet werden (`supabase db push` oder SQL-Editor), damit die Chat-Personensuche gegen das echte Backend funktioniert.
- **Nächster Schritt:** Migration auf Supabase anwenden, Android-APK neu bauen (`eas build --platform android --profile preview`) und End-to-End testen (Market → Verkaufen → Preis → Bestätigen; Chat → Person suchen → Chat starten). Offen: Zahlungsanbieter, "enaff"-Rename.

## Checkpoint: Emulator-Bugfixes — Gallery-Crash + Dark-Mode Tab-Label - 01.12.2026

- **Ziel:** Zwei Bugs aus dem Android-Studio-Emulator-Test (Pixel 8, API 34, Dark Mode) beheben.
- **Bug 1 — Gallery-Crash nach Foto:** App stürzte ab, wenn nach Queue-Beitritt + Fotoaufnahme auf den Gallery-Tab gewechselt wurde. `FATAL EXCEPTION: mqt_v_native` → `TypeError: Cannot read property 'toString' of undefined` in `formatNumber`. Ursache: Backend liefert für frische Fotos `likes: null`/`undefined`, `formatNumber` (`semelMock.ts`) rief ungeschützt `.toString()` auf. Fix: `formatNumber(value: number | null | undefined)` mit `(value ?? 0)` — deckt alle 4 Call-Sites ab (GalleryScreen ×2, AccountScreen, MarketScreen). Zusätzlich Guard in `photoToGalleryShot` (`semelData.ts`): `likes: photo.likes ?? 0`, damit das Like-Toggle keine NaN-Werte produziert.
- **Bug 2 — Dark-Mode unsichtbarer Tab-Label:** Im Dark Mode war das aktive Tab-Label in der Bottom-Nav unsichtbar. Ursache: `labelActive` nutzte `colors.onInverse` (#121214 Ink) auf dunklem `tabBar` (#1E1E20) — fast unsichtbar. Fix: `BottomNav.tsx` → `labelActive: { color: colors.tabActive }` (#FFA500 Orange, passend zum aktiven Icon).
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **APK gebaut:** `ede0a6b3-9d47-4516-b31d-925e0abc7768` — https://expo.dev/accounts/enaff/projects/one-app/builds/ede0a6b3-9d47-4516-b31d-925e0abc7768
- **Re-Test (01.12.):** Vom User bestätigt — beide Bugs behoben (Gallery nach Fotoaufnahme ohne Crash, Dark-Mode Tab-Label sichtbar). ✓
- **Nächster Schritt:** Offen: Zahlungsanbieter, "enaff"-Rename. Sonst auf User-Wunsch weiter.

## Checkpoint: Phase 8 — Screen-Review Anpassungen (7 Punkte) - 26.11.2026

- **Ziel:** Screen-für-Screen-Review des Users (annotierte Screenshots) umsetzen. 7 Punkte gesammelt und in einem Durchgang umgesetzt.
- **Punkt 1 — Login-Tastatur:** Auf Android bedeckte die Tastatur die Eingabefelder. Fix: `app.json` → `android.softwareKeyboardLayoutMode: "resize"` + `LoginScreen.tsx` → `KeyboardAvoidingView behavior="padding"` (vorher nur iOS).
- **Punkt 2 — Tab-Leiste unter System-Navbar:** Auf allen Screens wurde die Bottom-Nav von der System-Navigation abgedeckt. Fix: `SemelApp.tsx` → `SafeAreaView edges` um `'bottom'` erweitert. **Nachtrag (26.11.):** Die `SafeAreaView`-Edge allein reichte nicht, weil die BottomNav mit `position: absolute` positioniert ist und das Padding ignoriert. Echter Fix: `BottomNav.tsx` → `useSafeAreaInsets()` + `bottom: 18 + insets.bottom` (statisches `bottom: 18` aus dem Stylesheet entfernt).
- **Punkt 3a — Live-Pill „Verbinde...":** Die Pill zeigte fälschlich den Verbindungs-Status. Fix: `LiveScreen.tsx` → `clockLabel` zeigt jetzt den Countdown der aktuellen Foto-Sichtbarkeit (`remaining`), solange `visibleSeconds > 0`, sonst `queue.connecting`.
- **Punkt 3b — „Weltweit" entfernen:** Inline-Block aus `LiveScreen.tsx` entfernt, `Globe2`-Import + i18n-Key `live.worldwide` (de+en) gelöscht.
- **Punkt 3c — „Tur" → „Turn":** 5 Vorkommen in `de.ts` korrigiert (autoStart 2x, rule2, rule3, pushUnavailable).
- **Punkt 3d — „24 Stunden sichtbar" entfernen:** Footer-Block aus `LiveScreen.tsx` entfernt, i18n-Key `live.footer` (de+en) gelöscht.
- **Punkt 7 — Chat 💬 + Glocke 🔔 verdrahten:** Beide Header-Icons waren tote Buttons. Die Messaging- und Notifications-Panels existierten bereits im alten `OneShotScreen.tsx` + Backend-RPCs. Fix: **Neu `ChatNotifications.tsx`** (`one-app/src/screens/semel/`) — Notifications-Modal (Liste, ungelesen-Highlight, Foto-Vorschau, „alle gelesen" beim Schließen) + Chat-Modal (Konversationsliste, Einzelchat, Text- + Bild-Nachrichten via `ImagePicker` + `sendOneShotMessageImage`), im Semel-Design (harte Schatten, Rubik/Plus Jakarta Sans, Teal-Akzente). `SignedImage`-Komponente für signierte Foto-URLs (via `getOneShotPhotoUrl`, AppState-Reload, Retry). `SemelApp.tsx` hält `chatOpen`/`notificationsOpen`-State und leitet `onChat`/`onBell` an `<Header>` weiter. i18n-Key `chat.back` (de+en) ergänzt.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Android-APK neu bauen (`eas build --platform android --profile preview`) und auf dem Gerät testen (Login-Tastatur, Tab-Leiste, Live-Texte, Chat + Notifications). Offen: Zahlungsanbieter, "enaff"-Rename.

## Checkpoint: Phase 7 — Queue-Flow in neues Semel-Design (Kern der App wiederhergestellt) - 24.11.2026

- **Ziel:** Der Kern der App (Queue beitreten → warten → bei aktivem Spot fotografieren → veröffentlichen) war in den neuen Semel-Screens verloren gegangen — der Live-Screen zeigte nur Mock-Daten (Startposition 1284) und hatte keine echten Aktionen. Die komplette Queue-Logik aus `oneShot.ts` + `OneShotScreen.tsx`/`LiveMoment.tsx` wurde 1:1 in das neue Semel-Design portiert.
- **Neu: `useSemelQueue.ts`** (`one-app/src/lib/`) — zentraler Hook für den echten Queue-Flow. Hält `state`/`offset`/`now` (1s-Tick), `photo`, `brandBroadcast`, `loading`/`busy`/`error`/`notice`/`pendingEntry` und leitet `seconds`/`visibleSeconds`/`launchSeconds` ab. Auto-Refresh: Mount + 5s-Interval + 1s-Clock + AppState 'active'. Aktionen: `join`, `leave`, `uploadPhoto` (mit `uploadAndPublishOneShot` + `pendingEntry`-Recovery bei unbestätigtem Upload), `retryPublish`, `recoverUpload`, `vote`, `like`, `openPhoto`.
- **`LiveScreen.tsx` komplett neu geschrieben** (404 Zeilen) — echter Queue-Flow im Semel-Design:
  - **Statuszeile** — LIVE-Badge (Lilac) + Countdown-Pill (Clock3 + Uhrzeit-Label).
  - **Queue-Karte** (Teal, harte Schatten) — 4 Zustände: **aktiv** (CountdownRing 60s + „Foto machen"/„Hochladen"-Buttons), **wartend** (Position-Pill + „Warteschlange verlassen"), **neu** (Join-Button + Regeln + Launch-Countdown), **verbraucht** (Hinweis). Vor Launch: Launch-Datum + großer Countdown.
  - **Neuester Moment** — `PhotoImage` (signierte URL, 45s-Refresh, Expired/Unavailable/Retry) + Like-Overlay + Vote/Views/Details-Actions + Byline; Brand-Broadcast via `BrandMomentMedia`; leerer Zustand (Lilac, rotierter Frame).
  - **Recovery-Karten** — `pendingEntry` (Retry-Veröffentlichen) + `recoverUpload` (bei aktivem Spot ohne bestätigtes Foto).
  - **Kamera-Modal** — `CameraView` (hinten, picture), Shutter-Button, Timer-Pill, Fehler-Handling.
- **`App.tsx`** — übergibt `userId`/`userIdentity`/`userEmail`/`phoneVerified` an `<SemelApp>`.
- **`SemelApp.tsx`** — neuer `Props`-Typ, nimmt die 4 User-Props entgegen, leitet sie an `<LiveScreen>` weiter + `onAccount={() => setView('account')}`.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Android-APK neu bauen (`eas build --platform android --profile preview`) und End-to-End testen (Login → Queue beitreten → Spot abwarten → fotografieren → veröffentlichen). Offen: Zahlungsanbieter, Dark-Mode, "enaff"-Rename.

## Checkpoint: Phase 6 — Login-Flow (funktionierende App) - 22.11.2026

- **Ziel:** Aus dem Design-Demo eine voll funktionsfähige, testbare App machen: Login/Registrierung als Gate vor den 5 Screens, Logout im Account-Screen. Nach erfolgreichem Login lädt `SemelApp` mit echter `userId` und alle Screens zeigen echte Supabase-Daten (Adapter aus Phase 5).
- **Neu: `LoginScreen.tsx`** (`one-app/src/screens/semel/`) — Login/Registrierung im Semel-Design (harte Schatten, Rubik/Plus Jakarta Sans, Teal-Button). Tabs „Anmelden"/„Registrieren", E-Mail + Passwort mit Show/Hide, Fehler- und Erfolgs-Meldungen. Login via `signInOneShotBusiness`, Registrierung via `registerOneShotPrivate` (bei `false` → Hinweis „E-Mail bestätigen").
- **`App.tsx`** — `AppReady` rendert jetzt: `userId` vorhanden → `<SemelApp key={userId} />`, sonst `<LoginScreen />`. Der „Anonym stöbern"-Button wurde entfernt (App ist nur noch mit Login nutzbar). Der Auth-State-Change-Listener übernimmt den Wechsel automatisch: Login → `userId` gesetzt → SemelApp mountet mit echten Daten; Logout → `userId` null → LoginScreen.
- **`AccountScreen.tsx`** — Logout-Button verdrahtet mit `signOutOneShot()`.
- **i18n** — neue Keys `semel.login.*` in `de.ts` + `en.ts` (title, subtitle, mode, emailLabel/Placeholder, passwordLabel/Placeholder, show/hidePassword, signIn, register, confirmEmail, registered).
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Funktionierendes Android-APK bauen (`eas build --platform android --profile preview`) und End-to-End testen (Login → echte Daten → Logout). Offen: Zahlungsanbieter, Dark-Mode, "enaff"-Rename.

## Checkpoint: Phase 5 — Supabase-Adapter (alle 5 Screens auf echte Daten) - 22.11.2026

- **Ziel:** Alle 5 Screens von Mock-Daten auf echte Supabase-Daten umstellen, ohne das Design zu ändern. Neue Adapter-Schicht `one-app/src/lib/semelData.ts` holt die Daten über die bestehenden `oneShot.ts`-RPC-Wrapper, mappt sie auf die exakten Shapes aus `semelMock.ts` und fällt bei Fehler/keinen Daten/keinem Login automatisch auf die Mock-Daten zurück.
- **Neu: `semelData.ts`** — 5 Hooks + gemeinsame Typen/Helper:
  - `useSemelLive()` — `getTimedOneShotState()` + `getOneShotLatestPhoto()`; Countdown = Deadline des aktiven Spots (via `remainingSeconds`), Shot = letztes veröffentlichtes Foto, Position aus dem eigenen Queue-Eintrag (waiting/active/offered).
  - `useSemelGallery()` — `getOneShotGallery('latest')`; 24h-Counter aus `created_at`; `toggleLike` = optimistischer Flip + `engageOneShotPhoto(id, 'like')` (Rückgängig bei Fehler).
  - `useSemelTop100()` — `Promise.all` über `all`/`month`/`week`; GOAT = Rang 1, Podium = Rang 2–3, Zeilen = Rang 4–8; leere Periode fällt auf den Mock zurück.
  - `useSemelMarket()` — `getOneShotMarket()`; eigene Position = Listing mit `is_own` (Besitz-Karte), Spots = fremde Listings; `buy` = `buyOneShotPosition(spotId)` + Refresh, gibt `boolean` zurück.
  - `useSemelAccount()` — `supabase.auth.getSession()`; E-Mail/Telefon aus dem User, Benutzername via `getOneShotHandle()`, Bestätigungs-Flags aus `email_confirmed_at`/`phone_confirmed_at`, Blockierte via `getOneShotBlocks()`.
  - Gemeinsame Typen: `SemelData<T> {data, source: 'real'|'mock', loading, error, refresh}`, `SemelGalleryData` (+`toggleLike`), `SemelMarketData` (+`buy`).
- **Screens verdrahtet (Design 1:1, nur Datenquelle getauscht):**
  - **LiveScreen** — `useSemelLive()`; Countdown-Reset auf `data.countdownSeconds`.
  - **GalleryScreen** — `useSemelGallery()`; Shots + 24h-Counter aus Hook, Like via `toggleLike`.
  - **Top100Screen** — `useSemelTop100()`; aktiver Range-Datensatz aus Hook.
  - **MarketScreen** — `useSemelMarket()`; lokale State-Sync auf `[market]`, `confirmBuy` async mit `await buy(...)` (UI nur bei Erfolg aktualisiert).
  - **AccountScreen** — `useSemelAccount()`; Re-Sync-`useEffect` auf `accountData` (lokale SMS-Verifikation bleibt bis zum nächsten Daten-Laden erhalten).
- **Bewusst Mock-behalten (keine echte Datenquelle vorhanden):** Market `top500`/`volume24h`, Live `city`/`spot` (als „—"), Account `globalRank`/`likes`/`photoPlaceholder`.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Echter End-to-End-Test mit Supabase (Login + Datenfluss). Offen: Zahlungsanbieter für echten Kauf-Flow, Dark-Mode-Entscheidung, "enaff"-Rename-Entscheidung.

## Checkpoint: Phase 4 — Features/Logik (lokal mit Mock-Daten) - 22.11.2026

- **Ziel:** Alle 5 Screens mit lokalen Mock-Daten (`one-app/src/lib/semelMock.ts`) verdrahten, Interaktionen funktionieren lassen, i18n-Keys ergänzen. Supabase-Integration bewusst aufgeschoben (nächster Schritt nach lokaler Freigabe).
- **Neu: `semelMock.ts`** — zentrale Mock-Quelle mit Typen + Formattern (`formatNumber`, `formatCompact`, `formatCountdown`, `formatDuration`, `formatPrice`) + allen 5 Mocks (live, gallery, top100, market, account).
- **LiveScreen** — Mock-Daten + i18n; Countdown tickt (1s-Interval), Position/Fortschritt aus Mock.
- **GalleryScreen** — Mock-Daten + i18n; Sortier-Tabs (Neueste/Beliebteste) wechseln die Sortierung, Like-Button mit Toggle.
- **Top100Screen** — Mock-Daten + i18n; Range-Tabs (EWIG/DIESER MONAT/DIESE WOCHE) wechseln den kompletten Datensatz (GOAT + Podium + Zeilen), Like-Buttons auf GOAT + Podium mit Toggle, Zeilen via RowCard mit i18n-Rang-Änderung.
- **MarketScreen** — Mock-Daten + i18n; Countdown pro Spot tickt (1s), Kauf-Flow simuliert (Modal mit Bestätigen/Abbrechen), Erfolgs-Banner (auto-dismiss 3.5s), Besitz-Karte aktualisiert sich nach Kauf, gekaufter Spot wird aus der Liste entfernt.
- **AccountScreen** — Mock-Daten + i18n; SMS-Verifizierung simuliert (Code 123456, Fehler-/Erfolgs-Feedback, Status wechselt nach Erfolg), Sprache verdrahtet auf `changeLanguage` (de/en), Theme verdrahtet auf `setPreference` (Hell/Dunkel/System), Blockierte-Personen-Modal (3 Profile), Abmelden-Button.
- **SpotCard** — i18n-fähig gemacht (from/fixedPrice/endsIn/buyNow via `t()`), `buyLabel` optional.
- **i18n** — neue Keys in `de.ts` + `en.ts` (beide synchron): `semel.top100.{risersRange,theGoat,silver,bronze,changeUp,changeSame}`, `semel.market.sortedByRank`, `semel.account.smsError`.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Supabase-Integration (nach lokaler Freigabe). Offen: Dark-Mode-Entscheidung, Zahlungsanbieter für echten Kauf-Flow, "enaff"-Rename-Entscheidung.

## Checkpoint: Phase 3 — Screens (Live, Gallery, Top 100, Market, Account) - 20.11.2026

- **5 neue Screens in `one-app/src/screens/semel/`** (statisches Layout mit Mock-Daten 1:1 zu den finalen Preview-Screens, alle mit `themedStyles` + `useTheme`):
  - **SemelApp** — Container: SafeAreaView + Header (Brand "semel.", Profil-Icon öffnet Account) + ScrollView mit aktivem Screen + schwebende BottomNav. `type ScreenView = TabId | 'account'`.
  - **LiveScreen** — Status-Zeile (LIVE-Badge orange + Countdown-Pille "0:27 MIN."), Shot-Karte mit Overlays (User/Ort/Likes) + Teal-Positionskarte ("DEINE POSITION", "#1'284", Wartezeit, Fortschritt 75%, "STAGE ENTRANCE").
  - **GalleryScreen** — Counter-Pille ("HEUTE · 1'440 FOTOS"), Sortier-Tabs (Neueste/Beliebteste), 2-Spalten-Grid mit Shot-Karten (Zeit-Badge, Like-Button mit Toggle, Avatar + User + Likes).
  - **Top100Screen** — Hall-of-Fame-Pille, Range-Tabs (EWIG/DIESER MONAT/DIESE WOCHE), GOAT-Karte (verifiziert, 48.2k Likes), Silber/Bronze-Podium, AUFSTEIGER-Zeilen #4–#8 (via RowCard).
  - **MarketScreen** — Live-Marktplatz-Pille, Teal-Besitz-Karte ("#1'284", Marktwert € 45.00, +14.2%, VERKAUFEN), Stat-Kacheln, DIREKTKAUF-Sektion mit SpotCards.
  - **AccountScreen** — Forever-Pille, Foto-Karte (#14 GLOBAL, 482 Likes), Konto-Status, Account-Zeilen (E-Mail/Passwort/Benutzername/Mobilfunk + SMS-Verifizierung), Sprach- & Theme-Wahl (Deutsch/English, Hell/Dunkel), Blockierte-Personen, Abmelden-Button.
- **Navigation verdrahtet:** `App.tsx` rendert jetzt `SemelApp` als aktiven Einstieg (Auth/i18n/Fonts-Setup bleibt unverändert); `OneShotScreen` bleibt als Datei erhalten und wird weiterhin direkt getestet.
- **Design-Regel eingehalten:** alle Teal-Flächen mit dunklem Text (`onAccent` #121214), Hard-Shadows via `shadowOpacity: 1, shadowRadius: 0`.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Phase 4 — Features/Logik (Gallery 24h-Counter + Sortierung, Top 100 Sortierung + Like, Market Kauf-Flow + Countdown, Account SMS + Sprache/Theme + Blocks + Logout, Live Position + Warteschlange + Stage).

## Checkpoint: Phase 2 — Gemeinsame Komponenten - 20.11.2026

- **10 neue Komponenten in `one-app/src/components/`** (1:1 aus den finalen Preview-Screens, alle mit `themedStyles` + `useTheme`):
  - **Header** — Brand-Wortmarke (Rubik 800, 27px, Teal) + 3 runde Icon-Buttons (Chat/Glocke/Profil, 40×40, Weiss, 2px Rand, 3px Hard-Shadow).
  - **BottomNav** — schwebende dunkle Pillen-Nav mit 4 Tabs (Live/Gallery/Top 100/Market), exakte SVG-Icons aus der Preview; inaktiv #9CA3AF, aktiv Label Weiss + Icon #FFA500.
  - **Pill** — runde Filter-Pille (Weiss, aktiv Teal mit dunklem Text), optional drückbar mit Shadow-Shift.
  - **Card** — Weiss-Karte mit 2px schwarzem Rand, Radius 22, Hard-Shadow 5px 5px 0; optional drückbar, `tint` für Teal-Karten.
  - **Button** — Vollbreiten-Button (Varianten teal/orange/dark), Rubik 800 Label, Hard-Shadow, Pressed-Shift, Disabled-State.
  - **Avatar** — Kreis mit 2px Rand, Rubik 800 Initialen, Tints teal/orange/weiss, optional Online-Punkt.
  - **Badge** — kleine Pille (Rubik 800, 9px, Letter-Spacing 0.5), Tints orange/teal/weiss/grau.
  - **StatCard** — kompakte Statistik-Kachel (kleines graues Label + Rubik 800 Wert, optional Teal).
  - **SpotCard** — Market-Angebot: Avatar, Spot-ID + Badge, Verkäufer, Festpreis, "Endet in …" + SOFORT-KAUFEN-Button.
  - **RowCard** — Top-100-Zeile: Rang, User + Sub, Likes, Rang-Änderung (up = Teal, same = grau).
- **Design-Regel eingehalten:** alle Teal-Flächen mit dunklem Text (`onAccent` #121214), Hard-Shadows via `shadowOpacity: 1, shadowRadius: 0`.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests).
- **Nächster Schritt:** Phase 3 — Screens in Reihenfolge Live → Gallery → Top 100 → Market → Account (erst statisches Layout mit Mock-Daten 1:1 zu den Screenshots, dann Daten-Anbindung).

## Checkpoint: Phase 1 — Design-Tokens & Fonts im App-Code - 20.11.2026

- **theme.ts (lightColors) auf das finale Design gebracht:** Cream-Hintergrund #FAF6EC, Weiss-Karten, schwarze Ränder #121214, Teal #00B2A9, Orange #FFA500, Gold #B28E4C, Rot #EF4444, Grün #10B981, Tab-Bar #121214 (aktiv #FFA500, inaktiv #9CA3AF).
- **Wichtige Regel umgesetzt:** `onAccent` = #121214 (dunkler Text auf Teal, nie Weiss) — entspricht der Design-Regel "Teal-Elemente immer mit schwarzem Text".
- **Neue Tokens:** `rowSeparator` (#F0EBE0 light / #303032 dark) für Zeilen-Trennlinien, `lightOrange` (#FFE8C2 light / #3A2A12 dark) für weiche Orange-Hintergründe.
- **darkColors** konsistent gehalten (neue Keys ergänzt, Pop-Farben auf #FFA500/#B28E4C).
- **Fonts:** Plus Jakarta Sans 600 (SemiBold) nachgeladen in App.tsx; `bodySemiBold` zeigt jetzt auf 600 statt 500 (Tab-Text, Labels, Captions — entspricht der Preview). Rubik 700/800 + PJS 400/500/700 waren bereits vorhanden.
- **Validiert:** `npm run typecheck` ✓, `npm test` ✓ (108/108 Tests). Keine hartkodierten alten Farbwerte im Code gefunden.
- **Nächster Schritt:** Phase 2 (gemeinsame Komponenten: Header, BottomNav, Pill, Card, Button).

## Checkpoint: Finaler Check aller 5 Screens (Phase 0 Punkt 2) - 20.11.2026

- **Alle 8 Screenshots neu erzeugt und visuell geprüft** (5 Haupt-Screens + 3 Full-Page):
  - **Live:** Positionskarte "PLATZ 12" mit dunklem Text auf Teal (wie Market), Stage-Karte, Wartepille, Bottom-Nav — konsistent.
  - **Gallery:** Sortier-Pills "Neueste/Beliebteste" (Highlights entfernt), Like-Pill mit Herz, keine Fusszeile mehr — konsistent.
  - **Top 100:** "LIVE TRENDING" entfernt, EWIG-Punkt schwarz, THE GOAT / #2 / #3 Karten, Aufsteiger-Liste mit dunklem Text auf Teal-Pills — konsistent.
  - **Market:** Liquidität & Meine Angebote entfernt, "Endet in …" vereinheitlicht, DEIN AKTUELLER BESITZ Karte mit dunklem Text auf Teal — konsistent.
  - **Account:** Sprache/Theme-Pills mit dunklem Text auf Teal, Verifizierungs-Status, Abmelden-Button — konsistent.
- **Regeln bestätigt:** Alle Teal-Elemente (#00B2A9) mit dunklem Text #121214; schwarze Elemente mit Weiss; Rubik (Headlines/Labels) + Plus Jakarta Sans (Body) durchgängig; 2px schwarze Ränder + Hard-Shadows.
- **Keine offenen Design-Fehler gefunden.** Phase 0 ist damit vollständig (Emoji-Entscheidung + Final-Check).
- **Nächster Schritt:** Design-Sign-off durch Nutzer → Phase 1 (Design-System in den Code: theme.ts Tokens, Fonts).

## Checkpoint: Emoji-Entscheidung — Herz bleibt - 20.11.2026

- **App-eigenes Emoji verworfen:** Konzept-Seiten mit SVG-Vorschlägen wurden erstellt und geprüft (abstrakt: Funke/Punkt/Blitz/S/Flamme; Affe: 5 Varianten; Gorilla: 10 Varianten aus dem Gemini-Anhang, Kopf + ganzer Gorilla in 5 Stilen).
- **Entscheidung Nutzer:** Alle Affen-/Gorilla-Varianten abgelehnt — **das Like-Icon bleibt das Herz ❤️.**
- **UMSETZUNGSPLAN.md aktualisiert:** Phase 0 Punkt 1 als entschieden markiert, Phase 1 (SemelIcon → Herz), Phase 4 (Like-Button mit Herz), offene Frage 4 als entschieden markiert.
- **Nächster Schritt:** Finaler Check aller 5 Screens (Phase 0 Punkt 2) → Design-Sign-off → Phase 1 (Design-System in den Code).

## Checkpoint: Design fast final + Umsetzungsplan erstellt - 20.11.2026

- **Teal-Text-Vereinheitlichung (alle Screens):** Alle Elemente mit Teal-Hintergrund `#00B2A9` haben jetzt durchgängig dunklen Text `#121214` statt Weiß:
  - Gallery: `.tab-pill.active`, `.avatar`
  - Top 100: `.tab-pill.active`, `.range-pill`, `.tab-pill .dot` (Punkt bei "EWIG")
  - Account: `.choice-pill.active` + Haken-Markierung
  - Bewusst beibehalten (schwarzer Hintergrund, nicht Teal): Bottom-Nav, Sort-Pills, "VERIFIZIERT"-Badge (vor Entfernung), Live-Wartepille.
- **Market Screen – weitere Bereinigung:**
  - "QUEUE POSITION" Label entfernt (nur noch die Zahl #1'284).
  - "⚡ Blitzübertrag" entfernt (nur noch "von @lukas").
  - "VERIFIZIERT" Badge bei SPOT #189 entfernt.
  - Alle drei Spot-Zeitangaben vereinheitlicht auf Kauf-Endzeit: "Endet in 14 Min" / "Endet in 42 Min" / "Endet in 1 Std" (statt "Vor … Min gelistet").
  - Tab "VERFÜGBAR (28)" entfernt (inkl. verwaistem CSS).
- **Top 100 Screen:** "LIVE TRENDING 📈" entfernt (inkl. CSS); Range-Pill "#4 – #10" bleibt rechtsbündig.
- **Umsetzungsplan erstellt:** Neue Datei `UMSETZUNGSPLAN.md` mit Phasenplan vom finalen Design zur App:
  - Phase 0: Letzte Design-Entscheidungen (App-eigenes Emoji/Icon entwickeln, Final-Check, Design-Sign-off)
  - Phase 1: Design-System in den Code (theme.ts Tokens, Fonts, SemelIcon)
  - Phase 2: Gemeinsame Komponenten (Header, BottomNav, Pill, Card, Button, …)
  - Phase 3: Screens umsetzen (Live → Gallery → Top 100 → Market → Account)
  - Phase 4: Funktionen & Logik (Counter, Sortierung, Kauf-Flow, Verifizierung)
  - Phase 5: Testen & Feinschliff (1:1-Vergleich, i18n, Beta-Checkliste)
  - Offene Fragen: Dark Mode, Supabase-Tabellen, Zahlungsanbieter, Emoji-Stil.
- **Nächster Schritt:** App-eigenes Emoji/Icon entwickeln (Konzept-Seite in der Preview-Site mit SVG-Vorschlägen).

## Checkpoint: Gallery-Bereinigung + Live-Positionskarte an Market angleichen + Market-Felder entfernen - 20.11.2026

- **Gallery Screen (nur Preview-Site, kein App-Code):**
  - Fußzeile "Visible to everyone until Nov 19, 2026, 9:07 AM" entfernt.
  - "Highlights" Button (Tab-Pille mit Stern) entfernt – verbleibende Sortier-Pills: "Neueste" + "Beliebteste".
  - Verwaistes CSS (`.footnote`, `.tab-pill .star`) bereinigt.
- **Live Screen – Positionskarte farblich an Market-Screen angepasst:**
  - Label, Nummer, "warten noch" und Stage-Text in der Positionskarte von Weiß auf dunkle Schrift `#121214` gesetzt (wie `.hold-card` im Market Screen).
  - Schwarzer Hard-Shadow hinter der "PLATZ 12" Pille entfernt – Pille jetzt identisch zur "DEIN HOLD" Pille im Market Screen.
- **Market Screen – Felder entfernt:**
  - Stat "LIQUIDITÄT / Sehr Hoch" entfernt; Stats-Grid von 3 auf 2 Spalten umgestellt (TOP 500 / 24H VOLUMEN).
  - Tab "MEINE ANGEBOTE (1)" entfernt – verbleibend: "VERFÜGBAR (28)".
  - Verwaistes CSS (`.stat-val.orange`) bereinigt.
- **Screenshots:** Alle 8 Screenshots neu erzeugt und visuell verifiziert (screen-live.png, screen-market.png, screen-gallery.png).

## Checkpoint: Schrift-Uniformierung (Rubik + Plus Jakarta Sans) + Farb-Vereinheitlichung - 20.11.2026

- **Schrift-Uniformierung (nur Preview-Site, kein App-Code):** Alle 6 Screens (Live, Gallery, Top 100, Market, Account, Index) verwenden jetzt einheitlich die vereinbarten Schriften:
  - **Headline/Label:** Rubik (Logo, Pills, Buttons, grosse Zahlen, Labels)
  - **Body:** Plus Jakarta Sans (Fliess- und Wertetext)
  - Google-Fonts-Link in allen 6 HTML-Dateien aktualisiert (`Rubik:wght@500;600;700;800` + `Plus+Jakarta+Sans:wght@400;500;600;700`); alte Fonts (Hanken Grotesk, DM Sans) komplett entfernt.
- **Farb-Audit + Vereinheitlichung:** Alle Screens auf Brand-Farben geprüft. Ergebnis:
  - **Aktive Pills vereinheitlicht auf Hell-Teal `#00B2A9`** (Brand-Primärfarbe): Gallery `.tab-pill.active` und Top 100 `.tab-pill.active`, `.range-pill`, `.trending`, `.row-change.up` sowie Gallery `.av-n` wurden von Dunkel-Teal `#00857F` auf `#00B2A9` gesetzt - damit tragen alle aktiven Pills exakt dieselbe Farbe wie im Account-Screen.
  - Beibehalten (bewusst, semantische Farben): Rot `#EF4444` (Like-Herz/Counter in Gallery), Grün `#10B981` (online-Punkt in Live), Shot-Card-Gradient in Live.
- **Screenshots:** Alle 8 Screenshots neu erzeugt und visuell verifiziert (neue Schriften + vereinheitlichte Pill-Farbe).

## Checkpoint: Account-Screen-Redesign nach Referenz-Screenshot - 20.11.2026

- **Account-Screen-Redesign (nur Preview-Site, kein App-Code):** `account.html` wurde nach dem Referenz-Screenshot des Nutzers (568x1002px) komplett neu aufgebaut, mit dem Live-Screen als Design-Vorlage. Der Screen ist ein **Vollbild-Design** (Inhalt ~1000px hoch) - Bottom-Nav fliesst am Ende des Inhalts, Screenshot per `fullPage: true` (`screen-account-full.png`).
  - **Teal "★ FÜR IMMER MEINS" Pill** (`#00B2A9`, schwarzer Rand, harter Schatten).
  - **Foto-Card** (weiss, schwarzer Rand, harter Schatten): Croissant-Foto (`gallery-1.jpg`), orange "🏆 #14 GLOBAL" Pill (oben links, `#FFA500`), weisser "♥ 482" Badge (unten rechts).
  - **"KONTO-STATUS" Label** (grau) + weisse "Teilweise verifiziert 2/3" Pill.
  - **Konto-Card** mit 4 Zeilen: E-MAIL ADRESSE (hallo@beispi... + teal "✓ BESTÄTIGT" Badge), PASSWORT (•••••••••••• + weisse "FESTGELEGT" Pill), **BENUTZERNAME** (@alexander + Stift-Button), MOBILFUNK (+49 170 3489210 + teal "JETZT PER SMS VERIFIZIEREN →" Button, volle Breite unter der Nummer).
  - **Sprache-Pills:** "Deutsch" (aktiv, teal `#00B2A9` + weisser Haken) und "English" (weiss + Kreis).
  - **Theme-Pills:** "Hell" (aktiv, teal + weisser Haken) und "Dunkel" (weiss + Kreis).
  - **"Blockierte Personen" Row** (Icon + "3 Profile verwaltet" + Pfeil).
  - **Orange "VOM KONTO ABMELDEN" Button** (`#FFA500`, Logout-Icon, harter Schatten).
- **Zwei Nutzer-Anpassungen umgesetzt (rote Markierungen im Referenzbild):**
  1. BENUTZERNAME-Feld zwischen PASSWORT und MOBILFUNK verschoben.
  2. Theme-Auswahl (Hell/Dunkel) als kleine Pills im gleichen Stil wie Deutsch/English (statt Vorschau-Karten).
- **Farben:** exakt uebernommen wie vom Live-Screen (Teal `#00B2A9`, Orange `#FFA500`, harte Schatten, Creme-Hintergrund `#FAF6EC`); Element-Farben per Pixel-Scan des Referenzbilds verifiziert.
- Top-Header (Logo + 3 Icon-Buttons) und Bottom-Nav (Live/Gallery/Top 100/Market) bleiben unveraendert.
- **Baseline:** Vor der Aenderung wurde `baseline-account.png` (Account im alten Zustand) als Referenz gespeichert.

## Checkpoint: Market-Screen-Redesign nach Referenz-Screenshot - 19.11.2026

- **Market-Screen-Redesign (nur Preview-Site, kein App-Code):** `market.html` wurde nach dem Referenz-Screenshot des Nutzers neu aufgebaut, mit dem Live-Screen als Design-Vorlage. Der Screen ist ein **Vollbild-Design** (Inhalt ~982px hoch, wie das Referenzbild 361x982px) - Bottom-Nav fliesst am Ende des Inhalts, Screenshot per `fullPage: true` (`screen-market-full.png`).
  - **Orange "LIVE MARKTPLATZ" Pill** (`#FFA500`, Einkaufswagen-Icon, schwarzer Rand, harter Schatten).
  - **Grosse Teal-Card** (`#00B2A9`): weisse "DEIN AKTUELLER BESITZ" Pill (Personen-Icon), "QUEUE POSITION" Label (dunkel `#121214`), grosse Zahl "#1'284" (dunkel), weisse "GESCHÄTZTER MARKTWERT" Box mit "~€ 45.00" (dunkel) + orange "+14.2%" Pill, orange "VERKAUFEN" Button.
  - **3 Stat-Cards:** TOP 500 / € 120.00 (dunkel), 24H VOLUMEN / 142 Spots (Teal `#00B2A9`), LIQUIDITÄT / Sehr Hoch (Orange `#FFA500`).
  - **2 Filter-Pills:** "VERFÜGBAR (28)" (aktiv, dunkel `#121214` + weisser Text) und "MEINE ANGEBOTE (1)" (weiss + dunkler Text).
  - **"DIREKTKAUF" Section** mit Teal-Punkt + "SORTIERT: RANG" Pill (dunkel, weisser Text).
  - **3 Spot-Cards:** SPOT #42 (tealer Avatar "L", orange "HEISS" Badge, "von @lukas · ⚡ Blitzübertrag" mit Teal-Link, € 180, "Endet in 14 Min"), SPOT #189 (oranger Avatar "S", dunkles "VERIFIZIERT" Badge, "von @sophia", € 75), SPOT #512 (weisser Avatar "T", teal "TOP 500" Badge, "von @tim", € 38) - jeweils mit teal "SOFORT KAUFEN →" Button.
  - **Währung:** Euro (€) wie im Referenzbild (Entwurf hatte CHF - korrigiert).
  - Top-Header (Logo + 3 Icon-Buttons) und Bottom-Nav (Live/Gallery/Top 100/Market aktiv) bleiben unveraendert.
- **Farben:** exakt uebernommen wie vom Live-Screen (Teal `#00B2A9`, Orange `#FFA500`, harte Schatten, Creme-Hintergrund `#FAF6EC`); Text-Farben per Pixel-Scan des Referenzbilds verifiziert (dunkel `#141416`, graue Labels `#4F4F51`).
- **Baseline:** Vor der Aenderung wurde `baseline-market.png` (Market im alten Zustand) als Referenz gespeichert.
- **Verifiziert:** `screen-market.png` + `screen-market-full.png` per Playwright (390px, deviceScaleFactor 2) neu erfasst und visuell gegen das Referenzbild geprueft.
- **Naechster Schritt:** Nutzer prueft den Market-Screen; danach ggf. Account-Screen im gleichen Stil anpassen.

## Checkpoint: Top-100-Screen-Redesign nach Referenz-Screenshot - 19.11.2026

- **Top-100-Screen-Redesign (nur Preview-Site, kein App-Code):** `top100.html` wurde nach dem Referenz-Screenshot des Nutzers neu aufgebaut, mit dem Live-Screen als Design-Vorlage. Der Screen ist jetzt ein **Vollbild-Design** (Inhalt ~1105px hoch, wie das Referenzbild 353x1105px) - Bottom-Nav fliesst am Ende des Inhalts, Screenshot per `fullPage: true` (`screen-top100-full.png`).
  - **Orange "HALL OF FAME" Pill** (`#FFA500`, schwarzer Rand, harter Schatten) + Sortier-Pills: "EWIG" (aktiv, dunkles Teal `#00857F` + weisser Punkt), "DIESER MONAT", "DIESE WOCHE".
  - **"THE GOAT" Card** (#1): orange Pill, echtes Brotfoto (`top100-goat.jpg`, Sauerteig-Boule), Like-Badge "48.2k" (Herz) unten rechts, @elena mit orange Avatar + teal Verifiziert-Badge + "Goldene semel. 2024".
  - **Podium 2 Spalten:** #2 SILBER (@jullan, "Krustenzauber / Sauerteig Pur", 36.4k, Foto `gallery-4.jpg`) und #3 BRONZE (@sophie, "Kaiser-Krone / Mohn-Twist", 29.8k, Foto `top100-bronze.jpg`), jeweils mit Rang-Pill, @Badge ueber dem Foto und Like-Button.
  - **AUFSTEIGER #4-#8:** Zeilen-Karten mit Rang, Avatar (FX/MY/KI/LE/BA, orange/teal/weiss), @User + Brot-Name, Like-Zahl + Platz-Aenderung (+4 Plaetze teal, = Gleich grau) und Like-Button.
  - **Alle Like-Buttons sind jetzt Herzen** (Referenz zeigte gemischt Herz/Daumen - nach Nutzerwunsch nur Herz).
  - Top-Header (Logo + 3 Icon-Buttons) und Bottom-Nav (Live/Gallery/Top 100 aktiv/Market) bleiben unveraendert.
- **Farben:** exakt uebernommen wie vom Live-Screen (Teal `#00B2A9`, Orange `#FFA500`, Dark Teal `#00857F`, harte Schatten, Creme-Hintergrund `#FAF6EC`).
- **Baseline:** Vor der Aenderung wurde `baseline-top100.png` (Top 100 im alten Zustand) als Referenz gespeichert.
- **Verifiziert:** `screen-top100.png` + `screen-top100-full.png` per Playwright (390px, deviceScaleFactor 2) neu erfasst und visuell gegen das Referenzbild geprueft.
- **Offen:** Nutzer hatte "Heute" geschrieben, Referenz-Screenshot zeigt "DIESE WOCHE" - Screenshot-Variante umgesetzt, vom Nutzer bestaetigen lassen.
- **Naechster Schritt:** Nutzer prueft den Top-100-Screen; danach ggf. Market-Screen im gleichen Stil anpassen.

## Checkpoint: Galerie-Screen-Redesign mit echten Fotos - 19.11.2026

- **Galerie-Screen-Redesign (nur Preview-Site, kein App-Code):** `gallery.html` wurde nach dem Referenz-Screenshot des Nutzers neu aufgebaut, mit dem Live-Screen als Design-Vorlage:
  - **24h-Counter-Pill** oben: orange `#FFA500` mit rotem Punkt - "HEUTE · 1'440 FOTOS" (Anzahl der in den laufenden 24h hochgeladenen Fotos).
  - **3 Sortier-Pills:** "✦ Neueste" (aktiv, dunkles Teal `#00857F` + weisser Text + harter Schatten), "🔥 Beliebteste" (weiss), "★ Highlights" (weiss, goldener Stern `#B28E4C`).
  - **2-Spalten-Grid** mit 4 echten Brot-Fotos (lokal gespeichert: `gallery-1.jpg` bis `gallery-4.jpg`), jeweils mit:
    - Zeit-Badge oben links (weisse Pill, schwarzer Rand: 12:04 / 11:47 / 11:32 / 10:58).
    - Like-Button oben rechts (weisser Kreis, rotes gefuelltes Herz wenn geliked, sonst Kontur).
    - Info-Zeile unten: farbiger Avatar-Kreis (M/J/A/N) + @Username + rechtsbuendige Like-Zahl (142 / 98 / 215 / 76).
  - Top-Header (Logo + 3 Icon-Buttons) und Bottom-Nav (Live/Gallery/Top 100/Market) bleiben unveraendert.
- **Farben:** exakt uebernommen wie vom Live-Screen (Teal `#00B2A9`, Orange `#FFA500`, Dark Teal `#00857F`, harte Schatten `3px 3px 0 #121214`, Creme-Hintergrund `#FAF6EC`).
- **Gold `#B28E4C`:** erstmals im UI eingesetzt - Stern der "Highlights"-Pill.
- **Baseline:** Vor der Aenderung wurde `baseline-gallery.png` (Galerie im alten Zustand) als Referenz gespeichert.
- **Verifiziert:** `screen-gallery.png` per Playwright (390x844, deviceScaleFactor 2) neu erfasst und visuell gegen das Referenzbild geprueft.
- **Naechster Schritt:** Nutzer prueft den neuen Galerie-Screen; danach ggf. weitere Screens (Top 100, Market) im gleichen Stil anpassen.

## Checkpoint: Live-Screen-Redesign + neue Markenfarben auf allen Screens - 20.11.2026

- **Live-Screen-Redesign (nur Preview-Site, kein App-Code):** `live.html` zeigt jetzt den neuen Live-Auftritt mit 6 Funktionen, die im Referenz-Screenshot gefehlt haben:
  - **Countdown** wie lange der momentane Liveauftritt noch laeuft (Pill "0:27 MIN.").
  - **Name des Users** eingeblendet + Standort wenn freigegeben ("@LENA · LISSABON, ALFAMA" + gruenes Freigabe-Punkt).
  - **Meine aktuelle Position** (teal Positionskarte "#1'284").
  - **Wie viele warten noch** ("18'902 WARTEN NOCH").
  - **Wie lange warte ich noch** ("CA. 3 TAGE WARTESCHLANGE").
  - **Countdown-Balken** (orange Fortschrittsbalken 75% + "STAGE ENTRANCE").
  - Top-Header (Logo + 3 Icon-Buttons) und Bottom-Nav bleiben unveraendert.
- **Neue Markenfarben (vom Nutzer als Swatches geliefert, per Pixel-Extraktion exakt ermittelt):**
  - Teal `#0D9488` -> `#00B2A9`
  - Orange `#F59E0B` -> `#FFA500`
  - Dark Teal `#115E59` -> `#00857F`
  - Light Teal `#CCFBF1` -> `#CCF5F3`
  - Neutral `#111` -> `#121214`
- **Konsistenz:** Die neuen Markenfarben wurden auf ALLE 6 Screens (Live, Galerie, Top 100, Market, Profil, Index) angewendet - reine Farbtoken-Aenderung, kein Layout-Change. Design (Light Mode, Creme-Hintergrund #FAF6EC, weisse Karten, schwarze Rander, harte Schatten) bleibt identisch.
- **Baseline:** Vor der Farbveraenderung wurde `baseline-live.png` (Live-Screen im alten Zustand) als Referenz gespeichert.
- **Verifiziert:** Alle 5 Screens + kompletter Account-Screen per Playwright (390x844, deviceScaleFactor 2) neu erfasst; 0 alte Farbcodes verbleiben.
- **Offen:** Gold `#B28E4C` (4. Swatch) ist noch keinem UI-Element zugeordnet - Einsatzort (z.B. Top-100-Raenge) vom Nutzer festlegen. Shot-Card-Gradient-Stops (#FDE68A/#EA580C/#7C2D12) evtl. an #FFA500 anpassen.
- **Naechster Schritt:** Nutzer prueft die Screens; danach ggf. Gold-Einsatz + weitere Farbtuening.

## Checkpoint: Settings-Design auf dem Profil-Screen ergaenzt - 19.11.2026

- **Aenderung (nur Preview-Site, kein App-Code):** Der Profil/Account-Screen (`account.html`) zeigte bisher nur die "Notifications"-Zeile. Jetzt sind alle Settings-Sektionen der echten App im bestehenden semel.-Design (Light Mode, harte Schatten, Teal-Akzente) vorhanden:
  - **Settings:** "Notifications" + neue "Sign out"-Zeile (rote Danger-Farbe #BA1A1A).
  - **Username:** Info-Zeile, @username-Feld, "Save username"-Button (Teal), Suchfeld + "Search"-Button.
  - **Language:** Pills English / Deutsch (English aktiv).
  - **Appearance:** Pills System / Light / Dark (Light aktiv).
  - **Blocked users:** Info + "You have not blocked anyone."
- **Layout:** Content ist jetzt scrollbar (`.content` mit `overflow-y:auto`, Bottom-Padding 150px damit die fixierte Bottom-Nav nichts ueberlappt); `.phone` als Flex-Column mit fixer Hoehe 844px.
- **Verifiziert:** Alle 5 Screens + kompletter Account-Screen per Playwright (390x844, deviceScaleFactor 2) erfasst; kein Nav-Overlap, Live/Market unveraendert.
- **Farben:** Vom Nutzer als "gut" bestaetigt; konkrete Farbanpassungen sind noch offen (Nutzer soll Bereiche festlegen).
- **Naechster Schritt:** Farben anpassen (Bereiche vom Nutzer waehlen), danach ggf. erneut commit/push.

## Checkpoint: semel.-Preview-Site mit klickbarer Navigation - 19.11.2026

- **Entscheid Nutzer 19.11.2026: Weiterarbeiten OHNE Stitch.** Die Stitch-Screens werden nicht mehr als Arbeitsgrundlage verwendet; die lokale Preview-Site ist der neue Referenzstand fuer Design und Farben.
- **Vergleich gestern vs. heute (Tabs):** Alle 5 Screens (Live, Galerie, Top 100, Market, Profil) sind inhaltlich byte-identisch zwischen der gestrigen Stitch-Version und der heutigen Preview-Site (whitespace-normalisiert verglichen). Farben und Design unveraendert. Einziger Unterschied: Die Preview-Site hatte eine zusaetzliche Tab-Leiste OBERHALB des Screens (eigene Vorschau-Navigation) - nicht Teil des App-Designs.
- **Aenderung (nur Preview-Site, kein App-Code):**
  - Tab-Leiste oberhalb des Screens in `index.html` entfernt; Vorschau zeigt jetzt nur noch den Screen.
  - Neue `nav.js`: In-Screen-Navigation wie in der echten App - untere Tab-Leiste (Live/Gallery/Top 100/Market) wechselt den Screen, Profil-Icon oben rechts fuehrt zum Profil-Screen (ersetzt den frueheren "Me"-Tab), Logo "semel." fuehrt zurueck zu Live.
  - `<script src="nav.js">` in allen 5 Screen-Dateien eingebunden.
- **Ablage:** `One APP/design/preview-site/` (index.html, live.html, gallery.html, top100.html, market.html, account.html, nav.js, server.mjs). Start: `node server.mjs` -> http://127.0.0.1:8765 (echtes 390px-Mobile-Format, Light Mode).
- **Naechster Schritt (vom Nutzer festgelegt):** Settings-Design und Farben anpassen.

## Rolle & Arbeitsweise (dauerhaft, vom Nutzer vorgegeben)

- Rolle: **Senior Maintenance, Release & Feature-Completion Engineer** fuer ein ~90% fertiges Projekt. Kernauftrag: **Stabilitaet, Architekturkonsistenz, minimal-invasive Umsetzung**. Keine Umstellungen funktionierender Systeme, keine nicht bestellten Refactors, kein Wechsel des Tech-Stacks.
- Kommunikation mit dem Nutzer auf **Deutsch**; Code, Kommentare, Identifikatoren und Commit-Messages in **klarem, idiomatischem Englisch** im Stil des bestehenden Codebases.
- **1:1-Stilmimikry:** Vor jeder Aenderung benachbarte Dateien/Komponenten/Services lesen und bestehende Muster (State-Management, Ordnerstruktur, Naming, Error-Handling, Styling) exakt uebernehmen. Keine neuen Third-Party-Pakete ohne explizite Anweisung.
- **Chirurgische Edits:** Nur Dateien anfassen, die die Aufgabe erfordert; oeffentliche APIs, Props, DB-Schemas und Routen erhalten. Keine TODOs oder abgeschnittenen Snippets zuruecklassen.
- **Regressionsvermeidung:** Web-Änderungen immer mit `npm run typecheck` und Build verifizieren; bei Fehlern zur eigenen Aenderung zurueckverfolgen und ohne Aenderung fremden Codes beheben.
- Workflow: 1) Locate & Read (vollstaendiger Kontext), 2) Impact Check (welche Dateien, welche Interfaces bleiben intakt), 3) Implement, 4) Verify (Build/Typecheck/Lint/Test gruen).

## Checkpoint: EAS-Webansicht mit dem neuen Design veroeffentlicht - 13.11.2026

- Auf Wunsch des Nutzers Web-Vorschau des neuen Designs erstellt: `npm run web:export` (Bundle `index-bc0557317c95923c6903a9a6bf6cc02f.js`) und `npx eas-cli deploy --export-dir dist-web --prod --non-interactive` auf dem bestehenden EAS-Projekt `@enaff/one-app` (`13327fa2-37a2-4806-ad4f-3a2fdb32855a`).
- **Production-URL:** https://one-shot-worldwide.expo.app (liefert das neue Bundle, verifiziert). **Deployment-URL:** https://one-shot-worldwide--tdumjenmcp.expo.app.
- Sichtbarkeit: Ohne Login nur Galerie und Top 100 (oeffentliche Tabs); Queue, Market und Ich (Profil, Dein One Shot, Chat, Benachrichtigungen) erst nach Login mit berechtigtem Account.
- Nutzerfeedback: "soweit so gut" - Layout akzeptiert. Offen: Button-Bezeichnung finalisieren (Like/Applaus/Semel/Fire vs. Applaus/Semel/Hype/Kaffee aus Screenshot 2), Farben spaeter anpassen, native Geraeteabnahme.

## Checkpoint: Design-Redesign nach Screenshots + Engagement, Ranking, Chat und Benachrichtigungen - 13.11.2026

- Nutzer hat 5 Screenshots (Live, Galerie, Top 100, Market, Ich) als Layout-Vorgabe geliefert; Farben spaeter anpassbar. Umsetzung in `one-app/src/screens/OneShotScreen.tsx` (minimal-invasiv, bestehende Komponenten/Styles/Theme-System beibehalten):
  - **Tabs:** 5 Reiter `Queue / Gallery / Top 100 / Market / Account` (frueher `My photos` in `Account`/`Ich` uebernommen); oeffentlich weiterhin nur `Gallery / Top 100`.
  - **Header:** `semel.`-Wortmarke, Chat-Button (MessageCircle), Glocke mit Benachrichtigungs-Punkt, Profil-Button.
  - **Galerie:** Live-Pill "Die letzten 24 Stunden", Filter-Pills (Neueste / Beliebteste / Highlights), Live-Studio-Karte, 2-Spalten-Foto-Grid, "up to date"-Karte mit Teilen-Button.
  - **Top 100:** HALL-OF-FAME-Badge, Zeitraum-Umschalter (Ewig/Monat/Woche), Rangliste mit Gold/Silber/Bronze, Risers-Karte, "Dein bester Spot"-Karte.
  - **Ich/Account:** Profil-Karte (Avatar, Handle, Pro-Badge, Teilen) und "Dein One Shot"-Karte (Foto, Rang, Aufgenommen-am, Likes) ueber den bestehenden Sektionen (Konto-Status, Benutzername, Sprache, Darstellung, Blockierte Personen, Abmelden).
- **Engagement-Buttons** (Like, Applaus, Semel, Fire) als Chips in Galerie-Grid, Detail-Modal und Top-100-Liste; Zustand `has_liked/has_applauded/has_semel/has_fired` + Zaehler `likes/applause/semel/fire` pro Foto.
- **Benachrichtigungen:** Glocke oeffnet Bottom-Sheet mit Like-/Applaus-/Semel-/Fire-Meldungen (inkl. Foto-Vorschau), "Alle als gelesen markieren".
- **Chat:** Chat-Button oeffnet Konversationsliste; Detailansicht mit Text- und Bildnachrichten (Bild-Upload ueber `expo-image-picker` + `expo-image-manipulator`, bestehende Pfade).
- **Backend:** neue Migration `supabase/migrations/20261106020000_one_shot_engagement_and_messaging.sql` (additiv): Foto-Zaehler, erweiterte `engage_one_shot_photo` (4 neue Aktionen + Benachrichtigung), Tabellen `one_shot_notifications` / `one_shot_messages`, Storage-Bucket `one-shot-messages` mit RLS, 7 neue RPCs (`one_shot_notifications`, `one_shot_top100`, `one_shot_conversations`, `one_shot_conversation`, `send_one_shot_message`, `send_one_shot_message_image`, `resolve_one_shot_message_image`), `e2e_cleanup` erweitert, Grants.
- **Edge-Function `one-shot-image`:** dritter Pfad-Zweig fuer `one-shot-messages` (Pattern `<user>/messages/<uuid>.jpg`, Resolver `resolve_one_shot_message_image`).
- **Frontend-Service `src/lib/oneShot.ts`:** neue Typen (`OneShotNotification`, `OneShotConversation`, `OneShotMessage`, `OneShotTop100Entry`, Engagement-Felder in `OneShotPhoto`) und RPC-Wrapper; `newMessageId()` als reine JS-UUID-Helfer (kein neues Paket).
- **i18n:** neue Sektionen in `de.ts`/`en.ts` (engagement, notifications, chat, ranking, hallOfFame, me, gallery-Filter).
- **Tests:** `tests/oneShot.test.ts` (Tabs-Erwartung, lucide-Mocks, 6 Modals, Fixture um 8 neue Foto-Felder) und `tests/databaseContracts.test.ts` (neue Migration in den Kontrakt aufgenommen) angepasst.
- **Verifikation:** `npm run typecheck` gruen, `npm test` 108/108, `npm run test:db` 16 bestanden (1 Skip).
- **Annahmen (mit Nutzer abgleichen):** (1) Die 4 Buttons heissen gemass Nutzertext Like/Applaus/Semel/Fire; Screenshot 2 zeigt stattdessen Applaus/Semel/Hype/Kaffee - Icons/Labels spaeter anpassbar. (2) Ranking bleibt stimmungsbasiert (Votes); neue Buttons sind additiv und beeinflussen den Rang noch nicht. (3) Chat ist ueber den Header-Button erreichbar (kein eigener Tab). (4) Farben werden gemass Nutzerwunsch spaeter angepasst.

## Backlog: Naechste Ausbaupunkte - 12.11.2026

Vom Nutzer festgelegt; Reihenfolge: **zuerst Design**, danach die uebrigen Punkte.

1. **Design ueberarbeiten** (gestartet 12.11.2026). Ausgangslage: Der One-Shot-Client nutzte `oneShotColors` in `one-app/src/theme.ts` (Pearl-Milk/Periwinkle, DM Sans); daneben existierten noch die alten Neo-Brutalism-Tokens (`colors`) und die Semel-Markenfarben Orange `#D9542A` / Beige `#E8E4DD` aus den Logo-Konzepten. Ziel: ein einziges, namensunabhaengiges Designsystem (Tokens, Typografie, Komponenten) fuer App, Web-App und Landingpage. Richtungsentwuerfe: `One APP/design/DESIGN-RICHTUNGEN.html` (A Warm Editorial, B Spotlight/dunkel, C Soft Pop; je Live, Dein Turn, Galerie, Tumbler). **Entscheid Nutzer 12.11.2026: C Soft Pop, plus Dark Mode.** Umgesetzt: Tokens `lightColors`/`darkColors` in `theme.ts` (Pfirsich `#FFF6EC`, Tinte `#2A1F1A`, Orange `#F2602F`, Lila `#CFC3FF`, Limette `#D7F27A`; dunkel `#1A1411`), Fonts Fredoka + Nunito, `ThemeContext` mit Wahl System/Hell/Dunkel im Profil (AsyncStorage `one_app_theme`), `app.json` auf `userInterfaceStyle: automatic` und Splash hell/dunkel; `expo-system-ui` installiert, sonst ignoriert Android `userInterfaceStyle`. Alle Textfarben auf WCAG AA geprueft (Tinte statt Weiss auf Orange). Offen: App-Icon, Splash-Grafik, Favicon und Wortmarke im neuen Stil.
2. **Tumbler (faire Vorregistrierung) - NICHT umgesetzt (Nutzerentscheid 13.11.2026).** Die nachfolgenden Leitplanken bleiben als dokumentierte Entscheidung erhalten, werden aber nicht realisiert. Nutzer koennen sich z. B. einen Monat vor Launch registrieren. Beim Launch werden alle Registrierungen zufaellig gemischt, damit Frueh-Registrierte keinen Vorteil haben. Technische Leitplanken (noch nicht umgesetzt):
   - Serverseitig in PostgreSQL, eigene Migration; Mischen per kryptografisch sicherem Zufall, einmalig und atomar beim Launch, Ergebnis unveraenderlich.
   - Nachvollziehbarkeit: Commit-Reveal (Hash des Seeds vor Registrierungsschluss veroeffentlichen, Seed nach dem Mischen offenlegen), damit niemand die Reihenfolge nachtraeglich beeinflussen kann.
   - Ein Los pro Person: Registrierung erst nach Bestaetigung (E-Mail + SMS-Nummer), Mehrfachkonten ueber `phone_claims` ausschliessen; Registrierungszeitpunkt darf nicht in die Reihenfolge einfliessen.
   - Klaeren: Registrierungsfenster (Start/Ende), was mit Nachzueglern nach Launch passiert (hinten anstellen), Abmeldung vor dem Mischen, Benachrichtigung der gezogenen Position per Push/E-Mail, Zusammenspiel mit Market (Positionen 1-10 geschuetzt) und Business-Plaetzen, rechtliche Einordnung (keine Gewinnspiel-/Losverkaufs-Mechanik, solange gratis).
3. **Namen final aendern und registrieren.** `Semel` ist Favorit, aber nicht final. Vor Entscheid: Swissreg, EUIPO/WIPO, App Stores und Domains pruefen; danach Domain(s), Marke und Store-Namen registrieren. Erst dann App-Name, Bundle-Texte, Push-/SQL-Texte und Assets umstellen (Paket-ID `com.enaff.oneapp` bleibt).
4. **Landingpage bauen.** Gemaess Checkpoint vom 11.11.2026 als gemeinsame Website mit der Expo-Web-App auf einer Domain: erklaerender Einstieg, Tumbler-Vorregistrierung, Galerie, Login, SEO-Metadaten, Impressum/Datenschutz. Haengt von Design (1), Name/Domain (3) und Tumbler (2) ab.
5. **Hosting und Kosten.** Einschaetzung vom 12.11.2026 (Preise von supabase.com/pricing bzw. expo.dev/pricing, vor Entscheid erneut pruefen):
   - **Supabase Pro**: 25 USD/Monat pro Organisation inkl. 100'000 MAU, 8 GB DB, 100 GB Storage, 250 GB Egress und 10 USD Compute-Guthaben (Micro, 1 GB RAM). Danach nutzungsbasiert (z. B. 0.09 USD/GB Egress, 0.00325 USD/MAU); Compute skaliert stufenweise (Small 15, Medium 60, Large 110 USD/Monat). Spend-Cap verfuegbar, taegliche Backups. Produktion braucht ein **eigenes zweites Projekt** (+10 USD/Monat Compute) getrennt vom Dev-Projekt; Region in der EU bzw. Zuerich (`eu-central-2`) waehlen.
   - **Expo/EAS**: Builds sind im Free-Plan begrenzt (Low-Priority-Queue). **Eigene Domain fuer EAS Hosting ab Starter (19 USD/Monat, 1 Domain pro Projekt)**, nicht erst im Production-Plan. Expo Push ist kostenlos. Hosting: 100'000 Requests inklusive, danach 2 USD pro 1 Mio.
   - **Skalierbarkeit**: Fuer das Produkt (eine globale Queue, ein aktiver Turn, kleine Fotos, 24h-Sichtbarkeit) reichen Supabase und Expo deutlich ueber eine Beta hinaus. Engpaesse bei Wachstum: Realtime-Verbindungen und Foto-Egress (signierte URLs, ggf. CDN/Bildtransformationen) sowie DB-Compute bei Lastspitzen zum Launch/Tumbler. Lasttest vor Launch einplanen. Kein Lock-in auf Datenebene: Supabase ist Standard-PostgreSQL und self-hostbar.
   - **Groesste variable Kosten liegen ausserhalb**: SMS-Verifikation (Twilio, pro Nutzer), Sightengine-Bildpruefung, Stripe-Gebuehren sowie Apple (99 USD/Jahr) und Google Play (25 USD einmalig). Grobe Fixkosten zum Start: ca. 55-75 USD/Monat (Supabase Pro + Prod-Compute + EAS Starter).
   - Empfehlung: Bei Supabase + Expo bleiben; Domain/DNS bei Infomaniak, Web-App inkl. Landingpage auf EAS Hosting (Starter). Kein zusaetzlicher Server noetig.

## Checkpoint: Stabilitaetsverifikation und Preview-APK abgelegt - 13.11.2026

- Uebernahme-Stabilitaetscheck auf `master` (Commit `20dcfce`, Working Tree clean): Typecheck (`tsc --noEmit`) gruen, 108 App-Tests bestanden, 16 DB-Vertraege bestanden (1 Skip), keine IDE-Diagnosen, keine offenen TODOs in `src/`.
- EAS-Preview-Build `f57019b4` (Stand `6cc2ead`) ist fertiggestellt (12.11.2026 19:40:51). APK heruntergeladen und lokal unter `one-app/dist/ONE-SHOT-2026-11-12-preview.apk` abgelegt (115,85 MB, gitignoriert); SHA-256 `FEDE464A8BB15184F1846268DAB42413573C2513ACC86F74A2F97609496CD001`.
- Tumbler (Backlog-Punkt 2) wird gemass Nutzerentscheid vom 13.11.2026 nicht umgesetzt; der Punkt bleibt als dokumentierte Entscheidung im Backlog.
- Offen: native Geraeteabnahme der Preview-APK (Dark Mode, Splash hell/dunkel, Fonts) - in dieser Umgebung ist kein Android-Geraet angeschlossen.

## Checkpoint: Soft Pop live in der Web-Vorschau, Preview-APK in Arbeit - 12.11.2026

- Commits `6cc2ead` (Soft Pop + Dark Mode, `expo-system-ui`) und `c4fddca` (Darstellungswahl meldet die Auswahl per `aria-checked` auch im Web; react-native-web ignoriert `accessibilityState`) auf `origin/master` gepusht.
- Web-Vorschau https://one-shot-worldwide.expo.app mit Bundle `index-a809868b4bc18833e2d7b4ac107017f5.js` (Stand `c4fddca`) veroeffentlicht und im Browser geprueft: Dark Mode folgt dem System, Wechsel auf Hell und zurueck funktioniert, Auswahl ist fuer Screenreader markiert.
- Android-Preview-APK: [EAS-Build `f57019b4`](https://expo.dev/accounts/enaff/projects/one-app/builds/f57019b4-17fb-4be0-82bd-dfb2df04b76b) mit Stand `6cc2ead` gestartet (der Web-Fix `c4fddca` betrifft Android nicht). **Abgeschlossen 12.11.2026 19:40:51**; APK lokal unter `one-app/dist/ONE-SHOT-2026-11-12-preview.apk` (115,85 MB), SHA-256 `FEDE464A8BB15184F1846268DAB42413573C2513ACC86F74A2F97609496CD001`. **Offen:** native Geraeteabnahme (Dark Mode, Splash hell/dunkel, Fonts).
- `expo-doctor`: 9 Expo-Pakete haben neuere Patch-Versionen (u. a. `expo` 57.0.22 statt ~57.0.33); bewusst nicht aktualisiert. Der Hinweis zu `app.config.js` ist ein Fehlalarm (die Datei laedt `app.json` per `require`).
- `npm run test:all`: 108 App-Tests, 16 DB-Vertraege, 1 Skip, Typecheck gruen.

## Checkpoint: Name und gemeinsame Webpraesenz - 11.11.2026

- `Semel` bleibt der Favorit; noch keine endgueltige Markenentscheidung oder Umbenennung. 20 Alternativen im gleichen Stil wurden diskutiert: Lumra, Senvi, Velra, Sivra, Senva, Selen, Vesio, Amela, Avema, Sovio, Avemo, Avilo, Emelo, Imelo, Mivelo, Omela, Onelo, Onivo, Unela, Unelo. Fuer alle lieferten `getNAME.com`, `.app` und `.ai` am 11.11.2026 bei RDAP keinen Registrierungseintrag; das ist weder eine Reservierung noch ein Marken-/Store-Clearing. Vor Kauf/Entscheid Registrar, Swissreg, EUIPO/WIPO und App Stores pruefen.
- Zielbild: Landingpage und nutzbare Web-App sind **eine gemeinsame Website** auf einer Domain (z. B. `getsemel.com`), mit erklaerendem oeffentlichem Einstieg, Galerie sowie Anmeldung und Teilnahme im selben Erlebnis. Keine separate Marketing-Website oder zweite Subdomain als Pflicht.
- Die bestehende Expo-Web-App ist die Grundlage; `web:export`/EAS Hosting liefert bereits eine Dev-Vorschau unter `one-shot-worldwide.expo.app`. Domain-Registrierung/DNS kann bei Infomaniak liegen; ein zusaetzliches Infomaniak-Webhosting oder ein Hetzner-VPS ist dafuer nicht erforderlich. Custom-Domain-Unterstuetzung und DNS-/TLS-Einrichtung fuer das bestehende EAS-Projekt vor Domain-Anbindung konkret pruefen. Noch keine Domain gekauft oder umgestellt.
- Aktuell oeffnet die Webversion direkt die App; Header und Start-Loader zeigen noch `one shot`. Fuer die gemeinsame Website fehlen ein erklaerender Einstieg, Semel-Branding und suchmaschinenlesbare Metadaten/Inhalte. Vor der Aussage, Web sei eine vollwertige Mobile-Alternative, Anmeldung/Sitzung nach Neustart, Kamera/Upload, Queue, Responsiveness und Barrierefreiheit im Browser testen.
- Oeffentlicher Launch und Echtgeld-Gate bleiben geschlossen. Naechstes Mal: Namen/Domain final klaeren, EAS-Custom-Domain-Verfahren verifizieren und dann gemeinsamen Web-Einstieg samt SEO/Legal und Browser-Abnahme planen; keine produktive Freischaltung ohne bestehende Launch-Gates.

## Checkpoint: Logo-Konzepte fuer "Semel" - 06.11.2026

- Nutzer hat eine erste Wortmarke geteilt: "Semel" in warmem Orange auf hellem Beige, rundliche fette Schrift (wirkt wie Fredoka/Baloo). Markenfarben festgehalten: **Orange `#D9542A`**, **Beige `#E8E4DD`**.
- Zwei Icon-Konzepte als echte SVGs gebaut (hell + invers), plus Lockups und Wortmarke. Abgelegt im Repo unter **`one-app/assets/branding/`**:
  - **Konzept "Der Punkt"** (`semel-icon-dot.svg` / `-inverse.svg`): ein einzelner Kreis = "die Eine / einmal / Auslöser / Schlusspunkt". Sehr schlicht, top bei kleiner Groesse; eher als Favicon / Wortmarken-Punkt gedacht.
  - **Konzept "60-Sekunden-Ring"** (`semel-icon-ring.svg` / `-inverse.svg`): fast geschlossener Timer-Bogen (Luecke oben) um einen Punkt = Einmaligkeit + 60-Sekunden-Dringlichkeit. Distinktiver; inverse Variante wirkt wie fertiges App-Icon.
  - Lockups `semel-lockup-dot.svg` / `semel-lockup-ring.svg`, Wortmarke `semel-wordmark.svg`, Uebersicht `semel-logo-preview.html`.
- **Empfehlung (noch nicht entschieden):** Ring (invers) als App-Icon, Punkt als Favicon/Wortmarken-Punkt - eine Formsprache, zwei Rollen.
- **Offen / bewusst noch NICHT umgesetzt:**
  - Keine echten App-Assets ersetzt: `one-app/assets/icon.png`, `adaptive-icon.png`, `splash-icon.png`, `favicon.png` sind unveraendert.
  - `app.json` Notification-/Hintergrundfarbe (`#FF3B30` / `#ffffff`) noch nicht auf den Marken-Ton `#D9542A` angeglichen.
  - Wortmarke: finale Rundschrift (Fredoka/Baloo o. ae.) muss eingebettet oder in Pfade konvertiert werden; im Test-Rendering fiel sie auf eine Standard-Fettschrift zurueck.
- Naechster Schritt bei Fortsetzung: Favorit waehlen -> PNG-Assets in allen Groessen exportieren und einbauen, Farbe in `app.json` angleichen, Wortmarke finalisieren.

## Checkpoint: App-Name wird "Semel" (vorlaeufig final) - 06.11.2026

- Nutzer moechte vom Arbeitsnamen "One Shot" weg, weil der Name zu generisch ist: Store-Saettigung und Kollisionen (u. a. Foto-App "One-Shot", mehrere Spiele "One Shot", Indie-Game "OneShot"/Future Cat LLC). Recherche grob belastbar, **kein** juristisches Clearing (USPTO/EUIPO + Anwalt vor Launch noetig).
- **Entscheidung: `Semel`** (lat. "ein einziges Mal") als App-Name; Marke **`SEMEL · WORLDWIDE`**. Nutzer hat signalisiert "das wird es wohl sein", also vorlaeufig final. Store-/Marken-Lage fuer "Semel" ist weitgehend frei (kein prominentes App-/Markenvorbild ausser Nachname Terry Semel).
- Bereits im Code gesetzt (sonst **nichts** weiter geaendert, auf Nutzerwunsch):
  - `one-app/app.json`: `expo.name` von "one-app" -> "ONE SHOT" -> final **"Semel"** (Platzhalter "one-app" war der eigentliche Namens-Bug). `slug` bleibt `one-app` und Bundle/Package `com.enaff.oneapp` **unveraendert**, damit EAS-Projektbindung/Builds nicht brechen.
  - `one-app/src/i18n/de.ts` + `en.ts` (jeweils Zeile 5): `brand` -> **"SEMEL · WORLDWIDE"**.
- **Bewusst NICHT geaendert** (auf Nutzerwunsch, offen fuer spaeter):
  - Spielprinzip-Claims wie "One person. One shot." / "One shot" bleiben (passen als Claim zu Semel = "einmal").
  - Backend-/Push-Texte referenzieren noch die alte Marke, z. B. Push "ONE: Dein Shot laeuft!" und "ONE SHOT has not launched yet" in den SQL-Migrationen. Separater Rename-Sweep bei Bedarf.
- **Domains (per Registry-WHOIS/RDAP am 06.11.2026 verifiziert):**
  - Gewaehlt/zu registrieren: **getsemel.com**, **getsemel.app**, **getsemel.ai** -> alle **frei**. Defensiv ebenfalls frei: `semel.io`, `semel.co`.
  - Vergeben (nicht verfuegbar): `semel.com`, `semel.app`, `semel.ai` (letztere neu seit 13.07.2026 via Cloudflare). Kein Domain-Kaufbudget.
  - Erkenntnis: Kurze/echte Woerter sind auf `.com`/`.app`/`.ai` praktisch flaechendeckend vergeben; freie exakte `.com` erzwingt eigenwillige/laengere Namen. Daher Name + Variantendomain (`getsemel.*`) entkoppelt.
  - Empfehlung offen: Name "Semel" in **App Store Connect** als App-Record anlegen (reserviert den Store-Namen fuer das Konto).
- **Store-Metadaten-Vorschlag (noch nicht umgesetzt):** Titel DE "Semel - Dein einziger Shot" / EN "Semel - One Lifetime Photo"; Untertitel DE "Ein Foto fuers Leben. 60 Sekunden. Weltweit." / EN "One photo for life. 60 seconds. Worldwide."

## Checkpoint: Zweiter telefonfreier Dev-Testzugang - 06.11.2026

- Zweites Konto `testzugangfabian.0sql7@simplelogin.com` (Auth-UUID `e36feffc-5b04-4b98-858c-00b13590f2e2`) soll die App nur ansehen/nutzen koennen, **ohne SMS** und **ohne Entscheidungskraft**. Loesung: telefonfreie Beta-Teilnahme ueber `beta_phone_exempt()`, d. h. Eintrag in `public.one_shot_beta_testers` (NICHT in `one_shot_moderators` - also keine Moderationsrechte).
- Serverseitig ausgefuehrt (per Service-Role gegen das Dev-Projekt): Konto telefonfrei freigeschaltet mit `expires_at = beta_enabled_until` (31.12.2026 22:59:59 UTC). Danach aktuell **2 Beta-Tester** (Owner-Konto + dieses Testkonto). Konto muss sich einmal neu anmelden, damit `eligible` greift.
- Neues Hilfsskript `one-app/scripts/add-moderator.mjs` war ein Irrweg (Moderator) und wurde wieder entfernt. Statt dessen: **`one-app/scripts/beta-access.mjs`** mit npm-Scripts `beta:access:add|remove|list` (gleiche Guardrails wie die `beta:*`-Skripte: nur Dev-Projekt, lokaler `SUPABASE_SERVICE_ROLE_KEY`). Fuegt einzelne telefonfreie Tester per E-Mail/UUID hinzu/entfernt sie.
- **Vor der geplanten Zehn-Personen-Beta** diesen Eintrag (wie den Owner-Eintrag) wieder entfernen (`npm run beta:access:remove -- testzugangfabian.0sql7@simplelogin.com`), sonst scheitert der `beta:open`-Preflight (erwartet leere Allowlist).
- Hinweis: Der `SUPABASE_SERVICE_ROLE_KEY` (neues `sb_secret_...`-Format) liegt lokal in der gitignorierten `one-app/.env.beta.local`; bei Bedarf im Dashboard rotierbar.

## Entscheid: Stripe Connect ist Launch-Pflicht - 06.11.2026

- Echte Market-Zahlungen und Auszahlungen ueber Stripe Connect muessen ab dem ersten oeffentlichen Tag funktionieren. Ohne rechtliche, Provider-, Store- und technische Abnahme kein Launch; der Start bleibt bis dahin pausiert und das Echtgeld-Gate geschlossen.
- Der aktuelle Market simuliert nur Trades. KYC/Onboarding, Gebuehrenverteilung, Zahlungsautorisierung, Webhooks, Refunds, Disputes und Reconciliation sind offen. Umsatzszenarien im Businessplan sind brutto vor Providerkosten; ein belastbarer Break-even ist erst nach der Netto-Kalkulation moeglich.

## Checkpoint: Web-Vorschau aktualisiert - 06.11.2026

- Den aktuellen Client mit `npm run web:export` gebaut und per `eas deploy --export-dir dist-web --prod --non-interactive` auf der bestehenden URL https://one-shot-worldwide.expo.app veroeffentlicht. EAS-Projekt: `@enaff/one-app` (`13327fa2-37a2-4806-ad4f-3a2fdb32855a`).
- Die Seite laedt nachweislich das neue Bundle `index-e0b18ef7ca7fd55ae2b679cddf5cac69.js` mit `@Benutzername` und Suche; die oeffentliche Galerie wurde im Browser geprueft. `dist-web` bleibt gitignoriert.
- Dies ist nur die aktualisierte Web-Vorschau am bestehenden Dev-Supabase-Projekt: oeffentlicher Launch pausiert, Echtgeld-Gate geschlossen, native Geraeteabnahme weiterhin offen.

## Checkpoint: Freiwilliger @Benutzername und Suche - 06.11.2026

- Ein angemeldetes und bestaetigtes Konto kann einen eindeutigen oeffentlichen `@Benutzernamen` setzen; die Suche im Kontobereich zeigt nur explizit gesetzte Namen und respektiert Sperrungen und beidseitige Blocks. `#` bleibt fuer kuenftige Themen-Tags frei. E-Mail und Telefonnummer werden nicht in der Suche angezeigt.
- Die Migration `20261106010000_one_shot_handles.sql` ist im bestehenden Supabase-Projekt ausgerollt. Read-only verifiziert: RLS aktiv, neue RPCs nur fuer `authenticated`, oeffentlicher Launch weiterhin pausiert und Echtgeld-Gate geschlossen. Anmeldung, SMS-Pflicht fuer die Teilnahme und Beta-Ausnahme bleiben unveraendert.
- Eigenstaendige Android-Preview-APK mit dem neuen Client: [EAS-Build `6d483c02`](https://expo.dev/accounts/enaff/projects/one-app/builds/6d483c02-4388-44df-b419-65b2b4ab2e33), lokal gitignoriert unter `one-app/dist/ONE-SHOT-2026-11-06-preview.apk` (120923614 Bytes, SHA-256 `FF87B79E6574663E1BCE1EEF48000F21DA7F2A3F5C4668DAF53C02217D038723`). Native Geraeteabnahme noch offen.
- `npm run test:all`: 107 App-Tests, 16 DB-Vertraege, 1 Skip und Typecheck gruen. Transaktionaler Cloud-Smoke-Test (setzen, eigenen Namen lesen, eigene Suche ausblenden, aus zweitem Konto finden) erfolgreich und vollstaendig zurueckgerollt. Cloud-pgTAP-Suite laeuft absichtlich nur bei leerer Queue/History/Foto-Bucket; die bestehende Dev-Cloud ist nicht leer. Fuer diesen Test wurden keine Daten entfernt.

## Entscheid: Oeffentlicher Launch ohne festes Datum - 06.11.2026

- Nutzer hat den Start am 01.01.2027 verworfen: kein neuer Termin, keine oeffentliche Freigabe vor Abnahme von Echtgeld-Zahlungen, Geraeteflows, Recht und Betrieb.
- Migration `20261106000000_pause_public_launch.sql` im bestehenden Supabase-Projekt angewendet und read-only verifiziert: `launch_at` ist intern auf `9999-12-31 00:00:00+00` gesetzt. Dies ist ausschliesslich ein technischer Sperrwert, **kein geplanter Starttermin**. Eine spaetere oeffentliche Freigabe braucht eine eigene gepruefte Migration; das Echtgeld-Gate bleibt geschlossen.
- Die einzelne telefonfreie Dev-Beta-Freigabe bis 31.12.2026 bleibt unabhaengig vom oeffentlichen Launch aktiv. Businessplan, Konzept und aktives Pitch-Deck nennen keinen festen Starttermin mehr; archivierte Staende bleiben unveraendert.

## Checkpoint: Befristeter Entwicklerzugang ohne SMS - 06.11.2026

- Das bestehende Owner-Moderationskonto `supabasemoderator.xc6uc@simplelogin.com` ist im Dev-Projekt als einziger Beta-Tester bis **31.12.2026, 23:59:59 MEZ** (22:59:59 UTC) freigegeben. Serverseitig sind Moderation und telefonfreie Teilnahme bestaetigt; die Einmal-Shot-Regel bleibt bestehen. Echtgeld und simulierte Trades bleiben deaktiviert. Das Testfenster ist kein Launchtermin.
- Die App zeigt bei serverseitig berechtigten E-Mail-Konten ohne Telefonnummer nun den telefonfreien Dev-Beta-Status an. SMS-Verifikation bleibt optional fuer die regulaere Teilnahme nach der Beta. Die Aenderung ist noch nicht in einem neuen App-Build enthalten.
- Die Beta schliesst mit Ablauf automatisch fuer die Teilnahme. **Vor der geplanten Zehn-Personen-Beta** das bestehende Fenster (`beta_enabled_until`) zuerst kontrolliert schliessen und den einen Eintrag in `one_shot_beta_testers` fuer dieses Moderator-Konto entfernen; sonst schlaegt der bestehende `beta:open`-Preflight fehl. Andere Konten und Testdaten nicht loeschen.
- `npm run test:all`: 105 App-Tests und 14 DB-Vertragstests bestanden (1 Skip); Typecheck erfolgreich. Dev-Cloud-Freigabe danach read-only verifiziert.

## Checkpoint: Alle drei Doku ins A4-Hochformat umgestellt - 05.11.2026

- Nutzer-Feedback: "die Slides passen nicht sauber auf eine Seite" +
  "ich moechte die Slides hochformat". Scope (per Frage bestaetigt): ALLE
  drei Dokumente (Deck + Businessplan + Konzept) ins Hochformat.
- Loesung: Alle drei HTMLs von 16:9 quer (1600x900) auf A4 Hochformat
  (794x1123, `@page { size: 210mm 297mm }`) umgestellt, feste Hoehe +
  overflow hidden, 2-Spalten-Layouts auf 1 Spalte gestapelt, Schriftgroessen
  und Abstaende straffengehalten, damit jede logische Seite exakt auf eine
  physische Seite passt.
  - `canva-pitch/ONE-APP-ONE-SHOT-DECK.pdf` (10 Seiten, A4 hoch)
  - `BUSINESSPLAN.pdf` (5 Seiten, A4 hoch)
  - `APP-KONZEPT.pdf` (4 Seiten, A4 hoch)
- Deck-Layout-Fix: `.card` ist ein Grid (56px 1fr) - `h3` und `p` wurden
  als eigene Grid-Items in die schmale 56px-Spalte gelegt (p wurde 225px
  hoch). Fix: `grid-column: 2` auf `.card h3` und `.card p`.
- Alle Ueberlaeufe per Playwright `getBoundingClientRect` gemessen und
  behoben (Deck 10/10, BP 5/5, Konzept 4/4 Seiten passen).
- WICHTIG (Edge-Export): Edge cached `file://`-URLs pro Profil - ein
  Re-Export lieferte die ALTE MediaBox (1200x675). Funktionierender
  Ansatz: HTML unter neuem Temp-Namen kopieren + frisches
  `--user-data-dir` + `--headless=new`. Batch-Export (3x schnell)
  scheitert am Profil-Lock -> einzeln exportieren.
- Alle drei PDFs neu exportiert und verifiziert (MediaBox 594.96x841.92).

## Checkpoint: Alle Doku einheitlich 16:9 quer, "Worldwide" aus Branding entfernt - 05.11.2026

- Nutzer-Feedback: Farben ok, aber (1) Slides passten nicht sauber auf eine
  Seite, (2) Orientierung inkonsistent (Deck quer, Doku hoch), (3) "Worldwide"
  entfernen - "One-Shot" reicht.
- Ursache: A4-Dokumente nutzten `min-height` statt fester Hoehe, dadurch
  ueberlief der Inhalt auf eine zweite physische Seite (BP 5->10, Konzept
  4->7 Seiten). Das Deck (feste 900px + overflow hidden) war korrekt.
- Loesung: ALLE drei Dokumente jetzt einheitlich 16:9 quer (1600x900, feste
  Hoehe, overflow hidden, 2-Spalten-Layout) - gleiche Orientierung wie das
  Deck, jede logische Seite passt exakt auf eine physische Seite.
  - `canva-pitch/ONE-APP-ONE-SHOT-DECK.pdf` (10 Seiten, quer)
  - `BUSINESSPLAN.pdf` (5 Seiten, quer)
  - `APP-KONZEPT.pdf` (4 Seiten, quer)
- "Worldwide" aus dem Branding entfernt (Deck-Titel + Cover-Eyebrow:
  "ONE SHOT · WORLDWIDE" -> "ONE SHOT"). Die echte Web-URL
  `one-shot-worldwide.expo.app` bleibt (technische URL, kein Branding).
- Slide 9 (3 Screenshots) hatte 17px Ueberlauf - durch reduzierte
  Abstaende (.screens/.caption margin-top) behoben.
- Alle drei PDFs neu exportiert (Edge headless, einzeln - Batch-Export
  scheitert am Edge-Profil-Lock).

## Checkpoint: Alle Doku im Lumiere-Pastel-Stil, als PDF, Altes archiviert - 05.11.2026

- Nutzer hat den Neo-Brutalism-Stil verworfen ("ich habe kein Neobrutalism")
  und den neuen Design-Stil aus `DESIGN.md` (Lumiere Pastel) vorgegeben:
  warmes Pearl-Milk #FBF9F5, weisse Karten mit warmen Schatten, Dreamy
  Periwinkle #7C82F6 als Primär, Sorbet-Akzente Apricot #FF8A50 / Matcha
  #68D391 / Buttercup #ECC94B, DM Sans (Headlines) + Plus Jakarta Sans
  (Body), weiche Pill-Formen.
- Alle drei Dokumente neu in diesem Stil als HTML + PDF gebaut:
  - `canva-pitch/ONE-APP-ONE-SHOT-DECK.html` + `.pdf` (10 Folien, 16:9)
  - `BUSINESSPLAN.html` + `.pdf` (A4, 5 Seiten)
  - `APP-KONZEPT.html` + `.pdf` (A4, 4 Seiten)
  Die `.md`-Quellen bleiben unveraendert als Inhaltsquelle.
- Alle 9 aelteren Pitch-/Doku-Dateien (altes helles Deck, Neo-Brutalism-Deck,
  Elevator, Executive, Investor-Pitch, One-Pager, Whitepaper, Mockups, README)
  per `git mv` nach `canva-pitch/archiv/` verschoben (Historie erhalten).
  Namenskonflikt gelöst: altes Deck -> `-LIGHT`, Neo-Brutalism -> `-NEOBRUTALISM`.
- Alle Finanz- und Markt-Zahlen bleiben als Annahmen/Szenarien gekennzeichnet.
- Launch-Ziel unveraendert: 01.01.2027, 00:01 Uhr (Europe/Zurich).

## Checkpoint: Businessplan, Pitch-Deck und Konzept-Doku erstellt - 05.11.2026

- Drei neue Dokumente fuer Investoren, Finanzpartner und Tester erstellt:
  `BUSINESSPLAN.md` (14 Abschnitte: Problem, Loesung, Produkt, Markt,
  Go-to-Market, Wettbewerb, Team, Finanzplan mit 3 Szenarien, Funding,
  Risiken, Meilensteine, Rechtliches), `APP-KONZEPT.md` (Konzept so
  einfach, dass es auch ein 10-Jaehriger versteht: Queue, 60s, Galerie,
  Top 100, Market, Marken, Zukunft/Deals) und ein neues Pitch-Deck.
- Neues Pitch-Deck `canva-pitch/ONE-APP-ONE-SHOT-DECK.html` + PDF (10
  Folien, 16:9) im Neo-Brutalism-Stil der App: schwarzer Hintergrund,
  2px weisse Rahmen, Acid-Yellow #E2FF00, fette Typografie (Archivo
  Black). Das alte Deck (hell/blau) liegt in `canva-pitch/archiv/`.
- Alle Finanz- und Markt-Zahlen sind bewusst als Annahmen/Szenarien
  gekennzeichnet; es werden keine Umsaetze erfunden. Trade-Gebuehr 10%,
  Mindestpreis CHF 10, Marken-Slots max. 2/h und 24/Tag.
- Strategische Richtung: Die drei offenen Punkte (echte Tests mit
  Menschen, Finanzinstitut fuer Deals, echter SMS-Dienst) sind externe
  Abhaengigkeiten, keine Code-Probleme. Reihenfolge: (1) diese Doku,
  (2) parallel Rechtsform + Twilio-SMS, (3) dann Stripe Connect
  onboarden und geschlossene Beta mit 10-20 bekannten Testern starten.
- Launch-Ziel unveraendert: 01.01.2027, 00:01 Uhr (Europe/Zurich).

## Checkpoint: Android-Vorabnahme 01-07 bestanden - 29.10.2026

- Nutzer bestaetigt den Test des neuesten Android-Preview-Builds mit dem neuen
  E-Mail-/Passwort-Login. Im ausgedruckten Geraeteprotokoll sind 01, 03-05 und
  07 als OK markiert; 06 (Sitzung nach Neustart, Logout und getrennter Login
  auf Geraet B) wurde anschliessend vom Nutzer als OK bestaetigt. Die
  Screenshots zeigen Gallery und Top 100 als einzige Tabs auch bei einem
  angemeldeten, noch nicht freigegebenen Dev-Testkonto. SMS wurde nicht abgenommen.
- Lesender Dev-Preflight fuer Punkt 02 am 29.10. erfolgreich: zehn vorgesehene
  Konten bereit, Beta-/Auth-Migrationen 2/2 deployed, Allowlist leer und Beta-,
  E2E-, simulierter Handels- sowie Echtgeld-Gate geschlossen. E-Mail-Login
  aktiv; Auto-Confirm bleibt nur fuer die kontrollierte Dev-Beta aktiv und
  beweist keinen Mailbox-Besitz.
- Damit sind die Vorabnahmepunkte 01-07 erledigt. Punkt 08 (befristetes
  Dev-Beta-Fenster fuer die zehn Konten) erst nach ausdruecklicher Freigabe
  und Benennung der Cleanup-Verantwortung starten; danach Queue und Foto-Flow
  auf echten Geraeten pruefen. Kein externer Beta-Start und kein Echtgeld.

## Checkpoint: Mobil-Login geprueft, Beta-Start auf morgen verschoben - 28.10.2026

- Nutzer meldet erfolgreiche Anmeldung mit den beiden Dev-Testkonten am
  Mobilgeraet; sichtbar sind Gallery und Top 100. Das ist bei geschlossenem
  Beta-Fenster fuer die telefonfreien Konten erwartet. Weder Registrierung
  noch SMS-Code sind fuer deren Login erforderlich.
- Auf dem Geraet erschien noch die Bezeichnung "Private SMS login". Der
  installierte APK-Stand ist daher nicht gesichert: Vor weiteren Tests die
  Preview vom 21.10. (Build `31d57f49`) installieren und im Profil den neuen
  E-Mail-/Passwort-Login bestaetigen. Keine alte APK als Abnahme des neuen
  Auth-Flows werten und ohne Bedarf keine App-Daten deinstallieren.
- Letzter lesender Dev-Preflight: zehn Konten bereit, Allowlist leer, Beta-,
  E2E-, simulierter Handels- und Echtgeld-Gate geschlossen. Heute wurde nur
  das oeffentliche CA-Zertifikat im Nutzerterminal gesetzt; `beta:open` wurde
  nicht ausgefuehrt. Morgen zuerst APK und Login pruefen, dann mit lokal im
  Nutzerterminal eingegebenem Dev-Key `verify` und `beta:open` fuer die
  kontrollierte Geraetesitzung ausfuehren. Kein SMS-/Echtgeld-Test und keine
  Einladung externer Tester.
- Druckbares A4-Protokoll `TESTSKRIPT-GERAETEABNAHME.html` erstellt; vier
  Abschnitte im Browser ohne horizontalen Ueberlauf geprueft. Der integrierte
  Browser konnte keinen PDF-Export ausfuehren; Ausdruck ueber Browserdruck.

## Checkpoint: Geschlossener Maestro-Market-Test bestanden - 28.10.2026

- Android-Preview auf dem AVD `OneAppMaestro`: Public- und Login-/Logout-Flow
  bestanden; der Market-Lauf bestand Seller-Listing zu virtuellen CHF 100 und
  Buyer-Tausch mit zwei der zehn Dev-Testkonten. Keine Zahlung ausgeloest.
- Die Dev-Migrationen `20261028000000_one_shot_market_fixture_users.sql` und
  `20261028010000_one_shot_market_fixture_buffer.sql` stellen Profile fuer
  zwanzig kurzlebige Queue-Fixtures bereit. Der Puffer haelt den Seller trotz
  automatisch ablaufender 60-Sekunden-Slots ausserhalb der geschuetzten Top 10.
  Der Cloud-pgTAP-Test bestand mit 27/27 Assertions und Rollback; lokal bestanden
  14 DB-Vertragstests (ein optionaler Test uebersprungen).
- Nach dem erfolgreichen Market-Lauf bestanden `beta:close`, `beta:reset`,
  `beta:finish` und der lesende Abschluss-Preflight: zehn Testkonten bereit,
  Allowlist leer, Beta-/E2E-/Handels- und Echtgeld-Gates geschlossen.
  Weder oeffentliche Beta noch externe Tester freigegeben. Reale Geraete,
  E-Mail-Besitz und SMS-/Phone-Change bleiben getrennte Abnahmepunkte.

## Checkpoint: Dev-Beta erneut geprueft - 28.10.2026

- Lokale Basis unveraendert gruen: `npm run test:all` mit 105 App-Tests,
  13 DB-Vertragstests (1 optional uebersprungen) und TypeScript-Typecheck.
- Lesender Cloud-Preflight mit TLS-Pruefung: 10/10 vorgesehene Testkonten
  vorhanden, zwei Beta-/Auth-Migrationen deployed; Allowlist leer, Beta-,
  E2E-, simulierter Handels- und Echtgeld-Gate geschlossen. E-Mail-Auto-Confirm
  ist nur fuer diese kontrollierte Dev-Beta aktiv und beweist keinen Mailbesitz.
- `npm run test:beta:cloud`: 24/24 pgTAP-Assertions bestanden, Testtransaktion
  zurueckgerollt. Erneuter lesender Preflight bestaetigt unveraenderte Konten
  und geschlossene Gates. Kein Beta-Fenster geoeffnet, keine SMS versandt.
- Kein Android-Geraet per ADB verbunden. Naechster Abnahmeschritt bleibt der
  Login und die Sichtbarkeitspruefung mit der Preview-APK `31d57f49` auf
  echten Geraeten; bis dahin keine Testerfreigabe oder APK-Verteilung.

## Checkpoint: Zehn Dev-Beta-Konten vorhanden, Altbestand inventarisiert - 21.10.2026

- Lesender Supabase-Check: 10/10 vorgesehene Test-Aliase in `auth.users`, jeweils E-Mail-Claim vorhanden und keine Telefonnummer. Migrationen 2/2, Allowlist leer, Beta-/E2E-/simulierter Handel-/Echtgeld-Gates geschlossen. Auto-Confirm bleibt nur fuer die kontrollierte Dev-Beta an; Login mit den vergebenen Passwoertern am Geraet noch nicht abgenommen.
- Dev-Inventar: 42 Auth-Konten, davon 27 anonyme Altkonten und zehn neue Tester. Fuenf Konten tragen alte Fotos, eines eine dauerhafte Phone-Claim-Bindung; Moderator-, E2E- und Sponsor-Operator-Rollen sind vorhanden. Nur lesende Uebersicht via `node scripts/check-beta-accounts.mjs --inventory`. Kein Konto geloescht: Auth-Deletion allein beseitigt weder dauerhaftes One-Shot-Recht noch alte Storage-/Verlaufsdaten. Erst konkret identifizierte Altkonten und Abhaengigkeiten pruefen, dann gesondert zur Loeschung freigeben.

## Entscheid: Vereinfachter E-Mail-Login fuer die geschlossene Dev-Beta - 21.10.2026

- Fuer die zehn kontrollierten Testkonten bleibt Supabase-E-Mail-Auto-Confirm im Dev-Projekt aktiv. Betreiber/Tester legen zuerst die Konten mit den vorhandenen Passwoertern in Supabase Auth an; danach ist Login per E-Mail/Passwort ohne E-Mail-Link oder SMS moeglich, aber Queue/Market bleiben bis zur befristeten Allowlist geschlossen. Auto-Confirm beweist keinen Besitz der Mailadresse; E-Mail-Link- und SMS-Abnahme bleiben vor dem oeffentlichen Launch offen.
- Der lesende Beta-Check verlangt weiterhin zehn unterschiedliche Auth-Konten mit `email_confirmed_at` und ohne Nummer, zwei deployte Migrationen und geschlossene Beta-/E2E-/Handels-/Echtgeld-Gates. Auto-Confirm ist fuer diese Dev-Beta nur ein angezeigter Status, kein Startblocker. Keine neuen Auth-Konten oder Beta-Freigaben durch diesen Entscheid angelegt.

## Checkpoint: Dev-Beta-Datenbank und neuer Preview-Build - 21.10.2026

- Zwei Auth-/Phone-free-Beta-Migrationen nach gezieltem Dry-Run ausschliesslich im Supabase-Dev-Projekt angewendet. `npm run test:beta:cloud` bestand 24 transaktionale Assertions; alle Fixtures wurden zurueckgerollt. Die allgemeine Cloud-pgTAP-Suite verweigert bei bestehender Queue-/Foto-Historie den Lauf; nichts geloescht.
- Zehn lokale SimpleLogin-Testadressen liegen gitignoriert in `one-app/.env.beta.local`, aber noch keine davon existiert als Auth-Konto im Dev-Projekt. Lesender Check `node scripts/check-beta-accounts.mjs` meldet 0/10 vorhandene Konten und 2/2 angewendete Migrationen. Beta-Fenster weiterhin geschlossen; weder Tester-UIDs noch Zahlungen freigegeben.
- Die oeffentlichen Dev-Auth-Einstellungen melden E-Mail und Phone aktiv, aber `mailer_autoconfirm=true`. Vor externer Abnahme E-Mail-Bestaetigung im Dashboard aktivieren und die zehn telefonfreien Testkonten per E-Mail-Link bestaetigen; private SMS-Bestaetigung separat testen.
- EAS Android-Preview-Build `31d57f49-00fe-4ec7-9fc4-6224716f3125` FINISHED; [Installationsseite](https://expo.dev/accounts/enaff/projects/one-app/builds/31d57f49-00fe-4ec7-9fc4-6224716f3125). Enthaelt den neuen E-Mail-Client, aber ist noch nicht auf Geraeten getestet oder fuer die Testgruppe freigegeben.

## Historischer Checkpoint: Privater E-Mail-Login lokal umgesetzt - 21.10.2026

- **Launch-Flow korrigiert:** Nicht berechtigte Nutzer sehen beim Start ausschliesslich Gallery und Top 100; Live, Mein Shot und Market erscheinen erst nach serverseitiger Freigabe (bestaetigte Telefonnummer bei Privatkonten, Betreiberfreigabe bei Firmen). Das Profil bleibt fuer Login und Registrierung erreichbar. Gallery zeigt den chronologischen Feed, Top 100 das Vote-Ranking.
- Der oeffentliche SMS-Konto-Login wurde aus UI und Service entfernt. Neue Privatkonten werden ausschliesslich per E-Mail/Passwort angelegt und einmalig am bestehenden Konto per SMS verifiziert; spaetere Logins benoetigen keine SMS. Bereits eingeloggte alte Phone-only-Testkonten koennen vor Launch noch auf derselben UID E-Mail/Passwort ergaenzen, aber nach Abmeldung nicht mehr per Telefonnummer einloggen. Vor Launch alte Konten gezielt migrieren oder kontrolliert bereinigen.
- Private Registrierung und Login mit E-Mail/Passwort im Account-Tab; Business-Login bleibt per E-Mail/Passwort und erhaelt dadurch keine automatische Freigabe.
- Neue private Konten bestaetigen ihre Nummer am angemeldeten Konto per `updateUser({ phone })` und `verifyOtp({ type: 'phone_change' })`. Teilnahme setzt weiterhin serverseitig eine bestaetigte Telefonnummer voraus; Telefon-Claims und Beta-Gates bleiben unveraendert.
- Fuer noch bestehende Phone-only-Testkonten gilt: Keine Neuregistrierung mit separater UID; die Umstellung ist nur aus einer noch aktiven alten Session moeglich. Bereits belegte Nummern/Adressen werden vom Auth-Provider bzw. den bestehenden Phone-Claims abgewiesen.
- Lokaler Teststand nach Integration der 30-Tage-Beta-Arbeit: `npm run test:all` gruen (105 App-Tests, 13 DB-Vertraege, 1 optionaler Test uebersprungen, TypeScript). Business ohne SMS im noch nicht deployten SQL korrigiert; pgTAP/Cloud und Geraeteabnahme dafuer stehen aus. Keine Auth-Provider-Einstellungen, Testerfreigaben oder Echtgeld-Flags geaendert; keine SMS versandt und kein neuer APK-Build gestartet.
- **Vor Geraeteabnahme:** E-Mail-Bestaetigung in Supabase pruefen (historisch war Auto-Confirm aktiv; ohne deaktiviertes Auto-Confirm ist die Mailadresse nicht durch Klick bestaetigt). Neues Konto, doppelte Telefonnummer, Phone-only-Upgrade mit identischer UID, Login nach E-Mail-Bestaetigung und Business-Konto auf echten Geraeten testen. Erst danach neue Preview-APK bauen.

## Historischer Checkpoint: Auth-Entscheid fuer ONE SHOT - 20.10.2026

- Dieser Abschnitt beschreibt den damaligen APK-Stand und die Planung vom 20.10.; fuer den aktuellen lokalen Client gilt der Checkpoint vom 21.10. oben. Insbesondere existiert der Phone-only-Login nur noch in der alten APK.
- **Beschlossen:** Privatnutzer registrieren sich mit E-Mail und Passwort, bestaetigen ihre Telefonnummer einmalig per SMS und melden sich spaeter mit E-Mail und Passwort an. Bei fortbestehender Session ist ohnehin keine neue Anmeldung noetig. Business-Konten behalten zunaechst E-Mail/Passwort und die Betreiberfreigabe.
- **Ist-Stand, noch nicht umgestellt:** Die aktuelle Preview-APK meldet Privatnutzer mit `signInWithOtp({ phone })` und `verifyOtp({ type: 'sms' })` an; bei jeder neuen Phone-OTP-Anmeldung wird erneut eine SMS gebraucht. Business nutzt bereits `signInWithPassword`. Die App hat noch keinen privaten E-Mail-/Passwort-Registrierungsflow.
- **Provider-Stand:** Supabase Phone Auth zeigt Twilio Verify als Provider; der Nutzer meldet eine erfolgreiche erste SMS-Registrierung. Das ist noch kein Mehrnutzer-, Queue- oder vollstaendiger Geraete-Abnahmetest. Fruehere Angaben zum ungetesteten SMS-Versand im Beta-Checkpoint unten beziehen sich auf den damaligen Stand.
- **Identitaet erhalten:** Ein bestehendes per SMS angelegtes Konto muss nach erneuter Anmeldung E-Mail und Passwort an **derselben Auth-UID** erhalten. Fuer diese Person keinen separaten E-Mail-Signup ausloesen: Queue-Status, Daten und Telefonbindung duerfen nicht auf zwei Konten aufgeteilt werden. E-Mail-Bestaetigung und bereits vergebene E-Mail-Adressen beim Migrationsablauf beruecksichtigen.
- **Neues Onboarding:** E-Mail-/Passwort-Konto erstellen, Telefonnummer am angemeldeten Konto mit `updateUser({ phone })` hinterlegen und den Code mit `verifyOtp({ type: 'phone_change' })` bestaetigen. Nicht nur im Client pruefen: Serverzugriff auf die Queue bis zur bestaetigten Nummer sperren. Die bestehende `one_shot_private.actor()`-Pruefung auf `auth.users.phone_confirmed_at` und die Telefon-Claims/Business-Freigabe bei der Umstellung erhalten und testen.
- **Morgen fortsetzen:** Private Registrierung, Login, bestehende Phone-Konto-Migration und lokalisierte Account-UI umsetzen; Tests fuer unbestaetigte/bestaetigte Nummer, doppelte Telefonnummer, bestehende UID und Business-Konto ergaenzen. Danach fokussierte Tests, neue Preview-APK und Geraeteabnahme. Keine SMS durch den Agenten ohne ausdrueckliche Freigabe versenden; keine Beta-UIDs, Beta-Zeitfenster oder Echtgeld-Gates ungefragt aendern.

## Checkpoint: Geschlossener APK-Betatest vorbereitet - 20.10.2026

- Additive Migration `20261020000000_one_shot_closed_beta.sql` auf dem Supabase-Dev-Projekt angewendet. `beta_enabled_until` bleibt standardmaessig NULL: Die Queue ist vor dem Launch weiterhin geschlossen, sofern nicht die separate geschuetzte E2E-Phase laeuft.
- Nur Auth-UIDs aus `one_shot_beta_testers` mit gueltigem Ablaufdatum duerfen waehrend eines ausdruecklich geoeffneten Beta-Fensters vor dem Launch beitreten. Ein simulierter Kauf benoetigt zudem einen freigegebenen Kaeufer und Verkaeufer sowie das bestehende `test_trade_enabled`-Flag; das Echtgeld-Gate bleibt geschlossen.
- Das vorhandene SMS-OTP im Client ist noch **nicht** Ende-zu-Ende getestet: Twilio-/Supabase-Phone-Auth-Konfiguration, reale SMS-Zustellung und Kostenlimit sind offen. Keine Tester eingeladen, keine Beta-UIDs eingetragen und kein Beta-Zeitfenster geoeffnet.
- `npm run test:all` gruen (112 Tests bestanden, 1 optional uebersprungen, TypeScript gruen); Migration und pgTAP-Datei syntaktisch geparst. Cloud-E2E nach Migration gruen: 22 Fixtures, Queue 0→0, Foto-Storage 7→7, Brand-Storage 0→0, keine Testkonten uebrig. Separater transaktionaler Cloud-pgTAP-Test `npm run test:beta:cloud`: 15 Assertions gruen (inkl. direkter Trade-RPC-Abweisung), alle Testdaten zurueckgerollt. Lokaler vollstaendiger pgTAP-Lauf bleibt ohne Docker/Postgres offen.
- [BETA-APK.md](BETA-APK.md) enthaelt den Ablauf fuer SMS-Onboarding, enge Freigabe, Geraeteabnahme, APK-Verteilung und Abschaltung. Android-Preview-Build `b4dfb61d-6761-49c8-bd50-1174dd1bfad9` ist FINISHED: https://expo.dev/artifacts/eas/4aZCrC7g5Kjg97TuXjB76McA_oM7YO-Egj6LWTjWqYo.apk . Noch keine echte SMS- oder Beta-Geraeteabnahme.

## Checkpoint: Brand Content Dev-Backend deployed - 13.10.2026

- Migration `20261013000000_one_shot_brand_content.sql` erfolgreich auf `evtqswcjkpleoianiztd` angewendet; `one-shot-image` und `one-shot-e2e` anschliessend deployed.
- `supabase migration list --linked` bestaetigt die Migration lokal und remote. Kein Produktionsprojekt veraendert.
- Lokale Gate erneut gruen: 101 Unit-Tests, 10 DB-Vertraege, 1 optionaler Remote-Test uebersprungen, TypeScript-Typecheck; SQL-/pgTAP-Parsing und Web-Export gruen.
- `npm run e2e:cloud` erfolgreich: 22 Fixtures, alle Brand-Checks gruen (prepared/live Slot, Moderatorfreigabe, Gallery-Ausschluss, Wiederverwendung, Signaturende, Loeschung nach letzter Nutzung).
- Inventory-Proof: Queue 0→0, Foto-Storage 7→7, Brand-Storage 0→0, 0 Fixture-Konten uebrig. Direkte DB-Pruefung danach bestaetigt `e2e_enabled=false`, `e2e_enabled_until=NULL` und `test_trade_enabled=false`.
- Das E2E-Secret wurde nur im Dev-Projekt mit dem lokalen Shell-Wert synchronisiert; kein Secretwert wurde ausgegeben.
- Wiederaufnahme morgen: P0 Startlaender/Altersmodell und Datenschutz-/Moderationspflichten entscheiden; parallel Brand-Videoprofil auf Android/Web sowie Retention der Audit-/Reporting-Metadaten festlegen. Echtgeld bleibt gesperrt.

## Checkpoint: Brand Content initial lokal implementiert - 13.10.2026

- Additive Migration `20261013000000_one_shot_brand_content.sql`: private Brand-Assets, manuelle Freigabe/Audit, Wiederverwendung in mehreren Ad-Slots, Broadcast beim echten Turnstart und separater Live-Foto-Fallback ohne Galerieeintrag.
- App: EN/DE Brand-Verwaltung fuer Upload/Retry/Status/Zuordnung/Loeschung, signierte Live-Foto-/Videoausgabe, Player startet stumm; Nutzer steuern Ton und Wiedergabe.
- Moderation: `admin/moderation.html` zeigt Brand-Foto-/Video-Assets zur manuellen Freigabe; Videolaenge und Aufloesung werden im Browser geprueft.
- Verifikation: `npm run test:all` gruen (100 Unit-Tests, 10 DB-Vertraege, 1 optionaler Remote-Test uebersprungen, Typecheck). Migration und pgTAP-Test syntaktisch geparst.
- Dieser lokale Zwischenstand ist durch den Cloud-Deploy-/E2E-Checkpoint oben ueberholt. Lokal bleibt nur der Docker-abhaengige pgTAP-Lauf nicht verfuegbar.

## Checkpoint: P5-Geraeteabnahme erfolgreich - 08.10.2026

- Nutzer hat `device-test-cleanup.mjs` nach dem Testlauf als erledigt bestaetigt. Das Skript loescht Testdaten und beide Auth-Testkonten und schliesst das E2E-Fenster.
- Nutzer bestaetigt: alle Geraetetests mit der aktuellen Preview wurden durchgefuehrt und funktionierten.
- Fuer einen weiteren Geraetetest muss das Setup erneut ausgefuehrt werden; das E2E-Fenster ist nach Cleanup geschlossen.

## Checkpoint: Android-Preview fertig, APK-Quellstand verifiziert - 08.10.2026

- EAS-Build `508fd447-e787-4044-9c66-b295e8373c87` mit Profil `preview` ist **FINISHED**. [APK herunterladen](https://expo.dev/artifacts/eas/hEnLFqfZgw9te7KeESje0phYMo4aR_R9487IfrX-J_Q.apk).
- Lokal gespeichert unter `one-app/apk/one-app-preview-20261008.apk` (gitignored), SHA256 `9B5F3D831DED383EB02546C11ABD2B9A8D45C1EDB5518D77A91373E1650AB1E5`.
- EAS-Metadaten nennen als Git-Basis `54016c4`, da der Buildauftrag vor Commit `279e155` erstellt wurde. Das APK-Bundle wurde geprueft und enthaelt die neuen EN/DE-Countdown-Texte, `reduceMotionChanged` und die SMS-Providerfehlerbehandlung; die lokalen App-Aenderungen sind im Artefakt enthalten.
- Nicht-blockierende Hinweise: `expo-updates` fehlt trotz Preview-Channel-Angabe; `cli.appVersionSource` wird kuenftig verpflichtend.
- ADB war waehrend der Agent-Pruefung nicht verbunden; Nutzer bestaetigt anschliessend die erfolgreichen P5-Tests auf dem Geraet mit dieser APK.
- Kein weiterer Preview-Build fuer P5 noetig, solange kein Code geaendert wird. Ein finales nummeriertes Release-Artefakt bleibt ein separater spaeterer Schritt.

## Checkpoint: APK-freie Accessibility-Nacharbeit - 08.10.2026

- Queue-Countdowns haben lokalisierte Screenreader-Namen in EN/DE, inklusive Pluralform.
- Profil-Schaltflaeche, Gallery-Segmente und Queue-Anmeldeaktion haben mindestens 44 px Touchhoehe/-groesse.
- Eingabe-Platzhalter nutzt `textMuted` statt `textSubtle`; gemessener Kontrast auf Weiss verbessert sich von 4,20:1 auf 5,36:1.
- Modals respektieren jetzt `AccessibilityInfo` fuer reduzierte Bewegung; mit aktivierter Systemeinstellung sind alle vier Modals ohne Animation.
- `npm run test:all` gruen: 96 Unit-Tests, 9 DB-Vertraege (1 uebersprungen) und TypeScript-Typecheck.
- Geraete-Screenreader, Textskalierung, reduzierte Bewegung und vollstaendige Fokus-/Kontrastabnahme bleiben Teil des separaten P6-Accessibility-Audits.

## Checkpoint: OTP-Fehlermeldungen lokalisiert, SMS-Abnahme offen - 08.10.2026

- Clientseitiges Fehler-Mapping fuer SMS-Rate-Limit, Provider-HTTP-5xx, Netzfehler, abgelaufene und ungueltige OTP-Codes ergaenzt; EN/DE-Texte vorhanden.
- `npm run test:all` gruen: 95 Unit-Tests, 9 DB-Vertraege (1 uebersprungen) und TypeScript-Typecheck.
- Kein SMS-Provider konfiguriert oder kontaktiert; reale OTP-/Providerabnahme bleibt bis zur Twilio-Konfiguration offen.

## Checkpoint: Queue-Countdowns mit lokalisierten Screenreader-Namen - 08.10.2026

- Countdown im aktiven Turn und Launch-Countdown nutzen jetzt Accessibility-Texte aus dem EN/DE-i18n-Bundle.
- Gezielter Regressionstest prueft beide Sprachbundles und die Verwendung in `LiveMoment`.
- Vollstaendiger Accessibility-Audit (Screenreader am Geraet, Kontrast, Touchziele, Textskalierung und reduzierte Bewegung) bleibt offen.

## Historischer Checkpoint: Folgeanforderungen SMS, Zahlungen, Preise und Jugendschutz - 07.10.2026

Damals fuer die Produkt-/Launchplanung festgehalten; fuer den aktuellen Auth-Ablauf gilt der Checkpoint vom 21.10. oben. Die offenen Produkt- und Rechtsfragen sind damit nicht entschieden:

- **SMS / Twilio:** Echte SMS-Anmeldung ueber Twilio fertig anbinden und abnehmen. Die Services-Doku fuehrt Twilio als Provider, Phone Auth/SMS-Zustellung ist aber noch nicht aktiviert bzw. nicht Ende-zu-Ende verifiziert. Zugangsdaten nur in Supabase/Twilio konfigurieren; OTP, Fehler-, Rate-Limit- und Recovery-Faelle testen (P2).
- **Zahlungen / Stripe Connect:** Als Echtgeld-Zahlungs- und Auszahlungsloesung fuer den Market pruefen und planen. Nutzer-Onboarding/KYC, Zahlungsfluss, Plattformgebuehr, Auszahlung, Webhooks, Idempotenz, Refunds/Disputes, Laender und Store-Regeln klaeren. Echtgeld bleibt bis dahin gesperrt; der vorhandene Test-Trade ist nur eine Simulation (P4).
- **Getrennte Preise fuer Privatnutzer und Brands:** Preisregeln bzw. Preisfelder muessen fuer normale Nutzer und Brands getrennt konfigurierbar sein. Die genannten Werte von z. B. **100 $ fuer Nutzer und 1.000 $ fuer Brands** sind Beispiele, noch keine beschlossene Preis-/Waehrungsregel. Mit der bestehenden simulierten Market-Preislogik (Verkaeuferpreis, Mindestpreis CHF 10, Gebuehr) abstimmen.
- **Optionale Biete-/Auktionsvariante:** Als Alternative zum Festpreis pruefen; Gebote waeren strukturierte Aktionen, kein Chat und keine direkte Verhandlung. Die Aktionsdauer muss vom angebotenen Platz abhaengen: fruehe Plaetze (z. B. Platz 11) brauchen ein kurzes, aber nutzbares Zeitfenster, weiter hinten angebotene Plaetze koennen laenger laufen. Bei gleichem Betrag gewinnt das zuerst serverseitig registrierte Gebot (Zeitstempel); Gebote koennen nach Abgabe nicht zurueckgezogen werden. Konkrete Zeitstufen sowie das Verhalten bei Queue-Verschiebungen sind offen. Eine Auktion darf nicht ueber den Turn des angebotenen Platzes hinauslaufen oder die Queue blockieren.
- **Verhandlung / Kommunikation:** Eine Chatfunktion soll es ausdruecklich nicht geben. Privatnutzer- und Brand-Preise bleiben getrennte Festpreise; ein Bietverfahren waere eine optionale, nicht verhandelnde Alternative. Eine Bewertungsfunktion ist aktuell ebenfalls nicht vorhanden; ihre Zukunft bleibt eine separate Produktentscheidung.
- **Mindestalter / Jugendschutz:** Rechtlich klaeren, ob die App global auf 18+ beschraenkt werden muss oder Minderjaehrige mit Alters-/Elternschutzmechanismen zugelassen werden koennen. Ziel-Laender, oeffentliche nutzergenerierte Fotos, Moderation, Datenschutz, Market und Anforderungen von Apple/Google beruecksichtigen. Bis zur Pruefung keine Altersgrenze als Rechtsfakt festlegen (P6).

**Vorgeschlagene Reihenfolge:** zuerst Alters-/Laender- und Zahlungsanforderungen rechtlich klaeren; parallel Twilio fuer echten OTP-Login abnehmen; danach getrennte Privat-/Brand-Festpreise und optionales Bieten samt positionsabhaengigen Zeitstufen und Queue-Regeln spezifizieren; Stripe Connect erst auf dieser Basis integrieren. Echtgeld bleibt bis zu erfolgreicher Abnahme und ausdruecklicher Freigabe deaktiviert.

## Checkpoint: EAS-Preview-Build erfolgreich, Kamera-Retest offen - 07.10.2026

- EAS-Build `7800d750-08ed-4a18-93e3-f24f3c78de5f` ist **SUCCEEDED**; das APK-Artefakt ist auf der [EAS-Build-Seite](https://expo.dev/accounts/enaff/projects/one-app/builds/7800d750-08ed-4a18-93e3-f24f3c78de5f) verfuegbar.
- Das neue APK wurde noch nicht lokal abgelegt. Unter `one-app/apk/` liegen weiterhin nur die Versionen vom 24.09. und 29.09.
- **Naechster Schritt:** APK auf dem Samsung installieren und die neue Einmal-Kamera samt direktem Upload/Publikation testen; danach die offenen P5-Punkte weiter abarbeiten.

## Checkpoint: Geraetetest-Nacharbeit umgesetzt, neuer Kamera-Retest offen - 05.10.2026

- `TODO.md` und `P5-GERAETETEST.md` an die tatsaechlichen Geraeteergebnisse angepasst. Bestaetigte Ein-Geraet-Smoke-Tests sind abgehakt; nicht ausgefuehrte Zwei-Geraete-, Timeout- und Upload-Edge-Cases bleiben offen.
- Business-Passwort kann im Loginformular sichtbar/unsichtbar geschaltet werden.
- Account-Tab zeigt die Auth-E-Mail bzw. Telefonnummer des angemeldeten Kontos.
- Deutscher Textfehler "naechste Tur" korrigiert; Business-Copy beschreibt Re-Join in der Warteschlange.
- Kameraaufnahme von nativer Systemkamera auf eigene Expo-Camera-Vorschau mit Countdown und einem Ausloeser umgestellt. Nach dem Ausloesen startet Upload/Publikation ohne Retake-Vorschau; Galerieauswahl und Recovery eines bereits hochgeladenen Fotos bleiben erhalten.
- **Validierung:** 94 App-Unit-Tests, 9 DB-Vertragstests (1 uebersprungen) und TypeScript-Typecheck gruen. Neue Kamera ist noch nicht in einer aktualisierten APK auf dem echten Telefon abgenommen.
- **Cloud-E2E (05.10.2026):** erneut gruen nach 12 s; 21 Fixtures, 2 Foto-Publikationen, Engagement-/Market-Konkurrenz-/Moderationschecks bestanden. Inventory-Proof: Queue 0 → 0, Storage 2 → 2, 0 Fixture-Konten uebrig.
- **Android-Preview (aktualisiert 07.10.2026):** Build `7800d750-08ed-4a18-93e3-f24f3c78de5f` wurde nach dem Einreihen erfolgreich abgeschlossen; APK-Artefakt ist auf EAS verfuegbar, aber noch nicht lokal heruntergeladen.
- **Naechster Schritt:** APK drahtlos installieren und Einmal-Kamera/Upload auf echtem Geraet testen; danach offene P5-Zwei-Geraete-/Timeout-Handoff-/Storage-HTTP-Punkte abarbeiten.

## Checkpoint: P5-Geraetetest auf echtem Android abgeschlossen - 05.10.2026

**Geraet und Build:** Samsung SM-S921B, eigenstaendige Preview-APK vom 29.09.2026, drahtlos installiert und ohne USB/Metro getestet. Der Pixel-10-Pro-Emulator blieb fuer parallele Tests verfuegbar.

**Bestaetigt:**
- Business-Login fuer A und B sowie Queue-Beitritt funktionieren.
- A wartet hinter dem aktiven Turn von B. Beim Uebergang wird die Push "Dein Shot laeuft" zugestellt; beobachtete Verzoegerung ca. 5 Sekunden. Das 60-Sekunden-Fenster startet.
- Fotoaufnahme und Upload funktionieren.
- A's 60-Sekunden-Turn konnte bis zum Ablauf beobachtet werden; der anschliessende vollstaendige Server-Handoff und erneute Re-Join stehen noch aus.
- Foto-Views und Votes funktionieren. Erneutes Oeffnen erhoeht den View-Zaehler nicht; erneuter Vote wird als "bereits gevotet" abgewiesen.
- Die Anmeldung bleibt nach App-Neustart bestehen.
- Offline-/Market-Pruefung: Nutzer-Rueckmeldung "sieht soweit gut aus"; Einzelergebnisse wurden nicht weiter notiert.

**Cleanup (05.10.2026):** `device-test-cleanup.mjs` erfolgreich ausgefuehrt. Testdaten fuer beide Konten geloescht, E2E-Fenster geschlossen und beide Auth-Konten entfernt. Keine Testpasswoerter oder Secrets dokumentieren.

**Beobachtungen fuer spaetere Produktarbeit:**
- Passwortfeld braucht Anzeigen/Verbergen.
- Nach dem Login Identitaet anzeigen (mindestens E-Mail, spaeter ggf. Benutzername/`@handle`).
- Die Wiederholen-Funktion fuer denselben 60-Sekunden-Turn entfernen: pro Turn ein Aufnahmeversuch. Business-Konten duerfen spaeter erneut beitreten, muessen dabei aber hinten anstehen; Queue-Vorrang ist ein separater Kauf und im aktuellen Test deaktiviert.
- Schreibweise/Copy pruefen: beobachtet wurde "der naechste tur startet jetzt".
- Push-Verzoegerung von ca. 5 Sekunden weiter beobachten; Dispatcher laeuft im 10-Sekunden-Takt.

## Checkpoint: Push-Infrastruktur vor echtem Geraetetest geprueft - 05.10.2026

**Damals geplanter Schritt (im aktuellen Checkpoint oben abgeschlossen): Push auf einem echten Android-Geraet testen (ein Geraet, Konten A und B):**

**Befund Push (05.10.2026):**
- Supabase-Push-Infrastruktur ist bereits eingerichtet: Dispatcher deployed, Cron laeuft alle 10 Sekunden, Konfigurationscheck gruen. Expo hat Push-Anfragen zuvor angenommen.
- Die aktuelle Bestandspruefung zeigte 12 offene Push-Eintraege ohne registrierten Token und 107 alte, nach fehlgeschlagenen Versuchen ausgeschoepfte Eintraege. Diese alten Eintraege wurden bewusst nicht veraendert.
- `EXPO_ACCESS_TOKEN` ist fuer den bestehenden Dispatcher optional; kein Secret allein aufgrund dieses Befunds nachtragen.
- Die App registriert Expo-Push-Tokens nur auf physischen Geraeten (`Device.isDevice`). Der Android-Emulator ist mit dem aktuellen Code kein Push-Empfaenger. Die Registrierung erfolgt beim Queue-Beitritt ueber `register_push_token`.
- Push ist best effort und darf den Queue-/Turn-Kernflow nicht blockieren. Der aktuelle Befund ist keine Bestaetigung einer frischen Ende-zu-Ende-Zustellung.

**Naechster Schritt: Push auf einem echten Android-Geraet testen (ein Geraet, Konten A und B):**
1. Aktuelle Preview-APK vom 29.09.2026 installieren/verwenden; Android-Benachrichtigungen fuer `one shot.` erlauben.
2. Im Projektordner `one-app` `node scripts/device-test-setup.mjs` ausfuehren. Benoetigt `SUPABASE_SERVICE_ROLE_KEY` nur lokal im Terminal; das E2E-Fenster gilt 120 Minuten. Testkonto-Passwoerter nicht in Chat oder Git schreiben.
3. Konto A anmelden und Queue beitreten. Damit wird der Token des echten Geraets fuer A registriert und A wird aktiv.
4. Waehrend A aktiv ist, zu Konto B wechseln, anmelden und ebenfalls der Queue beitreten. Damit wird derselbe Geraete-Token auch fuer B registriert; B wartet hinter A.
5. In Supabase Table Editor `push_tokens` verifizieren, dass fuer beide Testkonten ein Token vorhanden ist. Keine Tokenwerte in Doku/Chat uebernehmen.
6. Zurueck zu A wechseln und den aktiven Turn durch Foto-Upload/Veroeffentlichung beenden. B sollte aktiviert werden und eine Push-Mitteilung am selben physischen Geraet ausloesen. Benachrichtigung im Vordergrund und in der Android-Mitteilungsleiste pruefen.
7. Ergebnis, Uhrzeit und Konto-Reihenfolge notieren. Falls keine Mitteilung kommt: pruefen, ob B einen Token hat, Android-Benachrichtigungen erlaubt sind und der Dispatcher Fehler meldet. Queue-/Turn-Flow muss trotzdem weiterlaufen. Alte ausgeschoepfte Outbox-Eintraege nicht als Ergebnis dieses frischen Tests werten und nicht loeschen.
8. Danach restliche Geraete-Checkliste in `P5-GERAETETEST.md` abarbeiten und mit `npm run device-test:cleanup` aufraeumen, bevor das 120-Minuten-Fenster ablaeuft.

**Dokumentationshinweis:** Abschnitt 9 in `P5-GERAETETEST.md` wurde auf diesen Befund aktualisiert. Fruehere Hinweise, dass die Vault-Konfiguration fehle oder der Emulator als zweites Push-Geraet tauge, sind ueberholt.

## Checkpoint: Moderation deployed + aktiviert, neue Preview-APK fertig (SHA256 2AACEEEE...) - 29.09.2026

Fertig:
- **Supabase-CLI-Login** auf diesem Rechner: `npx supabase login --agent no` (ohne `--agent no` erkennt die CLI das Agent-Terminal und bricht mit "NonInteractiveError" ab). Verifizierungscode gibt der Nutzer selbst im Terminal ein.
- **Migration** `20260928000000_one_shot_moderation.sql` via `npx supabase db push --project-ref evtqswcjkpleoianiztd --skip-vault` angewendet (Dry-Run vorher: nur diese Migration offen). Keine SQL-Fehler.
- **Edge Functions** `one-shot-scan` + `one-shot-e2e` via `npx supabase functions deploy ... --use-api` deployed (kein Docker noetig).
- **E2E-Secret** neu erzeugt und per temporaerer Datei (`supabase secrets set --env-file`) gesetzt; lokal in `.env`. Wert nie angezeigt.
- **`.env`-Stolperstein:** Das Operator-Passwort enthaelt `#`; unquoted schneidet `process.loadEnvFile` ab dem `#` ab (Kommentar) → "Invalid login credentials". Fix: Wert in einfache Anfuehrungszeichen setzen.
- **Cloud-E2E (29.09.2026):** `npm run e2e:cloud` OK nach ~15 s — alle Engagement-, Market-, Pricing-, Konkurrenz- und **28 Moderations-Checks** gruen; Inventory-Proof bestanden (Queue/Storage 0 → 0, 0 Fixture-Konten).

**Nicht veraendert (bewusst):** Payment-Gate deaktiviert, Launch-Gate 01.01.2027 00:01 Europe/Zurich. `moderation_scan_mode = 'enforce'`.

**Aktivierung (29.09.2026, gleicher Tag):**
- **Sightengine** Free Tier angelegt; `SIGHTENGINE_API_USER`/`SIGHTENGINE_API_SECRET` aus `.env` (quoted) per temporaerer Datei als Function-Secrets gesetzt, Werte nie angezeigt. Echter Scan mit einem Foto noch nicht getestet (erster Upload auf dem Geraet). Free Tier zaehlt vermutlich pro Modell (~6 Einheiten pro Foto); bei erschoepftem Kontingent greift fail-open (Pruefliste).
- **Erster Moderator** (Betreiber) im Dashboard angelegt und in `one_shot_moderators` eingetragen. `admin/moderation.html` via `npm run admin` → Login erfolgreich, Pruefliste leer (erwartet nach E2E-Cleanup).
- **Neue Preview-APK** (Melden/Blockieren/Einspruch/Scan) per `eas build -p android --profile preview --no-wait` gestartet: Build `b605822c-b45c-445d-849e-bbc51f2c38f1` (https://expo.dev/accounts/enaff/projects/one-app/builds/b605822c-b45c-445d-849e-bbc51f2c38f1), **FINISHED** (Queue ~58 min, Build ~8 min). APK `one-app-preview-20260929.apk`, 118.556.982 Bytes, **SHA256 `2AACEEEE363C50ACCE60D67AEBE8E29EEFF0EAB5E4883998DF318BAAE5499155`**, lokal unter `one-app/apk/` (gitignored). Download direkt aufs Handy: https://expo.dev/artifacts/eas/3JrAuRj6XSuoyi312xloeKJxZ7V1vPCdMqbfDZiCboA.apk

**HIER WEITERMACHEN (naechste Sitzung):**
1. APK installieren (gleiche Expo-Signatur wie 24.09.-APK → direkt ueber die bestehende App, keine Deinstallation noetig).
2. Testkonten + E2E-Fenster oeffnen: `node scripts/device-test-setup.mjs` (braucht `SUPABASE_SERVICE_ROLE_KEY` im Terminal).
3. P5-Geraetetest (9 Sektionen, `P5-GERAETETEST.md`) ohne PC/Metro, zusaetzlich: Foto melden, Person blockieren, erster echter Sightengine-Scan beim Upload, Entscheidung in `admin/moderation.html` (`npm run admin`), Einspruch in der App.
4. Danach `npm run device-test:cleanup`, Doku, `npm run test:all`, Commit + Push.
5. Offen (rechtlich): Nutzungsbedingungen, oeffentliche Meldeadresse, Behoerden-Meldeweg, DPA mit Sightengine.

**Frueherer Plan (Stand vor Build-Ende):**
1. APK aus Build `b605822c` installieren (gleiche Expo-Signatur, direkt ueber die bestehende App), SHA256 dokumentieren.
2. P5-Geraetetest (9 Sektionen, `P5-GERAETETEST.md`) inkl. neuer Punkte: Foto melden, Person blockieren, erster echter Sightengine-Scan, Moderator-Entscheidung in `admin/moderation.html`, Einspruch in der App.
3. Offen (rechtlich): Nutzungsbedingungen, oeffentliche Meldeadresse, Behoerden-Meldeweg, DPA mit Sightengine.

**Frueherer Plan (erledigt):**
1. Sightengine-Konto anlegen, Secrets `SIGHTENGINE_API_USER` / `SIGHTENGINE_API_SECRET` setzen (wie oben per `--env-file`, nie in Chat/Git).
2. Ersten Moderator eintragen (SQL-Editor): `insert into public.one_shot_moderators(user_id, role, note) values ('<AUTH_USER_UUID>', 'owner', 'Betreiber');` und `admin/moderation.html` testen (`npm run admin`).
3. P5-Geraetetest mit der EAS-APK (neuer Build noetig, damit Melden/Blockieren/Einspruch in der App sind).
4. Offen (rechtlich): Nutzungsbedingungen, oeffentliche Meldeadresse, Behoerden-Meldeweg, DPA mit Sightengine.

## Checkpoint: Sitzungsstopp - Moderations-Deploy vorbereitet, wartet auf Supabase-CLI-Login - 28.09.2026 (erledigt 29.09.2026)

**Stand:** Moderation ist gebaut, getestet und gepusht (Commit `55e0250`). Deploy wurde freigegeben, aber pausiert: Die Supabase-CLI ist auf diesem Rechner nicht angemeldet, und `supabase login` laesst sich nicht aus dem Agent-Terminal starten ("NonInteractiveError"). Nichts wurde in der Cloud veraendert.

**HIER WEITERMACHEN (in dieser Reihenfolge):**
1. Nutzer meldet die CLI selbst in einem VS-Code-Terminal an:
   ```powershell
   $env:Path = "$env:LOCALAPPDATA\nodejs\node-v24.19.0-win-x64;" + $env:Path
   cd "C:\Users\default.admin\Github Copilot Projekte\ONE-APP-Projekt\one-app"
   npx supabase login
   ```
   (Alternative: Access Token im Dashboard unter Account > Access Tokens erzeugen und als `$env:SUPABASE_ACCESS_TOKEN` im Terminal setzen, nie in Chat/Git.)
2. `npx supabase db push --project-ref evtqswcjkpleoianiztd` (Migration `20260928000000_one_shot_moderation.sql`; semantische SQL-Fehler zeigt erst die Cloud).
3. `npx supabase functions deploy one-shot-scan --project-ref evtqswcjkpleoianiztd` und `npx supabase functions deploy one-shot-e2e --project-ref evtqswcjkpleoianiztd`.
4. Cloud-Testlauf: `npm run e2e:cloud` (braucht `ONE_APP_CLOUD_TEST_PROJECT`, `ONE_APP_E2E_SECRET`, `ONE_APP_E2E_OPERATOR_EMAIL`, `ONE_APP_E2E_OPERATOR_PASSWORD` aus `.env` oder Terminal) → inkl. 28 Moderations-Checks.
5. Danach: Sightengine-Konto + Secrets, ersten Moderator eintragen, P5-Geraetetest (siehe Checkpoints unten).

**Umgebung:** Node liegt unter `%LOCALAPPDATA%\nodejs\node-v24.19.0-win-x64`; im Agent-Terminal `npm.cmd`/`npx.cmd` verwenden.

## Checkpoint: Moderation gebaut (P6) - Code + Tests fertig, noch nicht deployed - 28.09.2026

**Ziel des Arbeitspakets:** Moderation nach App-Store-Pflichten (Apple 1.2 / Google Play UGC) und DSA-Standard (Meldeverfahren, Begruendung, Einspruch), bevor die App oeffentlich wird. Nutzerentscheide 28.09.2026: Schwelle 3 Meldungen, "Gefaehrdung Minderjaehriger" sofort; zuerst prueft der Betreiber, spaeter ein Team; automatischer Scan gleich mit (Sightengine); bei Scan-Ausfall veroeffentlichen und zur Pruefung markieren; alles bauen.

Fertig:
- **Migration** `one-app/supabase/migrations/20260928000000_one_shot_moderation.sql` (additiv, fail-closed):
  - Neue Tabellen: `one_shot_moderators` (owner/moderator), `one_shot_reports` (1 Meldung pro Konto und Foto), `one_shot_blocks`, `one_shot_suspensions`, `one_shot_appeals`, `one_shot_photo_scans`, `one_shot_moderation_log` (Audit ohne FKs). RLS an, keine Client-Rechte.
  - `one_shot_photos`: `moderation_status` (visible/hidden/removed), Grund, Notiz, `needs_review`, Review-Felder.
  - Settings: `moderation_report_threshold` (3), `moderation_minor_threshold` (1), `moderation_scan_mode` ('enforce'/'off').
  - **Melden** `report_one_shot_photo`: 9 Gruende, Rate Limit 20/h und 60/24h, kein Eigen-Melden. Auto-Ausblenden ab 3 verschiedenen Meldern bzw. 1 Meldung "minor_safety"; nach einer Freigabe zaehlen nur neue Meldungen.
  - **Sichtbarkeit:** Latest, Galerie, Top 100, Details und Bild-Signierung filtern ausgeblendete/entfernte Fotos und blockierte Autoren. Eigentuemer sieht Status, Grund und Einspruchsstatus unter Mein Shot; entfernte Bilder werden auch ihm nicht mehr signiert. Moderatoren duerfen alles signieren (Beweissicherung).
  - **Sperre:** zentral in `one_shot_private.actor()` → Beitritt, Votes, Meldungen, Handel gesperrt. `one_shot_state` liefert `suspended` + `suspension` fuer die App. Laufende Eintraege/Inserate werden beendet; ein unterbrochener aktiver Slot verbraucht den Shot nicht.
  - **Einspruch** fuer Foto und Sperre (ohne `actor()`, damit Gesperrte widersprechen koennen). Gibt es mehr als einen Moderator, muss ein anderer als der urspruengliche Entscheider entscheiden.
  - **Scan:** `one_shot_scan_target` + `record_one_shot_scan` (nur service_role). "blocked" beendet den Turn sofort (Shot nicht verbraucht), Upload bleibt als Beweis und erscheint in der Pruefliste. `publish_one_shot` setzt `needs_review`, wenn kein bestandener Scan vorliegt (fail-open).
  - Moderatoren-RPCs: `one_shot_moderation_queue`, `moderate_one_shot_photo` (restore/remove), `review_one_shot_blocked_upload`, `suspend_one_shot_author`, `lift_one_shot_suspension`, `decide_one_shot_appeal`. Push an den Betroffenen bei jeder Entscheidung (Begruendung).
  - `e2e_cleanup` raeumt alle neuen Tabellen mit auf.
- **Edge Function** `supabase/functions/one-shot-scan` (Sightengine: nudity-2.1, violence, gore-2.0, offensive-2.0, self-harm, face-age). Nur das Bild geht an den Anbieter. Blockiert nur klare Faelle, Grenzfaelle → Pruefliste. Ohne Secrets/bei Fehler → "unavailable" und Pruefliste.
- **App:** Detailansicht mit "Foto melden" (Grundauswahl, optionale Details, Notruf-Hinweis) und "Person blockieren"; Mein Shot zeigt Moderationsstatus + Einspruch; Profil zeigt Sperre + Einspruch und blockierte Personen (anonym, aufhebbar). Upload-Ablauf scannt nach dem Upload (Timeout an die Restzeit gekoppelt), blockiert → Hinweis, sonst Veroeffentlichung. i18n EN/DE.
- **Moderations-Oberflaeche** `admin/moderation.html` (App-Look, CSP, alle Nutzertexte nur via `textContent`): Pruefliste mit Bild, Meldungen, Scan-Werten, Einspruch; Freigeben/Entfernen/Sperren; blockierte Uploads; Sperr-Einsprueche; aktive Sperren.
- **Cloud-E2E** `one-shot-e2e` um 28 Moderations-Checks erweitert (Melden, Schwelle, Minderjaehrigen-Sofortsperre, Freigabe, Blockieren, Entfernen, Sperre + Einspruch mit zweitem Moderator, Scan blockiert, unscanned → Pruefliste); Runner `scripts/e2e-cloud.mjs` prueft alle 28.
- **Tests:** `npm run test:all` = **94 Unit + 9 DB-Vertraege (1 skipped) + Typecheck gruen**. Neu: `tests/oneShotScan.test.ts`, Moderations-Vertrag in `tests/databaseContracts.test.ts`. SQL- und PL/pgSQL-Syntax aller neuen Funktionen lokal mit libpg-query geprueft; Edge Functions gegen supabase-js-Typen typgeprueft.

**Nicht veraendert (bewusst):** Payment-Gate deaktiviert, Launch-Gate 01.01.2027 00:01 Europe/Zurich, Queue-/Market-Regeln.

**NAECHSTER SCHRITT (nach Freigabe, Cloud):**
1. `supabase db push --project-ref evtqswcjkpleoianiztd` (Migration 20260928000000). Semantische SQL-Fehler zeigt erst die Cloud.
2. `supabase functions deploy one-shot-scan one-shot-e2e --project-ref evtqswcjkpleoianiztd`.
3. Sightengine-Konto anlegen, dann `supabase secrets set SIGHTENGINE_API_USER=... SIGHTENGINE_API_SECRET=...` (nur im Terminal eingeben, nie in Chat/Git). Bis dahin landet jedes Foto in der Pruefliste.
4. Ersten Moderator eintragen (SQL-Editor): `insert into public.one_shot_moderators(user_id, role, note) values ('<AUTH_USER_UUID>', 'owner', 'Betreiber');`
5. `npm run e2e:cloud` (inkl. 28 Moderations-Checks) und `npm run test:all`.
6. Offen (rechtlich): Nutzungsbedingungen, oeffentliche Meldeadresse, Behoerden-Meldeweg, DPA mit Sightengine.

## Checkpoint: EAS-Preview-Build erfolgreich - eigenstaendige APK installiert (P5) - 24.09.2026

**Ziel des Arbeitspakets:** Eigenstaendige APK mit eingebettetem JS-Bundle per EAS-Preview-Build (Variante 2, Entscheidung 23.09.2026) bauen und auf dem Geraet installieren — App muss OHNE PC/Metro laufen.

Fertig:
- **EAS-Login:** `eas login` (Browser-Auth, Account `enaff`).
- **EAS-Preview-Build:** `eas build -p android --profile preview --non-interactive` — Cloud-Build, ~8 min (Queue 5,7 min + Build 7,6 min). Build-URL: https://expo.dev/accounts/enaff/projects/one-app/builds/c0bb7166-3cac-4182-9f35-07b36736255c
- **APK:** `one-app-preview-20260924.apk`, 118.539.606 Bytes (~113 MB), **SHA256 `02F29F9593C9CFEC2A333F876DAAC30F6FFB863ABDEB4E32075287479FD489CA`**. Lokal abgelegt unter `one-app/apk/` (gitignored). Integritaet lokal verifiziert: valide ZIP (1379 Eintraege), `index.android.bundle` (3,4 MB) eingebettet → eigenstaendig, kein Metro/PC noetig.
- **Installation auf SM_S921B:** direkt vom EAS-Link im Handy-Browser (kein Kabel). Erster Versuch fehlgeschlagen ("App kann nicht installiert werden") — Ursache: Signatur-Konflikt (EAS-APK mit Expo-Server-Keystore signiert, alte Debug-App mit lokaler `debug.keystore`). Fix: alte Debug-App deinstallieren, dann Installation erfolgreich. **Konsequenz:** Ab jetzt ist auf dem Geraet die EAS-signierte Version installiert; spaetere lokale Debug-Builds brauchen vorher ein `adb uninstall com.enaff.oneapp` (oder umgekehrt).
- **Doku:** `TODO.md` P5-Status aktualisiert; `.gitignore` um `/apk/` ergaenzt.

**Nicht veraendert (bewusst):** Payment-Gate deaktiviert (simuliert), Launch-Gate 01.01.2027 00:01 Europe/Zurich, E2E-Fenster laeuft automatisch ab.

**NAECHSTER SCHRITT:**
1. App OHNE PC/Metro starten und die 9-Sektionen-Checkliste aus `P5-GERAETETEST.md` abarbeiten.
2. Danach `npm run device-test:cleanup` (E2E-Fenster laeuft 120 min ab!), Doku, `npm run test:all`, Commit + Push.
3. Offen: Zwei-Geraete-Ablauf, Timeout, Storage-HTTP-E2E, nummerierte APK + Hash auf zwei Geraetegroessen.

## Checkpoint: Sitzungsstopp - eigenstaendige Release-APK noetig (Debug-APK braucht Metro) - 23.09.2026

**Ausloeser:** Nutzer-Rueckmeldung: "App funktioniert ohne Verbindung nicht. Ich benoetige eine APK-Datei." Die bisherige `app-debug.apk` ist ein **Dev-Client**: Er laedt den JS-Bundle zur Laufzeit von Metro (PC) und braucht dafuer USB + `adb reverse tcp:8081`. Ohne PC/Metro startet die App nicht — das ist beabsichtigtes Verhalten eines Dev-Client, kein Bug.

**Befund:**
- Debug-APK (`app-debug.apk`, 82.6 MB, SHA256 `363F3531FD65C20C0F8D43ECD827E7A36C410D79A294C1AF504A0869A3DFB1CF`) ist nur mit laufendem Metro + USB-Tunnel nutzbar.
- Fuer einen Test OHNE PC wird eine **eigenstaendige APK mit eingebettetem JS-Bundle** gebraucht (Release-Build; `bundleCommand = "export:embed"` in `android/app/build.gradle` bettet den Bundle ein).
- Release-Build in `android/app/build.gradle` nutzt die **gleiche Signatur** wie Debug (`signingConfigs.debug` mit `debug.keystore`) → die Release-APK kann direkt ueber die installierte Debug-App installiert werden (kein `adb uninstall` noetig).

**Abbruch:** Der Release-Build (`npx expo run:android --variant release` von `C:\o` mit JDK 17) wurde am 23.09.2026 gestartet und vom Nutzer gestoppt ("stopp, alles sauber ablegen"). Kein Code geaendert, Arbeitsbaum war sauber.

**NAECHSTER SCHRITT (Wiederaufnahme, Entscheidung 23.09.2026: EAS-Preview-Build, Ausfuehrung 24.09.2026):**
1. EAS-Preview-Build (Remote, Cloud): `eas build -p android --profile preview` — liefert eine eigenstaendige APK mit eingebettetem JS-Bundle (kein Metro/PC noetig). Braucht EAS-Login (`eas login`); Build-URL/QR-Code aus der EAS-Ausgabe dokumentieren.
2. APK vom EAS-Download-Link holen, auf dem Geraet installieren, SHA256 dokumentieren.
3. App OHNE PC/Metro starten und die 9-Sektionen-Checkliste aus `P5-GERAETETEST.md` abarbeiten.
4. Danach `npm run device-test:cleanup` (E2E-Fenster laeuft 120 min ab!), Doku, `npm run test:all`, Commit + Push.
- Fallback (nur wenn EAS nicht erreichbar): lokaler Release-Build `$env:Path = "$env:Path;$env:LOCALAPPDATA\nodejs"; $env:JAVA_HOME = "$env:LOCALAPPDATA\jdk17\jdk-17.0.20.1+1"; $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"; Set-Location "C:\o"; npx expo run:android --variant release` (Junction `C:\o` muss neu angelegt werden, existiert nicht mehr) → `android/app/build/outputs/apk/release/app-release.apk`.

**Nicht veraendert (bewusst):** Payment-Gate deaktiviert (simuliert), Launch-Gate 01.01.2027 00:01 Europe/Zurich, E2E-Fenster laeuft automatisch ab.

## Checkpoint: P5 nativer Android-Geraetetest - Build-Umgebung steht, App laeuft auf echtem Geraet - 23.09.2026

**Ziel des Arbeitspakets:** ONE SHOT Dev-Client auf einem echten Android-Geraet (SM_S921B) bauen, installieren und den Kernflow testbar machen.

Fertig:
- **Build-Umgebung (4 Fehler geloesst):**
  1. `JAVA_HOME`/`ANDROID_HOME` fehlten im PATH → setzen.
  2. Android-Studio-JBR ist OpenJDK 25 → JEP-491-Warnung, die AGP als CMake-Fehler wertet (`IllegalStateException` bei `configureCMakeDebug`). Fix: Temurin JDK 17 lokal installiert (`%LOCALAPPDATA%\jdk17\jdk-17.0.20.1+1`, ZIP, ohne Admin). `--enable-native-access=ALL-UNNAMED` in den Daemon-jvmargs half NICHT (Warnung kommt aus forked Worker-Prozess) — Flag wieder rueckgaengig gemacht.
  3. Windows-260-Zeichen-Pfadlimit brach Ninja ab (`Filename longer than 260 characters`). Fix: Junction `C:\o` → Projekt, Build von dort (spart 59 Zeichen).
  4. `INSTALL_FAILED_UPDATE_INCOMPATIBLE` (alte App-Version mit anderer Signatur auf dem Geraet). Fix: `adb uninstall com.enaff.oneapp` + Neuinstallation.
- **Metro-Netzwerk:** Uni-Netz blockiert Gerat→PC (Ping 100% Loss) → App haengte im Dev-Launcher. Fix: `adb reverse tcp:8081 tcp:8081` (USB-Tunnel) + Deep Link mit `localhost:8081`. Bundle laedt (2813 Module, 34 s), MainActivity aktiv, keine JS-Fehler im Logcat.
- **Setup-Skript idempotent gefixt** (`scripts/device-test-setup.mjs`): Regex `/already registered/` passte nicht auf Supabases Meldung "has already been registered" → bestehende Konten wurden als Fehler gewertet. Jetzt `/already (been )?registered/`.
- **Geratetest-Setup ausgefuehrt:** 2 Business-Konten (`device-test-a/b@one-app.local`) + 120-Min-E2E-Fenster aktiv.
- **APK:** `app-debug.apk` 82.6 MB, SHA256 `363F3531FD65C20C0F8D43ECD827E7A36C410D79A294C1AF504A0869A3DFB1CF` (23.09.2026, Debug-Build; nummerierte Release-APK bleibt ein P5-Punkt).
- **Doku:** `P5-GERAETETEST.md` um Build-Umgebung (JDK 17, ANDROID_HOME, Junction `C:\o`, `adb reverse`, Signatur-Fix) ergaenzt; `TODO.md` P5-Status aktualisiert.
- **Sicherheit:** Service-Role-Key nach Sichtbarkeit im Terminal-Log rotiert (23.09.2026).

**Nicht veraendert (bewusst):** Payment-Gate deaktiviert (simuliert), Launch-Gate 01.01.2027 00:01 Europe/Zurich, E2E-Fenster laeuft automatisch ab.

**Offen:** Test-Checkliste (9 Sektionen) auf dem Geraet abarbeiten, Cleanup, Zwei-Geraete-Ablauf, Timeout, Storage-HTTP-E2E, nummerierte APK + Hash auf zwei Geraetegroessen.

## Checkpoint: E2E um Market-Konkurrenzfaelle (P4) erweitert + Cloud-Lauf gruen - 23.09.2026

**Ziel des Arbeitspakets:** Die letzten offenen P4-Punkte (Konkurrenzfaelle: zwei Kaeufer fuer dasselbe Inserat, Positionsaenderung waehrend Bestaetigung, Wiederholung nach Netzabbruch, idempotentes Settlement) als Teil der Cloud-E2E automatisieren.

Fertig:
- **E2E-Function** (`supabase/functions/one-shot-e2e/index.ts`): 7 weitere private Fixtures (p14..p20, alle wartende Positionen > 10, jeder Kaeufer hinter dem Verkaeufer) + neuer Konkurrenz-Block mit 4 Szenarien / 9 Verifikationen:
  - **Race (zwei Kaeufer, ein Inserat):** p15 und p16 kaufen parallel via `Promise.allSettled` dasselbe Listing von p14 → genau 1 Gewinner, Verlierer blockiert, Listing `sold`, genau 1 Authorization. Serialisierung: Advisory Lock `71024,1` (in `one_shot_private.actor()` UND `swap_positions`) + `for update`-Row-Locks auf Listing/Seller/Buyer.
  - **Stale Settlement (Positionsaenderung waehrend Bestaetigung):** manuell via service_role eine Authorization mit falschem `seller_ticket` (simuliert: Verkaeufer ist nach der Verifizierung nachgerueckt) → `swap_positions`-Re-Validierung (`seller.ticket <> trade.seller_ticket`) blockiert mit "changed; settlement must not proceed", Listing bleibt `open`, keine Positionsaeenderung.
  - **Retry nach Netzabbruch:** p20 kauft p19s Listing erfolgreich; zweiter Versuch auf dasselbe (jetzt `sold`) Listing wird blockiert ("no longer available"), genau 1 Authorization-Row (kein Double-Settlement).
  - **Idempotentes Settlement:** erneutes `e2e_fulfill_one_shot_trade` auf die erfuellte Authorization ist ein No-Op (`fulfilled_at`-Guard in `swap_positions`), Zeitstempel unveraendert.
  - Return-Objekt erweitert um `market.concurrency` (9 Boolesche).
- **Runner** (`scripts/e2e-cloud.mjs`): 9 neue fail-closed-Konkurrenz-Verifikationen.
- **Tests:** `npm run test:all` = **63 Unit + 8 DB-Vertraege + typecheck gruen**.
- **Deploy:** `one-shot-e2e` via `supabase functions deploy --project-ref evtqswcjkpleoianiztd`.
- **Cloud-E2E (23.09.2026):** `npm run e2e:cloud` erfolgreich — alle 9 Konkurrenz-Checks + 13 Vote/View-Checks + Pricing-Checks + Inventory-Proof bestanden.

**Nicht veraendert (bewusst):** Payment-Gate bleibt deaktiviert (simuliert, kein Echtgeld). Die Stale-Settlement-Simulation erzeugt die Authorization manuell via service_role (nur waehrend des E2E-Fensters moeglich), weil ein echter "Positionsrutsch" zwischen Verifizierung und Settlement in der simulierten Pfade nicht ohne Race-Waiting reproduzierbar ist — die geprüfte Guard-Logik (`swap_positions`-Re-Validierung) ist identisch zum Produktionspfad.

## Checkpoint: E2E um Vote/View-Checks (P3) erweitert + Cloud-Lauf gruen - 23.09.2026

**Ziel des Arbeitspakets:** Prioritaet 3 (Votes und Views mit echten Konten testen) als Teil der Cloud-E2E automatisieren — die Edge Function `one-shot-e2e` prueft jetzt die komplette Vote/View-Semantik mit den 13 Fixture-Konten gegen die Cloud.

Fertig:
- **E2E-Function** (`supabase/functions/one-shot-e2e/index.ts`): neuer Engagement-Block (13 Verifikationen) auf Basis der beiden veroeffentlichten Fotos (photo1 = p1, photo2 = p2):
  - Gallery-Load zaehlt keinen View (Client-Semantik: nur Detail-oeffnung feuert `engage_one_shot_photo('view')`).
  - Detail-oeffnung = genau 1 View; Wiederholung idempotent; Eigen-View ohne Zaehlerwirkung.
  - Vote genau 1x; Wiederholung idempotent; Eigen-Vote blockiert ("own photo"); Anonym blockiert (GRANT-Ebene oder `actor()`-Meldung).
  - Top 100 nur nach Votes: photo2 erhaelt 8 Views (0 Votes) von p4..p11 und rangiert unter photo1 (1 Vote).
  - 24h-Expiry via Backdate-Simulation (`visible_until` in die Vergangenheit, service_role): kein neuer View/Vote mehr, aus Gallery weg, in My Shot sichtbar.
  - Zaehler ohne App-Neustart aktuell; zwei parallele Votes (p4, p5) werden beide genau einmal gezahlt (kein Lost Update).
  - Return-Objekt erweitert um `engagement` (13 Boolesche + photo1Votes/photo1Views/photo2Views).
- **Runner** (`scripts/e2e-cloud.mjs`): 13 neue Engagement-Verifikationen (fail-closed, jeder Check muss `true` sein).
- **Tests:** `npm run test:all` = **63 Unit + 8 DB-Vertraege + typecheck gruen**.
- **Deploy:** `one-shot-e2e` via `supabase functions deploy --project-ref evtqswcjkpleoianiztd`.
- **Cloud-E2E (23.09.2026):** `npm run e2e:cloud` erfolgreich — alle 13 Vote/View-Checks + Pricing-Checks + Inventory-Proof bestanden.

**Nicht veraendert (bewusst):** Payment-Gate bleibt deaktiviert (simuliert, kein Echtgeld). 24h-Expiry wird per Backdate simuliert (kein echtes Warten); der nativ-geraetebezogene Teil von P3 (zwei echte Geraete, App-Neustart) bleibt Teil von P5.

## Checkpoint: E2E um Pricing-Logik erweitert + Cloud-Lauf gruen - 23.09.2026

**Ziel des Arbeitspakets:** Die Edge Function `one-shot-e2e` um die neue Pricing-Logik erweitern (genehmigter Plan, Schritt 5 vom 22.09.) und den Cloud-E2E erfolgreich durchlaufen lassen.

Fertig:
- **E2E-Function** (`supabase/functions/one-shot-e2e/index.ts`) um Pricing-E2E erweitert:
  - `one_shot_market_pricing()`-RPC-Check: `currency='CHF'`, `fee_percent=10`, `min_price=10`.
  - **Negativ-Check:** Interest-only-Listing (p12 listet ohne Preis) ist NICHT kaufbar (p13 → "no price"). Listing wird danach storniert.
  - **Positiv-Check:** p12 listet mit `p_price=100`, p13 kauft via `test_trade_one_shot_position` (statt manuellem Authorization-Insert + `e2e_fulfill_one_shot_trade`). Verifiziert: `fee=10.00`, `seller_net=90.00`, `currency='CHF'`, `simulated=true`, Settlement (`fulfilled_at` gesetzt).
  - `test_trade_enabled` wird im E2E-Fenster gesetzt (zusammen mit `e2e_enabled`) und in `finally` wieder auf `false` gestellt (fail-closed).
  - Return-Objekt erweitert um `market.pricing` (currency, feePercent, minPrice, price, fee, sellerNet, simulated) + `market.interestOnlyNotBuyable`.
- **Runner** (`scripts/e2e-cloud.mjs`): neue Verifikationen — `pricing.currency='CHF'`, `pricing.fee=10`, `pricing.sellerNet=90`, `pricing.simulated=true`, `interestOnlyNotBuyable=true`.
- **Tests:** `npm run test:all` = **63 Unit + 8 DB-Vertraege + typecheck gruen**.
- **Deploy:** `one-shot-e2e` via `supabase functions deploy --project-ref evtqswcjkpleoianiztd`.
- **Cloud-E2E (23.09.2026):** `npm run e2e:cloud` erfolgreich — alle Pricing-Checks bestanden, Inventory-Proof bestanden (Queue/Storage vor = nach, 0 Fixture-Konten).

**Nicht veraendert (bewusst):** Payment-Gate bleibt deaktiviert (simuliert, kein Echtgeld). Ad-Slot-E2E-Check (Business-Fixture) bewusst uebersprungen: nach dem User-Trade sind alle sellbaren Positionen verbraucht (`sold_at`/`bought_at` gesetzt); die Fee-Mathematik ist in `test_trade_one_shot_position` und `buy_one_shot_ad_slot` identisch.

## Checkpoint: Serverseitige Preis- und Gebuehrenlogik im Market (simuliert) - 22.09.2026

**Ziel des Arbeitspakets:** Die im Kombi-Deck versprochene Preis-/Gebuehrenlogik serverseitig umsetzen (Nutzer setzt Preis selbst, Mindestpreis, 10% Gebuehr) — weiterhin **simuliert, ohne Echtgeld** (Payment-Gate bleibt deaktiviert).

Fertig:
- **Neue Migration** `one-app/supabase/migrations/20260922120000_one_shot_market_pricing.sql` (additiv, fail-closed):
  - `one_shot_settings`: `trade_fee_percent` (Default **10.00**, CHECK 0–50) + `trade_min_price` (Default **10.00 CHF**, CHECK >= 0) — nur Operator/service_role kann sie aendern.
  - `one_shot_listings.price` (nullable, CHECK >= 0): `null` = Interessens-Inserat (nicht kaufbar), Wert = preisgebundenes Inserat.
  - `one_shot_trade_authorizations`: `price`, `fee`, `seller_net` (Audit-Spalten, CHECK >= 0).
  - `list_one_shot_position(p_price numeric default null)`: Preisvalidierung gegen Mindestpreis (22023), idempotent, alle bestehenden Guardrails (Top-10, 1x Verkauf, Kauf-Sperre, Firmen) erhalten.
  - `one_shot_market()` / `one_shot_ad_market()`: geben jetzt `price` aus.
  - `test_trade_one_shot_position()` + `buy_one_shot_ad_slot()`: verlangen ein **preisgebundenes** Inserat, berechnen die simulierte Gebuehr (`fee = round(price * fee_percent/100, 2)`, `seller_net = price - fee`), speichern sie in der Authorization und geben sie im Ergebnis zurueck (`currency`, `price`, `fee`, `seller_net`).
  - Neuer Read-only-RPC `one_shot_market_pricing()` (anon + authenticated): `{ currency: 'CHF', fee_percent, min_price }` fuer die UI.
  - **Payment-Gate bleibt deaktiviert** (CHECK `enabled = false`), `fulfill_one_shot_trade` bleibt fail-closed.
- **Client** (`src/lib/oneShot.ts`): `OneShotListing`/`OneShotAdListing` + `price`, `OneShotTradeResult` + `currency/price/fee/seller_net`, neuer Typ `OneShotMarketPricing`, `listOneShotPosition(price?)` (sendet `p_price`, Default `null`), `getOneShotMarketPricing()`.
- **UI** (`src/screens/OneShotScreen.tsx` + i18n EN/DE):
  - Market-Tab (Test-Trade aktiv): **Preis-Eingabefeld** (CHF, Komma/Punkt) mit Mindestpreis- und Gebuehren-Hinweis; Button erst bei gueltigem Preis aktiv.
  - Alle Inserate zeigen den **Preis** (Nutzer- und Ad-Market).
  - Kauf-Modals (Nutzer + Marke) zeigen **Preis, Plattformgebuehr und Netto fuer den Verkaeufer**.
  - Kauf-Buttons nur bei preisgebundenen Inseraten.
- **Tests:** `tests/databaseContracts.test.ts` (neue Migration in die Migrationsliste), `tests/oneShot.test.ts` (neuer Test "lists a priced position and reads server-side market pricing", Ad-Market-/Trade-Result-Mocks mit Preis-Feldern). `npm run test:all` = **63 Unit + 8 DB-Vertraege + Typecheck gruen**.
- **Doku:** `POSITIONSHANDEL.md` aktualisiert (Provisionshoehe 10% Default konfigurierbar 0–50%, Preis vom Verkaeufer ohne Obergrenze, Mindestpreis CHF 10, Abrechnung seller_net; Statusmatrix +1 Zeile).
- **Kombi-Deck** (`ONE-APP-ONE-SHOT-DECK.html/.pdf` + `canva-pitch/README.md`): Slide 08 auf die beschlossene Logik aktualisiert — **10%** pro Transaktion (statt 5–10%), **Mindestpreis CHF 10** in der "Preis vom Nutzer"-Karte, konkretes Beispiel **CHF 100 → 90/10**. PDF per Edge Headless neu exportiert und per Textextraktion verifiziert.

**Nicht veraendert (bewusst):** Launch-Gate 01.01.2027 00:01 Europe/Zurich, Payment-Gate deaktiviert (simulierter Test-Trade, kein Echtgeld), `ONE-APP-ONE-SHOT-PITCH.html/.pdf`.

**Cloud-Deploy (22.09.2026, nach Freigabe):** Beide Migrationen (`20260922000000_one_shot_ad_slots.sql` + `20260922120000_one_shot_market_pricing.sql`) erfolgreich via `supabase db push --project-ref evtqswcjkpleoianiztd` angewendet. Der erste Push-Versuch scheiterte an zwei SQL-Bugs, die nur die Cloud typgeprueft hat (PL/pgSQL-Koerper werden beim Erstellen nicht geprueft): (1) `make_interval(mins => bigint)` existiert nicht — `position`/`new_pos` sind bigint, Fix: explizite `::int`-Casts (6 Stellen pro Migration); (2) `jsonb_agg(row_data order by e.ticket)` referenzierte `e` ausserhalb des Subqueries, Fix: `order by ticket`. Fixes in Commit `8a33e81`. pgTAP-SQL-Tests lokal nicht ausfuehrbar (kein Docker); DB-Vertraege (Vitest) decken die Migrations-Texte ab.

## Checkpoint: Kombi-Deck (ganze App + Pitch) + alte Regional-Decks archiviert - 22.09.2026

**Ziel des Arbeitspakets:** Ein einziges Deck, das die **gesamte ONE SHOT App** erklaert und gleichzeitig als **Pitch** dient — mit **beiden Use-Cases** (normale Nutzer und Marken/Sponsoren) und dem **Geschaeftsmodell** (wie verdient die Plattform Geld, was ist der Cut). Dazu: veraltete PDF-/HTML-Dateien aus `canva-pitch/` in einen Archiv-Ordner verschieben.

Fertig:
- **Kombi-Deck neu:** `canva-pitch/ONE-APP-ONE-SHOT-DECK.html` (10 Slides, 16:9, gleicher Design-Look wie die anderen Decks: weiss, App-Blau `#246BFD`, DM Sans, Phone-Mockups). PDF exportiert: `ONE-APP-ONE-SHOT-DECK.pdf` (10 Seiten, 817 KB, Edge headless). Alle Slides im Browser verifiziert (1600x900), kein Overflow.
  - Slides: 01 Cover · 02 Die Idee (1 Foto, 60 Sekunden, 1x im Leben) · 03 So funktioniert's (4 Schritte) · 04 Galerie & Top 100 · 05 Market — zwei Use-Cases (Nutzer↔Nutzer, Marke→Nutzer) · 06 Fuer Marken (2/h, 24/Tag, 29 Abstand, FCFS) · 07 Schon gebaut (3 Screenshots) · 08 Das Geschaeftsmodell · 09 Der Start (01.01.2027, 00:01) · 10 Bereit? (Roadmap + Kontakt).
- **Geschaeftsmodell (Nutzer-Entscheidung, 22.09.2026):** Die Plattform nimmt **5–10% Gebuehr pro Transaktion** — sowohl bei **Nutzer↔Nutzer** (Position tauschen) als auch bei **Marke→Nutzer** (Marke kauft die Position eines Nutzers). Die **Marke zahlt den Nutzer direkt, nie die Plattform** (das ist auch der Anreiz fuer Nutzer: eine Marke mochte evtl. genau ihre Position). Der Gebuehrensatz ist bewusst als **anpassbarer Bereich (5–10%)** formuliert, da der realistische Wert noch offen ist. Beispiel auf Slide 08: Position fuer CHF 100 → Nutzer erhaelt CHF 90–95, ONE SHOT erhaelt CHF 5–10. **Keine erfundenen Reichweiten/Umsaetze** (README-Prinzip).
- **Ergaenzung 22.09.2026 (Nutzerfragen):** (1) **Nutzer setzt den Preis fuer seine Position selbst** — jetzt auf Slide 08 (dritte Karte "Preis vom Nutzer"). (2) **Mindestpreis: ja** (schuetzt den Wert, macht die Gebuehr sinnvoll), **harte Obergrenze: nein** (waere Upside-Kaputt; Markt reguliert sich selbst, optional weiche Warnung). Konkrete CHF-Werte bewusst offen (Produkt-Entscheidung, kein erfundener Wert). (3) **Beste Zeiten/Regionen:** keine Daten (pre-Launch, globale Queue) — bewusst keine erfundenen Zahlen; stattdessen wahrer logischer Punkt auf Slide 06: global = immer irgendwo Abend → Zielgruppe in der Prime Time; konkrete Aktivitaetsmessung ab Launch. Hinweis: Market ist aktuell simulierter Test-Trade OHNE Preis-Feld (Listing hat keinen Preis); Preisregeln/Mindestpreis/Provisionshoehe stehen in `POSITIONSHANDEL.md` als "offen" — technische Umsetzung der Gebuehr ist Folgearbeit.
- **Archiv:** `canva-pitch/archiv/` neu angelegt. Alte Regional-Decks per `git mv` verschoben (Historie erhalten): `ONE-APP-SPONSOR-MVP.html/.pdf`, `ONE-APP-SPONSOR-DECK.html/.pdf`, `ONE-APP-SPONSOR-DECK-FINAL.pdf`, `ONE-APP-SPONSOR-DECK-VOLLSTAENDIG.pdf`.
- **README.md** aktualisiert: Kombi-Deck als Haupt-Deck oben, beide alten Regional-Deck-Sektionen als "archiviert" markiert (Pfade auf `archiv/`), Canva-Anleitung referenziert jetzt das Kombi-Deck.

**Nicht veraendert (bewusst):** `ONE-APP-ONE-SHOT-PITCH.html/.pdf` (Pitch-Deck bleibt unveraendert), Launch-Gate 01.01.2027 00:01 Europe/Zurich, Payment-Gate bleibt deaktiviert (Interest-only + simulierter Test-Trade).

## Checkpoint: Sponsor-MVP-Deck mit Light-Mockups + Entscheidung neue Decks - 21.09.2026

**Ziel des Arbeitspakets:** Das Sponsor-MVP-Deck soll das aktuelle App-Design (hell) zeigen, nicht die alten dunklen Screenshots.

Fertig:
- **3 neue Light-Mockups** (`canva-pitch/mockups-light.html`, Masterdatei): Gesponserter Moment (Gold-Karte, Challenge, Belohnung, Queue-Position), Regionale Queue (Tabs + Moment-Karte), Sponsor Studio (Formular, 5 Tarifstufen, serverseitige Offerte). Per Playwright als PNG 390x844 exportiert: `assets/sponsor-moment.png`, `assets/sponsor-queue.png`, `assets/sponsor-studio-light.png`.
- **Deck-HTML aktualisiert:** Slide 01 (Cover: `sponsor-moment.png`, doppeltes Badge entfernt), Slide 04 (`sponsor-moment.png` + `sponsor-queue.png`), Slide 05 (`sponsor-studio-light.png` im Browser-Rahmen). Alle Slides im Browser verifiziert (1600x900), kein Overflow.
- **PDF neu exportiert:** `ONE-APP-SPONSOR-MVP.pdf` (8 Seiten, 953 KB, Edge headless).
- **README.md** aktualisiert (Asset-Liste + Mockup-Masterdatei).
- Committed `53f4e64` + gepusht (7 Dateien).

**Entscheidung (Nutzer, 21.09.2026):** Das Sponsor-MVP-Deck basiert auf dem alten regionalen Konzept (SPONSOR-MVP.md). Gesucht sind Decks fuer die **aktuelle ONE SHOT App** (weltweit, 1 Person, 60 Sekunden, Start 01.01.2027):
- **MVP-Deck** (neu) — zur aktuellen ONE SHOT App
- **Sponsor-Deck** (neu) — zur aktuellen ONE SHOT App
- **Pitch-Deck** — bleibt unveraendert (`ONE-APP-ONE-SHOT-PITCH.html/.pdf` ist bereits fuer die aktuelle App)

**Plan fuer morgen (in dieser Reihenfolge):**
1. MVP-Deck bauen: 8 Slides, 16:9, App-Look (weiss, #246BFD, DM Sans). Inhalt = aktuelle ONE SHOT App (globale Queue, 60 Sekunden, Galerie 24h, Top 100, Market/Test-Trade, Launch 01.01.2027 00:01). Screenshots: bestehende `assets/oneshot-*.png` (hell, aktuelles Design).
2. Sponsor-Deck bauen: 8 Slides, gleicher Look. Sponsoring-Konzept fuer die aktuelle ONE SHOT App (Konzept festlegen, z. B. Marken-Moment / gesponserter Slot in der globalen Queue — bewusst NICHT das alte regionale Konzept).
3. Beide Decks im Browser verifizieren (1600x900), PDFs exportieren (Edge headless, Temp-Pfad ohne Leerzeichen + Move-Item), `canva-pitch/README.md` aktualisieren, commit + push.

**Nicht veraendert (bewusst):** Launch-Gate 01.01.2027 00:01 Europe/Zurich, Payment-Gate bleibt deaktiviert (Interest-only + simulierter Test-Trade).

**Umgebung (neue Terminal-Sitzung):** Node v24.19.0 als ZIP unter `%LOCALAPPDATA%\nodejs\node-v24.19.0-win-x64\` (kein Admin). Vor npm: `$env:Path = "$env:LOCALAPPDATA\nodejs\node-v24.19.0-win-x64;" + $env:Path`, dann `Set-Location "C:\Users\default.admin\Github Copilot Projekte\ONE-APP-Projekt\one-app"`, Befehle ueber `cmd /c "npm run test:all 2>&1"` ausfuehren.

## Checkpoint: i18n fertig, 320px-Header, Pitch neu, Services-Doku - 21.09.2026

**Ziel des Arbeitspakets:** Alles perfekt machen, bevor reale Tests starten. Alle Punkte aus dem 20.09.-Checkpoint sind jetzt **abgeschlossen und grün**.

Fertig:
- **i18n vollständig integriert:** `OneShotScreen.tsx` komplett konvertiert (alle Tabs, Queue/Live/Gallery/Top100/MyPhotos/Market/Account, Detail-Modal, Buy-Modal, Tab-Leiste, Datumsangaben via `formatDateTime(..., language)`), inkl. **Sprachumschalter-Karte im Account-Tab** (English/Deutsch, Auswahl pro Gerät via AsyncStorage, initiale Sprache aus Geräte-Lokalisierung). `LiveMoment.tsx` vollständig konvertiert.
- **Bugfix Sprachumschalter:** `switchLanguage()` setzt jetzt `setLanguage(code)` direkt (statt `i18n.language`), weil `i18n.language` hinter dem awaited `changeLanguage` zurückbleiben kann — sonst war die Highlight-Markierung asynchron (Inhalt Deutsch, aber "English" markiert).
- **Tippfehler behoben:** `de.ts` `queue.yourTurn` "DEIN TUR" → "DEIN TURN".
- **P1 Header 320px:** Web-Check bei 320px Breite zeigte abgeschnittenen Titel ("one sh…"). Fix: Heading 30→26px, Header-Padding 20→16px, Gap 12→10px. Danach kein Overflow (Titel vollständig, Aktionen intakt).
- **Tests grün:** `tests/oneShot.test.ts` (react-i18next-Mock mit en-Bundle + `{{var}}`-Interpolation, Quelltext-Verträge auf `src/i18n/en.ts` umgestellt), `tests/databaseContracts.test.ts` (LiveMoment-Vertrag → en.ts `queue.rule1`, OneShotScreen-Tab-Vertrag angepasst). `npm run test:all` = 60 Unit + 8 DB-Verträge + Typecheck **grün**.
- **Pitch-Deck neu (neuer Look):** `One APP/canva-pitch/ONE-APP-ONE-SHOT-PITCH.html` neu geschrieben (8 Slides, 16:9, sehr einfach). Design passt exakt zur App: weiss, App-Blau `#246BFD`, DM Sans, abgerundete Karten, Phone-Mockups. PDF neu exportiert (8 Seiten). `canva-pitch/README.md` aktualisiert.
- **Services-Doku:** `One APP/SERVICES.md` neu (Supabase Schweiz, Expo EAS, Push/FCM, Client-Abhängigkeiten inkl. i18n, Legacy/Inaktiv, Umgebungsvariablen, Test-Setup, Kern-Stack).
- **TODO.md** aktualisiert (P1 abgeschlossen, Deutsch angeboten, Pitch neu, Services-Doku).

**Nicht verändert (bewusst):** Launch-Gate 01.01.2027 00:01 Europe/Zurich, Payment-Gate bleibt deaktiviert (Interest-only + simulierter Test-Trade).

**Umgebung (neue Terminal-Sitzung):** Node v24.19.0 als ZIP unter `%LOCALAPPDATA%\nodejs\node-v24.19.0-win-x64\` (kein Admin). Vor npm: `$env:Path = "$env:LOCALAPPDATA\nodejs\node-v24.19.0-win-x64;" + $env:Path`, dann `Set-Location "C:\Users\default.admin\Github Copilot Projekte\ONE-APP-Projekt\one-app"`, Befehle ueber `cmd /c "npm run test:all 2>&1"` ausfuehren.

## Checkpoint: i18n (Deutsch) in Arbeit - 20.09.2026

**Ziel des Arbeitspakets:** Alles perfekt machen, bevor reale Tests starten: P1-Header-Check (320px), Deutsch als Sprache anbieten, UI fertig, Design-Anpassungen, Pitch neu (einfach, neuer Look), Services-Auflistung.

**WICHTIG: i18n ist HALB integriert. Der App-Code ist in diesem Commit NICHT lauffaehig (Typecheck/Tests wuerden rot sein) - bewusst als Checkpoint gesichert, Fortsetzung siehe unten.**

Fertig:
- `one-app/src/i18n/` neu: `en.ts` + `de.ts` (vollstaendige Bundles, alle UI-Strings, `{{...}}`-Interpolation) und `index.ts` (`SUPPORTED_LANGUAGES` en/de, `STORAGE_KEY='one_app_language'`, `resolveInitialLanguage()` via expo-localization + AsyncStorage, `changeLanguage()`, `initI18n()` mit i18next + react-i18next, fallback 'en').
- `one-app/src/lib/oneShot.ts`: alle Fehlerstrings ueber `i18n.t('errors.*')` (timeout, invalidPhone, invalidCode, invalidServerTime, pushUnavailable, generic, timeEnded, prepareFailed, photoUnavailable).
- `one-app/App.tsx`: `initI18n()` beim Start, Loader-Strings ueber `useTranslation` (`app.*`).
- `one-app/tests/setup.ts` neu + `vitest.config.mts` (`setupFiles`): expo-localization + AsyncStorage gemockt, i18n wird vor den Tests initialisiert (englische Strings in Tests).
- `one-app/src/screens/OneShotScreen.tsx` TEILWEISE konvertiert: Imports, `tabLabelKeys`, `formatDateTime()`, `PhotoImage`, `choosePhoto`, `photoList()`, Header, Fehlerkarte, Galerie-Header, `switchLanguage()`-Helfer.

Noch offen (naechste Schritte, in dieser Reihenfolge):
1. `OneShotScreen.tsx` fertig konvertieren: Queue-Notices (joined/left), pendingEntry-Karte, Gallery/Top100/MyPhotos-Sektionen, Market-Sektion (Titel, Warnungen, Regeln, Buttons, Listings), Account-Sektion (Kontokarte, SMS-Login, Firmen-Login) + **Sprachumschalter-Karte im Account-Tab** (`SUPPORTED_LANGUAGES` + `changeLanguage`, Keys `account.languageTitle`/`languageInfo`), Detail-Modal, Buy-Modal, Tab-Leiste (`tabLabels[name]` -> `t(tabLabelKeys[name])`), alle `toLocaleString()`-Datumsangaben -> `formatDateTime(..., language)`.
2. `src/components/LiveMoment.tsx` konvertieren: alle Strings ueber `t()`, `formatLaunchDate` mit sprachspezifischen Monatsnamen (bzw. `toLocaleDateString`).
3. Tests anpassen: `tests/oneShot.test.ts` - `vi.mock('react-i18next')` (useTranslation liefert `t` aus dem en-Bundle mit einfacher `{{var}}`-Interpolation + `i18n: { language: 'en' }`); Quelltext-Vertraege, die englische UI-Strings in `.tsx` pruefen, auf `src/i18n/en.ts` umstellen ('Payments are disabled — interest only.', 'after the first successful buy they can never sell', 'companies may buy and publish, but can never list or sell'). `tests/databaseContracts.test.ts`: LiveMoment-Vertrag 'joining starts your 60 seconds immediately' -> en.ts `queue.rule1`; OneShotScreen-Vertrag "Gallery: 'Gallery'" -> neue Tab-Struktur anpassen; Negativ-Checks ('acceptOneShot', '5 minutes') beibehalten.
4. `npm run test:all` gruen (60 Unit + 8 DB-Vertraege + Typecheck).
5. Danach: P1-Header-Check 320px (Web-Export + Browser), UI/Design-Polish, Pitch-Deck neu (weiss/blau #246BFD/DM Sans, einfach, 8 Slides, PDF via Edge headless), Services-Doku (Markdown in `One APP/`), TODO.md aktualisieren.

**Umgebung (neue Terminal-Sitzung):** Node v24.19.0 als ZIP unter `%LOCALAPPDATA%\nodejs\node-v24.19.0-win-x64\` (kein Admin). Vor npm: `$env:Path = "$env:LOCALAPPDATA\nodejs\node-v24.19.0-win-x64;" + $env:Path`, dann `Set-Location "C:\Users\default.admin\Github Copilot Projekte\ONE-APP-Projekt\one-app"`, Befehle ueber `cmd /c "npm run test:all 2>&1"` ausfuehren.

## Aktueller Stand: direkte Uebergabe mit Vorwarnung - 15.09.2026

**In der bestehenden Cloud-Entwicklungsumgebung ausgerollt und SQL-getestet.** Eine aktuelle Preview-APK und die externe Webversion wurden am 16.09.2026 erstellt. Der Cloud-Stand vom 14.09. wurde ueber PR #2 gemerged; den genauen Commit-/Push-Stand zeigt der Git-Verlauf. Die priorisierte Restarbeit steht in `TODO.md`.

### Cloud-Rollout am 15.09.2026

- Benutzer bestaetigt: ausschliesslich eigene Entwicklungsumgebung; alte Daten/Bilder werden nicht fuer eine Wiederherstellung benoetigt. Code-Archiv-Tags stehen in `ARCHIV.md`. Kein Datenbackup als Voraussetzung mehr.
- Vorpruefung: keine lebenden regionalen Queue-Eintraege oder aktiven Slots. Die fuenf One-Shot-Migrationen vom 14./15.09. wurden erfolgreich angewendet.
- Launch-Gate: `one_shot_settings.launch_at` steht serverseitig auf **01.01.2027, 00:01 Europe/Zurich**. Vorher sind Verifizierung und Browsing moeglich, aber kein Queue-Beitritt. Der Countdown nutzt Serverzeit; die SQL-Suite setzt den Wert nur innerhalb ihrer Rollback-Transaktion auf jetzt.
- Der echte SQL-Test fand eine alte Cloud-Policy `Authenticated users can upload photos`, die den alten Bucket weiterhin beschreibbar machte. Neue Migration `20260915010000_block_legacy_storage_writes.sql` entfernt sie und sperrt alte Bucket-Schreibzugriffe zusaetzlich restriktiv. Ebenfalls cloudseitig angewendet.
- Edge Functions `one-shot-image` und `database-contracts` deployed. Alle zwoelf DB-Vertraege und der read-only HTTP-Vertragstest bestanden; ungueltiger anonymer Bildpfad liefert HTTP 400.
- **158 echte pgTAP-Assertions bestanden**, inklusive direkter Uebergabe, Vorwarnungen, Rollen/RLS, Upload, Galerieablauf, Voting, Handelsregeln, Launch-Gate und Rejoin nach verpasstem Slot. Keine parallelen Last-/Race-Tests und kein echter Storage-HTTP-Upload in dieser Suite.
- Testdaten zurueckgerollt: null globale Eintraege, null neue Storage-Objekte, null Fixture-Auth-Nutzer; echter Push-Dispatcher wiederhergestellt. 47 alte Fotos unveraendert erhalten. Identitaetssequenzen koennen durch Tests Luecken haben; sie sind keine sichtbaren Queue-Positionen.
- Docker-freier Runner: `one-app/scripts/test-cloud-db.mjs`, Anleitung in `CLOUD-TESTS.md`. Eine einzige Management-API-Abfrage fuer die ganze SQL-Datei ist ungeeignet: `statement_timestamp()` bleibt dann auf dem Beginn des Aufrufs. Der Runner fuehrt geparste Einzelanweisungen in derselben TLS-geprueften PostgreSQL-Verbindung aus.
- **Offen:** Supabase Auth meldet `external.phone=false`, `sms_provider=twilio`. Anbieterzugang/Zustellung nicht verifiziert; Telefon-Login noch deaktiviert. SMS-Anbieter konfigurieren und erst dann aktivieren. Echte SMS-, Kamera-/Storage-HTTP- und erneute Zwei-Geraete-Push-Abnahme stehen aus.

### Verbindlicher Ablauf

- Kein Fuenf-Minuten-Fenster und kein Annahmebutton mehr. Sobald der eigene Slot aktiv wird, laufen automatisch 60 Sekunden fuer Kamera ODER Bildauswahl inklusive Aufbereitung, Upload und Veroeffentlichung.
- Der unmittelbar naechste berechtigte Wartende bekommt waehrend des aktuellen Slots eine Vorwarnung. Auch spaeteres Nachruecken durch Beitritt, Austritt oder Positionswechsel wird beruecksichtigt.
- Es gibt **bis zu 60 Sekunden Vorwarnzeit**, keine garantierte Vorbereitungsminute. Eine fruehe Veroeffentlichung startet den naechsten Slot sofort in derselben Transaktion.
- Fristablaeufe werden durch die bestehende Queue-Verarbeitung abgearbeitet (Cron alle zehn Sekunden oder Statusaufruf). Der Cron kann technisch einige Sekunden nach der Deadline laufen; es gibt kein zusaetzliches Annahmefenster.
- Der aktive Nutzer erhaelt zusaetzlich eine Nachricht, dass sein Shot bereits laeuft. Push-Zustellung und App-Oeffnen starten oder verlaengern die Frist nicht.
- Bei leerer Queue startet der erste Slot direkt beim Beitritt. Der Client weist vorher darauf hin.
- Der lebenslange private Shot wird beim automatischen Start des eigenen Slots zunaechst reserviert. Eine Vorwarnung allein verbraucht ihn nicht. Wird der aktive Slot ohne Foto verpasst, wird der Anspruch wieder freigegeben; der Eintrag laeuft ab und der Nutzer muss sich hinten neu einreihen. Ein erfolgreicher Publish bleibt dauerhaft verbraucht. Firmen koennen weiterhin wiederholt teilnehmen.
- Firmen-, Galerie-, Voting- und Handelsregeln bleiben unveraendert. Eine Vorwarnung reserviert keinen Platz.

### Technik, Rollout und Tests

- Additive Migration `one-app/supabase/migrations/20260915000000_one_shot_direct_handoff.sql`; alte Migrationen bleiben unveraendert. Vorwarnungen sind je Vorgaenger/Eintrag dedupliziert; ueberholte ungesendete Hinweise laufen ab. Bereits zugestellte oder gerade versandte Pushes lassen sich nicht zurueckrufen. Erneutes Vorruecken desselben Eintrags unter demselben Vorgaenger erzeugt keine zweite Vorwarnung.
- `accept_one_shot` bleibt nur als kompatibler No-op fuer bereits aktive Slots erhalten und setzt keine Frist mehr.
- Die Migration bricht bei bestehenden angebotenen oder aktiven One-Shot-Turns ab. Vor Rollout Beitritte betrieblich pausieren und laufende Turns klaeren. Backup, Staging, SMS-Konfiguration und gemeinsamer Backend-/Client-Rollout bleiben erforderlich.
- Lokal bestanden: 90 App-Tests; SQL-/Mobile-Quelltext-Vertraege und der opt-in HTTP-Remote-Test werden mit `npm run test:all` geprueft. Quelltext-Vertragstests ersetzen keine SQL-Ausfuehrung.
- Der fruehere lokale pgTAP-Blocker wurde durch den Docker-freien Cloud-Runner geloest: 158 SQL-Assertions bestanden. Echte Push-/SMS-/Geraeteablaeufe bleiben offen.
- Gallery-Design: eigener `Gallery`-Tab zeigt alle aktuell sichtbaren Fotos chronologisch nach neuester Veroeffentlichung; `Top 100` ist ein separates Ranking mit maximal 100 Eintraegen ausschliesslich nach Votes. Views bleiben Statistik. Beide oeffnen dieselbe Detail-/Voting-Ansicht. Migration `20260915040000_latest_gallery_feed.sql` cloudseitig angewendet; aktueller One-Shot-Bestand ist leer.

---

## Historischer Cloud-Stand: globaler One-Shot-Pivot + bestätigte Handelsregeln – 14.09.2026

**Die folgenden Fuenf-Minuten-/Annahmeregeln und der damalige Merge-Status wurden durch den Stand vom 15.09. oben ersetzt.**

**Im Repository implementiert und lokal getestet, NICHT gemerged, NICHT produktiv migriert, NICHT als neue APK ausgeliefert.**
Die regionalen Sponsor-/RevenueCat-Angaben weiter unten sind historische Arbeitsstaende, keine Beschreibung des jetzt aktiven Mobile-Flows.

### Branch- und PR-Kontext (verifiziert)

- Ausgangsbasis war **nicht `master`**, sondern `origin/copilot/ueberblick-verschaffen` mit Head `92efcdaa830b97504ffb6235be318c4dc1adab8b` (zu `master` `2ded13cf9c2b028d4345c320ed74c524dc536812`).
- Diese Änderungen sind Folgearbeit auf dem One-Shot-Stand und inhaltlich von der offenen Draft-PR **#1** („Replace regional sponsor flow with a global one-shot queue“) abhängig.
- Kein Merge und kein Deployment wurden in diesem Arbeitsschritt durchgeführt.

### Regeln und Umsetzung

- `one-app/App.tsx` startet ohne neue Gastkonten in die globale Oberflaeche `src/screens/OneShotScreen.tsx`; `src/lib/oneShot.ts` kapselt deren RPCs. Regionen, Sponsoren, Karte und RevenueCat sind nicht mehr Teil des aktiven Mobile-Flows. Ihre bisherigen Dateien und alle bisherigen Migrationen bleiben erhalten.
- Private Teilnahme erfordert eine durch Supabase Auth bestaetigte SMS-Telefonnummer. Ein privater Account hat einen lebenslangen Shot. Er wird bereits mit dem Angebot der Reihe verbraucht: **5 Minuten zum Annehmen**, dann **60 Sekunden fuer Kamera ODER Bildauswahl, Aufbereitung, Upload und Veroeffentlichung**. Verpasste Push-Nachricht, Angebotsfrist oder Aufnahmefrist geben keinen neuen Shot. Nur ein noch wartender Eintrag kann ohne Verbrauch verlassen werden.
- Serverzeit, eine gemeinsame Transaktionssperre und Datenbank-Eindeutigkeitsregeln schuetzen gegen parallele Aktivierung, doppelte Eintraege und mehrfaches Publizieren. Erneutes Annehmen verlaengert die Frist nicht; erneutes Publizieren eines schon veroeffentlichten Eintrags liefert dasselbe Ergebnis. Der Mobile-Clock-Offset wird beim Eingang der Statusantwort anhand des Request-Mittelpunkts gemessen; langsame Galerie-/Marktantworten blockieren weder Timer-Updates noch weitere Status-/Latest-Abfragen. Veraltete Antworten nach Tab-/Accountwechsel oder abgeschlossenen Aktionen werden verworfen.
- Firmen verwenden vorhandene, bestaetigte E-Mail-Konten und eine **ausschliesslich operatorverwaltete Freigabe**. Ein Login, `user_metadata` oder eine Telefonnummer allein machen niemanden zur Firma. Freigegebene Firmen duerfen wiederholt teilnehmen, warten aber in derselben weltweiten Queue; es gibt keinen bevorzugten Skip.
- Die angenommene **24-Stunden-Regel gilt fuer Galerie und Voting, nicht fuer die Belegung der Queue**. Publikation oder Fristablauf gibt sofort den naechsten Turn frei. Queue und Top-100-Ansicht zeigen zusaetzlich prominent das **global neueste noch oeffentliche Foto**, separat ueber `one_shot_latest_photo` geladen und unabhaengig von Stimmen, Aufrufen oder Anmeldung. So ist eine echte neue Veroeffentlichung auch mit null Stimmen/Aufrufen bei mehr als 100 populaeren Fotos auffindbar. Top 100 bleiben separat nach Stimmen oder Aufrufen sortierbar; beide Ansichten oeffnen dieselben Details fuer Aufrufe/Voting. Aufrufe entstehen erst beim bewussten Oeffnen eines Details, nicht durch Listenrendering. Eigene Fotos zeigen ihre Zaehler und bleiben in der persoenlichen Historie sichtbar (die API liefert die neuesten 100).
- Stimmen und Aufrufe sind je verifiziertem Account/Fotografie serverseitig dedupliziert. Keine Eigenstimmen und keine zaehlenden Eigenaufrufe. Neue Stimmen sind auf 30/Minute und 100/24 Stunden, neue Aufrufe auf 120/Minute und 1000/24 Stunden begrenzt; erneute idempotente Abfragen bleiben erlaubt. Queue-Beitritte und neue Inserate haben jeweils ein Limit von 10/Stunde.
- Neue Bilder liegen im privaten Bucket `one-shot-photos`, JPEG bis 10 MiB, ausschliesslich unter `ACCOUNT_UUID/ENTRY_UUID.jpg`. Storage erlaubt nur fristgebundene Inserts fuer den eigenen aktiven Eintrag, keine clientseitigen Ueberschreibungen oder Loeschungen. Der aktive Eigentuemer darf den unveroeffentlichten Upload lesen, damit auch das von Storage verwendete `INSERT ... RETURNING` funktioniert. Andere Nutzer sehen keine Entwuerfe.
- Die neue Edge Function `one-shot-image` signiert ausschliesslich existierende, von der Datenbank autorisierte Objekte. Oeffentliche Aufrufe brauchen keine Anmeldung; eigene Historie/aktive Entwuerfe benoetigen einen durch Auth `/user` verifizierten JWT. Nur diese serverseitige Funktion verwendet den Service-Role-Key. Der privilegierte Resolver ist fuer App-Rollen gesperrt. Oeffentliche Links sind serverseitig auf hoechstens 60 Sekunden und die verbleibende Sichtbarkeitsfrist begrenzt; Lookup-Latenz wird abgezogen und die tatsaechliche Storage-Tokenfrist vor Herausgabe geprueft. Eigene historische Links bleiben ebenfalls kurzlebig. Direkte Storage-SELECT-/Signierzugriffe auf veroeffentlichte Originale sind fuer alle App-Rollen gesperrt; die einzige SELECT-Ausnahme ist der eigene aktive unveroeffentlichte Upload fuer `INSERT ... RETURNING`.
- **Ablauf ist keine Loesch- oder Datenschutzgarantie:** Galerie/Voting enden nach 24 Stunden, Datenbankhistorie und Storage bleiben bestehen. Bereits geladene/gespeicherte Bilder oder Caches lassen sich nicht zurueckrufen. Auch der Eigentuemer kann seinen aktiven Entwurf ueber die notwendige Storage-SELECT-Ausnahme selbst abrufen oder signieren. Bereits vor einer Rechteaenderung erzeugte signierte Links werden durch RLS-Entzug nicht nachtraeglich ungueltig; gegebenenfalls ist eine gesondert geplante Schluesselrotation erforderlich. Ein eigener Retention-/Loeschprozess und rechtliche Regeln sind nicht durch Galerieablauf ersetzt.

### Positionshandel: sicher vorbereitet, Bezahlung gesperrt

- Wartende, berechtigte Accounts koennen ein unverbindliches Inserat erstellen und zurueckziehen. Es gibt noch keinen Preis, keine Waehrung, keine Gebuehr, keine Belastung und keinen oeffentlichen Kauf-/Tausch-Endpunkt. Der Kaufbutton ist sichtbar deaktiviert.
- Die bestätigten Regeln vom 14.09.2026 sind in `One APP/POSITIONSHANDEL.md` dokumentiert (inkl. Platz-10/Platz-500-Beispiel, Zustandsuebergaengen, Sicherheitsgrenzen und Statusmatrix).
- Ein spaeterer Kauf tauscht **genau zwei bereits existierende wartende Positionen**; der Käufer muss hinter dem Verkäufer stehen und verbessert nur den einen eigenen wartenden Platz. Der Verkaeufer verliert nicht seinen Shot.
- Private Nutzer duerfen insgesamt nur **einen erfolgreichen Verkauf**. Nach dem ersten erfolgreichen Kauf ist ein späterer Verkauf dauerhaft gesperrt (Kauf→Verkauf verboten, Verkauf→Kauf erlaubt). Erfolgreicher Kauf invalidiert bestehende offene Inserate des Käufers.
- Freigegebene Firmen duerfen kaufen/veroeffentlichen, aber **nie** inserieren oder verkaufen. Unzulaessige offene Inserate werden serverseitig invalidiert.
- `fulfill_one_shot_trade` ist weiter nur fuer `service_role` freigegeben und durch `one_shot_payment_gate` fail-closed gesperrt. Die Datenbank-Constraint verbietet in dieser Version sogar `enabled = true`; ein Env-Schalter reicht nicht.
- Zahlungsanbieter, verbindliche Kaufzustimmung/Autorisierung, Preise, Provisionshoehe, Mindestpreis, Settlement/Refunds und weitergehende Fraud-/Mehrkontenpraevention bleiben ausdruecklich offen.

### Datenbank, Bestand und Betrieb vor einem Rollout

1. **Vorher gesicherter Quellstand:** `2ded13cf9c2b028d4345c320ed74c524dc536812` ist bereits auf GitHub `master` vorhanden. Keine alte Migration wurde umgeschrieben; kein produktiver Datensatz wurde geloescht. Der neue Stand umfasst die additiven Migrationen `one-app/supabase/migrations/20260914000000_global_one_shot.sql`, `20260914010000_one_shot_discovery_and_signing.sql` und `20260914020000_one_shot_photo_details.sql`.
2. Vor einem explizit freigegebenen produktiven Rollout: Datenbank-/Storage-Sicherung und Staging-Abnahme. Nicht einfach alte RLS-Skripte erneut ausfuehren. Die Migration entzieht allen alten Queue-/Slot-/Kaufredeem-RPC-Ueberladungen App-Rechte, blockiert direkte alte Queue-/Foto-Schreibzugriffe und alte Storage-Uploads/Ueberschreibungen/Loeschungen. Historische Lese-, Partner- und Reward-Nachweisworkflows bleiben erhalten.
3. Alte regionale Wartelisten werden **eingefroren, nicht stillschweigend zusammengefuehrt oder geloescht**. Nutzer ohne bereits angebotenen/gestarteten/veroeffentlichten historischen Turn muessen sich verifizieren und global neu einreihen. Bekannte historische Veroeffentlichungen, angebotene Turns und gestartete Slots desselben Account-IDs werden konservativ als bereits verbrauchter Shot uebernommen. Vor Umschaltung laufende regionale Turns betrieblich klaeren.
4. Supabase Phone/SMS-Auth und einen echten SMS-Anbieter konfigurieren; internationale Nummern, OTP-Zustellung, Limits und Recovery auf echten Geraeten pruefen. Die App benoetigt `EXPO_PUBLIC_SUPABASE_URL` und den oeffentlichen Supabase-Key. Fehlende Konfiguration, Netzwerkfehler und festhaengende Requests zeigen Fehler/Wiederholung statt endloser Anmeldung; es werden dabei keine Ersatz-Gastkonten erzeugt.
5. Firmen separat pruefen und ueber einen privilegierten Operator in `public.one_shot_business_approvals` mit `user_id` und `operator_note` freigeben. Beispiel fuer den Operator, **nicht in der App ausfuehren**:
   ```sql
   insert into public.one_shot_business_approvals (user_id, operator_note)
   values ('ACCOUNT_UUID'::uuid, 'Extern gepruefte Firma; interner Freigabenachweis');
   ```
   Der Auth-Account muss eine bestaetigte E-Mail haben. Die App kann diese Tabelle weder beschreiben noch ihre Berechtigung selbst aendern. Entzug der Freigabe muss ebenfalls durch den Operator erfolgen.
6. Telefonnummern werden nicht in Galerie, Queue oder Inseraten ausgegeben. Eine private HMAC-Bindung an den Account bleibt auch nach Auth-Account-Loeschung bestehen und verhindert triviales Zuruecksetzen mit derselben bestaetigten Nummer. Das beweist **nicht** „eine echte Person = ein Account“; neue Nummern, recycelte Rufnummern, bestehende Gastidentitaeten und Support-/Recovery-Faelle benoetigen eigene Regeln. Vollstaendige Fraud-Praevention und rechtliche Aufbewahrungsregeln sind nicht geloest.
7. Der vorhandene Cron `one-app-process-queue-timeouts` laeuft weiter alle zehn Sekunden, bearbeitet jetzt aber ausschliesslich die globale Queue. Er verwendet die vorhandene Push-Outbox und `dispatch_pending_pushes`. Fuer echte Zustellung muessen die bisherigen Vault-Eintraege `one_app_project_url` / `one_app_publishable_key`, die Edge Function `push-outbox-dispatch` und ein Push-faehiger Development-/Release-Build korrekt eingerichtet sein. Expo Go oder verweigerte Berechtigung bedeutet keine Zustellgarantie; die App warnt beim Beitritt.
8. Die aktualisierte Edge Function `database-contracts` liefert zwoelf globale, nur lesende Checks; alter mutierender regionaler Remote-E2E wird bei aktivem Pivot mit HTTP 409 abgewiesen. Historische Diagnoselogik bleibt fuer Datenbanken vor dem Pivot im Quelltext.
9. Ein Rollback ist eine bewusst geplante Operator-Aktion: Quellstand oben, alte Funktionen/Tabellen und Bilder sind noch da. **Ein App-Code-Rollback alleine stellt entzogene DB-Rechte oder den alten Cron nicht wieder her.** Neue globale Historie/Telefonbindungen nicht loeschen oder durch einen alten Dump ueberschreiben; eine getrennt gepruefte Rueckschaltmigration ist erforderlich.
10. **Zwingend gemeinsam ausrollen:** zweite und dritte Migration, Edge Function `one-shot-image` (`supabase functions deploy one-shot-image`, `verify_jwt = false` gemaess `supabase/config.toml`) und aktualisierter Mobile-Client. Ohne Edge-Deployment bleiben Bilder bewusst unzugaenglich; die App faellt nicht auf unsichere direkte Storage-Signierung zurueck. `SUPABASE_URL`, `SUPABASE_ANON_KEY` und `SUPABASE_SERVICE_ROLE_KEY` muessen ausschliesslich in der Supabase-Edge-Umgebung verfuegbar sein. Die Funktion verifiziert persoenliche JWTs selbst. Der neue Details-RPC aktualisiert ein geoeffnetes Foto unabhaengig von Latest/Top 100, auch nach Stimmen/Aufrufen; fremde abgelaufene oder zukuenftige Fotos bleiben unzugaenglich, eigene abgelaufene Historie bleibt lesbar. In Staging echte anonyme Galerieabfragen, eigene abgelaufene Historie, fremde Historienablehnung, direkte Storage-Signierablehnung und Ablauf nahe 24 Stunden pruefen. Keine Produktionsfreigabe oder Deployment wurde hier ausgefuehrt.

### Tatsaechlich durchgefuehrte Validierung

- `npm test`: **90 Tests bestanden**.
- `npm run test:db`: **3 SQL-/Mobile-Vertragstests bestanden, 1 Remote-Test bewusst uebersprungen** (`ONE_APP_RUN_REMOTE_CONTRACTS=1`).
- Gezielte Regression: `npx vitest run tests/oneShot.test.ts tests/databaseContracts.test.ts` -> **40 bestanden, 1 uebersprungen**.
- `npx tsc --noEmit` und `git diff --check`: bestanden.
- `npm run test:db:local` in dieser Session **nicht ausführbar** (lokale Supabase-DB nicht erreichbar: `ECONNREFUSED 127.0.0.1:54322`), daher keine neue pgTAP-Assertionszahl aus dieser Umsetzung.
- Nicht abgenommen: produktive Migration/Edge-Deployment, echter durchgaengiger Edge/Auth/Storage-HTTP-Test, native UI-/Kamera-/Galerie-Berechtigungen, echte SMS- und Push-Zustellung, Store-/Provider-/Betreiberfreigaben vor Echtgeldstart.

---

## Historischer Projektverlauf bis 09.09.2026

Die folgenden Abschnitte dokumentieren den vorherigen regionalen Sponsor-Stand und bleiben als Historie erhalten.

## Projekt-Infos
- App: Mobile App (iOS + Android) - immer nur 1 User kann gleichzeitig Foto machen
- Stack: Expo, Supabase, Firebase FCM, RevenueCat, PostHog
- Anleitung: ANLEITUNG.md im gleichen Ordner

---

## Phasen-Uebersicht
| Phase | Inhalt | Status |
|-------|--------|--------|
| 1 | Computer vorbereiten | Abgeschlossen |
| 2 | Expo Projekt erstellen | Abgeschlossen |
| 3 | Supabase einrichten | Abgeschlossen |
| 4 | App Grundstruktur bauen | Abgeschlossen |
| 5 | Queue & Push Logic | Abgeschlossen |
| 6 | Kamera & Foto-Upload | Abgeschlossen |
| 6b | Karte & Datenbank | Abgeschlossen |
| 7 | Monetarisierung (RevenueCat) | Test Store abgeschlossen |
| 8 | App Store einreichen | Ausstehend |

---

## Phase 1 - Abgeschlossen
- [x] Node.js LTS installiert
- [x] Git installiert
- [x] VS Code Extensions: ES7+ Snippets, Prettier, GitLens
- [x] Expo Go App auf Handy installiert

---

## Phase 2 - Abgeschlossen
- [x] expo-cli installiert
- [x] Expo Projekt erstellt (blank-typescript)
- [x] Abhängigkeiten installiert (Navigation, Kamera, Supabase, Push, etc.)
- [x] Ordnerstruktur angelegt (src/screens, src/components, src/lib, src/types)
- [x] App.tsx mit Bottom Tab Navigation
- [x] CurrentScreen.tsx, DatabaseScreen.tsx, MapScreen.tsx, WaitingScreen.tsx
- [x] src/lib/supabase.ts (Client vorbereitet)
- [x] src/types/index.ts (TypeScript Typen)
- [x] .env Datei erstellt (Keys noch einzutragen!)
- [x] .env in .gitignore eingetragen

---

## Phase 3 - Supabase (Abgeschlossen)
- [x] Account bei supabase.com erstellt
- [x] Projekt "one-app" erstellt - Region: Schweiz
- [x] SQL-Schema eingespielt (alle Tabellen: users, queue, slots, photos, purchases, sponsored_slots)
- [x] Realtime aktiviert fuer: photos, queue, slots
- [x] Storage Bucket "photos" erstellt (public)
- [x] Storage Policies gesetzt (lesen: alle, schreiben: authentifizierte User)
- [x] API Keys in .env Datei eingetragen
- [x] Verbindung getestet - alle Tabellen erreichbar
- [x] Anonymous Auth aktiviert
- [x] RLS Policies gesetzt (supabase_rls_policies.sql)

---

## Phase 4 - Queue-Logik (Abgeschlossen)
- [x] src/lib/queue.ts - Queue-Service (join, leave, activate, advance, realtime)
- [x] Anonymous Auth Flow (ensureAuth, ensureUser)
- [x] CurrentScreen.tsx - Zeigt aktuelles Foto + Queue-Status + Join-Button
- [x] WaitingScreen.tsx - Position, Pulse-Animation, "Du bist dran!"
- [x] Queue Tab in Navigation hinzugefuegt
- [x] End-to-End Test: Auth → User → Queue → Slot → Cleanup ✓

---

## Phase 6 - Kamera & Foto-Upload (Abgeschlossen)
- [x] src/lib/photo.ts - Upload-Service (Komprimierung, Storage, Location)
- [x] src/screens/CameraScreen.tsx - Kamera mit Timer, Shutter, Flip, Upload
- [x] WaitingScreen → CameraScreen Flow integriert
- [x] Countdown-Timer mit Auto-Complete bei Ablauf
- [x] Paralleler Upload + Location-Abfrage
- [x] Slot wird nach Foto abgeschlossen, naechster User wird aktiviert
- [x] Upload via base64 + base64-arraybuffer (Android-kompatibel)
- [x] shutterSound: false

---

## Phase 5 - Push Notifications (Abgeschlossen)
- [x] src/lib/notifications.ts - Push-Token Registration, lokale + remote Notifications
- [x] Expo Push Token wird beim App-Start registriert (CurrentScreen)
- [x] advanceQueue() sendet Push "Du bist dran!" an naechsten User
- [x] expo-notifications + expo-device als Plugins in app.json
- [x] Android Notification Channel "queue" mit HIGH Importance
- [x] Supabase: device_token Spalte in users-Tabelle noetig

---

## Phase 6b - Karte & Datenbank (Abgeschlossen)
- [x] MapScreen: react-native-maps mit Foto-Pins (Fallback-Liste ohne API Key)
- [x] DatabaseScreen: 3-Spalten Instagram-Grid, Pull-to-Refresh, Vollbild-Modal
- [x] Auth-System vorbereitet (AuthScreen.tsx) aber deaktiviert fuer Testing
- [x] Anonymous Sign-In als Default
- [x] Latitude/Longitude in Photos gespeichert
- [x] expo-location, expo-camera als Plugins in app.json

---

## Bugfixes & Verbesserungen
- [x] APK-Crash: .env nicht in EAS Builds → env in eas.json
- [x] Upload-Fehler: fetch/blob geht nicht auf Android RN → base64 Ansatz
- [x] Queue-Ghost-Eintraege: alte Testdaten bereinigt
- [x] WaitingScreen: useFocusEffect fuer Tab-Refresh
- [x] Auto-Advance: joinQueue aktiviert sofort wenn Position #1
- [x] init() try-catch: verhindert unendliches Laden bei Fehlern
- [x] MapScreen Crash: Fallback wenn react-native-maps nicht funktioniert
- [x] Supabase-Projekt reaktiviert und Basisschema als Migration versioniert
- [x] Atomare Queue-/Slot-RPCs und restriktive RLS-Policies produktiv ausgerollt
- [x] Queue-RPCs transaktional Ende-zu-Ende validiert (Join, Activate, Finish)
- [x] Wiederhergestellte Queue-Altzustaende aus Mai/Juni 2026 auf expired gesetzt
- [x] Push-Outbox-Dispatcher mit atomarem Claiming, Retry/Backoff und Expo-Tickets implementiert
- [x] `photo_feed` auf Security-Invoker umgestellt
- [x] Queue- und Slot-Timeouts werden alle 10 Sekunden serverseitig verarbeitet
- [x] Foto-Uploads sind pro Slot idempotent und DB/Storage-Konsistenz wird serverseitig erzwungen
- [x] Realtime-Channels sind an den sichtbaren Tab gebunden und werden beim Fokusverlust entfernt
- [x] Automatisierte Vitest- und pgTAP-Vertragstests fuer Queue, RLS und Upload eingerichtet
- [x] Gastkonten koennen UID-erhaltend mit E-Mail/Passwort gesichert werden; Login und Logout aktiviert
- [x] RevenueCat SDK, Shop, Restore und benutzergebundene Store-Identitaet implementiert
- [x] Kauf-Webhooks erzeugen idempotente Credits; Queue-Vorteile werden nur serverseitig atomar eingeloest
- [x] RevenueCat Android-App, Test Store und aktives Offering mit drei Consumables eingerichtet
- [x] RevenueCat-Webhook mit separatem Secret eingerichtet und per Testevent erfolgreich validiert
- [x] Android-SDK-Key in lokalen und EAS-Build-Umgebungen hinterlegt
- [x] FCM-v1-Dienstkonto in EAS hinterlegt und echte Push-Zustellung mit zwei Android-Geraeten validiert
- [x] Automatische Slot-Timeouts stossen den Push-Dispatcher serverseitig via pg_net und Vault an
- [x] Design-Tokens, gemeinsame Aktions-/Empty-State-Komponenten und konsistenter Aktuell-/Queue-Kernflow umgesetzt
- [x] Swiss-Neo-Brutalism-Farbsystem mit schwarzem Grund, weissen 2px-Rahmen und Acid Yellow (`#E2FF00`) umgesetzt
- [x] Galerie, Navigation, Aktuell, Queue, Shop, Konto, Karte und Kamera auf das gemeinsame Designsystem umgestellt
- [x] Gelbe Primaeraktionen mit schwarzer Schrift und Symbolen kontrastreich umgesetzt
- [x] Emoji-Bedienelemente in Karte und Kamera durch Lucide-Symbole ersetzt
- [x] Android-Layouttest auf Pixel-7-Pro-AVD: alle sechs Tabs, Galerie-Modal und Konto mit Tastatur geprueft
- [x] Galerie-Modal respektiert die Statusleisten-Safe-Area; Karten-Header nutzt statt Emoji ein Lucide-Icon
- [x] Datenabhaengige Kennzeichnung gesponserter Feed-Momente vorbereitet
- [x] Zwei unabhaengige regionale Queues fuer Bern und Zuerich produktiv umgesetzt
- [x] Appweiter, persistenter Bern-/Zuerich-Schalter fuer Queue, aktuelles Foto, Galerie, Karte und Shop integriert
- [x] Slots, Fotos, Queue-Locks, Realtime-Abos und Kaufvorteile serverseitig nach Region getrennt
- [x] Historische Inhalte bleiben regionslos; neue Fotos erben die Region ausschliesslich vom serverseitigen Slot
- [x] Location-Katalog mit Bern, Zuerich, Gurtenfestival und Street Parade produktiv eingefuehrt
- [x] Persistentes Favoritenmenue mit zwei frei waehlbaren Schnellwahlplaetzen im App-Header umgesetzt
- [x] Paralleler Bern-/Gurtenfestival-E2E-Test mit echten Auth-Nutzern, Queue-RPCs, Slots, Storage und Cleanup produktiv validiert
- [x] Aktuelle Standalone-Android-APK fuer Sponsor-Demos gebaut und im Emulator geprueft
- [x] Praesentationsreifen Sponsor-Pitch mit Deck, Kurzpitch, Erstkontakt-Mail und Gespraechsleitfaden erstellt
- [x] Location-basierte Sponsor-Kampagnen mit Marke, Challenge, Belohnung, Laufzeit und Teilnehmerlimit produktiv eingefuehrt
- [x] Aktive Sponsor-Challenge auf Aktuell, Queue und Kamera sichtbar; fertige Fotos behalten Marke und Kampagnenbezug
- [x] Atomare Sponsor-Zuordnung beim Fotoabschluss und Location-Isolation mit echtem Bern-/Gurtenfestival-E2E validiert
- [x] Einmaliger Belohnungsanspruch pro Nutzer und Kampagne mit serverseitigem Code, Own-Read-RLS und Galerie-Anzeige produktiv umgesetzt
- [x] Parallele Mehrfachabrufe sind idempotent; fremde Nutzer koennen den Anspruch eines Fotos nicht ausloesen
- [x] Partnerbereich im Konto-Tab mit Teilnehmenden, Beitraegen, Anspruchsquote und bestaetigter Einloesequote umgesetzt
- [x] Partner koennen nur Codes ihrer zugeordneten Kampagnen bestaetigen; Wiederholungen sind idempotent und direkte Tabellenschreibrechte entzogen
- [x] Sponsor-Kampagne wird beim Queue-Beitritt eingefroren und bleibt bis Abschluss oder Abbruch eindeutig zugeordnet
- [x] Freiwillige Abbrueche, verpasste Benachrichtigungen, Slot-Timeouts und Location-Schliessungen werden getrennt erfasst
- [x] Partner-Dashboard zeigt Queue-Beitritte, Abbrueche und Abschlussrate zusaetzlich zu Anspruchs- und Einloesequote
- [x] Separate lokale Sponsor-Pilotverwaltung fuer Kampagnenerstellung, Partnerzuweisung und Statuswechsel umgesetzt
- [x] Admin-Zugriff mit echtem Benutzer-JWT und privater serverseitiger Betreiberliste abgesichert
- [x] Ueberlappende veroeffentlichte Kampagnen derselben Location werden durch die Datenbank verhindert
- [x] Betreiber- und Nicht-Betreiberzugriff mit temporaeren echten Auth-Konten produktiv Ende-zu-Ende validiert
- [x] Sponsor-Self-Service-Portal mit Kontoerstellung, Entwuerfen, Preisvorschau, Einreichung und Statusverfolgung umgesetzt
- [x] Versionierte CHF-Preislogik fuer Vorausbuchungen, Standard- und kurzfristige Kampagnen serverseitig umgesetzt
- [x] Eingereichte Offerten unveraenderlich gespeichert und atomare Betreiberfreigabe in geplante Kampagnen umgesetzt
- [x] Sponsor-Eigentuemerisolation und kompletter Self-Service-zu-Admin-Workflow produktiv Ende-zu-Ende validiert

---

## Naechste Schritte
- Google-Cloud-Billing aktivieren und eingeschraenkten Maps-Android-Key als EAS-Variable hinterlegen (optional; Fallback bleibt aktiv)
- Design/UX: Splash Screen verfeinern und finale visuelle Geraetepruefung auf iOS nachholen
- Sponsor-MVP: manuellen regionalen Pilot mit einem Veranstalter und zwei bis fuenf Partnern konkretisieren
- Drei Live-Produkte in Google Play Console anlegen und RevenueCat-Servicekonto verbinden
- RevenueCat-iOS-App mit App-Store-Connect-IAP-Key einrichten und drei Live-Produkte verknuepfen
- iOS-SDK-Key nach der App-Store-Connect-Einrichtung in EAS hinterlegen
- Phase 8: App Store einreichen

## Produktrichtung - Regionale Sponsor-Momente

- ONE APP wird als regionale Live-Moment-Plattform weiterentwickelt: eine Region, ein Moment, ein Sponsor und eine gemeinsame Aktion oder Belohnung.
- Der Foto-Queue-Flow bleibt das erste Spielmodul und wird nicht durch einen gewöhnlichen Werbe-Feed ersetzt.
- Der erste Marktbeweis erfolgt mit manuell verkauften Kampagnenfenstern von 5 bis 15 Minuten in einer einzelnen Region oder Veranstaltung.
- Self-Service-Buchungen, Auktionen, Ticketing und weitere Spielmodule folgen nur nach einem erfolgreichen Pilot.
- Das operative MVP, Messwerte und Schutzmechanismen sind in `SPONSOR-MVP.md` festgehalten.

## Sponsor-Pilotverwaltung

- Die Verwaltung liegt getrennt von der mobilen App unter `one-app/admin/index.html`.
- Lokaler Start im App-Ordner: `npm run admin`; danach `http://localhost:5500` oeffnen.
- Anmeldung erfolgt mit einem regulaeren ONE-E-Mail-Konto. Zusaetzlich muss dessen Auth-ID in der privaten Tabelle `sponsor_operators` freigeschaltet sein.
- Der erste Betreiber `philippe.boillat@unibe.ch` wird durch die produktive Migration freigeschaltet. Weitere Betreiber werden bewusst nur serverseitig gepflegt.
- Neue Kampagnen entstehen immer als Entwurf. Erlaubte Wechsel sind Entwurf zu veroeffentlicht oder abgebrochen sowie veroeffentlicht zu abgeschlossen oder abgebrochen.
- Partner werden anhand ihres bereits registrierten ONE-E-Mail-Kontos zugeordnet. Service-Role-Schluessel und Betreiberlisten sind weder in der Browseroberflaeche noch in der mobilen App sichtbar.
- Produktiv validiert: 40 Datenbankvertraege, vollstaendiger Queue-/Sponsor-E2E sowie echte `401`-, `403`- und Betreiber-Erfolgsfaelle der Admin-API.

## Sponsor-Self-Service

- Sponsor-Portal: `http://localhost:5500/sponsor.html`; Betreiber-Backoffice: `http://localhost:5500/`.
- Sponsoren koennen ein E-Mail-Konto erstellen, Kampagnen fuer 5 bis 60 Minuten planen, eine Preisvorschau abrufen, Entwuerfe speichern und Buchungen zur Pruefung einreichen.
- Pilotpreis `pilot-chf-v1`: CHF 12 pro Minute, mindestens CHF 60; 20 Prozent Rabatt ab 60 Tagen, 10 Prozent ab 30 Tagen, Standard ab 7 Tagen, 25 Prozent Aufschlag unter 7 Tagen und 50 Prozent unter 24 Stunden.
- Eingereichte Kampagnendaten und Preis-Snapshots sind unveraenderlich. Fremde Sponsoren koennen Buchungen weder sehen noch stornieren.
- Betreiber pruefen Anfragen im Backoffice. Eine Freigabe erzeugt atomar eine zukuenftige `published`-Kampagne, die durch das bestehende Zeitfenster automatisch live und wieder inaktiv wird.
- Im Pilot bleibt die Rechnung manuell; eine Onlinezahlung ist bewusst noch nicht angebunden.
- Produktiv validiert: 45 Datenbankvertraege, echter Sponsor-/Fremdnutzer-/Betreiber-E2E, anonyme API-Ablehnung, Remote-DB-Lint sowie Desktop- und Mobile-Browsercheck.

## Regionale Queues - Bern und Zuerich

- Bern und Zuerich besitzen je eine unabhaengige Queue und koennen gleichzeitig je einen aktiven Foto-Slot haben.
- Ein Benutzer kann gleichzeitig nur in einer Region einen laufenden Queue-Eintrag besitzen.
- Die Region wird vor dem Queue-Beitritt gewaehlt und lokal fuer den naechsten App-Start gespeichert.
- Queue, Slot, Foto, Galerie, Karte, Realtime und Queue-Kaufvorteile verwenden dieselbe serverseitig validierte Region.
- Die Foto-Region wird beim Abschluss aus dem Slot abgeleitet und kann nicht vom Client oder aus GPS-/Stadtmetadaten gesetzt werden.
- Bestehende Fotos vor der Regionalisierung bleiben bewusst ohne Region und erscheinen nicht automatisch in Bern oder Zuerich.
- Events sind eigenstaendige Location-Eintraege mit eigener Queue und optionalem Zeitfenster.
- Produktive Datenbankmigrationen, 22 Remote-Vertragschecks, Supabase-Lint, 23 lokale Tests und Android-Wechseltest wurden erfolgreich ausgefuehrt.

## Locations und Favoriten

- Der serverseitige Location-Katalog enthaelt aktuell Bern, Zuerich, Gurtenfestival und Street Parade.
- Gurtenfestival ist Bern und Street Parade Zuerich zugeordnet; beide Events besitzen trotzdem eine eigene Queue, einen eigenen aktiven Slot und einen getrennten Foto-Feed.
- Das Location-Menue zeigt Regionen und Events mit ihrer Stadtzuordnung und erlaubt die direkte Auswahl als aktiven Feed.
- Benutzer koennen maximal zwei Locations als Favoriten markieren. Diese erscheinen als kompakte Schnellwahl im Header aller Tabs.
- Favoriten und aktive Location werden geraetelokal gespeichert und nach einem App-Neustart wiederhergestellt.
- Lange Eventnamen verwenden nur in der Schnellwahl kurze Labels (`Gurten`, `Parade`); im Menue bleiben die vollstaendigen Namen sichtbar.
- Produktiv validiert: 23 Remote-Datenbankvertraege, Supabase-Lint, 23 lokale Tests sowie Android-Menue-, Favoriten-, Schnellwahl- und Persistenztest.
- Locations werden jetzt dynamisch aus Supabase geladen; die Clientliste dient nur noch als Offline-Fallback.
- Der Homescreen zeigt die aktive Region oder das aktive Event prominent. Bei Events wird die Elternregion separat ausgewiesen, zum Beispiel `Gurtenfestival · Bern`.
- Locations unterstuetzen optionale Start- und Endzeiten. Ohne gepflegten Zeitraum bleiben sie sichtbar; mit Zeitraum werden sie serverseitig nur waehrend des Fensters angeboten.
- Nach Ablauf eines Events beendet der Queue-Cron dessen aktive Slots und offenen Queue-Eintraege automatisch.
- Zeitplan- und Event-Cleanup-Migrationen sind produktiv; 25 Remote-Vertraege, Supabase-Lint, TypeScript und 23 lokale Tests sind erfolgreich.
- Der geschuetzte Remote-E2E-Test erstellt zwei temporaere Auth-Nutzer, aktiviert Bern und Gurtenfestival gleichzeitig, schliesst beide Slots mit regionalisierten Fotos ab und entfernt danach Nutzer, Datenbankzeilen und Storage-Objekte. Der privilegierte Modus benoetigt ein separates, nicht versioniertes Secret.

## Sponsor-APK - Stand 08.09.2026

- EAS-Preview-Build `d03e23aa-f946-4783-9552-7bca0c134fa6` basiert auf Commit `d350ade` und erzeugt eine eigenstaendige APK ohne Metro-Abhaengigkeit.
- APK-Version `1.0.0` / Build `1`, Paket `com.enaff.oneapp`, Groesse 114,15 MB.
- Lokale, gitignorierte Kopie: `one-app/dist/ONE-APP-Sponsor-2026-09-08.apk`.
- SHA-256: `B1CE4DBCACF1294D7B5CEA421A8E80F8E40F79122A73723155EC65A2B9685266`.
- Installation und Start auf dem API-36-Emulator erfolgreich; TypeScript und 23 lokale Tests vor dem Build bestanden.
- Das EAS-Artefakt ist bis 22.09.2026 verfuegbar. Fuer spaetere Sponsor-Termine einen neuen Preview-Build erzeugen.

## Namensfindung - Pruefstand 08.09.2026

- Gesucht wird ein einfacher, global nutzbarer Name mit vier bis sechs Buchstaben, idealerweise hoechstens zwei Silben und guter Aussprache auf Deutsch und Englisch.
- `Miyoa` ist ausgeschlossen: aktive marokkanische Modemarke mit exakter `.com` und Social-Media-Praesenz.
- `Miyra` ist ausgeschlossen: bestehende Marke `MIYRA` fuer Yoga-Produkte sowie hohe Verwechslungsgefahr mit Mira, Myra, Miraa und Miyara.
- `Namiq` ist ausgeschlossen: etablierter aserbaidschanischer Maennername, uneindeutige internationale Aussprache und belegte Kern-Domains.
- `Mioya` ist ausgeschlossen: WIPO weist die seit 20.09.2018 registrierte EU-Marke `MIOYA` (Nr. 017911626, Klasse 35, Inhaberin MIOYA RESTAURACION SL) sowie die entsprechende UK-Marke `UK00917911626` aus. Der Schutz umfasst unter anderem Marketingdienstleistungen im Restaurantbereich und laeuft aktuell bis 04.06.2028.
- Die Markenleistungen sind enger als das geplante Produkt, beruehren aber das regionale Sponsor- und Werbemodell. Eine exakte aktive Marke im europaeischen Zielmarkt ist fuer einen neuen globalen App-Namen ein unnoetiges Risiko.
- Store-Gegenprobe vom 08.09.2026: keine exakte `Mioya`-App im Schweizer Apple App Store und kein exakter Treffer in der Google-Play-Suche. Das hebt den Markenkonflikt nicht auf.
- `mioya.com` steht weiterhin fuer USD 2.888 zum Verkauf; die Kern-Domain waere damit zusaetzlich teuer.
- App-Metadaten, Paket-/Bundle-IDs und Assets bleiben bis zur endgueltigen Namensentscheidung unveraendert.
- Wiederaufnahmepunkt: neue Kandidaten suchen, die das Zwei-Silben-Ziel erfuellen, und jeden Favoriten vor einer Design- oder Technik-Umstellung zuerst in WIPO/EUIPO, Swissreg, den App Stores und bei Kern-Domains pruefen.

## Designsystem - Swiss Neo-Brutalism

- Umgesetzte Richtung: Swiss Neo-Brutalism mit kantigem Gen-Z-Charakter.
- Kernelemente: schwarzer Hintergrund, scharfe weisse 2px-Rahmen um Fotokacheln, fette rohe Typografie und Acid Yellow (`#E2FF00`) fuer Tag-Pills und gezielte Akzente.
- Referenzprompt: "Mobile photo gallery app UI design in Swiss Neo-Brutalism style. High contrast black background, sharp 2px white borders on photo tiles, bold raw typography, acid yellow (#E2FF00) tag pills, edgy Gen-Z mobile layout."
- Das System gilt appweit fuer Navigation, gemeinsame Komponenten und alle produktiven Screens; Screen-Verhalten und Backend-Vertraege blieben unveraendert.

## Projekt-Ordner
- Code:       C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\one-app\
- Anleitung:  C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\ANLEITUNG.md
- Fortschritt: C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\FORTSCHRITT.md

---

Zuletzt aktualisiert: 13.11.2026
