# Mieterabrechnung: bereinigte Datenrepräsentation

- Aktive Objekte und Einheiten speichern keine stillgelegten Felder `wealthBasis`,
  `heating` oder `heatingPeriods` mehr. Die aktuelle Heizungs-/Zählerstruktur
  `heatingMaster`, `meters` und Finanzierungsprofile bleiben unverändert.
  Laden, Speichern und Stammdatenexport/-import verwenden dieselbe Bereinigung.
- Neue Einheiten haben keinen separaten Mieter-Verweis. Datiertes Mietverhältnis
  (`leases`) ist die maßgebliche Zuordnung. Alte leere oder eindeutig durch
  ein Mietverhältnis belegte `unit.tenant`-Verweise werden entfernt. Eine
  widersprüchliche oder nicht belegte Zuordnung bleibt zur gezielten Prüfung
  erhalten, statt den letzten Nachweis stillschweigend zu verlieren.
  Altdatenmigration und historische Abrechnungssnapshots werden nicht umgeschrieben.
- Die aktuelle Stammdaten-Excel-Importvorlage verwendet die Fachblätter
  `Daten` und `Kontakte`. Ihr früher als Legacy bezeichnete Importparser ist
  **aktiv** und bleibt daher unter dem Namen `readMasterInputWorkbook` erhalten.
  Für Finanzierungsprofile ist der vollständige aktuelle Export mit Startmonat
  und Laufzeit erforderlich; alte verkürzte Kopfzeilen werden explizit abgelehnt.
- XLSX-/ZIP-Dateimechanik: `assets/settlement-workbook.js` enthält dieselben
  Größenbeschränkungen, XML-/ZIP-Methoden und Dateibytes wie zuvor. Der
  Produktionsbuild bündelt das Modul vor `nebenkostenabrechnung.js`; lokale
  Browsersimulationen laden es ebenfalls. Das Modul hat weder private
  Speichervorgänge noch Zugriffskontrollfunktionen; der Download bleibt
  ausschließlich im geschützten Arbeitsbereich.
- Vollständige Sicherungen, Wiederherstellung, archivierte Abrechnungsversionen
  und Löschregister behalten ihre bestehenden Schutzmaßnahmen. Ein tatsächlicher
  Datenbankbestand ist getrennt von dieser Softwarebereinigung zu inventarisieren.
