# P5: Nativer Android-Gerätetest (einzelnes Gerät, zwei Business-Konten)

Stand: 08.10.2026

## Ziel

Den kompletten One-Shot-Kernflow auf einem **echten Android-Gerät** abnehmen:
Queue-Beitritt, 60-Sekunden-Turn, Kamera/Upload, Publikation, Vote/View,
App-Neustart/Offline — ohne SMS-Anbieter (P2 bleibt bewusst zuletzt).

## Warum Business-Konten?

- Der SMS-Anbieter ist noch nicht konfiguriert (P2, bewusst am Schluss).
- Die App hat einen **Business-Login (E-Mail + Passwort)** im Account-Tab, der
  sofort funktioniert.
- Business-Konten dürfen den kompletten Kernflow: Queue (mehrfach, kein
  Lifetime-Shot-Limit), Turn, Publish, Vote/View. Sie dürfen nur nie verkaufen
  (Market-Verkauf ist ohnehin Teil der P4-Abdeckung).
- Zwei Konten (A und B) auf **einem Gerät** genügen: Sessionwechsel über den
  Account-Tab (Sign out → anderes Konto).

## Warum funktioniert die Queue vor dem Launch?

- `one_shot_settings.launch_at` = 01.01.2027 00:01 Europe/Zurich (bleibt
  unangetastet).
- Die E2E-Migration (`20260918000000_one_shot_e2e.sql`) patcht
  `join_one_shot()` und `one_shot_private.advance()`: Während des
  **E2E-Fensters** (`e2e_enabled = true` + `e2e_enabled_until` in der Zukunft)
  ist die Queue auch vor `launch_at` aktiv. Fail-closed: Läuft das Fenster ab
  (oder der Setup-Crash), ist die Queue wieder gesperrt.
- Die UI zeigt keinen Launch-Countdown mehr (die Ad-Slots-Migration hat
  `launch_at` aus `one_shot_state()` entfernt), der Join-Button ist daher
  direkt aktiv.

## Vorbereitung (einmalig)

1. **Android-Studio-Projekt öffnen** (nur für SDK-Lizenzen/Build-Tools):
   `C:\Program Files\Android\Android Studio` → Open →
   `c:\Users\pb18g353\Github Copilot Projekte\ONE-APP-Projekt\one-app\android`
   → Lizenzen akzeptieren, falls gefragt. (Alternativ: `sdkmanager --licenses`.)
2. **Gerät verbinden:** USB-Debugging aktivieren
   (Entwickleroptionen → USB-Debugging), per USB verbinden, Abfrage auf dem
   Gerät akzeptieren. Prüfen:
   ```powershell
   & "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
   ```
   → Gerät muss als `device` (nicht `offline`/`unauthorized`) erscheinen.
3. **Service-Role-Key als Umgebungsvariable setzen** (nur für die Session,
   nie in Chat/Git):
   ```powershell
   $env:SUPABASE_SERVICE_ROLE_KEY = '<Service-Role-Key aus Supabase-Dashboard > Settings > API>'
   ```

## Setup (vor dem Test)

```powershell
$env:Path = "$env:Path;$env:LOCALAPPDATA\nodejs"
Set-Location "c:\Users\pb18g353\Github Copilot Projekte\ONE-APP-Projekt\one-app"
node scripts/device-test-setup.mjs
```

Ergebnis: Zwei Business-Konten (`device-test-a@one-app.local`,
`device-test-b@one-app.local`) mit frischen Passwörtern (werden ausgegeben)
+ E2E-Fenster für **120 Minuten** geöffnet.

## App auf dem Gerät installieren (Build-Umgebung, 23.09.2026 erprobt)

**Voraussetzungen (alle vier sind nötig — ohne sie scheitert der Build):**

1. **JDK 17, NICHT die Android-Studio-JBR:** Die JBR ist OpenJDK 25 und löst
   eine JEP-491-Warnung aus, die AGP als CMake-Fehler wertet
   (`IllegalStateException: WARNING: A restricted method in java.lang.System
   has been called` bei `configureCMakeDebug`). Temurin JDK 17 liegt lokal:
   `%LOCALAPPDATA%\jdk17\jdk-17.0.20.1+1` (ZIP-Install, ohne Admin).
2. **ANDROID_HOME:** `%LOCALAPPDATA%\Android\Sdk`.
3. **Kurzer Projekt-Pfad:** Das Windows-Pfadlimit (260 Zeichen) bricht Ninja
   ab (`Filename longer than 260 characters`). Junction `C:\o` zeigt auf das
   Projekt (einmalig): `cmd /c mklink /J C:\o "C:\Users\pb18g353\Github Copilot Projekte\ONE-APP-Projekt\one-app"`.
   Build immer von `C:\o` aus.
4. **Node.js im PATH:** `$env:Path = "$env:Path;$env:LOCALAPPDATA\nodejs"`.

**Build-Befehl:**

```powershell
$env:Path = "$env:Path;$env:LOCALAPPDATA\nodejs"
$env:JAVA_HOME = "$env:LOCALAPPDATA\jdk17\jdk-17.0.20.1+1"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location "C:\o"
npx expo run:android
```

- Baut den Dev-Client (Hermes, arm64) und installiert ihn per USB.
  Erster Build ~5 min, danach up-to-date (~7 s).
- App-Name: `one-app`, Paket `com.enaff.oneapp`.
- **Signatur-Konflikt** (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`): eine ältere
  App-Version mit anderer Signatur liegt auf dem Gerät →
  `adb -s <SERIAL> uninstall com.enaff.oneapp`, dann neu installieren.
- **Metro-Netzwerk:** Das Uni-Netz blockiert Gerät→PC (Ping 100% Loss), die
  App hängt dann im Dev-Launcher. Fix: `adb -s <SERIAL> reverse tcp:8081
  tcp:8081` (USB-Tunnel) und Deep Link mit `localhost:8081`. USB-Kabel und
  Metro-Terminal bleiben während des Tests offen.
- Falls der Build an `google-services.json` scheitert: Datei liegt bereits im
  Repo (`one-app/google-services.json` + `android/app/google-services.json`).

## Eigenständige APK ohne Metro/PC (Release-Build)

**Wichtig:** Die Debug-APK (`app-debug.apk`) ist ein Dev-Client — sie lädt den
JS-Bundle zur Laufzeit von Metro (PC) und braucht USB + `adb reverse tcp:8081`.
**Ohne PC/Metro startet sie nicht.** Für einen Test unterwegs (ohne PC) wird
eine eigenständige APK mit eingebettetem JS-Bundle gebraucht.

**Release-Build-Befehl** (gleiche Voraussetzungen wie oben, nur `--variant release`):

```powershell
$env:Path = "$env:Path;$env:LOCALAPPDATA\nodejs"
$env:JAVA_HOME = "$env:LOCALAPPDATA\jdk17\jdk-17.0.20.1+1"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
Set-Location "C:\o"
npx expo run:android --variant release
```

- Baut die Release-APK mit eingebettetem Hermes-Bundle (`bundleCommand =
  "export:embed"` in `android/app/build.gradle`) und installiert sie per USB.
  Erster Release-Build dauert länger als Debug (R8/Minify sind aus, aber
  Bundle-Export + Release-Verarbeitung).
- Ergebnis: `android/app/build/outputs/apk/release/app-release.apk`.
- **Signatur:** Der Release-Build nutzt in `android/app/build.gradle`
  `signingConfig signingConfigs.debug` (gleiche `debug.keystore` wie Debug) →
  die Release-APK kann **direkt über die installierte Debug-App** installiert
  werden, kein `adb uninstall` nötig. (Für den Store-Release später: eigener
  Keystore — das ist ein P6-Punkt, nicht jetzt.)
- Danach: App auf dem Gerät starten — **ohne PC, ohne Metro, ohne USB** muss
  sie jetzt den kompletten Kernflow bedienen (Supabase-Cloud ist der einzige
  externe Dienst).
- SHA256 der APK dokumentieren (P5-Punkt "nummerierte APK + Hash"):
  `Get-FileHash android\app\build\outputs\apk\release\app-release.apk -Algorithm SHA256`.
- Alternative: EAS-Preview-Build (`eas build -p android --profile preview`)
  liefert ebenfalls eine eigenständige APK, aber über die EAS-Cloud (braucht
  EAS-Login). Der lokale Release-Build ist schneller und offline.

## Test-Checkliste

Legende: ☐ = zu prüfen. Bei jedem Haken: Verhalten notieren (Screenshot
optional). Fehler → Abschnitt "Fehlerprotokoll".

**Testbericht (Nutzerbestaetigung, 08.10.2026):** Alle P5-Geraetepruefungen wurden mit der aktuellen Preview durchgefuehrt und funktionierten. Einzelresultate, Screenshots, Geraetemodelle und Messwerte wurden nicht separat protokolliert.

### 1. Installation & Start
- [x] App startet, Splash erscheint, kein Crash (Nutzerbericht 08.10.2026).
- [x] Header "one shot." + WORLDWIDE-Label vollständig (kein Overflow; Nutzerbericht 08.10.2026).
- [x] Sprache auf Deutsch/English umgeschaltet; Auswahl bleibt nach App-Neustart erhalten (Nutzerbericht 08.10.2026).

### 2. Login (Konto A)
- [x] Account-Tab → Business-Login: E-Mail + Passwort von Konto A →
  "Signed in" (kein SMS-Code nötig).
- [x] Queue-Tab: Konto A als `business` erkannt, Join-Button aktiv.

### 3. Queue & Turn (Konto A)
- [x] Join → Konto A wird **sofort aktiv** (leere Queue → erster Turn),
  60-Sekunden-Countdown läuft.
- [x] Push-Berechtigung: Android-Benachrichtigungen erlaubt; Push auf echtem Gerät empfangen (ca. 5 s Verzögerung).
  (Token wird in `push_tokens` registriert.)
- [x] **Kamera:** Berechtigungs-Dialog → erlauben → Foto aufnehmen →
  Upload-Fortschritt → "Published".
- [x] Neue In-App-Einmal-Kamera mit aktualisierter APK: genau ein Ausloeser, direkte Uebertragung/Publikation, keine Retake-Vorschau der Systemkamera (Nutzerbericht 08.10.2026).
- [x] Foto erscheint unter "Latest moment" (Queue-Tab) und in der Gallery (Nutzerbericht 08.10.2026).
- [x] 60-Sekunden-Timer bis zum Ablauf beobachtet.
- [x] Danach Entry `expired`, Uebergabe an naechsten Wartenden und Business-Re-Join hinten vollstaendig verifiziert (Nutzerbericht 08.10.2026).

### 4. Sessionwechsel (Konto B)
- [x] Account-Tab → Sign out → Business-Login mit Konto B.
- [x] Konto B kann As Foto öffnen und damit Views/Votes testen.

### 5. Vote & View (Konto B)
- [x] Detailansicht von As Foto öffnen → **View wird gezählt**.
- [x] Detailansicht erneut öffnen → View steigt nicht erneut.
- [x] Vote auf As Foto wird angenommen.
- [x] Erneuter Vote bleibt als "bereits gevotet" blockiert.
- [x] Konto A (zurückwechseln): Eigenvote auf eigenes Foto ist gesperrt (Nutzerbericht 08.10.2026).

### 6. Top 100 & Gallery
- [x] Top 100: As Foto ist an Position 1 (1 Vote; Nutzerbericht 08.10.2026).
- [x] Gallery "Latest": Foto sichtbar mit Votes/Views-Zähler (Nutzerbericht 08.10.2026).

### 7. App-Neustart & Offline
- [x] App komplett beenden → neu starten →
  Session von B erhalten (kein erneuter Login nötig).
- [x] Flugmodus → Queue-Tab: Fehlermeldung statt Crash, Retry-Option vorhanden.
- [x] Flugmodus aus → aktualisiert und Daten wieder erreichbar.

### 8. Market (simuliert, Test-Trade ist AUS)
- [x] Market-Tab: Ohne aktiven Test-Trade-Flag keine Buy-Buttons
  (fail-closed, `test_trade_enabled = false`).
- [x] Konto A (Business) kann kein Inserat aufgeben (Business darf nie
  verkaufen) — Hinweis/Blockierung sichtbar.

### 9. Push (best effort)
- [x] Nur auf einem **physischen Android-Gerät** getestet; der aktuelle Code
  registriert im Emulator keinen Push-Token (`Device.isDevice`).
- [x] Ein-Geraet-Ablauf mit beiden Business-Testkonten: A meldet sich an und
  tritt der Queue bei (A wird aktiv); waehrend A aktiv ist, B anmelden und
  ebenfalls beitreten lassen (B wartet); danach zu A zurueckwechseln und As
  Turn durch Foto-Upload/Veroeffentlichung beenden.
- [x] Vor dem Abschliessen in Supabase → Table Editor → `push_tokens` geprueft,
  dass fuer A und B ein Token registriert ist. Tokenwerte nicht kopieren oder
  dokumentieren (Nutzerbericht 08.10.2026).
- [x] Push-Mitteilung beim Turn-Uebergang auf demselben Geraet empfangen; ca. 5 s Verzoegerung beobachtet.
- [x] Aktuelle Pruefung (05.10.2026): Dispatcher deployed, Cron alle 10 s,
  Konfigurationscheck gruen. `EXPO_ACCESS_TOKEN` ist fuer den bestehenden
  Dispatcher optional. 12 offene Eintraege hatten keinen Token; 107 alte
  Eintraege waren ausgeschoepft und bleiben unberuehrt. Das ist kein Beleg
  fuer eine aktuelle Ende-zu-Ende-Zustellung.
- [x] Push-Ausfall blockiert den Kernflow NICHT; Queue/Turn laufen
  weiter. Alte ausgeschoepfte Outbox-Eintraege wurden nicht als frischen
  Testfehler gezaehlt (Nutzerbericht 08.10.2026).

## Cleanup (nach dem Test)

- [x] `device-test-cleanup.mjs` am 08.10.2026 erfolgreich ausgefuehrt: Testdaten und beide Auth-Konten geloescht, E2E-Fenster geschlossen (Nutzerbestaetigung).

```powershell
node scripts/device-test-cleanup.mjs
```

Schließt das E2E-Fenster, löscht DB-Daten (Queue, Fotos, Engagements,
Approvals) und die beiden Auth-Konten.

## Fehlerprotokoll

| # | Schritt | Erwartet | Ist | Screenshot |
|---|---------|----------|-----|------------|
|   |         |          |     |            |

## Abnahme

- [x] Alle Punkte 1–8 bestanden (9 = best effort, dokumentiert; Nutzerbericht 08.10.2026).
- [x] Cleanup ausgeführt, E2E-Fenster geschlossen (08.10.2026).
- [x] `npm run test:all` grün (96 Unit-Tests, 9 DB-Verträge, 1 übersprungen, Typecheck).
- [x] Doku + Commit + Push.
