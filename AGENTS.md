# Neustart ImmoCheck: verbindliche UI-Regeln

Vor Änderungen an Header, Navigation, Inhaltsseiten, Textdarstellung, Buttons
oder Footer immer [docs/UI-STANDARDS.md](docs/UI-STANDARDS.md) lesen und beachten.
Diese Datei enthält die vereinbarten, aktuellen Darstellungs- und Verhaltensregeln.
Ausdrückliche neue Vorgaben des Nutzers haben Vorrang; die betroffenen Standards
anschließend im selben Änderungssatz aktualisieren.

- Ergänzender verbindlicher UI-Standard: Automatische persönliche Datenspeicherung
  in der Mieterabrechnung erfolgt ohne sichtbare Fortschritts- oder Erfolgsmeldung.
  Nur Speicherfehler mit Wiederholungsaktion bleiben sichtbar; bei erfolgreicher
  Wiederholung verschwindet der gesamte Hinweisbereich ohne Leerraum. Die
  Speicherlogik und ausdrückliche Bestätigungen einzelner Aktionen bleiben unverändert.

- Ergänzender UI-Standard E-Mail-Konfiguration: „BCC Kopie an hinterlegte Standardmail“ ersetzt die bisherige CC-Option mit unverändertem gespeicherten Schalter. Automatische Kopien ausschließlich als BCC, Standardbetreff Betriebskostenabrechnung + Jahr + Objektbezeichnung. Persönlicher Absender und bestätigte Antwortadresse beim zentralen Versand obligatorisch; kein unbemerkter No-Reply-Rückfall. PDF-Dateinamen beim E-Mail-Versand unverändert; für heruntergeladene Exportdateien gilt der neue Exportstandard. Diese Regel ersetzt widersprechende ältere UI-Vorgaben.

- Ergänzender UI-Standard: Datumsfelder im Bereich Mietzeitraum der Mieterabrechnung bleiben in allen Ausrichtungen innerhalb ihrer Grid-Spalte; im Querformat zwei Spalten mit Abstand, im schmalen Hochformat untereinander. Native iOS-Datumsfelder dürfen nicht überlaufen. Keine Änderung der Datums- oder Mietverhältnislogik.

- Ergänzender UI-Standard Belegimport: OCR-Stammdaten bleiben Vorschläge, bis der Nutzer Objekt und Einheit ausdrücklich zuordnet oder die Neuanlage bestätigt. Keine automatische Neuanlage oder Änderung bestehender Objektstammdaten und Verteilerschlüssel; Abbruch erhält die eingelesenen Kostenpositionen. Änderungen der bestätigten Angaben erfordern erneute Freigabe. Bestehende Dubletten nicht automatisch löschen.

- Gemeinsame Komponenten und Admin-Einstellungen wiederverwenden; keine eigene
  Header-, Typografie-, Button- oder Footer-Variante je Route einführen.
- Änderungen in den gepflegten Quellen unter `source/`, `assets/` und `scripts/` vornehmen.
  `_site/` ist generierte Ausgabe und keine dauerhafte Implementierung.
- Den vollständigen aktiven Build berücksichtigen: spätere Build-Schritte dürfen
  die Änderung nicht wieder überschreiben. Historische Patches nur nach Prüfung entfernen.
- Gemeinsame UI-Änderungen auf Startseite, allen fünf Rechnern und den drei
  Informationsseiten vergleichen, einschließlich Mobilansicht und Seitenwechsel.
- Umfang der Prüfung an der Änderung ausrichten. Vor Veröffentlichung müssen
  die bestehenden erforderlichen Build- und CI-Prüfungen bestehen.

- Der aktuelle Projektstatus steht in [docs/PROJEKTSTATUS.md](docs/PROJEKTSTATUS.md), die Workflow-Zuordnung in [docs/WORKFLOW-INVENTUR.md](docs/WORKFLOW-INVENTUR.md). Die dort genannten Live-Versionen sind datierte Beobachtungen, keine automatischen Freigaben. Bei fachlich nur einem Rechner zugehörigen Elementen keine zweite Berechtigung oder Persistenz auf anderen Rechnern erzeugen. Rechtstexte müssen vollständig über den jeweiligen Admin-Editor pflegbar bleiben; keine hartcodierten Zusatzabsätze.

## Verbindlicher Ablauf für STRATO-Veröffentlichungen

Diese Regeln gelten für alle zukünftigen Live-Veröffentlichungen. Eine
Dokumentationsänderung allein ist keine Umsetzung der technischen Absicherung.

1. Vor jedem Deployment die öffentliche Live-Domain einschließlich www,
   Weiterleitungen, Startseite und Rechner prüfen und den aktiven Release-Stand
   dokumentieren. Bei bestehendem Ausfall zuerst Ursache und Wiederherstellung
   klären; keine normale Veröffentlichung auf einen ungeklärten Fehler aufsetzen.
2. Neue Version vollständig in ein separates Release-Verzeichnis hochladen.
   Die aktive Version während Upload und Vorprüfung erreichbar lassen; keine
   schrittweise Überschreibung der laufenden Website.
3. Erforderliche Build- und CI-Prüfungen bestehen lassen. Vor Aktivierung das
   tatsächlich hochgeladene Release über eine geschützte Vorschau prüfen:
   Startseite, alle Rechner, statische Dateien und serverseitige Funktionen
   einschließlich Inhaltsfreigaben. Mobile, Querformat-, Tablet- und
   Desktop-Darstellung entsprechend dem Änderungsumfang kontrollieren.
4. Vor dem Wechsel einen bekannten funktionsfähigen Rückweg sichern und dessen
   Funktionsweise nachweisen. Den Wechsel mit einer atomaren, auf STRATO
   unterstützten Umschaltung ausführen. Ist das nicht gewährleistet, zuerst
   den Veröffentlichungsmechanismus korrigieren.
5. Unmittelbar nach Aktivierung die öffentliche Live-Domain prüfen:
   gültiges TLS, erwartete Weiterleitungen, HTTP 200 und erwarteter Seiteninhalt
   sowie wesentliche Dateien und Funktionen. Dateiprüfsummen oder ein grüner
   Workflow allein belegen keine erfolgreiche Veröffentlichung.
6. Bei fehlgeschlagener Live-Prüfung sofort automatisch auf das vorherige
   funktionsfähige Release zurückschalten. Danach dieselben öffentlichen
   Erreichbarkeits- und Inhaltsprüfungen wiederholen. Rücknahme erst als
   erfolgreich melden, wenn die Website tatsächlich wieder erreichbar ist.
   Bei fehlgeschlagener Wiederherstellung sofort klar über den Ausfall berichten,
   Diagnose und gesicherte Rückwege erhalten und keine weiteren normalen
   Deployments starten.
7. Externe Erreichbarkeitsüberwachung im Minutenintervall mit Ausfallmeldung
   vorsehen. Solange sie nicht eingerichtet und geprüft ist, diesen offenen
   Punkt ausdrücklich dokumentieren; keine aktive Überwachung behaupten.
8. DNS, Domain-/Webspace-Zuordnung und allgemeine Server-Konfiguration getrennt
   von normalen Layout- und Inhaltsänderungen ändern und prüfen.
9. Erst nach bestandener öffentlicher Live-Prüfung „live“, „aktiviert“ oder
   „erfolgreich veröffentlicht“ melden. Im Status zwischen Quellcode gespeichert,
   Vorschau geprüft, Auslieferung versucht und Live-Version bestätigt unterscheiden.
   Zu jedem Release Commit, Workflow, Prüfresultat und gegebenenfalls Rücknahme
   nachvollziehbar festhalten.

Die Wiederherstellung des 404 erfolgte am 14.11.2026: STRATO benötigt für die
PHP-Weiterleitung relative Ziele und einen weiteren Verarbeitungsdurchlauf
(`[L]` statt `[END]`). Vor jedem neuen Release trotzdem live prüfen.

Für Veröffentlichungen ausschließlich `scripts/strato_release_publish.py`
verwenden und [docs/STRATO-DEPLOYMENT.md](docs/STRATO-DEPLOYMENT.md) beachten.
Der historische Einzeldatei-Publisher `scripts/strato_publish.py` dient nur noch
als Kompatibilitätsbibliothek und darf nicht zur Live-Veröffentlichung laufen.

## Verbindlicher globaler Standard: Nutzerdaten, Speicherung und Kontolöschung

Gültig für sämtliche bestehenden und zukünftigen Felder, Module, Rechner, APIs, Importe, Dokumente, Einstellungen und Funktionen, unabhängig von UI oder Gerät. Diese Anforderungen sind verbindliche Abnahmekriterien.

- Gäste (auch registrierte, aber aktuell nicht angemeldete Personen): fachliche Nutzerdaten ausschließlich im Browser (LocalStorage/IndexedDB), niemals dauerhaft in Datenbank, Serverdateien, Logs, Telemetrie oder globalen Lernkatalogen speichern. Notwendige temporäre serverseitige Verarbeitung (z. B. OCR) muss isoliert erfolgen; temporäre Daten nach Verarbeitung bzw. Fehler sicher entfernen. Betriebsnotwendige Sicherheitsdaten und rechtlich notwendige Aufbewahrung getrennt behandeln und minimieren.
- Nur registrierte, authentifizierte Nutzer: persönliche Kontodaten und Einstellungen sowie sämtliche fachlichen Eingaben, Entwürfe, Ergebnisse, Stammdaten, individuelle Kataloge, OCR-Lernzuordnungen, Vorlagen, Dokumente und Anhänge der Mieterabrechnung automatisch und vollständig nutzerbezogen dauerhaft speichern. Ausdrückliche Ausnahme: alle fünf Immobilienrechner bleiben unabhängig vom Anmeldestatus browserlokal; Rechnerberichte nur als PDF zum Download/Teilen bereitstellen, nicht dauerhaft serverseitig ablegen. Keine Erweiterung bis zu neuer ausdrücklicher Freigabe nach Entscheidung zu Bezahlung und Vermarktung. Browserdaten sind kein Ersatz für die Datenbank; private Dateien dürfen in geschütztem Dateispeicher liegen, mit nutzerbezogenen Datenbankreferenzen und Löschpflicht. Wiederherstellung nach Gerätewechsel oder Löschen der Browserdaten muss möglich sein.
- Bei Anmeldung/Registrierung die einmalige Übernahme lokaler Gastdaten der Mieterabrechnung nur für einen leeren Bestand und nach ausdrücklicher Zustimmung anbieten. In bestehende Kontobestände ausschließlich über den regulären Dateiimport importieren, ohne separate Gastaktionen. Bei Abmeldung Sitzung beenden, kontobezogene lokale Kopien und ausstehende Synchronisation entfernen; keine Daten eines vorherigen Kontos im Gastmodus oder anderen Konten anzeigen.
- Serverseitig bei jedem Lesen, Schreiben, Exportieren, Herunterladen und Löschen Authentifizierung und Eigentümerschaft anhand der Sitzung prüfen. Nutzer-ID nicht aus untrusted Client-Eingaben übernehmen. Datenbankrelationen mit Nutzer-ID, Fremdschlüsseln und ON DELETE CASCADE soweit möglich; alternative Speicherorte ausdrücklich in die Löschlogik aufnehmen.
- Kontolöschung durch Nutzer oder Admin: sämtliche zugehörigen fachlichen Datensätze, Dateien, Sitzungen, Codes, Hintergrundaufträge, individuellen Lernzuordnungen und sonstige personenbezogene Kopien vollständig löschen; auch bei Fehlern nachvollziehbar und wiederholbar bereinigen. Andere Konten und globale Standardkataloge nicht verändern. Backups mit begrenzter Aufbewahrung und Lösch-/Wiederherstellungskonzept; gelöschte Kontodaten dürfen nach Wiederherstellung nicht wieder nutzbar werden. Gesetzlich zwingend aufzubewahrende Belege gesondert, zweckgebunden und zeitlich begrenzt behandeln.
- Admin-Funktionszugang (alle / nur angemeldet / ausgeblendet und deaktiviert) unabhängig vom Speicherort regeln; geschützte serverseitige Funktionen müssen direkte API-Aufrufe ohne Berechtigung verweigern. Übergeordnete Modulregel hat Vorrang.
- Jede neue Funktion und jedes neue Feld muss im selben Änderungssatz entsprechend dem freigegebenen Speicherumfang in Speicherung, Wiederherstellung, Nutzerisolation, Datenmigration und Kontolöschung berücksichtigt werden. Keine automatische Ausweitung der dauerhaften Speicherung auf die Immobilienrechner. Keine Freigabe ohne passende automatisierte Tests: Gast ohne dauerhafte Serverdaten, angemeldeter Nutzer mit vollständigem Roundtrip, Kontowechsel, Fremdzugriff verweigert, Kontolöschung inklusive Dateien, andere Nutzer unverändert. Testdaten verwenden; keine produktiven personenbezogenen Daten in Entwicklung oder CI kopieren.
- Diese Regeln gelten auch für die Nebenkostenabrechnung und die geplanten Admin-Einstellungen unter Inhalte > Nutzerzugang > Nutzereinstellungen > 6. Nebenkostenabrechnung. Bestehende Abweichungen sind zu identifizieren und technisch zu beheben; Dokumentation allein ist kein Nachweis der Umsetzung.

## Verbindlicher Standard: vollständige Datensicherung und Wiederherstellung

[docs/DATENSICHERUNG.md](docs/DATENSICHERUNG.md) ist für jede neue dauerhafte Datenstruktur verbindlich. Vollständiger administrativer verschlüsselter JSON-Export und kontrollierter Gegenimport müssen neue Datenbereiche automatisch berücksichtigen oder bei unbekanntem Speicherort ausdrücklich fehlschlagen. Keine Freigabe bei unbemerktem Datenverlust. Keine alten Sitzungen oder unkontrollierte Wiederbelebung gelöschter Konten. Der Ist-Stand ist von der Zielanforderung zu unterscheiden.

- Bei jeder Änderung der Datenbankstruktur ist im selben Änderungssatz die Kompatibilität der vollständigen Sicherung und Wiederherstellung nach `docs/DATENSICHERUNG.md` nachzuweisen. Schema-Inventar, versionierte Migrationen und automatisierte MariaDB-Roundtrips müssen neue/geänderte Felder erfassen; unbekannte oder nicht verlustfrei migrierbare Strukturen blockieren die Freigabe, statt Daten still zu verlieren. Keine ungeprüfte Wiederherstellung älterer oder neuerer Schema-Versionen.

- Aktuelle Priorität: vollständiger administrativer JSON-Export und kontrollierter JSON-Import aller dauerhaft gespeicherten Admin-/Systemdaten; bestehende dauerhafte Kontodaten und Mieterabrechnungsdaten dürfen in einer vollständigen Sicherung nicht fehlen. Keine neue Kalkulatorpersistenz. Bezahlung und Vermarktung bleiben gesonderter späterer Entscheidung vorbehalten.

- Mandantentrennung ist zwingend für alle persönlichen Daten und Dokumente der Mieterabrechnung, auch bei Export, Import und Wiederherstellung. Ein Admin hat im normalen persönlichen Arbeitsbereich keinen automatischen Fremdzugriff. Vollständige administrative Sicherung/Wiederherstellung ist eine getrennte, besonders geschützte Betreiberfunktion (frische Authentifizierung, Verschlüsselung, Audit). Eigentümer-IDs und Beziehungen bei Restore erhalten; Tests mit zwei getrennten Nutzern und einem Admin einschließlich direkter manipulierter API-Aufrufe müssen bestehen. Keine unkontrollierten Fremddatenansichten; siehe `docs/DATENSICHERUNG.md`.

- E-Mail-Versand und Verwalteraktionen: aktuelle verbindliche Layoutregeln in [docs/UEBERGABE.md](docs/UEBERGABE.md) beachten; diese ersetzen ältere widersprechende Angaben. Keine Änderung an Versand-/Verifizierungslogik.

- Kostenpositionsprüfung: gültige Null- und negative Geldbeträge in allen Kostenblöcken erhalten, nicht allein wegen Betragshöhe blockieren. Nach Übergang zur zeitlichen Verteilung den bestehenden gelben globalen Hinweis (NICNotice, persistent:false, Schließen und automatisches Ausblenden) verwenden. Notwendige Pflichtangaben/ungültige Zahlen klar mit Positionsnamen und sichtbarem Hinweis melden. Bestätigtes Löschen einer Kostenposition sofort im Entwurf speichern, bei Speicherfehler wiederherstellen. Keine neuen OCR-Stammdaten ohne Freigabe.

- Globale Hinweise (02.01.2027): weiße kompakte Top-Sheets mit gelbem Akzent, explizite deutsche Sprachkennzeichnung (`lang=de`), automatische deutsche Silbentrennung einschließlich Safari und normale Wortumbrüche. Lange Texte unter vollständig lesbaren, scrollbar zugänglichen Details statt Seitennavigation. Fehler-/Aktionshinweise nicht automatisch schließen; kurze bewusst ausgelöste Erfolgshinweise dürfen ausblenden, automatisches Speichern weiterhin still. Entscheidungsdialoge auf Smartphones als natürliche, bei Bedarf scrollbare Bottom-Sheets mit sichtbarer Bestätigung und Abbruch; Desktop zentriert. Sicherheitsdialoge, Datei-/Systemdialoge, komplexe Fachseiten und PDF-Vorschauen ausgenommen. Siehe aktuelle zentrale UI-Standards.

- PDF-/OCR-Import: normale Scanauflösung beibehalten, Canvas auf 3200 px längste Seite bzw. 6 Mio. Pixel begrenzen; OCR-Modelle sequenziell mit Batchgröße 1 verwenden und nach Nutzung freigeben; PDF-Render-Timeout abbrechen und Ressourcen aufräumen. Bei Zeitüberschreitung keine weiteren OCR-Modelle starten; vorhandenen gelben Hinweis verwenden. Private Originalbelege nicht in CI übernehmen.

## Verbindlicher Standard: Kostenübersicht Hausgeldabrechnungen (13.12.2026)

- Alle erkannten tatsächlichen Hausgeldabrechnungen verwenden die gemeinsame blaue Kostenübersicht mit Gesamtkosten der Wohnung, grundsätzlich umlagefähigen und nicht umlagefähigen Kosten (Rücklagen darin enthalten; erkannte Zuführungen separat als „Davon Zuführung zur Rücklage“ ausweisen, ohne erneute Anrechnung; Entnahmen und Bestände nicht als Zuführung ausweisen). Direkt unter jedem Zeitraum-Betrag steht kleiner der rechnerische Monatsdurchschnitt im Format `194,79 € / Mtl.`. Die Darstellung gilt geräteübergreifend und unabhängig vom Verwalter oder Beleglayout. Unbekannte Beträge oder Zeiträume bleiben offen. Bereits monatliche Planwerte nicht erneut teilen.
- Änderungen an Positionen und Abrechnungszeitraum aktualisieren die Übersicht; ursprüngliche OCR-Belegprüfung bleibt im Importprotokoll erhalten. Jahres- und Monatsspalten beschreiben dieselbe Ausgabe und werden nicht addiert. Separat ausgewiesene Rücklagen nur nach eindeutiger Abgrenzung zur Belegsumme berücksichtigen. Keine Zahlungen, Nachzahlungen, steuerlichen Hinweise oder Kontoauszüge als zusätzliche Kosten importieren. Prüfhinweise und Kostenzuordnung getrennt halten; Summenabweichungen sichtbar zur Prüfung markieren.
- Abnahme mit anonymisierten Belegvarianten, einschließlich Jahres-/Monatsspalten, fehlender Anteile, getrennten Rücklagen und abweichenden Zeiträumen; keine privaten Originalbelege im Repository.

- Verbindliche Standardzuordnung für neue Kostenimporte: Heizung, Warmwasser, Wasser, Abwasser, Hausmeister, allgemeine Sach-/Haftpflichtversicherungen und Gemeinschaftsstrom grundsätzlich umlagefähig (bei Bedarf Leistungsumfang/Mietvertrag prüfen); Verwaltung, Reparaturen, Rücklagenzuführungen sowie nicht näher bezeichnete sonstige/diverse/verschiedene Kosten nicht umlagefähig. Für Rücklagen und undefinierte sonstige Kosten kein zusätzlicher Hinweis zur Umlagefähigkeit. Kabelentgelte nach Abrechnungszeitraum prüfen. Bestehende explizite Beleggliederung und manuelle Entscheidungen nicht stillschweigend überschreiben; Konflikte nachvollziehbar kennzeichnen. Nullbeträge von fehlenden Beträgen unterscheiden; WEG-Gesamtsumme und Wohnungsanteil getrennt prüfen; keine erzwungene Summenanpassung. Diese Vorgaben gelten unabhängig von OCR-Modell, Dateiformat und Verwalter. Umsetzung in sämtlichen Importpfaden und anonymisierte Regressionstests vor Live-Freigabe nachweisen.

## Verbindlicher Standard: OCR-Belegprüfung

- Vollständige Belegpositionen und wohnungsbezogene Kosten getrennt verarbeiten.
  Vorrang beim Modellvergleich haben Vollständigkeit und Übereinstimmung der
  WEG-Spalte, danach die Wohnungsspalte, Verteilungsrechnung und Jahres-/Monatswerte.
  Erst danach Erkennungssicherheit und Positionsanzahl heranziehen. Ein fehlender
  oder unlesbarer Betrag ist offen. Eine ausdrücklich ausgewiesene Null zählt als Null.
- Nummerierte WEGs, Häuser, Kostenstellen, Gebäudeteile und Verteilungsbereiche
  gehören zur Positionsidentität. Nummern im Positionsnamen dürfen bei
  verdichteten OCR-Zeilen nicht als Tausendergruppe in den Betrag wandern.
- Eine zentrale Messdienstleistererkennung wertet Namen und Sprachmerkmale im
  Verteilungsfeld aus. Einen eindeutig individuell ausgewiesenen Betrag direkt
  zuordnen. Unbekannte Dienstleister als Prüfhinweis kennzeichnen.
- Hausgelderstattungen gehören bei bestätigter Betragsspalte, eindeutigem
  Vorzeichen und rechnerischer Bestätigung in den WEG-Abgleich. Sie bleiben
  außerhalb der Mieterkosten. Einzelabweichungen mit Originalwerten, Schlüssel,
  Bezugsgrößen und Rechenergebnis protokollieren. Beträge nie allein anhand
  einer gewünschten Summe ändern.

## Verbindlicher Standard: Exportdateinamen (24.12.2026)

- Alle neu erzeugten Downloads beginnen mit `Neustart-ImmoCheck_`, danach folgt die aussagekräftige Datenart, ggf. Abrechnungsjahr, Objekt, Einheit und Mieter, danach das Berliner Kalenderdatum `JJJJ-MM-TT`. Systemsicherungen zusätzlich mit Uhrzeit `HH-MM-SS`, Rechnerberichte mit Uhrzeit bis zur Minute; statische Importvorlagen ohne Datum. Keine Änderung der Dateiformate oder Berechtigungen. Die gemeinsame Namensfunktion liegt in `assets/export-filenames.js`. ZIP-Paketzuordnungen bleiben über das Manifest importierbar; bereits gespeicherte Originalnamen und IDs bleiben unverändert.
