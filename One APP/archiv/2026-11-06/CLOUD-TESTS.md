# Cloud-Datenbanktests ohne Docker

Nur fuer das ausdruecklich freigegebene Entwicklungsprojekt `evtqswcjkpleoianiztd`. Nicht fuer eine befuellte Live-App verwenden.

## Voraussetzungen

- Node.js und installierte App-Abhaengigkeiten (`npm install` im Ordner `one-app`).
- Supabase CLI angemeldet mit Verwaltungsrechten fuer das Projekt.
- Alle Migrationen angewendet; globale One-Shot-Queue/-Historie und Bucket `one-shot-photos` leer. Die SQL-Suite verweigert andernfalls den Lauf. Alte regionale Fotos bleiben erhalten.
- Kein gleichzeitiger manueller App-Test waehrend der Suite. Der globale Queue-Lock wird bis zum Rollback gehalten.
- Ein verpasster privater Slot setzt den Teilnahmeanspruch frei; der Test prueft den anschliessenden erneuten Beitritt. Ein erfolgreicher Publish bleibt verbraucht.

## Ausfuehren

Im Ordner `one-app` in PowerShell:

```powershell
Invoke-WebRequest -Uri 'https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt' -OutFile "$env:TEMP\one-app-supabase-ca.crt"
$env:NODE_EXTRA_CA_CERTS = "$env:TEMP\one-app-supabase-ca.crt"
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
try {
    npm run test:db:cloud
} finally {
    Remove-Item Env:ONE_APP_CLOUD_TEST_PROJECT
    Remove-Item Env:NODE_EXTRA_CA_CERTS
}
```

Das CA-Zertifikat ist oeffentlich, kein Secret. TLS-CA- und Hostnamenpruefung bleiben aktiv. Der Runner bezieht kurzlebige Datenbank-Zugangsdaten vom Dry-run der Supabase CLI nur im Prozessspeicher; er gibt sie nicht aus und legt keine Passwortdatei an. Er nutzt `pg` und `pgsql-parser`, um jede SQL-Anweisung einzeln in derselben Verbindung auszufuehren.

Die Suite erstellt pgTAP und einen Push-Dispatcher-No-op nur innerhalb ihrer Testtransaktion. Sie rollt bei Erfolg und Fehler zurueck. Testkonten, Storage-Metadaten und Funktionsaenderungen bleiben nicht bestehen; Identitaetssequenzen koennen dennoch Luecken bekommen. Die Suite verwendet keine echten SMS und laedt keine echten Bilddateien ueber HTTP hoch.

Ergebnis am 15.09.2026: **158 Assertions bestanden**. Echte SMS-/Push-Zustellung, Kamera, Storage-HTTP-Upload, Bildsignierung ueber HTTP mit echten Dateien und parallele Lasttests sind separate Abnahmen.

## One-Shot E2E (P0)

Vollstaendiger End-to-End-Lauf des globalen One-Shot-Flows gegen die Cloud, **vor** dem Launch (01.01.2027). Die Edge Function `one-shot-e2e` fuehrt den echten Produktionspfad aus: Queue-Beitritt, 60-Sekunden-Slot, Photo-Publish ueber Storage, Vote/View-Engagement, Market-Settlement (Position 11 an Position 12) und Business-Check. Danach rueckt sie jede Spur zurueck und liefert einen Inventory-Proof.

### Sicherheit (fail-closed, alle Gates muessen gelten)

1. `x-e2e-secret`-Header === `ONE_APP_E2E_SECRET` (nur in der Dev-Umgebung gesetzt).
2. Gueltige, nicht-anonyme Operator-Session (Bearer-JWT).
3. Dieses Konto ist in `public.one_shot_e2e_operators` registriert.
4. `SUPABASE_URL` zeigt auf das freigegebene Dev-Projekt.
5. DB-Flag `one_shot_settings.e2e_enabled` ist innerhalb seines Zeitfensters aktiv (wird vom Lauf selbst geoeffnet und in `finally` wieder geschlossen; laeuft bei einem Crash automatisch ab).

Die DB-Funktionen `e2e_fulfill_one_shot_trade` und `e2e_cleanup` sind nur fuer `service_role` und nur waehrend des aktiven E2E-Fensters ausfuehrbar. Das Payment-Gate bleibt unangetastet; die Settlement-Simulation ruft die exakte Produktionslogik `swap_positions` auf.

### Voraussetzungen

- Migration `20260918000000_one_shot_e2e.sql` angewendet.
- Edge Function `one-shot-e2e` deployed (`npx supabase functions deploy one-shot-e2e --project-ref evtqswcjkpleoianiztd`).
- `ONE_APP_E2E_SECRET` als Umgebungsvariable der Function gesetzt (Supabase Dashboard oder `npx supabase secrets set ONE_APP_E2E_SECRET=...`).
- Ein Operator-Konto (E-Mail/Passwort) existiert und ist in `one_shot_e2e_operators` eingetragen.
- Globale One-Shot-Queue ohne aktive (offered/active) Eintraege; sonst verweigert der Lauf den Start.
- Keine echten SMS: Die Fixtures sind Admin-Konten mit Fake-Nummer und `phone_confirm: true` (13 private + 1 Business).

### Ausfuehren

Im Ordner `one-app` in PowerShell (Secrets nur in der Umgebung, nie im Repo):

```powershell
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
$env:ONE_APP_E2E_SECRET = '<secret>'
$env:ONE_APP_E2E_OPERATOR_EMAIL = '<operator@example.com>'
$env:ONE_APP_E2E_OPERATOR_PASSWORD = '<password>'
try {
    npm run e2e:cloud
} finally {
    Remove-Item Env:ONE_APP_CLOUD_TEST_PROJECT
    Remove-Item Env:ONE_APP_E2E_SECRET
    Remove-Item Env:ONE_APP_E2E_OPERATOR_EMAIL
    Remove-Item Env:ONE_APP_E2E_OPERATOR_PASSWORD
}
```

Der Runner (`scripts/e2e-cloud.mjs`) ist fail-closed: Er bricht ab, wenn eines der Gates fehlt. Er meldet am Ende den Inventory-Proof (Queue- und Storage-Zustaende vor/nach dem Lauf muessen identisch sein, 0 Fixture-Konten uebrig).

### Abdeckung

- 13 private Fixtures treten der Queue bei; p1 wird sofort aktiv (60s-Slot).
- **Market-Pricing (23.09.2026):**
  - `one_shot_market_pricing()`-RPC-Check: `currency='CHF'`, `fee_percent=10`, `min_price=10`.
  - **Negativ-Check:** p12 listet ohne Preis (Interest-only); p13 versucht zu kaufen → wird blockiert ("no price"). Listing wird danach storniert.
  - **Positiv-Check:** p12 (Position 11) listet mit `p_price=100`; p13 (Position 12) kauft via `test_trade_one_shot_position`. Verifiziert: `fee=10.00` (10% von 100), `seller_net=90.00`, `currency='CHF'`, `simulated=true`, Settlement (`fulfilled_at` gesetzt).
  - `test_trade_enabled` wird im E2E-Fenster gesetzt und in `finally` wieder auf `false` gestellt (fail-closed).
  - **Konkurrenzfaelle (23.09.2026, 7 weitere Fixtures p14..p20, alle Positionen > 10):**
    - **Zwei Kaeufer, ein Inserat:** p15 und p16 kaufen parallel dasselbe Listing von p14 → genau 1 Gewinner, Verlierer wird blockiert (Listing `sold` / Position nicht mehr `waiting`), Listing endet `sold`, genau 1 Authorization-Row. Serialisierung ueber Advisory Lock `71024,1` (in `actor()` und `swap_positions`) + `for update`-Row-Locks.
    - **Positionsaenderung waehrend Bestaetigung:** Stale Authorization (manuell via service_role mit falschem `seller_ticket` erzeugt) → `swap_positions`-Re-Validierung blockiert das Settlement ("changed; settlement must not proceed"), Listing bleibt `open`, keine Positionsaeenderung.
    - **Wiederholung nach Netzabbruch:** p20 kauft p19s Listing erfolgreich, Retry auf dasselbe (bereits `sold`) Listing wird blockiert ("no longer available"), keine zweite Authorization-Row (kein Double-Settlement).
    - **Idempotentes Settlement:** Erneutes `e2e_fulfill_one_shot_trade` auf eine bereits erfuellte Authorization ist ein No-Op (`fulfilled_at`-Guard), `fulfilled_at` bleibt unveraendert.
- p1 und p2 veroeffentlichen ein Foto (1x1-JPEG ueber Storage + `publish_one_shot`).
- **Vote/View mit echten Konten (P3, 23.09.2026):**
  - Gallery-Load zaehlt **keinen** View (nur bewusstes Oeffnen der Detailansicht).
  - Detail-oeffnung zaehlt genau **1 View** pro verifiziertem Konto; Wiederholung ist idempotent; Eigen-View hat keine Zaehlerwirkung.
  - Vote genau **1x** pro Konto; Wiederholung idempotent; Eigen-Vote wird blockiert ("own photo"); anonyme Nutzer werden blockiert (GRANT-Ebene oder `actor()`).
  - Top 100 wird ausschliesslich nach **Votes** sortiert: photo2 erhaelt 8 Views (0 Votes) von p4..p11 und rangiert trotzdem unter photo1 (1 Vote) — Views sind sichtbar, veraendern die Rangfolge aber nicht.
  - **24h-Expiry (Backdate-Simulation):** `visible_until` wird via service_role in die Vergangenheit gesetzt; danach wird kein neuer View/Vote mehr akzeptiert ("24 hours"), das Foto verschwindet aus der oeffentlichen Gallery und bleibt fuer den Eigentuemer unter My Shot sichtbar.
  - Zaehler aktualisieren ohne App-Neustart; **zwei parallele Votes** (p4, p5) werden beide genau einmal gezahlt (kein Lost Update, `for update` + `on conflict do nothing` im RPC).
- Business-Konto: kann beitreten, aber nicht verkaufen (wird blockiert).
- Cleanup: DB-Rows (inkl. `phone_claims` ueber `e2e_cleanup`), Storage-Objekte und Auth-Konten; Inventory-Proof.
