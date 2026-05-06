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

## Phase 3 - Supabase (teilweise abgeschlossen)
- [x] Account bei supabase.com erstellt
- [x] Projekt "one-app" erstellt - Region: Schweiz
- [x] SQL-Schema eingespielt (alle Tabellen: users, queue, slots, photos, purchases, sponsored_slots)
- [x] Realtime aktiviert fuer: photos, queue, slots
- [x] Storage Bucket "photos" erstellt (public)
- [x] Storage Policies gesetzt (lesen: alle, schreiben: authentifizierte User)
- [x] API Keys in .env Datei eingetragen
- [ ] Verbindung testen (npx expo start, dann App auf Handy testen)

## Naechste Schritte (Weitermachen hier!)
1. Terminal oeffnen in: C:\Users\micro\Github Copilot Projekte\one-app
2. Befehl: npx expo start
3. QR-Code mit Expo Go scannen
4. Pruefen ob die 3 Tabs erscheinen (Aktuell, Datenbank, Karte)
5. Danach: Phase 3 Verbindungstest & Phase 4 beginnen (Queue-Logik, Kamera-Screen)

## Projekt-Ordner
- Code:       C:\Users\micro\Github Copilot Projekte\one-app\
- Anleitung:  C:\Users\micro\Github Copilot Projekte\One APP\ANLEITUNG.md
- Fortschritt: C:\Users\micro\Github Copilot Projekte\One APP\FORTSCHRITT.md

---

Zuletzt aktualisiert: 10.04.2026