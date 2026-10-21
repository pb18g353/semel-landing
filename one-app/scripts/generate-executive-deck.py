"""Generate the editable ONE SHOT executive presentation with python-pptx."""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


BACKGROUND = RGBColor(0xF8, 0xFA, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
INK = RGBColor(0x0F, 0x17, 0x2A)
MUTED = RGBColor(0x47, 0x55, 0x69)
ACCENT = RGBColor(0x25, 0x63, 0xEB)
BORDER = RGBColor(0xCB, 0xD5, 0xE1)
FONT = "Arial"
DESTINATION = Path(__file__).resolve().parents[2] / "One APP" / "canva-pitch" / "ONE-APP-ONE-SHOT-EXECUTIVE.pptx"

SLIDES = [
    {
        "title": "ONE SHOT | Executive Brief",
        "takeaway": "Eine Person erhält jeweils 60 Sekunden für ihren Fotomoment.",
        "layout": "Kennzahlen-Fokus",
        "bullets": ["1 aktiver Turn zur gleichen Zeit", "60 Sekunden für einen Fotomoment", "24 Stunden öffentliche Sichtbarkeit"],
        "labels": ["GLEICHZEITIGKEIT", "AUFNAHMEFENSTER", "SICHTBARKEIT"],
        "values": ["01", "60 s", "24 h"],
        "source": "README.md · supabase/migrations/20260914000000_global_one_shot.sql",
        "notes": "ONE SHOT strukturiert Aufmerksamkeit als zeitlich begrenzten Turn statt als unbegrenzten Feed. Die Regeln sind im Backend implementiert; Marktnachfrage ist noch nicht nachgewiesen.",
    },
    {
        "title": "Das Problem und die Antwort",
        "takeaway": "Knappheit macht individuelle Beiträge sichtbar und Reihenfolge nachvollziehbar.",
        "layout": "Zwei Spalten",
        "bullets": ["Unbegrenzte Feeds fragmentieren die Aufmerksamkeit", "Nachfrage bleibt in der Beta zu prüfen", "ONE SHOT vergibt eine klare Bühne", "Knappheit ist serverseitig erzwungen"],
        "labels": ["AUSGANGSLAGE & HYPOTHESE", "PRODUKTANTWORT"],
        "source": "README.md · src/screens/OneShotScreen.tsx",
        "notes": "Das Produkt stellt nicht mehr Beiträge in Aussicht, sondern eine klare Reihenfolge und einen eigenen Moment. Ob diese Knappheit Nutzer zur Teilnahme bewegt, muss die Beta mit tatsächlichem Verhalten prüfen.",
    },
    {
        "title": "Der Produktkreislauf",
        "takeaway": "Vom Beitritt bis zur Galerie folgt jeder Moment verbindlichen Regeln.",
        "layout": "Vier Prozessschritte",
        "bullets": ["Berechtigtes Konto tritt der Queue bei", "Push informiert vor dem eigenen Turn", "Foto entsteht innerhalb von 60 Sekunden", "Galerie und Top 100 zeigen Resonanz"],
        "source": "src/components/LiveMoment.tsx · src/lib/notifications.ts · src/lib/oneShot.ts",
        "notes": "Die Datenbank vergibt und beendet Turns; der Client zeigt Position und verbleibende Zeit an. Push und Kamerafunktionen benötigen für die endgültige Abnahme echte Geräte.",
    },
    {
        "title": "Architektur mit klaren Zuständigkeiten",
        "takeaway": "Der Client bedient; Supabase entscheidet über Rechte und Transaktionen.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Expo und React Native steuern Interaktionen", "PostgreSQL-RPCs schützen Queue und Handel", "Edge Functions liefern Medien und Push"],
        "labels": ["CLIENT", "REGELWERK", "DIENSTE"],
        "values": ["UI", "DB", "API"],
        "source": "App.tsx · src/lib/oneShot.ts · supabase/functions",
        "notes": "Expo 57 und React Native 0.86 bilden den mobilen Client. PostgreSQL hält die Geschäftsregeln unter Row-Level-Security; Storage und Edge Functions übernehmen Medienzugriff, Scan und Push-Versand.",
    },
    {
        "title": "Identität und Zugang",
        "takeaway": "Öffentliche Entdeckung bleibt offen; aktive Teilnahme erfordert Berechtigung.",
        "layout": "Zwei Spalten",
        "bullets": ["Gäste sehen Galerie und Top 100", "Privatkonten bestätigen regulär ihre Nummer", "Business-Konten benötigen eine Betreiberfreigabe", "Beta-Konten erhalten eine befristete Ausnahme"],
        "labels": ["GAST & PRIVAT", "BUSINESS & BETA"],
        "source": "src/screens/OneShotScreen.tsx · supabase/migrations/20261020020000_one_shot_phone_free_beta.sql",
        "notes": "Der neue Client unterstützt E-Mail- und Passwort-Login; private Konten verifizieren regulär ihre Telefonnummer einmalig am selben Konto. Nur ausdrücklich freigegebene Konten erhalten während des geschlossenen Dev-Tests die telefonfreie Ausnahme.",
    },
    {
        "title": "Foto, Entdeckung und Engagement",
        "takeaway": "Ein Foto wird geprüft, veröffentlicht und zeitlich begrenzt entdeckt.",
        "layout": "Vier Prozessschritte",
        "bullets": ["Kamera oder Mediathek liefern das Bild", "Upload und Publikation prüfen die Deadline", "Galerie sortiert chronologisch, Top 100 nach Stimmen", "Details erfassen bewusste Views und Votes"],
        "source": "src/lib/oneShot.ts · src/screens/OneShotScreen.tsx · supabase/functions/one-shot-image",
        "notes": "Der Client komprimiert das Foto und lädt es in privaten Storage; die Veröffentlichung validiert Turn und Frist auf dem Server. Öffentliche Sichtbarkeit für 24 Stunden ist nicht mit einer vollständigen Löschung aller historischen Daten gleichzusetzen.",
    },
    {
        "title": "Positionsmarkt ohne Echtgeld",
        "takeaway": "Ein Testkauf tauscht zwei wartende Plätze; die ersten zehn sind geschützt.",
        "layout": "Zwei Spalten",
        "bullets": ["Nur Plätze hinter Position zehn verkäuflich", "Käufer muss hinter dem Verkäufer stehen", "Simulierter Kauf tauscht beide Tickets atomar", "Echtgeld bleibt durch Datenbankregel gesperrt"],
        "labels": ["HANDELSREGEL", "SIMULATION & ZAHLUNGSGATE"],
        "source": "supabase/migrations/20260915030000_protect_top_ten_positions.sql · scripts/beta-test.mjs",
        "notes": "Für einen Markttest mit zwei der zehn Testpersonen erzeugt das Betaskript bei Bedarf kurzlebige Füllpositionen. Der Testhandel ist derzeit aus; die Zahlungs-Constraint lässt keine echten Zahlungen zu.",
    },
    {
        "title": "Business und Vertrauen",
        "takeaway": "Markeninhalte werden geprüft; Meldungen und Einsprüche ergänzen die Moderation.",
        "layout": "Drei Architekturspalten",
        "bullets": ["Freigegebene Firmen bereiten Markenmedien vor", "Foto-Scan nutzt die Sightengine-Integration", "Meldungen, Blocks und Einsprüche sind vorhanden"],
        "labels": ["BRAND", "SCAN", "MODERATION"],
        "values": ["01", "02", "03"],
        "source": "src/components/BrandContentPanel.tsx · supabase/functions/one-shot-scan · admin/moderation.html",
        "notes": "Markenfotos und -videos benötigen Freigabe und erscheinen nur im zugewiesenen Live-Turn, nicht in der Galerie. Ein ausbleibendes Scan-Ergebnis kann zu nachgelagerter Prüfung führen; operative Moderationsfristen sind noch festzulegen.",
    },
    {
        "title": "Technischer Stand der Beta",
        "takeaway": "Zehn Konten sind bereit; die Teilnahme bleibt bis zur Freigabe geschlossen.",
        "layout": "Kennzahlen-Fokus",
        "bullets": ["10 Dev-Testkonten sind bereits angelegt", "Beta und Testhandel bleiben geschlossen", "Echtgeld ist in der Datenbank gesperrt"],
        "labels": ["TESTKONTEN", "BETA-FENSTER", "ECHTGELD"],
        "values": ["10", "ZU", "AUS"],
        "source": "scripts/check-beta-accounts.mjs · ../One APP/BETA-APK.md",
        "notes": "Die zehn Testadressen existieren in Supabase Auth; die Beta-Allowlist ist leer. Login, Queue, Push, Kamera, Upload und Platztausch mit der neuen Preview-Version stehen noch zur Geräteabnahme an.",
    },
    {
        "title": "Roadmap: vier Freigaben",
        "takeaway": "Geräteabnahme und Betriebsreife gehen Echtgeld und Launch voraus.",
        "layout": "Vier Prozessschritte",
        "bullets": ["Beta auf echten Geräten abnehmen", "Identität, Moderation und Recovery absichern", "Beitritt und Wiederkehr tatsächlich messen", "Produktion und Zahlungen separat freigeben"],
        "source": "README.md · ../One APP/TODO.md · eas.json",
        "notes": "Die nächste Entscheidung ist die kontrollierte Freigabe eines Gerätetests, nicht ein öffentlicher Launch. Vor Echtgeld müssen rechtliche Fragen, Provider-Integration, getrennte Produktionsumgebung und Betriebs-Runbook geklärt sein.",
    },
]


def add_text(slide, value, x, y, width, height, size, color=INK, bold=False, align=PP_ALIGN.LEFT):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(width), Inches(height))
    frame = box.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.margin_left = frame.margin_right = Inches(0)
    frame.margin_top = frame.margin_bottom = Inches(0)
    frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    run = paragraph.add_run()
    run.text = value
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return box


def rectangle(slide, x, y, width, height, fill, stroke=BORDER):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(width), Inches(height)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.line.color.rgb = stroke
    shape.line.width = Pt(0.65)
    return shape


def card(slide, x, y, width, height, label, value, detail):
    rectangle(slide, x, y, width, height, WHITE)
    rectangle(slide, x, y, 0.06, height, ACCENT, ACCENT)
    add_text(slide, label, x + 0.27, y + 0.25, width - 0.54, 0.26, 10, ACCENT, True)
    if value:
        add_text(slide, value, x + 0.27, y + 0.79, width - 0.54, 0.95, 42, INK, True)
        detail_y = y + 2.01
    else:
        detail_y = y + 0.93
    add_text(slide, detail, x + 0.27, detail_y, width - 0.54, 0.92, 14)


def draw_content(slide, record):
    layout = record["layout"]
    bullets = record["bullets"]
    if layout == "Kennzahlen-Fokus" or layout == "Drei Architekturspalten":
        for index, (label, value, detail) in enumerate(zip(record["labels"], record["values"], bullets)):
            card(slide, 0.75 + index * 4.12, 2.56, 3.91, 3.47, label, value, detail)
    elif layout == "Zwei Spalten":
        for index in range(2):
            x = 0.75 + index * 6.2
            rectangle(slide, x, 2.56, 5.99, 3.47, WHITE)
            rectangle(slide, x, 2.56, 0.06, 3.47, ACCENT, ACCENT)
            add_text(slide, record["labels"][index], x + 0.3, 2.89, 5.38, 0.35, 12, ACCENT, True)
            for row, detail in enumerate(bullets[index * 2:index * 2 + 2]):
                add_text(slide, f"0{row + 1}", x + 0.3, 3.59 + row * 1.1, 0.45, 0.36, 12, ACCENT, True)
                add_text(slide, detail, x + 0.83, 3.48 + row * 1.1, 4.85, 0.79, 14)
    else:
        for index, detail in enumerate(bullets):
            y = 2.41 + index * 0.96
            rectangle(slide, 0.75, y, 11.84, 0.79, WHITE)
            rectangle(slide, 0.75, y, 0.66, 0.79, ACCENT, ACCENT)
            add_text(slide, str(index + 1).zfill(2), 0.84, y + 0.14, 0.48, 0.44, 14, WHITE, True)
            add_text(slide, detail, 1.68, y + 0.12, 10.45, 0.53, 14)


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    prs.core_properties.title = "ONE SHOT | Executive Brief"
    prs.core_properties.subject = "Produkt, Architektur und Beta-Entscheid"
    prs.core_properties.author = "ONE SHOT | Technische Projektdokumentation"
    for number, record in enumerate(SLIDES, start=1):
        slide = prs.slides.add_slide(prs.slide_layouts[6])
        slide.background.fill.solid()
        slide.background.fill.fore_color.rgb = BACKGROUND
        rectangle(slide, 0, 0, 13.333, 0.07, ACCENT, ACCENT)
        add_text(slide, "ONE SHOT  /  EXECUTIVE BRIEF", 0.75, 0.27, 6.0, 0.22, 10, ACCENT, True)
        add_text(slide, "21.10.2026   |   V1.0   |   TECHNISCHE PROJEKTDOKUMENTATION", 7.0, 0.27, 5.55, 0.22, 9, MUTED, align=PP_ALIGN.RIGHT)
        add_text(slide, record["title"], 0.75, 0.83, 11.86, 0.55, 28, INK, True)
        add_text(slide, record["takeaway"], 0.75, 1.52, 11.86, 0.62, 16, MUTED)
        draw_content(slide, record)
        add_text(slide, "QUELLE  " + record["source"], 0.75, 6.44, 11.86, 0.3, 9, MUTED)
        rectangle(slide, 0.75, 6.96, 11.84, 0.01, BORDER, BORDER)
        add_text(slide, "V1.0  |  ONE-APP  |  INTERN – ENTWURF", 0.75, 7.09, 10.0, 0.18, 9, MUTED)
        add_text(slide, f"{number:02d} / {len(SLIDES):02d}", 11.6, 7.09, 0.97, 0.18, 9, MUTED, align=PP_ALIGN.RIGHT)
        slide.notes_slide.notes_text_frame.text = record["notes"]
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    prs.save(DESTINATION)
    print(f"{len(SLIDES)} Folien mit Sprechernotizen erstellt: {DESTINATION}")


if __name__ == "__main__":
    build()