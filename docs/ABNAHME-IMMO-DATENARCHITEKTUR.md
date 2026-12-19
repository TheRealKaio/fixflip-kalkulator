# Abnahme der ImmoCheck-Datenarchitektur

Dieser Ablauf gilt für `develop` und einen isolierten Testbestand. Er ist
keine Freigabe zur Migration oder Veröffentlichung auf STRATO.

## Testbestand vorbereiten

- Ausschließlich synthetische Daten verwenden. Zwei getrennte Konten und ein
  Admin-Konto anlegen. Ein Konto startet ohne Fachdaten, das andere mit
  Kontakten, laufendem Entwurf, Abrechnungsarchiv und Dokumenten.
- Einen Gastbestand mit Altformat-Kontakten und dazugehörigen Objekten, Einheiten,
  Mietverhältnissen, Entwurf, Abrechnung, Logo und Heizkostenanlage vorbereiten.
- Einen Alt-Export mit später gelöschten Datensätzen sowie eine CSV- oder
  Excel-Datei mit fehlenden Rollen und externen Kundennummern aus zwei
  unterschiedlichen Quellen vorbereiten. Testdaten enthalten bewusst
  gleichlautende Namen und überlappende Fremdnummern.

## Abnahme auf develop

| Prüfung | Erwartung |
| --- | --- |
| Einzelnes Dokument löschen | Schutz historischer Abrechnungen, konsistente Löschung und Registereintrag; Liste und Download liefern das entfernte Dokument nicht mehr. |
| Altbestand mit gelöschtem Dokument einspielen | Kein stilles Wiederbeleben. Eine zulässige, bestätigte Neuanlage verwendet eine neue ID. Ein älterer Restore hebt einen neueren Löschstand nicht ungeprüft auf. |
| Gastübernahme abbrechen | Kein neuer Serverbestand; die lokalen Gastdaten bleiben vollständig erhalten. |
| Gastbestand in bestehendes Konto übernehmen | Importprüfung zeigt Konflikte. Bestehende Daten und Zuordnungen bleiben erhalten; Gastentwurf, Logos und Anlagen sind nach erneutem Laden im Konto auffindbar. |
| Übernahme mit unterbrochener Bestätigung wiederholen | Lokale Originale bleiben bis zum bestätigten Transfer erhalten. Eine Wiederholung legt bereits bestätigte Daten nicht nochmals an. |
| Externe Kundennummern abgleichen | Eigene interne ID hat Vorrang. Nummer und Herkunft werden gemeinsam geprüft; gleiche Nummern anderer Quellen oder widersprüchliche Angaben überschreiben keinen Kontakt. |
| Kontaktrollen gesammelt zuweisen | Sammelzuweisung betrifft neu anzulegende Kontakte mit offener Rolle, nicht bereits vorhandene oder ausdrücklich zugeordnete Rollen. |
| Export, Wiederimport und Kontowechsel | Beziehungen und Dokumente bleiben nach bestätigtem Import erhalten; Gast, zweites Konto und Admin im persönlichen Arbeitsbereich können auf fremde Daten nicht zugreifen. |

Automatisierte Unit-, Browser- und MariaDB-Tests ergänzen diese Prüfung. Die
GitHub-Vorschau muss erfolgreich gebaut und veröffentlicht sein. Die statische
Vorschau ersetzt den Integrationstest mit einer isolierten Datenbank nicht.

## Vor einer getrennten Live-Freigabe

Die verifizierte STRATO-Sicherung und den Wiederherstellungsweg vorab mit
geeigneten synthetischen Testdaten prüfen. Den erfolgreichen Vorschau-Lauf
und den freizugebenden Quellbaum festhalten. Keine Produktionsdaten aus
STRATO in Testsysteme kopieren. Für jedes Deployment und jede produktive
Migration ist eine gesonderte Freigabe erforderlich.
