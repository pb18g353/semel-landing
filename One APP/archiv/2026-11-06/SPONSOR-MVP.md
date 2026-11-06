# ONE APP - Regionales Sponsor-MVP

## Produktkern

ONE APP ist eine regionale Live-Moment-Plattform. Immer nur eine Person gestaltet den aktuellen Moment. Lokale Unternehmen und Veranstalter finanzieren zeitlich begrenzte Challenges, Spiele und Belohnungen, statt klassische Bannerwerbung einzukaufen.

Der bestehende Foto-Queue-Flow bleibt das erste Spielmodul. Er beweist die technische Basis aus Warteschlange, Push-Benachrichtigung, Kamera, Standort und gemeinsamem Feed.

## Pilotangebot

- Eine klar begrenzte Region oder Veranstaltung, zum Beispiel Campus, Stadtfest oder Festivalareal.
- Manuell verkaufte Sponsor-Fenster von 5 bis 15 Minuten.
- Pro Fenster ein Partner, eine einfache Foto-Challenge und eine klar verstaendliche Belohnung.
- Native Kennzeichnung als "Gesponserter Moment" in Champagne Gold.
- Auswertung mit Teilnahmen, abgeschlossenen Beitraegen und eingeloesten Belohnungen.

## Self-Service und Preislogik

- Sponsoren planen Kampagnen im separaten `ONE Sponsor Studio`, speichern Entwuerfe und reichen eine serverseitig berechnete Offerte ein.
- Der Basistarif betraegt im Pilot CHF 12 pro Minute, mindestens CHF 60. Kampagnen dauern 5 bis 60 Minuten.
- Ab 60 Tagen Vorlauf gilt 20 Prozent Vorausbuchungsrabatt, ab 30 Tagen 10 Prozent Rabatt und ab 7 Tagen der Standardtarif.
- Zwischen 24 Stunden und 7 Tagen gilt ein Kurzfristaufschlag von 25 Prozent; unter 24 Stunden ein Expressaufschlag von 50 Prozent.
- Kampagnen muessen mindestens 15 Minuten im Voraus geplant werden. Eine Offerte ist maximal 24 Stunden und nie ueber zehn Minuten vor Kampagnenstart hinaus gueltig.
- Preis, Tarifstufe, Vorlauf, Dauer und Preisversion werden bei der Einreichung unveraenderlich gespeichert. Der Browser kann keinen Preis vorgeben.
- Im Pilot erfolgt die Freigabe durch ONE und die Abrechnung manuell. Eine spaetere Zahlungsintegration kann nach erfolgreicher Zahlung denselben Freigabeprozess automatisiert ausloesen.

## Erste Kampagnenformate

1. Foto-Challenge: Nutzer erfuellen ein Motiv oder eine Aufgabe im bestehenden Kamera-Slot.
2. Gutschein-Moment: Eine begrenzte Zahl lokaler Vorteile wird nach einer Teilnahme freigeschaltet.
3. Quiz oder Verlosung: Erst nach dem Foto-Piloten, mit rechtlicher Pruefung und Schutz vor Mehrfachteilnahmen.

## Nicht Teil des ersten MVP

- Kein allgemeiner Werbe-Feed und keine Bannerrotation.
- Keine automatische Auktion oder Self-Service-Buchungsplattform.
- Kein vollstaendiges Ticketing, Event-Commerce oder Mapbox-Zwang.
- Keine Bezahlung pro Werbeaufruf und keine unlimitierten Geldbelohnungen.

## Pilot-Messwerte

- Anteil der aktiven Nutzer, die einem Sponsor-Moment beitreten.
- Abschlussrate vom Queue-Beitritt bis zum veroeffentlichten Beitrag.
- Zeit bis zur Teilnahme und Abbruchquote in der Queue.
- Einloesungsrate einer Belohnung beim lokalen Partner.
- Wiederkehrende Nutzung waehrend derselben Veranstaltung.

Produktiv messbar sind Queue-Beitritte, Abbrueche nach Grund, Abschlussrate, eindeutige Teilnehmende mit veroeffentlichtem Foto, Beitraege, ausgestellte Ansprueche und vom Partner bestaetigte Einloesungen. Die Kampagne wird beim Queue-Beitritt serverseitig eingefroren, damit ein spaeterer Abschluss auch nach Ende des kurzen Kampagnenfensters korrekt zugeordnet bleibt.

## Schutz und Betrieb

- Kampagnen werden im Pilot manuell geprueft und veroeffentlicht.
- Gesponserte Inhalte werden sichtbar gekennzeichnet und frequenzbegrenzt.
- Belohnungen benoetigen Mengenlimits, Ablaufzeiten und serverseitige Einmal-Einloesung.
- Der Pilot stellt pro Nutzer und Kampagne genau einen serverseitigen Anspruchscode aus. Eine Partneransicht zur Bestaetigung der tatsaechlichen Einloesung folgt mit der Sponsor-Auswertung.
- Zugeordnete Partnerkonten sehen im Konto-Tab nur ihre eigenen Kampagnenmetriken und koennen ausschliesslich deren Anspruchscodes bestaetigen.
- Im manuellen Pilot erstellt der Partner zuerst ein regulaeres E-Mail-Konto. Die Kampagne wird diesem Konto anschliessend durch das Backoffice ueber `partner_user_id` zugeordnet.
- Das Backoffice ist eine separate lokale Browseroberflaeche und kein Teil der mobilen App. Es kann Kampagnen als Entwurf erstellen, Partner per E-Mail zuordnen, veroeffentlichen, abschliessen oder abbrechen.
- Das Sponsor Studio liegt unter `one-app/admin/sponsor.html`. Sponsoren koennen dort ein Konto erstellen, Preise vergleichen, eigene Entwuerfe verwalten, Buchungen einreichen und deren Status verfolgen.
- Admin-Aktionen benoetigen einen gueltigen Benutzer-JWT und eine private serverseitige Betreiberfreigabe. Der Service-Role-Schluessel wird nie an den Browser oder die App ausgeliefert.
- Pro Location koennen sich veroeffentlichte Kampagnen zeitlich nicht ueberschneiden. Abgeschlossene und abgebrochene Kampagnen koennen nicht wieder aktiviert werden.
- Nach der Betreiberfreigabe wird die Kampagne als geplant veroeffentlicht. Sie erscheint in der App automatisch erst innerhalb ihres serverseitig geprueften Start- und Endzeitfensters; ein separater Aktivierungs-Cron ist nicht erforderlich.
- Moderation, Datenschutz, Betrugserkennung und Gewinnspielrecht werden vor dem jeweiligen Format geprueft.
- Separate regionale Queues verhindern eine einzige globale Warteschlange und halten Inhalte lokal relevant.

## Naechster Produktbeweis

Ein Pilot mit einem Veranstalter und zwei bis fuenf lokalen Partnern reicht aus. Entscheidend ist nicht die Zahl verkaufter Anzeigen, sondern ob Nutzer freiwillig teilnehmen und ein Sponsor eine messbare lokale Aktion erhaelt.
