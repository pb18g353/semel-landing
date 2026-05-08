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
| 3 | Supabase einrichten | In Arbeit |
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

## Naechste Schritte
- Phase 5: Push Notifications (wenn User dran ist)
- Phase 7: Monetarisierung (RevenueCat)
- Phase 8: App Store einreichen
- App auf Handy testen (npx expo start, QR-Code scannen)

## Projekt-Ordner
- Code:       C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\one-app\
- Anleitung:  C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\ANLEITUNG.md
- Fortschritt: C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\FORTSCHRITT.md

---

Zuletzt aktualisiert: 08.05.2026