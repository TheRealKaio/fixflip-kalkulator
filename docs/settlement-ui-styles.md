# Styles der Nebenkostenabrechnung

## Prüfung

Die Browser-CSSOM-Prüfung vor der Konsolidierung erfasste 13 eigenständige CSS-Dateien sowie die im Shadow DOM der Nebenkostenabrechnung zusammengesetzten Vorlagen. In der Abrechnung waren 38 Selektoren im jeweils gleichen Regelkontext mehrfach definiert. Das sind nicht automatisch 38 löschbare Regeln: Häufig ergänzt oder überschreibt eine spätere Regel gezielt Eigenschaften. Die Seiten-CSS für Admin, Startseite und die Kalkulatoren enthält ebenfalls wiederholte Selektoren; sie ist nicht Teil dieser Umstellung.

Konkrete Überschneidungen in der Abrechnung: mehrere Farben und Aliasse für dasselbe Button-/Warnsignal, parallele Schließen-Styles in Meldungen, Vorlagen und Dialogen, mehrfach gesetzte einspaltige Einheiten-Auswahl und getrennte Grundregeln für dieselbe Positionstabelle. Layoutregeln für echte Unterschiede zwischen schmalen und breiten Ansichten bleiben erhalten.

## Regeln für neue Komponenten

| Rolle | Wert | Verwendung |
| --- | --- | --- |
| Dunkelgrün | `#075C55` | Aktionen, Links und erledigte Schritte |
| Gelb | `#F6C944` | Gelbe Aktionen, aktueller Wizard-Schritt, Warnungen und Fehler |
| Blau | `#3279C8` | Kontur und Orientierung, z. B. beim Sortieren |
| Zartes Standardblau | `#EDF4FC` | Hervorgehobene Kacheln und Informationsflächen, nie Grau oder einen dauerhaften Schatten als zweite Hervorhebung |

Diese vier Werte werden einmal in `settlementPalette` in `assets/nebenkostenabrechnung.js` definiert und daraus als CSS-Variablen im Arbeitsbereich verwendet. Der gemeinsame Meldungsdialog erhält das Signalgelb aus derselben Quelle. Das zarte Blau zeigt die Auswahl in der Hauptnavigation und ist geräteübergreifend gleich. Bei „Objekte / Einheiten“ bleibt dagegen der aktive Reiter absichtlich weiß auf der zartblauen Leiste, damit beide Zustände unterscheidbar sind. Der dezente blaue Schatten zeigt nur beim Überfahren von anklickbaren Kacheln und Menüpunkten mit Maus oder Trackpad eine mögliche Aktion an; er verändert die Hintergrundfarbe nicht. Touch, statische Infokacheln und das Schließen-X erhalten keinen Hover-Schatten. Warntexte behalten ihre verständliche Beschriftung; das Schließen einer Meldung bestätigt oder korrigiert keine Eingaben.

Für ein schlichtes Schließen-X `settlementCloseButton` bzw. im gemeinsamen Hinweis `data-nic-plain-close` verwenden. Das gemeinsame Control-Stylesheet `assets/checkbox.css` wird sowohl im Dokument als auch im Shadow DOM eingebunden. Es definiert Zielgröße, neutrale Textfarbe, eine Tastaturkontur allein am Zeichen (kein Unterstrich) und den Verzicht auf Fläche, Rahmen, Schatten und Animation. Dialoge behalten nur ihre lokalen Platzierungsregeln; Textaktionen wie „Abbrechen“ oder „Zurück“ behalten ihre Bedeutung.

Prüfungen: Standardblau in Vorlagen und Importstatus bei vier Viewports, Button-/Signalgelb in allen Abrechnungsschritten, Kontrast und Verhalten des X, geschlossene und geöffnete Dialoge sowie Wiederanzeige einer weiterhin berechtigten Feldwarnung.
