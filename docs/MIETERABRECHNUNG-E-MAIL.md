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

„Eigenes E-Mail-Programm“ erstellt eine EML-Datei mit Empfänger, CC, BCC,
Betreff, Nachricht und der archivierten PDF. Das lokale Mailprogramm kann
die Datei öffnen. Welche Programme sie als bearbeitbaren Entwurf behandeln,
hängt vom Client und seiner Version ab. Zusätzlich sind mailto mit manuellem
PDF-Anhang und das Teilen der PDF verfügbar. Den Versand bestätigt der Nutzer
selbst.

„Eigenes E-Mail-Konto“ ist für registrierte und angemeldete Konten vorgesehen.
Die Autorisierung beginnt erst nach Auswahl des Anbieters und ausdrücklicher
Zustimmung. Das Konto muss mit einer bestätigten ImmoCheck-Antwortadresse
übereinstimmen. Diese Option bleibt bis zur Authentifizierung, getrennten
Anbieterregistrierung und funktionalen Abnahme ausgegraut.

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

## Übergabe an ein eigenes E-Mail-Programm

Wenn administrativ freigegeben, kann der Versanddialog die Nachricht über
mailto öffnen. Die gespeicherte Abrechnung mit archivierten Anlagen steht
für die manuelle Übergabe als PDF zur Verfügung. Unterstützte Browser und
Geräte bieten zusätzlich das native Teilen der PDF-Datei an. Die App des
Nutzers übernimmt die weitere Verarbeitung. Die Übergabe ändert den
Abrechnungsstatus nicht. Anschließend kann der Nutzer den erfolgten Versand
selbst bestätigen. Das bestehende Archiv speichert Zeitpunkt und Empfänger
je Bestätigung und kennzeichnet die Bestätigung durch den Nutzer.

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
geschützte HTTPS-Testadresse mit eigenem Backend zu bestätigen. Geplante
Rückrufpfade, die erst nach Implementierung eingetragen werden:

| Anbieter | Pfad relativ zur Testdomain | Berechtigung |
| --- | --- | --- |
| Google Cloud, OAuth-Client für Webanwendung | /api/oauth/google/callback | Gmail API gmail.send |
| Microsoft Entra, Web-App für persönliche und Geschäftskonten | /api/oauth/microsoft/callback | Microsoft Graph Mail.Send, delegiert |

Client-ID und Client Secret stammen aus dem jeweiligen Betreiberkonto. Secrets
werden über die geschützte Backend-Konfiguration bereitgestellt. Test- und
Produktionsregistrierungen getrennt führen. Die OAuth-Rückrufe und die
eigentliche Anbieteranbindung sind noch nicht implementiert.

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
