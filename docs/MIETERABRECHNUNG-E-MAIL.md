# Versand gespeicherter Mieterabrechnungen

## Versandarten

Der zentrale Transport ist die Vorauswahl, sofern administrativ freigegeben.
Der zentrale Versand verwendet immer den persönlichen Absendernamen und die bestätigte Antwortadresse. Der alte Konfigurationsschalter `settlement_mail_personal_reply_ready` ist nicht mehr maßgeblich; kein Rückfall auf unpersönlichen Versand. Der technische SMTP-Absender bleibt unverändert. Die bisher gespeicherte Standardkopie-Einstellung wird als BCC statt CC übernommen (Beschriftung: „BCC Kopie an hinterlegte Standardmail“). Der Standardbetreff lautet Betriebskostenabrechnung + Jahr + Objektbezeichnung; PDF-Dateinamen bleiben unverändert.

„Eigenes E-Mail-Konto verbinden“ ist für angemeldete Konten vorgesehen.
Die Autorisierung beginnt erst nach Auswahl des Anbieters und ausdrücklicher
Zustimmung. Das Konto muss mit einer bestätigten ImmoCheck-Antwortadresse
übereinstimmen. Unter Admin → Nutzereinstellungen → 7. E-Mail-Versand
steuern „Anzeigen“ und „Nur Nutzer“ die Verbindung separat. Ausblenden
sperrt den Verbindungsstart und Rückruf serverseitig. Alte lokale
Versandbestätigungen bleiben im Archiv lesbar. PDF-Download und Druck sind
weiterhin über die bestehenden Abrechnungsfunktionen verfügbar.

Der Abrechnungsversand verwendet den bestehenden zentralen SMTP-Transport mit
verpflichtendem TLS. Die technische Absenderadresse bleibt in der geschützten
SMTP-Konfiguration. Der editierbare Absendername wird aus dem Konto vorgeschlagen. Die Antwortadresse
stammt aus der bestätigten Registrierungsadresse oder einer zusätzlich bestätigten
Antwortadresse. Der sechsstellige Code gilt zehn Minuten, ist an Sitzung und
Adresse gebunden und wird nach erfolgreicher Prüfung gelöscht. Beide Funktionen
verwenden bestehende Tabellen.

Die Sendeschnittstelle erwartet die PDF-ID sowie den Speicherzeitpunkt der
aktuellen Abrechnungsversion. Der Server gleicht die erwartete Konto-ID mit der
authentifizierten Sitzung ab und lädt Archiv und PDF ausschließlich für deren
Eigentümer. Der Abruf der PDF im Browser dient weiterhin der Größenanzeige.
Der SMTP-Transport kann separate PDF-Anhänge sowie CC und BCC beim internen
Funktionsaufruf verarbeiten. BCC erscheint ausschließlich im SMTP-Umschlag.

Der Dialog bietet Empfänger, CC, BCC, Archivkopie, Betreff und Nachricht. Unter
„Antwortadresse ändern“ kann eine Test-E-Mail an die serverseitig bestätigte
eigene Adresse ausgelöst werden. Empfänger und Nachricht werden serverseitig
bestimmt. Die Test-E-Mail enthält keine Abrechnung und keine Anhänge.
Testversand ist pro Konto, Zieladresse und IP begrenzt und ändert keinen
Abrechnungsstatus.
Die bestehenden zusammengeführten PDF-Dateien enthalten die beim Speichern
zugeordneten Anlagen. Das Versandprotokoll nutzt einen geschützten Namespace
in der vorhandenen Nutzerdatentabelle. Es bindet Versandversuche an die
PDF-Version einschließlich Prüfsumme. Gleichzeitige Versuche pro Konto,
Wiederholungen derselben Vorgangskennung und erneuter Versand nach unklarem
SMTP-Ergebnis werden serverseitig gesperrt. Die Anzeige des Protokolls und
die Auflösung unklarer Vorgänge im Dialog fehlen.

Unter „7. E-Mail-Versand“ begrenzen Administratoren den zentralen Versand
pro Nutzer und Tag, die Zahl der Empfänger und die Gesamtgröße der E-Mail.
CC und BCC können gesperrt werden. Diese Grenzen gelten serverseitig. Der
bisherige Stunden-Grenzwert gilt zusätzlich. Die Standardwerte sind
Anwendungsgrenzen. Die Kapazität des STRATO-Pakets wurde noch nicht bestätigt.

## Abnahme vor Veröffentlichung

- Frontend und Backend verwenden einen geänderten Anfragevertrag. Beide gehören
  in dieselbe geschützte Vorschau und müssen vor der Live-Umschaltung zusammen
  geprüft werden. Der bisherige Browser sendet die PDF im Request.
- Synthetische MariaDB-Tests ergänzen die SMTP-Nachrichtentests um Anmeldung,
  CSRF, Kontoabgleich und die Verknüpfung von PDF und Archiv. Für einen
  Ende-zu-Ende-Versand einen genehmigten Testempfänger verwenden.
- STRATO unterscheidet Versandlimits für Paket und Postfach. Das tatsächliche
  Paketlimit und eventuelle Providerquoten vor der Konfiguration anhand des
  Hostingvertrags prüfen.
- Auswahl und separate Übertragung der Zusatzanlagen, persönliche Einstellungen,
  getrennte Versandarten und administrative Freigaben gehören
  zur weiteren Umsetzung. Für Gmail und Microsoft
  sind OAuth-Anwendungsregistrierungen und Versandberechtigungen nötig.


## Registrierung bei Google und Microsoft

Die Release-Vorschau im bestehenden STRATO-Publisher ist an ein Release und
einen Vorschau-Schlüssel gebunden. Der Workflow für STRATO-Testversionen
verweist auf das reguläre API. Für OAuth-Ende-zu-Ende-Tests ist eine feste,
geschützte HTTPS-Testadresse mit eigenem Backend zu bestätigen. Rückrufpfad für beide Provider, nach erfolgreicher Prüfung des
Apache-PATH_INFO auf der jeweiligen Umgebung einzutragen:

| Anbieter | Pfad relativ zur Testdomain | Berechtigung |
| --- | --- | --- |
| Google Cloud, OAuth-Client für Webanwendung | /api/index.php/mail-oauth-return | Gmail API gmail.send |
| Microsoft Entra, Web-App für persönliche und Geschäftskonten | /api/index.php/mail-oauth-return | Microsoft Graph Mail.Send, delegiert |

Client-ID und Client Secret stammen aus dem jeweiligen Betreiberkonto. Secrets
werden über die geschützte Backend-Konfiguration bereitgestellt. Test- und
Produktionsregistrierungen getrennt führen. OAuth-Verbindungsstart, Rückruf, Kontogleichheit und verschlüsselte Speicherung
der Verbindung sind im Entwicklungsstand implementiert. Die geschützte
PHP-Konfiguration benötigt `settlement_mail_oauth.credential_key` als
32 Byte in Hex und je Anbieter `client_id`, `client_secret`, `redirect_uri`.
Google verwendet bei der Anmeldung openid/email und Gmail-Versand. Microsoft
verwendet `User.Read` für das eigene Profil und `Mail.Send` für den späteren
Versand. Posteingangsrechte werden nicht beantragt.

OAuth-Verbindungen sind in JSON-Sicherungen ausgenommen und müssen nach
Wiederherstellung neu autorisiert werden. Die lokale Trennung löscht den
gespeicherten Grant. Der Versandcode verwendet Gmail API oder Microsoft Graph.
Setze `settlement_mail_oauth.<anbieter>.delivery_ready` erst nach der
Anbieterabnahme mit einem freigegebenen Testkonto auf `true`. Bis dahin bleibt
die Versandart auf „Prüfen“. Für die Abnahme kann je Anbieter bei
`delivery_ready: false` ein `test_account` mit einem `test_recipient`
hinterlegt werden. Nur das bestätigte und verbundene Testkonto erhält damit
Zugriff auf den Versand. Der Server akzeptiert ausschließlich den festgelegten
Empfänger ohne CC, BCC oder Selbstkopie. Verwende eine Abrechnung mit
synthetischen Daten. Bei einem unbekannten Provider-Ergebnis sperrt
das Versandprotokoll Wiederholungen für dieselbe Abrechnung. Ein automatischer
Widerruf beim Anbieter ist weiterhin offen.

Der vorhandene STRATO-Webspace und die bestehende Domain sind die Grundlage.
Eine feste, geschützte Route auf derselben Domain kann vorgesehen werden, sofern
sie ein isoliertes Testbackend und synthetische Konten verwendet. Die aktuelle
Release-Vorschau stellt diese Trennung für OAuth noch nicht bereit. Eine neue
Domain oder ein zusätzlicher Hostingvertrag wird dafür nicht vorausgesetzt.

## Lokaler Abnahmestand

Die Integrationssuite lief mit PHP 8.4 und einer isolierten MariaDB 11.8.9.
Sie prüfte die Verifizierung mit synthetischen Konten, einschließlich
Fremdzugriff, abgelaufenem und falschem Code, einmaliger Verwendung und
Rückwechsel zur Registrierungsadresse. Zusätzlich bestanden Kontolöschung
und verschlüsselte Sicherung/Wiederherstellung. Dabei wurde ausschließlich
die lokale Testdatenbank verwendet. Der echte SMTP-Codeversand und der
geschützte STRATO-Test bleiben eigene Abnahmeschritte.

Der SMTP-Transport wurde zusätzlich gegen ein lokales TLS-Testpostfach mit
synthetischen Adressen geprüft. Ein hoher Loopback-Port ersetzte Port 465
ausschließlich in einer temporären Kopie, da der lokale Testprozess keine
privilegierten Ports binden kann. Zertifikatsprüfung, SMTP-Anmeldung,
Empfänger, Reply-To, DATA-Annahme und die Nachricht ohne Anhang wurden
bestätigt. Der bestehende STRATO-Staging-Workflow lädt ausschließlich
Frontend-Dateien. Der vollständige Backend-Workflow ist an main und die
Produktionsumgebung gebunden. Diese Workflows bieten derzeit keinen
geschützten Backend-Testpfad für den echten Versand.


## Verbindlicher Folgeauftrag: einheitlicher E-Mail-Versand (06.12.2026)

Die freigegebene Zielarchitektur hat genau zwei Versandarten: zentral über
ImmoCheck/STRATO (Standard) und eigenes verifiziertes E-Mail-Konto
(geplanter optional monetarisierbarer Zugang). Kein lokales E-Mail-Programm,
kein mailto- oder Share-API-Fallback für Abrechnungen. Normale Kontaktlinks,
PDF-Download, Druck, historische Versandbestätigungen und fachfremde Funktionen
bleiben unberührt. Die geprüfte aktive Abrechnungsmaske und nic_mail_access
kennen bereits nur central/account. Vor Abschluss weitere aktive Quellen,
Build-Patches, Admin und Tests auf überholte Versandpfade prüfen; nur belegbar
ungenutzten Code entfernen. Keine pauschale Löschung historischer Daten.

### Eigene Konten

Eigene E-Mail-Konten verwenden die freigegebenen OAuth-Anbieter Google und Microsoft. Die Anmeldedaten werden beim jeweiligen Anbieter eingegeben.

## Kontrollierter Testbetrieb auf bestehender STRATO-Datenbank

Betreiberentscheidung: bestehende Datenbank, ausschließlich synthetische Testkonten und Abrechnungen. Dies ist ein Produktionsbackend-Pilot, keine isolierte Testumgebung. Die neue serverseitige Policy `settlement_mail_account_mode` ist standardmäßig `pilot`, auch wenn der Eintrag in einer älteren config.php fehlt. `settlement_mail_pilot_owners` enthält ausschließlich explizit genehmigte interne Testnutzer-IDs. Ein Anbieter muss zusätzlich die bestätigte Test-Absenderadresse und einen festen `test_recipient` enthalten. Selbst `delivery_ready=true` hebt im Pilotmodus die Empfängerbeschränkung nicht auf. Die Policy gilt bei Anbieteranzeige, Verbindungsstart, OAuth-Rückruf und Abrechnungsversand. CC/BCC bleiben im Testversand ausgeschlossen. Erst nach dokumentierter Abnahme bewusst auf `released` umstellen und Anbieter einzeln freigeben. Der zentrale Versand bleibt unverändert. Keine tatsächlichen Kundendaten in Pilotkonten verwenden.

Vor Backend-Auslieferung: aktuelle Datenbanksicherung erstellen und Wiederherstellbarkeit bestätigen; vorhandenen Backend-Workflow auf main ausschließlich mit erfolgreicher identischer develop-Vorschau und bestätigter Sicherung starten. Private config.php bleibt unangetastet. Anschließend Frontend-Release gemäß STRATO-Deployment-Regeln, Anmelde-/Speicherprüfung, dann kontrollierte Anbieterregistrierung und geschützte Konfiguration. Noch keine Testnutzer oder Provider-Secrets provisioniert. Kein LIVE-Versandtest durchgeführt.

### Abrechnungs-E-Mail: Footer und Darstellung
Nur Abrechnungsversand (zentraler SMTP sowie Google/Microsoft OAuth) erhält einen HTML- und Klartext-Footer „Diese Abrechnung wurde mit ImmoCheck.de erstellt.“ mit Link auf https://www.neustart-immocheck.de/. Das vorhandene quadratische Haus-Icon wird als eingebettetes PNG (24 × 24 CSS-Pixel, CID, kein externer Bildabruf) angezeigt. Der Nachrichtentext wird HTML-sicher kodiert; 32 px Abstand nach dem Gruß, dezente Trennlinie und Fußzeile. PDF bleibt normaler MIME-Anhang; dessen Platzierung bestimmt das empfangende E-Mail-Programm. Keine Rollenbezeichnung hinzufügen. Anmelde-, Sicherheits- und Verifizierungsmails bleiben unverändert. Größenprüfung berücksichtigt die zusätzliche MIME-Hülle.

Die Einstellung „BCC Kopie an hinterlegte Standardmail“ bleibt die einzige automatische Kopie-Funktion im zentralen Versand. Bei aktivierter Einstellung wird die bestätigte Antwortadresse im BCC-Feld vorbelegt und kann für die einzelne Nachricht bearbeitet oder entfernt werden. Bei deaktivierter Einstellung ist BCC zunächst leer. Die zusätzliche Checkbox „Kopie an mich selbst senden“ entfällt; manuelle CC-/BCC-Empfänger bleiben möglich. Der API-Parameter copyToSelf bleibt ausschließlich zur Kompatibilität mit älteren Clients unterstützt.


### Freigabe des E-Mail-Footers auf STRATO

Der Footer wird serverseitig in `app.php` und `smtp.php` aufgebaut. Ein Website-Release oder ein Backend-Lauf im Modus `inspect` installiert diese PHP-Dateien nicht. Der vollständige Backend-Workflow benötigt einen erfolgreichen Preview-Lauf mit identischem Quellbaum und eine geprüfte aktuelle Datenbanksicherung. Erst nach Freigabe und tatsächlicher Backend-Aktivierung einen kontrollierten Testversand an ein eigenes Testpostfach durchführen. HTML, Klartext, eingebettetes Logo und PDF prüfen. Keine echten Mieteradressen für automatisierte Tests verwenden.
