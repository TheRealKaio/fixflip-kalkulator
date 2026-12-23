"""Generate the synthetic settlement demo's distributable examples."""
import csv
from pathlib import Path

from openpyxl import load_workbook
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen.canvas import Canvas

ASSETS = Path(__file__).resolve().parents[1] / "assets"
TARGET = ASSETS / "import-samples" / "demo"


def pdf(name, pages):
    canvas = Canvas(str(TARGET / name), pagesize=A4, invariant=True, pageCompression=True)
    canvas.setAuthor("Neustart ImmoCheck – Beispiel")
    canvas.setTitle(pages[0][0])
    for title, lines in pages:
        canvas.setFont("Helvetica-Bold", 17)
        canvas.drawString(48, 786, title)
        canvas.setFont("Helvetica", 11)
        canvas.drawString(48, 761, "Synthetisches Beispieldokument · Abrechnungsjahr 2025")
        text = canvas.beginText(48, 723)
        text.setLeading(21)
        for line in lines:
            text.textLine(line)
        canvas.drawText(text)
        canvas.showPage()
    canvas.save()


def statement(city, unit, area, heat, advance):
    return ("Hausgeld-Einzelabrechnung 2025", [
        f"WEG Beispielhof {city} · WE {unit}",
        f"Demo-Hof {unit}, {city}",
        "Abrechnungszeitraum 01.01.2025 bis 31.12.2025",
        f"Wohnfläche {area} m² · Miteigentumsanteile 200 von 1.000",
        "",
        "Abrechnungsposition Gesamtbetrag Umlageschlüssel Gesamtverteiler Anteil Ihr Betrag",
        "Umlagefähige Kosten",
        "Wasser und Abwasser 2.400,00 € MEA 1000 200 480,00 €",
        *([] if unit==2 else ["Hausmeister 3.600,00 € MEA 1000 200 720,00 €"]),
        *([f"Heizung und Warmwasser 5.100,00 € Direktzuordnung 5.100,00 1.020,00 {heat}"] if unit==3 else
          [f"Heizung und Warmwasser 3.900,00 € MEA 1000 200 {heat}"] if heat else []),
        *({1:["Kosten umlagefähig 9.900,00 € 1.980,00 €"],2:[],
           3:["Kosten umlagefähig 11.100,00 € 2.220,00 €"]}[unit]),
        "Nicht umlagefähige Kosten",
        "Verwaltungskosten 1.800,00 € MEA 1000 200 360,00 €",
        "Kosten nicht umlagefähig 1.800,00 € 360,00 €",
        "Zuführung zur Erhaltungsrücklage",
        "Zuführung Erhaltungsrücklage 3.000,00 € MEA 1000 200 600,00 €",
        "Beiträge zur Rücklage 3.000,00 € 600,00 €",
        *({1:["Abrechnungssumme 14.700,00 € 2.940,00 €"],2:["Hausmeister: Anteil fehlt"],
           3:["Abrechnungssumme 15.900,00 € 3.180,00 €"]}[unit]),
        f"Hausgeld-Vorauszahlungen der Einheit: {advance}",
    ])


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    pdf("hausgeld-eimsbuettel.pdf", [statement("Hamburg-Eimsbüttel", 1, 78, "780,00 €", "2.940,00 €")])
    pdf("hausgeld-schnelsen.pdf", [statement("Hamburg-Schnelsen", 2, 62, "", "fehlt")])
    pdf("hausgeld-heizkosten-norderstedt.pdf", [
        statement("Norderstedt", 3, 105, "1.020,00 €", "3.180,00 €"),
        ("Heizkostenabrechnung · Fernwärme", [
          "WEG Beispielhof Norderstedt · WE 3 · Demo-Hof 3",
          "Abrechnungszeitraum 01.01.2025 bis 31.12.2025",
          "Kosten                             Gesamtkosten          Verteiler          Ihr Anteil",
          "Heizung Grundkosten       1.200,00 €                105 / 525 m²     240,00 €",
          "Heizung Verbrauch            2.800,00 €                8.400 / 42.000 kWh   560,00 €",
          "Warmwasser Grundkosten     330,00 €               105 / 525 m²      66,00 €",
          "Warmwasser Verbrauch         770,00 €                 28 / 140 m³      154,00 €",
          "Gesamtkosten                      5.100,00 €                                         1.020,00 €",
          "Grundkosten 30 % · Verbrauchskosten 70 %",
          "Der Anteil ist in der Hausgeldabrechnung bereits enthalten.",
        ]),
    ])
    pdf("mietvertrag.pdf", [("Mietvertrag · WE 1", [
        "Vermietung: Elin Beispiel · Mietpartei: Jona Beispielfeld",
        "WEG Beispielhof Hamburg-Eimsbüttel · WE 1 · 78 m² · 3 Zimmer",
        "Mietbeginn 01.01.2023 · Kaltmiete ab 01.01.2025 850,00 €",
        "Monatliche Vorauszahlungen: Betriebskosten 120,00 €, Heizung 70,00 €",
    ])])
    pdf("finanzierung.pdf", [("Finanzierung · WE 1", [
        "Kaufpreis 285.000,00 € · Darlehen 210.000,00 €",
        "Darlehensbeginn 2022 · Nominalzins zu Beginn 3,00 % p. a.",
        "Anfängliche monatliche Rate 1.050,00 € · davon Zins 525,00 €",
        "Vertragspartner: Fiktive Demo-Finanzierung",
    ])])
    pdf("zaehler.pdf", [("Zählerdokumentation · WE 1", [
        "Kaltwasser · Zähler DEMO-E0 · eingebaut am 01.01.2022",
        "31.12.2023: 49 m³ · 31.12.2024: 98 m³ · 31.12.2025: 147 m³",
    ])])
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
