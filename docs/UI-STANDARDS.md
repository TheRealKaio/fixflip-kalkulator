# Verbindliche UI-Standards für Neustart ImmoCheck

Stand: 30. Dezember 2026 (einschließlich der nachfolgend datierten Ergänzungen). Diese Regeln halten die abgestimmte Darstellung fest,
damit spätere Änderungen dieselben Entscheidungen wiederverwenden. Sie gelten
für die öffentliche Website und deren gemeinsame Einbindung von Admin- und
Nutzeransichten. PDFs behalten ihre getrennte Druckgestaltung.

Neue ausdrückliche Produktvorgaben haben Vorrang. Bei einer solchen Änderung
auch diese Standards aktualisieren. Ältere Beschreibungen des historischen
Builds sind keine Begründung, erneut eine abweichende Seitenvariante einzuführen.

Alle bestehenden und neuen Texte in der Anwendung verwenden die zentrale
Typografie aus „Admin → Layout“. Schriftfamilie und Schriftgröße folgen den
jeweiligen Einstellungen für Überschriften, Fließtext, Untertexte und Hinweise.
Das gilt auch in eingebetteten Arbeitsbereichen wie der Mieterabrechnung.
Das Drucklayout für PDFs hat eigene Einstellungen.

- Gemeinsame Hinweise (freigegeben 02.01.2027): Nichtmodale Top-Sheets unmittelbar unter dem Header, mit weißem Hintergrund, dezentem gelbem Seitenakzent, aussagekräftigem Status-Icon/kurzem Text und freistehendem Schließkreuz. Maximal 600 CSS-Pixel, im sichtbaren Fenster mit mindestens 12 px bzw. Safe-Area-Abstand und innerhalb der Header-Kanten; kurze Meldungen bleiben kompakt. Keine mehrseitige Zurück/Weiter-Navigation. Längere Erläuterungen über „Details“ vollständig und scrollbar zugänglich machen, nie Inhalt abschneiden. Fehlermeldungen mit echter verfügbarer Aktion (z. B. „Erneut versuchen“) und gegebenenfalls Details; Fehler/Handlungsbedarf nicht automatisch ausblenden. Kurzer Erfolgshinweis nur bei ausdrücklicher Nutzeraktion, Routine-Autospeicherung unverändert still. Importfortschritt bleibt nichtmodal. X/Escape und sichtbarer Tastaturfokus auf interaktiven Bedienelementen erhalten; ausführliche Fachhinweise in der eigentlichen Maske bleiben unverändert.

- Gemeinsame Dialoge (freigegeben 02.01.2027): Auf Smartphones öffnen gewöhnliche Auswahl-, Bestätigungs-, Informations- und Eingabe-Pop-ups vom unteren Bildschirmrand als weiße Bottom-Sheets, inklusive schmalem Querformat. Kurze Inhalte bestimmen die Höhe, lange Inhalte dürfen bis rund 90–92 % der sichtbaren Bildschirmhöhe wachsen. Sichere Abstände zu Systemleisten, dünner vertikaler Scrollbalken bei Überlauf, kein horizontaler Überlauf. Bei vorhandener fester Kopf-/Aktionsleiste scrollt nur der Inhalt. Dezente Einblendanimation von unten, bei reduzierter Bewegung ohne Animation; auf Desktop bisherige zentrierte Dialoge. Titel ohne Fokusrahmen bei programmatischem Fokus, interaktive Tastaturfokusse und Schließen/Abbrechen bleiben; weder Klick außerhalb noch Escape bestätigt eine Aktion. Bestehende PDF-Vorschauen, Vollbild-/Fachseiten (E-Mail-Versand, umfangreiche Einstellungen/Vorlagen) und sicherheitskritische Anmelde-, Konto-, Einwilligungs- sowie Backup-/Restore-Abläufe bleiben getrennt. Systemdialoge für Dateiauswahl oder notwendige technische/besonders sensible Bestätigungen bleiben bewusst nativ, statt Sicherheitslogik zu umgehen. Alle Benutzerdaten, Import-, Speicher- und Berechnungswege unverändert absichern.

- Vorlageneditoren der Mieterabrechnung: In der Live-PDF-Vorschau stehen Beschriftung und Ergebnis-Dropdown mit 12 px Abstand vertikal mittig. Im mobilen Hochformat bis 700 px steht das Ergebnis-Dropdown unter der Beschriftung und nutzt die gesamte Innenbreite der Live-Vorschau, bündig mit dem PDF-Rahmen. In allen Wenn-dann-Editoren wächst das Dropdown „Datenfeld einfügen“ bis zur rechten Editorkante; bei Platzmangel bricht die Werkzeugleiste um. Inhalte und Funktionen bleiben unverändert.

- Anschreiben: persönliche Vorlagen haben Vorrang vor der ausdrücklich veröffentlichten Admin-Standardvorlage. Rücksetzen mit Bestätigung unten links, Speichern rechts; im schmalen Hochformat Speichern vor Rücksetzen. Persönliche Logos werden nicht global veröffentlicht. Archivierte PDFs bleiben unverändert.

- Bestätigungen zum Veröffentlichen und Zurücksetzen der Anschreibenvorlage verwenden den zentralen Entscheidungsdialog (mobil Bottom-Sheet, Desktop zentriert). Abbrechen und bestätigende Aktion sind eindeutig getrennt; die Bestätigungsaktion ist ein gelber abgerundeter Button. Schließen und Escape brechen ab.

- Mietverhältnisse verwenden in Kontakt- und Einheitenverwaltung denselben Vertragseditor. Am bestehenden Hauptmietvertrag ist ausschließlich die gezielte Aktion „Untermieter zuordnen“ verfügbar: vorhandenen Kontakt wählen, Einzug erforderlich, Auszug optional innerhalb des Hauptmietzeitraums erfassen. Zuordnung per Bleistift bearbeiten; die Kontaktrolle wird nicht geändert. Ohne Hauptmietvertrag keine Zuordnung. Kein allgemeiner Bewohnerdialog und keine eigene Abrechnung oder Vorauszahlung für Untermieter; historische andere Bewohnerrollen bleiben lesbar. Nach dem Speichern eines Mieterkontakts ist der Abschnitt „Mietverhältnisse“ geöffnet. Mietbeginn, Mietende, Mietkaution und Mietkonditionen sind im Vertragsdialog editierbar.

## 1. Gemeinsame Anwendung und Container

- Startseite, fünf Rechner sowie Mieterabrechnung, Preise, Warum ImmoCheck?
  und Immobilien ABC verwenden dieselbe Anwendung, dieselbe Header-Instanz und `.app > main.section`.
- Interne Wechsel zwischen diesen Ansichten erfolgen über den gemeinsamen
  Routencontroller ohne vollständigen Dokumentneustart. URL und Browserhistorie
  werden korrekt aktualisiert; Zurück und Vorwärts müssen funktionieren.
- Beim vollständigen Laden wird die gemeinsame App-Fläche erst sichtbar, wenn
  die zentralen Layouteinstellungen, Footer-Inhalte und die Header-Höhenberechnung
  angewendet wurden. `assets/initial-layout.js` läuft dafür bereits im HTML-Kopf;
  unsichtbare Elemente bleiben messbar (`visibility`, kein `display: none`).
  Nachgeladene Standard-/Admin-Typografie darf beim ersten Anzeigen keine
  Zwischenansicht erzeugen. Bei Verbindungsfehlern bleibt die gebündelte
  Konfiguration nutzbar; ein Sicherheits-Timeout verhindert dauerhaftes Ausblenden.
- Direkte URLs bleiben aufrufbar und enthalten bereits passende Überschrift,
  Beschreibung, Inhaltsmarkup und SEO-Metadaten. Sie starten die gemeinsame Anwendung.
- Der Aufruf `/` zeigt die Startseite, auch wenn zuvor ein Rechner verwendet wurde.
- Die Nebenkostenabrechnung startet mit ihrer Informationsseite und den beiden
  Erfassungswegen. Die beiden Einstiegskacheln stehen ausschließlich auf der
  Informationsseite. Links über den Menüpunkten führt „Beenden“
  als gut lesbare, rahmenlose Schaltfläche mit Linkspfeil zurück zu dieser
  Seite. Manuelle Erfassung beginnt bei den Abrechnungsdetails.
- Kontakte öffnen sich per Klick auf ihren Namen. Die Zeilen werden durch
  eine feine graue Linie getrennt. In den Listen für Kontakte, Objekte und
  Einheiten öffnet ein Bleistift die blaue Bearbeitungsmaske. Das rote Mülleimersymbol
  steht links unten in dieser Maske und löscht nach Bestätigung. Im
  Kontaktformular folgt auf „Anschrift“ der aufklappbare Bereich „Firma“
  mit Firma, Steuer-Nr., Steuer ID, HRA und HRB in eigenen Zeilen.
  Reguläre Schaltflächen auf allen Rechnern, Inhaltsseiten und im Admin
  verwenden eine gemeinsame stationäre Rückmeldung: dezente Aufhellungs-/
  Abdunklungsreaktion beim Überfahren mit der Maus und beim Drücken, ohne
  Änderung der Größe, Position, Schrift oder Schatten. Auf Touch gibt es
  keinen klebenden Hover-Zustand; reduzierte Bewegung wird respektiert.
  Auswahlzustände behalten ihre abgestimmten Farben, insbesondere die weiße
  Auswahl mit grüner Schrift auf dem zartblauen Objekte/Einheiten-Schalter.
  Spezialkacheln behalten ihren eigenen Maus-Hover; Textlinks und freistehende
  Symbole wie Schließkreuze und Mülleimersymbole behalten ihre eigene
  Rückmeldung und Tastaturfokus. Positions-Transforms von Symbolen bleiben
  unberührt. Menüpunkte, Kontaktnamen und „Beenden“ wechseln beim Darüberfahren
  die Textfarbe.
  Eine grüne Linie kennzeichnet den aktiven Menüpunkt.
  Das Mietverhältnis enthält Beginn, Ende und Aktivstatus. Mietkonditionen
  werden als Verlauf mit Gültigkeitsdatum, Kaltmiete und getrennten
  Vorauszahlungen für Betriebs- und Heizkosten erfasst. Ein rotes Mülleimersymbol oben
  rechts entfernt die jeweiligen Mietkonditionen nach Bestätigung.
  „Mietanpassung hinzufügen“ steht rahmenlos am Ende der letzten Box.
  Unter dem Nachnamen öffnet die schwarze, rahmenlose Plus-Schaltfläche
  „Weiterer Vertragspartner (optional)“ die beiden Namensfelder. Beide
  Namen erscheinen in der Kontaktübersicht als gemeinsamer Anzeigename.
  Im Bereich „Anschrift“ erscheint die Auswahl der Postanschrift bei
  verknüpften Miet- oder Bewohnerzuordnungen. Eine gespeicherte manuelle
  Adresse bleibt bei der Auswahl einer verknüpften Adresse erhalten.
  Die Symbolleiste für Objekte und Einheiten zeigt das WG-Symbol hinter
  der Finanzierung und vor dem Schließsymbol. Der gespeicherte Zustand
  ist am Symbol erkennbar. Parallele WG-Mietverhältnisse verwenden pro
  Kostenposition bestätigte Beträge oder vertragliche Verteilungswerte.
- Unter „Einheiten“ öffnet sich die nach Wohnungsbezeichnung alphabetisch erste gespeicherte Wohnung samt zugehörigem Objekt. Ohne gespeicherte Wohnungen öffnet sich das leere Erfassungsformular. Die Neuanlage enthält keine Mieterzuordnung und legt kein Mietverhältnis an. Auch bei bestehenden Einheiten entfällt das separate Dropdown „Mieter/in“. Mietverhältnisse werden im Bereich „Mietverhältnisse“ der gespeicherten Einheit oder über die Kontakt-Mietverhältnisse verwaltet. Der aktuelle Mieter bleibt in der Einheitenübersicht sichtbar; historische Mietverhältnisse, Importkompatibilität und Abrechnung bleiben unverändert.
- „Leerstand“ zählt je ausgewähltem Objekt die erfassten Wohneinheiten mit mindestens einem freien Kalendertag zwischen zwei gespeicherten Mietzeiträumen. Jede betroffene Einheit zählt einmal.
- Unter „Beleg“ folgt auf die Überschrift ein Einleitungstext in der zentralen Admin-Grundschrift. Oberhalb des Einleitungstextes kommt eine zusätzliche Textzeilenhöhe Abstand hinzu, unterhalb zwei zusätzliche Textzeilenhöhen. Der Importstatus erscheint bei Bedarf darunter mit Abstand zur Aktionsleiste.
- Die Vorschau für Einzelwirtschaftspläne zeigt drei Monatswerte der Wohnung: Gesamtwohngeld inklusive Rücklage, grundsätzlich umlagefähige Kosten und nicht umlagefähige Kosten inklusive Rücklage. Bei ausreichender Breite stehen die drei Werte in gleich breiten Spalten von links nach rechts, mit hervorgehobenem Gesamtbetrag. Auf schmalen Ansichten stehen die Werte rechtsbündig untereinander. Die Vorschau nutzt den üblichen Karten-Innenabstand von 18 px sowie getrennte Abstände für Erklärung, Zwischenüberschrift und Prüfhinweis. Offene Zuordnungen stehen unter der Übersicht mit Zugang zu den betroffenen Positionen. Die Monatsübersicht dient ausschließlich als Information in der aktiven Importvorschau.
- Der zentrale Datei-Button bleibt der einzige Import-Einstieg. Eine Excel-Einzelabrechnung mit den Blättern „Abrechnung“ und „Positionen“ wird am Inhalt erkannt. Beide Statuszeilen stehen bei der Dateiauswahl. Format- und Inhaltsfehler werden gesammelt mit Blatt, Zeile und Feld angezeigt; die Datei wird außerhalb der Anwendung korrigiert, bis zur Bestätigung wird nichts übernommen. Objekt, Einheit und Zeitraum werden anhand der Kennungen zugeordnet. Stammdaten sind optional; für eine Mieterabrechnung müssen passende Mietverhältnisse vorliegen. Neue Stammdaten und Abrechnungsentwurf werden gemeinsam gespeichert, nie automatisch archiviert oder versendet.
- Beim Excel-/CSV-Import zeigt „Tabellenfeld“ die Überschrift aus der
  Quelldatei. Das Dropdown „ImmoCheck-Feld“ verwendet die Feldbezeichnungen
  aus der Anwendung und gruppiert verfügbare Ziele nach Kontakte (mit
  Kontaktrolle), Objekte, Einheiten und Mieterabrechnung.
  Reine Kontaktlisten können als Excel oder CSV übernommen werden. Externe
  Kundennummern sind nur mit eindeutig benannter Herkunft abgleichbar; führende
  Nullen bleiben Teil der Kundennummer. Die vorhandene Kontaktrolle bleibt
  erhalten. Offene Rollen werden zuerst einzeln geprüft; die Sammelzuweisung
  füllt nur noch nicht ausgewählte Rollen neuer, ungeklärter Kontakte.
  Im Abgleich „Objekt- und Kundendaten“ steht der Text „Alle auswählen“
  direkt links neben der Sammelcheckbox. Ihre rechte Kante fluchtet auf
  allen Bildschirmgrößen mit den Checkboxen der einzelnen Abweichungen.
  In Importprüfungen und Zuordnungsdialogen stehen Abbrechen, Zurück oder
  Schließen links und Übernehmen oder Bestätigen rechts in derselben
  Aktionszeile, auch mobil. Die Anzahl ausgewählter Änderungen bleibt im
  Abgleich sichtbar, steht aber nicht auf dem Übernehmen-Button.
  Im Zuordnungsdialog stehen Objektbezeichnung und Adresse mit 4 px Abstand;
  Objektbezeichnung und Feldbeschriftungen nutzen dieselbe zentrale Grundschrift
  in Fett. Zwischen den vier Bereichen liegen 20 px Abstand. Neue Einheiten
  dürfen ohne Mietverhältnis importiert werden. Der modale Fortschrittsstatus
  bleibt mindestens fünf Sekunden und bis zum Importende sichtbar; keine separate
  Erfolgsmeldung. Fehler bleiben bis zum Schließen sichtbar. Nicht importierte
  Datensätze dürfen keinerlei Stammdatenreste oder Verknüpfungen hinterlassen.
  Unter den Beleg-Aktionsbuttons stehen die letzten zehn Importprotokolle,
  aufklappbar über den gesamten Titel einschließlich des rahmenlosen Plus-/Minus-Symbols rechts. Der Titel bleibt ohne Unterstreichung.
  Jede Zeile: Import JJJJMMTT HH:MM:SS Dateiname, rechts ein rotes Mülleimersymbol.
  Klick öffnet importierte und abgewiesene Zeilen samt Fehlergrund.
  Abrechnungsverknüpfungen entstehen erst nach erfolgreich erstellter
  Mietervorschau und entfallen beim Laden per Bleistift oder Löschen.
- „Stammdaten“ gliedert sich in Vermieter, Objekt, Mieter und Wohnung. Das
  Accordion zeigt jeweils einen geöffneten Bereich, Plus oder Minus sowie die
  Bezeichnung des übernommenen Datensatzes. Die Karte ist geschlossen weiß
  und geöffnet durchgehend hellblau. Das grüne Plus oder Minus steht rechts.
  Bestandsauswahl und Erfassung verwenden die
  vorhandenen Kontaktdaten, Objekt- und Einheitenreferenzen. Die Verwalterrolle
  ist optional. Die Kontaktanlage kehrt zur Objektmaske zurück.
  Bestandslisten und ihre Auswahlschaltflächen sind weiß. Suchfeld und
  Ergebnisse nutzen die volle Listenbreite, mit Text links und Lupe rechts.
  Das Suchfeld hat einen dezenten Rahmen und einen sichtbaren Tastaturfokus.
  Namen und Adressen stehen links, numerische Werte rechts. Die aufklappbare
  Bankverbindung übernimmt die Kartenfarbe. Einheiten haben Platz rechts
  neben den Werten. Hinweise nutzen deutsche Silbentrennung.
- Jeder Stammdatenbereich verwendet den gelben Standardbutton „Daten
  übernehmen“. Der Wechsel zu den Positionen prüft den vollständigen
  Abrechnungskontext. Bei Fehlern öffnet sich die betroffene Maske. Im schmalen
  Hochformat stehen die Eingaben untereinander. Bei ausreichender Breite stehen
  zusammengehörige Felder nebeneinander. In der Objekt-, Einheiten-, Mietverhältnis-
  und Mietkonditionenbearbeitung einschließlich Heizungs- und Zählerdialogen
  gelten dieselben zentralen Feldhöhen und eine begrenzte Rasterbreite. Native
  WebKit-Datumsfelder dürfen keinen intrinsischen Mindestplatz über die eigene
  Spalte hinaus beanspruchen. Auf Tablets stehen Mietkonditionen paarweise in
  zwei Spalten (im schmalen Hochformat untereinander); vier Spalten erst ab
  1180 px. Felder, Labels und Einheiten bleiben im jeweiligen Rasterbereich.
  Auch lange Gruppenüberschriften bleiben bei 320 px innerhalb der Feldgruppe.
  Bei nativen Auswahlfeldern wird ein langer ausgewählter Text im Feld
  gekürzt, ohne den vollständigen Auswahlwert zu verändern.
  Datumsfelder zeigen TT.MM.JJJJ rechtsbündig, auch beim optionalen Mietende. Die gemeinsam auf allen Seiten geladene Datumskomponente ersetzt native Kalender auf Desktop, Tablet und Mobil; sie bleibt beim Öffnen einer Maske geschlossen, öffnet ausschließlich per Kalender-Symbol (oder Tastatur-Aktion), zeigt Monat und Jahr direkt mit Monatswechsel-Pfeilen, Eingabe des Jahres und Jahresliste, Tagesraster Montag–Sonntag sowie Heute und nur bei optionalen Feldern Leeren. Manuelle deutsche Datumseingabe ist möglich. Der native ISO-Datumswert, eventbasierte Berechnungen, Pflichtfelder, Mindest-/Höchstdaten und bestehende Datenspeicherung bleiben unverändert. Kein zweiter gespeicherter Datumswert. Dialog und Kalender müssen einschließlich mobiler Queransicht in ihrem sichtbaren Bereich bleiben. Die Mieterauswahl aus der
  Wohnung öffnet die Suche im Mieterbestand. Bei der Importzuordnung stehen
  gespeicherte Objekte zur Auswahl. Die Neuanlage zeigt die Objektbezeichnung
  aus der aktuellen Erfassung. Ist ein Bestandsobjekt ausgewählt, listet die
  Wohnungsauswahl nur dessen Einheiten. Die Importzuordnung bietet bei
  „Neue Wohnung anlegen“ ein Feld für die neue Bezeichnung. Nach „Daten
  übernehmen“ werden bestätigte Wohnung und eingegebenes Mietverhältnis
  gemeinsam gespeichert und sofort in den Stammdaten angezeigt. Bei
  unterjährigem Mietbeginn verwendet die Verteilung die gespeicherten
  Mietzeiträume sowie die vorhandenen Regeln für unvermietete Tage.
  Unter der Zeittabelle in „Vorauszahlungen“ führt ein schwarzer Textlink
  zu einem vorhandenen Mieterkontakt oder über „Neues Mietverhältnis erfassen“
  zur Erfassung von Kontakt und Mietverhältnis. Gespeicherte Zeiträume derselben Wohnung werden erneut
  berechnet. Überschneidungen werden beim Speichern geprüft.
  Redundante monatliche Betriebs- und Heizkostenfelder in den Abrechnungsstammdaten entfallen.
  Mietkonditionen bleiben getrennt im Mietverhältnis; der Assistent überschreibt sie nicht.
  Abrechnungsperiode standardmäßig 01.01.–31.12. des gewählten Jahres.
  Kalendertage als Standard für geeignete Wohnungsbeträge; ungeklärte Heiz-/Warmwasserbeträge
  bleiben prüfpflichtig. Gradtagszahlen nur für geeignete reine Heizkosten.
  Individuelle Zuordnung und Zwischenablesungen bleiben erhalten. Dropdowns hellblau.
  Im mobilen Querformat stehen Übernehmen und + Anlage gleich breit auf einer
  Linie unter dem Betragsfeld, im Hochformat bleibt die bisherige Darstellung.
  Stammdaten, Positionen, Vorauszahlungen und Vorschau wachsen im
  Dokumentfluss. Der gemeinsame Footer rückt mit.
- Der Abgleich der Zwischen- und Endsummen startet beim Öffnen von „Positionen“ auf allen Geräten geschlossen. Der Import füllt die Werte und lässt den Bereich geschlossen.
- Unter „Positionen“ ist unter jedem prüfbaren Eingabefeld ein gleich hoher Platz für „Geprüft“ reserviert. Ein- und Ausblenden sowie Bestätigen ändern weder Zeilenhöhe noch Feldposition. Beim Wechsel zu „Verteilung“ oder einem späteren Schritt bleibt der Hinweis auch bei Rückkehr und Fokus unsichtbar; offene Prüfmarkierungen (rote Umrandung) bleiben erhalten.
- Unter „Positionen“ lassen sich ganze Zeilen ausschließlich innerhalb ihrer Kostengruppe per Verschiebegriff (Maus, Touch oder Pfeiltasten) umsortieren. Der Griff steht links mit 5 px Abstand auf der Höhe des Positionsfelds. Die Spaltenbreite berücksichtigt Griff, Plus und den längsten Positionsnamen. Neue Abrechnungen und Importe behalten ihre Standardsortierung; Entwurf, Archivbearbeitung und PDF übernehmen die individuelle Reihenfolge. Berechnungen und Verteilerschlüssel bleiben unverändert.
- Unter „Positionen“ steht in der Aktionsspalte ausschließlich das rote Mülleimersymbol zum Löschen, auf Höhe der Eingabefelder. Kein zusätzlicher Verteilungsbereich-Dialog; die regulären Verteilerschlüssel und importierten Werte bleiben erhalten.
- Die Vorschlagsliste unter „Positionen“ zeigt jeden Namen vollständig und lässt freie Eingaben zu. In der Standardvorlage steht die Grundsteuer unter „Umlagefähige Kosten“ mit „Direktzuordnung“. Über „Kostenpositionen und Verteilerschlüssel“ in der Objektbearbeitung öffnet sich die Zuordnung für das ausgewählte Objekt. Der Schlüssel für die Verteilung nach Einheiten heißt „Gleicher Anteil je Einheit“.
- Unter „Verteilung“ folgt auf die Überschrift ein Einleitungstext in der zentralen
  Admin-Grundschrift. Wie unter „Beleg“ erhält er oberhalb eine und unterhalb zwei zusätzliche Textzeilenhöhen Abstand. Name, Zeitraum, geleistete Vorauszahlung und Saldo stehen
  in vier bündigen Inhaltsspalten; die separate Anlagenspalte entfällt im mobilen Querformat. Fehlende Beträge stehen als offen in der Übersicht.
  Das aktuell laufende Mietverhältnis ist in der Namensspalte gekennzeichnet.
- Einheitliche Schritt-Navigation auf allen Ansichten: fünf Kreise mit
  Verbindungslinie und beschrifteten Pills. Desktop, Tablet und Mobil-Panorama
  horizontal, schmales Hochformat vertikal (Kreis links, Pill rechts).
  Alle Pills verwenden das zentrale zarte Blau der Objekterfassung;
  nur das aktive Pill und seine kompakte Beschriftung erhalten eine feine
  grüne Kontur. Abgeschlossen: dunkelgrüner Kreis mit weißem SVG-Haken.
  Aktiv: weißer Kreis mit grüner Kontur; bereits abgeschlossen bleibt der
  Haken erhalten. Offen: neutraler weißer Kreis. Ohne Beleg: roter Kreis mit
  weißem X; sein sichtbarer Durchmesser bleibt wie bei den übrigen Kreisen.
  Die gesamte Schaltfläche bleibt transparent.
  „Schritt X von 5“ bleibt, zusätzliche Fortschrittsbalken und sichtbare
  Untertitel entfallen überall. Navigation und Abschlusslogik unverändert.
- Die leere Kopfzelle der Aktionsspalte der Positionstabelle ist weiß wie
  die restliche Kopfzeile, auch beim horizontalen Scrollen. Sticky-Verhalten
  der eigentlichen Aktionszellen bleibt unverändert.
- Der Footer steht einmal als eigenes Element in `.app`, außerhalb von `main`.
- Nur die aktive Arbeitsansicht der Nebenkostenabrechnung blendet den gemeinsamen Footer aus. Beim Wechsel zur Startseite oder zu anderen Rechnern bleibt er auch bei zwischengespeicherter Abrechnung sichtbar.
- Die Anwendung füllt mindestens die Viewporthöhe. Kurze Inhalte wachsen zum
  Footer; lange Inhalte scrollen natürlich. Kein zusätzlicher innerer Seiten-Scrollbereich.
- Admin- und Nutzeransichten verwenden den nativen Dokumentfluss und die
  gemeinsame Markenleiste. Keine zweite Kopfzeile oder separate iframe-Seite.

- Im Kopf der Mieterabrechnung gibt es keinen Button „Abrechnungen anzeigen“ und keinen dafür reservierten Platz; die gespeicherten Abrechnungen sind im eigenständigen Hauptmenüpunkt 5 zugänglich.
- Gespeicherte Abrechnungen erscheinen in einer gemeinsamen Liste ohne zusätzliche Vorschauüberschrift: Abrechnungsjahr, Objektbezeichnung, Wohnungseinheit, Vermieter gesamt oder Mieter, Status, anschließend rechtsbündig die sechs Aktionssymbole (Bleistift, Auge, Drucker, Download, Papierflugzeug, Löschen). Vermieter gesamt steht vor den Mietern derselben Einheit. Versendet wird grün dargestellt. Vorhandene Aktionen bleiben rechtsbündig. Die Vorschau erhält ein Auge mit Pupille und die Druckfunktion einen Drucker mit sichtbarem Papier. Download verwendet einen fontunabhängigen SVG-Pfeil in eine Ablageschale, mit derselben 24 × 24 px Symbolgröße, Strichstärke und Klickfläche wie Druck und Vorschau; keine Unicode-Pfeile als Aktionssymbole. Das Papierflugzeug versendet gespeicherte Mieterabrechnungen. Die Symbole haben einen Tooltip und einen zugänglichen Namen. Je Abrechnung genau eine ungekürzte Zeile mit ausreichendem vertikalem Abstand; bei zu geringer Bildschirmbreite horizontaler Überlauf ausschließlich innerhalb der Liste. Mietervorschau erstellen legt die Vermieterübersicht und alle vollständigen Mieterabrechnungen gemeinsam im Archiv ab und öffnet keine separate Vorschau; das Auge öffnet den gespeicherten Dokumentstand. Bei unvollständigen Angaben oder abgelehnter Korrektur wird der gesamte Erstellvorgang abgebrochen. Versandstatus: Nicht versendet oder Versendet; bei Korrekturen mit Präfix Korrigiert V1, V2 usw. Unveränderte Inhalte ändern weder Version noch Status. Änderungen nach Versand und erneuter Versand benötigen Bestätigung; Versandstatus erst nach bestätigter Mailserver-Annahme setzen.
- Der Titel „Gespeicherte Abrechnungen“ nutzt dieselbe Kopfzeile wie „Kontakte“. Im mobilen Hochformat stehen die drei Filterchips links und das Filter-Symbol mit Aufklapppfeil rechts in derselben Zeile; die aufgeklappten Filterfelder bleiben darunter gleich breit.

## Desktop-Dichte: 75 %

- Ab 1024 px Browserbreite wird die gesamte Bildschirmdarstellung in Vorschau
  und Liveversion einheitlich auf 75 % skaliert (`assets/desktop-density.css`).
  Der Browser bleibt für die Abnahme auf 100 %; ein zusätzlicher Browserzoom
  multipliziert sich mit der Seitenskalierung.
- Unter 1024 px bleiben Tablet-/Mobilansichten unverändert. Druck/PDF und
  eingebettete Rechner erhalten ebenfalls keine zusätzliche Skalierung.
- Logo, Abstände, Farben, Buttons und Admin-Schriften bleiben an dieselben
  zentralen Regeln gebunden. Nachfolgende Pixelangaben sind Layoutwerte vor der
  Desktop-Skalierung, beispielsweise 250 px Logo → 187,5 px sichtbare Breite.
- Dynamische Header-Messungen müssen Bildschirmrechtecke in unskalierte
  Layoutwerte zurückrechnen. Keine zweite Skalierung der reservierten Höhe.
- Bei 100 % Browserzoom Desktopbreiten 1024/1440/1920 sowie den Wechsel zurück
  zu Mobil prüfen: kein horizontaler Überlauf, kein abgeschnittener Header,
  erreichbare Dialoge und gleichbleibende Höhe bei internen Seitenwechseln.

## iOS-PWA und Safe Area

- Alle generierten HTML-Routen behalten genau ein Viewport-Meta-Tag mit `viewport-fit=cover`.
- In installierten iPhone-Web-Apps liegt die gemeinsame Markenleiste mit dem oberen Innenabstand `env(safe-area-inset-top, 0px)` unterhalb der Statusleiste/Dynamic Island. Der Bildheader erhält diesen Abstand nur, wenn keine gemeinsame Markenleiste vorhanden ist; keine doppelte Safe-Area-Addition.
- Änderungen gelten auch nach dem finalen CSS-Build für Startseite, Rechner, Info-, Rechts- und Portalansichten. Safari und installierte PWA im Hoch-/Querformat sowie die untere Aktionsleiste auf Abstand zum Home-Indikator prüfen.

## 2. Header und Navigation

- Das Logo bleibt linksbündig in der weißen Markenleiste. Es wird ausschließlich
  **vertikal in der gesamten weißen Fläche zentriert**, einschließlich der
  Navigationszeile; keine horizontale Zentrierung der Logo-/Textgruppe.
  Desktop-Logo: 250 px breit und proportional skaliert. Der zweizeilige
  Beschreibungstext steht daneben, Anmelde-/Portalzugang und Navigation rechts.
  Auf breiten Ansichten sind Logo und Beschreibung über beide Rasterzeilen
  vertikal zentriert. Mobil bleibt das Logo links mit 176 px gemäß gemeinsamem Breakpoint.
- Beschreibung: „Immobilienrechner für“ / „Kauf, Sanierung und Investment“.
- Hauptnavigation: „Preise“, „Warum ImmoCheck?“, „Immobilien ABC“ in dieser Reihenfolge.
  Die Mieterabrechnung bleibt über `/nebenkostenabrechnung/` und ihre Startseiten-Kachel erreichbar.
  Immobilien ABC unter `/immobilien-abc/` öffnet im gemeinsamen Contentfenster mit Suche,
  Themenfiltern sowie 120 alphabetisch sortierten, aufklappbaren Begriffen mit Erklärung
  und Beispiel; keine zweite Header-, Footer- oder Navigationsinstanz.
- Die Admin-Bereichsauswahl verwendet auf Desktop und Mobil dasselbe
  aufklappbare „Admin-Menü“ mit aktivem Bereich im Auslöser und senkrechter Liste.
  Die Liste startet geschlossen und schließt nach Auswahl, Escape oder Außenklick.
  Der dunkelgrüne Balken folgt der Maus bei unveränderten Zeilenmaßen; außerhalb
  der Zeilen und auf Touch-Geräten markiert er ausschließlich die aktive Auswahl.
  Tastaturpfeile bewegen den sichtbaren Fokus, Enter/Leertaste wählen den Bereich.
  Keine dauerhafte horizontale Tab-Leiste nur auf Desktop.
- Innerhalb der Benutzerverwaltung stehen vier gleich breite Bereichsbuttons in
  einer Reihe. Bei wenig Platz bleiben die Symbole mit zugänglichen Namen
  sichtbar. Bearbeiten, Sperren und Löschen stehen als Symbole am rechten
  Rand des Benutzereintrags.
- Mobile Hauptnavigation über das gemeinsame Burger-Menü; keine zusätzliche
  seiteneigene Navigation. Das aufgeklappte Menü sitzt unter der Markenleiste.
- Die drei Beschriftungen „Jetzt anmelden“, „Zum Nutzerportal“ und „Zum Adminportal“
  verwenden ausdrücklich dieselbe Schriftgröße (`--nic-body-font-size`, aktuell
  20 px in der veröffentlichten Konfiguration), Schriftstärke 700 und Zeilenhöhe 1,2.
  Diese Regel gilt für den Link und seinen Text-Span, unabhängig vom Anmeldestatus.
- Anmeldung, Nutzerportal und Adminportal verwenden dieselbe Buttonbreite und
  -höhe. Bereits vor der Authentifizierungsantwort wird die breiteste mögliche
  Beschriftung reserviert; ein Labelwechsel darf keine Größenänderung auslösen.
  Auf Desktop sind ab dem ersten Rendern mindestens 224 × 46 px reserviert,
  damit auch der Wechsel von der gebündelten zur gespeicherten Schriftgröße
  (aktuell 16 → 20 px) die Buttonfläche nicht verändert. Größere benutzerdefinierte
  Schriften dürfen bei Bedarf mehr Platz erhalten; mobil bleiben die Iconflächen 44 × 44 px.
- Anmelde-/Portalzugang verwendet den tatsächlichen Anmeldestatus. Auf schmalen
  Ansichten bleiben zugängliche Icon-Schaltflächen mit 44 × 44 px Bedienfläche.
- Startseite, Rechner und die drei Informationsseiten verwenden denselben
  Bildheader, dieselbe Typografie und dieselbe Höhenberechnung.
- Nur die aktive Ansicht bestimmt `heroTitle` und `heroText`. Die alte
  Rechnerinitialisierung darf weder Startseiten- noch Informationstitel überschreiben.
- Die Headerhöhe wird anhand aller Titel-/Beschreibungskombinationen für die
  aktuelle Breite gemessen. Unsichtbare Messkopien dürfen keine IDs oder Formularnamen
  übernehmen: insbesondere Radiofelder dürfen nicht die aktive Rechnerauswahl verändern.
  Sie wird für die aktuelle Breite und Typografie reserviert. Beim internen Wechsel bleibt sie stabil.
  Keine zweite Rücksetzlogik, die erst einen falschen Titel sichtbar schreibt.
- Kein seitenspezifisches Nachbauen von Logo, Grafik, Schriftgrößen oder Abständen.
- Startseite, alle fünf Kalkulatoren und alle Contentseiten (einschließlich Über uns,
  Kontakt, Anmeldung und Immobilien ABC) verwenden denselben Bildheader und denselben Footer.
  Nur die aktiven Content-Felder `headerTitle` (max. 70 Zeichen) und
  `headerDescription` (max. 90 Zeichen) variieren je Seite. Leere Felder
  bleiben ohne Ersatztext und ohne Leerraum. Schriftgrößen, Logo, Layout,
  Header-Höhenmessung und Footer werden nicht je Route dupliziert.
- Admin- und Nutzeransichten sowie Rechtsansichten behalten ihre bestehenden
  Zugangs- und Inhaltslogiken; kein zusätzlicher Header oder Footer wird erzeugt.

- In allen rechtlichen Ansichten zeigt die Zurück-Schaltfläche „ZURÜCK“ mit linkem Pfeil und führt zur unmittelbar vor dem Öffnen verwendeten Seite zurück. Rechner-Eingaben, URL einschließlich Abfrage/Anker und Scrollposition bleiben erhalten. Wechsel zwischen rechtlichen Hinweisen behalten dasselbe ursprüngliche Rücksprungziel. Nur bei direktem Aufruf ohne bekannte Ursprungsseite dient die Startseite als Rückfallziel.

## 3. Inhaltsseiten und Abstände

- Redaktionelle Fotos (Startseite und Inhaltsseiten) nutzen ausschließlich im Smartphone-Querformat bis 1023 px Breite und 500 px Höhe ein Panorama von 2,35:1 über die volle verfügbare Bildbreite. Originaldateien bleiben unverändert. Der Ausschnitt der vorhandenen Motive wird anhand der Medien-ID auf die Köpfe beziehungsweise wesentlichen Motivdetails ausgerichtet; neue Motive können über die vorhandene HTML-Klasse ic-focus-top/upper/center/lower/bottom individuell ausgerichtet werden. Im mobilen Hochformat und bei einspaltigen redaktionellen Bildrastern gilt der gemeinsame Bildzuschnitt 16:9; zweispaltige Desktop-/Tablet-Raster nutzen in Creme-Bild-Panels quadratische Fotos, ungerahmte Fotos behalten den bestehenden 4:5-Standard. Dieselben individuellen Motivfokusse gelten bei allen Zuschnitten. Logos und Dokumentvorschauen bleiben unverändert.
- Startseite und die vorhandenen cremefarbenen redaktionellen Bild-Panels (auch Nebenkostenabrechnung) nutzen den zentralen Landing-Standard in content-columns.css: bestehende Cremefarbe, gemeinsamer Panelradius und Text-/Button-Innenabstand. In einspaltigen Rastern reicht das Foto bis auf 6 CSS-px an die Paneloberkante und Seiten heran, mit vier abgerundeten Ecken. Text und Buttons behalten dieselbe innere Breite, weißer Außenabstand der Inhaltskarte bleibt sichtbar. Keine zusätzliche Startseiten-Einrückung oder getrennte Bildgrößen; Rechnerformulare und ungerahmte redaktionelle Abschnitte bleiben eigenständig. Bestehende gespeicherte HTML-Markups funktionieren ohne Inhaltsmigration.

- Auf allen öffentlichen deutschsprachigen Inhaltsseiten, einschließlich Über uns, Kontakt, Unternehmens-/Rechtshinweisen und Rechner-Erklärungen, gilt deutsche automatische Silbentrennung (html lang=de / ererbte Sprachangabe, hyphens:auto samt Safari-Präfix). Fließtexte und Listen bevorzugen Wort-/Silbengrenzen; Notumbruch nur bei überlangen Wörtern. Keine Änderung an Eingabefeldern oder Admin-/Arbeitsmasken.

- Mieterabrechnung, Preise und Warum ImmoCheck? zeigen ihre H1 im Bildheader;
  die weiße Inhaltskarte wiederholt keine zweite H1.
- Weiße Inhaltskarte: zentriert, volle verfügbare Breite ohne zusätzliche schmale Textspalte,
  `border-box`, Rahmen 1 px `#e2e9e5`, Radius aus `--nic-brand-radius`.
- Karten-Innenabstand: 18 px auf Desktop; auf Touch-Geräten horizontal der gemeinsame responsive Abstand clamp(8px,1.2vw,18px), für Landing-Startseite und Inhaltsseiten identisch. Die gemeinsame Erklärbox ist der Standard für neue Contentkarten.
- Zwischen Unterkante der weißen Textkarte und Oberkante des Footers liegen
  **16 px**, wie auf den anderen Inhaltsseiten. Gemeinsamer Token:
  `--nic-content-footer-gap: 16px`. Bei den integrierten Informationsseiten setzt
  `main.section` diesen Abstand als unteren Innenabstand.
- Die zusammengeführte Mieterabrechnungsbox wächst bei kurzen Inhalten im verfügbaren Hauptbereich bis zum normalen Footer-Abstand mit. Sie übernimmt die Höhenregel der bisherigen Inhaltskarte; die gemeinsame Mindesthöhe der Rechner-Erklärboxen begrenzt sie nicht.
- Karte und Footer dürfen sich weder berühren noch überlagern. Den Abstand
  auch bei kurzen, langen und mobil umgebrochenen Inhalten erhalten.
- Keine leeren Buttons oder Platzhalter verwenden, um Desktop-Lücken zu kaschieren.
- Direkte Inhaltsseiten liefern nur ihren passenden Haupttext im HTML aus. Die
  für interne Rechnerwechsel benötigten inaktiven Formularfelder werden aus einem
  gemeinsamen externen Skript vor der Rechnerinitialisierung eingebunden. Auf
  Über uns und Kontakt enthält der ausgeblendete Bildheader keine Rechnertexte.

## 4. Texte, Typografie und Buttons

- Die serverseitige HTML-Filterung muss eingebettetes JavaScript und CSS
  unverändert erhalten. Umlaute, Trennstriche, Mittelpunkte und Symbole dürfen
  in dynamischen Rechnertexten nicht als HTML-Zeichencodes erscheinen. Ganze
  deaktivierte Blöcke einschließlich ihrer Skripte werden weiterhin entfernt.

- Markenleiste, Bildheader und Hauptinhalt verwenden `text-size-adjust: 100%`
  (einschließlich `-webkit-`), damit mobile Browser Texte beim Drehen nicht
  eigenständig vergrößern. Admin-Schriftgrößen und Browserzoom bleiben erhalten.

- Schriftfamilie und Größen für Fließtext, H1–H4, Untertexte und Hinweise kommen
  aus Admin → Layout und den gemeinsamen CSS-Variablen. Keine unabhängigen
  Schriftwerte nur für eine Informationsroute einführen.
- Auf Smartphones bleibt die Rechner-Buttonleiste im Hoch- und Querformat beim Scrollen 5 px oberhalb des unteren sicheren Bildschirmrands fixiert. Am Scrollende steht der Footer mit 16 px Abstand über der sichtbaren Buttonleiste. Die Reserve folgt der tatsächlichen Leistenhöhe und berücksichtigt den sicheren Bildschirmrand einmal.
- Farben, Button-Hintergrund, Button-Textfarbe und Button-Radius werden aus
  den zentralen Admin-Einstellungen übernommen, auch in Nutzer-/Profilansichten.
  Keine neuen fest kodierten dunklen Standardbuttons als Ersatz.
- Plus-Aufklappsymbole verwenden auf allen Rechnern dasselbe zentrale Layout.
  Admin → Layout → Style steuert Plusflächen-Hintergrund, Umrandungsfarbe,
  Zeichen-Größe (8–24 px) und Innenabstand zum Rand (0–6 px). Die Schaltfläche
  bleibt 38,4 × 38,4 px groß; die Werte sind so begrenzt, dass Pluszeichen,
  Innenabstand und Umrandung zusammen in diese Fläche passen. Änderungen gelten
  für `.plus-btn`, `.market-check-toggle` und die Plus-Pseudoelemente der
  aufklappbaren Rechnerkarten.
- Die drei Pluszeichen im dunklen Footer haben eine eigene Admin-Gruppe. Sie
  steuert Flächen-, Rand- und Zeichenfarbe sowie Zeichen-Größe (8–16 px) und
  Innenabstand (0–3 px) unabhängig von den Rechner-Pluszeichen. Das Footer-Icon
  bleibt 24 × 24 px; die Maximalwerte füllen die Fläche, ohne sie zu überragen.
- Texte nutzen die verfügbare Breite ihrer vorgesehenen Karte. Keine zusätzliche
  schmale Textspalte oder versteckte `max-width` innerhalb der Einführung.
- HTML-Sprache `de`; längere deutsche Texte mit automatischer Silbentrennung
  (`hyphens: auto`, Safari zusätzlich `-webkit-hyphens: auto`). Wörter nicht
  willkürlich mit `word-break: break-all` trennen. Keine festen Zeilenumbrüche
  zur Korrektur einer einzelnen Bildschirmbreite.
- Sanierungsaufteilung, Modernisierung und monatliche Budgetausgaben zeigen je einen
  grünen Button „Vorschläge übernehmen“ und ein kleines rotes X. Im Mobil-Hochformat
  nutzt der grüne Button „Untertexte (px)“, sonst die Grundschriftgröße. Reicht die
  Breite für die Beschriftung nicht aus, wächst der Button mit dem Textumbruch. Das X setzt die Werte der geöffneten Maske
  nach Bestätigung zurück.
- In Sanierungs- und Modernisierungsmasken (Eigennutzung, Vermietung, Fix & Flip) sind die editierbaren Teilflächen vor m² auch leer durch eine dezente Unterlinie sichtbar. Eine ausdrücklich eingegebene Teilfläche berechnet und übernimmt unmittelbar den Betrag des entsprechenden Gewerks nach dem vorhandenen Richtwert; andere unverbindliche Vorschläge bleiben unverändert. Ein manuell eingegebener Eurobetrag bleibt bei Flächenänderungen erhalten. Mehrstellige und dezimale Flächeneingaben bleiben fokussiert; bestehende Summen, Puffer, Speicher- und Modusgrenzen gelten unverändert.
- Im Budget-Rechner steht in der Karte „4. Dein monatlich verfügbares Budget“ ein
  grüner Button „Budget in Finanzierung übernehmen“ in einer eigenen, mittig ausgerichteten
  Zeile. Darunter erklärt der Untertext „Monatsrate, Zinssatz und Tilgung werden übernommen.“
  die Aktion. Seine Schriftgröße folgt immer der zentralen Einstellung „Hinweistexte (px)“.
  Der Button zeigt bei Hover, Tastaturfokus und aktivem Klick einen sichtbaren
  Zustand. Nach erfolgreicher Übernahme erscheint im Finanzierungsrechner eine kurze
  Bestätigung. Die folgenden Ergebnisabschnitte heißen „5. Wieviel Haus kann ich mir leisten?“ und
  „6. Monatliche Tilgung- und Restschuld“.
  Seine Schriftgröße folgt
  im Mobil-Hochformat „Untertexte (px)“, sonst der Grundschriftgröße. Er überträgt
  Monatsrate, maximale Darlehenssumme, Sollzins und
  anfängliche Tilgung in „Finanzierung & Restschuld“ und setzt den Betrachtungszeitraum
  auf zehn Jahre. Dort bleibt die übernommene Monatsrate fix, während Sollzins,
  Tilgung und Betrachtungszeitraum verändert werden können; die Darlehenssumme passt
  sich an Zins und Tilgung an. Sondertilgung startet bei null. „Finanzierung neu
  kalkulieren“ löscht den Übernahmestatus und gespeicherte Eingaben und stellt die
  Standardwerte wieder her.
- Bei der Budgetübernahme entspricht der übertragene Darlehensbetrag dem gerundet
  angezeigten Budgetbetrag. Die Bestätigung bleibt kurz sichtbar oben im Viewport;
  nach dem Wechsel zur Finanzierung steht die Seite am Anfang.
  Die Bestätigung folgt am Desktop der Breite des Finanzierungsrechners und füllt
  mobil die verfügbare Breite mit mindestens 16 px Seitenabstand
  und nutzt die neutrale Highlight-Farbe aus dem Layout.
  In der Bestätigung beginnt „Deine Monatsrate bleibt fix.“ auf einer neuen Zeile.
- Website-Buttons und klickbare Startseiten-Kacheln zeigen beim Darüberfahren eine
  leichte Abdunklung mit stärkerem Schatten und beim Drücken eine sichtbare
  Rückmeldung. Grundfarben und Formen bleiben unverändert.
- Inhalte wachsen mit der eingestellten Schriftgröße. Überschriften, Buttons
  und Untertexte weder abschneiden noch auf feste Texthöhen begrenzen.
- Sichtbare Bezeichnungen: „Mieterabrechnung“, „Warum ImmoCheck?“ sowie am
  Startseitenbutton „Nebenkosten abrechnen“ mit Dokument-Symbol und
  Untertext „Betriebskosten erfassen und versenden“. Die Gruppenüberschrift lautet
  „Mieterabrechnung“. Das Symbol steht bereits im HTML, auch bei internem
  Wechsel zur Startseite.
- Die Titel in Startseiten-Kacheln bleiben bei jeder Bildschirmbreite einzeilig. Ihre Bezeichnungen entsprechen den Einträgen im Rechner-Dropdown, auch nach einem internen Seitenwechsel.
- Titel, Texte und Zielverknüpfung des Mieterabrechnungsbuttons bleiben wie die
  anderen Inhalte zentral konfigurierbar. Die Startseiten-Einstellungen liegen
  unter `meta.website`; keine zweite unabhängige Text-/Linkquelle pflegen.

## Startseiten-Einführung und spezielle Hinweistexte

- Die bestehende Startseiten-Einführungsbox (`nic-home-copy`) steht innerhalb des Hauptinhalts **vor** den Gruppen mit Rechner- und Mieterabrechnungsbuttons. Zwischen Einführung, Buttongruppen und Footer gelten weiterhin die vorhandenen zentralen Abstandsregeln; die Einführungsbox erhält keine künstliche Höhenstreckung.
- Im Budget-Rechner erscheint die Ergänzung zum Eigenkapital nicht mehr rechts in der Feldüberschrift, sondern als eigener Hinweis direkt unter dem Eingabefeld mit dem Wortlaut „Frei verfügbarer Betrag“.
- Der Hinweis „geändert (bitte prüfen)“ beim Fix-und-Flip-Verkaufspreis und der Eigenkapital-Hinweis nutzen die zentrale Schriftgröße `--nic-hint-font-size` aus Admin → Layout → Hinweistexte (px); Die gelbe Box unter „VK nach Sanierung“ verwendet dieselbe Schriftgröße einschließlich der fett gesetzten Einleitung und nutzt deutsche Silbentrennung. Die gelbe Eigenkapital-Hinweisbox in Fix & Flip verwendet diese Größe durchgehend und erklärt die Darlehensreduzierung anhand des eingesetzten Eigenkapitals und der eingesparten Zinsen.

- Auf Mobilgeräten stehen „Notar + Grundbuch“ und „Makler beim Kauf“ in den Kaufnebenkosten-Eingaben jeweils auf einer eigenen Zeile über die volle verfügbare Breite, in dieser Reihenfolge. Desktop-Spalten und bestehende Eingaben/Berechnungen bleiben erhalten.
- In Vermietung und Eigennutzung teilen sich Zins p.a. und Tilgung p.a. im Panorama-Modus die verfügbare Zeilenbreite gleichmäßig (je 50 % abzüglich Abstand). Der Finanzierungsregler steht darunter in einer eigenen vollen Zeile. Nur sein Erklärungstext folgt „Hinweistexte (px)“. Notar + Grundbuch und Makler haben dieselbe Eingabeoberkante. Die Beschriftung „Mitfinanzieren“ ist zentriert über der Checkbox positioniert. Mobile bleibt gemäß den bestehenden Vollbreiten-Regeln.
- Die sechs Rechner-Kacheln im Inhaltsbereich stehen im mobilen Hochformat in zwei gleich breiten Spalten und drei Reihen.
- Bei Fix & Flip steht die Zeile „Kaufnebenkosten / Mitfinanzieren“ im Hoch- und Querformat direkt unter „Makler beim Kauf“. „Mitfinanzieren“ steht mittig über der Checkbox. Zins und Tilgung teilen sich die verfügbare Breite gleichmäßig.
- Änderungen an Notar- oder Maklerwerten verändern den manuell gewählten Finanzierungsprozentsatz nicht. Bei automatischem Eigenkapital wird der Bedarf aus den aktuellen Kosten erneut bestimmt; manuell eingetragenes Eigenkapital bleibt erhalten.

## Ergebnisboxen der Rechner

- Der Kacheltitel für die monatliche Kreditrate in der Eigennutzung lautet „Monatliche Kreditrate“.

- Ergebnisraster werden je Rechner anhand der Zahl sichtbarer Kacheln
  ausbalanciert und bleiben bei höchstens vier Boxen pro Desktop-Zeile: Fix & Flip
  zeigt acht Standard-KPIs als 4 + 4; mit aktiver Marktdifferenz als 3 + 3 + 3.
  Eigenheim zeigt nur seine acht Kauf- und Monatskosten-KPIs als 4 + 4; die
  projektbezogenen KPIs „Dein Geld im Projekt“ und „Maximal vertretbarer Kaufpreis“
  bleiben dort ausgeblendet. Der Eigenheim-Budgetübertragungsbereich erscheint
  nicht im Fix-&-Flip-Modus. Sechs Budget-Kacheln stehen als 3 + 3;
  sieben Vermietungsergebnisse als 4 + 3. Bei neun Boxen gilt 3 + 3 + 3.
  Einzelne Restboxen werden vermieden, wenn eine gleichmäßigere Spaltenzahl passt.
- Mobilgeräte zeigen eine Kachel pro Zeile. Lange Inhalte bleiben innerhalb
  ihrer Kachel lesbar.
- Werte und direkt anschließende Texte oder Einheiten behalten sichtbar einen
  Abstand, auch wenn sie in einer Zeile umbrechen. Inline-Elemente dürfen in
  Rechnerkacheln nicht ohne Abstand aneinandergrenzen.
- Schieberegler und Eingabe-/Übernahmebereiche behalten ihre eigene Zeile und
  werden nicht in Ergebnisraster einsortiert.
- Im Zinsszenario der Anschlussfinanzierung steht „0 %“ links, der aktuelle Sollzins mittig und „10 %“ rechts. Bei wenig Platz darf der mittlere Text umbrechen. Der Erklärungstext ist linksbündig und nutzt automatische deutsche Silbentrennung.
- Das Zinsdiagramm trägt die Überschrift „Hypothekenzinsen – 10 Jahre“; die historische Datenreihe bleibt vollständig erhalten.
- Im Eingabebereich zur Immobilie lautet die Feldbezeichnung „Grundstück“.
- Zwischen gemeinsamer Buttonleiste und Footer bleiben mindestens 16 px
  Layoutabstand, auch am Ende des Scrollbereichs. Dies gilt für Desktop, Mobil,
  Querformat und Tablet sowie alle fünf Rechner. Die Desktop-Skalierung bleibt
  gemäß Abschnitt Desktop-Dichte erhalten. Der davon unabhängige Sticky-Abstand
  zum unteren Fensterrand bleibt 5 px.
- Finanzierung und Restschuld stehen als normaler DOM-Abschnitt im gemeinsamen
  `main.section`-Rahmen. Das Ergebnisraster verwendet dieselben Layoutregeln wie
  die anderen Rechner; Finanzierungselemente erhalten eindeutige IDs und lokal
  begrenzte Sonderregeln, damit keine Eingabefelder oder Styles anderer Rechner
  überschrieben werden.

## Erklärboxen der sechs Werkzeuge

- Budget, Eigenheim, Vermietung, Fix & Flip, Finanzierung und Mieterabrechnung
  erhalten genau eine gemeinsame Erklärbox direkt unter dem Grafikheader.
  Andere Ansichten erhalten keine fremden Erklärtexte. Auf der Mieterabrechnung werden Produkt-Einleitung und Erklärung in genau einer Box zusammengeführt; keine zusätzliche untere Textbox. Rechnerfunktionen bleiben erhalten.
- Quelle: `assets/site-settings.json` → `content` und Admin → Content; je Box etwa 1.000 Zeichen mit
  H2, einleitendem Absatz und zwei ergänzenden H3-/Textabschnitten. Keine Kopie
  der Überschrift oder Beschreibung aus dem Grafikheader. Deutschlandbezug und
  passende interne Links verwenden, keine unbelegten Leistungsversprechen.
- Alle sechs Boxen sind unter Admin → Seiten & Metadaten bearbeitbar. `description` enthält den vollständigen Text als HTML; der erste Absatz bildet die mobile Einleitung. Bei Mieterabrechnung bleibt der Bildheader-Titel getrennt von `boxTitle`. Neue/angepasste Inhalte ersetzen die Anzeige und werden bei der Höhenmessung berücksichtigt.
- Die bestehende Server-Schnittstelle speichert die normalisierten Contentdaten kompatibel unter `meta.content`; `content` und `meta.content` referenzieren im Frontend dieselben Daten. Beim Laden werden beide Formate unterstützt. Keine zweite redaktionelle Quelle und keine Änderung an Datenbank, Zugangsdaten oder Serverinstallation.
- Schriftfamilie sowie Fließtext- und Überschriftengrößen (H1 bis H4) kommen jeweils aus
  Admin → Layout. Redaktionsüberschriften verwenden ihre eigene Ebene statt der H2-Größe. Farben, Gewicht, Zeilenhöhe, Radius und zentrierte Ausrichtung bleiben unverändert; Rechtstexte bleiben linksbündig. Rechner-Steuerelemente und Mieter-App bleiben unverändert.
- Auf Desktop und Tablet sind auf den Rechnerseiten zunächst die ersten beiden Absätze
  einschließlich der Überschrift des zweiten Abschnitts sichtbar. Rechts unten
  steht `weiterlesen`. Ein natives `details`/`summary` öffnet den
  verbleibenden Text; `weniger anzeigen` schließt ihn wieder. Beim Wechsel
  zu einem anderen Werkzeug beginnt die Box erneut eingeklappt.
- Bei gleicher Fensterbreite und Typografie haben alle Boxen dieselbe minimale
  Höhe in eingeklapptem Zustand; die Messung berücksichtigt die Desktop-Skalierung.
  Beim Aufklappen wächst der Text natürlich ohne Abschneiden.
- Der vollständige Text steht bereits im HTML der direkten Route, auch mobil.
  Öffnen erfordert keinen Netzwerkabruf; Tastaturbedienung bleibt möglich.

## 5. Startseite

- Desktop: Mieterabrechnung links; daneben Kaufplanung mit Budget und
  Finanzierung. Darunter Objektprüfung mit Eigennutzung, Vermietung und Fix & Flip.
- Mobil: Gruppen und sämtliche Buttons untereinander, innerhalb der verfügbaren Breite.
- Unter den Button-Gruppen steht die Contentbox „Startseite · Einführung“ mit
  dem konfigurierten Einführungstext. Sie nutzt die volle verfügbare Kartenbreite.
- Rechnerbuttons verwenden die bestehenden gemeinsamen Controls, Symbole und
  Zustandsregeln. Keine zweite visuell abweichende Button-Familie.

## 6. Footer

- Ein gemeinsamer Footer auf allen Ansichten; Breite am App-Container ausrichten,
  keine JavaScript-Nachmessung oder seitenspezifische Verschiebung.
- Bereiche „Folge uns“, „Über uns“, „Kontakt“ sowie die gemeinsamen rechtlichen
  Links und Cookie-Einstellungen wiederverwenden. Keine doppelten Footer-Blöcke.
- Wenn keine Social-Media-Einträge gepflegt sind, steht auf Desktop „Über uns“
  links oben und „Kontakt“ rechts oben. Die rechtlichen Links bleiben darunter
  über beide Spalten. Die vorhandene Social-Sichtbarkeit steuert dies per CSS;
  keine zusätzlichen Serverabfragen oder nachträgliches Verschieben von DOM-Knoten.
  Mit Social-Einträgen gilt das bisherige Raster.
- Mobil im Hochformat bis 700 px behalten die drei Bereiche ihre vorhandenen Aufklappfunktionen und Abstände. Vor den Überschriften stehen die Symbole Nutzergruppe, Blatt und Brief; die rechtlichen Links bleiben direkt sichtbar und zentriert.
- Alle anderen Ansichten verwenden nebeneinanderliegende sichtbare Bereiche mit senkrechten Trennlinien. Ohne Social-Einträge stehen „Über uns“ links und „Kontakt“ rechts. Darunter steht ein eigener, zunächst geschlossener Bereich „Rechtliches“ mit Schildsymbol; er enthält dieselben rechtlichen Links und den vorhandenen Cookie-Hinweis. Beim Wechsel zurück zum mobilen Hochformat sind diese Links direkt sichtbar.
- Sichtbarkeitsregeln, zentrale Farben/Schrift-/Plus-Einstellungen, der äußere Footer-Abstand und alle Linkziele bleiben erhalten.
- Farben und Typografie kommen aus den gemeinsamen Einstellungen. Deutsche
  Silbentrennung und normale Umbrüche auch im Footer erhalten.
- Der gemeinsame Abstand zum Inhalt bleibt 16 px; keine lokale Nullsetzung.

## 7. Zuständigkeiten im Code

| Bereich | Gepflegte Quellen / Build-Schritte |
| --- | --- |
| Gemeinsame Routen und aktive Ansicht | `assets/unified-calculator-navigation.js`, `scripts/build_unified_navigation.py` |
| Erklärboxen / mobiles Weiterlesen | `assets/site-settings.json`, `assets/calculator-explanations.js`, `.css`, `scripts/build_calculator_explanations.py` |
| Gemeinsame Desktop-Skalierung | `assets/desktop-density.css`, Einbindung über `scripts/build_unified_navigation.py` |
| Erste stabile Darstellung | `assets/initial-layout.js`, Einbindung über `scripts/build_unified_navigation.py` |
| Bildheader und Höhenreservierung | `assets/stable-header.js`, `assets/stable-header.css` |
| Markenleiste, Logo, responsiver Footer | `assets/immocheck-brand-theme.css`, `assets/header-layout.css` |
| Einstellungen, Meta, Ansichtsanbindung | `assets/site-settings.js`, `assets/site-integration.js` |
| Startseite und integrierte Informationskarten | `assets/homepage.html`, `assets/homepage.css` |
| Direkte Inhaltsrouten und gemeinsame Shell | `scripts/build_settings_pages.py`, `scripts/finalize_shared_layout.py` |
| Gemeinsame Typografie | `scripts/centralize_layout_typography.py` |
| Gemeinsame Ergebnisraster | `assets/immocheck-brand-theme.css` (eine wirksame Fassung je Selektor und Medienbedingung) |
| Gemeinsame Rechner-Aktionsleiste | `scripts/centralize_calculator_actions.py`; keine historischen Breiten-Patches erneut einbinden |
| Statische Rechnerstile | `scripts/modularize_calculator_styles.py` bündelt benachbarte Blöcke gleicher Zuständigkeit; Reihenfolge, bestehende Komponenten und dynamische Stile bleiben erhalten |
| Mieterabrechnung | Isolierte Stile in `assets/nebenkostenabrechnung.js`; gemeinsames Aktionsgelb für Weiter, Import und Positionen, eigene Druck-/PDF-Regeln |
| Verbindlicher Build und vollständige Prüfungen | `.github/actions/build-site/action.yml` |
| GitHub-Entwicklungsvorschau (`develop`) | `.github/workflows/pages.yml`, `scripts/prepare_github_preview.py` |
| Aktive STRATO-Veröffentlichung / isolierter Test | `.github/workflows/strato-production.yml`, `.github/workflows/strato-stage.yml` |

Der gepflegte Ausgangsstand `source/index.html` wird durch gemeinsame Generatoren
weiter verarbeitet. Deshalb die endgültige generierte Ausgabe prüfen; eine
Änderung in einem frühen Build-Schritt allein genügt nicht. `_site/` nicht als
Quellcode bearbeiten oder veröffentlichungsrelevante Änderungen nur dort ablegen.

## 8. Abnahme gemeinsamer UI-Änderungen

1. Startseite, alle fünf Rechner und alle drei Informationsseiten vergleichen.
2. Desktop und Smartphone prüfen; bei Header-/Footer-Änderungen auch Querformat.
3. Direkte URLs, interne Wechsel und Browser-Zurück/Vorwärts prüfen: richtige
   Titel/Metadaten, gemeinsame Headerhöhe, kein sichtbarer fremder Rechnertitel.
4. Schrift-/Farb-/Radius-Einstellungen aus dem Adminbereich berücksichtigen.
5. Weiße Inhaltskarte bis Footer prüfen: 16 px Abstand, keine Überlagerung,
   keine abgeschnittenen Texte oder horizontalen Überläufe.
6. Die erforderlichen Prüfungen des STRATO-Produktionsworkflows bestehen lassen. Die
   vorhandenen Browserprüfungen in `scripts/verify_unified_navigation.cjs` und
   `scripts/verify_calculator_styles.cjs` decken gemeinsame Navigation und Styles ab.

Weiterführende Architektur- und PDF-Beschreibung: [SHARED_LAYOUT.md](SHARED_LAYOUT.md).

## Eigenheim und Eigennutzung

- Die Route `/eigennutzung/` heißt in den Rechnerbuttons „Eigenheim & Eigennutzung“,
  mit Untertext „Immobilie kaufen und selbst nutzen“.
- Die H1 lautet „Kannst Du Dir Dein Eigenheim leisten?“. Die Seite erläutert
  Hauskauf und Eigentumswohnung sowie die manuelle Erfassung laufender Kosten.
- Der Budgetrechner prüft den allgemeinen Spielraum, der Eigenheim-Rechner eine
  konkrete Immobilie. Der Einführungstext ist auf der direkten Route im HTML
  vorhanden und bei internen Wechseln nur im Modus Eigennutzung sichtbar.

- Die bisherige Logik der Eigennutzung für Marktwert und maximal vertretbaren Kaufpreis bleibt bis zur abgestimmten Lösung unverändert ([Issue #252](https://github.com/TheRealKaio/fixflip-kalkulator/issues/252)). Die Ergebnis- und Berichtswerte unterscheiden eingegebenes Eigenkapital vom tatsächlichen Bedarf laut Finanzierungsquote und weisen Abweichungen aus.

## Finanzierung: Prozent-Schieberegler und automatisches Eigenkapital (Development)

- Eigennutzung, Fix & Flip und Vermietung verwenden für das bestehende Finanzierungs-Prozentfeld einen Schieberegler, mit der bestehenden Berechnungs-ID.
- Der Regler besitzt auf Mobil und Desktop eine eigene Rasterzeile über die volle verfügbare Breite. Die Texte darunter nutzen die Schriftgröße „Hinweistexte (px)“ aus Admin → Layout.
- Die Skala umfasst mindestens 0–120 %, und bereits vorhandene höhere Werte müssen angezeigt und erhalten werden. Eingaben bleiben mit zwei Dezimalstellen kompatibel.
- Ohne manuelle Eigenkapitaleingabe folgt das bestehende Eurofeld automatisch dem aus Finanzierungsquote und Projektkosten hergeleiteten Eigenkapitalbedarf. Veränderungen von Kaufpreis und Nebenkosten aktualisieren den automatischen Vorschlag.
- Hat der Nutzer Eigenkapital selbst eingegeben, bleibt dieser Betrag auch bei Änderungen von Kaufpreis, Notar, Makler und Finanzierungsquote fix; bei einer Eigenkapitaländerung bestimmt er umgekehrt den Finanzierungsprozentsatz. Der manuelle Zustand bleibt getrennt für Eigennutzung, Fix & Flip und Vermietung gespeichert, bis eine erneute Eingabe oder ein bestätigter Rechner-Reset erfolgt.
- In Fix & Flip zeigen Regler und hellgrauer Hinweis das tatsächliche Darlehen in Prozent des Kaufpreises. Eingetragenes Eigenkapital deckt einen Teil der Projektkosten, das Darlehen deckt den Rest einschließlich Halte- und Zinskosten. Beim Verschieben des Reglers wird das notwendige Eigenkapital ermittelt. Verkaufskosten werden beim Verkauf berücksichtigt. Beim erneuten Aktivieren von „Mitfinanziert“ wird der für Kaufnebenkosten automatisch ergänzte Eigenkapitalbetrag zurückgenommen. Eine zwischenzeitliche manuelle Eingabe hat Vorrang.
- Der Regler unterstützt mindestens 0–120 % und besitzt bei 100 % eine Einrastzone von ±1 Prozentpunkt; ein bewusstes Weiterziehen über die Zone hinaus bleibt möglich.
- Vor Übernahme nach main muss der Browser-Test beide relevanten Layoutbreiten, 0 % / 120 % und manuelle Eingaben prüfen. Keine automatische STRATO-Veröffentlichung auf develop.

## Eingabefelder: Beispieltexte

- Keine grauen Platzhalter in Rechnereingaben; Ausnahme ist die Karte
  „Budget übernehmen“ (`#ownBudgetTransferCard`). Einheiten bleiben erhalten.
- Die Bereinigung gilt auch bei Einstieg über die Startseite/Inhaltsseiten und
  internen Rechnerwechseln. Finanzierung verwendet dieselbe Dokument-Typografie
  und keine separate Shadow-DOM-Ansicht.


## Nutzerdaten sichern und importieren

- Die Admin-Funktion „Nutzerdaten sichern“ exportiert Nutzerkonten als CSV mit den Spalten Vorname, Nachname und E-Mail. Der Import-Button steht rechts daneben in derselben Zeile.
- Der Import akzeptiert die unveränderte Sicherungsdatei, bis zu 2.000 Konten und 2 MB Dateigröße. Doppelte oder ungültige E-Mail-Adressen und fehlerhafte Zeilen werden vor dem Senden abgewiesen.
- Vorhandene Konten werden anhand der E-Mail-Adresse zugeordnet; nur Vor- und Nachname werden aktualisiert. Rollen, Sperrstatus und E-Mail-Bestätigung bleiben unverändert. Fehlende Konten werden als aktive, noch nicht bestätigte Benutzer angelegt.
- Die Verarbeitung ist auf Administratoren beschränkt, erfolgt transaktional und wird protokolliert. Die Serverroute lautet `users-import`; ihre API-Änderung wird erst mit dem separaten STRATO-Backend-Update wirksam.


## Admin: Inhaltszugang

- Die Tabelle zur H2-Inhaltssteuerung verwendet die Spalten „Inhalte“, „Anzeigen“ und „Nur Nutzer“. Ein aktiviertes Feld „Nur Nutzer“ beschränkt den Inhalt auf angemeldete Nutzer.
- Die drei Spalten bleiben auch auf schmalen Mobilansichten nebeneinander. Checkboxen verwenden in der gesamten Anwendung einschließlich Admin und Mieterabrechnung 22,5 × 22,5 px vor der Desktop-Skalierung, eine weiße Fläche, einen abgerundeten grauen Rahmen und einen dunklen Haken. Der Tastaturfokus bleibt sichtbar.
- Wenn „Anzeigen“ deaktiviert ist, entfernt der STRATO-PHP-Auslieferungsfilter das markierte HTML vor der Übertragung. Bei fehlender Konfiguration oder Datenbankverbindung liefert der Filter keine ungeprüfte Seite aus.

## Diagrammbeschriftungen

- SVG-Beschriftungen in Tilgungs- und Zinsdiagramm entsprechen sichtbar der Admin-Einstellung „Untertexte (px)“. Die Skalierung der SVG-viewBox wird ausgeglichen; die gemeinsame Desktop-Dichte von 75 % gilt wie für HTML-Untertexte.
- Bei Größenänderungen, Drehen des Geräts, Schriftwechsel und internem Rechnerwechsel neu messen. Jahresbeschriftungen auf schmalen Ansichten ausdünnen, ohne die Datenreihe zu kürzen; erstes und letztes Jahr erhalten.
- Nicht nur computed font-size prüfen: die tatsächlich gerenderte Schrift mit gleich eingestelltem HTML-Text vergleichen, einschließlich Mobil, Querformat, Tablet und breiten Desktopansichten.

## Immobilien ABC (15. November 2026)

- Begriffstitel: Grundschrift fett, Erklärung und Beispiel: Grundschrift, Themen- und Statusangaben: Untertext aus den Admin-Layout-Variablen.
- Suchfeld nimmt die gesamte verfügbare Contentbreite ein, mit Beispiel-Platzhalter „Begriff suchen, z. B. Grundschuld …“; diese Ausnahme betrifft nicht die platzhalterfreien Rechnereingaben.
- Über der Liste stehen der Abschnittstitel „Begriffe von A bis Z“ und direkt darunter die Ergebnisanzahl („X Begriffe von Y Begriffen“) auf allen Geräten zentriert. Die Ergebnisanzahl nutzt die zentrale Untertextgröße aus Admin → Layout; die Anzahl reagiert auf Filter und Suche.
- Unter jedem fett gesetzten Begriffstitel steht die hellgraue Kategorie linksbündig, nicht am rechten Kartenrand.
- Auf Mobil sind Themenfilter horizontal scrollbar; Texte haben keine feste Höhe und bleiben barrierearm über native Details/Summary aufklappbar.
- Rechner-Infohilfen verlinken auf den zugehörigen Begriff und erhalten den gemeinsamen Routencontroller. Die bisherigen Rechnereingaben werden beim Wechsel nicht zurückgesetzt.
- Glossareinträge werden separat in `assets/immobilien-abc.json` gepflegt; Skript und Styles liegen unter `assets/`, der Build-Einbau unter `scripts/add_immobilien_abc.py`.
- Die neue Route wird nach dem vereinheitlichten Rechner-Build und vor der Fingerprint-Erzeugung ergänzt; STRATO-Live wird durch diesen Dev-Schritt nicht aktualisiert.

## Immobilien ABC: redaktionelle Verwaltung (15. November 2026)

- Neuer Admin-Menüpunkt „Immobilien ABC“ unmittelbar nach „Seiten & Metadaten“, in derselben nativen Admin-Navigation auf Desktop und Mobil.
- 120 Ausgangsbegriffe aus `assets/immobilien-abc.json` werden erstmals geladen. Jeder Datensatz besitzt Titel, Themengebiet, Erklärung und optionales Praxisbeispiel.
- Die Liste im Editor und die öffentliche Ausgabe werden alphabetisch nach Titel sortiert; neue Begriffe werden nach dem Bearbeiten einsortiert.
- „Hinzufügen“ erzeugt einen bearbeitbaren Datensatz; jedes Element hat rechts ein rotes Mülleimersymbol zum Löschen mit Bestätigungsdialog. Speichern und Zurücksetzen verwenden die bestehenden Admin-Aktionen.
- Der veröffentlichte Datenstand wird als JSON-Zeichenfolge unter `meta.immobilienABC` in den zentralen Website-Einstellungen gespeichert. Damit bleibt die bestehende Server-Schnittstelle kompatibel (sie akzeptiert die Metadaten ohne neue Tabellen und ohne neue Freigaberoute).
- Der öffentliche Router zeigt gespeicherte Begriffe statt Ausgangsdatei, wenn solche Einstellungen verfügbar sind; andernfalls dient die Datei als Fallback.
- Die Suchzeile nutzt unabhängig von vererbten Form-CSS-Regeln die gesamte verfügbare Breite der Inhaltskarte. Platzhalter: „Begriff suchen, z. B. Grundschuld …“.

## Kontextbezogenes Immobilien ABC in den Rechnern (16. November 2026)

- Fachbegriffe erhalten eine zarte, gepunktete Unterstreichung und öffnen eine Infobox im aktuellen Rechner, ohne Seitenwechsel und ohne Rücksetzen der Eingaben.
- Die allgemeine Begriffsdefinition bleibt im Immobilien ABC zentral bearbeitbar. Erklärungen aus bisherigen Rechner-Infoboxen werden zusätzlich im selben Dialog ausgegeben; in Vermietung bleiben insbesondere die vollständigen Abschnitte „Einfach gesagt“ und „Gut zu wissen“ erhalten.
- Als Sicherung wird beim Build vor der Integration eine maschinenlesbare Inventur der bisherigen Info-Schaltflächen erzeugt: `immobilien-abc-legacy-audit.json`. Die vollständigen mehrteiligen Vermietungserklärungen werden separat unter `immobilien-abc-context.json` konserviert.
- Fehlende Begriffe aus den geprüften vollständigen Miet-Erklärungen werden ohne Überschreiben bestehender Einträge zur generierten ABC-Datenbasis ergänzt; die 120 Ausgangsbegriffe bleiben vollständig erhalten.
- Bestehende Infoknöpfe werden nur dann ausgeblendet, wenn die erforderlichen Inhalte in der neuen Darstellung verfügbar sind. Noch nicht sicher migrierte Hinweise dürfen nicht verloren gehen.
- Der Browser-Regressionstest überprüft die Erklärung, die zusätzlichen Abschnitte sowie unveränderte URL, Dokumentinstanz und Rechnerwerte nach dem Schließen.

### Vollständiger Abgleich der historischen Info-Logik

- Der Dev-Build extrahiert die 20 vollständigen Hilfetexte aus dem vorhandenen Fix-&-Flip-`info`-Objekt sowie die neun strukturierten Vermietungs-Hinweise, jeweils mit Haupttext, „Einfach gesagt“ und „Gut zu wissen“.
- Historische Feldschlüssel und KPI-Titel werden aus dem tatsächlich generierten HTML zugeordnet; unbekannte Schlüssel verhindern ein stilles Entfernen der alten Information.
- Die Kontextansicht ersetzt die Symbole auch bei Fix-&-Flip-Kennzahlen und bei den beiden Vermietungskennzahlen „Cashflow“ und „Kaufpreisfaktor“. Der Link ist der dezent punktiert unterstrichene Feld- bzw. Kennzahlentitel.
- Automatische Tests stellen für ausgewählte Feld- und KPI-Typen sicher, dass kein Seitenwechsel erfolgt und die Originalabschnitte weiterhin abrufbar sind. Die initialen 120 ABC-Einträge bleiben erhalten, die ergänzten Begriffe werden alphabetisch eingeordnet.

### Finanzierungsrechner: Anschlussfinanzierung (16.11.2026)

- Nach der weißen Karte „2. Finanzierungsergebnis“ beginnt eine eigenständige weiße Contentkarte mit der H2 „3. Anschlussfinanzierung“.
- Die Karte verwendet die bestehenden gemeinsamen Klassen und Abstände (`card`), ohne gesonderte Farben, Abmessungen oder mobile Layoutvarianten.
- Zinsszenarien, Schieberegler, historische Zinsgrafik, Beschriftungen, Datenquelle und Berechnungslogik verbleiben unverändert in der neuen Karte.


### Rechnerauswahl ausschließlich Mobil Portrait (16.11.2026)

- Die Auswahlbox erscheint **auf allen öffentlichen Unterseiten**, aber **niemals auf der Startseite**, ausschließlich im Hochformat bis 700 px. Das gilt für alle fünf Rechner, Mieter-Abrechnung, Preise, Warum ImmoCheck?, Immobilien-ABC, Über uns, Kontakt und Anmelden.
- Freigegebene Variante: **eine durchgehend dunkelgrüne, außen abgerundete Auswahlleiste** mit „Rechner auswählen →“ links und dem aktiven Rechner rechts in einem leicht helleren grünen Bereich samt Pfeil nach unten. Das weiße Trägerfeld hat ringsum gleichmäßige Innenabstände, alle vier äußeren Ecken folgen dem Admin-Menü-Radius (`--nic-menu-radius`). Das geöffnete Menü ist eine weiße Dropdown-Karte mit Rechner-Icons, Trennlinien und einem hellgrün hervorgehobenen aktiven Eintrag samt Haken. **Alle Texte der Auswahlleiste und Optionsliste** verwenden die Admin-Einstellung „Untertexte (px)“ (`--nic-subtext-font-size`).
- Das Dropdown zeigt die fünf Rechner und als letzten auswählbaren Eintrag „Mieter-Abrechnung“. Auf Inhaltsseiten ist **Budgetrechner** als Standard vorausgewählt; es wird kein Platzhalter („Rechner auswählen“ / „Bitte wählen“) im Dropdown angelegt. Die Vorauswahl verändert den Inhalt der gerade geöffneten Seite nicht, bis ein Menüwechsel erfolgt.
- Auf Rechner- und gemeinsamen Inhaltsseiten wird die vorhandene `.deal-type-card` als **einzige** Navigation wiederverwendet: im Mobil-Hochformat im Bildheader, sonst an ihrem ursprünglichen Ort im Hauptinhalt. Keine zweite Kachelleiste und keine doppelte Routing-Logik.
- Reine Inhaltsseiten ohne Rechnerformular und ohne ursprüngliche Kachelleiste erzeugen über dieselbe Initialisierungsfunktion genau eine kompakte Navigation; sie bleibt außerhalb von Mobil Portrait unsichtbar. Die Auswahl eines Rechners lädt dort die vollständige Rechnerseite, während die gemeinsame Rechner-App weiterhin ohne kompletten Seitenwechsel navigiert.
- Auf Rechnerseiten in Mobil Portrait entfällt die große Kachelleiste. Der Bildheader verwendet auch mobil den Titel und die Kurzbeschreibung aus Admin → Seiten & Metadaten. Seine Höhe ergibt sich aus den sichtbaren Elementen im normalen Dokumentfluss. Die ausführliche Erklär-/SEO-Karte steht im Dokumentfluss nach den Rechnermodulen.
- Startseite, Querformat, Tablet/Desktop und rechtliche/adminstrative Überlagerungen auf der Startseite bleiben außerhalb dieser Porträt-Navigation.
- Vor Freigabe: alle Unterseiten, 320/375/390/430 px Hochformat, 700/701 px Übergang, sämtliche sechs Ziele, Browser-Zurück/Vorwärts, direkte Routen, Wechsel zwischen Hoch-/Querformat und Live-Layout-Radius testen.

- DEV-Freigabe: Die freigegebene grüne Mobil-Portrait-Auswahl wird über den GitHub-Pages-Workflow auf `develop` gebaut und getestet; keine automatische Veröffentlichung auf `main` oder STRATO.

### Rechnerauswahl: neue Screenshot-Vorgabe (16.11.2026)
- Mobil Portrait: ein durchgehender grüner Auslöser über die volle Breite, zentriert „Bitte Rechner wählen“, Pfeilsymbol rechts. Die bisherige linke Beschriftung entfällt.
- Auf Rechnerseiten und bei Mieterabrechnung zeigt das geschlossene Dropdown den aktiven Eintrag; auf sonstigen Inhaltsseiten steht „Bitte Rechner wählen“. Interne Navigation, direkte Aufrufe und Browser-Zurück/Vorwärts synchronisieren die Anzeige. Der aktive Eintrag bleibt in der Liste hervorgehoben.
- Geöffnete weiße Liste über die volle Breite, mit allen sechs vorhandenen Einträgen und unveränderten Originalsymbolen einschließlich Vermietung.
- Auslöser und Liste verwenden wieder direkt „Untertexte (px)“ (`--nic-subtext-font-size`, Standard 14 px), ohne 2-px-Abzug.
- Weißer Innenabstand 6 px, Gesamtbreite plus 2 px; bestehende äußere Grafikabstände, Admin-Radien und Bedienfunktionen bleiben erhalten.
- Diese neue Vorgabe ersetzt die älteren zweiteiligen Darstellungsregeln oben. Nur develop/GitHub-Entwicklungsvorschau.

- Feldbeschriftungen stehen linksbündig; fachlich notwendige Zeitbezüge wie „p. a.“ bleiben im Label. Numerische Maßeinheiten wie € oder m² stehen rechts im zugehörigen Eingabe-/berechneten Feld (vereinheitlicht am 31.12.2026).

### Darlehensbetrag: Euro im Eingabefeld
- Finanzierungsrechner: „Darlehensbetrag“ ohne (€) im Label; € als hellgraue `.input-wrap .unit` rechts im Eingabefeld. Einheit nutzt `--nic-hint-font-size`, Beschriftung einschließlich Glossarlink nutzt `--nic-body-font-size` wie andere Feldbeschriftungen.

## Content-Editor: längere HTML-Inhalte und FAQ
- Content-HTML unterstützt bis zu 100.000 Zeichen, mit sichtbarem Zähler. Die Normalisierung kürzt längere Inhalte nicht still, sondern meldet eine Überschreitung.
- Content-Vorschau und öffentliche Inhalte verwenden denselben Filter für section/article, Klassen, IDs, ARIA sowie native details/summary-FAQ. Unbekannte harmlose Hüllen entfernen keine Texte; ausführbare Inhalte und Ereignisattribute bleiben ausgeschlossen.
- Eingebettetes CSS wird geparst und auf die jeweilige Contentbox begrenzt. Imports und URL-Ladevorgänge werden nicht übernommen. Rechtstexte behalten ihren getrennten Filter.
- Statisches HTML erhält Texte und FAQ-Struktur; CSS-Quelltext erscheint nicht als sichtbarer Text. Content-CSS wird beim Anwenden der Einstellungen lokal ergänzt.
- Keine automatische Übernahme von Beispieltext in veröffentlichte Inhalte; nur develop.

## Startseite und fünf Rechner: mobiles Weiterlesen

- Die Einleitungsbox steht auf der Startseite vor den Kachelgruppen und auf den Rechnerseiten vor den Eingaben. Die mobile Darstellung gilt bis 700 px Breite sowie im Querformat bis 1024 px Breite und 600 px Höhe.
- Eingeklappt zeigt die Box bis zu zwei Titelzeilen und den Anfang des ersten Absatzes. Bei aktueller Breite und Schriftgröße bestimmt der kürzeste erste Absatz aus Startseite und fünf Rechnern die gemeinsame Zahl der sichtbaren Zeilen. Längere Absätze werden an dieser Grenze mit Auslassungszeichen gekürzt.
- „weiterlesen“ öffnet den gesamten Text. „weniger anzeigen“ klappt ihn wieder ein. Die Funktion ist mit der Tastatur bedienbar. Beim Seitenwechsel beginnt die Einleitung eingeklappt.
- Die Startseite zeigt auf größeren Bildschirmen die ganze Einleitung. Die Mieterabrechnung ist eine durchgehende Contentbox in allen Ansichten. Die Texte bleiben im HTML vorhanden und über dieselben Adminfelder bearbeitbar.
- „Weiterlesen mobil“ wird im Admin ausschließlich für die Startseite und die fünf Rechner angeboten, die diese automatische Einleitungs-Verkürzung tatsächlich unterstützen. Auf Mieterabrechnung, Umlagefähigkeit Hausgeld, Preisen, Warum ImmoCheck, Immobilien ABC, Über uns, Kontakt und Anmeldung entfällt nur die wirkungslose Checkbox. Inhalte, gespeicherte Altwerte und redaktionelle FAQ bleiben unverändert.

## Nummerierte Rechnerüberschriften auf allen Einstiegswegen
- Die bestehenden nummerierten Ergebnisüberschriften gelten auf direkten Rechner-URLs ebenso wie beim Einstieg über die Startseite und beim internen Wechsel. Der Build muss die Korrektur auf alle fünf Rechner anwenden, nicht nur index.html.
- Neuberechnung darf die nummerierten neutralen Ergebnistitel nicht durch alte Ampel-Überschriften ersetzen. Mobil und Desktop sowie direkte Aufrufe, interne Navigation und Eingabeänderungen im finalen Build prüfen.

## Objektdaten: gemeinsame Beschriftungszeile
- Wohnfläche / Preis pro m² sowie Baujahr / Grundstück stehen je Rasterzeile mit gleicher Oberkante der Eingabe- und Ergebnisboxen. Glossar-Unterstreichungen dürfen die Feldhöhe nicht verschieben.
- Zeilen richten sich über flexible, gemeinsame Beschriftungshöhen aus; Schriftgrößen, Umbruch, Einheiten und bestehendes responsives Raster bleiben erhalten.

## Kacheltitel und kontextbezogene Hilfebegriffe (17.11.2026)

- Die grauen Texte unter „Projektziele & Steuer“ und „Ergebnis Fix und Flip“ verwenden ebenfalls „Untertexte (px)“. Der Ergebnistext hat einen vergleichbaren Abstand zum Titel und nutzt deutsche Silbentrennung. Auf die Zielabweichungen folgt bei Bedarf ein eigener Absatz mit Handlungsmöglichkeiten.
- Alle Ergebnis-Kacheltitel der fünf Rechner verwenden Admin → Layout → Untertexte (px), einschließlich Budget- und Kennzahlenbeschriftungen. Änderungen der Einstellung wirken gemeinsam auf diese Titel.
- Anklickbare Fachbegriffe übernehmen Schriftfamilie, Schriftgröße, Schriftstärke, Zeilenhöhe, Farbe, Buchstabenabstand und Groß-/Kleinschreibung des ursprünglichen Textes. Die Hilfefunktion darf keine globale Button-Typografie einschleusen; die gepunktete Unterstreichung und Bedienbarkeit bleiben erhalten.
- Die geöffneten Hilfedialoge und ergänzenden Hinweistexte behalten ihre bisherigen Typografie-Zuordnungen.

## Hypothekenzinsdiagramm im Mobil-Hochformat (17.11.2026)

- Unter 701 px im Hochformat erhält die Zinsgrafik eine neu berechnete SVG-Zeichenfläche mit mindestens 240 px Bildschirmhöhe. Größere Admin-Schriften können mehr Höhe benötigen. Querformat und Desktop behalten das vorhandene Seitenverhältnis.
- Achsenbeschriftungen bleiben an Admin → Layout → Untertexte gebunden. Prozentwerte, Kurve und Jahreszahlen erhalten getrennte Randflächen; die Grafik wird nicht verzerrt gestreckt.
- Jahreszahlen werden mit einem gleichmäßigen Jahresintervall angezeigt. Erstes und letztes Jahr bleiben erhalten; bei Platzmangel wird das Intervall insgesamt vergrößert, statt einzelne Jahre unregelmäßig zu entfernen.

## Admin: Seiten & Metadaten

- Rechner, Mieterabrechnung, Inhaltsseiten und rechtliche Seiten sind gruppiert. Jeder Seiteneintrag ist standardmäßig geschlossen und zeigt rechts ein Plus zum Öffnen.
- Pro Seite stehen Inhalt und Metadaten zusammen. Richtwerte für Meta-Titel und Meta-Beschreibung erscheinen als kurze Hinweise. Noindex steht mit der Checkbox rechts neben der Beschriftung.
- Rechner zeigen je ein Feld für Meta-Titel und Meta-Beschreibung. Gespeicherte Werte aus älteren Konfigurationen bleiben als Fallback lesbar.


## Header-Bildbereich und Rechner-Dropdown nach Gerät (30. Dezember 2026)

- Die öffentlichen Startseiten- und sechsfachen Rechner-Navigationskacheln sowie deren alte Sichtbarkeitseinstellungen entfallen. Individuelle Content-Buttons und die beiden Einstiegsmöglichkeiten der Mieterabrechnung bleiben unverändert. Die technisch benötigten Rechnerzustandsfelder bleiben unsichtbar erhalten.
- Admin → Layout behält dieselbe weiße Karte und dieselben zentralen eckigen Checkboxen. Statt der Kachelsteuerung kann der Administrator den vollständigen Header-Bildbereich inklusive Titel, Beschreibung und aller dort enthaltenen Elemente für jeden Rechner, die Mieterabrechnungsseite und die Mieter-App separat steuern. Mobil bis 700 px, Desktop / Rest ab 701 px.
- Das Rechner-Dropdown bleibt unabhängig pro Seite steuerbar, inklusive separater Einstellungen für die Mieter-App. Logo, Hauptnavigation und Nutzerzugang bleiben bei ausgeblendetem Bildbereich erhalten; keine reservierte Bildfläche. Der Headertext bleibt linksbündig, Content-Abschnittsüberschriften zentriert.
- `navigationVisibility.header` und `navigationVisibility.dropdown` werden getrennt gespeichert. Alte Dropdown-Regeln werden migriert; für die Mieter-App gilt die bisherige Mieterabrechnungsregel, bis sie separat gesetzt wird. Alte Kacheleinstellungen werden verworfen, nicht auf den Header übertragen.
- Sichtbarkeit ist keine Zugriffsberechtigung. Direkte URLs bleiben unabhängig von Layoutschaltern nutzbar. Änderungen zuerst auf Develop prüfen; erst nach vollständiger Abnahme und separater Live-Freigabe veröffentlichen.

## Spaltenabschnitte im Content-Editor

- Direkt über dem Inhaltsfeld stehen kompakte Buttons für zwei und drei Spalten sowie ein optionaler Abschnittstitel. Jeder Klick fügt an der Auswahlposition einen eigenständigen Abschnitt ein. Markierter HTML-Inhalt wird in die erste Spalte übernommen.
- Beide Spalten-Schaltflächen schreiben echte Zeilenumbrüche. Die Darstellung bereinigt sichtbare Zeilenumbruchzeichen aus älteren Spaltenabschnitten. Direkt aufeinanderfolgende, separat kopierte Kachelraster werden gemeinsam angeordnet. Für WEG-Upload und manuelle Erfassung kann ein gemeinsamer Code kopiert werden.
- Leere Titel erzeugen keine Überschrift. Die Vorschau und die öffentliche Inhaltsseite nutzen dieselben Rasterregeln. Bis 700 px stehen die Spalten untereinander.


- Eingefügte Kachel-Buttons verwenden die Schriftgrößen der Startseiten-Kacheln: Fließtextgröße mit responsiver Begrenzung für den Titel und die zentrale Untertextgröße für die Beschreibung. Das gilt für die Admin-Vorschau sowie für neue und bereits gespeicherte Kacheln.
- Startseiten-Kacheln, Admin-Vorschau und eingefügte Kacheln verwenden 12 px vertikalen und 8 px horizontalen Innenabstand sowie 78 px Mindesthöhe. Der Hover einer eingefügten Kachel ändert die Rahmenfarbe bei fester Position.
- Bei bis zu 700 px Breite stehen die Kacheln untereinander. Im Querformat bis 1023 px Breite und 500 px Höhe füllt eine einzelne Kachel das gesamte Raster. Bei mehreren Kacheln gilt dafür weiterhin die konfigurierte Spaltenzahl. Im Hochformat steht das Symbol links neben dem Titel, im Querformat darüber. Die Beschreibung steht jeweils darunter.

## Content-Medien im Admin (22. November 2026, aktualisiert)
- Admin → Layout enthält eine Medienbibliothek für Content-Bilder und PDFs.
- Unterstützt PNG/JPG/WebP und PDF bis 5 MB je Datei. Dateien liegen separat von den Website-Einstellungen und werden erst öffentlich abrufbar, wenn sie in der gespeicherten Medienbibliothek geführt sind.
- Contentfelder bieten ein Medium-Menü zum Einfügen. Bilder erhalten Alt-Text; PDFs öffnen sich in einem neuen Tab.
- Die Schaltflächen folgen den Admin-Farb- und Textfarben-Einstellungen. Entfernte Dateien werden beim globalen Speichern endgültig gelöscht.

## Mobile-First-Felder, deutsche Silbentrennung und Textausrichtung (22. November 2026)

- Smartphone zuerst: Eingabezeilen und kurze Feldbezeichnungen möglichst einzeilig; zu schmale nebeneinander liegende Felder im responsiven Raster untereinander stapeln. Keine Überlappungen, abgeschnittenen Zahlen, zu kleinen Schriften oder horizontalen Scrollbereiche.
- Kurze Titel und Beschriftungen möglichst nicht umbrechen; bei nötigem Umbruch durch `lang="de"` und `hyphens:auto` deutsche Silbentrennung unterstützen, mit geeignetem `overflow-wrap`-Fallback.
- Deutsche längere Fließtexte dürfen Blocksatz mit Silbentrennung verwenden, sofern Wortabstände und Lesbarkeit gut bleiben. Sehr schmale Ansichten gegebenenfalls linksbündig; Kurztexte, Feldlabels, Buttons, Listen und Zahlen nicht pauschal im Blocksatz.
- Lesbarkeit und Touchbedienbarkeit gehen einer erzwungenen Einzeiligkeit vor. Testfälle: lange zusammengesetzte Wörter, Browserzoom, erhöhte Admin-Schriftgrößen, 320–430px Smartphonebreite, Hoch-/Querformat, iOS Safari und Android Chrome.
- Neue Content-Bausteine für Text/Bild verwenden responsive Layoutcontainer, nicht HTML-Tabellen für reine Gestaltung.


## Mietkaution und Vorauszahlungen
- Mieterkontakte enthalten unter den Mietkonditionen ein separates, optionales Mietkautionsfeld mit zwei Nachkommastellen und zentraler Layout-Typografie. Die Kaution ist keine laufende Mietkondition.
- Die Verteilung und Mietervorschau übernehmen die Betriebs- und Heizkostenvorauszahlungen aus dem zeitlich gültigen Mietkonditionenverlauf innerhalb des Abrechnungs- und Mietzeitraums. Teilmonate werden nach Kalendertagen anteilig berechnet; fehlende Konditionen bleiben offen. Die Heizkostenvorauszahlung ist optional. Ist sie leer, wird nur die Betriebskostenvorauszahlung angesetzt. Im Schritt „Verteilung“ steht über der vorhandenen Tabelle „Tatsächliche Vorauszahlung korrigieren?“. Unter „Geleistete Vorauszahlung“ ist je Mietverhältnis der vorausgefüllte Betrag direkt editierbar. Ein roter Rahmen markiert offene Übernahmen. Auf Desktop und bei ausreichend breiten Tablet-Ansichten steht der kompakte Button „Übernehmen“ direkt rechts vom um etwa ein Drittel verschmälerten Eurofeld mit gleichmäßigem Abstand. Die beiden kompakten Buttons „Übernehmen“ und „+ Anlage“ haben identische Breite und Höhe. Das rechtsbündige Eurofeld bietet mindestens Platz für 100.000,00 € einschließlich Nachkommastellen und internem Eurozeichen; kein neuer Betragsgrenzwert. Zeitraum, Saldo und Anlage bleiben in ihren bisherigen Spalten. Im mobilen Hochformat steht er weiterhin rechts vom Betrag; im mobilen Querformat steht er neben „+ Anlage“ unter dem Betragsfeld. Die kompakten Betragsfelder verwenden die abgerundete Standardgestaltung und zeigen zwei Nachkommastellen. Bei „Übernehmen“ und vor der Abrechnungserstellung werden gültige Eingaben gespeichert. Der Saldo verwendet die zugeordneten umlagefähigen Kosten dieses Mietverhältnisses und seine Vorauszahlung. Fehlt eine Zuordnung, wird die betroffene Position samt Ursache angezeigt. Kaltmiete und Kaution bleiben ausgeschlossen.

- Unter „5. Mietervorschau“ erscheint der Einführungstext ohne farbige Box als Fließtext in der zentralen Admin-Grundschrift, mit einer zusätzlichen Zeilenhöhe oberhalb und zwei zusätzlichen Zeilenhöhen unterhalb, entsprechend „Beleg“ und „Verteilung“.

- Im mobilen Hochformat bis 700 px und im mobilen Querformat bis 1023 px sind die fünf Hauptbereiche der Mieterabrechnung über dasselbe Dropdown erreichbar. Symbole und Beschriftungen stehen links, Auswahlfeld und Liste nutzen die volle Breite. „Kontakt hinzufügen“, „Objekt hinzufügen“ und „Einheit hinzufügen“ verwenden in jeder Ansicht dieselbe Breite, bemessen an der breitesten Beschriftung. Die Objektauswahl steht direkt über der Einheitenübersicht und schließt links und rechts bündig mit ihr ab. Lange Objektnamen werden im Auswahlfeld und in der Liste vollständig umgebrochen. Die Einheitenübersicht zeigt drei Kennzahlen. Das Dropdown der Hauptnavigation ist bündig mit dem Inhaltsbereich. Die geöffneten Listen der Hauptnavigation, der Objektauswahl unter „Einheiten“ und der Einstellungen nutzen dieselbe Breite wie ihre Auswahlfelder. Die fünf Schritte verwenden den vertikalen Stepper mit Kreis links und Beschriftung rechts. Texteingaben, Betragsfelder, Dropdowns und Datumsfelder haben dieselbe Höhe. Formularfelder und Aktionsbuttons nutzen die volle verfügbare Breite. Die Aktionsbuttons in den Abrechnungsschritten verwenden dieselbe zentrale Schriftgröße für Untertexte. In dieser Ansicht stehen die gelben Weiter-Buttons und „Abrechnung erstellen →“ am Ende der jeweiligen Maske unter allen Eingabefeldern und angezeigten Daten.

- Auf Desktop und Tablet steht in den Erfassungsschritten die linksbündige Überschrift über der Aktionszeile. „Zurück“ steht links und der gelbe Weiter-Button rechts. Beide erhalten gleich breite Spalten und dieselbe Mindesthöhe. Im ersten Schritt bleibt die linke Spalte frei.

- Alle fünf Schritte der Mieterabrechnung verwenden denselben Abstand zwischen Schrittüberschrift/Weiter-Aktion und folgendem Inhalt, entsprechend „Beleg“ (12 px Grundabstand plus eine Zeilenhöhe der Admin-Grundschrift). Einleitungstexte behalten zwei zusätzliche Zeilenhöhen darunter. Die aufklappbaren Positionsgruppen übernehmen Schriftfamilie, Größe, Gewicht, Zeilenhöhe und Textfarbe der Angaben-Reiter; Pluszeichen bleiben grün. Spaltenüberschriften der Positionstabelle sind linksbündig, Zahlenwerte behalten ihre Ausrichtung. „Was ist umlagefähig?“ steht als Inline-Hilfelink in der Einleitung von Schritt 3, mit gleicher Schriftgröße und Zeilenhöhe wie der Fließtext. Alle Kostengruppentitel haben einheitliche Abstände.

## Vorschau und Positionsgruppen der Mieterabrechnung

- Alle fünf Schrittbeschriftungen und die kompakte aktive Beschriftung erhalten das zentrale zarte Blau der Objekterfassung; nur der aktive Schritt eine feine grüne Umrandung. Beschriftung, Umbruch und Geometrie bleiben unverändert. Ausstehende Schritte haben einen neutralen weißen Kreis, abgeschlossene einen grünen Kreis mit weißem Haken; bewusst ohne Beleg fortgeführter Import einen roten Kreis mit weißem Kreuz. Nach erfolgreichem Beleg- oder Tabellenimport und bei Auswahl von „Manuell erfassen“ öffnet sich „Angaben“. Änderungen nehmen den Abschluss des betroffenen Schritts und seiner Folgeschritte zurück. Nach erfolgreicher Speicherung im Abrechnungsarchiv werden die Schritte neutral dargestellt.
- Alle Schritt-Pills, aufgeklappte Positions- und Angabengruppen sowie Hoverflächen für neutrale Buttons verwenden das zarte Blau der Objekterfassung. Die Weiter-Aktionen behalten das vereinbarte Gelb.
- Positionsgruppen verwenden „Weitere Position hinzufügen“, „Zwischensumme“ und „Gesamtsumme“. Die Prüfstatus-Tabelle ist linksbündig und zeigt auch bei manueller Einzelabrechnung den gewählten Mieter. Offene Angaben bleiben erkennbar. Das Eurozeichen bleibt am Betragsfeld ausgerichtet. Beim Wechsel von „Position“ zu „Verteilung“ prüfen und speichern die Kachel und der Weiter-Button die erfassten Positionen auf demselben Weg. Vollständige Positionen gelten nach erfolgreicher Speicherung als bestätigt. Fehler in Bezeichnung oder Beträgen erscheinen vor dem Wechsel. Die Zellen der Positions- und Verteilungstabellen sind auf der Zeilenmitte ausgerichtet. „Übernehmen“ nutzt den gemeinsamen Button-Radius. Der Verteilerschlüssel heißt „Objektfläche der Einheit“. Über „Hinweis“ mit Plus lassen sich Anmerkungen je Position ergänzen. Sie erscheinen in einer eigenen Spalte in Vorschau und PDF.
- Berichte und Anschreiben der Mieterabrechnung umbrechen nach deutschen Trennstellen. Automatische Trennungen lassen mindestens zwei Zeichen auf jeder Seite des Trennstrichs stehen. Überlange untrennbare Wörter bleiben zusammen und werden bei Bedarf auf die verfügbare Breite eingepasst.
- Das Betriebskosten-PDF verwendet „Admin → Layout“ für die Schriftfamilie, H1 für „Betriebskosten“, H2 für die grauen Abschnittsbalken und „Untertexte (px)“ für die übrigen Texte außerhalb der Tabellen sowie „Hinweistexte (px)“ für Tabellenüberschriften und Tabelleninhalte. Unter der Trennlinie stehen Rolle, Name, Abrechnungszeitraum und Anzahl Tage. Eine Leerzeile trennt diese Angaben von Gesamtkosten, Vorauszahlung und Saldo; danach folgen zwei zusätzliche Leerzeilen vor den Verteilungsangaben. Ein positiver Saldo ist ein Guthaben, ein negativer eine Nachzahlung.
- Die Angaben zur Verteilung zeigen je eine Zeile für Wohnfläche, Einheiten und Miteigentumsanteil, jeweils mit Gesamt- und Einzelwert. Das PDF übernimmt die befüllten Positionsgruppen mit ihren Spalten, Hinweisen, Einzelwerten und Summen. PDF-Spalten: Position, Hinweis, Schlüssel, Gesamtkosten, Gesamtanteil, Ihr Anteil, Ihr Betrag. MEA-Gesamt- und Einzelanteile in der Abrechnungstabelle werden deutsch formatiert, rechtsbündig und mit genau zwei Nachkommastellen angezeigt. Bei tatsächlich höherer Präzision weist die Position auf die gerundete Darstellung hin; Originalwerte und Berechnung sowie bereits gespeicherte PDFs bleiben unverändert. Spaltenüberschriften, Zwischen- und Gesamtsummen sind fett. In der Mietervorschau stehen die umlagefähigen Kosten des jeweiligen Mietzeitraums.
- Unter „Positionen“ stehen Gruppenbeträge und Zwischensummen rechtsbündig mit der Gesamtsumme der jeweiligen Betragsspalte. Auf schmalen Ansichten bleiben die Beträge bei gestapelten Beschriftungen an derselben rechten Kante. Beträge und Eurozeichen bleiben zusammen in einer Zeile. Spaltenköpfe stehen auf einer Zeile. Die Zahlenfelder richten sich nach dem jeweils längsten Wert plus zwei Ziffern Reserve. Zwischen Betrag und Eurozeichen steht ein Leerzeichen. Der Verteilerschlüssel bleibt so breit wie sein Spaltenkopf, das Positionsfeld erhält zwei zusätzliche Zeichen Platz. Das Plus steht 5 px neben dem Positionsfeld. Wenn das Raster auf schmalen Ansichten nicht passt, bleiben die Felder in beschrifteten Karten lesbar.
- Alle Einstellungsbereiche haben 16 px Abstand von der Reiterleiste zur ersten Karte. Unter „Verteilerschlüssel-Zuordnung“ steht die Objektauswahl innerhalb der Karte unmittelbar über „Umlagefähige Kosten“, bündig über die volle Breite und mit 12 px Abstand. Die Objektauswahl ist fett gesetzt, die vier aufklappbaren Kostenzeilen verwenden normale Schriftstärke.
- Die Einstellungsbereiche verwenden auf allen Geräten dasselbe Dropdown wie im mobilen Hochformat. Auswahlfeld und Liste nutzen die volle Breite der Textfläche. Lange Bezeichnungen bleiben vollständig sichtbar. Im Bereich „Verteilerschlüssel-Zuordnung“ entfällt der äußere Kartenrahmen, damit die Kostenzeilen mehr Breite nutzen. Das Einstellungsmenü, die Objektwahl und die Zuordnungsfelder verwenden dieselbe Grundschriftgröße (mindestens 16 px).
- Unter Einstellungen → 3. Vorlagen stehen Anschreiben-Editor, Wenn-dann-Bausteine und Live-PDF-Vorschau über die volle verfügbare Breite untereinander. Die PDF-Vorschau passt die vollständige A4-Seite ohne Scrollleisten in den verfügbaren Vorschaurahmen; ein Klick darauf öffnet das aktuelle A4-PDF vergrößert. Die Seitenränder und das Drucklayout bleiben unverändert. „Baustein einfügen“ steht als letztes Feld in der Werkzeugleiste, reicht bis zum rechten Rand des Textfelds und fügt den Wenn-dann-Baustein für das Abrechnungsergebnis an der Cursorposition ein. Seine drei Texte für Guthaben, Nachzahlung und ausgeglichene Abrechnung unterstützen Datenfelder. Jeder Zweig hat eine eigene vollständige Werkzeugleiste für Schriftart, Schriftgröße, Fett, Kursiv, Unterstreichen, Ausrichtung, Aufzählung und Textfarbe sowie eigene Datenfeldauswahl. Formatierung einzelner Wörter und Absätze bleibt je Zweig und Baustein unabhängig. Bestehende Datenfeld- und Auswahloptionen bleiben erhalten. Die Vorschau wechselt zwischen den drei Beispielen und aktualisiert sich bei Text- und Formatierungsänderungen. Das Auge oben rechts öffnet den aktuellen Entwurf mit Beispieldaten als echtes A4-PDF im Hochformat. Anschreiben-PDFs verwenden die gemeinsamen Schmalränder und deutsche Silbentrennung. Druck und PDF-Download verwenden dieselbe gespeicherte Vorlage.
- Unter Einstellungen → 4. Logo lässt sich ein Logo als JPG, PNG oder SVG bis 5 MB lokal im Browser speichern. Es gibt keine Pixelobergrenze für den Upload. Die proportionale Vorschau ist 100 × 100 px groß, per Klick auf bis zu 413 × 236 px vergrößerbar und per erneutem Klick verkleinerbar. Der Dateiname erscheint als eingeblendeter Tooltip an der Logo-Vorschau, solange der Mauszeiger darauf liegt. Die Logo-Vorschau erhält unterhalb 10 px zusätzlichen Abstand zur Schaltfläche „Logo hochladen und speichern“. Das rote Mülleimersymbol oben rechts entfernt das aktuelle Logo nach Bestätigung, ohne bestehende Vorlagen oder Archive zu verändern. Über „Logo einfügen“ kann es an der Cursorposition in das Anschreiben übernommen und per Ausrichtungswerkzeug links, mittig oder rechts platziert werden. Die maximalen Maße betragen proportional 70 × 40 mm innerhalb der Seitenränder. Links oder rechts platziertes Logo wird vom Text umflossen. Mittig platziertes Logo steht in einer eigenen Zeile. Der Mindestabstand zum Text beträgt 5 px. Archivierte und bestehende Vorlagen behalten das jeweils eingefügte Logo.
- Unter Einstellungen → 6. Datenexport stehen nach „5. Logo“ zwei responsive Kacheln für Objekt- und Kundendaten (mit Excel-Vorlage V4) und gespeicherte Mieterabrechnungsdaten. Die Abrechnungstabelle enthält je gespeichertem Datensatz eine Zeile mit Objekt, Einheit, Abrechnungsjahr, Rolle, Name, Zeitraum und Status.
- Beim Öffnen vollständiger Mietervorschauen wird je Mietverhältnis und Abrechnungszeitraum eine lokale Vorschau gespeichert. Die Vermieterübersicht wird je Einheit und Abrechnungszeitraum gespeichert. Dieselbe Vorschau wird bei erneutem Öffnen überschrieben. Die Liste bietet Vorschau, Druck, PDF-Download mit den zugeordneten Anlagen und Löschen. Die archivierte Einzelvorschau hat „Schließen“.

- Der Wechsel von „Vorauszahlungen“ zu „Prüfen + Senden“ erstellt und speichert die Abrechnungen. Beide Vorschaukacheln öffnen das gespeicherte PDF direkt im Dialog. Auf Desktop und Tablet verwendet „Abrechnung erstellt und gespeichert“ dieselbe Position und Schriftgröße wie die Haupttitel. Die äußere Archivumrandung, die Schrittzeile und der Link „Zur Abrechnungsübersicht“ entfallen. Unter den Vorschaukacheln bleibt der Abstand zu den gespeicherten Abrechnungen erhalten. Bei einem Mietverhältnis öffnet sich die Mietervorschau direkt. Bei mehreren steht oberhalb der Vorschaukacheln ein hellgraues Auswahlfeld mit „Bitte Mieter wählen“. Im PDF-Dialog wechseln die Schaltflächen „Vorheriger“ und „Nächster“ zwischen den Abrechnungen. Der Versand folgt dem angezeigten PDF. Unter „Schließen“ steht „Jetzt senden“. Die Vorschaufläche ist höchstens so breit wie der App-Container. Der schmale, abgerundete Scrollbalken liegt innerhalb des Dialograhmens. „Schließen“ steht rechtsbündig über „Jetzt senden“. Der Button schließt bündig mit den PDF-Seiten ab und öffnet den vorhandenen E-Mail-Dialog. Die öffentliche Testvorschau zeigt den Dialog ohne Versandfreigabe.

- Das direkte PDF-Fenster unter „Prüfen + Senden“ berücksichtigt die oberen, unteren und seitlichen Safe Areas (auch im installierten iPhone-Modus). „Schließen“ bleibt beim Scrollen der PDF-Seiten rechtsbündig am oberen Rand sichtbar und mit mindestens 44 px Bedienfläche erreichbar. PDF-Inhalt, Versand und Drucklayout bleiben unverändert.

- Die Vorschau-Schaltflächen (Auge im Vorlageneditor, Schließen in Anschreiben- und Abrechnungsvorschau) zeigen keinen blauen Fokusrahmen. Tastaturfokus bleibt durch Unterstreichung beziehungsweise Hervorhebung des Augensymbols erkennbar. Weitere Fokusrahmen in der Mieterabrechnung verwenden das vorhandene Grün. Standard-Hover bleibt erhalten.

- Der Bleistift lädt die gespeicherten Positionen, Bezugsgrößen, Verteilungsdaten und Vorauszahlungen in Schritt 3; das Archiv bleibt bis zur erneuten Erstellung unverändert. Bei fehlenden historischen Bearbeitungsdaten oder geänderten Stammdaten ist eine ungeprüfte Wiederherstellung gesperrt. Abweichende Vorauszahlungen erhalten in Schritt 4 einen nicht blockierenden Prüfhinweis.

## Einheitlicher PDF-Seitenstandard

- Alle intern erzeugten PDF-Dokumente: A4 Hochformat, 10 mm links und rechts, 12 mm oben und unten; Inhaltsfläche 190 × 273 mm. Vorschau, Druck und Download folgen demselben Standard. Externe Anlagen behalten ihre Originalseiten.
- Die Vermieter-Gesamtübersicht beginnt jeden Mietabschnitt und den abschließenden Vermieterteil auf einer neuen Seite mit vollständigem Betriebskosten-Header. Überlange Tabellen dürfen auf Folgeseiten weiterlaufen. Die Verteilungsangaben zeigen Bezeichnung: Wert nebeneinander. Fußzeile über die gesamte Inhaltsbreite mit Vermietername, Anschrift und Kontaktdaten, ohne Bankverbindung (Kontoinhaber, Kreditinstitut, IBAN, BIC). Gilt für neu erstellte Mieter- und Vermieterabrechnungen; vorhandene archivierte Original-PDFs bleiben unverändert. Bankdaten in Stammdaten und ausdrücklich verwendeten Anschreiben-Datenfeldern bleiben verfügbar. Keine Prüfvorschau- oder Rundungsrest-Hinweise.

## Portrait: Konto- und Authentifizierungsdialoge

Bei schmaler Portrait-Ansicht (bis 700 CSS-Pixel) stehen textbeschriftete Dialogaktionen grundsätzlich in einer Spalte über die verfügbare Breite; 12 px Abstand, Mindesthöhe 46 px, zentrale Schrift-, Farb- und Radius-Tokens. In breiteren Ansichten dürfen Aktionen mit ausreichendem Platz umbrechen. Kompakte Symbolleisten bleiben davon unberührt. Tastaturfokus bleibt sichtbar, Pointer-Fokus erzeugt bei Kontosymbol und Dialogaktionen keinen zusätzlichen Rahmen. Normale Nutzer erreichen die Selbstlöschung im Kundenmenü unter „Kundenkonto löschen“. Die Profilmaske enthält ausschließlich die Profilaktionen; serverseitiger Rollenschutz bleibt verbindlich. Diese Regeln sind auch bei zukünftigen Dialogen anzuwenden. Im Dialog „Mein Kundenkonto“ ersetzt ausschließlich im Smartphone-Hochformat (bis 700 CSS-Pixel, Portrait) ein schwarzes, rahmenloses Schließkreuz rechts neben dem Titel den unteren Textbutton „Schließen“. Die Tippfläche misst mindestens 44 × 44 CSS-Pixel; Schließen und Fokus-Rückgabe bleiben unverändert. Querformat, Tablet und Desktop behalten den bisherigen Textbutton.

## E-Mail-Konfiguration: Anbieterauswahl

Unter Einstellungen → 7. E-Mail-Konfiguration steht „E-Mail-Konto verbinden“ rechts neben dem Anbieter-Dropdown mit 12 px Abstand und bündiger Unterkante. Mobil-Portrait bis 700 px: Button in eigener Zeile unter dem Dropdown, 12 px Abstand und volle verfügbare Breite. Zwischen der Anbieterzeile mit Button und dem SMTP-Formular liegen 16 px vertikaler Abstand. Vorhandene Button-Gestaltung sowie OAuth- und Berechtigungslogik bleiben erhalten.

## E-Mail-Konfiguration der Mieterabrechnung (06.12.2026)

- Unter „Standardversand über ImmoCheck.“ steht mit 12 px Abstand „CC: Hinterlegte Standardadresse“. Die Checkbox steht rechts vom Text. Für angemeldete Nutzer ist sie standardmäßig aktiv, sofern der Admin CC und BCC freigibt. Eine deaktivierte Einstellung bleibt gespeichert. Bei aktivierter Einstellung wird die bestätigte Antwortadresse im zentralen Versanddialog als bearbeitbarer CC-Wert vorausgefüllt, sofern Kopien freigegeben sind.

- Genau zwei Versandarten: zentraler ImmoCheck-Versand und eigenes verifiziertes E-Mail-Konto (OAuth oder zugelassener SMTP-Anbieter). Kein lokales Mailprogramm als Abrechnungsversandoption. Kontaktlinks, PDF-Download und Druck bleiben erhalten.
- Der E-Mail-Versanddialog zeigt mindestens fünf vollständige Zeilen im Nachrichtenfeld. Längere Nachrichten scrollen im Feld. Der Dialog wächst bis zur verfügbaren Fensterhöhe. Bei Platzmangel scrollt der Formularinhalt einschließlich der Aktionsbuttons unter der festen Überschrift. Ohne verfügbaren Anbieter und Kontoverbindung entfällt der Anbieterhinweis im Versanddialog.
- Einstellungen: Überschrift „Eigenes E-Mail-Konto“, Anbieterwahl und Verbindungsstatus; keine leeren Dropdowns und keine nutzlosen Verbindungsbuttons. Verbindungsstatus zeigt Testfreigabe, tatsächliche Versandfreigabe oder fehlende Freigabe korrekt an. Anbieterabhängige Eingaben verwenden die gemeinsamen Formular-/Buttonstandards. Die technische Umsetzung und Freischaltung richtet sich nach docs/MIETERABRECHNUNG-E-MAIL.md.
- Wenn „Anderer SMTP-Anbieter“ freigegeben ist, zeigt das Formular SMTP-Server, Port mit Verschlüsselung und SMTP-Benutzernamen. Die bestätigte Absenderadresse bleibt schreibgeschützt. Benutzername und Passwort werden erst nach erfolgreichem Testversand gespeichert.

## Einheitliche Löschaktionen und Positionentabelle (06.12.2026)

- Alle Lösch-X durch dasselbe rote, konturbasierte Mülleimersymbol ersetzen; Schließkreuze und reine Eingabe-Reset-Aktionen bleiben unverändert. Zugängliche Beschriftung, Tooltip und Bestätigung vor Löschen beibehalten; Bestätigung bei Kostenpositionen und Vorlagenlogo beibehalten. Der Mülleimer am eingefügten Vorlagenlogo hat eine 44 × 44 px große Klickfläche und bleibt beim ausgewählten Logo sichtbar.
- Positionen: ab 701 CSS-Viewport-Pixeln alle sieben Spalten je Zeile für alle Kostengruppen; bei Platzmangel horizontaler Überlauf ausschließlich im Tabellencontainer, keine Kartenumschaltung wegen langer Werte. Bis 700 px bestehende Kartenansicht. Die Aktionsspalte steht am rechten Tabellenende und enthält ausschließlich den Mülleimer. Bei horizontalem Überlauf bleibt die Aktionsspalte am rechten Rand des Tabellencontainers sichtbar. Am rechten Scrollende stehen sämtliche Beträge vollständig links neben dem Mülleimer. Der Tabellencontainer ist dann per Tastatur fokussierbar. Sie hat keine sichtbare Überschrift oder mobile Beschriftung. Summen, Prüfslots, Verschiebegriff und Berechnungen bleiben erhalten.

## Mieterkontakt: Abrechnungen und Mietverhältnisse (06.12.2026)

- Gespeicherte Mieterkontakte behalten den separaten aufklappbaren Reiter „Abrechnungen“ unabhängig von vorhandenen Mietverhältnissen. Er verwendet die bestehende kontaktbezogene Archiv- und Anlagenanzeige. Keine Duplizierung oder Änderung von Abrechnungsdaten.
- Der Bereich „Mietverhältnisse“ verwendet dieselben nativen Details/Summary, Plus/Minus-Symbole, Titeltypografie und Innenabstände wie Anschrift, Firma und Bankverbindung. Beide Reiter öffnen sich bei Kontaktwechsel standardmäßig geschlossen. Nicht-Mieterkontakte und ungespeicherte Kontakte erhalten keine Archiv- oder verknüpfte Mietverhältnisverwaltung.

## Briefvorlage: bestätigte Speicherung

- Gäste speichern die Vorlage ausschließlich im Browser. Angemeldete Nutzer speichern den formatierten HTML-Inhalt im persönlichen `settlement-state` und Logos über die persönliche Dokumenten-API. Die Erfolgsmeldung für angemeldete Nutzer erfolgt erst nach bestätigter Serverrevision; bei Fehlern keine Erfolgsmeldung. Vorhandene Vorlagen und Logos bleiben erhalten.
- Änderungen an Kontaktreitern müssen in den Modul-, Navigations- und isolierten Vorschautests gleichzeitig berücksichtigt werden; keine Positionsselektoren für das kontaktbezogene Archiv verwenden.

- In der Anschreibenvorlage erhält jeder eingefügte Wenn-dann-Baustein das vorhandene rote Mülleimersymbol rechts oben mit 44 × 44 px Bedienfläche. Nach Bestätigung wird nur der gewählte Baustein einschließlich seiner Bedingungen entfernt; übriger Text und Formatierungen bleiben erhalten. Die Live-PDF-Vorschau aktualisiert sich automatisch. Erneutes Einfügen bleibt möglich; dauerhaft gespeichert wird über die bestehende Vorlagen-Speicherfunktion.

- Rechner-Dropdown: eine standardmäßig geschlossene Admin-Accordion-Gruppe mit Plus/Minus, Seitenliste und getrennten Mobil-/Desktop-Checkboxen einschließlich Sammelauswahl. Alte Startseiten-/Rest-Regeln werden pro Seite übernommen. Abrechnungsanlagen zeigen Jahr, Objektbezeichnung und Originaldateiname; interne Mietverhältniszuordnungen bleiben erhalten. Einstiegskacheln gehören nicht in den aktiven Abrechnungsarbeitsbereich. Zeitliche Zuordnungsfelder erscheinen nur bei Teilzeiträumen, Mieterwechsel oder Leerstand. Zentraler Versandhinweis ohne Hostinganbieter.

- Alle einfachen Auswahlfelder (auch dynamische Archivfilter für Objekt, Jahr und Status) nutzen dieselbe zentrale Dropdown-Liste wie die Statistik: Feldbreite, einzeilige Beschriftung mit Auslassungspunkten, Auswahl- und Tastaturverhalten. Auf iOS verhindert ein zugänglicher Button über dem unveränderten Formularfeld den nativen Systemdialog. Bestehende Spezialauswahlen, Suchfelder, Mehrfachauswahl und ausdrücklich native Bedienelemente bleiben unverändert.
- Mieterabrechnung: vier Erfassungsschritte; Schritt 4 enthält „Abrechnung erstellen →“. Erst nach erfolgreicher Speicherung öffnet sich Hauptmenü 5 „Abrechnungen“ mit unverändertem Archiv, Aktionen und Filter. Bearbeiten öffnet die Positionen. Vorauszahlung übernehmen speichert ohne Menüwechsel. Bei ungeklärten Heiz-/Warmwasser-Direktbeträgen bleibt die zeitliche Zuordnung zur Prüfung offen; keine automatische personenbezogene Zuordnung. Vorhandene explizite Zuordnungen bleiben erhalten. Dropdowns nutzen die verfügbare Feldbreite.

- Excel-Abrechnungsimport: Stammdaten vor Übernahme pro Abrechnung prüfen. Objekt, Einheit, Mietverhältnis und Kontakte eindeutig im aktuellen Nutzerbestand abgleichen; abweichende Kennungen in historischen Bearbeitungsdaten, Vorauszahlungs-/Verbrauchsschlüsseln und Archivhistorie konsistent zuordnen. Mehrdeutige Zuordnungen explizit auswählen; fehlende oder widersprüchliche Daten blockieren die Übernahme. Neu exportierte Abrechnungsdateien enthalten einen Stammdaten-Snapshot zur Identitätsprüfung. Keine fremden Daten, keine Überschreibung bestehender abweichender Abrechnungen. PDF-Originale bleiben separate Sicherungsdateien.

- Bei einem bestehenden Konto zeigt die Mieterabrechnung unter der Überschrift keine separaten Aktionen für lokale Gastdaten. Gastbestand und Kontobestand bleiben getrennt. Der reguläre Dateiimport bleibt der einzige Importweg in einen bestehenden Bestand; die einmalige, bestätigte Erstübernahme in ein leeres Konto bleibt möglich.

- Bei Auswahl einer gespeicherten Wohnung in der Abrechnungsmaske werden Wohnfläche, Objektfläche der Einheit und Eigentumsanteil aus genau dieser Einheit übernommen. Bei Wiederherstellung eines Entwurfs werden fehlende Angaben ergänzt, bereits befüllte Abrechnungswerte bleiben erhalten. Die Einzelwerte und bestehenden Verteilungsformeln bleiben getrennt.

- Admin → Layout: Rechner-Dropdown als rahmenlose zweite Tabellengruppe in derselben Karte wie der Header-Bildbereich. Gleiche Titeltypografie, gemeinsame Titelabstände (1,33 × zentrale H4-Schriftgröße oberhalb und unterhalb, erster Titel ohne oberen Abstand), Spaltenbreiten und horizontalen Zeilentrenner; rechts Plus/Minus zum Ein-/Ausklappen, initial geschlossen. Keine zusätzliche Kartenumrandung oder Einrückung. Sichtbarkeitsregeln und Sammelauswahl unverändert.

- Bei aktiviertem Header-Bildbereich bleiben die gemeinsame Headerhöhe und Position des Titels auch bei seiten- oder gerätebezogen ausgeblendetem Rechner-Dropdown unverändert. Die Dropdown-Zeile behält ihre tatsächlichen Abmessungen und Abstände; bei ausgeblendeter Auswahl bleibt sie unsichtbar und nicht fokussierbar (inert). Keine feste zusätzliche Pixelhöhe, keine Änderung der responsiven Headerberechnung. Gilt für direkte Aufrufe, interne Navigation und Umschalten der Sichtbarkeit.

## Anlagen je Mietverhältnis in der Verteilung

- Kein globaler Anlagen-Upload im Schritt Beleg. In Verteilung je gespeichertes Mietverhältnis ein kompakter gelber Button „+ Anlage“: auf Desktop rechts vom Saldo, im mobilen Hochformat unter dem Saldo rechts, im mobilen Querformat neben „Übernehmen“ unter dem Betragsfeld. Kein Upload für Leerstand oder eine nicht gespeicherte manuelle Zuordnung.
- Bestehenden PDF-Upload und Größenprüfung wiederverwenden. Abrechnungsjahr, Mietverhältnis, Mieter und Einheit sind durch die gewählte Zeile fest vorgegeben. Bestehende Speicherung, Archivzuordnung und Nutzerisolation unverändert. Kurze bestätigte Rückmeldung in einer Hinweiszeile über alle fünf Spalten; keine Dateinamen oder Größenangaben unter dem Button. „+ Anlage“ und „Übernehmen“ gleich breit. Upload unabhängig von älteren Abrechnungs-PDFs; fehlende noch nicht versendete PDFs bei erneuter Erstellung aus dem aktuellen Entwurf regenerieren, versendete Originale nicht ersetzen. Hinweis-Pop-ups der Mieterabrechnung nutzen den globalen Standard. Bei Dateiproblemen stehen Ergebnis und nächste Aktion zuerst. Der Originaldateiname erscheint unter Dateidetails.

- Einzelwirtschaftsplan im Belegimport: Umlagefähigkeit pro Wohnungsbetrag per Standardcheckbox, bei „Teilweise umlagefähig“ nur den umlagefähigen Jahresbetrag eingeben und den Rest automatisch zuordnen. Offene Zuordnungen ausdrücklich markieren und als Jahresbeträge direkt unter der Monatsübersicht auflisten. „Noch zu prüfen“ bleibt beim Überfahren ohne Hintergrund und Schatten, der Tastaturfokus bleibt sichtbar. Nullanteile und Rücklagen benötigen keine Auswahl.
- Wirtschaftsplan im Import: Jede Kostenposition erhält einen Ja- oder Nein-Vorschlag. Prüfhinweise ändern die Summen nicht. Unklare Leistungen starten mit Nein, bedingt umlagefähige mit Ja. Rechtsgrundlagen sind aufklappbar.
- „Noch zu prüfen“ reagiert auf die Maus nur mit einer kräftigeren Unterstreichung. Kein Button-Schatten, Helligkeitsfilter oder Versatz beim Drücken. Tastaturfokus sichtbar lassen.
- Seiten & Meta → Mieterabrechnung → Umlagefähigkeit Hausgeld verwendet den gemeinsamen Seiteneditor. Die Informationsansicht bleibt unter der Bereichsnavigation. „Zurück“ oben rechts stellt den Ausgangszustand wieder her. Porträt nutzt eine volle Spalte mit deutscher Silbentrennung.
- In PDF-Standardschriften CO2 statt der nicht unterstützten tiefgestellten Ziffer ausgeben.

## Muster im Belegimport

- Drei Kacheln ab 1024 CSS-Pixeln (WEG-Jahresabrechnung, Einzelabrechnung, Kontakte und Objektdaten), auf schmalen Geräten zwei mobile Hauptkacheln; freigegebene Original-PNGs unverändert. Vorschauen ohne Beschnitt; Klick öffnet dasselbe Bild vergrößert. Beide Excel-Importvorlagen stehen unter den zugehörigen Kacheln (mobil) beziehungsweise gemeinsam unter dem Raster (Tablet/Desktop). Auf größeren Geräten mit eigener Überschrift und zwei gleich breiten, zurückhaltenden Download-Feldern mit Abstand. OCR- und Stammdatenimport bleiben unverändert.
- Beide Excel-Vorlagen verwenden identisch das etablierte Download-SVG (24 × 24 CSS-Pixel, Pfeil in Ablageschale, 2 px Strichstärke) auf Desktop, Tablet, Smartphone hoch/quer. Kein Schriftzeichen- oder Browser-Glyph-Pfeil; Symbol nicht schrumpfbar, Beschriftung flexibel, zugänglicher Link und unveränderte Download-Datei.
- Das Muster der Mieterabrechnung bleibt in der Auswahl des mobilen Belegbeispiels verfügbar, aber die separate Desktop-Kachel entfällt. Belegformate und Importlogik bleiben erhalten. Auf Smartphones im Hoch- und Querformat schließt ein × mit zugänglicher Beschriftung „Schließen“ die Vorschau. Auf größeren Geräten bleibt der Text sichtbar.
- Die Kostenübersicht im Importergebnis zeigt erkannte Rücklagenzuführungen zusätzlich unter den nicht umlagefähigen Kosten als „Davon Zuführung zur Rücklage“ mit Periodenbetrag und Monatsdurchschnitt. Die drei Hauptbeträge bleiben unverändert; dies ist keine weitere Ausgabe. Fehlende Zuführungsbeträge bleiben offen, Rücklagenentnahmen und Bestände sind keine Zuführungen.
- Im Schritt „Beleg und Datenimport“ lautet die einmalige Überschrift „1. Welche Belege kann ich importieren?“. Der bisherige Abstand zu den Kacheln und der Freiraum für die entfernte Zeile „Dateiformate und Importvorlage“ bleiben erhalten. Zwischen Beispielen/Vorlagen und Statusbox stehen zusätzlich zwei Zeilen Abstand. Die dynamische Kostenübersicht steht ausschließlich in Schritt 1 und ist standardmäßig zugeklappt. Nur der Titel „Importergebnis“ und das Dreieck stehen außen. Die Einzelpositionsliste mit Anzahl klappt innerhalb der geöffneten Übersicht separat auf. Der geöffnete Inhalt hat umlaufenden Innenabstand und klare Zwischenräume zwischen Erklärung, Betragsbox, Hinweis und Einzelpositionen; auf schmalen Bildschirmen ohne Überlauf. Beim Wechsel zwischen den fünf Schritten bleibt eine sichtbare Überschrift auf derselben Bildschirmhöhe; vom Seitenende aus erscheint der Folgeschritt direkt unter der festen Kopfzeile. Die Kopfzeile und das Titelbild werden im Assistenten nicht ausgetauscht. Die Importprotokolle bleiben unter der dynamischen Kostenübersicht und verwenden den linksstehenden Standard-Aufklapppfeil wie die Einzelpositionen.
- Desktop und Tablet: Statusbox über die ganze Breite mit mittigem Text. Darunter stehen „+ Daten importieren“ (grün) und „+ Manuell erfassen“ (gelb) gleich breit nebeneinander, bündig mit den zwei mittleren Kacheln beziehungsweise beiden Spalten im Zweispaltenraster. Die mobile Anordnung, Farben und Beschriftungen bleiben unverändert.
- Das mobile Schließsymbol der Mustervorschau ist rahmenlos und 14 bis 18 px groß. Die Tippfläche bleibt mindestens 44 × 44 px groß. Tastaturfokus hebt das Symbol durch Farbe und Strichstärke hervor.

## Korrektur gespeicherter Abrechnungen
- Änderungen an abrechnungsbezogenen Stammdaten sperren das Laden einer vorhandenen, eindeutig zugeordneten Abrechnung nicht. Nur abweichende Formularfelder zeigen den aktuellen Wert mit rotem Rahmen, hellgelbem Hintergrund und „Prüfen“. Für weitere Mietzeiträume dient die Mietübersicht als Prüfziel.
- Der gelbe Änderungshinweis lautet „Daten haben sich geändert. Bitte prüfe die markierten Angaben.“ Ohne Klammerzusätze; Markierungen und Prüfnavigation bleiben unverändert.
- Prüfung oder Eingabe entfernt die jeweilige Markierung. Keine Gegenüberstellung oder zusätzliche Auswahl. Der normale Belegimport erhält keinen gelben Feldhintergrund. Die bisherige Archivversion und die gespeicherten Stammdaten bleiben beim Laden erhalten.
- Der Versandhaken bleibt für jede gespeicherte Abrechnung sichtbar, auch bei älteren Einträgen ohne Berichtsdaten. Manuelle Bestätigungen sind rückgängig zu machen. Während der Bearbeitung, ohne eindeutige ID oder nach bestätigtem E-Mail-Versand ist der Haken gesperrt.
- Der Änderungsvergleich bezieht Grundsteuer, tatsächlich verwendete Schlüssel, Verteilungsgrundlagen, berechnete Beträge, zeitliche Aufteilung, Vorauszahlungen und die zugeordneten Kontaktdaten ein. Die historische Grundsteuer nie ungefragt durch den aktuellen Wert ersetzen. Nur archivierte Vergleichswerte heranziehen. Bei fehlenden historischen Daten keine Änderung erfinden.
- In der bestehenden Abrechnung werden bei der Erstellung zusätzlich die relevanten Kontaktfelder, Schlüssel, Zeitmethoden und centgenauen Verteilungen gesichert. Diese Angaben gehören zum gleichen Archivdatensatz und dessen Sicherung, Wiederherstellung und Löschung. Normale OCR-Prüfungen bleiben optisch getrennt.


## Nebenkostenabrechnung – Heizen und Warmwasser

- Einstellungen führen Heizen und Warmwasser als dritten Bereich. Vorlagen,
  Logo, Datenexport und E-Mail-Konfiguration folgen mit den Nummern 4 bis 7.
- Heizarten, Warmwasserbereitung und Zählerarten nutzen drei bedienbare Reiter.
  Standardbezeichnungen sind bearbeitbar, Einträge aktivierbar und deaktivierbar.
  Maßeinheiten werden angezeigt, eigene Heiz- und Zählerarten können mehrere
  Einheiten erhalten. Heizkostenverteiler verwenden Einheiten.
- „Vorlage auf Standard zurücksetzen“ fragt vorab nach. Standardwerte werden
  wiederhergestellt, eigene Einträge bleiben mit ihrer ID deaktiviert erhalten.
  Änderungen werden nach ausdrücklichem Speichern und bestätigter persönlicher
  Speicherung als gespeichert angezeigt.
- Bei gespeicherten Objekten und Einheiten stehen die technischen Symbole
  rechts im blauen Kopf der geöffneten und geschlossenen Maske, links vom
  Plus/Minus. Desktop, Tablet und Panorama zeigen darunter „Heizung &
  Warmwasser“, „Zähler“ und „Kosten & Schlüssel“. Mobil im Hochformat
  entfallen die sichtbaren Beschriftungen. Zugängliche Namen bleiben erhalten.
  Bei sehr schmalen Geräten darf die Symbolgruppe rechts in eine zweite Zeile
  des Kopfes wechseln. Die Symbole haben 22 × 22 px und mindestens 44 × 44 px
  Bedienfläche. Ungespeicherte Datensätze zeigen die Symbolgruppe noch nicht.
- Zwischen Symbolgruppe und Plus/Minus bleiben bei gemeinsamer Zeile 22 px
  Abstand, im mobilen Hochformat 12 px.
- „Kosten & Schlüssel“ öffnet die Zuordnung des Objekts, bei einer Einheit
  die Zuordnung ihres Objekts. Heizen und Warmwasser sowie Zählerverwaltung
  zeigen weiterhin den Hinweis auf die spätere Funktion.
- Unten stehen Papierkorb links und Speichern rechts in Standardgröße.
  Im mobilen Hochformat nutzt Speichern darunter die gesamte Breite.

## Objekt- und Einheitenerfassung

- Die Objekt- und Einheitenerfassung steht auf allen Geräten oberhalb der
  jeweiligen Übersicht. Ein Klick auf eine Bezeichnung oder den Bearbeitungsstift
  öffnet die Maske, setzt den Fokus auf die Bezeichnung und scrollt zur Maske.
  Auch bei langen Listen bleibt der Bearbeitungsbereich an derselben Stelle.
- Beide Masken bleiben getrennt und verwenden dieselbe Gestaltung. Im
  geschlossenen Zustand sind die Ecken ohne untere Trennlinie sichtbar. Im
  geöffneten Zustand ist die ganze Karte hellblau, die Eingabefelder sind weiß.
- Durchsuchbare Auswahlen stehen oberhalb der Bearbeitungsbox. Die gelben
  Schaltflächen „Objekt hinzufügen“ und „Einheit hinzufügen“ stehen rechts im
  jeweiligen Seitenkopf in der gemeinsamen Standardgröße. In der gespeicherten
  Objektmaske steht rechts neben der Objektbezeichnung der unterstrichene
  Textlink „Einheit hinzufügen“. Er öffnet eine neue Einheit für dieses Objekt.
  Vor dem Verwerfen ungespeicherter Änderungen beim Wechsel wird nachgefragt.
  Beim Schließen bleiben Eingaben erhalten.
- Die Einheitenübersicht gruppiert nach Objekt. Der Objektname öffnet die
  darunterliegenden Einheiten direkt über das grüne Plus/Minus. Die beiden
  zusätzlichen Überschriften „Einheitenübersicht“ entfallen. Einzelne Einheiten
  stehen als anklickbare Zeilen mit Trennlinie und Bearbeitungsstift ohne eigene
  Karten. Objekt- und Einheitenlisten sowie die durchsuchbaren Auswahllisten
  bleiben auch beim Überfahren und Auswählen ohne Unterstreichung, Farbwechsel,
  Schatten oder sonstige Hervorhebung. Bei Tastaturbedienung bleibt der Fokus
  sichtbar. Die Bearbeitungsstifte zeigen keinen zusätzlichen Browser-Hinweis.
  Objektbezeichnungen in der Übersicht stehen wie die Objektgruppen der
  Einheitenübersicht in Schriftstärke 700.
  Bei größeren Beständen stehen Suche und Filter über der Gruppierung bereit.
- Ab 701 CSS-Pixeln sowie im Querformat nutzen Übersicht und Erfassung die
  verfügbare Breite.
- Felder stehen mit Abstand in zwei gleich breiten Spalten. Die Zeile mit der
  Objektbezeichnung und dem Textlink nutzt die volle Breite. Bei sehr schmalem Querformat stehen
  die Felder untereinander und Speichern rechts in einer zweiten Zeile.
- Lösch- und technische Symbole haben mindestens 44 × 44 px Bedienfläche und
  22 × 22 px Symbolgröße. Die technischen Symbole stehen im Kopf, der
  Papierkorb bleibt unten.

## Smartphone-Fußnavigation der Mieterabrechnung

- Nur auf Smartphones im Hoch- und Querformat ersetzt die fest am unteren Bildschirmrand positionierte bestehende Hauptnavigation das obere Bereichs-Dropdown. Die fünf ursprünglichen Buttons, Symbole, Zugangsregeln und Aktionen bleiben erhalten. Beschriftungen: Kontakte, Objekte, Einheiten, Abrechnung, Prüfen; jeweils einzeilig, im Hochformat unter dem Symbol und im Querformat daneben. Aktiver Bereich hellblau. Sicherheitsabstände und zusätzlicher Inhaltsabstand verhindern Überlagerungen.
- „Statistik“ folgt an sechster Stelle auf Desktop, Tablet und bei ausreichender Breite im Smartphone-Querformat. In Smartphone-Hochformat und schmalem Querformat steht ausschließlich das Diagrammsymbol unmittelbar links vom Einstellungszahnrad. Es trägt den zugänglichen Namen „Statistik“ und bleibt ohne blaue Fläche oder Tipp-Hervorhebung. Der sichtbare Fokus bei Tastaturbedienung bleibt erhalten. Die fünf Fußsymbole behalten Größe und Anordnung. Beim Drehen bleiben die aktive Ansicht und Filter erhalten. Schmalere Tablet-/Desktop-Inhaltsbereiche bieten „Statistik“ auch im bestehenden Bereiche-Dropdown an.
- Die Wirtschaftlichkeitsstatistik verwendet dieselben Feldhöhen, Farben und Schriften wie die Arbeitsmaske. Alle Beträge werden deutsch formatiert; fehlende Werte bleiben als „n.a.“ gekennzeichnet. In der Gesamtansicht steht ein verfügbarer Monatsdurchschnitt direkt unter dem fett gesetzten Gesamtbetrag. Bei bereits monatlichen Kennzahlen und Quoten entfällt diese Zusatzzeile. Ein fehlender einzelner Einnahmewert wird in seiner Zeile als „n.a.“ gezeigt, ohne zusätzlichen Warntext an der Einnahmensumme. Hinweise zu fehlenden Einheiten im Gesamtbestand bleiben erhalten. Soll-Mieten werden nicht als Zahlungseingänge bezeichnet. Die Filterbeschriftungen Objekt, Betrachtungszeitraum, Darstellung und Ansicht sind fett; die monatliche Darstellungsoption heißt „Monatsdurchschnitt“. „Davon Zuführung zur Rücklage“ erscheint nur in den Abrechnungsdetails. Die Ausgaben-Kachel enthält die Rücklage weiterhin rechnerisch.
- Über das dezente rahmenlose 3×3-Rastersymbol „Kacheln auswählen“ rechts neben dem Ansicht-Dropdown lassen sich genau sechs oder neun von zehn Kennzahlen auswählen: sechs ursprüngliche Kacheln in unveränderter Standardreihenfolge und zusätzlich Betriebs-/Heizkostenvorauszahlungen sowie umlagefähige/nicht umlagefähige Kosten. Nur ausgewählte Kacheln erscheinen ohne Platzhalter im Raster; Desktop drei Spalten, bestehende schmale Rasterbreiten bleiben erhalten. Smartphone zeigt genau die ersten sechs der gespeicherten Reihenfolge in zwei Spalten und drei Zeilen, weitere werden nicht gelöscht oder getrennt eingestellt. Der Sechs-Punkte-Griff oben links ermöglicht Ziehen mit Maus/Finger und Pfeiltasten; das Info-Symbol bleibt rechts oben. Beim Ziehen hebt sich die Kachel mit einem dezenten mitbewegten Schatten an, folgt Maus oder Finger innerhalb des Rasters und markiert die Zielkachel grün. Die Reihenfolge ändert sich erst beim Loslassen über einem Ziel; Abbruch entfernt Schatten und Markierung ohne Speicherung. Auswahlfenster mit zentralen Checkboxen, grün getönter Zählerzeile, maximal neun (nur zusätzliche Checkboxen gesperrt), Hinweis bei Zwischenständen, Standard wiederherstellen und gelbem Übernehmen (nur bei sechs oder neun aktiv); Schließkreuz/Escape verwerfen Änderungen. Die Auswahl wird einschließlich Reihenfolge im vorhandenen persönlichen Statistikdatensatz gespeichert, Gast/Demo nur lokal. Der Vermögensaufbau folgt unter den tatsächlichen Kacheln und zählt nicht zum Limit. Sämtliche Kacheln verwenden dieselben gefilterten Statistikwerte, Monatsdurchschnitt und n.a. wie bisher. Die Kacheln sind kompakt und gleich hoch; unter Griff und Info-Symbol steht zuerst der fett gesetzte Titel, direkt darunter gegebenenfalls der Zusatz (z. B. „Ohne Finanzierung“), anschließend der größere Betrag und der kleinere Monatsdurchschnitt in der Form „Ø 3.332,44 € / Monat“. Beträge und Durchschnittswerte fluchten je Zeile; ein positiver vollständiger Cashflow wird in Standardgrün dargestellt. Keine Rücklagenzuführung in den Kacheln; sie bleibt unverändert in den Details und Berechnungen enthalten. Mehrerlös aus Kurzzeitvermietung bleibt als Zusatz unter dem Titel sichtbar. Keine Änderung von Auswahl, Reihenfolge, Daten oder Berechnungen.

- Der „Regionale Mietvergleich“ folgt als vollbreiter, standardmäßig geschlossener Bereich auf die Statistik-Kennzahlen und zählt nicht zum Kachellimit. In der Ø-Kaltmiete-Kachel öffnet der dezente Textlink denselben Bereich. In der aufgeklappten Objekt- oder Einheiten-Einzelaufstellung steht direkt unter „Ø Kaltmiete“ ausschließlich die einzeilige Kennzahl „Ø Regionale Kaltmiete“ rechtsbündig in €/m², bei mehreren Wohnungen flächengewichtet. Kein weiteres Vergleichsfeld; Details und Quellen stehen im zentralen Vergleich. Ohne vollständige Datengrundlage steht n.a. statt eines erfundenen Wertes. Die aktuelle Objekt- und Zeitraum-Auswahl der Statistik gilt unverändert; bei „Alle Objekte“ werden Wohnungen nach Objekt getrennt ausgewiesen, kein Durchschnitt über unterschiedliche PLZ. Eigene monatliche Ø Soll-Kaltmiete und €/m² verwenden exakt die gefilterten Statistikdaten; der regionale Angebotsmietrichtwert ist als aktuelle Marktorientierung mit Region, Datenstand, Quelle und verfügbarem Detaillierungsgrad getrennt gekennzeichnet. Bei Leerstand, unvollständiger Miete, fehlender PLZ, Fläche oder Marktwert keine erfundene Differenz. Keine Auswertung von Stellplätzen/Gewerbe als Wohnung. Neutraler visueller Vergleich und rechnerische Abweichung, kein amtlicher Mietspiegel oder Aussage zur zulässigen Miete. Mietdaten erst beim Öffnen des zentralen Vergleichs oder der jeweiligen Einzelaufstellung ausschließlich aus vorhandenen öffentlichen geprüften Datensätzen lokal im Browser laden. Keine neue Speicherung, Nutzerübertragung oder Änderung der Nebenkosten-/Mietformeln. Mobil untereinander, ohne horizontales Scrollen.

## Finanzierung in den Objekt- und Einheitenstammdaten

- Das dritte Kopfsymbol verwendet ein Bankgebäude und öffnet „Finanzierung“ mit den bestehenden Dialogkomponenten. Die Zuordnung der Verteilerschlüssel bleibt in den Einstellungen. In Objekt und Einheit scrollt bei geöffnetem Finanzierungsdialog nur der Dialog; die Seite dahinter bleibt an ihrer Position.
- Rechtsbündige Beträge in deutscher Schreibweise haben das Eurozeichen im Feld. Bei „Keine laufende Finanzierung“ bleiben nur Finanzierungsbeginn, Status und AfA sichtbar. Einmalig erfasste Werte werden im persönlichen Konto gespeichert, lassen sich ändern oder entfernen und gelten unabhängig vom Abrechnungsjahr. Der optionale Finanzierungsbeginn dient nur zur Information; bestehende Jahresdaten bleiben im Bestand.
- Die Portfolioansicht startet mit „Aktueller Stand“. Alternativ sind „Letzte gültige Abrechnungen“ und einzelne Abrechnungsjahre auswählbar. Ausgewertete Jahreszeiträume werden kompakt als erstes bis letztes Jahr ausgewiesen. Teilbetragsinformationen stehen im zentralen Erklärungstext und den Kennzahlen-Infodialogen; ausschließlich die Cashflow-Kachel kennzeichnet ihren unvollständigen Saldo zusätzlich mit „Teilbetrag“ direkt unter dem Wert. Bei vollständigen Beträgen zeigt die Gesamtübersicht die Summe der Einnahmen abzüglich Ausgaben und Kreditraten aller ausgewählten Objekte und Einheiten. Unterschiedliche Abrechnungszeiträume werden dabei kenntlich gemacht; die Einzelansichten bleiben getrennt. Fehlende Miet- und Kostenangaben zählen nicht als null. Ohne Finanzierungseintrag wird für die Statistik keine Kreditrate angesetzt; bei eingetragener laufender Finanzierung ohne Rate bleibt der Cashflow bei Vermietung offen. Gespeicherte Vermieterübersichten liefern die geprüften Wohnungsanteile. Rücklagenzuführungen aus der Abrechnung zählen genau einmal zu den nicht umlagefähigen Ausgaben und mindern den rechnerischen Überschuss. Im bereits freigegebenen Rücklagenzuführungsblock zählt auch die eindeutige importierte Jahresbezeichnung „Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)“ bzw. „Instandhaltungsrücklage“ zur Zuführung, auch bei älteren archivierten Abrechnungen; beliebige Ist-/Soll-Zahlungsübersichten bleiben ausgeschlossen. WEG-Gesamtbeträge, Rücklagenbestände, Entnahmen und Gutschriften werden dabei nicht addiert. Mieterduplikate derselben Kosten und ältere Archivversionen werden nicht summiert. Bei mehreren Mieterabrechnungen mit gemeinsamem Kostendatensatz zählt dessen ursprünglicher Abrechnungszeitraum statt der jeweiligen Mietdauer. Eine Objektfinanzierung wird nur bei vollständiger Bezugsfläche auf Einheiten verteilt, im Objekt aber stets nur einmal gezählt. Ohne geeignete Zahlungs- und Steuerdaten wird kein steuerliches Ergebnis ausgewiesen; Rücklagen sind keine automatisch abzugsfähigen Kosten.
- „Alle Objekte“ mit „Letzte gültige Abrechnungen“ berücksichtigt nur Einheiten mit einer zugeordneten, auswertbaren Abrechnung mit Betriebskosten. Objekte ohne solche Abrechnung bleiben einzeln auswählbar. Bei erfassten Betriebskosten führen fehlende Heizkosten oder Heizkostenvorauszahlungen allein nicht zur Kennzeichnung der Gesamtsumme als Teilbetrag. Fehlende Werte werden nicht als null angesetzt und in der Übersicht kenntlich gemacht; andere Lücken und Widersprüche bleiben prüfpflichtig.
- In der Wirtschaftsstatistik stammt die angezeigte Wohnfläche je Objekt aus dem Objektstamm, unverändert in Monatsdurchschnitt und Gesamtzeitraum. Die Einzelansicht je Einheit nutzt deren eigene Fläche. Die Finanzierung bleibt unverändert. Die Kennzahl „Ø Kaltmiete“ (Kachel, Auswahl und Detailzeile; Betrag in €/m²) verwendet in allen Filtern exakt den ausgewerteten Zeitraum der Detailansicht einschließlich berücksichtigter Kurzzeit-Mehrerlöse. Bei einem ausgewählten Objekt stimmen Kachel und Objektdetails überein; bei allen Objekten wird der flächengewichtete Durchschnitt der berücksichtigten Einheiten gebildet, nicht der Mittelwert der Objektquoten. Bei „Aktueller Stand“ und einzeln ausgewähltem Objekt steht die heute gültige Kaltmiete ausschließlich informativ im Info-Dialog, nicht als Ersatz für den Zeitraum-Durchschnitt. Betriebs- und Heizkosten werden bei aktivierter Verrechnung nicht als Kaltmiete gewertet. Im Filter „Abrechnungsjahr“ steht hinter jedem Jahr der Status für die ausgewählten Objekte: „Abrechnung offen“ ohne begonnenen Abrechnungsvorgang, „Abrechnung unvollständig“ bei Entwürfen, Lücken oder fehlenden Abrechnungen einzelner Einheiten, „Abrechnung erledigt“ wenn Vermietungs- und Abrechnungswerte aller ausgewählten Einheiten für das Jahr vollständig sind. Eine fehlende Heizkostenvorauszahlung allein beeinflusst den Status nicht. Der Versandstatus bleibt davon getrennt. „Aktueller Stand“ und „Letzte gültige Abrechnungen“ behalten ihre Beschriftung. Im Betrachtungszeitraum einschließlich freier Von-/Bis-Jahresauswahl sind ausschließlich das aktuelle Kalenderjahr und frühere Jahre verfügbar. Zukünftige Kredit-, Vertrags- und Abrechnungsdaten bleiben gespeichert, erzeugen aber keine zukünftigen Statistikjahre; auch „Letzte gültige Abrechnungen“ wählt keine zukünftigen Abrechnungsjahre. Beim Jahreswechsel wird die Grenze automatisch aktualisiert.
- „Aktueller Stand“ ist im Filter „Abrechnungsjahr“ vorausgewählt und steht vor „Letzte gültige Abrechnungen“. Er zeigt stets das laufende Kalenderjahr vom 01.01. bis 31.12. für alle ausgewählten Einheiten, unabhängig vom Abrechnungsstatus. Soll-Mieten und Finanzierung gelten für diesen Jahreszeitraum; nur erfasste Kosten des laufenden Jahres werden berücksichtigt, Teilabrechnungen nicht hochgerechnet, ältere Abrechnungen nicht ersatzweise verwendet. Fehlende bzw. noch nicht abgerechnete Kosten bleiben offen; Teilabrechnungen werden im zentralen Hinweis ausdrücklich benannt. „Letzte gültige Abrechnungen“ verwendet dagegen weiterhin pro Einheit die letzte auswertbare Abrechnung, ggf. aus unterschiedlichen Jahren. Wenn kein vollständiger Überschuss möglich ist, berechnet Kachel 5 bei erfassten Einnahmen unter dem Titel „Cashflow“ einen Saldo aus Einnahmen abzüglich bekannter Ausgaben und Kreditraten. Der Erklärungstext nennt die eingeschränkte Datengrundlage ausdrücklich als Teilbetrag, nicht als vollständigen Cashflow. Die Kachel bleibt neutral. Aktueller Stand ist eine Soll-Prognose für das gesamte Kalenderjahr, keine bestätigten Zahlungseingänge. Leerstand mindert die zeitanteiligen Soll-Einnahmen, nie die vollständig zugeordneten Wohnungs-/Eigentümerkosten oder Kreditraten. Abrechnungsdetails und andere Abrechnungsmodi bleiben unverändert. Hinweise zu Teilbeträgen stehen in allen Filterkombinationen im Erklärungstext und bei den Kennzahlen-Infodialogen. Die Cashflow-Kachel zeigt als einzige zusätzlich den kurzen Hinweis „Teilbetrag“ direkt unter dem Wert; andere Kacheln und Detailzeilen bleiben unverändert.
- Eine fehlende Kostenabrechnung kennzeichnet vollständige Mieteinnahmen und die monatliche Kaltmiete je m² nicht als Teilbetrag. Bei kürzerem Miet-Auswertungszeitraum bleibt die eingeschränkte Datengrundlage im Erklärungstext erkennbar; der Monatswert je m² bezieht sich auf den tatsächlich ausgewerteten Zeitraum.
- Die gefilterte Übersicht zeigt Einnahmen (Soll-Mieten und Soll-Vorauszahlungen plus belegte Gutschriften) und Ausgaben getrennt, einschließlich des jeweiligen Monatsdurchschnitts. Finanzierung bleibt als eigene Kennzahl erkennbar. Die monatliche Kaltmiete je Quadratmeter ist flächengewichtet.
- Objekt- und Einheitenfinanzierung verwenden eine gemeinsame Übersicht eigenständiger, auch zeitlich überlappender Kredite. Kreditart per Auswahl (Immobiliendarlehen, Anschlussfinanzierung, Bauspardarlehen, Förderdarlehen); keine Verknüpfung oder automatische Differenzannahme bei neuen Krediten. Kreditbeginn, Laufzeit in Monaten und Kreditende, wobei Ende aus Beginn und Monaten einschließlich letztem Laufzeittag errechnet wird; bestehende exakte Enddaten dürfen übernommen werden. Finanzierte Summe, optionale Sondertilgung gesamt, monatliche Kreditrate, Zinsen, Tilgung = Rate minus Zinsen. Sondertilgung wird ohne erneute Erfassung zeitanteilig innerhalb genau dieses Kredits auf dessen Laufzeit verteilt (kalendermonatlich, Randmonate tageanteilig, centgenau); erhöht die Tilgung und die Auszahlung im entsprechenden Jahreszeitraum einmal. Zinsen, Tilgung und Kreditbelastung aller Kredite je Auswertungszeitraum summieren, auch wenn sie parallel laufen. Nach Ende keine weiteren Raten, Restschuld ist eine Schätzung, nicht automatisch null. Die kalkulatorische Restschuld unterscheidet exakte Null von Übertilgung: bei regulärer Tilgung plus Sondertilgung über der finanzierten Summe zeigt die Eingabemaske den konkreten Überschussbetrag, keinen scheinbar korrekten Nullsaldo, und verhindert Übernehmen bis zur Korrektur. Keine automatische Anpassung bestehender, importierter oder historischer Bankwerte. Jede Kreditkarte zeigt auf allen Bildschirmgrößen die Kreditart in einer eigenen Titelzeile; direkt darunter steht der Status links, rechts stehen Bleistift und Mülleimer in einer gemeinsamen Zeile mit gleich großen 22-px-Symbolen und gleich großen 44-px-Tippflächen. Im einzelnen Kreditdialog stehen „Abbrechen“ und „Übernehmen“ stets nebeneinander in zwei gleich breiten und gleich hohen Schaltflächen ohne Textumbruch. Jeder Kredit ist einzeln bearbeitbar/löschbar mit Bestätigung und endgültiger Speicherung; keine neue Konditionen- oder Jahreswerte-Maske. Bestehende Konditionshistorie bei Bearbeitung in separate Phasen überführen, ursprüngliche Bankwerte und Sondertilgungssummen erhalten, keine erfundenen Zeiträume und keine Überschreibung anderer Kredite. AfA einmal je Ebene. Deutsche Eurobeträge rechtsbündig, zwei Nachkommastellen, Zeichen im Feld; Laufzeit ganze Monate mit Einheit im Feld. Responsive ohne Überlagerungen, Desktop/Tablet und Mobil. Vollständiger Excel- und Datenbank-Roundtrip, ältere Exporte und Profile bleiben lesbar.

## Mobile App-Installation (PWA)

- Öffentliche Seiten erhalten ein gemeinsames Standalone-Manifest mit dem freigegebenen Markenlogo, frei drehbarer Ansicht und relativen Start-/Scope-Pfaden. Installationshilfe nur auf Smartphones außerhalb der Arbeitsmaske, nicht im installierten Modus. Bestehende Online-Speicherung, Authentifizierung und Service-Worker-Strategie unverändert; keine neuen Offline-Kopien fachlicher Daten. GitHub Pages bleibt eine isolierte Vorschau ohne dauerhaften Service Worker. Build prüft Manifest und Icon-Abmessungen; reale iOS-/Android-Installation vor Live-Freigabe testen.

## Kontaktverwaltung analog Objektverwaltung

- Kontakte verwenden auf Smartphone, Tablet und Desktop die vorhandene gemeinsame Bearbeitungsbox und durchsuchbare Auswahlkomponente der Objektverwaltung. Die Box heißt immer „Kontakt bearbeiten“, steht in voller Inhaltsbreite oberhalb der alphabetischen Kontaktübersicht und nutzt dieselben Abstände, Farben, Rundungen und Plus/Minus-Bedienung. Leermeldung unterhalb der Box; Auswahlfeld nur bei mindestens einem gespeicherten Kontakt. Suche über Vorname, Nachname, Firmenname und Rolle, mit identischem Tastatur- und Auswahlverhalten. Die Auswahl oder Listenzeile öffnet die Maske und scrollt dorthin. Vor dem Verwerfen ungespeicherter Änderungen beim Wechsel nachfragen. Kontaktfelder, Rollen, Dokumente, Mietverhältnisse und Speicherung bleiben unverändert. Eingabefelder im Hochformat einspaltig, auf größeren Geräten zweispaltig wie bei Objekten.

## Abrechnungsassistent: Zurück und Mieterzuordnung

- Zurück-Schaltflächen bleiben bei allen Bildschirmformaten und Interaktionszuständen ohne Hintergrund, Rahmen oder Schatten. Tastaturfokus bleibt sichtbar.
- Ein ausgewählter Mieter ohne zugeordnetes Mietverhältnis wird vor dem Weitergehen auf einen fehlenden tatsächlichen Mietbeginn geprüft. Die Wohnungsmaske öffnet sich mit gezieltem Feldhinweis; keine automatische Erfindung von Mietdaten. Beim Wechsel von einer noch nicht gespeicherten Wohnung auf eine Bestandswohnung ohne Mietverhältnis bleiben vorbereitete Mietdaten erhalten. Bestehende Mietverhältnisse und Leerstandsprüfung bleiben maßgeblich.

## Stammdaten-Suche und Mietverhältnisse

- Kontakt-, Objekt- und Einheitensuche starten ohne angezeigte Vorauswahl; Platzhalter „Kontakt wählen“, „Objekt wählen“, „Einheit wählen“ im Eingabefeld, keine zusätzliche Überschrift. Eine ausdrücklich gewählte Option bleibt angezeigt, solange der Datensatz unverändert ausgewählt ist. Interne Objektzuordnung und Schutz vor ungespeicherten Änderungen bleiben bestehen.
- Objekt- und Einheitensuche innerhalb Einheiten stehen auf Tablet/Desktop nebeneinander, auf Smartphone untereinander. Mietbeginn/Mietende verwenden die gemeinsame Feldhöhe; Positionen bleiben unverändert.
- Alle Kennzahlen der Einheitenübersicht sind objektübergreifend und unabhängig von der Objektauswahl: erfasste Einheiten, aktuell vermietete Einheiten (Mietzeitraum umfasst heute), aktuell leerstehende Einheiten (kein heute gültiges Mietverhältnis), aktive Mietverhältnisse (gültiger Beginn ohne eingetragenes Ende). Historische Mietlücken zählen nicht als aktueller Leerstand. Die Wohnungsmaske zeigt weiterhin ausschließlich die zu dieser Wohnung gehörenden Mietverhältnisse. Keine Änderung der Abrechnungs- oder Überschneidungslogik.

- Mieterabrechnung: „Beleg und Datenimport“ zeigt die Importbeispiele über der zweizeiligen Statusbox, gefolgt von der grünen Aktion „Daten importieren“ und „Manuell erfassen“. Mobil werden zwei Infokacheln angezeigt, auf Tablet/Desktop alle vier. In der hellblauen Importstatusbox bleiben Dateiname und Status auf genau zwei reservierten Einzelzeilen; überlange Texte werden rechts mit Auslassungspunkten gekürzt und nicht umgebrochen. Auf Desktop/Tablet steht bereits ab Dateivorbereitung nach der Auswahl und während des Einlesens links der originale ImmoCheck-Bildmarkenindikator in einer festen logischen 50×50-px-Fläche vertikal zentriert; der symmetrisch reservierte Platz hält die Textfläche auch zwischen Statuswechseln unverändert. Das grüne offene Haus mit vier Fenstern steht unverändert, ausschließlich die originale gelbe Welle darunter bewegt sich sichtbar um ca. 3,5 CSS-Pixel in ihrem Freiraum; keine weiße Bildbox oder Überlagerung, bei reduzierter Bewegung statisch. Auf schmalen Mobilgeräten bleibt der bisherige reine Textstatus sichtbar. Die mobile Schrittanzeige ist standardmäßig eingeklappt. In den Erfassungsmasken verwendet die Navigation durchgehend die gleich großen Buttons „Zurück“ (mit Pfeil, links bündig mit den Inhaltsboxen) und „Weiter“ (gelb, rechts); Validierungen und Maskeninhalte bleiben unabhängig davon.

- Statistik-Infodialoge haben je Fenster identische Abmessungen, innerhalb des sichtbaren Bereichs. Auf ausreichend großen Fenstern sind sie mittig; bei schmalen oder niedrigen Fenstern beginnen sie mit Sicherheitsabstand oben. Nur der Inhalt scrollt; die Schließen-Schaltfläche bleibt erreichbar.

- Die Wirtschaftlichkeitsstatistik verwendet bis zu drei Kennzahlen pro Desktop-Zeile. Der Bereich „Vermögensaufbau“ zeigt die Tilgung und den Saldo aus erfassten Daten einschließlich eines allgemeinen Hinweises auf möglicherweise fehlende Daten.

- In der Wirtschaftlichkeitsstatistik folgen auf „Aktueller Stand“, „Letzte gültige Abrechnungen“ und „Zeitraum wählen“ die einzelnen Jahre mit Abrechnungsstatus. „Zeitraum wählen“ blendet direkt darunter gleich hohe Von- und Bis-Jahresfelder mit reinen Jahreszahlen ein. Alle Karten und Details verwenden denselben Zeitraum; aktuelle Finanzierungskonditionen werden nicht rückwirkend angesetzt.

- In Objekt- und Einheitenbearbeitung entfällt „Immobilienwert und Erwerb“ vollständig. Die Statistik verwendet Abrechnungs- und Mietzeiträume ohne einen zusätzlichen Erwerbsstichtag. Finanzierung, Zähler, WG und übrige Stammdaten bleiben unverändert.

## Demo-Modus der Nebenkostenabrechnung

- In der Nebenkostenabrechnung auf Desktop und Tablet (Hoch- und Querformat) steht „Demo-Modus“ mittig
  direkt unter der oberen Hauptnavigation (Kontakte, Immobilien, Abrechnung erstellen, Prüfen + Senden, Statistik), nicht in der Fußzeile. Eine vollflächig hellgraue Leiste (vorhandenes neutrales Grau #edf0ef) mit 9 px Radien
  entspricht exakt der inneren Inhalts-/Aktionsbuttonbreite; kein Balken über
  die Bildschirmbreite und kein Rand an der Außenkante. Auf Smartphones ist
  die Demo-Leiste am unteren Bildschirmrand vollflächig hellgrau und reicht bis zu beiden Bildschirmrändern, ohne Abrundung; die
  Fußnavigation positioniert sich unmittelbar darüber. Die untere Safe Area
  gehört zum hellgrauen Hinweisbereich und der Inhalt erhält den entsprechenden Freiraum.
  Mittiger dunkelgrüner Text und Aufklapppfeil, ohne zusätzliche Unterstreichung oder Schatten.
  Der Hinweis erscheint ausschließlich innerhalb der Nebenkostenabrechnung.
  Auf der Startseite, in anderen Rechnern und auf Inhalts-/Rechts-/Kontoseiten
  bleibt der Hinweis samt reserviertem Freiraum ausgeblendet; Demo-Daten bleiben erhalten.
- Gäste beginnen mit Beispieldaten. Der Hinweis öffnet Wiederherstellung und
  Registrierung. Angemeldete normale Nutzer wechseln über Kundenmenü oder
  Demo-Hinweis zurück zu ihren persönlichen Daten. Administratoren starten mit
  denselben Demodaten, können sie wie normale Nutzer im Kundenmenü oder im
  Demo-Hinweis wiederherstellen und den Demo-Modus aktivieren oder beenden.
  Ohne Demo-Modus steht ein eigener, anfangs leerer lokaler Testbestand bereit
  (derselbe Editor, lokale UUIDs ausschließlich für Beziehungen, keine
  produktiven Kundenkontodaten, kein ID-Register). Der getrennte Testbestand
  bleibt beim Wechsel oder bei Wiederherstellung der Demodaten unverändert.
  Die Leiste nutzt denselben Standard mit „Test-Modus“ und der Aktion zum
  erneuten Aktivieren des Demo-Modus. Die getrennten eigenen Testdaten sind
  nicht als globale Demodaten veröffentlichbar. Adminportal bleibt erreichbar.
- Das Demo-/Test-Menü verwendet kompakte, gleich große Symbolkacheln. Die Wiederherstellung ist weiß mit grüner Kontur und Rücksetzsymbol, Demo beenden bzw. aktivieren und Registrieren sind grün mit passendem Symbol, das Adminportal neutral hellgrau mit Raster-Symbol. Auf schmalen Geräten werden die Kurzbeschriftungen an Wortgrenzen zweizeilig, bei sehr geringer Breite stehen die Kacheln untereinander. Die Rücksetzabfrage, Tastaturbedienung und Rollenrechte bleiben unverändert. Gäste können ausschließlich Vorschauen nutzen; angemeldete Demo-Nutzer testen die freigegebenen Funktionen, Admins alle Funktionen. E-Mail-Versand in Demo- und Testmodus wird simuliert.
- Das Demo-Menü enthält keine separate Beispieldateiliste. Es verwendet
  rechts oben das schwarze rahmenlose Standard-Schließkreuz ohne Hintergrund, Animation oder Hover-Hervorhebung.
  Die Rücksetzabfrage enthält ausschließlich den kurzen Hinweis
  „Demo-Daten zurücksetzen? Persönliche Daten bleiben unverändert.“ und
  mittig „Wiederherstellen“; das Schließkreuz bricht die Abfrage ab.
- Die Standard-Demokontakte bilden nur unterstützte Rollen und sinnvolle Zuordnungen ab; der alte rein informatorische Mitbewohner entfällt. Unveränderte alte Beispieldaten werden beim Öffnen oder Wiederherstellen bereinigt, der Untermieter und alle echten Nutzerkonten bleiben unverändert.
- Die Demo-Abrechnung nutzt die reguläre PDF-Erzeugung und das zentral
  eingestellte Layout einschließlich der Anschreibenvorlage. Jede PDF-Seite ist
  als „DEMO - NUR VORSCHAU“ gekennzeichnet. Die integrierten Beispieldaten zeigen
  Wohnfläche, MEA, Wohneinheiten, Verbrauch und Direktzuordnung mit
  passenden Gesamtkosten, Gesamtanteilen und Einheitenanteilen. Die bekannten
  Einheitenbeträge und Salden bleiben gleich; für das WG-Beispiel wird der
  Anteil am Einheitenbetrag erklärt. Unveränderte integrierte Alt-Beispiele
  werden ohne Rücksetzung aktualisiert; bearbeitete, gelöschte oder individuell
  veröffentlichte Demo-Daten und echte Abrechnungen bleiben unangetastet.
- Die Demo nutzt dieselben Editoren, Importe, Abrechnungsregeln und
  Berechnungen; neue Abrechnungen sind ausschließlich lokal und als Vorschau
  verfügbar. Für Gäste sind Druck, PDF-Download, Versand, Versandmarkierung
  sowie die Einstellungen Datenexport und E-Mail-Konfiguration gesperrt.
  Nach Anmeldung gelten auch in der Demo die gespeicherten Nutzerzugangsregeln.
  Im eigenen isolierten Admin-Demo-/Testmodus sind alle App-Funktionen unabhängig
  von den veröffentlichten Freigaben testbar. PDF- und Excel-/ZIP-Ausgaben
  enthalten nur lokale Demo-/Testdaten; PDF-Ausgaben tragen das Demo-Wasserzeichen.
  Abrechnungs- und Test-E-Mail-Versand werden in der Demo lokal simuliert,
  klar als Test benannt und übertragen keine Abrechnung an reale Empfänger.
  Die persönliche Daten- und Versand-API bleibt für Demo-Abrechnungen gesperrt.
  Statische Importvorlagen sind weiterhin abrufbar.
  Die Demo berührt keine persönlichen Daten.
- Unter Benutzerverwaltung steht zuletzt die eigenständige Kachel
  „Demodaten“ mit „Aktuellen Stand als Demo speichern“ im grünen gemeinsamen Administrator-Buttonstandard; 16 px Abstand zum Status darunter. Nur der isolierte
  Demo-Arbeitsstand des angemeldeten Administrators wird nach ausdrücklicher
  Bestätigung veröffentlicht. Erfasste Stammdaten, Entwurf und gespeicherte
  Abrechnungsvorschauen sind enthalten; keine hochgeladenen Originaldokumente,
  Rohtexte, Importprotokolle, Versandnachweise oder persönlichen Kontodaten.
  Neue Besucher und „Demo-Daten wiederherstellen“ laden die letzte öffentliche
  Version; vorhandene Demo-Sitzungen bleiben bestehen. Die getrennte
  Versionsnummer schützt gegen paralleles Überschreiben. Der statische
  Pages-Test erlaubt dieselbe Bedienung ausschließlich im eigenen Browser;
  die zentrale Veröffentlichung benötigt den authentifizierten STRATO-API-Endpunkt.
- Der eigenständige Admin-Menüpunkt „Button-Generator“ erstellt 1–4 Kachel-Buttons in frei wählbaren Zeilen mit gemeinsamem Abstand; je Kachel Standard-Icon (oder keines), Titel, optionaler Untertitel und frei editierbares Linkziel (href). Die Vorschau zeigt dieselbe Standardgestaltung, der HTML-/CSS-Code ist einklappbar und wird vollständig kopiert. Aus der alten Nebenkostenabrechnungs-Konfiguration führt ein Link zum Generator statt eines zweiten Editors. Bestehende öffentliche Kacheln werden nicht verändert; mehrere neue Gruppen behalten ihre Zeilenaufteilung und mobile Kacheln stehen untereinander. Die fünf Hauptbereiche stehen als Linkziele bereit. Direkte Links nutzen `?modus=manuell&bereich=kontakte|immobilien|pruefen|statistik` bzw. `?modus=upload&bereich=abrechnung`. Die Links benutzen dieselben Zugangsregeln wie das Hauptmenü. Die normalen Upload- und manuellen Einstiege behalten ihre ursprüngliche Funktion; explizit geänderte Linkziele bleiben erhalten. Auch benutzerdefiniert beschriftete Kacheln übernehmen den vollständigen Zielpfad einschließlich `modus` und `bereich` und öffnen die gewünschte Arbeitsmaske statt erneut der Inhaltsseite.
- In der gemeinsamen Inhaltseditor-Werkzeugleiste folgt auf die Medienzeile eine gleich breite Zeile „Linkziel auswählen …“ / „Link übernehmen“. Markierter Text wird verlinkt, ohne Markierung wird der Linktitel eingefügt. Befindet sich der Cursor innerhalb eines vorhandenen Links oder Kachel-Buttons, wird ausschließlich dessen href aktualisiert; Titel, SVG und Layout bleiben unverändert. HTML-Codebereiche und unvollständige Linkauswahlen dürfen nicht verändert werden.
- „Meine Daten exportieren“ erscheint im Kundenmenü nur für Nicht-Administratoren.
  Dieser persönliche Auskunftsexport ist keine Systemsicherung; der Admin nutzt
  die verschlüsselte Systemsicherung unter Benutzerverwaltung.

- Objektbearbeitung: Dokumente als letzter aufklappbarer Abschnitt in voller Breite unter Vermieter/in und Hausverwaltung. Gemeinsamer Dokumenteneditor für Kontakte und Objekte mit gleicher Gestaltung und Upload-Aktion. Objektdokumente nutzen den persönlichen Dokumentenspeicher mit objektbezogener Kennung; im Demo-Modus ausschließlich den lokalen Demo-Speicher. Unter dem letzten Dokumentenabschnitt im Objekt keine zusätzliche Trennlinie; die Trennlinie vor den Editor-Aktionen bleibt erhalten.

- Belegimport: Pro Entwurf nur zusammengehörige Abrechnungsseiten eines Objekts, einer Einheit und eines Abrechnungszeitraums einlesen. Widersprüchliche erkannte Angaben sowie wiederholt erkannte Kostenseiten oder identische bestätigte Kostentabellen verhindern die Übernahme sämtlicher Positionen dieses Imports. Die vollständige Fehlermeldung steht im Importprotokoll; fehlende Überschriften auf Folgeseiten allein verhindern den Import nicht.

- Belegimport: HEIC/HEIF-Dateien mit oder ohne MIME-Typ sind in Direktauswahl und Arbeitsmaske zulässig. Die Bilddekodierung nutzt zuerst die Browserfunktion, andernfalls einen lokalen, befristeten libheif-Worker. Das Bild geht wie andere Fotoformate in die vorhandene OCR-Verarbeitung ein; kein externer Konvertierungsdienst. Die bisherige Begrenzung auf 3200 px bzw. 6 Mio. Pixel bleibt erhalten.

- Belegimport: Der blaue Status enthält höchstens zwei Textzeilen ohne Scrollbalken. Dateiname und kompakter Fortschritt beziehungsweise Ergebnis bleiben sichtbar; detaillierte Zähler, Zuordnungswarnungen und Belegabgleich stehen im Importprotokoll. Nur während des Einlesens erscheint auf größeren Ansichten das grüne Haussymbol mit gelber Welle links; bei reduzierter Bewegung steht das Symbol still.

- Admin → Button-Generator: Unter Standard-Icon, Titel und Untertitel folgt direkt das zentrale, gruppierte Dropdown „Linkziel“, ohne zusätzliche Zwischenüberschrift. Die vier Layout-Eingaben (einschließlich „Button-Abstand (px)“) verwenden gleich breite und gleich hohe Felder mit ausgerichteten Beschriftungen; bei schmalerer Inhaltsbreite zwei Spalten. Standard-Icon erhält bei Bedarf eine volle Zeile; bei schmalen Inhaltsbereichen entfällt die zusätzliche seitliche Einrückung, das Vorschau-Icon steht neben der Beschriftung. Die zentrale Schriftgröße bleibt erhalten und der ausgewählte Standardtitel nutzt den gesamten verfügbaren Feldtextbereich. Bei festen Zielen bleibt die Adresse unsichtbar und wird automatisch in Vorschau und Kachel-Code verwendet. Nur „Eigenes Linkziel“ öffnet darunter ein Eingabefeld für den internen Pfad oder die HTTPS-Adresse; seine Eingabe bleibt beim Umschalten erhalten. Ungültige Adressen sperren das Kopieren. Felder verwenden die gemeinsamen Formularstandards; auf Smartphones im Hoch- und Querformat einspaltig.

- Nebenkostenabrechnung: Oben rechts stehende Schließkreuze bleiben auch bei automatischem Dialogfokus und Tastaturfokus schwarz und ohne Umrandung, Unterstreichung, Hintergrund, Schatten oder Animation. Tastaturfokus ist ausschließlich an der stärkeren Strichstärke des X erkennbar. Schließen per Klick, Enter und Escape sowie Rückkehr zum vorherigen Fokus bleiben erhalten. Andere Eingabefelder und Aktionen behalten ihre bestehenden Fokusmarkierungen.
### Euro-Eingabefelder der Nebenkostenabrechnung
- Alle geldbezogenen Eingabefelder verwenden den gemeinsamen `decorateEuroInput` in `assets/nebenkostenabrechnung.js`: rechtsbündiger Betrag mit zwei deutschen Nachkommastellen (z. B. 825,00), festes € rechts im Eingabefeld, getrennte Innenabstände und dezimale Mobil-Tastatur. Feldbeschriftungen enthalten keine zusätzlichen Währungsangaben; zeitliche Bedeutung bleibt in Worten im Titel erhalten.
- Gilt insbesondere für optionale Mietkaution, Mietkonditionen, jährliche Grundsteuer, Finanzierung, Kostenpositionen, Belegabgleich (auch Teilumlage) und geleistete Vorauszahlungen. Flächen, Anteile, Zählerstände, Prozentwerte sowie reine Ausgabebeträge und Tabellenbeschriftungen behalten ihre bisherige Darstellung.
- Komma, Dezimalpunkt und korrekt gruppierte Beträge werden verarbeitet, ein optionales eingefügtes € wird nicht mitgespeichert. Optionale Leerwerte bleiben leer; negative Werte sind nur in dafür bereits zugelassenen Kostenfeldern zulässig. Formatierung beim Verlassen des Feldes; gespeicherte Mietkonditionen bleiben Maschinen-Dezimalwerte, Finanzierungsdaten ganzzahlige Cent. Berechnungs- und Importlogik unverändert.

- Verbundener Admin: Zwei Sicherungsbereiche „Nutzerdaten sichern“ und
  „Website-Daten sichern“; darin jeweils verschlüsselt herunterladen,
  prüfen und gezielt wiederherstellen. Vollständige Datenbank-Notfallsicherung
  und Wartungssteuerung gehören in den zweiten Bereich. CSV ist nur eine
  Nutzerliste. Kein separater Menüpunkt „Deine Einstellungen sichern“ im
  verbundenen Admin; veröffentlichte Einstellungen laden bleibt an der
  Speicherleiste. Die isolierte lokale Vorschau behält ihren lokalen
  Konfigurationstransfer ohne Zugriff auf Nutzerdaten oder STRATO.

- Untermieterzuordnung: Option „Mietkonditionen erfassen“ blendet für jede Untervermietung (auch Kurzzeitvermietung) nur bei Aktivierung Pauschalmiete (gemeinsames rechtsbündiges Eurofeld mit zwei Nachkommastellen), Zeitraum/Gesamtzeitraum oder Monat und „Mehrerlös berücksichtigen“ ein. Nur ausdrücklich aktivierter Mehrerlös, der dem Vermieter zufließt, zählt zusätzlich zur Hauptkaltmiete; keine zusätzliche Abrechnung oder Vorauszahlung. Reguläre Kaltmiete wird zeitanteilig einmal je überlappendem Zeitraum abgezogen, positiver Überschuss separat als Davon-Wert ausgewiesen. Beträge und Zeitraum im bestehenden Bewohnerdatensatz, keine neue Mietvertragsstruktur. Die Hauptmietkonditionen (einschließlich Kaltmiete, Betriebskosten, Heizkosten und Gültigkeitsdatum) werden durch Erfassung und Bearbeitung der Untermiete nie verändert. Auf beiden Kontaktkarten werden die Untermietzeiträume und ihre eigenen Pauschalmieten separat aufgeführt; bestehende Zuordnungen einzeln bearbeitbar. Die Statistik bezeichnet den enthaltenen Zusatzbetrag ausdrücklich als „Davon Mehrerlös aus Kurzzeitvermietung“. Einzugsdatum erforderlich, Auszugsdatum immer optional. Alte undatierte Zuordnungen behalten den wirksamen Beginn des Hauptmietvertrags. Monatsbetrag ist Standard; laufende und befristete Mehrerlöse werden kalendermonatlich, an den Rändern tageanteilig und am Jahreswechsel periodengerecht abgegrenzt. Eine Gesamtpauschale ohne Enddatum ist speicherbar, aber bis zur Ergänzung nicht eingerechnet und ausdrücklich als offen gekennzeichnet. Fehlende Mietkonditionen bleiben offen. Im Untermietdialog stehen bei jeder Mietkondition auf Desktop zwei gleich breite Felder (Pauschalmiete und Betrag gilt für). Direkt darunter stehen „Mehrerlös berücksichtigen“ und „Betriebs- und Heizkosten verrechnen“ in zwei gleich breiten Spalten mit jeweils eigener Erklärung über die gesamte Zeile; mobil untereinander. Keine vier Spalten aus dem Hauptmietdialog übernehmen. Die zweite Option zieht die vertraglichen Betriebs- und Heizkostenvorauszahlungen (alternativ die vereinbarte Pauschale) zusätzlich zur Hauptkaltmiete tageanteilig ab; bei mehreren überlappenden Zuordnungen Kosten nur einmal pro Tag abziehen. Ohne aktivierte Verrechnung bleibt die bisherige Berechnung unverändert. Kein Eingriff in Hauptmietkonditionen, Vorauszahlungen oder Mieterabrechnung. Die Vorschau zeigt Kostenabzug, Kaltmieteinnahmen und Gesamteinnahmen getrennt. Dialoghöhe nutzt den verfügbaren sichtbaren Bereich; nur bei Platzmangel scrollen, Buttons bleiben erreichbar.

- Immobilien-ABC-Infoboxen: rechts oben ausschließlich schwarzes, rahmenloses Schließkreuz, auch bei Hover, automatischem Fokus und Tastaturfokus kein Highlight, Hintergrund, Schatten, Unterstrich oder Fokusrahmen. Tastaturfokus nur als stärkerer SVG-Strich; Mindestens 44 × 44 sichtbare CSS-Pixel Bedienfläche auch bei der 75-%-Desktop-Skalierung; Escape und Fokus-Rückgabe bleiben erhalten.
- Mietverhältnis-Dialog: rechts neben der Feldüberschrift „Betriebskosten“ das vorhandene runde Info-i mit Erklärung von Vorauszahlung und Pauschale einschließlich Heizkosten sowie Hinweis zur wirksamen Vereinbarung. Auf Desktop und Tablet ab 701 px steht das Dropdown rechts neben der Mietkaution, mit gleicher Feldbreite und auf gleicher Höhe; auf Smartphones bleibt die bisherige Anordnung unverändert. Das Dropdown und seine Abrechnungslogik bleiben unverändert; keine doppelte ABC-Verlinkung am selben Feld.

- Mietverhältnisse in Kontakt- und Einheitenübersicht: Hauptmieter und Untermieter verwenden dieselbe Kopfzeile (Rolle, Name, Zeitraum in TT.MM.JJJJ, ohne Ende „unbefristet“), rechts das bestehende Bearbeitungssymbol. Die Mietkonditionen stehen darunter in kleinerer Schrift, getrennt nach Haupt- und Untermieter; eine Pauschalmiete zeigt „inkl. Betriebs- und Heizkosten“ ausschließlich bei aktivierter Verrechnung. Die zuletzt wirksame Hauptmietkondition (bei beendetem Vertrag zum Mietende) bleibt sichtbar; ältere und geplante Konditionen sind einklappbar, zukünftige ausdrücklich als geplant gekennzeichnet. Bei mehr als drei Konditionen scrollt ausschließlich der aufgeklappte Historienbereich. Separate Untermietzeiträume bleiben einzeln bearbeitbar, neueste zuerst. Beendete Untermietverhältnisse und historische Bewohnerzuordnungen (Enddatum vor dem heutigen Kalendertag, ggf. Ende des Hauptmietvertrags) stehen in Kontakt- und Einheitenübersicht eingerückt durch die bestehende Textaktion „Frühere Mietverhältnisse“ mit Pfeil nach unten, ohne zusätzliche Box, direkt nach den laufenden oder geplanten Zuordnungen und vor „Untermieter zuordnen“. Die Historie beginnt eingeklappt, der Pfeil zeigt aufgeklappt nach oben; ohne beendete Zuordnungen entfällt die Textaktion. Das Ende am heutigen Tag zählt noch als gültig. Bestehende Bearbeitungsrechte bleiben unverändert. Beim Öffnen des Untermietdialogs liegt der Fokus auf der statischen Überschrift ohne sichtbaren Fokusrahmen oder Schatten; der Tastaturfokus auf bedienbaren Feldern bleibt unverändert. Datumsfelder öffnen sich erst bei Bedienung. Die zusätzlichen datierten Untermietkonditionen werden über „+ Mietkonditionen hinzufügen“ an derselben Zuordnung erfasst; die erste Kondition beginnt beim Einzug, spätere erhalten eigene ID und eindeutiges Gültig-ab-Datum. Die aktuelle Kondition bleibt als kompakte Zeile mit Bleistift sichtbar, vergangene und geplante Konditionen sind einklappbar; geplante ausdrücklich gekennzeichnet. Die Bearbeitung zeigt Gültig ab, Pauschalmiete im rechtsbündigen Eurofeld mit zwei Nachkommastellen, Zeitraum und die beiden bisherigen Verrechnungsoptionen. Der grüne Ertragsblock zeigt bei monatlichen Beträgen den anteiligen Gültigkeitsmonat der bearbeiteten Kondition. Bestehende Konditionshistorie darf nicht durch Deaktivieren der Kurzzeitvermietung verloren gehen; Mehrerlös kann je Kondition deaktiviert werden. Mehrerlöse in Statistik, Cashflow und Vermögensaufbau werden je gültigem Kalendertag abgegrenzt, ohne die Hauptmiete oder Hauptmieterabrechnung zu ändern. Der gelbe Button „Hauptmietverhältnis hinzufügen“ bleibt unter der weißen Karte links mit mindestens 12 px CSS-Abstand. Keine Änderung der gespeicherten Konditionen, Vertragszeiträume, Abrechnung oder Statistikformeln.

- Untermietverhältnisse in Einheiten- und Kontaktübersicht: Im laufenden und eingeklappten früheren Mietverhältnis steht neben dem Bleistift ein einheitliches rotes Mülleimersymbol. Nur die ausgewählte Zuordnung samt ihren Mietkonditionen wird nach Bestätigung gelöscht; Hauptmietvertrag, Kontakt, andere Zuordnungen und gespeicherte Abrechnungen bleiben erhalten. Positive Beträge mit aktivierter Berücksichtigung des Mehrerlöses schützen die Zuordnung vor Löschung, wenn eine gespeicherte Abrechnung derselben Einheit den wirksamen Konditionszeitraum umfasst. Ohne gespeicherte Abrechnung, außerhalb des abgerechneten Zeitraums, ohne Mietbetrag, mit Nullbetrag oder deaktiviertem Mehrerlös bleibt sie löschbar; noch nicht abrechenbare offene Gesamtpauschalen sind nicht eingerechnet. Nullbeträge verändern auch bei parallel laufenden Untervermietungen keine Statistik. Die Postanschriftenzuordnung bleibt geschützt und muss ggf. vorher geändert werden. Gleiche Sperre in der serverseitigen Speicherung. Die frühere doppelte Verwaltung von Untermietern im Hauptmietdialog entfällt; Altrollen bleiben unverändert verwaltbar. Die Anwendung erfasst vereinbarte Beträge, keine tatsächlichen Zahlungseingänge.

- Neuer Kontakt: Bei Auswahl der Rolle „Mieter/in“ wird der Reiter „Mietverhältnisse“ bereits in der ungespeicherten Kontaktmaske eingeblendet und geöffnet. „Hauptmietverhältnis hinzufügen“ verwendet dieselbe Kontaktvalidierung und Speicherung wie „Kontakt übernehmen“ und öffnet anschließend den regulären Mietverhältnis-Dialog für die neue Kontakt-ID. Abbrechen des Mietverhältnisses lässt den ausdrücklich gespeicherten Kontakt bestehen; kein leeres Mietverhältnis. Bei einem neuen Untermieter erscheint der Reiter ebenfalls sofort; beim expliziten Speichern fragt ein Dialog nach dem Hauptmietverhältnis (Kontakt, Objekt, Einheit, Zeitraum). „Weiter“ öffnet die bestehende Untermieterzuordnung mit fest vorausgewähltem Kontakt, „Später zuordnen“ lässt den Kontakt ohne Zuordnung bestehen. Die Zuordnung bleibt auf dessen Kontaktkarte zugänglich, auch ohne bisheriges Mietverhältnis. Vermieter und Verwalter zeigen bei Neuanlage keinen Reiter. Ohne Wohnungseinheiten erklärt die Maske die Voraussetzung; normale Kontaktspeicherung bleibt möglich.

- Hauptmietvertrag und Untermietverhältnis sind ausdrücklich getrennte Dialoge. Hauptmietkonditionen bleiben unverändert; die Subtenant-Zuordnung und ihre datierten Mietkonditionen werden ausschließlich separat verwaltet. Keine separaten Betriebs- und Heizkostenfelder beim Untermieter: bei aktivierter Verrechnung gelten die jeweils gültigen Kosten des Hauptmieters. Überschneidende Hauptmietverhältnisse bleiben gesperrt; bei Verlängerungen desselben Untermietverhältnisses auf Gültig-ab-Konditionen hinweisen. Kein automatischer Umbau oder Löschen von historischen Verträgen.

- In der Kreditbearbeitung und Kreditübersicht lautet die Kurzbeschriftung „Kreditrate“; der erfasste Betrag bleibt monatlich. Währungs- und Rechenlogik bleiben unverändert.

- In der Kreditbearbeitung erscheint unter den drei Ratenfeldern die kalkulatorische Restschuld zum Kreditende als schreibgeschützte, hell hinterlegte Vorschau. Sie verwendet dieselbe zeitanteilige Tilgung und Sondertilgung wie die Statistik und aktualisiert sich bei Änderungen direkt; unbekannte Werte bleiben offen. Der Mülleimer entfällt im Kreditdetail, bleibt aber in der Kreditübersicht erhalten.

- Der manuelle Einstieg in der Nebenkostenabrechnung öffnet auf derselben Seite ohne erneuten Dokumentdownload. Standard-, Generator- und redaktionelle Buttons behalten unverändert ihren Text und ihre Abmessungen, während Zugangs- und Speicherprüfungen laufen. Diese Prüfungen beginnen direkt beim Klick; die bisherige Ansicht bleibt unverändert sichtbar, bis die bedienbare Erfassungsmaske vollständig bereit ist. Danach erfolgt der Wechsel ohne künstliche Wartezeit. Kein zwischenzeitlicher Sprung auf den Datenspeicher-Hinweis und kein zusätzlicher Scrollwechsel; Fehlermeldung samt Wiederholung bleibt erhalten. Direktlinks behalten alle Zielparameter; native Datei-Auswahl bleibt unverändert.

- „Importfehler melden“ mit kleinem rotem Marienkäfer rechts neben der Überschrift von Schritt 1, auf schmalen Geräten rechts in eigener Zeile. Der Link bleibt ohne Hintergrund, Rahmen, Schatten oder Dekoration; ausschließlich bei Maus-Hover wird die Textbeschriftung unterstrichen. Der Tastaturfokus bleibt sichtbar. Dialog mit Beschreibung, optionalem PDF/Bild/XLSX-Anhang bis 5 MB (Dateiauswahlfeld mit zentralem zartblauem Hintergrund und weißer Auswahlfläche wie der aktive Objekte/Einheiten-Umschalter: zartgrauer Rahmen, dunkelgrüne kräftige Schrift, Dateiname daneben; native Dateiauswahl bleibt zugänglich), ausdrücklicher Einwilligung, Hinweis zur vorherigen Anonymisierung und temporären Speicherung als normaler Fließtext sowie zwei gleichwertig großen Aktionen. Gäste dürfen freiwillig melden; kein automatischer Belegversand, keine Übermittlung von OCR-Rohdaten, Kontakten, Dateinamen oder Nutzer-ID. Admin-Bereich „Importfehler“ listet offene/erledigte Meldungen; Download nur als Anhang mit Administratorberechtigung. Private verschlüsselte temporäre Ablage, keine Übernahme in Nutzer-/Website-/DB-Sicherung; Abschluss löscht Beschreibung und Beleg, Ablauf nach sieben Tagen (Zugriff gesperrt; Bereinigung bei regulärer API-Nutzung bzw. CLI cleanup.php). Keine dauerhafte Speicherung personenbezogener Inhalte.

- Die zentrale Viewport-Konfiguration erlaubt den nativen Zwei-Finger-Zoom auf Mobilgeräten und Tablets, auch bei Abrechnungsvorschauen. Keine globale Zoom-Sperre; Drag-Griffe dürfen ihre spezifische Touch-Interaktion behalten.

## Persönliche Datensicherung (28.12.2026)

Im Kundenkonto erscheint ein gemeinsamer Menüpunkt „Datensicherung“ statt
„Meine Daten exportieren“. Das Fenster bietet „Meine Daten sichern“ und
„Daten wiederherstellen“ untereinander, gleich breit und im zentralen grünen
Button-Stil, mit kurzen informativen Untertexten in der zentralen kleineren
Schriftstufe. Normale Innenabstände, deutsche Silbentrennung, keine erzwungenen
Zeilenumbrüche. Das Schließkreuz steht rechts oben ohne Hintergrund. Nach
Dateiauswahl und Sicherungspasswort folgen Prüfung und Zusammenfassung. Vor
der endgültigen Wiederherstellung wird der aktuelle Datenstand als separate
Sicherung zum Download bereitgestellt und eine ausdrückliche Bestätigung
verlangt. Admin-Datensicherung unverändert; keine Demo-Daten auf den Server.

## Excel- und ZIP-Rückimport (V8.433)
- Die aktuellen Importvorlagen für Kontakte/Objekte und WEG-Einzelabrechnung verwenden dieselben Fachspalten wie der Stammdatenexport; `Importformat` V5 kennzeichnet die Neuanlagevorlage. Objekt- und Einheitenkennungen, WG-Status, Ausstattung, Vermieter/Verwalter, Mietkaution, Hauptmiet- und Untermietkonditionen, Zähler und Verteilerschlüssel sind getrennt und über Kennungen verknüpft. Frühere Vorlagen bleiben importierbar; die Kaution aus der alten Mietverhältnis-Spalte wird eingelesen. Für Finanzierungsimporte ist weiterhin Anmeldung erforderlich. Keine Finanzierungsdaten in der Abrechnungsdatei selbst.
- Im Fachblatt Kredithistorie steht ein neuer eigenständiger Kredit mit seinen Monatswerten in einer Zeile; AfA bleibt je Ebene, historische Bank-/Konditionswerte bleiben lesbar. Fehlende Zeilen sind kein Löschauftrag. Vorhandene Kredite, Mietkonditionen, Untermietzuordnungen und deren Historie bei selektiver Übernahme erhalten. Die ID-Zuordnung und Prüfung erfolgen vor bestätigter Übernahme. Keine stillen Löschungen.
- Das Abrechnungs-ZIP enthält bei angekreuzter PDF-Option neben den Abrechnungs-PDFs auch separat gespeicherte Heizkosten-PDF-Anlagen mit Kennung und Beziehung. V1-ZIP bleibt lesbar; V2 prüft Dateizuordnung und Prüfsumme, Abbruch bei fehlender PDF bzw. Konflikt. Excel-/ZIP-Dateien sind fachliche Austauschdateien, keine vollständigen Kontosicherungen.

## Richtungs- und Download-Symbole (V8.434)
- In sämtlichen eigenen Bedienelementen werden SVG-Vektoren mit 24er Koordinatenraster, runden Linienenden und 2 px Strichstärke anstelle von Unicode-Pfeilen verwendet: Navigation zurück/vor (22 CSS-px), Downloads/PDF (24 CSS-px), Auf-/Zuklappen und Kalender (20 CSS-px), Übernahme/Externer Link/Zurücksetzen (22 CSS-px). Auf-/Zuklappung per identischem SVG-Chevron bzw. SVG-Maske. Farben aus der vorhandenen Textfarbe, keine zusätzlichen Hintergründe oder Schatten, feste Seitenverhältnisse und flexible Beschriftungen. Bedienwege, zugängliche Namen, native Selektoren, Textpfade und fachliche Daten bleiben unverändert.

- „Mein Kundenkonto“ (Kunden- und Admin-Konto) erhält eine intrinsische Inhaltshöhe: Titel, Name und tatsächlich sichtbare Aktionen einschließlich normalem Innenabstand. Keine zusätzliche Leerfläche unter dem letzten Button; die tatsächlich verfügbare Bildschirmhöhe einschließlich Desktop-Dichte (75 %) und Safari-Sicherheitszonen ist ausschließlich die Obergrenze, nicht die Zielhöhe. Bei tatsächlich zu wenig Platz bleiben alle Aktionen durch Scrollen erreichbar. Der Demo-Hinweis „Testen, ohne eigene Daten zu verändern.“ steht mittig und direkt unter dem Demo-Button mit 4 CSS-px Abstand. Andere Dialoge und das mobile X bleiben unverändert.

- Adminbereich „Importfehler“: „Aktualisieren“ rechts als dunkelgrüner Textlink ohne Rahmen, Hintergrund oder Schatten, mit proportionalem 22-px-SVG aus zwei gebogenen Pfeilen davor. Link und Symbol bilden eine Einheit, vertikal mittig zum Überschriften-/Statusblock; zur Übersicht mit Meldungen besteht kein zusätzlicher Leerraum. Nur die Beschriftung wird beim Maus-Hover unterstrichen; Tastaturfokus bleibt sichtbar, Zugriff und Aktualisierungslogik unverändert.

- Redaktioneller Abschnitt mit genau zwei direkten Verlinkungen über die volle Inhaltsbox (z. B. „Warum ImmoCheck?“): auf Tablet und Desktop zwei gleich breite nebeneinanderliegende Buttons mit 12 CSS-px Abstand; auf Smartphone in Hoch- und Querformat unverändert untereinander mit voller verfügbarer Breite. Mindestens 16 CSS-px Abstand zwischen Fließtext und Buttonbereich; bestehende Buttonfarben, Typografie, Links und Spalten mit Bildern unverändert.

## Admin: Budgetrechner-Statistik

- In der bestehenden Admin-Statistik unmittelbar vor „Was die Zahlen bedeuten“: fünf Durchschnittskacheln (monatliche Gesamteinnahmen/feste Ausgaben, maximal mögliche Kreditsumme, Erwachsene/Kinder). Die vorhandene Datenquellen-/Zeitraumauswahl gilt auch hier; Budgetwerte nur aus der internen Datenbank, nicht aus Google Analytics oder einer lokalen Vorschau. Geldbeträge ohne erfundene Daten, bei leerem Bestand ein Strich.
- Ein einziger Aufklapppfeil links am Berechnungsprotokoll; standardmäßig geschlossen. Aufgeklappt fortlaufend eine Berechnung je Zeile, neueste zuerst, fünf Zeilen im scrollbaren Bereich, weitere per Scrollen laden. Desktop/Tablet Tabellenspalten, im schmalen Hochformat beschriftete Werte je Zeile ohne horizontales Überlaufen. Die Kacheln bleiben sichtbar. Die vorhandene zentrale Rücksetzfunktion löscht nach Bestätigung auch das Budgetprotokoll.
- Statistik nur nach ausdrücklich erweiterter Einwilligung; frühere Zustimmung zu Nutzungszahlen allein erfasst keine Budgetwerte. Nur auf 100 € gerundete Einnahmen/Ausgaben, auf 1.000 € gerundete Kreditsumme, Erwachsenen-/Kinderzahl und Kalendertag, höchstens 90 Tage. Keine Kontozuordnung, Gerätekennung oder IP-Adresse im Protokoll und keine Übertragung dieser Werte an Google. Keine Rechnerpersistenz, keine personenbezogene Wiederherstellung; ausschließlich aggregierbare Statistik.
- Pro Browser und Budgetrechner höchstens ein Protokolleintrag innerhalb eines ab der ersten gültigen Erfassung laufenden 24-Stunden-Fensters. Jede spätere gültige Berechnung aktualisiert nur die fünf gerundeten Werte dieses Eintrags; ungültige/reset-Eingaben und verspätete ältere Anfragen überschreiben ihn nicht. Nach 24 Stunden beginnt mit der nächsten gültigen Berechnung ein neues Fenster. Die allgemeine Kalkulationsaktivitätszählung bleibt davon getrennt. Der zufällige, zeitlich begrenzte Fenster-Schlüssel dient ausschließlich dieser Dublettenvermeidung; kein Kontobezug, keine Übermittlung an Google, keine dauerhafte ID oder Sicherung der temporären Zuordnung.

### Zugangssteuerung der Mieter-App (30.12.2026)

Der allgemeine Bereich und die App sind getrennte Berechtigungen. Der gesamte Bereich hat Vorrang. In der App bleiben gesperrte Funktionen sichtbar und ausgegraut; registrierte Gäste, Demo-Gäste und normal angemeldete Nutzer unterliegen den jeweils gespeicherten Regeln. Die Admin-Gruppen unterscheiden Hauptmenü, Immobilien, Mietverhältnisse, Erfassungsschritte und Ausgabeaktionen. Untergeordnete Regeln bleiben bei Deaktivierung übergeordneter Bereiche unverändert gespeichert. Historische Daten werden durch Zugangsänderungen nicht gelöscht. In der App bleibt eine deaktivierte Funktion auch bei direkter Bedienung gesperrt; abgesicherte serverseitige Aktionen prüfen die Regeln unabhängig von der Oberfläche.

- Cookie-Dialog: erste Aktion „Zustimmen“ in der zentralen grünen Aktionsfarbe mit sichtbarem Fokus beim Öffnen, zweite Aktion „Ablehnen“ neutral. Beide gleich groß und ohne automatische Zustimmung. Mobil (bis 700 px sowie Touch-Querformat bis 1000 px) untereinander über die gesamte Dialogbreite, Desktop nebeneinander. Ablehnen bleibt gleichwertig erreichbar; Einwilligungslogik unverändert.

## Layout-Abnahme und Rechtstexte (30.12.2026, V8.445/446)

- Alle Seiten der Rubrik Rechtliches (Impressum, AGBs, Datenschutz, Haftungsausschluss, Cookie-Hinweis sowie freigeschaltete AVV/Widerrufsseiten) verwenden linksbündige Titel und Abschnittsüberschriften direkt über ihrem Inhalt. Kein versehentlich zentrierter H2-/H3-Standard in rechtlichen Texten.
- Die Box „App speichern“ nutzt die volle Breite der benachbarten Inhaltskarten. Buttons übernehmen zentrale Proportionen und responsive Größen. Rechner-Aktionsleiste „Neu berechnen“, „PDF teilen“ und Download: gemeinsame 50-CSS-px-Höhe, 9-px-Radius, Download quadratisch; keine Änderung von Farben oder Funktionen. Das Download-SVG bleibt während und nach der PDF-Erstellung unverändert im DOM; ein laufender Vorgang kann die Aktion sperren, ersetzt das Symbol aber nicht.
- Admin: Berechtigungsmatrix „Anzeigen / Nur Nutzer“ sowie Layout „Mobil / Desktop / Rest“ mit konsistenten, klar zugeordneten Spalten. Auf Desktop/Tablet kein Umbruch der Spaltentitel; auf Mobil keine Überlappungen oder horizontales Überlaufen. Siehe [Admin-Formularstandards](ADMIN-FORMULARSTANDARDS.md).
- V8.446: Der komplette HTML-Text im Cookie-Dialog stammt ausschließlich aus „Admin → Rechtliches → Cookie-Hinweis“. Die ursprüngliche Budget-Statistik-Erläuterung wird einmalig als editierbarer Bestandteil alter Cookie- und Datenschutz-Texte übernommen. Keine zusätzliche hartcodierte Fassung nach Bearbeitung. Einwilligungs-/Ablehnungs- und Erfassungslogik unverändert. Rechtliche Prüfung bleibt erforderlich.
- Eigennutzung hat fünf sachlich passende Inhaltsboxen. „Szenario – Was wäre wenn?“ gehört ausschließlich zu Fix & Flip; gemeinsamer Dokument-DOM bedeutet nicht doppelte fachliche Funktion. Keine Eigennutzung-Berechtigung, kein Szenario-Ergebnis im Eigennutzung-PDF, keine Überschreibung der Flip-Stresswerte bei Eigennutzung-Reset.

- V8.447 (nach Freeze, separater Nutzerauftrag): In allen Rechtstext-Editoren entfällt die Aktion „Rechtstext-Entwurf in den Editor übernehmen“ einschließlich ihres Überschreibungs-Handlers. Bestehende veröffentlichte Texte bleiben erhalten. HTML wird direkt bearbeitet; die Vorschau ist nicht veröffentlicht. Ausschließlich der normale Speichervorgang („Global speichern“ produktiv, „Lokal speichern“ in der isolierten Testvorschau) übernimmt Änderungen.

- V8.447: Unter „Nutzereinstellungen → Prüfen und Senden“ erhält „Einstellungen“ eine eigene Anzeigen-/Nur-Nutzer-Zeile. Die Zahnradaktion der gesamten Nebenkostenabrechnungs-App nutzt diese Regel; deaktiviert bzw. bei nicht angemeldeten Besuchern gesperrt bleibt das Zahnrad sichtbar und nicht bedienbar. Änderungen wirken sofort, ein geöffnetes Einstellungsfenster wird bei Sperrung geschlossen. Modul/App haben Vorrang, Review-/Sende-/Druck-/Download-Regeln bleiben unabhängig. Bereits gespeicherte Einstellungen bleiben erhalten; die API übernimmt und prüft die neue Regel.

### Kalkulator-PDF-Zugriff
Herunterladen und Teilen werden je Kalkulator separat unter Inhalte und Nutzerzugang gesteuert. Die bisherigen beiden globalen PDF-Regeln werden bei fehlender Einzelregel übernommen; explizite Einzelregeln haben Vorrang. Der allgemeine Kalkulatorzugang bleibt übergeordnet. Die Nebenkostenabrechnung behält ihre eigenständigen Regeln.


## Kalkulator-PDF-Design (30.12.2026, V8.448 – Variante B)

- Für Budget, Eigennutzung, Vermietung, Fix & Flip und Finanzierung ein gemeinsamer A4-Kopf: 10 mm Seitenrand, 12 mm Oberkante, 20 mm Kopfhöhe, zentrale grüne Aktionsfarbe, dezent abgerundete Ecken (1,7 mm). Logo in 36 × 12 mm weißem Feld, zentriert mit Titel/Untertitel; Datum rechts in eigener Spalte mit 4 mm Innenabstand. Kein Überdecken der ersten Inhaltszeile; Titel und Untertitel bei Bedarf umbrechen oder proportional verkleinern.
- Abschnittsüberschriften linksbündig in der zentralen grünen Farbe mit feiner heller Trennlinie (0,25 mm) bis zur rechten Inhaltskante. Keine gefüllten blauen oder grünen Abschnittsbalken; Tabellenwerte weiterhin rechtsbündig. Solche Gestaltung gilt nur für Kalkulator-PDFs, nicht für die Nebenkostenabrechnung.
- Deutsche Silbentrennung nach de-1996 mit lokal gebündelten, fest versionierten Mustern. Umbrüche mit der tatsächlichen PDF-Schrift vermessen; Blocksatz ohne übermäßige Wortabstände. Rechtstext vollständig aus dem Admin-Editor übernehmen, typografisch eine Stufe kleiner (H4-/Untertext-Standard), mit dynamischen Seitenumbrüchen und Abstand zur Kopf- und Fußzeile. Berechnungslogik, Rechtsinhalte, Benutzerzugang und PDF-Dateinamen bleiben unverändert.

- Fließtext-Hinweisboxen in Kalkulator-PDFs: zusätzlicher Vorabstand 3 mm zum normalen Zeilenraster, nach der Box 8 mm bis zur nächsten Textgrundlinie statt 4 mm; Umbruch berücksichtigt die gesamte Box samt Abständen. Zusammenfassungen behalten den bereits großzügigen Nachabstand. Keine Änderung von Schrift, Farben, Tabellenwerten oder Berechnungen.

- V8.470: Alle fünf Kalkulatorberichte verwenden die freigegebene Spaltenansicht: Position links, Wert rechtsbündig an x=172 mm und separate dezente Einheit ab x=176 mm bis höchstens x=200 mm (A4-Schmalrand 10 mm). In Monats-/Jahres-Vergleichstabellen jeweils feste Zahlen- und Einheitenanker; Ergebniskacheln verwenden dieselben Prinzipien innerhalb ihrer eigenen Breite. Einheiten nicht doppeln; z. B. „Kaufpreis pro m²“ mit €, „Nettokaltmiete“ mit €/Mtl., „Regionaler Mietrichtwert“ mit €/m². Einmalige Preise/Kosten ohne Dezimalstellen, monatliche Beträge, €/m², Energiebedarf und Prozentwerte mit zwei Dezimalstellen; PLZ, Baujahr und Dauer bleiben unverändert. Spalten dürfen bei langen Labels/Einheiten und größeren Admin-Schriftgrößen nicht überlappen. Kein Eingriff in Rechenlogik oder Rechtstext.

### Fix-&-Flip-Entscheidungsgrundlage

- Ohne positiven Kaufpreis, Wohnfläche, Projektdauer und eigene positive Verkaufspreis-Annahme sowie bei ungültigen Rechenparametern zeigt die Ergebnisampel ausschließlich einen neutralen Hinweis auf die fehlenden Angaben. Ein automatisch errechneter Kosten-/Zielverkaufspreis oder eine aus einer Benchmark-Kachel übernommene Zahl gilt nicht als eigene Marktannahme. Ergebnis-KPIs und Stress-Gewinne bleiben offen; ein unvollständiger PDF-Bericht weist ausdrücklich auf die fehlende Berechnungsbasis hin.
- Rechner und PDF nutzen dieselben Ziel- und Risiko-Prüfungen. Auch bei rechnerisch erfüllten Zielen keine Kaufempfehlung oder gesicherte Marktprognose. Null Eigenkapital ist ein zulässiges Szenario; eine Eigenkapitalrendite ist dann nicht definiert. Im PDF Verkaufsschwelle zum Nullpunkt, Ziel-Verkaufspreis für Gewinn und Marge und Kaufpreisgrenze für Ziel-Gewinn (vor Steuer) separat ausweisen. Stressbericht nutzt die vorhandenen Prozentsätze einzeln und kombiniert, zusätzlich einen ausdrücklich als Sensitivität gekennzeichneten Monat längere Projektdauer; keine neuen Markt-/Steuerannahmen. Tilgung verringert Restschuld, nicht Projektgewinn, und zählt im Kostenüberblick nicht zum Projektaufwand.

## Rechnerberichte – Entscheidungsnutzen (V8.449)

- Berichte bleiben transparente Modellanalysen, keine automatisierte Marktwertermittlung oder individuelle Kaufempfehlung. Fix & Flip bewertet erst bei vollständiger Basis und eigener Verkaufspreisannahme; Eigennutzung behält die bisherige Marktwert- und Kaufpreisgrenzenlogik; die Finanzierung weist den tatsächlichen Kapitalbedarf aus. Vermietung führt Einnahmen, Kosten, Schuldendienst und Cashflow monatlich und jährlich nachweisbar zusammen. Budget zeigt nachvollziehbare Belastungsbeispiele, Finanzierung vergleicht Sondertilgungen. Rechnerannahmen werden dabei nicht verändert.
- Alle fünf Berichte erhalten eine lokal erzeugte, je Export eindeutige Referenz in der Fußzeile (keine Konto-, Objekt-, Zahlungs- oder Datenbank-ID, keine zusätzliche Speicherung). Deutsche Fachbegriffe werden mit Umlauten geschrieben. PDF-Dateinamen und Preis-/Nutzerfreigaben bleiben unverändert.

### Gemeinsames Standortfeld und Mietpreisorientierung (V8.452, Entwicklung)
- Eigenheim, Fix & Flip und Vermietung verwenden dasselbe Feld „Bundesland / Standort“:
  ein Rahmen, Bundesland-Dropdown mit Grunderwerbsteuersatz links, optionale PLZ
  rechts, eine feine Trennlinie und ein Löschkreuz bei tatsächlicher Eingabe.
  Keine zusätzliche Pflichtangabe; in schmaler Mobilansicht volle Zeilenbreite.
  Die PLZ der Landeshauptstadt erscheint nur als grauer Platzhalter, nicht als
  Eingabe. Budget und Finanzierung erhalten kein PLZ-Feld. Die drei Rechner
  halten ihre Angaben getrennt; die PLZ verändert weder Grunderwerbsteuer noch
  Rechenformeln. Nur Vermietung verwendet derzeit Mietmarktdaten nach PLZ.
- Bei verfügbarer regionaler Angebotsmiete und Wohnfläche wird die monatliche
  Nettokaltmiete automatisch als editierbarer, klar gekennzeichneter Richtwert
  vorbelegt. Kein Übernahme-Button. Das Feld „Nettokaltmiete pro m²“ bleibt
  abgeleitet. Eigene Eingaben (auch bewusst 0/leer) haben dauerhaft Vorrang bis
  zum Rechner-Reset. Vorhandene manuelle Werte werden nicht überschrieben.
  Quelle, Datenstand, tatsächliche Gebietsebene und gegebenenfalls regionale
  Spanne bleiben nachvollziehbar. Vollständige Quellen-/Lizenzangaben sind
  aufklappbar, ohne das Formular im Grundzustand zu überladen. Kein PLZ-genauer
  Preis aus Kreisdaten und kein rechtlicher Mietspiegel.
- Nach Eingabe des Hausgelds wird ein änderbarer Vorschlag von 40 % für den
  nicht umlagefähigen Anteil angezeigt. Manuelle Eingaben haben Vorrang.
- Die Quellen werden als getrennte, geprüfte Datenbestände bereitgestellt;
  keine Übermittlung der Nutzereingaben an externe Anbieter.

### Ergebnis Vermietung (V8.453, Entwicklung)
- Reihenfolge: drei Kacheln „Deine Miete“, „Miete in der Region“ und
  „Erforderliche Break-even-Miete“, anschließend Kaufpreisfaktor und Cashflow,
  darunter Brutto-, Netto- und Eigenkapitalrendite, zuletzt Tilgung über die
  gesamte Breite. Die Break-even-Kachel existiert nur einmal. Mobil ordnen sich
  Kacheln ohne horizontales Scrollen responsiv um.
- Die regionale Miete zeigt Monatsrichtwert, €/m², Gebietsebene, Datenstand und
  zugängliche Quellen-/Lizenzangaben. Der Input zeigt bei automatischer
  Vorbelegung die kurze Quelle direkt unter dem Mietrichtwert; nach manueller
  Eingabe verschwindet sie dort, nicht jedoch im Ergebnis oder Bericht.
- Die Mietvergleichskacheln nutzen vorhandene Kalkulationen und Mietdaten;
  eigene Werte und Break-even bleiben unabhängig von der Marktorientierung.

- 31.12.2026, Vermietung: Soweit belastbare lokale Angebotsmietdaten vorliegen,
  wird die bestehende PLZ automatisch dem passenden Stadtteil/Teilmarkt
  (ggf. gewichtete mehrere Teilmärkte) zugeordnet. „Abgeleiteter Richtwert“
  in den Details, bei mehreren Teilmärkten deren veröffentlichte Werte als
  Spanne, Quelle und Datenstand sichtbar; kein zusätzliches Eingabefeld,
  keine individuelle Lagebewertung und keine Überschreibung manueller Mieten.

- 31.12.2026: Im gemeinsamen Standortfeld der drei Objektrechner erhält die
  Postleitzahl mehr Platz (bis mindestens sechs Ziffernbreiten plus
  Innenabstand und Löschtaste, begrenzt auf 46 % bei schmaler Darstellung).
  Alle fünf Ziffern vollständig lesbar, native Auswahl des Bundeslands und
  bestehender Rahmen/Trenner unverändert; die PLZ bleibt optional.

### Rechnerfelder – Einheiten und Nachkommastellen (31.12.2026)
- Alle fünf Rechner: normale und berechnete Formularwerte verwenden dieselbe
  Höhe (50 CSS-Pixel vor Desktop-Zoom) und den Admin-Token
  `--nic-control-radius`. Ergebnis-KPI-Kacheln behalten ihren eigenen Radius.
- Numerische Maßeinheiten (€, %, m², €/m², kWh/(m²·a), Jahr, Mon.) stehen
  rechts im Feld, nicht nochmals im Label oder am berechneten Zahlenwert.
  Beschriftung beschreibt den Zweck (z. B. „Quadratmeterpreis“,
  „Nettokaltmietpreis“); bei Baujahr ist die Zahl ganzzahlig.
- Geld-, Flächen-, Energie- und Prozentwerte zeigen im nicht fokussierten
  Feld zwei deutsche Nachkommastellen; der editierbare Originalwert bleibt
  beim Fokus erhalten. Kein Rundungsverlust der Berechnungs- oder Speicherwerte,
  keine Änderung an PDF-Kennzahlen, Pflichtfeldern, Vorschlägen oder Quellen.
  PLZ, Baujahre, ganze Anzahlen und Laufzeitmonate bleiben ganzzahlig.
  Bestehende Slider bleiben Slider; ihre angezeigten Werte folgen der
  bisherigen Einheitenanzeige.
- Abnahme einschließlich geöffneter Zusatzbereiche, aller fünf Rechner,
  320/390/768/1440 px, sichtbarer Einheitenposition, Radien, Feldhöhe,
  Leerwerten, Dezimaldarstellung und unveränderten Rohwerten.
- Die vier Objektfelder Wohnfläche, Quadratmeterpreis, Baujahr und Grundstück
  richten ihre Steuerungen in Eigennutzung, Vermietung und Fix & Flip auch
  bei veränderten Beschriftungen über ihre festen Feld-IDs bündig aus.
- Objekt-Quadratmeterpreis, monatliche Nettokaltmiete und Nettokaltmietpreis
  sind rechtsbündig und haben eine gemeinsame reservierte Einheitenspalte.
  Die monatliche Nettokaltmiete trägt „€/Mtl.“ im Feld; die Beschriftung
  heißt nur „Nettokaltmiete“. Dezimalformat bleibt auch bei automatisch
  vorgeschlagener Miete erhalten; keine Änderung des Rohwerts.

### Mobile Zahlenausrichtung / Genauigkeit (31.12.2026, ersetzt pauschale Dezimalvorgabe)
- In allen fünf Rechnern sind numerische Eingabefelder und berechnete Formularwerte im mobilen Hochformat bis 700 px sowie Querformat bis 1024 px/600 px Höhe rechtsbündig. Textfelder, Ergebnis-KPI-Kacheln und textbasierte Dropdowns behalten ihre Ausrichtung. Tablet und Desktop bleiben sonst unverändert.
- Der Abstand zwischen rechtsbündiger Zahl und der rechts stehenden Maßeinheit beträgt ca. 5 CSS-Pixel, bemessen an ihrer tatsächlichen Breite, keine fixe Leerzone.
- Einmalige Kauf-, Verkaufs-, Anschaffungs-, Sanierungs-, Darlehens- und Eigenkapitalbeträge: ganze Euro (nur Darstellung). Laufende Eurobeträge einschließlich Nettokaltmiete, Prozentwerte, Flächen, Quadratmeterpreise und Energiekennzahlen: zwei Nachkommastellen. Jahre, Laufzeitmonate, Anzahlen und PLZ: ganzzahlig; PLZ fünf Zeichen inkl. führender Nullen, rechtsbündig mit vollständig sichtbaren Ziffern. Prozentsätze für Makler und Notar bleiben präzise; Eurokosten dagegen ganze Euro.
- Der Fokus zeigt weiterhin den ungerundeten Eingabewert; Berechnungen und Speicherung unverändert.

- Vermietungs-Cashflow: Hauptwert „Cashflow“ (Monatswert ohne kalkulatorischen Mietausfallabschlag); reguläre Vermietung und vollständiger Ausfall im PDF-Bericht. Die Kachel-Infos wurden in V8.462 an dieselben tatsächlichen ABC-Verknüpfungen wie die unterstrichenen Titel gebunden. Keine zusätzlichen Ergebniskacheln. Bei 100 % Ausfall ist keine Break-even-Miete erreichbar.

### Kachel-Hilfe aus dem Immobilien ABC (31.12.2026)
- In allen fünf Rechnern erhält ausschließlich eine Ergebniskachel mit tatsächlich verknüpftem ABC-Titel rechts oben ein kleines i (einheitliches 18-px-Info-Symbol). Der unterstrichene Titel bleibt erhalten. Beide Schaltflächen öffnen dieselbe aktuelle ABC-Erklärung im gemeinsamen Kontextdialog, einschließlich derselben vorhandenen rechnerspezifischen Formelinformation. Keine doppelte Erklärung, keine zweite unabhängige Datenquelle und kein Symbol ohne verknüpften Begriff. Entfernte ABC-Begriffe entfernen auch die entsprechende Verknüpfung.
- Die Kachel „Cashflow“ nutzt den eigentlichen ABC-Begriff „Cashflow“; regionaler Mietwert und Break-even bevorzugen die jeweils passenden ABC-Begriffe, andernfalls die bestehenden fachlichen Begriffe Nettokaltmiete bzw. Cashflow mit ihren rechnerspezifischen Formelhinweisen.

- Seit V8.463 gilt die klassische Hauptkennzahl; ab V8.464 heißt die Kachel „Cashflow“ (Untertext genau „bei Vermietung“) = klassische laufende Vermietung ohne Ausfallabschlag; dieselbe Basis für Ampel und Formel-Info. Zwei Fälle im PDF: reguläre Vermietung und vollständiger Einnahmeausfall. Risikoangepasste Renditen/Break-even stehen ausdrücklich entsprechend gekennzeichnet.

- V8.464: Die Bewertungen in den beiden Ampelkacheln Kaufpreisfaktor und Cashflow stehen im mobilen Hochformat bis 700 px und Querformat bis 1024 px/600 px Höhe jeweils linksbündig in einer eigenen Zeile unter der Zahl, danach folgt die Erklärung. Größere Ansichten behalten die bisherige Anordnung. ABC-Info-Symbol, Bewertung, Formel und PDF unverändert.

- V8.465: Nettokaltmiete und Nettokaltmietpreis stehen einmalig als erste Feldgruppe in „Laufende Vermietung“, nicht in „Deine Mietwohnung“. Mobil untereinander (Miete zuerst), Tablet/Desktop nebeneinander. Der Bereich ist initial geöffnet, damit die wesentliche Mietangabe unmittelbar erreichbar bleibt; Standort, Mietrichtwert, manuelle Eingabe, Formeln und Bericht unverändert.

- V8.466: Eigennutzung und Vermietung erfassen die gemeinsamen Objektdaten in derselben Reihenfolge: Kaufpreis, Wohnfläche/Quadratmeterpreis, Baujahr/Grundstück, Energieeffizienzklasse/Energiebedarf, Modernisierung, Standort. Die Vermietung übernimmt den editierbaren Energieorientierungswert aus derselben Klassentabelle, aber mit eigenständigen Feld-IDs und lokaler Speicherung. Modernisierung und Standort jeweils volle Zeile in allen Größen, keine zusätzliche laufende Kostenposition; laufende Mietkosten nur im dafür vorgesehenen zweiten Abschnitt. Energieangaben im Vermietungs-PDF, ohne Einfluss auf Rendite, Mietrichtwert oder Cashflow.

- V8.467: „Laufende Vermietung“ zeigt standardmäßig vier Felder (Nettokaltmiete, berechneter Mietpreis je m², Hausgeld gesamt, nicht umlagefähige Kosten). 40-%-Vorschlag für Hausgeldanteil inkl. WEG-Rücklage/Verwaltung bleibt editierbar. Weitere tatsächliche Kosten über das Plus in einem einzigen optionalen Betrag; bei Zusatzkosten wird die Gesamtsumme angezeigt. Kein automatischer Instandhaltungsabfluss; frühere manuell eingegebene Zusatzkosten werden einmalig zusammengeführt, alte automatische Rücklagenvorschläge nicht übernommen. Feste 3 % Mietausfall für risikoangepasste Renditen und Break-even, im Bericht ausgewiesen; klassische Cashflow-Anzeige ohne Risikobetrag. Zwei Cashflow-Fälle, zusätzlich reiner Liquiditätsbedarf für 1/3/6 Monate Leerstand und Instandhaltungsvorsorge als separate Orientierung im Bericht.

- V8.468: Ampelplaketten Kaufpreisfaktor und Cashflow einheitlich breit, hoch, abgerundet, mit mittig ausgerichtetem Text und dezenter Kontur in der jeweiligen Ampelfarbe. Mobil mittig in eigener Zeile unter der Zahl (ersetzt die linksbündige V8.464-Plakettenregel), Desktop/Tablet weiterhin neben dem Wert, sofern Platz. Kaufpreisfaktor „Sehr gut“, „Solide“, „Mäßig“, „Teuer“; Cashflow „Sehr gut“, „Positiv“, „Angespannt“, „Kritisch“. Grenzwerte und Ampelfarben unverändert.

- V8.471: Break-even-Miete besitzt einen eigenständigen, im Admin editierbaren ABC-Eintrag, ohne Cashflow-Ersatzlink. Bestehende eigene Kataloge erhalten ausschließlich den neuen Begriff, bis der Katalog erstmals in der neuen Version gespeichert wird; spätere ausdrücklich gespeicherte Löschungen bleiben wirksam. Die klassische Cashflow-Ampel verwendet „Sehr gut“ (mindestens +10 % der Nettokaltmiete), „Positiv“ (0 bis unter +10 %), „Knapp“ (Minus höchstens 50 € und 5 %, hellgelb), „Zuschuss“ (übrige negative Werte) und „Kritisch“ (Minus über 150 € und über 15 %). Beträge, Risikoberechnungen, Kachelgeometrie und Kaufpreisfaktor bleiben unverändert.

- V8.472: In der Wirtschaftsstatistik der Nebenkostenabrechnung heißt die Kachel (einschließlich Kachelauswahl) ausschließlich „Cashflow“. Die ausführlichen Detailzeilen und Erklärungen behalten „Cashflow bei Vermietung“. Beträge, Teilbetragshinweis, Infodialog-Formel, Filter und Gestaltung bleiben unverändert.

- Folgejahr bei „Prüfen + Senden“: Nur die gespeicherte Gesamt-Abrechnung des Vermieters mit Bearbeitungsdaten kann als Vorlage dienen, auch wenn das unmittelbar folgende Jahr bereits abgerechnet ist; ein bereits abgerechnetes Zieljahr ist nicht übernehmbar. Links unmittelbar vor dem Stift steht ein dezentes dunkelgrünes Kalender-Pfeil-Symbol, ohne Rahmen und Hintergrund, mit derselben 24 × 24 px SVG-Größe und optischen Größe wie die anderen Aktionssymbole (auch mobil in derselben Aktionszeile; keine zweite Navigation, übrige Symbole bleiben erhalten). Der programmatisch fokussierte Dialogtitel erhält keinen sichtbaren Fokusrahmen; der Tastaturfokus auf interaktiven Bedienelementen bleibt sichtbar. Verständliche zugängliche Beschriftung „Ins Zieljahr übernehmen“. Kompakter Bestätigungsdialog „Abrechnung ins Zieljahr übernehmen“ mit unveränderter blauer Vorlagenkachel und grüner Zieljahr-Kachel: nächstes Jahr vorausgewählt, direkte vierstellige numerische Eingabe mit dezentem Unterstrich und zwei rahmenlosen Pfeilen, keine Dropdown-Liste. Erlaubt sind spätere Jahre bis einschließlich nächstes Kalenderjahr. Der Bestätigungstext passt sich der Auswahl an. Bereits abgerechnete Jahre sperren die Übernahme; bestehende Entwürfe können geöffnet, nicht ersetzt werden. Kostenpositionen, Beträge, Schlüssel, Anteile und Vorauszahlungen werden als bearbeitbare Vorjahreswerte übernommen, Datum um den gewählten Jahresabstand weitergesetzt, aktuelle Stammdaten und Mietverhältnisse bleiben verknüpft. Datiertes Belegmaterial, OCR-Nachweis, Mieterverteilung und Versandstatus werden nicht kopiert. Einträge getrennt pro Objekt, Einheit und Jahr im bisherigen nutzerbezogenen Abrechnungsspeicher; echte Entwürfe im Archivfilter sichtbar, nicht als PDF oder abgeschlossene Abrechnung gewertet. Bereits vorhandene Entwürfe werden geöffnet, nie überschrieben. Bei einer anderen noch nicht abgeschlossenen Erfassung den Zieljahresentwurf zuerst separat speichern und eine bewusste Auswahl anbieten (kein blockierender gelber Hinweis): im mobilen Hochformat ein Bottom-Sheet mit Titel „Welche Erfassung möchtest du öffnen?“, bisheriger Erfassung (soweit bekannt), blauem Zielentwurf, „Bisherige Erfassung fortsetzen“, „Verwerfen & Entwurf öffnen“ und „Abbrechen“ bzw. Schließkreuz. Desktop mit zentriertem Dialog, Mobil-Querformat ebenfalls als Bottom-Sheet. Nur auf ausdrückliche Bestätigung den bisherigen normalen Erfassungsstand revisionsgesichert zurücksetzen, eine abgebrochene Archivkorrektur auf den bisherigen PDF-Stand zurückführen; bei Speicherfehler den alten Erfassungsstand und alle gespeicherten Entwürfe bewahren. Nach erfolgreicher Bestätigung direkt in den Zielentwurf wechseln. Andere gespeicherte Entwürfe, Stammdaten und archivierte Abrechnungen werden nicht gelöscht; bereits aktive gespeicherte Zieljahresentwürfe können wie bisher ohne Verwerfen gewechselt werden. Gast/Demo lokal, registrierte Nutzer revisionsgesichert, vollständige Kontosicherungen enthalten die Entwürfe; Löschregister schützt vor Wiederbelebung. Bestehende Abrechnung samt PDF und Versandstatus bleibt unverändert. Kein automatischer Versand.
- „Prüfen + Senden“ startet mit „Alle Objekte“, „Alle Jahre“ und „Alle Status“. Der Nutzer kann die Filter weiterhin individuell setzen; bei der Neuerstellung darf das zugehörige Jahr weiterhin gezielt angezeigt werden. Die Statistikberechnung bleibt von diesen Archivfiltern getrennt.
