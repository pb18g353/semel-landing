# Canva-Import

> Stand 06.11.2026: Die aktuelle A4-Fassung liegt eine Ebene hoeher als `ONE-APP-ONE-SHOT-DECK.html` und `ONE-APP-ONE-SHOT-DECK.pdf`. Die beiden vorherigen PDF-Fassungen liegen hier als `ONE-APP-ONE-SHOT-DECK-AKTUALISIERT.pdf` und `ONE-APP-ONE-SHOT-DECK-2026-11-05.pdf`. Die folgenden Abschnitte dokumentieren historische Decks.

## Dateien

### ONE SHOT Founder Pitch (21.10.2026, drei Formate)

- `ONE-APP-ONE-SHOT-ELEVATOR.md`: Drei Saetze fuer spontane Gespraeche.
- `ONE-APP-ONE-SHOT-ELEVATOR.pdf`: gestaltete A4-Fassung zum Weitergeben; `ONE-APP-ONE-SHOT-ELEVATOR.html` ist die bearbeitbare Druckvorlage.
- `ONE-APP-ONE-SHOT-ONE-PAGER.md`: direkt nutzbarer E-Mail-Text mit Betreff; ebenso fuer Notion geeignet.
- `ONE-APP-ONE-SHOT-ONE-PAGER.pdf`: gestaltetes A4-Handout fuer Termine und E-Mail-Anhaenge; `ONE-APP-ONE-SHOT-ONE-PAGER.html` ist die bearbeitbare Druckvorlage.
- `ONE-APP-ONE-SHOT-INVESTOR-PITCH.pptx`: eigenes, editierbares 10-Folien-Deck fuer Termine mit Sprechernotizen. `one-app/scripts/generate-investor-pitch.py` baut es mit `python-pptx` neu.

Die drei Fassungen beschreiben dieselbe Produktthese. Zehn Dev-Konten sind vorbereitet, aber noch keine nachgewiesene Traction; die Beta und echte Zahlungen bleiben geschlossen. Das technische Executive-Deck und das White Paper unten sind eigenstaendige Praesentationen.

### ONE SHOT Executive Brief (21.10.2026, Python-PowerPoint)

- `ONE-APP-ONE-SHOT-EXECUTIVE.pptx`: 10 editierbare 16:9-Folien mit Sprechernotizen, im ruhigen Corporate-White-Paper-Stil. Das Deck fordert die Geräte-Beta zur Abnahme an; es behauptet weder Produkt-Markt-Fit noch offene Echtgeldzahlungen.
- `ONE-APP-ONE-SHOT-EXECUTIVE.md`: Folieninhalt im angefragten Zwei-Stufen-Format; das ausführbare Skript `one-app/scripts/generate-executive-deck.py` baut die PPTX mit `python-pptx==1.0.2` neu.

### ONE SHOT White Paper (21.10.2026, PowerPoint)

- `ONE-APP-ONE-SHOT-WHITEPAPER.pptx`: 13 editierbare 16:9-Folien im hellen White-Paper-Stil (Produktregeln, Architektur, Features, Beta-Status und Roadmap). Faktenstand 21.10.2026; das Dev-Testfenster und echte Zahlungen sind geschlossen.
- Generator: `one-app/scripts/generate-whitepaper-deck.mjs` mit `pptxgenjs` als Dev-Abhaengigkeit. Im Ordner `one-app` nach `npm ci` mit `npm run deck:whitepaper` neu erzeugen. Die Datei wird wieder hier im Praesentationsordner geschrieben.

### One-Shot-Kombi-Deck (Haupt-Deck, 22.09.2026 — ganze App + Pitch)

- `ONE-APP-ONE-SHOT-DECK-2026-11-05.pdf`: vorherige A4-Fassung des 10-Slide-Decks; erklaert die **gesamte ONE SHOT App** und dient gleichzeitig als **Pitch**. Enthaelt **beide Use-Cases** (normale Nutzer und Marken/Sponsoren) sowie das **Geschaeftsmodell**.
- `ONE-APP-ONE-SHOT-DECK.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export (Edge/Chrome Headless `--print-to-pdf` oder Browser-Druck mit Hintergrundgrafiken).
- Verwendet die bestehenden App-Screenshots `assets/oneshot-live.png`, `oneshot-gallery.png`, `oneshot-market.png` (hell, aktuelles Design).

**Beide Use-Cases:** (1) **Nutzer ↔ Nutzer** — Positionen im Market tauschen (ab Position 11, Top 10 geschuetzt, Kauf tauscht genau 2 wartende Positionen, nach erstem Kauf nie wieder verkaufen). (2) **Marke → Nutzer** — eine Marke kauft die Position eines Nutzers als Werbe-Position; die Marke zahlt den Nutzer **direkt**, nie die Plattform.

**Geschaeftsmodell (bewusst anpassbar, keine erfundenen Umsaetze):** Die Plattform nimmt **10% Gebuehr pro Transaktion** (sowohl Nutzer-Trade als auch Marken-Deal; serverseitig konfigurierbar, CHECK 0–50%). Marken zahlen nie direkt die Plattform. **Der Nutzer setzt den Preis fuer seine Position selbst**; ein Mindestpreis von **CHF 10** schuetzt den Wert, eine harte Obergrenze gibt es bewusst nicht (der Markt reguliert sich selbst). Beispiel: Position fuer CHF 100 verkauft → Nutzer erhaelt CHF 90, ONE SHOT erhaelt CHF 10. Aktuell simuliert (ohne Echtgeld), echte Zahlungen ab Launch. Gebuehrensatz und Mindestpreis sind bewusst anpassbar.

**Prime-Time-Punkt (Slide 06):** Weil die Queue global ist, ist immer irgendwo auf der Welt Abend — die Zielgruppe ist in der Prime Time. Welche Zeiten/Regionen am aktivsten sind, wird ab Launch gemessen (bewusst keine erfundenen Zahlen).

**Design (passt exakt zur App):** weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans, abgerundete Karten in `#F5F6F8`, Phone-Mockups mit echtem App-Design.

Slides: 01 Cover "Ein Foto. Ein Leben lang." · 02 Die Idee (1 Foto, 60 Sekunden, 1x im Leben) · 03 So funktioniert's (4 Schritte) · 04 Galerie & Top 100 (24h, Top 100, 1 Vote) · 05 Market — zwei Use-Cases (Nutzer↔Nutzer, Marke→Nutzer) · 06 Fuer Marken (2/h, 24/Tag, 29 Abstand, FCFS) · 07 Schon gebaut (3 Screenshots) · 08 Das Geschaeftsmodell (10% pro Trade, Mindestpreis CHF 10, Beispiel) · 09 Der Start (01.01.2027, 00:01) · 10 Bereit? (Roadmap + Kontakt).

### One-Shot-Pitch (aktuell, 21.09.2026 — neuer Look)

- `ONE-APP-ONE-SHOT-PITCH.pdf`: 8-Slide-Deck (16:9) fuer den direkten Canva-Import; erklaert das globale One-Shot-Produkt in sehr einfacher Sprache. Druckflaeche und Designflaeche sind identisch, damit keine Inhalte abgeschnitten werden.
- `ONE-APP-ONE-SHOT-PITCH.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export (Edge/Chrome Headless `--print-to-pdf` oder Browser-Druck mit Hintergrundgrafiken).
- `assets/oneshot-live.png`, `oneshot-gallery.png`, `oneshot-market.png`, `oneshot-account.png`: aktuelle App-Screenshots (390x844) fuer die Slides.

**Design (passt exakt zur App):** weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans (wie in der App), abgerundete Karten in `#F5F6F8`, Phone-Mockups mit echtem App-Design.

Slides: 01 Cover "Ein Foto. Ein Leben lang." · 02 Die Idee (1 Foto, 60 Sekunden, 1x im Leben) · 03 So funktioniert's (4 Schritte) · 04 Warum anders (Knappheit) · 05 Die Regeln (4 Regeln) · 06 Schon gebaut (3 Screenshots) · 07 Der Start (01.01.2027, 00:01) · 08 Bereit? (Kontakt).

### One-Shot-MVP-Deck (neu, 22.09.2026 — aktuelle ONE SHOT App)

- `ONE-APP-ONE-SHOT-MVP.pdf`: 8-Slide-Deck (16:9) fuer den direkten Canva-Import; beschreibt das MVP der aktuellen globalen ONE SHOT App (globale Queue, 60 Sekunden, Galerie 24h, Top 100, Market/Test-Trade, Launch 01.01.2027 00:01). Druckflaeche und Designflaeche sind identisch.
- `ONE-APP-ONE-SHOT-MVP.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export (Edge/Chrome Headless `--print-to-pdf` oder Browser-Druck mit Hintergrundgrafiken).
- Verwendet die bestehenden App-Screenshots `assets/oneshot-live.png`, `oneshot-gallery.png`, `oneshot-market.png` (hell, aktuelles Design).

**Design (passt exakt zur App):** weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans, abgerundete Karten in `#F5F6F8`, Phone-Mockups mit echtem App-Design.

Slides: 01 Cover "Ein Foto. Ein Leben lang." · 02 Das Produkt (1 Foto, 60 Sekunden, 1x im Leben) · 03 So funktioniert's (4 Schritte) · 04 Galerie & Top 100 (24h, Top 100, 1 Vote) · 05 Market & Positionshandel (ab Position 11, 2 Positionen, nie wieder verkaufen) · 06 Schon gebaut (3 Screenshots) · 07 Der Start (01.01.2027, 00:01) · 08 Was kommt als Nächstes (Roadmap + Kontakt).

### One-Shot-Sponsor-Deck (neu, 22.09.2026 — aktuelle ONE SHOT App)

- `ONE-APP-ONE-SHOT-SPONSOR.pdf`: 8-Slide-Deck (16:9) fuer den direkten Canva-Import; beschreibt das Sponsoring-Konzept der aktuellen globalen ONE SHOT App: **Marken-Werbepositionen** (gesponserter Slot in der globalen Queue). Druckflaeche und Designflaeche sind identisch.
- `ONE-APP-ONE-SHOT-SPONSOR.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export (Edge/Chrome Headless `--print-to-pdf` oder Browser-Druck mit Hintergrundgrafiken).
- Verwendet die bestehenden App-Screenshots `assets/oneshot-market.png`, `oneshot-live.png`, `oneshot-gallery.png` (hell, aktuelles Design).

**Konzept (bewusst NICHT das alte regionale Konzept):** Eine Marke kauft eine Queue-Position als Werbeposition. Globale Dichte-Regeln: max. 2 Werbepositionen pro Stunde, 24 pro Tag (ueber alle Marken), min. 29 Slots Abstand, first come first served. Simulierter Kauf (ohne Echtgeld).

**Design (passt exakt zur App):** weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans, abgerundete Karten in `#F5F6F8`, Phone-Mockups mit echtem App-Design.

Slides: 01 Cover "Deine Marke. Ein Moment. Weltweit." · 02 Die Idee (1 Slot, 1 Marke, weltweite Sicht) · 03 So funktioniert's (4 Schritte) · 04 Die Regeln (2/h, 24/Tag, 29 Abstand, FCFS) · 05 Nutzererlebnis (24h, Top 100, einmalig) · 06 Warum wertvoll (Knappheit, Fokus, Reichweite) · 07 Schon gebaut (3 Screenshots) · 08 Bereit? (Roadmap + Kontakt).

### Sponsor-MVP-Deck (altes regionales Konzept, archiviert)

> **Archiviert (22.09.2026):** Alle Dateien dieses Decks liegen jetzt in `archiv/`. Das regionale Konzept wurde durch die globale ONE SHOT App ersetzt.

- `archiv/ONE-APP-SPONSOR-MVP.pdf`: 8-Slide-Deck (16:9); erklaert das regionale Sponsor-MVP (gesponserter Live-Moment, Self-Service, Preismodell, Pilot) in einfacher Sprache.
- `archiv/ONE-APP-SPONSOR-MVP.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export (Edge/Chrome Headless `--print-to-pdf` oder Browser-Druck mit Hintergrundgrafiken).
- `assets/sponsor-moment.png`, `assets/sponsor-queue.png`, `assets/sponsor-studio-light.png`: neue Light-Mockups (390x844) im aktuellen App-Design; Masterdatei `mockups-light.html` (drei Phone-Mockups, per Playwright als PNG exportiert).

**Design (passt exakt zur App):** weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans, abgerundete Karten in `#F5F6F8`; der "Gesponserter Moment" ist in Champagne Gold (`#B98A2E`) gekennzeichnet.

Slides: 01 Cover "Ein Moment. Eine Region. Eine Marke." · 02 Die Idee (1 Region, 1 Zeitfenster, 1 Partner) · 03 So funktioniert's (5 Schritte) · 04 Nutzererlebnis (4 Schritte + Screenshots) · 05 Sponsor Self-Service (Sponsor Studio) · 06 Messbare Wirkung (5-Stage-Funnel) · 07 Pilot-Preismodell (5 Tarifstufen, CHF 12/Min) · 08 Pilotangebot + Kontakt.

### Sponsor-Deck (altes regionales Konzept, archiviert)

> **Archiviert (22.09.2026):** Alle Dateien dieses Decks liegen jetzt in `archiv/`. Das regionale Konzept wurde durch die globale ONE SHOT App ersetzt.

- `archiv/ONE-APP-SPONSOR-DECK-FINAL.pdf`: 16:9-Version des Sponsor-Decks; Druckflaeche und Designflaeche sind identisch, damit keine Inhalte abgeschnitten werden.
- `archiv/ONE-APP-SPONSOR-DECK-VOLLSTAENDIG.pdf` und `archiv/ONE-APP-SPONSOR-DECK.pdf`: vorherige Ausgaben, nur aus Kompatibilitaetsgruenden enthalten.
- `archiv/ONE-APP-SPONSOR-DECK.html`: editierbare Masterdatei fuer lokale Vorschau und erneuten PDF-Export.
- `assets/`: weitere App-, Sponsor-Studio- und Backoffice-Screenshots (altes Konzept).

## Canva

1. In Canva **Design erstellen** und **Datei importieren** waehlen.
2. `../ONE-APP-ONE-SHOT-DECK.pdf` (aktuelles Kombi-Deck) oder ein historisches Pitch-Deck aus diesem Archiv hochladen.
3. Nach dem Import Schriften und Umbrueche kurz kontrollieren.
4. Optional echte Partnerlogos und finale Kontaktdaten ergaenzen.

Die Decks verwenden bewusst keine erfundenen Reichweiten, Conversion-Raten oder Umsatzprognosen.
