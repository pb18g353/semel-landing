# ONE SHOT · WORLDWIDE — Services & Abhängigkeiten

Stand: 21.09.2026 · Projekt: `one-app` (Expo / React Native + Supabase)

Diese Doku listet **alle externen Services, Abhängigkeiten und Umgebungsvariablen**, die die App betreibt. Sie dient als Referenz für Betrieb, Wartung und Übergabe.

> **Wichtige Grundsätze**
> - **Zahlungen sind deaktiviert.** Der Markt ist rein auf Interesse ausgelegt; ein simulierter Test-Trade existiert nur für Entwicklung. Es gibt keinen Preis, keine Abrechnung, keine Übertragung.
> - **Launch-Gate:** Die globale Queue startet erst am **01.01.2027 um 00:01 Uhr (Europe/Zurich)**. Davor ist das Beitreten serverseitig gesperrt.

---

## 1. Supabase (Haupt-Backend)

- **Projekt-URL:** `https://evtqswcjkpleoianiztd.supabase.co`
- **Region:** Schweiz
- **Zugriff:** Anon-Key (public) + Service-Rolle (nur serverseitig, nie im Client)

### 1.1 Auth (Benutzer)
- **Privat (Endnutzer):** SMS-Login (E.164) über **Twilio** — *konfiguriert, aber noch nicht aktiviert*. Einmalig im Leben, serverseitig geprüft.
- **Firmen (Business):** E-Mail/Passwort. Nur separat freigegebene Firmen dürfen wiederholen. Das Formular erstellt oder freigibt nie eine Firma.
- **Anonymes Stöbern:** Ohne Anmeldung sind aktuelle Fotos und Inserate sichtbar (keine Interaktion).
- **Token-Speicher:** `expo-secure-store` (mobil) bzw. `sessionStorage` (Web-Fallback).

### 1.2 Postgres (Datenbank)
- **Migrations:** 34 Dateien unter `one-app/supabase/migrations/`.
- **Aktuellste Migration:** `20260918120000_one_shot_test_trade.sql`.
- **Kern-Objekte:** `one_shot_entries` (Queue), `one_shot_photos`, `one_shot_listings` (Market), `one_shot_private.phone_claims`, Top-10-Schutz, Launch-Gate, Test-Trade-Guardrails.
- **Zeitbasis:** Alle Fristen (60 s, 24 h Sichtbarkeit, Launch) laufen über **gesperrte Serverzeit** (`clock_timestamp()`), nie über die Client-Uhr.
- **Zugriffsschutz:** Legacy-Storage-Writes blockiert, private Tabellen von öffentlichen Daten getrennt, `one_shot_private`-Funktionen für Anon/Authenticated revoked.

### 1.3 Storage (Fotos)
- **Bucket:** `one-shot-photos` (**privat**).
- **Format:** JPEG, **max. 10 MiB**.
- **Pfad-Schema:** `ACCOUNT_UUID/ENTRY_UUID.jpg`.
- **Zugriff:** Nur über **signierte URLs** (zeitlich begrenzt). Legacy-Write-Policies wurden entfernt.

### 1.4 Edge Functions
| Funktion | Zweck | Status |
| --- | --- | --- |
| `one-shot-image` | Foto-Upload/Verarbeitung (Manipulation, Integrität) | **aktiv** |
| `one-shot-scan` | Automatischer Sicherheits-Scan vor der Veröffentlichung (Sightengine), fail-open → Prüfliste | **neu (28.09.2026)** |
| `database-contracts` | Read-only Prüfungen der DB-Verträge (12 Checks) | **aktiv** |
| `one-shot-e2e` | End-to-End-Testlauf (opt-in, read-only) | **aktiv** |
| `push-outbox-dispatch` | Versand der Push-Nachrichten (Outbox) | aktiv (Legacy-Teile) |
| `revenuecat-webhook` | RevenueCat-Webhook | **Legacy** (Zahlungen deaktiviert) |
| `sponsor-pilot-admin` | Sponsor-Backoffice | **Legacy** (altes regionales Konzept) |
| `sponsor-self-service` | Sponsor-Self-Service | **Legacy** (altes regionales Konzept) |

### 1.5 Cron & Realtime
- **Cron:** `one-app-process-queue-timeouts` — läuft alle **10 s**, verarbeitet abgelaufene Queue-Zustände.
- **Realtime:** Queue-/Galerie-Updates werden an Clients gestreamt (5-s-Polling als Fallback in der App).

---

## 2. Expo / EAS (Build & Distribution)

- **EAS Project ID:** `13327fa2-37a2-4806-ad4f-3a2fdb32855a`
- **Bundle-ID / Package:** `com.enaff.oneapp` (iOS + Android)
- **Channels:** `development` · `preview` · `production`
- **Builds:** Development-Client (Android APK), Preview, Production.
- **Web-Preview:** `one-shot-worldwide.expo.app` (Expo-Web-Export).
- **Konfiguration:** `eas.json` (Build-Profile + Env), `app.json` (Expo-Meta, Plugins).

---

## 3. Push-Benachrichtigungen

- **Provider:** Expo Push / **FCM** (Android) + APNs (iOS).
- **Zweck:** „Du bist dran"-Benachrichtigung, wenn die 60 Sekunden starten.
- **Hinweis:** Auf Web ist Push nicht vollständig unterstützt (nur Warnung, kein Effekt).

---

## 3a. Moderation (neu, 28.09.2026)

- **Sightengine** (Frankreich/EU) — automatischer Bild-Scan vor der Veröffentlichung. Modelle: `nudity-2.1`, `violence`, `gore-2.0`, `offensive-2.0`, `self-harm`, `face-age`. Nur das Bild wird übermittelt, keine Nutzer-IDs. Auftragsverarbeitungsvertrag (DPA) mit Sightengine abschliessen, bevor echte Nutzerfotos gescannt werden.
- **Ausfallverhalten:** fail-open — ohne Scan-Ergebnis wird veröffentlicht und das Foto landet in der Prüfliste (`needs_review`).
- **Moderations-Oberfläche:** `admin/moderation.html` (lokal: `npm run admin` → `http://localhost:5500/moderation.html`). Zugang nur für Konten in `public.one_shot_moderators`.

---

## 4. App-Abhängigkeiten (Client)

### 4.1 Kern-Framework
- **Expo** ~57.0.22 · **React Native** 0.86.3 · **React** 19.2.3 · **TypeScript** (strict)
- **Navigation:** `@react-navigation/native` + `bottom-tabs`

### 4.2 Backend & Daten
- **`@supabase/supabase-js`** 2.103 — Auth, Postgres, Storage, Realtime, Edge Functions.

### 4.3 Sprache & Lokalisierung (neu)
- **`i18next`** 26.3.0 + **`react-i18next`** 17.0.8 — UI-Strings in **Englisch** und **Deutsch**.
- **`expo-localization`** — liest die Geräte-Sprache für die initiale Auswahl.
- **`@react-native-async-storage/async-storage`** — speichert die Sprachwahl pro Gerät (`one_app_language`).
- **Sprachumschalter:** im Account-Tab (English / Deutsch), Auswahl wird lokal gespeichert.

### 4.4 Kamera & Bild
- **`expo-image-picker`** — Foto aufnehmen / aus Bibliothek wählen.
- **`expo-image-manipulator`** — Aufbereitung vor dem Upload.

### 4.5 UI & Typografie
- **`lucide-react-native`** — Icons.
- **`@expo-google-fonts/dm-sans`** — Schriftart **DM Sans** (400/600/700), konsistent in App und Pitch-Deck.
- **`react-native-safe-area-context`**, **`expo-status-bar`**, **`expo-splash-screen`**.

### 4.6 Sonstige
- **`expo-secure-store`** — Token-Speicher.
- **`expo-location`** — optional (Standort, für künftige Kartenansicht).
- **`expo-notifications`** — Push.
- **`expo-device`**, **`expo-file-system`**, **`expo-camera`**.

---

## 5. Legacy / Inaktiv (noch im Code, aber nicht produktiv)

| Service | Status | Hinweis |
| --- | --- | --- |
| **RevenueCat** | Legacy | Zahlungen deaktiviert; API-Key noch in `eas.json` (`EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY`). Kein Preis, keine Abrechnung. |
| **PostHog** | Legacy | Analytics, nicht mehr aktiv genutzt. |
| **Sponsor-Stack** (pilot-admin, self-service, Kampagnen) | Legacy | Altes regionales Konzept; durch das globale One-Shot-Produkt ersetzt. |
| **Google Maps** | Optional | `react-native-maps` vorhanden, nicht zwingend für den Launch. |

---

## 6. Umgebungsvariablen

| Variable | Zweck | Wo |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase-Projekt-URL | `eas.json` (Build-Env), lokal `.env` |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public Anon-Key | `eas.json` (Build-Env), lokal `.env` |
| `EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY` | RevenueCat (Legacy) | `eas.json` |
| `ONE_APP_E2E_SECRET` | Secret für E2E-/Contract-Tests | nur serverseitig / CI, **nie** im Client |
| `SIGHTENGINE_API_USER` / `SIGHTENGINE_API_SECRET` | Zugang für den Bild-Scan | nur als Supabase-Function-Secret (`supabase secrets set`), **nie** im Client |

> **Sicherheit:** `.env` ist in `.gitignore` aufgenommen. Der Anon-Key ist public und durch Row-Level-Security geschützt. Service-Rolle und Secrets gehören **nie** in den Client.

---

## 7. Test- & Qualitätssicherung

- **`npm run test:all`** = Unit-Tests (60) + DB-Verträge (8, 1 skipped) + Typecheck (`tsc --noEmit`).
- **DB-Verträge:** `tests/databaseContracts.test.ts` prüft Migrations + Quelltext-Verträge (Launch-Gate, Top-10-Schutz, Storage-Blockade, RPC-Vollständigkeit).
- **Cloud-Tests (opt-in):** `npm run test:db:cloud` und `npm run e2e:cloud` gegen die deployte Umgebung (read-only).
- **i18n-Tests:** `tests/setup.ts` initialisiert echtes i18next (en/de); Komponenten nutzen einen `react-i18next`-Mock.

---

## 8. Zusammenfassung (Kern-Stack)

```
Expo / React Native (DM Sans, i18next en/de)
        │
        ▼
Supabase (Schweiz)
  ├─ Auth        → SMS/Twilio (privat, inaktiv) · E-Mail/Passwort (Firmen)
  ├─ Postgres    → 34 Migrations, Serverzeit, Top-10-Schutz, Launch-Gate
  ├─ Storage     → one-shot-photos (privat, JPEG ≤10 MiB, signierte URLs)
  ├─ Edge Fns    → one-shot-image, one-shot-scan, database-contracts, one-shot-e2e (+ Legacy)
  ├─ Cron        → one-app-process-queue-timeouts (10 s)
  └─ Realtime    → Queue/Galerie-Stream
        │
        ▼
Expo EAS (development/preview/production) · Push (FCM/APNs) · Web-Preview
```
