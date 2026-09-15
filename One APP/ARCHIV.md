# Projektarchiv

Stand: 15.09.2026

## Gesicherte Quellstaende auf GitHub

Repository: [ONE-APP-Projekt auf GitHub](https://github.com/pb18g353/ONE-APP-Projekt)

| Konzept | Git-Tag | Commit |
| --- | --- | --- |
| Regionale Sponsor-App vor dem One-Shot-Wechsel | `archive/regional-sponsor-2026-09-09` | `2ded13c` |
| Globaler One-Shot mit direkter Uebergabe, vor Cloud-Rollout | `archive/one-shot-2026-09-15` | `3e52c02` |

Beide annotierten Tags wurden nach GitHub gepusht. Sie enthalten den jeweils versionierten Code, Dokumentation und Migrationen. Nicht versionierte Dateien sind nicht enthalten.

Zum spaeteren Weiterentwickeln eines Konzepts kann aus seinem Tag ein eigener Branch oder ein separates Arbeitsverzeichnis erstellt werden. Das aktuelle Projekt muss dafuer nicht zurueckgesetzt werden. Beispiel fuer die regionale Sponsor-App in einem neuen Nachbarordner, aus dem Repository ausgefuehrt:

```powershell
git fetch origin --tags
git worktree add -b revisit/regional-sponsor ../ONE-APP-Regional-Archiv archive/regional-sponsor-2026-09-09
```

## Bewusster Verzicht auf Cloud-Datenarchiv

- Der Benutzer bestaetigt, dass das bestehende Supabase-Projekt ausschliesslich seine Entwicklungsumgebung ist und weiterverwendet werden darf. Eine separate Umgebung ist nicht zwingend.
- Projekt `One APP`, Referenz `evtqswcjkpleoianiztd`: am 15.09.2026 erreichbar. Die Abfrage physischer Backups lieferte eine leere Liste, PITR war deaktiviert. Das ist kein Wiederherstellungsnachweis.
- Der versuchte CLI-Schemaexport scheiterte wegen fehlendem Docker/Podman. Es liegt dadurch kein bestaetigter Datenbankexport vor.
- Der Benutzer hat anschliessend ausdruecklich bestaetigt, dass alte Daten und Bilder nicht mehr benoetigt werden. Deshalb ist fuer diesen Umbau kein Daten-/Bildbackup erforderlich. Das Code-Archiv reicht fuer eine spaetere Wiederaufnahme mit frischer Datenbank; alte Nutzerinhalte sind nicht gesichert.
- Nicht versionierte Konfiguration, benoetigte Zugangsdaten und externe Dienste (SMS, Firebase/EAS, RevenueCat) muessen getrennt inventarisiert und sicher verwahrt werden. Keine Secrets oder personenbezogenen Exporte nach GitHub hochladen.
- Ein alter App-Code oder ein erneutes Ausfuehren alter Migrationen stellt einen veraenderten Cloud-Bestand nicht automatisch wieder her. Fuer die spaetere Wiederaufnahme das passende Backend gesondert aufbauen oder eine gepruefte Wiederherstellung verwenden.

Die One-Shot-Migrationen und die Storage-Schutzkorrektur wurden am 15.09.2026 in der bestehenden Cloud-Entwicklungsumgebung angewendet. 157 SQL-Verhaltenstests bestanden. Die alten 47 Fotos blieben erhalten, sind aber kein separat gesichertes Archiv. Details in `FORTSCHRITT.md`.
