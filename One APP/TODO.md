# ONE App - TODO bis zum naechsten Teststand

<!-- markdownlint-disable MD013 -->

Stand: 21.10.2026

## Zielbild fuer die naechste Etappe

Der naechste belastbare Meilenstein ist ein vollstaendig testbarer One-Shot-Kreislauf mit zwei echten mobilen Konten: E-Mail-/Passwort-Anmeldung, einmalige SMS-Nummernbestaetigung, Queue, Foto, Vote, View und ein simulierter Positionskauf ohne Bank oder Echtgeld. Die bestehende Cloud bleibt Entwicklungsumgebung. Echtgeld bleibt technisch gesperrt.

## Build- und Teststrategie (08.10.2026)

- **Vor dem Build:** Produktregeln und offene Entscheidungen klaeren; Code, UI, Doku und serverseitige Aenderungen gebuendelt umsetzen. `npm run test:all`, Datenbank-/Cloud-E2E und Storage-HTTP pruefen. Diese Arbeiten benoetigen keine APK.
- **Gebundelter Geraetest:** Erst nach dem Code-Freeze einen neuen EAS-Preview-Build installieren und die offenen nativen P5-Szenarien in einem Testfenster abarbeiten: Queue/Push/Timeout, Kamera/Upload, Gallery/Votes, Offline sowie Hintergrund/Vordergrund und beide Geraetegroessen. Testkonten danach bereinigen.
- **Weitere Builds vermeiden:** Nach dem Preview-Build nur dann eine separate nummerierte/finale APK erzeugen, wenn sich seit dem getesteten Stand noch Code geaendert hat oder ein Release-Artefakt benoetigt wird. Kein Preview-Build fuer reine Dokumentations-, Entscheidungs- oder API-/Cloud-Arbeiten.

## Aktuelle naechste Schritte (Stand 21.10.2026)

**Auth-Update 21.10.2026:** E-Mail/Passwort-Registrierung und -Login fuer private Konten sowie einmalige SMS-Bestaetigung der Nummer sind implementiert. Ohne serverseitige Berechtigung sind nur Gallery und Top 100 sichtbar; das Profil bleibt erreichbar. Phone-only-Login gibt es im neuen Preview-Build nicht. Bestehende Phone-only-Testkonten nur vor Launch aus einer noch aktiven Session auf derselben UID umstellen oder bereinigen. Fuer die zehn kontrollierten Dev-Beta-Konten bleibt `mailer_autoconfirm=true`; E-Mail-Link-Bestaetigung vor dem oeffentlichen Launch getrennt abnehmen. Neuer Android-Preview-Kandidat `31d57f49` gebaut, noch nicht abgenommen oder verteilt; keine SMS versandt und keine Beta-Freigabe geoeffnet.

**Projektstand:** Der technische Kern, Cloud-E2E/Storage-HTTP-E2E und die Android-P5-Geraeteabnahme sind laut Checkpoint vom 08.10. abgeschlossen. Die aktuelle Preview-APK ist getestet; Testkonten und E2E-Fenster wurden bereinigt. Echtgeld bleibt gesperrt. Fuer die folgenden Entscheidungen und Cloud-Arbeiten ist kein neuer APK-Build erforderlich.

**Beta-Update 20.10.2026:** Die additive geschlossene Beta-Freigabe ist im Dev-Projekt deployed; Zeitfenster und Tester-Liste sind noch leer. Cloud-E2E nach Deploy gruen. Die Preview-APK vom 20.10. ist fertig, enthaelt aber noch den alten SMS-Login. [BETA-APK.md](BETA-APK.md) fuehrt SMS-Einrichtung, begrenzten Testbetrieb und Abschaltung auf; externe Tester stehen noch aus.

**Historischer Auth-Entwurf 20.10.2026 (durch 21.10. ersetzt):** Die damalige Planung sah eine SMS-Pflicht auch fuer Business vor. Aktuell brauchen Firmen nur bestaetigte E-Mail und Betreiberfreigabe, Privatkonten zusaetzlich eine einmalige SMS-Nummernbestaetigung. Die spaeteren additiven Auth-/Phone-free-Beta-Migrationen sind noch nicht deployed; die vorhandene APK enthaelt den neuen Ablauf nicht. Keine SMS durch den Agenten ohne Freigabe versenden.

**Historischer Plan 30-Tage-Testgruppe 20.10.2026:** Lokale Implementierung fuer zehn E-Mail-/Passwort-Konten ohne Nummer, befristete Dev-Allowlist, simulierten Market mit elf kurzfristigen Fuellpositionen sowie Wiederholungs-Reset ohne Loeschen der Auth-Konten vorbereitet. Der aktuelle Deployment- und Teststand steht im Dev-Beta-Abgleich vom 21.10. unten; kein Testfenster geoeffnet und keine Konten angelegt.

**Dev-Beta-Abgleich 21.10.2026:** Die beiden Auth-/Phone-free-Migrationen sind im Dev-Projekt angewendet, 24 Beta-pgTAP-Assertions mit Rollback bestanden. Allgemeiner Cloud-pgTAP-Lauf blockiert am vorhandenen Queue-/Foto-Bestand; diesen nicht loeschen. Erneuter lesender Check: alle zehn SimpleLogin-Aliase sind als Supabase-Auth-Konten vorhanden, E-Mail von Supabase als bestaetigt markiert, keine Nummer. Auto-Confirm bleibt fuer diese befristete Testgruppe an. Offen: E-Mail-Login und Reset auf echten Geraeten abnehmen; Testfenster und Echtgeld bleiben geschlossen. Alte Auth-Konten nicht pauschal loeschen (Telefon-Claims, Legacy-Fotos und Betreiberrollen vorhanden).

### P0 - Launch-Umfang und Compliance festlegen

- [ ] Start-Laender und Altersmodell entscheiden (18+ oder Minderjaehrige mit Schutzmechanismen); Fotos, Market, Moderation sowie Apple-/Google-Regeln einbeziehen.
- [ ] Moderationspflichten und Datenschutz konkretisieren: Nutzungsbedingungen, Datenschutzerklaerung, Retention/Loeschung, Kontakt fuer Meldungen, Behoerden-Meldeweg und DPA mit Sightengine.
- [ ] Entscheidungen und offene Rechtsfragen mit qualifizierter Beratung pruefen; keine Alters- oder Rechtsannahme als bereits bestaetigte Vorgabe behandeln.

### P1 - Einmalige SMS-Nummernbestaetigung abnehmen

- [ ] Fuer die zehn kontrollierten Dev-Beta-Konten E-Mail/Passwort-Login auf zwei Geraeten abnehmen; E-Mail-Link-Bestaetigung gesondert vor oeffentlichem Launch testen, da Dev-Auto-Confirm keinen Mailbox-Besitz beweist.
- [ ] Twilio und Supabase Phone Auth fuer die beschlossenen Start-Laender konfigurieren; Zugangsdaten nur direkt in den Dashboards hinterlegen.
- [ ] SMS-Budget, Sender, Rate Limits und Missbrauchsschutz festlegen.
- [ ] Auf zwei echten Geraeten OTP-Erfolg, falschen/abgelaufenen Code, erneuten Versand, Provider-/Netzfehler und App-Neustart testen.
- [ ] Kontowiederherstellung bei verlorener oder recycelter Nummer definieren und verifizieren, dass eine Telefonnummer keinen zweiten lebenslangen Shot erzeugt.
- [ ] Gast und nicht berechtigte Konten sehen nur Gallery und Top 100; Profil ist erreichbar, Live, Mein Shot und Market bleiben verborgen. Nach Nummernbestaetigung und serverseitiger Berechtigung erscheinen die privaten Tabs, bei freigegebenen Firmen ohne SMS.

### P2 - Market- und Geschaeftsregeln entscheiden

- [ ] Privatnutzer- und Brand-Preise, Waehrung sowie Gebuehren mit dem bestehenden simulierten Markt (Mindestpreis CHF 10, aktuell 10% Gebuehr) abstimmen. 100/1.000 USD sind bisher nur Beispiele.
- [ ] Festpreis gegen optionale Auktion entscheiden; bei Auktion Zeitstufen je Position, Queue-Verschiebungen und Ende vor dem angebotenen Turn spezifizieren.
- [ ] Entscheiden, ob Bewertungen benoetigt werden.
- [ ] Stripe Connect und Echtgeld-Zahlungen erst nach diesen Produkt-, Rechts- und Store-Entscheidungen planen. Payment-Gate bis zu ausdruecklicher Freigabe geschlossen lassen.

### P3 - Eigenes Brand-Content-Feature

- [x] Produktregeln bestaetigt (13.10.2026): vorbereitete Brand-Posts laufen den vollen 60-Sekunden-Turn; Brand-Posts erscheinen nur waehrenddessen, nicht in Gallery/Votes/Top 100 und nicht in einer Brand-Gallery; Nutzer koennen den Ton steuern; private Konten bleiben zunaechst Foto-only; Brand-Videos maximal 30 Sekunden.
- [ ] Technisches Videoprofil validieren: 30 Sekunden/50 MiB werden geprueft; iOS-Picker exportiert H.264 bis 1080p, Android garantiert hier noch keinen einheitlichen Codec oder eine Transkodierung. Die Abnahmematrix und `ffprobe`-Pruefung in [BRAND-CONTENT-FEATURE.md](BRAND-CONTENT-FEATURE.md#videoprofil-auf-echten-dateien-abnehmen) auf echten Geraeten und im Web ausfuehren; HEVC/AV1 nicht ohne Profilpruefung freigeben.
- [x] Wiederverwendung bestaetigt: ein unveraendertes, freigegebenes Werbevideo darf mehreren spaeteren Brand-Slots zugeordnet werden; Video-Dateien werden nach der letzten geplanten Ausstrahlung entfernt.
- [ ] Aufbewahrungsfrist fuer Reporting- und Audit-Metadaten festlegen; die Medienloeschung darf die fuer Queue und Reporting benoetigten minimalen Metadaten nicht ungeplant entfernen.
- [x] Additive Backend-Migration `20261013000000_one_shot_brand_content.sql` und Loesch-Hotfix `20261013010000_one_shot_brand_retired_media_delete.sql` am 13.10.2026 auf dem Supabase-Dev-Projekt deployed.
- [x] Business-Client fuer Foto/Video-Upload, Status, Wiederholung, Ad-Slot-Zuordnung und Loeschen nach letzter geplanter Ausstrahlung; private Nutzer bleiben Foto-only.
- [x] Signierte Medienauslieferung, aktiver Live-Brand-Moment und stumm startender Player mit Ton-/Pause-Steuerung umgesetzt. Brand-Beitraege bleiben aus Gallery, Votes und Top 100 heraus.
- [x] Moderationsoberflaeche um manuelle Brand-Foto-/Video-Pruefung erweitert; Videos ueber 30 Sekunden bzw. groesser 1080p koennen nicht freigegeben werden.
- [ ] Automatische Video-Pruefung/Transkodierung fuer Android und externe Medienanbieter evaluieren. Bis dahin bleibt Brand-Medienfreigabe manuell und fail-closed.
- [x] Unit-/Contract-/pgTAP-Faelle fuer Upload, Review, Broadcast, Signaturgrenzen und Loeschung ergaenzt; App-Suite gruen.
- [x] Geschuetztes Cloud-E2E mit Brand-Szenarien bestanden (13.10.2026): 22 Fixtures; prepared/live Slots, Freigabe, Zeitfenster, Gallery-Ausschluss, Wiederverwendung und Loeschung gruen. Inventory-Proof: Queue 0→0, Fotos 7→7, Brand-Dateien 0→0, 0 Fixture-Konten; E2E-/Payment-Testflags danach geschlossen.
- [ ] pgTAP-Ende-zu-Ende lokal ausfuehren (Docker/Postgres fehlt auf diesem Rechner); Migration ist bereits auf dem Dev-Projekt deployed.

### P4 - Betriebs- und Plattformreife

- [ ] Vollstaendigen Accessibility-Audit auf echten Geraeten abschliessen: Screenreader, Fokus, Kontrast, Textskalierung, Touchziele und reduzierte Bewegung.
- [ ] Monitoring/Alarmierung und einen dokumentierten, getesteten Backup-/Restore-Ablauf fuer Datenbank und Storage einrichten.
- [ ] Rate Limits sowie Mehrkonten-/Bot-Schutz unter Last fuer SMS, Votes, Views, Queue und Market pruefen.
- [ ] Produktnamen rechtlich pruefen; anschliessend Domain, Paketmetadaten, Icons, Splash und Store-Texte aktualisieren.
- [ ] iOS-Geraetetest sowie Apple-Developer-/Store-Konfiguration und Release-Build durchfuehren.

### P5 - Launch vorbereiten

- [ ] Launch-Generalprobe anhand eines Runbooks durchfuehren: Testmodus aus, Payment-Gate geschlossen, SMS/Push aktiv, Launchzeit Europe/Zurich korrekt, Monitoring besetzt und Rollback-Verantwortung geklaert.
- [ ] Webversion als Vorschau betreiben; Push- und Kameraeinschraenkungen im Web nicht als Ersatz fuer die native Abnahme werten.

## Decks fuer die aktuelle ONE SHOT App (Stand 21.09.2026)

**Entscheidung (21.09.2026):** Das bestehende Sponsor-MVP-Deck (`ONE-APP-SPONSOR-MVP.html/.pdf`) basiert auf dem alten regionalen Konzept (SPONSOR-MVP.md: regionale Queue, CHF 12/Min) und bleibt als solches archiviert. Das Pitch-Deck (`ONE-APP-ONE-SHOT-PITCH.html/.pdf`) ist bereits fuer die aktuelle ONE SHOT App und bleibt unveraendert. Neu benoetigt werden zwei Decks fuer die **aktuelle** App (weltweite Queue, 1 Person, 60 Sekunden, Start 01.01.2027 00:01):

**Erledigt (22.09.2026):** Durch das Kombi-Deck `canva-pitch/ONE-APP-ONE-SHOT-DECK.html/.pdf` ersetzt (ganze App + beide Use-Cases + Geschaeftsmodell in einem Deck). Separate MVP-/Sponsor-Decks entfallen.

- [x] ~~**MVP-Deck (neu):**~~ ersetzt durch Kombi-Deck. 8 Slides, 16:9, App-Look (weiss, #246BFD, DM Sans, abgerundete Karten). Inhalt: aktuelle ONE SHOT App — globale Queue, 60 Sekunden, Galerie 24h, Top 100, Market mit simuliertem Test-Trade, Launch 01.01.2027. Screenshots: bestehende `assets/oneshot-*.png` (helles, aktuelles Design).
- [x] ~~**Sponsor-Deck (neu):**~~ ersetzt durch Kombi-Deck. 8 Slides, gleicher Look. Sponsoring-Konzept fuer die aktuelle ONE SHOT App (Konzept morgen festlegen, z. B. Marken-Moment / gesponserter Slot in der globalen Queue — nicht das alte regionale Konzept).
- [x] Kombi-Deck im Browser verifiziert (1600x900), PDF exportiert, README aktualisiert. Urspruenglich: Beide Decks im Browser verifizieren (1600x900), PDFs exportieren (Edge headless, Temp-Pfad ohne Leerzeichen + Move-Item), `canva-pitch/README.md` aktualisieren, commit + push.

## Prioritaet 0 - Testbasis schaffen

- [x] Geschuetzten E2E-Testmodus implementiert (18.09.2026): Edge Function `one-shot-e2e` mit 5-Gate-Autorisierung (Operator-JWT + `x-e2e-secret` + Dev-Projekt + DB-Flag + Zeitfenster), fail-closed. Laeuft nie ueber einen Service-Role-Key im Client.
- [x] Test-Fixtures automatisiert: 13 temporaere verifizierte Admin-Konten (Fake-Nummer + `phone_confirm: true`, kein SMS) + 1 Business-Konto; wartende Queue, zwei veroeffentlichte Fotos, Market ab Position 11, bereinigbares Storage-Material.
- [x] Launch-Gate kontrolliert behandelt: keine dauerhafte Aenderung des Launchdatums 01.01.2027; E2E-Testfenster wird vom Lauf explizit geoeffnet, in `finally` wieder geschlossen und laeuft bei einem Crash automatisch ab (`one_shot_settings.e2e_enabled`/`e2e_enabled_until`).
- [x] Cleanup-Nachweis eingebaut: `e2e_cleanup` (inkl. `phone_claims`), Storage-Loeschung, Auth-Konto-Loeschung und Inventory-Proof (Queue/Storage vor = nach, 0 Fixture-Konten uebrig).
- [x] Vor und nach dem ersten Cloud-E2E `npm run test:all` und einen Bestandscheck ausgefuehrt (18.09.2026): 60 Unit-Tests + 8 DB-Vertraege + typecheck gruen, Inventory-Proof bestanden (Queue/Storage vor = nach, 0 Fixture-Konten).

**P0-Status (18.09.2026): ABGESCHLOSSEN.** Migration `20260918000000_one_shot_e2e.sql` und Edge Function `one-shot-e2e` sind auf der Cloud deployed, `ONE_APP_E2E_SECRET` ist als Function-Secret gesetzt, das Operator-Konto ist angelegt und registriert. Der erste Cloud-E2E-Lauf (`npm run e2e:cloud`) ist erfolgreich durchgelaufen: 14 Fixtures, 2 Fotos, 2 Engagements, Market-Settlement (Position 11→12, Top-10-Schutz intakt), Business-Check (kann beitreten, darf nicht verkaufen), Inventory-Proof bestanden.

## Prioritaet 1 - Kleine UI-Bereinigung

- [x] `WORLDWIDE`-Label: bewusst BEHALTEN (Nutzerentscheid 16.09.2026, FOMO-Effekt). Kein Entfernen.
- [x] Header-Overflow-Schutz implementiert (18.09.2026): `flexShrink` + `numberOfLines` auf dem Titel, `flexShrink: 0` auf den Aktionen; Web-Check bestanden.
- [x] Header auf kleinen Displays (320px) geprueft und behoben (21.09.2026): Web-Check bei 320px Breite zeigte, dass der Titel "one shot." abgeschnitten wurde ("one sh…"). Fix: Heading-Größe 30→26px, Header-Padding 20→16px, Gap 12→10px. Danach kein Overflow mehr (Titel vollständig, Aktionen intakt). Nativer Android-Check bleibt Teil von P5.
- [x] Konsistente App-Komponenten eingefuehrt (18.09.2026): zentrale `Button`-Komponente (Primary/Secondary, Pressed-State, Icons), Karten-Design (surface, Radius 12, Padding 16) ueber alle Tabs, Market-Kauf-Button durch klaren Text-Hinweis ersetzt, Account-Inputs mit Labels und Fokus-Zustand.
- [x] Texte auf Englisch vereinheitlicht (18.09.2026): Audit bestaetigt, dass alle UI-Texte bereits Englisch sind.
- [x] Deutsch wird aktiv angeboten (21.09.2026): Vollständige i18n-Integration (i18next + react-i18next) mit Englisch und Deutsch; Sprachumschalter im Account-Tab (English/Deutsch), Auswahl wird pro Gerät gespeichert (AsyncStorage), initiale Sprache aus Geräte-Lokalisierung. Alle UI-Strings (App, Tabs, Header, Queue, Live, Gallery, Top 100, My Shot, Market, Account, Detail, Buy, Errors) in beiden Sprachen. Tippfehler im de-Bundle behoben ("DEIN TUR" → "DEIN TURN").

**P1-Status (21.09.2026): ABGESCHLOSSEN.** 60 Unit-Tests + 8 DB-Vertraege + typecheck gruen. Header-Check auf 320px bestanden (Fix: Heading 26px, Padding 16px). Deutsch wird angeboten und end-to-end im Web verifiziert (Sprachumschalter, Persistenz, alle Tabs). Offen: nativer Android-Header-Check (Teil von P5).

**UI-Nacharbeit aus dem Geraetetest (05.10.2026):**
- [x] Business-Passwort im Loginformular per zugaenglicher Schaltflaeche anzeigen/verbergen.
- [x] Angemeldete E-Mail bzw. Telefonnummer im Account-Bereich anzeigen.
- [x] Versehentliche Copy-Schreibweise korrigiert und Business-Rejoin als erneuten Warteschlangenbeitritt praezisiert.

## Prioritaet 2 - E-Mail-Login und einmalige SMS-Bestaetigung abnehmen

- [ ] Supabase-E-Mail-Bestaetigung pruefen/aktivieren (Auto-Confirm historisch an); Registrierung, Link und erneuten E-Mail-/Passwort-Login auf echten Geraeten abnehmen.
- [ ] Twilio als Anbieter fuer die einmalige SMS-Nummernbestaetigung (`phone_change`) in Supabase abnehmen. Zugangsdaten ausschliesslich direkt im Anbieter-/Supabase-Dashboard eingeben, nie in Chat, Git oder App-Bundle. Kein Phone-only-Login im Launch-Client.
- [ ] SMS-Budget, Laenderfreigaben, Sender, Rate Limits und Missbrauchsschutz festlegen. Fuer den ersten Test mindestens Schweiz und die tatsaechlich verwendete Testnummer freigeben.
- [ ] Auf zwei echten Geraeten testen: E-Mail-Registrierung/Login, E.164-Eingabe am selben Konto, OTP-Versand, korrekter/falscher/abgelaufener Code, erneuter Versand und E-Mail-Login nach App-Neustart ohne neue SMS.
- [ ] Verifizieren, dass eine bereits gebundene Nummer kein zweites Auth-Konto fuer einen weiteren lebenslangen Shot freigibt; vorhandene Phone-only-Testkonten vor Launch migrieren oder bereinigen.
- [x] Clientseitig lokalisierte Meldungen fuer Provider-5xx, Netzfehler, Rate Limit, abgelaufenen und ungueltigen Code implementiert und getestet (08.10.2026).
- [ ] Diese Fehlerfaelle mit aktivem SMS-Provider Ende-zu-Ende abnehmen.
- [ ] Recovery- und Supportprozess fuer verlorene Nummern, recycelte Nummern und Account-Loeschung definieren.

## Prioritaet 3 - Votes und Views mit echten Konten testen

- [x] Mit Nutzer A ein sichtbares Testfoto erstellen und mit Nutzer B dessen Detailansicht oeffnen (23.09.2026, Cloud-E2E: p1 veroeffentlicht, p3 oeffnet Detailansicht).
- [x] Bestaetigen: Das Laden von Live/Gallery/Top 100 zaehlt keinen View; erst bewusstes Oeffnen der Detailansicht zaehlt genau einen View pro verifiziertem Konto (23.09.2026, Cloud-E2E).
- [x] Bestaetigen: Wiederholtes Oeffnen durch Nutzer B erhoeht den View-Zaehler nicht erneut; Eigenaufrufe bleiben ohne Zaehlerwirkung (23.09.2026, Cloud-E2E).
- [x] Bestaetigen: Nutzer B kann genau einmal voten; erneutes Voten ist idempotent, Eigenvote ist gesperrt und anonyme Nutzer koennen nicht voten (23.09.2026, Cloud-E2E).
- [x] Bestaetigen: Top 100 wird ausschliesslich nach Votes sortiert. Views bleiben sichtbar, veraendern die Rangfolge aber nicht (23.09.2026, Cloud-E2E: photo2 mit 8 Views/0 Votes rangiert unter photo1 mit 1 Vote).
- [x] Ablauf pruefen: Nach 24 Stunden kein neuer Vote/View fuer Fremde, Foto verschwindet aus der oeffentlichen Gallery und bleibt fuer den Eigentuemer unter My Shot sichtbar (23.09.2026, Cloud-E2E via Backdate-Simulation von `visible_until`).
- [x] Zaehler nach Detailaktion ohne App-Neustart aktualisieren und Verhalten bei zwei fast gleichzeitigen Geraeteaktionen pruefen (23.09.2026, Cloud-E2E: zwei parallele Votes werden beide genau einmal gezahlt).

**P3-Status (23.09.2026): ABGESCHLOSSEN (serverseitig, Cloud-E2E).** Alle 7 Punkte sind als 13 Verifikationen in der Edge Function `one-shot-e2e` automatisiert und der Cloud-Lauf (`npm run e2e:cloud`) ist gruen. Offen (Teil von P5): nativer Abgleich auf zwei echten Android-Geraeten (Detail-oeffnung feuert den View, App-Neustart, Offline).

## Prioritaet 4 - Market ohne Bank testbar machen

- [x] Einen klar gekennzeichneten `Test trade`-Ablauf bauen. Kein Preis, keine Karte, keine Bank und kein vorgetaeschtes Echtgeld; Ergebnis ist nur eine simulierte Zahlungsautorisierung in der Cloud-Entwicklungsumgebung.
- [x] Die Simulation ausschliesslich serverseitig und fail-closed freischalten: Operator-/Testmodus, Entwicklungsprojekt und explizites Feature-Flag muessen gleichzeitig gelten. Produktion und normale Clients duerfen keine Autorisierung erzeugen.
- [x] Market-Karten vervollstaendigen: aktuelle Position, eigener/fremder Eintrag, Testkauf-Aktion, Bestaetigungsdialog, Erfolgs-/Fehlerzustand und Refresh nach Tausch.
- [x] Den atomaren 2er-Tausch Ende-zu-Ende pruefen: Kaeufer verbessert sich, Verkaeufer uebernimmt den alten Kaeuferplatz, Anzahl Queue-Eintraege bleibt gleich.
- [x] Top-10-Schutz pruefen: Positionen 1 bis 10 sind weder inserierbar noch kaufbar; Position 11 ist der erste handelbare Platz. Nachruecken eines Inserats in die Top 10 schliesst es.
- [x] Regeln pruefen: nur wartende Eintraege, kein Selbstkauf, Kaeufer muss hinter dem Verkaeufer stehen, Firmen duerfen kaufen aber nie verkaufen, privat nur ein Verkauf, nach erstem Kauf nie verkaufen.
- [x] Konkurrenzfaelle testen (23.09.2026, Cloud-E2E): zwei Kaeufer fuer dasselbe Inserat (genau 1 Gewinner, Verlierer blockiert, 1 Authorization), Positionsaenderung waehrend Bestaetigung (stale Authorization wird von `swap_positions`-Re-Validierung blockiert, Listing bleibt open), Wiederholung nach Netzabbruch (Retry auf soldes Listing blockiert, keine 2. Authorization) und idempotentes Settlement (erneutes Fulfill ist No-Op).
- [x] Jede Testautorisierung sichtbar als Simulation markieren und revisionsfaehig protokollieren; Cleanup und Deaktivierung des Testmodus pruefen.
- [x] Preislogik, Mindestpreis und Provision serverseitig umgesetzt (22.09.2026, **simuliert**): Verkaeufer setzt Preis selbst (kein Cap), Mindestpreis CHF 10, 10% Gebuehr (0–50% konfigurierbar), Abrechnung `seller_net = price - fee`. Migration `20260922120000_one_shot_market_pricing.sql` (cloud-deployed 22.09.2026). UI mit Preis-Input + Fee-Aufstellung, i18n EN/DE.
- [ ] Privatnutzer- und Brand-Preise getrennt festlegen und umsetzen. Die Beispiele 100 $ / 1.000 $ sind noch keine beschlossenen Preise oder Waehrungsregeln; mit Mindestpreis, Gebuehr und dem bestehenden simulierten Market abstimmen.
- [ ] Optionale Biete-/Auktionsvariante gegen Festpreis entscheiden und spezifizieren. Offen sind positionsabhaengige Zeitstufen (insbesondere fuer Platz 11), Queue-Verschiebungen und ein Ablauf, der vor dem angebotenen Turn endet. Bereits festgelegt: kein Chat/keine Verhandlung, Gleichstand nach zuerst serverseitig registriertem Gebot, kein Rueckzug.
- [x] Keine Chat-/Verhandlungsfunktion (Nutzerentscheid 07.10.2026). Eine Bewertungsfunktion ist nicht vorhanden.
- [ ] Entscheiden, ob eine Bewertungsfunktion kuenftig benoetigt wird.
- [ ] Echtgeld-Zahlungen mit Stripe Connect pruefen und planen: Onboarding/KYC, Settlement/Auszahlungen, Gebuehren, Webhooks/Idempotenz, Refunds/Disputes, Laender, Store-Regeln, Steuern und rechtliche Einordnung. Bis dahin bleibt das echte Payment-Gate gesperrt.

**P4-Status (23.09.2026): Kern + E2E + Konkurrenzfaelle ABGESCHLOSSEN.** Migration `20260918120000_one_shot_test_trade.sql` auf der Cloud deployed: `one_shot_settings.test_trade_enabled` (Default `false`, fail-closed), `test_trade_one_shot_position(p_listing_id)` (security definer, 10 Guardrails, simulierter 2er-Tausch ueber `swap_positions`, `provider_reference = 'sim-…'`) und `one_shot_test_trade_enabled()` (read-only, anon + authenticated). Client: `buyOneShotPosition` + `getOneShotTestTradeEnabled`. Market-UI: Buy-Button pro fremdem Inserat, Bestaetigungs-Modal, Test-Trade-Hinweis, konditionale Titel/Texte. E2E-Erweiterung fuer den user-scoped RPC (Pricing) erledigt (23.09.2026, Cloud-Lauf gruen). **Konkurrenzfaelle (23.09.2026, Cloud-E2E):** Race (2 Kaeufer → 1 Gewinner), Stale-Settlement (Re-Validierung blockiert), Retry nach Netzabbruch (kein Double-Settlement), idempotentes Settlement (No-Op) — alle 9 Checks gruen. Offen: nur die Echtgeld-Entscheidung (Zahlungsanbieter, Settlement, Refunds, Store-Regeln, Steuern, Recht).

**P4-Preis-Status (23.09.2026):** Preis-/Gebuehrenlogik serverseitig umgesetzt (simuliert) — Migration `20260922120000_one_shot_market_pricing.sql`, Client `listOneShotPosition(price?)` + `getOneShotMarketPricing()`, UI mit Preis-Input und Fee-Aufstellung. 63 Unit + 8 DB-Vertraege + typecheck gruen. **Cloud-deployed 22.09.2026** (zusammen mit `20260922000000_one_shot_ad_slots.sql` via `supabase db push`; zwei SQL-Bugs nur in der Cloud typgeprueft und gefixt: `make_interval` bigint-Cast + `order by ticket`, Commit `8a33e81`). Kombi-Deck Slide 08 entsprechend aktualisiert (10%, Mindestpreis CHF 10). **E2E-Pricing (23.09.2026):** `one-shot-e2e` um Pricing-E2E erweitert (RPC-Check, Negativ-Check Interest-only, Positiv-Check fee=10/seller_net=90, `test_trade_enabled` set/clear). Cloud-E2E `npm run e2e:cloud` erfolgreich, Inventory-Proof bestanden.

## Prioritaet 5 - Kompletter mobiler Kernflow

- [x] Ein-Geraet-Ablauf mit zwei Business-Konten auf echtem Android: A wartet hinter B, erhaelt nach Uebergabe die Push und sein 60-Sekunden-Turn startet (05.10.2026; Push-Verzoegerung ca. 5 Sekunden).
- [x] Zwei-Geraete-Ablauf: A aktiv, B erhaelt Vorwarnung, A publiziert, Bs 60 Sekunden starten automatisch und B erhaelt Push (Nutzerbericht 08.10.2026).
- [x] Timeout-Uebergabe an den naechsten Wartenden und Re-Join des abgelaufenen Business-Kontos hinten geprueft (Nutzerbericht 08.10.2026).
- [x] Basis-Kameraaufnahme und Foto-Upload auf echtem Android funktionieren (05.10.2026).
- [x] Neue In-App-Einmal-Kamera auf echtem Geraet geprueft; Ausloeser mittig/stumm, direkte Publikation ohne Retake-Vorschau (Nutzerbericht 08.10.2026).
- [x] Bildauswahl, Berechtigungsabbruch, langsames Netz, Upload nahe Deadline und Wiederaufnahme eines bereits hochgeladenen Fotos geprueft (Nutzerbericht 08.10.2026).
- [x] Android Latest/Gallery/Top 100, Vote-Sortierung, Eigenvote-Sperre und Push-Ausfall geprueft; Push blockierte Queue/Turn nicht (Nutzerbericht 08.10.2026).
- [x] Storage-HTTP-E2E mit echter JPEG-Datei (08.10.2026): Upload, Publikation, kurzlebiger Bildlink, fremder Entwurf gesperrt und abgelaufener oeffentlicher Zugriff gesperrt; Cloud-Cleanup-/Inventory-Proof bestanden.
- [x] Sessionwechsel A/B, Views/Votes, idempotente Wiederholung, Sessionerhalt nach App-Neustart sowie Offline-/Online- und Market-Smoke-Test auf dem Geraet (05.10.2026). Offline-/Market-Einzelbeobachtungen wurden nicht protokolliert.
- [x] Hintergrund/Vordergrund waehrend Queue, Upload und Detailansicht geprueft (Nutzerbericht 08.10.2026).
- [x] EAS-Preview-Build `508fd447-e787-4044-9c66-b295e8373c87` abgeschlossen und lokal verifiziert (08.10.2026); APK `one-app/apk/one-app-preview-20261008.apk`, SHA256 `9B5F3D831DED383EB02546C11ABD2B9A8D45C1EDB5518D77A91373E1650AB1E5`.
- [x] Diese Preview-APK auf mindestens zwei Android-Geraetegroessen getestet; nativen Headercheck bei 320 px, Kamera und uebrige P5-Punkte gebuendelt abgenommen (Nutzerbericht 08.10.2026).
- [x] `device-test-cleanup.mjs` nach allen erfolgreichen Tests ausgefuehrt (08.10.2026, vom Nutzer bestaetigt); Testkonten/DB-Daten bereinigt und E2E-Fenster geschlossen.
- [ ] Web weiter als Vorschau betreiben. Push ist dort eingeschraenkt; Kamera-, Push- und Deadline-Abnahme bleibt nativ.

**Abgeschlossen vor dem Preview-Build (ohne neue APK moeglich):**
- [x] Bildaussetzer beim 5-Sekunden-Refresh behoben (08.10.2026): Bei temporaeren Abruffehlern bleibt das zuletzt geladene Bild sichtbar; der Verbindungsfehler wird weiterhin angezeigt.
- [x] Refresh-Regressionstest ergaenzt und `npm run test:all` ausgefuehrt (08.10.2026): 94 Unit-Tests, 9 DB-Vertraege (1 uebersprungen) und Typecheck gruen.
- [x] `npm run e2e:cloud` gegen die freigegebene Entwicklungsumgebung ausgefuehrt (08.10.2026); Cleanup-/Inventory-Proof bestanden.
- [x] Storage-HTTP-E2E ohne APK in den bestehenden Cloud-Runner integriert und bestanden (08.10.2026): echter JPEG-Upload, fremder Entwurf gesperrt, kurzlebiger signierter Link, echter JPEG-Download und abgelaufener oeffentlicher Zugriff gesperrt.

**Historischer Geraetestand (05.10.2026):** Damals wurde der Ein-Geraet-Kernflow auf SM-S921B mit der Preview vom 29.09. bestanden. Die danach offenen Punkte wurden laut Nutzer mit der neuen Preview am 08.10. ebenfalls getestet; Details siehe `P5-GERAETETEST.md`.

**Aktueller Zwischenstand (08.10.2026):** Commit `0fcc100` ist auf `origin/master`; P5-Geraeteabnahme laut Nutzer erfolgreich und Cleanup abgeschlossen. Bild-Refresh, Storage-HTTP-E2E, OTP-Fehlermapping und Accessibility-Verbesserungen sind getestet. EAS-Build `508fd447-e787-4044-9c66-b295e8373c87` ist abgeschlossen; APK und SHA256 stehen oben. Twilio-/Stripe-Integration sowie offene Produkt-, Rechts- und Launchentscheidungen bleiben offen.

## Prioritaet 6 - Sicherheit, Betrieb und Launch

- [x] Moderation vor oeffentlichem Launch definiert und gebaut (28.09.2026, **Code fertig, noch NICHT deployed**): Melden (9 Gruende, 1x pro Konto/Foto, Rate Limit), Auto-Ausblenden ab 3 verschiedenen Meldungen bzw. sofort bei "Gefaehrdung Minderjaehriger", Pruefliste fuer Betreiber (`admin/moderation.html`), Entfernen mit Begruendung, Konto-Sperre (befristet/dauerhaft), Blockieren, Einspruch (bei Team: anderer Moderator entscheidet), automatischer Scan vor Veroeffentlichung (Sightengine, fail-open → Pruefliste), Audit-Log. Migration `20260928000000_one_shot_moderation.sql`, Edge Function `one-shot-scan`.
- [x] Moderation ausgerollt (29.09.2026): Migration gepusht, `one-shot-scan` + `one-shot-e2e` deployed, `npm run e2e:cloud` gruen inkl. 28 Moderations-Checks.
- [x] Moderation aktiviert (29.09.2026): Sightengine Free Tier + Secrets gesetzt, erster Moderator eingetragen, `admin/moderation.html` Login getestet. Offen: erster echter Scan und Moderationsablauf auf dem Geraet (P5).
- [ ] Moderation rechtlich abrunden: Nutzungsbedingungen mit Liste verbotener Inhalte, oeffentliche Kontaktadresse fuer Meldungen ohne Konto (DSA Art. 16), Meldeweg an Behoerden (fedpol) fuer Missbrauchsdarstellungen, DPA mit Sightengine, spaeter Transparenzbericht aus dem Audit-Log.
- [ ] Jugendschutz rechtlich klaeren: globale 18+-Beschraenkung oder Zulassung Minderjaehriger mit Schutzmechanismen; Ziel-Laender, oeffentliche Fotos, Moderation, Datenschutz, Market sowie Apple-/Google-Vorgaben beruecksichtigen. Keine Altersgrenze ohne Pruefung als Rechtsfakt festlegen.
- [ ] Datenschutz und Retention festlegen: Loeschung von Bildern, Accounts, Telefonnummer-Bindungen, Votes/Views, Backups und signierten URLs; Datenschutzerklaerung und Nutzungsbedingungen erstellen.
- [ ] Monitoring und Alarmierung fuer Queue-Cron, Push-Outbox, Edge Functions, Storage, SMS-Kosten und ungewoehnliche Vote/View-Aktivitaet einrichten.
- [ ] Backup-/Restore-Prozess fuer Datenbank und Storage dokumentieren und mindestens einmal in einer getrennten Umgebung testen.
- [ ] Rate Limits und Mehrkonten-/Bot-Schutz unter Last testen; insbesondere SMS, Votes, Views, Queue-Beitritt und Market.
- [ ] Barrierefreiheit pruefen: Screenreader-Namen, Kontrast, Fokus, Textskalierung, Touchziele und reduzierte Bewegung.
- [x] Queue-Countdowns fuer Screenreader in EN/DE lokalisiert (08.10.2026); vollstaendiger Accessibility-Audit bleibt offen.
- [x] Statische Kontrast-/Touchziel-Pruefung: Eingabe-Platzhalter auf 5,36:1 verbessert; Profilzugriff, Gallery-Segmente und Queue-Anmeldeaktion auf mindestens 44 px gesetzt (08.10.2026).
- [x] Modals respektieren die Systemeinstellung „Bewegung reduzieren“; Regressionstest deckt alle vier Modals ab (08.10.2026).
- [ ] Endgueltigen Produktnamen rechtlich pruefen; danach App-Name, Domain, Paketmetadaten, Icons, Splash und Store-Texte aktualisieren.
- [ ] iOS-Geraetetest, Apple-Developer-/Store-Konfiguration und Release-Build nachholen.
- [ ] Launch-Generalprobe mit festem Runbook: Testmodus aus, Payment-Gate zu, SMS/Push aktiv, Launchzeit/Zeitzone korrekt, Monitoring besetzt und Rollback-Verantwortung geklaert.

## Historische Reihenfolge (Stand 17.09.2026)

> Diese fruehere Planung ist durch die aktuelle To-do-Liste oben ersetzt.

1. Geschuetzten Cloud-E2E-Testmodus und reproduzierbare Fixtures planen/implementieren (P0) — erledigt (18.09.2026).
2. Vote/View-E2E durchfuehren und gefundene UI-/Refreshfehler beheben (P3) — erledigt (23.09.2026, Cloud-Lauf gruen).
3. Banklose Market-Simulation implementieren und alle Handelsregeln Ende-zu-Ende testen (P4) — Kern + E2E-Pricing + Konkurrenzfaelle erledigt (23.09.2026); offen: nur die Echtgeld-Entscheidung.
4. Vollstaendigen Queue-/Push-/Upload-Ablauf abnehmen (P5).
5. SMS-Anbieter konfigurieren und echten OTP-Login mit zwei Geraeten testen (P2) — bewusst erst am Schluss, wenn die App grundsaetzlich fertig ist (Nutzerentscheid 17.09.2026).
6. Sicherheit, Betrieb und Launch (P6).

## Bereits erledigt und nicht erneut offen

- [x] Cloud-Migrationen fuer globale Queue, direkte Uebergabe, Launch-Gate, Gallery und Top-10-Schutz ausgerollt.
- [x] Top 100 im Client fest auf Votes gesetzt; Views sind nur Statistik.
- [x] 90 App-Tests, 8 lokale DB-Vertragstests und 158 Cloud-pgTAP-Assertions bestanden.
- [x] Installierbare Android-Preview-APK vom 16.09.2026 erstellt.
- [x] Externe Webversion unter [one-shot-worldwide.expo.app](https://one-shot-worldwide.expo.app) bereitgestellt und mobil geprueft.

## Pitch-Deck (Stand 21.09.2026 — neuer Look)

- [x] One-Shot-Pitch-Deck im **neuen Look** neu erstellt (21.09.2026): `One APP/canva-pitch/ONE-APP-ONE-SHOT-PITCH.html` (8 Slides, 16:9, sehr einfach erklaernd). Design passt exakt zur App: weisser Hintergrund, App-Blau `#246BFD`, Schriftart DM Sans, abgerundete Karten, Phone-Mockups mit echtem App-Design.
- [x] PDF-Export neu erzeugt: `One APP/canva-pitch/ONE-APP-ONE-SHOT-PITCH.pdf` (Edge Headless `--print-to-pdf`, 8 Seiten, 1:1 mit dem HTML).
- [x] 4 aktuelle App-Screenshots aufgenommen (390x844): `assets/oneshot-live.png`, `oneshot-gallery.png`, `oneshot-market.png`, `oneshot-account.png`.
- [x] `canva-pitch/README.md` aktualisiert (neuer Look dokumentiert, altes Sponsor-Deck als archiviert markiert).
- [ ] Deck in Canva importieren und final anpassen: Schriften/Umbrueche pruefen und Kontaktdaten ergaenzen.

## Services & Abhaengigkeiten (Stand 21.09.2026)

- [x] Vollständige Services-/Abhängigkeits-Doku erstellt: `One APP/SERVICES.md` (Supabase Schweiz: Auth/Postgres/Storage/Edge Functions/Cron/Realtime, Expo EAS, Push/FCM, Client-Abhängigkeiten inkl. i18n, Legacy/Inaktiv, Umgebungsvariablen, Test-Setup, Kern-Stack-Übersicht).
- [x] Bestätigt: Zahlungen bleiben deaktiviert (Interest-only + simulierter Test-Trade), Launch-Gate 01.01.2027 00:01 Europe/Zurich unverändert.
