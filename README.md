# Neustart ImmoCheck

Responsive Immobilien-Kalkulatoren und Mieterabrechnung für private Käufer, Eigentümer und Vermieter.

## Aktueller Stand (30.12.2026)

**Produktion:** V8.447 auf STRATO, Website-Run [52808291582](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52808291582), Backend-Run [52807777149](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52807777149). Startseite, fünf Rechner, Mieterabrechnung, Admin und API-Health öffentlich geprüft. Das ist keine administrative Funktionsabnahme mit realen Nutzerdaten.

**Develop:** Vorschaukandidat V8.448 (geprüfter Sammelstand nach den Zwischenläufen): einheitlicher grüner Kalkulator-PDF-Kopf, kleinere Logos, sichere Datums- und Inhaltsabstände, grüne Abschnittstitel mit feinen Linien (Variante B), deutsche Silbentrennung und kompakter, vollständiger Haftungsausschluss. 20 lokale UI-Exporte (15 Downloads, 5 Teilen-Fallbacks) aller fünf Rechner geprüft; Rechtstexte und Berechnungen unverändert. Demo-/Test-Dialog Variante C mit klaren Symbolen, responsiver Beschriftung sowie zutreffenden Hinweisen je Kontorolle; an acht Bildschirmbreiten geprüft. Backend und Zugangsregeln nicht betroffen. Die Veröffentlichung steht unter dem Vorbehalt eines vollständigen erfolgreichen Preview-Workflows. Letzter freigegebener Vorgänger: [52805955537](https://github.com/TheRealKaio/fixflip-kalkulator/actions/runs/52805955537).

- Fünf Rechner mit stabilen URLs, geteilter responsiver Anwendung, Referenzzins, PDF-Berichten; Fix & Flip mit anpassbarem Stresstest; Finanzierung mit Anschlussfinanzierung.
- Mieterabrechnung mit fünf Schritten, Demo-/Testmodus, Kontakten, Immobilien, Einheiten, Mietverhältnissen, Zählern und Dokumenten, Belegimport/OCR, Verteilung, Vorschau, Archiv und Ausgabe. Aktuelle Fachvorlagen Excel V5 und Abrechnungs-ZIP V2; separate verschlüsselte persönliche und administrative Datensicherungen. Freeze-Abgleich: Importgrenze, entpackte Größen, CRC-Integrität und Datumssystem abgesichert; gültige Formate und Roundtrips unverändert.
- Admin: globale Unternehmensdaten, Inhalte/Medien, Metadaten, Layout und gerätebezogene Navigation, Zugang je Inhalt/Funktion, Rechtstexte, Nutzerverwaltung, Statistik und Importfehlermeldungen. Produktiv speichert der Admin bestätigte Einstellungen zentral über die PHP-API; die isolierte GitHub-Vorschau speichert Testentwürfe ausschließlich im Browser.
- Optionaler Statistikbetrieb ausschließlich mit Einwilligung; Budgetwerte separat gerundet, anonymes Protokoll und zeitlich begrenzte Fenster-Dublettenvermeidung. Details in [Datensicherung](docs/DATENSICHERUNG.md).

Die Hauptseite wird aus der lesbaren `source/index.html`, zentralen Assets und aktiven Generatoren gebaut. Quelle, Tests und Release-Version sind im Repository versioniert; `_site/` und `_preview/` sind generierte Ausgaben. Das PHP-/MariaDB-Backend ist auf STRATO installiert und wird getrennt vom Frontend gewartet. Die Website-Berechnungen bleiben browserlokal; Mandantendaten der angemeldeten Mieterabrechnung nutzen die abgesicherte API. Stripe-Zahlungsintegration ist noch ein Produktziel, keine bestätigte Live-Funktion.

## Dokumentation

- [Website-Betrieb auf STRATO](server/MIGRATION_WEBSITE_STRATO.md) – Domains, automatische Auslieferung, Prüfungen und Rückweg.

- [Verbindliche UI-Standards: Header, Inhaltsseiten, Texte und Footer](docs/UI-STANDARDS.md)
- [Arbeitsregeln für künftige Änderungen](AGENTS.md)
- [Aktueller Übergabe- und Bereinigungsstand](docs/UEBERGABE.md)
- [Workflow- und Altstrukturen-Inventur](docs/WORKFLOW-INVENTUR.md)
- [Datenarchitektur-Abnahme](docs/ABNAHME-IMMO-DATENARCHITEKTUR.md) · [Datensicherung](docs/DATENSICHERUNG.md)

- [Vollständige Projektdokumentation (Markdown)](docs/PROJEKTSTATUS.md)
- [Projektdokumentation als PDF](docs/README-Projektdokumentation.pdf)

Das Admin-PDF wird reproduzierbar aus Markdown mit `node scripts/build_project_documentation.cjs` erzeugt (Pandoc und Playwright Chromium erforderlich).

Die Dokumentation folgt dieser Gliederung:

1. Aktueller Stand
2. Navigation und Layoutregeln
3. CSS- und PDF-Regeln
4. Formeln und Berechnungsregeln, einschließlich Anschlussfinanzierung (4.6) und historischer Hypothekenzinsen (4.7)
5. Standardwerte und Eingaben
6. Build, Tests und Veröffentlichung
7. Offene Aufgaben

Sie enthält gemeinsame Formeln sowie Feldreferenz-Tabellen mit Erklärung und Formel für Budget, Eigennutzung, Vermietung, Fix & Flip und Finanzierungsrechner.

## Entwicklung und Veröffentlichung

Die gemeinsame Desktopdarstellung ist ab 1024 px Fensterbreite auf 75 % verdichtet. Für den Vergleich Vorschau/Live den Browser auf 100 % lassen; ein zusätzlicher Browserzoom multipliziert die Skalierung. Mobil, eingebettete Rechner und Druck/PDF bleiben unverändert.

Änderungen an der Hauptseite werden durch `.github/actions/build-site/action.yml` gebaut und geprüft. Der Workflow `.github/workflows/strato-production.yml` veröffentlicht auf `main` ausschließlich nach manuellem Start mit erfolgreicher Preview-Run-ID und identischem Quellbaum auf STRATO. Rechner, PDF-Berichte, PHP-Regeln, Browsernavigation und Layout müssen zuvor die bestehenden Prüfungen bestehen. Die eigenständige Finanzierungsseite stammt aus `assets/financing.html`; Admin- und PDF-Quellen liegen ebenfalls in `assets/`.

Die Entwicklungsvorschau baut zentral zwei unveränderte Prüfstufen (vor und nach der vereinheitlichten Navigation) und eine isolierte Pages-Vorschau. Die Browserprüfungen in `scripts/ci_browser_checks.py` laufen parallel auf SHA-256-geprüften, identischen Build-Artefakten; Server- und MariaDB-Prüfungen laufen unabhängig. Erst nach allen erfolgreichen Prüfungen werden das STRATO-Produktionspaket und die Pages-Vorschau freigegeben. Bei einem fehlgeschlagenen Lauf bitte den vollständigen Workflow erneut starten, nicht nur einzelne Jobs: alle Artefakte müssen aus demselben Laufversuch stammen.

Neue Assets werden vor den Einstiegsseiten übertragen, ersetzte Dateien gesichert und einzeln atomar ausgetauscht. Bei Fehlern wird die vorherige Version wiederhergestellt. API, private Konfiguration und Datenbank werden nicht mit dem Frontend ersetzt. Bytegleiche Builds benötigen keinen erneuten Upload.

Der Branch `develop` veröffentlicht automatisch eine getrennte GitHub-Pages-Entwicklungsvorschau unter <https://therealkaio.github.io/fixflip-kalkulator/>. Änderungen dort sind noch nicht live; erst die Übernahme nach `main` und der manuelle Produktionsworkflow veröffentlichen auf STRATO. Die Vorschau verwendet eigene Unterpfade, ist für Suchmaschinen gesperrt und greift nicht auf die produktive Anmeldung oder Datenbank zu. Der Pages-Workflow läuft auf `develop` automatisch und kann dort manuell gestartet werden. Ein separater automatischer STRATO-Testupload ist nicht erforderlich. Der Produktionsworkflow prüft sein eigenes geschütztes Release vor der Aktivierung und unterstützt Rollback. Die alten separaten Stage- und Aktivierungsworkflows wurden auf develop entfernt; ihre Skripte und Tests bleiben als technische Kompatibilitätswerkzeuge erhalten. Backend-Auslieferung und manuelle Betriebsdiagnosen gehören zur STRATO-Produktion, nicht zu einer dritten Testumgebung. Details: [server/MIGRATION_WEBSITE_STRATO.md](server/MIGRATION_WEBSITE_STRATO.md).

Live: <https://www.neustart-immocheck.de/>  
Repository: <https://github.com/TheRealKaio/fixflip-kalkulator>

## Modularisierung und Rechnerkennungen (4. November 2026)

`assets/calculators.json` definiert die fünf stabilen Kennungen und Routen zentral:

| Rechner | Kennung | Route |
| --- | --- | --- |
| Budget | `budget` | `/budget/` |
| Eigennutzung | `own` | `/eigennutzung/` |
| Vermietung | `rent` | `/vermietung/` |
| Fix & Flip | `flip` | `/fix-flip/` |
| Finanzierung | `finance` | `/finanzierungsrechner/` |

Die Navigation nutzt diese Registrierung. `data-calculator` am HTML-Element und Body zeigt den aktiven Rechner auch nach einem Wechsel ohne Seitenneuladen. `window.NICCalculators.active` liefert die Kennung; `nic-calculator-changed` meldet abgeschlossene Wechsel. Eigennutzung und Fix & Flip teilen derzeit denselben Inhaltscontainer, bleiben aber unterschiedliche Rechnerkennungen.

Das Build-Skript `scripts/build_unified_navigation.py` erzeugt die gemeinsame Navigation und den darin integrierten Finanzierungsrechner. Gemeinsame Layoutregeln bleiben zentral in den bestehenden Stylesheets. Eine vollständige Aufteilung der übrigen Formeln und rechnerspezifischen Styles ist noch offen.

Der gepflegte Ausgangsstand der Hauptseite liegt in `source/index.html`; `scripts/build_source_baseline.py` setzt ausschließlich aktuelle gemeinsame Assets und das zentrale Logo ein. Die 130 historischen Build-Aufrufe wurden abgelöst; der gemeinsame Generator und seine vollständigen Prüfungen bleiben aktiv. Die Version wird in `source/release-version.txt` festgelegt und vor jeder beabsichtigten neuen Live-Freigabe einmalig mit `scripts/release_version.py prepare` reserviert; Testläufe, Korrekturen und Wiederholungen erhöhen sie nicht. Details: [STRATO-Veröffentlichung](docs/STRATO-DEPLOYMENT.md#versionsnummer-vor-der-finalen-vorschau-reservieren). Veraltete Repositories werden nur nach eindeutiger Zuordnung und Prüfung von Deployment-Abhängigkeiten entfernt. Im geprüften Kaio-Konto wurde bei der Repository-Suche nur `fixflip-kalkulator` gefunden; es wurde kein Repository gelöscht.

### CSS-Auslagerung

`scripts/modularize_calculator_styles.py` läuft nach der Erzeugung der einheitlichen Navigation. Statische Inline-Styles werden an exakt derselben Stelle durch Stylesheet-Links ersetzt. Die erzeugten Dateien sind nach `shared`, `budget`, `own`, `rent` und `flip` geordnet und werden zwischen Routen wiederverwendet. Das Finanzierungsmodul verwendet den gemeinsamen Dokument-DOM; Styles sind auf den zugehörigen Modulcontainer begrenzt. `calculator-styles.json` dokumentiert die erzeugten Gruppen.

Die Aufteilung verwendet mehrere geordnete CSS-Blöcke je Gruppe: Ein Zusammenziehen in nur eine Datei je Rechner würde die bisherige Kaskade verschieben. Laufzeitabhängige Styles und Styles mit relativen Ressourcenpfaden bleiben erhalten. Eine semantische Bereinigung aller alten CSS-Überschreibungen ist damit noch nicht abgeschlossen. Die Berechnungsformeln bleiben unverändert; die aktuelle Hauptseite ist als lesbarer Quellcode gepflegt.

### Bereinigung historischer CSS-Regeln

Vor der CSS-Auslagerung entfernt `scripts/clean_calculator_css.py` leere Regeln, vollständig wiederholte Angaben und nachweislich durch spätere Regeln desselben Selektors ersetzte feste Größenwerte. Medienbedingungen und Priorität (`!important`) werden getrennt behandelt. Komplexe Werte, Browser-Fallbacks, benannte Layer und dynamisch verwaltete Styles bleiben bestehen. Der Cleaner ist mit zwölf gezielten Tests abgesichert.

Die Browserprüfung vergleicht nun ausdrücklich die bereinigten externen Styles mit den ursprünglichen Inline-Regeln, einschließlich fingerprinteter Dateinamen. Die vorübergehende Vergleichsdatei wird vor der Veröffentlichung entfernt. `calculator-css-cleanup.json` protokolliert die entfernten Regeln/Angaben über die sechs Seitenausgaben. Dies ist eine konservative Bereinigung der statischen Inline-Regeln; die semantische Prüfung und Bereinigung weiterer CSS-Überschreibungen bleibt separat möglich.

### Gemeinsame Einbindung der Finanzierung

Die zuvor eingeführte zusätzliche Datei `calculator-finance.js` ist wieder entfernt. Die Finanzierungsfunktion wird innerhalb von `calculator-navigation.js` zusammen mit den fünf zentral registrierten Rechnern geladen und initialisiert. Es gibt keinen zusätzlichen globalen `NICFinanceModule`-Startpunkt. Navigation, Rechnerkennung und Referenzzins bleiben gemeinsam. Die fachlichen Finanzierungsformeln und der bestehende isolierte Formularcontainer bleiben erhalten, um Feld-ID- und CSS-Kollisionen zu vermeiden. Dies vereinheitlicht die Einbindung; es behauptet keine vollständige Zusammenführung aller historisch gewachsenen Speicher- oder PDF-Implementierungen.

### Statistik der Mieterabrechnung

Die Mieterabrechnung (`/nebenkostenabrechnung/`) wird nach Statistik-Einwilligung als eigener Seitenaufruf erfasst und im Admin unter Statistik getrennt ausgewiesen. Rechner- und PDF-Aktionen der Inhaltsseite werden nicht als ausgeführte Vorgänge ausgegeben. Der statische STRATO-Website-Deploy ersetzt nicht automatisch die private `immocheck-private/app.php`; deren Statistik-Akzeptanz ist separat zu aktualisieren.
