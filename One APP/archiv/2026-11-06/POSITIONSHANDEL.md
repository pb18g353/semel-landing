# Positionshandel (One-Shot Queue) – bestätigte Regeln

_Entscheidungsdatum: 14.09.2026_

## Zweck

ONE APP bleibt eine Foto-App. Der Positionshandel ist nur eine Zusatzfunktion, um einen bestehenden wartenden Queue-Platz zwischen zwei Teilnehmern zu tauschen. Er soll keine dauerhafte Handelsökonomie erzeugen.

## Verbindliche Startregeln

1. **Atomarer 2er-Tausch:** Ein Handel tauscht genau zwei bestehende wartende Positionen. Käufer verbessert den Platz, Verkäufer übernimmt den hinteren Käuferplatz. Kein Selbsthandel, keine neuen Plätze.
2. **Privater Verkauf nur einmal insgesamt:** Pro verifizierter Identität ist genau **ein erfolgreicher Verkauf** erlaubt. Abgebrochene Inserate zählen nicht. Austritt/Wiedereintritt und unterstützte Account-Lifecycle-Pfade setzen das Limit nicht zurück.
3. **Kauf mehrfach erlaubt, aber mit Folgeregel:** Mehrfache erfolgreiche Käufe sind erlaubt, jeweils nur zur Verbesserung des einen bestehenden wartenden Platzes. **Nach dem ersten erfolgreichen Kauf nie mehr verkaufen.** Verkauf→Kauf bleibt erlaubt, Kauf→Verkauf nicht.
4. **Firmenregel:** Operator-freigegebene Firmen dürfen kaufen und veröffentlichen, aber **nie** verkaufen oder inserieren.
5. **Nur wartende Einträge sind handelbar:** Angebotene/aktive Aufnahme-Slots sind nicht handelbar. Ein Inserat reserviert oder blockiert die Queue nicht.

## Einfaches Beispiel (Platz 10 ↔ Platz 500)

- Verkäufer steht auf **Platz 10**, Käufer auf **Platz 500**.
- Nach erfolgreichem Trade steht der Käufer auf **Platz 10**.
- Verkäufer rutscht auf **Platz 500** und behält seine Veröffentlichungschance.
- Gesamtzahl der Queue-Einträge bleibt unverändert.

## Zustandsübergänge und Persistenz

## Geschützte Top 10

- Die aktuellen wartenden Positionen 1 bis 10 sind nicht verkäuflich und nicht versteigerbar.
- Position 11 ist die erste handelbare Position. Positionen 11 und höher können angeboten werden.
- Die Position wird bei Inserat, Marktanzeige und Settlement jeweils neu berechnet. Ein Inserat, das durch Queue-Bewegungen in die Top 10 rutscht, wird geschlossen.
- Ein veraltetes Inserat kann niemals in den geschützten Bereich getauscht werden; der atomare Settlement-RPC prüft die Top-10-Sperre nochmals unter dem Queue-Lock.
- Die Sperre ist positionsbezogen, nicht dauerhaft an einen bestimmten Nutzer oder ein Ticket gebunden.

- **Listing:** `open` → `sold` / `cancelled` / `expired`
- **Entry:** nur `waiting` ist handelbar; `offered`/`active`/abgelaufen sind gesperrt.
- **Account-Limits:** `sold_at` und `bought_at` werden serverseitig geschrieben und dauerhaft ausgewertet.
- Erfolgreicher Kauf invalidiert offene Inserate des Käufers.

## Sicherheitsgrenzen (bewusst transparent)

- Autorisierung liegt vollständig serverseitig (RLS/RPC), Client dient nur der Anzeige.
- `fulfill_one_shot_trade` bleibt fail-closed hinter `one_shot_payment_gate` (kein Echtgeld-Checkout, keine öffentliche Kauf-API).
- Telefon-/Identitätsbindung verhindert triviale Reset-Pfade, ist aber **kein** vollständiger Mehrkonten-Schutz.
- Keine Telefonnummern oder Identitätsdaten in öffentlichen Markt-/Galerieantworten.

## CHF und Provision

- **Beschlossen:** Startwährung CHF, Provision bei jedem erfolgreichen Verkauf.
- **Beschlossen (22.09.2026):**
  - **Provisionshöhe:** Standard **10 %**, serverseitig konfigurierbar (`one_shot_settings.trade_fee_percent`, CHECK 0–50 %). Marktüblich für C2C-Plattformen (eBay/StockX/Depop/Discogs ≈ 10 %); da jeder Nutzer nur einmal im Leben verkauft, ist es eine einmalige Gebühr.
  - **Preisregeln:** Der **Verkäufer setzt den Preis selbst** beim Inserieren. **Keine harte Obergrenze.**
  - **Mindestpreis:** Serverseitig erzwungen (`one_shot_settings.trade_min_price`, Standard **CHF 10**), schützt den Wert der Position.
  - **Abrechnung:** Käufer (Nutzer oder Marke) zahlt den vollen Preis; die Plattformgebühr wird vom **Netto des Verkäufers** abgezogen (`seller_net = price − fee`).
  - **Interessens-Inserate:** Ohne Preis (`price = null`) sind Inserate nicht kaufbar (nur Interessensbekundung, solange Test-Trade deaktiviert ist).
- **Offen:** Provider/Settlement/Refunds, Betreiber-/Store-Freigaben (Echtgeld-Pfad bleibt fail-closed hinter `one_shot_payment_gate`).

## Statusmatrix (Regeln 14.09.2026)

| Thema | Beschlossen | Implementiert im Code | Tatsächlich lokal getestet | Noch offen | Nicht deployed |
|---|---|---|---|---|---|
| Atomarer 2er-Tausch nur mit wartenden Einträgen | Ja | Ja | Ja (Vitest + DB-Verträge; pgTAP lokal in dieser Session nicht ausführbar) | Konkurrenztests als echtes E2E mit laufender lokaler DB | Ja |
| 1x privater Verkauf gesamt (persistiert) | Ja | Ja | Ja | Lifecycle-Randfälle zusätzlich als Staging-Run | Ja |
| Kauf mehrfach, aber Kauf→Verkauf gesperrt | Ja | Ja | Ja | - | Ja |
| Verkauf→Kauf erlaubt | Ja | Ja | Ja | - | Ja |
| Firmen dürfen nicht listen/verkaufen | Ja | Ja | Ja | Operator-Prozessabnahme | Ja |
| Preis vom Verkäufer, Mindestpreis, 10 % Gebühr (simuliert) | Ja | Ja | Ja (Vitest + DB-Verträge; pgTAP lokal nicht ausführbar) | Echter Settlement-/Refund-Pfad | Ja |
| Echtgeld-Fulfillment gesperrt | Ja | Ja | Ja | Provider-/Store-/Rechtsfreigaben vor Echtgeldstart | Ja |

## Branch-/PR-Kontext

- Diese Änderungen bauen auf dem verifizierten One-Shot-Stand `origin/copilot/ueberblick-verschaffen` (Head `92efcdaa...`) auf.
- Der Stand ist als Folgearbeit zur offenen Draft-PR **#1** („Replace regional sponsor flow with a global one-shot queue“) gedacht und darf nicht als Merge nach `master` interpretiert werden.
