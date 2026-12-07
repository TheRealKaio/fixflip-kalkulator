# Versand gespeicherter Mieterabrechnungen

## Versandarten

Der zentrale Transport ist die Vorauswahl, sofern administrativ freigegeben.
Bei fehlender Freigabe der persönlichen Antwortadresse nutzt er den technischen
Absender einschließlich des in der geschützten SMTP-Konfiguration hinterlegten
Absendernamens. Der Dialog kennzeichnet persönliche Antwortadresse und
Testversand mit „Prüfen“. Nach erfolgreicher STRATO-Abnahme kann der Betreiber
die persönliche Antwortadresse separat per
`settlement_mail_personal_reply_ready` aktivieren. Der zentrale Transport
selbst ist von dieser Freigabe unabhängig. Die Annahme der Basiskonfiguration
für eine Abrechnungs-E-Mail über das freigegebene Testpostfach muss auf STRATO
noch bestätigt werden.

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
  sind OAuth-Anwendungsregistrierungen und Versandberechtigungen nötig. Für
  weitere Anbieter sind im Betrieb zugelassene SMTP-Ziele und ein Schlüssel
  für verschlüsselte Zugangsdaten erforderlich.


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

### Noch umzusetzen: SMTP für eigene Konten

- Google/Gmail und Microsoft/Outlook weiterhin über vorhandenes OAuth.
  GMX, WEB.DE, freenet, iCloud, Telekom/T-Online, Yahoo, STRATO, IONOS und
  sonstige zugelassene SMTP-Anbieter unter demselben Konto-Menü integrieren.
  Pro Anbieter aktuelle offizielle Server-/Authentifizierungsvorgaben prüfen
  (App-Passwort bevorzugen, OAuth falls vom Anbieter zwingend verlangt).
- Bestehenden TLS-SMTP-Transport und MIME-/PDF-Logik wiederverwenden.
  Anbieterprofile zentral definieren; Host/Port/Verfahren nicht aus einem
  unkontrollierten Client-Request übernehmen. Individuelle Server nur mit
  Betreiberfreigabe und verifizierten öffentlichen IP-Zielen; Schutz vor SSRF,
  DNS-Rebinding, internen/privaten/Loopback/Link-local/Metadaten-Zielen und
  Umgehung durch IPv6; TLS-Peername gegen den freigegebenen Host prüfen.
  Keine Klartextverbindung oder unsichere Zertifikatsausnahme.
- Nur bestätigte Absenderadresse des angemeldeten Kontos zulassen. SMTP-
  Anmeldung plus kontrollierte Absender-/Testversandprüfung vor Speicherung
  bzw. Versandfreigabe. Kein beliebiges From, keine Postfach-Leserechte.
  Zugangsdaten ausschließlich serverseitig authentifiziert verschlüsseln,
  mit separatem geschütztem Schlüssel, an Nutzer/Provider/Adresse binden.
  Kein Passwort in Browser-Persistenz, URL, Log, Export oder Git.
- Gemeinsame Kontoverbindungslogik, genau eine aktive Verbindung pro Nutzer,
  auch beim Wechsel OAuth/SMTP. Bestehende OAuth-Namespace-/Backup-Regeln
  nicht unkontrolliert ändern. Neue Geheimnis-Namespace(s) ausdrücklich in
  Backup-Ausschluss, Restore-Neuverbindung, Kontolöschung, Kontowechsel,
  Trennen, Admin-Sperre und Fremdzugriffstests einbeziehen.
- Im Einstellungen-Dialog die Anbieterwahl und passende Eingabefelder je
  Verfahren anbieten; OAuth ohne Passwort; SMTP mit E-Mail-Adresse,
  ggf. Benutzername/App-Passwort, bei freigegebenen eigenen Servern zusätzliche
  Felder. Ein gemeinsamer Verbindungs-/Trennstatus; keine leeren Dropdowns,
  kein aktiver Button ohne konfigurierten Anbieter. Im Archivdialog gemeinsame
  Einstellungen verwenden, keine zweite unabhängige Kontoverwaltung.
- Bestehende Versandlimits, PDF-Eigentümer-/Versionsprüfung, CSRF, Rate-Limits,
  unbekannte Zustellung, Versandprotokoll und serverseitige Admin-Freigaben
  für beide Transportarten beibehalten; keine Gast-Speicherung, kein Versand
  bei fehlender Berechtigung. Unterscheide SMTP-Annahme/Providerannahme
  von tatsächlicher Zustellung. Keine stillen Fallbacks auf einen anderen Absender.
- Tests: SMTP-Anmeldung und Absenderprüfung, falsches Passwort, fremde Adresse,
  TLS-/DNS-Fehler, SSRF, fehlende Admin-Freigabe, Nutzer A/B, Gast, Kontolöschung,
  Sicherung/Restore ohne Credentials, Wechsel zwischen Transporten,
  PDF-Anhang/CC/BCC, Limits, unklarer Versand, Rücknahme und Mobilansicht.

### Übergabe an Work: Abnahme und Freischaltung

Ausgangspunkt ist develop; main bleibt bis zur erfolgreichen Abnahme unverändert.
Dieser Vorbereitungsschritt korrigiert die bestehende Statusanzeige und
reduziert doppelte Statuslogik. Er implementiert noch keine persönlichen
SMTP-Konten. Vor Freigabe den tatsächlichen Branchstand erneut prüfen.

1. Vorhandene OAuth-Implementierung, SMTP-Transport, UI-Standards,
   DATENSICHERUNG.md und STRATO-Deployment-Regeln weiterverwenden.
2. SMTP-Kontoerweiterung vollständig implementieren und automatisiert testen.
3. Über Cloud-Browser Google Cloud und Microsoft Entra registrieren,
   benötigte Senderechte einrichten, Callback exakt anhand der vorhandenen
   Route und geschützten Test-/Live-URLs prüfen. Secrets nur in geschützter
   STRATO-Konfiguration hinterlegen. Keine Zugangsdaten im Repo.
4. Isoliertes HTTPS-Testbackend bereitstellen; zentrale und eigene SMTP-
   Konten sowie OAuth mit synthetischen Abrechnungen und echten, genehmigten
   Testempfängern testen. Providerlimits, Tokenrotation, Kontentrennung,
   Admin-Freigaben, Disconnect und Wiederherstellung verifizieren.
   Anbieter ohne bestandene Abnahme bleiben gesperrt (delivery_ready=false).
5. CI und geschützte Vorschau gemäß AGENTS.md prüfen, danach einen gemeinsamen
   abschließenden Implementierungscommit erstellen, develop nach main
   überführen und atomar auf LIVE ausliefern; öffentliche Funktionskontrolle
   und Rückweg nachweisen. Nur bestätigte Ergebnisse als erledigt melden.
6. Nutzer nur bei notwendiger persönlicher Anmeldung, Identitätsbestätigung,
   fehlender Berechtigung oder fehlendem genehmigtem Testkonto einbeziehen.

Bestehende Dokumentation früherer Implementierungsstände ist historisch zu
lesen; dieser Folgeauftrag ist die aktuelle Produktentscheidung.

## Implementierungsstand: persönliche SMTP-Grundlage

Der nächste Vorbereitungsschritt ergänzt den bestehenden TLS-Transport um operatorseitig zugelassene SMTP-Profile, einen separaten AES-256-GCM-Schlüssel mit Bindung an Nutzer, Anbieter und bestätigte Adresse sowie öffentliches DNS/IP-Pinning bei persönlichen SMTP-Verbindungen. Die zentrale SMTP-Konfiguration bleibt unverändert. Die Konfigurationsvorlage enthält keine realen Zugangsdaten und keine aktivierten Anbieter. Synthetische Tests prüfen Profilfreigaben, verschlüsselte Zugangsdaten, manipulierte Grants und gesperrte IP-Bereiche.

Noch nicht angeschlossen: persönliche SMTP-Verbindungsroute mit bestätigtem Testversand, Speicherung im geschützten gemeinsamen Kontonamespace, gemeinsame UI, Versanddispatch, Backup-/Restore- und Kontolösch-Roundtrips sowie externe Anbieterabnahme. Die Hilfsfunktionen sind deshalb noch nicht öffentlich erreichbar; keine Anbieterfreigabe. Vor Anschluss offizielle Anbietervorgaben prüfen und den vollständigen Folgeauftrag oben abschließen. Für LIVE ist neben dem Frontend-Release auch eine separat geprüfte Backend-Auslieferung erforderlich; der normale STRATO-Publisher ändert das Backend nicht.

## Anschluss persönlicher SMTP-Konten

Persönliche SMTP-Konten verwenden den bestehenden geschützten Kontonamespace und denselben serverseitigen Versandpfad. Die Verbindung erfolgt ausschließlich in der E-Mail-Konfiguration, mit bestätigter Adresse und App-Passwort, einem kontrollierten SMTP-Testversand ohne Abrechnungsdaten und anschließender verschlüsselter Speicherung. Ein Anbieter muss explizit konfiguriert sein und eine freigegebene Test- oder Versandpolicy haben. Der Versanddialog verwendet dieselbe Verbindung; der vorhandene API-Vertrag `providerAccepted` für eigene Konten bleibt bestehen. Kein zentraler Fallback bei Fehlern. Die reale Anbieterabnahme, vollständige Integrationstests einschließlich Backend-Staging und externe Registrierung stehen weiterhin aus.

## Anbieterprofile und Betreiber-Abnahme (07.12.2026)

Die Konfigurationsvorlage enthält acht deaktivierte SMTP-Profile. Serverdaten anhand der offiziellen Anbieterhilfen vorbereitet; tatsächliche AUTH-LOGIN-Unterstützung, App-Passwort, vollständiger Benutzername und Erreichbarkeit aus STRATO je Testkonto bestätigen. Apple und Yahoo: Port-/Authentifizierungsdetails vor Aktivierung nochmals direkt in der Anbieterhilfe bestätigen. Keine Zugangsdaten oder Freigaben im Repository.

| Anbieter | SMTP | Port | Transport | Offizielle Hilfe |
|---|---|---|---|---|
| GMX | mail.gmx.net | 587 | starttls | https://hilfe.gmx.net/pop-imap/imap/imap-serverdaten.html |
| WEB.DE | smtp.web.de | 587 | starttls | https://hilfe.web.de/pop-imap/imap/imap-serverdaten.html |
| freenet | mx.freenet.de | 587 | starttls | https://kundenservice.freenet.de/faq/e-mail-client-mail/einstellungen-serverdaten-fuer-alle-e-mail-programme/ |
| Apple / iCloud | smtp.mail.me.com | 587 | starttls | https://support.apple.com/de-de/102525 |
| Telekom / T-Online | securesmtp.t-online.de | 465 | tls | https://www.telekom.de/hilfe/apps-dienste/e-mail/posteingang-postausgang-server |
| Yahoo | smtp.mail.yahoo.com | 465 | tls | https://help.yahoo.com/kb/SLN4075.html |
| STRATO | smtp.strato.de | 465 | tls | https://www.strato.de/faq/mail/e-mailserver-adressen-ports-ssl-tls/ |
| IONOS | smtp.ionos.de | 465 | tls | https://www.ionos.de/hilfe/e-mail/allgemeine-themen/serverinformationen-fuer-imap-pop3-und-smtp/ |

### Freigabereihenfolge

1. Geschützte HTTPS-Testumgebung mit separater Datenbank, synthetischen Konten, separater Konfiguration und echten Rückrufpfaden bereitstellen. Keine OAuth-Tests über die öffentliche Vorschau mit produktiven Nutzerdaten.
2. Google Cloud und Entra Web-Apps anlegen, delegierte Rechte wie oben beschrieben, getrennte Test-/Produktionsregistrierungen. Keine Secrets in Git oder Chat eingeben.
3. Je SMTP-Anbieter genehmigtes Testkonto und Testempfänger vorgeben. Separaten Credential-Key auf dem Server erzeugen. Nur das jeweilige Testkonto per enabled/test_account/test_recipient zulassen, delivery_ready=false beibehalten.
4. Zentrale und eigene Konten mit synthetischen PDF-Abrechnungen prüfen, inklusive falscher Anmeldedaten, Trennen, erneuter Anmeldung, Nutzerisolation, Backup/Restore, Kontolöschung, Token-Erneuerung, Admin-Sperren, Limits und unklarer SMTP-Annahme. Erfolgreicher Frontend-Testupload beweist keine Backend- oder Providerabnahme.
5. Erst nach dokumentierter Abnahme Backend und Frontend nach AGENTS.md/STRATO-Regeln veröffentlichen, Anbieter einzeln freischalten und öffentlichen Funktionscheck durchführen. Keine Freigabe ungetesteter Anbieter.

## Kontrollierter Testbetrieb auf bestehender STRATO-Datenbank

Betreiberentscheidung: bestehende Datenbank, ausschließlich synthetische Testkonten und Abrechnungen. Dies ist ein Produktionsbackend-Pilot, keine isolierte Testumgebung. Die neue serverseitige Policy `settlement_mail_account_mode` ist standardmäßig `pilot`, auch wenn der Eintrag in einer älteren config.php fehlt. `settlement_mail_pilot_owners` enthält ausschließlich explizit genehmigte interne Testnutzer-IDs. Ein Anbieter muss zusätzlich die bestätigte Test-Absenderadresse und einen festen `test_recipient` enthalten. Selbst `delivery_ready=true` hebt im Pilotmodus die Empfängerbeschränkung nicht auf. Die Policy gilt bei Anbieteranzeige, Verbindungsstart, OAuth-Rückruf, SMTP-Verbindung und Abrechnungsversand. CC/BCC bleiben im Testversand ausgeschlossen. Erst nach dokumentierter Abnahme bewusst auf `released` umstellen und Anbieter einzeln freigeben. Der zentrale Versand bleibt unverändert. Keine tatsächlichen Kundendaten in Pilotkonten verwenden.

Vor Backend-Auslieferung: aktuelle Datenbanksicherung erstellen und Wiederherstellbarkeit bestätigen; vorhandenen Backend-Workflow auf main ausschließlich mit erfolgreicher identischer develop-Vorschau und bestätigter Sicherung starten. Private config.php bleibt unangetastet. Anschließend Frontend-Release gemäß STRATO-Deployment-Regeln, Anmelde-/Speicherprüfung, dann kontrollierte Anbieterregistrierung und geschützte Konfiguration. Noch keine Testnutzer oder Provider-Secrets provisioniert. Kein LIVE-Versandtest durchgeführt.
