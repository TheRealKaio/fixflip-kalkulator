# Nutzerverwaltung – V8.352

Die produktive Anbindung ist aktiviert. Die Servereinrichtung wurde abgeschlossen, das Installationsformular gelöscht und `health` mit `ok: true, ready: true` bestätigt. Der erste echte E-Mail-Code und die Admin-Anmeldung sind noch zu prüfen.

## Kostenlose Zertifikatsvariante

Die Zieladresse lautet `https://neustart-immocheck.de/api/index.php`; die Hauptdomain ohne www wird dafür auf STRATO ausgeliefert. Die www-Seite bleibt bei GitHub Pages. Der neue öffentliche Ordner `immocheck-web` leitet alle Nicht-API-Pfade auf www weiter. Privater Code liegt außerhalb dieses Verzeichnisses. DNS, Zertifikat und Dateiinstallation wurden umgestellt; der Betreiber hat die erfolgreiche Einrichtung bestätigt. Die vorhandene `config.php` mit Zugangsdaten bleibt erhalten; lediglich öffentliche Adresswerte werden angepasst. Details und Rückweg: `server/MIGRATION_OHNE_WILDCARD.md`.

## Umfang

- `assets/user-access.js`: Anmeldung/Registrierung mit E-Mail-Code, Benutzerkonto, Zugangskontrolle der App, Benutzerverwaltung für Admins.
- `assets/backend-config.json`: produktiv `enabled: true` nach bestätigter Servereinrichtung.
- `server/webspace/immocheck-web/api/`: öffentlicher PHP-Einstieg und einmaliges Installationsformular.
- `server/webspace/immocheck-private/`: geschützter Programmcode, Datenbankschema, SMTP-Client und Konfigurationsvorlage ohne Zugangsdaten.
- Admin-Reiter Nutzereinstellungen vor Statistik mit drei unabhängigen öffentlichen Zugangsregeln: `calculators`, `pdfDownload`, `pdfShare`. Alle starten mit `true`.
- Bestehender lokaler Modus bleibt erhalten. Im aktivierten zentralen Modus lädt die App Datenbank-Einstellungen statt lokaler Entwürfe; Admin-Speichern veröffentlicht Änderungen über die authentifizierte API mit Versionsprüfung.
- Globale Daten werden auf öffentlichen Seiten bei sichtbarer Seite alle 30 Sekunden nachgeladen. PDF-Aktionen prüfen die aktuellen Zugangsregeln; ein Teilen-Fallback benötigt Download-Berechtigung.
- Nur normale Benutzer können sich öffentlich registrieren. Der erste Admin wird einmalig mit einem geheimen Einrichtungsschlüssel aus der privaten Serverkonfiguration angelegt und muss seine E-Mail bestätigen.
- Admins können Konten sperren, freigeben und löschen. Sperren entfernen Sitzungen und offene Codes, Zugriffsprüfungen lesen den aktuellen Kontostatus. Das eigene Konto und der letzte aktive Admin sind geschützt.
- Admins können alle Nutzerkonten getrennt von der Website-Konfiguration als CSV sichern. Der Export enthält Vorname, Nachname und E-Mail, schließt auch unbestätigte/gesperrte Konten ein und wird über die authentifizierte, paginierte Nutzer-API geladen.
- Anmeldecodes: acht Stellen, zehn Minuten Gültigkeit, maximal fünf Fehlversuche, einmalige Verwendung, HMAC-gehasht gespeichert und begrenzte Anforderungs-/Verifikationsraten.
- Sitzungen: sichere HttpOnly-Cookies, SameSite=Lax, 14 Tage maximale Laufzeit; CSRF-Schutz und genaue CORS-Freigaben.

## Grenzen und offener Betriebsschritt

Die Einrichtung auf STRATO einschließlich Tabellen und erstem Admin-Konto ist laut Betreiber abgeschlossen. Der SMTP-Versand und die vollständige Anmeldung müssen mit der tatsächlichen Serverkonfiguration noch geprüft werden. Die lokale PHP-Prüfung der Sitzungsregeln nutzt eine SQLite-Testdatenbank und ersetzt keinen MariaDB-Integrationstest.

Die App bleibt eine Browser-Anwendung. Die Registrierungspflicht schützt ihre Bedienoberfläche und serverseitige Einstellungen/Kontodaten; öffentlich ausgelieferter Rechnercode lässt sich nicht vor eigenständiger Ausführung schützen. Für eine streng geschützte PDF- oder Berechnungsleistung müsste die Erzeugung auf den Server verlagert werden.

PDF-Versenden bezeichnet die bestehende Geräte-Teilen-Funktion, keinen automatischen Versand von PDF-Anhängen. Persönliche Kalkulationen werden weiterhin nicht zentral gespeichert. Statistik bleibt im bestehenden, zustimmungsabhängigen Modell; es wird keine zentrale Statistikdatenbank behauptet.

Die vollständige Anleitung und die noch durchzuführende Abnahme stehen in `server/INSTALLATION.md`. Serverpasswörter und persönliche Admin-Stammdaten gehören nur in `config.php` auf STRATO und werden nicht mitgeliefert oder auf GitHub veröffentlicht.


## Verbindlicher Zielstandard für sämtliche Nutzerdaten (02.12.2026)

Maßgeblich ist der globale Standard in [AGENTS.md](../AGENTS.md), Abschnitt „Nutzerdaten, Speicherung und Kontolöschung“. Er gilt auch für neue Felder und Funktionen. Gäste speichern fachliche Daten ausschließlich im Browser; registrierte und angemeldete Nutzer speichern diese vollständig nutzerbezogen in der Datenbank bzw. im geschützten, referenzierten Dateispeicher. Kontolöschung umfasst sämtliche zugehörigen Datensätze und Dateien. Die Zugangsregeln sind unabhängig vom Speicherort. Für jede Erweiterung sind Tests zur Speicherung, Wiederherstellung, Nutzerisolation und vollständigen Löschung erforderlich.

**Umsetzungsstatus:** Dieser Zielstandard ist verbindlich, aber die vollständige technische Migration der bestehenden Module (einschließlich Kalkulationen und Nebenkostenabrechnung) und die Abnahme sind noch offen. Frühere Beschreibungen des Ist-Zustands in diesem Dokument sind keine Ausnahmen vom neuen Zielstandard.

### Zwischenstand: persönliche Nebenkosten-Daten

Der Arbeitsstand, Stammdaten, Archivmetadaten, Kostenarten, Vorlagen und Importzuordnungen verwenden für angemeldete Nutzer den revisionsgeschützten Server-Namespace `settlement-state`. Gastdaten bleiben unverändert lokal; keine automatische Übernahme. Bis zur separaten privaten Dokumenten-API sind Logo-/Anlagen-/PDF-Schreibvorgänge für angemeldete Nutzer bewusst gesperrt; ihre Gastdokumente werden nicht gelesen. Eine vollständige produktive Freigabe setzt Dokumentenspeicherung, Übernahme-/Exportdialog, Ende-zu-Ende-Tests und STRATO-Bereitstellung voraus.

### Private Dokumente – Entwicklungsstand

Für angemeldete Konten nutzt die Abrechnung einen getrennten Datenbank-Dokumentenspeicher mit Konto- und CSRF-Prüfung, atomaren Schreibvorgängen und kaskadierender Kontolöschung. Gäste behalten IndexedDB. Einzeldateien maximal 12 MB, JSON-Anfrage maximal 24 MB (einschließlich Base64). STRATO-PHP- und MySQL-Limits sowie echter Upload/Download sind vor Live-Freigabe zu prüfen.

### Freiwillige Gastdatenübernahme

Bei einem leeren angemeldeten Abrechnungskonto wird eine einmalige Übernahme lokaler Abrechnungsdaten angeboten. Zustimmung ist erforderlich. Der Server übernimmt Textdaten und Dokumente in einer einzigen Datenbanktransaktion und lehnt die Übernahme ab, sobald persönliche Daten oder Dokumente vorhanden sind. Sitzungslokale Originale werden nur nach bestätigter Speicherung und Rückleseprüfung bereinigt, sofern die Dateisitzung nicht in einer weiteren Ansicht geöffnet ist. Maximal 23 MB Gesamtanfrage, 3,9 MB Textdaten und 100 Dokumente; größere Bestände verbleiben lokal. Bestehende Konten zeigen keine separaten Gastübernahmen an; für unterstützte Formate bleibt der reguläre Dateiimport verfügbar.

### TOTP – erster Entwicklungsstand

Optionale Einrichtung über Sicherheit & 2FA, manueller Base32-Schlüssel, RFC 6238 SHA-1/6 Stellen/30 Sekunden, verschlüsselte Secrets, einmalige gehashte Wiederherstellungscodes und zweiter Faktor vor Erstellung einer Sitzung. QR-Code, verpflichtende Richtlinien, administrativer Reset, erneute starke Authentifizierung bei sicherheitskritischen Änderungen und Wiederherstellung ohne Codes sind noch nicht umgesetzt. Keine Live-Freigabe vor diesen Prüfungen.

### Administrativer Wiederherstellungsstand

Für normale Nutzerkonten kann ein Administrator mit eigener aktiver 2FA nach ausdrücklich bestätigter unabhängiger Identitätsprüfung einen Reset ausführen. Dabei werden TOTP-Schlüssel, Wiederherstellungscodes, Sitzungen, Anmelde- und E-Mail-Änderungsvorgänge widerrufen, nicht die Kontodaten. Eine Sicherheitsmail wird vor dem Reset versendet. Admin-Konten sind von diesem Reset ausgeschlossen. E-Mail-Änderung und eigene Kontolöschung verlangen bei aktiver 2FA einen frischen Authenticator-Code. Ein technisch erzwungener Wiedereinrichtungsprozess sowie Wiederherstellung von Admin-Konten stehen noch aus; Pflicht-2FA bleibt gesperrt.

### Erzwungene Neueinrichtung nach administrativem Reset

Der Reset setzt ein kontobezogenes Wiedereinrichtungsmerkmal. Nach korrektem E-Mail-Code ist ausschließlich die neue Authenticator-Einrichtung im zeitlich begrenzten Anmeldevorgang möglich, ohne Kundensitzung. Nach erfolgreicher Bestätigung werden neue Wiederherstellungscodes erstellt, der Marker entfernt und erst dann eine normale Sitzung erstellt. Pflicht-2FA für alle Konten und QR-Code bleiben separat offen. Die neue Regel betrifft Resets nach dieser Änderung; ältere Resets benötigen Prüfung.

### Authenticator-QR-Code

Der QR-Code wird ausschließlich im Browser aus dem TOTP-Einrichtungsschlüssel erzeugt. Das lokal ausgelieferte MIT-lizenzierte QR-Encoding-Modul basiert auf QRCode.js (David Shim/Kazuhiko Arase); nur der Encoder wurde übernommen, ohne externen QR-Dienst. Ein SVG mit vier Modulen Weißrand wird in der Einrichtung angezeigt. Manuelle Eingabe bleibt möglich. Echter Scan mit Authenticator-App ist vor Live-Freigabe zu prüfen.

### Administrator-Notfallwiederherstellung

`recover-admin.php` ist ausschließlich im privaten Serververzeichnis und unter interaktiver PHP-CLI ausführbar. Nach unabhängiger Identitätsprüfung, expliziter Bestätigung und Sicherheitsmail widerruft es bestehende Sicherheitsmerkmale und erzwingt die erneute Einrichtung beim nächsten E-Mail-Code-Login. Es gibt keinen HTTP-Endpunkt und keinen direkten Login über das Werkzeug. Kontodaten bleiben erhalten. Verfügbarkeit der interaktiven CLI auf STRATO und realer Wiederherstellungstest sind vor Pflicht-2FA zu bestätigen.

### Verpflichtende 2FA (vorbereitet, nicht aktiviert)

Die Richtlinie `required` ist getrennt für Administratoren und Nutzer implementiert. Die produktive Auswahl setzt `totp_required_ready=true` in der privaten Serverkonfiguration voraus; Standard ist false. Vor Freigabe tatsächliche STRATO-CLI, SMTP und Wiederherstellung mit Testadministrator prüfen. Bei Aktivierung werden vorhandene Sitzungen der betroffenen Rolle widerrufen. Neue Anmeldungen ohne eingerichteten Faktor müssen vor Erteilung einer Sitzung die Authenticator-Einrichtung abschließen. Administratoren müssen vor Aktivierung der Admin-Pflicht selbst 2FA eingerichtet haben. Eine parallele Anmeldung während eines Richtlinienwechsels und die PHP/MariaDB-Integration sind gesondert zu prüfen.

### Kundenmenü: Wiederherstellung und Sitzungen

Eigener Menüpunkt Wiederherstellungscodes mit Restbestand und Neuausstellung nach frischem unbenutztem Authenticator-Code. Alte Codes werden atomar ersetzt, neue Codes einmalig angezeigt. Einzelne fremde Sitzungen des eigenen Kontos können per abgeleiteter Kennung beendet werden; aktuelle Sitzung ist geschützt. Kundenkonto löschen ist direkt im Menü mit Sicherheitsbestätigung erreichbar. Persönliche Einstellungen und vollständiger Datenexport folgen separat.

### Persönliche Einstellungen und Datenexport

Kontobezogene Einstellungen werden im Namespace account-preferences revisionsgeschützt gespeichert (Nachfrage vor Export und vollständiger Name im Kundenmenü). Persönlicher Export nutzt eine zehn Minuten gültige, an Konto und Sitzung gebundene Freigabe, bei aktiver 2FA mit frischem Authenticator-Code. Profil, alle persönlichen Daten-Namespaces und Dokumente werden als JSON mit Base64-Dateien exportiert, ohne Anmeldetoken, TOTP-Geheimnisse oder fremde Konten. Export unabhängig von Modul-Sichtbarkeit; bestehende Datensätze werden revisions-/zeitstempelgeprüft, kein transaktionaler Gesamtsnapshot. Browserlimit 75 MB binäre Dokumente; größere Bestände benötigen Betreiberexport. Gastdaten und reine Browserdaten sind nicht enthalten. Echte STRATO-Prüfung steht aus.

### Codebereinigung: Konto- und Speicherfunktionen

Identische Laufzeitmigrationen für nic_user_data und nic_user_documents wurden zentralisiert. Die Generierung von Wiederherstellungscodes bei Einrichtung, erzwungener Neueinrichtung und Erneuerung nutzt eine gemeinsame Funktion (zehn eindeutige Codes, kontogebundene Hashes). Alle drei Download-Wege verwenden dieselbe lokale Downloadfunktion. Schnittstellen und Speicherformate bleiben unverändert. Eine vollständige Bereinigung aller historischen Kalkulator- und OCR-Funktionen ist damit nicht behauptet.

### Sicherheitsprüfung: Kontentrennung und Zugangsregeln

Schreibende persönliche Daten- und Dokumentenoperationen bestätigen nach Kontosperre per Zeilensperre erneut die Sitzung. Abrechnungsteilfunktionen berücksichtigen die übergeordnete Abrechnungsregel serverseitig. PDF-Dokumentzugriffe und Gastdatenübernahme erhalten zusätzliche Zugangsprüfungen. Nicht erlaubte Bildschirmbereiche werden ausgeblendet. Lokaler Gastdatenspeicher darf nicht als Fallback für eingeloggte Nutzer dienen. Login sperrt zuerst die zentrale Richtlinie, dann Konto und Challenge, um parallele Regeländerungen zu serialisieren. Neue 2FA-Einrichtung widerruft offene E-Mail-Änderungen. Vollständige MariaDB-/STRATO-, parallele Sitzungs- und Browserwechseltests bleiben ausstehend; der gemeinsame Zustands-Namespace ist nicht nach jeder einzelnen fachlichen Position serverseitig partitioniert.

### MariaDB-Integrationsprüfung vor STRATO

Der develop-Workflow enthält einen isolierten MariaDB-11.8-Test mit realer PHP-API, künstlichen Konten und ohne Produktionsgeheimnisse. Die Vorschau wird erst bei erfolgreichem Build und erfolgreichem Integrationstest veröffentlicht. Geprüft werden Kontentrennung, Konfliktschutz, Dokumente, Exportfreigabe, Reset-Transition und erzwungene Neueinrichtung sowie Löschkaskaden. Die Wiederherstellungsprüfung ruft die gemeinsame Reset-Funktion auf, nicht die interaktive Betreiber-CLI; SMTP, echte STRATO-Konfiguration und eine unabhängige STRATO-Testdatenbank müssen separat geprüft werden. Der vorhandene STRATO-Staging-Workflow ist ausschließlich für main und statische Releases vorgesehen; keine Übertragung auf die produktive API ohne Freigabe. Für eine echte STRATO-Testumgebung sind eine getrennte Datenbank, ein eigener API-Ursprung, eigene Konfiguration und ein geschützter Test-Webroot erforderlich.

## Aktuelle Präzisierung des Speicherumfangs (02.12.2026)

Maßgeblich sind AGENTS.md und docs/DATENSICHERUNG.md: Rechnerdaten und Rechnerberichte bleiben auch bei Anmeldung ohne dauerhafte Serverablage; Berichte werden zum Download/Teilen erzeugt. Dauerhafte persönliche Speicherung betrifft registrierte Konten und die Mieterabrechnung bei aktiver Anmeldung. Priorität hat die vollständige Admin-Datensicherung mit JSON-Export und kontrolliertem Import. Frühere allgemeinere Aussagen zur dauerhaften Speicherung aller Rechnereingaben sind entsprechend eingeschränkt. Weitere Funktionen nach Entscheidung über Bezahlung und Vermarktung.

### Mitarbeiterrechte

Unter „Rollen & Rechte“ kann ein Administrator Standardrechte und abweichende
Entscheidungen für Mitarbeiterkonten speichern. Änderungen erfordern einen
frischen Authenticator-Code. Die API delegiert das Einsehen, die
Namensbearbeitung und das Sperren oder Entsperren regulärer Benutzerkonten.
Rollenwechsel, Löschung und Systemfunktionen bleiben Administratoren vorbehalten.
Eine ausdrückliche Verweigerung überschreibt die Standardfreigabe.

Bei einem bestehenden Backend zuerst die Migration
`20261215-user-roles.sql` und anschließend
`20261215-employee-permissions.sql` ausführen. Neue Installationen und der
MariaDB-Test verwenden das vollständige Schema. Ältere Systemsicherungen
erhalten bei der Migration leere Tabellen für Mitarbeiterfreigaben.

### Mitarbeiteransicht, Freischaltungen und Gutscheine

Mitarbeiter öffnen die Benutzerverwaltung über das Kontomenü. Die Ansicht
fragt die effektiven Rechte ab und verwendet die freigegebenen
Benutzeraktionen. Administratoren pflegen Freischaltungen und Gutscheine
in der zentralen Benutzerverwaltung. Leistungsgutscheine erzeugen bei
Einlösung eine kontobezogene Freischaltung. Einlösung und globales
Einlösungskontingent werden gemeinsam als Transaktion geschrieben.
Gutscheinrabatte sind Stammdaten für den späteren Bezahlvorgang.
Die bestehenden Abrechnungs- und Berichtsfunktionen verbrauchen
keine Kontingente. Eine Freischaltung ändert deshalb derzeit nicht
das Verhalten dieser Funktionen.

Für ein bestehendes Backend die Migration `20261216-product-access.sql`
nach den Mitarbeiterrechten anwenden. Alte Sicherungen werden mit
leeren Gutschein- und Freischaltungstabellen ergänzt.

### Wirtschaftliche Mitarbeitergrenzwerte

Administratoren können die Vergabe von Freischaltungen und das Erstellen
von Gutscheinentwürfen getrennt delegieren. Eine unbefristete Freischaltung
erfordert ein zusätzliches Recht. Delegierte Freischaltungen sind für reguläre
Benutzerkonten verfügbar. Die API prüft Zugangsdauer, Abrechnungskontingent,
Rabatt und maximale Einlösungen bei der Erstellung. Fehlende Grenzwerte
sperren die jeweilige Aktion. Bei Abrechnungen zählt das noch verfügbare,
aktive Kontingent des Kundenkontos mit. Für Mitarbeiter-Leistungsgutscheine
wird diese Grenze auch bei Einlösung geprüft. Administratoren aktivieren
die Gutscheinentwürfe.

Auf bestehenden Datenbanken nach den Produkttabellen
`20261216-coupon-settlement-limit.sql` anwenden. Alte Gutscheine und
Sicherungen erhalten für die neue optionale Grenze den Wert NULL.

### Kontingentverbrauch und Rabattberechnung

`nic_fulfill_product_grant` ist für serverseitige Leistungserbringung
vorgesehen. Ergebnis und Kontingentverbrauch werden in derselben
Transaktion gespeichert. Dieselbe Auslieferungs-ID kann erneut verarbeitet
werden, ohne eine Einheit zusätzlich zu verbrauchen. Die bestehende
Browser-PDF-Erzeugung ruft diese Funktion noch nicht auf.

`nic_checkout_coupon_quote` berechnet den Rabatt für einen serverseitig
ermittelten Produktpreis in Cent. Ein Angebot verändert das
Einlösungskontingent nicht. Ein späterer Checkout muss beim verbindlichen
Abschluss die Gültigkeit erneut prüfen und die Einlösung transaktional
verbuchen.

Auf bestehenden Datenbanken nach den bisherigen Produktmigrationen
`20261216-product-usage.sql` anwenden. Die Erfolgshistorie beginnt leer.

### Bestehende MariaDB aktualisieren

Nach verifizierter Datenbanksicherung das Migrationsskript und das
Verzeichnis `migrations/` zusammen mit dem passenden `app.php` in einem
privaten Arbeitsverzeichnis mit der geschützten Zielkonfiguration verwenden.
`php migrate-admin.php --apply DATENBANKNAME` führt die Skripte in der
vorgesehenen Reihenfolge aus. `php migrate-admin.php --check DATENBANKNAME`
prüft das Ergebnis. Die Migration kann nach einem Abbruch nach Behebung der
Ursache wiederholt werden. MariaDB schreibt DDL-Schritte einzeln fest.
Der Strato-SFTP-Workflow führt das Migrationsskript nicht automatisch aus.

### Vorbereitung für den Kaufstart

Kauf und Rabatt im Kundenkonto sowie die Aktivierung von Rabattentwürfen
sind in der aktuellen Oberfläche deaktiviert. Leistungsgutscheine bleiben
wie bisher verfügbar. Der Rabatt-Abfrageendpunkt liest Preise ausschließlich
aus der privaten Konfiguration und ist hinter `checkout_enabled` gesperrt.
Vollrabatte können nach späterer Freigabe serverseitig eingelöst werden.
Für einen positiven Restbetrag fehlt weiterhin die Zahlungsintegration.

Der archivierte Abrechnungsdownload kann unmittelbar vor der Ausgabe das
Kontingent über die API prüfen. Erst ein gespeichertes PDF im eigenen Archiv
ist berechtigt. Erneute Downloads desselben Abrechnungszeitraums für dieselbe
Einheit belasten das Kontingent einmal. Bis zur Freigabe bleibt
`pdf_quota_enabled` im Backend sowie `pdfQuotaEnabled` im Frontend aus.
Vor dem Einschalten müssen die weiteren Exportwege und die lokal erzeugten
Rechnerberichte in den bezahlten Ablauf eingebunden werden.
