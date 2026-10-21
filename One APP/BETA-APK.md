# Geschlossener Android-Betatest

Stand: 21.10.2026. Ausschliesslich Dev-Projekt `evtqswcjkpleoianiztd`;
kein Echtgeld. Das Launchdatum 01.01.2027 00:01 Europe/Zurich bleibt erhalten.

**Neuer Auth-Flow lokal, noch nicht in der APK:** Private Tester registrieren
sich mit E-Mail/Passwort, bestaetigen die Mailadresse und hinterlegen danach
am selben Konto ihre Nummer per SMS (`phone_change`). Spaetere Logins brauchen
keine neue SMS. Die neue App bietet **keinen Phone-only-Login**: Alte
Phone-only-Testkonten vor dem Wechsel aus einer noch aktiven Session auf
**derselben UID** umstellen oder kontrolliert bereinigen; keinen neuen Account
mit derselben Nummer registrieren. Vor einer neuen APK die E-Mail-Bestaetigung im Supabase-
Dev-Projekt aktivieren/pruefen: historisch war Auto-Confirm eingeschaltet.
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
