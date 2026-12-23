"""Generate the synthetic settlement demo's distributable examples."""
import csv
from pathlib import Path

from openpyxl import load_workbook
from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

ASSETS = Path(__file__).resolve().parents[1] / "assets"
TARGET = ASSETS / "import-samples" / "demo"


INK = HexColor("#182b38")
ACCENT = HexColor("#204d58")
MUTED = HexColor("#52636c")
PANEL = HexColor("#edf3f4")
LINE = HexColor("#ccd8db")
LEFT, RIGHT = 43, 552
PERIOD = "01.01.2025 bis 31.12.2025"


def eur(amount):
    return f"{amount:,.2f}".translate(str.maketrans(",.", ".,")) + " €"


def text(doc, x, y, value, size=10, *, bold=False, color=INK, right=False):
    doc.setFillColor(color)
    doc.setFont("Helvetica-Bold" if bold else "Helvetica", size)
    draw = doc.drawRightString if right else doc.drawString
    draw(x, y, value)


def page(doc, issuer, title, caption, number, pages):
    text(doc, LEFT, 799, issuer, 12, bold=True, color=ACCENT)
    text(doc, RIGHT, 799, "MUSTER", 9, bold=True, color=MUTED, right=True)
    doc.setStrokeColor(LINE)
    doc.line(LEFT, 783, RIGHT, 783)
    text(doc, LEFT, 748, title, 22, bold=True)
    text(doc, LEFT, 727, caption, 10, color=MUTED)
    doc.line(LEFT, 52, RIGHT, 52)
    text(doc, LEFT, 34, "Beispieldokument · Angaben und Beträge sind fiktiv.", 8, color=MUTED)
    text(doc, RIGHT, 34, f"Seite {number} / {pages}", 8, color=MUTED, right=True)


def band(doc, y, label, value=None, total=None, total_x=259):
    doc.setFillColor(PANEL)
    doc.rect(LEFT, y - 6, RIGHT - LEFT, 21, fill=1, stroke=0)
    text(doc, LEFT + 6, y, label, 9.5, bold=True)
    if total is not None:
        text(doc, total_x, y, total, 9, bold=True, right=True)
    if value is not None:
        text(doc, RIGHT - 6, y, value, 9.5, bold=True, right=True)


def grid(doc, y, headings, rows, columns, right_columns=()):
    for index, row in enumerate([headings, *rows]):
        if index == 0:
            doc.setFillColor(ACCENT)
            doc.rect(LEFT, y - 6, RIGHT - LEFT, 20, fill=1, stroke=0)
        elif index % 2:
            doc.setFillColor(PANEL)
            doc.rect(LEFT, y - 6, RIGHT - LEFT, 20, fill=1, stroke=0)
        for column, value in enumerate(row):
            text(doc, columns[column], y, str(value), 9, bold=index == 0,
                 color=white if index == 0 else INK, right=column in right_columns)
        y -= 20
    return y


def pdf(name, title, draw):
    doc = Canvas(str(TARGET / name), pagesize=A4, invariant=True, pageCompression=True)
    doc.setAuthor("Neustart ImmoCheck · Muster")
    doc.setTitle(title)
    draw(doc)
    doc.showPage()
    doc.save()


def statement(doc, unit, area, heat, advance, pages=1):
    page(doc, "Beispielhof Hausverwaltung", "Hausgeld-Einzelabrechnung 2025",
         f"Abrechnungszeitraum {PERIOD}  ·  Erstellt am 18.02.2026", 1, pages)
    text(doc, LEFT, 691, "Elin Beispiel", bold=True)
    text(doc, LEFT, 674, "Eigentümerin der Wohneinheit")
    text(doc, LEFT, 657, f"WEG Beispielhof · Demo-Hof {unit}")
    text(doc, 325, 691, f"Einheit WE {unit} · 1. Obergeschoss", bold=True)
    text(doc, 325, 674, f"Wohnfläche {area} m² · Gesamtfläche {area * 5} m²")
    text(doc, 325, 657, "Miteigentumsanteile 200 von 1.000")
    text(doc, LEFT, 625, "Einzelaufstellung der Jahreskosten", 12, bold=True)
    cols = (LEFT + 6, 259, 271, 425, 474, RIGHT - 6)
    right = (1, 3, 4, 5)
    y = grid(doc, 600, ("Abrechnungsposition", "Gesamtbetrag", "Umlageschlüssel",
                       "Gesamtverteiler", "Anteil", "Ihr Betrag"), [], cols, right)
    groups = [
        ("Umlagefähige Kosten", "Kosten umlagefähig", [
            ("Frischwasser", 1500, "MEA", "1.000", "200", 300),
            ("Abwasser", 900, "MEA", "1.000", "200", 180),
            ("Hausmeister", 3600, "MEA" if advance else "offen", "1.000" if advance else "",
             "200" if advance else "", 720 if advance else None),
            *([("Heizung und Warmwasser", heat * 5, "Direktzuordnung" if unit == 3 else "MEA",
                eur(heat * 5).removesuffix(" €") if unit == 3 else "1.000",
                eur(heat).removesuffix(" €") if unit == 3 else "200", heat)] if heat else [])
        ]),
        ("Nicht umlagefähige Kosten", "Kosten nicht umlagefähig", [
            ("Verwaltungskosten", 1800, "MEA", "1.000", "200", 360),
        ]),
        ("Zuführung zur Erhaltungsrücklage", "Beiträge zur Rücklage", [
            ("Zuführung Erhaltungsrücklage", 3000, "MEA", "1.000", "200", 600),
        ]),
    ]
    grand_weg = grand_flat = 0
    for heading, subtotal, rows in groups:
        text(doc, LEFT + 6, y, heading, 9.5, bold=True, color=ACCENT)
        y -= 19
        for label, amount, key, base, part, share in rows:
            values = (label, eur(amount), key, base, part, eur(share) if share is not None else "offen")
            for column, (x, value) in enumerate(zip(cols, values)):
                text(doc, x, y, value, 9, right=column in right)
            doc.setStrokeColor(LINE)
            doc.line(LEFT, y - 6, RIGHT, y - 6)
            y -= 19
        weg = sum(row[1] for row in rows)
        flat = sum(row[5] or 0 for row in rows)
        grand_weg += weg
        grand_flat += flat
        band(doc, y, subtotal, eur(flat) if all(row[5] is not None for row in rows) else "offen", eur(weg))
        y -= 28
    band(doc, y, "Abrechnungssumme", eur(grand_flat) if advance else "offen", eur(grand_weg))
    y -= 29
    text(doc, LEFT + 6, y, "Hausgeld-Vorauszahlungen der Einheit")
    text(doc, RIGHT - 6, y, eur(advance) if advance else "fehlt", right=True)
    y -= 22
    difference = grand_flat - advance if advance else None
    band(doc, y, "Abrechnungsspitze" if difference is None else "Nachzahlung" if difference > 0 else "Guthaben",
         eur(abs(difference)) if difference is not None else "offen")
    y -= 29
    if not advance:
        text(doc, LEFT, y, "Zur Prüfung fehlen der Wohnungsanteil beim Hausmeister und die Vorauszahlungen.", 9)
    elif unit == 3:
        text(doc, LEFT, y, "Die Heizkostenanlage erläutert den bereits enthaltenen Wohnungsanteil.", 9)


def combined(doc):
    statement(doc, 3, 105, 1020, 3300, 2)
    doc.showPage()
    page(doc, "Beispielhof Messdienst", "Heizkostenabrechnung · Fernwärme",
         f"Anlage zur Hausgeldabrechnung · Abrechnungszeitraum {PERIOD}", 2, 2)
    text(doc, LEFT, 690, "WEG Beispielhof · Demo-Hof 3 · WE 3", bold=True)
    text(doc, LEFT, 668, "Nutzfläche 105 von 525 m² · Kostenaufteilung 30 % Grundkosten / 70 % Verbrauchskosten")
    text(doc, LEFT, 626, "Verbrauch der Wohneinheit", 12, bold=True)
    grid(doc, 603, ("Messgröße", "Zähler", "Stand zu Beginn", "Stand zum Ende", "Verbrauch"), [
        ("Wärme", "FW-03", "14.350 kWh", "22.750 kWh", "8.400 kWh"),
        ("Warmwasser", "WW-03", "52 m³", "80 m³", "28 m³"),
    ], (LEFT+6, 190, 330, 435, RIGHT-6), (2, 3, 4))
    text(doc, LEFT, 507, "Aufteilung der Heiz- und Warmwasserkosten", 12, bold=True)
    grid(doc, 484, ("Kostenart", "Gesamtkosten", "Ihr Verbrauch", "Gesamtverbrauch", "Ihr Betrag"), [
        ("Heizung Grundkosten", eur(1200), "105 m²", "525 m²", eur(240)),
        ("Heizung Verbrauchskosten", eur(2800), "8.400 kWh", "42.000 kWh", eur(560)),
        ("Warmwasser Grundkosten", eur(330), "105 m²", "525 m²", eur(66)),
        ("Warmwasser Verbrauchskosten", eur(770), "28 m³", "140 m³", eur(154)),
    ], (LEFT+6, 300, 385, 472, RIGHT-6), (1, 2, 3, 4))
    band(doc, 365, "Gesamtkosten / Anteil der Wohneinheit", eur(1020), eur(5100), total_x=300)
    text(doc, LEFT, 324, "Der Anteil ist in der Hausgeldabrechnung bereits enthalten.", bold=True)


def fact_page(doc, issuer, title, caption, sections, signatures=()):
    page(doc, issuer, title, caption, 1, 1)
    y = 677
    for heading, rows in sections:
        band(doc, y, heading)
        y -= 26
        for label, value in rows:
            text(doc, LEFT + 6, y, label, 9, bold=True)
            text(doc, 242, y, value, 9)
            doc.setStrokeColor(LINE)
            doc.line(LEFT, y - 7, RIGHT, y - 7)
            y -= 22
        y -= 17
    if signatures:
        text(doc, LEFT, y - 6, "Vertragsschluss am 15.12.2022 · Nachtrag vom 15.11.2024", 9)
        for x, label in zip((LEFT, 315), signatures):
            doc.line(x, y - 49, x + 215, y - 49)
            text(doc, x, y - 64, label, 9)


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    pdf("hausgeldabrechnung.pdf", "Hausgeld-Einzelabrechnung 2025",
        lambda doc: statement(doc, 1, 78, 780, 2880))
    pdf("hausgeldabrechnung-unvollstaendig.pdf", "Hausgeld-Einzelabrechnung 2025",
        lambda doc: statement(doc, 2, 62, 0, None))
    pdf("hausgeldabrechnung-mit-heizkostenanlage.pdf", "Hausgeldabrechnung mit Heizkostenanlage", combined)
    pdf("mietvertrag.pdf", "Wohnraummietvertrag", lambda doc: fact_page(
        doc, "WEG Beispielhof", "Wohnraummietvertrag", "WE 1 · Vereinbarte Mietdaten mit Nachtrag vom 15.11.2024", [
            ("§ 1 Vertragsparteien und Mietgegenstand", [
                ("Vermieterin", "Elin Beispiel"), ("Mieter", "Jona Beispielfeld"),
                ("Anschrift der Wohnung", "Demo-Hof 1 · WE 1 · 1. Obergeschoss"),
                ("Mieträume", "3 Zimmer, Küche, Bad, Kellerabteil K-01"),
                ("Wohnfläche", "78,00 m²"),
            ]),
            ("§ 2 Mietbeginn und Übergabe", [
                ("Mietverhältnis", "Unbefristet ab 01.01.2023"), ("Übergabe", "01.01.2023 · drei Wohnungsschlüssel"),
                ("Mietsicherheit", eur(2475)),
            ]),
            ("§ 3 Miete und Nebenkostenvorauszahlungen", [
                ("Nettokaltmiete ab 01.01.2023", eur(825)), ("Nettokaltmiete ab 01.01.2025", eur(850)),
                ("Vorauszahlung Betriebskosten", eur(120)), ("Vorauszahlung Heizkosten", eur(70)),
                ("Gesamtmiete ab 01.01.2025", eur(1040)),
            ]),
        ], signatures=("Elin Beispiel · Vermieterin", "Jona Beispielfeld · Mieter")))
    pdf("finanzierung.pdf", "Darlehensübersicht", lambda doc: fact_page(
        doc, "Beispielhof Finanzierung", "Darlehensübersicht", "Finanzierung WE 1 · Vertragsübersicht", [
            ("Darlehensnehmerin und Objekt", [
                ("Darlehensnehmerin", "Elin Beispiel"), ("Finanzierte Einheit", "Demo-Hof 1 · WE 1"),
                ("Kaufpreis", eur(285000)), ("Darlehensbetrag", eur(210000)),
                ("Eigenmittel für den Kaufpreis", eur(75000)),
            ]),
            ("Konditionen bei Auszahlung", [
                ("Darlehensart", "Annuitätendarlehen"), ("Auszahlung", "01.01.2022"),
                ("Sollzins", "3,00 % p. a."), ("Anfängliche Tilgung", "3,00 % p. a."),
                ("Monatliche Rate", eur(1050)), ("Erster Zinsanteil", eur(525)),
                ("Erster Tilgungsanteil", eur(525)),
            ]),
        ]))
    pdf("zaehler.pdf", "Zählerprotokoll", lambda doc: fact_page(
        doc, "Beispielhof Hausverwaltung", "Zählerprotokoll", "Kaltwasser · Wohneinheit WE 1", [
            ("Stammdaten des Zählers", [
                ("Objekt", "Demo-Hof 1 · WE 1"), ("Zählernummer", "DEMO-E0"),
                ("Einbauort", "Hausanschluss"), ("Ersteinbau", "01.01.2022"),
                ("Art der Erfassung", "Vor-Ort-Ablesung"),
            ]),
            ("Historische Stichtagsablesungen", [
                ("31.12.2023", "49,000 m³"),
                ("31.12.2024", "98,000 m³ · Jahresverbrauch 49,000 m³"),
                ("31.12.2025", "147,000 m³ · Jahresverbrauch 49,000 m³"),
            ]),
        ]))
    book = load_workbook(ASSETS / "ImmoCheck_Objekt_und_Mieterdaten_V4.xlsx")
    sheet = book.worksheets[0]
    sheet.delete_rows(3, sheet.max_row - 2)
    rows = [
        ["EX-OBJ", "WEG Demo-Import", "Demo-Importhof", "7", "20255", "Hamburg", 4, 240, 1000,
         "EX-WE", "WE 4", "1. OG", 60, 60, 250, 2, 0,
         "EX-MI", "", "Neri", "Tabellenbeispiel", "", "neri@example.invalid", "Demo-Importhof", "7",
         "20255", "Hamburg", "2025-01-01", "", "2025-01-01", 740, 100, 60, 1480],
    ]
    for row in rows:
        sheet.append(row)
    book.save(TARGET / "stammdaten.xlsx")
    with (TARGET / "stammdaten.csv").open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream, delimiter=";", lineterminator="\n")
        writer.writerow(cell.value for cell in sheet[2][:34])
        writer.writerows(rows)


if __name__ == "__main__":
    main()
