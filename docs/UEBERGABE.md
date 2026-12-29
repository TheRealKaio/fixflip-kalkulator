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

Entfernt: separater Stage-/Aktivierungsworkflow, historischer Login-Vergleich, doppelte TOTP-/OCR-Runtime-Workflows (Hosting und Runtime jetzt in gemeinsamer Diagnose). Historischer separater UI-Workflow entfernt; dessen zusätzlicher Mobil-/Startseitentest läuft nun im regulären Pages-Workflow. Backup-Abnahme bleibt separat manuell. Die übrigen Betriebsdiagnosen und Backend-Workflows bleiben vorerst erhalten; keine Deaktivierung von Sicherheitsprüfungen. Die Stage-/Aktivierungsskripte sowie die Diagnose-Skripte bleiben erhalten. Die historische Build-Kette wurde nach einem bytegenauen Vergleich des normalisierten Ausgangsstands abgelöst; die weiterhin erforderlichen gemeinsamen Generatoren und Prüfungen bleiben erhalten. Keine Änderung an Live, Datenbank, DNS oder produktiven Dateien.

## Übergabeprüfung

Vor Freigabe erfolgreichen Pages-Lauf zum exakten Commit prüfen, responsive Ansichten visuell abnehmen, Dokumentations-PDF aus aktualisierten Quellen neu erzeugen und historische Abschnitte in den Langdokumenten konsolidieren. Kein Live-Deploy ohne ausdrückliche Freigabe. Git-Historie bleibt erhalten.

## Konsolidierte historische Build-Kette

Der zuvor durch 130 historische Aufrufe erzeugte Ausgangsstand ist jetzt in `source/index.html` gepflegt. Der lokale Abgleich mit dem vorherigen Stand `26ab4df7` bestätigt byteidentische Dateien unmittelbar nach der Release-Normalisierung; dynamische Assets werden direkt aus ihren weiter gepflegten Quellen übernommen. Der gemeinsam benötigte Nullwerte-Helper bleibt als `scripts/normalize_calculator_zero_inputs.py` erhalten. Der Release-Vertrag nutzt jetzt `source/release-version.txt` (8.410); die nachfolgenden Generatoren und die vorhandenen funktionalen Tests bleiben erhalten. Eine weitergehende semantische CSS-Bereinigung ist eine separate Aufgabe; keine Änderung an Formeln oder Berechtigungen.

## Regelmäßiger Inhaltsabgleich Live → Test

`preview-content-sync.yml` prüft stündlich, nach erfolgreichen STRATO-Workflows und bei Änderungen am Synchronisierungsworkflow die öffentliche Website-Konfiguration von STRATO. Es übernimmt ausschließlich veröffentlichte redaktionelle Texte, sichtbare Layout- und Navigationswerte sowie alle öffentlich freigegebenen Medien mit Originalnamen (auch wenn sie noch nicht in einen Text eingebunden sind). Kein Login, keine Kundendaten, keine Anmelde-, Freischaltungs-, Mail-, Statistik- oder Sicherungsdaten. Der Test bleibt ohne produktive API. Die veröffentlichten Inhalte stehen in beiden Kopien (`content`, `meta.content`) identisch bereit; die produktive Website und das STRATO-Paket werden dabei nicht verändert.

Da GitHub zeitgesteuerte Läufe verzögern kann, aktualisiert auch jeder vollständig geprüfte Develop-Build unmittelbar vor der Veröffentlichung seine öffentliche Kopie; das STRATO-Paket ist zu diesem Zeitpunkt bereits unverändert gepackt. Der bestehende zentrale Sync und die Browserprüfung werden wiederverwendet. Bei nicht erreichbarem Live-System bleibt die letzte validierte Kopie verfügbar.

Die Synchronisierung veröffentlicht unabhängig von Quellcodeänderungen nur die GitHub-Entwicklungsvorschau aus dem zuletzt vollständig erfolgreichen Develop-Frontendpaket; dessen Prüfsumme, Dateiliste, Quellbaum und Versuch werden vor Verwendung geprüft. Ein gemeinsamer Pages-Deployment-Lock und erneute Aktualitätsprüfung schützen vor Rückschritten bei parallelen Builds. Bei Live-Ausfall wird die letzte validierte Kopie verwendet bzw. die bestehende Vorschau unverändert belassen. Änderung der Live-Revision oder Inhalte erneuert den browserlokalen Vorschau-Konfigurationsschlüssel; lokale Admin-Änderungen sind reine Testentwürfe und werden dann durch den neuen öffentlichen Stand abgelöst, niemals zurückgeschrieben. `preview-content.json` in der Vorschau meldet Revision, Medienzahl und geprüften Quelllauf ohne Kundendaten. Der reguläre STRATO-Workflow bleibt ausschließlich manuell; dieser Abgleich benötigt keinen neuen Live-Deploy.
