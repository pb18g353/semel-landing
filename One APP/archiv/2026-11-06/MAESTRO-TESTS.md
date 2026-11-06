# ONE SHOT: automatisierte Android-Tests

Stand: 28.10.2026. Nur fuer das Supabase-Dev-Projekt
`evtqswcjkpleoianiztd`. Echtgeld und externe Beta-Einladungen bleiben aus.

## Testschichten

1. `npm run test:all`: App-Tests, DB-Vertraege und TypeScript.
2. `npm run test:beta:cloud`: transaktionale Beta-/Handels-Gates mit Rollback.
3. Maestro: Android-UI der Preview-APK (oeffentlicher Zugriff, E-Mail-Login,
  optional simulierter Platztausch). Die 20 Market-Fuellpositionen und zwei
   Test-Logins ersetzen 13 physische Geraete; Verkauf ist nur ein virtueller
   Positionstausch, ohne Bank, Karte oder Auszahlung.

Der Cloud-E2E-Lauf `npm run e2e:cloud` hat eigene Fixtures und darf nicht
parallel zu einem offenen Beta-Fenster laufen. Reale SMS, Push-Zustellung,
Kameraqualitaet, iOS und echte Zahlungen werden mit Maestro nicht bewiesen.

## Lokale Voraussetzungen

- Offizielle Maestro-CLI 2.12.0 unter `%LOCALAPPDATA%\MaestroCli\maestro\bin\maestro.bat`;
  Java 17+ unter `%LOCALAPPDATA%\jdk17\jdk-17.0.20.1+1`.
  Alternativer CLI-Pfad: `MAESTRO_BIN` im lokalen Terminal setzen.
- Android SDK und dedizierter AVD `OneAppMaestro` (Android 36). Die fertige
  Preview-APK vom 21.10. (`31d57f49`) auf diesem AVD installieren. Ein anderer
  AVD kann eine APK mit abweichender Signatur enthalten: dessen App-Daten
  nicht fuer diesen Test deinstallieren.
- Dev-Konfiguration in gitignorierten lokalen Dateien/Umgebungsvariablen;
  genau zehn schon angelegte, bestaetigte telefonfreie Testkonten.
- Oeffentliches Supabase-CA-Zertifikat unter
  `$env:TEMP\one-app-supabase-ca.crt` (oder `NODE_EXTRA_CA_CERTS` setzen).
  TLS-Pruefung nicht deaktivieren. Emulator-Sprache Englisch fuer die derzeit
  englischen UI-Selektoren waehlen.

Den dedizierten AVD starten und die Preview-APK installieren (falls noch
nicht geschehen). Die APK liegt lokal unter `dist/one-app-maestro-preview.apk`,
ist gitignoriert und stammt aus dem oben genannten EAS-Build:

```powershell
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
& "$sdk\emulator\emulator.exe" -avd OneAppMaestro -no-snapshot-load -no-audio -port 5556
```

In einem zweiten Terminal nach vollstaendigem Boot vom Ordner `one-app` aus:

```powershell
$sdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
& "$sdk\platform-tools\adb.exe" -s emulator-5556 wait-for-device
& "$sdk\platform-tools\adb.exe" -s emulator-5556 install -r dist/one-app-maestro-preview.apk
```

Vom Projektordner `one-app` aus:

```powershell
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
npm run test:all
npm run test:beta:cloud
npm run test:maestro:public
```

`test:maestro:public` prueft erst lesend zehn Konten und geschlossene
Beta-/E2E-/Handels-/Echtgeld-Gates und startet dann den Public-Flow. Ohne
laufenden Emulator oder installierte Preview-APK bricht Maestro ab.
Stand 28.10.: Public- und Login-/Logout-Flow bestanden am AVD
`OneAppMaestro`. Der simulierte Market-UI-Flow mit Seller und Buyer ist
ebenfalls bestanden; der abschliessende Preflight bestaetigte geschlossene Gates.

Fuer den geschlossenen E-Mail-Login eines der vorhandenen Testkonten verwenden:

```powershell
$env:MAESTRO_TEST_EMAIL = Read-Host 'Test-E-Mail'
$env:MAESTRO_TEST_PASSWORD = Read-Host 'Testpasswort' -MaskInput
npm run test:maestro:login
```

Das Passwort nur im eigenen Terminal eingeben, nicht als CLI-Parameter,
Datei oder Chat-Nachricht. Nach dem Test die Umgebungsvariablen entfernen.
Maestro-Fehlerartefakte in `.maestro/output/` bleiben lokal und gitignoriert;
sie koennen Bildschirm- und Eingabedaten enthalten und gehoeren nicht in
Tickets oder geteilte Logs.

## Expliziter Market-Test (Dev, destruktiver Cleanup)

Der Standard-Beta-Start `beta:open` laesst simulierten Handel deaktiviert.
Nur `test:maestro:market` aktiviert ihn nach einem expliziten `YES`. Der
Runner verlangt zehn vorhandene Testkonten, leere Allowlist, geschlossenes
Beta-Fenster, leere aktive Queue, zwei unterschiedliche Logins aus genau
diesen zehn Testkonten und den
Service-Role-Key nur im lokalen Prozess. Vor `beta:open` prueft er lesend,
ob der Key Admin-Zugriff auf das Dev-Projekt hat. Dann fuehrt er `beta:open`, `beta:market`,
Seller-Flow, Buyer-Flow, `beta:close`, `beta:reset`, `beta:finish` und den lesenden
Abschluss-Preflight nacheinander aus. Zwanzig kurzlebige Fixture-Konten belegen
die ersten Queue-Positionen und puffern ablaufende 60-Sekunden-Slots; Seller
listet einen Platz ab Position 11 fuer virtuelle CHF 100, Buyer tauscht darauf.
Die bestehende Cloud-pgTAP-Suite deckt Top-10-Schutz, Rechte, Ablauf und
Ruecksetzung separat ab.
Die additive Migration `20261028000000_one_shot_market_fixture_users.sql`
ist auf Dev angewendet: Fixture-Profile erfuellen jetzt die Push-Outbox-
Fremdschluessel beim Queue-Statusabruf. Die additive Migration
`20261028010000_one_shot_market_fixture_buffer.sql` erhoeht auf Dev den
geschuetzten Fixture-Seed von elf auf zwanzig Konten. Der transaktionale
Cloud-Test bestand danach mit 27/27 Assertions und Rollback. Der Android-
Market-Lauf bestand mit Seller- und Buyer-Flow sowie `close`, `reset`, `finish`
und dem abschliessenden Preflight.

**Achtung:** `beta:reset` loescht Test-Queue, Testfotos, Votes und simulierte
Trades dieser zehn Konten und der Market-Fixtures, behaelt aber die zehn
Auth-Identitaeten. Deshalb nur mit bewusst dafuer vorgesehenen Testkonten
starten und nie parallel mit echten Testern. Das Echtzahlungs-Gate wird
vorab und danach geprueft, niemals aktiviert. Bei fehlgeschlagenem Cleanup
die Dev-Gates manuell pruefen, nicht blind erneut starten.

Falls `beta:close` und `beta:reset` bestanden haben, aber der Abschluss-
Preflight nur wegen der nicht leeren Allowlist scheitert, mit dem Dev-Key
`node scripts/beta-test.mjs finish` ausfuehren. Dieser Schritt akzeptiert
ausschliesslich eine geschlossene Beta mit ausgeschaltetem Handel, genau
den zehn bekannten Testern, keinen Fixtures und keinen verbliebenen
Test-Queue-/Medienkonten. Er entfernt nur deren Allowlist-Eintraege;
Auth-Logins bleiben erhalten. Danach lesend
`node scripts/check-beta-accounts.mjs` ausfuehren. Bei abweichendem Zustand
stoppen und den Restbestand pruefen, nicht weiter loeschen.

Die benoetigten Werte nur im lokalen Betreiber-Terminal aus einem sicheren
Speicher bereitstellen (keine Passwoerter in `.env.beta.local`). Den
Dev-Service-Role-Key vor einem neuen Market-Versuch zuerst ohne Mutation testen:

```powershell
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
$env:SUPABASE_SERVICE_ROLE_KEY = Read-Host 'Dev-Service-Role-Key' -MaskInput
node scripts/beta-test.mjs verify
```

Nur bei `Dev service-role access and closed beta verified.` fortfahren;
sonst Key und Projektzuordnung pruefen, nicht den Market-Test erneut starten.
Danach zwei unterschiedliche Testkonten bereitstellen:

```powershell
$env:MAESTRO_SELLER_EMAIL = Read-Host 'Seller-E-Mail'
$env:MAESTRO_SELLER_PASSWORD = Read-Host 'Seller-Passwort' -MaskInput
$env:MAESTRO_BUYER_EMAIL = Read-Host 'Buyer-E-Mail'
$env:MAESTRO_BUYER_PASSWORD = Read-Host 'Buyer-Passwort' -MaskInput
$env:ONE_APP_ENABLE_MARKET_RUN = 'YES'
# SUPABASE_SERVICE_ROLE_KEY im selben Prozess aus einem sicheren Speicher setzen.
npm run test:maestro:market
```

Der Runner gibt keine Zugangsdaten oder CLI-Fehlerausgaben aus. Nach dem
Lauf alle `MAESTRO_*`-Passwort- und E-Mail-Variablen sowie den Service-Key
aus dem Prozess entfernen. Ohne echte Testkonten-Passwoerter ist nur der
Public-Flow und die serverseitige Testsuite automatisierbar.
