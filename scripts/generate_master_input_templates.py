"""Generate the two editable XLSX templates from the actual JS workbook schema.
Requires openpyxl; CI checks the committed files without its dependency.
Run from repository root: python scripts/generate_master_input_templates.py
"""
import json
import subprocess
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment

headers = json.loads(subprocess.check_output(['node', 'scripts/test_current_master_template.cjs', '--headers'], text=True))
base = Path('assets/import-samples')
indigo, pale, ink = '075B54', 'EDF4FC', '182333'

def make(billing):
    wb = Workbook(); guide = wb.active; guide.title = 'Anleitung'
    guide.column_dimensions['A'].width = 38; guide.column_dimensions['B'].width = 100
    lines = [
        ('ImmoCheck · Excel-Importvorlage', 'WEG-Einzelabrechnung' if billing else 'Kontakte, Immobilien, Mietverhältnisse und Kredite'),
        ('Vor dem Import', 'Blaue Zeilen sind fiktive Beispiele. Ersetze oder lösche sie. Kennungen als Text belassen. Blattnamen und Spaltenüberschriften nicht ändern.'),
        ('Kennungen', 'Dieselbe Kennung verknüpft die Blätter. Für neue Daten frei wählbare, eindeutige Kennungen (z. B. OBJ-001) verwenden. ImmoCheck vergibt interne IDs. Die letzten Namensspalten dienen nur der Übersicht.'),
        ('Kontakte', 'Je Kontakt eine Zeile. Rolle, Name/Firma und vorhandene Kontaktdaten eintragen. Optionale externe Herkunft und Kundennummer gemeinsam angeben. Mietkaution nur im Mietverhältnis.'),
        ('Objekte und Einheiten', 'Vermieter- und Verwalterkennung mit Kontakte verknüpfen. Einheitenart, Grundsteuer, Ausstattung und WG-Status sind optional. Anzahl Wohneinheiten beachten.'),
        ('Mietverhältnisse und Mietkonditionen', 'Je Hauptmietverhältnis eine Zeile, je Gültigkeitsbeginn eine Kondition. Betriebskostenart Vorauszahlung oder Pauschale; Kaution einmal im Mietverhältnis.'),
        ('Untermiete', 'Bewohnerzuordnungen: Hauptmietverhältnis-ID und Kontaktkennung verknüpfen, Rolle und Zeitraum angeben. Erste Pauschalmiete dort, weitere zeitlich gültige Konditionen im Blatt Untermietkonditionen.'),
        ('Finanzierung', 'Je Kredit eine Zeile (Datensatz Kredit), auch parallele Kredite. Kreditart, Beginn, Ende oder Laufzeit, Summe, Kreditrate, Zinsen und ggf. Sondertilgung gesamt. AfA bei Bedarf einmal je Ebene als Datensatz Profil. Keine Jahreswerte für neue Kredite erforderlich; frühere historische Werte gehören in den eigenen Export. Import von Finanzierungen nur angemeldet.'),
        ('Weitere Stammdaten', 'Heizung, Zähler, Zählerstände, Verteilerschlüssel, Kontaktnotizen und eigene Kataloge sind optional. Bei Heizungs-, Zählerarten und Maßeinheiten die IDs aus ImmoCheck verwenden. Unbekannte Angaben werden zurückgewiesen.'),
        ('Formate', 'Datum JJJJ-MM-TT, Beträge in Euro ohne Währungszeichen, Ja/Nein für Schalter. Kennungen, Postleitzahlen und Wohnungsnummern sind Text. Leere optionale Angaben bleiben offen.'),
        ('Import und Prüfung', 'Abrechnung → Beleg und Datenimport → Datei auswählen. Vor der Übernahme die Vorschau prüfen. Kein unbemerkter Ersatz vorhandener Angaben.'),
    ]
    if billing:
        lines[1:1] = [('Abrechnung', 'Pro Datei eine Einheit und einen Abrechnungszeitraum. Feste Objekt-/Einheitenkennungen eintragen. WEG-Einzelabrechnung oder Mieterabrechnung wählen.'),
                      ('Positionen', 'Eine Kostenposition pro Zeile: Kostengruppe, Position und Jahresbetrag, Verteilerschlüssel und Anteile. Rücklagenzuführung separat; Rücklagenbestände, Entnahmen und Zwischensummen nicht als Kosten erfassen.'),
                      ('Optionale Stammdaten', 'Nur fehlende Stammdaten neu angeben. Wenn alle Daten vorhanden sind, die Beispielzeilen aller Stammdatenblätter entfernen. Bei Mieterabrechnungen passende Mietverhältnisse und Vorauszahlungen sicherstellen.')]
    for i,(label, body) in enumerate(lines,1):
        guide.append([label, body]);guide.cell(i,1).font=Font(bold=True,color=indigo if i>1 else 'FFFFFF');guide.cell(i,2).alignment=Alignment(wrap_text=True,vertical='center');guide.cell(i,1).alignment=Alignment(wrap_text=True,vertical='center');guide.row_dimensions[i].height=52 if len(body)>150 else 38
        if i==1:
            for cell in guide[i]:cell.fill=PatternFill('solid',fgColor=indigo);cell.font=Font(color='FFFFFF',bold=True)
    marker=wb.create_sheet('Importformat');marker.append(['ImmoCheck-Stammdaten-V5']);marker.sheet_state='hidden'
    def sheet(name, heading, rows=()):
        s=wb.create_sheet(name);s.append(heading)
        for row in rows:s.append(row)
        s.freeze_panes='A2';s.auto_filter.ref=f'A1:{get_column_letter(len(heading))}250'
        s.row_dimensions[1].height=27
        for i,h in enumerate(heading,1):
            c=s.cell(1,i);c.fill=PatternFill('solid',fgColor=indigo);c.font=Font(color='FFFFFF',bold=True);c.alignment=Alignment(wrap_text=True,vertical='center')
            s.column_dimensions[get_column_letter(i)].width=max(18,min(41,len(h)+5))
            if any(k in h.lower() for k in ('kennung','-id','postleitzahl','bezeichnung','nummer','datum','beginn','ende','gültig ab')):
                for n in range(2,251):s.cell(n,i).number_format='@'
        for n in range(2,len(rows)+2):
            for c in s[n][:len(heading)]:c.fill=PatternFill('solid',fgColor=pale);c.font=Font(color=ink)
        return s
    if billing:
        sheet('Abrechnung',['Objektkennung','Einheitenkennung','Abrechnungsbeginn','Abrechnungsende','Verwendung'],[['OBJ-001','WE-001','2025-01-01','2025-12-31','WEG-Einzelabrechnung']])
        sheet('Positionen',['Kostengruppe','Position','Verteilerschlüssel','Gesamtbetrag','Gesamtverteiler','Ihr Anteil','Ihr Betrag'],[
            ['Umlagefähige Kosten','Kaltwasser','MEA',3600,10000,833,299.88],['Umlagefähige Kosten','Hausmeister','MEA',2400,10000,833,199.92],['Nicht umlagefähige Kosten','Verwaltervergütung','MEA',4200,10000,833,349.86],['Zuführung zur Rücklage','Zuführung zur Erhaltungsrücklage','MEA',3000,10000,833,249.9]])
    def row(name, values):
        cells=['']*len(headers[name]);
        for i,v in values.items():cells[i]=v
        return cells
    examples={
        'Kontakte':[row('Kontakte',{0:'VM-001',1:'Vermieter/in',2:'Eva',3:'Muster',6:'Musterweg 1',7:'20095',8:'Hamburg'}),row('Kontakte',{0:'MI-001',1:'Mieter/in',2:'Anna',3:'Beispiel'}),row('Kontakte',{0:'UM-001',1:'Untermieter',2:'Mara',3:'Muster'})],
        'Objekte':[['OBJ-001','WEG – Musterstraße','Musterstraße 12','20095','Hamburg',12,840,10000,'1965','VM-001','','Nein']],
        'Einheiten':[['WE-001','OBJ-001','092','2. OG links',70,70,833,3,0,'Wohnung',125,'Ja','Nein','Nein','Nein']],
        'Mietverhältnisse':[row('Mietverhältnisse',{0:'MV-001',1:'WE-001',2:'MI-001',3:'2024-01-01',5:2500,6:'Vorauszahlung'})],
        'Mietkonditionen':[row('Mietkonditionen',{0:'MV-001',1:'2024-01-01',2:750,3:150,4:90,6:'MK-001'}),row('Mietkonditionen',{0:'MV-001',1:'2025-01-01',2:800,3:155,4:95,6:'MK-002'})],
        'Bewohnerzuordnungen':[row('Bewohnerzuordnungen',{0:'ZU-001',1:'MV-001',2:'UM-001',3:'Untermieter',4:'2025-01-01',6:'Ja',7:1500,8:'Monat',9:'Ja',10:'Ja'})],
        'Untermietkonditionen':[row('Untermietkonditionen',{0:'ZU-001',1:'UK-001',2:'2026-01-01',3:1550,4:'Monat',5:'Ja',6:'Ja'})],
        'Kredithistorie':[] if billing else [row('Kredithistorie',{0:'Einheit',1:'WE-001',2:'092',3:'Profil',19:2400}),row('Kredithistorie',{0:'Einheit',1:'WE-001',2:'092',3:'Kredit',4:'KR-001',5:'Immobiliendarlehen',6:'2020-04-01',8:120,9:150000,15:600,16:250,17:350,21:'Immobiliendarlehen',22:5000}),row('Kredithistorie',{0:'Einheit',1:'WE-001',2:'092',3:'Kredit',4:'KR-002',5:'Förderdarlehen',6:'2023-01-01',8:60,9:60000,15:450,16:200,17:250,21:'Förderdarlehen'})],
    }
    for name in ['Kontakte','Objekte','Einheiten','Mietverhältnisse','Mietkonditionen','Bewohnerzuordnungen','Untermietkonditionen','Kredithistorie','Heizung und Warmwasser','Zähler','Zählerstände','Verteilerschlüssel','Kontaktnotizen','Einstellungen']:
        s=sheet(name,headers[name],examples.get(name,[]))
        if name=='Kontakte':s.column_dimensions['S'].hidden=True;s['S1'].comment=Comment('Kaution im Blatt Mietverhältnisse pflegen.','ImmoCheck')
        if name=='Kredithistorie':
            for col in ['K','L','O','S','U']:s.column_dimensions[col].hidden=True
            s['M1'].comment=Comment('Bei neuen Krediten optional; interne Konditionskennung wird erzeugt.','ImmoCheck')
            s['N1'].comment=Comment('Bei neuen Krediten automatisch Beginn, wenn leer.','ImmoCheck')
            s['R1'].comment=Comment('Kreditrate minus Zinsen; optional, wird berechnet.','ImmoCheck')
            valid=DataValidation(type='list',formula1='"Immobiliendarlehen,Anschlussfinanzierung,Bauspardarlehen,Förderdarlehen"',allow_blank=True);s.add_data_validation(valid);valid.add('V2:V250')
        if name=='Mietkonditionen':s.column_dimensions['F'].hidden=True
    wb.active=0
    return wb

for billing in (False,True):
    filename='Neustart-ImmoCheck_Importvorlage-'+('WEG-Einzelabrechnung' if billing else 'Kontakte-Objekte')+'.xlsx'
    make(billing).save(base/filename)
