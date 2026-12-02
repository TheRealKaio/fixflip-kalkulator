# Vollständige Datensicherung und Wiederherstellung

Status: verbindlicher Zielstandard; vollständige Umsetzung und Abnahme noch offen.

## Speicher- und Exportumfang

Phase 1: sämtliche dauerhaften Admin- und Systemdaten vollständig sichern und wiederherstellen (globale Einstellungen einschließlich Layout, Inhalte, Navigation, Rechtstexte, Vorlagen, Kataloge, Medien, Nutzerkonten mit Rollen und Status, Statistik und Auditdaten). Bereits dauerhaft gespeicherte persönliche Daten und Einstellungen registrierter Konten sowie die nutzerbezogenen Daten der Mieterabrechnung einschließlich Kontakte, Vermieter, Mieter, Objekte, Einheiten, Mietverhältnisse, Entwürfe, Abrechnungen, Kataloge, OCR-Zuordnungen, Vorlagen und Anlagen dürfen bei einer vollständigen Systemsicherung nicht verloren gehen. Mieterabrechnungsdaten werden nur bei aktiver Anmeldung dauerhaft serverseitig gespeichert. Gäste bleiben lokal; keine dauerhafte Gastdatenspeicherung.

Alle fünf Immobilienrechner bleiben ausdrücklich browserlokal, auch bei angemeldeten Nutzern. Erzeugte Rechnerberichte werden als PDF zum Download bzw. über bestehende Teilen-Funktionen bereitgestellt und nicht dauerhaft im Nutzerkonto oder auf dem Server abgelegt. Browserdaten können lokal bestehen bleiben, sind jedoch löschbar und nicht geräteübergreifend verfügbar. Keine zusätzliche Rechnerpersistenz oder Berichtssammlung bis zu einer ausdrücklichen neuen Entscheidung zur Bezahlung und Vermarktung.

## Ist-Stand der Prüfung

- MariaDB: nic_users, nic_settings, nic_user_data, nic_user_documents, nic_media, nic_statistics_daily, nic_audit, nic_totp und nic_totp_reset_required. Temporäre Sicherheitsdaten: nic_sessions, nic_challenges, nic_rate_limits, nic_email_changes.
- Persönlicher JSON-Export vorhanden, einschließlich personenbezogener Dokumente; kein Gegenimport, Größenlimit, kein durchgehender transaktionaler Snapshot.
- Admin-CSV sichert nur Nutzerstammdaten; kein vollständiger JSON-Export/Import.
- Nebenkostenabrechnung nutzt privateData/privateDocuments für authentifizierte Nutzer. Gerätewechsel, alle Felder, historische Gastdaten, Dokumente-only Migration und Serverbestätigung müssen praktisch geprüft werden.
- Rechner: exportFinance in assets/pdf-reports.js lädt herunter bzw. teilt, ohne dauerhafte Dokumentenablage. Dies entspricht der aktuellen Vorgabe; keine neue serverseitige Speicherung von Rechnerdaten oder Rechner-PDFs implementieren.
- Tatsächlicher Datenbestand auf STRATO nicht durch diese Quellcodeprüfung nachgewiesen.

## Technische Abnahme

1. Dateninventar mit allen dauerhaften Tabellen, Dateien, Namespaces, Feldern und Eigentümerbeziehungen; neue Speicherorte dürfen Export/Import nicht still umgehen.
2. Admin-Sicherung aus konsistentem Datenbank-Snapshot, verschlüsseltes versioniertes JSON mit authentifizierter Integrität, Binärdaten verlustfrei. Keine alten Sitzungen, Login-Challenges, Änderungslinks oder Rate-Limits wiederherstellen. Sicherheitsfaktoren und Schlüssel getrennt schützen; keine Klartext-Geheimnisse im Export.
3. Wiederherstellung zunächst in isolierter leerer Datenbank, Schema-/Versions-/Integritätsprüfung, Anzahl/Hash je Datenbereich und Fremdschlüssel prüfen. Keine unkontrollierte Ersetzung aktiver Live-Daten. Vor Aktivierung neue Sicherung des Ist-Stands und geprüfter Rückweg. Gelöschte Konten nicht unkontrolliert wiederbeleben.
4. Admin-Oberfläche Datensicherung & Wiederherstellung mit erneuter Authentifizierung, Vorschau, ausdrücklicher Bestätigung und Audit. Keine Uploads an öffentliche Drittanbieter, keine personenbezogenen Daten in GitHub/CI-Logs. Große Sicherungen in begrenzten, überprüfbaren Datenblöcken; kein stilles Abschneiden.
5. Tests mit synthetischen Konten, verschiedenen Rollen, Admin-Konfigurationen, Dokumenten einschließlich Binärdaten und Nebenkostenabrechnung; Rechner ausdrücklich ohne serverseitige Speicherung prüfen; Export/Import-Roundtrip, beschädigte Sicherung, falscher Schlüssel, Rollen- und Mandantentrennung, Konflikt, Abbruch, Löschung und Wiederanmeldung. Automatisierte MariaDB-Tests und echte STRATO-Wiederherstellungsprobe erforderlich.
6. STRATO-Datenbankbackup und separat geschützte Serverkonfiguration bleiben zusätzliche Sicherung.

## Reihenfolge

Priorität 1: vollständige Admin-Datensicherung (Inventar und automatische Schema-Abdeckungsprüfung, verschlüsselter versionierter JSON-Export und kontrollierter JSON-Import, Oberfläche und Wiederherstellungstest). Bestehende dauerhaft gespeicherte Nutzer- und Mieterabrechnungsdaten in die Systemsicherung einbeziehen und separat deren vollständige Wiederherstellbarkeit prüfen. Keine Erweiterung des Speichermodells für Rechner bis zur späteren Entscheidung zur Bezahlung und Vermarktung. Kein Live-Restore ohne gesonderte Freigabe.

## Schemaänderungen und zukünftige Felder (verbindlich)

- Sicherung ermittelt tatsächliche Tabellen, Spalten, Datentypen, Primär-/Fremdschlüssel und Schema-Version aus MariaDB; dauerhafte Daten werden vollständig einschließlich NULL, Binärdaten, Präzision und Beziehungen abgebildet. Ein explizites Sicherheits-/Aufbewahrungskonzept klassifiziert ausgenommene temporäre oder geheime Daten; unbekannte Tabellen oder Spalten dürfen nie still übersprungen werden, sondern blockieren die Freigabe bis zur Klassifizierung und Prüfung.
- Jede Schemaänderung (neue, umbenannte, entfernte Spalten/Tabellen, geänderte Typen, Constraints und Beziehungen) erhält eine versionierte, nachvollziehbare Migration mit Vorbedingungen und Datenverlustprüfung. Alte unterstützte JSON-Sicherungen über definierte Migrationen in das aktuelle Schema überführen; unbekannte neuere Versionen oder nicht verlustfrei konvertierbare Daten vor jeder produktiven Änderung ablehnen. Keine automatische destruktive Schemaänderung aus einer importierten Datei.
- Exportmanifest enthält Schema-Version, Struktur-Fingerabdruck, Datenbereichs- und Spalteninventar, Zeilenanzahlen sowie Integritätsnachweise. Restore verifiziert Schema-Kompatibilität, Eigentümerzuordnung, Beziehungen und Vollständigkeit gegen dieses Manifest; fehlende oder unerwartete Daten explizit melden. Dynamische Namespaces und Dokumentarten ebenfalls inventarisieren.
- CI-Abnahme jeder Schemaänderung: neue oder veränderte Felder mit realistischen synthetischen Werten befüllen, verschlüsselten Export/Import-Roundtrip und Migration älterer Sicherungen gegen MariaDB prüfen, einschließlich Nullwerten, Unicode, Dezimalpräzision und Binärdaten. Unklassifizierte Schemaänderung oder fehlender Roundtrip-Test blockiert Veröffentlichung. Diese Mechanismen sind zu implementieren; die Aufnahme dieses Standards allein gilt nicht als technische Abnahme.

## Strikte Mandantentrennung und Administrationsrechte

- Alle privaten Daten, Dokumente, Exporte und Wiederherstellungen der Mieterabrechnung bleiben einer stabilen internen Nutzer-ID zugeordnet. Jede Lese-, Schreib-, Listen-, Such-, Download-, Import- und Löschoperation prüft serverseitig die aktuelle Sitzung und die Eigentümerschaft; auch direkter API-Aufruf, erratene IDs, manipulierte Parameter, Links und Kontowechsel dürfen keinen Fremdzugriff ermöglichen. Standardmäßig Zugriff verweigern. Keine rein visuelle Zugriffssperre.
- Normale Nutzer können ausschließlich ihre eigenen Daten sehen und exportieren. Auch ein Admin-Konto erhält im normalen persönlichen Arbeitsbereich keinen automatischen Zugriff auf fremde Mieterabrechnungen. Der administrative Systembackup-/Restore-Vorgang ist eine ausdrücklich getrennte, streng geschützte Betreiberfunktion mit frischer Authentifizierung, Verschlüsselung, Audit und kontrollierter Wiederherstellung; keine frei durchsuchbare Fremddatenansicht. Ein Betreiber mit Datenbank-/Backup-Schlüsselzugriff kann technisch auf Sicherungsinhalte zugreifen; keine Ende-zu-Ende-Verschlüsselung gegenüber dem Betreiber behaupten.
- Backup und Restore erhalten Eigentümer-IDs und Fremdschlüssel verlustfrei. Keine Zuordnung anhand bloßer E-Mail-Adressen oder vom Import vorgegebenen Benutzerrollen ohne gesonderte Prüfung. Fremde Konten dürfen nicht überschrieben werden; Kontolöschung und Gastmigration müssen isoliert bleiben.
- Keine privaten Inhalte oder Dokumente in gemeinsam genutzten Caches, globalen OCR-Lernkatalogen, Logs oder öffentlichen URLs. Bei Abmeldung und Kontowechsel private lokale Zustände und ausstehende Requests trennen; Browser-Zurück, Reload, Gerätewechsel und konkurrierende Sitzungen prüfen.
- Abnahme für jede neue Funktion und Schemaänderung: mindestens zwei getrennte Testnutzer und ein Admin; Fremdzugriffe für alle Operationen auch bei manipulierten Objekt-/Dokument-IDs verweigern, nach Export/Import Eigentümertrennung und Dokumentintegrität nachweisen, Gastzugriff auf persönliche Daten verweigern. Fehler blockieren Veröffentlichung.

## Implementierungsstand Paket 1

Verschlüsselter Snapshot (AES-256-GCM, PBKDF2-SHA256, 600.000 Iterationen), dynamisches Schema-Inventar, alle dauerhaften Tabellen einschließlich verschlüsselter TOTP-Daten. Temporäre Sicherheitsdaten ausgenommen. Admin-Export und Online-Validierung erfordern aktive 2FA und frischen Code. Wiederherstellung über geschützte interaktive PHP-CLI `restore-system.php BACKUP_JSON TARGET_CONFIG_PHP` in separate leere Datenbank mit unabhängigen Zugangsdaten und originalem geschützt gesichertem Pepper. Keine produktive Umschaltung. Zeilenanzahlen, Hashes und Bytes vor Commit geprüft. Unbekannte Tabellen und inkompatibles Schema blockieren, neue Spalten bekannter Tabellen werden dynamisch erfasst. Grenzen: einzelner Snapshot bis ca. 24 MB kodierte Zeilen; Online-Prüfung bis 3,5 MB Datei. Größere/chunked Sicherungen, echte getrennte STRATO-Restore-Probe, geschützte UI-gesteuerte Wiederherstellung und versionierte Schema-Migrationen noch offen. Keine Rechnerpersistenz. Tests auf synthetischer MariaDB ergänzt; Ergebnisse ausstehend.

Erweiterte Abnahme: Wiederherstellung zweier Konten mit identischem Dokumentenschlüssel und unterschiedlichen Binärdaten; nach neuer Testanmeldung gegenseitige API-Zugriffe verweigern. Unklassifizierte Tabellen blockieren die Sicherung. Schema-Fingerabdruck berücksichtigt auch Indexstruktur und Fremdschlüssel-Lösch-/Änderungsregeln. Tests werden im Entwicklungslauf geprüft. Das bisherige Sicherungsformat war noch nicht live freigegeben.
