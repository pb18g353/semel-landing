# UMSETZUNGSPLAN — Vom finalen Design zur App

Stand: 20.11.2026

## Status

| Bereich | Zustand |
|---|---|
| Design (Preview-Site) | 5 Screens fertig: Live, Gallery, Top 100, Market, Account |
| App-Code (`one-app/src/`) | Phase 1–3 fertig: Design-Tokens, 10 Komponenten, 5 Screens (`src/screens/semel/`), `SemelApp` als aktiver Einstieg |
| Design-System | Farben, Schriften, Schatten in der Preview-Site etabliert (siehe unten) |

### Design-System (aus der Preview-Site gelernt)

- **Farben:** Teal `#00B2A9` (Primär, alle aktiven Pills), Orange `#FFA500` (Akzente/CTAs), Creme `#FAF6EC` (Hintergrund), Dunkel `#121214` (Text/Ränder), Grau `#6B7280` (Labels), Rot `#EF4444` (Likes), Grün `#10B981` (Online)
- **Regel:** Alle Elemente mit Teal-Hintergrund `#00B2A9` haben dunklen Text `#121214` (nie weiß). Schwarze Elemente (Bottom-Nav, Sort-Pills) behalten weißen Text.
- **Schriften:** Headline/Label → Rubik (500–800), Body → Plus Jakarta Sans (400–700)
- **Stil:** Weiße Karten, schwarze 2px-Ränder, harte Schatten `3px 3px 0 #121214` / `5px 5px 0 #121214`, Trennlinien `#F0EBE0`

---

## Phase 0: Letzte Design-Entscheidungen (vor Code)

1. ~~**App-eigenes Emoji/Icon entwickeln** (ersetzt u.a. das Herz)~~ — **ENTSCHIEDEN: Herz bleibt.**
   - Konzept-Seiten mit SVG-Vorschlägen wurden erstellt (abstrakt, Affe, Gorilla) und verworfen.
   - Das Like-Icon bleibt das Herz ❤️ — kein app-eigenes Emoji.
2. **Finaler Check aller 5 Screens** (Farben, Schriften, Texte)
3. **Design-Sign-off:** Preview-Site wird eingefroren (letzter Commit "Design final")

## Phase 1: Design-System in den Code ✅ (Commit c9484d0)

- `theme.ts` erweitern: alle Farben, Schriften, Schatten, Radii als Tokens
- Fonts laden (Expo: `@expo-google-fonts/rubik`, `@expo-google-fonts/plus-jakarta-sans`)
- Like-Icon: Herz (bestehendes ❤️) — kein app-eigenes Emoji (entschieden 20.11.2026)

## Phase 2: Gemeinsame Komponenten ✅ (Commit 35eb2d5)

- `Header` (Logo + 3 Icon-Buttons)
- `BottomNav` (Live / Gallery / Top 100 / Market)
- `Pill` (aktiv: Teal + dunkler Text; inaktiv: weiß)
- `Card` (weiß, 2px schwarzer Rand, harter Schatten)
- `Button` (Teal/Orange, harter Schatten)
- `Avatar`, `Badge`, `StatCard`, `SpotCard`, `RowCard`

## Phase 3: Screens umsetzen (Reihenfolge) ✅ (Commit 6a83b69)

1. **Live** (Design-Vorlage — zuerst)
2. **Gallery**
3. **Top 100**
4. **Market**
5. **Account**

Pro Screen: erst statisches Layout mit Mock-Daten (1:1 zum Screenshot), dann Daten anbinden.

## Phase 4: Funktionen & Logik

- **Gallery:** 24h-Upload-Counter, Sortierung (Neueste / Beliebteste / Goats)
- **Top 100:** Sortierung (Ewig / Dieser Monat / Heute), Like-Button mit Herz
- **Market:** Kauf-Flow, Countdown "Endet in …", Queue-Position, Marktwert
- **Account:** SMS-Verifizierung, Sprache/Theme, blockierte Personen, Abmelden
- **Live:** Position, Warteliste, Stage-Status

## Phase 5: Testen & Feinschliff

- Jeder Screen 1:1 gegen die Screenshots vergleichen (nebenbei)
- i18n: alle Texte in `de.ts` / `en.ts`
- Beta-Test-Checkliste abarbeiten

---

## Offene Fragen

1. **Dark Mode:** Account-Screen hat Theme-Auswahl (Hell/Dunkel) — soll Dark Mode implementiert werden oder nur Hell?
2. **Daten:** Welche Supabase-Tabellen existieren bereits für Spots, Queue, Likes?
3. **Kauf-Flow:** Welcher Zahlungsanbieter (Stripe/Apple Pay)?
4. ~~**App-Emoji:** Stil-Wunsch?~~ — **ENTSCHIEDEN: Herz bleibt, kein app-eigenes Emoji.**
