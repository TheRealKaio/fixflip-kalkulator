# Kontobezogener Neustart der Betriebskostenabrechnung

Ein Neustart ist **keine STRATO-Veröffentlichung**, keine Rücksetzung von
AUTO_INCREMENT und keine Kontolöschung. Die fachlichen Identitäten sind
UUIDs. Die beiden Datenbank-AUTO_INCREMENT-Spalten gehören zum Audit und
zur allgemeinen Statistik. Die folgenden Schritte sind ausschließlich für
ein **ausdrücklich bestätigtes Testkonto** bestimmt, nicht pauschal für alle
Benutzer. Kein produktiver Reset ist mit einer normalen Workflow-Freigabe
genehmigt.

## 1. Prüfung ohne Änderung

Vorab aus dem Administrationsbereich die unveränderliche Benutzerkennung
und die E-Mail-Adresse des Testkontos zweifelsfrei bestätigen. Nicht aus
einer Rollenbezeichnung oder dem einzigen sichtbaren Konto ableiten.
Aus dem privaten Serververzeichnis (nicht im öffentlichen Webroot)
mit interaktiver CLI ausführen:

```sh
php settlement-reset.php EXPECTED_DB OWNER_ID OWNER_EMAIL
```

Der Befehl überprüft Datenbank und Konto, erzwingt eine READ ONLY-Transaktion
und gibt nur Mengen, Besitzerkennung, Revision, die Schema-Klassifizierung, Anzahl entfernter Immobilienwert-Felder und einen Planhash aus. Er verändert nichts. Bei unbekannten Datenstrukturen wird abgebrochen; alte Kontaktarrays werden nur gezählt, nicht migriert und nicht zum Reset freigegeben. Bei älteren Daten zunächst die bestehende UUID-Migration des persönlichen Kontos prüfen und die Inventarisierung wiederholen. Da Administratoren ausschließlich im Demo-Modus arbeiten, muss ein älterer privater Admin-Datenstand gesondert mit dem Betreiber geprüft werden; der Reset verweigert in diesem Fall Änderungen.
Der Planhash ist an den tatsächlichen Stand der persönlichen Daten,
Dokumente und Löschregister gebunden. Andere Konten werden ausschließlich
aggregiert gezählt. Keine Rohdaten, Zugangsdaten oder Dateiinhalte ausgeben.

Die Datei darf ausschließlich durch den Backend-Publisher im privaten Verzeichnis bereitgestellt werden. Sie wird niemals automatisch ausgeführt; keine HTTP-Route, kein Upload in den Webroot, keine
GitHub-Actions-Geheimnisse oder Datenbank-Zugangsdaten auslesen.

## 2. Sicherung und Freigabe

- Testkontoinventar, Umfang, Planhash und die konkreten Mengen vom Betreiber
  ausdrücklich bestätigen lassen. Falls Kunden vorhanden sind, deren Daten
  unberührt lassen. Keine globale Löschung.
- Wartungsmodus mit administrativer frischer 2FA aktivieren. Auch
  Administratoren können im Wartungsmodus Fachanfragen ausführen: alle
  Bearbeitungsfenster des Zielkontos schließen. Für einen direkten
  Betreiber-Eingriff zusätzlich den exklusiven bestehenden
  `maintenance.lock` halten und laufende Anfragen abwarten. Bei einer
  reinen UI-Bereinigung keinen exklusiven CLI-Lock halten.
- Vollständige aktuelle verschlüsselte Sicherung erstellen und prüfen,
  beispielsweise über die vorhandenen interaktiven privaten Werkzeuge:

```sh
php backup-ops.php export /GESCHUETZTER_PFAD/pre-reset.json
php backup-ops.php verify /GESCHUETZTER_PFAD/pre-reset.json
php restore-system.php /GESCHUETZTER_PFAD/pre-reset.json /GESCHUETZTER_PFAD/isolated-target.php
```

  Die Wiederherstellung benötigt eine separate leere Datenbank mit
  unabhängigen Zugangsdaten und demselben geschützten Pepper. Erst nach
  bytegenauer Prüfung der Wiederherstellung und nach dokumentiertem
  Abgleich der zu erhaltenden Daten ist eine Löschung freigabefähig.
  Ein grüner Preview-Workflow ist keine Sicherung.
- Inventar erneut ausführen und Planhash vergleichen. Bei Abweichung die
  Freigabe für den alten Stand verwerfen.

## 3. Kontrollierte Anwendung

Nur nach abgeschlossener isolierter Wiederherstellungsprüfung und ausdrücklicher Freigabe:

```sh
php settlement-reset.php apply EXPECTED_DB OWNER_ID OWNER_EMAIL PLAN_HASH /GESCHUETZTER_PFAD/pre-reset.json /GESCHUETZTER_PFAD/isolated-target.php
```

Das Werkzeug prüft die Sicherungsbytes gegen die isoliert wiederhergestellte Datenbank, den aktuellen Produktionsstand (außer hinzugekommenen Audit-Einträgen und temporären Sitzungen), sperrt das Zielkonto und erfordert die genaue interaktive Bestätigung. Es hält selbst die exklusive Wartungssperre; keine äußerlich gehaltene Sperre übergeben. Ein abweichender Plan oder Bestand führt zum Abbruch. Der folgende Ablauf ist in der Transaktion implementiert und muss den isolierten Test bestanden haben. Nur die bestätigte Besitzerkennung verwenden, nie unbeschränkte
DELETE/TRUNCATE-Befehle.

1. In einer einzigen InnoDB-Transaktion die Zielkontozeile mit
   `SELECT id FROM nic_users WHERE id=? FOR UPDATE` sperren und den
   Plan erneut erzeugen. Bei verändertem Hash abbrechen. Die Datenbank,
   Besitzerkennung und E-Mail müssen mit dem Inventar übereinstimmen.
2. Den neuen persönlichen Zustand aus dem Inventarplan erzeugen:
   aktuelles Modell 2/Kontaktversion 1, Kontakte als leeres Objekt,
   Objekte, Einheiten, Mietverhältnisse, Zähler und Konditionen leer,
   Abrechnungsarchiv `[]`, alte Entwurfssicherung, Eingaben,
   Importprotokolle und Importzuordnungen entfernen. Bestehende
   persönliche Briefvorlage, Briefformat, Heizungs-/Kostenpositionskatalog
   und Statistik- und E-Mail-Standardeinstellungen erhalten. Benutzer-/globale Konfiguration
   nicht berühren.
3. Bestehende Kontakt-, Stammdaten- und Dokumentlöschregister erhalten und
   alle entfernten aktuellen IDs hinzufügen. Archiv- und historische
   PDF-Referenzen mit erfassen. Der Wiederimport gelöschter IDs darf nur
   über die vorgesehene ausdrückliche Neuanlage mit neuen IDs erfolgen.
4. Ausschließlich folgende Dokumentarten des Zielkontos löschen:
   `pdfs`, `attachments`, `contactdocs`, `objectdocs`.
   Logo-Dateien und die zugehörigen Vorlagen behalten. Die bestehenden
   Backend-Helfer `nic_delete_owned_document` und
   `nic_document_tombstones_extend` verwenden. Das Audit/Versandprotokoll
   `settlement-mail-log-*` nicht löschen: separate geschützte Nachweise.
5. Die Zeile `nic_user_data` mit Namespace `settlement-state` aktualisieren,
   bestehende Revision erhöhen (bei erstmaliger Anlage Revision 1).
   Nicht die Zeile komplett löschen: veraltete Browsersitzungen dürfen
   nicht den vorigen Datenstand erneut schreiben. Normale Lösch-API
   verhindert zu Recht simultane Löschung von Stammdaten mit alter
   Archivverknüpfung; über die Oberfläche ist deshalb die
   kontrollierte Reihenfolge Archiv inkl. Historie, Anlagen,
   Mietverhältnisse, Einheiten/Objekte und Kontakte unter Beachtung ihrer
   Verknüpfungen erforderlich. Kein Umgehen der normalen
   Löschschutzregeln im öffentlichen API.
6. Innerhalb der Transaktion leere fachliche Mengen und genau die
   erlaubten Dokumenttypen prüfen, die unveränderten Kontodaten und
   die unveränderten anderen Konten. Audit-Eintrag für den CLI-Betreibereingriff mit Zielbesitzer (kein vorgetäuschter Benutzeractor). Bei jeder Abweichung ROLLBACK.
7. Erst nach bestätigter isolierter Abnahme, erneuter Freigabe und
   Commit auf dem bestätigten System erneut read-only inventarisieren.
   Prüfen: alle fachlichen Mengen null, Löschregister erhalten,
   unveränderte globale Einstellungen inkl. `nic_settings` ID 1 (System)
   und ID 2 (veröffentlichte Demodaten), unveränderte Benutzer,
   Sicherheitsdaten, Medien, Produktzugänge, Gutscheine und Statistiken.
   Das Konto neu anmelden und prüfen, dass neu angelegte echte
   Kontaktdatensätze und alle neuen Stammdaten UUIDs erhalten. Anschließend
   Wartungsmodus kontrolliert beenden und aktuelle Erreichbarkeit prüfen.

Die Backup-Wiederherstellung berücksichtigt bereits existierende
Löschregister. Ein altes Backup darf daher nicht unkontrolliert zum
Rückweg auf dem Produktivsystem werden. Bei einer fehlgeschlagenen
Bereinigung Transaktion zurückrollen und den ursprünglichen Stand prüfen,
nicht blind ein altes Backup zurückspielen.

## 4. Demobereich und Auslieferung

Veröffentlichte Demodaten sind vom privaten Konto getrennt und dürfen
nicht durch dessen Reset gelöscht werden. Lokale, kontobezogene
Demo-Arbeitskopien können über die vorhandene Demo-Wiederherstellung im
jeweiligen Browser separat zurückgesetzt werden. Ein Server-Reset kann
fremde Browser-Speicher nicht pauschal löschen.

STRATO Backend und Live verwenden weiterhin die genehmigte, erfolgreiche
Develop-Preview mit identischem Quellbaum und verifizierter Sicherung.
Der Backend-Publisher bewahrt die private Konfiguration und die
Datenbankinhalte; Live-Publish enthält keinen Reset. Den UUID-Freigabestand
explizit prüfen, nicht aus einem erfolgreichen Deployment ableiten.
