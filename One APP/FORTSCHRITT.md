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

Zuletzt aktualisiert: 09.09.2026
