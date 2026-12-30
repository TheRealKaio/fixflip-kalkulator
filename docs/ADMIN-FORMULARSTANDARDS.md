# Verbindliche Darstellungsstandards – Admin-Formulare

## Berechtigungsmatrix

Die bestehende dreispaltige Darstellung Art / Anzeigen / Nur Nutzer bleibt auch auf Mobil-Portrait erhalten. Bezeichnungen dürfen lesbar umbrechen; Spalten und Checkboxen bleiben ausgerichtet. Keine Umwandlung in Einzelkarten. Die bestehende Checkbox-Komponente der Matrix (18 × 18 CSS-Pixel, grüner aktivierter Zustand) ist die Referenz.

## Eingabefelder

Auf Mobil-Portrait einspaltig, Beschriftung oberhalb des Eingabefelds, normale Schriftstärke (400), volle verfügbare Breite, einheitliche Feldhöhe und Abstände. Keine nebeneinander angeordneten Beschriftungen und Eingabefelder. Auf größeren Ansichten darf das Formularraster mehrere Felder nebeneinander darstellen.

## Einzelne Checkbox-Optionen

Bezeichnung links in normaler Schriftstärke, Checkbox rechts, vertikal ausgerichtet. Dieselbe Checkbox-Größe und Gestaltung wie in der Berechtigungsmatrix. Keine native übergroße blaue Checkbox. Beschriftung und Checkbox sind semantisch verknüpft.

## Geltungsbereich

Für neue und überarbeitete Admin-Formulare anwenden; vorhandene freigegebene Berechtigungsmatrizen unverändert lassen. Änderungen der Darstellung dürfen keine IDs, Werte, Validierung, Berechtigungs- oder Speicherlogik verändern.

## Systemweite Checkbox-Referenz (freigegeben)

Die Berechtigungsmatrix Art / Anzeigen / Nur Nutzer ist die verbindliche visuelle Referenz für alle Checkboxen der Anwendung, nicht nur Admin oder E-Mail. 18 × 18 CSS-Pixel, leicht gerundete Ecken, dunkelgrün (#075c55) mit weißem Haken im aktivierten Zustand, weiß mit dezentem Rahmen im nicht aktivierten Zustand. Einheitliche Darstellung auf Desktop, Mobil-Portrait und Mobil-Querformat. Einzeloptionen: Text links in normaler Schriftstärke, Checkbox rechts; Tabellen: Checkbox mittig unter der jeweiligen Spaltenüberschrift. Tastaturfokus und deaktivierte Zustände müssen erkennbar bleiben. Bestehende freigegebene Matrix nicht umgestalten. Abweichende native blaue oder übergroße Checkboxen bei Überarbeitungen auf die gemeinsame Komponente umstellen; keine Änderung der Auswahl-, Speicher- oder Berechtigungslogik.

## E-Mail-Versand: Ausnahme für CC/BCC

Die Option „CC und BCC zulassen“ steht mit der unveränderten 18-Pixel-Standardcheckbox links vor dem Text (12 px Abstand). Außerhalb Mobil-Portrait steht die Option rechts neben „Maximale E-Mail-Größe (MB)“ auf Höhe des Eingabefelds. Mobil-Portrait bis 700 px: eigene Zeile. Die Berechtigungsmatrix und alle übrigen Einzeloptionen bleiben unverändert.

## Ergänzung 12.12.2026 – persönliche E-Mail-Konfiguration

Die persönliche Standard-BCC-Option ist nicht mit der administrativen CC/BCC-Freigabe zu verwechseln. Text links, Checkbox rechts; 18 × 18 px als allgemeine Referenz. Die aktuelle Antwortadresse erhält einen eigenen fettgedruckten Titel und darunter die Adresse mit 8 px Abstand; der Änderungsbereich bleibt aufklappbar. Maßgeblich sind die aktiven Regeln in `assets/nebenkostenabrechnung.js` und `assets/checkbox.css`. Keine Änderung an Versand oder Berechtigung.

## Einheitliche Spalten und gültige Inhaltszuordnung (30.12.2026)

Berechtigungsmatrix und Layoutmatrix verwenden bei genügend Platz dasselbe Spaltenraster: Bezeichnungen links, zwei gleichmäßig getrennte Schalterspalten, Titel exakt über ihren Checkboxen. Desktop und Tablet: „Anzeigen“, „Nur Nutzer“, „Mobil“, „Desktop / Rest“ ohne Zeilenumbruch. Mobil: kompaktere Spalten, lesbare Titel, keine Überlappung; Checkbox-Referenz und semantische Zuordnung bleiben erhalten. Der automatisch erzeugte Inhaltskatalog enthält nur fachlich aktive Boxen; gemeinsame Markup-Strukturen werden nicht als zusätzliche Berechtigung pro Rechner dupliziert. V8.446 entfernt `own.szenario-was-ware-wenn`; einzig `flip.szenario-was-ware-wenn` bleibt.

Die Berechtigungen für PDF-Download und Teilen stehen jeweils direkt bei den fünf Kalkulatoren unter Inhalte und Nutzerzugang. Keine doppelten globalen PDF-Schalter; die bisherigen Werte bleiben bei der Migration erhalten.

Die dritte Spalte „Kostenpflichtig“ ist eine Planungskennzeichnung für jeden Eintrag der fünf Kalkulatoren und der Nebenkostenabrechnung. Sie wird zentral in `access.paidFeatures` gespeichert, einschließlich Export/Import; ältere Konfigurationen beginnen ohne Markierung. Sie hat bis zur späteren Zahlungsintegration keine Auswirkung auf Zugriff, Preise oder Zahlungen. Die drei Spalten bleiben mobil beschriftet und bündig, bei schmalen Ansichten mit kontrolliertem Textumbruch.

Die Nutzerzugangsmatrix gilt für angemeldete normale Nutzer auch im Demo-Modus. Nur der angemeldete Administrator kann im isolierten Demo-/Testarbeitsbestand unabhängig von den veröffentlichten Schaltern sämtliche Funktionen testen. Gast-Demo-Ausgaben bleiben gesperrt; Demo-E-Mail-Ausgaben werden lokal simuliert.
