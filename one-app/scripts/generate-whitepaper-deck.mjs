import { fileURLToPath } from 'node:url';
import pptxgen from 'pptxgenjs';

const deck = new pptxgen();
deck.layout = 'LAYOUT_WIDE';
deck.author = 'ONE SHOT | Technische Projektdokumentation';
deck.subject = 'ONE SHOT: White-Paper-Deck zum Produkt- und Entwicklungsstand';
deck.title = 'ONE SHOT | White Paper';
deck.lang = 'de-CH';
deck.theme = { headFontFace: 'Arial', bodyFontFace: 'Arial', lang: 'de-CH' };

const palette = {
  background: 'F8FAFC', white: 'FFFFFF', ink: '0F172A', muted: '475569',
  blue: '2563EB', pale: 'EFF6FF', border: 'CBD5E1', line: 'E2E8F0',
};
const width = 13.333;
const height = 7.5;
const total = 13;
const output = fileURLToPath(new URL('../../One APP/canva-pitch/ONE-APP-ONE-SHOT-WHITEPAPER.pptx', import.meta.url));

function text(slide, value, x, y, w, h, options = {}) {
  slide.addText(value, {
    x, y, w, h, margin: 0, fontFace: 'Arial', fontSize: 13,
    color: palette.ink, breakLine: false, valign: 'mid',
    ...options,
  });
}

function base(number, title, thesis, layout) {
  const slide = deck.addSlide();
  slide.background = { color: palette.background };
  slide.addShape(deck.ShapeType.rect, {
    x: 0, y: 0, w: width, h: 0.075, line: { color: palette.blue }, fill: { color: palette.blue },
  });
  text(slide, 'ONE SHOT  /  TECHNICAL WHITE PAPER', 0.64, 0.27, 6.3, 0.25,
    { fontSize: 10, bold: true, color: palette.blue, charSpacing: 1.2 });
  text(slide, '21.10.2026   |   V1.0   |   TECHNISCHE PROJEKTDOKUMENTATION', 7.1, 0.27, 5.55, 0.25,
    { fontSize: 9.2, align: 'right', color: palette.muted });
  text(slide, title, 0.64, 0.72, 11.9, 0.52, { fontSize: 25, bold: true });
  text(slide, thesis, 0.64, 1.32, 11.92, 0.55, { fontSize: 15, color: palette.muted, valign: 'top' });
  text(slide, layout.toUpperCase(), 0.64, 1.94, 11.9, 0.2,
    { fontSize: 9, bold: true, color: palette.blue, charSpacing: 0.9 });
  slide.addShape(deck.ShapeType.line, {
    x: 0.64, y: 7.02, w: 12.05, h: 0, line: { color: palette.border, width: 0.8 },
  });
  text(slide, 'DOKUMENTEN-VERSION V1.0   |   PROJEKT-CODE ONE-APP   |   INTERN – ENTWURF',
    0.64, 7.12, 10.4, 0.19, { fontSize: 9, color: palette.muted });
  text(slide, `${String(number).padStart(2, '0')} / ${total}`, 11.8, 7.12, 0.89, 0.19,
    { fontSize: 9, color: palette.muted, align: 'right' });
  return slide;
}

function panel(slide, x, y, w, h, heading, entries, reference = '') {
  slide.addShape(deck.ShapeType.rect, {
    x, y, w, h, rectRadius: 0, line: { color: palette.border, width: 0.8 },
    fill: { color: palette.white },
  });
  slide.addShape(deck.ShapeType.rect, {
    x, y, w: 0.055, h, line: { color: palette.blue }, fill: { color: palette.blue },
  });
  text(slide, heading.toUpperCase(), x + 0.22, y + 0.2, w - 0.45, 0.32,
    { fontSize: 12.5, bold: true, color: palette.blue });
  const usable = h - (reference ? 1.12 : 0.79);
  const slot = usable / entries.length;
  entries.forEach(([label, detail], index) => {
    const rowY = y + 0.66 + index * slot;
    text(slide, [{ text: `${label}  `, options: { bold: true } }, { text: detail }],
      x + 0.22, rowY, w - 0.46, slot - 0.08,
      { fontSize: 12.3, valign: 'top', breakLine: false, fit: 'shrink' });
  });
  if (reference) {
    slide.addShape(deck.ShapeType.line, {
      x: x + 0.22, y: y + h - 0.43, w: w - 0.44, h: 0,
      line: { color: palette.line, width: 0.6 },
    });
    text(slide, reference, x + 0.22, y + h - 0.34, w - 0.45, 0.2,
      { fontSize: 9.2, color: palette.muted, fit: 'shrink' });
  }
}

function columns(number, title, thesis, left, right) {
  const slide = base(number, title, thesis, 'Zwei Spalten · Befund / Umsetzung');
  panel(slide, 0.64, 2.28, 5.86, 4.49, ...left);
  panel(slide, 6.71, 2.28, 5.98, 4.49, ...right);
}

function table(number, title, thesis, headers, rows, reference = '') {
  const slide = base(number, title, thesis, 'Faktentabelle · Definition / Status');
  const x = 0.64;
  const y = 2.28;
  const w = 12.05;
  const tableH = reference ? 4.07 : 4.49;
  const rowH = tableH / (rows.length + 1);
  const widths = headers.length === 3 ? [2.55, 5.15, 4.35] : [3.2, 8.85];
  [headers, ...rows].forEach((row, rowIndex) => {
    let left = x;
    row.forEach((cell, columnIndex) => {
      slide.addShape(deck.ShapeType.rect, {
        x: left, y: y + rowIndex * rowH, w: widths[columnIndex], h: rowH,
        line: { color: palette.border, width: 0.65 },
        fill: { color: rowIndex === 0 ? palette.pale : rowIndex % 2 ? palette.white : palette.background },
      });
      text(slide, cell, left + 0.17, y + rowIndex * rowH + 0.08,
        widths[columnIndex] - 0.34, rowH - 0.16, {
          fontSize: rowIndex === 0 ? 11.5 : 12.3,
          bold: rowIndex === 0, color: rowIndex === 0 ? palette.blue : palette.ink,
          valign: 'mid', fit: 'shrink',
        });
      left += widths[columnIndex];
    });
  });
  if (reference) {
    text(slide, reference, x, 6.5, w, 0.28,
      { fontSize: 10, color: palette.muted, fit: 'shrink' });
  }
}

columns(1, 'ONE SHOT | Executive Summary',
  'Eine globale Warteschlange vergibt jeweils einer Person 60 Sekunden für einen Fotomoment.',
  ['PRODUKTVERSPRECHEN', [
    ['Knappheit.', 'Ein einmaliger Shot pro Privatkonto; höchstens ein aktiver Turn zur Zeit.'],
    ['Entdeckung.', 'Galerie, Top 100 und Reaktionen verlängern die Sichtbarkeit des Moments.'],
    ['Handel.', 'Wartende Plätze lassen sich unter engen Regeln testweise tauschen.'],
  ], 'Quelle: App.tsx · src/lib/oneShot.ts'],
  ['BELEGBARER STAND', [
    ['Technik.', 'Expo 57, React Native 0.86, React 19, TypeScript und Supabase.'],
    ['Beta.', 'Zehn Dev-Testkonten sind vorhanden; die Freigabeliste ist leer.'],
    ['Gates.', 'Testfenster, Testhandel und echte Zahlungen sind geschlossen.'],
  ], 'Quelle: README.md · scripts/check-beta-accounts.mjs']);

table(2, 'Problem, Lösung, Why Now',
  'ONE SHOT ersetzt permanente Konkurrenz im Feed durch eine begrenzte, nachvollziehbare Bühne.',
  ['PROBLEM', 'PRODUKTANTWORT', 'ZU PRÜFENDE ANNAHME'], [
    ['Gleichzeitige Feeds', 'Eine globale Warteschlange statt unbegrenzter paralleler Veröffentlichung.', 'Treten Nutzer freiwillig bei?'],
    ['Flüchtige Sichtbarkeit', '60-Sekunden-Turn; veröffentlichtes Foto für 24 Stunden öffentlich sichtbar.', 'Werden Momente angesehen?'],
    ['Unklarer Zugang', 'Ein Shot pro Privatkonto; regelgebundener Positionstausch.', 'Besteht Interesse am Markt?'],
    ['Why Now', 'Kamera, Push, Auth, Storage und Transaktionen sind technisch verbunden.', 'Marktnachfrage und Umsatz sind noch nicht belegt.'],
  ], 'Wertversprechen ist eine prüfbare Produkthypothese, keine gemessene Wachstumskennzahl.');

columns(3, 'Produktregeln und Identität',
  'Zugangs- und Shot-Regeln werden serverseitig geprüft, nicht nur im Interface angezeigt.',
  ['TEILNAHME', [
    ['Gast.', 'Kann Galerie und Top 100 ansehen; das Profil bleibt erreichbar.'],
    ['Privatkonto.', 'E-Mail/Passwort und regulär eine einmalige SMS-Nummernbestätigung.'],
    ['Business.', 'E-Mail/Passwort plus ausdrückliche Betreiberfreigabe.'],
  ], 'Quelle: src/screens/OneShotScreen.tsx'],
  ['DAUERHAFTE REGELN', [
    ['Einmalig.', 'one_shot_accounts hält das Shot-Recht auch unabhängig vom Auth-Konto fest.'],
    ['Beta-Ausnahme.', 'Freigegebene E-Mail-Konten dürfen befristet ohne Telefonnummer teilnehmen.'],
    ['E-Mail.', 'Dev-Auto-Confirm belegt nicht den Besitz eines Postfachs.'],
  ], 'Quelle: supabase/migrations/20261020020000_one_shot_phone_free_beta.sql']);

table(4, 'Systemarchitektur',
  'Der Client bedient den Ablauf; PostgreSQL entscheidet über Rechte und Zustandswechsel.',
  ['EBENE', 'TECHNOLOGIE', 'VERANTWORTUNG'], [
    ['Client', 'Expo 57, React Native 0.86, TypeScript', 'Kamera, Navigation, Timer und Status.'],
    ['API und Daten', 'Supabase Auth, PostgreSQL-RPCs, RLS', 'Identität, Queue, Deadline, Votes und Trades.'],
    ['Medien', 'Supabase Storage, Edge Functions', 'Upload, Scan und signierte Bild-URLs.'],
    ['Push', 'Expo Push und Datenbank-Outbox', 'Vorwarnung und Turn-Mitteilungen.'],
  ], 'Quellen: App.tsx · src/lib/oneShot.ts · supabase/functions · supabase/migrations');

columns(5, 'Queue, Push und Turn',
  'Beitritt, Vorwarnung und automatische Übergabe bilden einen servergesteuerten Ablauf.',
  ['QUEUE-FLOW', [
    ['01 Beitritt.', 'join_one_shot prüft Berechtigung und bisheriges Shot-Recht.'],
    ['02 Warten.', 'one_shot_state liefert Position, Status und Serverzeit.'],
    ['03 Turn.', 'Ein aktiver Turn dauert 60 Sekunden; der nächste startet automatisch.'],
  ], 'Quelle: src/components/LiveMoment.tsx · one_shot_state'],
  ['BENACHRICHTIGUNG', [
    ['Registrierung.', 'Expo-Push-Token nach Geräteberechtigung.'],
    ['Versand.', 'Datenbank-Outbox und push-outbox-dispatch.'],
    ['Abnahme.', 'Push erfordert einen geeigneten nativen Build auf echten Geräten.'],
  ], 'Quelle: src/lib/notifications.ts · supabase/functions/push-outbox-dispatch']);

table(6, 'Kamera bis Veröffentlichung',
  'Der Client bereitet das Foto vor; der Server validiert den Turn und seine Deadline erneut.',
  ['SCHRITT', 'NUTZER / CLIENT', 'KONTROLLE'], [
    ['01 Aufnahme', 'Kamera oder Bild aus der Mediathek wählen.', 'Nur während eines aktiven Turns.'],
    ['02 Aufbereitung', 'Auf 1080 Pixel Breite skalieren und als JPEG komprimieren.', 'Deadline nochmals vor Upload prüfen.'],
    ['03 Upload', 'Unveränderlich in privatem Storage ablegen.', 'Kontogebundener Pfad; kein Überschreiben.'],
    ['04 Prüfung', 'Optionaler Bildscan über Sightengine.', 'Ohne Scan-Ergebnis nachgelagerte Prüfung möglich.'],
    ['05 Publikation', 'publish_one_shot aufrufen.', 'Turn, Frist und Inhalt serverseitig prüfen.'],
  ], 'Quelle: src/lib/oneShot.ts · supabase/functions/one-shot-scan');

columns(7, 'Discovery und Engagement',
  'Galerie und Top 100 erschliessen Momente; Reaktionen werden serverseitig erfasst.',
  ['ANSICHTEN', [
    ['Galerie.', 'Öffentliche Fotos in chronologischer Reihenfolge.'],
    ['Top 100.', 'Nach Stimmen sortierte öffentliche Momente.'],
    ['Mein Shot.', 'Eigene Fotohistorie für berechtigte Konten.'],
  ], 'Quelle: one_shot_gallery · one_shot_my_photos'],
  ['INTERAKTION UND GRENZEN', [
    ['View.', 'Erst das gezielte Öffnen einer Detailansicht zählt.'],
    ['Vote.', 'Für berechtigte Konten auf fremden, noch sichtbaren Fotos.'],
    ['Sichtbarkeit.', 'Kurzlebige signierte Bild-URLs; 24 Stunden öffentlich, nicht automatisch vollständig gelöscht.'],
  ], 'Quelle: src/screens/OneShotScreen.tsx · supabase/functions/one-shot-image']);

columns(8, 'Positionsmarkt ohne Echtgeld',
  'Ein Testkauf tauscht zwei bestehende wartende Plätze atomar; die ersten zehn bleiben geschützt.',
  ['HANDELSREGELN', [
    ['Verkäufer.', 'Wartet hinter Platz 10 und darf gemäss Kontoregeln inserieren.'],
    ['Käufer.', 'Steht weiter hinten; sieht Preis und simulierte Gebühr vor der Bestätigung.'],
    ['Settlement.', 'Zwei bestehende Plätze werden getauscht; kein zusätzliches Ticket.'],
  ], 'Quelle: 20260922120000_one_shot_market_pricing.sql'],
  ['GESCHLOSSENE BETA', [
    ['Testpersonen.', 'Zehn angelegte persönliche Konten reichen als Teilnehmer.'],
    ['Füllpositionen.', 'Das Betaskript kann elf kurzlebige technische Konten erzeugen.'],
    ['Grenze.', 'Testhandel aus; echte Zahlungen durch Datenbank-Constraint gesperrt.'],
  ], 'Quelle: scripts/beta-test.mjs · 20260915030000_protect_top_ten_positions.sql']);

columns(9, 'Business und Markenmomente',
  'Geprüfte Markenmedien erscheinen während eines Live-Turns, nicht in der öffentlichen Fotogalerie.',
  ['BUSINESS-FLOW', [
    ['01 Freigabe.', 'Business-Konto durch den Betreiber bestätigen lassen.'],
    ['02 Asset.', 'Foto oder Video hochladen und Moderation abwarten.'],
    ['03 Slot.', 'Freigegebenes Asset einem passenden Warteschlangenplatz zuordnen.'],
  ], 'Quelle: src/components/BrandContentPanel.tsx'],
  ['MEDIENREGELN', [
    ['Video.', 'Maximal 30 Sekunden und 50 MiB.'],
    ['Live.', 'Ausstrahlung nur während des eigenen Turns.'],
    ['Trennung.', 'Nicht in Galerie, Votes oder Top 100; Videoprofil auf Geräten noch zu validieren.'],
  ], 'Quelle: src/components/BrandMomentMedia.tsx · 20261013000000_one_shot_brand_content.sql']);

table(10, 'Vertrauen und Moderation',
  'Sicherheitsfunktionen existieren; ihre operative Durchführung bleibt ein kritischer Betriebsprozess.',
  ['MECHANISMUS', 'IMPLEMENTIERUNG', 'BETRIEBLICHE GRENZE'], [
    ['Foto-Scan', 'Edge Function mit Sightengine.', 'Ausbleibendes Ergebnis kann nachgelagert geprüft werden.'],
    ['Melden / Blockieren', 'Aktionen in Fotodetails und Profil.', 'Reaktionszeiten und Eskalation festlegen.'],
    ['Einspruch', 'Für entfernte Fotos und Kontosperren.', 'Entscheidungen müssen überprüft werden.'],
    ['Brand-Freigabe', 'Manuelle Prüfung vor Live-Zuordnung.', 'Videoprofil auf iOS, Android und Web abnehmen.'],
  ], 'Quellen: supabase/functions/one-shot-scan · supabase/migrations/20260928000000_one_shot_moderation.sql');

columns(11, 'Interface und Bedienbarkeit',
  'Die App priorisiert den aktuellen Zustand und blendet für Gäste nicht nutzbare Bereiche aus.',
  ['VISUELLE REGELN', [
    ['App-Design.', 'Helle Flächen, dunkle Schrift, blauer Aktionsakzent und DM Sans.'],
    ['Live.', 'Position, Timer und Aufnahmeaktion dominieren den Screen.'],
    ['Deck-Design.', 'Weiss / Off-White, Anthrazit und Slate-Blau; bewusst ruhiger White-Paper-Stil.'],
  ], 'Quelle: src/theme.ts · src/components/LiveMoment.tsx'],
  ['INTERAKTION', [
    ['Rollen.', 'Gäste sehen Galerie / Top 100, Berechtigte zusätzlich Live / Markt.'],
    ['Sprache.', 'Deutsch und Englisch, lokal gespeicherte Auswahl.'],
    ['A11y.', 'Beschriftete Controls und reduzierte Bewegung; Geräte-Audit steht aus.'],
  ], 'Quelle: src/screens/OneShotScreen.tsx · src/i18n']);

columns(12, 'Entwicklerbetrieb und Beta-Status',
  'Lokal reproduzierbar; Cloud- und Beta-Skripte benötigen kontrollierten Betreiberzugriff.',
  ['SETUP', [
    ['Installation.', 'Repository klonen; in one-app npm ci ausführen.'],
    ['Konfiguration.', 'Dev-Supabase-URL und öffentlichen Anon-Key lokal setzen.'],
    ['Prüfung.', 'npm run start oder npm run web; npm run test:all.'],
  ], 'Quelle: README.md · package.json'],
  ['EXTERNE GATES', [
    ['Stand.', 'Zehn Testkonten bereit; Allowlist leer, Beta geschlossen.'],
    ['Befehle.', 'beta:open, beta:market und beta:reset verändern Dev-Daten.'],
    ['Release-Risiko.', 'Auch das EAS-Profil production zeigt derzeit auf das Dev-Projekt.'],
  ], 'Quelle: ../One APP/BETA-APK.md · eas.json']);

table(13, 'Roadmap und Entscheidungspunkte',
  'Der nächste Wertbeweis ist der abgenommene Gerätetest; Monetarisierung folgt erst nach Produkt- und Betriebsentscheiden.',
  ['PHASE', 'ERGEBNIS', 'FREIGABEKRITERIUM'], [
    ['01 Beta', 'Login, Queue, Push, Foto und simulierter Tausch.', 'Dokumentierte Abnahme auf echten Geräten.'],
    ['02 Vertrauen', 'E-Mail-Besitz, SMS, Recovery, Moderation, Datenschutz.', 'Definierte Prozesse und Tests.'],
    ['03 Validierung', 'Beitritt, Veröffentlichung, Wiederkehr und Marktinteresse messen.', 'Nutzungsdaten statt Annahmen.'],
    ['04 Zahlungen', 'Preis-, Gebühren-, Rechts- und Providerkonzept.', 'Separat geprüfte Integration und Migration.'],
    ['05 Release', 'Dev/Prod-Trennung, Monitoring, Backup und iOS.', 'Runbook und kontrollierte Freigabe.'],
  ], 'Nicht als erledigt ausweisen: öffentlicher Launch, Produkt-Markt-Fit oder Echtgeld-Transaktionen.');

await deck.writeFile({ fileName: output });
console.log(`Created ${total} editable slides: ${output}`);