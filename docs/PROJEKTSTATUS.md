# Neustart ImmoCheck – Projektdokumentation

**Repository:** `TheRealKaio/fixflip-kalkulator`  
**Stand:** Abgleich vom 30.12.2026; frühere Feldreferenzen aktualisiert, historische Angaben ausdrücklich gekennzeichnet.
**Produktivadresse:** <https://www.neustart-immocheck.de/>  
**GitHub-Pages-Adresse:** <https://therealkaio.github.io/fixflip-kalkulator/>

Diese Dokumentation beschreibt den Repository-Stand, die Menüpunkte und die tatsächlich verwendeten Rechenregeln. Sie orientiert sich an der Feldreferenz der README-Beispielversion und wurde für die fünf aktuellen Rechner aktualisiert. Eingaben ohne direkten Recheneffekt sind als Informations- oder Vorbereitungseingaben gekennzeichnet.

Die veröffentlichte App wird im GitHub-Actions-Workflow aus der lesbaren gepflegten `source/index.html` gebaut und mit Dateien aus `assets/` sowie Verarbeitungsskripten aus `scripts/` ergänzt. Änderungen gehören in die jeweilige Quellkomponente; generierte `_site/`-Dateien werden beim Build neu erstellt.

## 1. Aktueller Stand

**Aktualisierung (30.12.2026):** STRATO-Produktivstand V8.449 wurde im erfolgreichen [Run 52848942089](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52848942089) ausgeliefert; alle fünf Rechner öffentlich geprüft. V8.450 (eigenständige Mietdatenquelle, optionale PLZ, überschreibbarer Hausgeldvorschlag) wurde im [Run 52854384697](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52854384697) erfolgreich auf Develop geprüft. V8.451 (gemeinsames Standortfeld und kompakte Mietreferenz) wurde im [Run 52861807613](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52861807613) erfolgreich getestet. V8.452 (direkt editierbare Mietrichtwert-Vorbelegung) wurde im [Run 52863764566](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52863764566) geprüft. V8.453 ergänzt den ausdrücklich abgestimmten Mietvergleich und die Ergebnisreihenfolge. Die Eigenheim-Marktwertlogik bleibt bis zur Klärung von Issue #252 bewusst unverändert. Keine neue Nutzerstatistik oder Live-Freigabe. Die älteren Absätze dokumentieren historische Zwischenstände.

Der öffentliche Abgleich am 30.12.2026 bestätigte auf STRATO elf HTTP-200-Routen mit Release V8.445: Startseite, fünf Rechner, Mieterabrechnung, Preise, Warum ImmoCheck?, Immobilien ABC und Admin. [Frontend 52774746819](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52774746819) und [Backend 52774509581](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52774509581) erfolgreich. Kein Test mit realen Kundendaten.

Develop-Kandidat V8.446 enthält die vollständig editierbaren Rechtstexte und die bereinigte Szenario-Zuordnung. Der vorgelagerte Funktions-Testlauf [52786512225](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52786512225) ist erfolgreich; veröffentlichte V8.446 und fünf gültige Eigennutzungseinträge bestätigt. Die nachfolgenden Import-/Export- und Workflow-Korrekturen müssen als vollständiger Sammelquellbaum nochmals die CI bestehen. Kein automatischer Live-Deploy; für den endgültigen Quellbaum ist der entsprechende vollständige Prüflauf notwendig. Vorherige V8.410-Angaben sind historisch, nicht der aktuelle Release.

| Funktionsbereich | Aktueller Stand / maßgebliche Quelle |
| --- | --- |
| Website und Rechner | Gemeinsame Navigation, gerätebezogener Header und Dropdown, Inhalte/Medien, Immobilien ABC, PWA, fünf PDF-Rechner. `source/index.html`, `assets/unified-calculator-navigation.js`, `assets/site-settings.js`, `assets/pdf-reports.js`. |
| Mieterabrechnung | Fünf Arbeitsschritte, Demo-/Testdaten getrennt von persönlichen Daten, Haupt-/Untermietverhältnisse, Heiz-/Warmwasserlogik und Zähler, Dokumente, Beleg-/Dateiimport, Abrechnungsarchiv, PDF und Versand. `assets/nebenkostenabrechnung.js`, `assets/settlement-demo.js`, API und serverseitige Berechtigungen. |
| Stammdaten und Datenaustausch | Interne Kennungen und verknüpfte Fachobjekte; versionierter Zustand, getrennte Dokumente, Löschregister, Excel V5, Abrechnungs-ZIP V2 einschließlich Heizkosten-PDFs. [Datenarchitektur-Abnahme](ABNAHME-IMMO-DATENARCHITEKTUR.md), [Datenbankinventar](DATABASE-USAGE-AUDIT.md). |
| Datensicherung | Persönliche verschlüsselte Sicherung und Wiederherstellung mit Kontoprüfung; administrative Website- und vollständige Systemsicherung getrennt. [Datensicherung](DATENSICHERUNG.md) ist maßgeblich; produktive Wiederherstellung nicht als praktisch bestätigt ausgeben. |
| Admin | Zentrale Website-Einstellungen auf STRATO, browserlokale Testentwürfe auf GitHub Pages; redaktionelle Texte, Zugangsregeln, Layout, Nutzerverwaltung, Importfehler, Statistiken. |
| Statistik | Opt-in, Budget-Protokoll nur mit erweiterter Einwilligung, Werte gerundet, max. 90 Tage, keine Zuordnung zum Nutzerkonto, temporäres 24-h-Fenster; keine Budgetwerte an Google. |
| Noch nicht freigegeben | Stripe und die endgültige Bezahllogik; rechtliche Prüfung der tatsächlichen Einwilligungstexte, operative Backup-Wiederherstellung und skalierbare Lastabnahme bleiben gesonderte Aufgaben. |

Die aktuellen und verbindlichen Layoutentscheidungen stehen in [UI-Standards](UI-STANDARDS.md) und [Admin-Formularstandards](ADMIN-FORMULARSTANDARDS.md), die Deploymentregeln in [STRATO-Deployment](STRATO-DEPLOYMENT.md), die Inventur in [Workflow-Inventur](WORKFLOW-INVENTUR.md). Die Langdokumentation enthält auch ältere Feldbeschreibungen; bei Differenzen sind aktive Quellkomponenten, aktuelle Tests und neuere Fachvorgaben maßgeblich.

### Anforderungen für die nächste Bearbeitung

- Das Rechnermenü öffnet den ausgewählten Rechner unter seiner eigenen URL. Direktaufruf und Browser-Refresh müssen die zum Pfad gehörenden Eingaben und Ergebnisse anzeigen.
- Ohne ausdrücklich gewählte Zinsbindung heißt der Regler „Laufzeit für dein Darlehen“. Er bietet Orientierung bei 5, 10, 15, 20, 25 und 30 Jahren. Jedes einzelne Jahr dazwischen bleibt auswählbar.
- Die fünf Rechner sind kostenlos. Als Produktziel gilt ein eigener PDF-Bericht je Rechner für 9,90 €. Zusätzliche Inhalte mit eigenständigem Nutzwert werden Bericht für Bericht abgestimmt. Bis dahin bleiben die vereinbarten Berichtsinhalte maßgeblich.
- PDF-Typografie: Haupttitel H1 und Untertitel H3 im Kopfbereich, Abschnittstitel H2 im Bericht. Bezeichnungen und Werte nutzen die Grundschrift. Zwischenüberschriften sowie Summen mit zugehörigen Werten sind fett. Randinformationen nutzen die Schrift für Untertexte. Logo und Fußzeile folgen der bestehenden Vorlage.
- Zusammenfassungsboxen sind blau und verwenden einheitliche Innen- und Zeilenabstände. Längere Texte in den Boxen stehen im Blocksatz mit deutscher Silbentrennung. Ein vorhandener wichtigster Tipp beginnt auf einer eigenen Seite. Steht sein Titel im Kopfbereich, entfällt die Wiederholung im Inhalt. Berichte ohne definierten Tipp überspringen diesen Abschnitt.

- Responsive Web-App auf STRATO unter `www.neustart-immocheck.de`; GitHub bleibt Entwicklungs- und Testplattform.
- Rechner: Budget, Eigennutzung, Vermietung, Fix und Flip sowie Finanzierungsrechner.
- Die fünf Rechner haben eigene Routen und teilen die Navigation, den stabilisierten Header, Admin-Einstellungen und PDF-Branding.
- `source/index.html` enthält den lesbaren gepflegten Ausgangsstand der Hauptseite; die beiden Logo-Platzhalter werden beim Build aus der zentralen SVG-Datei ersetzt. Der Finanzierungsrechner liegt in `assets/financing.html`. Admin- und PDF-Bausteine liegen in `assets/`; der gemeinsame Build und die Versionsverarbeitung liegen in `.github/actions/build-site/action.yml` und `scripts/`.
- In der Anschlussfinanzierung heißen die drei Varianten „Zinssatz fällt“, „Zinssatz stabil“ und „Zinssatz steigt“. Die Beträge werden ohne Nachkommastellen angezeigt; „Zinssatz stabil“ ist gelb, „Zinssatz steigt“ rot.
- Die Projektdokumentation ist unter Admin → Layout als letzte Karte zum Herunterladen vorgesehen. Die PDF nutzt das vorhandene Berichtsbranding.
- Admin-Einstellungen werden produktiv mit „Global speichern“ über die API gespeichert und zurückgelesen. In der GitHub-Vorschau gilt „Lokal speichern“ rein browserlokal. Das Backend bleibt getrennt vom Frontend-Deployment.
- `assets/site-settings.json` enthält noch Platzhalterangaben zu Anbieter- und Impressumsdaten. Vor Bestätigung des öffentlichen Impressums müssen die freigegebenen Unternehmensdaten eingetragen werden.
- PDF-Berichte nutzen die gemeinsame Implementierung in `assets/pdf-reports.js` für Kopfbereich, Logo, Fußzeile und rechtliche Hinweise.

### Arbeitsrahmen für künftige Änderungen

- Dieses GitHub-Repository ist der maßgebliche aktuelle Quellstand. Vor Änderungen `develop` und den Stand auf `main` vergleichen; generierte `_site/`-Dateien nicht als Quelle bearbeiten. Rechner, Adminbereich und bestehende Funktionen bleiben erhalten, sofern eine Änderung sie nicht ausdrücklich betrifft.
- Die fünf Rechner bleiben über eigene Routen erreichbar. Neue oder geänderte Rechnerlogik muss Eingaben und gespeicherte Werte der übrigen Rechner erhalten. Finanzierungslogik und sonstige Formeln nicht stillschweigend vereinfachen oder ändern.
- Änderungen an der Hauptseite gehören in `source/index.html` bzw. in die aktiven gemeinsamen Generatoren; die eigenständige Finanzierungsseite liegt in `assets/financing.html`. Gemeinsame PDF-Berichte nutzen `assets/pdf-reports.js`. Release-Versionen werden ausdrücklich in `source/release-version.txt` festgelegt und weiterhin einheitlich normalisiert.
- Admin-Vorschauen und „Lokal speichern“ ändern nur den aktuellen Browser. Produktive globale Einstellungen werden über die autorisierte API gespeichert; `assets/site-settings.json` enthält gebündelte öffentliche Standardwerte, nicht den verbindlichen Live-Datenbankstand.
- Header, Sticky-Verhalten und Navigation sollen auf allen fünf Rechnern derselben gemeinsamen Höhen- und Scrolllogik folgen. Gemeinsame Layoutregeln bevorzugt in den gemeinsamen Header-Dateien pflegen und Sonderregeln nur ergänzen, wenn die Produktanforderung sie begründet.
- Buttons unter „Rechtliche Pflichtangaben“ (`.legal-section-links button` in `assets/admin.css`) sollen flach ohne 3D-Schatten oder abweichende Rahmen bleiben; der Radius beträgt 9 px. Beim Social-Setup Logo, Favicon und Apple-Touch-Icon getrennt behandeln; das Website-Logo steuert den gemeinsamen Header. Richtwerte: Favicon 32 × 32 px oder ICO, Apple-Touch-Icon PNG 180 × 180 px.
- Die Domain `www.neustart-immocheck.de` wird über STRATO ausgeliefert. Hauptdomain und www zeigen intern auf `/immocheck-web`; GitHub Pages veröffentlicht den Branch `develop` als getrennte Entwicklungsvorschau ohne produktives Backend. DNS nicht bei normalen Frontend-Veröffentlichungen verändern.
- Statistik bleibt zustimmungsabhängig. Finanz- und Objektdaten werden nicht an Google Analytics übermittelt. Bestehende serverseitige Anmeldung und zentrale Speicherung mit geschützter Konfiguration erhalten; Zugangsdaten nie in Frontend-Dateien aufnehmen.

## 2. Navigation und Layoutregeln

Die Navigation führt zu den fünf Rechnern Budget, Eigennutzung, Vermietung, Fix und Flip und Finanzierung. Die Rechner sind über eigene Pfade erreichbar. Beim nächsten Aufruf wird der zuletzt verwendete Rechner geöffnet; direkte Rechnerlinks bleiben möglich.

- Rechner nutzen eine gemeinsame Kopfzeile, Navigation, Aktionsleiste und Footer-Logik. `assets/stable-header.js`, `assets/stable-header.css` und `assets/header-layout.css` stabilisieren den Header.
- Die Inhaltsbreite des Finanzierungsrechners beträgt höchstens 640 px. Karten, Eingaben und Schaltflächen passen sich schmalen Ansichten an.
- Die Schaltflächen für fünf und zehn Jahre in der Zinskurve haben gleiche Breite und bleiben auch auf Mobilgeräten lesbar.
- PDF-Berichte verwenden A4-Hochformat. Der gemeinsame Kopfbereich ist seit V8.448 20 mm hoch bei x=10 / y=12 mm. Das kleinere Logo sitzt links, Titel und Untertitel mittig im Titelbereich und das Datum rechts mit Abstand. Die Fußzeile zeigt Domain links, Version und Berichtsreferenz mittig und Seite rechts innerhalb der Druckränder.
- Ergebniszustände sind zusätzlich zur Farbe beschriftet.
- Währungswerte im Finanzierungsrechner verwenden die deutsche Locale. Die Oberfläche rundet auf ganze Euro; Zwischenwerte werden ungerundet weiterverarbeitet.

## 3. CSS- und PDF-Regeln

- Admin → Layout bearbeitet Schriftfamilie, Grundschriftgröße, H1 bis H4 sowie Hintergrund-, Text-, Button-Hintergrund- und Button-Textfarben. Farben müssen sechsstellige HEX-Werte haben. Ein Kontrastwert wird angezeigt; unter 4,5:1 erscheint ein Hinweis.
- Rechnerbereiche haben flexible Grid-Layouts. Bei schmalen Ansichten wechseln Ergebnisboxen und Buttons in eine einspaltige Darstellung.
- Die Finanzierungs-KPI verwenden `.kpi` als Basis. Die zweite Anschlussfinanzierungsbox („Zinssatz stabil“) erhält einen gelben Hintergrund, die dritte („Zinssatz steigt“) einen roten. Beschriftungen bleiben lesbar; Zahlen verwenden tabellarische Ziffern.
- `assets/pdf-reports.js` stellt gemeinsame Funktionen für Dokumenterstellung, Header, Footer, Logo und Disclaimer bereit. Kopfbereich im Markenstandard Grün (Standard #075C55, aus Admin-Layout), kompaktes Logo auf weißem Feld, grüner Abschnittstitel mit feiner Linie, Footer mit Domain, Version, Berichtsreferenz und Seitenzahl. Neue PDF-Ausgaben sollen diese gemeinsame Implementierung verwenden.
- Alle fünf PDF-Berichte zeigen die Zusammenfassung und die Boxen „Wichtigste Ergebnisse auf einen Blick“ vor den Einzelpositionen. Der Abstand vom Zusammenfassungskasten zur Ergebnisse-Überschrift ist einheitlich; nach der letzten Ergebnisbox beginnt die Einzelaufstellung auf einer neuen Seite. Eine vorhandene Checkliste erhält eine eigene Seite direkt vor dem Disclaimer. Der Disclaimer beginnt auf einer eigenen Schlussseite und paginiert bei langen Rechtstexten weiter.
- Die README-PDF wird im Admin-Tab „Layout“ als letzte Karte mit direktem Downloadlink angeboten. Der Build kopiert sie in den veröffentlichten Dokumentationspfad.

## 4. Formeln und Berechnungsregeln

### 4.1 Gemeinsame Formeln

In den folgenden Formeln bedeutet \(P\) Kaufpreis, \(K\) Darlehen, \(S\) Verkaufspreis bzw. angenommener Marktwert, \(A\) Wohnfläche und \(M\) Monatszahl. Prozentwerte werden als Dezimalzahl eingesetzt, sofern eine Formel nicht ausdrücklich mit „Prozent ÷ 100“ arbeitet. Geldwerte werden nur für die Anzeige gerundet.

| Feld / Kennzahl | Erklärung | Formel / Rechenlogik |
|---|---|---|
| Preis je m² | Vergleich von Kaufpreis und Fläche | \(P / A\), sofern \(A > 0\). |
| Grunderwerbsteuer | Abhängig vom gewählten Bundesland | \(P \times Grunderwerbsteuersatz\). |
| Notar und Grundbuch | Prozentwert auf den Kaufpreis | \(P \times Notar-/Grundbuchsatz\). |
| Makler beim Kauf | Prozentwert auf den Kaufpreis | \(P \times Käuferprovision\). |
| Kaufnebenkosten | Summe der Erwerbskosten | Grunderwerbsteuer + Notar/Grundbuch + Makler beim Kauf. |
| Sanierung inkl. Puffer | Summe der Gewerke mit Reserve | \(Sanierungsbasis \times (1 + Puffer\% / 100)\). |
| Finanzierungsbasis | Kauf und Sanierung; Nebenkosten abhängig von der Checkbox | \(P + Sanierung\ inkl.\ Puffer + (Kaufnebenkosten,\ falls\ mitfinanziert)\). |
| Bruttodarlehen | Je nach Rechner | Eigennutzung: Finanzierungsbasis × Finanzierungsquote. Fix & Flip: eigenständiger Finanzierungsplan mit Eigenkapital und anteiliger Zinsfinanzierung (siehe 4.5). |
| Darlehen nach Eigenkapital | Rechnerspezifisch | Eigennutzung: angesetztes Darlehen aus Finanzierungsbasis und Quote; zusätzliches Darlehen getrennt. Fix & Flip: Deckung der auf Eigenkapital verbleibenden Projektkosten und kalkulierten Zinsen. |
| Monatlicher Zins zu Beginn | Prozentualer Monatszins auf den Kreditbetrag | \(K \times Zins\% / 1.200\). |
| Monatliche Tilgung zu Beginn | Prozentualer Monatsbetrag | \(K \times Tilgung\% / 1.200\). |
| Vereinfachte Monatsrate | Summe aus anfänglichem Zins und anfänglicher Tilgung | \(K \times (Zins\% + Tilgung\%) / 1.200\). |
| Laufende Kosten gesamt | Monatliche Kosten über die eingetragene Dauer | Monatskosten \(\times M\). |
| Laufende Modellzinsen | Eigennutzung und Fix & Flip | Monatliche Annuitätenprojektion: Zins = jeweilige Restschuld × Jahreszins / 12; Summe über die Laufzeit. |
| Tilgung im Projektmodell | Kumulierte Tilgung | Je Monat konstanter Anfangsratenbetrag abzüglich Zins, begrenzt auf verbleibende Restschuld; Tilgung senkt Restschuld und ist keine doppelte Projektkostenposition. |

Die Bundesländersteuersätze sind im Programm hinterlegt und bestimmen die Grunderwerbsteuer. Prozentwerte, Finanzierungsquoten und Laufzeiten werden auf nichtnegative Werte begrenzt, wo die Rechnerlogik dies vorsieht.

### 4.2 Budget

Der Budgetrechner ermittelt aus Haushaltswerten, laufenden Ausgaben und Finanzierungsannahmen eine tragbare Monatsrate und daraus einen orientierenden Immobilienpreis.

| Feld / Kennzahl | Erklärung | Formel / Rechenlogik |
|---|---|---|
| Haushaltsnettoeinkommen | Summe aus Beschäftigung, Rente, Unterstützung, Nebeneinkommen, Mieteinnahmen und sonstigem Einkommen | Summe der sechs Einkommensfelder. Ändert sich das Gesamteinkommen, wird das Beschäftigungseinkommen als Differenz zu den übrigen Komponenten angepasst. |
| Kindergeld | Zusätzliche monatliche Einnahme | Standardmäßig Kinderzahl \(\times 259 €\); manuell geänderter Wert bleibt erhalten. |
| Gesamte Einnahmen | Einnahmen für die Haushaltsrechnung | Haushaltsnettoeinkommen + Kindergeld. |
| Lebensmittel | Haushaltsausgabenvorschlag | Erwachsene \(\times 300 €\) + Kinder \(\times 160 €\); manuelle Eingabe kann den Vorschlag ersetzen. |
| Mobilität | Haushaltsausgabenvorschlag | Erwachsene \(\times 220 €\) + Kinder \(\times 40 €\). |
| Versicherungen | Haushaltsausgabenvorschlag | Erwachsene \(\times 120 €\) + Kinder \(\times 20 €\). |
| Telefon und Internet | Haushaltsausgabenvorschlag | \(80 € + \max(0,\ Erwachsene - 1) \times 20 € + Kinder \times 10 €\). |
| Freizeit | Haushaltsausgabenvorschlag | Erwachsene \(\times 150 €\) + Kinder \(\times 100 €\). |
| Kinderkosten | Haushaltsausgabenvorschlag | Kinder \(\times 150 €\). |
| Sonstige Ausgaben | Vorschlagswert | 150 €; kann manuell angepasst werden. |
| Bestehende Kreditraten | Monatliche Belastung aus anderen Krediten | Direkte Eingabe; wird zu den Ausgaben addiert. |
| Gesamte feste Ausgaben | Summe der Haushaltsausgaben | Summe Lebensmittel, Mobilität, Versicherungen, Telefon/Internet, Freizeit, Kinderkosten, bestehende Kredite und sonstige Ausgaben. |
| Finanzierungsreserve | Automatische Reserve des Rechners | \(\max(300 €,\ 10\% \times \max(0,\ Gesamteinnahmen - feste\ Ausgaben))\). |
| Frei verfügbares Monatsbudget | Betrag nach Ausgaben und Reserve | \(\max(0,\ Gesamteinnahmen - feste\ Ausgaben - Finanzierungsreserve)\). |
| Budgetanteil für Kreditrate | Anteil des freien Budgets, der maximal für die Rate angesetzt wird | Eingabewert in Prozent, begrenzt auf 0–100 %. |
| Maximal tragbare Kreditrate | Monatliche Rate nach Budgetanteil | Frei verfügbares Monatsbudget \(\times Budgetanteil\% / 100\). Der Rest ist zusätzlicher Puffer. |
| Max. Darlehen | Aus der tragbaren Rate und den angenommenen Sätzen | \(Monatsrate \times 12 / (Zins\% + Tilgung\%)\); bei Summe 0 wird 0 ausgegeben. |
| Eigenkapital verfügbar | Zusätzliches Eigenkapital im Gesamtbudget | Direkte Eingabe. |
| Gesamtbudget | Gesamtes rechnerisches Kaufbudget einschließlich Eigenkapital | Max. Darlehen + Eigenkapital. |
| Grunderwerbsteuer / Notar / Makler | Erwerbsnebenkosten als Anteil am Kaufpreis | Bundeslandsatz + Notar-/Grundbuchsatz + Makler-Kaufsatz. Diese drei Komponenten bilden den angezeigten Gesamtprozentsatz. |
| Sonstige Kosten | Zusätzlicher Kostenanteil, z. B. Renovierung, Umzug oder Möbel | Eingegebener Prozentsatz vom Immobilienpreis. |
| Max. Immobilienpreis | Preis, der nach Prozentanteilen noch ins Gesamtbudget passt | \(Gesamtbudget / (1 + Kaufnebenkosten\% + SonstigeKosten\%)\). |
| Kaufnebenkosten / sonstige Kosten in Euro | Umrechnung der Kostenanteile auf den Immobilienpreis | Immobilienpreis \(\times jeweiliger\ Prozentsatz\). |
| Zins- und Tilgungsanteil zu Beginn | Aufteilung der maximal tragbaren Rate | Zins = Darlehen \(\times Zins\% / 1.200\); Tilgung = \(\max(0,\ Monatsrate - Zins)\). |
| Restschuld nach 10, 20 oder 30 Jahren | Modell mit gleichbleibender Monatsrate | Bei Monatszins \(r=Zins\%/1.200\) und \(n=12 \times Jahre\): \(K(1+r)^n - Monatsrate \times ((1+r)^n-1)/r\), mindestens 0. Bei \(r=0\): \(\max(0,K-Monatsrate \times n)\). |

Familienstatus und Haushaltsgrößen steuern die Vorschläge und Darstellung. Wenn Ausgaben manuell eingegeben werden, bleiben sie unabhängig von später geänderten Haushaltsvorschlägen erhalten.

### 4.3 Eigennutzung

Die Eigennutzungsrechnung verwendet gemeinsame Erwerbs-, Sanierungs- und Finanzierungsformeln aus 4.1. Sie stellt Kauf und Sanierung für die Selbstnutzung dar. Die Ampel für Projektziele, persönlichen Steuersatz und Stressszenarien des Fix-und-Flip-Rechners wird in diesem Modus nicht verwendet.

| Feld / Kennzahl | Erklärung | Formel / Rechenlogik |
|---|---|---|
| Marktwert nach Sanierung | Angenommener oder aus Vergleichen abgeleiteter Wert | Gültige Vergleichseingaben haben Vorrang. Ohne Vergleiche wird der kalkulatorisch erforderliche Marktwert bei jeder Aktualisierung als Anfangsinvestition / 0,90 (10 % Wertpuffer) gesetzt. |
| Vergleich 1–3: Preis und Wohnfläche | Manuelle Vergleichsobjekte | Vergleichspreis je m² = Vergleichspreis / Vergleichsfläche; nur Paare mit Preis > 0 und Fläche > 0 zählen. |
| Geschätzter Marktwert heute | Hochrechnung aus Vergleichsobjekten | Arithmetischer Mittelwert der gültigen Vergleichspreise je m² \(\times\) Wohnfläche des Zielobjekts. |
| Orientierungsspanne | Unsicherheitsband um den geschätzten Marktwert | 1 Vergleich: ±10 %; 2 Vergleiche: ±7,5 %; 3 Vergleiche: ±5 %. |
| Abweichung Kaufpreis | Differenz zum geschätzten heutigen Marktwert | Euro = Kaufpreis − Marktwert; Prozent = Euro-Differenz / Marktwert. Unter −5 %: unter Vergleichsniveau; bis +5 %: im Bereich der eingegebenen Vergleichsangebote; bis +10 %: leicht erhöht; über +10 %: deutlich erhöht. |
| Energieeffizienzklasse | Kann den maximal vertretbaren Kaufpreis beeinflussen | Energieabschlag: Marktwert \(\times Klassenabschlag\). A+ bis D: 0 %; E: 3 %; F: 5,5 %; G: 8,5 %; H: 12,5 %. Energiebedarf in kWh/(m²·a) ist ein Informationswert und wirkt nicht direkt auf die Kostenrechnung. |
| Anrechenbare energetische Sanierung | Verhindert einen doppelten Abzug energetischer Gewerke | Summe Dach, Fassade, Wärmeerzeuger, Heizung und Fenster \(\times (1 + Puffer\% / 100)\). |
| Verbleibender Energieabschlag | Nur noch nicht durch energetische Gewerke abgedeckter Anteil | \(\max(0,\ Bruttoenergieabschlag - anrechenbare\ energetische\ Sanierung)\). |
| Maximal vertretbarer Kaufpreis | Kaufpreisgrenze nach Marktwert, Sanierung, Erwerbskosten und Energierisiko; bisherige Logik bis zur abgestimmten Lösung. | \(\max(0,\ (Marktwert - Sanierung\ inkl.\ Puffer - verbleibender\ Energieabschlag) / (1 + Erwerbsnebenkostenquote))\). |
| Differenz zum Marktwert nach Sanierung | Rechnerischer Wertpuffer bei einem späteren Verkauf | Marktwert − Kaufpreis − Kaufnebenkosten − Sanierung inkl. Puffer − Verkaufsmakler − weitere Verkaufskosten. Zinsen und laufende Kosten sind in dieser Kennzahl nicht abgezogen. |
| Monatliche Kreditrate | Anfangszins plus Anfangstilgung | Darlehen \(\times (Zins\% + Tilgung\%) / 1.200\). |
| Monatliche Gesamtbelastung | Kreditrate plus eingegebene laufende Kosten | Monatszins + Monatstilgung + laufende Kosten pro Monat. |

Baujahr, Grundstücksfläche, PLZ/Ort, Objektart und Zustand sind Angaben zur Einordnung oder Vorbereitung einer späteren Bewertungs-API. Sie beeinflussen die manuelle Vergleichsrechnung nicht direkt. Die Vergleichsobjekte werden derzeit gemittelt; die Oberfläche nennt den angezeigten Wert „Ø Vergleichspreis“.

### 4.4 Vermietung

Die Vermietung berechnet laufende Einnahmen, nicht umlagefähige Eigentümerkosten und eine vereinfachte Finanzierung. Die gesamte Hausgeldzahlung wird angezeigt bzw. erläutert, aber nur der eingegebene nicht umlagefähige Anteil fließt in die Kosten ein.

| Feld / Kennzahl | Erklärung | Formel / Rechenlogik |
|---|---|---|
| Kaufpreis je m² / Nettokaltmiete je m² | Einheitspreise zur Einordnung | Kaufpreis bzw. Monatsnettokaltmiete / Wohnfläche, sofern Fläche > 0. |
| Grunderwerbsteuer | Bundeslandsatz auf den Kaufpreis | Kaufpreis \(\times\) Bundeslandsatz. |
| Notar und Makler | Eingegebene Prozentsätze auf den Kaufpreis | Kaufpreis \(\times (Notar\% + Makler\%)\). |
| Kaufnebenkosten | Summe der Erwerbskosten | Grunderwerbsteuer + Notar/Grundbuch + Makler beim Kauf. |
| Gesamtinvestition | Kaufpreis, Erwerbsnebenkosten und Modernisierung | Kaufpreis + Kaufnebenkosten + einmalige Modernisierung inkl. Puffer. |
| Eingesetztes Eigenkapital | Tatsächlich angesetzter Anteil des eingegebenen Eigenkapitals | \(\min(Eigenkapital,\ Gesamtinvestition)\). |
| Darlehen | Verbleibender Finanzierungsbedarf | \(\max(0,\ Gesamtinvestition - eingesetztes\ Eigenkapital)\). |
| Mietausfall / Leerstand | Sicherheitsabschlag auf die Nettokaltmiete | Eingabe in Prozent, auf höchstens 95 % begrenzt. Effektive Miete = Nettokaltmiete \(\times (1 - Abschlag)\). |
| Eigentümerkosten pro Monat | Kosten, die nicht auf den Mieter umgelegt werden | Nicht umlagefähiges Hausgeld + Verwaltung + zusätzliche Instandhaltung + sonstige Vermieterkosten. Hausgeld gesamt wird nicht zusätzlich addiert. |
| Kreditrate | Vereinfachte anfängliche Zins- und Tilgungsrate | Darlehen \(\times (Zins\% + Tilgung\%) / 1.200\). |
| Cashflow pro Monat | Einnahmen nach Ausfall, Eigentümerkosten und Finanzierung | Effektive Miete − Eigentümerkosten − Kreditrate; vor Steuer. |
| Bruttomietrendite | Jahresnettokaltmiete bezogen auf den Kaufpreis | Nettokaltmiete pro Monat \(\times 12 / Kaufpreis\). Ohne Mietausfall-Abzug. |
| Nettomietrendite | Nettoertrag vor Finanzierung bezogen auf die Gesamtinvestition | (Effektive Jahresmiete − jährliche Eigentümerkosten) / Gesamtinvestition. |
| Rendite auf Eigenkapital | Jährlicher Cashflow bezogen auf angesetztes Eigenkapital | Cashflow pro Monat \(\times 12 / eingesetztes\ Eigenkapital\). |
| Kaufpreisfaktor | Kaufpreis in Jahresnettokaltmieten | Kaufpreis / (monatliche Nettokaltmiete \(\times 12\)). |
| Tilgung / Vermögensaufbau | Rechnerische Tilgung im ersten Jahr | Darlehen \(\times Tilgung\% / 100\). |
| Break-even-Nettokaltmiete | Miete, bei der der modellierte Cashflow 0 € beträgt | (Eigentümerkosten + Kreditrate) / (1 − Mietausfallquote). |

Die Modernisierungsgewerke starten in der Vermietung bei 0 €. Graue Richtwerte werden erst durch „Vorschlag übernehmen“ Teil der Rechnung. Die zusätzliche Instandhaltung wird standardmäßig mit 1,50 €/m² Wohnfläche und Monat vorgeschlagen; eine manuelle Änderung bleibt bestehen. Baujahr und Grundstücksfläche dienen nur der Objektbeschreibung.

Die Ampel beschreibt ausschließlich den monatlichen Cashflow: ab 0 € positiv, von −100 € bis unter 0 € nahe am Break-even, unter −100 € negativ. Einkommensteuer, AfA, Mietsteigerungen, Wertentwicklung, Instandhaltungsbedarf über den gewählten Ansatz hinaus und Bankkonditionen sind nicht vollständig modelliert.

### 4.5 Fix und Flip

Fix und Flip verbindet Kauf, Sanierung, Projektdauer, Finanzierung, Verkaufskosten und Verkaufserlös. `flipFinancingPlan` verwendet dieselbe monatliche Annuitätenprojektion wie `annuityProjection`. Vor Zinsen C = Kaufpreis + Modernisierung + Erwerbskosten + Haltekosten. Mit verfügbarem Eigenkapital E und Zinsfaktor f der Projektion ist der Kredit max(0, C − E)/(1 − f), soweit der Nenner positiv ist. Die tatsächliche Finanzierungsquote ist Kredit/Kaufpreis; Zinsen werden auf sinkender Restschuld berechnet. Der Stresstest gehört ausschließlich zu Fix & Flip (nicht Eigennutzung).

| Feld / Kennzahl | Erklärung | Formel / Rechenlogik |
|---|---|---|
| Kaufpreis je m² | Kaufpreis im Verhältnis zur Wohnfläche | Kaufpreis / Wohnfläche, sofern Wohnfläche > 0. |
| Verkaufspreis nach Sanierung | Manuelles Verkaufsziel oder kalkulatorischer Wert | Wenn kein positiver manueller Wert eingegeben ist: \(Kosten\ vor\ Verkaufsmakler / (1 - Zielmarge - Verkaufsmaklerquote)\). Ist der Nenner ≤ 0, wird 0 angesetzt. |
| Zinsen gesamt | Finanzierung über die Projektdauer | Summe der monatlich auf die jeweilige Restschuld berechneten Zinsen. |
| Tilgung gesamt | Rückzahlung im Annuitätenmodell | Summe der monatlichen Tilgung, begrenzt durch die Restschuld; kein zusätzlicher Projektaufwand. |
| Laufende Kosten gesamt | Monatliche Haltekosten über das Projekt | Laufende Kosten pro Monat \(\times Monate\). |
| Makler beim Verkauf | Verkaufskosten als Anteil am Verkaufspreis | Verkaufspreis \(\times Verkaufsprovision\% / 100\). |
| Projektkosten | Modellierte Erwerbs-, Umbau-, Finanzierungs- und Verkaufskosten | Kaufpreis + Kaufnebenkosten + Sanierung inkl. Puffer + Zinsen + laufende Kosten + Verkaufsmakler + weitere Verkaufskosten. |
| Projektgewinn | Ergebnis vor persönlicher Steuer | Verkaufspreis − Projektkosten. |
| Gewinn nach Steuer | Vereinfachte Steuer auf positive Gewinne | Gewinn − \(\max(0,\ Gewinn \times persönlicher\ Steuersatz\% / 100)\). Bei Verlust wird keine Steuererstattung berechnet. |
| Marge | Gewinnanteil am Verkaufspreis | Projektgewinn / Verkaufspreis. |
| Eigenes Geld im Projekt | Rechnerisch eingesetztes Eigenkapital | Minimum aus verfügbarem Eigenkapital und errechnetem Eigenkapitalbedarf (Projektkosten vor Verkauf inkl. Zinsen abzüglich Darlehen). |
| Rendite auf eigenes Geld | Gewinn im Verhältnis zum benötigten Eigenkapital | Projektgewinn / eigenes Geld im Projekt; bei 0 € Eigenkapital wird 0 angezeigt. |
| Nullpunkt Verkauf | Verkaufspreis, bei dem der Gewinn 0 € erreicht | \((Projektkosten - Verkaufsmakler) / (1 - Verkaufsprovisionquote)\). |
| Sicherheitspuffer | Abstand des Verkaufspreises zum Nullpunkt | \((Verkaufspreis - Nullpunkt) / Verkaufspreis\). |
| Ziel-Gewinn | Mindestgewinn vor persönlicher Steuer | Vergleichswert für die Ampel und Abzug im maximal sinnvollen Kaufpreis. |
| Ziel-Marge | Zielwert als Anteil am Verkaufspreis | Gewinn / Verkaufspreis. Wird auch beim kalkulatorischen Verkaufspreis verwendet. |
| Max. eigenes Geld | Persönliche Obergrenze für gebundenes Eigenkapital | Ändert keine Kennzahl; markiert das Ziel als verfehlt, wenn eigenes Geld im Projekt darüber liegt. |
| Mindest-Rendite | Gewünschte Rendite auf eingesetztes Eigenkapital | Ändert keine Kennzahl; Vergleich von ROI und eingegebenem Mindestwert steuert die Zielprüfung. |
| Maximal sinnvoller Kaufpreis | Kaufpreis-Obergrenze | Rechnerischer Grenzwert aus Zielgewinn, Zielmarge, Projektkosten, konkretem Finanzierungsplan und Verkaufspreis; tatsächliche Implementierung `model`/`flipFinancingPlan` ist maßgeblich. |
| Stress-Test Verkauf | Neu berechneter Gewinn bei niedrigerem Verkaufspreis | Verkaufspreis \(\times (1 - Stresswert\%/100)\); alle verkaufsabhängigen Kosten werden neu berechnet. |
| Stress-Test Sanierung | Neu berechneter Gewinn bei höherer Sanierungsbasis | Sanierungsbasis \(\times (1 + Stresswert\%/100)\); anschließend greift der Sanierungspuffer erneut. |

Baujahr, Grundstücksfläche, Energiebedarf und PLZ/Ort haben im Fix-und-Flip-Rechenmodell keine direkte mathematische Wirkung. Die Energieeffizienzklasse beeinflusst nur den Eigennutzungs-Kaufpreischeck.

### 4.6 Anschlussfinanzierung

Die Szenarien setzen die am Ende des Betrachtungszeitraums berechnete Restschuld und die eingestellte neue Anfangstilgung an. Sie sind Belastungsvarianten, keine Zinsprognosen.

| Szenario | Szenariozins | Angezeigte Monatsrate |
|---|---:|---:|
| Zinssatz fällt | eingestellter Sollzins − 1,5 Prozentpunkte | Restschuld \(\times (Szenariozins\% + Tilgung\%)/1.200\) |
| Zinssatz stabil | eingestellter Sollzins | Restschuld \(\times (Szenariozins\% + Tilgung\%)/1.200\) |
| Zinssatz steigt | eingestellter Sollzins + 2 Prozentpunkte | Restschuld \(\times (Szenariozins\% + Tilgung\%)/1.200\) |

Die Beträge werden als EUR ohne Nachkommastellen formatiert. Der Szenariozins wird zusätzlich ausgegeben. Während der ersten Zinsbindung sind Sondertilgungen jährlich am Jahresende berücksichtigt; für die Anschlussperiode nimmt der Hinweis konstante Rate und konstanten Zins an, ohne zusätzliche Sondertilgungen, Gebühren oder weitere Zinsänderungen.

### 4.7 Historische Hypothekenzinsen

Die Grafik zeigt bundesweite monatliche Effektivzinsen aus der Bundesbank-MFI-Zinsstatistik für Wohnungsbaukredite mit 1–5 und 5–10 Jahren anfänglicher Zinsbindung. Angezeigt werden rollierende zehn Jahre bis zum jüngsten verfügbaren Monatswert. Die Zeitreihe wird nach Möglichkeit aus dem veröffentlichten lokalen Datensatz gelesen und bei Bedarf direkt von der Bundesbank abgerufen. Fehlende Datenblöcke werden ausgelassen.

Der Finanzierungsrechner verwendet den eingestellten Sollzins. Die historischen Reihen zeigen Effektivzinsen und dienen nur zur Orientierung. Die Schaltflächen übernehmen den jüngsten Monatswert der passenden Zinsbindungsreihe in das Sollzinsfeld; sie erzeugen keine Zinsprognose.

## 5. Standardwerte und Eingaben

| Bereich | Repository-Stand |
|---|---|
| Finanzierungsrechner – Darlehen | 300.000 € |
| Sollzins p. a. | 4,01 % |
| Anfangstilgung p. a. | 1,5 % |
| Sondertilgung p. a. | 0 % |
| Laufzeit für dein Darlehen | 10 Jahre |
| Budget – persönliche Beispielangaben | Nettoeinkommen, Einkommenskomponenten, Kindergeld und Eigenkapital starten neutral bei 0; Single, 1 Erwachsener, 0 Kinder. Haushaltsausgaben werden aus Vorschlägen vorbelegt. |
| Budget – Finanzierung | Ort standardmäßig Hamburg; Notar/Grundbuch 2 %, Makler beim Kauf 0 %, sonstige Kosten 5 %, Budgetanteil der Monatsrate 75 %. |
| Eigennutzung / Fix und Flip – Ort | Hamburg, PLZ/Ort 20095 Hamburg als voreingestellte Ortsangabe. |
| Vermietung | Bundesland Hamburg; Zinssatz 4 %, Tilgung 1,5 %, Notar 2 %, Makler 0 %, Mietausfall 2 %, Modernisierung und laufende Kosten starten bei 0 €. |
| Fix und Flip – Zielwerte | Zielgewinn 40.000 €, Zielmarge 10 %, max. eigenes Geld 100.000 €, Mindest-Rendite 25 %, persönlicher Steuersatz 42 %. |

Weitere Felder verwenden die Startwerte in der jeweiligen Quellkomponente. Benutzereingaben werden lokal im Browser gespeichert und können daher nach dem ersten Aufruf von den ursprünglichen Standardwerten abweichen.

## 6. Build, Tests und Veröffentlichung

Der Workflow `.github/workflows/strato-production.yml` läuft ausschließlich nach manuellem Start auf `main`; ein Push allein veröffentlicht nicht. Der gemeinsame Build in `.github/actions/build-site/action.yml` erzeugt die Website und prüft Rechner, PDFs, PHP-Regeln, Browsernavigation, Metadaten und Assets. Anschließend prüfen SFTP-/Rückwegtests sowie Apache-Integration die Auslieferung. Der Workflow lädt das Frontend in ein separates Release-Verzeichnis und prüft es in einer geschützten Vorschau. Anschließend aktiviert er das Release atomar und prüft die öffentliche Website. Schlägt diese Prüfung fehl, aktiviert er das vorherige Release erneut. API, private Konfiguration und Datenbank bleiben erhalten. GitHub Pages veröffentlicht `develop` automatisch als getrennte Vorschau mit Projekt-Unterpfad, noindex und deaktiviertem Backend; erst die Übernahme nach `main` veröffentlicht auf STRATO. Der isolierte Test-Upload `strato-stage.yml` aktiviert keine Website. Der verbindliche Ablauf steht in [STRATO-DEPLOYMENT.md](STRATO-DEPLOYMENT.md).

Für die Anschlussfinanzierung enthält `scripts/verify_finance_updates.js` Prüffälle für Monatsrate, Restschuld, Sondertilgung, Null-Darlehen, Ergebnisfarben, Downloadkarte und PDF-Datei. Ein Prüffall nutzt 300.000 € Darlehen, 4 % Sollzins, 2 % Tilgung und 5 % Sondertilgung über zehn Jahre. Der Release-Vertrag in `scripts/release_contract.py` leitet die sichtbare Versionsnummer aus der zentralen `source/release-version.txt` ab.

### Mieterabrechnung mit mehreren Mietzeiträumen

Die Abrechnung übernimmt die Mietverhältnisse einer gespeicherten Einheit. Sie zeigt belegte und leerstehende Zeiträume, eine Vermieterübersicht und eine Vorschau je Mietverhältnis. Kalendertage und Gradtagsgewichte verteilen vorliegende Wohnungskosten einschließlich der Leerstandsanteile. Rundungsreste gehen je Position an die größten Cent-Bruchteile. Ungeklärte Verbrauchs- oder personenbezogene Schlüssel werden als offen markiert. Tatsächliche Vorauszahlungen lassen sich je Mietverhältnis und Abrechnungsperiode erfassen und lokal speichern. Bestehende Entwürfe und archivierte Abrechnungen behalten ihre Speicherstruktur.

Für Verbrauchskosten lassen sich die aus Zwischenablesungen ermittelten Verbrauchsmengen je Miet- und Leerstandszeitraum hinterlegen. Fehlende Mengen lassen die betroffene Position offen. Der PDF-Import nutzt verwertbaren eingebetteten Text und fällt für andere Seiten auf OCR zurück. Eine nicht erkannte oder abgebrochene Übernahme behält den bisherigen Entwurf. CSV-Trennzeichen werden anhand der Überschriften und konsistenter Spaltenzahlen erkannt. Der Tabellenimport prüft Daten und Kostenpositionen vor der Übernahme.

Der E-Mail-Versand ist implementiert; eine produktive Versandabnahme und vollständige Abnahme mit realen PDF-/Excel-Belegen wurden im Freeze-Abgleich nicht ausgeführt. Die Rechen- und Importtests laufen mit `node scripts/test_settlement_timeline.cjs`. Der Chromium-Test `scripts/verify_settlement_browser.cjs` prüft Einzelvorschau, Vorauszahlungen, lokales Archiv, Druck/PDF, CSV und den Erhalt des Entwurfs bei einer fehlgeschlagenen Erkennung.

### Fachdatenaustausch und Sicherungen – Freeze-Abgleich 30.12.2026

Die aktuellen Excel-Stammdaten- und Einzelabrechnungsvorlagen (V5) sowie ZIP V2 wurden mit synthetischen Testdaten abgeglichen. Berücksichtigt sind interne Kennungen, Kontaktrollen, Zähler, Finanzierungen mit mehreren Krediten und Sondertilgungen, WG- und datierte Haupt-/Untermietkonditionen, archivierte Abrechnungen und separate Heizkosten-PDF-Anlagen. Alte Formate bleiben lesbar, soweit sie in den Kompatibilitätstests abgedeckt sind. Im Freeze-Kandidaten wurden vier Randfälle abgesichert: keine nicht zurückimportierbaren Excel-Exporte oberhalb der 10-MB-Grenze; tatsächliche entpackte ZIP-Größen begrenzen und mit deklarierten Größen vergleichen; Dateiintegrität über CRC32 prüfen (zusätzliche SHA-256-Prüfung für die V2-Anlagen bleibt); nicht unterstütztes Excel-1904-Datumssystem mit verständlichem Fehler ablehnen statt Datumswerte still zu verschieben. Normal entwickelte Excel-/ZIP-Dateien bleiben kompatibel.

Lokal erfolgreiche Prüfungen: `test_extended_master_workbook.cjs`, `test_individual_billing_xlsx.cjs`, `test_current_master_template.cjs` mit aktuellen Vorlagen, `test_settlement_document_import.cjs`, `test_export_filenames.cjs` und Kontaktmigrationsprüfungen. Der Browser-Regressionsfall prüft das normale 1900- und das nicht unterstützte 1904-Datumssystem. Im [MariaDB-Job 163388550674](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52786512225/job/163388550674) des erfolgreichen Funktionslaufs wurden verschlüsselte persönliche und administrative Roundtrips inklusive binärer PDFs, Kontotrennung, drei Backup-Scopes, einmaligem Faktor, Passphrase-/Manipulations-/Konflikt-/Löschschutz, Multipart-Reihenfolge und unterbrochener Wiederherstellung bestätigt. Alle 20 kanonischen Tabellen wurden in synthetischen API-Pfaden geprüft. Keine echte Kunden- oder Produktivdatenbank wurde hierfür verwendet; die abschließende CI des Sammelquellbaums steht noch aus.

Der Fachdatenaustausch ist kein Ersatz für die verschlüsselte vollständige Sicherung. Persönliche Sicherungen bleiben kontobezogen; administrative Website- und Vollsicherungen sind getrennt. Die temporären Budget-Statistik-Fenster werden nicht gesichert. Ohne ausdrücklich bestätigte aktuelle vollständige Sicherung, Wiederherstellungsweg und Live-Freigabe keine produktive Mutation. Details: [Datensicherung](DATENSICHERUNG.md) und [Datenarchitektur-Abnahme](ABNAHME-IMMO-DATENARCHITEKTUR.md).

## 7. Offene Aufgaben (vor dem Einfrieren des Stands)

| Priorität | Aufgabe / Status |
|---|---|
| Hoch | V8.449: finalen exakten Quellbaum auf Develop testen, öffentliche Vorschau prüfen, STRATO-Freigabe getrennt bestätigen. |
| Hoch | Produktive Rechtstexte und Consent-/Tag-Konfiguration rechtlich bzw. technisch freigeben. Editierbarkeit ersetzt keine Rechtsprüfung. |
| Hoch | Aktuelle vollständige Datensicherungen und Wiederherstellungsweg für reale Betriebsfälle prüfen; keine Wiederherstellung realer Daten ohne getrennte Freigabe. |
| Hoch | Export/Import: aktuelle Vorlagen und Roundtrips lokal bestätigt, vier Randfälle korrigiert und mit Regressionstests abgesichert. Abschlussprüfung des exakten Sammelstands über CI; keine reale Wiederherstellung. |
| Mittel | Rechenlogik über aktuelle automatisierte Testfälle und Fachabnahme fortlaufend bestätigen; ältere Feldtabellen nicht als Rückwärtsvorgabe verwenden. |
| Mittel | Weitere historische CSS-/Build-Kompatibilitätsreste nur nach Erreichbarkeitsnachweis und Regressionstest entfernen. Keine pauschale Löschung von Tests oder Migrationscode. |
| Mittel | Last-/Kapazitätsabnahme auf Zielgröße >100.000 Konten planen und messen; bisherige isolierte Tests sind keine Garantie dieser Kapazität. |
| Produktentscheidung | Bezahllogik/Stripe, PDF-Preise und Leistungsumfang vor Implementierung abschließend festlegen. |

## Historische Strukturprüfung vom 4. November 2026 (nicht aktueller Release-Stand)

Die fünf Rechnerkennungen werden in `assets/calculators.json` zentral geführt und von der einheitlichen Navigation verwendet. Die Kennungen bleiben `budget`, `own`, `rent`, `flip` und `finance`; bestehende Speicher- und Statistikkonventionen bleiben kompatibel. Der aktive Rechner ist über `data-calculator` und `NICCalculators.active` erkennbar. Der Finanzierungsmodul-Code wird beim Build in eine eigene JavaScript-Datei ausgelagert und vor der Navigation geladen.

Der PHP-Unterbau für Konten, Einstellungen und Statistiken liegt bereits unter `server/webspace/`; dies belegt noch keine erfolgreiche Installation auf dem produktiven Webspace. Die Formeln sind weiterhin JavaScript. Die Übertragung der Formeln, eine einheitliche serverseitige Rechteprüfung je Rechner und Zahlungsintegration sind weitere Migrationsschritte. Die aktuelle Strukturänderung stellt keine abgeschlossene PHP-Migration dar.

Bereinigung: Die parallele Routentabelle der Navigation wurde durch die zentrale Registrierung ersetzt. Historische Patches werden vom Workflow vielfach weiterhin ausgeführt und sind daher nicht pauschal löschbar. Ein Repository wurde nicht gelöscht. Der bestehende PDF-Dokumentationsstand muss beim abschließenden Dokumentationslauf neu erzeugt werden; dieser Markdown-Nachtrag ist bis dahin der neuere Stand.


CSS-Zwischenstand: Statische Inline-Blöcke werden nach `shared`, `budget`, `own`, `rent` und `flip` in wiederverwendbare CSS-Dateien ausgelagert. Der Build behält die ursprünglichen Einfügepositionen und damit die Kaskadenreihenfolge bei. Laufzeitgesteuerte Styles bleiben bestehen. Finanzierung wird im gemeinsamen Dokument gerendert; eindeutig benannte IDs und auf den Rechner begrenzte Sonderregeln verhindern Kollisionen. Diese technische Auslagerung ersetzt noch nicht die vollständige semantische Konsolidierung aller historischen Regeln. Es werden weder fünf vollständige Kopien des gemeinsamen CSS noch neue überschreibende Korrekturregeln angelegt.


### CSS-Bereinigung vom 4. November 2026

Der neue Cleaner entfernt leere Regeln, vollständig wiederholte Angaben und überholte feste Größenangaben bei identischem Selektor und identischen Medienbedingungen. Er berücksichtigt die Priorität von `!important`, erhält unterschiedliche Bildschirmbedingungen sowie komplexe Werte und Fallbacks. Zwölf gezielte Tests prüfen unter anderem Priorität, ungültige spätere Werte, Strings mit Semikolon und Kontextgrenzen. Der Browservergleich rekonstruiert die ursprünglichen Regeln auch aus fingerprinteten Dateinamen und vergleicht alle fünf Rechner bei 320, 390 und 1440 Pixeln. Die Bereinigung gilt für die statischen Inline-Styles; sie ist kein pauschales Entfernen aller historischen Build-Skripte.


### Aktualisierung der Finanzierungseinbindung

Auf Wunsch ist die gesonderte JavaScript-Ausgabedatei `calculator-finance.js` zurückgenommen. Die Finanzierungsfunktion liegt wieder im gemeinsamen Rechnercontroller mit zentraler Registrierung und Navigation. Der zusätzliche globale Einstiegspunkt entfällt. Die Finanzierungsformeln und der bisherige isolierte Formularcontainer bleiben bestehen. Eine weitere Zusammenführung historischer Speicher- und PDF-Implementierungen ist damit noch nicht abgeschlossen.

### Offene Aufgabe: Eigenheim – Marktwert und maximal vertretbarer Kaufpreis

[Issue #252](https://github.com/TheRealKaio/fixflip-kalkulator/issues/252). Die bestehende Berichtsfunktion bleibt auf ausdrücklichen Wunsch erhalten. Ohne gültige Vergleiche leitet V8.321 den Marktwert aus Kaufpreis, Nebenkosten und Modernisierung / 0,90 ab; wird die daraus berechnete Kaufpreisgrenze wieder als Kaufpreis eingegeben, ändert sich deshalb erneut der Marktwert und die Grenze. Die unabhängige Marktwertbasis, mögliche Bewertungs-/Marktdaten-APIs und eine mathematisch stabile Herleitung sind vor einer Änderung zu prüfen und abzustimmen. Dieser Punkt ist ungelöst; keine Marktwert- oder Kaufpreisempfehlung ableitbar.

### Mietpreisorientierung – Entwicklung V8.450 (30.12.2026)
V8.449 wurde am 30.12.2026 per STRATO-Workflow 52848942089 live bestätigt.
V8.450 ist eine getrennte Entwicklung, keine Live-Freigabe. Die
[Mietdaten-Dokumentation](MIETDATENMODUL.md) beschreibt den geprüften,
reproduzierbaren Datenstand (16 Bundesländer, 400 historische Kreise,
8.092 PLZ-Zuordnungen), regionale Rückfallebenen und Quellen. Die zusätzliche
PLZ bleibt optional. Mietvorschläge werden erst ausdrücklich übernommen;
der nicht umlagefähige Hausgeldanteil ist ein überschreibbarer Vorschlag.
Keine Änderung an Eigennutzung/Marktwert, Zahlungslogik, Benutzerstatistik
oder produktiver Datenbank.

### Standortfeld – Entwicklung V8.451 (31.12.2026)
V8.450 hat den vollständigen GitHub-Testlauf 52854384697 bestanden und ist in der Entwicklungsvorschau erreichbar; STRATO bleibt V8.449. V8.451 vereinheitlicht das Standortfeld für Eigenheim, Fix & Flip und Vermietung. Die PLZ bleibt optional, wird je Rechner getrennt gespeichert und nur in Vermietung als Mietdatenfilter verwendet. Budget bleibt ohne PLZ; kein automatischer Kaufmarktwert und keine Änderung der bisherigen Kaufpreislogik.

### Mietvorschlag – Entwicklung V8.452 (31.12.2026)
V8.451 hat GitHub-Testlauf 52861807613 vollständig bestanden. In V8.452 wird eine verfügbare regionale Mietorientierung bei vorhandener Wohnfläche automatisch, editierbar und sichtbar als „(Regionaler Mietrichtwert)“ in die monatliche Nettokaltmiete eingetragen. Manuelle Werte haben Vorrang; keine Änderung an den übrigen Rechnern. Die Quellenangaben bleiben zugänglich, in PDFs wird automatisch angesetzte Orientierung ausdrücklich gekennzeichnet. Keine Live-Freigabe.

### Vermietungsergebnis – Entwicklung V8.453 (31.12.2026)
V8.452 hat den GitHub-Testlauf 52863764566 bestanden; Vorschau erreichbar und STRATO unverändert V8.449. V8.453 ordnet die neun Ergebniskacheln nach bestätigter Variante B: Mietvergleich, Kaufpreisfaktor/Cashflow, drei Renditen, Tilgung. Die Quelle verschwindet bei manueller Mietangabe aus dem Eingabefeld, bleibt im Ergebnis und PDF nachvollziehbar. Kein Duplikat der Break-even-Kachel, keine neue Rechenformel oder Live-Freigabe.

### Ergebnislayout – Prüfkorrektur V8.454 (31.12.2026)
Der V8.453-Testlauf 52866017964 hat zwei zusätzliche Layoutprüfungen nicht bestanden: Monats-Einheit folgte nicht einer der zentralen Admin-Schriftgrößen; die allgemeine Prüfung einzelner Restkacheln berücksichtigte die ausdrücklich gewünschte vollbreite Tilgungszeile und Vergleichsgruppe nicht. V8.454 ordnet die Einheit der Hinweisgröße zu und prüft die exakte bestätigte Mietvergleichsstruktur (3/2/3/1) mit vollständiger Breite der ersten und letzten Zeile. Keine Lockerung der übrigen Layoutregeln, keine Rechenänderung.

### Lokale Mietdaten V8.455 (31.12.2026)
Hamburg und Berlin erhalten unabhängige geografisch zugeordnete städtische
Teilmärkte zusätzlich zur Kreis-/Landesbasis; siehe docs/MIETDATENMODUL.md.
Keine Änderung anderer Kalkulatoren, Datenbank oder Produktionssystem.
Weitere Großstädte und Ballungsräume werden bei geprüfter Quelle ergänzt.

### Standortfeld V8.456 (31.12.2026)
Gemeinsames PLZ-Feld in Eigennutzung, Vermietung und Fix & Flip erhält mehr
Platz und größere Löschtaste; nur Layout, keine Mietdaten- oder Rechenänderung.

### Rechnerfeld-Standard V8.457 (31.12.2026)
Sieben berechnete Formularfelder übernehmen den gemeinsamen Steuerungsradius
und die rechte Maßeinheit. Berechnete Preise/Zwischensummen mit zwei
Nachkommastellen; editierbare Geld-, Flächen-, Energie- und Prozentfelder
erhalten eine nicht destruktive deutsche Dezimaldarstellung außerhalb des
Fokus. Rechendaten, Berichte, Datenbank und Mietquellen unverändert.

### Rechnerfeld-Ausrichtung V8.458 (31.12.2026)
Der V8.457-Vorschautest 52942263393 erkannte die umbenannte Quadratmeterpreis-Beschriftung nicht mehr. Die gemeinsame Ausrichtung der vier Objektfelder wird nun über ihre unveränderten Feld-IDs statt über Beschriftungen gesteuert; alle drei Objekt-Rechner werden darauf geprüft. Keine Rechen- oder Datenänderung.

### Rechtsbündige Preis- und Mietfelder V8.459 (31.12.2026)
V8.458 hat GitHub-Run 52944581968 erfolgreich bestanden. Die Objekt-Quadratmeterpreise in Eigennutzung, Vermietung und Fix & Flip sowie beide Nettokaltmietfelder zeigen rechtsbündige Zahlen mit zwei Nachkommastellen; der monatliche Mietbetrag trägt die Einheit €/Mtl. im Feld statt des Zusatzes in der Beschriftung. Die übrigen Rechner werden erneut auf Einheiten und Nachkommastellen geprüft.

### Mobile Zahlenausrichtung und fachgerechte Genauigkeit V8.460 (31.12.2026)
V8.459 hat Run 52947047799 bestanden. In V8.460 sind mobile Zahlenwerte in allen fünf Rechnern rechtsbündig (auch Querformat), bei Einheiten mit gemessenem 5-Pixel-Abstand. PLZ rechtsbündig, inklusive führender Null. Kauf-, Verkaufs-, Finanzierungs-, Eigenkapital- und einmalige Kostenbeträge werden als ganze Euro angezeigt; laufende Beträge einschließlich Nettokaltmiete, Flächen-/Quadratmeterpreise und Prozentsätze behalten zwei Nachkommastellen. Bei Tablet/Desktop bleibt bestehende Ausrichtung bis auf die vereinbarte PLZ und den kompakten Abstand schon rechtsbündiger Felder unverändert. Kein Eingabe- oder Rechenwert geändert.
Die Vermietungskennzahl heißt einheitlich „Cashflow pro Monat“ (Kachel, Kontextansicht und PDF). Kein Rechenwechsel.

### Vermietungs-Cashflow und Mietausfall V8.461 (31.12.2026)
Das Mietausfall-/Leerstandsrisiko wird sowohl auf die Nettokaltmiete als auch auf die Erstattung des umlagefähigen Hausgeldes angewandt. Die Hauptkennzahl einschließlich Ampel, Netto- und Eigenkapitalrendite sowie Break-even nutzt den gewichteten, erwarteten Monats-Cashflow. Zwei Vergleichswerte zeigen den Cashflow bei regulärer Vermietung (0 % Ausfall) und bei vollständigem Einnahmeausfall (100 %; kein erreichbarer Break-even). Der vollständige Hausgeldvorschuss bleibt konservativ angesetzt; verbrauchsabhängige Kosten können im Leerstand niedriger sein. Weitere umlagefähige Betriebskosten außerhalb des erfassten Hausgeldes, z. B. separat abgerechnete Grundsteuer, werden ohne eigenes Eingabefeld nicht separat abgebildet. Der PDF-Bericht weist verlorene Umlageerstattung und die drei Szenarien aus. Keine Änderung der übrigen Rechner oder produktiven Daten.

### Gemeinsame ABC-Kachel-Infos V8.462 (31.12.2026)
In allen fünf Rechnern erscheint rechts oben ein i, sofern ein Kacheltitel tatsächlich auf einen vorhandenen Immobilien-ABC-Datensatz verweist. Unterstrichener Titel und i öffnen dieselbe beim Klick aktuell aus dem zentralen ABC gelesene Erklärung mit identischem Formelhinweis. Die in Admin gepflegten Texte bleiben maßgeblich; kein eigenständiger paralleler Erklärungskanal, keine Wiederanlage gelöschter Begriffe.
Historisch in V8.462 erprobt, in V8.463 auf Nutzerwunsch entfernt: Im Fix-&-Flip-Bericht wurde der Liquiditätsbedarf während der Haltedauer ohne Mieterträge explizit ausgewiesen: anfängliche Kreditrate (Zins + Tilgung) + vollständige erfasste laufende Kosten pro Monat sowie deren Summe über die kalkulierte Projektdauer. Ohne Mietannahme ist ein zusätzlich berechneter Mietausfall nicht sinnvoll; Ankauf, Sanierung und Verkauf bleiben separate Projektzahlungen.

### Standard-Cashflow V8.463 (31.12.2026)
Auf ausdrücklichen Wunsch zeigt die Kachel und Ampel ausschließlich den Cashflow bei regulärer Vermietung ohne kalkulatorischen Mietausfallabschlag. Der PDF-Bericht weist genau zwei Cashflow-Fälle aus: reguläre Vermietung und vollständigen Einnahmeausfall (gesamtes erfasstes Hausgeld und weitere Kosten einschließlich Zins/Tilgung). Die Ausfallquote bleibt für die ausdrücklich als risikoangepasst beschrifteten Renditen und die erforderliche Break-even-Miete wirksam. Fix & Flip bleibt ausdrücklich unverändert der Verkaufsrechner; der zusätzlich in V8.462 erstellte Liquiditätshinweis wird auf Nutzerwunsch entfernt. Keine Cashflow-Berechnung oder zusätzliche Cashflow-Erläuterung in Fix & Flip.
Die Wirtschaftlichkeitsstatistik der Mieterabrechnung verwendet ebenfalls den Titel „Cashflow bei Vermietung“, dort periodengerecht aus den erfassten Soll-Mieten/Vorauszahlungen abzüglich vollständiger erfasster Objektkosten (auch bei Leerstand) und Kreditraten (Zins und Tilgung). Erfasster Leerstand und Zeitfilter bleiben wie vereinbart; „Aktueller Stand“ ist eine Soll-Prognose des gesamten Kalenderjahrs, keine Bankbuchung. Bei fehlenden Ausgangsdaten werden Objekt- und Gesamtsummen nicht als vollständiger Cashflow ausgegeben; ein aus verfügbaren Angaben errechneter Teilbetrag wird sichtbar gekennzeichnet und nicht positiv eingefärbt. Bestehende Filterlogik und Nutzerdaten bleiben unverändert.
Die erfassten Soll-Einnahmen gelten für diese betriebswirtschaftliche Betrachtung vereinbarungsgemäß als erhalten; ein kalkulatorischer Mietausfallabschlag wird in der Bestandsstatistik nicht angewandt. Die Filtermatrix der Browser-Regressionsprüfung unterscheidet vollständige Kennzahlen von unvollständigen, neutralen Cashflow-Teilbeträgen; die Monatsdurchschnittszeile wird unabhängig vom neuen Hinweis geprüft. Keine Änderung der Berechnung oder der Release-Version durch diese reine Testkorrektur.

### V8.464 (31.12.2026) – kompakte Cashflow-Kachel
Auf Wunsch lautet der Titel der Vermietungskachel nur „Cashflow“, mit Untertext „bei Vermietung“. Der monatliche Wert bleibt wie in V8.463 ohne kalkulatorischen Ausfallabschlag. Kaufpreisfaktor und Cashflow: Mobil steht die Bewertung unter dem Wert in eigener Zeile, anschließend folgt der Erklärungstext. Desktop und Tablet behalten die bisherige Anordnung. Beide ABC-Verknüpfungen, Berechnungen und Berichtsinhalte unverändert.

### V8.465 (31.12.2026) – Miete und laufende Vermietung
Die Nettokaltmiete samt editierbarem Richtwert, Quellenhinweis und berechnetem Quadratmeterpreis wechselt an die erste Position in „Laufende Vermietung“. Der Abschnitt ist initial offen; auf Mobilgeräten folgen beide Felder untereinander, auf Tablet/Desktop nebeneinander. Keine fachliche oder datenseitige Änderung.

### V8.466 (31.12.2026) – gemeinsame Objektdatenerfassung
Vermietungsmaske folgt der Eigennutzungsmaske einschließlich Energieeffizienzklasse und editierbarem Energiebedarf. Modernisierung und Standort stehen jeweils über die gesamte Zeile; keine zusätzlichen laufenden Kosten im ersten Abschnitt. Eigene Feld-IDs, Browserdaten, Berechnungen und Bericht erhalten; Energieangaben ergänzen die Objektübersicht im Vermietungs-PDF.

### V8.467 (31.12.2026) – Laufende Vermietung verschlankt
Die manuellen Positionen Verwaltung, Instandhaltung und sonstige Kosten werden in einem optionalen Zusatzkostenbetrag gebündelt. Hausgeldanteil bleibt editierbar mit 40-%-Vorschlag inklusive Verwaltung/Rücklage. Alte manuelle Werte werden browserlokal einmalig übernommen, die bisherige automatische Instandhaltungsorientierung nicht als tatsächliche Zahlung angesetzt. Mietausfall fest 3 % ausschließlich in risikoangepassten Renditen/Break-even; PDF erläutert die Annahme, zeigt vollständigen Ausfall und Liquiditätsreserve für 1/3/6 Monate sowie separat unverbindliche Instandhaltungsvorsorge. Keine neue Kostenposition oder Änderung anderer Rechner.

### V8.468 (31.12.2026) – einheitliche Bewertungsplaketten
Kaufpreisfaktor und Cashflow verwenden kurze Bewertungstexte und identische, zentrierte Plakettengeometrie. Mobil eigene Zeile mittig unter der Zahl; Desktop/Tablet weiterhin inline. Keine Änderung der Bewertungsgrenzen, Ampelfarben, Rechenwerte oder Berichte.

### V8.469 (31.12.2026) – Abstände der PDF-Hinweisboxen
Einheitlicher zusätzlicher Vorabstand und größerer Nachabstand bei Fließtext-Hinweisboxen, insbesondere zwischen Mietausfalltabelle, Liquiditätsbedarf und Instandhaltungshinweis. Platzbedarf wird vor dem Seitenumbruch berücksichtigt; Zusammenfassungs- und Checklistenabstände bleiben abgestimmt. Keine fachliche Änderung.

### V8.470 (31.12.2026) – Kalkulator-PDF-Wertespalten
Abgestimmtes Layout für alle fünf Berichte: feste rechtsbündige Zahlenspalte, hiervon getrennte Einheiten bis zum rechten Druckrand, ebenso Ergebnis-KPIs und mehrspaltige Cashflow-Tabellen. Monatswerte und Quadratmeterpreise mit zwei Nachkommastellen, einmalige Kauf-/Verkaufspreise und Kosten ohne. Keine Berechnungsänderung.

### V8.470 – Freigabe von Sammelversionssprüngen (31.12.2026)
Ausdrücklich abgestimmt: STRATO erlaubt eine strikt höhere Versionsnummer gegenüber dem ersten main-Elterncommit; Zwischenversionen aus Develop können übersprungen werden. Kein Downgrade, keine Wiederverwendung einer Live-Version für neue Commits. Exakter erfolgreicher Develop-Testlauf, Paketprüfung, atomare Aktivierung und Rückrollsicherung unverändert. Kein Backend- oder Datenbankeingriff.

### V8.471 (31.12.2026) – eigenständige Break-even-Hilfe und Cashflow-Ampel
Der Break-even-Begriff wird in Standardkatalog und vorhandenen eigenen ABC-Katalogen ergänzt; bereits bearbeitete Texte bleiben erhalten. Die Kachel verlinkt nur diesen Begriff, Titel und i öffnen dieselbe Erklärung. Der Katalogversionsstand wird beim nächsten Admin-Speichern übertragen, damit spätere Löschungen nicht rückgängig gemacht werden. Die Cashflow-Ampel unterscheidet kleine Defizite bis 50 € und 5 % als „Knapp“ (hellgelb) von „Zuschuss“; erst über 150 € und 15 % gleichzeitig „Kritisch“. Positiv ab 0, sehr gut ab 10 %; keine Änderung von Rechenformeln, Datenbank oder PDF.

### V8.472 (31.12.2026) – kompakter Cashflow-Titel in der Statistik
Auf Wunsch wird der Kacheltitel in der Nebenkostenabrechnung auf „Cashflow“ gekürzt (auch bei Teilbeträgen). Auswertungslogik, Detailzeilen, Infoformel und Monats-/Jahresbeträge bleiben unverändert.
