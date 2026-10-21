<!-- markdownlint-disable MD004 MD032 -->

# ONE SHOT | Executive Brief

Stand: 21.10.2026 · Zielgruppe: Investoren und Entscheider · Ziel: Freigabe einer kontrollierten Geräte-Beta, keine Echtgeld-Freigabe. Quellen: [aktuelle technische Dokumentation](../../one-app/README.md) und die auf den Folien angegebenen Codepfade. Vertraulichkeit: intern, Entwurf.

## STUFE 1: Das Folien-Deck (Human Readable)

Folie 1: ONE SHOT | Executive Brief
- Kernaussage (Header-Takeaway): Eine Person erhält jeweils 60 Sekunden für ihren Fotomoment.
- Empfohlenes Visuelles Layout: Big-Stat-Highlight, drei gleich breite Kennzahlenboxen.
- Folien-Inhalt:
  * 1 aktiver Turn zur gleichen Zeit
  * 60 Sekunden für einen Fotomoment
  * 24 Stunden öffentliche Sichtbarkeit
- Speaker Notes (Sprechtext): ONE SHOT strukturiert Aufmerksamkeit als zeitlich begrenzten Turn statt als unbegrenzten Feed. Die Regeln sind im Backend implementiert; Marktnachfrage ist noch nicht nachgewiesen.

Folie 2: Das Problem und die Antwort
- Kernaussage (Header-Takeaway): Knappheit macht individuelle Beiträge sichtbar und Reihenfolge nachvollziehbar.
- Empfohlenes Visuelles Layout: Split 50/50, Ausgangslage und Produktantwort.
- Folien-Inhalt:
  * Unbegrenzte Feeds fragmentieren die Aufmerksamkeit
  * Nachfrage bleibt in der Beta zu prüfen
  * ONE SHOT vergibt eine klare Bühne
  * Knappheit ist serverseitig erzwungen
- Speaker Notes (Sprechtext): Das Produkt stellt nicht mehr Beiträge in Aussicht, sondern eine klare Reihenfolge und einen eigenen Moment. Ob diese Knappheit Nutzer zur Teilnahme bewegt, muss die Beta mit tatsächlichem Verhalten prüfen.

Folie 3: Der Produktkreislauf
- Kernaussage (Header-Takeaway): Vom Beitritt bis zur Galerie folgt jeder Moment verbindlichen Regeln.
- Empfohlenes Visuelles Layout: Vier nummerierte Prozesszeilen.
- Folien-Inhalt:
  * Berechtigtes Konto tritt der Queue bei
  * Push informiert vor dem eigenen Turn
  * Foto entsteht innerhalb von 60 Sekunden
  * Galerie und Top 100 zeigen Resonanz
- Speaker Notes (Sprechtext): Die Datenbank vergibt und beendet Turns; der Client zeigt Position und verbleibende Zeit an. Push und Kamerafunktionen benötigen für die endgültige Abnahme echte Geräte.

Folie 4: Architektur mit klaren Zuständigkeiten
- Kernaussage (Header-Takeaway): Der Client bedient; Supabase entscheidet über Rechte und Transaktionen.
- Empfohlenes Visuelles Layout: Drei Spalten für Client, Regelwerk und Dienste.
- Folien-Inhalt:
  * Expo und React Native steuern Interaktionen
  * PostgreSQL-RPCs schützen Queue und Handel
  * Edge Functions liefern Medien und Push
- Speaker Notes (Sprechtext): Expo 57 und React Native 0.86 bilden den mobilen Client. PostgreSQL hält die Geschäftsregeln unter Row-Level-Security; Storage und Edge Functions übernehmen Medienzugriff, Scan und Push-Versand.

Folie 5: Identität und Zugang
- Kernaussage (Header-Takeaway): Öffentliche Entdeckung bleibt offen; aktive Teilnahme erfordert Berechtigung.
- Empfohlenes Visuelles Layout: Split 50/50, Gast/Privat und Business/Beta.
- Folien-Inhalt:
  * Gäste sehen Galerie und Top 100
  * Privatkonten bestätigen regulär ihre Nummer
  * Business-Konten benötigen eine Betreiberfreigabe
  * Beta-Konten erhalten eine befristete Ausnahme
- Speaker Notes (Sprechtext): Der neue Client unterstützt E-Mail- und Passwort-Login; private Konten verifizieren regulär ihre Telefonnummer einmalig am selben Konto. Nur ausdrücklich freigegebene Konten erhalten während des geschlossenen Dev-Tests die telefonfreie Ausnahme.

Folie 6: Foto, Entdeckung und Engagement
- Kernaussage (Header-Takeaway): Ein Foto wird geprüft, veröffentlicht und zeitlich begrenzt entdeckt.
- Empfohlenes Visuelles Layout: Vier nummerierte Prozesszeilen.
- Folien-Inhalt:
  * Kamera oder Mediathek liefern das Bild
  * Upload und Publikation prüfen die Deadline
  * Galerie sortiert chronologisch, Top 100 nach Stimmen
  * Details erfassen bewusste Views und Votes
- Speaker Notes (Sprechtext): Der Client komprimiert das Foto und lädt es in privaten Storage; die Veröffentlichung validiert Turn und Frist auf dem Server. Öffentliche Sichtbarkeit für 24 Stunden ist nicht mit einer vollständigen Löschung aller historischen Daten gleichzusetzen.

Folie 7: Positionsmarkt ohne Echtgeld
- Kernaussage (Header-Takeaway): Ein Testkauf tauscht zwei wartende Plätze; die ersten zehn sind geschützt.
- Empfohlenes Visuelles Layout: Split 50/50, Handelsregel und Zahlungsgate.
- Folien-Inhalt:
  * Nur Plätze hinter Position zehn verkäuflich
  * Käufer muss hinter dem Verkäufer stehen
  * Simulierter Kauf tauscht beide Tickets atomar
  * Echtgeld bleibt durch Datenbankregel gesperrt
- Speaker Notes (Sprechtext): Für einen Markttest mit zwei der zehn Testpersonen erzeugt das Betaskript bei Bedarf kurzlebige Füllpositionen. Der Testhandel ist derzeit aus; die Zahlungs-Constraint lässt keine echten Zahlungen zu.

Folie 8: Business und Vertrauen
- Kernaussage (Header-Takeaway): Markeninhalt wird geprüft; Meldungen und Einsprüche ergänzen die Moderation.
- Empfohlenes Visuelles Layout: Drei Spalten für Brand, Scan und Moderation.
- Folien-Inhalt:
  * Freigegebene Firmen bereiten Markenmedien vor
  * Foto-Scan nutzt die Sightengine-Integration
  * Meldungen, Blocks und Einsprüche sind vorhanden
- Speaker Notes (Sprechtext): Markenfotos und -videos benötigen Freigabe und erscheinen nur im zugewiesenen Live-Turn, nicht in der Galerie. Ein ausbleibendes Scan-Ergebnis kann zu nachgelagerter Prüfung führen; operative Moderationsfristen sind noch festzulegen.

Folie 9: Technischer Stand der Beta
- Kernaussage (Header-Takeaway): Zehn Konten sind bereit; die Teilnahme bleibt bis zur Freigabe geschlossen.
- Empfohlenes Visuelles Layout: Big-Stat-Highlight für Testkonten und Gates.
- Folien-Inhalt:
  * 10 Dev-Testkonten sind bereits angelegt
  * Beta und Testhandel bleiben geschlossen
  * Echtgeld ist in der Datenbank gesperrt
- Speaker Notes (Sprechtext): Die zehn Testadressen existieren in Supabase Auth; die Beta-Allowlist ist leer. Login, Queue, Push, Kamera, Upload und Platztausch mit der neuen Preview-Version stehen noch zur Geräteabnahme an.

Folie 10: Roadmap: vier Freigaben
- Kernaussage (Header-Takeaway): Geräteabnahme und Betriebsreife gehen Echtgeld und Launch voraus.
- Empfohlenes Visuelles Layout: Vier nummerierte Prozesszeilen.
- Folien-Inhalt:
  * Beta auf echten Geräten abnehmen
  * Identität, Moderation und Recovery absichern
  * Beitritt und Wiederkehr tatsächlich messen
  * Produktion und Zahlungen separat freigeben
- Speaker Notes (Sprechtext): Die nächste Entscheidung ist die kontrollierte Freigabe eines Gerätetests, nicht ein öffentlicher Launch. Vor Echtgeld müssen rechtliche Fragen, Provider-Integration, getrennte Produktionsumgebung und Betriebs-Runbook geklärt sein.

## STUFE 2: Automatisches PowerPoint-Generierungsskript (Python)

Das vollständige, direkt ausführbare Skript liegt in [generate-executive-deck.py](../../one-app/scripts/generate-executive-deck.py). Es verwendet `python-pptx` 1.0.2 und erzeugt [ONE-APP-ONE-SHOT-EXECUTIVE.pptx](ONE-APP-ONE-SHOT-EXECUTIVE.pptx) als editierbare 16:9-Datei samt Sprechernotizen. Nach Installation von `python-pptx==1.0.2` in der gewählten Python-Umgebung im Ordner `one-app` ausführen:

```powershell
python scripts/generate-executive-deck.py
```

Auf Windows `python` durch den vollständigen Pfad des aktiven Interpreters ersetzen, falls `python` auf den Store-Alias zeigt. Das bestehende 13-Folien-White-Paper-Deck bleibt unverändert.
