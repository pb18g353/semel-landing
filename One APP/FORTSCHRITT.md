# ONE App - Projektfortschritt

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
| 3b | EAS Build & Deploy | Abgeschlossen |
| 4 | App Grundstruktur bauen | Ausstehend |
| 5 | Queue & Push Logic | Ausstehend |
| 6 | Kamera & Foto-Upload | Ausstehend |
| 7 | Monetarisierung (RevenueCat) | Ausstehend |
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
- [x] Verbindung getestet (Web-Version funktioniert auf localhost:8081)

---

## Phase 3b - EAS Build & Deploy (Abgeschlossen)
- [x] EAS CLI installiert (global)
- [x] Expo Account eingeloggt (@enaff)
- [x] EAS Projekt verknuepft: @enaff/one-app (ID: 13327fa2-37a2-4806-ad4f-3a2fdb32855a)
- [x] eas.json erstellt (development, preview, production Profile)
- [x] android.package gesetzt: com.enaff.oneapp
- [x] expo-dev-client installiert
- [x] expo-updates installiert & konfiguriert
- [x] react-native-web, react-dom, @expo/metro-runtime installiert (Web-Support)
- [x] @expo/ngrok installiert (Tunnel - funktioniert nicht im Uni-Netz)
- [x] Development Build 1 erstellt (ohne expo-updates)
- [x] Development Build 2 erstellt (MIT expo-updates) - APK auf Handy installiert
- [x] EAS Update gepusht (Branch: development, Message: "Initial app version")
- [x] Update Channel "development" erstellt und verbunden
- [ ] Preview Build erstellen (startet direkt ohne Dev Server)

## EAS Infos
- Expo Dashboard: https://expo.dev/accounts/enaff/projects/one-app
- GitHub Repo: https://github.com/pb18g353/ONE-APP-Projekt.git
- Update URL: https://u.expo.dev/13327fa2-37a2-4806-ad4f-3a2fdb32855a
- Letzter Build (Dev): https://expo.dev/accounts/enaff/projects/one-app/builds/5d7949e5-1967-439f-8fd4-1943e3c1db40

## Naechste Schritte (Weitermachen hier!)
1. Preview Build erstellen (eas build --profile preview --platform android)
   - Startet direkt ohne Dev Server, empfaengt OTA Updates
   - Alte APK deinstallieren, neue installieren
2. Oder: Dev Build nutzen - App oeffnen, "Fetch update" tippen
3. Danach: Phase 4 beginnen (App Grundstruktur, Queue-Logik, Kamera-Screen)

## Befehle zum Merken
- App starten (Web):     npx expo start --web
- Update pushen:         eas update --branch development --message "Beschreibung"
- Neuer Build:           eas build --profile preview --platform android --non-interactive
- EAS Login:             eas login

## Projekt-Ordner
- Code:        C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\one-app\
- Anleitung:   C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\ANLEITUNG.md
- Fortschritt: C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\FORTSCHRITT.md

---

Zuletzt aktualisiert: 06.05.2026