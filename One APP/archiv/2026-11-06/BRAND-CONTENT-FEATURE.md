Die additive Migration `20261013000000_one_shot_brand_content.sql` wurde am 13.10.2026 auf dem Supabase-Dev-Projekt deployed. Sie implementiert private Brand-Assets, Business-Upload-Gates, manuelle Moderatorfreigabe mit Audit, Mehrfachzuordnung und getrennte Broadcast-Datensaetze. Vorbereitete Posts starten beim Queue-Aktivieren; Live-Foto-Fallbacks bleiben bis zum Turnende aktiv und werden nicht in `one_shot_photos` geschrieben. Beide Medienwege verwenden zeitlich begrenzte Signierung.

**Validiert lokal:** `npm run test:all` (100 Unit-Tests, 10 DB-Vertraege, 1 optionaler Remote-Test uebersprungen, TypeScript-Typecheck); SQL-Migration und pgTAP-Skript syntaktisch geparst. **Cloud:** Migration und `one-shot-image`/`one-shot-e2e` deployed. Der geschuetzte Cloud-E2E-Lauf ist noch offen, da `ONE_APP_E2E_OPERATOR_EMAIL` und `ONE_APP_E2E_OPERATOR_PASSWORD` lokal fehlen; der Runner stoppte vor Login, ohne E2E-Fenster oder Testkonten anzulegen. Docker/Postgres fehlt fuer lokalen pgTAP-Lauf. Reale Uploads/Video-Codec auf Android/iOS/Web und native Geraeteabnahme bleiben ebenfalls offen. Der iOS-Picker exportiert H.264 bis 1080p; Android liefert noch keine garantierte Transkodierung. Bis zur manuellen Freigabe bleiben Assets privat. Echtgeld, Preise und private Videos sind nicht Teil dieser Implementierung.
# Brand Content Feature

Stand: 13.10.2026 · Konzeptentwurf

## Beschlossene Produktregeln

- Brand Content ist ein eigener Ablauf fuer serverseitig freigegebene Business-Konten.
- Brands koennen Inhalte vor ihrem Queue-Turn vorbereiten und vorab hochladen.
- Erlaubte Brand-Medien: Foto und kurzes Video/Short. Private Konten bleiben zum Start bei Fotos; private Videos sind nicht Teil dieses Features.
- Ein freigegebener vorbereiteter Inhalt wird erst beim tatsaechlichen Start des zugeordneten Queue-Turns veroeffentlicht. Positionen versprechen keine Uhrzeit.
- Der Brand-Turn laeuft nach der Veroeffentlichung die vollen 60 Sekunden. Das gilt auch fuer vorbereitete Posts.
- Steht beim Turnstart kein freigegebener vorbereiteter Inhalt bereit, kann die Brand wie bisher live ein Foto aufnehmen; auch dieser Turn laeuft 60 Sekunden.
- Brand Content muss fuer Nutzer klar als Markeninhalt erkennbar sein.
- Brand-Beitraege erscheinen nicht in der nutzergenerierten Gallery, erhalten keine Votes und nehmen nicht an der Top 100 teil.
- Brand-Beitraege sind nur waehrend ihres aktiven 60-Sekunden-Slots als Live-Moment sichtbar; danach gibt es keine separate Brand-Gallery.
- Nutzer koennen den Videoton selbst ein- oder ausschalten.
- Brand-Videos sind maximal 30 Sekunden lang.
- Ein unveraendertes, freigegebenes Werbevideo darf in mehreren spaeteren Brand-Slots wiederverwendet werden. Jede Ausstrahlung ist ein eigener 60-Sekunden-Turn.
- Nach der letzten geplanten Ausstrahlung werden die Video-Dateien (Original und Transkodierungen) entfernt. Reporting- und Audit-Metadaten unterliegen einer separaten Retention-Regel.

## Vorgeschlagener Ablauf

1. Eine freigegebene Brand erstellt einen Entwurf und laedt ein Foto oder Video in einen privaten Storage-Bereich.
2. Der Server prueft Konto, Dateityp, Groesse, Dauer und Upload-Vollstaendigkeit. Der Inhalt bleibt privat.
3. Das Medium wird vorab moderiert. Nur ein vollstaendig hochgeladener und freigegebener Inhalt kann den Status `ready` erhalten.
4. Die Brand ordnet einen `ready`-Inhalt einem oder mehreren eigenen wartenden Queue-Eintraegen zu. Inhalt und Zuordnungen koennen bis zum Start des jeweiligen Turns ersetzt oder entfernt werden.
5. Wenn der Server den Eintrag tatsaechlich auf `active` setzt, bindet er den Inhalt atomar und idempotent an diesen Turn und veroeffentlicht ihn. Der Client-Timer ist nicht massgeblich.
6. Die automatische Veroeffentlichung startet den 60-Sekunden-Brand-Turn; danach gibt der Server die Queue weiter. Ist kein `ready`-Inhalt zugeordnet, bleibt der bestehende 60-Sekunden-Live-Fotoablauf erhalten.

## Noetige Bausteine

### Medien und Storage

- Medienmodell um `photo` und `video` erweitern, ohne die bestehenden privaten Foto- und Engagement-Regeln unbeabsichtigt zu aendern.
- Private Uploads mit serverseitig gepruefter Kontoinhaberschaft und Queue-Zuordnung; keine oeffentlichen Storage-Pfade.
- **MVP-Vorschlag zur technischen Validierung:** MP4 mit H.264-Video und AAC-Audio, Hochformat 9:16, maximal 1080p/30 fps und 50 MiB Upload-Grenze. Nach dem Upload auf ein einheitliches, bandbreitenschonendes Wiedergabeprofil transkodieren; Uploadgrenze und Profil vor Implementierung mit Storage-/Transcoding-Anbieter und Kosten verifizieren. Die maximale Videolaenge von 30 Sekunden ist beschlossen.
- Video einmal abspielen, nicht in einer Endlosschleife. Nach Clip-Ende bleibt der Brand-Post bis zum Ende des 60-Sekunden-Turns sichtbar; danach normaler Queue-Handoff.
- Ton startet standardmaessig stumm. Ein sichtbarer, barrierefrei benannter Player-Schalter erlaubt dem Nutzer Ein/Aus; die Nutzerwahl soll fuer weitere Clips respektiert werden. Nie ungefragt mit Ton starten.
- Uploads muessen wiederaufnehmbar oder sauber als unvollstaendig erkennbar sein. Unvollstaendige Dateien duerfen nie veroeffentlicht werden.

### Moderation und Rechte

- Die aktuelle `one-shot-scan`-Pipeline prueft Bilder; sie kann nicht als Video-Moderation vorausgesetzt werden.
- Vor automatischer Veroeffentlichung braucht es eine Video-Pruefung fuer repräsentative Frames und, falls Ton enthalten ist, Audio. Ein nicht verfuegbares oder noch laufendes Pruefergebnis bedeutet `not ready`, nicht automatische Veroeffentlichung.
- Moderationsoberflaeche, Einspruch/Audit und Storage-Zugriff muessen Video-Dateien unterstuetzen.
- Brand muss bestaetigen, dass sie Rechte an Video, Musik, Logos und abgebildeten Personen besitzt. Verfuegbarkeit und rechtliche Eignung eines Pruefanbieters sind vor dem Einsatz zu klaeren.

### Queue und Veröffentlichung

- Die serverseitige Aktivierung des Queue-Eintrags ist der einzige Ausloeser der automatischen Veroeffentlichung.
- Zuordnung, Moderationsfreigabe und Veroeffentlichung muessen unter Datenbank-Lock nochmals geprueft werden. Wiederholte Requests duerfen keinen zweiten Post erzeugen.
- Wenn Freigabe, Datei oder Zuordnung beim Start fehlt, darf die Queue nicht auf Videoverarbeitung warten: Brand erhaelt den bestehenden Live-Foto-Turn.
- Bei einer abgelehnten Datei bleibt der Entwurf privat und kann ersetzt werden; abgelehnte Medien werden nie automatisch publiziert.
- Der aktive Brand-Post erscheint als klar gekennzeichneter Brand-Moment waehrend des 60-Sekunden-Turns, nicht in der nutzergenerierten Gallery.
- Brand-Momente duerfen keine Votes erhalten und nicht in die Top 100 einfliessen. Sie sind nur waehrend des aktiven Turns sichtbar und werden danach nicht in einer Brand-Gallery archiviert.

### App und Feed

- Business-Konten erhalten einen Bereich fuer Entwuerfe, Uploadstatus, Moderationsstatus und Zuordnung zum Queue-Eintrag.
- Foto/Video-Aufnahme fuer private Konten bleibt unveraendert.
- Brand-Ansicht braucht definierte Wiedergabe, Lade-/Fehlerzustand, Untertitel-/Accessibility-Verhalten, Datenverbrauch und Schutz vor unerwuenschtem Autoplay mit Ton.
- Wenn Brand-Leistungswerte benoetigt werden, separat und aggregiert ausweisen (z. B. Ausspielungen/abgespielte Clips), nicht als Community-Votes oder Top-100-Rang.

### Tests und Betrieb

- DB-/RPC-Vertraege fuer fremde Konten, nicht freigegebene Medien, falsche Queue-Eintraege, Abbruch, Wiederholung und konkurrierende Aktivierung.
- E2E fuer Foto und Video: Upload, Moderation, Warten, automatische Veroeffentlichung beim echten Turnstart, Live-Foto-Fallback, Feed-Auslieferung und Cleanup.
- Fehlerfaelle: Upload unvollstaendig, Moderation abgelehnt/ausgefallen, Queue wird vor dem Turn umsortiert, App offline und doppelter Aktivierungs-/Publish-Aufruf.
- Videos benoetigen eigene Storage-, Bandbreiten-, Moderations- und Retention-Metriken.

## Noch zu entscheiden

1. **Videoprofil:** Das technische Profil (MP4 H.264-AAC / 1080p bei 30 fps / 50 MiB Upload-Grenze) mit Storage, Transcoding, Moderation und realen Uploadtests validieren. Maximale Clipdauer: 30 Sekunden.
2. **Retention:** Aufbewahrungsfrist fuer Reporting- und Audit-Metadaten festlegen. Video-Dateien selbst werden nach der letzten geplanten Ausstrahlung entfernt.

### Videoprofil auf echten Dateien abnehmen

Der Client prueft derzeit nur `video/mp4`, Dateigroesse und Dauer. MP4 allein
garantiert weder H.264 noch AAC; die iOS-Exportvorgabe garantiert kein
einheitliches Android- oder Web-Ergebnis. Vor einer Freigabe fuer reale
Brand-Videos folgende Matrix mit **eigenen, nicht sensiblen** Clips ausfuehren:

| Quelle | Positivfall | Negativfall |
|--------|-------------|-------------|
| Android (echtes Geraet) | Kamera-MP4 und Galerie-MP4, je <=30 s/50 MiB; Upload, manuelle Freigabe und Wiedergabe auf Android und Web | HEVC-/AV1-MP4, falls vom Picker geliefert; nicht ohne Codec-Nachweis als kompatibel freigeben |
| iOS (echtes Geraet) | Kamera-/Galerie-Clip nach H.264-Export; Upload und Wiedergabe auf iOS und Android | >30 s oder >50 MiB muss vor Upload abgewiesen werden |
| Web (Desktop und mobil) | MP4-Upload und Wiedergabe mit stummem Start, Ton- und Pause-Steuerung | Falscher MIME-Typ und unlesbare Datei muessen eine Fehlermeldung zeigen |

Fuer jeden Positivfall die **tatsaechlich hochgeladene Datei** (nicht nur die
Picker-Metadaten) mit `ffprobe` pruefen:

```sh
ffprobe -v error -show_entries format=format_name,duration,size -show_entries stream=codec_type,codec_name,width,height,r_frame_rate -of json clip.mp4
```

Akzeptanz fuer das vorgeschlagene Profil: Videostream `h264`, optionaler
Audiostream `aac`, hoechstens 1080p/30 fps, 30 s und 50 MiB. Anschliessend
den echten Moderations-/Broadcast-Ablauf abnehmen: vor Freigabe kein Live-Post,
waehrend des Turns Wiedergabe auf Android/iOS/Web, danach kein oeffentlicher
Zugriff. HEVC/AV1 oder abweichende Streams bleiben bis zur Entscheidung ueber
Transkodierung oder serverseitige Profilpruefung **nicht freigegeben**. Den
Test nur im Dev-Projekt ausfuehren; E2E-Fenster und Testkonten danach bereinigen.

## Abgrenzung zum bestehenden Stand

Die additive Migration `20261013000000_one_shot_brand_content.sql` wurde am 13.10.2026 auf dem Supabase-Dev-Projekt deployed. Sie implementiert private Brand-Assets, Business-Upload-Gates, manuelle Moderatorfreigabe mit Audit, Mehrfachzuordnung und getrennte Broadcast-Datensaetze. Vorbereitete Posts starten beim Queue-Aktivieren; Live-Foto-Fallbacks bleiben bis zum Turnende aktiv und werden nicht in `one_shot_photos` geschrieben. Beide Medienwege verwenden zeitlich begrenzte Signierung.

Der EN/DE-Business-Client bietet Upload, Status, Wiederholung, Zuordnung und Loeschen nach der letzten geplanten Ausstrahlung. Die Moderationsseite zeigt Foto/Video-Vorschauen; eine tatsaechliche Videolaenge ueber 30 Sekunden oder Bilddimension ueber 1080p blockiert die Freigabe. Der Live-Player startet stumm und bietet Ton-/Pause-Steuerung. Brand-Posts erscheinen nur waehrend des Slots und nicht in Gallery, Votes oder Top 100.

**Validiert lokal:** `npm run test:all` (101 Unit-Tests, 10 DB-Vertraege, 1 optionaler Remote-Test uebersprungen, TypeScript-Typecheck); SQL-Migration und pgTAP-Skript syntaktisch geparst. **Cloud:** Beide Migrationen sowie `one-shot-image`/`one-shot-e2e` deployed. Cloud-E2E bestanden (22 Fixtures, alle 13 Brand-Checks true): vorbereitete Ausstrahlung, manueller Review, Live-Foto-Fallback fuer volle 60 Sekunden, Gallery-Ausschluss, Wiederverwendung, Ablauf der Signaturen und Loeschung nach letzter Nutzung. Inventory-Proof: Queue 0→0, Nutzerfotos 7→7, Brand-Dateien 0→0, 0 Fixture-Konten; E2E-/Test-Trade-Fenster geschlossen. Docker fehlt nur fuer lokalen pgTAP-Lauf. Reale Uploads/Video-Codec auf Android/iOS und native Geraeteabnahme bleiben offen. Der iOS-Picker exportiert H.264 bis 1080p; Android liefert noch keine garantierte Transkodierung. Bis zur manuellen Freigabe bleiben Assets privat. Echtgeld, Preise und private Videos sind nicht Teil dieser Implementierung.