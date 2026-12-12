# Neustart ImmoCheck – Übergabe und verbindlicher Arbeitsstand

Stand: 12.12.2026, Entwicklung (keine Aussage über den tatsächlich aktiven Live-Release).

## Zwei Umgebungen

- Test: develop, GitHub Pages, https://therealkaio.github.io/fixflip-kalkulator/ . Automatische Build-, Browser-, OCR- und MariaDB-Prüfungen; keine produktive Datenbank oder Anmeldung.
- Produktion: main, https://www.neustart-immocheck.de/ . Manuelle Veröffentlichung über strato-production.yml, action=publish, erfolgreiche Pages-Run-ID und identischer Quellbaum. Geschützte Release-Vorprüfung, atomare Aktivierung, öffentliche Prüfung und Rücknahme bleiben erhalten. Backend-Updates bleiben getrennte, besonders geschützte Produktionsoperationen, kein drittes Testsystem.

## Layout und Bedienung

Verbindlich: UI-STANDARDS.md, ADMIN-FORMULARSTANDARDS.md, AGENTS.md. Typografie und Farben aus zentralem Admin-Layout; gelbe Standardaktionen, hellblaue Dropdowns, 18 × 18 px Checkbox-Referenz mit grünem Aktivzustand (#075c55), weiße Haken, sichtbarer Fokus, keine abweichenden nativen blauen Checkboxen. Standardfelder mit Beschriftung oberhalb, gleichmäßigen Höhen; keine Überlappung. Mobil-Portrait einspaltig außer ausdrücklich freigegebenen Tabellen; Pano, Tablet und Desktop nutzen verfügbare Spaltenbreite. E-Mail-Versand: Absendername auf Desktop halbe Breite wie Empfänger, Empfänger und CC nebeneinander bei ausreichender Breite; kompakt untereinander. Aktuelle Antwortadresse separat fett, 8 px Abstand zur Adresse, aufklappbare Änderung. Persönliche BCC-Option mit Abstand zwischen Text und Checkbox rechts. Verwalteraktionen Zuordnung entfernen und + Verwalterkontakt anlegen: 12 px vertikaler Abstand, gleiche Feld-Mindesthöhe (CSS-Fallback 46 px), zentriert, deutsche Silbentrennung. Aktive Quellen: assets/nebenkostenabrechnung.js, assets/checkbox.css, assets/admin.css, assets/immocheck-brand-theme.css; endgültige Kaskade im Build prüfen. Die E-Mail- und Verwalterregeln wurden anhand der jüngsten Freigaben und vorhandenen Quellselektoren ergänzt; visuelle Browserabnahme noch offen.

## Schutz und Betrieb

AGENTS.md und DATENSICHERUNG.md gelten unverändert: Gastdaten browserlokal, angemeldete Mieterabrechnung nutzerisoliert serverseitig, fünf Rechner browserlokal, Kontolöschung vollständig. Administrativer verschlüsselter Export und kontrollierter Import, Datenbankmigration und Release-Rollback bleiben erhalten. Keine echten Nutzerdaten oder Zugangsdaten in CI. Vollständige praktische Wiederherstellungsabnahme auf STRATO nicht als bestanden voraussetzen.

## Bereinigung

Entfernt: separater Stage-/Aktivierungsworkflow, historischer Login-Vergleich, doppelte TOTP-/OCR-Runtime-Workflows (Hosting und Runtime jetzt in gemeinsamer Diagnose). Historischer separater UI-Workflow entfernt; dessen zusätzlicher Mobil-/Startseitentest läuft nun im regulären Pages-Workflow. Backup-Abnahme bleibt separat manuell. Die übrigen Betriebsdiagnosen und Backend-Workflows bleiben vorerst erhalten; keine Deaktivierung von Sicherheitsprüfungen. Die Stage-/Aktivierungsskripte, Diagnose-Skripte und 135 Patch-Dateien bleiben bis zur vollständigen Build-Abhängigkeitsprüfung erhalten: die Build-Aktion ruft zahlreiche historische Patches ausdrücklich auf. Ein ungeprüftes Löschen würde den Build oder die Rechner verändern. Keine Änderung an Live, Datenbank, DNS oder produktiven Dateien.

## Übergabeprüfung

Vor Freigabe erfolgreichen Pages-Lauf zum exakten Commit prüfen, responsive Ansichten visuell abnehmen, Dokumentations-PDF aus aktualisierten Quellen neu erzeugen und historische Abschnitte in den Langdokumenten konsolidieren. Kein Live-Deploy ohne ausdrückliche Freigabe. Git-Historie bleibt erhalten.

## Konsolidierte historische Build-Kette

Die aufeinanderfolgenden historischen Transformationen werden über `scripts/apply_legacy_build.py` und `scripts/legacy_build_steps.json` zentral in ihrer bisherigen Reihenfolge und mit unveränderten Argumenten ausgeführt. Die Einzeldateien bleiben als aktive Abhängigkeiten bestehen. Dies konsolidiert den Aufruf, nicht die fachliche Implementierung. Die Versionsermittlung bleibt unverändert. Eine vollständige Ablösung durch einen nachweislich bytegleichen, gepflegten Ausgangsstand sowie die semantische CSS-Bereinigung bleiben offen; keine ungeprüfte Löschung.
