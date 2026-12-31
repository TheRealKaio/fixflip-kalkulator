# STRATO: vollständige Releases und geprüfter Rückweg

Der Workflow `STRATO automatisch veroeffentlichen` verwendet
`scripts/strato_release_publish.py`. Layout und Inhalte werden vollständig unter
`.nic-releases/<commit>-<run>-<attempt>/` bereitgestellt und per SHA256 geprüft.
Bestehende öffentliche HTML-, JS-, CSS- und JSON-Dateien werden nicht ersetzt.
API, Datenbank, private Konfiguration und DNS werden nicht geändert.

## Versionsnummer vor der finalen Vorschau reservieren

Die einzige Release-Versionsquelle ist `source/release-version.txt`. Bei
einer **beabsichtigten neuen Live-Auslieferung** zuerst den aktuellen
`main`-Stand abrufen. Auf dem Vorschau-Zweig bei Bedarf die nächste
laufende Nummer reservieren oder die bereits höhere Entwicklungsnummer
beibehalten:

```bash
git fetch origin main
MAIN_BASE="$(git rev-parse refs/remotes/origin/main)"
python scripts/release_version.py prepare --main-base "$MAIN_BASE"
```

Der Befehl überprüft den vollständigen SHA gegen den angegebenen
(main-)Ref (Standard `refs/remotes/origin/main`, optional
`--main-ref refs/remotes/NAME/main`) und ändert ausschließlich die
Versionsdatei des Kandidaten, **keinen Commit, keinen Branch, keinen Upload**.
Der Kandidat darf die aktuelle main-Version oder eine numerisch höhere
Version enthalten. Bei einer erneuten Vorbereitung, Korrektur oder einem
weiteren Testlauf bleibt eine bereits höhere Nummer unverändert.
Ausdrücklich freigegeben am 31.12.2026: Bei Sammelupdates dürfen
Entwicklungsnummern übersprungen werden (z. B. V8.449 → V8.470).
Veraltete Nummern und ein inzwischen abweichender main-Ref blockieren die
Vorbereitung. Bei V8.999 folgt V9.000; es wird kein Dezimalbruch gerechnet.

Anschließend die Versionsdatei zusammen mit dem beabsichtigten Quellstand
auf `develop` committen und den vollständigen Testlauf durchführen. Erst
nach Freigabe den identischen Quellbaum nach `main` übernehmen. Keine
automatische Erhöhung bei gewöhnlichen Develop-Pushes, Testläufen,
Korrekturen vor der endgültigen Freigabe oder Workflow-Retry.

Der vorhandene STRATO-Workflow prüft vor der Auslieferung die Versionsdatei
des exakten main-Commits gegen dessen ersten Eltern-Commit auf main: eine
strikt höhere Nummer ist erforderlich. Gleiche oder niedrigere Versionen
für neue Commits werden abgelehnt; Überspringen von Entwicklungsnummern
ist zulässig. Ein erneuter Lauf mit derselben SHA liefert dieselbe Nummer.
Nur bei der erstmaligen Einführung der kanonischen Datei ohne vorherigen Marker ist kein Vorgängerwert verfügbar. Fehlende
oder unvollständige Historie blockiert diesen Ausnahmefall. Der
Versionscheck ersetzt weder die Freigabe der Vorschau noch den
Quellbaumvergleich und verändert kein Artefakt. Vor Paketierung und nach
Entpackung wird zudem die Übereinstimmung von HTML, Admin-Anzeige,
PDF-Standardeinstellungen und Service-Worker-Version geprüft.

Ein Rollback aktiviert den vorhandenen unveränderlichen früheren Release
inklusive dessen eigener Versionsnummer. Dieser Vorgang reserviert keine
neue Nummer und ändert keine Versionsdatei. Die nächste neue Freigabe zählt
vom letzten in main reservierten Stand weiter; dadurch wird eine alte
Cache- oder Release-Nummer nicht für anderen Inhalt wiederverwendet.

## Vorprüfung und Aktivierung

- Nach der Prüfung der Vorschau-ID und vor dem Paketabruf prüft derselbe GitHub-Runner
  die öffentlichen Seiten und die API per HTTPS (443) sowie den SFTP-Zugriff (22)
  getrennt. SFTP prüft den hinterlegten Server-Fingerabdruck, die Anmeldung und
  liest ausschließlich Metadaten des freigegebenen Ziels. Schlägt eine Prüfung
  fehl, folgen weder Paketabruf noch Upload noch Umschaltung. Die Prüfschritte unmittelbar
  vor und nach der Aktivierung bleiben erhalten: Ein erfolgreicher Vorabtest ist
  keine Garantie für die spätere Verbindung.
- Nur ein erfolgreicher `pages.yml`-Lauf auf `develop` mit identischem Git-Quellbaum
  ist zulässig. Der Vorschau-Workflow prüft auch Apache und die PHP-Regeln und
  archiviert das originale Produktions-Frontend vor den Anpassungen für GitHub Pages.
  Live lädt dieses Paket aus genau diesem Lauf und Versuch. ZIP-Prüfsumme,
  Herkunft, vollständige Dateiliste und die Prüfsumme jeder einzelnen Datei
  müssen stimmen. Fehlt das Paket oder ist es abgelaufen, eine neue Vorschau ausführen.
- Wenn STRATO serverseitiges Kopieren per SFTP unterstützt, übernimmt der Publisher
  identische Dateien aus dem bisher aktiven, bekannten Release in den neuen Ordner.
  Bei fehlender Unterstützung werden alle Dateien hochgeladen. Die Dateiliste
  und alle Dateiinhalte werden auch bei Kopien vor der Aktivierung geprüft.
- Öffentliche Startseite und alle fünf Rechner müssen bereits funktionieren.
- Das bisherige Release sowie seine Auslieferungsregeln werden geprüft.
- Ein unveränderlicher PHP-Router je Release liefert ausschließlich Dateien
  aus dessen Manifest aus. HTML durchläuft immer die serverseitige Filterung.
- Ein zufälliger Vorschau-Schlüssel schützt den noch nicht aktivierten Router.
  Die Vorschau ist ohne diesen Schlüssel nicht erreichbar und nicht indexierbar.
- Vor dem Wechsel werden alle HTML-Seiten sowie JS, CSS und JSON über die
  geschützte Vorschau abgerufen. Währenddessen bleibt der bisherige Stand aktiv.
- Ein einzelner atomarer Austausch der Root-`.htaccess` aktiviert das vollständige
  Release. Die Regeln, einschließlich Sicherungsverweis, bestimmen den aktiven Stand.
- Danach werden öffentliche Seiten, Filterung, Quelldatei-Identität, Assets,
  HTTPS, API, Weiterleitungen und Zugriffsschutz geprüft.

Die serverseitige Filterung darf HTML verändern. Darum wird ihr Ergebnis nicht
bytegenau mit dem ungefilterten HTML verglichen: `X-NIC-Release` und
`X-NIC-Source-SHA256` bestätigen die tatsächlich ausgewählte und serverseitig
geprüfte Quelldatei; `X-NIC-Filtered: 1` bestätigt die erfolgreiche Filterung.
Statische Dateien werden zusätzlich anhand der ausgelieferten Bytes geprüft.
Überlebende Inline-JavaScript- und CSS-Blöcke werden in Vorschau und Live-Antwort
exakt mit dem getesteten Build verglichen. Der HTML-Serializer darf darin weder
Unicode in HTML-Zeichencodes umwandeln noch absichtlich geschriebene Zeichencodes
dekodieren. Deaktivierte Blöcke dürfen vollständig entfallen.
Deaktivierte Inhalte dürfen dabei nicht als ungeschütztes Quell-HTML abrufbar sein.

## Rücknahme

Bei einer fehlgeschlagenen Vorschau oder Live-Prüfung stellt der Publisher die
exakt gesicherten vorherigen Root-Regeln atomar wieder her. Danach prüft er
erneut die öffentlichen Seiten und die API. Ohne diese erfolgreiche Prüfung
darf keine erfolgreiche Wiederherstellung gemeldet werden.

Für eine spätere manuelle Rücknahme den Workflow auf `main` mit `action=rollback`
starten. Alternativ ist ein ausdrücklich autorisierter Commit mit dem Präfix
`Rollback STRATO atomic release` möglich. Der Rückweg liegt unter
`.nic-releases/.backups/<run>-<attempt>.htaccess`. Releases und Sicherungen nicht
automatisch löschen. Die ursprünglichen öffentlichen Dateien bleiben auch beim
ersten Wechsel erhalten, damit der Rückweg zum vorherigen Betrieb funktioniert.

Alte Dateien mit Inhalts-Hash bleiben für bereits geöffnete Seiten verfügbar.
Frühere Router dürfen dafür nur ihre referenzierten JS-/CSS-Dateien ausliefern;
frühere HTML-Seiten werden dadurch nicht öffentlich freigegeben.
Die Root-Regeln können mit der Anzahl bisheriger Assets wachsen. Der atomare
Publisher liest Root-Regeln und Rückwege bis zu 2 MB; die neue Vorschau und
Aktivierungsregeln werden vor dem Austausch ebenfalls auf diese Grenze geprüft.
Bei Überschreitung stoppt der Vorgang, ohne die bisherigen Regeln auszutauschen.
Die Dateityp-, Inhalts-, Prüfsummen- und Rückwegprüfungen bleiben unverändert.

## Nachweise und offene Überwachung

Erfolg erst nach bestandenen öffentlichen Prüfungen melden. Workflow-Protokoll,
Commit und Release-ID nennen. Die lokale Testsuite prüft Fehler während Vorschau
und Aktivierung sowie die Rücknahme ohne Überschreiben öffentlicher Seiten.
CI prüft Apache-Regeln einschließlich STRATO-Unterverzeichniszuordnung und führt
echtes PHP mit DOM-Filterung gegen feste Testeinstellungen aus.

Eine unabhängige externe Überwachung im Minutenintervall ist noch nicht
eingerichtet. Die Prüfungen während einer Veröffentlichung ersetzen sie nicht.

## Wiederanlauf nach unterbrochener Vorschau

- SSH-Keepalive und regelmäßige lesende SFTP-Zugriffe erhalten die Verbindung auch während langer öffentlicher HTTP-Prüfungen. Schreiboperationen werden bei Verbindungsfehlern nicht blind wiederholt.
- Nach einem Abbruch vor der Aktivierung darf eine additive Vorschau-Regel nur anhand der unveränderten Sicherung genau dieses früheren Vorgangs entfernt werden. Die Sicherung muss als bekannter Release verifiziert sein; weitere Änderungen an den Regeln verhindern die automatische Wiederherstellung.
- Vor und nach dieser Wiederherstellung wird der aktive öffentliche Release geprüft. Erst danach beginnt der nächste normale Release-Upload.
- Am 17.11.2026 scheiterte Lauf `44045508547` vor der Aktivierung an einer getrennten SFTP-Verbindung. Der bisherige Release `b5d33d70d7d3951fa9fd9016f8fdd7ad478cb407-44033904079-1` blieb öffentlich mit HTTP 200 erreichbar. Der Folge-Release enthält zusätzlich die korrigierte Zurückfunktion.

## Bereinigung alter Workflow-Aktivierungen (30.12.2026)

Der gezielte Nutzerimport-Workflow ist nur noch manuell und lesend; keine Aktivierung durch Push oder alte Commit-Nachrichten. Die vollständige Backend-Aktualisierung ist der reguläre schreibende Backend-Pfad und verlangt eine bestätigte Datenbanksicherung sowie den erfolgreichen Vorschau-Lauf mit identischem Quellbaum. Im Frontend-Workflow werden Veröffentlichung und Rollback ausschließlich durch das explizite Eingabefeld `action` bestimmt, nicht durch Commit-Text. Die exakte Vorschau-Prüfung bei `publish`, die atomare Aktivierung, die Prüfung der aktuellen Main-Revision und der Rückweg bleiben verbindlich. Siehe [Workflow-Inventur](WORKFLOW-INVENTUR.md).
