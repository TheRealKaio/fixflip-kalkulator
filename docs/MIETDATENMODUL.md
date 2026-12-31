# Eigenständiges Mietdatenmodul – lokaler Test-Pilot

Status: V8.450 auf Develop geprüft, noch nicht live. V8.451 vereinheitlicht das Standortfeld in den drei Objektrechnern. V8.449 ist unverändert
produktiv. Das eigenständige Modul liefert ausschließlich klar gekennzeichnete
Mietvorschläge; ab V8.452 werden sie als klar gekennzeichnete, editierbare Vorbelegung in der Berechnung berücksichtigt. Eigene Nutzerwerte bleiben vorrangig. Der Hausgeldvorschlag ist änderbar. Es werden ausschließlich
öffentliche, bereits aggregierte Daten verarbeitet, keine Inserate, Adressen
oder personenbezogenen Daten. Die Datenquellen stehen getrennt von Nutzerdaten
und Administrations-Backups; kein DB-Schema, keine zusätzliche Datenerhebung,
keine externen Anfragen je Nutzer.

## Schnittstelle und Datenvertrag (Schema 1)

`assets/rent-data.js` ist ein einziges, I/O-freies Modul für Classic Script
(`window.NICRentData`) und Node CommonJS. Keine externen Abhängigkeiten,
Netzwerkzugriffe, lokalen Nutzer-Speicher oder Telemetrie.

```js
const lookup = NICRentData.createLookup(snapshot, approvedSources, {
  asOf: '2026-12-30' // optionale, ISO-Kalenderdatum; für Tests fest
});
const quote = lookup.getQuote({
  metric: 'asking',
  state: 'DE-SH',
  plz: '25421',
  // optional: municipality: '01056039', kreis: '01056',
  // area: 75, constructionYear: 1995, stock: 'existing_stock'
});
```

Zwingend `metric` (`asking` Angebotsmiete, `contract` Vertragsmiete,
`existing` Bestandsmiete; keine Vermischung) und mindestens eine
Gebietsangabe. Bundesländer ISO 3166-2 DE, Kreisschlüssel fünfstellig,
Gemeinde-AGS achtstellig, Postleitzahl fünfstellige **Zeichenfolge**.
Wohnfläche und Baujahr sind nur Filter auf publizierte Segmente. Fehlende
Werte bedeuten keine Annahme. Fläche/Baujahr werden niemals zur Erhöhung
oder Senkung eines allgemeinen Wertes verwendet.

Erfolg: `status:'ok'`, `value` in EUR/m² monatlich nettokalt,
`metric`, `unit`, `statistic` (`median`, `mean`,
`median_of_district_means`, `housing_stock_weighted_district_means`),
`quantiles` (nur explizit veröffentlichte p25/p75, sonst leeres Objekt),
`sampleCount` (null bei nicht veröffentlicht), `geography:{level,id,name}`
(level plz/municipality/kreis/state), `scope:{propertyType,stock,area,constructionYear}`,
`period:{start,end}`, `publishedOn`, `ageDays`, `stale`, `fallback`,
`fallbackReason`, `accuracy` und `provenance`. Letztere enthält
Snapshot-/Datensatz-ID, Datenquellenname/-URL, konkrete Quellreferenz,
Lizenz/-URL und getrennte amtliche Geografie-, PLZ- und ggf.
Gewichtsquellen. `accuracy` enthält keine numerisch erfundene
Genauigkeitsangabe: tatsächliche Gebietsauflösung, bekannte Stichprobengröße,
Segmenttreffer, Quellenmethode, geografische und PLZ-Datenalter.
Bei PLZ-Mapping ist das echte Alter der Straßenquelle maßgeblich; nicht das
jüngere Datum des Abgleichs mit amtlichen Gemeindeschlüsseln.

`regionalExtent` ist **null** außer bei Landesindikatoren aus publizierten
Kreismittelwerten. Dann `{min,max,basis:'district_mean',districtsUsed,
districtsExpected,partitionAsOf,weightPeriod,weightTotal}`. Die Spanne ist
ausschließlich Minimum/Maximum der Kreismittel, niemals Streuung,
Marktspanne oder Quartile einzelner Wohnungen. `weightTotal` ist die Summe
der veröffentlichten Mietwohnungsbestände 2022, keine Anzahl von
Mietangeboten. Gewichtete Landesindikatoren sind keine Inseratsmittel.

`status:'no_data'` ist kein Nullwert; Gründe:
`geography_not_mapped`, `geography_outdated`, `state_not_loaded`,
`postal_geography_ambiguous`, `no_comparable_aggregate`.
`status:'invalid_query'` bei widersprüchlichen/ungültigen Eingaben.
Nie einen Ersatzwert erfinden. Wenn eine nicht auflösbare PLZ UND ein
unabhängig explizit gewähltes Bundesland angegeben sind, kann das Land
benutzt werden; Grund `postal_geography_not_mapped`. Unbekannte PLZ allein
liefert keinen Wert.

### Normalisiertes Snapshot-Objekt

Strikte, versionierte Validierung in `validateSnapshot`, alle Objekte
weisen unbekannte Felder zurück. Eingabedateien stammen aus vorab geprüften
Aggregatextrakten, nicht aus per-user Eingaben.

- Snapshot: `schemaVersion:1,id,createdOn,synthetic,coverageStates,
  geography,records`; optional `districtPartitions`.
- Geografie: `sourceId,asOf,completeKreisStates,states,kreise,
  municipalities,postalCodes`; optional `postalSourceId,postalAsOf`.
  Staaten `{id,name}`, Kreise `{id,state,name}`, Gemeinden
  `{id,kreis,state,name}`, PLZ `{id,municipalities:[AGS,...]}`.
  Vollständige PLZ-Kandidaten einschließlich länderübergreifender Zuordnung;
  ungesicherte Zuordnungen nicht teilweise verwerfen und dann als eindeutig
  erscheinen lassen.
- Historische Kreispartitionen: `[{id,asOf,sourceId,states:[{state,kreise:[id,...]}]}]`.
  Nur explizit dokumentierte historische Gebietsstände, nicht der aktuelle
  Gemeinde-/Kreisstand. Geänderte Kreisgrenzen werden als
  `geography.currentComparable:false` markiert und niemals für lokale
  Angebote verwendet; sie bleiben nur nachweisbare Eingaben der historischen,
  vollständigen Landesaggregation.
- Datensatz: `{id,sourceId,dataset,sourceReference,geography:{level,id},
  metric,unit,statistic,value,quantiles,sampleCount,period:{start,end},
  publishedOn,scope:{propertyType:'apartment',stock:'all'|'existing_stock'|'new_build',
  area:null|{min,max},constructionYear:null|{min,max}},method}`.
  Intervalle [min,max), eine Grenze darf null sein. Keine künstliche Segment-
  Berechnung. Optional `regional:{basis:'district_mean',districtsUsed,
  districtsExpected,min,max,recordIds,partitionId?,weightSourceId?,
  weightPeriod?,weights?:[{recordId,count}]}`. Der Validator prüft die
  gesamte Mitgliederliste, gleichartige Quellen/Metric/Perioden/Segmente,
  Vollständigkeit, das Ergebnis und die publizierte Spanne rechnerisch.
- Quellenrichtlinie: separate vertrauenswürdige Datei
  `{schemaVersion:1,sources:[{id,role:'rent'|'geography'|'weights',name,url,
  license,licenseUrl,approvalReference,priority,freshDays,maxAgeDays,minSample,
  allowUnknownSample,synthetic,publicDistribution,allowDerivedRegional}]}`.
  Ohne geprüfte Quellenfreigabe kein Import. Standardrichtlinie
  `scripts/rent-data/approved-sources.json` ist leer. Pilot-Richtlinie
  gesondert, mit konkreter Lizenzgrundlage. `freshDays/maxAgeDays` sind
  konservative Betriebsgrenzen, nicht statistische Vertrauensintervalle.
  Synthetische Fixtures werden nur im expliziten isolierten Testmodus
  akzeptiert, niemals von den normalen CLI-Befehlen.

Auswahl: räumlich PLZ → Gemeinde → Kreis → Land, immer zunächst aktuelle
vergleichbare Daten. Erst ohne aktuelle Quelle wird ein als alt markierter
Wert bis zur genehmigten Maximaldauer verwendet, sonst kein Wert. Mehrdeutige
PLZ können den gemeinsamen Kreis/Land verwenden, nie eine willkürlich
ausgewählte Gemeinde. Widerspruch einer bekannten PLZ mit expliziter
Geografie führt zu keinem Ergebnis. Innerhalb derselben Ebene zuerst direkt
veröffentlichte vor abgeleiteten Landeswerten, gewichtete vor ungewichteten
Landesindikatoren, dann passendere veröffentlichte Segmente,
genehmigte Quellenpriorität, jüngere Periode/Publikation, höhere bekannte
Stichprobe, stabile ID. Keine Mischung mehrerer Quellen bzw. Kennzahlen.

## Lokalen Pilot reproduzieren (nicht veröffentlichen)

1. Nur die genehmigten Veröffentlichungen beziehen und Originaldatei-Hash,
   Quellenstand, Lizenz, tatsächliche Einheit, Kennzahl und Datumsbezug prüfen.
   Der Deutschlandatlas HA26 umfasst 400 Kreise mit Gebietsstand KRS1224,
   Angebotsmieten bei Wiedervermietung im Bestand 2025, Veröffentlichung
   08.10.2026. Keine Stichprobenzahlen oder Wohnungsquartile.
   Quelle: Deutschlandatlas – BBSR-Wohnungsmarktbeobachtung; IDN ImmoDaten GmbH.
   [Indikatoren/Lizenz](https://deutschlandatlas.bund.de/fileadmin/Downloaddateien/Open_Data/Indikatoren_Deutschlandatlas_allgemein.pdf).
   Die gesonderte Zensus-2022-Regionaltabelle enthält Mietwohnungsbestände
   zum 15.05.2022 (NUTZUNG__02) als Gewichte.
2. Geografische Quelldaten separat prüfen: amtliche Destatis-Gemeinden und
   Kreise, separater ODbL-PLZ-AGS-Abgleich. ODbL-Quellhinweise, Lizenz,
   Datenangebot und Download der adaptierten PLZ-Daten vollständig erhalten.
   Keine Weitergabe unter einer fremden Lizenz. Lokaler Pilot mit 401
   aktuellen Kreisen; Hanau 06415 ist aus Main-Kinzig 06435 ausgegliedert.
   Beide aktuellen Kreise erhalten keinen historischen lokalen Wert; der
   Landesindikator Hessen enthält alle 26 historischen Kreise (KRS1224).
3. `python scripts/rent-data/build-pilot.py --rents VERIFIED_MIETEN.csv
   --weights VERIFIED_ZENSUS.csv --geography VERIFIED_GEO.json
   --postal VERIFIED_POSTAL.json --geography-policy VERIFIED_GEO_POLICY.json
   --rent-policy scripts/rent-data/pilot-approved-rent-sources.json
   --out tmp/rent-pilot/candidate.json --policy-out tmp/rent-pilot/policy.json`
   verwendet ausschließlich diese Offline-Eingaben. Die Join-Prüfung verlangt
   exakt 400 unterschiedliche Kreiswerte und identische 400 Wohnungsbestands-
   Gewichte. Alle 16 Landesindikatoren werden aus der historischen Partition
   berechnet. Stadtstaaten mit einem Kreis erhalten den direkten Mittelwert.
   Kein Produktivasset wird geändert.
4. `node scripts/rent-data/snapshot.cjs validate CANDIDATE.json POLICY.json`.
   Manuelle Abnahme, anschließend
   `node scripts/rent-data/snapshot.cjs activate CANDIDATE.json POLICY.json ACTIVE.json`
   ersetzt die aktive Datei atomar nach erneuter Validierung und fsync.
   Bei fehlerhafter/älterer Aktualisierung bleibt die letzte gültige Datei
   erhalten; identische ID ist unveränderlich. Lock verhindert zeitgleiche
   Aktivierungen. Keine automatische Zeitplanung eingerichtet.
5. Für **lokale Test-Vorschau**:
   `node scripts/rent-data/public-manifest.cjs CANDIDATE.json POLICY.json LOCAL_OUTPUT_DIR`.
   Alle Quellen müssen explizit zur Datenweitergabe freigegeben sein. Die
   getrennten inhaltsadressierten Dateien werden vollständig vorab geprüft,
   erst danach wird das Manifest atomar gewechselt. Keine produktive
   Veröffentlichung durch dieses Skript. Alte Dateien bleiben für laufende
   Sitzungen bzw. Rücknahme erhalten; später kontrolliert bereinigen.

Manifest: `{schemaVersion:1,policy,policySha256,states:{'DE-SH':{
snapshot,sha256,geography,geographySha256,postal?,postalSha256?}},
postalDownload?,postalDownloadSha256?}`. Ohne Daten
`{schemaVersion:1,policy:null,policySha256:null,states:{}}`.
Dateien sind feste allowlist-kompatible Namen mit 64-stelligem SHA256,
niemals aus einem freien Benutzereingabefeld abgeleitet. Die amtliche
Geografie, die ODbL-PLZ-Daten und Mietwerte stehen in getrennten Dateien;
nach Prüfung der SHA256-Dateien erfolgt ausschliesslich eine Verbindung
in-memory. Bei postal-Datei: `{...rent,geography:{...geo,
postalSourceId:postal.sourceId,postalAsOf:postal.asOf,postalCodes:postal.postalCodes}}`.
`postalDownload` bietet die vollständige adaptierte ODbL-PLZ-Datenbank getrennt
an; Lizenz-/Quellenhinweise müssen in der Oberfläche erreichbar bleiben.
Nur Bundesland-Dateinamen werden bei Bedarf auf derselben Origin abgerufen,
keine PLZ, Adresse, Baujahr oder Wohnfläche in URLs/Requests/Logs.

Tests: `node --test tests/rent-data.test.cjs`. Kein externer Dienst, keine
Produktivdaten als Testfixture. Testmodus ist ausschließlich im importierten
Test-API erreichbar, nicht als CLI-Parameter.

Die verifizierten normalisierten Eingabe-Hashes für diesen spezifischen Pilot
stehen in `scripts/rent-data/pilot-inputs.json`; der Builder lehnt abweichende
Dateien ab. Bei einer neuen Quellversion werden neue Nachweise und ein
neues freigegebenes Hash-Inventar benötigt. Die Original-Quelldownloads
sowie die vollständigen Gewichts-Tabellen werden nicht als öffentliche
Webdateien ausgeliefert; die in den Landesaggregaten enthaltenen normalisierten
öffentlich verfügbaren Kreisgewichte sind allein der Prüfnachweis für die
rechnerische Ableitung. `postalAttribution` und `postalAttributionSha256`
verweisen auf den getrennten maschinenlesbaren Quellen-/Lizenzhinweis
einschließlich vollständigem ODbL-Download.

## Integrierter Entwicklungsstand (Variante B)

Der Vermietungsrechner lädt bei Bedarf das eigenständige Mietdatenmodul. Das Bundesland bleibt die vorhandene Kaufnebenkosten-Eingabe. Im selben Standortfeld kann eine PLZ ergänzt oder wieder entfernt werden; die Beispiel-PLZ in Grauschrift ist kein ausgewählter Stand­ort. Ohne PLZ wird der bestandsgewichtete Landesrichtwert verwendet. Die Datensätze enthalten 400 publizierte Kreismittelwerte (2025) und 16 daraus abgeleitete Landesindikatoren, keine angeblich PLZ-genauen Wohnungswerte. Der PLZ-Abgleich wird nur bei fünfstelliger Eingabe benötigt; bei unklarer Zuordnung ausdrücklich Landes-/Kreis-Rückfall. Wohnfläche/Baujahr schränken nur tatsächlich vorhandene Segmente ein; in diesem Pilot sind keine Objektsegmente vorhanden. Der Nutzer sieht Quellenstand und tatsächliche räumliche Ebene. Seit V8.452 wird die bezogene Preisorientierung bei vorhandener Fläche als editierbarer, klar gekennzeichneter Vorschlag zur Rechengröße. Keine Platzhalterberechnung und kein zusätzlicher Übernahme-Button. Eine manuelle Eingabe bleibt bei Standort-/Flächenwechsel und erneutem Laden bestehen; ein Rechner-Reset aktiviert die automatische Vorbelegung erneut. Beim Hausgeld-Vorschlag werden nach einer neuen Eingabe 40 % nicht umlagefähige Kosten inklusive Erhaltungsrücklage als überschreibbarer kalkulatorischer Vorschlag angesetzt; bereits manuell oder zuvor gespeicherte Werte werden nicht still überschrieben. PDF-Hinweise kennzeichnen Vorschläge einschließlich Datenquelle.

Die freigegebenen normalisierten Eingaben unter `data/rent-data-pilot/` sind jetzt die kanonische Datenquelle des getrennten Entwicklungsstands. Der Website-Build erstellt die 16 inhaltsadressierten Partitionen automatisch mit fester Snapshot-Version und reproduzierbarem Datum; nur die Manifest-Dateien mit verifiziertem SHA256 werden in die Website kopiert. Die ODbL-Zuordnung bleibt unabhängig und als vollständiger Download zugänglich, inklusive Quellen-/Lizenzhinweis. Keine Kopie von Rohinseraten, Quelldatei-Excelbüchern, privaten Abrechnungen oder Nutzerstatistik. Erneuerung der Quellen ist eine separate kontrollierte Aufgabe; vor produktiver Freigabe den Teststand und Quellenhinweise sichten. Keine neue Datenerfassung und kein STRATO-Deploy aus dem Modul.

## Plausibilitätsprüfung nicht umlagefähiges Hausgeld (31.12.2026)
Eichfelder/Jirmann/Santiago da Costa, Otto-von-Guericke-Universität Magdeburg,
Working Paper 18/2026, September 2026, S. 15, berichten für die Teilstichprobe
von 52 Immobilien-Kaufangeboten mit entsprechenden Angaben einen durchschnittlichen
nicht umlagefähigen Anteil von 35 % einschließlich Erhaltungsrücklage.
[Quelle](https://journals.ub.ovgu.de/FEMM-WPS/de/article/download/2461/2386#page=18).
Die Stichprobe ist klein und kein bundesweit repräsentativer Verteilungsschlüssel.
ImmoCheck behält 40 % ausdrücklich als konservative, überschreibbare
Kalkulationsannahme bei; maßgeblich sind Wirtschaftsplan und tatsächliche
Kostenverteilung der WEG. Keine Doppelzählung der WEG-Verwaltung oder
gemeinschaftlichen Rücklage in gesonderten Kostenpositionen.

## V8.455 – kleinräumige Angebotsmieten in Hamburg und Berlin (31.12.2026)

Die bundesweite Kreis-/Landesbasis bleibt erhalten. Bei ausgewähltem Bundesland
und fünfstelliger PLZ wird zuerst ein unabhängig lizenzierter, aktueller
städtischer Teilmarkt-Richtwert geprüft. Keine zusätzlichen Eingabefelder.
Die lokale Zuordnung und die Werte sind eine unabhängige Quelle, nicht ein
Originalwert je Postleitzahl. Bestand/Neubau in den neuen veröffentlichten
Tabellen nicht getrennt; die Anzeige und der Bericht kennzeichnen das.
Die ursprünglichen Deutschlandatlas-Kreiswerte betreffen Wiedervermietungen
im Bestand (andere Abgrenzung); ohne geeigneten lokalen Wert bleiben sie
unverändert. Kein Nutzerstandort wird an externe Dienste übermittelt.

- Hamburg: HmbGVBl. Nr. 41 vom 22.12.2026, S. 779–780, Tabellen 3/4:
  31 amtlich veröffentlichte Teilmarkt-Mittelwerte 2025 (11,47–20,58 €/m²).
  Nur aggregierte Fakten aus der amtlichen Verordnungsbegründung, keine
  Drittanbieter-Rohdaten. Grundlage empirica AG, GEWOS, Analyse & Konzepte,
  Statistisches Bundesamt. Amtliche PLZ-/Stadtteilpolygone LGV Mai 2026,
  DL-DE-BY 2.0; Zensus 2022 veröffentlichte Anzahl Mietwohnungen je 100-m-Zelle,
  Zuordnung der Zellmittelpunkte zu PLZ und Stadtteil in EPSG:3035.
  100 PLZ mit zugeordneten Daten; nur mindestens 20 Gewichte und mindestens
  80 % Abdeckung aktiviert. Für grenzüberschreitende PLZ gilt der gewählte
  Hamburger Anteil, nicht der gesamte PLZ-Bereich. 22765: 18,94 €/m²;
  22457: 15,04 €/m².
- Berlin: IBB Wohnungsmarktbericht 2025, CC BY 4.0, veröffentlicht 06.03.2026.
  434 von 542 Planungsräumen mit mindestens 21 Inseraten; sonst 12
  veröffentlichte Bezirksmittel. Amtlicher RBS-Adressbestand (DL-DE-Zero 2.0,
  30.06.2026) liefert 403.006 Adresspunkte nach PLZ/Planungsraum, aggregiert
  (193 PLZ). Gewichte sind Hausnummern, nicht Mietwohnungs- oder Inseratzahlen.
  10115: 22,83 €/m²; 12679: 9,34 €/m². Keine Einzeladressen im Datenbestand.
- Quelle, Lizenz, Datenstand, Gewichte und Teile bleiben nachvollziehbar.
  Die Spanne beschreibt lediglich die einbezogenen Teilmarktmittel, keine
  Streuung einzelner Wohnungen, keine rechtlich zulässige Höchstmiete.
  Zu wenig/zu alte Angaben führen zum Kreis-/Landeswert. Zulässige Quellen
  und Hashes werden in `data/rent-data-local/approved-inputs.json` gepinnt.
  Die lokalen Teilmarktdateien sind ein unabhängiger Bestandteil des
  digest-geprüften, staatenweise bereitgestellten Snapshots.
- München, Köln, Düsseldorf, Frankfurt, Dresden, Leipzig, Stuttgart und
  Ballungsräume: weitere Datenprüfung offen. Bereits sichtbare kommunale
  Teilmarkt-Publikationen sind nicht automatisch kommerziell weiterverwendbar;
  ohne Nutzungsgrundlage und vollständige eindeutige Zuordnung kein Einbau.
  Zensus-Bestandsmieten 2022 nicht als aktuelle Angebotsmiete ausgeben.

### Bundesweite amtliche Suchpriorität (noch kein zusätzlicher Mietwert)

Die BBSR-Raumreferenz 2025, Stand 11.09.2026 (DL-DE-BY 2.0, Quelle:
Laufende Raumbeobachtung des BBSR), wurde offline normalisiert:
10.949 Gemeinden; 48 Großstadtregionen mit 61 Zentren, 236 Ergänzungsgebieten,
1.750 engeren und 2.609 weiteren Pendlerverflechtungsbereichen; 6.293 außerhalb.
195 Gemeinden haben mindestens 50.000, 79 mindestens 100.000 Einwohner.
Der Abgleich mit der bestehenden aktuellen amtlichen Ortsliste ergibt
10.933 gemeinsame AGS von 10.936, also 99,97 %; die abweichenden Schlüssel
werden nicht geraten. Daten und reproduzierbarer Import:
`data/rent-geography/municipalities-2025.csv.gz`,
`data/rent-geography/summary-2025.json`,
`scripts/rent-data/import-urban-regions.py`. Quelle:
https://www.bbsr.bund.de/BBSR/DE/forschung/raumbeobachtung/Raumabgrenzungen/downloads/download-referenzen.html
Diese Klassifikation dient der Recherche und Priorisierung, ist kein
Mietpreis und wird noch nicht im Frontend ausgeliefert. Kern- und Umland-
Gebiete, Mittelstädte und ländliche Räume sind getrennt zu behandeln.
Quellen in gleicher realer Mieten-Kennzahl und vergleichbarem Zeitraum
bevorzugen; nicht pauschal einen Großstadt-Abschlag erfinden.

Ein erster Hamburg-Backtest (99 PLZ) eines alternativen Modells,
Zensus-Bestandsmiete 2022 relativ zum Stadtmittel, skaliert auf 2025
Angebotsmiete, zeigt bei gleicher stadtweiter Angebotsbasis median 6,9 %
absolute Abweichung, aber bis 32,6 % Abweichung (im Zentrum insbesondere).
Mit Deutschlandatlas-Bestandsangebotsmittel als Anker median 8,5 %, maximal
35,8 %. Deshalb kein solcher automatischer Ersatz in der aktuellen Version.
