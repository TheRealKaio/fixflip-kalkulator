# ImmoCheck-Datenbank: Funktionsnachweis und Altlasteninventar

**Prüfumfang:** aktiver Quellcode, laufende API-Tests mit synthetischen Konten
gegen eine isolierte MariaDB, und ein gesondertes Skript für rein lesende
Produktivmetadaten. Keine Produktionsdatenbank angesprochen oder geändert.
Leere Tabellen oder ein alter UPDATE-Zeitstempel sind kein Stilllegungsnachweis.

## Kanonische Struktur

`server/webspace/immocheck-private/schema.sql` enthielt bei der ursprünglichen Inventur 19 Definitionen; am 30.12.2026 enthält der gepflegte Quellstand 20 `CREATE TABLE IF NOT EXISTS`-Definitionen. Maßgeblich sind die kanonische SQL-Quelle und die aktuelle Schema-Inventur, nicht die historische Zahl. Die später hinzugekommene temporäre Budget-Fenster-Zuordnung ist keine zusätzliche persistente Nutzeridentität. Siehe [Datensicherung](DATENSICHERUNG.md).
Die bisher nur bei Bedarf erzeugte Tabelle `nic_email_changes` gehört jetzt
ebenfalls dazu. Bestehende Lazy-create-Helfer lesen die gleiche Definition,
Setup/Backup verwenden die gleiche vollständige Liste. CREATE IF NOT EXISTS
verändert vorhandene Tabellen nicht. Der Test erstellt alle Tabellen in einer
leeren Datenbank, entfernt und erzeugt jede der sieben bisher separat
definierten Tabellen (ausschließlich vor dem Anlegen der Testdaten) und
vergleicht Spalten, Schlüssel, Referenzen, Indizes und Klassifikation.
Keine Änderung an Sicherungsformat, bestehender ID, Tabellenname oder Spalte.

## Zuordnung zur tatsächlich erreichbaren Funktion

Die Testinstrumentierung `server/tests/trace_table_queries.php` wird nur in
die temporäre, isolierte HTTP-API-Kopie eingebaut. Sie protokolliert nach
erfolgreichem PDO-execute Route, SQL-Operation und Tabellenname; keine
SQL-Parameter, Nutzerdaten oder Abfrageergebnisse. Setup, Health und generische
Systembackup-Abfragen zählen nicht als Funktionsnachweis. Ein erfolgreich
ausgeführtes SQL kann dennoch null Zeilen liefern oder später zurückgerollt
werden. Assertions in den Funktionstests prüfen deshalb zusätzlich die
fachlichen Ergebnisse. Direkte PDO-exec-Aufrufe und CLI-Vorgänge sind gesondert
zu beurteilen. Die vollständige Matrix wird als TABLE-USE-Ausgabe im
MariaDB-Integrationstest erzeugt, der fehlschlägt, wenn nicht jede der 20
kanonischen Tabellen über funktionale Routen nachweisbar genutzt wurde.

| Tabelle | Aktive Oberfläche / Funktion und API-Pfade | Lebenszyklus | Beobachtete API-SQL-Operationen |
|---|---|---|---|
| nic_users | Kundenkonto, Login und Admin-Benutzerverwaltung; request-code, verify-code, me, users, user-edit, user-action | Benutzer-, Rollen-, Statusdaten; Kontolöschung | DELETE, SELECT, UPDATE |
| nic_challenges | Anmeldung mit E-Mail-Code; request-code / verify-code; Bestätigung der Versand-Antwortadresse über settlement-mail-address | kurze Gültigkeit, Einmalcodes, CLI cleanup | DELETE, SELECT, UPDATE |
| nic_sessions | Anmeldung, Anmeldung prüfen, Sitzungen beenden, Abmelden; verify-code, me, sessions, sessions-end-one, logout | Ablauf, Kontolöschung und Restore invalidieren Sitzungen | DELETE, INSERT, SELECT |
| nic_rate_limits | Begrenzung von Anmeldung, E-Mail-Änderung, 2FA, Statistik, Versand | kurzlebige Sicherheitszähler, CLI cleanup | INSERT, SELECT |
| nic_settings | Admin-Einstellungen, globale Vorlagen/Freigaben, Medienbibliothek, Demo-Veröffentlichung; settings, demo-template und serverseitige Zugangsprüfung | dauerhaft; Zeile 1 System, Zeile 2 veröffentlichte Demo | INSERT, SELECT, UPDATE |
| nic_audit | Admin-Aktionen und geschützte Wartung, Medienupload, Gutscheine, Rechte, 2FA, Sicherung; nic_audit() aus den entsprechenden Routen | Protokoll; CLI cleanup nach 180 Tagen, Kontoentfernung anonymisiert Referenzen | INSERT, UPDATE |
| nic_statistics_daily | Website-Statistik (nicht persönliche Immobilienstatistik), Statistik-Ereignisse und Admin-Auswertung; statistics-event, statistics, statistics-reset | aggregierte Tageswerte | INSERT, SELECT |
| nic_budget_statistics | Einwilligungsbasierte interne Budgetrechner-Statistik, statistics-event / statistics / statistics-reset | Kalendertag, fünf gerundete/ganzzahlige Werte ohne Nutzerbezug, letzte gültige Kalkulation je 24 Stunden, 90 Tage und Reset | INSERT, SELECT, UPDATE, DELETE |
| nic_budget_statistics_windows | Zeitlich begrenzte Dublettenvermeidung; statistics-event / statistics-reset | Gehashter zufälliger Browser-Zeitfensterschlüssel, Protokollreferenz und Reihenfolge, 24 Stunden; keine Sicherungszeilen | INSERT, SELECT, UPDATE, DELETE |
| nic_media | Admin-Inhalte > Medien für Content-Seiten; media-upload, media, settings; nur veröffentlichte Medien abrufbar | Binärobjekte, Löschung bei Entfernen aus veröffentlichten Einstellungen | DELETE, INSERT, SELECT |
| nic_user_data | Angemeldete Mieterabrechnung, Stammdaten, Kontakte, Objekte, private Einstellungen, Briefe, Kataloge, OCR-Zuordnungen und Löschregister; user-data, settlement-contact-migration, account-export, settlement-mail-address | Eigentümer-ID und Namespace; Revisionen, Löschregister; kein Gast-/Admin-Demo-Arbeitsbestand | DELETE, INSERT, SELECT, UPDATE |
| nic_user_documents | Private Logos, Belege, Abrechnungs-PDFs, Kontakt- und Objektdokumente; user-documents, settlement-pdf-download, account-export | Eigentümer/Art/ID, dokumentbezogene Löschregister | DELETE, INSERT, SELECT, UPDATE |
| nic_totp | Sicherheit & 2FA, Anmeldung, Wiederherstellungscodes; totp-start, totp-status, totp-confirm, verify-code, totp-recovery-renew | verschlüsselte Secrets und Hashes, Wiedereinrichtung | INSERT, SELECT, UPDATE |
| nic_totp_reset_required | Seltene Sicherheitsfunktion: vom Admin freigegebene 2FA-Rücksetzung oder Wiederherstellung; totp-admin-reset, verify-code | bis erfolgreicher Wiedereinrichtung, gerade dann meist leer | DELETE, SELECT |
| nic_employee_defaults | Admin-Mitarbeiterverwaltung, Standardrechte; employee-policy, employee-workspace | Standardrichtlinie, bei Zugriff auf Mitarbeiterfunktionen ausgewertet | SELECT |
| nic_employee_permissions | Individuelle Mitarbeiterrechte; employee-policy, employee-workspace, users und Berechtigungsprüfung | kontoabhängige Überschreibung, rollen-/kontoabhängige Löschung | SELECT |
| nic_coupons | Gutscheine im Admin-/Mitarbeiterbereich und Kundeneinlösung; coupons, coupon-redeem, coupon-quote | Gültigkeit, Freigabe und Einlösestand | INSERT, SELECT, UPDATE |
| nic_product_grants | Freischaltungen in Benutzerverwaltung/Kundenkonto; product-grants, product-access, coupon-redeem, settlement-pdf-download | Berechtigungen, Zeit/Anzahl/Widerruf | INSERT, SELECT, UPDATE |
| nic_product_usage | Einmalige Produktnutzung bei aktiviertem PDF-Kontingent; settlement-pdf-download über nic_fulfill_product_grant | idempotenter Verbrauch, schützt vor doppelter Belastung bei Wiederholung | INSERT, SELECT |
| nic_email_changes | E-Mail-Adresse ändern im Kundenkonto; email-change-status/start/approve/resend/finish | temporäres Änderungsverfahren, Abschluss löscht Nachweis und widerruft alte Sitzungen | DELETE, SELECT, UPDATE |

**Lokaler Nachweis 24.12.2026:** PHP 8.4.29, MariaDB 11.8.9, vollständiger
HTTP-Integrationstest inkl. Backup-Roundtrip und Rechteprüfungen erfolgreich.
Im vorherigen 18-Tabellen-Stand wurden alle Tabellen tatsächlich angesprochen; 16 mit verändernden SQL-
Operationen. Bei beiden Mitarbeiterrichtlinientabellen ist der API-Lese-
und Berechtigungsnachweis erbracht; Richtlinien wurden dafür im Testfixture
vorbereitet, ein erfolgreicher schreibender Admin-POST mit frischem 2FA-Code
wurde nicht getestet. Externe E-Mail-Zustellung und tatsächliche Nutzung auf
STRATO sind nicht durch diesen Lauf belegt.

Client-Einstiegspunkte: `assets/user-access.js` bindet diese Konto-, Admin-,
Sicherheits-, Produkt- und persönlichen Datenrouten an die Oberfläche,
`assets/admin.js` nutzt den Medienupload, das gemeinsame Statistikmodul den
Statistikdienst, `assets/nebenkostenabrechnung.js` die authentifizierte
persönliche Speicherung. Sicherheits- und Protokolltabellen haben keine
eigenständige Nutzermaske; sie sind für die zugehörigen Funktionen erforderlich.
`cleanup.php` ist ein CLI-Werkzeug für den Betrieb; ob und wann es auf STRATO
per Cron läuft, lässt sich aus einem Quellcodeverweis nicht schließen.

Die E-Mail-Änderung wird mit synthetisch vorbereiteter Freigabe und echtem
Code-Abschluss getestet (kein echter externer Mailversand). Die
Statistikzählung und CMS-Medien werden über die tatsächliche API getestet.
Der PDF-Verbrauch wird gezielt mit aktivierter Kontingent-Konfiguration
geprüft; ob die Option auf LIVE aktiv ist, muss separat geprüft werden.

## Rein lesende Inventur des echten Systems

Im autorisierten Betreiberterminal mit **SELECT-only**-Datenbankkonto und nach
Bestätigung der Datenbank zuerst `server/ops/table-inventory.sql` ausführen.
Die Datei liegt außerhalb des veröffentlichten Webverzeichnisses; sie enthält
ausschließlich lesende Abfragen. Das Ergebnis listet tatsächliche Tabellen,
(geschätzte und exakte) Zeilenzahlen, Größen, Spalten, Fremdschlüssel und
aggregierte Anzahlen von Settlement-Zuständen mit alten Feldern. Es zeigt keine
Kontaktdaten, Benutzer-IDs, gespeicherten Werte, Dokumente, Tokens oder
Zugangsdaten. Bei Bedarf optional die auskommentierten, hostabhängigen
Performance-Schema-Zähler lesen. Diese messen nur seit dem letzten Reset bzw.
Serverstart; fehlende Berechtigung oder leere Zähler machen die
Produktivnutzung **unbekannt**, nicht null. Keine Instrumentierung einschalten,
zurücksetzen, oder personenbezogene Abfrageparameter protokollieren.

Die exakten Zeilenzählungen können bei späteren großen Installationen aufwändig
sein und sollten außerhalb hoher Last durchgeführt werden. InnoDB UPDATE_TIME
ist nicht zuverlässig genug, um Tabellen als ungenutzt einzustufen. Tabellen
außerhalb des bekannten Schemas zuerst untersuchen, nicht löschen.

## Gezielt entfernbare Altlasten und Schutz

* Im **aktiven** Entwurf auf Objekt-/Einheitsebene sind nur
  `wealthBasis`, `heating` und `heatingPeriods` sicher als stillgelegte
  Felder klassifiziert. Der Server verhindert Neuanlage/Änderung dieser
  Werte, erlaubt unveränderte historische Werte und deren gezielte Entfernung.
  `heatingMaster`, Zähler und Ablesungen, Finanzierung und Statistik bleiben.
* `unit.tenant` ist die alte zusätzliche Mieterreferenz. Nur leer oder nach
  nachgewiesener identischer Zuordnung des aktuellen Mietverhältnisses
  entbehrlich. Konflikte und alte Referenzen ohne Vertrag separat prüfen;
  niemals blind entfernen.
* Archivierte PDFs, historische Abrechnungs-Snapshots, Originalbelege,
  Importprotokolle, Löschregister/Tombstones, Sicherheitsdaten, globale
  Systemeinstellungen, veröffentlichte Demo und verschlüsselte
  Sicherungen sind nicht Teil einer solchen Feldbereinigung.
* Physische Tabellen oder Spalten werden nicht gelöscht; alle 18 bekannten
  Tabellen haben aktive Fach- oder Sicherheitsfunktionen.

Vor einer direkten Datenbereinigung: vorhandene echte Datenbank inventarisieren,
Eigentümer und Revision bestätigen, verschlüsselte vollständige Sicherung
bytegenau verifizieren und isoliert wiederherstellen, dann Wartungssperre,
ein einziger transaktionaler Eigentümer-/Revisionsabgleich, exakt die
freigegebenen alten Schlüssel aus dem aktiven Entwurf entfernen und Revision
erhöhen. Vor Commit aktive Daten und ID-/Dokumentbeziehungen, archivierte
Abrechnungen, andere Konten, Tombstones und globale Einstellungen bytegenau
vergleichen. Bei jeder Abweichung Rollback; danach erneute Read-only-Inventur
und echte Anmeldung. Kein SQL-DELETE oder DROP aus diesem Audit. Der
vorhandene, gesonderte `settlement-reset.php` ist ein vollständiger
kontobezogener Reset und nicht gleichwertig mit dieser gezielten
Altlastenbereinigung. Niemals parallel anwenden oder ohne den getrennten
Sicherungs-/Restore-Nachweis produktive Daten verändern.
