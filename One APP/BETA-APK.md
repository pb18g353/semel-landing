# Geschlossener Android-Betatest

Stand: 21.10.2026. Ausschliesslich Dev-Projekt `evtqswcjkpleoianiztd`;
kein Echtgeld. Das Launchdatum 01.01.2027 00:01 Europe/Zurich bleibt erhalten.

**Neuer Auth-Flow im Preview-Build, noch nicht auf echten Geraeten abgenommen:** Private Nutzer registrieren
sich mit E-Mail/Passwort, bestaetigen vor dem oeffentlichen Launch die Mailadresse und hinterlegen danach
am selben Konto ihre Nummer per SMS (`phone_change`). Spaetere Logins brauchen
keine neue SMS. Die neue App bietet **keinen Phone-only-Login**: Alte
Phone-only-Testkonten vor dem Wechsel aus einer noch aktiven Session auf
**derselben UID** umstellen oder kontrolliert bereinigen; keinen neuen Account
mit derselben Nummer registrieren. Fuer die kontrollierte Dev-Beta bleibt
Auto-Confirm eingeschaltet; die E-Mail-Link-Abnahme folgt getrennt vor dem Launch.
Die unten referenzierte APK vom 20.10. nutzt noch den alten SMS-Login und darf
nicht fuer die neue Beta verteilt oder als Test des neuen Flows gewertet werden.
Ohne serverseitige Berechtigung zeigt der neue Startbildschirm nur Gallery und
Top 100; Live, Mein Shot und Market sind erst nach Freigabe sichtbar. Privat
braucht dafuer die bestaetigte Nummer, Firmen eine bestaetigte E-Mail und
Betreiberfreigabe. Ausdruecklich freigegebene, befristete Dev-Beta-Konten
koennen vor Launch ohne Nummer teilnehmen; das ist keine Launch-Ausnahme.
Das Profil fuer Registrierung und Login bleibt erreichbar.

## Vor der Einladung

### Historischer OTP-Probelauf der alten APK (nicht fuer neue Beta)

Supabase unterstuetzt Testnummern mit fest zugeordnetem OTP (`auth.sms.test_otp`).
Das haette nur den Phone-Login der alten APK geprueft, aber **weder SMS-Zustellung
noch den Besitz einer Telefonnummer**. Im gehosteten Dev-Dashboard blockierte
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
3. In der **neuen** APK: Tester erstellt einen E-Mail-/Passwort-Account,
   bestaetigt seine Mailadresse, meldet sich an und hinterlegt seine eigene
   E.164-Nummer am selben Konto. Code per SMS bestaetigen, danach erneut per
   E-Mail/Passwort anmelden. Bestehende Phone-only-Testkonten vor der neuen APK
   aus einer aktiven alten Session migrieren oder bereinigen und die UID pruefen. Bis zur
   Aufnahme in die Tester-Liste darf die Queue vor Launch nicht offen sein.
   Betreiber ermittelt die Auth-UID im Dev-Dashboard unter Authentication > Users.
   Keine Telefonnummern im Repo oder Runbook ablegen.
4. Migration `20261020000000_one_shot_closed_beta.sql` ist auf dem
   Dev-Projekt angewendet und der Cloud-Test bestanden. Das neue Zeitfenster
   ist nach der Migration `NULL` (gesperrt).

## Beta-Fenster oeffnen

Nur ein Betreiber fuehrt im SQL-Editor des **Dev-Projekts** eine kurze,
nachvollziehbare Testfreigabe aus. UID(s) sind bestaetigte Auth-Konten
(bei Privatkonten mit SMS-Nummernbestaetigung, ausser in der expliziten
befristeten Phone-free-Dev-Beta), keine Telefonnummern und keine Service-Role-Keys in der App.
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
- Brand-Login benoetigt weiterhin eine bestaetigte E-Mail und separate Business-Freigabe,
  aber keine SMS; Medien eine manuelle Moderatorfreigabe. Brand-Video-Codec auf echten
  Android-/Web-Dateien gemaess [BRAND-CONTENT-FEATURE.md](BRAND-CONTENT-FEATURE.md#videoprofil-auf-echten-dateien-abnehmen) pruefen.
- Vor externen Tests die Moderations- und Datenschutzprozesse klaeren.
  iOS ist mit einer Android-APK nicht abgedeckt.

Das **alte, nicht fuer die neue Beta freigegebene** Android-Preview-Artefakt vom 20.10.:
[APK-Archiv](https://expo.dev/artifacts/eas/4aZCrC7g5Kjg97TuXjB76McA_oM7YO-Egj6LWTjWqYo.apk)
(EAS-Build `b4dfb61d-6761-49c8-bd50-1174dd1bfad9`). Die erste SMS-
Registrierung wurde vom Nutzer als erfolgreich gemeldet; weitere Geraete-
und Mehrnutzerabnahme steht noch aus. **Neuer Preview-Kandidat vom 21.10.:**
[Android-Build](https://expo.dev/accounts/enaff/projects/one-app/builds/31d57f49-00fe-4ec7-9fc4-6224716f3125)
(`31d57f49-00fe-4ec7-9fc4-6224716f3125`, FINISHED, noch nicht auf Geraeten
abgenommen und nicht fuer die Testgruppe freigegeben). Bei spaeteren
Client-Aenderungen erneut bauen:

```powershell
Set-Location "one-app"
npx eas-cli build --platform android --profile preview
```

Den fertigen EAS-Installationslink nur der Testgruppe geben. Die APK ist ein
Android-Installationspaket, keine Google-Play-Freigabe. Sie braucht Internet
und nutzt das bestehende Supabase-Dev-Projekt; ein App-Update ist nach
Client-Aenderungen ein neuer Build, reine Backend-Freigaben brauchen keinen.

## 30-Tage-Testgruppe mit zehn bestehenden Konten

Die APK vom 20.10. ist **nicht final** fuer diesen Lauf. Die Auth-/Phone-free-
Beta-Migrationen sind im Dev-Projekt angewendet und die Beta-pgTAP-Suite ist
gruen. Der neue Preview-Kandidat muss noch mit E-Mail-Login, Gast-Tabs,
Queue-Gates sowie Reset auf echten Geraeten abgenommen werden. Test-OTP/echte
SMS fuer den spaeteren Privat-Launch separat
abnehmen; die zehn telefonfreien Beta-Konten pruefen gerade nicht diesen Weg.
Ohne diese Gates keine Einladung und kein offenes Beta-Fenster.

Die zehn Testkonten muessen **bereits in Supabase Auth existieren**, eindeutige
und von Supabase als bestaetigt markierte E-Mail-Adressen haben und **keine
Telefonnummer** besitzen. Auto-Confirm markiert die Adresse als bestaetigt,
beweist aber nicht den Besitz des Postfachs.
**Dev-Abgleich am 21.10.2026:** Beim ersten Check fehlten die zehn Aliase in
`auth.users`; beim erneuten Check sind **10/10 vorhanden**, von Supabase als
E-Mail-bestaetigt markiert und ohne Telefonnummer. Aliase und Passwoerter
ausserhalb von Supabase legen dort keine Auth-Konten an. Die beiden Beta-/Auth-Migrationen sind
im Dev-Projekt angewendet; `npm run test:beta:cloud` bestand 24 transaktionale
Assertions mit Rollback. Der allgemeine Cloud-pgTAP-Lauf bricht am bestehenden
Queue-/Foto-Bestand ab; diesen nicht fuer den Test loeschen. Das Beta-Fenster
ist weiterhin geschlossen. Die oeffentlichen Dev-Auth-Einstellungen melden
`mailer_autoconfirm=true`: Fuer genau diese geschlossene Testgruppe bleibt
Auto-Confirm an. Betreiber oder Tester legen die zehn Konten mit den bereits
gewaehlten Passwoertern im **Dev-Projekt** an (inzwischen erledigt), melden
sich danach testweise mit E-Mail/Passwort in der neuen Preview-App an und
belassen die Konten ohne Nummer. **Login am Geraet noch nicht abgenommen.**
Keine Freigabe fuer die Queue vor Tag X.
Vor dem oeffentlichen Launch E-Mail-Link-Bestaetigung separat aktivieren
und abnehmen; fuer reale Privatkonten gilt weiterhin die SMS-Pflicht.
Lesender Gegencheck mit bestehendem Supabase-CLI-Login:

```powershell
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
$env:NODE_EXTRA_CA_CERTS = Join-Path $env:TEMP 'one-app-supabase-ca.crt'
node scripts/check-beta-accounts.mjs
```

Der Check gibt nur Status je Tester aus, keine Passwoerter oder anderen
E-Mail-Adressen. Er meldet einen Fehler, solange Konten oder Migrationen
fehlen, E-Mail-Login deaktiviert ist oder Beta-/E2E-/Handels-/Echtgeld-Gates
nicht geschlossen sind. Auto-Confirm wird angezeigt, ist fuer die befristete
Dev-Beta aber kein Fehler; das Zertifikat muss lokal vorhanden sein, TLS
bleibt aktiv.
Fuer einen **nur lesenden** Auth-Ueberblick `node scripts/check-beta-accounts.mjs --inventory`
verwenden; der Modus zeigt pro Konto verknuepfte Daten und Betreiberrollen,
loescht aber nichts. Auth-Konten mit Fotos, Telefonbindung oder Rollen nicht
pauschal entfernen. Am 21.10. wurden 42 Auth-Konten gezaehlt, darunter die
zehn neuen Tester und 27 anonyme Altkonten; keine Loeschung durchgefuehrt.
Passwoerter ausschliesslich in einem verschluesselten Passwortmanager mit
getrennten Eintraegen pro Konto verwahren und nur den jeweiligen Testern
zugaenglich machen. Weder Passwoerter noch Service-Role-Key in Git, Chat,
Screenshots, APK oder eine geteilte Tabelle schreiben. Eine lokale
Betreiberliste kann E-Mail, Auth-UID, Testgeraet und Zustaendigkeit enthalten,
aber keine Passwoerter; sie bleibt ausserhalb des Repos.

Die zehn Testadressen liegen lokal in der gitignorierten Datei
`one-app/.env.beta.local`. Das Beta-Skript laedt sie automatisch; keine
Passwoerter oder Schluessel dort eintragen. Am Tag X im Ordner `one-app`
erst nach erfolgreicher Abnahme die Dev-Freigabe **lokal im Betreiber-Terminal**
setzen:

```powershell
$env:ONE_APP_CLOUD_TEST_PROJECT = 'evtqswcjkpleoianiztd'
```

Die lokale Liste muss **genau zehn** tatsaechlich bestehende Adressen
enthalten. `EXPO_PUBLIC_SUPABASE_URL` und
`SUPABASE_SERVICE_ROLE_KEY` muessen ebenfalls im lokalen Prozess verfuegbar
sein; den Service-Role-Key ausschliesslich vor Ort aus einem sicheren Speicher
setzen, nie in Chat oder Dateien des Repos uebernehmen. Das Skript prueft das
Dev-Projekt, die zehn bestaetigten/telefonfreien Auth-Konten, geschlossene
Echtzahlungen, geschlossenes E2E-Fenster und eine leere Beta-Allowlist.
**Erst nach ausdruecklicher Startfreigabe** ausfuehren:

```powershell
npm run beta:open
```

Das schreibt zehn UIDs in `one_shot_beta_testers`, oeffnet das Beta-Fenster
fuer 30 Tage und laesst den simulierten Handel deaktiviert.
`beta:market` aktiviert ihn nur fuer einen bewusst gestarteten Dev-Test und
erzeugt bei leerer aktiver Queue zwanzig kurzlebige Fuellpositionen; die beiden
Testkonten koennen dann handelbare Plaetze ab Position 11 belegen. Fuer einen gefuehrten
Android-UI-Test mit automatischem Cleanup siehe
[MAESTRO-TESTS.md](MAESTRO-TESTS.md#expliziter-market-test-dev-destruktiver-cleanup).
Keine dieser Befehle auf einem Produktionsprojekt verwenden.

### Runde zuruecksetzen

Vor jedem Reset Tester informieren: Fotos, Uploads, Queue-Positionen, Votes,
Trades und Testhistorie dieser zehn Konten (sowie temporaerer Market-Fixtures)
werden geloescht. Der Befehl schliesst zuerst das Beta-Fenster, prueft auf
fremde laufende Turns, loescht Testmedien und setzt die Testdaten zurueck.
**Auth-Konten, UIDs und Passwoerter bleiben erhalten.** Bei erfolgreichem
Reset oeffnet er das Fenster nur dann wieder, wenn die urspruengliche
30-Tage-Frist noch laeuft; er verlaengert sie nicht und laesst den
simulierten Handel ausgeschaltet.

```powershell
npm run beta:reset
```

Bei einem Fehler bleibt die Beta geschlossen; nicht blind wiederholen,
sondern Ursache und verbliebenes Inventar pruefen. Den Reset nur mit genau
dieser telefonfreien Testgruppe ausfuehren: Konten mit bestaetigter Nummer
oder fremde laufende Turns sind absichtlich ausgeschlossen. Fuer einen
Market-Test nach dem Reset bei leerer Queue `npm run beta:market` ausfuehren.
`npm run beta:close` beendet die Teilnahme und den Testhandel vorzeitig,
ohne Daten zu loeschen; danach oeffnet `beta:open` nicht einfach dieselbe
Allowlist erneut. Bei Bedarf zuerst den Zustand gezielt pruefen.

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
`consumed_at` noch `phone_claims` manuell zuruecksetzen. Nur die oben
beschriebene telefonfreie Dev-Beta-Gruppe darf per `beta:reset` fuer eine
weitere Runde innerhalb desselben Zeitfensters zurueckgesetzt werden.
