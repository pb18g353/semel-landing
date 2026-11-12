# ONE SHOT

Technische Produktdokumentation, Stand 6. November 2026. Der aktuelle Client ist eine globale One-Shot-App; ältere regionale Queue-, Karten- und Sponsor-Implementierungen bleiben für die Projekthistorie im Repository. Der öffentliche Launch hat keinen festen Termin und bleibt serverseitig gesperrt. Eine einzelne befristete Dev-Beta-Freigabe ist aktiv. Echte Zahlungen sind gesperrt.

## 1. Executive Summary & Value Proposition (Der Pitch)

- **Projektname:** **one shot.** Der sichtbare Name steht in [App.tsx](App.tsx); Paketname und Expo-Slug lauten `one-app`.
- **Tech Stack:** Expo 57, React Native 0.86, React 19, TypeScript, Supabase Auth/PostgreSQL/Storage/Edge Functions, Expo Camera/Notifications und EAS.
- **Das Problem:** In gewöhnlichen Feeds konkurrieren alle Beiträge gleichzeitig um Aufmerksamkeit. Individuelle Momente verlieren dadurch schnell an Sichtbarkeit, während es keine nachvollziehbare Reihenfolge für eine eigene Bühne gibt.
- **Die Lösung:** Eine globale Warteschlange gibt jeweils genau einer Person 60 Sekunden, um ein Foto aufzunehmen oder hochzuladen. Der Moment bleibt 24 Stunden öffentlich sichtbar; Galerie, Top 100 und Reaktionen machen ihn auffindbar. Ein regelgebundener Markt kann zwei wartende Positionen tauschen. Der einmalige Shot pro Privatkonto wird serverseitig abgesichert.
- **Der «Why Now?»:** Mobile Kamera, Push, Identität, Medienprüfung und transaktionale Datenbanklogik lassen sich in einem Produkt kombinieren. Der Code belegt eine technische Umsetzung, nicht bereits Produkt-Markt-Fit oder Umsatz. Die vorbereitete Beta soll diese Annahmen überprüfen.

## 2. Architektur & Tech-Stack

- **Frontend:** [App.tsx](App.tsx) stellt Auth-Session und Sprache wieder her; [OneShotScreen.tsx](src/screens/OneShotScreen.tsx) steuert die sichtbaren Bereiche. Expo liefert native Kamera-, Medien-, Push- und Build-Funktionen. Eine Web-Ausgabe ist ebenfalls konfiguriert.
- **Client-Service:** [oneShot.ts](src/lib/oneShot.ts) bündelt Supabase-Auth, RPC-Aufrufe, Storage-Uploads und Edge-Function-Aufrufe. [supabase.ts](src/lib/supabase.ts) verwendet auf Mobilgeräten SecureStore zur Session-Persistenz.
- **Backend:** Supabase PostgreSQL entscheidet über Berechtigung, Warteschlange, Deadlines, Veröffentlichung, Engagement und Tausch. Das One-Shot-Schema beginnt in [20260914000000_global_one_shot.sql](supabase/migrations/20260914000000_global_one_shot.sql). Row-Level-Security, eingeschränkte Tabellenrechte und Server-RPCs schützen die Geschäftsregeln; eine Client-Schaltfläche allein vergibt keine Rechte.
- **Medien und asynchrone Verarbeitung:** Fotos liegen in privatem Supabase Storage. [Edge Functions](supabase/functions) liefern kurzlebige signierte Bild-URLs, prüfen Uploads und versenden Push-Nachrichten aus einer Outbox; die Bildprüfung integriert Sightengine.
- **Aktive Grenzen:** Regulär benötigen Privatkonten eine bestätigte Telefonnummer; die kontrollierte Dev-Beta erlaubt zeitlich begrenzt freigegebene E-Mail-Konten ohne Telefonnummer. Die Datenbank untersagt derzeit echte Zahlungen. Ältere regionale Funktionen und die installierte RevenueCat-Abhängigkeit sind nicht als aktiver globaler Kauf-Flow zu verstehen.

## 3. Funktions-Deep-Dive (Feature-by-Feature)

### 3.1 Konto und Teilnahmeberechtigung

- **Funktionsname & Zweck:** E-Mail-/Passwort-Identität mit kontrolliertem Zugang zur aktiven Teilnahme; Gäste können öffentliche Inhalte ansehen.
- **User Flow:** Galerie oder Top 100 öffnen, im Profil registrieren oder anmelden, regulär die Telefonnummer einmalig per SMS am selben Konto bestätigen, danach die freigeschalteten Bereiche nutzen. Bereits angemeldete Phone-only-Konten können ihre bestehende UID um E-Mail und Passwort ergänzen.
- **Technische Umsetzung:** Supabase Auth in [oneShot.ts](src/lib/oneShot.ts), Session-Wiederherstellung in [App.tsx](App.tsx), öffentliche und private Tabs in [OneShotScreen.tsx](src/screens/OneShotScreen.tsx). Die telefonfreie Beta-Ausnahme wird serverseitig in [20261020020000_one_shot_phone_free_beta.sql](supabase/migrations/20261020020000_one_shot_phone_free_beta.sql) geprüft. E-Mail-Auto-Confirm in der Dev-Beta beweist keinen Postfachbesitz.
- **Freiwilliger @Benutzername:** Bestätigte Konten können im Profil einen eindeutigen Namen setzen und nach anderen Namen suchen. Nur explizit gesetzte Namen erscheinen; gesperrte und gegenseitig blockierte Konten bleiben aus den Treffern heraus. E-Mail und Telefonnummer bleiben privat. Die getrennte [Handle-Migration](supabase/migrations/20261106010000_one_shot_handles.sql) ist in der Dev-Cloud ausgerollt und in der Android-Preview-APK vom 06.11.2026 enthalten. `#` ist nicht Teil der Personensuche.

### 3.2 Globale Warteschlange und einmaliger Shot

- **Funktionsname & Zweck:** Einen knappen Veröffentlichungsplatz in nachvollziehbarer Reihenfolge vergeben.
- **User Flow:** Berechtigtes Konto tritt bei, sieht Position und Zahl der Wartenden, kann vor dem Turn austreten und erhält beim Start einen eigenen 60-Sekunden-Countdown.
- **Technische Umsetzung:** `join_one_shot`, `one_shot_state` und serverseitige Übergabe verwalten Einträge und Fristen; [LiveMoment.tsx](src/components/LiveMoment.tsx) zeigt den Zustand. `one_shot_accounts` speichert das dauerhafte Nutzungsrecht unabhängig vom Auth-Konto, und die Datenbank begrenzt parallele Turns.

### 3.3 Push und automatische Übergabe

- **Funktionsname & Zweck:** Wartende rechtzeitig informieren und den Turn ohne manuelle Zuteilung starten.
- **User Flow:** Beim Beitritt Push-Berechtigung erteilen, Vorwarnung erhalten und zum Start Kamera oder Upload öffnen.
- **Technische Umsetzung:** [notifications.ts](src/lib/notifications.ts) registriert ein Expo-Push-Token. Die Datenbank schreibt Nachrichten in eine Outbox; [push-outbox-dispatch](supabase/functions/push-outbox-dispatch) versendet sie. Expo Go ist kein Ersatz für die Push-Abnahme auf einem echten Gerät mit geeignetem Build.

### 3.4 Kamera, Upload und Veröffentlichung

- **Funktionsname & Zweck:** Während des eigenen Turns genau einen Moment bereitstellen.
- **User Flow:** Kamera oder Mediathek wählen, Foto innerhalb der Frist hochladen, Bestätigung abwarten; bei unklarem Netzwerkresultat den Wiederherstellungsweg nutzen.
- **Technische Umsetzung:** [OneShotScreen.tsx](src/screens/OneShotScreen.tsx) bedient Kamera und Picker. `uploadAndPublishOneShot` in [oneShot.ts](src/lib/oneShot.ts) skaliert auf 1080 Pixel Breite, komprimiert als JPEG, lädt unveränderlich in `one-shot-photos` hoch und ruft die Veröffentlichungs-RPC auf. Der Server prüft Turn und Deadline erneut.

### 3.5 Live-Moment, Galerie, Top 100 und eigene Fotos

- **Funktionsname & Zweck:** Aktuelles Foto und öffentliche Entdeckungsflächen anzeigen; eigene Veröffentlichungen wiederfinden.
- **User Flow:** Als Gast Galerie chronologisch oder Top 100 nach Stimmen öffnen; als berechtigtes Konto zusätzlich Live und «Mein Shot» nutzen. Ein Foto öffnet Details und Zähler.
- **Technische Umsetzung:** `one_shot_latest_photo`, `one_shot_gallery` und `one_shot_my_photos` liefern getrennte Ansichten. [OneShotScreen.tsx](src/screens/OneShotScreen.tsx) blendet abgelaufene Fotos aus öffentlichen Listen aus; [one-shot-image](supabase/functions/one-shot-image) gibt kurzlebige signierte Bild-URLs aus. 24 Stunden öffentliche Sichtbarkeit bedeuten nicht automatisch Löschung der gesamten Historie.

### 3.6 Ansichten und Abstimmungen

- **Funktionsname & Zweck:** Resonanz erfassen, ohne eine blosse Listendarstellung als Ansicht zu zählen.
- **User Flow:** Foto gezielt öffnen; als berechtigte Person ein fremdes, noch sichtbares Foto bewerten.
- **Technische Umsetzung:** [OneShotScreen.tsx](src/screens/OneShotScreen.tsx) erfasst eine View erst bei bewusst geöffneten Details. `engage_one_shot_photo` schreibt Views und Votes in `one_shot_engagements`; die Datenbank validiert die Aktion.

### 3.7 Simulierter Positionshandel

- **Funktionsname & Zweck:** Einen Kauf und den atomaren Tausch zweier wartender Plätze testen, ohne Geld zu bewegen.
- **User Flow:** Verkäufer hinter den geschützten ersten zehn Positionen inseriert einen Preis. Ein weiter hinten wartender Käufer sieht Preis und Gebühr, bestätigt den Testkauf und erhält die frühere Position.
- **Technische Umsetzung:** Markt-RPCs in [oneShot.ts](src/lib/oneShot.ts), Preis- und Testkaufregeln in [20260922120000_one_shot_market_pricing.sql](supabase/migrations/20260922120000_one_shot_market_pricing.sql) und Schutz der ersten zehn Plätze in [20260915030000_protect_top_ten_positions.sql](supabase/migrations/20260915030000_protect_top_ten_positions.sql). Der geschlossene Betatest kann temporäre Füllpositionen bereitstellen; zehn reale Tester benötigen dafür keine elf zusätzlichen eigenen Logins. Testhandel und Beta-Fenster sind derzeit geschlossen; echte Zahlungen sind technisch gesperrt.

### 3.8 Business-Plätze und Markenmomente

- **Funktionsname & Zweck:** Betreiberfreigegebenen Firmen eine vorbereitete Live-Veröffentlichung ermöglichen.
- **User Flow:** Firma meldet sich an, lädt Foto oder Video hoch, wartet auf Moderationsfreigabe, ordnet ein freigegebenes Medium einem passenden Platz zu und zeigt es während ihres Turns.
- **Technische Umsetzung:** [BrandContentPanel.tsx](src/components/BrandContentPanel.tsx) verwaltet Upload, Status und Zuordnung; [BrandMomentMedia.tsx](src/components/BrandMomentMedia.tsx) spielt Live-Medien ab. Die Serverregeln stehen in [20261013000000_one_shot_brand_content.sql](supabase/migrations/20261013000000_one_shot_brand_content.sql). Videos sind auf 30 Sekunden und 50 MiB begrenzt; Markenmomente erscheinen nicht in Galerie oder Top 100.

### 3.9 Meldungen, Blocks und Einsprüche

- **Funktionsname & Zweck:** Problematische Inhalte adressieren und Moderationsentscheidungen überprüfbar machen.
- **User Flow:** Fremdes Foto melden oder seinen Urheber blockieren, Blockliste im Profil verwalten; bei eigenem entferntem Inhalt oder einer Sperre Einspruch einreichen.
- **Technische Umsetzung:** UI und RPC-Aufrufe in [OneShotScreen.tsx](src/screens/OneShotScreen.tsx) und [oneShot.ts](src/lib/oneShot.ts); Datenmodell in [20260928000000_one_shot_moderation.sql](supabase/migrations/20260928000000_one_shot_moderation.sql), operative Prüfung in [moderation.html](admin/moderation.html).

### 3.10 Medienprüfung und Sprache

- **Funktionsname & Zweck:** Foto-Uploads prüfen und den Client auf Deutsch und Englisch zugänglich machen.
- **User Flow:** Foto hochladen; die Prüfung läuft im Veröffentlichungsablauf. Im Profil die Sprache wählen; die Auswahl bleibt lokal gespeichert.
- **Technische Umsetzung:** [one-shot-scan](supabase/functions/one-shot-scan) integriert Sightengine. Bei ausbleibendem Scan-Ergebnis kann die Veröffentlichung mit nachgelagerter Prüfung weitergehen: Das ist keine Garantie präventiv geprüfter Inhalte. [src/i18n](src/i18n) verwendet i18next, Gerätesprache und AsyncStorage.

## 4. User Interface & UX-Design-Philosophie

Der One-Shot-Client nutzt die Designrichtung **„Soft Pop“** (Entscheid 12.11.2026): warmes Pfirsich-Papier, weisse abgerundete Karten, Tinte als Textfarbe, Semel-Orange als Signalfarbe sowie Lila- und Limetten-Akzente. Display-Schrift ist Fredoka, Fliesstext Nunito. Primäre Buttons sind Tinten-Pillen, die Tab-Leiste ist eine schwebende Pille, der 60-Sekunden-Turn zeigt einen Countdown-Ring. Es gibt ein helles und ein dunkles Farbschema (`lightColors`/`darkColors` in [theme.ts](src/theme.ts)); im Profil wählt man System, Hell oder Dunkel, die Wahl wird per AsyncStorage gespeichert ([ThemeContext.tsx](src/ThemeContext.tsx)). Komponenten holen Farben über `useTheme()` und Styles über `themedStyles(...)`; Textkombinationen sind auf WCAG-AA-Kontrast geprüft (deshalb dunkle Schrift auf Orange). Die alten schwarz-gelben Tokens (`colors`) gelten nur noch für das Archiv.

Die Informationsarchitektur folgt der Berechtigung: Gäste beginnen bei Galerie und Top 100; Live, eigene Fotos und Markt erscheinen erst für berechtigte Konten. Im Live-Bereich dominieren Position, Timer und Aufnahmeaktion. Beschriftete Icons, Fehler- und Wiederholungszustände sowie Unterstützung für reduzierte Bewegung sind im UI-Code vorhanden; ein vollständiger Accessibility-Audit auf echten Geräten steht noch aus.

## 5. Setup & Developer Guide

**Voraussetzungen:** Git, eine zu Expo 57 kompatible aktuelle Node.js-LTS-Version mit npm und Zugang zu einem ausdrücklich freigegebenen Supabase-Entwicklungsprojekt. Für native Builds ist EAS erforderlich, für lokale Supabase-Datenbanktests eine funktionierende Docker-/Supabase-CLI-Umgebung.

```powershell
git clone https://github.com/pb18g353/ONE-APP-Projekt.git
cd ONE-APP-Projekt/one-app
npm ci
```

Vor dem Start `EXPO_PUBLIC_SUPABASE_URL` und `EXPO_PUBLIC_SUPABASE_ANON_KEY` lokal aus dem vorgesehenen Supabase-Projekt bereitstellen. [supabase.ts](src/lib/supabase.ts) verweigert einen unvollständig konfigurierten Start. **Nie einen Service-Role-Key in `EXPO_PUBLIC_*`, die App oder Git schreiben.** Ein Maps-Key in [app.config.js](app.config.js) ist optional und nicht Teil des aktuellen globalen Kern-Flows.

```powershell
npm run start
npm run web
npm run test:all
```

`npm run start` startet Expo; `npm run web` startet die Web-Variante. Für Kamera, SMS und Push sind echte Geräte und ein geeigneter nativer Build nötig. Weitere Testgruppen stehen in [package.json](package.json). Die Build-Profile in [eas.json](eas.json) verweisen derzeit auch unter `production` auf das Dev-Supabase-Projekt und sind **keine Produktionsfreigabe**. Cloud-E2E sowie `beta:open`, `beta:market` und `beta:reset` haben externe Datenwirkungen und gehören nicht zu gewöhnlichen lokalen Startbefehlen; die Voraussetzungen und Folgen stehen in [BETA-APK.md](../One%20APP/BETA-APK.md).

## 6. Ausblick & Roadmap

1. **Geschlossene Beta abnehmen:** Die zehn Dev-Konten sind angelegt; E-Mail-/Passwort-Login, Queue, Push, Kamera, Upload und simulierter Platztausch müssen mit der neuen Preview-Version auf echten Geräten geprüft werden. Die bisherige Freigabe gilt nur für das befristete Entwicklerkonto, nicht für die zehn Tester.
2. **Vertrauen und Betrieb absichern:** E-Mail-Besitz vor dem öffentlichen Start tatsächlich bestätigen; SMS-Zustellung und Kontowiederherstellung prüfen; Altersmodell, Moderationsverfahren, Datenschutz, Aufbewahrung, Monitoring und Backup/Restore festlegen.
3. **Produktannahmen messen:** Abschlussraten vom Beitritt bis zum Foto, Wartezeit, Wiederkehr in Galerie und Top 100 sowie Interesse am Positionshandel messen. Das validiert die Value Proposition; Markterfolg ist noch nicht belegt.
4. **Stripe Connect als Launch-Pflicht integrieren:** Preise, Gebührenverteilung, Business-Regeln, KYC, Auszahlungen, Refunds und Store-/Länderanforderungen klären. Echte Market-Zahlungen benötigen eine geprüfte Stripe-Connect-Integration und eigene Datenbankmigration; bis zur rechtlichen und technischen Abnahme bleibt der öffentliche Launch gesperrt.
5. **Release-Umgebungen trennen:** Dev und Produktion, Build-Profile, Schlüssel und Store-Metadaten separieren; danach iOS-Geräteabnahme, Accessibility-Audit und kontrollierten Launch durchführen.
