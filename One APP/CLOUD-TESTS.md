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
