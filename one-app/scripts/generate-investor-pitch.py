"""Build the ONE SHOT meeting pitch without replacing the technical brief."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path


SOURCE = Path(__file__).with_name("generate-executive-deck.py")
specification = spec_from_file_location("one_shot_deck_layout", SOURCE)
if specification is None or specification.loader is None:
    raise RuntimeError(f"Could not load the slide layout: {SOURCE}")
layout = module_from_spec(specification)
specification.loader.exec_module(layout)

layout.DESTINATION = SOURCE.parents[2] / "One APP" / "canva-pitch" / "ONE-APP-ONE-SHOT-INVESTOR-PITCH.pptx"
layout.SLIDES = [
    {
        "title": "one shot. | Ein Moment gehört dir",
        "takeaway": "Eine Person erhält jeweils 60 Sekunden für ihren Fotomoment.",
        "layout": "Kennzahlen-Fokus",
        "bullets": ["Nur eine Person ist gleichzeitig dran", "60 Sekunden für das eigene Foto", "Ein Shot pro Privatkonto"],
        "labels": ["GLEICHZEITIG", "AUFNAHME", "EINMALIG"],
        "values": ["01", "60 s", "1×"],
        "source": "README.md · supabase/migrations/20260914000000_global_one_shot.sql",
        "notes": "In einem endlosen Feed kann jeder jederzeit posten, aber niemandem gehört der Moment. ONE SHOT gibt genau einer Person für 60 Sekunden die Bühne.",
    },
    {
        "title": "Aufmerksamkeit hat keine Warteschlange",
        "takeaway": "Beiträge konkurrieren sofort mit allem, was danach kommt.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Gleichzeitige Posts konkurrieren direkt", "Der nächste Scroll verdrängt Beiträge", "Niemand erhält einen garantierten Turn"],
        "labels": ["KONKURRENZ", "FLÜCHTIGKEIT", "KEIN TURN"],
        "values": ["01", "02", "03"],
        "source": "Produktthese; keine externen Nutzungs- oder Marktstatistiken behauptet",
        "notes": "Diese drei Beobachtungen beschreiben das Problem, das wir testen wollen, nicht bereits gemessene Marktgrössen. Die Beta wird zeigen, ob Nutzer für einen klar zugeteilten Moment tatsächlich warten.",
    },
    {
        "title": "Aus Warten wird ein Ereignis",
        "takeaway": "Die Queue gibt jedem Moment einen Anfang und ein Ende.",
        "layout": "Drei Prozessschritte",
        "bullets": ["Du siehst deinen Platz", "Dein Turn startet automatisch", "Dein Foto bleibt 24 Stunden sichtbar"],
        "source": "src/components/LiveMoment.tsx · src/lib/oneShot.ts",
        "notes": "Die Person sieht ihre Position und wird vor ihrem Turn informiert. Dann öffnen sich 60 Sekunden für Kamera oder Upload, bevor der Moment in der Galerie erscheint.",
    },
    {
        "title": "Drei Funktionen, ein Kreislauf",
        "takeaway": "Live-Queue, Entdeckung und Marktplatz halten den Moment relevant.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Live-Queue mit eigenem Countdown", "Galerie und Top 100", "Simulierter Tausch wartender Plätze"],
        "labels": ["LIVE", "ENTDECKEN", "MARKT"],
        "values": ["01", "02", "03"],
        "source": "src/screens/OneShotScreen.tsx · src/lib/oneShot.ts",
        "notes": "Die Queue schafft den Moment, Galerie und Top 100 halten ihn auffindbar. Der Testmarkt ergänzt eine Entscheidung vor dem eigenen Turn, ohne heute echtes Geld zu bewegen.",
    },
    {
        "title": "Die Regeln lassen sich nicht wegklicken",
        "takeaway": "Der Server vergibt Turns und prüft jede Transaktion erneut.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Die App zeigt den Zustand", "Die Datenbank vergibt Turns", "Jeder Tausch wird serverseitig geprüft"],
        "labels": ["EXPO-APP", "SUPABASE", "POSTGRESQL"],
        "values": ["UI", "DB", "RPC"],
        "source": "App.tsx · src/lib/oneShot.ts · supabase/migrations",
        "notes": "Der mobile Client macht den Ablauf verständlich, aber die Datenbank entscheidet über Fristen, Berechtigung und Reihenfolge. Die ersten zehn Warteschlangenplätze sind selbst beim simulierten Handel geschützt.",
    },
    {
        "title": "Vorfreude statt Feed-Stress",
        "takeaway": "Platz, Timer und nächste Aktion sind sofort erkennbar.",
        "layout": "Drei Prozessschritte",
        "bullets": ["Deinen Platz sofort erkennen", "Vor dem Turn informiert werden", "Kamera öffnen und loslegen"],
        "source": "src/components/LiveMoment.tsx · src/theme.ts",
        "notes": "Wir zeigen zuerst das, was in diesem Augenblick zählt: Position, Zeit und Aufnahme. Die öffentliche Galerie ist auch ohne Anmeldung zugänglich; Teilnahme bleibt an klare Regeln gebunden.",
    },
    {
        "title": "Jetzt kann die Hypothese getestet werden",
        "takeaway": "Der technische Kern steht; nun zählt tatsächliches Nutzerverhalten.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Kamera, Push und Queue sind integriert", "Regeln sind serverseitig abgesichert", "Die Nachfrage muss sich noch zeigen"],
        "labels": ["GEBAUT", "GESCHÜTZT", "ZU PRÜFEN"],
        "values": ["APP", "DB", "BETA"],
        "source": "README.md · One APP/TODO.md",
        "notes": "Das Timing beruht nicht auf einem unbelegten Markttrend: Wir haben jetzt den technischen Ablauf, um die Produktthese zu prüfen. Die Geräte-Beta liefert erst die Grundlage für Aussagen über Nutzung und Wiederkehr.",
    },
    {
        "title": "Bereit zum Test, nicht zum Schönrechnen",
        "takeaway": "Die Infrastruktur ist vorbereitet; Nutzungszahlen gibt es noch nicht.",
        "layout": "Kennzahlen-Fokus",
        "bullets": ["Zehn Dev-Testkonten sind angelegt", "Das Beta-Fenster ist geschlossen", "Echte Zahlungen bleiben gesperrt"],
        "labels": ["TESTKONTEN", "BETA", "ECHTGELD"],
        "values": ["10", "ZU", "AUS"],
        "source": "scripts/check-beta-accounts.mjs · One APP/BETA-APK.md",
        "notes": "Zehn Testadressen sind angelegt, die befristete Freigabeliste bleibt aber leer. Wir nennen bewusst weder Reichweite noch Umsatz, denn beides ist noch nicht gemessen.",
    },
    {
        "title": "Erst beweisen, dann skalieren",
        "takeaway": "Drei Entscheidungen führen vom Gerätetest zur möglichen Freigabe.",
        "layout": "Drei Prozessschritte",
        "bullets": ["Geräte-Beta vollständig abnehmen", "Nutzung und Wiederkehr messen", "Betrieb und Zahlungen separat freigeben"],
        "source": "README.md · One APP/TODO.md · eas.json",
        "notes": "Der nächste Meilenstein ist der vollständige Ablauf mit echten Testgeräten und einem simulierten Platztausch. Erst nach belastbaren Nutzungsdaten und geklärten Betriebsfragen folgt eine Entscheidung über Reichweite und Monetarisierung.",
    },
    {
        "title": "Der nächste Schritt: zehn echte Tests",
        "takeaway": "Gebt uns das kontrollierte Fenster, das die Idee entscheidet.",
        "layout": "Drei Prozessschritte",
        "bullets": ["Zehn Tester auf echten Geräten", "Einen vollständigen One-Shot-Kreislauf prüfen", "Ergebnisse dokumentieren, dann entscheiden"],
        "source": "One APP/BETA-APK.md · scripts/beta-test.mjs",
        "notes": "Wir bitten um die Freigabe eines geschlossenen Gerätetests, sobald die Testgruppe bereit ist. Der konkrete Entscheid danach beruht auf beobachtetem Verhalten statt auf erfundenen Umsatzprognosen.",
    },
]


def build():
    presentation = layout.Presentation()
    presentation.slide_width = layout.Inches(13.333)
    presentation.slide_height = layout.Inches(7.5)
    presentation.core_properties.title = "ONE SHOT | Founder Pitch"
    presentation.core_properties.subject = "Produktidee, Beta und nächste Entscheidung"
    presentation.core_properties.author = "ONE SHOT"
    for number, record in enumerate(layout.SLIDES, start=1):
        slide = presentation.slides.add_slide(presentation.slide_layouts[6])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = layout.BACKGROUND
        layout.rectangle(slide, 0, 0, 13.333, 0.07, layout.ACCENT, layout.ACCENT)
        layout.add_text(slide, "ONE SHOT  /  FOUNDER PITCH", 0.75, 0.27, 6.0, 0.22, 10, layout.ACCENT, True)
        layout.add_text(slide, "21.10.2026   |   GESCHLOSSENE BETA", 7.0, 0.27, 5.55, 0.22, 9, layout.MUTED, align=layout.PP_ALIGN.RIGHT)
        layout.add_text(slide, record["title"], 0.75, 0.83, 11.86, 0.55, 28, layout.INK, True)
        layout.add_text(slide, record["takeaway"], 0.75, 1.52, 11.86, 0.62, 16, layout.MUTED)
        layout.draw_content(slide, record)
        layout.add_text(slide, "QUELLE  " + record["source"], 0.75, 6.44, 11.86, 0.3, 9, layout.MUTED)
        layout.rectangle(slide, 0.75, 6.96, 11.84, 0.01, layout.BORDER, layout.BORDER)
        layout.add_text(slide, "ONE SHOT  |  INTERN – ENTWURF", 0.75, 7.09, 10.0, 0.18, 9, layout.MUTED)
        layout.add_text(slide, f"{number:02d} / {len(layout.SLIDES):02d}", 11.6, 7.09, 0.97, 0.18, 9, layout.MUTED, align=layout.PP_ALIGN.RIGHT)
        slide.notes_slide.notes_text_frame.text = record["notes"]
    layout.DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    presentation.save(layout.DESTINATION)
    print(f"{len(layout.SLIDES)} Folien mit Sprechernotizen erstellt: {layout.DESTINATION}")


if __name__ == "__main__":
    build()