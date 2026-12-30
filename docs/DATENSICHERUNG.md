# Vollständige Datensicherung und Wiederherstellung

Status: verbindlicher Zielstandard; vollständige Umsetzung und Abnahme noch offen.

## Speicher- und Exportumfang

Phase 1: sämtliche dauerhaften Admin- und Systemdaten vollständig sichern und wiederherstellen (globale Einstellungen einschließlich Layout, Inhalte, Navigation, Rechtstexte, Vorlagen, Kataloge, Medien, Nutzerkonten mit Rollen und Status, Statistik und Auditdaten). Bereits dauerhaft gespeicherte persönliche Daten und Einstellungen registrierter Konten sowie die nutzerbezogenen Daten der Mieterabrechnung einschließlich Kontakte, Vermieter, Mieter, Objekte, Einheiten, Mietverhältnisse, Entwürfe, Abrechnungen, Kataloge, OCR-Zuordnungen, Vorlagen und Anlagen dürfen bei einer vollständigen Systemsicherung nicht verloren gehen. Mieterabrechnungsdaten werden nur bei aktiver Anmeldung dauerhaft serverseitig gespeichert. Gäste bleiben lokal; keine dauerhafte Gastdatenspeicherung.

Alle fünf Immobilienrechner bleiben ausdrücklich browserlokal, auch bei angemeldeten Nutzern. Erzeugte Rechnerberichte werden als PDF zum Download bzw. über bestehende Teilen-Funktionen bereitgestellt und nicht dauerhaft im Nutzerkonto oder auf dem Server abgelegt. Browserdaten können lokal bestehen bleiben, sind jedoch löschbar und nicht geräteübergreifend verfügbar. Keine zusätzliche Rechnerpersistenz oder Berichtssammlung bis zu einer ausdrücklichen neuen Entscheidung zur Bezahlung und Vermarktung.

## Ist-Stand der Prüfung

- MariaDB: nic_users, nic_settings, nic_user_data, nic_user_documents, nic_media, nic_statistics_daily, nic_budget_statistics, nic_audit, nic_totp und nic_totp_reset_required. Temporäre Daten: nic_sessions, nic_challenges, nic_rate_limits, nic_email_changes, nic_budget_statistics_windows.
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

## Admin-Import in isoliertes Wiederherstellungsziel

UI-Import prüft die Sicherung zuerst, zeigt Datenmengen an und erfordert ausdrückliche Bestätigung sowie einen weiteren frischen 2FA-Code. Kurzlebiger Nachweis ist an Datei, Konto, Sitzung und serverseitig konfiguriertes Ziel gebunden. `backup_restore_db` in der geschützten Serverkonfiguration muss getrennte Datenbank und Zugangsdaten bezeichnen; der Browser kann das Ziel nicht vorgeben. Import nur in leere Datenbank, mit exklusiver Restore-Sperre und bytegenauer Prüfung. Keine Umschaltung auf LIVE. Ohne Zielkonfiguration ist nur Validierung möglich. Online-Dateigrenze auf 36 MB angehoben, sodass die bisher unterstützten Sicherungen vollständig geprüft/importiert werden können. Der 24-MB-Snapshot-Grenzwert bleibt vorerst bestehen; größere mehrteilige Sicherungen und explizite Schema-Migrationen folgen gesondert. Test der Zielkonfigurationssperren und Fremdzugriff ergänzt; realer separater STRATO-Import und Admin-End-to-End-Test noch ausstehend.

## Aktuelle Datenbank und Wartungsmodus (ersetzt vorherigen isolierten UI-Import)

Admin-Import in die vorhandene Datenbank, nach frischer 2FA und dateigebundenem Prüfnachweis. Dateisperre serialisiert Wiederherstellung gegen normale API- und Cleanup-Zugriffe. Persistente private Wartungsmarke sperrt HTML und API; offene Browser prüfen den Status regelmäßig. Vor destruktiven DML-Schritten verschlüsselte, verifizierte Rückfallsicherung in privatem Serververzeichnis. Transaktion ohne DDL für Löschung, Import und bytegenauen Abgleich; temporäre Sitzungen werden entfernt. Fehler belassen Wartungsmarke; manuelles Beenden nur mit frischer Admin-2FA. Abweichende Nutzer-ID-Mengen werden bewusst abgewiesen, bis ein Lösch-/Neuanmeldungsabgleich vorliegt. Keine automatische Rückführung gelöschter Konten. Voraussetzung: ein gemeinsames lokales Dateisystem für alle PHP-Prozesse; Schreibrechte im privaten Verzeichnis. Offene Punkte: robuste größere/mehrteilige Sicherungen, versionierte Schema-Migration, Wiederanlauf nach Verlust der Admin-Sitzung, produktionsnahe Abnahme und Laufzeitprüfung der Wartungssperre. Keine LIVE-Daten verändert.

## Sammelpaket: Format v2, Schema-Migration und Wiederanlauf

V2 komprimiert den Snapshot und verschlüsselt geordnete 1-MiB-Teile mit AES-GCM; Metadaten, Reihenfolge und Gesamtintegrität sind authentifiziert. V1 bleibt lesbar. Begrenzung auf 64 MB kodierte Zeilen, 72 MB entpacktes JSON; Browser-Upload bleibt bei 36 MB, größere Dateien über geschützte CLI export/verify beziehungsweise isolierten CLI-Import. Kein unbegrenztes Streaming. Migration nullable-additions-v1 übernimmt sämtliche bestehenden Daten und ergänzt ausschließlich neue nullable Spalten mit NULL-Default; andere Strukturänderungen werden sicher abgewiesen. Vor dem Import wird ein privates Journal mit Fingerabdrücken vor/nach Import geschrieben. Unterbrochene Vorgänge können mit `php backup-ops.php resume` im vertrauenswürdigen Terminal geprüft und erst bei eindeutigem Zustand freigegeben werden; Admin-UI kann ausstehendes Journal nicht umgehen. `php backup-ops.php verify DATEI` prüft eine Sicherung ohne Wiederherstellung. STRATO-Abnahme: private Datei-/Lockrechte prüfen, Export und read-only verify, Wiederanlauf und Restore ausschließlich mit synthetischen Testdaten; noch nicht auf STRATO ausgeführt. Tests für manipulierte und vertauschte Teile, Migration und Wiederanlauf ergänzt. Aktuelle Datenbank nicht verändert.


## Heizungs- und Zählerstammdaten

Der persönliche Katalog liegt als versionierter Wert
`nic-settlement-heating-catalog-v1` im bestehenden Namespace
`settlement-state`. Dadurch wird er mit den persönlichen Daten gesichert,
wiederhergestellt und bei Kontolöschung entfernt. Die Gastübernahme berücksichtigt
denselben Schlüssel nach Zustimmung. Der Server validiert Struktur, IDs und
Maßeinheiten. Beim Zurücksetzen bleiben eigene IDs deaktiviert erhalten.

## Kontaktmigration im Testbestand

`node scripts/migrate_settlement_contacts.cjs TESTEXPORT.json` prüft einen
vollständigen persönlichen ImmoCheck-JSON-Export mit synthetischen Kontaktdaten.
Mit einer zweiten Dateiangabe schreibt das Werkzeug die konvertierte Kopie in
eine neue lokale Datei. Die Eingabe und bereits vorhandene Dateien bleiben
erhalten. Bei einem Konflikt entsteht keine Ausgabedatei.

Die Konvertierung ersetzt Kontaktpositionen im Entwurf, im alten
Entwurfsstand, in historischen Abrechnungen, in Kontaktdokumenten und in
Heizkostenanlagen. Sie erhält Dokumentdateien und enthält in der Zieldatei ein
Kontaktverzeichnis mit dauerhaften Kennungen. Positionszuordnungen existieren
nur während der Konvertierung. Eine Wiederholung auf der konvertierten Kopie
vergibt keine weiteren IDs. Verwaiste Verweise oder widersprüchliche
Beziehungen müssen vor einer Freigabe am Testbestand geklärt werden.

Diese Prüfung arbeitet auf persönlichen Exporten. Die konvertierte Kopie ist
für die Abnahme des Zielformats bestimmt. Der verschlüsselte administrative
Datenbank-Backup und dessen Restore bleiben der Rückweg für eine spätere
Freigabe.

Die Schnittstelle kündigt das neue UUID-Kontaktformat beim Anmelden regulär an. Neue persönliche Entwürfe müssen das Kontaktverzeichnis mit dauerhaften UUIDs verwenden; alte Positionskennungen werden nur durch die bestehende transaktionale Migration konvertiert. Vor der ersten
Bearbeitung konvertiert der Server den Bestand des angemeldeten Kontos.
Er sperrt dessen Datensätze, prüft die erwartete Revision und speichert Zustand
und Dokumentmetadaten in einer gemeinsamen Transaktion. Dateiinhalte und
Dokumentkennungen bleiben erhalten. Ein Konflikt rollt die Transaktion zurück.
Die Prüfaktion `check` berechnet die Migration ohne Speicherung. Die Anwendung
lädt nach bestätigter Migration die aktuelle Revision neu.

Neue Objekte, Einheiten, Mietverhältnisse, Zähler, Ablesungen, Mietkonditionen und gespeicherte Abrechnungen erhalten UUIDs. Neue private Dokumente einschließlich Original-PDFs und Logos verwenden ebenfalls UUIDs (der reservierte Logozeiger `current` ist kein Dokument). Alte Dokumentkennungen bleiben lesbar und im vollständigen administrativen Restore unverändert; eine alte nicht-UUID-Datei kann nicht als neue Datei über die reguläre API angelegt werden. Eine bestehende Dokumentzuordnung darf nicht geändert werden. Der Server prüft neue Kennungen gegenüber dem vorherigen Stand; vorhandene historische Kennungen werden nicht eigenmächtig geändert. Excel-Verknüpfungskennungen aus einer Fremdvorlage sind keine neuen internen Kennungen; vollständige eigene Exporte behalten bereits gültige UUIDs. Vor Live-Freigabe sind eine verifizierte Sicherung und Wiederherstellungstest erforderlich.

## Löschregister für Kontakte

Das Löschregister enthält je Konto ausschließlich die internen Kennungen
gelöschter Kontakte. Der Datensatztyp und die Kontozuordnung ergeben sich aus
dem Speicherort `settlement-state.deletedContacts`. Das Register enthält keine
Kontaktdaten oder Zeitstempel. Einträge bleiben bis zur Löschung des Kontos
erhalten, damit auch später importierte Altdateien einen gelöschten Kontakt
erkennen. Die gemeinsame Kontolöschung entfernt das gesamte Register.

Der Server aktualisiert Entwurf, Register und zugehörige Dokumente innerhalb
einer Transaktion. Eine gespeicherte Abrechnung mit passendem Kontaktverweis
sperrt den Löschvorgang. Ein älterer Stammdatenexport überspringt gelöschte
Kontakte. Eine bestätigte Neuanlage erhält eine neue Kennung. Ältere
Sicherungen, denen aktuelle Registereinträge fehlen, werden beim
Wiederherstellen in die bestehende Datenbank abgewiesen. Eine isoliert
wiederhergestellte Sicherung muss vor dem Einsatz als aktives System mit dem
aktuellen Löschstand abgeglichen werden.

## Gastdaten in der Browsersitzung

Bei aktivierter Kontaktumstellung nutzt ein neuer Gastarbeitsbereich
`sessionStorage` für Fachdaten und eine sitzungsbezogene IndexedDB für PDFs,
Heizkostenanlagen und Logos. Die Kennung dieser Dateisitzung bleibt im
Browser. Unbenutzte Dateisitzungen werden beim späteren Öffnen der Anwendung
nach sieben Tagen entfernt, wenn der Browser IndexedDB-Inventar und Web Locks
unterstützt. Eine von einer offenen Ansicht gesperrte Sitzung bleibt erhalten.
Alte Gastbestände behalten ihren bisherigen lokalen Speicher und bleiben für
den Übergang zugänglich.

Die Übernahme in ein leeres Konto beginnt nach ausdrücklicher Zustimmung und
speichert Fachdaten und Dateien innerhalb einer MariaDB-Transaktion. Nach
Bestätigung und erneutem Lesen räumt die Anwendung den übernommenen
Sitzungsstand auf, sofern keine andere offene Ansicht die Dateisitzung nutzt.
Bei unterbrochener Bestätigung, abweichendem Stand oder altem lokalen
Gastbestand bleiben die Originale für eine erneute Prüfung verfügbar.

Ein bestehendes Konto zeigt keine separaten Gastübernahmen an. Gastdaten
bleiben lokal und der Kontobestand bleibt unverändert. Für unterstützte
Dateiformate steht der reguläre Dateiimport mit Importprüfung zur Verfügung.

## Löschregister für Stammdaten

Das Löschregister im persönlichen `settlement-state.deletedMasterRecords`
führt Kennungen nach Typ für Objekte, Einheiten, Mietverhältnisse, Zähler,
Zählerstände und Mietkonditionen. Die Einträge bleiben bis zur Löschung des
Kontos erhalten. Der Server erfasst Löschungen im selben revisionsgesicherten
Speichervorgang und weist alte Kennungen beim Speichern zurück. Gespeicherte
Abrechnungen schützen ihre Objekt-, Einheiten- und Mietverhältnisverweise.
Anlagen zu gelöschten Mietverhältnissen werden innerhalb derselben
Transaktion entfernt.

Beim Excel-Wiederimport werden gelöschte Stammdaten und ihre abhängigen
Zeilen standardmäßig übersprungen. Die ausdrücklich gewählte Neuanlage
ersetzt Kennungen und Verweise gemeinsam. Die Wiederherstellung in eine
bestehende Datenbank prüft beide Löschregister vor dem Ersetzen der Daten.

Abrechnungen im neuen Kontaktformat erhalten beim Anlegen eine UUID.
Eine weitere Version derselben Abrechnung behält die vorhandene Kennung.
Das Register erfasst gelöschte Archivabrechnungen. Original-PDFs werden
entfernt, sobald keine Abrechnungsversion mehr auf sie verweist.

## Lokaler MariaDB-Lasttest

`NIC_DISPOSABLE_DB=1 php server/tests/settlement_scale.php 100000 320`
befüllt eine leere lokale Datenbank `nic_ci` und misst kontobezogene Lese-
und revisionsgesicherte Schreibzugriffe mit 16 PHP-Prozessen. Der Test
verweigert den Lauf bei bereits vorhandenen Tabellen.

Der Lauf mit MariaDB 11.8.9 umfasste 100.000 Konten, 2 Mio. Kontakte,
500.000 Objekte, 1 Mio. Einheiten, je 1 Mio. Mietverhältnisse, Zähler und
Mietkonditionen sowie 2 Mio. Zählerstände. Die JSON-Nutzdaten beanspruchten
1,258 GB. 3.840 Lesezugriffe lagen bei p95 bei 0,95 ms, 1.280 Schreibzugriffe
bei p95 bei 5,15 ms. Von 16 Schreibversuchen auf dieselbe Revision wurde
genau einer übernommen.

Das ist eine kurze Messung des kontobezogenen Speicherpfads auf einem
lokalen Dateisystem im Arbeitsspeicher. HTTP, Anmeldung, OCR, Dokumente,
Netzwerklatenz und STRATO-Hosting benötigen eine separate End-to-End-Abnahme.

## Löschregister für einzelne Dokumente

Im bestehenden Kontodatenspeicher hält `settlement-document-deletions` nur
den Dokumenttyp und die gelöschten internen Kennungen je Konto fest. Es
enthält weder Originaldateien noch Namen, Dokumentmetadaten oder individuelle
Löschzeitpunkte. Die Einträge bleiben bis zur Kontolöschung bestehen, damit
auch alte lokale ZIP-Dateien nicht unbemerkt gelöschte Dateien wieder anlegen.
Die Kontolöschung entfernt das Register gemeinsam mit den übrigen Daten.
Gastdokumente erhalten kein serverseitiges Register.

Dateilöschung und Registereintrag werden mit bestehender Kontosperre in einer
Transaktion gespeichert. Ein Original-PDF, das eine gespeicherte Abrechnung
oder deren Historie benötigt, kann nicht einzeln gelöscht werden. Beim Löschen
einer Abrechnung wird ihre Originaldatei erst entfernt, wenn keine verbleibende
Archivversion sie mehr nutzt. Der wiederverwendbare Logo-Zeiger ist keine
Dokumentkennung; das Entfernen seiner Auswahl löscht die für alte Anschreiben
benötigte Datei nicht.

Ein ZIP-Import überspringt gelöschte Dokumente standardmäßig und entfernt
gelöschte PDF-Referenzen auch aus importierten Historien. Ausdrücklich als neu
übernommene Dokumente erhalten frische Kennungen. Das Backend verweigert
alte Kennungen auch bei direktem Zugriff oder gleichzeitigem Import.

Die vollständige Datensicherung erfasst das Register ohne Schemaänderung.
Die Wiederherstellung in eine bestehende Datenbank verweigert Sicherungen,
denen aktuelle Löschkennungen fehlen. Widersprüche zwischen Register, Dateien
oder Original-PDF-Verweisen werden auch in isolierten Sicherungen abgewiesen.
Eine ältere isoliert wiederhergestellte Sicherung darf erst nach Abgleich
mit dem aktuellen Löschstand aktiv eingesetzt werden.

## Statistikeinstellungen und amtliche Jahreswerte

Jahresannahmen und der Anzeigezustand der Schätzwerte gehören zum bestehenden
revisionierten `settlement-state`. Dadurch übernimmt die Konto- und
Systemsicherung diese Angaben zusammen mit den übrigen Objekt- und Einheitenstammdaten.
Die entfernten Immobilienwert- und Erwerbsfelder werden nicht mehr ausgewertet
oder in neue Stammdatenexporte aufgenommen; ältere Sicherungen bleiben unverändert. Der Objekt- und
Kundendatenexport führt die persönlichen Annahmen im Wiederherstellungsblatt mit.
Beim Import ist dafür eine ausdrückliche Auswahl vorgesehen.

Der GENESIS-Cache enthält ausschließlich öffentlich verfügbare Jahreswerte.
Er liegt getrennt von den Kontodaten und lässt sich über den geplanten
Serverabruf wieder aufbauen. Seine Zugangsdaten stehen in der privaten
Serverkonfiguration.

### ZIP-Export der Objekt- und Kundendaten

Die Option „PDF-Anhänge aus Kontakten und Objekten mit exportieren“ enthält
die Excel-Stammdaten und die originalen PDFs beider Dokumentenbereiche.
Die Zuordnung erfolgt über die jeweilige Kontakt- oder Objektkennung im
ZIP-Manifest (einschließlich Dateiname, Erstellungsdatum und Dokumentkennung).
Beim Rückimport in ein anderes Konto werden die PDFs dem tatsächlich
zugeordneten Datensatz zugewiesen. Dokumente gelöschter Datensätze bleiben
ausgenommen, solange deren Neuanlage nicht ausdrücklich bestätigt wird.
Das Dokument-Löschregister wird pro Dokumentenbereich geprüft. Eine bereits
belegte Dokumentkennung mit abweichender Datei oder Zuordnung wird vor
Übernahme der Stammdaten beanstandet. Andere Dateiformate gehören nicht
zur PDF-Option.

### Systemsicherung vor der Wiederherstellung prüfen

Im Administrationsbereich sind „JSON-Sicherung prüfen“ (ausschließlich
Validierung) und „JSON-Sicherung importieren“ (gesonderte Bestätigung der
Wiederherstellung) getrennt. Das Dateiformat wird bereits vor der Abfrage
der Passphrase und des Authenticator-Codes lokal geprüft. Eine gültige
Formatkennung allein belegt noch nicht die Integrität der Verschlüsselung.
Die separate Prüfung übermittelt die Datei an die geschützte Serverschnittstelle
und kann keine Wiederherstellung veranlassen. Eine sichere Wiederherstellung
benötigt weiterhin die vollständige Datenbank- und Löschregisterprüfung.

## Vereinfachter administrativer Sicherungsablauf (28.12.2026)

- Herunterladen: Passphrase inklusive Wiederholung in einem Formular; danach
  einmal frischer Authenticator-Code. Der verschlüsselte Download startet ohne
  weitere Anwendungsfrage.
- Prüfen: Datei auswählen, Passphrase und einen frischen Authenticator-Code
  eingeben. Entschlüsselung, Integrität, Vollständigkeit, Bereich, Schema und
  aktuelle Löschregister werden serverseitig kontrolliert. Keine Wiederherstellung,
  kein Wiederherstellungsnachweis und keine Änderungen am fachlichen Datenbestand;
  die Prüfung wird im Audit protokolliert.
- Wiederherstellen: Datei auswählen, Passphrase eingeben, den Ersatz des gewählten
  Datenbestands ausdrücklich über „Wiederherstellen“ bestätigen und einmal den
  frischen Authenticator-Code eingeben. Der Server prüft dieselbe Datei und den
  Zielbereich in derselben exklusiv gesperrten Anfrage, unabhängig von früheren
  Prüfungen. Vor dem Ersetzen bleiben Wartungsmodus, verifizierte verschlüsselte
  Rückfallsicherung, Journal, Löschregister-Schutz, Transaktion und bytegenauer
  Abgleich erhalten. Nur die zweite 2FA-Abfrage und Zwischenschritte entfallen.
  Ein abgebrochener oder ungültiger Vorgang verändert keine fachlichen Daten.
  Der bisherige Zwei-Anfragen-Pfad bleibt für ältere Clients mit frischem Code
  und dateigebundenem Nachweis kompatibel. Die neue Aktion verlangt weiterhin
  Admin-Sitzung, CSRF, explizite Bestätigung und einen unbenutzten 2FA-Code.

## Zwei Sicherungsbereiche und vollständige Notfallsicherung (25.12.2026)

Im verbundenen Admin gibt es nur zwei fachliche Bereiche. Die Sicherungen
enthalten ausschließlich dauerhaft gespeicherte Daten, kein Browser-/Demo-
Arbeitsverzeichnis und keine nicht global gespeicherten Formularentwürfe.

- **Nutzerdaten sichern:** Konten mit unveränderten IDs, Authentifizierungs-
  und persönlichen Daten, Mieter/Vermieter, Immobilien, Mietverhältnisse,
  Abrechnungen, Dokumente inklusive Binärdaten, individuelle Berechtigungen
  und Produkte/Freischaltungen. Gutscheinbestand einschließlich Einlösungen
  bleibt wegen der Fremdschlüssel und Verbrauchszähler zusammen mit den
  Freischaltungen in diesem Bereich. CSV-Nutzerliste ist separat als
  Stammdatenübertragung gekennzeichnet und kein Backup.
- **Website-Daten sichern:** global gespeicherte Einstellungen (inklusive
  redaktioneller Texte, SEO, globaler Demo-Vorlage), Medien inklusive Dateien,
  allgemeine Mitarbeiterrechte und Website-Statistiken.
- **Vollständige Notfallsicherung** innerhalb des zweiten Bereichs:
  konsistenter vollständiger Datenbank-Snapshot beider Bereiche aus
  einem Zeitpunkt einschließlich Audit-Verlauf. Für einen Gesamtausfall
  diese Datei verwenden; Teil-Sicherungen sind kein vollständiger Ersatz.
  Temporäre Sitzungen und OAuth-Verbindungen werden nicht zurückgespielt.
  Dies ersetzt weder einen STRATO-SQL-Dump noch die Sicherung der
  geschützten Server-Konfiguration oder des versionierten Programmcodes.

Jede Datei bleibt mit derselben authentifizierten AES-GCM-V2-Verschlüsselung
geschützt. Der Bereich ist Teil der verschlüsselten Nutzlast; falscher Bereich,
fehlende Tabellen, unbekannte dauerhafte Tabellen oder inkompatible Teil-
Schemas führen zum Abbruch. Alte vollständige V1/V2-Sicherungen sind weiter
im Bereich Datenbank lesbar und behalten die vorhandenen Migrationsregeln.
Die Teil-Sicherungen verlangen aktuell exakt dasselbe Schema. Die
Wiederherstellung nutzt frische 2FA, Wartungsmodus, verifizierte vollständige
Rückfallsicherung und Journal. Nur ausgewählte Tabellen werden ersetzt;
die vollständigen Zeilen-Hashes einschließlich des nicht ausgewählten
dauerhaften Bestands werden vor Commit verglichen. Historische User-ID-
und Löschregister-Sperren bleiben erhalten. Audit und temporäre Sitzungen
sind keine Nutz- oder Website-Inhalte.

### Wiederanlauf nach vollständigem Infrastrukturverlust

1. Regelmäßig eine vollständige verschlüsselte Datenbanksicherung herunterladen,
   zusätzlich die Teil-Sicherungen für gezielte Wiederherstellung. Versionierte
   Kopien an einem getrennten, zugriffsgeschützten Standort aufbewahren
   (idealerweise zusätzlich eine Offline-Kopie). Passphrase getrennt sichern.
2. Programmstand (GitHub-Repository und Release-Bundle bzw. Git-Spiegel) sowie
   geschützte STRATO-Konfiguration, Domain/DNS, SMTP-OAuth/Provider-Zugänge und
   insbesondere den ursprünglichen Pepper gesondert offline sichern. Der Pepper
   ist für bestehende verschlüsselte 2FA-Faktoren nötig. Keine Geheimnisse in
   GitHub oder in die JSON-Konfigurationsdatei schreiben. Optional zusätzlich
   nativen MariaDB-Dump des Hosters verschlüsselt/offsite sichern.
3. Neue isolierte Instanz mit passendem Programmstand und leerer, separater
   MariaDB bereitstellen. Geschütztes CLI `restore-system.php` mit der
   vollständigen JSON-Datei und getrenntem Ziel verwenden; es prüft das leere
   Ziel und sämtliche Zeilen. Passphrase interaktiv eingeben. Keine Teil-
   Sicherung als vollständigen Restore akzeptieren. Aktuelle Löschregister
   vor Freigabe mit dem gesicherten Stand abgleichen; verlorene Änderungen
   seit der letzten Sicherung lassen sich nicht aus diesem Backup erzeugen.
4. Anmeldung/2FA, Medien, Website, zwei unterschiedliche Nutzerkonten mit
   Dokumenten und Abrechnungen sowie OAuth-Neuverbindungen prüfen. Erst dann
   Hosting/DNS umschalten. Regelmäßige echte Wiederanlaufprobe in separater
   Umgebung ist erforderlich. Keine hundertprozentige Garantie ohne
   unabhängige Kopien, Schlüssel und getestete Wiederherstellung.
   Bestehende Grenzen: 64 MB kodierte Zeilen, 72 MB entpacktes JSON, 36 MB
   Browser-Upload; größere Sicherungen und Produktionsprobe gesondert planen.

Kurzzeitvermietung ist ein optionaler Eintrag `shortTerm` innerhalb der bestehenden Untermieterzuordnung (`amountCents`, `basis`, `includeSurplus`, optional `deductAncillary`); keine neue Tabelle. Persönliche Speicherung, verschlüsselte Nutzer-/Datenbanksicherung und bestehende Stammdatenexporte erfassen sie im selben Datensatz mit unveränderter ID; alte Datensätze ohne Feld bleiben unverändert. Weitere datierte Konditionen befinden sich optional in `shortTerm.terms` (UUID, Gültig-ab-Datum, eigene Betrags- und Verrechnungsfelder). Die erste Kondition behält ihren Beginn und die Zuordnungs-ID. Keine neue Tabelle: der verschlüsselte Nutzer-/Datenbankexport und das technische Wiederherstellungsblatt erfassen die vollständige Historie; das Fachblatt Untermietkonditionen erlaubt Änderungen vorhandener Konditionen, fehlende Zeilen löschen nichts.

Die persönliche Statistikkachelauswahl ist optional `tiles` im bestehenden Schlüssel `nic-settlement-statistics-v1` (geordnete Liste von genau sechs oder neun freigegebenen Kennzahl-IDs ohne Dubletten). Sie wird über das vorhandene kontoabhängige Speichermodell wechselgerätefähig, im vollständigen Stammdatenexport und verschlüsselten Nutzerdaten-/Datenbankbackup unverändert wiederhergestellt. Altbestände ohne Feld behalten die ursprünglichen sechs Standardkacheln. Gast-/Demoeinstellungen bleiben browserlokal; keine zusätzliche Tabelle oder Migration.

## Persönliche Datensicherung und Wiederherstellung

Der kombinierte Kundenmenüpunkt verwendet eine gesonderte, mit einem selbst
gewählten Sicherungspasswort (mind. 16 Zeichen) verschlüsselte JSON-Datei.
Der Snapshot wird in einer eigenen Kontotransaktion erzeugt: persönlicher
Profilstand zur Information, persönliche Anwendungsdaten, Einstellungen,
Löschregister und gespeicherte Dokumente einschließlich Binärdaten. OAuth-
Verbindungen sind ausgeschlossen; bestätigte E-Mail-Adresse, Versandhistorie,
Kontorolle, Anmelde-/Sicherheitsdaten, Freischaltungen und Zahlungskontingente
werden bei einer Wiederherstellung nicht verändert. Rechner- und Demo-Daten
bleiben lokal. Alte lesbare persönliche JSON-Exporte und Admin-Sicherungen
sind nicht als neue persönliche Sicherung importierbar. Der frühere reine
Datenauszug bleibt über die bisherige Schnittstelle verfügbar.

Authentifizierte Verschlüsselung (bestehende AES-GCM/PBKDF2-Komponente) und
serverseitige Signatur schützen die vollständige Datei; die unveränderliche
eigene Konto-ID bindet sie an den Besitzer. Die Prüfung gibt nur Metadaten,
eine verschlüsselte Sicherung des aktuellen Stands und einen kurzlebigen
an Sitzung, Datei und aktuellen Datenbestand gebundenen Nachweis zurück.
Nach Bestätigung erfolgt die Wiederherstellung atomar unter der
Kontosperre, mit erhöhten Revisionen und bytegenauer Prüfung vor Commit.
Andere Konten, administrative und geschützte Datenbereiche werden weder
gelesen noch verändert. Abweichende bzw. seit der Sicherung erweiterte
Stammdaten, neue Dokumente sowie bereits gelöschte Datensätze werden
konservativ abgewiesen, ebenso Änderungen am vorhandenen Abrechnungsarchiv.
Kein stilles Überschreiben neuer Datensätze. Bei unbekannten Datenbereichen,
falschem Passwort, Kontowechsel, beschädigter Datei oder Konflikt erfolgt
keine Übernahme. Einzeldateigrenze aktuell 16 MB unkodierter Inhalte,
24 MB Snapshot, Browser-Dateiauswahl höchstens 36 MB; größere Bestände
werden ausdrücklich und vollständig abgewiesen (keine abgeschnittene
Sicherung). Die bestehende administrative Backup-Funktion bleibt getrennt.

## V8.433 – Fachwerte und Austauschformate
Objekt-/Einheitenfinanzierung, mehrere Kredite, Sondertilgung, WG-Status sowie Haupt- und Untermietkonditionen liegen weiterhin im bestehenden versionierten `settlement-state`; die verschlüsselten administrativen und persönlichen Sicherungen erfassen die vollständigen Nutzdaten ohne spaltenweise Auswahlliste. Der persönliche MariaDB-Roundtrip prüft den vollständigen synthetischen Entwurf bytegenau, inklusive mehrerer Kredite, datierter Miet- und Untermietkonditionen sowie separater Heizkostenanlage. Keine produktive Wiederherstellung. Die aktuellen Excel-Vorlagen V5 und ZIP V2 sind zusätzlich für gezielten Fachdatenaustausch vorgesehen, nicht als Ersatz für die verschlüsselte Datensicherung.

## Budgetrechner-Statistik (Schema 20261230)

Die kanonische Tabelle `nic_budget_statistics` enthält nur den Kalendertag und fünf gerundete/ganzzahlige Statistikwerte nach neuer Einwilligung. Sie hat keine Nutzerreferenz und gehört ausschließlich zur Website- und vollständigen Systemdatensicherung. Persönliche Sicherungen bleiben unverändert. Die bekannte additive Migration früherer vollständiger Sicherungen erzeugt die neue leere Tabelle; ältere inkompatible Teil-Sicherungen werden wie bisher ausdrücklich abgewiesen. Vollständige und Website-Roundtrips sowie Rücksetzen werden mit synthetischen Testdaten geprüft. Die aktive Statistik löscht Einträge älter als 90 Tage über den bestehenden Cleanup-Pfad; Sicherungen unterliegen der bestehenden geschützten Backup-Aufbewahrung.

Das separate Zeitfenster-Register `nic_budget_statistics_windows` dient ausschließlich der 24-Stunden-Dublettenvermeidung nach Budget-Einwilligung. Es enthält einen serverseitig gehashten Zufallsschlüssel, die Referenz auf den anonymen Budget-Protokolleintrag, den festen Ablaufzeitpunkt und eine Reihenfolgenummer. Nach Ablauf wird der Registereintrag über Cleanup und bei weiterer Budget-Erfassung gelöscht; beim Statistik-Reset ebenso. Keine Kontozuordnung. Das Register ist in der Schemainventur als temporär klassifiziert, jedoch sind seine Zeilen in keinem Sicherungsumfang enthalten. Die bekannte Migration alter Vollsicherungen ergänzt die leere temporäre Struktur, ohne alte Protokollwerte zu verändern. Website- und Vollwiederherstellungen verwerfen die aktuelle Zuordnung, damit keine alten Browser-Schlüssel einem wiederhergestellten Budgetwert zugeordnet werden.

## Fachdatenaustausch und Dateiintegrität (30.12.2026)

Excel V5 / Abrechnungs-ZIP V2 bleiben Fachdatenaustausch, nicht Ersatz für verschlüsselte persönliche oder vollständige Systemsicherung. Der gemeinsame Excel-Writer bricht vor dem Download oberhalb der bisherigen Importgrenze von 10.000.000 Bytes verständlich ab. ZIP-Lesen prüft tatsächliche entpackte Bytezahl gegen deklarierte Größe und begrenzt die Dekompression; CRC32 prüft die Integrität der unkomprimierten Inhalte, die zusätzliche SHA-256-Prüfung separater V2-Heizkostenanlagen bleibt. Ein nicht unterstütztes Excel-1904-Datumssystem wird ausdrücklich abgelehnt; Dateien müssen mit korrekt umgerechneten Datumswerten im 1900-System gespeichert werden. Aktuelle Vorlagen, vollständige fachliche Roundtrips, Archiv-/Dokumentenbeziehungen und Abbruchfälle werden mit synthetischen Daten geprüft. Keine produktive Wiederherstellung im Rahmen dieser Abnahme.

Der isolierte MariaDB-Job [163388550674](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52786512225/job/163388550674) bestätigte den verschlüsselten persönlichen/Admin-Roundtrip, binäre PDFs, zwei getrennte Konten, Nutzer-/Website-/Voll-Scope, Authentifizierung und einmaligen Faktor, ungültige Passphrase, Manipulations-/Konflikt-/Löschschutz, Multipart-Reihenfolge und unterbrochenen Restore mit synthetischen API-Daten. Dies ist ein technischer Integrationsnachweis, keine praktische Wiederherstellung eines produktiven STRATO-Bestands.
