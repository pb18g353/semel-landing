# ONE SHOT — Businessplan

**Stand:** 05.11.2026
**Gründer:** Philippe Boillat
**Launch-Ziel:** 01.01.2027, 00:01 Uhr (Europe/Zurich)
**Status:** App technisch gebaut, in Cloud-Entwicklungsumgebung live, automatisierte Tests grün. Echtgeld bewusst noch gesperrt.

> **Hinweis zu den Zahlen:** Alle Umsatz- und Kostenangaben sind **Szenarien mit klar gekennzeichneten Annahmen**, keine realisierten Werte. Es werden keine Umsätze erfunden. Was heute simuliert läuft (Market, Zahlungen), ist als «simuliert» markiert.

---

## 1. Executive Summary

ONE SHOT ist eine Mobile-App mit einer radikalen, einfachen Idee: **Zu jedem Zeitpunkt darf weltweit genau eine Person ein Foto machen.** Alle anderen stehen in einer globalen Warteschlange. Jede Person bekommt **einmal im Leben** genau einen Shot — 60 Sekunden, um ein Foto aufzunehmen und hochzuladen. Das Foto ist 24 Stunden für alle sichtbar, die Community votet die besten in die **Top 100**.

Die Knappheit ist das Produkt. Weil nur eine Person auf der Welt gleichzeitig dran ist, wird jeder Moment wertvoll — für Nutzer und für Marken.

**Was schon steht:**
- Globale Queue, 60-Sekunden-Slot, Galerie (24h), Top 100 (Votes)
- Market: Positionen tauschen (Nutzer↔Nutzer) + Werbe-Slots (Marke→Nutzer)
- Brand Moments: Marken besetzen einen Slot mit eigenem Foto/Video
- Zweisprachige UI (EN/DE), Android-Builds, Web-Vorschau
- Automatisierte Tests (Unit, DB-Verträge, Cloud-E2E) grün

**Einnahmen:** 10 % Gebühr pro Position-Trade (Nutzer↔Nutzer und Marke→Nutzer) + Marken-Werbe-Slots. Mindestpreis CHF 10, keine Obergrenze. Heute simuliert, echte Zahlungen ab Launch.

**Was noch fehlt (externe Abhängigkeiten):** Rechtsform, Zahlungsanbieter (Stripe Connect), SMS-Provider (Twilio), geschlossene Beta mit echten Testern, App-Store-Release.

---

## 2. Das Problem

- **Aufmerksamkeit ist billig geworden.** Auf Instagram und TikTok posten Millionen Menschen ständig. Kein einzelnes Foto ist mehr besonders.
- **Knappheit ist verschwunden.** Genau das macht Aufmerksamkeit wertvoll — und genau das fehlt in den sozialen Medien.
- **Marken zahlen immer mehr für Reichweite**, die aber sinkt und unkontrollierbar ist (Algorithmen, Feed-Flut).
- **Nutzer wollen besonders sein**, nicht noch ein weiterer Poster in einem endlosen Feed.

Kurz: Der Markt ist übersättigt mit Inhalt und unterversorgt mit Knappheit.

---

## 3. Die Lösung

ONE SHOT schafft **künstliche, faire Knappheit**:

- Nur **eine Person auf der ganzen Welt** macht gleichzeitig ein Foto.
- Jede Person bekommt **einmal im Leben** genau einen Shot.
- Die Queue ist global und fair — gleiche Regeln für alle.

Das macht jedes Foto zu einem Ereignis und jeden Moment zu etwas, das man sich nicht nehmen lässt. Der FOMO-Effekt («Fear Of Missing Out») ist kein Feature, sondern das Geschäftsmodell.

---

## 4. Das Produkt

| Baustein | Beschreibung |
|---|---|
| **Globale Queue** | Alle Nutzer stehen in einer einzigen, weltweiten Warteschlange. |
| **60-Sekunden-Slot** | Wer dran ist, hat 60 Sekunden für Aufnahme + Upload. |
| **Galerie (24h)** | Jedes Foto ist 24 Stunden für alle sichtbar. Danach bleibt es nur im eigenen Profil. |
| **Top 100** | Ranking der besten Fotos, ausschliesslich nach Votes. |
| **Market** | Positionen sind handelbar: Nutzer tauschen Plätze, Marken kaufen Werbe-Slots. |
| **Brand Moments** | Marken besetzen einen Slot mit eigenem Foto oder Video (max. 30 s). |
| **Zweisprachig** | Englisch und Deutsch, pro Gerät wählbar. |

**Zwei Use-Cases im Market:**
1. **Nutzer ↔ Nutzer:** Ein Käufer verbessert seinen Platz, der Verkäufer übernimmt den hinteren. Atomarer 2er-Tausch, Top 10 geschützt.
2. **Marke → Nutzer:** Eine Marke kauft eine Position als Werbe-Slot. Die Marke zahlt dem Nutzer, die Plattform nimmt eine Gebühr.

---

## 5. Der Markt

**Zielgruppen:**
- **Nutzer (18+):** Menschen, die einen besonderen, einmaligen Moment wollen. Global, sprachlich EN/DE zuerst.
- **Marken:** Brands, die Aufmerksamkeit in einer kontrollierten, knappen Umgebung kaufen wollen — ohne Feed-Flut, mit klarer Dichte-Begrenzung.

**Marktgrösse (Annahmen, keine Messwerte):**
- **TAM (Theoretisch):** Alle Smartphone-Nutzer, die fotografieren und soziale Anerkennung suchen.
- **SAM (Ansprechbar):** EN/DE-sprachige Nutzer 18+ mit Interesse an exklusiven Erlebnissen.
- **SOM (Realistisch Jahr 1):** Durch den einmaligen Shot und die globale Queue ist das Wachstum an die Anzahl verifizierter, zahlungsbereiter Nutzer gebunden. Konservativ: zehntausende registrierte Nutzer im ersten Jahr.

> Die Marktgrössen sind bewusst als Annahmen gekennzeichnet. Vor Investitionsentscheiden mit echten Marktdaten (Umfragen, Beta-Adoption) unterlegen.

---

## 6. Das Geschäftsmodell

**Einnahmequelle 1 — Trade-Gebühr (10 %):**
- Bei jedem erfolgreichen Position-Trade (Nutzer↔Nutzer oder Marke→Nutzer) nimmt die Plattform 10 %.
- Der Verkäufer setzt den Preis selbst. **Mindestpreis CHF 10**, keine harte Obergrenze.
- Abrechnung: Käufer zahlt den vollen Preis, die Gebühr wird vom Netto des Verkäufers abgezogen (`seller_net = price − fee`).
- Serverseitig konfigurierbar (CHECK 0–50 %), bewusst anpassbar.

**Einnahmequelle 2 — Marken-Werbe-Slots:**
- Marken kaufen Positionen in der Queue als Werbe-Slots (Brand Moments).
- Globale Dichte-Limits: max. 2/h, 24/Tag, min. 29-Slot-Abstand, first come first served.
- Die Marke zahlt dem Nutzer, die Plattform nimmt die 10 % Gebühr.

**Einnahmequelle 3 — Zukunft (Deals & Premium):**
- Exklusive Deals/Rabatte von Marken für die Community.
- Optionale Premium-Features (z. B. erweiterte Statistiken, Merch, Foto-Lizenzierung).

**Beispiel (simuliert):** Position für CHF 100 verkauft → Nutzer erhält CHF 90, ONE SHOT erhält CHF 10.

> Heute simuliert (kein Echtgeld). Echte Zahlungen ab Launch, fail-closed hinter dem Payment-Gate.

---

## 7. Go-to-Market

1. **FOMO als Kern:** «Einmal im Leben» ist die Botschaft. Wer nicht dabei ist, verpasst es für immer.
2. **Web-Vorschau:** `one-shot-worldwide.expo.app` als öffentlicher Teaser.
3. **Geschlossene Beta:** 10–20 kontrollierte Tester (bekannte Personen) vor dem Launch.
4. **Launch 01.01.2027:** Globale Queue startet um 00:01 Uhr. Wer zuerst dran ist, macht das erste Foto.
5. **PR & Social:** Der Launch-Moment selbst ist PR-tauglich («Das erste Foto des Jahres, gemacht von einer Person auf der Welt»).

---

## 8. Wettbewerb & Differenzierung

| | Instagram / TikTok | ONE SHOT |
|---|---|---|
| **Inhalt** | Endloser Feed, alle posten | Ein Foto, einmal im Leben |
| **Knappheit** | Keine | Radikal (1 Person weltweit) |
| **Aufmerksamkeit** | Algorithmus, sinkt | Garantiert (24h Galerie + Top 100) |
| **Für Marken** | Teure, unkontrollierbare Reichweite | Knapp, fair, dichte-begrenzte Slots |

**Differenzierung:** ONE SHOT ist kein soziales Netzwerk, sondern ein **knappes Ereignis**. Es konkurriert nicht mit Instagram, sondern füllt eine Lücke, die Instagram bewusst nicht bedient: echte Knappheit.

---

## 9. Team

- **Philippe Boillat** — Gründer, Full-Stack (App, Backend, Cloud, Tests).
- **Offen / zu besetzen:** Marketing/PR, Rechtsberatung (Datenschutz, Zahlungsbedingungen), optional Beta-Koordination.

> Bewusst schlank gestartet. Externe Expertise (Recht, Marketing) wird punktuell zugekauft, nicht angestellt.

---

## 10. Finanzplan (Szenarien)

### 10.1 Kosten (monatlich, lean)

| Posten | Annahme | CHF/Monat |
|---|---|---|
| Supabase (Cloud-DB) | Pro-Plan | ~30 |
| Twilio (SMS) | Beta-Volumen, ~100 SMS | ~10 |
| EAS / Expo (Builds) | Free–Basic | 0–30 |
| Diverse (Domain, Tools) | — | ~10 |
| **Total (lean)** | | **~50–80** |

**Einmalige Kosten:**
- Rechtsform-Gründung + AGB/Datenschutz: CHF 2'000–10'000 (je nach Umfang)
- Apple Developer: CHF ~95/Jahr
- Google Play: CHF ~25 (einmalig)

### 10.2 Umsatz-Szenarien (Jahr 1, Annahmen)

| Szenario | Registrierte Nutzer | Trades/Jahr | Ø Preis | Trade-Gebühr (10 %) | Marken-Slots | **Total** |
|---|---|---|---|---|---|---|
| **Konservativ** | 10'000 | 500 | CHF 50 | CHF 2'500 | CHF 10'000 | **~CHF 12'500** |
| **Basis** | 50'000 | 5'000 | CHF 80 | CHF 40'000 | CHF 30'000 | **~CHF 70'000** |
| **Optimistisch** | 250'000 | 50'000 | CHF 100 | CHF 500'000 | CHF 120'000 | **~CHF 620'000** |

> Alle Zahlen sind Annahmen zur Illustration der Skalierung, keine Prognosen oder Versprechen. Die Trade-Gebühr skaliert linear mit der Anzahl Trades; die Marken-Slots sind durch die Dichte-Limits (24/Tag) gedeckelt.

### 10.3 Break-even

Bei leanen Kosten (~CHF 80/Monat = CHF 960/Jahr) ist der Break-even bereits im **konservativen Szenario** nach wenigen Monaten erreicht. Das Modell ist kapitalarm und skaliert über die Trade-Volumen.

---

## 11. Was wir brauchen (Funding / Ressourcen)

**Kein klassisches Funding nötig für den Start.** Der Start ist bootstrap-fähig. Benötigt werden:

1. **Rechtsform** (Einzelunternehmen oder AG) — Voraussetzung für Zahlungsanbieter und Verträge.
2. **Zahlungsanbieter** (Stripe Connect) — für echte Market-Zahlungen. Braucht die Rechtsform.
3. **SMS-Budget** (Twilio) — für die einmalige Nummernbestätigung.
4. **Beta-Tester** (10–20 Personen) — für die geschlossene Beta vor Launch.
5. **Optional:** Kleine Finanzierung für Marketing/PR rund um den Launch.

---

## 12. Risiken & Gegenmassnahmen

| Risiko | Wirkung | Gegenmassnahme |
|---|---|---|
| **Niedrige Adoption** | Zu wenige Trades | FOMO-Marketing, Launch-Moment als PR, geschlossene Beta als Social Proof |
| **SMS-Kosten / Missbrauch** | Kosten laufen aus | Rate Limits, Missbrauchsschutz, Nummer nur einmalig |
| **Recht (Alter, Datenschutz)** | Launch-Verzögerung | 18+-Modell, DSGVO/FADP-konforme Datenschutzerklärung, qualifizierte Beratung |
| **Zahlungsanbieter** | Kein Echtgeld | Stripe Connect früh onboarden, Rechtsform zuerst |
| **Einzelner Gründer** | Kapazität | Bewusst schlank, externe Expertise punktuell, klare Prioritäten |

---

## 13. Meilensteine

| Phase | Inhalt | Status |
|---|---|---|
| **Jetzt** | Businessplan, Pitch-Deck, Konzept-Doku | ✅ (dieses Dokument) |
| **Nächste** | Rechtsform gründen, Stripe Connect, Twilio-SMS, geschlossene Beta (10–20 Tester) | ⏳ |
| **Launch** | 01.01.2027 00:01 — globale Queue startet, echte Zahlungen aktiv | 🎯 |
| **Nach Launch** | Deals & Premium-Features, iOS, weitere Sprachen | 📋 |

---

## 14. Rechtliches & Compliance

- **Rechtsform:** Zu gründen (Einzelunternehmen oder AG). Voraussetzung für Stripe Connect und Verträge.
- **Datenschutz:** Datenschutzerklärung, Retention/Löschung, DPA mit Bild-Anbieter (Sightengine) — DSGVO/FADP-konform.
- **Alter:** 18+-Modell (Entscheidung ausstehend, siehe TODO P0).
- **Zahlungen:** Stripe Connect, Refund-Regeln, Store-Richtlinien (Apple/Google).
- **Nutzungsbedingungen:** Klare Regeln für Queue, Market, Brand Moments.

> Keine der Rechtsfragen ist als bereits bestätigt zu behandeln. Vor Launch mit qualifizierter Beratung prüfen.

---

## Anhang: Offene Produkt-/Rechtsentscheidungen (aus TODO)

- Start-Länder und Altersmodell (18+ oder Minderjährige mit Schutz).
- Moderationspflichten und Datenschutz konkretisieren.
- Privatnutzer-/Brand-Preise, Währung, Gebühren final abstimmen.
- Festpreis vs. optionale Auktion.
- Stripe Connect und Echtgeld erst nach Produkt-/Rechts-/Store-Entscheidungen.
