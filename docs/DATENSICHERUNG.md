# Vollständige Datensicherung und Wiederherstellung

Status: verbindlicher Zielstandard; vollständige Umsetzung und Abnahme noch offen.

## Speicher- und Exportumfang

Alle fachlichen Daten authentifizierter Konten dauerhaft und eigentümerbezogen speichern: persönliche Daten und Einstellungen, Eingaben und Ergebnisse aller fünf Rechner, gespeicherte Berichte/PDFs, Nebenkostenabrechnungen einschließlich Kontakte, Vermieter, Mieter, Objekte, Einheiten, Mietverhältnisse, Entwürfe, Abrechnungen, Kataloge, OCR-Zuordnungen, Vorlagen und alle Anlagen. Globale Einstellungen, Medien, Nutzerkonten mit Rollen und Status, Statistik und Auditdaten ebenfalls in der administrativen Sicherung erfassen. Gäste bleiben lokal; keine dauerhafte Gastdatenspeicherung.

## Ist-Stand der Prüfung

- MariaDB: nic_users, nic_settings, nic_user_data, nic_user_documents, nic_media, nic_statistics_daily, nic_audit, nic_totp und nic_totp_reset_required. Temporäre Sicherheitsdaten: nic_sessions, nic_challenges, nic_rate_limits, nic_email_changes.
- Persönlicher JSON-Export vorhanden, einschließlich personenbezogener Dokumente; kein Gegenimport, Größenlimit, kein durchgehender transaktionaler Snapshot.
- Admin-CSV sichert nur Nutzerstammdaten; kein vollständiger JSON-Export/Import.
- Nebenkostenabrechnung nutzt privateData/privateDocuments für authentifizierte Nutzer. Gerätewechsel, alle Felder, historische Gastdaten, Dokumente-only Migration und Serverbestätigung müssen praktisch geprüft werden.
- Rechner: exportFinance in assets/pdf-reports.js lädt herunter bzw. teilt, ohne dauerhafte Dokumentenablage. Eingabepersistenz aller Rechner einzeln prüfen und auf eigentümerbezogene Speicherung umstellen.
- Tatsächlicher Datenbestand auf STRATO nicht durch diese Quellcodeprüfung nachgewiesen.

## Technische Abnahme

1. Dateninventar mit allen dauerhaften Tabellen, Dateien, Namespaces, Feldern und Eigentümerbeziehungen; neue Speicherorte dürfen Export/Import nicht still umgehen.
2. Admin-Sicherung aus konsistentem Datenbank-Snapshot, verschlüsseltes versioniertes JSON mit authentifizierter Integrität, Binärdaten verlustfrei. Keine alten Sitzungen, Login-Challenges, Änderungslinks oder Rate-Limits wiederherstellen. Sicherheitsfaktoren und Schlüssel getrennt schützen; keine Klartext-Geheimnisse im Export.
3. Wiederherstellung zunächst in isolierter leerer Datenbank, Schema-/Versions-/Integritätsprüfung, Anzahl/Hash je Datenbereich und Fremdschlüssel prüfen. Keine unkontrollierte Ersetzung aktiver Live-Daten. Vor Aktivierung neue Sicherung des Ist-Stands und geprüfter Rückweg. Gelöschte Konten nicht unkontrolliert wiederbeleben.
4. Admin-Oberfläche Datensicherung & Wiederherstellung mit erneuter Authentifizierung, Vorschau, ausdrücklicher Bestätigung und Audit. Keine Uploads an öffentliche Drittanbieter, keine personenbezogenen Daten in GitHub/CI-Logs. Große Sicherungen in begrenzten, überprüfbaren Datenblöcken; kein stilles Abschneiden.
5. Tests mit synthetischen Konten, verschiedenen Rollen, Dokumenten einschließlich Binärdaten, allen Rechnern und Nebenkostenabrechnung; Export/Import-Roundtrip, beschädigte Sicherung, falscher Schlüssel, Rollen- und Mandantentrennung, Konflikt, Abbruch, Löschung und Wiederanmeldung. Automatisierte MariaDB-Tests und echte STRATO-Wiederherstellungsprobe erforderlich.
6. STRATO-Datenbankbackup und separat geschützte Serverkonfiguration bleiben zusätzliche Sicherung.

## Reihenfolge

Zuerst Speicherinventar und automatische Abdeckungsprüfung, dann vollständige Rechnerpersistenz und Dokumentenablage, anschließend verschlüsselter administrativer Snapshot und kontrollierter Restore, danach Oberfläche und vollständige Abnahme. Kein Live-Restore ohne gesonderte Freigabe.

## Schemaänderungen und zukünftige Felder (verbindlich)

- Sicherung ermittelt tatsächliche Tabellen, Spalten, Datentypen, Primär-/Fremdschlüssel und Schema-Version aus MariaDB; dauerhafte Daten werden vollständig einschließlich NULL, Binärdaten, Präzision und Beziehungen abgebildet. Ein explizites Sicherheits-/Aufbewahrungskonzept klassifiziert ausgenommene temporäre oder geheime Daten; unbekannte Tabellen oder Spalten dürfen nie still übersprungen werden, sondern blockieren die Freigabe bis zur Klassifizierung und Prüfung.
- Jede Schemaänderung (neue, umbenannte, entfernte Spalten/Tabellen, geänderte Typen, Constraints und Beziehungen) erhält eine versionierte, nachvollziehbare Migration mit Vorbedingungen und Datenverlustprüfung. Alte unterstützte JSON-Sicherungen über definierte Migrationen in das aktuelle Schema überführen; unbekannte neuere Versionen oder nicht verlustfrei konvertierbare Daten vor jeder produktiven Änderung ablehnen. Keine automatische destruktive Schemaänderung aus einer importierten Datei.
- Exportmanifest enthält Schema-Version, Struktur-Fingerabdruck, Datenbereichs- und Spalteninventar, Zeilenanzahlen sowie Integritätsnachweise. Restore verifiziert Schema-Kompatibilität, Eigentümerzuordnung, Beziehungen und Vollständigkeit gegen dieses Manifest; fehlende oder unerwartete Daten explizit melden. Dynamische Namespaces und Dokumentarten ebenfalls inventarisieren.
- CI-Abnahme jeder Schemaänderung: neue oder veränderte Felder mit realistischen synthetischen Werten befüllen, verschlüsselten Export/Import-Roundtrip und Migration älterer Sicherungen gegen MariaDB prüfen, einschließlich Nullwerten, Unicode, Dezimalpräzision und Binärdaten. Unklassifizierte Schemaänderung oder fehlender Roundtrip-Test blockiert Veröffentlichung. Diese Mechanismen sind zu implementieren; die Aufnahme dieses Standards allein gilt nicht als technische Abnahme.
