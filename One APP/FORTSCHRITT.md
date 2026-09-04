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
- [x] Electric-Dark-Farbsystem mit getrennter CTA-, Live- und Sponsor-Semantik umgesetzt
- [x] Datenabhaengige Kennzeichnung gesponserter Feed-Momente vorbereitet

---

## Naechste Schritte
- Google-Cloud-Billing aktivieren und eingeschraenkten Maps-Android-Key als EAS-Variable hinterlegen (optional; Fallback bleibt aktiv)
- Design/UX: Galerie, Karte, Shop, Konto und Kamera auf das gemeinsame System umstellen; Splash Screen verfeinern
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

## Namensfindung - Stoppstand 04.09.2026

- Gesucht wird ein einfacher, global nutzbarer Name mit vier bis sechs Buchstaben, idealerweise hoechstens zwei Silben und guter Aussprache auf Deutsch und Englisch.
- `Miyoa` ist ausgeschlossen: aktive marokkanische Modemarke mit exakter `.com` und Social-Media-Praesenz.
- `Miyra` ist ausgeschlossen: bestehende Marke `MIYRA` fuer Yoga-Produkte sowie hohe Verwechslungsgefahr mit Mira, Myra, Miraa und Miyara.
- `Namiq` ist ausgeschlossen: etablierter aserbaidschanischer Maennername, uneindeutige internationale Aussprache und belegte Kern-Domains.
- `Mioya` ist der einzige verbleibende Kandidat, aber noch nicht beschlossen: meist drei Silben, Verwechslungsgefahr mit Miya/Moya, `.com` als Premium-Domain fuer rund USD 2.888 und bestehende Verwendung als Name einer Aquarienpflanze.
- Vor einer Umbenennung ist fuer `Mioya` oder einen neuen Favoriten eine formelle Markenpruefung erforderlich. Die bisherige Recherche ist nur eine Vorpruefung.
- App-Metadaten, Paket-/Bundle-IDs und Assets bleiben bis zur endgueltigen Namensentscheidung unveraendert.
- Wiederaufnahmepunkt: Entweder `Mioya` formell pruefen oder neue Kandidaten suchen, die das Zwei-Silben-Ziel besser erfuellen.

## Designreferenz - Galerie

- Bevorzugte Richtung fuer die spaetere Galerie-Ueberarbeitung: Swiss Neo-Brutalism mit kantigem Gen-Z-Charakter.
- Kernelemente: schwarzer Hintergrund, scharfe weisse 2px-Rahmen um Fotokacheln, fette rohe Typografie und Acid Yellow (`#E2FF00`) fuer Tag-Pills und gezielte Akzente.
- Referenzprompt: "Mobile photo gallery app UI design in Swiss Neo-Brutalism style. High contrast black background, sharp 2px white borders on photo tiles, bold raw typography, acid yellow (#E2FF00) tag pills, edgy Gen-Z mobile layout."
- Dies ist eine vorgemerkte Designrichtung und noch keine umgesetzte UI-Aenderung.

## Projekt-Ordner
- Code:       C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\one-app\
- Anleitung:  C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\ANLEITUNG.md
- Fortschritt: C:\Users\pb18g353\Github Copilot Projekte\One App Projekt\One APP\FORTSCHRITT.md

---

Zuletzt aktualisiert: 04.09.2026
