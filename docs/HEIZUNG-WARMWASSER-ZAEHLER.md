# Vorschlag für Heizung, Warmwasser und Zähler

## Bedienung

Die Symbole für Heizen und Warmwasser sowie Zähler bleiben in der Fußzeile der
Objekt- und Einheitenerfassung. Ein Klick soll den passenden Bereich für den
ausgewählten gespeicherten Datensatz öffnen. Die Kostenpositionen und
Verteilerschlüssel bleiben über das dritte Symbol am Objekt erreichbar. Die folgenden Bereiche sind
ein Vorschlag für die nächsten Schritte und noch nicht implementiert.

## Objekt

„Heizen und Warmwasser“ öffnet die technischen Angaben zur Anlage:

- Heizart aus den persönlichen Stammdaten, bei mehreren Anlagen jeweils mit
  Bezeichnung, versorgtem Gebäudeteil oder Einheiten und Gültigkeitszeitraum.
- Art der Warmwasserbereitung, Zuordnung zur Heizungsanlage oder separate
  zentrale beziehungsweise dezentrale Versorgung.
- Bei zentraler Versorgung Angaben zum gemeinsamen Betrieb und zu vorhandenen
  Messpunkten. Brennstoff- oder Energieeinheit passend zur gewählten Heizart.

„Zählerverwaltung“ zeigt Hauptzähler und gemeinsame Messstellen des Objekts.
Je Messstelle sind Bezeichnung, Zählerart, Zählernummer, Einbauort,
Maßeinheit, Zuordnung und Gültigkeit sichtbar. Mehrere Gebäude oder
Versorgungsgruppen können getrennt geführt werden.

## Einheit

„Heizen und Warmwasser“ zeigt die Versorgung aus dem Objekt und erlaubt die
Zuordnung zu einer vorhandenen Versorgungsgruppe oder eine dezentrale
Versorgung. „Zählerverwaltung“ zeigt die Messstellen der Einheit, etwa
Kaltwasser-, Warmwasser- und Wärmemengenzähler sowie Heizkostenverteiler.
Messstellen sind einer Einheit zugeordnet. Ein Bezug zum Hauptzähler oder zur
Versorgungsgruppe verhindert Verwechslungen.

Zählerstände werden mit Datum, Wert und Erfassungsart hinterlegt. Bei einem
Zählerwechsel bleiben alter Zähler und Endstand erhalten. Der neue Zähler
bekommt eine eigene Kennung und einen Anfangsstand. Geschätzte und abgelesene
Werte werden kenntlich gemacht. Einheiten von Heizkostenverteilern bleiben
Einheiten und werden nicht pauschal in kWh umgerechnet.

## Verbindung zur Abrechnung

1. Technische Stammdaten mit stabilen Kennungen und persönlicher Speicherung
   ergänzen. Vorhandene Datensätze bleiben ohne neue Pflichtangaben nutzbar.
2. Objekt, Versorgungsgruppe, Einheit und Messstelle verknüpfen. Die
   bestehenden Kostenpositionen und Schlüssel bleiben separat bearbeitbar.
3. Für einen gewählten Abrechnungszeitraum passende Stände und
   Verbrauchswerte vorschlagen. Fehlende Stände, Wechsel, abweichende Einheiten
   und unklare Zuordnungen zur Prüfung anzeigen. Haupt- und Unterzähler nicht
   doppelt als Kosten addieren.
4. Erst nach Prüfung die Verteilungsgrundlagen übernehmen. Bereits individuell
   ausgewiesene Beträge und manuelle Entscheidungen erhalten. Keine ungeprüfte
   automatische Änderung bestehender oder archivierter Abrechnungen.

Vor der Freigabe der Berechnung sind die jeweiligen Verteilungsregeln,
Sonderfälle und rechtlichen Anforderungen gesondert zu prüfen. Speicherung,
Wiederherstellung, Nutzertrennung und Kontolöschung gehören zu jedem Schritt.
