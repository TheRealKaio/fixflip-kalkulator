# GitHub-Workflow- und Altstrukturen-Inventur

**Abgleich 30.12.2026 – Develop-Kandidat V8.446:** Das Repository ist maßgeblich; Produktions- und Entwicklungsläufe sind getrennt. Der öffentliche Live-Abgleich ergab V8.445; der aktuelle Funktions-Testlauf ist [52786512225](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52786512225). Änderungen an Workflow-Regeln sind zunächst nur Repository-Änderungen, keine Ausführung auf STRATO.

| Workflow-Datei | Aufgabe | Entscheidung |
|---|---|---|
| `pages.yml` | Automatischer Develop-Build, voneinander unabhängige Prüfjobs auf geprüften gemeinsamen Artefakten, Pages und Release-Paket | Behalten; einzige reguläre Code-Entwicklungsvorschau. |
| `preview-content-sync.yml` | Publizierte Live-Texte, Layout und öffentliche Medien in isolierte Vorschau synchronisieren | Behalten; kein zweiter Code-/Produktionsdeployment-Pfad. Prüft Quellartefakt und Aktualität. |
| `strato-production.yml` | Manuelle, atomare Frontend-Veröffentlichung oder ausdrücklich gewählter Rollback | Alte Sonderregeln anhand von Commit-Texten entfernt. Ausschließlich `inputs.action`, exakte Preview-Run-ID/Quellbaum bei Publish, aktuelle Main-Revision, Vorprüfung und Rückweg. |
| `strato-backend-full.yml` | Vollständiges API-/Backend-Update, getrennte Freigabe, bestätigte Datenbanksicherung, geprüfter identischer Quellbaum | Behalten; einziger regulärer schreibender Backend-Auslieferungsworkflow. |
| `strato-backend-import.yml` | Historischer gezielter Import-/Medien-/Mail-Patch | Auf manuell, ausschließlich lesendes `inspect` begrenzt. Kein Push-Trigger, keine Aktivierung durch Commit-Text, keine parallele schreibende Backend-Route. Der historische Helfer und seine Tests bleiben zur Nachvollziehbarkeit und Prüfung erhalten. |
| `strato-backup-acceptance.yml` | Separate praktische Backup-Abnahme ohne Live-Import | Behalten; kein alternativer Release-Workflow. |
| `strato-ocr-diagnose.yml` | Hosting-/Runtime-Diagnose für OCR und TOTP | Behalten; beide Modi zusammengefasst. |
| `strato-sftp-check.yml` | Fingerprint und lesende SFTP-Prüfung | Behalten; vor Produktionsoperationen relevant. |
| `strato-time-diagnose.yml` | Separater Serverzeit-Diagnosefall | Behalten; Diagnose, kein Release-Pfad. |

## Regeln für einen eingefrorenen Stand

- Kein paralleler Source-/Build-Stand aus historischen Patches: `source/index.html` plus aktive gemeinsame Generatoren sind die gepflegte Quelle. CSS-Cleaner entfernt konservativ leere, exakt doppelte und nachweisbar überschriebene Regeln. Generierte Seiten duplizieren technisch die gemeinsame App für direkte URLs; sie sind keine unabhängig gepflegten Codekopien. Weitere semantische Entdopplung nur mit Nachweis gleicher Funktion und vollständigen Regressionstests.
- Historische CI-Ausführungen sind keine laufenden Regeln. Grüne und fehlgeschlagene Läufe belegen getestete Commits, Artefakte und Rollbacks; nicht pauschal löschen. Aktuelle Build-Artefakte haben begrenzte Aufbewahrung; die Produktionsfreigabe erfordert einen frischen gültigen Run und identischen Quellbaum. Ältere Läufe dürfen keinen neuen Stand überschreiben.
- Existierende Kompatibilitäts- und Migrationsskripte sind nicht bloß aufgrund ihres Namens entbehrlich. Erst Aufrufer, Testabdeckung, historische Importformate, Sicherungs-/Rollback-Regeln und Schemaabhängigkeiten klären. Keine Tabellen-/Nutzerdatenlöschung aufgrund dieses Inventars.
- Vor Freigabe: erfolgreicher Testlauf, Vorschau inklusive Desktop/Mobil und projektspezifische Regressionen, reale öffentliche Live-Prüfung vor und nach manueller autorisierter Veröffentlichung. Keine parallelen schreibenden Deployment-Wege. Kein tatsächlicher Produktionsimport oder Restore im Rahmen der Bestandsaufnahme.
