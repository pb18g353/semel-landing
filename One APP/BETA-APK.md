# Geschlossener Android-Betatest

Stand: 20.10.2026. Ausschliesslich Dev-Projekt `evtqswcjkpleoianiztd`;
kein Echtgeld. Das Launchdatum 01.01.2027 00:01 Europe/Zurich bleibt erhalten.

**Neuer Client-Flow (noch nicht in der unten verlinkten APK):** Private Tester
registrieren sich mit E-Mail, Passwort und Telefonnummer. Nach gegebenenfalls
noetiger E-Mail-Bestaetigung und Anmeldung bestaetigen sie die Nummer einmalig
per SMS. Ohne bestaetigte Nummer sind nur Live-Fotos und Gallery sichtbar;
Queue und Market bleiben gesperrt. Kein SMS-Login fuer Bestandskonten mehr.

## 30-Tage-Test ohne Telefonnummer

Dieser gesonderte Ablauf wird **erst nach dem Deploy** der Migration
`20261020020000_one_shot_phone_free_beta.sql` im **Dev-Projekt** moeglich.
Die normale Registrierung mit Telefonnummer bleibt unveraendert; die zehn
nummernlosen Testkonten muessen mit eindeutiger E-Mail, Passwort und
bestaetigter E-Mail vom Betreiber in Supabase Auth angelegt werden. Zugangsdaten
einzeln und sicher an Tester verteilen, nie in Chat, Git oder Skript eintragen.
Bis zur Migration sind diese Konten auf die Fotoansicht beschraenkt.

Im lokalen Terminal `ONE_APP_CLOUD_TEST_PROJECT=evtqswcjkpleoianiztd`,
`SUPABASE_SERVICE_ROLE_KEY` und `ONE_APP_BETA_TEST_EMAILS` (genau zehn
kommagetrennte E-Mail-Adressen) nur als Umgebungsvariablen setzen. URL und
Anon-Key kommen wie bisher aus der lokalen `.env`. Weder die zehn Passwoerter
noch der Service-Role-Key gehoeren in diesen Text oder in die App. Der
Betreiber prueft vor dem Start: Zahlungs-Gate aus, E2E-Modus aus, keine
fremden aktiven Queue-Eintraege, Moderation und Datenschutz fuer echte Fotos
geprueft. Die neue Beta-Ausnahme gilt ausschliesslich fuer bestaetigte
E-Mail-Konten auf der Dev-Allowlist, bis zum ersten Ablaufzeitpunkt von
Beta-Fenster bzw. individueller Freigabe, maximal fuer den einmal gestarteten
30-Tage-Zeitraum vor Launch. Ausserhalb davon braucht auch ein Tester eine
bestaetigte Nummer. Die Tester koennen sich mit E-Mail/Passwort anmelden;
das Verifikationsfeld wird bei aktiver Freigabe nicht angezeigt.

```powershell
Set-Location "one-app"
npm run beta:open
```

`beta:open` traegt die zehn vorhandenen Auth-UIDs in die Allowlist ein,
setzt beide Ablaufzeiten auf 30 Tage und aktiviert **nur** den simulierten
Test-Trade. Es aendert weder den Launchtermin noch das Echtgeld-Gate.
Nach Ablauf wird die Ausnahme automatisch unwirksam; eine neue Testphase
erfordert eine separate bewusste Entscheidung. `e2e_enabled` niemals fuer
diese mehrtaegige Phase aktivieren.

Market: Mit nur zehn Konten gibt es keine zwei handelbaren Warteplaetze,
weil 1 bis 10 geschuetzt sind und ein weiterer Platz gerade aktiv ist.
`npm run beta:market` legt deshalb elf eindeutige, maximal 15 Minuten
freigegebene Fuelleintraege an. **Vorher muss die aktive Queue leer sein**;
zwei Tester stehen bereit und treten direkt nach dem Befehl bei: der erste
erreicht Warteplatz 11 und inseriert zu einem simulierten Preis, der zweite
Warteplatz 12 und bestaetigt den Testkauf. Durch echte 60-Sekunden-Turns
veraendern sich diese Plaetze schnell; fuer weitere Market-Runden erst
zuruecksetzen und dann erneut vorbereiten. Keine Karte oder Bank wird benutzt.

```powershell
npm run beta:market
npm run beta:reset
npm run beta:close
```

`beta:reset` schliesst Fenster und simulierten Handel, loescht ausschliesslich
Spiel-Daten und Medien der freigegebenen Test-UIDs einschliesslich
Fuelleintraegen, prueft das Inventar und behaelt die zehn Auth-Konten samt
Passwoertern. Erst nach vollstaendig erfolgreichem Reset oeffnet es wieder
bis zum **urspruenglichen** Ablaufzeitpunkt, nie um weitere 30 Tage. Bei
Fehlern bleibt das Fenster geschlossen; den Befehl nicht unkontrolliert
wiederholen, sondern Bestand und Storage pruefen. `beta:close` sperrt den
Zugang und den Test-Trade sofort, ohne Testkonten zu loeschen.

Noch separat abzunehmen: Migration/pgTAP im Dev-Projekt, tatsaechlicher
Market-Ablauf mit zwei Geraeten, Reset samt Storage und anschliessender
erneuter Login/Shot. Diese Testphase ersetzt keinen echten SMS-Test.

## Vor der Einladung

### Kostenloser OTP-Probelauf ohne SMS

Supabase unterstuetzt Testnummern mit fest zugeordnetem OTP (`auth.sms.test_otp`).
Das prueft den Phone-Login der bestehenden APK, aber **weder SMS-Zustellung
noch den Besitz einer Telefonnummer**. Im gehosteten Dev-Dashboard blockiert
das Phone-Provider-Formular derzeit jedoch die Aktivierung ohne gueltige
SMS-Anbieter-Zugangsdaten (Twilio Account SID, Auth Token und Messaging Service
SID sind Pflichtfelder). Der Versuch vom 20.10. wurde abgebrochen, nichts
gespeichert. Keine erfundenen Anbieter-Zugangsdaten eintragen oder die
UI-Validierung umgehen. Die CLI-Datei `supabase/config.toml` allein
konfiguriert nicht die bereits ausgelieferte APK, solange die Einstellung nicht
gezielt auf das Dev-Projekt uebertragen wurde. Testnummern/Codes niemals in
Git, Chat oder APK speichern; nur kontrollierte Testkonten verwenden.

Nach dem Login den Auth-Benutzer im Dev-Dashboard pruefen: Phone bestaetigt,
UID noch nicht in `one_shot_beta_testers`, Queue weiterhin geschlossen.
Erst danach die gewuenschten UIDs mit kurzem Ablauf freigeben und das
Beta-Fenster separat oeffnen. Nach dem Test Testnummern/OTPs wieder aus der
Auth-Konfiguration entfernen und die Beta-Freigabe schliessen. Vor einer
externen Einladung echte SMS und Missbrauchsschutz separat abnehmen.

1. Kleine Testgruppe und Testland/-nummern festlegen. Tester ueber SMS-Kosten,
   Foto-Moderation (inklusive Sightengine), Aufbewahrung und Loeschung
   informieren. Datenschutzhinweise/DPA und Meldestelle fuer echte
   Personen/Fotos klaeren; bis dahin nur eigene kontrollierte Konten verwenden.
2. Fuer den integrierten Supabase-Twilio-SMS-Versand ist eine Twilio
   Messaging Service SID erforderlich. Der aktuelle **Limited trial** zeigt
   bei Messaging Services nur "Upgrade" und laesst keinen Service anlegen:
   fuer diesen Weg zuerst Twilio **Full access** freischalten (moegliche
   SMS-/Nummernkosten pruefen). Alternativ einen anderen von Supabase
   unterstuetzten SMS-Anbieter evaluieren; dessen Kosten und Anforderungen
   sind noch nicht geprueft. Danach in der Twilio Console unter Messaging >
   Services einen Messaging Service erstellen und unter Sender Pool einen
   SMS-faehigen Absender fuer das Testland hinzufuegen. Account SID, Auth
   Token und Messaging Service SID (beginnt mit `MG`) dort ablesen.
   **Alternative Twilio Verify:** Supabase bietet dafuer einen eigenen
   SMS-Provider; ein Verify Service hat eine `VA`-SID statt einer `MG`-SID.
   Im Twilio-Trial ist ein Verify-Service mit `VA`-SID vorhanden; Supabase
   bietet "Twilio Verify" an und verlangt Account SID, Auth Token und
   Verify Service SID. Laut Twilio darf die Verify-API im Trial fuer zuvor
   verifizierte Empfaenger genutzt werden (maximal fuenf Nummern, im
   Anmeldeland, 30 Tage, 100 SMS- und 40 Verify-Einheiten). Nur diesen
   Provider mit der `VA`-SID verbinden; `VA` und `MG` nicht vertauschen.
   Eine erste SMS-Registrierung ueber Supabase wurde vom Nutzer als erfolgreich
   gemeldet; erneute Anmeldung und Mehrnutzer-/Queue-Test stehen noch aus.
   SMS-Budget und Laenderfreigabe begrenzen. Im Supabase-Dev-Dashboard unter Authentication
   > Providers > Phone den Twilio-Verify-Provider auswaehlen, die dort abgefragten
   Twilio-Werte eintragen, Phone Auth aktivieren und speichern. Zugangsdaten
   ausschliesslich in Twilio/Supabase eingeben; keine Keys oder OTP-Codes in
   Chat, Git oder APK. OTP-Rate-Limits und CAPTCHA/Missbrauchsschutz vor
   externer Einladung pruefen. SMS sind nicht generell kostenlos.
3. Mit neuer APK: Tester registriert sich im Account-Tab mit E-Mail, Passwort
   und eigener E.164-Nummer, bestaetigt gegebenenfalls die E-Mail, meldet sich
   mit E-Mail/Passwort an und bestaetigt die Nummer einmalig per SMS. Danach
   prueft er erneuten Login ohne weitere SMS. Bis zur
   Aufnahme in die Tester-Liste darf die Queue vor Launch nicht offen sein.
   Betreiber ermittelt die Auth-UID im Dev-Dashboard unter Authentication > Users.
   Keine Telefonnummern im Repo oder Runbook ablegen.
4. Migration `20261020000000_one_shot_closed_beta.sql` ist auf dem
   Dev-Projekt angewendet und der Cloud-Test bestanden. Das neue Zeitfenster
   ist nach der Migration `NULL` (gesperrt).

## Beta-Fenster oeffnen

Nur ein Betreiber fuehrt im SQL-Editor des **Dev-Projekts** eine kurze,
nachvollziehbare Testfreigabe aus. UID(s) sind die zuvor per SMS verifizierten
Auth-Konten mit bestaetigter Telefonnummer, keine Telefonnummern und keine Service-Role-Keys in der App.
Vorher sicherstellen, dass kein automatisierter E2E-Lauf aktiv ist.

```sql
begin;
insert into public.one_shot_beta_testers(user_id, expires_at)
values ('00000000-0000-0000-0000-000000000001', clock_timestamp() + interval '2 hours')
on conflict (user_id) do update set expires_at = excluded.expires_at;
update public.one_shot_settings
set beta_enabled_until = clock_timestamp() + interval '2 hours'
where singleton;
commit;
```

Die Beispiel-UID **vor dem Ausfuehren ersetzen**. Nur bestaetigte Konten
eintragen; fuer weitere Tester je einen Eintrag anlegen. Beide Fristen muessen
gueltig sein. Ohne UID oder nach Ablauf kann niemand vor Launch beitreten.
Der bisherige E2E-Modus oeffnet die Queue fuer automatisierte Fixtures breiter:
`e2e_enabled` im normalen Betatest **nicht** aktivieren.

Wenn auch der Positionshandel getestet werden soll, erst nach Aufnahme der
Tester `test_trade_enabled` im SQL-Editor auf `true` setzen. Der simulierte
Kauf verlangt einen **aufgenommenen Kaeufer und Verkaeufer**, einen Preis und
mindestens 12 wartende Plaetze (Positionen 1-10 sind geschuetzt). Die Anzeige
ist nur fuer berechtigte Tester sichtbar. Es werden lediglich Positionen
getauscht und simulierte Gebuehren protokolliert, keine Karten oder Banken
angesprochen. `one_shot_payment_gate.enabled` bleibt `false`;
`ad_buying_enabled` bleibt ebenfalls `false`, bis die Brand-Ad-Slots separat
abgenommen sind. Fuer die erste kleine Gruppe kann der Handel aus bleiben.

## Abnahme vor der Weitergabe

- `npm run test:all` im Ordner `one-app`; die vorhandenen Cloud-E2E-Tests
  separat ausfuehren, niemals parallel zu einem laufenden Beta-Fenster.
- `ONE_APP_CLOUD_TEST_PROJECT=evtqswcjkpleoianiztd` setzen und
   `npm run test:beta:cloud` ausfuehren. Der transaktionale Test prueft die
   echte Beta-Zugangsschranke und rollt alle Aenderungen zurueck. Falls die
   Datenbankverbindung die Supabase-CA braucht, `NODE_EXTRA_CA_CERTS` auf
   ein lokal gespeichertes oeffentliches Supabase-CA-Zertifikat setzen;
   TLS-Pruefung nicht deaktivieren. Nicht bei laufender Beta-Session testen.
- Zwei echte Android-Geraete: SMS-Versand, OTP richtig/falsch/abgelaufen,
  erneuter Versand, Rate Limit, Netz-/Providerfehler und Session nach Neustart.
- Mit eingetragenen Konten: Queue, Handoff/Push, 60-Sekunden-Turn,
  Kamera/Upload, Gallery, Vote/View, Offline-Wiederaufnahme und Moderation.
  Nicht aufgenommene oder abgelaufene Konten muessen am Queue-Beitritt scheitern.
- Brand-Login benoetigt weiterhin eine separate Business-Freigabe,
   zusaetzlich eine bestaetigte Nummer; Medien eine manuelle Moderatorfreigabe. Brand-Video-Codec auf echten
  Android-/Web-Dateien gemaess [BRAND-CONTENT-FEATURE.md](BRAND-CONTENT-FEATURE.md#videoprofil-auf-echten-dateien-abnehmen) pruefen.
- Vor externen Tests die Moderations- und Datenschutzprozesse klaeren.
  iOS ist mit einer Android-APK nicht abgedeckt.

Die eigenstaendige Android-Preview-APK wurde am 20.10. gebaut:
[APK installieren](https://expo.dev/artifacts/eas/4aZCrC7g5Kjg97TuXjB76McA_oM7YO-Egj6LWTjWqYo.apk)
(EAS-Build `b4dfb61d-6761-49c8-bd50-1174dd1bfad9`). Die erste SMS-
Registrierung wurde vom Nutzer als erfolgreich gemeldet; weitere Geraete-
und Mehrnutzerabnahme steht noch aus. Bei spaeteren
Client-Aenderungen erneut bauen:

```powershell
Set-Location "one-app"
npx eas-cli build --platform android --profile preview
```

Den fertigen EAS-Installationslink nur der Testgruppe geben. Die APK ist ein
Android-Installationspaket, keine Google-Play-Freigabe. Sie braucht Internet
und nutzt das bestehende Supabase-Dev-Projekt; ein App-Update ist nach
Client-Aenderungen ein neuer Build, reine Backend-Freigaben brauchen keinen.

## Test beenden

Im Dev-SQL-Editor sofort sperren (nicht auf den automatischen Ablauf warten):

```sql
update public.one_shot_settings
set beta_enabled_until = null, test_trade_enabled = false
where singleton;
```

Danach Fenster und Inventar pruefen und Tester-Accounts samt Fotos nach der
vereinbarten Aufbewahrungsfrist kontrolliert bereinigen. Ein bereits genutzter
privater Lifetime-Shot bleibt an der Telefonnummer gebunden: weder
`consumed_at` noch `phone_claims` manuell zuruecksetzen. Fuer erneute
Durchlaeufe neue, dafuer vorgesehene Testkonten oder freigegebene
Business-Testkonten verwenden.