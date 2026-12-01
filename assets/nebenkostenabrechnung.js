(() => {
  'use strict';
  const templateUrl = new URL('ImmoCheck_Objekt_und_Mieterdaten_V4.xlsx', document.currentScript?.src || location.href);
  const previewIcon = '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>';
  const markup = "<main class=\"wrap\"><div class=\"shell\"><nav class=\"tabs\" aria-label=\"Bereiche\"><button type=\"button\" class=\"tab\" data-page=\"kontakte\">1. Kontakte</button><button type=\"button\" class=\"tab\" data-page=\"objekte\">2. Objekte</button><button type=\"button\" class=\"tab\" data-page=\"einheiten\">3. Einheiten</button><button type=\"button\" class=\"tab active\" data-page=\"abrechnung\">4. Mieterabrechnung</button></nav>\n<section class=\"page\" id=\"objekte\"><div class=\"page-head\"><div><h2>Objekte</h2><div class=\"subtle\">Objekte werden bei Bedarf aus einer WEG-Abrechnung erkannt oder manuell erfasst.</div></div><div class=\"actions\"><button class=\"btn settlement-highlight\" id=\"addObject\">＋ Objekt hinzufügen</button></div></div><div class=\"grid two object-entry-grid\"><article class=\"card\" id=\"objectOverview\"><h3>Noch keine Objekte vorhanden</h3><p class=\"muted\">Beim Belegeinlesen wird nur das erkannte Objekt übernommen. Die Adresse kannst du vor dem Speichern korrigieren.</p></article><article class=\"card object-detail\" id=\"objectDetailPanel\"><div class=\"split\"><div><h3 id=\"objectDetailTitle\">Objekt erfassen</h3><div class=\"muted\">Objektadresse und Verantwortliche</div></div><button type=\"button\" class=\"contact-edit entry-toggle\" id=\"closeObjectDetail\" aria-expanded=\"false\" aria-controls=\"objectEntryBody\" aria-label=\"Objekterfassung öffnen\">+</button></div><div id=\"objectEntryBody\" hidden><div class=\"form-grid\"><div class=\"field full\"><label for=\"propertyName\">Objektbezeichnung · WEG + Straße</label><input id=\"propertyName\" placeholder=\"Zum Beispiel WEG + Straßenname\"></div><div class=\"field full\"><label for=\"propertyStreet\">Straße und Hausnummer</label><input id=\"propertyStreet\" placeholder=\"Wird aus dem WEG-Beleg übernommen\"></div><div class=\"field\"><label for=\"propertyPostal\">Postleitzahl</label><input id=\"propertyPostal\" placeholder=\"z. B. 20095\"></div><div class=\"field\"><label for=\"propertyCity\">Ort</label><input id=\"propertyCity\" placeholder=\"z. B. Hamburg\"></div><div class=\"field\"><label for=\"propertyArea\">Objektfläche Gesamt (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"propertyArea\" type=\"number\" inputmode=\"decimal\" min=\"0\" step=\"0.01\"></div></div><div class=\"field\"><label for=\"propertyUnits\">Anzahl Wohneinheiten</label><input id=\"propertyUnits\" type=\"number\" inputmode=\"numeric\" min=\"1\" step=\"1\" placeholder=\"z. B. 6\"></div><div class=\"field\"><label for=\"propertyOwnershipShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"propertyOwnershipShare\" type=\"text\"></div></div><div class=\"field object-contact-first\"><label for=\"objectLandlord\">Vermieter/in</label><select id=\"objectLandlord\"><option value=\"\">Kontakt auswählen</option></select></div><div class=\"field\"><label for=\"objectManager\">Hausverwaltung</label><select id=\"objectManager\"><option value=\"\">Kontakt auswählen</option></select></div></div><div class=\"foot-actions\"><span id=\"propertySaveStatus\" role=\"status\"></span><button class=\"btn settlement-highlight\" type=\"button\" id=\"saveProperty\">Objekt speichern</button></div></div></article></div></section>\n<section class=\"page\" id=\"einheiten\"><div class=\"page-head\"><div><h2>Einheiten</h2><div class=\"subtle\">Wohnungen werden aus vorhandenen Objektdaten übernommen oder einzeln erfasst.</div></div><div class=\"actions object-header-actions\"><div class=\"object-switcher\"><select id=\"unitObjectSelect\" aria-label=\"Objekt wählen\"><option value=\"\">Objekt wählen</option></select></div><button class=\"btn settlement-highlight\" type=\"button\" id=\"addUnit\">＋ Einheit hinzufügen</button></div></div><div class=\"summary\"><div class=\"metric\"><span>Wohneinheiten</span><strong id=\"unitCount\">0</strong></div><div class=\"metric\"><span>Aktuell vermietet</span><strong id=\"rentedCount\">0</strong></div><div class=\"metric\"><span>Leerstand im Jahr</span><strong id=\"vacantCount\">0</strong></div><div class=\"metric\"><span>Abrechnungszeitraum</span><strong></strong></div></div><div class=\"grid two\"><article class=\"card\"><h3>Einheitenübersicht</h3><table class=\"table\"><thead><tr><th>Wohnungsnummer / Einheit</th><th>Etage / Lage</th><th>Fläche</th><th>MEA</th><th>Mieter/in</th><th class=\"record-edit-cell\" aria-label=\"Aktionen\"></th></tr></thead><tbody id=\"unitRows\"><tr><td colspan=\"6\" class=\"muted\">Noch keine Einheiten erfasst. Beim Einlesen wird nur die eindeutig erkannte Wohnung ergänzt.</td></tr></tbody></table></article><article class=\"card\" id=\"unitEntryCard\"><div class=\"entry-heading\"><div><h3>Einheit erfassen</h3><div class=\"muted\">Angaben zur Wohneinheit</div></div><button type=\"button\" class=\"contact-edit entry-toggle\" id=\"unitEntryToggle\" aria-controls=\"unitEntryBody\" aria-expanded=\"false\" aria-label=\"Einheitenerfassung öffnen\">+</button></div><div id=\"unitEntryBody\" hidden><div class=\"form-grid\"><div class=\"field full\"><label for=\"unitName\">Bezeichnung der Wohnungseinheit</label><input id=\"unitName\" placeholder=\"Wohnungsnummer, Einheit oder Vertragsnummer\"></div><div class=\"field full\"><label for=\"unitFloor\">Etage / Lagezusatz · optional</label><input id=\"unitFloor\" type=\"text\" placeholder=\"Nur eintragen, wenn bekannt\"></div><div class=\"field full\"><label for=\"unitArea\">Wohnfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitArea\" inputmode=\"decimal\"></div></div><div class=\"field full\"><label for=\"unitObjectArea\">Objektfläche der Einheit (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitObjectArea\" inputmode=\"decimal\"></div></div><div class=\"field full\"><label for=\"unitShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"unitShare\"></div></div><div class=\"field full\"><label for=\"unitTenant\">Mieter/in</label><select id=\"unitTenant\"><option value=\"\">Kontakt auswählen</option></select></div></div><details class=\"billing-group unit-features\"><summary>Ausstattungsmerkmale</summary><div class=\"form-grid\"><div class=\"field\"><label for=\"unitRooms\">Anzahl Zimmer</label><input id=\"unitRooms\" type=\"number\" min=\"0\" step=\"0.5\" inputmode=\"decimal\"></div><div class=\"field\"><label for=\"unitGardenArea\">Garten-Nutzfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitGardenArea\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\"></div></div><div class=\"field full unit-feature-checks\"><label><input id=\"unitBalcony\" type=\"checkbox\"> Balkon</label><label><input id=\"unitCellar\" type=\"checkbox\"> Keller</label><label><input id=\"unitParking\" type=\"checkbox\"> Stellplatz</label></div></div></details><div class=\"foot-actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"saveUnit\">Einheit übernehmen</button></div><p id=\"unitSaveStatus\" role=\"status\" hidden></p></div></article></div></section>\n<section class=\"page\" id=\"kontakte\"><div class=\"page-head\"><div><h2>Kontakte</h2><div class=\"subtle\">Zentrale Kontaktverwaltung für Vermieter, Verwalter und Mieter</div></div><div class=\"actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"addContact\">＋ Kontakt hinzufügen</button></div></div><div class=\"grid two\"><article class=\"card\"><h3>Noch keine Kontakte vorhanden</h3><p class=\"muted\">Kontakte werden einmal zentral angelegt und anschließend einem Objekt oder einer Wohnung zugeordnet.</p></article><article class=\"card\"><h3>Kontakt erfassen</h3><div class=\"form-grid\"><div class=\"field full\"><label>Kontaktrolle</label><select><option value=\"\">Rolle auswählen</option><option>Vermieter/in</option><option>Verwalter/in</option><option>Mieter/in</option></select></div><div class=\"field full\"><label>Vorname</label><input></div><div class=\"field full\"><label>Name</label><input></div><div class=\"field full\"><label>Telefon</label><input></div><div class=\"field full\"><label>E-Mail</label><input></div></div><details class=\"billing-group contact-detail-group\"><summary>Anschrift</summary><div class=\"form-grid\"><div class=\"field full\"><label>Straße und Hausnummer</label><input></div><div class=\"field full\"><label>Postleitzahl</label><input inputmode=\"numeric\"></div><div class=\"field full\"><label>Ort</label><input></div></div></details><details class=\"billing-group contact-detail-group\"><summary>Bankverbindung</summary><div class=\"form-grid\"><div class=\"field full\"><label>Kontoinhaber/in</label><input></div><div class=\"field full\"><label>Kreditinstitut</label><input></div><div class=\"field full\"><label>IBAN</label><input autocomplete=\"off\"></div><div class=\"field full\"><label>BIC</label><input autocomplete=\"off\"></div></div></details></article></div></section>\n<section class=\"page\" id=\"schluessel\"><article class=\"card\"><h3>Noch keine objektbezogenen Zuordnungen</h3><p class=\"muted\">Nach Auswahl eines Objekts ordnest du den vorhandenen globalen Schlüsseln die benötigten Kostenpositionen zu. Die Wohnung liefert ihren jeweiligen Anteil.</p><div class=\"object-switcher\"><select id=\"keyObjectSelect\" aria-label=\"Objekt wählen\"><option value=\"\">Objekt wählen</option></select></div></article></section>\n<section class=\"page\" id=\"einstellungen\"><div class=\"grid two\"><article class=\"card\"><div class=\"split\"><div><h3>Verfügbare Verteilerschlüssel</h3><div class=\"muted\">Ein zentraler Katalog, aus dem jedes Objekt die benötigten Schlüssel auswählt.</div></div></div><table class=\"table\"><thead><tr><th>Verteilerschlüssel</th><th>Bezugsgröße</th><th>Einheit</th></tr></thead><tbody><tr><td><span class=\"name\">Wohnfläche</span></td><td>Fläche der Einheit</td><td>m²</td></tr><tr><td><span class=\"name\">Wohneinheit</span></td><td>Gleicher Anteil je Einheit</td><td>Einheit</td></tr><tr><td><span class=\"name\">Eigentumsanteil (MEA)</span></td><td>Miteigentumsanteile</td><td>MEA</td></tr><tr><td><span class=\"name\">Verbrauch</span></td><td>Messwerte der Einheit</td><td>Messgröße</td></tr><tr><td><span class=\"name\">Direktzuordnung</span></td><td>Direktzuordnung</td><td>Euro</td></tr><tr><td><span class=\"name\">Objektfläche gesamt</span></td><td>Objektfläche gesamt</td><td>m²</td></tr><tr><td><span class=\"name\">Objektfläche der Einheit</span></td><td>Objektfläche der Einheit</td><td>m²</td></tr><tr><td><span class=\"name\">Personenanzahl</span></td><td>Anzahl der Bewohner</td><td>Personen</td></tr><tr><td><span class=\"name\">Personentage</span></td><td>Bewohner × Tage</td><td>Personentage</td></tr><tr><td><span class=\"name\">Stellplätze</span></td><td>Anzahl der Stellplätze</td><td>Anzahl</td></tr></tbody></table><p class=\"mini\">Die Zuordnung zu Kostenarten und Objekten bleibt separat.</p></article><article class=\"card\"><h3>Zeitliche Kostenverteilung</h3><p>Bei einem Mieterwechsel innerhalb der Abrechnungsperiode können die Heizungsgrundkosten anhand der Gradtagszahlen (GTZ) zeitlich aufgeteilt werden. Die Tabelle gewichtet die Heizmonate unterschiedlich und umfasst insgesamt 1.000 ‰ pro Jahr.</p><p class=\"muted\">Unter „Verteilerschlüssel-Zuordnung“ legst du den Zeitverteiler je Kostenposition fest. Unter „Mieterabrechnung → Verteilung“ prüfst du den automatisch aus dem Mietzeitraum berechneten Anteil. Bereits mieterbezogene Heizkostenbeträge werden nicht erneut aufgeteilt. Verbrauchskosten werden grundsätzlich anhand der Zwischenablesung zugeordnet; Warmwassergrundkosten zeitanteilig.</p><details><summary>Gradtagszahlentabelle anzeigen</summary><table class=\"table\"><tbody><tr><td>Januar</td><td>170 ‰</td></tr><tr><td>Februar</td><td>150 ‰</td></tr><tr><td>März</td><td>130 ‰</td></tr><tr><td>April</td><td>80 ‰</td></tr><tr><td>Mai</td><td>40 ‰</td></tr><tr><td>Juni–August</td><td>40 ‰</td></tr><tr><td>September</td><td>30 ‰</td></tr><tr><td>Oktober</td><td>80 ‰</td></tr><tr><td>November</td><td>120 ‰</td></tr><tr><td>Dezember</td><td>160 ‰</td></tr></tbody></table></details></article></div></section>\n<section class=\"page active\" id=\"abrechnung\"><div class=\"page-head\"><div><h2>Mieterabrechnung</h2><div class=\"subtle\">Abrechnung aus einem WEG-Beleg einlesen oder manuell erfassen</div></div></div>\n\n<div class=\"wizard-steps\" role=\"tablist\" aria-label=\"Abrechnungsschritte\"><button class=\"wizard-step active\" type=\"button\" data-step=\"0\"><b>1 · Beleg</b><span>Hochladen und erkennen</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"1\"><b>2 · Angaben</b><span>Objekt, Einheit, Kontakt</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"2\"><b>3 · Positionen</b><span>Zuordnen und erfassen</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"3\"><b>4 · Verteilung</b><span>Bei Mieterwechsel prüfen</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"4\"><b>5 · Vorschau</b><span>Abrechnung ansehen</span></button></div>\n<div class=\"wizard-panel active\" data-panel=\"0\"><div class=\"step-heading\"><h3>1. Beleg hochladen oder manuell erfassen</h3><button class=\"btn settlement-highlight\" data-next>Weiter zu den Angaben →</button></div><p class=\"wizard-intro\">Lese hier deine WEG-Verwalterabrechnung ein oder Importiere Objekt und Mieterdaten. Auch kannst Du hier PDF-Belege für den Nebenkostenversand hinzufügen.</p>\n<div id=\"uploadSelection\" aria-live=\"polite\"></div><div class=\"actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"wegUploadButton\"><span class=\"intake-button-label\"><span aria-hidden=\"true\">＋</span><span>Daten importieren</span></span></button><input id=\"wegUploadInput\" type=\"file\" accept=\".pdf,.xlsx,.csv,image/*\" multiple hidden><button class=\"btn\" type=\"button\" id=\"startManual\"><span class=\"intake-button-label\"><span aria-hidden=\"true\">＋</span><span>Manuell erfassen</span></span></button><input id=\"heaterUploadInput\" type=\"file\" accept=\".pdf,image/*\" multiple hidden><button class=\"btn\" type=\"button\" id=\"heaterUpload\">＋ Anlagen hinzufügen</button></div><div id=\"heatingSelection\" class=\"mini\" style=\"margin-top:10px\"></div></div>\n<div class=\"wizard-panel\" data-panel=\"1\"><div class=\"step-heading\"><h3>2. Angaben zur Abrechnung</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" data-next>Weiter zu den Positionen →</button></div></div>\n<div id=\"billingMasterStatus\" role=\"status\" class=\"mini\"></div><details class=\"billing-group\">\n <summary>1. Objekt</summary>\n<div class=\"billing-object-grid\"><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"objectMatch\">Vorhandenes Objekt übernehmen</label><select id=\"objectMatch\"><option value=\"\">Objekt auswählen</option></select></div><div class=\"field\"><label for=\"billingObjectLandlord\">Vermieter/in</label><select id=\"billingObjectLandlord\"></select></div></div><div class=\"billing-object-row billing-object-row-1\"><div class=\"field\"><label for=\"objectName\">Objektbezeichnung · WEG + Straße</label><input id=\"objectName\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-1\"><div class=\"field\"><label for=\"objectStreet\">Straße und Hausnummer</label><input id=\"objectStreet\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"objectPostal\">Postleitzahl</label><input id=\"objectPostal\" type=\"text\" inputmode=\"numeric\"></div><div class=\"field\"><label for=\"objectCity\">Ort</label><input id=\"objectCity\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-3\"><div class=\"field\"><label for=\"billingObjectArea\">Objektfläche Gesamt (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingObjectArea\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingObjectUnits\">Anzahl Wohneinheiten</label><input id=\"billingObjectUnits\" type=\"number\" min=\"1\" step=\"1\" inputmode=\"numeric\"></div><div class=\"field\"><label for=\"billingObjectShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"billingObjectShare\"></div></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"wizardYear\">Abrechnungsjahr</label><input id=\"wizardYear\" type=\"number\" placeholder=\"z. B. 2025\"></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"wizardFrom\">Abrechnungsperiode Beginn</label><input id=\"wizardFrom\" type=\"date\"></div><div class=\"field\"><label for=\"wizardTo\">Abrechnungsperiode Ende</label><input id=\"wizardTo\" type=\"date\"></div></div></div>\n</details>\n<details class=\"billing-group\">\n <summary>2. Wohnung</summary>\n <div class=\"form-grid billing-unit-grid\">\n  <div class=\"field\"><label for=\"billingUnit\">Vorhandene Wohnung übernehmen</label><select id=\"billingUnit\"><option value=\"\">Wohnung auswählen</option></select></div>\n  <div class=\"field\"><label for=\"billingUnitTenant\">Mieter/in</label><select id=\"billingUnitTenant\"></select></div>\n  <div class=\"field\"><label for=\"reviewUnit\">Bezeichnung der Wohnungseinheit</label><input id=\"reviewUnit\" type=\"text\"></div>\n  <div class=\"field\"><label for=\"unitLocation\">Etage / Lagezusatz</label><input id=\"unitLocation\" type=\"text\"></div>\n  <div class=\"billing-unit-area-row\"><div class=\"field\"><label for=\"billingUnitArea\">Wohnfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingUnitArea\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingUnitObjectArea\">Objektfläche der Einheit (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingUnitObjectArea\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingUnitShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"billingUnitShare\"></div></div></div>\n  \n </div>\n</details>\n<details class=\"billing-group\">\n <summary>3. Mieter</summary>\n <div class=\"form-grid\">\n  <div class=\"field full\"><label for=\"tenantContact\">Mieter/in</label><select id=\"tenantContact\"></select></div>\n </div>\n <div id=\"billingTenantDetails\"></div>\n <div class=\"section-title\">Mietzeitraum für die Abrechnung</div>\n <div class=\"form-grid\">\n  <div class=\"field\"><label for=\"tenantFrom\">Beginn des Mietzeitraums</label><input id=\"tenantFrom\" type=\"date\"></div>\n  <div class=\"field\"><label for=\"tenantTo\">Ende des Mietzeitraums</label><input id=\"tenantTo\" type=\"date\"></div>\n </div>\n</details>\n<details class=\"billing-group\">\n <summary>4. Vermieter</summary>\n <div class=\"form-grid\">\n  <div class=\"field full\"><label for=\"billingLandlord\">Vermieter/in</label><select id=\"billingLandlord\"></select></div>\n </div>\n <div id=\"billingLandlordDetails\"></div>\n</details></div>\n<div class=\"wizard-panel\" data-panel=\"2\"><div class=\"step-heading\"><h3>3. Positionen zuordnen und erfassen</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" data-next>Weiter zur Verteilung →</button></div></div><p class=\"muted\" id=\"positionModeHint\">Beim Upload werden erkannte Positionen und Beträge hier eingetragen. Bei manueller Erfassung bleiben die Betragsfelder leer; Standardpositionen sind bereits vorbereitet.</p><p id=\"positionReviewStatus\" role=\"status\" tabindex=\"-1\"></p><div class=\"position-table-wrap\"><table class=\"table review-table position-table\" id=\"unitReviewTable\"><thead><tr><th>Position</th><th>Verteilerschlüssel</th><th>Gesamtbetrag</th><th>Gesamtverteiler</th><th>Ihr Anteil</th><th>Ihr Betrag</th><th aria-label=\"Aktion\"></th></tr></thead><tbody id=\"positionTemplateBody\"></tbody></table></div></div>\n<div class=\"wizard-panel\" data-panel=\"3\"><div class=\"step-heading\"><h3>4. Zeitliche Verteilung bei Mieterwechsel</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" data-next>Weiter zur Mietervorschau →</button></div></div><p class=\"wizard-intro\">Prüfe bei einem Mieterwechsel oder einem unterjährigen Mietzeitraum, welcher Anteil der Wohnungskosten auf den ausgewählten Mieter entfällt. Die Abrechnung umfasst folgende Miet- und Leerstandszeiträume. Die Prüfvorschau zeigt die Anteile je Zeitraum und markiert offene Betragsgrundlagen.</p><div class=\"distribution-inner\" style=\"margin-top:14px\"><div id=\"timeDistribution\"></div></div><div class=\"wizard-nav\"></div></div>\n<div class=\"wizard-panel\" data-panel=\"4\"><div class=\"step-heading\"><h3>5. Mietervorschau</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" id=\"showPreview\">Mietervorschau erstellen →</button></div></div><p class=\"wizard-intro\">Die Vorschau enthält die bestätigten, umlagefähigen Kosten, die Vorauszahlungen und das Ergebnis für die ausgewählte Wohnung. Sie ist die fertige Abrechnung zum Prüfen und Versenden.</p></div>\n</section>\n</div></main>\n<div class=\"preview-overlay\" id=\"printPreview\" role=\"region\" aria-label=\"A4-Abrechnungsvorschau\">\n  <div class=\"preview-toolbar\"><span>Abrechnungsvorschau · A4 Hochformat</span><div><button class=\"btn\" id=\"closePreview\">Schließen</button><button class=\"btn primary\" id=\"printPreviewButton\">Drucken / PDF</button></div></div>\n  <div class=\"preview-modes\"><button class=\"btn active\" data-preview-mode=\"tenant\">Mietervorschau · ausgewählte Wohnung</button></div>\n  <section class=\"a4-page tenant-doc\"><div class=\"a4-head\"><div><h2>Betriebskostenabrechnung</h2><p><b>Mietervorschau · ausgewählte Wohnung</b></p><p>Objekt und Anschrift werden aus den bestätigten Angaben übernommen.</p></div><div class=\"a4-meta\">Abrechnungszeitraum<br><b>Zeitraum aus den bestätigten Angaben</b></div></div><div class=\"tenant-content\"></div><div class=\"a4-note\">Diese Mietervorschau enthält ausschließlich als umlagefähig gekennzeichnete Positionen. Vorauszahlungen und das daraus entstehende Guthaben oder die Nachzahlung werden in der fertigen Mieterabrechnung zusätzlich berücksichtigt.</div><footer class=\"a4-footer\"><p><b>Vermieter/in</b> · [Name] · [Anschrift]<br>[Telefon] · [E-Mail]</p><p><b>Bankverbindung</b> · [Kontoinhaber/in] · [Bank]<br>IBAN [IBAN] · BIC [BIC]</p></footer></section>\n</div>";
  const styles = "\n:host{--nic-font:system-ui,-apple-system,\"Segoe UI\",sans-serif;--nic-h1-size:45px;--nic-h2-size:22px;--nic-brand-radius:22px;--nic-background:#F5F7FB;--nic-outer-background:#F6F1E9;--nic-ink:#172033;--nic-green:#075C55;--nic-teal:#16867A;--nic-mint:#DDECE8;--nic-border:#E2E9E5;--nic-button:#0F172A;--nic-muted:#687385;--nic-red:#B42318;--nic-red-bg:#FEECEB;--nic-yellow:#FDE68A;--nic-card:#fff;--nic-shadow:0 10px 30px rgba(23,32,51,.07)}\n*{box-sizing:border-box}:host{display:block;min-width:0;color:var(--nic-ink);font:400 var(--nic-body-font-size,16px)/1.5 var(--nic-font)}button,input,select{font:inherit;color:inherit}button{cursor:pointer}.brandbar{background:#fff;border-bottom:1px solid #e9e1d6}.brand-inner{max-width:1240px;margin:auto;padding:14px 28px;min-height:86px;display:grid;grid-template-columns:250px 1fr auto;gap:22px;align-items:center}.brand{display:flex;align-items:center;gap:10px;color:var(--nic-green);font-weight:800;letter-spacing:-.04em;font-size:20px;white-space:nowrap}.brand-mark{width:34px;height:34px;border:3px solid var(--nic-green);border-radius:10px 10px 10px 2px;display:grid;place-items:center;font-size:17px}.brand-desc{border-left:1px solid #cbd2cf;padding-left:18px;font-size:13px;line-height:1.45;color:#52605e}.topnav{display:flex;align-items:center;gap:24px;font-size:14px;white-space:nowrap}.topnav a{color:var(--nic-ink);text-decoration:none}.topnav .portal{border-radius:14px;background:var(--nic-green);color:white;padding:9px 15px;font-weight:700}.hero{background:linear-gradient(95deg,#f6f1e9 0%,#f2eee8 53%,#e4ece6 100%);border-bottom:1px solid rgba(7,92,85,.08)}.hero-inner{max-width:1184px;margin:auto;padding:30px 28px 27px}.eyebrow{color:var(--nic-green);font-size:var(--nic-subtext-font-size,14px);font-weight:700;letter-spacing:.06em;text-transform:uppercase}.hero h1{font-size:var(--nic-h1-size);line-height:1.1;letter-spacing:-.035em;margin:5px 0 8px;color:var(--nic-green)}.hero p{margin:0;color:#354543;max-width:820px}.wrap{width:100%;max-width:none;margin:0;padding:0}.shell{background:var(--nic-card);border:1px solid var(--nic-border);border-radius:var(--nic-brand-radius);box-shadow:var(--nic-shadow);overflow:visible}.tabs{display:flex;gap:4px;padding:14px 20px 0;border-radius:21px 21px 0 0;border-bottom:1px solid var(--nic-border);background:#fff}.tab{border:0;background:transparent;padding:11px 18px 13px;color:#596674;border-bottom:3px solid transparent;font-weight:650}.tab.active{color:var(--nic-green);border-color:var(--nic-green)}.page{display:none;padding:24px}.page.active{display:block}.page-head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px}.object-switcher{display:flex;align-items:center;gap:10px;margin-top:12px}.object-switcher label{font-size:var(--nic-subtext-font-size,14px);font-weight:650;color:#596674}.object-switcher select{min-width:310px;border:1px solid #d8dfdc;border-radius:10px;background:#fff;padding:9px 12px;min-height:42px}.page-head h2{margin:0 0 3px;color:var(--nic-ink);font-size:var(--nic-h2-size);line-height:1.25}.subtle{color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px)}.actions{display:flex;gap:10px;flex-wrap:wrap}.btn{border:1px solid var(--nic-border);background:#fff;border-radius:var(--nic-bottom-button-radius,12px);padding:9px 14px;font-weight:650;font-size:var(--nic-subtext-font-size,14px)}.btn.primary{border-color:var(--nic-green);background:var(--nic-green);color:#fff}.btn.soft{color:var(--nic-green);background:#f2f8f6}#abrechnung>.page-head .actions{flex-wrap:nowrap;gap:8px}#abrechnung>.page-head .actions>.btn{flex:0 1 204px;width:204px;min-width:190px;padding:8px;font-size:13px;white-space:nowrap;text-align:center}#abrechnung [data-panel=\"0\"] .actions{flex-wrap:nowrap}#abrechnung [data-panel=\"0\"] .actions>.btn{flex:0 0 240px;width:240px;min-width:240px;white-space:nowrap;text-align:center}#abrechnung [data-panel=\"0\"] #heaterUpload{flex:0 0 280px;width:280px;min-width:280px}#abrechnung .wizard-step{white-space:nowrap}.grid{display:grid;gap:18px}.grid.two{grid-template-columns:1.15fr .85fr}.grid.equal{grid-template-columns:1fr 1fr}.card{background:#fff;border:1px solid var(--nic-border);border-radius:16px;padding:18px}.card h3{margin:0 0 14px;font-size:18px;line-height:1.25}.card h4{margin:0 0 10px;font-size:15px}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 16px}.field label{display:block;font-size:var(--nic-subtext-font-size,14px);color:#596674;margin-bottom:5px}.field input,.field select{width:100%;border:1px solid #d8dfdc;border-radius:10px;background:#fff;padding:10px 12px;min-height:42px}.field .hint{display:block;margin-top:4px;color:var(--nic-muted);font-size:var(--nic-hint-font-size,12px)}.full{grid-column:1/-1}.toolbar{display:flex;gap:12px;align-items:center;margin-bottom:16px}.search{flex:1;max-width:400px;border:1px solid #d8dfdc;background:#f7f8f9;border-radius:11px;padding:10px 13px}.table{width:100%;border-collapse:collapse;font-size:var(--nic-subtext-font-size,14px)}.table th{text-align:left;color:#687385;font-size:12px;font-weight:700;border-bottom:1px solid var(--nic-border);padding:10px 9px}.table td{padding:12px 9px;border-bottom:1px solid #edf0ef;vertical-align:middle}.table tr:last-child td{border-bottom:0}.name{font-weight:680;color:var(--nic-ink)}.muted{color:var(--nic-muted)}.badge{display:inline-flex;align-items:center;border-radius:999px;padding:4px 10px;background:var(--nic-mint);color:var(--nic-green);font-size:12px;font-weight:750;white-space:nowrap}.badge.warn{background:#fff4d7;color:#7b5700}.badge.red{background:var(--nic-red-bg);color:var(--nic-red)}.section-title{display:flex;align-items:center;gap:9px;color:var(--nic-green);font-weight:750;margin:18px 0 10px}.section-title:first-child{margin-top:0}.icon{width:25px;height:25px;border-radius:8px;background:var(--nic-mint);display:inline-grid;place-items:center;color:var(--nic-green);font-size:14px}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.metric{border:1px solid var(--nic-border);border-radius:13px;background:#fbfcfc;padding:12px 14px}.metric span{display:block;color:var(--nic-muted);font-size:12px}.metric strong{font-size:17px}.meter-list{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.meter{border:1px solid var(--nic-border);border-radius:12px;padding:12px}.meter b{display:block;font-size:14px}.meter small{color:var(--nic-muted)}.callout{padding:12px 14px;background:#f1f8f6;border-left:3px solid var(--nic-green);border-radius:8px;color:#40514e;font-size:var(--nic-subtext-font-size,14px)}.split{display:flex;align-items:center;justify-content:space-between;gap:12px}.mini{font-size:12px;color:var(--nic-muted)}.footer{max-width:1184px;margin:16px auto 30px;padding:14px 28px;color:#64716e;font-size:12px;display:flex;justify-content:space-between}.badge-count{margin-left:6px;background:#e9eef1;color:#41515a;border-radius:999px;padding:2px 8px;font-size:12px}.screen-note{font-size:11px;color:#74817f;margin-top:12px}.keyline{display:grid;grid-template-columns:minmax(150px,1.1fr) minmax(190px,1.15fr) minmax(200px,1.2fr) minmax(100px,.75fr) 72px;gap:10px;align-items:center;padding:12px 10px;border-bottom:1px solid #edf0ef;font-size:var(--nic-subtext-font-size,14px)}.keyline>*{min-width:0;text-align:left;justify-self:stretch}.keyline.head{color:#687385;font-size:12px;font-weight:700}.keyline.head>*{text-align:left}.keyline select{text-align:left;text-align-last:left}.keyline:last-child{border-bottom:0}.grid.two>.card{min-width:0}.rent-history{width:100%;max-width:100%;min-width:0}.rent-history .keyline{grid-template-columns:minmax(0,1.55fr) minmax(0,.9fr) repeat(3,minmax(0,.85fr));gap:4px;min-width:0;padding:8px 3px;font-size:10px}.rent-history .keyline>*{white-space:normal;overflow-wrap:anywhere;line-height:1.3}.rent-history .keyline.head{display:grid}.control{color:var(--nic-green);font-weight:700}.bank{font-family:ui-monospace,monospace;font-size:12px}.right{text-align:right}.smallcaps{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#71807d}.foot-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:16px}\n.open-object{border:0;background:transparent;padding:0;font:inherit}.open-object:hover{text-decoration:underline}.object-detail{scroll-margin-top:20px}.review-toolbar{display:grid;grid-template-columns:1fr 1fr 150px;gap:14px;align-items:end;margin:12px 0}.review-period{border:1px solid var(--nic-border);border-radius:10px;padding:8px 12px;min-height:42px}.review-period span,.review-period strong{display:block}.review-period strong{font-size:15px}.review-table-wrap{width:100%;max-height:520px;overflow:auto}.position-table-wrap{width:100%;max-height:520px;overflow:auto;overscroll-behavior:contain}.position-table{width:100%;border-collapse:separate;border-spacing:0}.position-table thead th{position:sticky;top:0;background:#fff;z-index:5;box-shadow:0 1px 0 var(--nic-border)}.position-table .group-row td{background:#f1f8f6;color:var(--nic-green);font-weight:750}.position-table .subtotal-row td{background:var(--nic-settlement-surface);font-weight:700}.position-table .add-row td{padding:5px 9px}.position-table .review-input{min-width:0}.review-table{min-width:900px;table-layout:fixed}.review-table th:nth-child(1){width:16%}.review-table th:nth-child(2){width:17%}.review-table th:nth-child(3){width:19%}.review-table th:nth-child(4){width:16%}.review-table th:nth-child(5){width:13%}.review-table th:nth-child(6){width:13%}.review-table th:nth-child(7){width:6%}.position-action-cell{text-align:center!important;padding-left:2px!important;padding-right:2px!important}.remove-position{width:25px;height:25px;padding:0;border:1px solid #d8dfdc;border-radius:50%;background:#fff;color:#687385;font-size:18px;line-height:1}.remove-position:hover{border-color:#b42318;background:#feeceb;color:#b42318}.review-input{width:100%;min-width:0;min-height:38px;border:1px solid #d8dfdc;border-radius:8px;padding:7px 8px;background:#fff;font-size:13px}.wizard-steps{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin:4px 0 12px}.wizard-step{border:1px solid var(--nic-border);background:#fff;border-radius:14px;padding:11px 12px;text-align:left;color:var(--nic-ink)}.wizard-step b,.wizard-step span{display:block}.wizard-step span{font-size:12px;color:var(--nic-muted);margin-top:3px}.wizard-step.active,.wizard-step:focus-visible{border-color:#a9c5e5;background:var(--nic-settlement-surface);color:var(--nic-ink)}@media(hover:hover){.wizard-step:enabled:hover{border-color:#a9c5e5;background:var(--nic-settlement-surface);color:var(--nic-ink);filter:none}}.wizard-panel{display:none;height:420px;border:1px solid var(--nic-border);border-radius:16px;padding:18px;margin-bottom:18px;background:#fff}.wizard-panel.active{display:flex;flex-direction:column}#abrechnung .wizard-panel[data-panel=\"1\"]{height:auto;min-height:420px}#abrechnung .wizard-panel[data-panel=\"1\"] .form-grid{gap:8px 12px}#abrechnung .wizard-panel[data-panel=\"1\"] .field label{margin-bottom:3px}#abrechnung .wizard-panel[data-panel=\"1\"] .field input,#abrechnung .wizard-panel[data-panel=\"1\"] .field select{min-height:36px;padding:7px 9px}#abrechnung .wizard-panel[data-panel=\"2\"]{height:auto;min-height:420px}#abrechnung .wizard-panel[data-panel=\"2\"] .position-table-wrap{flex:none;min-height:0;max-height:520px;overflow:auto;overscroll-behavior:contain}.wizard-panel h3{margin:0;font-size:18px}.wizard-panel .step-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:12px}.step-heading-actions{display:flex;align-items:center;gap:14px;flex:0 0 auto}.step-heading-actions .back-step{font-size:13px;padding:7px 11px;min-height:36px;white-space:nowrap}.wizard-panel .step-heading h3{flex:1;min-width:0}.wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{width:220px;min-width:220px;flex:0 0 220px;white-space:nowrap;text-align:center;background:#f6c944;border-color:#e1b52b;color:#302600}.wizard-panel .step-heading button[data-next]:hover,.wizard-panel .step-heading #showPreview:hover{background:#edbd2f}.wizard-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:auto;padding-top:18px}.wizard-nav .mini{flex:1}@media(max-width:850px){#abrechnung .wizard-panel[data-panel=\"1\"] .form-grid{grid-template-columns:1fr}.wizard-panel{height:520px}.review-toolbar{grid-template-columns:1fr}.review-table{min-width:860px}.wizard-steps{grid-template-columns:repeat(2,minmax(0,1fr))}.wizard-nav{flex-wrap:wrap}.wizard-nav .mini{flex-basis:100%;order:3}}\n.preview-overlay{display:none;position:fixed;inset:0;z-index:50;background:rgba(18,28,39,.72);overflow:auto;padding:24px}.preview-overlay.open{display:block}.preview-toolbar{max-width:210mm;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;color:#fff}.preview-toolbar .btn{margin-left:8px;color:#172033}.preview-toolbar .btn.primary{color:#fff}.preview-modes{display:flex;gap:8px;margin:0 auto 14px;max-width:210mm}.preview-modes .btn.active{background:#dceeea;border-color:#8bbeb5;color:#075c55}.preview-overlay.landlord-mode .tenant-doc{display:none}.preview-overlay.tenant-mode .landlord-doc{display:none}.tenant-doc{display:none}.preview-overlay.tenant-mode .tenant-doc{display:block}.a4-page{position:relative;width:210mm;min-height:297mm;margin:0 auto 18px;padding:12mm 10mm;background:white;box-shadow:0 12px 44px rgba(0,0,0,.24);color:#172033;font:10px/1.35 Arial,sans-serif}.a4-head{display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #075c55;padding-bottom:8px;margin-bottom:9px}.a4-head h2{font-size:19px;margin:0 0 4px;color:#075c55}.a4-head p{margin:2px 0}.a4-meta{text-align:right;font-size:9px}.a4-section{margin:8px 0 3px;padding:4px 6px;background:#e9efed;color:#172033;font-weight:bold}.a4-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px;line-height:1.2}.a4-table th{background:#f2f4f4;text-align:left;font-size:7px;padding:4px 3px;border:1px solid #cfd6d3}.a4-table td{padding:3px;border-bottom:1px solid #e3e7e5;vertical-align:top;overflow-wrap:anywhere}.a4-table .num{text-align:right;white-space:nowrap}.a4-table .total td{font-weight:bold;border-top:1px solid #89938f;background:#f8f9f9}.a4-summary{margin-top:9px;border-top:2px solid #075c55;padding-top:6px;display:flex;justify-content:space-between;font-size:10px;font-weight:bold}.a4-note{font-size:8px;color:#596674;margin-top:8px}.a4-footer{position:absolute;left:10mm;right:10mm;bottom:12mm;display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding-top:6px;border-top:1px solid #ccd5d2;font-size:8px;line-height:1.35;color:#596674}.a4-footer p{margin:0}.a4-page{padding-bottom:24mm}@media(max-width:850px){.preview-overlay{padding:10px}.a4-page{width:100%;min-height:0;padding:18px 18px 92px;overflow-x:auto}.a4-footer{left:18px;right:18px;bottom:16px;grid-template-columns:minmax(0,1fr);gap:4px}.preview-toolbar{padding:0 4px}}@media print{.preview-overlay{display:block!important;position:static;padding:0;background:white;overflow:visible}.preview-toolbar,.preview-modes,:host-context(body.settlement-printing) .wrap{display:none!important}.preview-overlay.landlord-mode .tenant-doc{display:none!important}.preview-overlay.tenant-mode .landlord-doc{display:none!important}.preview-overlay.tenant-mode .tenant-doc{display:block!important}.preview-overlay.landlord-mode .landlord-doc:nth-of-type(2){page-break-after:auto}.preview-overlay.tenant-mode .tenant-doc{page-break-after:auto}.a4-page{width:210mm;height:297mm;min-height:297mm;margin:0;box-shadow:none;page-break-after:always;overflow:hidden;padding:12mm 10mm}.a4-footer{left:10mm;right:10mm;bottom:12mm}.a4-page:last-child{page-break-after:auto}}\n@media(max-width:850px){.brand-inner{grid-template-columns:1fr auto}.brand-desc,.topnav a:not(.portal){display:none}.topnav{gap:8px}.hero h1{font-size:34px}.wrap{padding:0}.hero-inner{padding:22px 16px}.grid.two,.grid.equal{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,1fr)}.page{padding:16px}.keyline{grid-template-columns:1fr 1fr}.keyline.head{display:none}.footer{padding:12px 16px}}\n\n\n#unitReviewTable [aria-invalid=\"true\"]{border:2px solid #b42318;outline-offset:2px}\n#unitReviewTable .confirm-review-field{display:block;font-size:.75rem;margin-top:.25rem;padding:.2rem .35rem}\n\n.shell { border:0; border-radius:0; box-shadow:none; }\n.preview-overlay { z-index:10000; }\n@media print { .preview-overlay:not(.open) { display:none!important; } }\n\n@media screen {\n .tabs { flex-wrap:wrap; }\n}\n@container (max-width: 900px) {\n .tabs { padding-inline: 10px; }\n .page-head, .wizard-panel .step-heading { flex-direction:column; align-items:stretch; gap:10px; }\n .wizard-panel { height:auto; min-height:0; }\n #abrechnung .wizard-panel[data-panel=\"1\"], #abrechnung .wizard-panel[data-panel=\"2\"] { min-height:0; }\n #abrechnung > .page-head .actions, #abrechnung [data-panel=\"0\"] .actions, .step-heading-actions { flex-wrap:wrap; gap:8px; }\n #abrechnung > .page-head .actions > .btn, #abrechnung [data-panel=\"0\"] .actions > .btn,\n #abrechnung [data-panel=\"0\"] #heaterUpload,\n .wizard-panel .step-heading button[data-next], .wizard-panel .step-heading #showPreview {\n  flex:0 1 auto; min-width:0; width:auto; max-width:100%; white-space:normal;\n }\n}\n\n@media screen {\n :host { container-type:inline-size; }\n .object-switcher select { min-width:0; max-width:100%; }\n #abrechnung .wizard-steps { grid-template-columns:repeat(auto-fit,minmax(min(100%, 112px),1fr)); }\n #abrechnung .wizard-step { min-width:0; white-space:normal; overflow-wrap:anywhere; }\n}\n\n.btn.settlement-highlight {\n background: var(--nic-highlight-bg, #FDE68A);\n border-color: var(--nic-highlight-bg, #FDE68A);\n color: var(--nic-highlight-text, #172033);\n}\n.foot-actions { align-items:center; flex-wrap:wrap; }\n";

  const letterTemplateKey = 'nic-settlement-letter-template-v1';
  const defaultLetterTemplate = `{{Vermieter}}
{{Vermieter Straße}}
{{Vermieter PLZ}} {{Vermieter Ort}}

{{Mieter}}
{{Mieter Straße}}
{{Mieter PLZ}} {{Mieter Ort}}

Betriebskostenabrechnung {{Abrechnungsjahr}}

{{Anrede}},

hiermit erhalten Sie Ihre Betriebskostenabrechnung für den Abrechnungszeitraum {{Abrechnungszeitraum}}.

{{Abrechnungsergebnis}}

Sollten Sie Fragen zur Abrechnung haben oder Belegeinsicht wünschen, wenden Sie sich bitte an mich.

Mit freundlichen Grüßen
{{Vermieter}}`;
  const contactLetterFields = ['Vorname','Name','Telefon','E-Mail','Straße','PLZ','Ort','Kontoinhaber','Kreditinstitut','IBAN','BIC','Firma','Steuer-Nr.','Steuer-ID','HRA','HRB'];
  const currentLetterDate = () => new Intl.DateTimeFormat('de-DE', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'Europe/Berlin'}).format(new Date());
  const letterFieldGroups = {
    'Datum':['Datum'],
    'Objektdaten':['Objektbezeichnung','Objektstraße','Objekt-PLZ','Objektort','Objektfläche','Anzahl Wohneinheiten','Objekt-Eigentumsanteil'],
    'Einheitendaten':['Wohnung','Etage / Lage','Wohnfläche','Objektfläche der Einheit','Einheit-Eigentumsanteil'],
    'Verwalterdaten':['Verwalter',...contactLetterFields.map(f=>'Verwalter '+f)],
    'Vermieterdaten':['Vermieter',...contactLetterFields.map(f=>'Vermieter '+f)],
    'Mieterdaten':['Anrede','Mieter',...contactLetterFields.map(f=>'Mieter '+f),'Mietbeginn','Mietende'],
    'Abrechnungsjahr':['Abrechnungsjahr'],
    'Abrechnungsperiode':['Abrechnungszeitraum','Abrechnungsbeginn','Abrechnungsende'],
    'Abrechnungsergebnis':['Abrechnungsergebnis']
  };
  const letterFieldNames = Object.values(letterFieldGroups).flat();
  function readLetterTemplate() {
    try {
      return localStorage.getItem(letterTemplateKey) ?? defaultLetterTemplate;
    } catch {
      return defaultLetterTemplate;
    }
  }

  const richLetterKey = 'nic-settlement-letter-format-v1';
  const settlementReportWidths = [25, 9, 14, 15, 13, 11, 13];
  const pdfMargins = Object.freeze({horizontal:10, vertical:12});
  const pdfMm = value => value * 72 / 25.4;
  const settlementReportCss = `
   .settlement-report { font: var(--nic-subtext-font-size,14px)/1.35 var(--nic-body-font-family,Arial,sans-serif); }
   .settlement-report .a4-head h1 { font-size:var(--nic-h1-font-size,30px); margin:0 0 .15em; color:#075c55; }
   .settlement-report .a4-section { font-size:var(--nic-h2-font-size,18px); break-after:avoid; }
   .settlement-report .a4-table, .settlement-report .a4-table th,
   .settlement-report .a4-note, .settlement-report .a4-footer,
   .settlement-report .billing-contact-fields dt { font-size:inherit; }
   .settlement-report .a4-table { table-layout:fixed; font-size:var(--nic-hint-font-size,14px); hyphens:none; }
   .settlement-report .a4-table th { font-size:inherit; hyphens:none; }
   .settlement-report .a4-table td { hyphens:none; overflow-wrap:normal; }
   .settlement-report .a4-table .num { white-space:nowrap; }
   .settlement-report .a4-footer { grid-template-columns:minmax(0,1fr); hyphens:none; }
   .settlement-report .a4-footer p:empty, .settlement-report .a4-note:empty { display:none; }
   ${settlementReportWidths.map((width, index) =>
    `.settlement-report .a4-table th:nth-child(${index + 1}) { width:${width}%; }`).join('\n')}
   
   .settlement-report .a4-table th { overflow-wrap:anywhere; font-weight:bold; }
   .settlement-report .a4-table .num { font-variant-numeric:tabular-nums; }
   .settlement-report .billing-contact-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.5em 1em; }
   .settlement-report .billing-contact-fields dd { margin:0; }
   .settlement-report .settlement-distribution > div {display:flex;gap:.35em;align-items:baseline;flex-wrap:wrap;}
   .settlement-report .settlement-distribution dt::after {content:':';}
   .settlement-report .report-part-break {break-before:page;page-break-before:always;}
   .settlement-report .report-part-break .a4-head {margin-top:0;}
   .settlement-report .report-part-break .a4-head h1 {font-size:var(--nic-h1-font-size,30px);}
   .settlement-report .settlement-totals { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); margin-top:1.35em; margin-bottom:2.7em; }
  `;
  const reportLayoutProperties = ['--nic-body-font-family','--nic-h1-font-size','--nic-h2-font-size','--nic-subtext-font-size','--nic-hint-font-size'];
  const letterFonts = {Arial: 'Helvetica', 'Times New Roman': 'TimesRoman', 'Courier New': 'Courier'};
  const letterSizes = [8, 10, 11, 12, 14, 18, 24];
  const logoWidthMm = 70;
  const logoHeightMm = 40;
  const logoGapPx = 5;
  const logoIdPattern = /^[0-9a-f-]{36}$/;
  const logoAlignment = value => ['left', 'center', 'right'].includes(value) ? value : 'left';
  const letterLogoCss = `
    .letter-logo { display:block; width:var(--logo-width); max-width:calc(100% - ${logoGapPx}px); height:var(--logo-height,40mm); object-fit:contain; object-position:top right; margin:0 0 ${logoGapPx}px; break-inside:avoid; }
    .letter-logo[data-align="left"] { float:left; margin-right:${logoGapPx}px; }
    .letter-logo[data-align="right"] { float:right; margin-left:${logoGapPx}px; }
    .letter-logo[data-align="center"] { clear:both; margin-inline:auto; }
    .letter-body, #settlementLetterTemplate { display:flow-root; }
  `;
  const letterPlaceholder = /\{\{([^{}]+)\}\}/g;
  function letterContent(html, values) {
    const source = document.createElement('template');
    source.innerHTML = html;
    const result = document.createElement('div');
    function copy(parent, destination) {
      for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          destination.append(node.data);
          continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,template')) continue;
        if (node.matches('img[data-letter-logo]')) {
          if (logoIdPattern.test(node.dataset.letterLogo)) {
            const image = document.createElement('img');
            image.className = 'letter-logo';
            image.alt = 'Logo';
            image.contentEditable = 'false';
            image.dataset.letterLogo = node.dataset.letterLogo;
            image.dataset.align = logoAlignment(node.dataset.align);
            destination.append(image);
          }
          continue;
        }
        if (!node.matches('p,div,br,b,strong,i,em,u,span,font,ul,ol,li')) {
          copy(node, destination);
          continue;
        }
        const element = document.createElement(node.localName === 'font' ? 'span' : node.localName);
        const style = node.style;
        const font = (style.fontFamily || node.getAttribute('face') || '').replace(/["']/g, '');
        if (Object.hasOwn(letterFonts, font)) element.style.fontFamily = font;
        const legacySize = letterSizes[Number(node.getAttribute('size')) - 1];
        const pt = style.fontSize === 'xxx-large' ? 24 : ({
          'x-small': 8, small: 10, medium: 11, large: 12, 'x-large': 14, 'xx-large': 18
        })[style.fontSize] || Number.parseFloat(style.fontSize) || legacySize;
        if (letterSizes.includes(pt)) element.style.fontSize = pt + 'pt';
        element.style.color = style.color || node.getAttribute('color') || '';
        if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 600) element.style.fontWeight = 'bold';
        if (style.fontStyle === 'italic') element.style.fontStyle = 'italic';
        if (style.textDecorationLine.includes('underline')) element.style.textDecoration = 'underline';
        const align = style.textAlign || node.getAttribute('align');
        if (['left', 'center', 'right', 'justify'].includes(align)) element.style.textAlign = align;
        copy(node, element);
        destination.append(element);
      }
    }
    copy(source.content, result);
    if (values) {
      const walker = document.createTreeWalker(result, NodeFilter.SHOW_TEXT);
      const offsets = [];
      let offset = 0;
      while (walker.nextNode()) {
        const node = walker.currentNode;
        offsets.push({node, start:offset, end:offset + node.length});
        offset += node.length;
      }
      for (const match of [...result.textContent.matchAll(letterPlaceholder)].reverse()) {
        const [token, field] = match;
        if (!Object.hasOwn(values, field)) continue;
        const start = offsets.find(item => item.end > match.index);
        const endIndex = match.index + token.length;
        const end = offsets.find(item => item.end >= endIndex);
        const range = document.createRange();
        range.setStart(start.node, match.index - start.start);
        range.setEnd(end.node, endIndex - end.start);
        range.deleteContents();
        start.node.insertData(match.index - start.start, values[field]);
      }
    }
    return result;
  }
  function readRichLetter() {
    try {
      const saved = localStorage.getItem(richLetterKey);
      if (saved !== null) return letterContent(saved);
    } catch {}
    const result = document.createElement('div');
    for (const line of readLetterTemplate().split(/\r?\n/)) {
      const block = document.createElement('div');
      block.append(line || document.createElement('br'));
      result.append(block);
    }
    return result;
  }

  let logoDatabase;
  async function logoTransaction(mode, operation) {
    logoDatabase ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('nic-settlement-logos-v1', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('logos');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => { logoDatabase = null; throw error; });
    const db = await logoDatabase;
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('logos', mode);
      const request = operation(transaction.objectStore('logos'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || request.error);
    });
  }
  const readLogo = id => logoTransaction('readonly', store => store.get(id));
  function logoSrc(image, logo) {
    image.style.setProperty('--logo-width', logo.widthMm + 'mm');
    image.style.setProperty('--logo-height', logo.heightMm + 'mm');
    // Use a data URL so print copies can display the image without sharing object URLs.
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        image.src = reader.result;
        resolve(image.decode());
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(logo.blob);
    });
  }
  async function loadLetterLogos(container) {
    await Promise.all([...container.querySelectorAll('img[data-letter-logo]')].map(async image => {
      const logo = await readLogo(image.dataset.letterLogo);
      if (!logo) throw Error('Gespeichertes Logo fehlt.');
      await logoSrc(image, logo);
    }));
  }
  async function prepareLogo(file) {
    const extension = file.name.split('.').at(-1).toLowerCase();
    const types = {jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', svg:'image/svg+xml'};
    if (!Object.hasOwn(types, extension)) throw Error('Wähle eine JPG-, PNG- oder SVG-Datei.');
    if (file.size > 5_000_000) throw Error('Das Logo darf maximal 5 MB groß sein.');
    const mime = types[extension];
    const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    const startsWith = signature => signature.every((byte, index) => bytes[index] === byte);
    const valid = mime === 'image/svg+xml'
      ? new DOMParser().parseFromString(await file.text(), mime).documentElement.namespaceURI === 'http://www.w3.org/2000/svg'
      : mime === 'image/png' ? startsWith([137, 80, 78, 71, 13, 10, 26, 10]) : startsWith([255, 216, 255]);
    if (!valid) throw Error('Die Datei entspricht keinem gültigen Bild im gewählten Format.');
    const url = URL.createObjectURL(file.slice(0, file.size, mime));
    try {
      const image = new Image();
      image.src = url;
      // SVG is decoded in image context and rasterized before it enters the editor or PDF.
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) {
        throw Error('Das Logo konnte nicht verarbeitet werden.');
      }
      const scale = Math.min(logoWidthMm / image.naturalWidth, logoHeightMm / image.naturalHeight);
      const widthMm = image.naturalWidth * scale;
      const heightMm = image.naturalHeight * scale;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(widthMm * 300 / 25.4));
      canvas.height = Math.max(1, Math.round(heightMm * 300 / 25.4));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw Error('Das Logo konnte nicht verarbeitet werden.');
      return {id:crypto.randomUUID(), name:file.name, widthMm, heightMm, blob};
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function createSectionMenu(items, label, onSelect) {
    const element = document.createElement('details');
    element.className = 'settlement-section-menu';
    const trigger = document.createElement('summary');
    const current = document.createElement('span');
    trigger.append(current);
    const list = document.createElement('ul');
    element.append(trigger, list);
    const options = new Map();
    function replaceItems(items) {
      options.clear();
      list.replaceChildren();
      for (const [id, text] of items) {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'contact-edit';
        button.textContent = text;
        button.dataset.sectionOption = id;
        button.addEventListener('click', () => {
          onSelect(id);
          trigger.focus();
        });
        options.set(id, button);
        row.append(button);
        list.append(row);
      }
    }
    replaceItems(items);
    const close = () => { element.open = false; };
    element.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !element.open) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      trigger.focus();
    });
    // Keep the list open through touch focus transitions (including Safari's
    // retargeted focus events inside a modal shadow root). Outside pointer
    // presses and Escape close it; keyboard Tab closes it after focus moves.
    element.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      requestAnimationFrame(() => {
        const scope = element.getRootNode();
        if (!element.contains(scope.activeElement)) close();
      });
    });
    function setActive(id) {
      current.textContent = options.get(id).textContent;
      trigger.setAttribute('aria-label', label + ' · ' + current.textContent);
      for (const [value, button] of options) {
        button.setAttribute('aria-current', value === id ? 'true' : 'false');
      }
      close();
    }
    return {element, setActive, replaceItems};
  }

  function initialize(root) {
    const detailsPanel = root.querySelector('#abrechnung [data-panel="1"]');
    const detailsGroups = [...detailsPanel.querySelectorAll('details')].filter(group =>
      !group.parentElement.closest('details'));
    // Native details grouping closes the previous section synchronously, including
    // when a contact return or validation opens a section programmatically.
    for (const group of detailsGroups) {
      group.setAttribute('name', 'nic-settlement-details');
      group.addEventListener('toggle', () => {
        if (!group.open) return;
        for (const other of detailsGroups) if (other !== group) other.open = false;
      });
    }
    detailsPanel.addEventListener('click', event => {
      const summary = event.target.closest('summary');
      const group = summary?.parentElement;
      if (!detailsGroups.includes(group) || group.open) return;
      for (const other of detailsGroups) if (other !== group) other.open = false;
    });
    const previewOverlay=root.getElementById('printPreview');
    const tabs = root.querySelector('.tabs');
    const pageButtons = [...tabs.querySelectorAll('[data-page]')];
    const pageMenu = createSectionMenu(
     pageButtons.map(button => [button.dataset.page, button.textContent]),
     tabs.getAttribute('aria-label'),
     id => pageButtons.find(button => button.dataset.page === id).click()
    );
    pageMenu.element.classList.add('settlement-page-menu');
    tabs.after(pageMenu.element);
    pageMenu.setActive(pageButtons.find(button => button.classList.contains('active')).dataset.page);
    for (const button of pageButtons) {
     button.addEventListener('click', () => {
      const id = button.dataset.page;
      const openingUnits = id === 'einheiten' && !button.classList.contains('active');
      for (const tab of pageButtons) tab.classList.toggle('active', tab === button);
      for (const page of root.querySelectorAll('.page')) page.classList.toggle('active', page.id === id);
      pageMenu.setActive(id);
      if (id !== 'abrechnung') previewOverlay.classList.remove('open');
      if (openingUnits) openUnitsPage();
     });
    }
    root.getElementById('addObject')?.addEventListener('click',()=>{const panel=root.getElementById('objectDetailPanel');if(panel){editObject(null);panel.scrollIntoView({behavior:'smooth',block:'start'});}});
    function toggleObjectEntry(open){const body=root.getElementById('objectEntryBody'),button=root.getElementById('closeObjectDetail');body.hidden=!open;root.getElementById('objectOverview').hidden=open;root.querySelector('.object-entry-grid').classList.toggle('entry-open',open);button.textContent=open?'−':'+';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Objekterfassung schließen':'Objekterfassung öffnen');}
    root.getElementById('closeObjectDetail')?.addEventListener('click',()=>toggleObjectEntry(root.getElementById('objectEntryBody').hidden));
    const tenantContent=previewOverlay?.querySelector('.tenant-content');
    let activeWizardStep=0;
    const paymentEditors = new Map();
    let entryMode='';
    function highlightIntake(mode){root.getElementById('wegUploadButton').classList.toggle('settlement-highlight',mode==='upload');root.getElementById('startManual').classList.toggle('settlement-highlight',mode!=='upload');}
    highlightIntake(new URLSearchParams(location.search).get('modus'));
    let manualTemplatePrepared=false;
    const wizardSteps=[...root.querySelectorAll('.wizard-step')];
    const wizardPanels=[...root.querySelectorAll('.wizard-panel')];
    const completedSteps = new Set();
    const completionMarks = wizardSteps.map(button => {
     const mark = document.createElement('i');
     mark.className = 'wizard-completion-mark';
     mark.setAttribute('aria-label', 'Erledigt');
     mark.textContent = '✓';
     mark.hidden = true;
     button.append(mark);
     return mark;
    });
    function renderWizardCompletion() {
     wizardSteps.forEach((button, index) => {
      const complete = completedSteps.has(index);
      button.classList.toggle('completed', complete);
      completionMarks[index].hidden = !complete;
     });
    }
    function completeWizardStep(index) {
     completedSteps.add(index);
     renderWizardCompletion();
    }
    function invalidateWizardSteps(from) {
     for (const index of completedSteps) if (index >= from) completedSteps.delete(index);
     renderWizardCompletion();
    }
    wizardPanels.slice(1, 4).forEach((panel, offset) => {
     for (const event of ['input', 'change']) {
      panel.addEventListener(event, () => invalidateWizardSteps(offset + 1));
     }
    });
    function setWizardStep(index, moveFocus=false){
     if (index === 4 && activeWizardStep === 3) {
      if (!savePaymentEditors()) return;
      const timeline = billingTimeline();
      const positions = timeline?.length ? yearlyPositions(timeline) : [];
      if (positions.length && positions.every(position => position.shares)
          && timeline.some(segment => segment.lease)
          && timeline.every(({lease,start,end}) => !lease || advanceCents(lease,start,end) !== null)) {
       completeWizardStep(3);
      }
     }
     if (activeWizardStep === 2 && index >= 3 && !saveReviewedPositions()) return;
     activeWizardStep=Math.max(0,Math.min(4,index));
     if(activeWizardStep!==4)previewOverlay.classList.remove('open');
     wizardSteps.forEach((button,i)=>{
      const skipped=false;
      button.disabled=skipped;
      button.classList.toggle('skipped',skipped);
      button.classList.toggle('active',i===activeWizardStep);
      button.setAttribute('aria-selected',i===activeWizardStep?'true':'false');
     });
     wizardPanels.forEach((panel,i)=>panel.classList.toggle('active',i===activeWizardStep));
     if(activeWizardStep===2){
      if(entryMode==='manual'&&!manualTemplatePrepared&&!reviewRows().length){
       prepareManualTemplate();
       const status=root.getElementById('billingMasterStatus');
       if(!saveDraft(status,'')){setWizardStep(1);return;}
      }
      refreshPositionAllocations();
     }
     if(activeWizardStep===3){refreshPositionAllocations();renderTimeDistribution();}
     if(activeWizardStep===4){updateHeatingPreview();renderSettlementList();}
     if (moveFocus) {
      const heading=wizardPanels[activeWizardStep].querySelector('.step-heading h3');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'center'});
     }
    }
    function setEntryMode(mode, moveFocus = true){
     entryMode=mode;highlightIntake(mode);
     const detailsHint=root.getElementById('detailsModeHint');
     const positionHint=root.getElementById('positionModeHint');
     if(mode==='manual'){
      if(detailsHint)detailsHint.textContent='Gib Objekt, Abrechnungsjahr und Wohnung ein. Gehe anschließend zu den Kostenpositionen.';
      if(positionHint){positionHint.textContent='';positionHint.hidden=true;}
      completeWizardStep(0);
      setWizardStep(1,moveFocus);
     }else{
      if(detailsHint)detailsHint.textContent='Nach dem Einlesen werden eindeutig erkannte Angaben vorgeschlagen. Eine unsichere Wohnungszuordnung wird zur Bestätigung angezeigt; weitere Einheiten werden nicht angelegt.';
      if(positionHint){positionHint.hidden=false;positionHint.textContent='Erkannte Positionen und Beträge werden in die gleiche Vorlage übernommen. Nicht erkannte Zeilen kannst du ergänzen.';}
      setWizardStep(0);
     }
    }
    root.getElementById('wegUploadButton')?.addEventListener('click',()=>{setEntryMode('upload');root.getElementById('wegUploadInput')?.click()});
    const startManual = (moveFocus = true) => setEntryMode('manual', moveFocus);
    root.getElementById('startManual')?.addEventListener('click', () => { if (beginBillingIntake()) startManual(); });
    // The OCR handler alone controls the selected-file lifecycle and wizard navigation.
    root.getElementById('heaterUpload')?.addEventListener('click',()=>openHeatingDialog());
    function showBillingMasterError(){
     if(activeWizardStep!==1)setWizardStep(1);
     const status=root.getElementById('billingMasterStatus');
     status.classList.add('billing-master-error');
     status.tabIndex=-1;
     status.focus({preventScroll:true});
     status.scrollIntoView({block:'center'});
    }
    function validBillingPeriod() {
     const from = dateDay(byId('wizardFrom').value), to = dateDay(byId('wizardTo').value);
     return Number.isFinite(from) && Number.isFinite(to) && to >= from && to - from <= 3660;
    }
    function checkWizardInputs(destination) {
     const hasPositions = reviewRows().some(row => {
      const [, , total, , , amount] = valuesOf(row);
      return total.trim() || amount.trim();
     });
     if (entryMode !== 'manual' && !hasPositions && !byId('objectName').value.trim() && !byId('reviewUnit').value.trim()) {
      setWizardStep(0, true);
      importStatus.textContent = 'Bitte lade einen Beleg hoch oder wähle „Manuell erfassen“.';
      importStatus.tabIndex = -1;
      importStatus.focus();
      return false;
     }
     const needsMasterData = !billingUnitRecord() || !byId('billingLandlord').value;
     if (destination >= 2 && needsMasterData && !saveBillingMasterData()) {
      showBillingMasterError();
      return false;
     }
     if (destination >= 2 && !validBillingPeriod()) {
      byId('billingMasterStatus').textContent = 'Bitte gib einen gültigen Abrechnungszeitraum ein.';
      showBillingMasterError();
      byId('wizardFrom').focus();
      return false;
     }
     if (destination >= 3 && !hasPositions) {
      setWizardStep(2, true);
      const status = byId('positionReviewStatus');
      status.textContent = 'Bitte erfasse mindestens eine Kostenposition.';
      status.focus();
      return false;
     }
     if (destination >= 2 && activeWizardStep === 1 && !needsMasterData) {
      refreshPositionAllocations();
      if (!saveDraft(byId('billingMasterStatus'), '')) {
       showBillingMasterError();
       return false;
      }
     }
     if (destination >= 2) completeWizardStep(1);
     return true;
    }
    wizardSteps.forEach(button => button.addEventListener('click', () => {
     const next = Number(button.dataset.step);
     if (next > activeWizardStep && next < 4 && !checkWizardInputs(next)) return;
     setWizardStep(next);
    }));
    root.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => {
     const next = activeWizardStep + 1;
     if (next === 4 || checkWizardInputs(next)) setWizardStep(next, true);
    }));
    root.querySelectorAll('[data-prev]').forEach(button=>button.addEventListener('click',()=>{
     setWizardStep(activeWizardStep-1,true);
    }));
    const standardSections=[
     {id:'umlagefaehig',title:'Umlagefähige Kosten',positions:['Heizung – Grundkosten','Heizung – Verbrauchskosten','Warmwasser – Grundkosten','Warmwasser – Verbrauchskosten','Grundsteuer','Hausmeister','Gartenpflege','Winterdienst','Gebäudereinigung','Glasreinigung','Gebäudeversicherung','Haftpflichtversicherung','Beleuchtung','Breitbandkabelgebühren','Entwässerung','Straßenreinigung','Müllgebühren','Rauchmelderservice','Wartung Rauchabzug','Ungezieferbekämpfung','Heiz- und Wasserkosten','Kaltwasser','Wasser – Grundkosten','Abwasser / Schmutzwasser','Niederschlagswasser','Aufzugskosten','Aufzugswartung','Schornsteinfeger','Heizungswartung','Heizungsbetriebsstrom','Heizkostenabrechnungsservice','Wasserzähler / Zählermiete','Wartung Feuerlöscher','Dachrinnenreinigung','Wartung Lüftungsanlage','Wartung Hebeanlage','Gemeinschaftswaschanlage','Sonstige Betriebskosten','CO₂-Gutschrift (Vermieteranteil)','Fernwärme','Brennstoffkosten','Wärmepumpenstrom','Wartung Wasseraufbereitung','Wartung Gemeinschaftsantenne','Glasfaserbereitstellungsentgelt']},
     {id:'nicht_umlagefaehig',title:'Nicht umlagefähige Kosten',positions:['Laufende Erhaltung','Erhaltung allgemein','Erhaltung aus Rücklage','Rücklagenentnahme','Verwaltervergütung','Beiratsaufwandsentschädigung','Kontoführungsgebühren','Mahngebühren','Raumkosten Eigentümerversammlung','Gerichts- und Anwaltskosten','Honorare Sachverständige','Instandsetzung / Reparaturen','Modernisierung','Sonderumlage','Verwaltungskosten','Bankzinsen / Finanzierungskosten','Rechtsberatung','Versicherungsschäden – Selbstbeteiligung','Anschaffungs- und Erneuerungskosten','Nicht umlagefähiger Hausmeisteranteil','CO₂-Kosten (Vermieteranteil)']},
     {id:'ruecklage',title:'Zuführung zur Erhaltungsrücklage',positions:['Zuführung zur Erhaltungsrücklage']},
     {id:'einnahmen',title:'Einnahmen / Gutschriften',positions:['Waschgeld','Zinsen','Zinsen Festgeld','Erstattungen','Sonstige Einnahmen','Versicherungserstattungen','Mieteinnahmen Gemeinschaftseigentum','Energieeinspeisevergütung']}
    ];
    // User-defined defaults are shared by all objects in this browser.
    const customPositionStorageKey = 'nic-settlement-custom-positions-v1';
    let customPositions = [];
    try {
     const records = JSON.parse(localStorage.getItem(customPositionStorageKey) || '[]');
     if (Array.isArray(records)) for (const record of records) {
      const section = standardSections.find(item => item.id === record?.category);
      if (!section || typeof record.label !== 'string' || !record.label.trim() ||
          !['Wohnfläche','Wohneinheit','MEA','Verbrauch','Direktzuordnung','Objektfläche','Objektfläche der Verwaltungseinheit','Personenanzahl','Personentage','Stellplätze'].includes(record.key)) continue;
      const label = record.label.trim();
      if (section.positions.some(name => name.toLocaleLowerCase('de') === label.toLocaleLowerCase('de'))) continue;
      section.positions.push(label);
      customPositions.push({category:section.id,label,key:record.key,origin:record.origin==='learned'?'learned':'manual'});
     }
    } catch {}
    let positionSuggestionId=0;
    function createPositionSuggestions(input, names) {
     const list = document.createElement('div');
     list.className = 'position-suggestions';
     list.id = 'position-suggestions-' + (++positionSuggestionId);
     list.setAttribute('role', 'listbox');
     list.setAttribute('aria-label', 'Kostenpositionen');
     input.setAttribute('role', 'combobox');
     input.setAttribute('aria-autocomplete', 'list');
     input.setAttribute('aria-controls', list.id);
     let active = -1;

     function close() {
      list.hidden = true;
      active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
     }
     function show(filterValue = false) {
      close();
      const filter = filterValue === true ? input.value.trim().toLocaleLowerCase('de') : '';
      const matches = names.filter(name => name.toLocaleLowerCase('de').includes(filter));
      list.replaceChildren(...matches.map((name, index) => {
       const option = document.createElement('div');
       option.id = list.id + '-' + index;
       option.setAttribute('role', 'option');
       option.setAttribute('aria-selected', 'false');
       option.textContent = name;
       return option;
      }));
      list.scrollTop = 0;
      list.hidden = !matches.length;
      input.setAttribute('aria-expanded', String(!list.hidden));
     }
     function select(option) {
      input.value = option.textContent;
      close();
      input.dispatchEvent(new Event('change', { bubbles: true }));
     }
     close();
     input.addEventListener('focus', show);
     input.addEventListener('click', () => { if (list.hidden) show(); });
     input.addEventListener('input', () => show(true));
     input.addEventListener('blur', close);
     list.addEventListener('mousedown', event => {
      if (event.target.closest('[role="option"]')) event.preventDefault();
     });
     list.addEventListener('click', event => {
      const option = event.target.closest('[role="option"]');
      if (option) select(option);
     });
     input.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape' && !list.hidden) {
       event.preventDefault();
       close();
      } else if (event.key === 'Enter' && active >= 0) {
       event.preventDefault();
       select(list.children[active]);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
       if (list.hidden) show(true);
       if (list.hidden) return;
       event.preventDefault();
       list.children[active]?.setAttribute('aria-selected', 'false');
       const next = event.key === 'ArrowDown' ? active + 1 : Math.max(active, 0) - 1;
       active = (next < 0 ? list.children.length - 1 : next % list.children.length);
       const option = list.children[active];
       option.setAttribute('aria-selected', 'true');
       input.setAttribute('aria-activedescendant', option.id);
       option.scrollIntoView({ block: 'nearest' });
      }
     });
     return list;
    }
    function makePositionRow(sectionId,label,canRemove=true){
     const tr=document.createElement('tr');tr.className='review-position-row';tr.dataset.category=sectionId;
     const removeButton=canRemove?'<button class="remove-position" type="button" aria-label="Position löschen" title="Position löschen">×</button>':'';
     tr.innerHTML='<td><input class="review-input review-position" aria-label="Position" value="'+label.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'"></td><td><select class="review-input review-key" aria-label="Verteilerschlüssel"><option value="Objektvorgabe" selected>Objektvorgabe</option></select></td><td><input class="review-input review-money" aria-label="Gesamtbetrag" inputmode="decimal"></td><td><input class="review-input review-base" aria-label="Gesamtverteiler" inputmode="decimal"></td><td><input class="review-input review-share" aria-label="Ihr Anteil" inputmode="decimal"></td><td><input class="review-input review-result" aria-label="Ihr Betrag" inputmode="decimal"></td><td class="position-action-cell">'+removeButton+'</td>';
     const input=tr.querySelector('.review-position');
     const suggestions = createPositionSuggestions(input, standardSections.find(section => section.id === sectionId).positions);
     input.placeholder = 'Auswählen oder frei eingeben';
     const keyField = tr.querySelector('.review-key');
     for (const key of allocationKeys) keyField.add(new Option(allocationKeyLabel(key), key));
     const noteGroup = document.createElement('div');
     noteGroup.className = 'position-note';
     const noteToggle = document.createElement('button');
     noteToggle.type = 'button';
     noteToggle.className = 'position-note-toggle';
     noteToggle.textContent = '+';
     noteToggle.setAttribute('aria-label','Hinweis bearbeiten');
     noteToggle.setAttribute('aria-expanded','false');
     const noteField = document.createElement('input');
     noteField.type = 'text';
     noteField.className = 'review-note';
     noteField.setAttribute('aria-label', 'Hinweis zur Kostenposition');
     noteField.placeholder = 'Hier eine Info eingeben!';
     noteField.maxLength = 20;
     noteField.hidden = true;
     const closeNote = () => {
      if(noteField.hidden)return;
      noteField.value=noteField.value.trim();
      const status=document.createElement('span');
      if(!saveDraft(status,'')){window.alert(status.textContent);return;}
      noteField.hidden=true;
      noteToggle.setAttribute('aria-expanded','false');
     };
     noteToggle.addEventListener('click',()=>{
      if(!noteField.hidden){closeNote();return;}
      noteField.hidden=false;
      noteToggle.setAttribute('aria-expanded','true');
      noteField.focus();
     });
     noteField.addEventListener('blur',closeNote);
     noteField.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();closeNote();noteToggle.focus();}
     });
     const positionControls=document.createElement('div');
     positionControls.className='position-controls';
     input.before(positionControls);
     positionControls.append(input,suggestions,noteGroup);
     noteGroup.append(noteToggle,noteField);
     for (const cell of tr.cells) {
      const control = cell.firstElementChild;
      cell.dataset.label = control?.getAttribute('aria-label') || control?.querySelector('.review-position')?.getAttribute('aria-label') || '';
      if (control?.matches('.review-money,.review-result')) {
       const money = document.createElement('div');
       money.className = 'position-money-field';
       control.before(money);
       money.append(control);
      }
      if(!cell.classList.contains('position-action-cell')){
       const slot=document.createElement('div');slot.className='review-confirmation-slot';cell.append(slot);
      }
     }
     return tr;
    }
    function setPositionSectionExpanded(sectionId, expanded){
     const body=root.getElementById('positionTemplateBody');
     if(!body)return;
     if(expanded) for(const section of standardSections) {
      if(section.id!==sectionId) setPositionSectionExpanded(section.id,false);
     }
     body.classList.toggle('collapsed-'+sectionId,!expanded);
     const toggle=body.querySelector('[data-toggle-position-section="'+sectionId+'"]');
     if(toggle)toggle.setAttribute('aria-expanded',String(expanded));
    }
    function prepareManualTemplate(){
     // Keep existing/imported rows intact and never re-add deliberately removed rows.
     if(!reviewRows().length){
      const object=objectByName(byId('objectName').value);
      for(const section of standardSections){
       for(const label of section.positions){
        const row=insertPosition(section.id,label);
        const mapKey=section.id+'|'+normalizedLabel(label);
        const key=object?.allocationMapping?.[mapKey]??defaultObjectKeys.get(mapKey);
        if(allocationKeys.includes(key))row.querySelector('.review-key').value=key;
        applyPositionAllocation(row);
       }
      }
      setPositionSectionExpanded(standardSections[0].id,true);
     }
     manualTemplatePrepared=true;
     updateSubtotals();
    }
    function renderStandardTemplate(){
     manualTemplatePrepared=false;
     const body=root.getElementById('positionTemplateBody');if(!body)return;body.innerHTML='';
     standardSections.forEach(section=>{
      const heading=document.createElement('tr');heading.className='group-row';
      const cell=heading.insertCell();cell.colSpan=7;
      const toggle=document.createElement('button');toggle.type='button';toggle.className='position-section-toggle';toggle.dataset.togglePositionSection=section.id;
      const title=document.createElement('span');title.textContent=section.title;
      const symbol=document.createElement('span');symbol.className='position-section-symbol';symbol.setAttribute('aria-hidden','true');
      title.className='section-summary-title';
      const total=document.createElement('span');total.className='section-summary-total';total.dataset.label='Gesamtbetrag';
      const share=document.createElement('span');share.className='section-summary-share';share.dataset.label='Ihr Betrag';
      toggle.append(title,total,share,symbol);cell.append(toggle);body.appendChild(heading);
      setPositionSectionExpanded(section.id,false);
      // Standard positions are available as suggestions instead of empty rows.
      const subtotal=document.createElement('tr');subtotal.className='subtotal-row';subtotal.dataset.subtotal=section.id;
      subtotal.innerHTML='<td colspan="2">Zwischensumme</td><td class="subtotal-total"></td><td></td><td></td><td class="subtotal-share"></td><td class="position-action-cell"></td>';body.appendChild(subtotal);
      const add=document.createElement('tr');add.className='add-row';add.dataset.positionSection=section.id;add.innerHTML='<td colspan="7"><button class="btn soft" type="button" data-add-position="'+section.id+'">＋ Weitere Position hinzufügen</button></td>';body.appendChild(add);
     });
     const grand=document.createElement('tr');grand.className='subtotal-row grand-total-row';grand.innerHTML='<td colspan="2">Gesamtsumme</td><td class="grand-total"></td><td></td><td></td><td class="grand-share"></td><td class="position-action-cell"></td>';body.appendChild(grand);
     updateSubtotals();
    }
    function parseGermanNumber(value){const normalized=String(value??'').trim().replace(/\s*€$/,'').replace(/\./g,'').replace(',','.').replace('−','-');const number=Number(normalized);return Number.isFinite(number)?number:0}
    function validReviewNumber(value){return /^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(String(value??'').trim())}
    function formatReviewMoney(input){if(validReviewNumber(input.value))input.value=germanMoney(parseGermanNumber(input.value)).replace(' €','')}
    function sumDisplay(rows,selector,total){return rows.some(row=>validReviewNumber(row.querySelector(selector)?.value))?germanMoney(total):''}
    function germanMoney(value){return Number(value||0).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'}
    function reviewRows(){return [...root.querySelectorAll('#unitReviewTable tbody tr.review-position-row')]}
    function recalculateReviewRow(row){
     const amount=parseGermanNumber(row.querySelector('.review-money')?.value);
     const base=parseGermanNumber(row.querySelector('.review-base')?.value);
     const share=parseGermanNumber(row.querySelector('.review-share')?.value);
     const result=row.querySelector('.review-result');
     const fields=['money','base','share'].map(name=>row.querySelector('.review-'+name));
     if(base>0&&fields.every(field=>validReviewNumber(field.value))){
      result.value=germanMoney(amount*share/base).replace(' €','');
      result.dataset.calculated='true';
     }else if(result.dataset.calculated){result.value='';delete result.dataset.calculated}
    }
    function saveReviewedPositions() {
     refreshPositionAllocations();
     const status = byId('positionReviewStatus');
     const reviewedFields = [];
     for (const row of reviewRows()) {
      const [name, , total, , , result] = valuesOf(row);
      if (!total.trim() && !result.trim()) continue;
      if(normalizedLabel(name)==='co2gutschriftvermieteranteil'&&[total,result].some(value=>validReviewNumber(value)&&parseGermanNumber(value)>0)){
       status.textContent='CO₂-Gutschrift bitte als negativen Betrag erfassen. Nur abziehen, wenn der Vermieteranteil noch nicht in den Heizkosten berücksichtigt wurde.';status.focus();return false;
      }
      const billable = row.dataset.category === 'umlagefaehig';
      if (!name.trim() || (total.trim() && !validReviewNumber(total)) ||
          ((billable || result.trim()) && !validReviewNumber(result))) {
       setPositionSectionExpanded(row.dataset.category, true);
       status.textContent = (name.trim() || 'Position ohne Bezeichnung') + ' · Bitte Bezeichnung und Beträge vervollständigen.';
       status.focus();
       return false;
      }
      reviewedFields.push(...row.querySelectorAll('.review-input[aria-invalid="true"]'));
     }
     reviewedFields.forEach(input => input.removeAttribute('aria-invalid'));
     if (!saveDraft(status, '')) {
      reviewedFields.forEach(input => input.setAttribute('aria-invalid', 'true'));
      status.focus();
      return false;
     }
     completeWizardStep(2);
     reviewedFields.forEach(input => input.closest('td')?.querySelector('.confirm-review-field')?.remove());
     return true;
    }
    function updateSubtotals(){
     standardSections.forEach(section=>{
      const rows=reviewRows().filter(row=>row.dataset.category===section.id);
      const total=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-money')?.value),0);
      const share=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-result')?.value),0);
      const subtotal=root.querySelector('[data-subtotal="'+section.id+'"]');
      const totalText=sumDisplay(rows,'.review-money',total),shareText=sumDisplay(rows,'.review-result',share);
      if(subtotal){subtotal.querySelector('.subtotal-total').textContent=totalText;subtotal.querySelector('.subtotal-share').textContent=shareText}
      const toggle=root.querySelector('[data-toggle-position-section="'+section.id+'"]');
      if(toggle){toggle.querySelector('.section-summary-total').textContent=totalText;toggle.querySelector('.section-summary-share').textContent=shareText}
     });
     const rows=reviewRows();
     schedulePositionLayout();
     const grandTotal=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-money')?.value),0);
     const grandShare=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-result')?.value),0);
     const grandRow=root.querySelector('.grand-total-row');
     if(grandRow){grandRow.querySelector('.grand-total').textContent=sumDisplay(rows,'.review-money',grandTotal);grandRow.querySelector('.grand-share').textContent=sumDisplay(rows,'.review-result',grandShare)}
    }
    function syncBillingPeriodFields(){
     const year=String(root.getElementById('wizardYear')?.value||'').trim();
     const wegFrom=root.getElementById('wizardFrom');
     const wegTo=root.getElementById('wizardTo');
     const tenantFrom=root.getElementById('tenantFrom');
     const tenantTo=root.getElementById('tenantTo');
     if(!/^\d{4}$/.test(year)){
      if(wegFrom)wegFrom.value='';if(wegTo)wegTo.value='';
      if(tenantFrom&&!tenantFrom.dataset.userEdited)tenantFrom.value='';
      if(tenantTo&&!tenantTo.dataset.userEdited)tenantTo.value='';
      return;
     }
     if(wegFrom&&!wegFrom.dataset.userEdited)wegFrom.value=year+'-01-01';
     if(wegTo&&!wegTo.dataset.userEdited)wegTo.value=year+'-12-31';
     if(tenantFrom&&!tenantFrom.dataset.userEdited)tenantFrom.value=year+'-01-01';
     if(tenantTo&&!tenantTo.dataset.userEdited)tenantTo.value=year+'-12-31';
    }
    root.getElementById('wizardYear')?.addEventListener('input',syncBillingPeriodFields);
    root.getElementById('wizardYear')?.addEventListener('change',syncBillingPeriodFields);
    ['tenantFrom','tenantTo','wizardFrom','wizardTo'].forEach(id=>root.getElementById(id)?.addEventListener('input',event=>{event.target.dataset.userEdited='true'}));
    let positionLayoutFrame = 0;
    renderStandardTemplate();
    root.getElementById('unitReviewTable')?.addEventListener('input',event=>{
     const row=event.target.closest('.review-position-row');
     if(row){
      if(event.target.matches('.review-base,.review-share')){delete event.target.dataset.autoValue;event.target.dataset.manualValue='true'}
      if(event.target.matches('.review-result'))delete event.target.dataset.calculated;
      else if(!event.target.matches('.review-key,.review-position,.review-note'))recalculateReviewRow(row);
     }
     updateSubtotals();
    });
    root.getElementById('unitReviewTable')?.addEventListener('change',event=>{
     const row=event.target.closest('.review-position-row');
     if(row&&event.target.matches('.review-key,.review-position'))applyPositionAllocation(row,event.target.matches('.review-key'));
     if(row&&event.target.matches('.review-money,.review-result'))formatReviewMoney(event.target);
     updateSubtotals();
    });
    root.getElementById('unitReviewTable')?.addEventListener('click',event=>{
     const sectionToggle=event.target.closest('[data-toggle-position-section]');
     if(sectionToggle){setPositionSectionExpanded(sectionToggle.dataset.togglePositionSection,sectionToggle.getAttribute('aria-expanded')!=='true');return}
     const removeButton=event.target.closest('.remove-position');
     if(removeButton){invalidateWizardSteps(2);removeButton.closest('.review-position-row')?.remove();updateSubtotals();return}
     const button=event.target.closest('[data-add-position]');if(!button)return;
     const sectionId=button.dataset.addPosition;
     setPositionSectionExpanded(sectionId,true);
     const row=makePositionRow(sectionId,'',true);root.querySelector('[data-subtotal="'+sectionId+'"]').before(row);applyPositionAllocation(row);row.querySelector('.review-position').focus();
    });
    function reportSection(title) {
     const heading = document.createElement('h2');
     heading.className = 'a4-section';
     heading.textContent = title;
     return heading;
    }
    function prepareReportHeader(doc, subtitle, includeUnit = true) {
     doc.classList.add('settlement-report');
     const header = doc.querySelector('.a4-head');
     header.querySelector('.a4-meta')?.remove();
     const oldTitle = header.querySelector('h2');
     if (oldTitle) {
      const title = document.createElement('h1');
      title.textContent = 'Betriebskosten';
      oldTitle.replaceWith(title);
     }
     const [description, address] = header.querySelectorAll('p');
     description.textContent = subtitle;
     const fields = ['objectName','objectStreet','objectPostal','objectCity'];
     if (includeUnit) fields.push('reviewUnit');
     address.textContent = fields.map(id => byId(id).value).filter(Boolean).join(' · ');
    }
    function appendReportSummary(target, role, name, period, total, paid) {
     const details = document.createElement('p');
     const displayDate = day => segmentDate(day).split('-').reverse().join('.');
     const dates = period ? displayDate(period.start) + ' – ' + displayDate(period.end) : 'Offen';
     details.textContent = role + ': ' + name + ' · Abrechnungszeitraum: ' + dates +
      ' / Anzahl Tage: ' + (period ? period.end - period.start + 1 : 'Offen');
     target.append(details);
     const balance = total === null || paid === null ? null : paid - total;
     const amount = value => value === null ? 'Offen' : germanMoney(value / 100);
     appendBillingDetails(target, [
      ['Ihre Gesamtkosten', amount(total)],
      ['Ihre Vorauszahlung', amount(paid)],
      [balance > 0 ? 'Ihr Guthaben' : balance < 0 ? 'Ihre Nachzahlung' : balance === 0 ? 'Ausgeglichen' : 'Nachzahlung / Guthaben',
       amount(balance === null ? null : Math.abs(balance))]
     ]);
     target.lastElementChild.classList.add('settlement-totals');
    }
    function appendReportDistribution(target) {
     target.append(reportSection('Angaben zur Verteilung'));
     appendBillingDetails(target, [
      ['Wohnfläche gesamt', byId('billingObjectArea').value],
      ['Ihre Wohnfläche', byId('billingUnitArea').value],
      ['Einheiten gesamt', byId('billingObjectUnits').value],
      ['Ihre Einheit', billingUnitRecord() ? '1' : ''],
      ['Miteigentumsanteil gesamt', byId('billingObjectShare').value],
      ['Ihr Miteigentumsanteil', byId('billingUnitShare').value]
     ]);
     target.lastElementChild.classList.add('settlement-distribution');
    }
    function appendPositionTables(target, sections, amountForRow) {
     const source = byId('unitReviewTable');
     const columns = [...source.tHead.rows[0].cells].slice(0, -1).map(cell => cell.textContent);
     columns.splice(1, 0, 'Hinweis');
     columns.splice(2, 3, 'Schlüssel', 'Gesamtkosten', 'Gesamtanteil');
     const allRows = [];
     let lastBody;
     function tableWithHeader() {
      const table = document.createElement('table');
      table.className = 'a4-table';
      const row = table.createTHead().insertRow();
      for (const caption of columns) {
       const cell = document.createElement('th');
       cell.scope = 'col';
       cell.textContent = caption;
       row.append(cell);
      }
      return table;
     }
     function addValues(row, values) {
      values.forEach((value, index) => {
       const cell = row.insertCell();
       cell.textContent = value;
       if (index >= 3) cell.className = 'num';
      });
     }
     function addTotal(body, label, rows) {
      const row = body.insertRow();
      row.className = 'total';
      const sum = index => {
       const values = rows.map(values => values[index]);
       if (values.includes('Offen')) return 'Offen';
       const amounts = values.filter(value => validReviewNumber(value.replace(/ €$/, '')));
       return amounts.length ? germanMoney(amounts.reduce((total, value) => total + Math.round(parseGermanNumber(value) * 100), 0) / 100) : '';
      };
      addValues(row, [label, sum(3), '', '', sum(6)]);
      row.cells[0].colSpan = 3;
      for (const cell of [...row.cells].slice(1)) cell.className = 'num';
     }
     for (const {id, title} of sections) {
      const rows = reviewRows().filter(row => row.dataset.category === id &&
       (row.querySelector('.review-money').value.trim() || row.querySelector('.review-result').value.trim()));
      if (!rows.length) continue;
      const table = tableWithHeader();
      const body = table.createTBody();
      const values = rows.map(row => {
       const [name, key, total, base, part, raw] = valuesOf(row);
       const amount = id === 'umlagefaehig' && amountForRow ? amountForRow(row) : raw;
       return [name, row.querySelector('.review-note').value.trim(), allocationKeyLabel(key),
        total && total + ' €', base, part, amount && (amount === 'Offen' ? amount : amount + ' €')];
      });
      for (const cells of values) addValues(body.insertRow(), cells);
      addTotal(body, 'Zwischensumme', values);
      allRows.push(...values);
      lastBody = body;
      target.append(reportSection(title), table);
     }
     if (lastBody) addTotal(lastBody, 'Gesamtsumme', allRows);
    }
    root.querySelectorAll('[data-preview-mode]').forEach(button=>button.addEventListener('click',()=>{const mode=button.dataset.previewMode;previewOverlay?.classList.toggle('tenant-mode',mode==='tenant');previewOverlay?.classList.toggle('landlord-mode',mode==='landlord');root.querySelectorAll('[data-preview-mode]').forEach(item=>item.classList.toggle('active',item===button))}));
    root.getElementById('closePreview').addEventListener('click', () => previewOverlay.classList.remove('open'));
    root.addEventListener('keydown', event => {
     if (event.key === 'Escape' && previewOverlay.classList.contains('open')) byId('closePreview').click();
    });

    const byId = id => root.getElementById(id);
    
    function flagReviewField(input) {
     const slot=input.closest('td')?.querySelector('.review-confirmation-slot');
     if(!slot||slot.querySelector('.confirm-review-field'))return;
     input.setAttribute('aria-invalid', 'true');
     const label = input.getAttribute('aria-label');
     const button = action('Geprüft', () => {
      if (!input.value.trim() || (input.classList.contains('review-key') && input.value === 'Objektvorgabe')) {
       input.focus();
       return;
      }
      input.removeAttribute('aria-invalid');
      input.focus();
      button.remove();
     });
     button.classList.add('confirm-review-field');
     button.setAttribute('aria-label', label + ' mit dem Original abgeglichen');
     button.title = 'Nach dem Abgleich mit dem Original bestätigen';
     slot.append(button);
    }
    
    const positionFields = ['position','key','money','base','share','result'];
    const valuesOf = row => positionFields.map(field => row.querySelector('.review-' + field).value);
    const insertPosition = (category, name) => {
     const row = makePositionRow(category, name, true);
     root.querySelector('[data-subtotal="' + category + '"]').before(row);
     return row;
    };
    function normalizedLabel(value) {
     return value.toLowerCase().replace(/₂/g,'2').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
    }
    function cleanWegPositionName(value) {
     let name=String(value??'').trim();
     name=name.replace(/^(?:(?:[©®™•●▪◦*|]+|[A-Za-z][0-9]+|[0-9][A-Za-z])\s+)+/u,'').trim();
     // Remove detached account / cost-centre / sequence codes, not numbers within a description.
     const leadingCode=/^\d+(?:[._/]\d+)*(?:[.)])?(?:\s+[/|:–—-]\s*|\s*[:|–—]\s*|\s+|\.(?=\p{L}))/u;
     while(leadingCode.test(name)){
      // Preserve numeric compounds and meaningful leading quantities (e.g. 24 Stunden, 2 Aufzüge).
      if(/^\d+\s+(?:stunden?|tage?|monate?|jahre?|aufzüge?|aufzuege?|wohnungen?|einheiten?|personen?|mal|m²|m2|kg|liter)\b/iu.test(name))break;
      const next=name.replace(leadingCode,'').trim();
      if(!next||!/\p{L}/u.test(next))break;
      name=next;
     }
     return name;
    }
    function validateWegPositionName(value, category) {
     let name=String(value??'').normalize('NFC').trim().replace(/\s+/gu,' ');
     // Strip detached OCR marks and allocation-unit fragments, never letters within a word.
     name=cleanWegPositionName(name.replace(/^[^\p{L}\p{N}]+/u,'').trim()).replace(/\s+m\s+[?²2^]+$/iu,'').trim();
     const edgeNoise=/^(?:[^\p{L}\p{N}]+|[O0o]{1,3}|[\p{L}]\d+|\d+[\p{L}]|[\p{L}][?©®_@]+|[mM]\s*[?²2^]+)$/u;
     let tokens=name.split(' ');
     while(tokens.length>1&&edgeNoise.test(tokens[0]))tokens.shift();
     while(tokens.length>1&&edgeNoise.test(tokens.at(-1)))tokens.pop();
     name=tokens.join(' ').replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s*[?©®™_@•●▪◦*|]+$/u,'').trim();
     if(!/^\p{L}{4}/u.test(name)||!/[\p{L}\p{N})]$/u.test(name))return '';
     if(!/^[\p{L}\p{N}\p{M} .,/&()+–—-]+$/u.test(name))return '';
     if(/^laufende Erhaltung Haus [A-Z]$/i.test(name))return name;
     const known=standardSections.filter(section=>!category||section.id===category).flatMap(section=>section.positions);
     const exact=known.find(label=>normalizedLabel(label)===normalizedLabel(name));
     if(exact)return exact;
     // Reject remaining mixed letter/digit fragments; known catalogue names are already accepted.
     if(/(?:^|\s)(?:\p{L}\d+|\d+\p{L}|\p{L})(?=\s|$)/u.test(name))return '';
     if(!/\p{L}{3}\)?$/u.test(name))return '';
     return name;
    }
    const wegAliases={
     umlagefaehig:{hausmeisterdienst:'Hausmeister',hausmeisterkosten:'Hausmeister',hauswart:'Hausmeister',hauswartkosten:'Hausmeister',hauswartservice:'Hausmeister',treppenhausreinigung:'Gebäudereinigung',flurreinigung:'Gebäudereinigung',gemeinschaftsflachenreinigung:'Gebäudereinigung',allgemeinstrom:'Beleuchtung',hausstrom:'Beleuchtung',abfallentsorgung:'Müllgebühren',mullbeseitigung:'Müllgebühren',abwasser:'Entwässerung',schmutzwasser:'Entwässerung',grunflachenpflege:'Gartenpflege',wohngebaudeversicherung:'Gebäudeversicherung',gartenpflegekosten:'Gartenpflege',winterdienstkosten:'Winterdienst',strassenreinigungskosten:'Straßenreinigung',muellabfuhr:'Müllgebühren',mullabfuhr:'Müllgebühren',muellgebuehren:'Müllgebühren',gebaudeversicherung:'Gebäudeversicherung',gebaeudeversicherung:'Gebäudeversicherung',gebaeudereinigung:'Gebäudereinigung'},
     nicht_umlagefaehig:{verwalterhonorar:'Verwaltervergütung',verwaltungskosten:'Verwaltervergütung',verwaltergebuhren:'Verwaltervergütung',verwaltergebuehren:'Verwaltervergütung',verwalterverguetung:'Verwaltervergütung',kontofuhrungsgebuhren:'Kontoführungsgebühren',kontofuehrungsgebuehren:'Kontoführungsgebühren'}
    };
    function wegLabelMatch(name,category,object){
     const catalog=standardSections.find(x=>x.id===category)?.positions||[];
     const key=normalizedLabel(name);
     const learned=object?.ocrPositionAliases?.[category+'|'+key];
     if(category==='umlagefaehig'&&/^(?:co2gutschrift(?:vermieteranteil)?|co2kostengutschrift|gutschriftco2(?:kosten)?|co2erstattung|erstattungco2kosten)$/.test(key))return {name:'CO₂-Gutschrift (Vermieteranteil)'};
     const exact=catalog.find(x=>normalizedLabel(x)===key);
     if(exact)return {name:exact};
     if(learned&&catalog.includes(learned))return {name:learned};
     const alias=wegAliases[category]?.[key];
     if(alias&&catalog.includes(alias))return {name:alias};
     // Only suggest close spelling variants; never automatically merge them.
     const distance=(a,b)=>{let d=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const n=[i];for(let j=1;j<=b.length;j++)n[j]=Math.min(n[j-1]+1,d[j]+1,d[j-1]+(a[i-1]===b[j-1]?0:1));d=n;}return d[b.length];};
     const near=catalog.filter(x=>key.length>=7&&distance(key,normalizedLabel(x))<=1);
     return {name,suggestion:near.length===1?near[0]:''};
    }
    function attachWegLabelReview(row){
     const input=row.querySelector('.review-position');
     if(!row.dataset.ocrOriginal)return;
     input.title='Original im Beleg: '+row.dataset.ocrOriginal;
     if(row.dataset.ocrValues){try{const v=JSON.parse(row.dataset.ocrValues);for(const [field,key] of [['money','total'],['base','base'],['share','part'],['result','share'],['key','key']]){const el=row.querySelector('.review-'+field);if(el&&v[key])el.title='Original im Beleg: '+v[key];}}catch{}}
     if(input.dataset.ocrReviewAttached)return;
     input.dataset.ocrReviewAttached='true';
     input.addEventListener('change',()=>{
      const catalog=standardSections.find(x=>x.id===row.dataset.category)?.positions||[];
      if(!catalog.includes(input.value))return;
      input.removeAttribute('aria-invalid');
      input.closest('td')?.querySelector('.confirm-review-field')?.remove();
      const object=savedObjects.find(x=>x.id===byId('objectMatch').value)||objectByName(byId('objectName').value);
      const cleaned=validateWegPositionName(cleanWegPositionName(row.dataset.ocrOriginal),row.dataset.category);
      if(!object||!cleaned||normalizedLabel(cleaned)===normalizedLabel(input.value))return;
      if(!window.confirm('Diese Zuordnung für zukünftige Importe dieses Objekts merken?'))return;
      const previous=object.ocrPositionAliases;
      object.ocrPositionAliases={...previous,[row.dataset.category+'|'+normalizedLabel(cleaned)]:input.value};
      const status=document.createElement('span');
      if(!saveDraft(status,'')){object.ocrPositionAliases=previous;window.alert(status.textContent);}
     });
    }
    function applyLearnedWegLabels(object){
     for(const row of reviewRows()){
      const input=row.querySelector('.review-position'),original=row.dataset.ocrOriginal;
      if(!original||input.value!==row.dataset.ocrInitial)continue;
      const cleaned=validateWegPositionName(cleanWegPositionName(original),row.dataset.category);if(!cleaned)continue;
      const match=wegLabelMatch(cleaned,row.dataset.category,object);
      if(match.name!==input.value){input.value=match.name;row.dataset.ocrInitial=match.name;}
     }
    }
    // Recognize report boundaries independently of OCR account numbers and Roman section numbering.
    function wegExcludedHeading(line){
     const raw=String(line??'').trim();
     const heading=normalizedLabel(raw.replace(/^(?:[IVXLCDM]+|\d+)[.)]\s*/i,''));
     if(/^(?:umbuchungen|umbuchungzwischen|umbuchungenzwischen|finanzkonten|geldbewegungen|kontenentwicklung|vermogensbericht|vermogensaufstellung|gesamtjahresabrechnung|jahresgesamtabrechnung|gesamtabrechnung|einzelwirtschaftsplan|wirtschaftsplan|kontenblatt|kontoauszug|entwicklungder(?:erhaltungs|instandhaltungs)rucklage|einnahmenausgabenrechnung)/.test(heading))return true;
     return false;
    }
    function selectWegPages(pages,starts=[0]){
     const selected=[];let active=false;
     for(let i=0;i<pages.length;i++){
      if(starts.includes(i))active=false;
      const text=String(pages[i]??'');
      const lines=text.split(/\r?\n/).map(normalizedLabel).filter(Boolean);
      const top=lines.slice(0,20),header=top.join('');
      const individual=top.some(x=>/^(?:(?:weg|wohngeld|hausgeld|jahres)*einzel(?:jahres)?abrechnung)(?:$|fur|vom|20|der|wohnung|einheit|seite|abrechnungszeitraum)/.test(x))||
       /(?:wohngeld|hausgeld|jahres)einzel(?:jahres)?abrechnung|einzeljahresabrechnung/.test(header);
      const other=top.some(x=>/^(?:gesamtjahresabrechnung|jahresgesamtabrechnung|gesamtabrechnung|wirtschaftsplan|vermogen(?:sbericht|saufstellung)|heizkostenabrechnung|einzelwirtschaftsplan|kontenblatt|kontoauszug|entwicklungder(?:erhaltungs|instandhaltungs)rucklage)/.test(x));
      const excluded= text.split(/\r?\n/).slice(0,20).some(wegExcludedHeading);
      if((other||excluded)&&!individual){active=false;continue;}
      const joined=lines.join('');
      const personal=/ihr(?:e[rsn]?)?(?:anteil|betrag|kosten)|anteilder(?:wohnung|einheit)|wohnungsanteil|einzelbetrag/.test(joined);
      const distributor=/verteilerschlussel|umlageschlussel|gesamtverteiler|verteilungs(?:schlussel|massstab)|verteiler|umlagebasis/.test(joined);
      const cost=/nichtumlagefahig|umlagefahig|kostennichtumlag|kostenumlag|erhaltungsrucklage|instandhaltungsrucklage|einnahmen|gutschriften/.test(joined);
      const amounts=/(?:\d,\d{2})(?:\s*(?:€|EUR))?/i.test(text);
      const tableEvidence=personal&&distributor&&cost&&amounts;
      const continuation=cost&&amounts || personal&&distributor&&amounts;
      if(individual||tableEvidence){active=true;selected.push({index:i,text});}
      else if(active&&continuation)selected.push({index:i,text});
      else active=false;
     }
     return selected;
    }
    function extractRows(text, rejected=[]) {
     let category = '';
     const rows = [];
     const moneyPattern=/(?:^|\s)([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*$/;
     const keyPattern=/(?:\b(?:MEA|Miteigentumsanteil(?:e|en)?|Wohnfl(?:äche|aeche|\.?)|(?:Wohn|Nutz|Objekt|Gesamt)fl(?:äche|aeche)|Personentage|Personenanzahl|Personen|Stellpl(?:ätze|aetze|atz)|Garagen|Wohneinheit(?:en)?|Einheit(?:en)?|Verbrauch|Direktzuordnung|direkt\s+zugeordnet)\b|m²)/iu;
     function detectKey(value){
      if(/objektfl(?:äche|aeche)\s+(?:der\s+)?(?:verwaltungs)?einheit/i.test(value))return 'Objektfläche der Verwaltungseinheit';
      const match=value.match(keyPattern);if(!match)return '';
      const v=normalizedLabel(match[0]);
      if(/^(?:mea|miteigentumsanteil)/.test(v))return 'MEA';
      if(/^objektfl|^gesamtfl|^nutzfl/.test(v))return 'Objektfläche';
      if(/^personentage/.test(v))return 'Personentage';
      if(/^personen/.test(v))return 'Personenanzahl';
      if(/^stellpl|^garagen/.test(v))return 'Stellplätze';
      if(match[0]==='m²'||/^wohnfl/.test(v))return 'Wohnfläche';
      if(/einheit/.test(v))return 'Wohneinheit';
      if(v==='verbrauch')return 'Verbrauch';
      return 'Direktzuordnung';
     }
     for (const originalLine of text.split(/\r?\n/)) {
      const line=originalLine.replace(/\bm[?2](?=\s|$)/gi,'m²').replace(/([0-9])\s*=/g,'$1 = ').replace(/^(?:[NnIlOo0])\s+(?=(?:nicht\s+)?umlagefähige\s+Kosten\b)/i,'').trim();
      if(line==='NIC_DOCUMENT_BOUNDARY'){category='';continue;}
      if(wegExcludedHeading(line)){category='';continue;}
      const heading = normalizedLabel(cleanWegPositionName(line)).replace(/^\d+/, '');
      // A subtotal closes a cost block; a page carry-forward does not.
      if (/^(?:zwischensumme|summe|abrechnungssumme|saldo|gesamtbetrag|gesamtsumme|endbetrag|abrechnungssaldo|gesamtkosten|abrechnungsergebnis|nachzahlung|guthaben|vorauszahlungen|hausgeldzahlungen|wirtschaftsplan|vermogen(?:sbericht|saufstellung)|kontenblatt|kontoauszug|heizkostenabrechnung|entwicklungder(?:erhaltungs|instandhaltungs)rucklage|gesamtjahresabrechnung|gesamtabrechnung|jahresgesamtabrechnung)/.test(heading)) { category=''; continue; }
      if (/^(?:vortrag|ubertrag|seitenubertrag|gesamtverteiler|kontobezeichnung|kostenbezeichnung)/.test(heading)) continue;
      const hasAmount=/(?:\d,\d{2})(?:\s*(?:€|EUR))?\s*$/i.test(line);
      if (/^(?:nichtumlag|kostennichtumlag)/.test(heading)&&!hasAmount) { category = 'nicht_umlagefaehig'; continue; }
      if (/^(?:(?:ublicherweise)?umlag|kostenumlag)/.test(heading)&&!hasAmount) { category = 'umlagefaehig'; continue; }
      if (/^(?:erhaltungsrucklage|instandhaltungsrucklage|zufuhrungzur(?:erhaltungs|instandhaltungs)rucklage|beitragezurrucklage|rucklagen)$/.test(heading)) { category = 'ruecklage'; continue; }
      if (/^(?:einnahmen|ertrage|gutschriften|einnahmenundgutschriften)$/.test(heading)) { category = 'einnahmen'; continue; }
      if(!category){if(hasAmount)rejected.push(line);continue;}
      const cells=line.split(/€|\bEUR\b/i);
      let first,last,namePart,distribution='',total='',share='';
      if(cells.length>=2){
       first=cells[0].match(moneyPattern);
       last=cells.length>=3?cells.at(-2).match(moneyPattern):null;
       if(!first){if(hasAmount)rejected.push(line);continue;}
       namePart=cells[0].slice(0,first.index);
       distribution=last?(cells[1]||'').slice(0,last.index):(cells[1]||'');
       total=first[1];share=last?.[1]||'';
      }else{
       // Tables with a currency label in the header instead of each cell.
       const match=line.match(/^(.*?)\s+([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*$/);
       if(!match||!category){if(/\d[, .]\d{2}(?:\s*€|\s*$)/.test(line))rejected.push(line);continue;}
       const prefix=match[1];const amounts=[...prefix.matchAll(/(?:^|\s)([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?=\s|$)/g)];
       if(!amounts.length){if(hasAmount)rejected.push(line);continue;}
       const a=amounts[0];namePart=prefix.slice(0,a.index);distribution=prefix.slice(a.index+a[0].length);total=a[1];share=match[2];
      }
      const explicitKey=namePart.match(/\s+(?:(?:m[²2?]\s*)?Wohnfläche\s+(?:ges\.?|gesamt|\d+)|Abrechnung\s+Kalo|Mahngebühren|Wohneinheiten)\s*$/iu);
      const sourceKey=explicitKey?.[0].trim()||'';
      const external=/^Abrechnung\s+Kalo$/i.test(sourceKey);
      const key=(external?'':detectKey(sourceKey)||detectKey(namePart)||detectKey(distribution))||(/\s+m[?²2]\s*$/iu.test(namePart)?'Wohnfläche':'');
      // Remove an allocation-key column at the end of the name, not words inside the actual description.
      let name=cleanWegPositionName((explicitKey?namePart.slice(0,explicitKey.index):namePart).replace(/\s+Objektfl(?:äche|aeche)\s+(?:(?:der\s+)?Verwaltungseinheit|gesamt)\s*$/iu,'').replace(/\s+m[?²2]\s*$/iu,'').replace(/\s+(?:m[²2^]+\s+)?Wohnfläche\s+ges\.?\s*$/i,'').replace(/\s+(?:MEA|Miteigentumsanteil(?:e|en)?|Wohnfl(?:äche|aeche|\.?)|Nutzfläche|Objektfläche|Gesamtfläche|Personentage|Personenanzahl|Personen|Stellplätze|Stellplatz|Garagen|Wohneinheit(?:en)?|Einheit(?:en)?|Verbrauch|Direktzuordnung|m²)\s*$/iu,''));
      const originalName=namePart.trim();
      name=validateWegPositionName(name,category);
      if(!name){rejected.push(line);continue;}
      const n=normalizedLabel(name);
      if(/^(?:summe|zwischensumme|ubertrag|seitenubertrag|vortrag|gesamtsumme|abrechnungssumme|saldo|gesamtbetrag|kostenumlag|kostennichtumlag|beitragezurrucklage)/.test(n))continue;
      if(/^(?:zinsenfestgeld|festgeldzinsen|zinsertragefestgeld)$/.test(n))name='Zinsen Festgeld';
      else if(/^(?:waschgeld|waschmaschineneinnahmen|waschmaschinengeld)$/.test(n))name='Waschgeld';
      else if(/^(?:zufuhrungzur(?:erhaltungs|instandhaltungs)rucklage|beitragezur(?:erhaltungs|instandhaltungs)?rucklage)$/.test(n))name='Zuführung zur Erhaltungsrücklage';
      const candidates=standardSections.filter(section=>section.positions.some(label=>normalizedLabel(label)===normalizedLabel(name)));
      const canonicalSection=standardSections.find(section=>section.id===category)|| (candidates.length===1?candidates[0]:null);
      const canonicalName=canonicalSection?.positions.find(label=>normalizedLabel(label)===normalizedLabel(name));if(canonicalName)name=canonicalName;
      const match=wegLabelMatch(name,category);name=match.name;
      const block=category;
      const quantities=[...distribution.matchAll(/(?:^|\s)(\d+(?:\.\d{3})*(?:,\d+)?)(?=\s|$)/g)].map(m=>m[1]);
      rows.push({name,originalName,sourceKey,external,suggestion:match.suggestion||'',block,key,base:quantities.length>=1?quantities[0]:'',part:quantities.length===2?quantities[1]:'',total:total.replace('−','-'),share:share.replace('−','-')});
     }
     return rows;
    }
    function pdfTextLines(items) {
     const lines = [];
     for (const item of items) {
      if (typeof item.str !== 'string' || !item.str.trim() || !item.transform) continue;
      const [x, y] = item.transform.slice(4, 6);
      let line = lines.find(candidate => Math.abs(candidate.y - y) <= 2);
      if (!line) {
       line = {y, items: []};
       lines.push(line);
      }
      line.items.push({x, text: item.str.trim()});
     }
     return lines.sort((a, b) => b.y - a.y)
      .map(line => line.items.sort((a, b) => a.x - b.x).map(item => item.text).join(' ')).join('\n');
    }
    let ocrRunning = false;
    let ocrImportAudit = null;
    let activeOcrLogId=null;
    function renderOcrImportAudit(){
     if(!ocrImportAudit){activeOcrLogId=null;return;}
     if(!activeOcrLogId)activeOcrLogId=ocrImportAudit.logId||modelId();
     ocrImportAudit.logId=activeOcrLogId;
     const existing=importLogs.find(log=>log.id===activeOcrLogId);
     const name=existing?.name||importLogName(ocrImportAudit.fileInfo||'PDF / Bild');
     const entry={id:activeOcrLogId,name,type:'ocr',audit:JSON.parse(JSON.stringify(ocrImportAudit))};
     // Update the same entry throughout recognition, instead of creating one per progress event.
     saveImportLogs([entry,...importLogs.filter(log=>log.id!==entry.id)].slice(0,10));
     if(ocrRunning){logList.hidden=false;logToggle.textContent='−';logToggle.setAttribute('aria-expanded','true');}
    }
    function appendOcrLogDetail(detail,audit){
     const phase=audit.phase||'abgeschlossen';
     const lines=[audit.fileInfo||'',phase,audit.error||'',...(audit.recognitionLog||[]).map((e,i)=>'Bild '+(i+1)+': PaddleOCR – '+e.paddle+'; Gerät: '+(e.device||'unbekannt')+'; Reihenfolge: '+(e.order||[]).join(' → ')+'; Modelle: '+JSON.stringify(e.variants||{})+'; Tesseract – '+e.tesseract+'; übernommen: '+e.selected), (audit.imported||0)+' Positionen übernommen', (audit.rejected||[]).length+' nicht zugeordnete Betragszeilen', (audit.conflicts||0)+' Schlüsselkonflikte','Erkannte Gesamtbeträge: '+germanMoney(audit.total||0)+' · Ihr Betrag laut Beleg: '+germanMoney(audit.share||0)].filter(Boolean);
     for(const e of audit.recognitionLog||[])for(const [m,q] of Object.entries(e.quality||{}))lines.push(m+': '+q.rows+' Positionen, '+q.checked+' Summen geprüft, '+(q.issues.join('; ')||'keine Auffälligkeiten'));
     if(audit.verification){lines.push('Übernommenes Ergebnis: '+audit.verification.checked+' Summen geprüft · '+(audit.verification.issues.join('; ')||'keine Auffälligkeiten'));for(const [block,values] of Object.entries(audit.verification.references||{}))lines.push('Belegsumme '+block+': '+values.join(' / ')+' €');}
     const raw=audit.rawText||(audit.recognitionLog||[]).map(e=>[e.rawPaddle,e.rawTesseract].filter(Boolean).join('\n\n')).join('\n\n')||'Kein Text von den Erkennungssystemen zurückgegeben.';
     detail.id=audit.logId===activeOcrLogId?'ocrIntakeLog':'ocrLog-'+audit.logId;
     detail.append(makeImportEl('p',lines.join(' | ')));
     const output=document.createElement('textarea');output.readOnly=true;output.value=raw;output.setAttribute('aria-label','Vollständiger erkannter Belegtext');output.style.cssText='display:block;width:100%;box-sizing:border-box;min-height:220px;max-height:400px;overflow:auto;white-space:pre-wrap;font-size:13px';detail.append(output);
     const rejected=(audit.rejected||[]).join('\n'),proposals=audit.proposals?.length?JSON.stringify(audit.proposals,null,2):'';
     if(rejected){detail.append(makeImportEl('h4','Nicht zugeordnete Betragszeilen'));const pre=makeImportEl('pre',rejected);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';detail.append(pre);}
     if(proposals){const extra=document.createElement('details');extra.append(makeImportEl('summary','KI-Zweitprüfung · nur Vorschläge, keine automatische Buchung'));const pre=makeImportEl('pre',proposals);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';extra.append(pre);detail.append(extra);}
     detail.append(action('Importprotokoll herunterladen',()=>downloadImportLog(lines.join('\n')+'\n\n'+raw+'\n\nNicht zugeordnet:\n'+rejected+'\n\nZweitprüfung:\n'+proposals)));
    }
    let tableImportGeneration=0;
    function clearImportTransient(){
     ++tableImportGeneration;importState=null;importPanel.replaceChildren();importPanel.hidden=true;importFile.value='';
     importStatus.textContent='';root.querySelector('[data-import-rejected]')?.remove();
    }
    function clearBillingImportDraft(){
     ocrImportAudit=null;renderOcrImportAudit();
     renderStandardTemplate();
     for(const id of ['objectName','objectStreet','objectPostal','objectCity','billingObjectArea','billingObjectUnits','billingObjectShare','billingObjectLandlord','objectMatch','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','billingUnit','tenantContact','billingUnitTenant','billingLandlord','wizardYear','wizardFrom','wizardTo','tenantFrom','tenantTo']){const field=byId(id);field.value='';delete field.dataset.userEdited;}
     for(const fields of Object.values(balanceFields))for(const {input} of fields)input.value='';
     byId('heatingSelection').textContent='';byId('billingMasterStatus').textContent='';tenantContent.replaceChildren();previewOverlay.classList.remove('open');refreshBillingChoices();renderBillingContacts();updateBalance();
    }
    function resetActiveBilling() {
     const previousPayments = settlementPayments;
     settlementPayments = {...previousPayments};
     const unit = billingUnitRecord();
     for (const lease of savedLeases) {
      if (lease.unitId === unit?.id) delete settlementPayments[settlementPaymentKey(lease)];
     }
     if (!saveDraft(notes, '', true)) {
      settlementPayments = previousPayments;
      return false;
     }
     clearImportTransient();
     byId('wegUploadInput').value = '';
     clearBillingImportDraft();
     byId('positionReviewStatus').textContent = '';
     byId('timeDistribution').replaceChildren();
     paymentEditors.clear();
     entryMode = '';
     invalidateWizardSteps(0);
     return true;
    }
    function beginBillingIntake() {
     return !ocrRunning && confirmReplaceBilling() && resetActiveBilling();
    }
    function confirmReplaceBilling(){return !reviewRows().some(row=>valuesOf(row).slice(2).some(value=>value.trim()))&&!byId('objectName').value&&!byId('reviewUnit').value&&!byId('wizardYear').value&&!byId('tenantContact').value&&!byId('billingLandlord').value||window.confirm('Die bisherigen Angaben und Positionen des aktuellen Entwurfs werden für den neuen Vorgang zurückgesetzt. Gespeicherte Stammdaten und archivierte Abrechnungen bleiben erhalten. Fortfahren?');}
    const importStatus = byId('uploadSelection');
    // Browser-only OCR: pinned official SDK; ONNX Runtime Web is its inference backend.
    function ocrDeviceProfile(){
     const mobile=/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)||navigator.userAgentData?.mobile===true||((navigator.maxTouchPoints||0)>0&&Math.min(screen.width,screen.height)<=600);
     return {device:mobile?'smartphone':'desktop',order:mobile?['tiny','small']:['small','tiny']};
    }
    function preferOcrQuality(next,previous){
     if(!previous)return true;if(next.valid!==previous.valid)return next.valid;
     const mismatches=q=>q.issues.filter(i=>i.startsWith('Summenabweichung')).length;
     const clean=q=>q.checked>0&&mismatches(q)===0;
     if(clean(next)!==clean(previous))return clean(next);
     if(mismatches(next)!==mismatches(previous))return mismatches(next)<mismatches(previous);
     if(next.rows!==previous.rows)return next.rows>previous.rows;
     if(next.checked!==previous.checked)return next.checked>previous.checked;
     return next.issues.length<previous.issues.length;
    }
    function assessOcrText(text,items=[]){
     const rejected=[],rows=extractRows(text,rejected),issues=[];
     if(!selectWegPages([text]).length)issues.push('Einzelabrechnung nicht eindeutig');
     if(!rows.length)issues.push('Keine Kostenpositionen');
     if(rejected.length)issues.push('Nicht zugeordnete Betragszeilen: '+rejected.length);
     if(rows.some(r=>!r.key&&!r.external))issues.push('Verteilerschlüssel fehlen');
     if(items.some(i=>Number.isFinite(Number(i.score))&&Number(i.score)<0.8))issues.push('Niedrige Erkennungssicherheit');
     const patterns=[[/^(?:summe )?kosten nicht umlag|^summe nicht umlag/i,'nicht_umlagefaehig'],[/^(?:summe )?kosten umlag|^summe umlag/i,'umlagefaehig'],[/^summe (?:erhaltungsrücklage|zuführung)|^beiträge zur rücklage/i,'ruecklage'],[/^summe einnahmen/i,'einnahmen'],[/^abrechnungssumme\b/i,'all']];
     let checked=0;const references={};
     for(const line of text.split(/\r?\n/)){
      const match=patterns.find(([p])=>p.test(line.trim()));if(!match)continue;
      const amounts=[...line.matchAll(/(?<![\d.,])([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?![\d.,])/g)];
      if(amounts.length!==2)continue;
      references[match[1]]=amounts.map(m=>m[1]);
      const group=rows.filter(r=>match[1]==='all'||r.block===match[1]);
      checked++;
      for(const [index,field] of ['total','share'].entries()){
       const expected=Math.round(parseGermanNumber(amounts[index][1].replace('−','-'))*100);
       const actual=group.reduce((sum,row)=>sum+Math.round(parseGermanNumber(row[field])*100),0);
       if(!Number.isFinite(expected)||!Number.isFinite(actual)||Math.abs(expected-actual)>1)issues.push('Summenabweichung '+match[1]+' '+field);
      }
     }
     if(!checked)issues.push('Keine eindeutige Belegsumme zum Abgleich');
     return {rows:rows.length,checked,references,issues,valid:selectWegPages([text]).length>0&&rows.length>0,signature:JSON.stringify(rows.map(r=>[r.block,r.name,r.total,r.share,r.key,r.base,r.part]))};
    }
    // Cross-check account/name, source amounts and independent section totals.
    // This is restricted to formula-style WEG tables, not arbitrary OCR prose.
    function reconcileOcrReadings(primary,secondary){
     const amount='[-−]?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2}';
     const money=new RegExp('('+amount+')\\s*€','g');
     const keyPattern=/\s+((?:m[²2?]\s*)?Wohnfläche(?:\s+(?:ges\.?|gesamt|\d+))?|Wohneinheiten|Abrechnung\s+Kalo|Mahngebühren)(?=\s+[-−]?\d)/iu;
     const amounts=s=>[...s.matchAll(money)].map(m=>m[1].replace('−','-'));
     const headings=[[/^(?:\d+[.\s]*|[NnIlOo0]\s+)?nicht umlagefähige Kosten\s*$/i,'nicht_umlagefaehig'],[/^(?:\d+[.\s]*|[NnIlOo0]\s+)?umlagefähige Kosten\s*$/i,'umlagefaehig'],[/^Zuführung zur Erhaltungsrücklage(?:\s+\d+)?$/i,'ruecklage']];
     const labels={umlagefaehig:'Umlagefähige Kosten',nicht_umlagefaehig:'Nicht umlagefähige Kosten',ruecklage:'Zuführung zur Erhaltungsrücklage',einnahmen:'Einnahmen'};
     const refPatterns=[[/^(?:summe )?kosten nicht umlag|^summe nicht umlag/i,'nicht_umlagefaehig'],[/^(?:summe )?kosten umlag|^summe umlag/i,'umlagefaehig'],[/^summe (?:erhaltungsrücklage|zuführung)|^beiträge zur rücklage/i,'ruecklage'],[/^summe einnahmen/i,'einnahmen'],[/^abrechnungssumme\b/i,'all']];
     function scan(text){
      let block='';const rows=[],refs={};
      for(const raw of text.split(/\r?\n/)){
       const line=raw.trim(),heading=headings.find(([p])=>p.test(line));
       if(heading){block=heading[1];continue;}
       const ref=refPatterns.find(([p])=>p.test(line));
       if(ref){const values=amounts(line);if(values.length===2)refs[ref[1]]={values,line};block='';continue;}
       if(/^Zwischensumme|^verrechnet mit|^Abrechnungsspitze/i.test(line)){block='';continue;}
       if(!block)continue;
       const key=line.match(keyPattern);if(!key)continue;
       const prefix=line.slice(0,key.index).trim(),tail=line.slice(key.index+key[0].length).trim();
       const account=prefix.match(/(?:^|\s)(\d{5})(?=\s|$)/)?.[1]||'';
       const name=cleanWegPositionName(prefix).replace(/^(?:O0|0O|OO|0)\s+/i,'').replace(/^[^\p{L}]+/u,'').trim();
       if(!name)continue;
       const split=tail.split(/\s+[xX]\s*/);if(split.length!==2)continue;
       const before=split[0],after=split[1];
       const values=amounts(before),right=amounts(after);
       const afterEq=after.includes('=')?after.slice(after.indexOf('=')+1):after;
       const blank=right.length===0&&/^[\s=€©]*$/.test(afterEq)&&/[€©]/.test(afterEq);
       const base=before.match(new RegExp('('+amount+'|\\d+)\\s*(?:m[²2?]|St\\.)\\s*
    function ocrDeadline(promise,ms,label){let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' – Zeitlimit erreicht')),ms);})]).finally(()=>clearTimeout(timer));}
    function loadPaddleEngine(variant){
     if(!['small','tiny'].includes(variant))throw new Error('Unbekanntes OCR-Modell');
     if(!paddleEnginePromises.has(variant))paddleEnginePromises.set(variant,import('https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm').then(({PaddleOCR})=>PaddleOCR.create({
      textDetectionModelName:'PP-OCRv6_'+variant+'_det',textRecognitionModelName:'PP-OCRv6_'+variant+'_rec',
      ortOptions:{backend:'wasm',numThreads:1,wasmPaths:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/'}
     })).catch(error=>{paddleEnginePromises.delete(variant);throw error;}));
     return paddleEnginePromises.get(variant);
    }
    // Correct the skew of photographed tables before assigning cells to rows.
    function ocrSpatialBoxes(items){
     const boxes=items.filter(i=>typeof i.text==='string'&&Array.isArray(i.poly)&&i.poly.length>=4).map(i=>{
      const points=i.poly.map(p=>[Number(p[0]),Number(p[1])]);
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),right=Math.max(...xs);
      const edges=points.map((p,j)=>{const q=points[(j+1)%points.length],dx=q[0]-p[0],dy=q[1]-p[1];return {dx,dy};}).filter(v=>Math.abs(v.dx)>3*Math.abs(v.dy)&&Math.abs(v.dx)>8).sort((a,b)=>Math.abs(b.dx)-Math.abs(a.dx));
      const slopes=edges.slice(0,2).map(v=>v.dy/v.dx);
      const slope=slopes.length?slopes.reduce((a,b)=>a+b,0)/slopes.length:0;
      const cy=ys.reduce((a,b)=>a+b,0)/ys.length,cx=xs.reduce((a,b)=>a+b,0)/xs.length;
      const corrected=points.map(p=>p[1]-slope*(p[0]-cx));
      return {text:i.text.trim(),x,right,cx,y:cy,h:Math.max(...corrected)-Math.min(...corrected),slope,score:Number(i.score)};
     }).filter(b=>b.text&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.h>0);
     const slopes=boxes.filter(b=>b.right-b.x>4*b.h&&Math.abs(b.slope)<0.25).map(b=>b.slope).sort((a,b)=>a-b);
     const slope=slopes.length?slopes[Math.floor(slopes.length/2)]:0;
     return boxes.map(b=>({...b,y:b.y-slope*b.cx})).sort((a,b)=>a.y-b.y);
    }
    function groupOcrLines(boxes){
     const lines=[];
     for(const box of boxes){let best=null,dist=Infinity;
      for(const line of lines){const d=Math.abs(line.y-box.y);if(d<=Math.min(line.h,box.h)*0.65&&d<dist){best=line;dist=d;}}
      if(best)best.boxes.push(box);else lines.push({y:box.y,h:box.h,boxes:[box]});
     }
     return lines.map(line=>({y:line.y,text:line.boxes.sort((a,b)=>a.x-b.x).map(box=>box.text).join(' ')}));
    }
    function structuredWegTable(items){
     const boxes=ocrSpatialBoxes(items),norm=b=>normalizedLabel(b.text);
     const roles=[['account',/^konto$/],['name',/^(?:bezeichnung|kostenbezeichnung|kostenart)$/],['key',/^(?:verteilerschlussel|umlageschlussel)$/],['total',/^(?:verteilungs|verteilungsrelevantebetrage|gesamtbetrag|gesamtkosten)$/],['base',/^(?:gesamtverteiler|gesamt|umlagebasis)$/],['part',/^(?:ihranteil|einzelanteil)$/],['share',/^(?:ihrbetrag|wohnungsbetrag|ihrekosten)$/]];
     let headers;
     for(const seed of boxes.filter(b=>roles[3][1].test(norm(b)))){
      const near=boxes.filter(b=>Math.abs(b.y-seed.y)<=Math.max(b.h,seed.h)*3);
      const group=roles.map(([,p])=>near.filter(b=>p.test(norm(b))).sort((a,b)=>Math.abs(a.y-seed.y)-Math.abs(b.y-seed.y))[0]);
      if(group.every(Boolean)&&group.every((b,i)=>!i||b.cx>group[i-1].cx)){headers=group;break;}
     }
     if(!headers)return null;
     const h=headers.map(b=>b.h).sort((a,b)=>a-b)[3],bottom=Math.max(...headers.map(b=>b.y+b.h/2));
     const centers=headers.map(b=>b.cx),bounds=centers.slice(1).map((x,i)=>(centers[i]+x)/2);
     const col=b=>{const i=bounds.findIndex(x=>b.cx<x);return i<0?6:i;};
     const body=boxes.filter(b=>b.y>bottom+h*.25);
     const sections=[[/^\d*nichtumlagefahigekosten$/,'nicht_umlagefaehig'],[/^\d*umlagefahigekosten$/,'umlagefaehig'],[/^zufuhrungzurerhaltungsrucklage$/,'ruecklage'],[/^einnahmen(?:undgutschriften)?$/,'einnahmen']];
     const sums=[[/^(?:summe)?kostennichtumlag|^summenichtumlag/,'nicht_umlagefaehig'],[/^(?:summe)?kostenumlag|^summeumlag/,'umlagefaehig'],[/^beitragezurrucklage|^summeerhaltungsrucklage/,'ruecklage'],[/^summeeinnahmen/,'einnahmen'],[/^abrechnungssumme/,'all'],[/^zwischensumme/,'intermediate']];
     const anchors=[];
     for(const b of body){const n=norm(b),section=sections.find(([p])=>p.test(n)),sum=sums.find(([p])=>p.test(n));
      if(section)anchors.push({b,type:'section',block:section[1]});
      else if(sum)anchors.push({b,type:'sum',block:sum[1]});
      else if(/^(?:verrechnetmit|abrechnungsspitze|nachrichtlich|ihrhausgeldsaldo|abrechnungssaldo)/.test(n))anchors.push({b,type:'footer'});
      else if(col(b)===0&&/^\d{5}(?:\s|$)/.test(b.text))anchors.push({b,type:'row'});
     }
     if(anchors.filter(a=>a.type==='row').length<3)return null;
     anchors.sort((a,b)=>a.b.y-b.b.y);
     const gaps=anchors.slice(1).map((a,i)=>a.b.y-anchors[i].b.y).filter(d=>d>h*.5).sort((a,b)=>a-b);
     const tolerance=Math.min(h*1.05,(gaps[Math.floor(gaps.length/2)]||h)*.43);
     const groups=anchors.map(a=>({...a,cells:Array.from({length:7},()=>[])})),used=new Set(anchors.map(a=>a.b)),unassigned=[];
     for(const g of groups)if(g.type==='row')g.cells[0].push(g.b);
     for(const b of body){if(used.has(b))continue;
      const nearest=groups.map(g=>({g,d:Math.abs(g.b.y-b.y)})).sort((a,b)=>a.d-b.d);
      if(!nearest.length||nearest[0].d>tolerance||(nearest[1]&&nearest[1].d-nearest[0].d<h*.15)){if(/\d,\d{2}/.test(b.text))unassigned.push(b.text);continue;}
      nearest[0].g.cells[col(b)].push(b);
     }
     const money=/^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/;
     const numeric=/^\d+(?:\.\d{3})*(?:,\d+)?$/;
     const read=(cell,pattern)=>{const t=cell.map(b=>b.text).join(' ').replace(/[€:=×]/g,' ').replace(/(?:m[²2?]|St\.|(?:^|\s)x(?=\s|$))/gi,' ').trim();return pattern.test(t)?t.replace('−','-'):null;};
     const rows=[],references={},issues=[],grid=[];let block='';
     for(const g of groups){
      const cells=g.cells.map(c=>c.sort((a,b)=>a.x-b.x).map(b=>b.text).join(' '));
      grid.push({type:g.type,block:g.block||block,label:g.b.text,cells,coordinates:g.cells.map(c=>c.map(b=>({x:b.x,y:b.y,right:b.right,score:b.score})))});
      if(g.type==='section'){block=g.block;continue;}
      if(g.type==='footer'){block='';continue;}
      if(g.type==='sum'){const total=read(g.cells[3],money),share=read(g.cells[6],money);
       if(total!==null&&share!==null&&g.block!=='intermediate')references[g.block]=[total,share];else if(g.block!=='intermediate')issues.push('Summenzeile nicht eindeutig: '+g.block);
       block='';continue;}
      if(!block)continue;
      const originalName=cells[1],name=validateWegPositionName(originalName,block);
      if(!name){issues.push('Kostenbezeichnung nicht eindeutig: '+cells[0]);continue;}
      const sourceKey=cells[2],external=/Abrechnung\s+Kalo/i.test(sourceKey);
      const key=/Wohnfl|m[²2?]/i.test(sourceKey)?'Wohnfläche':/Wohneinheit/i.test(sourceKey)?'Wohneinheit':/MEA|Miteigentumsanteil/i.test(sourceKey)?'MEA':/Direktzuordnung/i.test(sourceKey)?'Direktzuordnung':'';
      const total=read(g.cells[3],money),share=read(g.cells[6],money),base=read(g.cells[4],numeric),part=read(g.cells[5],numeric);
      const unresolved=total===null||share===null&&cells[6].replace(/[€\s]/g,'')!==''||base===null&&!!cells[4].replace(/[€:\s]/g,'')||part===null&&!!cells[5].replace(/[€=\s]/g,'');
      if(unresolved)issues.push('Zellen prüfen: '+cells[0]+' '+name);
      const match=wegLabelMatch(name,block);
      rows.push({name:match.name,originalName,sourceKey,external,suggestion:match.suggestion||'',block,key,base:base??'',part:part??'',total:total??'',share:share??'',account:cells[0],sourceCells:cells,unresolved});
     }
     if(!rows.length)return null;
     for(const [section,values] of Object.entries(references))for(const [i,field] of ['total','share'].entries()){
      const actual=rows.filter(r=>section==='all'||r.block===section).reduce((sum,r)=>sum+Math.round(parseGermanNumber(r[field])*100),0);
      if(actual!==Math.round(parseGermanNumber(values[i])*100))issues.push('Summenabweichung '+section+' '+field);
     }
     if(!references.all)issues.push('Endsumme nicht eindeutig');
     return {rows,references,issues,grid,unassigned,columns:roles.map(([role],i)=>({role,center:centers[i]})),method:'Tabellenzellen'};
    }
    function paddleAccountLines(items){
     const boxes=ocrSpatialBoxes(items);
     const accounts=boxes.filter(b=>/^\d{5}(?:\s|$)/.test(b.text));
     if(accounts.length<5)return '';
     const heights=accounts.map(b=>b.h).sort((a,b)=>a-b),h=heights[Math.floor(heights.length/2)];
     const gaps=accounts.slice(1).map((b,i)=>b.y-accounts[i].y).filter(g=>g>h*0.5).sort((a,b)=>a-b);
     const tolerance=Math.min(h*0.9,gaps.length?gaps[Math.floor(gaps.length/2)]*0.43:h*0.9);
     const boundaries=boxes.filter(b=>/^(?:\d[.\s]*)?(?:nicht umlagefähige kosten|umlagefähige kosten|zuführung zur erhaltungsrücklage|kosten (?:nicht )?umlagefähig|zwischensumme|beiträge zur rücklage|abrechnungssumme|verrechnet mit|abrechnungsspitze|nachrichtlich|ihr hausgeldsaldo|abrechnungssaldo)/i.test(b.text)&&!/^\d{5}/.test(b.text));
     const anchors=[...accounts,...boundaries].sort((a,b)=>a.y-b.y),groups=anchors.map(a=>({a,boxes:[a]})),used=new Set(anchors);
     for(const box of boxes){
      if(used.has(box))continue;
      let best=null,dist=Infinity;
      for(const g of groups){const dy=Math.abs(box.y-g.a.y);if(dy<=tolerance&&dy<dist){best=g;dist=dy;}}
      if(best){best.boxes.push(box);used.add(box);}
     }
     const output=groups.map(g=>({y:g.a.y,text:g.boxes.sort((a,b)=>a.x-b.x).map(b=>b.text).join(' ')}));
     output.push(...groupOcrLines(boxes.filter(b=>!used.has(b))));
     return output.sort((a,b)=>a.y-b.y).map(b=>b.text).join('\n');
    }
    function paddleReadingLines(items){
     return groupOcrLines(ocrSpatialBoxes(items)).sort((a,b)=>a.y-b.y).map(b=>b.text).join('\n');
    }
    let engineScript;
    function loadEngine() {
     if (!engineScript) engineScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => { engineScript = null; script.remove(); reject(new Error('OCR konnte nicht geladen werden.')); };
      document.head.append(script);
     });
     return engineScript;
    }
    async function readWegFiles(files){
     if (!files.length)return;
     if(!beginBillingIntake()){importStatus.hidden=false;importStatus.textContent=ocrRunning?'Ein Beleg wird bereits verarbeitet.':'Import abgebrochen oder Entwurf konnte nicht gespeichert werden.';return;}
     root.querySelector('[data-page="abrechnung"]').click();
     setEntryMode('upload');setWizardStep(0,true);
     clearImportTransient();
     ocrRunning = true;
     byId('wegUploadButton').disabled = true;
     importStatus.hidden=false;
     importStatus.setAttribute('role','status');
     importStatus.textContent = 'Belege werden gelesen …';
     // Yield to the browser so the first status is painted before PDF decoding begins.
     await new Promise(resolve=>setTimeout(resolve,0));
     let worker, pdfjs;
     const pages = [], pageStarts=[], recognitionLog=[],pageTables=new Map();
     const fileInfo=files.map(f=>f.name+' ('+f.size+' Bytes, '+(f.type||'unbekannter Dateityp')+')').join('; ');
     ocrImportAudit={phase:'Datei angenommen',fileInfo,recognitionLog,imported:0,rejected:[],conflicts:0,total:0,share:0};renderOcrImportAudit();saveDraft(notes,'');
     try {
      const failedPaddleVariants=new Set(),deviceProfile=ocrDeviceProfile();
      const recognize = async image => {
       // Decode the original file once, including browser-supported photo formats, and limit pixel memory.
       if(image instanceof Blob){const url=URL.createObjectURL(image);try{const decoded=new Image();decoded.src=url;await ocrDeadline(decoded.decode(),15000,'Bilddekodierung');const factor=Math.min(1,3200/Math.max(decoded.naturalWidth,decoded.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(decoded.naturalWidth*factor));canvas.height=Math.max(1,Math.round(decoded.naturalHeight*factor));canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height);image=canvas;}finally{URL.revokeObjectURL(url);}}
       let primary='',primaryQuality=null;
       const report={primary:'PaddleOCR / ONNX',paddle:'nicht ausgeführt',device:deviceProfile.device,order:deviceProfile.order,variants:{},quality:{},tesseract:'nicht ausgeführt',selected:'offen'};recognitionLog.push(report);
       for(const variant of deviceProfile.order){
        if(failedPaddleVariants.has(variant)){report.variants[variant]='nach vorherigem Fehler übersprungen';continue;}
        const model='PaddleOCR '+(variant==='small'?'Small':'Tiny');
        try{
         importStatus.textContent=model+' · KI-Texterkennung im Browser …';
         report.variants[variant]='Modell wird geladen';report.paddle=model+' wird geladen';renderOcrImportAudit();
         const engine=await ocrDeadline(loadPaddleEngine(variant),90000,model+' Modell');
         report.variants[variant]='Bild wird erkannt';renderOcrImportAudit();
         const [result]=await ocrDeadline(engine.predict(image,{textRecScoreThresh:0.3}),90000,model+' Bilderkennung');
         const raw=(result.items||[]).map(item=>item.text).join('\n').slice(0,100000);
         const table=structuredWegTable(result.items||[]);
         if(table){report.tables=report.tables||{};report.tables[variant]=table;}
         const baseline=paddleReadingLines(result.items||[])||raw;
         const reconstructed=paddleAccountLines(result.items||[]);
         const candidate=reconstructed&&preferOcrQuality(assessOcrText(reconstructed,result.items||[]),assessOcrText(baseline,result.items||[]))?reconstructed:baseline;
         report.reconstruction=report.reconstruction||{};report.reconstruction[variant]={baseline:assessOcrText(baseline).rows,accountAnchored:reconstructed?assessOcrText(reconstructed).rows:0,used:candidate!==baseline};
         const quality=assessOcrText(candidate,result.items||[]);
         report.quality[variant]=quality;
         report.variants[variant]=candidate.trim()?'Text erkannt':'kein Text erkannt';
         report.paddle=report.variants[variant];report.textBlocks=result.items?.length||0;
         if(candidate.trim()){
          // Prefer the first valid reading; replace only when it has no usable rows or the alternate reconciles sums that the first cannot.
          const better=preferOcrQuality(quality,primaryQuality);
          if(primary&&candidate!==primary)proposals.push({Hinweis:'Abweichende PaddleOCR-Modelle: Beträge mit dem Original vergleichen.',model:variant,text:candidate.slice(0,50000)});
          if(better){primary=candidate;primaryQuality=quality;report.rawPaddle=raw;report.paddleModel=variant;}
         }
         renderOcrImportAudit();saveDraft(notes,'');
         if(candidate.trim()&&!quality.issues.length)break;
        }catch(error){failedPaddleVariants.add(variant);report.variants[variant]='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);report.paddle=report.variants[variant];renderOcrImportAudit();saveDraft(notes,'');}
       }
       try{
        importStatus.textContent='Tesseract · alternative Texterkennung im Browser …';
        if (!worker) {
         report.tesseract='Modell wird geladen';renderOcrImportAudit();
         const engine = await ocrDeadline(loadEngine(),30000,'Tesseract Bibliothek');
         worker = await ocrDeadline(engine.createWorker('deu'),60000,'Tesseract Sprachmodell');
         await worker.setParameters({tessedit_pageseg_mode:engine.PSM.AUTO});
        }
        report.tesseract='Bild wird erkannt';renderOcrImportAudit();
        const data=(await ocrDeadline(worker.recognize(image,{}, {text:true,blocks:true}),90000,'Tesseract Bilderkennung')).data;
        const words=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[]))).filter(w=>w.bbox&&w.text).map(w=>({text:w.text,score:w.confidence/100,poly:[[w.bbox.x0,w.bbox.y0],[w.bbox.x1,w.bbox.y0],[w.bbox.x1,w.bbox.y1],[w.bbox.x0,w.bbox.y1]]}));
        const structured=paddleReadingLines(words),plain=data.text||'';
        const secondary=extractRows(structured).length>extractRows(plain).length?structured:plain;
        report.rawTesseract=secondary.slice(0,100000);renderOcrImportAudit();saveDraft(notes,'');
        report.tesseract=secondary.trim()?'Text erkannt':'kein Text erkannt';
        if(!primary){report.quality.tesseract=assessOcrText(secondary);report.selected='Tesseract';return secondary;}
        const first=extractRows(primary),second=extractRows(secondary);
        report.quality.tesseract=assessOcrText(secondary);
        // Never combine unverified duplicate rows or silently replace disagreeing amounts.
        const firstValid=selectWegPages([primary]).length&&first.length;
        const secondValid=selectWegPages([secondary]).length&&second.length;
        let selected=secondValid&&(!firstValid||preferOcrQuality(report.quality.tesseract,primaryQuality))?secondary:primary;
        const structuredTable=Object.values(report.tables||{}).sort((a,b)=>a.issues.length-b.issues.length||b.rows.length-a.rows.length)[0];
        if(structuredTable){pageTables.set(pages.length,structuredTable);report.selected='Tabellenzellen';report.reviewRequired=!!structuredTable.issues.length;return primary||plain;}
        const reconciled=reconcileOcrReadings(primary,plain);
        if(reconciled){report.quality.reconciled=assessOcrText(reconciled);selected=reconciled;}
        report.selected=reconciled?'PaddleOCR + Tesseract (Summenabgleich)':selected===primary?'PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny'):'Tesseract';
        const alternate=selected===primary?secondary:primary;
        if(primaryQuality?.signature!==report.quality.tesseract.signature)report.reviewRequired=true;
        if(alternate.trim()&&alternate.trim()!==selected.trim())proposals.push({Hinweis:'Abweichende OCR-Zweitlesung: mit dem Original vergleichen.',text:alternate.slice(0,50000)});
        return selected;
       }catch(error){report.tesseract='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);renderOcrImportAudit();if(primary){report.selected='PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny');return primary;}throw error;}
      };
      const endpoint = window.nicWegImportEndpoint;
      const proposals = [];
      for (const file of files) {
       pageStarts.push(pages.length);
       if (endpoint) {
        const url = new URL(endpoint, window.location.href);
        if (url.origin !== window.location.origin) throw new Error('Der OCR-Dienst muss zur selben Website gehören.');
        const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        importStatus.textContent = 'Beleg wird auf dem eigenen Erkennungsdienst verarbeitet …';
        const response = await fetch(url, {method:'POST', headers:{'Content-Type':'application/octet-stream','X-Weg-Type':pdf?'pdf':'image'}, body:file,cache:'no-store'});
        if (!response.ok) throw new Error('Erkennungsdienst: HTTP ' + response.status);
        const result = await response.json();
        if (!Array.isArray(result) || !result.length) {
         throw new Error(file.name + ': Der Erkennungsdienst hat keine Seiten zurückgegeben.');
        }
        for (const page of result) {
         const content = Array.isArray(page?.text) ? page.text.join('\n') : page?.text;
         if (typeof content !== 'string') {
          throw new Error(file.name + ': Die erkannten Seiten konnten nicht gelesen werden.');
         }
         pages.push(content);
         if (page.qwenProposal) proposals.push(page.qwenProposal);
         if (page.secondReadError) proposals.push({Hinweis:'Qwen konnte den Beleg nicht erneut lesen.'});
        }
        continue;
       }
       if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (!pdfjs) {
         const path = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
         pdfjs = await import(path + 'pdf.mjs');
         pdfjs.GlobalWorkerOptions.workerSrc = path + 'pdf.worker.mjs';
        }
        const pdf = await pdfjs.getDocument({data: await file.arrayBuffer(), isEvalSupported:false}).promise;
        try {
         for (let i = 1; i <= pdf.numPages; i++) {
          importStatus.textContent = 'PDF-Seite ' + i + ' von ' + pdf.numPages + ' wird gelesen …';
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const embedded = pdfTextLines(content.items);
          if (selectWegPages([embedded]).length && extractRows(embedded).length) {
           pages.push(embedded);
           page.cleanup();
           continue;
          }
          const viewport = page.getViewport({scale: 2.6});
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({canvasContext: canvas.getContext('2d'), viewport}).promise;
          try{pages.push(await recognize(canvas));}finally{canvas.width=0;canvas.height=0;page.cleanup();}
         }
        } finally { await pdf.destroy(); }
       } else {
        importStatus.textContent = 'Bild ' + (pages.length + 1) + ' wird gelesen …';
        pages.push(await recognize(file));
       }
      }
      const selectedPages=selectWegPages(pages,pageStarts);
      const rawText=pages.join('\n\n').slice(0,200000);
      const recognized=selectedPages.map((p,i)=>(i&& (p.index!==selectedPages[i-1].index+1||pageStarts.includes(p.index))?'\nNIC_DOCUMENT_BOUNDARY\n':'')+p.text).join('\n\n');
      if(!selectedPages.length){ocrImportAudit={phase:'Keine Einzelabrechnung erkannt',fileInfo,rawText,recognitionLog,imported:0,rejected:pages.flatMap(page=>page.split(/\r?\n/).filter(line=>/\d,\d{2}/.test(line))),conflicts:0,total:0,share:0};renderOcrImportAudit();if(!saveDraft(notes,'')){importStatus.textContent=notes.textContent;return;}importStatus.textContent='Keine eindeutig erkennbare Einzelabrechnung gefunden. Bitte die relevanten Seiten mit Überschrift hochladen.';return;}
      const rejectedNames=[],extracted=[];
      let textBatch=[];const flushText=()=>{if(textBatch.length){extracted.push(...extractRows(textBatch.join('\n'),rejectedNames));textBatch=[];}};
      for(const p of selectedPages){const table=pageTables.get(p.index);if(table){flushText();extracted.push(...table.rows);rejectedNames.push(...table.unassigned);}else{if(textBatch.length&&pageStarts.includes(p.index))flushText();textBatch.push(p.text);}}flushText();
      const units = Array.from(new Set([...recognized.matchAll(/(?:Wohnungsnummer|Einheit)\s*:\s*([^\n]+)/gi)].map(match => match[1].trim())));
      if (units.length > 1) {
       importStatus.textContent = 'Mehrere unterschiedliche Wohnungsangaben erkannt. Bitte nur die Seiten einer Wohnung gemeinsam einlesen.';
       ocrImportAudit={phase:'Prüfung erforderlich',fileInfo,rawText,error:importStatus.textContent,recognitionLog,imported:0,rejected:rejectedNames,conflicts:0,proposals,total:0,share:0};renderOcrImportAudit();saveDraft(notes,'');return;
      }
      if (!extracted.length) {
       ocrImportAudit={phase:'Keine Kostenpositionen erkannt',fileInfo,rawText,recognitionLog,imported:0,rejected:rejectedNames,conflicts:0,proposals,total:0,share:0};renderOcrImportAudit();
       if(!saveDraft(notes,'')){importStatus.textContent=notes.textContent;return;}
       importStatus.textContent = 'Keine eindeutigen Kostenpositionen erkannt. Bitte prüfe den erkannten Belegtext.';
       return;
      }
      if (units.length === 1 && !byId('reviewUnit').value) byId('reviewUnit').value = units[0];
      const year = recognized.match(/01\.01\.(20\d{2})\s*[-–]\s*31\.12\.\1/);
      if (year && !byId('wizardYear').value) { byId('wizardYear').value = year[1]; syncBillingPeriodFields(); }
      let imported = 0, conflicts=0;
      // Only persist OCR mappings when the bill has an explicitly selected saved object.
      const selectedObject=objectByName(byId('objectName').value);
      const previousMapping=selectedObject?.allocationMapping,previousSources=selectedObject?.allocationSources;
      const ocrKeys=new Map(),ambiguous=new Set();
      for(const item of extracted){if(!item.block||!allocationKeys.includes(item.key))continue;const key=item.block+'|'+normalizedLabel(item.name);if(ocrKeys.has(key)&&ocrKeys.get(key)!==item.key)ambiguous.add(key);ocrKeys.set(key,item.key);}
      if(selectedObject){selectedObject.allocationMapping={...defaultMappings(),...previousMapping};selectedObject.allocationSources={...previousSources};}
      for (const item of extracted) {
       if (!item.block) continue;
       const existing = reviewRows().find(row => row.dataset.category === item.block &&
        normalizedLabel(valuesOf(row)[0]) === normalizedLabel(item.name) && !valuesOf(row)[2] && !valuesOf(row)[5]);
       const row = existing || insertPosition(item.block, item.name);
       row.dataset.ocrOriginal=item.originalName;row.dataset.ocrInitial=item.name;row.dataset.ocrValues=JSON.stringify(item);attachWegLabelReview(row);
       if(item.suggestion){const input=row.querySelector('.review-position');input.title+=' · Vorschlag: '+item.suggestion;flagReviewField(input);}
       const mapKey=item.block+'|'+normalizedLabel(item.name);
       const manual=selectedObject?.allocationSources?.[mapKey]==='manual';
       const conflict=manual&&item.key&&selectedObject.allocationMapping[mapKey]!==item.key;
       const uncertain=ambiguous.has(mapKey);
       if(selectedObject&&objectKeyFields.has(mapKey)&&allocationKeys.includes(item.key)&&!manual&&!uncertain){selectedObject.allocationMapping[mapKey]=item.key;selectedObject.allocationSources[mapKey]='ocr';}
       const effective=manual?selectedObject.allocationMapping[mapKey]:(!uncertain&&item.key)||selectedObject?.allocationMapping?.[mapKey]||defaultObjectKeys.get(mapKey)||'';
       const keyField=row.querySelector('.review-key');keyField.value=effective||'Objektvorgabe';
       const reviewNeeded=conflict||uncertain||item.external||item.unresolved||(effective&&item.key!==effective);
       if(reviewNeeded){conflicts++;keyField.title='Abweichender Belegschlüssel: '+(item.key||'unbekannt')+'. Bitte prüfen.';flagReviewField(keyField);}
       row.querySelector('.review-base').value = item.base;
       row.querySelector('.review-share').value = item.part;
       row.querySelector('.review-money').value = item.total;
       row.querySelector('.review-result').value = item.share;
       row.querySelector('.review-result').dataset.calculated='false';
       for (const [field, value] of [['key',effective],['base',row.querySelector('.review-base').value],['share',row.querySelector('.review-share').value],['result',row.querySelector('.review-result').value]]) {
        if (!value || (reviewNeeded && field!=='key')) flagReviewField(row.querySelector('.review-' + field));
       }
       imported++;
      }
      updateSubtotals();
      const verification=assessOcrText(recognized);
      if(pageTables.size){verification.issues=[];verification.checked=0;verification.references={};for(const table of pageTables.values()){verification.issues.push(...table.issues);verification.checked+=Object.keys(table.references).length;Object.assign(verification.references,table.references);}verification.rows=extracted.length;}
      const independentRefs={};for(const report of recognitionLog)for(const [block,values] of Object.entries(report.quality?.tesseract?.references||{})){if(independentRefs[block]&&JSON.stringify(independentRefs[block])!==JSON.stringify(values))continue;independentRefs[block]=values;}
      if(recognitionLog.length&&selectedPages.length===1){for(const [block,values] of Object.entries(independentRefs)){const group=extracted.filter(r=>block==='all'||r.block===block);for(const [i,field] of ['total','share'].entries()){const expected=Math.round(parseGermanNumber(values[i])*100),actual=group.reduce((sum,r)=>sum+Math.round(parseGermanNumber(r[field])*100),0);if(Math.abs(expected-actual)>1&&!verification.issues.includes('Summenabweichung '+block+' '+field))verification.issues.push('Summenabweichung '+block+' '+field);}}}
      const requiresReview=recognitionLog.length>0&&(!verification.checked||verification.issues.some(i=>i.startsWith('Summenabweichung'))||pageTables.size>0&&verification.issues.length>0);
      ocrImportAudit={phase:requiresReview?'Prüfung erforderlich – Belegsummen nicht bestätigt':'abgeschlossen',verification,fileInfo,rawText,recognitionLog,imported,rejected:rejectedNames,conflicts,proposals,total:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.total),0),share:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.share),0)};renderOcrImportAudit();
      importStatus.textContent = selectedPages.length+' von '+pages.length+' Seiten ausgewertet. '+imported + ' Positionen übernommen. Vergleiche Beträge und Zuordnung mit dem Beleg. ' +
       (extracted.length - imported ? (extracted.length - imported) + ' Zeilen ohne eindeutigen Kostenblock stehen im erkannten Belegtext.' : '');
      if(rejectedNames.length)importStatus.textContent+=' '+rejectedNames.length+' Kostenzeilen mit unklarer Bezeichnung nicht übernommen. Bitte im erkannten Belegtext prüfen.';
      if(conflicts)importStatus.textContent+=' '+conflicts+' abweichende oder mehrdeutige Verteilerschlüssel bitte prüfen; manuelle Vorgaben bleiben erhalten.';
      if(imported){readBalanceReferences(recognized);if(selectedPages.length===1&&pageTables.size)for(const [block,values] of Object.entries(verification.references)){if(balanceFields[block])balanceFields[block].forEach(({input},i)=>{input.value=values[i];});}if(selectedPages.length===1)for(const [block,values] of Object.entries(independentRefs)){if(!balanceFields[block])continue;balanceFields[block].forEach(({input},i)=>{if(!input.value)input.value=values[i];});balancePanel.open=true;}updateBalance();}
      if(requiresReview){importStatus.textContent+=' ACHTUNG: Belegsummen nicht bestätigt. Bitte Beträge unter Positionen mit dem Original prüfen; kein geprüfter Import.';byId('positionReviewStatus').textContent='OCR-Import: Belegsummen nicht bestätigt. Bitte mit dem Original abgleichen.';for(const row of reviewRows().filter(r=>r.dataset.ocrValues)){flagReviewField(row.querySelector('.review-money'));flagReviewField(row.querySelector('.review-result'));}}
      let saved = false;
      if(imported&&selectedObject){const status=document.createElement('span');saved=saveDraft(status,'');if(!saved){selectedObject.allocationMapping=previousMapping;selectedObject.allocationSources=previousSources;importStatus.textContent+=' Objektzuordnungen konnten nicht gespeichert werden.';}else if(byId('keyObjectSelect').value===selectedObject.id)loadObjectMappings();}
      if(imported&&!selectedObject)importStatus.textContent+=' Kein gespeichertes Objekt ausgewählt: erkannte Schlüssel gelten zunächst nur für diese Abrechnung.';
      if (imported) {
       if (!selectedObject) {
        saved = saveDraft(notes, '');
        if (!saved) importStatus.textContent += ' ' + notes.textContent;
       }
       if (saved) {
        const persisted=JSON.parse(localStorage.getItem(storageKey)||'{}');
        if(JSON.stringify(persisted.rows?.map(r=>[r[0],r[1],r[3]?.ocrValues]))!==JSON.stringify(reviewRows().map(row=>[row.dataset.category,valuesOf(row),JSON.parse(row.dataset.ocrValues||'null')]))||persisted.ocrImportAudit?.imported!==imported){importStatus.textContent+=' Speicherkontrolle fehlgeschlagen. Bitte nicht fortfahren.';return;}
        importStatus.textContent+=' Speicherkontrolle erfolgreich.';
        if(recognitionLog.length)importStatus.textContent+=' Bilderkennung: '+[...new Set(recognitionLog.map(entry=>entry.selected))].join(', ')+'.';
        completeWizardStep(0);
        setWizardStep(1,true);
       }
      }
     } catch (error) {
      importStatus.textContent = 'Beleg konnte nicht gelesen werden: ' + error.message;
      ocrImportAudit={...(ocrImportAudit||{imported:0,rejected:[],conflicts:0,total:0,share:0}),phase:'Fehlgeschlagen',error:importStatus.textContent,recognitionLog};renderOcrImportAudit();saveDraft(notes,'');
     } finally {
      try { if(worker)await ocrDeadline(worker.terminate(),5000,'OCR Beenden').catch(()=>{}); }
      finally { ocrRunning = false; byId('wegUploadButton').disabled = false; }
     }
    }
    function dispatchBillingFiles(files){
     if(!files?.length)return;
     const tables=files.filter(file=>/\.(xlsx|csv)$/i.test(file.name));
     const documents=files.filter(file=>/\.(pdf|jpe?g|png|webp|bmp|tiff?)$/i.test(file.name)||file.type.startsWith('image/')||file.type==='application/pdf');
     if(tables.length===1&&files.length===1){void readBillingTable(tables[0]);return;}
     if(documents.length===files.length){void readWegFiles(documents);return;}
     importStatus.hidden=false;importStatus.textContent='Bitte eine Excel-/CSV-Datei oder zusammengehörige PDF-/Bilddateien auswählen. Unterschiedliche Importarten bitte getrennt einlesen.';
    }
    byId('wegUploadInput').addEventListener('change',event=>{const files=Array.from(event.target.files);event.target.value='';dispatchBillingFiles(files);});
    byId('wegUploadInput').addEventListener('nic-weg-files',event=>dispatchBillingFiles(event.detail));
    

    
    const contactCard = root.querySelector('#kontakte .grid article:last-child');
    const contactFields = Array.from(contactCard.querySelectorAll('input,select'));
    contactFields.forEach((field, index) => {
     field.id = 'settlementContactField' + index;
     field.previousElementSibling.htmlFor = field.id;
    });
    // Keep the existing positional fields and tenancy slot compatible with saved drafts.
    const companyIndex = contactFields.length + 1;
    const companyGroup = document.createElement('details');
    companyGroup.className = 'billing-group contact-detail-group';
    companyGroup.innerHTML = `<summary>Firma</summary><div class="form-grid">
     <div class="field full"><label for="contactCompany">Firma</label><input id="contactCompany" name="name" autocomplete="organization"></div>
     <div class="field full"><label for="contactTaxNumber">Steuer-Nr.</label><input id="contactTaxNumber" name="taxNumber"></div>
     <div class="field full"><label for="contactTaxId">Steuer ID</label><input id="contactTaxId" name="taxId"></div>
     <div class="field full"><label for="contactHra">HRA</label><input id="contactHra" name="hra"></div>
     <div class="field full"><label for="contactHrb">HRB</label><input id="contactHrb" name="hrb"></div>
    </div>`;
    contactCard.querySelector('.contact-detail-group').after(companyGroup);
    const companyFields = [...companyGroup.querySelectorAll('input')];
    function contactName(contact) {
     return contact?.slice(1, 3).filter(Boolean).join(' ') || contact?.[companyIndex]?.name || '';
    }
    let contacts = [];
    const contactSelections = [
     ['tenantContact','Mieter/in'], ['unitTenant','Mieter/in'], ['billingUnitTenant','Mieter/in'],
     ['objectLandlord','Vermieter/in'], ['objectManager','Verwalter/in'],
     ['billingObjectLandlord','Vermieter/in'], ['billingLandlord','Vermieter/in']
    ];
    function updateContacts() {
     for (const [id, role] of contactSelections) {
      const select = byId(id);
      const previous = select.value;
      select.replaceChildren(new Option('Kontakt auswählen',''));
      contacts.forEach((contact, index) => {
       if (contact?.[0] === role) select.add(new Option(contactName(contact),String(index)));
      });
      select.value = previous;
     }
     renderBillingContacts();
    }
    function action(label, handler) {
     const button = document.createElement('button');
     button.type = 'button';
     button.className = 'btn';
     button.textContent = label;
     button.addEventListener('click', handler);
     return button;
    }
    const contactList = root.querySelector('#kontakte .grid article:first-child');
    const contactTitle = contactCard.querySelector('h3');
    const contactRole = contactFields[0];
    const tenancyPanel = document.createElement('section');
    tenancyPanel.id = 'tenantDetails';
    tenancyPanel.hidden = true;
    tenancyPanel.innerHTML = `<details class="billing-group"><summary>Mietverhältnis</summary>
     <div class="form-grid">
      <div class="field"><label for="tenantStart">Mietbeginn</label><input type="date" id="tenantStart"></div>
      <div class="field"><label for="tenantEnd">Mietende</label><input type="date" id="tenantEnd"></div>
     </div></details>
     <details class="billing-group"><summary>Miete und Vorauszahlungen</summary><div id="tenantRentHistory"></div><div class="field full"><label for="tenantDeposit">Mietkaution (€)</label><input id="tenantDeposit" type="number" min="0" step="0.01" inputmode="decimal"></div></details>
     <details class="billing-group"><summary>Mieterabrechnungen</summary><div id="tenantSettlementHistory"></div></details>`;
    contactCard.append(tenancyPanel);
    const tenantStart = byId('tenantStart');
    const tenantEnd = byId('tenantEnd');
    const rentHistory = byId('tenantRentHistory');
    const tenantDeposit = byId('tenantDeposit');
    tenantDeposit.addEventListener('blur',()=>{if(tenantDeposit.value!==''&&tenantDeposit.validity.valid)tenantDeposit.value=Number(tenantDeposit.value).toFixed(2);});
    const rentFields = [
     ['validFrom', 'Gültig ab'], ['coldRent', 'Kaltmiete (€)'],
     ['operatingCosts', 'Betriebskosten (€)'], ['heatingCosts', 'Heizkosten (€)']
    ];
    let editingContact = null;
    let contactReturnTarget='';
    const archiveKey='nic-settlement-archive-v1';
    let settlementArchive=[];
    try{const records=JSON.parse(localStorage.getItem(archiveKey)||'[]');if(Array.isArray(records))settlementArchive=records;}catch{}
    // Documents are stored separately from the transient import and draft state.
    let heatingDatabase;
    function heatingDB(){
     if(!heatingDatabase)heatingDatabase=new Promise((resolve,reject)=>{
      const req=indexedDB.open('nic-heating-documents-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('documents',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     }).catch(e=>{heatingDatabase=null;throw e;});
     return heatingDatabase;
    }
    async function heatingTransaction(mode,operation){
     const db=await heatingDB();
     return new Promise((resolve,reject)=>{const tx=db.transaction('documents',mode);const req=operation(tx.objectStore('documents'));tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||req.error);});
    }
    const heatingRecords=()=>heatingTransaction('readonly',store=>store.getAll());
    let settlementPdfDatabase;
    function settlementPdfDB(){
     if(!settlementPdfDatabase)settlementPdfDatabase=new Promise((resolve,reject)=>{
      const req=indexedDB.open('nic-settlement-pdfs-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('pdfs',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     }).catch(error=>{settlementPdfDatabase=null;throw error;});
     return settlementPdfDatabase;
    }
    async function settlementPdfTransaction(mode,operation){
     const db=await settlementPdfDB();
     return new Promise((resolve,reject)=>{
      const tx=db.transaction('pdfs',mode);
      let result;
      try{result=operation(tx.objectStore('pdfs'));}catch(error){tx.abort();reject(error);return;}
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=tx.onerror=()=>reject(tx.error||Error('PDF-Speicherung fehlgeschlagen.'));
     });
    }
    async function archivedPdf(record){
     if(!record.pdfId)throw Error('Für diese ältere Abrechnung ist noch kein verbindliches PDF gespeichert. Bitte erstelle die Abrechnung erneut.');
     const stored=await settlementPdfTransaction('readonly',store=>store.get(record.pdfId));
     if(!(stored?.pdf instanceof Blob))throw Error('Die gespeicherte PDF-Datei fehlt. Bitte stelle sie aus einer Sicherung wieder her.');
     return stored.pdf;
    }
    async function pdfAttachmentSignature(record,attachments){
     const matching=attachments.filter(item=>item.year===record.year&&item.leaseId===record.leaseId&&item.tenantId===record.tenantId&&item.unitId===record.unitId);
     return JSON.stringify(await Promise.all(matching.map(async item=>[item.id,item.name,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await item.pdf.arrayBuffer())),byte=>byte.toString(16).padStart(2,'0')).join('')])));
    }
    function heatingCandidates(year){
     if(!/^[1-9][0-9]{3}$/.test(year))return [];
     return savedLeases.filter(l=>l.start<=year+'-12-31'&&(!l.end||l.end>=year+'-01-01')&&contacts[Number(l.tenantId)]?.[0]==='Mieter/in'&&savedUnits.some(u=>u.id===l.unitId));
    }
    function heatingLeaseLabel(l,year){
     const c=contacts[Number(l.tenantId)],u=savedUnits.find(x=>x.id===l.unitId),o=savedObjects.find(x=>x.id===u?.objectId);
     const from=l.start>year+'-01-01'?l.start:year+'-01-01',to=l.end&&l.end<year+'-12-31'?l.end:year+'-12-31';
     return [contactName(c),o?.fields.propertyName,u?.name,from+' – '+to].filter(Boolean).join(' · ');
    }
    const settlementMailWarning=10000000, settlementMailLimit=15000000;
    function settlementMailSize(pdfBytes){
     const encoded=4*Math.ceil(pdfBytes/3);
     return encoded+2*Math.ceil(encoded/76)+8192;
    }
    const mailMB=bytes=>(bytes/1000000).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' MB';
    function openHeatingDialog(){
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     dialog.innerHTML='<h3>Anlagen hinzufügen</h3><p class="muted">Wähle Abrechnungsjahr und Mieter für deine PDF-Anlagen. Auch ausgezogene Mieter werden für ihren Mietzeitraum angezeigt. Empfohlene E-Mail-Größe inklusive Abrechnung und Anlagen: 10 MB; Versandlimit: 15 MB.</p><div class="form-grid"><label class="field full">Abrechnungsjahr<input type="number" min="1900" max="9999" required></label><label class="field full">Mieter/in<select required></select></label></div><input type="file" accept=".pdf,application/pdf" multiple hidden><p role="status"></p><div class="foot-actions"></div>';
     const year=dialog.querySelector('input[type=number]'),select=dialog.querySelector('select'),file=dialog.querySelector('input[type=file]'),status=dialog.querySelector('[role=status]');
     year.value=byId('wizardYear').value||String(new Date().getFullYear()-1);
     const upload=action('PDFs auswählen',()=>{if(year.reportValidity()&&select.reportValidity()){file.value='';file.click();}});upload.classList.add('settlement-highlight');
     let busy=false;
     dialog.querySelector('.foot-actions').append(action('Abbrechen',()=>{if(!busy)dialog.close();}),upload);
     const refresh=()=>{select.replaceChildren(new Option('Mieter auswählen',''));for(const l of heatingCandidates(year.value))select.add(new Option(heatingLeaseLabel(l,year.value),l.id));upload.disabled=select.options.length===1;status.textContent=upload.disabled?'Für dieses Jahr ist noch kein Mietverhältnis hinterlegt.':'';};
     year.addEventListener('input',refresh);refresh();
     dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     file.addEventListener('change',async()=>{
      const files=[...file.files],y=year.value,l=heatingCandidates(y).find(x=>x.id===select.value);file.value='';
      if(!files.length||!l||busy)return;
      busy=true;upload.disabled=true;year.disabled=true;select.disabled=true;status.textContent='Anlagen werden gespeichert …';
      try{
       for (const pdf of files) {
        if (pdf.size > 20000000 || pdf.size < 5 || await pdf.slice(0, 5).text() !== '%PDF-') {
         throw Error('Ungültige PDF-Datei oder größer als 20 MB: ' + pdf.name);
        }
       }
       if(!heatingCandidates(y).some(x=>x.id===l.id&&String(x.tenantId)===String(l.tenantId)&&x.unitId===l.unitId))throw Error('Mietverhältnis nicht mehr gültig.');
       const existing=(await heatingRecords()).filter(item=>item.year===y&&item.leaseId===l.id&&item.tenantId===String(l.tenantId)&&item.unitId===l.unitId);
       const archive=settlementArchive.find(item=>String(item.year)===y&&item.leaseId===l.id&&item.unitId===l.unitId&&item.report);
       const base=archive ? (await createSettlementPdf(archive,[])).size : 1000000;
       const estimate=settlementMailSize(base+[...existing.map(item=>item.pdf),...files].reduce((sum,pdf)=>sum+pdf.size,0));
       const estimateText='Voraussichtliche E-Mail-Größe: '+mailMB(estimate)+(archive?'':' (mit 1 MB Reserve für die noch nicht erstellte Abrechnung)');
       if(estimate>settlementMailLimit)throw Error(estimateText+'. Das Versandlimit von 15 MB wird überschritten. Bitte verkleinere die PDF-Anlagen.');
       if(estimate>settlementMailWarning){
        status.textContent=estimateText+'. Bitte verkleinere deine PDF-Anlagen, damit die E-Mail möglichst unter 10 MB bleibt.';
        if(!window.confirm(status.textContent+' Anlagen trotzdem übernehmen?'))return;
       }
       const records = files.map(pdf => ({
        id: modelId(), year: y, leaseId: l.id, tenantId: String(l.tenantId),
        unitId: l.unitId, name: pdf.name, pdf
       }));
       await heatingTransaction('readwrite', store => {
        let request;
        for (const record of records) request = store.add(record);
        return request;
       });
       byId('heatingSelection').textContent=records.length+' PDF-Anlagen gespeichert · '+heatingLeaseLabel(l,y)+' · '+estimateText+(estimate>settlementMailWarning?' · Bitte Anlagen verkleinern (empfohlen: 10 MB).':'');
       renderTenantSettlementHistory(editingContact);dialog.close();
      }catch(e){status.textContent=e.message||'PDF konnte nicht gespeichert werden.';}
      finally{busy=false;upload.disabled=false;year.disabled=false;select.disabled=false;}
     });
     root.append(dialog);dialog.showModal();
    }
    function downloadHeating(record){
     const url=URL.createObjectURL(record.pdf),a=document.createElement('a');a.href=url;a.download=record.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    function appendHeatingDocuments(container,records,redraw){
     for(const record of records){
      const row=document.createElement('div');row.className='contact-row';
      const lease=savedLeases.find(l=>l.id===record.leaseId&&String(l.tenantId)===record.tenantId&&l.unitId===record.unitId);
      const link=action(record.name+' · '+(lease?heatingLeaseLabel(lease,record.year):record.year),()=>downloadHeating(record));link.className='contact-edit';
      row.append(link);
      if(redraw)row.append(recordRemoveButton(record.name,async()=>{if(!window.confirm('Anlage '+record.name+' wirklich löschen?'))return;try{await heatingTransaction('readwrite',store=>store.delete(record.id));redraw();}catch{window.alert('PDF konnte nicht gelöscht werden.');}}));
      container.append(row);
     }
    }
    async function showHeatingAttachments(container,match){
     try{const records=(await heatingRecords()).filter(match);container.replaceChildren();if(!records.length){container.textContent='Keine Anlagen hinterlegt.';return;}appendHeatingDocuments(container,records);}
     catch{container.textContent='Anlagen konnten nicht geladen werden.';}
    }
    function renderTenantSettlementHistory(index){
     const container=byId('tenantSettlementHistory');
     container.replaceChildren();
     const records=index===null?[]:settlementArchive.filter(record=>String(record.tenantId)===String(index));
     renderArchiveLinks(container,records);
     if(index===null)return;
     const docs=document.createElement('div');container.append(docs);
     heatingRecords().then(items=>{if(!docs.isConnected)return;appendHeatingDocuments(docs,items.filter(x=>x.tenantId===String(index)),()=>renderTenantSettlementHistory(index));}).catch(()=>{docs.textContent='Anlagen konnten nicht geladen werden.';});
    }
    function deleteArchivedSettlement(record,redraw){
     if(settlementSending.has(record.id)){window.alert('Die Abrechnung wird gerade versendet.');return;}
     if(!window.confirm('Gespeicherte Mieterabrechnung '+record.year+' · '+record.unit+' wirklich löschen? Kontakte, Objekte, Einheiten, Mietverhältnisse und separat gespeicherte Heizkosten-PDFs bleiben erhalten.'))return;
     const next=settlementArchive.filter(r=>r.id!==record.id);
     if(next.length===settlementArchive.length){window.alert('Die gespeicherte Abrechnung ist nicht mehr vorhanden.');return;}
     try{localStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}
     catch{window.alert('Die Abrechnung konnte nicht gelöscht werden.');return;}
     renderTenantSettlementHistory(editingContact);
     notes.textContent='Gespeicherte Abrechnung gelöscht. Ein eventuell vorhandener Entwurf bleibt erhalten.';
     if(redraw)redraw();else if(activeWizardStep===4)renderSettlementList();
    }
    const settlementSending = new Set();
    async function sendArchivedSettlement(record,redraw) {
     if(settlementSending.has(record.id))return;
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current || current.editing || current.savedAt!==record.savedAt){window.alert('Die Abrechnung wurde geändert. Bitte erneut auswählen.');return;}
     const contact=record.tenantId != null ? contacts[Number(record.tenantId)] : null;
     const recipient=contact?.[0]==='Mieter/in' ? String(contact[4]||'').trim() : '';
     if(!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)){window.alert('Bitte hinterlege eine gültige E-Mail-Adresse beim Mieter.');return;}
     if(!window.confirm((current.sentAt?'Abrechnung erneut versenden?':'Abrechnung versenden?')+'\nEmpfänger: '+recipient))return;
     settlementSending.add(record.id);
     try {
      const api='/api/index.php?r=';
      const me=await fetch(api+'me',{credentials:'same-origin',cache:'no-store'});
      const session=await me.json();
      if(!me.ok||!session.csrf)throw Error('Bitte zuerst anmelden.');
      const pdf=await archivedPdf(current);
      const mailSize=settlementMailSize(pdf.size);
      if(mailSize>settlementMailLimit)throw Error('Die E-Mail einschließlich Abrechnung und Anlagen ist '+mailMB(mailSize)+' groß. Das Versandlimit beträgt 15 MB. Bitte verkleinere deine PDF-Anlagen.');
      const largeMailConfirmed=mailSize>settlementMailWarning;
      if(largeMailConfirmed&&!window.confirm('Die E-Mail ist voraussichtlich '+mailMB(mailSize)+' groß und überschreitet die empfohlenen 10 MB. Bitte verkleinere deine PDF-Anlagen, um eine Ablehnung zu vermeiden. Trotzdem versenden?'))return;
      const bytes=new Uint8Array(await pdf.arrayBuffer());
      let binary='';
      for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
      const response=await fetch(api+'settlement-send',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-NIC-Request':'1','X-NIC-CSRF':session.csrf},body:JSON.stringify({recipient,subject:reportTitle(current),pdf:btoa(binary),largeMailConfirmed})});
      const result=await response.json();
      if(!response.ok||result.smtpAccepted!==true||typeof result.sentAt!=='string')throw Error(result.error||'Der Versand konnte nicht bestätigt werden.');
      const entries=JSON.parse(localStorage.getItem(archiveKey)||'[]');
      const index=entries.findIndex(item=>item.id===current.id&&item.savedAt===current.savedAt);
      if(index<0)throw Error('E-Mail versendet, aber die aktuelle Abrechnung wurde inzwischen geändert.');
      entries[index]={...entries[index],sentAt:result.sentAt,sentTo:recipient};
      try {localStorage.setItem(archiveKey,JSON.stringify(entries));}catch{throw Error('E-Mail versendet, aber der Versandstatus konnte nicht gespeichert werden.');}
      settlementArchive=entries;
      redraw();
      window.alert('Die Abrechnung wurde vom Mailserver angenommen.');
     }catch(error){window.alert(error.message||'Der Versand konnte nicht bestätigt werden.');}
     finally{settlementSending.delete(record.id);}
    }
    const printIcon = '<path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h1"/>';
    const sendIcon = '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>';
    const archivePencilIcon='<path d="m16 3 5 5M4 20l4-1 13-13a2 2 0 0 0-4-4L4 15z"/>';
    function archiveEditData(unit) {
     const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
     const leases=savedLeases.filter(lease=>lease.unitId===unit.id);
     const keys=leases.map(settlementPaymentKey);
     return {fields:Object.fromEntries(draftFields.filter(field=>field.closest('#abrechnung')).map(field=>[field.id,field.value])),
      rows:saved.rows,references:saved.references,manualTemplatePrepared,
      payments:Object.fromEntries(keys.filter(key=>Object.hasOwn(settlementPayments,key)).map(key=>[key,settlementPayments[key]])),
      master:JSON.stringify([savedObjects.find(o=>o.id===unit.objectId),unit,leases])};
    }
    function restorePositionRow(block, values, flagged = [], timing = {}, normalizeNote = false) {
     const row = insertPosition(block, '');
     positionFields.forEach((name,i)=>row.querySelector('.review-'+name).value=values[i]);
     for(const n of ['base','share']){
      const field=row.querySelector('.review-'+n);
      if(timing.autoFields?.includes(n))field.dataset.autoValue=field.value;
      if(timing.manualFields?.includes(n))field.dataset.manualValue='true';
     }
     if(timing.calculated)row.querySelector('.review-result').dataset.calculated='true';
     row.dataset.timeBasis=timing.basis||'';row.dataset.timeMethod=timing.method||'';
     if(timing.meter)row.dataset.meter=JSON.stringify(timing.meter);
     row.querySelector('.review-note').value=normalizeNote?(typeof timing.note==='string'?timing.note.slice(0,500):''):(timing.note||'');
     if(timing.ocrOriginal){
      if(timing.ocrValues)row.dataset.ocrValues=JSON.stringify(timing.ocrValues);
      row.dataset.ocrOriginal=timing.ocrOriginal;row.dataset.ocrInitial=timing.ocrInitial||values[0];
      const field=row.querySelector('.review-position');
      if(field.value===row.dataset.ocrInitial){const clean=validateWegPositionName(cleanWegPositionName(field.value),block);if(clean){field.value=wegLabelMatch(clean,block).name;row.dataset.ocrInitial=field.value;}else if(field.value){field.value='';flagReviewField(field);}}
      attachWegLabelReview(row);
     }
     for(const field of flagged)if(positionFields.includes(field))flagReviewField(row.querySelector('.review-'+field));
    }
    function editArchivedSettlement(record) {
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current?.editData){window.alert('Für diese ältere Abrechnung sind keine ursprünglichen Bearbeitungsdaten gespeichert.');return;}
     const data=current.editData;
     const unit=savedUnits.find(u=>u.id===current.unitId&&u.objectId===current.objectId);
     if(!unit||archiveEditData(unit).master!==data.master){window.alert('Die zugehörigen Objekt-, Wohnungs- oder Mietvertragsdaten haben sich geändert. Bitte prüfe die Stammdaten, bevor du diese historische Abrechnung korrigierst.');return;}
     if(!window.confirm('Gespeicherte Abrechnung zur Bearbeitung laden? Der aktuelle Erfassungsstand wird ersetzt. Die bisherige PDF-Version bleibt erhalten, die Abrechnungsverknüpfung wird bis zur erneuten Erstellung aufgehoben.'))return;
     invalidateWizardSteps(0);
     completeWizardStep(0);
     root.querySelector('[data-page="abrechnung"]').click();
     archiveDetail.hidden=true;
     previewOverlay.classList.remove('open');
     for(const field of draftFields)if(field.closest('#abrechnung')&&Object.hasOwn(data.fields,field.id))field.value=data.fields[field.id]??'';
     manualTemplatePrepared=data.manualTemplatePrepared===true;
     for(const lease of savedLeases.filter(l=>l.unitId===unit.id))delete settlementPayments[settlementPaymentKey(lease)];
     Object.assign(settlementPayments,data.payments);
     for(const [key,fields] of Object.entries(balanceFields))fields.forEach(({input},index)=>{input.value=data.references?.[key]?.[index]||'';});
     byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row=>row.remove());
     for(const [block,values,flagged=[],timing={}] of data.rows)restorePositionRow(block,values,flagged,timing);
     renderUnits();renderBillingContacts();updateSubtotals();updateBalance();
     if(!saveDraft(notes,'')){window.alert(notes.textContent);return;}
     const next=settlementArchive.map(r=>r.objectId===current.objectId&&r.unitId===current.unitId&&String(r.year)===String(current.year)?{...r,editing:true}:r);
     try{localStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}catch{window.alert('Bearbeitungsstatus konnte nicht gespeichert werden.');return;}
     setWizardStep(2,true);
    }
    function appendArchiveRow(container,link,record,redraw){
     const row=document.createElement('div');row.className='contact-row settlement-archive-row';
     row.append(link);
     const controls = document.createElement('div');
     controls.className = 'archive-actions';
     const addControl = (symbol, name, handler, icon) => {
      const button = action(symbol, handler);
      button.className = 'contact-edit';
      if (icon) {
       button.classList.add('archive-icon-button');
       button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon}</svg>`;
      }
      button.title = name;
      button.setAttribute('aria-label', name);
      controls.append(button);
      return button;
     };
     if (redraw && record?.report) {
      const edit=addControl('', 'Abrechnung korrigieren',()=>editArchivedSettlement(record),archivePencilIcon);
      edit.disabled=!record.editData;if(edit.disabled)edit.title='Ursprüngliche Bearbeitungsdaten fehlen.';
      addControl('', 'Vorschau öffnen', () => showArchivedSettlement(record), previewIcon);
      addControl('', 'Abrechnung drucken', () => printReport(reportTitle(record), reportPages(record)), printIcon);
      addControl('↓', 'Gespeichertes PDF mit Anlagen herunterladen', async () => {
       try {
        downloadHeating({name: reportTitle(record) + '.pdf', pdf: await archivedPdf(record)});
       } catch (error) { window.alert(error.message || 'PDF konnte nicht erstellt werden.'); }
      });
     }
     if (redraw && record) {
      const canSend = !record.editing && Boolean(record.report) && record.tenantId != null && record.tenantId !== '';
      const send = addControl('', 'Abrechnung versenden', () => sendArchivedSettlement(record, redraw), sendIcon);
      send.disabled = !canSend;
      if (!canSend) send.title = 'Versand ist für vollständige Mieterabrechnungen verfügbar.';
      const remove = recordRemoveButton('Mieterabrechnung ' + record.year, () => deleteArchivedSettlement(record,redraw));
      remove.classList.add('archive-delete');
      controls.append(remove);
     }
     if (controls.childElementCount) row.append(controls);
     container.append(row);
    }
    function settlementStatus(record) {
     return record.editing?'In Bearbeitung':(record.version > 0 ? 'Korrigiert V'+record.version+' · ' : '') + (record.sentAt ? 'Versendet' : 'Nicht versendet');
    }
    function orderedArchive(records) {
     return [...records].sort((a,b)=>String(b.year).localeCompare(String(a.year))||String(a.objectName).localeCompare(String(b.objectName),'de')||String(a.unit).localeCompare(String(b.unit),'de',{numeric:true})||Number(!!a.leaseId)-Number(!!b.leaseId)||String(a.periodStart).localeCompare(String(b.periodStart))||String(a.tenantName).localeCompare(String(b.tenantName),'de'));
    }
    function renderArchiveLinks(container,records,redraw){
     if(!records.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Noch keine gespeicherten Mieterabrechnungen.';container.append(empty);return;}
     for(const record of orderedArchive(records)){
      const link=action([record.year,record.objectName,record.unit,record.tenantName].filter(Boolean).join(' · ')+' · ',()=>showArchivedSettlement(record));
      const status=document.createElement('span');status.className=record.sentAt?'archive-status archive-sent':'archive-status';status.textContent=settlementStatus(record);link.append(status);
      link.className='contact-edit archive-link';appendArchiveRow(container,link,record,redraw);
     }
    }
    function showArchivedSettlement(record){
     previewOverlay.classList.remove('open');
     root.querySelector('[data-page="abrechnung"]').click();
     setWizardStep(4);
     archiveDetail.hidden=false;
     archiveDetail.replaceChildren();
     const header=document.createElement('div');header.className='entry-heading';
     const heading=document.createElement('h3');heading.textContent='Mieterabrechnung '+record.year;
     const closeArchive=action('Schließen',()=>{archiveDetail.hidden=true;archiveDetail.replaceChildren();archivePanel.scrollIntoView({block:'start'});});
     closeArchive.className='contact-edit';
     header.append(heading,closeArchive);archiveDetail.append(header);
     if (record.report) {
      archiveDetail.append(...reportPages(record));
      loadLetterLogos(archiveDetail).catch(error => {
       archiveDetail.append(error.message);
      });
     }
     for(const block of record.blocks||[]){
      const part=document.createElement('div');part.className='archive-block';part.textContent=block;archiveDetail.append(part);
     }
     const attachments=document.createElement('div');archiveDetail.append(attachments);
     if(record.leaseId)void showHeatingAttachments(attachments,x=>x.year===String(record.year)&&x.leaseId===record.leaseId&&x.tenantId===String(record.tenantId)&&x.unitId===record.unitId);
     archiveDetail.scrollIntoView({block:'start'});
    }
    const archivePanel=document.createElement('article');archivePanel.className='card settlement-archive';
    archivePanel.id='settlementArchive';
    const archiveTitle=document.createElement('h3');archiveTitle.textContent='Gespeicherte Abrechnungen';
    const archiveHeading=document.createElement('div');archiveHeading.className='archive-filter-heading';
    const archiveToggle=document.createElement('button');archiveToggle.type='button';archiveToggle.className='contact-edit archive-filter-toggle';
    archiveToggle.setAttribute('aria-label','Abrechnungen filtern');archiveToggle.setAttribute('aria-controls','archiveFilterFields');archiveToggle.setAttribute('aria-expanded','false');
    archiveToggle.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><svg class="archive-filter-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    archiveHeading.append(archiveTitle,archiveToggle);
    const archiveContent=document.createElement('div');archiveContent.id='settlementArchiveContent';
    const archiveDetail=document.createElement('article');archiveDetail.className='card settlement-archive';archiveDetail.hidden=true;
    let archiveFiltersOpen=false;
    const setArchiveFiltersOpen=open=>{
     archiveFiltersOpen=open;archiveToggle.setAttribute('aria-expanded',String(open));archivePanel.classList.toggle('archive-filters-open',open);
    };
    archiveToggle.addEventListener('click',()=>setArchiveFiltersOpen(!archiveFiltersOpen));
    archivePanel.append(archiveHeading,archiveContent);
    wizardPanels[4].append(archivePanel,archiveDetail);
    function renderSettlementList(){
     const previousFilters=[...archiveContent.querySelectorAll('select,input')].map(field=>field.value);
     archiveContent.replaceChildren();
     const objectSelect=document.createElement('select'),yearInput=document.createElement('select'),statusSelect=document.createElement('select');
     setObjectOptions(objectSelect,'Alle Objekte','');
     const currentYear=new Date().getFullYear();
     yearInput.add(new Option('Alle Jahre',''));
     for(let year=currentYear;year>=2000;year--)yearInput.add(new Option(String(year),String(year)));
     yearInput.value=String(currentYear-1);
     for(const [v,t] of [['','Alle Status'],['Nicht versendet','Entwurf'],['Versendet','Versendet']])statusSelect.add(new Option(t,v));
     if(previousFilters.length){
      if([...objectSelect.options].some(option=>option.value===previousFilters[0]))objectSelect.value=previousFilters[0];
      if([...yearInput.options].some(option=>option.value===previousFilters[1]))yearInput.value=previousFilters[1];
      statusSelect.value=previousFilters[2];
     }
     const filters=document.createElement('div');filters.className='table-import-filters archive-filter-fields';filters.id='archiveFilterFields';
     for(const [title,el] of [['Objekt',objectSelect],['Jahr',yearInput],['Status',statusSelect]]){const label=document.createElement('label');label.className='field';el.id='archiveFilter'+title;label.htmlFor=el.id;label.append(document.createTextNode(title),el);el.setAttribute('aria-label',title);filters.append(label);}
     const summary=document.createElement('div');summary.className='archive-filter-summary';
     const results=document.createElement('div');archiveContent.append(summary,filters,results);
     const draw=()=>{
      summary.replaceChildren();
      for(const field of [objectSelect,yearInput,statusSelect]){
       const chip=document.createElement('button');chip.type='button';chip.className='contact-edit archive-filter-chip';
       chip.textContent=field.selectedOptions[0]?.textContent||'';
       chip.addEventListener('click',()=>{setArchiveFiltersOpen(true);field.focus();});summary.append(chip);
      }
      results.replaceChildren();const year=yearInput.value;
      const records=settlementArchive.filter(r=>(!year||String(r.year)===year)&&
       (!objectSelect.value||r.objectId===objectSelect.value)&&
       (!statusSelect.value||statusSelect.value===(r.sentAt?'Versendet':'Nicht versendet')));
      renderArchiveLinks(results,records,draw);
     };
     for(const el of [objectSelect,yearInput,statusSelect])el.addEventListener('change',draw);draw();
    }

    function addRentPeriod(values = {}) {
     const row = document.createElement('fieldset');
     row.className = 'form-grid tenant-rent-period';
     const legend = document.createElement('legend');
     legend.textContent = 'Mietkonditionen';
     row.append(legend);
     for (const [key, caption] of rentFields) {
      const label = document.createElement('label');
      label.className = 'field';
      const name = document.createElement('span');
      name.textContent = caption;
      const input = document.createElement('input');
      input.name = key;
      input.type = key === 'validFrom' ? 'date' : 'number';
      if (input.type === 'number') {
       input.min = '0';
       input.step = '0.01';
       input.inputMode = 'decimal';
      }
      input.value = values[key] ?? '';
      label.append(name, input);
      row.append(label);
     }
     const remove = action('×', () => {
      if (!window.confirm('Diese Mietkonditionen entfernen?')) return;
      row.remove();
      if (!rentHistory.childElementCount) addRentPeriod();
      rentHistory.lastElementChild.append(addPeriod);
      addPeriod.focus();
     });
     remove.className = 'contact-delete rent-period-delete';
     remove.setAttribute('aria-label', 'Mietkonditionen entfernen');
     remove.title = 'Mietkonditionen entfernen';
     row.append(remove);
     rentHistory.append(row);
     row.append(addPeriod);
     return row.querySelector('input');
    }

    const addPeriod = action('＋ Mietanpassung hinzufügen', () => addRentPeriod().focus());
    addPeriod.className = 'full add-rent-period';
    function syncTenancyPanel() {
     tenancyPanel.hidden = contactRole.value !== 'Mieter/in';
    }
    contactRole.addEventListener('change', syncTenancyPanel);

    function openContact(index = null) {
     editingContact = index;
     const contact = contacts[index];
     const tenancy = contact?.[contactFields.length];
     contactFields.forEach((field, i) => { field.value = contact?.[i] ?? ''; });
     companyFields.forEach(field => { field.value = contact?.[companyIndex]?.[field.name] ?? ''; });
     companyGroup.open = false;
     tenantStart.value = tenancy?.start ?? '';
     tenantEnd.value = tenancy?.end ?? '';
     tenantDeposit.value = tenancy?.deposit === undefined || tenancy.deposit === '' ? '' : Number(tenancy.deposit).toFixed(2);
     rentHistory.replaceChildren();
     for (const period of tenancy?.periods?.length ? tenancy.periods : [{}]) addRentPeriod(period);
     syncTenancyPanel();
     tenancyPanel.querySelectorAll('details').forEach(group=>group.open=false);
     renderTenantSettlementHistory(index);
     contactTitle.textContent = index === null ? 'Kontakt erfassen' : 'Kontakt bearbeiten';
     saveContact.textContent = index === null ? 'Kontakt übernehmen' : 'Änderungen speichern';
     contactStatus.textContent = '';
     setEditorDeleteTarget(removeContact, index === null ? null : contactName(contact));
     toggleContactEntry(true);
    }

    function readTenancy() {
     for(const field of [tenantStart,tenantEnd,tenantDeposit]){
      if(!field.validity.valid){field.closest('details').open=true;field.reportValidity();return null;}
     }
     if (tenantStart.value && tenantEnd.value && tenantEnd.value < tenantStart.value) {
      contactStatus.textContent = 'Das Mietende darf nicht vor dem Mietbeginn liegen.';
      tenantEnd.closest('details').open=true;tenantEnd.focus();
      return null;
     }
     const periods = [];
     const dates = new Set();
     for (const row of rentHistory.children) {
      const inputs = [...row.querySelectorAll('input')];
      if (inputs.every(input => !input.value && !input.validity.badInput)) continue;
      for (const input of inputs) {
       input.required = input.name !== 'heatingCosts';
       if(!input.validity.valid)input.closest('details').open=true;
       const valid = input.reportValidity();
       input.required = false;
       if (!valid) return null;
      }
      const effectiveDate = inputs[0].value;
      if (dates.has(effectiveDate)) {
       contactStatus.textContent = 'Für dieses Gültigkeitsdatum gibt es bereits einen Eintrag.';
       inputs[0].closest('details').open=true;inputs[0].focus();
       return null;
      }
      dates.add(effectiveDate);
      periods.push(Object.fromEntries(inputs.map(input => [input.name, input.value])));
     }
     periods.sort((first, second) => first.validFrom.localeCompare(second.validFrom));
     if(periods.some(p=>!tenantStart.value||p.validFrom<tenantStart.value||tenantEnd.value&&p.validFrom>tenantEnd.value)){contactStatus.textContent='Mietänderung muss innerhalb des Mietverhältnisses liegen.';return null;}
     return {start: tenantStart.value, end: tenantEnd.value, periods, deposit:tenantDeposit.value===''?'':Number(tenantDeposit.value).toFixed(2)};
    }

    const contactActions = document.createElement('div');
    contactActions.className = 'foot-actions';
    const contactStatus = document.createElement('span');
    contactStatus.setAttribute('role', 'status');
    const saveContact = action('Kontakt übernehmen', () => {
     contactStatus.textContent = '';
     const contact = contactFields.map(field => field.value.trim());
     const company = Object.fromEntries(companyFields.map(field => [field.name, field.value.trim()]));
     if (!contact[0] || !(contact[1] || contact[2] || company.name)) { contactRole.focus(); return; }
     if (contact[0] === 'Mieter/in') {
      const tenancy = readTenancy();
      if (!tenancy) return;
      contact.push(tenancy);
     }
     if (Object.values(company).some(Boolean)) contact[companyIndex] = company;
     const index = editingContact ?? contacts.length;
     const previous=contacts,previousLeases=savedLeases,linked=savedLeases.filter(x=>String(x.tenantId)===String(index));
     if(linked.length>1){contactStatus.textContent='Mehrere Mietverhältnisse vorhanden. Mietdaten bitte nicht über den Kontakt überschreiben.';return;}
     if(linked.length&&contact[0]!=='Mieter/in'){contactStatus.textContent='Kontakt ist einem Mietverhältnis zugeordnet.';return;}
     contacts=contacts.slice();contacts[index]=contact;
     if(linked.length){const t=contact[contactFields.length];savedLeases=savedLeases.map(x=>x.id===linked[0].id?{...x,start:t.start,end:t.end,periods:t.periods}:x);}
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){contacts=previous;savedLeases=previousLeases;contactStatus.textContent=error;return;}
     if(!saveDraft(contactStatus,'')){contacts=previous;savedLeases=previousLeases;return;}
     const returnTarget=contactReturnTarget;
     contactReturnTarget='';
     openContact(editingContact === null ? null : index);
     updateContacts();
     renderContacts();
     renderUnits();
     if(returnTarget){
      byId(returnTarget).value=String(index);
      if(returnTarget==='billingLandlord')byId('billingObjectLandlord').value=String(index);
      renderBillingContacts();
      root.querySelector('[data-page="abrechnung"]').click();setWizardStep(1);
      byId(returnTarget).closest('details').open=true;byId(returnTarget).focus();
      saveDraft(contactStatus,'');
     }
    });
    saveContact.classList.add('settlement-highlight');
    const removeContact = editorDeleteButton(() => {
     if (editingContact !== null) deleteContact(editingContact, contactName(contacts[editingContact]));
    });
    contactActions.append(removeContact, contactStatus, saveContact);
    contactCard.append(contactActions);
    const contactForm=document.createElement('div');contactForm.id='contactEntryBody';
    for(const child of [...contactCard.children])if(child!==contactTitle)contactForm.append(child);
    contactCard.append(contactForm);
    const contactToggle=document.createElement('button');contactToggle.type='button';contactToggle.className='contact-edit entry-toggle';contactToggle.setAttribute('aria-controls','contactEntryBody');
    const contactHeading=document.createElement('div');contactHeading.className='entry-heading';contactTitle.before(contactHeading);const contactHeadingText=document.createElement('div');const contactHint=document.createElement('div');contactHint.className='muted';contactHint.textContent='Mieterdaten und Verantwortliche';contactHeadingText.append(contactTitle,contactHint);contactHeading.append(contactHeadingText,contactToggle);
    function toggleContactEntry(open){contactForm.hidden=!open;contactToggle.textContent=open?'−':'+';contactToggle.setAttribute('aria-expanded',String(open));contactToggle.setAttribute('aria-label',open?'Kontakterfassung schließen':'Kontakterfassung öffnen');}
    contactToggle.addEventListener('click',()=>toggleContactEntry(contactForm.hidden));
    openContact();toggleContactEntry(false);
    byId('addContact').addEventListener('click', () => {
     contactReturnTarget='';openContact();
     contactRole.focus();
    });
    function activeArchiveMatches(predicate){return settlementArchive.filter(r=>!r.editing&&predicate(r));}
    function archiveBlockMessage(records){return 'Löschen nicht möglich: '+records.map(r=>[r.year,r.objectName,r.unit,r.tenantName].filter(Boolean).join(' · ')).join('; ');}
    function removeLeaseDependencies(predicate){
     const ids=new Set(savedLeases.filter(predicate).map(l=>l.id));
     savedLeases=savedLeases.filter(l=>!ids.has(l.id));
     settlementPayments=Object.fromEntries(Object.entries(settlementPayments).filter(([key])=>{try{return !ids.has(JSON.parse(key)[0]);}catch{return true;}}));
    }
    function masterDeleteSnapshot(){return {contacts,savedUnits,savedObjects,savedLeases,settlementPayments,modelBlocked,fields:Object.fromEntries(draftFields.map(f=>[f.id,f.value]))};}
    function commitMasterDeletion(previous,status){
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(!error)modelBlocked=false;
     if(!error&&saveDraft(status,''))return true;
     if(error)status.textContent=error;
     ({contacts,savedUnits,savedObjects,savedLeases,settlementPayments,modelBlocked}=previous);
     for(const [id,value] of Object.entries(previous.fields))if(byId(id))byId(id).value=value;
     return false;
    }
    function deleteContact(index, name) {
     const key=String(index);
     const landlordObjects=new Set(savedObjects.filter(o=>String(o.fields.objectLandlord)===key).map(o=>o.id));
     const blocked=activeArchiveMatches(r=>String(r.tenantId)===key||landlordObjects.has(r.objectId));
     if(blocked.length){contactStatus.textContent=archiveBlockMessage(blocked);return;}
     const count=savedLeases.filter(l=>String(l.tenantId)===key).length;
     if(!window.confirm('Kontakt „'+name+'“ löschen? '+count+' Mietverhältnis(se) werden entfernt. Objekte und Einheiten bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     contacts=contacts.slice();contacts[index]=null;
     removeLeaseDependencies(l=>String(l.tenantId)===key);
     savedUnits=savedUnits.map(u=>String(u.tenant)===key?{...u,tenant:''}:u);
     savedObjects=savedObjects.map(o=>({...o,fields:{...o.fields,...(String(o.fields.objectLandlord)===key?{objectLandlord:''}:{}),...(String(o.fields.objectManager)===key?{objectManager:''}:{})}}));
     for(const [id] of contactSelections){const field=byId(id);if(field.value===key)field.value='';}
     if(!commitMasterDeletion(previous,contactStatus))return;
     if(editingContact===index){openContact();toggleContactEntry(false);}
     updateContacts();renderContacts();renderUnits();renderBillingContacts();refreshPositionAllocations();byId('addContact').focus();
    }
    function renderContacts() {
     contactList.replaceChildren();
     contacts.forEach((contact, index) => {
      if (!contact) return;
      const [role, first, last] = contact;
      const label = [first,last].some(Boolean) ? [first,last,role].filter(Boolean).join(' · ') : [contactName(contact),role].join(' · ');
      const open = () => {
       contactReturnTarget='';openContact(index);
       contactRole.focus();
      };
      const edit = action(label, open);
      edit.className = 'contact-edit';
      const line = document.createElement('div');
      line.className = 'contact-row';
      line.append(edit, recordEditButton(label, open));
      contactList.append(line);
     });
     if (!contactList.childElementCount) contactList.textContent = 'Noch keine Kontakte vorhanden';
    }
    const notes = document.createElement('div');
    notes.setAttribute('role','status');
    
    const amountPattern = /^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/;
    function cents(value) {
     const cleaned = value.trim().replace(/\s*€$/, '');
     return amountPattern.test(cleaned) ? Number(cleaned.replace(/\./g, '').replace(',', '').replace('−','-')) : null;
    }
    const balanceBlocks = [...standardSections, {id:'all',title:'Endsumme WEG'}];
    const balancePanel = document.createElement('details');
    balancePanel.className='position-balance-panel';
    balancePanel.innerHTML = '<summary>Zwischen- und Endsummen mit dem Beleg abgleichen</summary>';
    const balanceFields = {};
    for (const {id,title} of balanceBlocks) {
     const group = document.createElement('fieldset');
     group.className = 'form-grid';
     const legend = document.createElement('legend');
     legend.textContent = title;
     group.append(legend);
     balanceFields[id] = ['Gesamtbetrag laut Beleg','Wohnungsbetrag laut Beleg'].map(label => {
      const field = document.createElement('label');
      field.textContent = label + ' ';
      const input = document.createElement('input');
      input.inputMode = 'decimal';
      input.placeholder = '0,00';
      const status = document.createElement('small');
      status.setAttribute('aria-live','polite');
      field.append(input, status);
      group.append(field);
      input.addEventListener('input', updateBalance);
      return {input,status};
     });
     balancePanel.append(group);
    }
    const positionTable = byId('unitReviewTable');
    const positionWrap = positionTable.closest('.position-table-wrap');
    positionWrap.after(balancePanel);
    const positionColumns = [...positionTable.tHead.rows[0].cells];
    const positionMeasure = document.createElement('canvas').getContext('2d');
    const positionObserver = new ResizeObserver(schedulePositionLayout);
    positionObserver.observe(positionWrap);
    document.fonts?.ready.then(schedulePositionLayout);
    function schedulePositionLayout() {
     if (!positionLayoutFrame) positionLayoutFrame = requestAnimationFrame(layoutPositionColumns);
    }
    function layoutPositionColumns() {
     positionLayoutFrame = 0;
     const width = positionWrap.clientWidth;
     if (!width) return;
     const measure = (element, values, extra = '') => {
      const style = getComputedStyle(element);
      positionMeasure.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      const spacing = parseFloat(style.letterSpacing) || 0;
      return Math.max(...values.map(value => {
       const text = value + extra;
       return positionMeasure.measureText(text).width + text.length * spacing;
      }));
     };
     const rows = reviewRows();
     for (const row of rows) {
      const name = row.querySelector('.review-position');
      const key = row.querySelector('.review-key');
      name.title = name.value + (row.dataset.ocrOriginal ? ' · Original im Beleg: '+row.dataset.ocrOriginal : '');
      key.title = key.selectedOptions[0]?.textContent ?? '';
     }
     const numberColumns = [
      {index: 2, input: '.review-money', sums: '.subtotal-total,.grand-total,.section-summary-total', sample: '88.888.888,88'},
      {index: 3, input: '.review-base', sample: '8888,88'},
      {index: 4, input: '.review-share', sample: '888,88'},
      {index: 5, input: '.review-result', sums: '.subtotal-share,.grand-share,.section-summary-share', sample: '888.888,88'},
     ];
     const widths = positionColumns.map(column => Math.ceil(measure(column, [column.textContent])) + 12);
     const firstInput = rows[0]?.querySelector('.review-position') ?? positionColumns[0];
     // Keep the previous position field width, with two extra characters and tighter gaps.
     const oldMoneyMinimum = 9 * (parseFloat(getComputedStyle(positionTable).getPropertyValue('--nic-body-font-size')) || 16) + 34;
     const oldPositionWidth = .42 * (width - Math.max(.20 * width, oldMoneyMinimum) -
      Math.max(.17 * width, oldMoneyMinimum) - 36);
     const positionNames=rows.map(row=>row.querySelector('.review-position').value).filter(Boolean);
     widths[0] = Math.max(132, Math.ceil(oldPositionWidth + measure(firstInput, ['88']) - 11), Math.ceil(measure(firstInput,positionNames.length?positionNames:['Position'],'88')+70));
     widths[6] = 44;
     let widestNumberField = 0;
     for (const {index, input, sums, sample} of numberColumns) {
      const fields = rows.map(row => row.querySelector(input));
      const font = fields[0] ?? positionColumns[index];
      const values = fields.map(field => field.value);
      const suffix = sums ? ' €' : '';
      const suffixWidth = measure(font, [suffix]);
      if (sums) positionTable.style.setProperty('--position-euro-width', suffixWidth + 'px');
      let content = Math.max(measure(font, [sample], suffix), measure(font, values.length ? values : [''], (sums ? '88.' : '88') + suffix));
      if (sums) {
       for (const sum of positionTable.querySelectorAll(sums)) {
        const value = sum.textContent.replace(/ €$/, '');
        content = Math.max(content, measure(sum, [value], '88. €'));
       }
      }
      const fieldWidth = Math.ceil(content) + 20;
      widestNumberField = Math.max(widestNumberField, fieldWidth);
      widths[index] = Math.max(widths[index], fieldWidth + 12);
     }
     const spare = width - widths.reduce((sum, track) => sum + track, 0);
     const stacked = width <= 720 || spare < 0;
     positionTable.classList.toggle('position-table-stacked', stacked);
     positionTable.style.setProperty('--position-card-field-width', widestNumberField + 12 + 'px');
     if (stacked) return;
     widths[2] += Math.ceil(spare / 2);
     widths[5] += Math.floor(spare / 2);
     positionColumns.forEach((column, index) => { column.style.width = widths[index] + 'px'; });
     positionTable.style.setProperty('--position-column-tracks', widths.map(track => track + 'px').join(' '));
    }
    function updateBalance() {
     for (const {id} of balanceBlocks) {
      const rows = reviewRows().filter(row => (id === 'all' || row.dataset.category === id) &&
       (valuesOf(row)[2].trim() || valuesOf(row)[5].trim()));
      balanceFields[id].forEach(({input,status}, index) => {
       const expected = cents(input.value);
       if (expected === null) {
        status.textContent = input.value.trim() ? ' Betrag mit zwei Nachkommastellen eingeben.' : '';
        return;
       }
       const amounts = rows.map(row => cents(valuesOf(row)[index ? 5 : 2]));
       if (!amounts.length || amounts.includes(null)) {
        status.textContent = ' Abgleich offen · Beträge fehlen oder sind ungültig.';
        return;
       }
       const sum = amounts.reduce((total, value) => total + value, 0);
       const difference = sum - expected;
       status.textContent = difference === 0 ? ' Summe stimmt · ' + germanMoney(sum / 100) :
        ' Erfasst: ' + germanMoney(sum / 100) + ' · Differenz zum Beleg: ' + germanMoney(difference / 100);
      });
     }
    }
    function readBalanceReferences(text) {
     const map = [
      [/^(?:summe )?kosten nicht umlag|^summe nicht umlag/i,'nicht_umlagefaehig'],
      [/^(?:summe )?kosten umlag|^summe umlag/i,'umlagefaehig'],
      [/^summe (?:erhaltungsrücklage|zuführung)|^beiträge zur rücklage/i,'ruecklage'],
      [/^summe einnahmen/i,'einnahmen'],
      [/^abrechnungssumme\b/i,'all']
     ];
     for (const line of text.split(/\r?\n/)) {
      const match = map.find(([pattern]) => pattern.test(line.trim()));
      if (!match) continue;
      const values = [...line.matchAll(/(?<![\d.,])([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?![\d.,])(?:\s*(?:€|EUR))?/gi)];
      if (values.length !== 2) continue;
      balanceFields[match[1]].forEach(({input},i) => { if (!input.value) input.value = values[i][1]; });
      balancePanel.open = true;
     }
     updateBalance();
    }
    
    // Per-position defaults for the currently stored object, using the existing catalogue.
    const keyPanel=root.querySelector('#schluessel article');
    const mappingTitle=keyPanel.querySelector('h3');
    mappingTitle.textContent='Verteilerschlüssel je Kostenposition';
    keyPanel.querySelector('p').textContent='Übliche WEG-Verteilerschlüssel sind als Vorschlag vorbelegt. Prüfe sie anhand der WEG-Abrechnung, Beschlüsse und des Mietvertrags. Heiz- und Wasserkosten können mehrere Schlüssel benötigen; ohne Zuordnung bleibt die Objektvorgabe offen.';
    const mappingGrid=document.createElement('div');mappingGrid.className='form-grid';
    const objectKeyFields=new Map();
    const defaultObjectKeys=new Map();
    const timeMethods={days:'Kalendertage',gtz:'Gradtagszahlen',meter:'Zwischenablesung / Mieterbetrag',review:'Grundlage prüfen'};
    function defaultTimeMethod(label){
     const n=normalizedLabel(label);
     if(/heizunggrundkosten|heizungsgrundkosten/.test(n))return 'gtz';
     if(/verbrauchskosten/.test(n))return 'meter';
     if(/heiz|warmwasser/.test(n)&&!/grundkosten/.test(n))return 'review';
     return 'days';
    }
    const gtzMonths=[170,150,130,80,40,0,0,0,30,80,120,160];
    const dayMs=86400000;
    function dateDay(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return NaN;const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s?d/dayMs:NaN;}
    function gtzWeight(from,to){let sum=0;for(let day=from;day<=to;day++){const d=new Date(day*dayMs),m=d.getUTCMonth(),y=d.getUTCFullYear();sum+=m>=5&&m<=7?40/92:gtzMonths[m]/new Date(Date.UTC(y,m+1,0)).getUTCDate();}return sum;}
    function billingUnitRecord() {
     const object = objectByName(byId('objectName').value);
     return savedUnits.find(unit => unit.objectId === object?.id &&
      canonical(unit.name) === canonical(byId('reviewUnit').value));
    }
    function billingTimeline() {
     const unit = billingUnitRecord();
     const leases = savedLeases.filter(lease => lease.unitId === unit?.id)
      .sort((a, b) => a.start.localeCompare(b.start));
     if (!leases.length) return null;
     const from = dateDay(byId('wizardFrom').value), to = dateDay(byId('wizardTo').value);
     if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 3660 ||
         leases.some(lease => leaseError(lease, leases))) return [];
     const segments = [];
     let cursor = from;
     for (const lease of leases) {
      const start = Math.max(from, dateDay(lease.start));
      const end = Math.min(to, lease.end ? dateDay(lease.end) : to);
      if (start > end) continue;
      if (cursor < start) segments.push({start: cursor, end: start - 1});
      segments.push({start, end, lease});
      cursor = end + 1;
     }
     if (cursor <= to) segments.push({start: cursor, end: to});
     return segments;
    }
    function segmentDate(day) { return new Date(day * dayMs).toISOString().slice(0, 10); }
    function segmentLabel(segment) {
     return (segment.lease ? tenantLabel(segment.lease.tenantId) : 'Leerstand · Eigentümer') +
      ' · ' + segmentDate(segment.start) + ' – ' + segmentDate(segment.end);
    }
    function timePeriod(){
     const a=dateDay(byId('wizardFrom').value),b=dateDay(byId('wizardTo').value),c=dateDay(byId('tenantFrom').value),d=dateDay(byId('tenantTo').value);
     if(![a,b,c,d].every(Number.isFinite)||b<a||d<c||Math.max(a,c)>Math.min(b,d)||b-a>3660)return null;
     const start=Math.max(a,c),end=Math.min(b,d),days=end-start+1,total=b-a+1;
     return {start,end,days,total,partial:days!==total,dayFactor:days/total,gtzFactor:gtzWeight(start,end)/gtzWeight(a,b)};
    }
    function timeRow(row,period){
     const name=row.querySelector('.review-position').value,raw=row.querySelector('.review-result').value;
     const object=objectByName(byId('objectName').value),key=row.dataset.category+'|'+normalizedLabel(name);
     const allocationKey = resolvedAllocationKey(row);
     const areaHeatingCosts = /^Wohnfläche(?:\s+mit\s+WW)?$/i.test(allocationKey.trim()) &&
      defaultTimeMethod(name) === 'review';
     const objectMethod = object?.timeMapping?.[key];
     const defaultMethod = allocationKey === 'Verbrauch' ? 'meter'
      : areaHeatingCosts ? 'days'
      : defaultTimeMethod(name);
     const method = row.dataset.timeMethod || (areaHeatingCosts && objectMethod === 'review' ? defaultMethod : objectMethod || defaultMethod);
     if(!validAllocatedPosition(row))return {method,amount:null,factor:null};
     const amount=parseGermanNumber(raw);
     if(!period)return {method,amount:null,factor:null};
     if(!period.partial||row.dataset.timeBasis==='tenant')return {method,amount,factor:1};
     if(row.dataset.timeBasis!=='unit'||method==='meter'||method==='review')return {method,amount:null,factor:null};
     const factor=method==='gtz'?period.gtzFactor:period.dayFactor;
     return {method,amount:Math.round(amount*factor*100)/100,factor};
    }
    function validAllocatedPosition(row){
     const [name, , total, , , amount] = valuesOf(row);
     return !!name.trim() && validReviewNumber(amount) && (!total.trim() || validReviewNumber(total));
    }
    function timeRelevantRows(){return reviewRows().filter(r=>r.dataset.category==='umlagefaehig'&&(r.querySelector('.review-money').value.trim()||r.querySelector('.review-result').value.trim()));}
    function timeReady(){
     const p = timePeriod();
     return billingTimeline() === null && !!p && timeRelevantRows().every(r=>timeRow(r,p).amount!==null);
    }
    function renderTimeDistribution(){
     const panel=byId('timeDistribution');if(!panel)return;
     paymentEditors.clear();
     panel.replaceChildren();const p=timePeriod();
     const timeline = billingTimeline();
     const selectedTenant = byId('tenantContact').value;
     if (timeline?.length || timeline === null && selectedTenant !== '') {
      const table = document.createElement('table');
      table.className = 'table distribution-summary';
      table.setAttribute('aria-label', 'Miet- und Leerstandszeiträume');
      const header = table.createTHead().insertRow();
      for (const title of ['Name', 'Zeitraum', 'Geleistete Vorauszahlung', 'Saldo']) {
       const cell = document.createElement('th');
       cell.scope = 'col';
       cell.textContent = title;
       header.append(cell);
      }
      const rows = table.createTBody();
      const updateSummary = () => {
       if (timeline) renderDistributionSummary(rows, timeline);
       else renderManualDistributionSummary(rows, selectedTenant, p);
      };
      if (timeline?.some(segment => segment.lease)) {
       const heading = document.createElement('h4');
       heading.textContent = 'Tatsächliche Vorauszahlung korrigieren?';
       panel.append(heading);
      }
      panel.append(table);
      updateSummary();
      if (timeline) {
       renderMeterReadings(panel, timeline, updateSummary);
       return;
      }
     }
     const info=document.createElement('p');info.className='muted';panel.append(info);
     if (timeline) {
      info.textContent = 'Abrechnungszeitraum und gespeicherte Mietverhältnisse prüfen.';
      return;
     }
     if(!p){info.textContent='Bitte gültigen Abrechnungs- und Mietzeitraum eingeben.';return;}
     if(!p.partial){info.textContent='Mietzeitraum entspricht der Abrechnungsperiode. Keine zeitliche Kürzung.';return;}
     info.textContent=p.days+' von '+p.total+' Tagen · Bitte je Position bestätigen, ob der Betrag für die gesamte Abrechnungsperiode der Wohnung oder bereits für den Mieter gilt.';
     for(const row of timeRelevantRows()){
      const line=document.createElement('div');line.className='form-grid';line.style.marginBottom='12px';
      const title=document.createElement('strong');title.className='full';title.textContent=row.querySelector('.review-position').value;line.append(title);
      const basis=document.createElement('select');basis.setAttribute('aria-label','Betragsgrundlage '+title.textContent);
      for(const [v,t] of [['','Bitte auswählen'],['unit','Wohnungsbetrag gesamte Periode'],['tenant','Bereits Mieterbetrag / Zwischenablesung']])basis.add(new Option(t,v));
      basis.value=row.dataset.timeBasis||'';
      const method=document.createElement('select');method.setAttribute('aria-label','Zeitverteiler '+title.textContent);
      for(const [v,t] of Object.entries(timeMethods))method.add(new Option(t,v));
      method.value=timeRow(row,p).method;
      const result=document.createElement('p');result.className='full muted';
      function update(){const t=timeRow(row,p);result.textContent=t.amount===null?'Offen – Betragsgrundlage oder Zwischenablesung prüfen.':germanMoney(t.amount)+' · '+(t.factor*100).toLocaleString('de-DE',{maximumFractionDigits:2})+' %';}
      basis.addEventListener('change',()=>{row.dataset.timeBasis=basis.value;update();renderManualDistributionSummary(panel.querySelector('tbody'),selectedTenant,p);});
      method.addEventListener('change',()=>{row.dataset.timeMethod=method.value;update();renderManualDistributionSummary(panel.querySelector('tbody'),selectedTenant,p);});
      line.append(basis,method,result);panel.append(line);update();
     }
    }
    const mappingSources=new Map(),mappingTouched=new Set(),mappingGroups=new Map();
    const allocationKeys=['Wohnfläche','Wohneinheit','MEA','Verbrauch','Direktzuordnung','Objektfläche','Objektfläche der Verwaltungseinheit','Personenanzahl','Personentage','Stellplätze'];
    function allocationKeyLabel(key) {
     if (key === 'Wohneinheit') return 'Gleicher Anteil je Einheit';
     if (key === 'Objektfläche') return 'Objektfläche gesamt';
     if (key === 'Objektfläche der Verwaltungseinheit') return 'Objektfläche der Einheit';
     return key;
    }
    // Editable starting suggestions for WEG accounting, not binding allocation rules.
    const suggestedAllocationKey=(section,label)=>{
     const custom = customPositions.find(item => item.category === section && item.label === label);
     if (custom) return custom.key;
     if(label==='Heiz- und Wasserkosten'||label.endsWith('Verbrauchskosten'))return 'Verbrauch';
     if(label.endsWith('Grundkosten'))return 'Wohnfläche';
     if(['Rauchmelderservice','Breitbandkabelgebühren','Verwaltervergütung'].includes(label))return 'Wohneinheit';
     if(['Grundsteuer','Mahngebühren','CO₂-Gutschrift (Vermieteranteil)','CO₂-Kosten (Vermieteranteil)'].includes(label))return 'Direktzuordnung';
     if(['Kaltwasser','Abwasser / Schmutzwasser'].includes(label))return 'Verbrauch';
     if(label==='Wasser – Grundkosten')return 'Wohnfläche';
     if(label==='Erstattungen')return 'MEA'; // Provisional WEG default; use the related expense key when known.
     return 'MEA';
    };
    let mappingFieldSerial=0;
    for(const section of standardSections){
     const group=document.createElement('details');group.className='billing-group full allocation-mapping-group';
     const title=document.createElement('summary');title.textContent=section.title;group.append(title);
     const fields=document.createElement('div');fields.className='form-grid';group.append(fields);mappingGrid.append(group);
     mappingGroups.set(section.id, {group, fields});
     for(const label of section.positions) appendMappingField(section,label,fields);
    }
    function appendMappingField(section,label,fields){
      const field=document.createElement('div');field.className='field';
      const select=document.createElement('select');select.id='objectPositionKey'+mappingFieldSerial++;
      select.add(new Option('Standard wiederherstellen',''));
      for(const key of allocationKeys)select.add(new Option(allocationKeyLabel(key),key));
      select.value=suggestedAllocationKey(section.id,label);
      const caption=document.createElement('label');caption.htmlFor=select.id;caption.textContent=label;
      const source=document.createElement('small');source.className='muted';source.textContent='Standard';
      const inputRow=document.createElement('div');inputRow.className='custom-position-input-row';
      inputRow.append(select);
      const custom=customPositions.find(item=>item.category===section.id&&item.label===label);
      if(custom)source.textContent=custom.origin==='learned'?'Individuell · Angelernt':'Individuell · Manuell angelegt';
      source.style.display='block';field.append(caption,inputRow,source);fields.append(field);
      const mapKey=section.id+'|'+normalizedLabel(label);objectKeyFields.set(mapKey,select);defaultObjectKeys.set(mapKey,select.value);mappingSources.set(mapKey,source);
      select.addEventListener('change',()=>{mappingTouched.add(mapKey);source.textContent='Manuell · noch nicht gespeichert';});
      if(customPositions.some(item=>item.category===section.id&&item.label===label)){
       const remove=action('×',()=>removeCustomPosition(section,label,field,mapKey));
       remove.className='contact-delete custom-position-remove';
       remove.setAttribute('aria-label','Kostenposition '+label+' löschen');remove.title='Kostenposition löschen';
       inputRow.append(remove);
      }else{
       const spacer=document.createElement('span');spacer.className='custom-position-spacer';spacer.setAttribute('aria-hidden','true');inputRow.append(spacer);
      }
    }
    const mappingStatus=document.createElement('div');mappingStatus.setAttribute('role','status');
    function removeCustomPosition(section,label,field,mapKey){
     const record=customPositions.find(item=>item.category===section.id&&item.label===label);
     if(!record)return;
     // Keep a currently entered settlement intact: make its effective key explicit
     // before removing the catalogue default. Archived documents are not edited.
     const affected=reviewRows().filter(row=>row.dataset.category===section.id&&normalizedLabel(row.querySelector('.review-position').value)===normalizedLabel(label)&&row.querySelector('.review-key').value==='Objektvorgabe');
     const populated=affected.filter(row=>valuesOf(row).slice(2).some(value=>String(value??'').trim()));
     const matches=record=>Array.isArray(record.editData?.rows)&&record.editData.rows.some(([category,values])=>category===section.id&&normalizedLabel(String(values?.[0]??''))===normalizedLabel(label));
     const drafts=settlementArchive.filter(item=>!item.sentAt&&matches(item));
     const sent=settlementArchive.filter(item=>item.sentAt&&matches(item));
     const active=reviewRows().some(row=>row.dataset.category===section.id&&normalizedLabel(row.querySelector('.review-position').value)===normalizedLabel(label)&&valuesOf(row).slice(2).some(value=>String(value??'').trim()));
     const warning=(active||drafts.length?' Diese Kostenposition wird in einem aktuellen Entwurf verwendet. Bitte prüfe die betroffenen Abrechnungen; vorhandene Beträge bleiben erhalten.':'')+(sent.length?' Bereits versendete Abrechnungen und ihre PDFs bleiben unverändert.':'');
     if(!window.confirm('Individuelle Kostenposition „'+label+'“ aus der zukünftigen Auswahl entfernen?'+warning))return;
     const preserved=populated.map(row=>({row,select:row.querySelector('.review-key'),key:resolvedAllocationKey(row)}));
     for(const item of preserved)if(allocationKeys.includes(item.key))item.select.value=item.key;
     if(preserved.length&&!saveDraft(mappingStatus,'')){
      for(const item of preserved)item.select.value='Objektvorgabe';
      return;
     }
     const next=customPositions.filter(item=>item!==record);
     try{localStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
     catch{mappingStatus.textContent='Kostenposition konnte nicht gelöscht werden.';return;}
     customPositions=next;
     const index=section.positions.indexOf(label);
     if(index>=0)section.positions.splice(index,1);
     objectKeyFields.delete(mapKey);defaultObjectKeys.delete(mapKey);mappingSources.delete(mapKey);mappingTouched.delete(mapKey);
     field.remove();
     for(const row of affected)if(!populated.includes(row))row.remove();
     updateSubtotals();
     mappingStatus.textContent='Kostenposition „'+label+'“ aus dem Katalog gelöscht.';
    }
    function defaultMappings(){return Object.fromEntries(defaultObjectKeys);}
    function repairAllocationDefaults(object){
     const mapping=object.allocationMapping||{},sources=object.allocationSources||{};
     for(const [key,value] of defaultObjectKeys){if(!allocationKeys.includes(mapping[key])){mapping[key]=value;delete sources[key];}}
     object.allocationMapping=mapping;object.allocationSources=sources;
    }
    function loadObjectMappings(){
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     mappingTouched.clear();
     for(const [key,field] of objectKeyFields){
      field.value=object?.allocationMapping?.[key]??defaultObjectKeys.get(key)??'';
      const custom=customPositions.find(item=>item.category+'|'+normalizedLabel(item.label)===key);
      const origin=custom?(custom.origin==='learned'?'Individuell · Angelernt':'Individuell · Manuell angelegt'):'Standard';
      const assignment=({manual:'Manuelle Zuordnung',ocr:'KI/OCR-Zuordnung'})[object?.allocationSources?.[key]];
      mappingSources.get(key).textContent=origin+(assignment?' · '+assignment:'');
     }
     mappingStatus.textContent='';
    }
    byId('keyObjectSelect').addEventListener('change',loadObjectMappings);
    const mappingSave=action('Zuordnungen speichern',()=>{
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     if(!object){mappingStatus.textContent='Wähle zuerst ein gespeichertes Objekt.';return;}
     const previous=object.allocationMapping,previousSources=object.allocationSources,previousTime=object.timeMapping;
     object.allocationMapping={...defaultMappings(),...previous};
     object.allocationSources={...previousSources};
     for(const key of mappingTouched){const value=objectKeyFields.get(key).value;if(allocationKeys.includes(value)){object.allocationMapping[key]=value;object.allocationSources[key]='manual';}else{object.allocationMapping[key]=defaultObjectKeys.get(key);delete object.allocationSources[key];}}
     if(!saveDraft(mappingStatus,'Zuordnungen für '+object.fields.propertyName+' gespeichert.')){object.allocationMapping=previous;object.allocationSources=previousSources;object.timeMapping=previousTime;return;}
     loadObjectMappings();mappingStatus.textContent='Zuordnungen für '+object.fields.propertyName+' gespeichert.';
     refreshPositionAllocations();
    });mappingSave.classList.add('settlement-highlight');
    const mappingReset=action('Standard wiederherstellen',()=>{
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     if(!object){mappingStatus.textContent='Wähle zuerst ein gespeichertes Objekt.';return;}
     if(!window.confirm('Alle Verteilerschlüssel für dieses Objekt auf Standard zurücksetzen? Der manuelle Schutz entfällt.'))return;
     const previous=object.allocationMapping,previousSources=object.allocationSources;
     const previousTime=object.timeMapping;object.allocationMapping=defaultMappings();object.allocationSources={};
     if(!saveDraft(mappingStatus,'')){object.allocationMapping=previous;object.allocationSources=previousSources;object.timeMapping=previousTime;return;}
     loadObjectMappings();mappingStatus.textContent='Standard wiederhergestellt.';refreshPositionAllocations();
    });
    const mappingActions=document.createElement('div');mappingActions.className='foot-actions';mappingActions.append(mappingStatus,mappingReset,mappingSave);
    const customEditor=document.createElement('div');
    customEditor.className='form-grid full';
    customEditor.hidden=true;
    const customName=document.createElement('input');customName.id='customPositionName';customName.maxLength=160;
    const customCategory=document.createElement('select');customCategory.id='customPositionCategory';
    for(const section of standardSections)customCategory.add(new Option(section.title,section.id));
    const customKey=document.createElement('select');customKey.id='customPositionKey';
    for(const key of allocationKeys)customKey.add(new Option(allocationKeyLabel(key),key));
    for(const [caption,input] of [['Kostenbezeichnung',customName],['Kategorie',customCategory],['Verteilerschlüssel',customKey]]){
     const field=document.createElement('div');field.className='field';
     const label=document.createElement('label');label.htmlFor=input.id;label.textContent=caption;
     field.append(label,input);customEditor.append(field);
    }
    const customStatus=document.createElement('p');customStatus.className='full';customStatus.setAttribute('role','status');
    const customSave=action('Kostenposition speichern',()=>{
     const label=customName.value.trim().replace(/\s+/g,' ');
     const section=standardSections.find(item=>item.id===customCategory.value);
     const key=customKey.value;
     if(!label||!section||!allocationKeys.includes(key)){customStatus.textContent='Bitte Bezeichnung, Kategorie und Verteilerschlüssel angeben.';return;}
     if(!normalizedLabel(label)||section.positions.some(name=>normalizedLabel(name)===normalizedLabel(label))){customStatus.textContent='Diese Kostenposition existiert bereits oder hat keine gültige Bezeichnung.';return;}
     const next=[...customPositions,{category:section.id,label,key,origin:'manual'}];
     try{localStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
     catch{customStatus.textContent='Kostenposition konnte nicht gespeichert werden.';return;}
     customPositions=next;section.positions.push(label);
     const target=mappingGroups.get(section.id);
     appendMappingField(section,label,target.fields);
     target.group.open=true;
     customEditor.hidden=true;customName.value='';customStatus.textContent='';
     mappingStatus.textContent='Individuelle Kostenposition „'+label+'“ gespeichert.';
     refreshPositionAllocations();
    });customSave.classList.add('settlement-highlight');
    const customCancel=action('Abbrechen',()=>{customEditor.hidden=true;customStatus.textContent='';});
    const customActions=document.createElement('div');customActions.className='foot-actions full';customActions.append(customCancel,customSave);
    customEditor.append(customStatus,customActions);
    const addCustomPosition=action('＋ Kostenposition hinzufügen',()=>{customEditor.hidden=!customEditor.hidden;if(!customEditor.hidden){customName.focus();customEditor.scrollIntoView({block:'nearest'});}});
    addCustomPosition.classList.add('settlement-highlight');
    addCustomPosition.style.marginInlineEnd='auto';
    mappingActions.prepend(addCustomPosition);
    keyPanel.append(mappingGrid,customEditor,mappingActions);
    function decimalFromMaster(value,htmlNumber=false){
     const v=String(value??'').trim();
     if(!v)return '';
     if(htmlNumber&&/^\d+(?:\.\d+)?$/.test(v))return v.replace('.',',');
     return validReviewNumber(v)&&parseGermanNumber(v)>=0?v:'';
    }
    function meaParts(value){
     const v=String(value??'').trim();
     const ratio=v.match(/^([^/]+)\/([^/]+)$/);
     if(ratio)return [decimalFromMaster(ratio[1]),decimalFromMaster(ratio[2])];
     const percent=v.match(/^(.+?)\s*%$/);
     if(percent)return [decimalFromMaster(percent[1]),'100'];
     return [decimalFromMaster(v),''];
    }
    function allocationValues(key){
     const val=id=>byId(id).value;
     if(key==='Objektfläche der Verwaltungseinheit')return ['',decimalFromMaster(val('billingUnitObjectArea'))];
     if(key==='Objektfläche')return [decimalFromMaster(val('billingObjectArea'),true),decimalFromMaster(val('billingUnitObjectArea'))];
     if(key==='Wohnfläche')return [decimalFromMaster(val('billingObjectArea'),true),decimalFromMaster(val('billingUnitArea'))];
     // Person counts, person-days and parking counts are document-specific; do not infer them from contacts or a parking checkbox.
     if(key==='Wohneinheit')return [decimalFromMaster(val('billingObjectUnits'),true),val('reviewUnit').trim()?'1':''];
     if(key==='MEA'){
      const [total,totalDen]=meaParts(val('billingObjectShare'));
      const [part,partDen]=meaParts(val('billingUnitShare'));
      if(totalDen&&partDen&&parseGermanNumber(totalDen)!==parseGermanNumber(partDen))return ['',''];
      if(!totalDen&&partDen&&parseGermanNumber(total)!==parseGermanNumber(partDen))return ['',''];
      if(totalDen&&!partDen)return [total,''];
      return [total,part];
     }
     if(key==='Direktzuordnung'&&val('reviewUnit').trim())return ['1','1'];
     return ['',''];
    }
    function resolvedAllocationKey(row) {
     const selectedKey = row.querySelector('.review-key').value;
     if (selectedKey !== 'Objektvorgabe') return selectedKey;
     const object = objectByName(byId('objectName').value);
     const mapKey = row.dataset.category + '|' + normalizedLabel(row.querySelector('.review-position').value);
     return object?.allocationMapping?.[mapKey] ?? defaultObjectKeys.get(mapKey) ?? '';
    }
    function applyPositionAllocation(row,keyChanged=false){
     const key = resolvedAllocationKey(row);
     const values=allocationValues(key);
     ['base','share'].forEach((name,i)=>{
      const field=row.querySelector('.review-'+name);
      if(keyChanged)delete field.dataset.manualValue;
      if(field.dataset.manualValue)return;
      if(keyChanged||!field.value.trim()||field.dataset.autoValue!==undefined){
       field.value=values[i];if(values[i])field.dataset.autoValue=values[i];else delete field.dataset.autoValue;
      }
     });
     const result=row.querySelector('.review-result');
     if(keyChanged)result.value='';
     if(result.dataset.calculated||!result.value.trim())recalculateReviewRow(row);
    }
    function refreshPositionAllocations(){
     for(const row of reviewRows())applyPositionAllocation(row);
     updateSubtotals();
    }
    const draftFields = [...root.querySelectorAll('#abrechnung input[id]:not([type=file]), #abrechnung select[id]:not(#objectMatch,#billingUnit,#billingUnitTenant), #objectDetailPanel input[id], #objectDetailPanel select[id], #schluessel select[id^=objectPositionKey]')];
    const storageKey = 'nic-settlement-draft-v1';
    let savedUnits = [];
    let savedObjects=[], savedLeases=[];
    let modelBlocked=false;
    const modelId=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
    const canonical=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
    const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const overlaps=(a,b)=>a.start<=(b.end||'9999-12-31')&&b.start<=(a.end||'9999-12-31');
    function leaseError(lease,others){
     if(!Number.isFinite(dateDay(lease.start))||lease.end&&(!Number.isFinite(dateDay(lease.end))||lease.end<lease.start))return 'Mietbeginn und Mietende prüfen.';
     if(others.some(x=>x.id!==lease.id&&x.unitId===lease.unitId&&overlaps(x,lease)))return 'Zeitliche Überschneidung in derselben Einheit.';
     const seen=new Set();
     for(const p of lease.periods||[]){
      if(!p.validFrom||p.validFrom<lease.start||lease.end&&p.validFrom>lease.end||seen.has(p.validFrom))return 'Mietänderung liegt außerhalb des Mietverhältnisses oder ist doppelt.';
      if (['coldRent', 'operatingCosts'].some(key => p[key] == null || p[key] === '' || !Number.isFinite(Number(p[key])) || Number(p[key]) < 0)) return 'Kaltmiete und Betriebskosten müssen vollständig und nicht negativ sein.';
      if (p.heatingCosts != null && (!Number.isFinite(Number(p.heatingCosts)) || Number(p.heatingCosts) < 0)) return 'Heizkosten müssen nicht negativ sein.';
      seen.add(p.validFrom);
     }return '';
    }
    function currentLease(unitId,date=todayISO()){return savedLeases.find(x=>x.unitId===unitId&&x.start<=date&&(!x.end||x.end>=date));}
    function objectByName(name){return savedObjects.find(o=>canonical(o.fields.propertyName)===canonical(name));}
    function modelError(objects,units,leases){
     for(const o of objects){const max=Number(o.fields.propertyUnits),count=units.filter(u=>u.objectId===o.id).length;if(count&&(!Number.isInteger(max)||max<1||count>max))return 'Einheitenzahl für '+o.fields.propertyName+' fehlt oder ist überschritten.';}
     for(const u of units)if(!objects.some(o=>o.id===u.objectId))return 'Einheit ohne eindeutiges Objekt.';
     for(const lease of leases){if(!units.some(u=>u.id===lease.unitId)||!contacts[Number(lease.tenantId)])return 'Mietverhältnis ohne Einheit oder Kontakt.';const error=leaseError(lease,leases);if(error)return error;}
     return '';
    }
    function setObjectOptions(select,placeholder,selected){select.replaceChildren(new Option(placeholder,''));for(const o of savedObjects)select.add(new Option(o.fields.propertyName,o.id));select.value=selected||'';}
    function propertySnapshot(){return Object.fromEntries([...root.querySelectorAll('#objectDetailPanel input[id],#objectDetailPanel select[id]')].map(f=>[f.id,f.value]));}
    let editingObjectId='';
    function editObject(o){editingObjectId=o?.id||'';byId('objectDetailTitle').textContent=o?'Objekt bearbeiten':'Objekt erfassen';for(const [id,v] of Object.entries(o?.fields||Object.fromEntries(Object.keys(propertySnapshot()).map(k=>[k,'']))))if(byId(id))byId(id).value=v;setEditorDeleteTarget(removeObject,o?.fields.propertyName??null);objectAllocationButton.hidden=!o;toggleObjectEntry(true);}
    function recordEditButton(name, callback) {
     const button = action('', callback);
     button.className = 'contact-edit record-edit';
     button.title = name + ' bearbeiten';
     button.setAttribute('aria-label', button.title);
     button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15l-1 5z"/></svg>';
     return button;
    }
    function editorDeleteButton(callback) {
     const button = recordRemoveButton('', callback);
     button.classList.add('editor-delete');
     button.hidden = true;
     return button;
    }
    function setEditorDeleteTarget(button, name) {
     button.hidden = name === null;
     button.title = name === null ? '' : name + ' löschen';
     button.setAttribute('aria-label', button.title);
    }
    const removeObject = editorDeleteButton(() => deleteObject(editingObjectId));
    byId('saveProperty').parentElement.prepend(removeObject);
    const objectAllocationButton = action('Kostenpositionen und Verteilerschlüssel', () => {
     const objectSelect = byId('keyObjectSelect');
     objectSelect.value = editingObjectId;
     loadObjectMappings();
     mappingGrid.querySelector('.allocation-mapping-group').open = true;
     root.querySelector('.settings-gear').click();
     root.querySelector('[data-settings-page="schluessel"]').click();
     objectSelect.focus();
    });
    objectAllocationButton.hidden = true;
    byId('saveProperty').before(objectAllocationButton);
    function recordRemoveButton(name,callback){
     const button=action('×',callback);button.className='contact-delete';button.setAttribute('aria-label',name+' löschen');button.title=name+' löschen';return button;
    }
    function deleteObject(id){
     const o=savedObjects.find(x=>x.id===id);if(!o)return;
     const ids=new Set(savedUnits.filter(u=>u.objectId===id).map(u=>u.id));
     const blocked=activeArchiveMatches(r=>r.objectId===id||ids.has(r.unitId));
     if(blocked.length){window.alert(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>ids.has(l.unitId)).length;
     if(!window.confirm('Objekt „'+o.fields.propertyName+'“ wirklich löschen? '+ids.size+' Einheit(en) und '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Kontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===id)for(const key of [...objectFields.map(x=>x[1]),'objectMatch','billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant','billingLandlord'])byId(key).value='';
     removeLeaseDependencies(l=>ids.has(l.unitId));
     savedUnits=savedUnits.filter(u=>!ids.has(u.id));savedObjects=savedObjects.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){window.alert(status.textContent);return;}
     if(editingObjectId===id){editObject(null);toggleObjectEntry(false);}
     if(ids.has(editingUnitId)){editUnit();toggleUnitEntry(false);}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function deleteUnit(id){
     const u=savedUnits.find(x=>x.id===id);if(!u)return;
     const blocked=activeArchiveMatches(r=>r.unitId===id);
     if(blocked.length){window.alert(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>l.unitId===id).length;
     if(!window.confirm('Einheit „'+u.name+'“ wirklich löschen? '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Mieterkontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===u.objectId&&canonical(byId('reviewUnit').value)===canonical(u.name))for(const key of ['billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant'])byId(key).value='';
     removeLeaseDependencies(l=>l.unitId===id);savedUnits=savedUnits.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){window.alert(status.textContent);return;}
     if(editingUnitId===id){editUnit();toggleUnitEntry(false);byId('addUnit').focus();}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function renderObjects(){
     const list=byId('objectOverview');list.replaceChildren();
     if(!savedObjects.length){list.textContent='Noch keine Objekte vorhanden';return;}
     for(const o of savedObjects){const row=document.createElement('div');row.className='contact-row';const link=action(o.fields.propertyName,()=>editObject(o));link.className='contact-edit';row.append(link,recordEditButton(o.fields.propertyName,()=>{editObject(o);byId('propertyName').focus();}));list.append(row);}
    }
    const objectFields = [
     ['propertyName','objectName'], ['propertyStreet','objectStreet'],
     ['propertyPostal','objectPostal'], ['propertyCity','objectCity'],
     ['propertyArea','billingObjectArea'], ['propertyUnits','billingObjectUnits'],
     ['propertyOwnershipShare','billingObjectShare'], ['objectLandlord','billingObjectLandlord']
    ];
    function refreshBillingChoices(){
     const object=objectByName(byId('objectName').value),keySelect=byId('keyObjectSelect');
     setObjectOptions(byId('objectMatch'),'Objekt auswählen',object?.id);
     const selectedKeyObject=keySelect.value||object?.id||(savedObjects.length===1?savedObjects[0].id:'');
     setObjectOptions(keySelect,'Objekt wählen',selectedKeyObject);loadObjectMappings();
     const unitSelect=byId('billingUnit');unitSelect.replaceChildren(new Option('Wohnung auswählen',''));
     for(const u of savedUnits.filter(u=>u.objectId===object?.id))unitSelect.add(new Option(u.name,u.id));
     unitSelect.value=savedUnits.find(u=>u.objectId===object?.id&&canonical(u.name)===canonical(byId('reviewUnit').value))?.id||'';
    }
    byId('objectMatch').addEventListener('change',event=>{
     const o=savedObjects.find(x=>x.id===event.target.value);if(!o)return;
     for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
     byId('billingLandlord').value=byId('billingObjectLandlord').value;
     for(const id of ['reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact'])byId(id).value='';
     refreshBillingChoices();renderBillingContacts();applyLearnedWegLabels(o);refreshPositionAllocations();
    });
    byId('billingObjectLandlord').addEventListener('change', () => {
     byId('billingLandlord').value = byId('billingObjectLandlord').value;
     renderBillingContacts();
    });
    byId('billingUnit').addEventListener('change', event => {
     const unit = savedUnits.find(item => item.id === event.target.value);
     if (!unit) return;
     for (const [id,value] of Object.entries({
      reviewUnit:unit.name, unitLocation:unit.floor, billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,
      billingUnitShare:unit.share, tenantContact:currentLease(unit.id,byId('wizardFrom').value||todayISO())?.tenantId||''
     })) byId(id).value = value ?? '';
     renderBillingContacts();refreshPositionAllocations();
    });
    function appendBillingDetails(container, entries) {
     const list = document.createElement('dl');
     list.className = 'billing-contact-fields';
     for (const [label,value] of entries) {
      const field = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value || '';
      field.append(term,detail);
      list.append(field);
     }
     container.append(list);
    }
    function renderBillingContacts() {
     const timeline = billingTimeline();
     const segment = timeline?.find(item => item.lease);
     for (const id of ['tenantContact', 'billingUnitTenant', 'tenantFrom', 'tenantTo']) {
      byId(id).disabled = timeline !== null;
     }
     if (timeline !== null) {
      byId('tenantContact').value = segment ? String(segment.lease.tenantId) : '';
      byId('tenantFrom').value = segment ? segmentDate(segment.start) : '';
      byId('tenantTo').value = segment ? segmentDate(segment.end) : '';
     }
     byId('billingUnitTenant').value = byId('tenantContact').value;
     const addTenant = byId('tenantContact').nextElementSibling;
     if (addTenant) addTenant.hidden = timeline !== null;
     byId('billingTenancySummary').textContent = timeline
      ? timeline.map(segmentLabel).join(' | ') || 'Abrechnungszeitraum prüfen.'
      : '';
     for (const [selectId,containerId] of [['tenantContact','billingTenantDetails'],['billingLandlord','billingLandlordDetails']]) {
      const container = byId(containerId);
      container.replaceChildren();
      const index = byId(selectId).value;
      const contact = index === '' ? null : contacts[Number(index)];
      for (const [title,indices] of [['Name',[1,2]],['Anschrift',[5,6,7]],['Kontakt',[3,4]],['Bankverbindung',[8,9,10,11]]]) {
       const group = document.createElement('section');
       group.className = 'billing-contact-group';
       const heading = document.createElement('h4');
       heading.className = 'section-title';
       heading.textContent = title;
       group.append(heading);
       appendBillingDetails(group,indices.map(i => [contactFields[i].previousElementSibling.textContent,contact?.[i]]));
       container.append(group);
      }
      if (selectId === 'tenantContact') {
       const tenancy = timeline === null ? contact?.[contactFields.length] : segment?.lease;
       appendBillingDetails(container,[['Mietbeginn',tenancy?.start?.split('-').reverse().join('.')],['Mietende',tenancy?.end?.split('-').reverse().join('.')]]);
       for (const period of tenancy?.periods ?? []) {
        appendBillingDetails(container,rentFields.map(([key,label]) => [label,key === 'validFrom' ?
         period[key].split('-').reverse().join('.') : period[key] && germanMoney(Number(period[key]))]));
       }
      }
     }
    }
    const billingTenancySummary = document.createElement('p');
    billingTenancySummary.id = 'billingTenancySummary';
    billingTenancySummary.className = 'mini';
    byId('billingTenantDetails').before(billingTenancySummary);
    for (const id of ['wizardFrom', 'wizardTo', 'wizardYear', 'reviewUnit', 'objectName']) {
     byId(id).addEventListener('input', renderBillingContacts);
    }
    for (const id of ['tenantContact','billingLandlord']){
     const select=byId(id),line=document.createElement('div');line.className='billing-contact-select-line';select.before(line);line.append(select);
     const add=action('+ Kontakt hinzufügen',()=>{root.querySelector('[data-page="kontakte"]').click();openContact();contactReturnTarget=id;contactRole.value=id==='tenantContact'?'Mieter/in':'Vermieter/in';syncTenancyPanel();contactRole.focus();});add.className='contact-edit';line.append(add);
     select.addEventListener('change',()=>{if(id==='billingLandlord')byId('billingObjectLandlord').value=select.value;renderBillingContacts();});
    }
    root.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{contactReturnTarget='';}));
    byId('billingUnitTenant').addEventListener('change',event => {
     byId('tenantContact').value = event.target.value;
     renderBillingContacts();
    });
    function toggleUnitEntry(open){const body=byId('unitEntryBody'),button=byId('unitEntryToggle');body.hidden=!open;button.textContent=open?'−':'+';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Einheitenerfassung schließen':'Einheitenerfassung öffnen');}
    byId('unitEntryToggle').addEventListener('click',()=>toggleUnitEntry(byId('unitEntryBody').hidden));
    let editingUnitId='';
    const leaseEditor=document.createElement('details');leaseEditor.className='billing-group';
    const leaseSummary=document.createElement('summary');leaseSummary.textContent='Mieterwechsel';leaseEditor.append(leaseSummary);
    const leaseHistory=document.createElement('div');leaseEditor.append(leaseHistory);
    const leaseForm=document.createElement('div');leaseForm.className='form-grid';leaseEditor.append(leaseForm);
    function leaseField(label,input){const f=document.createElement('label');f.className='field';f.textContent=label;f.append(input);leaseForm.append(f);return input;}
    const previousTenant=leaseField('Aktueller Mieter',document.createElement('select'));
    const previousEnd=leaseField('Mietende',document.createElement('input'));previousEnd.type='date';
    const nextTenant=leaseField('Neuer Mieter',document.createElement('select'));
    const nextStart=leaseField('Mietbeginn',document.createElement('input'));nextStart.type='date';
    const leaseStatus=document.createElement('p');leaseStatus.className='mini';leaseStatus.setAttribute('role','status');
    function tenantLabel(id){const t=contacts[Number(id)];return t?contactName(t):'Unbekannter Kontakt';}
    function refreshLeaseEditor(unit){
     leaseEditor.hidden=!unit;leaseEditor.open=false;leaseStatus.textContent='';leaseHistory.replaceChildren();
     const leases=unit?savedLeases.filter(l=>l.unitId===unit.id).sort((a,b)=>a.start.localeCompare(b.start)):[];
     previousTenant.replaceChildren(new Option('Kein bisheriges Mietverhältnis ändern',''));
     for(const l of leases){const p=document.createElement('p');p.className='mini';p.textContent=tenantLabel(l.tenantId)+' · '+l.start+' – '+(l.end||'offen');leaseHistory.append(p);previousTenant.add(new Option(p.textContent,l.id));}
     previousTenant.value=leases.at(-1)?.id||'';previousEnd.value=leases.at(-1)?.end||'';
     nextTenant.replaceChildren(new Option('Mieter auswählen',''));
     contacts.forEach((t,i)=>{if(t?.[0]==='Mieter/in')nextTenant.add(new Option(tenantLabel(i),String(i)));});nextStart.value='';
    }
    previousTenant.addEventListener('change',()=>{previousEnd.value=savedLeases.find(l=>l.id===previousTenant.value)?.end||'';});
    nextTenant.addEventListener('change',()=>{nextStart.value=nextTenant.value!==''?(contacts[Number(nextTenant.value)]?.[contactFields.length]?.start||''):'';});
    function prepareLeaseChange(unit,status){
     const fail=m=>{status.textContent=m;leaseStatus.textContent=m;return null;};const old=savedLeases.find(l=>l.id===previousTenant.value&&l.unitId===unit.id);
     const id=nextTenant.value,t=id!==''?contacts[Number(id)]:null,start=nextStart.value,end=previousEnd.value;
     if(!t||!Number.isFinite(dateDay(start)))return fail('Bitte neuen Mieter und gültigen Mietbeginn auswählen.');
     if(old&&(!Number.isFinite(dateDay(end))||end<old.start||end>=start))return fail('Das bisherige Mietverhältnis muss vor dem neuen beginnen bzw. enden.');
     if(old&&old.end&&old.end!==end)return fail('Ein bereits beendetes Mietverhältnis bitte über den Kontakt korrigieren.');
     const tenancy=t[contactFields.length]||{};
     if(tenancy.start&&tenancy.start!==start)return fail('Mietbeginn stimmt nicht mit dem Kontakt überein. Bitte dort korrigieren.');
     if(tenancy.end&&tenancy.end<start)return fail('Mietende des neuen Kontakts liegt vor Mietbeginn.');
     let candidate=savedLeases.map(l=>old&&l.id===old.id?{...l,end}:l);
     // Reopening an already recorded change must preserve the successor's identity and history.
     const matching=candidate.filter(l=>l.unitId===unit.id&&String(l.tenantId)===id&&l.start===start);
     if(matching.length>1)return fail('Mehrere identische Mietverhältnisse vorhanden. Bitte Datenbestand prüfen.');
     const successor=matching[0];
     if(successor&&successor.id===old?.id)return fail('Alter und neuer Mietvertrag dürfen nicht identisch sein.');
     if(!successor)candidate.push({id:modelId(),unitId:unit.id,tenantId:id,start,end:tenancy.end||'',periods:tenancy.periods||[]});
     const error=modelError(savedObjects,savedUnits,candidate);if(error)return fail(error);
     const nextContacts=contacts.slice();
     if(!successor){
      nextContacts[Number(id)]=t.slice();
      nextContacts[Number(id)][contactFields.length]={...tenancy,start,end:tenancy.end||'',periods:tenancy.periods||[]};
     }
     if(old&&String(old.tenantId)!==id&&savedLeases.filter(l=>String(l.tenantId)===String(old.tenantId)).length===1){
      const previousIndex=Number(old.tenantId),previousContact=contacts[previousIndex];
      if(previousContact){
       nextContacts[previousIndex]=previousContact.slice();
       nextContacts[previousIndex][contactFields.length]={...(previousContact[contactFields.length]||{}),start:old.start,end,periods:old.periods||[]};
      }
     }
     return {leases:candidate,contacts:nextContacts};
    }
    leaseEditor.append(leaseStatus);
    root.querySelector('.unit-features').after(leaseEditor);leaseEditor.hidden=true;

    const unitEditFields={unitName:'name',unitFloor:'floor',unitArea:'area',unitObjectArea:'objectArea',unitShare:'share',unitRooms:'rooms',unitGardenArea:'gardenArea'};
    const unitObjectSelect = byId('unitObjectSelect');
    const unitObjectMenu = createSectionMenu([], unitObjectSelect.getAttribute('aria-label'), id => {
     unitObjectSelect.value = id;
     unitObjectSelect.dispatchEvent(new Event('change'));
    });
    unitObjectMenu.element.classList.add('unit-object-menu');
    unitObjectSelect.after(unitObjectMenu.element);
    function editUnit(unit=null){
     editingUnitId=unit?.id||'';toggleUnitEntry(true);
     if (unit) {
      unitObjectSelect.value = unit.objectId;
      unitObjectMenu.setActive(unitObjectSelect.value);
     }
     for(const [id,key] of Object.entries(unitEditFields))byId(id).value=unit?.[key]??'';
     for(const [id,key] of [['unitBalcony','balcony'],['unitCellar','cellar'],['unitParking','parking']])byId(id).checked=!!unit?.[key];
     const lease=unit?currentLease(unit.id):null;
     byId('unitTenant').value=lease?String(lease.tenantId):'';
     byId('unitTenant').disabled=!!unit&&savedLeases.some(l=>l.unitId===unit.id);
     byId('saveUnit').textContent=unit?'Änderungen speichern':'Einheit übernehmen';
     byId('unitName').closest('article').querySelector('h3').textContent=unit?'Einheit bearbeiten':'Einheit erfassen';
     setEditorDeleteTarget(removeUnit, unit?.name ?? null);
     byId('unitSaveStatus').hidden=true;
     root.querySelector('.unit-features').open=false;
     refreshLeaseEditor(unit);
    }
    const removeUnit = editorDeleteButton(() => deleteUnit(editingUnitId));
    byId('saveUnit').before(removeUnit);
    const unitRows=byId('unitRows'),unitOverviewTable=unitRows.closest('table'),unitOverviewCard=unitOverviewTable.closest('article');
    const mobileUnits=document.createElement('div');mobileUnits.className='mobile-unit-overview';
    const mobileUnitTools=document.createElement('div');mobileUnitTools.className='mobile-unit-tools';
    const mobileUnitCount=document.createElement('span');mobileUnitCount.className='mini';
    const mobileUnitSearchToggle=action('',()=>{mobileUnitSearch.hidden=!mobileUnitSearch.hidden;mobileUnitSearchToggle.setAttribute('aria-expanded',String(!mobileUnitSearch.hidden));if(!mobileUnitSearch.hidden)mobileUnitSearch.focus();});
    mobileUnitSearchToggle.className='contact-edit';mobileUnitSearchToggle.setAttribute('aria-label','Einheiten suchen');mobileUnitSearchToggle.setAttribute('aria-expanded','false');
    mobileUnitSearchToggle.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
    const mobileUnitFilterToggle=action('',()=>{mobileUnitFilters.hidden=!mobileUnitFilters.hidden;mobileUnitFilterToggle.setAttribute('aria-expanded',String(!mobileUnitFilters.hidden));});
    mobileUnitFilterToggle.className='contact-edit';mobileUnitFilterToggle.setAttribute('aria-label','Einheiten filtern');mobileUnitFilterToggle.setAttribute('aria-expanded','false');
    mobileUnitFilterToggle.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>';
    const mobileUnitSearch=document.createElement('input');mobileUnitSearch.type='search';mobileUnitSearch.placeholder='Einheit oder Mieter suchen';mobileUnitSearch.setAttribute('aria-label','Einheiten suchen');mobileUnitSearch.hidden=true;
    const mobileUnitFilters=document.createElement('div');mobileUnitFilters.className='mobile-unit-filters';mobileUnitFilters.hidden=true;
    const mobileUnitFloor=document.createElement('select'),mobileUnitStatus=document.createElement('select');
    mobileUnitFloor.setAttribute('aria-label','Etage / Lage');mobileUnitStatus.setAttribute('aria-label','Vermietungsstatus');
    for(const [value,label] of [['','Alle Mietstatus'],['rented','Vermietet'],['vacant','Nicht aktuell vermietet']])mobileUnitStatus.add(new Option(label,value));
    for(const [label,control] of [['Etage / Lage',mobileUnitFloor],['Vermietungsstatus',mobileUnitStatus]]){const field=document.createElement('label');field.className='field';field.append(document.createTextNode(label),control);mobileUnitFilters.append(field);}
    const mobileUnitList=document.createElement('div');mobileUnitList.className='mobile-unit-list';
    mobileUnitTools.append(mobileUnitCount,mobileUnitSearchToggle,mobileUnitFilterToggle);
    mobileUnits.append(mobileUnitTools,mobileUnitSearch,mobileUnitFilters,mobileUnitList);unitOverviewTable.after(mobileUnits);unitOverviewCard.classList.add('unit-overview-card');
    let mobileUnitData=[],mobileOpenUnit='';
    function renderMobileUnitList(){
     const q=mobileUnitSearch.value.trim().toLocaleLowerCase('de');
     const filtered=mobileUnitData.filter(u=>{const lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;return (!q||[u.name,u.floor,contact?contactName(contact):''].some(v=>String(v??'').toLocaleLowerCase('de').includes(q)))&&(!mobileUnitFloor.value||String(u.floor??'')===mobileUnitFloor.value)&&(!mobileUnitStatus.value||(mobileUnitStatus.value==='rented'?!!lease:!lease));});
     mobileUnitCount.textContent=(filtered.length===mobileUnitData.length?String(filtered.length):filtered.length+' von '+mobileUnitData.length)+' '+(mobileUnitData.length===1?'Einheit':'Einheiten');
     mobileUnitList.replaceChildren();
     for(const u of filtered){
      const entry=document.createElement('div');entry.className='mobile-unit-entry';
      const head=document.createElement('div');head.className='mobile-unit-entry-head';
      const lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;
      const toggle=document.createElement('button');toggle.type='button';toggle.className='contact-edit mobile-unit-toggle';toggle.setAttribute('aria-expanded',String(mobileOpenUnit===u.id));
      const title=document.createElement('span');title.textContent=u.name;const mark=document.createElement('span');mark.className='mobile-unit-mark';mark.setAttribute('aria-hidden','true');mark.textContent=mobileOpenUnit===u.id?'−':'+';
      toggle.append(title,mark);
      toggle.addEventListener('click',()=>{mobileOpenUnit=mobileOpenUnit===u.id?'':u.id;renderMobileUnitList();const active=Array.from(mobileUnitList.querySelectorAll('.mobile-unit-toggle')).find(b=>b.dataset.unitId===u.id);active?.focus({preventScroll:true});});toggle.dataset.unitId=u.id;
      const edit=recordEditButton(u.name,()=>{editUnit(u);byId('unitName').focus();});
      head.append(toggle,edit);entry.append(head);
      if(mobileOpenUnit===u.id){
       const detail=document.createElement('dl');detail.className='mobile-unit-detail';
       for(const [label,value] of [['Etage / Lage',u.floor],['Fläche',u.area?u.area+' m²':''],['MEA',u.share],['Mieter/in',contact?contactName(contact):'Nicht zugeordnet']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value||'–';detail.append(dt,dd);}
       entry.append(detail);
      }
      mobileUnitList.append(entry);
     }
     if(!filtered.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=mobileUnitData.length?'Keine passenden Einheiten.':'Noch keine Einheiten erfasst.';mobileUnitList.append(empty);}
    }
    mobileUnitSearch.addEventListener('input',renderMobileUnitList);mobileUnitFloor.addEventListener('change',renderMobileUnitList);mobileUnitStatus.addEventListener('change',renderMobileUnitList);
    function renderUnits(){
     const select=byId('unitObjectSelect'),previous=select.value;
     setObjectOptions(select,'Objekt wählen',savedObjects.some(o=>o.id===previous)?previous:(savedObjects[0]?.id||''));
     unitObjectMenu.replaceItems(Array.from(select.options, option => [option.value, option.text]));
     unitObjectMenu.setActive(select.value);
     const units=savedUnits.filter(u=>u.objectId===select.value),rows=byId('unitRows');
     rows.replaceChildren();
     for(const u of units){
      const row=rows.insertRow(),lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;
      const edit=action(u.name,()=>{editUnit(u);byId('unitName').focus();});edit.className='contact-edit';row.insertCell().append(edit);
      for(const v of [u.floor,u.area?u.area+' m²':'',u.share,contact?contactName(contact):''])row.insertCell().textContent=v||'';
      const cell=row.insertCell();cell.className='record-edit-cell';cell.append(recordEditButton(u.name,()=>{editUnit(u);byId('unitName').focus();}));
     }
     if(!units.length){const cell=rows.insertRow().insertCell();cell.colSpan=6;cell.textContent='Noch keine Einheiten erfasst.';}
     mobileUnitData=units.slice().sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}));
     const previousFloor=mobileUnitFloor.value;mobileUnitFloor.replaceChildren(new Option('Alle Etagen',''));
     for(const floor of [...new Set(units.map(u=>String(u.floor??'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{numeric:true})))mobileUnitFloor.add(new Option(floor,floor));
     if(Array.from(mobileUnitFloor.options).some(option=>option.value===previousFloor))mobileUnitFloor.value=previousFloor;
     if(!units.some(u=>u.id===mobileOpenUnit))mobileOpenUnit='';
     renderMobileUnitList();
     byId('unitCount').textContent=units.length;byId('rentedCount').textContent=units.filter(u=>currentLease(u.id)).length;
     renderObjects();refreshBillingChoices();
    }
    function openUnitsPage(){
     const selected=byId('unitObjectSelect').value;const firstUnit=savedUnits.filter(u=>!selected||u.objectId===selected).sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}))[0];
     editUnit(firstUnit);
     renderUnits();
    }
    byId('unitObjectSelect').addEventListener('change',()=>{openUnitsPage();});
    byId('addObject').addEventListener('click',()=>editObject(null));
    byId('addUnit').addEventListener('click', () => {editUnit();byId('unitName').focus();});
    byId('saveUnit').addEventListener('click', () => {
     const status = byId('unitSaveStatus');
     status.hidden = false;
     if (!byId('unitObjectSelect').value) {
      status.textContent = 'Speichere zuerst ein Objekt mit einer Bezeichnung.';
      return;
     }
     const unit = {name:byId('unitName').value.trim(), floor:byId('unitFloor').value.trim(),
      area:byId('unitArea').value.trim(),objectArea:byId('unitObjectArea').value.trim(), share:byId('unitShare').value.trim(), tenant:byId('unitTenant').value,
      rooms:byId('unitRooms').value, gardenArea:byId('unitGardenArea').value,
      balcony:byId('unitBalcony').checked, cellar:byId('unitCellar').checked, parking:byId('unitParking').checked};
     if (!unit.name) {
      status.textContent = 'Gib eine Bezeichnung für die Einheit ein.';
      byId('unitName').focus();
      return;
     }
     const objectId=byId('unitObjectSelect').value,existing=savedUnits.find(u=>u.objectId===objectId&&canonical(u.name)===canonical(unit.name));
     const previous=savedUnits,previousLeases=savedLeases,previousContacts=contacts;
     const edited=savedUnits.find(u=>u.id===editingUnitId);
     if(editingUnitId&&(!edited||edited.objectId!==objectId)){status.textContent='Einheit nicht mehr vorhanden oder Objekt geändert.';return;}
     unit.id=edited?.id||modelId();unit.objectId=objectId;
     if(existing&&existing.id!==unit.id){status.textContent='Einheit bereits vorhanden. Kein automatisches Überschreiben.';return;}
     let nextLeases=[...savedLeases];
     const pendingChange=edited&&(nextTenant.value!==''||nextStart.value!==''||previousEnd.value!==(savedLeases.find(l=>l.id===previousTenant.value)?.end||''));
     if(pendingChange){const change=prepareLeaseChange(edited,status);if(!change)return;nextLeases=change.leases;contacts=change.contacts;}
     const linked=edited&&savedLeases.some(l=>l.unitId===edited.id);
     if(linked)unit.tenant=edited.tenant||'';
     if(!linked&&!pendingChange&&unit.tenant!==''){
      const t=contacts[Number(unit.tenant)]?.[contactFields.length];
      if(!t?.start){status.textContent='Bitte zuerst Mietbeginn beim Kontakt erfassen.';return;}
      nextLeases.push({id:modelId(),unitId:unit.id,tenantId:unit.tenant,start:t.start,end:t.end||'',periods:t.periods||[]});
     }
     savedUnits=edited?savedUnits.map(u=>u.id===edited.id?{...u,...unit}:u):[...savedUnits,unit];savedLeases=nextLeases;
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;status.textContent=error;return;}
     const billingMatches=edited&&objectByName(byId('objectName').value)?.id===objectId&&canonical(byId('reviewUnit').value)===canonical(edited.name);
     const oldBilling={};
     if(billingMatches)for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,billingUnitShare:unit.share})){oldBilling[id]=byId(id).value;byId(id).value=value;}
     if(!saveDraft(status,'')){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;for(const [id,value] of Object.entries(oldBilling))byId(id).value=value;return;}
     if(pendingChange){updateContacts();renderContacts();}editUnit();toggleUnitEntry(false);renderUnits();if(billingMatches){renderBillingContacts();refreshPositionAllocations();}
    });
    function saveBillingMasterData(){
     const status=byId('billingMasterStatus');
     status.classList.remove('billing-master-error');
     const fail=message=>{status.textContent=message;return false;};
     const fields=Object.fromEntries(objectFields.map(([source,target])=>[source,byId(target).value.trim()]));
     fields.objectLandlord=byId('billingLandlord').value||fields.objectLandlord;
     const name=byId('reviewUnit').value.trim();
     if(!fields.propertyName||!name||!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1)return fail('Bitte zuerst die fehlenden Daten erfassen: Objektbezeichnung, Anzahl der Wohneinheiten und Wohnungsbezeichnung.');
     if(fields.objectLandlord==='')return fail('Bitte zuerst die Vermieterdaten erfassen. Wähle einen Vermieter aus oder lege einen Kontakt an.');
     const o=objectByName(fields.propertyName);
     if(byId('objectMatch').value&&byId('objectMatch').value!==o?.id)return fail('Objektbezeichnung stimmt nicht mit der Auswahl überein.');
     const objectId=o?.id||modelId();
     const u=savedUnits.find(x=>x.objectId===objectId&&canonical(x.name)===canonical(name));
     if(byId('billingUnit').value&&byId('billingUnit').value!==u?.id)return fail('Wohnungsbezeichnung stimmt nicht mit der Auswahl überein.');
     const unit={id:u?.id||modelId(),objectId,name,floor:byId('unitLocation').value.trim(),area:byId('billingUnitArea').value.trim(),objectArea:byId('billingUnitObjectArea').value.trim(),share:byId('billingUnitShare').value.trim(),tenant:'',rooms:'',gardenArea:'',balcony:false,cellar:false,parking:false};
     const previous=[savedObjects,savedUnits];
     // Billing may register a new object or unit. Tenancies are managed in Units.
     if(!o)savedObjects=[...savedObjects,{id:objectId,fields,allocationMapping:defaultMappings()}];
     if(!u)savedUnits=[...savedUnits,unit];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error||!saveDraft(status,'Stammdaten und Abrechnungsangaben gespeichert.')){[savedObjects,savedUnits]=previous;if(error)return fail(error);return false;}
     renderUnits();renderBillingContacts();return true;
    }
    let settlementPayments = {};
    function saveDraft(status, message, resetBilling = false) {
     try {
      if(modelBlocked){status.textContent='Altdatenkonflikt: Speicherung gesperrt. Bitte Daten prüfen.';return false;}
      localStorage.setItem(storageKey, JSON.stringify({
       modelVersion:2, ocrImportAudit:resetBilling?null:ocrImportAudit, objects:savedObjects, leases:savedLeases, settlementPayments, manualTemplatePrepared: !resetBilling && manualTemplatePrepared,
       fields: Object.fromEntries(draftFields.filter(field=>!field.id.startsWith('objectPositionKey') && (!resetBilling || !field.closest('#abrechnung'))).map(field => [field.id, field.value])),
       references: resetBilling ? {} : Object.fromEntries(Object.entries(balanceFields).map(([key, fields]) => [key, fields.map(field => field.input.value)])),
       contacts, units: savedUnits, rows: resetBilling ? [] : reviewRows().map(row => [row.dataset.category, valuesOf(row), positionFields.filter(field => row.querySelector(".review-" + field).getAttribute("aria-invalid") === "true"),{basis:row.dataset.timeBasis||'',method:row.dataset.timeMethod||'',meter:JSON.parse(row.dataset.meter||'{}'),ocrOriginal:row.dataset.ocrOriginal||'',ocrInitial:row.dataset.ocrInitial||'',ocrValues:JSON.parse(row.dataset.ocrValues||'null'),note:row.querySelector('.review-note').value.trim(),autoFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.autoValue!==undefined),manualFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.manualValue),calculated:row.querySelector('.review-result').dataset.calculated==='true'}])
      }));
      status.textContent = message;
      return true;
     } catch { status.textContent = 'Der Browser konnte die Angaben nicht speichern.'; return false; }
    }

    const exportPage = root.getElementById('datenexport');
    const exportStatus = exportPage.querySelector('[role="status"]');
    for (const [key, download, empty] of [
     ['master', exportMasterData, 'Keine gespeicherten Objekt- oder Kundendaten vorhanden.'],
     ['archive', exportSettlementData, 'Keine gespeicherten Mieterabrechnungen vorhanden.']
    ]) {
     exportPage.querySelector('[data-export="'+key+'"]').addEventListener('click', () => {
      try { exportStatus.textContent = download() ? '' : empty; }
      catch { exportStatus.textContent = 'Die Excel-Datei konnte nicht erstellt werden.'; }
     });
    }

    // Local table import: CSV and unencrypted OOXML XLSX; no external service.
    const importTargetGroups = [
     ['Kontakte – Mieterdaten', [
      ['tenantName', "Mieter/in", ['mietername','mieter','name des mieters']],
      ['firstName', "Vorname", ['vorname']],
      ['lastName', "Nachname", ['nachname','firmenname']],
      ['phone', "Telefon", ['telefon','telefonnummer']],
      ['email', "E-Mail", ['e-mail','email']],
      ['tenantStreet', "Straße und Hausnummer" + ' (Straße oder vollständige Anschrift)', ['mieter straße','mieter strasse']],
      ['tenantHouse', "Straße und Hausnummer" + ' (nur Hausnummer)', ['mieter hausnummer']],
      ['tenantPostal', "Postleitzahl", ['mieter postleitzahl','mieter plz']],
      ['tenantCity', "Ort", ['mieter ort']],
      ['start', "Mietbeginn", ['mietbeginn','vertragsbeginn','einzug']],
      ['end', "Mietende", ['mietende','vertragsende','auszug']],
      ['validFrom', rentFields.find(([key]) => key === 'validFrom')[1], ['letzte mietänderung','gültig ab']],
      ['coldRent', rentFields.find(([key]) => key === 'coldRent')[1], ['kaltmiete (netto)','kaltmiete','nettokaltmiete','grundmiete']],
      ['operatingCosts', rentFields.find(([key]) => key === 'operatingCosts')[1], ['betriebskosten (netto)','betriebskosten','betriebskostenvorauszahlung']],
      ['heatingCosts', rentFields.find(([key]) => key === 'heatingCosts')[1], ['heizkosten (netto)','heizkosten','heizkostenvorauszahlung']],
      ['deposit', "Mietkaution (€)", ['mietkaution','kaution']],
     ]],
     ['Objekte', [
      ['objectName', "Objektbezeichnung · WEG + Straße", ['objekt','objektbezeichnung','liegenschaft']],
      ['objectArea', "Objektfläche Gesamt (m²)", ['gesamtfläche','objektfläche gesamt','objektfläche gesamt (m²)']],
      ['objectShare', "Eigentumsanteile Gesamt", ['gesamteigentumsanteile','eigentumsanteile gesamt']],
      ['objectUnits', "Anzahl Wohneinheiten", ['anzahl wohneinheiten','anzahl einheiten','wohneinheiten gesamt']],
      ['objectStreet', "Straße und Hausnummer" + ' (Straße oder vollständige Anschrift)', ['straße','strasse','anschrift']],
      ['houseNumber', "Straße und Hausnummer" + ' (nur Hausnummer)', ['hausnummer','hausnr']],
      ['objectPostal', "Postleitzahl", ['plz','postleitzahl']],
      ['objectCity', "Ort", ['ort','stadt']],
     ]],
     ['Einheiten', [
      ['reviewUnit', "Bezeichnung der Wohnungseinheit", ['einheit','wohnung','wohnungsnummer','bezeichnung der wohnungseinheit']],
      ['unitLocation', "Etage / Lagezusatz", ['etage','lage','geschoss']],
      ['billingUnitArea', "Wohnfläche", ['wohnfläche','wohnflaeche','wohnungsfläche','wohnfläche (m²)']],
      ['billingUnitObjectArea', "Objektfläche der Einheit (m²)", ['objektfläche der einheit','objektfläche der einheit (m²)','objektflaeche der einheit']],
      ['billingUnitShare', "Eigentumsanteil", ['mea','eigentumsanteil','miteigentumsanteil']],
      ['rooms', "Anzahl Zimmer", ['anzahl zimmer','zimmer']],
      ['gardenArea', "Garten-Nutzfläche", ['garten-nutzfläche','gartenfläche']],
     ]],
     ['Mieterabrechnung', [
      ['wizardYear', "Abrechnungsjahr", ['abrechnungsjahr']],
      ['position', "Position", ['kostenposition','position','kostenart']],
      ['key', "Verteilerschlüssel", ['verteilerschlüssel','umlagenschlüssel']],
      ['money', "Gesamtbetrag", ['gesamtbetrag','verteilungsrelevanter betrag']],
      ['base', "Gesamtverteiler", ['gesamtverteiler']],
      ['share', "Ihr Anteil", ['ihr anteil','wohnungsanteil']],
      ['result', "Ihr Betrag", ['ihr betrag','wohnungsbetrag']],
     ]],
    ];
    const importTargets = [['','Nicht importieren',[]], ...importTargetGroups.flatMap(([, fields]) => fields)];
    const normImport=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
    const importGuess=v=>importTargets.find(t=>t[2].includes(normImport(v)))?.[0]||'';
    const xmlNodes=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
    async function readXlsx(file){
     const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer), files=new Map();
     let end=bytes.length-22;
     while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
     if(end<0||view.getUint32(end,true)!==0x06054b50)throw Error('Keine gültige XLSX-Datei.');
     let offset=view.getUint32(end+16,true), count=view.getUint16(end+10,true);
     if(count>3000)throw Error('Zu viele Excel-Dateibestandteile.');
     for(let n=0;n<count;n++){
      if(view.getUint32(offset,true)!==0x02014b50)throw Error('Ungültiges Excel-Archiv.');
      const method=view.getUint16(offset+10,true), size=view.getUint32(offset+20,true), rawSize=view.getUint32(offset+24,true), nameSize=view.getUint16(offset+28,true), extra=view.getUint16(offset+30,true), comment=view.getUint16(offset+32,true), loc=view.getUint32(offset+42,true);
      const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+nameSize));
      if(rawSize>20000000)throw Error('Excel-Datei zu groß.');
      files.set(name,{method,size,loc});offset+=46+nameSize+extra+comment;
     }
     async function read(name){
      const f=files.get(name);if(!f)return '';
      const at=f.loc+30+view.getUint16(f.loc+26,true)+view.getUint16(f.loc+28,true);
      const data=bytes.slice(at,at+f.size);
      if(f.method===0)return new TextDecoder().decode(data);
      if(f.method!==8||typeof DecompressionStream==='undefined')throw Error('Excel-Entpacken wird in diesem Browser nicht unterstützt. Bitte CSV verwenden.');
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
     }
     const parse=t=>new DOMParser().parseFromString(t,'application/xml');
     const shared=xmlNodes(parse(await read('xl/sharedStrings.xml')),'si').map(si=>xmlNodes(si,'t').map(t=>t.textContent).join(''));
     const workbook=parse(await read('xl/workbook.xml')), sheet=xmlNodes(workbook,'sheet')[0];
     const rid=sheet?.getAttribute('r:id');
     const rel=xmlNodes(parse(await read('xl/_rels/workbook.xml.rels')),'Relationship').find(x=>x.getAttribute('Id')===rid);
     const target=rel?.getAttribute('Target')||'worksheets/sheet1.xml';
     const path=target.startsWith('/')?target.slice(1):'xl/'+target;
     const doc=parse(await read(path));
     if(!xmlNodes(doc,'sheetData').length)throw Error('Kein lesbares Tabellenblatt gefunden.');
     return xmlNodes(doc,'row').map(row=>{
      const vals=[];
      for(const cell of xmlNodes(row,'c')){
       const ref=cell.getAttribute('r')||'', letters=ref.match(/^[A-Z]+/)?.[0]||'A';
       const index=[...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
       if(index>500)throw Error('Zu viele Spalten.');
       const raw=xmlNodes(cell,'v')[0]?.textContent||'', type=cell.getAttribute('t');
       vals[index]=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?xmlNodes(cell,'t').map(x=>x.textContent).join(''):raw;
      }return Array.from(vals,v=>v??'');
     });
    }
    function parseCsv(input){
     const src=input.replace(/^\uFEFF/,'');
     function split(delimiter){
      let rows=[],row=[],value='',quoted=false;
      for(let i=0;i<src.length;i++){
       const c=src[i];
       if(c==='"'){if(quoted&&src[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
       else if(!quoted&&c===delimiter){row.push(value);value='';}
       else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&src[i+1]==='\n')i++;row.push(value);rows.push(row);row=[];value='';}
       else value+=c;
      }if(quoted)throw Error('CSV enthält ein nicht geschlossenes Anführungszeichen.');
      row.push(value);rows.push(row);return rows;
     }
     let best, score = -1;
     for (const delimiter of [';', ',', '\t']) {
      const rows = split(delimiter);
      const widths = new Map();
      for (const row of rows.slice(0, 25)) {
       if (row.length > 1) widths.set(row.length, (widths.get(row.length) || 0) + 1);
      }
      const headerMatches = rows.slice(0, 25).reduce((max, row) =>
       Math.max(max, new Set(row.map(importGuess).filter(Boolean)).size), 0);
      const candidate = headerMatches * 100 + Math.max(0, ...widths.values());
      if (candidate > score) { best = rows; score = candidate; }
     }
     return best;
    }
    function importDate(v){
     const t=String(v||'').trim(),m=t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
     const iso = m ? m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0') : t;
     if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Number.isFinite(dateDay(iso)) ? iso : '';
     if(/^\d{5}(?:\.\d+)?$/.test(t))return new Date(Date.UTC(1899,11,30)+Math.floor(Number(t))*86400000).toISOString().slice(0,10);
     return '';
    }
    function importNumber(value, sourceType = 'de') {
     const text = String(value ?? '').trim().replace(/\s*€$/, '').replace(/\s/g, '').replace('−', '-');
     if (sourceType === 'xlsx' && /^-?\d+(?:\.\d+)?$/.test(text)) return text;
     if (/^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(text)) return text.replace(/\./g, '').replace(',', '.');
     return text;
    }
    const importFile=byId('wegUploadInput');
    // XLSX download: standalone OOXML writer using stored ZIP entries.
    const masterHeaders=['Objektkennung','Objektbezeichnung','Straße','Hausnummer','Postleitzahl','Ort','Anzahl Wohneinheiten','Gesamtfläche','Gesamteigentumsanteile','Einheitenkennung','Wohnungsnummer','Etage','Wohnfläche','Objektfläche der Einheit','Eigentumsanteil','Anzahl Zimmer','Gartenfläche','Mieterkennung','Anrede','Vorname','Nachname','Telefon','E-Mail','Mieter Straße','Mieter Hausnummer','Mieter Postleitzahl','Mieter Ort','Mietbeginn','Mietende','Gültig ab','Kaltmiete','Betriebskosten','Heizkosten','Mietkaution','Zählernummer','Zählerart','Raum','Maßeinheit'];
    const masterGroups=[['Objektdaten',9,'344B65'],['Einheitendaten',8,'25638B'],['Mieterdaten',10,'28715B'],['Mietverhältnis',7,'946516'],['Zählerdaten (optional)',4,'68548B']];
    const xEsc=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
    const xCol=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
    function xZip(entries){
      const enc=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
      const crc=bytes=>{let v=0xffffffff;for(const b of bytes){v^=b;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);}return (v^0xffffffff)>>>0;};
      for(const [name,value] of Object.entries(entries)){
        const n=enc.encode(name),b=enc.encode(value),sum=crc(b),h=new Uint8Array(30),d=new DataView(h.buffer),q=new Uint8Array(46),e=new DataView(q.buffer);
        d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);
        e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,sum,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
        chunks.push(h,n,b);central.push(q,n);offset+=h.length+n.length+b.length;centralSize+=q.length+n.length;
      }
      const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length/2,true);d.setUint16(10,central.length/2,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
      return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    }
    function downloadWorkbook(filename,headers,groups,data,instructions,extra){
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
      const cell=(v,i,r,s=0)=>'<c r="'+xCol(i)+r+'" s="'+s+'"'+(typeof v==='number'?'><v>'+v+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xEsc(v)+'</t></is></c>');
      let at=0,top='',merges=[],styles=[],idx=[];
      groups.forEach(([name,count,color],g)=>{top+=cell(name,at,1,g+1);if(count>1)merges.push('<mergeCell ref="'+xCol(at)+'1:'+xCol(at+count-1)+'1"/>');for(let i=0;i<count;i++)idx.push(g+1);at+=count;styles.push(color);});
      const sheet='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+headers.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(18,h.length+4)+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+top+'</row><row r="2">'+headers.map((h,i)=>cell(h,i,2,idx[i])).join('')+'</row>'+data.map((row,j)=>'<row r="'+(j+3)+'">'+row.map((v,i)=>cell(v,i,j+3)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A2:'+xCol(headers.length-1)+Math.max(3,data.length+2)+'"/><mergeCells count="'+merges.length+'">'+merges.join('')+'</mergeCells></worksheet>';
      const extraSheet = extra && '<worksheet xmlns="'+ns+'"><cols>'+extra.headers.map((header,i)=>
       '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(20,header.length+4)+'" customWidth="1"/>').join('')+
       '</cols><sheetData><row r="1">'+extra.headers.map((header,i)=>cell(header,i,1,1)).join('')+'</row>'+
       extra.rows.map((row,j)=>'<row r="'+(j+2)+'">'+row.map((value,i)=>cell(value,i,j+2)).join('')+'</row>').join('')+
       '</sheetData><autoFilter ref="A1:'+xCol(extra.headers.length-1)+Math.max(1,extra.rows.length+1)+'"/></worksheet>';
      const guide='<worksheet xmlns="'+ns+'"><cols><col min="1" max="1" width="100" customWidth="1"/></cols><sheetData>'+instructions.map((v,i)=>'<row r="'+(i+1)+'">'+cell(v,0,i+1,i===0?1:0)+'</row>').join('')+'</sheetData></worksheet>';
      const style='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="'+(styles.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+styles.map(v=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+v+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="'+(styles.length+1)+'"><xf fontId="0" fillId="0" borderId="0" xfId="0"/>'+styles.map((v,i)=>'<xf fontId="1" fillId="'+(i+2)+'" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>').join('')+'</cellXfs></styleSheet>';
      const blob=xZip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>','_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Daten" sheetId="1" r:id="rId1"/><sheet name="'+xEsc(extra?.name ?? 'Anleitung')+'" sheetId="2" r:id="rId2"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':style,'xl/worksheets/sheet1.xml':sheet,'xl/worksheets/sheet2.xml':extraSheet ?? guide});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function exportNumber(value, localized = false) {
     const text = String(value ?? '').trim();
     if (!text || text === 'Offen') return '';
     const number = localized || text.includes(',') ? parseGermanNumber(text) : Number(text);
     return Number.isFinite(number) ? number : text;
    }
    function exportAddress(value) {
     const text = String(value ?? '').trim();
     return text.match(/^(.*?)[ ,]+(\d+\s*[a-z]?(?:\s*[-–/]\s*\d+\s*[a-z]?)?)$/i)?.slice(1) ?? [text, ''];
    }
    function exportMasterData() {
     const rows = savedObjects.flatMap(object => {
      const f = object.fields;
      const property = [object.id, f.propertyName, ...exportAddress(f.propertyStreet), f.propertyPostal, f.propertyCity,
       ...[f.propertyUnits, f.propertyArea, f.propertyOwnershipShare].map(value => exportNumber(value))];
      const units = savedUnits.filter(unit => unit.objectId === object.id);
      if (!units.length) return [property];
      return units.flatMap(unit => {
       const base = [...property, unit.id, unit.name, unit.floor,
        ...[unit.area, unit.objectArea, unit.share, unit.rooms, unit.gardenArea].map(value => exportNumber(value))];
       const leases = savedLeases.filter(lease => lease.unitId === unit.id);
       if (!leases.length) return [base];
       return leases.flatMap(lease => {
        const contact = contacts[Number(lease.tenantId)] ?? [];
        const tenant = [String(lease.tenantId), '', contact[1], contact[2], contact[3], contact[4],
         ...exportAddress(contact[5]), contact[6], contact[7], lease.start, lease.end];
        const periods = lease.periods?.length ? lease.periods : [{}];
        return periods.map(period => [...base, ...tenant, period.validFrom,
         ...[period.coldRent, period.operatingCosts, period.heatingCosts, contact[contactFields.length]?.deposit]
          .map(value => exportNumber(value))]);
       });
      });
     });
     const customers = contacts.flatMap((contact, index) => {
      if (!contact?.[0]) return [];
      const company = contact[companyIndex] ?? {};
      return [[String(index), ...contact.slice(0, 12), company.name, company.taxNumber, company.taxId, company.hra, company.hrb,
       exportNumber(contact[contactFields.length]?.deposit)]];
     });
     if (!rows.length && !customers.length) return false;
     downloadWorkbook('ImmoCheck_Objekt_und_Kundendaten.xlsx', masterHeaders, masterGroups, rows, [], {
      name: 'Kontakte',
      headers: ['Kontaktkennung', 'Kontaktrolle', 'Vorname', 'Name', 'Telefon', 'E-Mail', 'Straße und Hausnummer',
       'Postleitzahl', 'Ort', 'Kontoinhaber/in', 'Kreditinstitut', 'IBAN', 'BIC', 'Firma', 'Steuer-Nr.', 'Steuer-ID', 'HRA', 'HRB', 'Mietkaution'],
      rows: customers
     });
     return true;
    }
    function exportSettlementData() {
     const records = JSON.parse(localStorage.getItem(archiveKey) || '[]');
     if (!records.length) return false;
     const details = [];
     const rows = orderedArchive(records).map((record, index) => {
      const key = index + 1;
      const report = record.report ? restoreReportNode(record.report) : null;
      const totals = report?.querySelector('.settlement-totals');
      const readTotals = !record.leaseId || !totals ? [] : [...totals.querySelectorAll('dd')].map(node => exportNumber(node.textContent, true));
      const [cost, advance] = readTotals;
      const balance = typeof cost === 'number' && typeof advance === 'number' ? (Math.round(advance * 100) - Math.round(cost * 100)) / 100 : '';
      let part = '';
      for (const element of report?.querySelector('.tenant-content')?.children ?? []) {
       if (element.matches('p') && element.textContent.includes('Abrechnungszeitraum:')) part = element.textContent;
       if (!element.matches('table')) continue;
       for (const row of element.querySelectorAll('tbody tr:not(.total)')) {
        const [position, note, allocation, total, base, share, amount] = [...row.cells].map(cell => cell.textContent);
        details.push([key, part, element.previousElementSibling?.textContent, position, note, allocation,
         ...[total, base, share, amount].map(value => exportNumber(value, true))]);
       }
      }
      const role = record.leaseId ? 'Mieter/in' : 'Vermieter/in';
      return [key, record.objectId, record.objectName, record.unitId, record.unit, exportNumber(record.year), role,
       record.tenantName, record.periodStart, record.periodEnd, settlementStatus(record), record.savedAt, record.sentAt, cost, advance, balance];
     });
     const headers = ['Nr.', 'Objektkennung', 'Objektbezeichnung', 'Einheitenkennung', 'Wohnungseinheit', 'Abrechnungsjahr',
      'Rolle', 'Name', 'Zeitraum von', 'Zeitraum bis', 'Status', 'Gespeichert am', 'Versendet am',
      'Gesamtkosten (€)', 'Vorauszahlung (€)', 'Saldo (€)'];
     const groups = [['Objekt und Einheit', 5, '344B65'], ['Abrechnung', 8, '28715B'], ['Beträge', 3, '946516']];
     downloadWorkbook('ImmoCheck_Mieterabrechnungsdaten.xlsx', headers, groups, rows, [], {
      name: 'Kostenpositionen',
      headers: ['Abrechnungs-Nr.', 'Abrechnungsabschnitt', 'Kostengruppe', 'Position', 'Hinweis', 'Schlüssel',
       'Gesamtkosten (€)', 'Gesamtanteil', 'Ihr Anteil', 'Ihr Betrag (€)'],
      rows: details
     });
     return true;
    }
    const masterGuide=['ImmoCheck | Importanleitung','Die Musterzeile vor dem Upload überschreiben oder löschen.','Eine Zeile pro Einheit und Mieter; beide Kopfzeilen unverändert lassen.','Objektkennung und Anschrift bei allen Einheiten desselben Objekts identisch angeben.','Einheitenkennung innerhalb des Objekts eindeutig vergeben; Wohnungsnummer als Text belassen.','Vorname, Nachname, Anschrift, Telefon und E-Mail möglichst vollständig erfassen.','Datumsangaben als JJJJ-MM-TT, Mietende bei laufendem Vertrag leer lassen. Beträge in Euro, Flächen in m².'];
    const templateLink=document.createElement('a');templateLink.href='#';templateLink.textContent='Objekt- und Mieterdaten';templateLink.addEventListener('click',event=>{event.preventDefault();downloadWorkbook('ImmoCheck_Objekt_und_Mieterdaten.xlsx',masterHeaders,masterGroups,[['OBJ-001','WEG – Musterstraße','Musterstraße','12','20095','Hamburg',12,840,10000,'WE-001','092','2. OG links',70,70,833,3,0,'MI-001','Herr','Max','Mustermann','040 000000','max.mustermann@example.com','Musterstraße','12','20095','Hamburg','2025-01-01','','2025-01-01',750,150,90,2250,'MUSTER-001','Kaltwasser','Bad','m³']],masterGuide);});
    const templateIntro=wizardPanels[0].querySelector('.wizard-intro');if(templateIntro){templateIntro.append(document.createTextNode(' Importvorlage: '),templateLink);}

    const importPanel=document.createElement('section');importPanel.className='card table-import-panel';importPanel.hidden=true;
    wizardPanels[0].append(importPanel);
    const importLogKey='nic-settlement-import-logs-v1';
    let importLogs=[];try{const stored=JSON.parse(localStorage.getItem(importLogKey)||'[]');if(Array.isArray(stored))importLogs=stored.slice(0,10);}catch{}
    const logSection=document.createElement('section');logSection.className='import-log-section';
    const logHead=document.createElement('div');logHead.className='entry-heading';
    const logTitle=document.createElement('h3');logTitle.textContent='Importprotokolle';
    const logList=document.createElement('div');logList.id='settlementImportLogs';logList.hidden=true;
    const logToggle=action('+',()=>{logList.hidden=!logList.hidden;logToggle.textContent=logList.hidden?'+':'−';logToggle.setAttribute('aria-expanded',String(!logList.hidden));});
    logToggle.className='contact-edit entry-toggle';logToggle.setAttribute('aria-label','Importprotokolle ein- oder ausblenden');logToggle.setAttribute('aria-controls',logList.id);logToggle.setAttribute('aria-expanded','false');
    logHead.append(logTitle,logToggle);logSection.append(logHead,logList);importPanel.before(logSection);
    function saveImportLogs(next){try{localStorage.setItem(importLogKey,JSON.stringify(next));importLogs=next;renderImportLogs();return true;}catch{notes.textContent='Importprotokoll konnte nicht gespeichert werden.';return false;}}
    function importLogName(filename){
     const now=new Date(),pad=n=>String(n).padStart(2,'0');
     return 'Import '+now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+' '+pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds())+' '+filename;
    }
    function downloadImportLog(text){
     const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='Importprotokoll.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function recordImportLog(st,accepted,rejected){
     return saveImportLogs([{id:modelId(),name:importLogName(st.filename),type:'table',accepted,rejected},...importLogs].slice(0,10));
    }
    function renderImportLogs(){
     logList.replaceChildren();
     if(!importLogs.length){logList.append(makeImportEl('p','Noch keine Importprotokolle vorhanden.','muted'));return;}
     for(const log of importLogs){
      const entry=makeImportEl('div',undefined,'import-log-entry'),row=makeImportEl('div',undefined,'contact-row'),detail=makeImportEl('div',undefined,'import-log-detail');detail.hidden=!(log.type==='ocr'&&log.id===activeOcrLogId);
      const link=action(log.name,()=>{detail.hidden=!detail.hidden;link.setAttribute('aria-expanded',String(!detail.hidden));});link.className='contact-edit';link.setAttribute('aria-expanded',String(!detail.hidden));
      const remove=recordRemoveButton(log.name,()=>{if(window.confirm('Importprotokoll wirklich löschen?')){if(log.id===activeOcrLogId){activeOcrLogId=null;ocrImportAudit=null;saveDraft(notes,'');}saveImportLogs(importLogs.filter(x=>x.id!==log.id));}});
      row.append(link,remove);entry.append(row,detail);
      if(log.type==='ocr'&&log.audit){appendOcrLogDetail(detail,log.audit);}else{
      const reportLines=[log.name];
      for(const [title,records] of [['Importiert',log.accepted||[]],['Nicht importiert',log.rejected||[]]]){
       reportLines.push(title+' ('+records.length+')');
       detail.append(makeImportEl('h4',title+' ('+records.length+')'));
       for(const item of records){const line=[item.line?'Zeile '+item.line:'',item.object,item.unit,item.tenant,item.period,item.reason].filter(Boolean).join(' · ');detail.append(makeImportEl('p',line));reportLines.push(line);}
      }
      detail.append(action('Importprotokoll herunterladen',()=>downloadImportLog(reportLines.join('\n'))));}
      logList.append(entry);
     }
    }
    renderImportLogs();
    let importState=null;
    function makeImportEl(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;}
    function drawImport(){
     const st=importState;if(!st)return;
     importPanel.replaceChildren();
     const heading=makeImportEl('div',undefined,'split');heading.append(makeImportEl('h3','Import Excel / CSV'),makeImportEl('span',st.filename,'muted'));importPanel.append(heading);
     const filters=makeImportEl('div',undefined,'table-import-filters'), filterDefs=[['objectName','Objekt'],['status','Mietstatus'],['reviewUnit','Einheit']];
     function indexFor(key){return key==='status'?st.headers.findIndex(h=>normImport(h)==='mietstatus'):st.mapping.indexOf(key);}
     const filterControls=[];
     for(const [key,label] of filterDefs){
      const index=indexFor(key);if(index<0)continue;
      const field=makeImportEl('label',label,'field'),sel=document.createElement('select');sel.add(new Option('Alle',''));
      for(const val of [...new Set(st.rows.map(r=>r[index]).filter(Boolean))].sort())sel.add(new Option(val,val));
      sel.value=st.filters[key]||'';sel.addEventListener('change',()=>{st.filters[key]=sel.value;refresh();});field.append(sel);filters.append(field);filterControls.push([key,index,sel]);
     }
     const yearField=makeImportEl('label','Abrechnungsjahr','field'),year=document.createElement('input');year.type='number';year.placeholder='Alle Jahre';year.value=st.year||'';year.addEventListener('input',()=>{st.year=year.value;refresh();});yearField.append(year);filters.append(yearField);
     const searchField=makeImportEl('label','Suchen','field'),search=document.createElement('input');search.type='search';search.value=st.search||'';search.addEventListener('input',()=>{st.search=search.value;refresh();});searchField.append(search);filters.append(searchField);
     importPanel.append(filters);
     const stats=makeImportEl('p',undefined,'muted');importPanel.append(stats);
     const rowsBox=makeImportEl('div',undefined,'table-import-rows');importPanel.append(rowsBox);
     const mapTable=makeImportEl('table',undefined,'table table-import-map');
     const head=mapTable.createTHead().insertRow();for(const label of ['Tabellenfeld','Beispielwert','ImmoCheck-Feld','Status'])head.append(makeImportEl('th',label));
     const body=mapTable.createTBody(), examples=[];
     st.headers.forEach((label,i)=>{
      const tr=body.insertRow();tr.insertCell().textContent=label;
      const sample=tr.insertCell();examples.push(sample);
      const sel=document.createElement('select');sel.setAttribute('aria-label','Zuordnung '+label);
      sel.add(new Option('Nicht importieren', ''));
      for (const [label, fields] of importTargetGroups) {
       const group = document.createElement('optgroup');
       group.label = label;
       for (const [key, title] of fields) group.append(new Option(label + ' · ' + title, key));
       sel.append(group);
      }
      sel.value=st.mapping[i];tr.insertCell().append(sel);
      const state=tr.insertCell();const update=()=>{state.textContent=sel.value?'Zugeordnet':'Nicht importiert';state.className=sel.value?'import-mapped':'muted';};
      sel.addEventListener('change',()=>{st.mapping[i]=sel.value;update();drawImport();});update();
     });
     importPanel.append(mapTable,makeImportEl('p','Nicht erkannte Felder werden angezeigt, aber nicht importiert. Die Zuordnung kann manuell geändert werden.','muted'));
     const status=makeImportEl('p','');status.setAttribute('role','status');
     const actions=makeImportEl('div',undefined,'foot-actions');
     const cancel=action('Abbrechen',()=>clearImportTransient());
     const reset=action('Zurücksetzen',()=>{st.mapping=st.headers.map(importGuess);st.filters={};st.year='';st.search='';st.selected.clear();drawImport();});
     const template=action('Zuordnung speichern',()=>{try{localStorage.setItem('nic-import-map-v2:'+JSON.stringify(st.headers),JSON.stringify(st.mapping));status.textContent='Zuordnung lokal gespeichert.';}catch{status.textContent='Zuordnung konnte nicht gespeichert werden.';}});
     const apply=action('Import übernehmen',()=>applyImport(st,status));apply.classList.add('settlement-highlight');actions.append(cancel,reset,template,apply);importPanel.append(actions,status);
     function refresh(){
      const visible=st.rows.map((row,i)=>({row,i})).filter(({row})=>{
       if(filterControls.some(([key,index,sel])=>sel.value&&row[index]!==sel.value))return false;
       if(st.search&&!row.some(v=>normImport(v).includes(normImport(st.search))))return false;
       if(/^\d{4}$/.test(st.year||'')){
        const from=importDate(row[indexFor('start')]),to=importDate(row[indexFor('end')]),yi=indexFor('wizardYear');
        if(yi>=0&&row[yi]&&row[yi]!==st.year)return false;
        if(from&&from>st.year+'-12-31'||to&&to<st.year+'-01-01')return false;
       }return true;
      });
      stats.textContent=st.rows.length+' Datensätze erkannt · '+st.excluded+' Zeilen ausgeschlossen · '+visible.length+' sichtbar · '+visible.filter(x=>st.selected.has(x.i)).length+' ausgewählt';
      rowsBox.replaceChildren();
      const all=makeImportEl('label',' Sichtbare auswählen','import-row-select'),cb=document.createElement('input');cb.type='checkbox';cb.checked=!!visible.length&&visible.every(x=>st.selected.has(x.i));cb.addEventListener('change',()=>{for(const x of visible)cb.checked?st.selected.add(x.i):st.selected.delete(x.i);refresh();});all.prepend(cb);rowsBox.append(all);
      for(const {row,i} of visible){
       const label=makeImportEl('label', [row[indexFor('objectName')],row[indexFor('reviewUnit')],row[indexFor('tenantName')],row[indexFor('position')]].filter(Boolean).join(' · ')||'Datensatz '+(i+1),'import-row-select');
       const check=document.createElement('input');check.type='checkbox';check.checked=st.selected.has(i);check.addEventListener('change',()=>{check.checked?st.selected.add(i):st.selected.delete(i);refresh();});label.prepend(check);rowsBox.append(label);
      }
      st.visible=visible.map(x=>x.i);const sample=visible[0]?.row||[];examples.forEach((el,i)=>el.textContent=sample[i]||'');
     }refresh();
    }
    function importObjectKey(d){return JSON.stringify([d.objectName,d.objectPostal,d.objectCity,d.objectStreet,d.houseNumber].map(canonical));}
    function importUnitKey(d){return canonical(d.reviewUnit);}
    function importObjectFields(data, sourceType) {
     const values = {
      propertyName: data.objectName,
      propertyStreet: [data.objectStreet, data.houseNumber].filter(Boolean).join(' '),
      propertyPostal: data.objectPostal,
      propertyCity: data.objectCity,
      propertyUnits: importNumber(data.objectUnits, sourceType),
      propertyArea: importNumber(data.objectArea, sourceType),
      propertyOwnershipShare: importNumber(data.objectShare, sourceType)
     };
     return Object.fromEntries(Object.entries(values).filter(([, value]) => value?.trim()));
    }
    function chooseImportTargets(st,data,chosen){
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     const title=makeImportEl('h3','Objekte und Einheiten zuordnen');
     const intro=makeImportEl('p','Prüfe die Zuordnung und entscheide bei bestehenden Objekten, ob die Objektstammdaten aktualisiert werden sollen.','muted');
     const content=makeImportEl('div'),error=makeImportEl('p');error.setAttribute('role','status');
     const actions=makeImportEl('div',undefined,'foot-actions');
     const cancel=action('Zurück',()=>dialog.close()),confirm=action('Zuordnung bestätigen',validate);confirm.classList.add('settlement-highlight');
     actions.append(cancel,confirm);dialog.append(title,intro,content,error,actions);root.append(dialog);
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     const groups=new Map();
     for(const d of data){const key=importObjectKey(d);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);}
     const controls=[];
     const address=o=>[o.fields.propertyStreet,o.fields.propertyPostal,o.fields.propertyCity].filter(Boolean).join(', ');
     const addrMatch=(d,o)=>{
      const postal=canonical(d.objectPostal),city=canonical(d.objectCity),street=canonical([d.objectStreet,d.houseNumber].filter(Boolean).join(' '));
      const p=canonical(o.fields.propertyPostal),c=canonical(o.fields.propertyCity),s=canonical(o.fields.propertyStreet);
      if(postal&&p&&postal!==p||city&&c&&city!==c||street&&s&&street!==s)return -1;
      return (postal&&postal===p?2:0)+(city&&city===c?2:0)+(street&&street===s?5:0)+(canonical(d.objectName)===canonical(o.fields.propertyName)?4:0);
     };
     function field(parent,label,el){const wrap=makeImportEl('label',label,'field');wrap.append(el);parent.append(wrap);return el;}
     for(const [key,rows] of groups){
      const d=rows[0],section=makeImportEl('section',undefined,'import-assignment-group');
      const objectHeading=makeImportEl('div',undefined,'import-object-heading');objectHeading.append(makeImportEl('h4',d.objectName||'Objekt aus Datei'),makeImportEl('p',[d.objectStreet,d.houseNumber,d.objectPostal,d.objectCity].filter(Boolean).join(' '),'muted'));section.append(objectHeading);
      const select=document.createElement('select');select.add(new Option('Bitte Objekt auswählen',''));
      const ranked=savedObjects.map(o=>({o,score:addrMatch(d,o)})).sort((a,b)=>b.score-a.score);
      for(const {o,score} of ranked)select.add(new Option((score>=4?'Vorschlag: ':'')+o.fields.propertyName+' · '+address(o),o.id));
      select.add(new Option('Neues Objekt anlegen','__new__'));
      const top=ranked.filter(x=>x.score>=4);
      if (top.length === 1) select.value = top[0].o.id;
      else if (!top.length && d.objectName && !objectByName(d.objectName)) select.value = '__new__';
      field(section,'Vorhandenes oder neues Objekt',select);
      const update = document.createElement('select');
      update.add(new Option('Bitte auswählen', ''));
      update.add(new Option('Ja, Objektstammdaten aktualisieren', 'update'));
      update.add(new Option('Nein, Objektstammdaten beibehalten', 'keep'));
      field(section,'Vorhandene Objektstammdaten aktualisieren?',update);
      const newFields=makeImportEl('div',undefined,'form-grid');
      const name=document.createElement('input');name.value=d.objectName||'';field(newFields,'Objektbezeichnung',name);
      const max=document.createElement('input');max.type='number';max.min='1';max.step='1';max.value=d.objectUnits||'';field(newFields,'Tatsächliche Anzahl Wohneinheiten',max);
      section.append(newFields);
      const unitsArea=makeImportEl('div');section.append(unitsArea);content.append(section);
      const control={key,rows,select,update,name,max,units:[]};controls.push(control);
      function renderUnitChoices(){
       newFields.hidden=select.value!=='__new__';
       update.parentElement.hidden=!select.value||select.value==='__new__';
       update.value='';
       unitsArea.replaceChildren();control.units=[];
       if(!select.value)return;
       const unique=new Map();for(const row of rows){const k=importUnitKey(row);if(!unique.has(k))unique.set(k,row);}
       for(const [k,row] of unique){
        const unitSelect=document.createElement('select');unitSelect.add(new Option('Bitte Einheit auswählen',''));
        const candidates=savedUnits.filter(u=>u.objectId===select.value);
        const exact=candidates.filter(u=>canonical(u.name)===k);
        for(const u of candidates)unitSelect.add(new Option(u.name+(u.floor?' · '+u.floor:'')+(u.area?' · '+u.area+' m²':''),u.id));
        unitSelect.add(new Option('Neue Einheit anlegen','__new__'));
        if(exact.length===1)unitSelect.value=exact[0].id;else if(!exact.length&&row.reviewUnit)unitSelect.value='__new__';
        const rowBox=makeImportEl('div',undefined,'form-grid');
        field(rowBox,'Einheit aus Datei: '+(row.reviewUnit||'Nicht erkannt'),unitSelect);
        const unitName=document.createElement('input');unitName.value=row.reviewUnit||'';field(rowBox,'Bezeichnung der neuen Einheit',unitName);
        const sync=()=>{unitName.parentElement.hidden=unitSelect.value!=='__new__';};unitSelect.addEventListener('change',sync);sync();
        unitsArea.append(rowBox);control.units.push({key:k,select:unitSelect,name:unitName});
       }
      }
      select.addEventListener('change',renderUnitChoices);renderUnitChoices();
     }
     function validate(){
      error.textContent='';const objects=new Map(),units=new Map(),newNames=new Set();
      for(const c of controls){
       if(!c.select.value){error.textContent='Bitte jedes Objekt zuordnen.';return;}
       const d=c.rows[0],create=c.select.value==='__new__';
       let target;
       if(create){
        const name=c.name.value.trim(),max=Number(c.max.value);
        if(!name||!Number.isInteger(max)||max<1){error.textContent='Bitte Objektbezeichnung und tatsächliche Anzahl Wohneinheiten eingeben.';return;}
        if(objectByName(name)||newNames.has(canonical(name))){error.textContent='Objektbezeichnung bereits vorhanden. Bitte vorhandenes Objekt auswählen oder eindeutige Bezeichnung verwenden.';return;}
        newNames.add(canonical(name));
        target = {id:modelId(), create:true, fields:{
         ...importObjectFields(d, st.sourceType), propertyName:name, propertyUnits:String(max)
        }};
       } else {
        const existing = savedObjects.find(o => o.id === c.select.value);
        if (!existing) { error.textContent = 'Objekt nicht mehr vorhanden.'; return; }
        if (!c.update.value) {
         error.textContent = 'Bitte entscheide, ob die Stammdaten für „' + existing.fields.propertyName + '“ aktualisiert werden sollen.';
         c.update.focus();return;
        }
        const updates = c.update.value === 'update' ? importObjectFields(d, st.sourceType) : {};
        const propertyName = updates.propertyName || existing.fields.propertyName;
        if (savedObjects.some(o => o.id !== existing.id && canonical(o.fields.propertyName) === canonical(propertyName))) {
         error.textContent = 'Die Objektbezeichnung „' + propertyName + '“ ist bereits vergeben.';return;
        }
        target = {...existing, update:c.update.value === 'update', fields:{...existing.fields, ...updates}};
       }
       objects.set(c.key,target);
       for(const u of c.units){
        if(!u.select.value){error.textContent='Bitte jede Einheit zuordnen.';return;}
        let unit;
        if(u.select.value==='__new__'){
         const name=u.name.value.trim();if(!name){error.textContent='Bitte Bezeichnung der neuen Einheit eingeben.';return;}
         const existing=savedUnits.find(x=>x.objectId===target.id&&canonical(x.name)===canonical(name));
         if(existing){error.textContent='Einheit bereits vorhanden. Bitte vorhandene Einheit auswählen.';return;}
         const duplicate=[...units.values()].find(x=>x.objectId===target.id&&canonical(x.name)===canonical(name));
         unit=duplicate||{id:modelId(),objectId:target.id,name,create:true};
        }else{unit=savedUnits.find(x=>x.id===u.select.value&&x.objectId===target.id);if(!unit){error.textContent='Einheit gehört nicht zum gewählten Objekt.';return;}}
        units.set(JSON.stringify([c.key,u.key]),unit);
       }
      }
      for(const target of objects.values()){
       const count=savedUnits.filter(u=>u.objectId===target.id).length+new Set([...units.values()].filter(u=>u.objectId===target.id&&u.create).map(u=>u.id)).size;
       const max=Number(target.fields.propertyUnits);
       if(!Number.isInteger(max)||max<1||count>max){error.textContent=target.fields.propertyName+': '+count+' Einheiten nach Import, maximal '+(max||'nicht hinterlegt')+'. Bitte Zuordnung oder Objektstammdaten korrigieren.';return;}
      }
      if (dialog.open) dialog.close();
      else dialog.remove();
      const progress=document.createElement('dialog');progress.className='card import-progress-dialog';progress.setAttribute('aria-label','Importstatus');const message=makeImportEl('p','Der Import wird jetzt durchgeführt!');message.setAttribute('role','status');progress.append(message);root.append(progress);progress.addEventListener('cancel',event=>event.preventDefault());progress.addEventListener('close',()=>progress.remove(),{once:true});progress.showModal();
      // Start after the browser has painted the modal. Keep its original message
      // visible for five seconds, or until a longer import actually finishes.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
       const shownAt=performance.now();
       let failure='';
       try{applyImport(st,st.assignmentStatus,{objects,units,chosen});if(importState===st)failure=st.assignmentStatus.textContent||'Import konnte nicht abgeschlossen werden.';}
       catch(error){console.error(error);failure='Import konnte nicht abgeschlossen werden.';}
       setTimeout(()=>{if(!progress.open)return;if(failure){message.textContent=failure;const close=action('Schließen',()=>progress.close());progress.append(close);close.focus();}else progress.close();},Math.max(0,5000-(performance.now()-shownAt)));
      }));
     }
     if (controls.every(control => control.select.value === '__new__')) validate();
     if (dialog.isConnected && !dialog.open) dialog.showModal();
    }
    function applyImport(st,status,assignment=null){
     if(st!==importState)return;
     const chosen=st.visible.filter(i=>st.selected.has(i));
     if(!chosen.length){status.textContent='Wähle mindestens einen Datensatz aus.';return;}
     const used=st.mapping.filter(Boolean);if(new Set(used).size!==used.length){status.textContent='Bitte jedes Zielfeld nur einmal zuordnen.';return;}
     const data=chosen.map(i=>Object.fromEntries(st.mapping.flatMap((key,j)=>key?[[key,st.rows[i][j]||'']]:[])));
     const positions=data.every(d=>d.position);
     const readNumber = value => importNumber(value, st.sourceType);

     if(positions){
      const seen = new Set();
      const updates = [];
      for(const d of data){
       const original=String(d.position).trim();
       const candidates=standardSections.map(section=>({section,match:wegLabelMatch(validateWegPositionName(cleanWegPositionName(original),section.id),section.id)})).filter(({section,match})=>section.positions.includes(match.name));
       const matches=candidates.map(x=>x.section);
       const canonicalName=candidates.length===1?candidates[0].match.name:original;
       const name=normalizedLabel(canonicalName);
       if(matches.length!==1 || seen.has(name)){
        status.textContent='Unbekannte, doppelte oder nicht eindeutige Kostenposition: '+d.position+'.';
        return;
       }
       seen.add(name);
       if(d.key&&!allocationKeys.includes(d.key)){status.textContent='Unbekannter Verteilerschlüssel: '+d.key;return;}
       const values = Object.fromEntries(['money','base','share','result'].filter(key=>d[key]).map(key=>[key,readNumber(d[key]).replace('.',',')]));
       if(!values.money || Object.values(values).some(value=>!validReviewNumber(value))){
        status.textContent='Ungültiger Betrag oder Verteiler für '+d.position+'.';
        return;
       }
       updates.push({section:matches[0],name:canonicalName,original,values:d.key ? {...values,key:d.key} : values});
      }
      for(const {section,name,original,values} of updates){
       const row = insertPosition(section.id, name);
       row.dataset.ocrOriginal=original;row.dataset.ocrInitial=name;attachWegLabelReview(row);
       setPositionSectionExpanded(section.id, true);
       for(const [key,value] of Object.entries(values)){
        const field=row.querySelector('.review-'+key);field.value=value;
        if(key==='base'||key==='share'){delete field.dataset.autoValue;field.dataset.manualValue='true';}
       }
       if (!values.result) {
        row.querySelector('.review-result').value = '';
        recalculateReviewRow(row);
       }
       else delete row.querySelector('.review-result').dataset.calculated;
      }
      updateSubtotals();if(!saveDraft(status,''))return;
      recordImportLog(st,data.map((d,i)=>({line:st.sourceLines?.[chosen[i]],reason:d.position+' übernommen'})),[]);clearImportTransient();completeWizardStep(0);setWizardStep(1,true);return;
     }
     if(!assignment){st.assignmentStatus=status;chooseImportTargets(st,data,chosen);return;}
     if(JSON.stringify(chosen)!==JSON.stringify(assignment.chosen)){status.textContent='Auswahl wurde geändert. Bitte erneut zuordnen.';return;}
     // Validate the complete batch before committing any master data.
     if(modelBlocked){status.textContent='Altdatenkonflikt: Import gesperrt.';return;}
     const oldContacts=contacts,oldObjects=savedObjects,oldUnits=savedUnits,oldLeases=savedLeases;
     contacts=structuredClone(contacts);savedObjects=structuredClone(savedObjects);savedUnits=structuredClone(savedUnits);savedLeases=structuredClone(savedLeases);
     const fail=message=>{contacts=oldContacts;savedObjects=oldObjects;savedUnits=oldUnits;savedLeases=oldLeases;status.textContent=message;};
     let added=0,firstImported=null;const rejected=[], accepted=[], importedObjects=new Set(), importedUnits=new Set();
     for(const [i,d] of data.entries()){
      const prefix='Datensatz '+(chosen[i]+1)+': ';
      const rowState=structuredClone([contacts,savedObjects,savedUnits,savedLeases]);
      const rowInfo={line:st.sourceLines?.[chosen[i]]??chosen[i]+1,object:d.objectName,unit:d.reviewUnit,tenant:d.tenantName||[d.firstName,d.lastName].filter(Boolean).join(' '),period:[d.start,d.end].filter(Boolean).join(' – ')};
      const reject=reason=>{[contacts,savedObjects,savedUnits,savedLeases]=rowState;rejected.push({...rowInfo,reason});};
      const accept=reason=>accepted.push({...rowInfo,reason});
      const hasTenant=Boolean(d.tenantName||d.firstName||d.lastName);const masterOnly=!hasTenant&&!d.start&&!d.end&&!d.validFrom&&!d.coldRent&&!d.operatingCosts&&!d.heatingCosts&&!d.deposit;
      const target=assignment.objects.get(importObjectKey(d)),unitTarget=assignment.units.get(JSON.stringify([importObjectKey(d),importUnitKey(d)]));
      if(!target||!unitTarget){fail(prefix+'Zuordnung fehlt.');return;}
      let o=savedObjects.find(x=>x.id===target.id);
      if(!o){if(!target.create){fail(prefix+'Objekt nicht mehr vorhanden.');return;}o={id:target.id,fields:{...target.fields},allocationMapping:defaultMappings()};savedObjects.push(o);}
      let unit=savedUnits.find(u=>u.id===unitTarget.id&&u.objectId===o.id);
      if(!unit){if(!unitTarget.create){fail(prefix+'Einheit nicht mehr vorhanden.');return;}unit={id:unitTarget.id,objectId:o.id,name:unitTarget.name,floor:d.unitLocation||'',area:readNumber(d.billingUnitArea).replace('.',','),objectArea:readNumber(d.billingUnitObjectArea).replace('.',','),share:d.billingUnitShare||'',rooms:readNumber(d.rooms),gardenArea:readNumber(d.gardenArea),tenant:''};savedUnits.push(unit);}
      else if(d.billingUnitArea&&unit.area&&importNumber(unit.area)!==readNumber(d.billingUnitArea)){reject('Abweichende Wohnfläche. Bitte Stammdaten prüfen.');continue;}
      if(d.billingUnitObjectArea&&unit.objectArea&&importNumber(unit.objectArea)!==readNumber(d.billingUnitObjectArea)){reject('Abweichende Objektfläche der Einheit. Bitte Stammdaten prüfen.');continue;}
      if(d.billingUnitObjectArea&&!unit.objectArea)unit.objectArea=readNumber(d.billingUnitObjectArea).replace('.',',');
      if(masterOnly){if(target.update)o.fields={...target.fields};importedObjects.add(o.id);importedUnits.add(unit.id);accept('Objekt- und Einheitenstammdaten übernommen');continue;}
      if(!masterOnly&&(!hasTenant||!importDate(d.start))){reject('Mieter oder Mietbeginn fehlt bzw. ist ungültig.');continue;}
      if(d.end&&!importDate(d.end)||d.validFrom&&!importDate(d.validFrom)){reject('Ungültiges Datum.');continue;}
      const parts=String(d.tenantName||'').trim().split(/\s+/),first=d.firstName||parts.slice(0,-1).join(' '),last=d.lastName||parts.at(-1)||'';
      const start=importDate(d.start),end=importDate(d.end);
      const matched=savedLeases.filter(x=>x.unitId===unit.id&&x.start===start&&x.end===end&&canonical(contacts[Number(x.tenantId)]?.[1])===canonical(first)&&canonical(contacts[Number(x.tenantId)]?.[2])===canonical(last));
      const period={validFrom:importDate(d.validFrom||d.start),coldRent:readNumber(d.coldRent),operatingCosts:readNumber(d.operatingCosts),heatingCosts:readNumber(d.heatingCosts)};
      const hasRent=['coldRent','operatingCosts','heatingCosts'].some(k=>d[k]!==undefined&&d[k]!=='');
      if(matched.length===1){
       const existing=matched[0];
       if(hasRent){const previous=existing.periods.find(p=>p.validFrom===period.validFrom);if(previous&&['coldRent','operatingCosts','heatingCosts'].some(k=>Number(previous[k] ?? '')!==Number(period[k] ?? ''))){reject('Abweichende Mietkonditionen zum selben Datum.');continue;}if(!previous){const proposed={...existing,periods:[...existing.periods,period]};const reason=leaseError(proposed,savedLeases);if(reason){reject(reason);continue;}existing.periods.push(period);}}
       if (target.update) o.fields = {...target.fields};
       importedObjects.add(o.id);importedUnits.add(unit.id);accept('Vorhandenes Mietverhältnis geprüft / ergänzt');
       if(!firstImported)firstImported={o,unit,lease:existing};continue;
      }
      // Do not identify a person solely by their name. An existing email must also match.
      const candidate={id:modelId(),unitId:unit.id,start,end,periods:hasRent?[period]:[]};const candidateError=leaseError(candidate,savedLeases);if(candidateError){reject(candidateError);continue;}
      let index=d.email?contacts.findIndex(c=>c?.[0]==='Mieter/in'&&canonical(c[1])===canonical(first)&&canonical(c[2])===canonical(last)&&canonical(c[4])===canonical(d.email)):-1;
      if(index<0){index=contacts.length;contacts.push(['Mieter/in',first,last,d.phone||'',d.email||'',[d.tenantStreet,d.tenantHouse].filter(Boolean).join(' '),d.tenantPostal||'',d.tenantCity||'','','','','',{start,end,periods:hasRent?[period]:[],deposit:readNumber(d.deposit)}]);}
      const lease={id:modelId(),unitId:unit.id,tenantId:String(index),start,end,periods:hasRent?[period]:[]};
      const error=leaseError(lease,savedLeases);if(error){reject(error);continue;}
      savedLeases.push(lease);
      if (target.update) o.fields = {...target.fields};
      importedObjects.add(o.id);importedUnits.add(unit.id);accept('Mietverhältnis übernommen');
      added++;if(!firstImported)firstImported={o,unit,lease};
     }
     const newObjectIds = new Set(savedObjects.filter(o => !oldObjects.some(old => old.id === o.id)).map(o => o.id));
     const newUnitIds = new Set(savedUnits.filter(u => !oldUnits.some(old => old.id === u.id)).map(u => u.id));
     savedUnits = savedUnits.filter(u => !newUnitIds.has(u.id) || importedUnits.has(u.id) || savedLeases.some(lease => lease.unitId === u.id));
     savedObjects = savedObjects.filter(o => !newObjectIds.has(o.id) || importedObjects.has(o.id));
     const error=modelError(savedObjects,savedUnits,savedLeases);if(error){fail(error);return;}
     if(!saveDraft(status,'')){fail('Import konnte nicht gespeichert werden. Keine Datensätze übernommen.');return;}
     updateContacts();renderContacts();renderUnits();
     const selectedImportedUnit=savedUnits.find(u=>importedUnits.has(u.id));if(selectedImportedUnit){byId('unitObjectSelect').value=selectedImportedUnit.objectId;renderUnits();}
     if(data.length===1&&firstImported){
      const {o,unit,lease}=firstImported;
      for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
      for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitShare:unit.share,tenantContact:lease.tenantId}))byId(id).value=value||'';
      if(st.year)byId('wizardYear').value=st.year;syncBillingPeriodFields();refreshBillingChoices();renderBillingContacts();
     }
     recordImportLog(st,accepted,rejected);
     clearImportTransient();
     importStatus.hidden=false;
     const createdObjects = savedObjects.filter(o => newObjectIds.has(o.id)).length;
     const createdUnits = savedUnits.filter(u => newUnitIds.has(u.id)).length;
     importStatus.textContent='Import abgeschlossen: '+createdObjects+' neue Objekte · '+createdUnits+' neue Einheiten · '+added+' neue Mietverhältnisse · '+rejected.length+' nicht importierte Datensätze.';

     if (importedObjects.size) { completeWizardStep(0); setWizardStep(1,true); }
    }
    async function readBillingTable(file){
     if(!file||!beginBillingIntake())return;
     clearImportTransient();const generation=tableImportGeneration;
     setEntryMode('upload');importPanel.hidden=false;importPanel.textContent='Datei wird eingelesen …';
     try{
      if(file.size>10000000)throw Error('Datei ist größer als 10 MB.');
      const rows=/\.xlsx$/i.test(file.name)?await readXlsx(file):/\.csv$/i.test(file.name)?parseCsv(await file.text()):null;
      if(generation!==tableImportGeneration)return;
      if(!rows||!rows.length)throw Error('Bitte XLSX oder CSV auswählen.');
      const ranked=rows.slice(0,25).map((row,i)=>({i,score:row.filter(v=>importGuess(v)).length,width:row.filter(Boolean).length})).sort((a,b)=>b.score-a.score||b.width-a.width);
      const hi=ranked[0].i,headers=rows[hi].map((v,i)=>String(v||'Spalte '+(i+1)));
      if(headers.length<2)throw Error('Keine Tabellenüberschriften erkannt.');
      const obj=headers.findIndex(h=>importGuess(h)==='objectName'),unit=headers.findIndex(h=>importGuess(h)==='reviewUnit');
      const candidates=rows.slice(hi+1).filter(row=>row.some(v=>String(v).trim()));
      const data=candidates.filter(row=>!(/^(summe|gesamt|total)\b/i.test(String(row[0]||'')))&&!(obj>=0&&unit>=0&&!row[obj]&&!row[unit]));
      if(data.length>5000)throw Error('Bitte maximal 5.000 Datensätze pro Datei importieren.');
      let mapping=headers.map(importGuess);try{const saved=JSON.parse(localStorage.getItem('nic-import-map-v2:'+JSON.stringify(headers))||'null');if(Array.isArray(saved)&&saved.length===headers.length&&saved.every(v=>importTargets.some(t=>t[0]===v)))mapping=saved;}catch{}
      importState={filename:file.name,sourceType:/\.xlsx$/i.test(file.name)?'xlsx':'de',headers,rows:data,sourceLines:data.map(row=>rows.indexOf(row)+1),excluded:candidates.length-data.length,mapping,filters:{},selected:new Set(data.length === 1 ? [0] : []),year:'',search:''};drawImport();
     }catch(error){if(generation!==tableImportGeneration)return;importState=null;importPanel.replaceChildren(makeImportEl('p',error.message||'Datei konnte nicht eingelesen werden.'),action('Schließen',()=>{clearImportTransient();}));}
    }
    notes.className = 'settlement-draft-status';
    root.querySelector('#abrechnung > .page-head').after(notes);
    byId('saveProperty').addEventListener('click', () => {
     for (const field of root.querySelectorAll('#objectDetailPanel input[type="number"]')) {
      if (!field.reportValidity()) return;
     }
     const status=byId('propertySaveStatus'),fields=propertySnapshot();
     if(!fields.propertyName.trim()||!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1){status.textContent='Objektbezeichnung und Anzahl Wohneinheiten sind erforderlich.';return;}
     if(savedObjects.some(o=>o.id!==editingObjectId&&canonical(o.fields.propertyName)===canonical(fields.propertyName))){status.textContent='Objekt bereits vorhanden.';return;}
     const previous=savedObjects,id=editingObjectId||modelId();
     savedObjects=[...savedObjects.filter(o=>o.id!==id),{...savedObjects.find(o=>o.id===id),id,fields,allocationMapping:savedObjects.find(o=>o.id===id)?.allocationMapping??defaultMappings()}];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){savedObjects=previous;status.textContent=error;return;}
     if(saveDraft(status,'')){editingObjectId=id;renderUnits();toggleObjectEntry(false);byId('objectDetailTitle').textContent='Objekt erfassen';editingObjectId='';setEditorDeleteTarget(removeObject,null);for(const key of Object.keys(propertySnapshot()))byId(key).value='';}else savedObjects=previous;
    });
    try {
     const saved = JSON.parse(localStorage.getItem(storageKey));
     if (saved) {
      settlementPayments = saved.settlementPayments || {};
      ocrImportAudit=saved.ocrImportAudit||null;renderOcrImportAudit();
      manualTemplatePrepared=saved.manualTemplatePrepared===true;
      if(manualTemplatePrepared)entryMode='manual';
      contacts = Array.isArray(saved.contacts) ? saved.contacts : [];
      savedUnits = Array.isArray(saved.units) ? saved.units : [];
      if(saved.modelVersion===2){savedObjects=Array.isArray(saved.objects)?saved.objects:[];savedLeases=Array.isArray(saved.leases)?saved.leases:[];}
      else{
       const backupKey=storageKey+'-backup-v1';
       if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,JSON.stringify(saved));
       const fields=Object.fromEntries(Object.keys(propertySnapshot()).map(id=>[id,saved.fields?.[id]||'']));
       if(fields.propertyName){const id=modelId();savedObjects=[{id,fields}];savedUnits=savedUnits.map(u=>({...u,id:modelId(),objectId:id}));}
       for(const u of savedUnits){const t=u.tenant!==''?contacts[Number(u.tenant)]?.[contactFields.length]:null;if(t?.start)savedLeases.push({id:modelId(),unitId:u.id,tenantId:u.tenant,start:t.start,end:t.end||'',periods:t.periods||[]});else if(u.tenant!==''&&u.tenant!==undefined)modelBlocked=true;}
       if(modelError(savedObjects,savedUnits,savedLeases))modelBlocked=true;
      }
      for (const [key, fields] of Object.entries(balanceFields)) fields.forEach(({input}, index) => { input.value = saved.references?.[key]?.[index] || ''; });
      updateContacts();
      renderContacts();
      for (const field of draftFields) if(!field.id.startsWith('objectPositionKey')&&Object.hasOwn(saved.fields,field.id))field.value=saved.fields[field.id]??'';
      const legacyOwner=objectByName(saved.fields?.propertyName);
      for(const o of savedObjects){
       if(!o.allocationMapping){o.allocationMapping=defaultMappings();if(o===legacyOwner)for(const [key,field] of objectKeyFields){const v=saved.fields?.[field.id];if(allocationKeys.includes(v))o.allocationMapping[key]=v;}}
       if(!o.allocationSources){o.allocationSources={};for(const [key,value] of Object.entries(o.allocationMapping))if(allocationKeys.includes(value)&&value!==defaultObjectKeys.get(key))o.allocationSources[key]='manual';}
       repairAllocationDefaults(o);
      }
      if (!Object.hasOwn(saved.fields,'billingLandlord')) byId('billingLandlord').value = byId('objectLandlord').value;
      byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row => row.remove());
      for (const [block, values, flagged = [], timing = {}] of saved.rows) {
       if(!manualTemplatePrepared&&!values.slice(2).some(v=>String(v??'').trim())&&standardSections.find(section=>section.id===block)?.positions.includes(values[0]))continue;
       restorePositionRow(block,values,flagged,timing,true);
      }
      updateSubtotals();
     }
    } catch { notes.textContent = 'Der gespeicherte Entwurf konnte nicht geladen werden.'; }
    
    renderUnits();
    if(modelBlocked)notes.textContent='Altdaten enthalten einen Konflikt. Originaldaten wurden gesichert; Änderungen sind gesperrt.';
    renderBillingContacts();
    updateBalance();
    byId('unitReviewTable').addEventListener('input', updateBalance);
    byId('unitReviewTable').addEventListener('click', updateBalance);
    const previewModes = previewOverlay.querySelector('.preview-modes');
    let landlordMode = false;
    const heatingPreview=document.createElement('div');heatingPreview.className='mini';previewOverlay.append(heatingPreview);
    function updateHeatingPreview(){
     const year=byId('wizardYear').value,tenant=byId('tenantContact').value,unit=byId('billingUnit').value,from=byId('tenantFrom').value,to=byId('tenantTo').value;
     const leases=heatingCandidates(year).filter(l=>String(l.tenantId)===tenant&&l.unitId===unit&&from&&to&&l.start<=from&&(!l.end||l.end>=to));
     heatingPreview.replaceChildren();
     if(leases.length!==1){heatingPreview.textContent='Heizkostenanlage: Mietverhältnis nicht eindeutig zugeordnet.';return;}
     const target=document.createElement('div');heatingPreview.append(target);
     void showHeatingAttachments(target,x=>x.year===year&&x.leaseId===leases[0].id&&x.tenantId===tenant&&x.unitId===unit);
    }
    function fillPreview() {
     updateHeatingPreview();
     const name = id => {
      const index = byId(id).value;
      return index === '' ? [] : contacts[Number(index)] || [];
     };
     const owner = name('billingLandlord'), tenant = name('tenantContact');
     const doc = previewOverlay.querySelector('.tenant-doc');
     prepareReportHeader(doc, landlordMode ? 'Vermietervorschau' : 'Mietervorschau');
     tenantContent.replaceChildren();
     const period = timePeriod();
     const amounts = new Map(timeRelevantRows().map(row => [row, timeRow(row, period).amount]));
     const total = amounts.size && [...amounts.values()].every(value => value !== null)
      ? [...amounts.values()].reduce((sum, value) => sum + Math.round(value * 100), 0) : null;
     const paid = period ? scheduledAdvanceCents(tenant[contactFields.length], period.start, period.end) : null;
     appendReportSummary(tenantContent, landlordMode ? 'Vermieter/in' : 'Mieter/in',
      contactName(landlordMode ? owner : tenant), period, total, paid);
     appendReportDistribution(tenantContent);
     if (amounts.size) tenantContent.append(reportSection('Aufteilung der Gesamtkosten'));
     appendPositionTables(tenantContent, landlordMode ? standardSections : standardSections.filter(section => section.id === 'umlagefaehig'),
      row => amounts.get(row) === null ? 'Offen' : germanMoney(amounts.get(row)).replace(' €',''));
     doc.querySelector('.a4-note').textContent = '';
     const footer = previewOverlay.querySelector('.a4-footer');
     footer.children[0].textContent = ['Vermieter/in',contactName(owner),...owner.slice(3,8)].filter(Boolean).join(' · ');
     footer.children[1].textContent = owner.slice(8,12).some(Boolean) ? ['Bankverbindung',...owner.slice(8,12)].filter(Boolean).join(' · ') : '';
    }
    function allocateTimelineAmount(amount, weights) {
     const sum = weights.reduce((total, weight) => total + weight, 0);
     if (!Number.isSafeInteger(amount) || !Number.isFinite(sum) || sum <= 0) return null;
     const exact = weights.map(weight => Math.abs(amount) * weight / sum);
     const result = exact.map(Math.floor);
     const remainder = Math.abs(amount) - result.reduce((total, value) => total + value, 0);
     const order = exact.map((value, index) => ({index, fraction: value - result[index]}))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
     for (const {index} of order.slice(0, remainder)) result[index]++;
     return result.map(value => value * Math.sign(amount));
    }
    function settlementPaymentKey(lease) {
     return JSON.stringify([lease.id, byId('wizardFrom').value, byId('wizardTo').value]);
    }
    function scheduledAdvanceCents(lease,start,end) {
     if(!lease||!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
     const periods=(lease.periods||[]).map(p=>({...p,day:dateDay(p.validFrom)})).filter(p=>Number.isFinite(p.day)).sort((a,b)=>a.day-b.day);
     let total=0, index=-1;
     for(let day=start;day<=end;day++){
      while(index+1<periods.length&&periods[index+1].day<=day)index++;
      const p=periods[index];
      if (!p || p.operatingCosts == null || p.operatingCosts === '') return null;
      const operatingCosts = Number(p.operatingCosts);
      const heatingCosts = Number(p.heatingCosts ?? 0);
      if ([operatingCosts, heatingCosts].some(value => !Number.isFinite(value) || value < 0)) return null;
      const date=new Date(day*dayMs);
      const days=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
      total+=(Math.round(operatingCosts*100)+Math.round(heatingCosts*100))/days;
     }
     return Math.round(total);
    }
    function advanceCents(lease,start,end){
     const stored=settlementPayments[settlementPaymentKey(lease)];
     return stored!==undefined&&stored!==''?cents(stored):scheduledAdvanceCents(lease,start,end);
    }
    function timelineCosts(positions, index) {
     return positions.length && positions.every(position => position.shares)
      ? positions.reduce((total, position) => total + position.shares[index], 0)
      : null;
    }
    function setDistributionBalance(cell,amount,suffix=''){
     const money=document.createElement('span');money.className='distribution-balance-money';money.textContent=amount;
     const label=document.createElement('span');label.className='distribution-balance-label';label.textContent=suffix;
     money.dataset.balanceKind=suffix;label.dataset.balanceKind=suffix;
     cell.replaceChildren(money,document.createTextNode(suffix?' ':''),label);
     const table=cell.closest('table');
     if(table){
      const amounts=[...table.querySelectorAll('.distribution-balance-money')];
      const width=Math.max(0,...amounts.map(el=>el.textContent.length));
      table.style.setProperty('--balance-money-width',width+'ch');
     }
    }
    function renderManualDistributionSummary(rows, tenantId, period) {
     if (!rows) return;
     rows.replaceChildren();
     const row = rows.insertRow();
     row.insertCell().textContent = tenantLabel(tenantId);
     const displayDate = day => segmentDate(day).split('-').reverse().join('.');
     row.insertCell().textContent = period ? displayDate(period.start) + ' – ' + displayDate(period.end) : 'Offen';
     const tenancy = contacts[Number(tenantId)]?.[contactFields.length];
     const paid = period && tenancy ? scheduledAdvanceCents(tenancy, period.start, period.end) : null;
     row.insertCell().textContent = paid === null ? 'Offen' : germanMoney(paid / 100);
     const positions = timeRelevantRows();
     const allocations = positions.map(position => timeRow(position, period).amount);
     const costs = allocations.length && allocations.every(amount => amount !== null)
      ? allocations.reduce((sum, amount) => sum + Math.round(amount * 100), 0) : null;
     const difference = costs === null || paid === null ? null : costs - paid;
     const balance=row.insertCell();
     if(difference===null)balance.textContent='Offen';else setDistributionBalance(balance,germanMoney(Math.abs(difference)/100),difference>0?'Nachzahlung':difference<0?'Guthaben':'');
    }
    function renderDistributionSummary(rows, timeline) {
     const positions = yearlyPositions(timeline);
     const activeLease = currentLease(billingUnitRecord()?.id);
     const formatDate = day => segmentDate(day).split('-').reverse().join('.');
     rows.replaceChildren();
     for (const [index, {lease, start, end}] of timeline.entries()) {
      const row = rows.insertRow();
      const name = row.insertCell();
      name.textContent = lease ? tenantLabel(lease.tenantId) : 'Leerstand · Eigentümer';
      if (lease && lease.id === activeLease?.id) {
       const status = document.createElement('span');
       status.className = 'current-tenant-status';
       status.textContent = ' (aktuell)';
       name.append(status);
      }
      row.insertCell().textContent = formatDate(start) + ' – ' + formatDate(end);
      const payment = row.insertCell();
      const balance = row.insertCell();
      const costs = timelineCosts(positions, index);
      const updateBalance = (enteredAmount) => {
       const paid = lease ? enteredAmount ?? advanceCents(lease, start, end) : null;
       if (costs === null || (lease && paid === null)) {
        balance.textContent = costs === null ? distributionIssue(positions) : 'Vorauszahlung fehlt';
        return;
       }
       const difference = costs - (paid ?? 0);
       const amount = germanMoney(Math.abs(difference) / 100);
       setDistributionBalance(balance,amount,lease?(difference===0?'':difference>0?'Nachzahlung':'Guthaben'):'Eigentümeranteil');
      };
      if (lease) renderPaymentEditor(payment, lease, start, end, updateBalance);
      else payment.textContent = '–';
      updateBalance();
     }
    }
    function renderPaymentEditor(cell, lease, start, end, updateBalance) {
     const paymentRow = cell.parentElement;
     const messageRow = paymentRow.parentElement.insertRow(paymentRow.sectionRowIndex + 1);
     messageRow.className = 'distribution-payment-message';
     messageRow.insertCell().colSpan = 2;
     const messageCell = messageRow.insertCell();
     messageRow.insertCell();
     const editor = document.createElement('div');
     editor.className = 'distribution-payment-editor field';
     const input = document.createElement('input');
     input.inputMode = 'decimal';
     input.setAttribute('aria-label', 'Geleistete Vorauszahlung für ' + tenantLabel(lease.tenantId) + ' in Euro');
     const showSavedAmount = () => {
      const paid = advanceCents(lease, start, end);
      input.value = paid === null ? '' : (paid / 100).toFixed(2).replace('.', ',');
     };
     input.placeholder = 'Offen';
     const paymentKey = settlementPaymentKey(lease);
     input.classList.toggle('payment-pending', !settlementPayments[paymentKey]);
     showSavedAmount();
     const status = document.createElement('span');
     status.setAttribute('role', 'status');
     const warning = document.createElement('span');
     warning.className = 'mini';
     const suggested = scheduledAdvanceCents(lease, start, end);
     const check = () => {
      const actual = paymentInputCents(input.value);
      input.style.setProperty('--payment-width', Math.max(10, input.value.length + 2) + 'ch');
      updateBalance(actual);
      warning.textContent = suggested !== null && actual !== null && actual !== suggested
       ? 'Abweichung vom Vorschlag ' + germanMoney(suggested / 100) + '. Bitte prüfe die tatsächlich geleisteten Vorauszahlungen.'
       : '';
     };
     input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      input.classList.add('payment-pending');
      status.textContent = '';
      check();
     });
     input.addEventListener('blur', () => {
      const amount = paymentInputCents(input.value);
      if (amount !== null) input.value = (amount / 100).toFixed(2).replace('.', ',');
      check();
     });
     paymentEditors.set(paymentKey, {input, status, initialValue: input.value});
     const button = action('Übernehmen', () => setWizardStep(4, true));
     button.classList.add('settlement-highlight');
     button.setAttribute('aria-label', 'Vorauszahlung für ' + tenantLabel(lease.tenantId) + ' übernehmen');
     const amountField=document.createElement('span');amountField.className='distribution-amount-field';amountField.append(input);
     editor.append(amountField, button);
     cell.append(editor);
     messageCell.append(status, warning);
     check();
    }
    function paymentInputCents(value) {
     const normalized = value.trim();
     if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(normalized)) return null;
     const [whole, decimals = ''] = normalized.split(',');
     const amount = cents(whole + ',' + decimals.padEnd(2, '0'));
     return Number.isSafeInteger(amount) ? amount : null;
    }
    function savePaymentEditors() {
     const changes = {};
     let saveStatus;
     for (const [key, {input, status, initialValue}] of paymentEditors) {
      const value = input.value.trim();
      if (value === initialValue) continue;
      const amount = paymentInputCents(value);
      if (value && amount === null) {
       input.setAttribute('aria-invalid', 'true');
       status.textContent = 'Bitte einen gültigen Betrag mit bis zu zwei Nachkommastellen eingeben.';
       input.focus();
       return false;
      }
      changes[key] = value ? (amount / 100).toFixed(2).replace('.', ',') : '';
      saveStatus = status;
     }
     if (!saveStatus) return true;
     const previous = settlementPayments;
     settlementPayments = {...previous, ...changes};
     if (saveDraft(saveStatus, 'Vorauszahlungen gespeichert.')) return true;
     settlementPayments = previous;
     return false;
    }
    function meterSegmentKey(segment) {
     return JSON.stringify([billingUnitRecord()?.id, segment.lease?.id || '', segment.start, segment.end]);
    }
    function renderMeterReadings(panel, timeline, updateSummary) {
     if (timeline.length < 2) return;
     for (const row of timeRelevantRows().filter(row => timeRow(row, null).method === 'meter')) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = row.querySelector('.review-position').value + ' · Verbrauch aus Zwischenablesung';
      group.append(legend);
      const readings = JSON.parse(row.dataset.meter || '{}');
      const editors = timeline.map(segment => {
       const key = meterSegmentKey(segment);
       const label = document.createElement('label');
       label.className = 'field';
       label.textContent = segmentLabel(segment);
       const input = document.createElement('input');
       input.inputMode = 'decimal';
       input.value = readings[key] || '';
       label.append(input);
       group.append(label);
       return [key, input];
      });
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      group.append(action('Zwischenablesungen übernehmen', () => {
       const values = editors.map(([key, input]) => [key, input.value.trim()]);
       if (values.some(([, value]) => value && (!validReviewNumber(value) || parseGermanNumber(value) < 0))) {
        status.textContent = 'Bitte Verbrauchswerte als positive Zahl oder null eingeben.';
        return;
       }
       const previous = row.dataset.meter || '{}';
       row.dataset.meter = JSON.stringify({...readings, ...Object.fromEntries(values)});
       if (saveDraft(status, 'Zwischenablesungen gespeichert.')) updateSummary();
       else row.dataset.meter = previous;
      }), status);
      panel.append(group);
     }
    }
    function yearlyPositions(timeline) {
     return timeRelevantRows().map(row => {
      const [name, key, total, base, part, raw] = valuesOf(row);
      const method = timeRow(row, null).method;
      const tenantAmount = row.dataset.timeBasis === 'tenant';
      const valid = validAllocatedPosition(row);
      const eligible = !(timeline.length > 1 && (method === 'review' || /^Personen(?:anzahl|tage)$/.test(resolvedAllocationKey(row))));
      const soleTenant = timeline.filter(segment => segment.lease).length === 1;
      const meter = method === 'meter' && timeline.length > 1;
      const savedReadings = JSON.parse(row.dataset.meter || '{}');
      const weights = timeline.map(segment => {
       if (meter) {
        const value = savedReadings[meterSegmentKey(segment)];
        return validReviewNumber(value) ? parseGermanNumber(value) : NaN;
       }
       const {start, end} = segment;
       return method === 'gtz' ? gtzWeight(start, end) : end - start + 1;
      });
      const complete = weights.every(weight => Number.isFinite(weight) && weight >= 0);
      const amount = Math.round(parseGermanNumber(raw) * 100);
      const shares = !valid ? null : tenantAmount
       ? soleTenant && Number.isSafeInteger(amount) ? timeline.map(segment => segment.lease ? amount : 0) : null
       : eligible && complete ? allocateTimelineAmount(amount, weights) : null;
      const issue = !valid ? (!name.trim() ? 'Positionsbezeichnung fehlt' : 'Ein gültiger Betrag fehlt')
       : tenantAmount ? 'Mieterbetrag keinem einzelnen Mietverhältnis zugeordnet'
       : !eligible ? 'Zeitliche Zuordnung für den Verteilerschlüssel prüfen'
       : meter ? 'Zwischenablesungen prüfen' : 'Zeitraum oder Verteilungswerte prüfen';
      const note = row.querySelector('.review-note').value.trim();
      return {name, key, total, base, part, method, shares, note, issue};
     });
    }
    function distributionIssue(positions) {
     const open = positions.find(position => !position.shares);
     if (open) return (open.name || 'Position ohne Bezeichnung') + ' · ' + open.issue;
     return 'Bitte umlagefähige Kostenpositionen erfassen.';
    }
    const yearlyChoices = document.createElement('div');
    yearlyChoices.className = 'preview-modes';
    previewModes.after(yearlyChoices);
    let yearlyDocument = null;
    function settlementLetterFields(statement) {
      const tenant = tenantLabel(statement.lease.tenantId);
      const recipient = contacts[Number(statement.lease.tenantId)];
      const dateLabel = date => date.split('-').reverse().join('.');
      const values = {
       Datum: currentLetterDate(),
       Anrede: tenant ? 'Guten Tag ' + tenant : 'Guten Tag',
       Mieter: tenant,
       Abrechnungszeitraum: [statement.periodStart, statement.periodEnd].map(dateLabel).join(' bis '),
       Abrechnungsjahr: byId('wizardYear').value,
       Wohnung: byId('reviewUnit').value,
       Abrechnungsergebnis: statement.result,
       Vermieter: contactName(contacts[Number(byId('billingLandlord').value)])
      };
      const fieldIds = {'Objektbezeichnung':'objectName','Objektstraße':'objectStreet','Objekt-PLZ':'objectPostal','Objektort':'objectCity','Objektfläche':'billingObjectArea','Anzahl Wohneinheiten':'billingObjectUnits','Objekt-Eigentumsanteil':'billingObjectShare','Etage / Lage':'unitLocation','Wohnfläche':'billingUnitArea','Objektfläche der Einheit':'billingUnitObjectArea','Einheit-Eigentumsanteil':'billingUnitShare'};
      for (const [field,id] of Object.entries(fieldIds)) values[field] = byId(id)?.value || '';
      const object = savedObjects.find(o=>o.id===byId('objectMatch').value) || objectByName(byId('objectName').value);
      const getContact = id => id === '' || id == null ? undefined : contacts[Number(id)];
      const roles = {Mieter:recipient,Vermieter:getContact(byId('billingLandlord').value),Verwalter:getContact(object?.fields?.objectManager)};
      for (const [role,contact] of Object.entries(roles)) {
        values[role] = contactName(contact);
        contactLetterFields.slice(0,11).forEach((field,index)=>{values[role+' '+field]=contact?.[index+1] || '';});
        const company = contact?.[companyIndex];
        ['name','taxNumber','taxId','hra','hrb'].forEach((key,index)=>{values[role+' '+contactLetterFields[index+11]]=company?.[key] || '';});
      }
      Object.assign(values, {Abrechnungsbeginn:dateLabel(statement.periodStart),Abrechnungsende:dateLabel(statement.periodEnd),Mietbeginn:dateLabel(statement.lease.start || ''),Mietende:dateLabel(statement.lease.end || '')});
      const letter = letterContent(readRichLetter().innerHTML, values);
      return [
       ['div', letter.innerHTML, 'letter-body', 'formatted']
      ];
    }
    function reportTitle(report) {
     return ['Betriebskostenabrechnung ' + report.year, report.unit, report.tenantName]
      .filter(Boolean).join(' – ').replace(/[<>:"/\\|?*]/g, '-');
    }
    function serializeReportNode(node) {
     if (node.nodeType === Node.TEXT_NODE) return node.textContent;
     return [node.localName, node.className, node.getAttribute('colspan'),
      [...node.childNodes].filter(child => child.nodeType === 1 || child.nodeType === 3).map(serializeReportNode)];
    }
    function restoreReportNode(data) {
     if (typeof data === 'string') return document.createTextNode(data);
     const [tag, className, colspan, children] = data;
     const allowedTags = ['section','article','header','footer','div','span','p','h1','h2','h3','dl','dt','dd','table','thead','tbody','tr','th','td'];
     const element = document.createElement(allowedTags.includes(tag) ? tag : 'div');
     element.className = className;
     if (colspan && element.matches('td,th')) element.setAttribute('colspan', colspan);
     element.append(...children.map(restoreReportNode));
     return element;
    }
    function reportPages(record) {
     const letter = document.createElement('section');
     letter.className = 'a4-page settlement-letter';
     letter.lang = 'de';
     for (const [tag, content, className, format] of record.letter) {
      const element = document.createElement(format === 'formatted' ? 'div' : tag === 'h1' ? 'h1' : 'p');
      if (format === 'formatted') element.append(...letterContent(content).childNodes);
      else element.textContent = content;
      if (className) element.className = className;
      letter.append(element);
     }
     const report = restoreReportNode(record.report);
     return record.letter.length ? [letter, report] : [report];
    }
    function snapshotSettlement(statement) {
     const {lease,periodStart,periodEnd,doc} = statement;
     const year = byId('wizardYear').value;
     const unit = byId('reviewUnit').value;
     const objectName = byId('objectName').value;
     const tenantName = tenantLabel(lease.tenantId);
     const copy = doc.cloneNode(true);
     copy.querySelectorAll('.settlement-payment-editor').forEach(editor => editor.remove());
     return {
      id: JSON.stringify([year,lease.id,periodStart,periodEnd]), savedAt: new Date().toISOString(),
      year, unit, objectName, tenantName, periodStart, periodEnd, objectId: billingUnitRecord()?.objectId,
      leaseId: lease.id, tenantId: String(lease.tenantId), unitId: lease.unitId,
      letter: settlementLetterFields(statement), report: serializeReportNode(copy)
     };
    }
    function settlementContent(record) {
     return JSON.stringify([record.year,record.unit,record.objectName,record.tenantName,record.periodStart,record.periodEnd,record.objectId,record.unitId,record.tenantId,record.leaseId,record.letter,record.report]);
    }
    function printSettlement() {
     if (yearlyDocument) {
      const record = snapshotSettlement(yearlyDocument);
      printReport(reportTitle({...record, unit:''}), reportPages(record));
      return;
     }
     if (yearlyChoices.childElementCount && !landlordMode) {
      window.alert('Bitte zuerst eine vollständige Einzelabrechnung auswählen.');
      return;
     }
     const copy = previewOverlay.querySelector('.tenant-doc').cloneNode(true);
     copy.querySelectorAll('.settlement-payment-editor').forEach(editor => editor.remove());
     printReport(reportTitle({year:byId('wizardYear').value, unit:byId('reviewUnit').value}), [copy]);
    }
    async function printReport(title, pages) {
     const printWindow = window.open('', '_blank', 'popup');
     if (!printWindow) {
      window.alert('Bitte erlaube Pop-ups für den Ausdruck.');
      return;
     }
     printWindow.opener = null;
     const printDocument = printWindow.document;
     printDocument.documentElement.lang = 'de';
     printDocument.title = title;
     const style = printDocument.createElement('style');
     style.textContent = styles.replaceAll(':host{', ':root{') + `
      @page { size: A4 portrait; margin: ${pdfMargins.vertical}mm ${pdfMargins.horizontal}mm; }
      @page settlement-letter { size: A4 portrait; margin: ${pdfMargins.vertical}mm ${pdfMargins.horizontal}mm; }
      body { margin: 0; background: white; }
      .a4-page.tenant-doc, .a4-page.landlord-doc, .a4-page.settlement-letter {
       display: block; position: static; width: auto; height: auto; min-height: 0;
       margin: 0; padding: 0; box-shadow: none; overflow: visible; break-after: page;
      }
      .a4-page:last-child { break-after: auto; }
      .a4-footer { position: static; margin-top: 8mm; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      .settlement-letter { page: settlement-letter; font-size: 11pt; }
      .settlement-letter .recipient { margin-block: 16mm; white-space: pre-line; }
      .settlement-letter .letter-body { white-space: pre-wrap; hyphens: auto; overflow-wrap: anywhere; }
      .settlement-letter div.letter-body { white-space: normal; }
      .a4-table { font-size: 9pt; }
      .a4-table th { font-size: inherit; }
     `;
     style.textContent += letterLogoCss + settlementReportCss + `
      .settlement-report, .settlement-report .a4-head, .settlement-report .a4-section,
      .settlement-report .a4-table th, .settlement-report .a4-table .total td { print-color-adjust:exact; }
     `;
     const layout = getComputedStyle(root.host.isConnected ? root.host : document.documentElement);
     for (const property of reportLayoutProperties) {
      printDocument.documentElement.style.setProperty(property, layout.getPropertyValue(property));
     }
     try {
      await Promise.all(pages.map(loadLetterLogos));
     } catch (error) {
      printWindow.close();
      window.alert(error.message || 'Das Logo konnte nicht geladen werden.');
      return;
     }
     printDocument.head.append(style);
     for (const page of pages) printDocument.body.append(printDocument.importNode(page, true));
     printWindow.focus();
     printWindow.print();
    }
    byId('printPreviewButton').addEventListener('click', printSettlement);
    const downloadStatus = document.createElement('span');
    downloadStatus.setAttribute('role', 'status');
    let pdfLibrary;
    function loadSettlementPdfLibrary() {
     pdfLibrary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      script.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(Error('PDF-Bibliothek fehlt.'));
      script.onerror = () => reject(Error('PDF-Bibliothek konnte nicht geladen werden.'));
      document.head.append(script);
     }).catch(error => { pdfLibrary = null; throw error; });
     return pdfLibrary;
    }
    async function createSettlementPdf(statement, attachmentOverride) {
     const {year, leaseId, tenantId, unitId} = statement;
     const title = statement.report ? reportTitle(statement) : 'Anschreiben – Vorschau';
     const letter = statement.letter;
     const [{PDFDocument, StandardFonts, rgb}, records, german] = await Promise.all([
      loadSettlementPdfLibrary(), statement.report ? (attachmentOverride ?? heatingRecords()) : [],
      letter.some(([, , , format]) => format === 'formatted')
       ? import('https://cdn.jsdelivr.net/npm/hyphen@1.10.6/de-1996/+esm').catch(() => null) : null
     ]);
     const pdf = await PDFDocument.create();
     pdf.setTitle(title);
     const font = await pdf.embedFont(StandardFonts.Helvetica);
     const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
     let page, y;
     function newPage() {
      page = pdf.addPage([595.28, 841.89]);
      y = page.getHeight() - pdfMm(pdfMargins.vertical);
     }
     function wrap(text, size, face, width) {
      const supported = Array.from(String(text).replace(/\r\n?/g, '\n'), char => {
       if (char === '\n') return char;
       try { face.encodeText(char); return char; } catch { return '?'; }
      }).join('');
      const lines = [];
      for (let paragraph of supported.split('\n')) {
       do {
        let count = paragraph.length;
        while (count > 1 && face.widthOfTextAtSize(paragraph.slice(0, count), size) > width) count--;
        if (count < paragraph.length) {
         const split = paragraph.lastIndexOf(' ', count - 1);
         if (split > 0) count = split;
        }
        lines.push(paragraph.slice(0, count));
        paragraph = paragraph.slice(count).trimStart();
       } while (paragraph);
      }
      return lines;
     }
     const letterMargin = pdfMm(pdfMargins.horizontal);
     const verticalMargin = pdfMm(pdfMargins.vertical);
     const reportWidth = 595.28 - 2 * letterMargin;
     const reportRight = 595.28 - letterMargin;
     function line(text, size = 10, face = font, margin = letterMargin, color) {
      for (const value of wrap(text, size, face, page.getWidth() - 2 * margin)) {
       if (y < verticalMargin + size) {
        newPage();
        y = page.getHeight() - verticalMargin - size;
       }
       if (value) page.drawText(value, {x:margin, y, size, font:face, color});
       y -= size + 4;
      }
     }
     function drawCosts(table, size = 9, regular = font, heavy = bold, currentLayout = false) {
      const columns = table.tHead.rows[0].cells.length;
      const widths = currentLayout ? settlementReportWidths.map(percent => reportWidth * percent / 100) : {
       5: [116, 88, 81, 124, 86],
       6: [113, 103, 97, 66, 53, 63],
       7: [96, 70, 79, 79, 63, 46, 62]
      }[columns].map(width => width * reportWidth / 495);
      const leading = size * 1.2, padding = 2;
      const prepare = (row, face) => {
       let index = 0;
       return [...row.cells].map(cell => {
        const width = widths.slice(index, index + cell.colSpan).reduce((total, value) => total + value, 0);
        index += cell.colSpan;
        return {width, lines:wrap(cell.textContent, size, face, width - padding * 2), right:cell.classList.contains('num')};
       });
      };
      const heading = prepare(table.tHead.rows[0], heavy);
      const height = cells => Math.max(...cells.map(cell => cell.lines.length)) * leading + padding * 2;
      function drawRow(cells, face, shaded = false) {
       let first = 0;
       const count = Math.max(...cells.map(cell => cell.lines.length));
       while (first < count) {
        const available = Math.floor((y - verticalMargin - 2 * padding) / leading);
        if (available < 1) { newPage(); continue; }
        const end = Math.min(first + available, count);
        const rowHeight = (end - first) * leading + 2 * padding;
        if (shaded) page.drawRectangle({x:letterMargin,y:y-rowHeight,width:reportWidth,height:rowHeight,color:rgb(.95,.96,.96)});
        let x = letterMargin;
        for (const {width, lines, right} of cells) {
         lines.slice(first, end).forEach((value, n) => {
          if (!value) return;
          const offset = right ? width - padding - face.widthOfTextAtSize(value, size) : padding;
          page.drawText(value, {x:x + offset, y:y - padding - size - n * leading, size, font:face});
         });
         x += width;
        }
        y -= rowHeight;
        page.drawLine({start:{x:letterMargin,y},end:{x:reportRight,y},thickness:0.4});
        first = end;
       }
      }
      const rows = [...table.tBodies[0].rows].map(row => {
       const subtotal = row.classList.contains('total');
       const face = subtotal ? heavy : regular;
       return {cells:prepare(row, face), face, subtotal};
      });
      if (y - height(heading) - (rows.length ? Math.min(height(rows[0].cells), leading * 3) : 0) < verticalMargin) newPage();
      drawRow(heading, heavy, true);
      for (const {cells, face, subtotal} of rows) {
       if (y - Math.min(height(cells), 680) < verticalMargin) {
        newPage();
        drawRow(heading, heavy, true);
       }
       drawRow(cells, face, subtotal);
      }
      y -= 8;
     }
     async function drawSettlementReport(copy) {
      const layout = getComputedStyle(root.host.isConnected ? root.host : document.documentElement);
      const size = (name, fallback) => (parseFloat(layout.getPropertyValue(name)) || fallback) * .75;
      const subtext = size('--nic-subtext-font-size', 14);
      const hint = size('--nic-hint-font-size', 14);
      const h1 = size('--nic-h1-font-size', 30);
      const h2 = size('--nic-h2-font-size', 18);
      const family = layout.getPropertyValue('--nic-body-font-family').toLowerCase();
      const standard = /mono|courier/i.test(family) ? 'Courier' :
       /georgia|times|(?:^|,\s*)serif/i.test(family) ? 'TimesRoman' : 'Helvetica';
      const regular = standard === 'Helvetica' ? font : await pdf.embedFont(StandardFonts[standard]);
      const heavy = standard === 'Helvetica' ? bold : await pdf.embedFont(StandardFonts[standard + 'Bold']);
      const green = rgb(.027,.36,.33);
      const divider = color => page.drawLine({start:{x:letterMargin,y},end:{x:reportRight,y},color,thickness:1.3});
      function drawDetails(list) {
       const totals = list.classList.contains('settlement-totals');
       const cols = totals ? 3 : 2;
       if (totals) y -= subtext * 1.35;
       const fields = [...list.children];
       const width = reportWidth / cols;
       for (let i = 0; i < fields.length; i += cols) {
        const row = fields.slice(i, i + cols).map(field =>
         list.classList.contains('settlement-distribution') ? wrap([...field.children].map(cell => cell.textContent).join(': '), subtext, regular, width - 8) : [...field.children].flatMap(cell => wrap(cell.textContent, subtext, regular, width - 8)));
        const height = Math.max(...row.map(lines => lines.length)) * subtext * 1.35;
        if (y - height < verticalMargin) newPage();
        row.forEach((lines, column) => lines.forEach((value, n) => {
         if (value) page.drawText(value, {x:letterMargin + column * width, y:y - n * subtext * 1.35, size:subtext, font:regular});
        }));
        y -= height + 4;
       }
       if (totals) y -= 2 * subtext * 1.35;
      }
      function drawReportHeader(header) {
       line(header.querySelector('h1').textContent, h1, heavy, letterMargin, green);
       for (const subtitle of header.querySelectorAll('p')) line(subtitle.textContent, subtext, regular);
       divider(green);
       y -= 16;
      }
      drawReportHeader(copy.querySelector('.a4-head'));
      for (const element of copy.querySelectorAll('.tenant-content > *, .a4-note, .a4-footer p')) {
       if (element.matches('.report-part-break')) { newPage(); drawReportHeader(element.querySelector('.a4-head')); }
       else if (element.matches('table')) drawCosts(element, hint, regular, heavy, true);
       else if (element.matches('dl')) drawDetails(element);
       else if (element.matches('.a4-section')) {
        const lines = wrap(element.textContent, h2, heavy, reportWidth - 12);
        const height = lines.length * (h2 + 4) + 8;
        if (y - height - subtext * 5 < verticalMargin) newPage();
        page.drawRectangle({x:letterMargin,y:y-height+h2+4,width:reportWidth,height,color:rgb(.91,.94,.93)});
        line(element.textContent, h2, heavy, letterMargin + 6);
        y -= 8;
       } else if (element.textContent) line(element.textContent, subtext, regular);
      }
     }
     async function drawFormattedLetter(html) {
      const margin = letterMargin;
      const width = page.getWidth() - 2 * margin;
      const content = letterContent(html);
      const logos = new Map(await Promise.all([...content.querySelectorAll('img[data-letter-logo]')].map(async node => {
       const logo = await readLogo(node.dataset.letterLogo);
       if (!logo) throw Error('Gespeichertes Logo fehlt.');
       return [node, {...logo, image:await pdf.embedPng(await logo.blob.arrayBuffer())}];
      })));
      const faces = {};
      await Promise.all(Object.values(letterFonts).flatMap(family =>
       ['', 'Bold', 'Italic', 'BoldItalic'].map(async variant => {
        let name = family + variant;
        if (family !== 'TimesRoman') name = name.replace('Italic', 'Oblique');
        faces[family + variant] = await pdf.embedFont(StandardFonts[name]);
       })));
      let runs = [], pending = [], align = 'left', indent = 0;
      let logoFloat;
      function nextLetterPage() {
       newPage();
       y = page.getHeight() - verticalMargin;
       logoFloat = null;
      }
      function textBounds() {
       const active = logoFloat && y > logoFloat.bottom;
       const left = margin + indent + (active && logoFloat.align === 'left' ? logoFloat.space : 0);
       const right = page.getWidth() - margin - (active && logoFloat.align === 'right' ? logoFloat.space : 0);
       return {left, width:right - left};
      }
      function drawLogo(node) {
       placeWord();
       if (runs.length) drawLine(true);
       if (logoFloat) y = Math.min(y, logoFloat.bottom);
       const logo = logos.get(node);
       const alignment = node.dataset.align;
       const imageWidth = logo.widthMm * 72 / 25.4;
       const imageHeight = logo.heightMm * 72 / 25.4;
       const gap = logoGapPx * 72 / 96;
       if (y - imageHeight < verticalMargin) nextLetterPage();
       const reservedWidth = imageWidth;
       const reservedHeight = imageHeight;
       const spare = width - reservedWidth;
       const x = margin + (alignment === 'center' ? spare / 2 : alignment === 'right' ? spare : 0) + reservedWidth - imageWidth;
       page.drawImage(logo.image, {x, y:y - imageHeight, width:imageWidth, height:imageHeight});
       const bottom = y - reservedHeight - gap;
       if (alignment === 'center') {
        y = bottom;
        logoFloat = null;
       } else logoFloat = {align:alignment, bottom, space:reservedWidth + gap};
      }
      const base = {family:'Helvetica', size:11, bold:false, italic:false, underline:false, color:rgb(0, 0, 0)};
      const measure = items => items.reduce((sum, item) => sum + item.width, 0);
      function run(text, style) {
       const face = faces[style.family + (style.bold ? 'Bold' : '') + (style.italic ? 'Italic' : '')];
       const value = Array.from(text, char => {
        try { face.encodeText(char); return char; } catch { return '?'; }
       }).join('');
       return {...style, face, value, width:face.widthOfTextAtSize(value, style.size)};
      }
      function drawLine(last) {
       while (runs.at(-1)?.value === ' ') runs.pop();
       const size = Math.max(11, ...runs.map(item => item.size));
       if (y - size < verticalMargin) {
        nextLetterPage();
       }
       const bounds = textBounds();
       y -= size;
       const spare = Math.max(0, bounds.width - measure(runs));
       const spaces = runs.filter(item => item.value === ' ').length;
       const spacing = !last && align === 'justify' && spaces ? spare / spaces : 0;
       let x = bounds.left + (align === 'right' ? spare : align === 'center' ? spare / 2 : 0);
       for (const item of runs) {
        page.drawText(item.value, {x, y, size:item.size, font:item.face, color:item.color});
        if (item.underline) page.drawLine({start:{x,y:y-1}, end:{x:x+item.width,y:y-1}, thickness:0.6, color:item.color});
        x += item.width + (item.value === ' ' ? spacing : 0);
       }
       y -= 4;
       runs = [];
      }
      function placeWord() {
       while (pending.length) {
        const available = textBounds().width - measure(runs);
        if (measure(pending) <= available) {
         runs.push(...pending);
         pending = [];
         break;
        }
        const word = pending.map(item => item.value).join('');
        const syllables = (german ? german.default.hyphenateSync(word) : word).split('\u00ad');
        function take(count) {
         const left = [], right = [];
         for (const item of pending) {
          const split = Math.max(0, Math.min(count, item.value.length));
          if (split) left.push(run(item.value.slice(0, split), item));
          if (split < item.value.length) right.push(run(item.value.slice(split), item));
          count -= split;
         }
         return [left, right];
        }
        let split = null;
        for (let n = syllables.length - 1; n > 0; n--) {
         const [left, right] = take(syllables.slice(0, n).join('').length);
         const dash = run('-', left.at(-1));
         if (measure(left) + dash.width <= available) {
          split = [[...left, dash], right];
          break;
         }
        }
        if (split) {
         runs.push(...split[0]);
         pending = split[1];
        } else if (!runs.length) {
         let count = word.length - 1;
         split = take(count);
         while (count > 1 && measure(split[0]) > available) split = take(--count);
         runs.push(...split[0]);
         pending = split[1];
        }
        drawLine(false);
       }
      }
      function walk(node, inherited) {
       if (node.nodeType === Node.TEXT_NODE) {
        for (const token of node.data.split(/(\s+)/).filter(Boolean)) {
         if (/^\s+$/.test(token)) {
          placeWord();
          if (runs.length && runs.at(-1).value !== ' ') runs.push(run(' ', inherited));
         } else pending.push(run(token, inherited));
        }
        return;
       }
       if (logos.has(node)) {
        drawLogo(node);
        return;
       }
       const {style} = node;
       const color = style.color.match(/\d+/g);
       const format = {
        family:letterFonts[style.fontFamily.replace(/["']/g, '')] || inherited.family,
        size:parseFloat(style.fontSize) || inherited.size,
        bold:node.matches('b,strong') || style.fontWeight === 'bold' || inherited.bold,
        italic:node.matches('i,em') || style.fontStyle === 'italic' || inherited.italic,
        underline:node.matches('u') || style.textDecorationLine.includes('underline') || inherited.underline,
        color:color ? rgb(...color.slice(0, 3).map(value => Number(value) / 255)) : inherited.color
       };
       if (node.matches('br')) {
        placeWord();
        drawLine(true);
        return;
       }
       const block = node.matches('div,p,li,ol,ul');
       const previousAlign = align, previousIndent = indent;
       if (block) {
        placeWord();
        if (runs.length) drawLine(true);
        align = style.textAlign || align;
        if (node.matches('li')) {
         indent += 14;
         const list = node.parentElement;
         const marker = list.matches('ol') ? ([...list.children].indexOf(node) + 1) + '. ' : '• ';
         runs.push(run(marker, format));
        }
       }
       for (const child of node.childNodes) walk(child, format);
       if (block) {
        placeWord();
        if (runs.length) drawLine(true);
        align = previousAlign;
        indent = previousIndent;
       }
      }
      y = Math.min(y, page.getHeight() - verticalMargin);
      for (const node of content.childNodes) walk(node, base);
      placeWord();
      if (runs.length) drawLine(true);
     }
     if (letter.length) {
      newPage();
      y = page.getHeight() - verticalMargin - 11;
      for (const [tag, value, , format] of letter) {
       if (format === 'formatted') await drawFormattedLetter(value);
       else {
        line(value, tag === 'h1' ? 16 : 11, tag === 'h1' ? bold : font, letterMargin);
        y -= 10;
       }
      }
     }
     if (!statement.report) return new Blob([await pdf.save()], {type:'application/pdf'});
     newPage();
     const copy = restoreReportNode(statement.report);
     if (copy.matches('.settlement-report')) await drawSettlementReport(copy);
     else for (const element of copy.querySelectorAll('.a4-head h2, .a4-head p, .a4-meta, .tenant-content > *, .a4-note, .a4-footer p')) {
      if (element.matches('table')) {
       drawCosts(element);
      } else if (element.matches('dl')) {
       for (const field of element.children) line([...field.children].map(cell => cell.textContent).join('  '));
      } else line(element.textContent, element.matches('h2') ? 15 : 10, element.matches('h2,h3,.a4-section') ? bold : font);
     }
     for (const record of records.filter(item => item.year === year && item.leaseId === leaseId &&
      item.tenantId === tenantId && item.unitId === unitId)) {
      try {
       const attachment = await PDFDocument.load(await record.pdf.arrayBuffer());
       for (const attachmentPage of await pdf.copyPages(attachment, attachment.getPageIndices())) pdf.addPage(attachmentPage);
      } catch {
       throw Error('Anlage konnte nicht übernommen werden: ' + record.name);
      }
     }
     return new Blob([await pdf.save()], {type:'application/pdf'});
    }
    const downloadSettlement = action('PDF mit Anlagen herunterladen', async () => {
     if (!yearlyDocument) return;
     const statement = snapshotSettlement(yearlyDocument);
     downloadSettlement.disabled = true;
     downloadStatus.textContent = 'PDF wird erstellt …';
     try {
      downloadHeating({name: reportTitle(statement) + '.pdf', pdf: await createSettlementPdf(statement)});
      downloadStatus.textContent = 'PDF erstellt.';
     } catch (error) {
      downloadStatus.textContent = error.message || 'PDF konnte nicht erstellt werden.';
     } finally {
      downloadSettlement.disabled = !yearlyDocument;
     }
    });
    downloadSettlement.disabled = true;
    byId('printPreviewButton').after(downloadSettlement, downloadStatus);
    function renderYearlyReport(doc, timeline, positions, index) {
     let statement = null;
     const segment = timeline[index];
     const ownerId = byId('billingLandlord').value;
     const owner = ownerId === '' ? [] : contacts[Number(ownerId)] || [];
     const tenant = segment?.lease ? contacts[Number(segment.lease.tenantId)] || [] : [];
     const tenantContent = doc.querySelector('.tenant-content');
     prepareReportHeader(doc, segment ? 'Mietervorschau' : 'Vermieterübersicht · Mietverhältnisse und Leerstand');
     doc.querySelector('.a4-footer').children[0].textContent = ['Vermieter/in', contactName(owner), ...owner.slice(3,8)].filter(Boolean).join(' · ');
     doc.querySelector('.a4-footer').children[1].textContent = owner.slice(8,12).filter(Boolean).join(' · ');
     tenantContent.replaceChildren();
     const allocations = new Map(timeRelevantRows().map((row, index) => [row, positions[index]]));
     const targets = segment ? [[index, segment]] : timeline.entries();
     const billable = standardSections.filter(section => section.id === 'umlagefaehig');
     let renderedParts = 0;
     function startReportPart() {
      if (renderedParts++) {
       const part = document.createElement('div');
       part.className = 'report-part-break';
       part.append(doc.querySelector('.a4-head').cloneNode(true));
       tenantContent.append(part);
      }
     }
     for (const [i, target] of targets) {
      startReportPart();
      const totalCents = timelineCosts(positions, i);
      const periodStart = byId('wizardFrom').value, periodEnd = byId('wizardTo').value;
      const paidCents = target.lease ? advanceCents(target.lease,target.start,target.end) : null;
      appendReportSummary(tenantContent, target.lease ? 'Mieter/in' : 'Leerstand',
       target.lease ? tenantLabel(target.lease.tenantId) : byId('reviewUnit').value, target, totalCents, paidCents);
      appendReportDistribution(tenantContent);
      if (positions.length) tenantContent.append(reportSection('Aufteilung der Gesamtkosten'));
      appendPositionTables(tenantContent, billable, row => {
       const shares = allocations.get(row)?.shares;
       return shares ? germanMoney(shares[i] / 100).replace(' €','') : 'Offen';
      });
      if (!target.lease) continue;
      const balance = totalCents === null || paidCents === null ? null : totalCents - paidCents;
      if (segment && balance !== null && owner[0] === 'Vermieter/in' && tenant[0] === 'Mieter/in') {
       statement = {lease: target.lease, periodStart, periodEnd, doc,
        result: (balance < 0 ? 'Ihr Guthaben beträgt ' : balance > 0 ? 'Ihre Nachzahlung beträgt ' : 'Der Saldo beträgt ') + germanMoney(Math.abs(balance) / 100) + '.'};
      }
     }
     if (index < 0) {
      startReportPart();
      const period = timeline.length ? {start:timeline[0].start,end:timeline.at(-1).end} : null;
      appendReportSummary(tenantContent, 'Vermieter/in', contactName(owner), period, null, null);
      appendReportDistribution(tenantContent);
      appendPositionTables(tenantContent, standardSections.filter(section => section.id !== 'umlagefaehig'));
     }
     doc.querySelector('.a4-note').textContent = '';
     return statement;
    }
    async function showYearlyPreview(timeline) {
     const doc = previewOverlay.querySelector('.tenant-doc');
     const positions = yearlyPositions(timeline);
     const unit = billingUnitRecord();
     const year = byId('wizardYear').value;
     const periodStart = byId('wizardFrom').value, periodEnd = byId('wizardTo').value;
     if (!unit || !positions.length || positions.some(position => !position.shares)) {
      setWizardStep(3,true);
      window.alert(unit ? distributionIssue(positions) : 'Bitte die abzurechnende Wohnung auswählen.');
      return false;
     }
     const ownerDoc = doc.cloneNode(true);
     renderYearlyReport(ownerDoc,timeline,positions,-1);
     const records = [{
      id: JSON.stringify(['owner',year,unit.id,periodStart,periodEnd]), savedAt: new Date().toISOString(),
      year, unit: unit.name, objectName: byId('objectName').value, tenantName: 'Vermieter gesamt',
      periodStart, periodEnd, objectId: unit.objectId, unitId: unit.id, letter: [], report: serializeReportNode(ownerDoc)
     }];
     for (const [tenantIndex, segment] of timeline.entries()) {
      if (!segment.lease) continue;
      const statement = renderYearlyReport(doc.cloneNode(true),timeline,positions,tenantIndex);
      if (!statement) {
       setWizardStep(3,true);
       window.alert('Die Abrechnung für '+segmentLabel(segment)+' ist noch nicht vollständig. Bitte prüfe die Angaben und Vorauszahlungen.');
       return false;
      }
      records.push(snapshotSettlement(statement));
     }
     const editData=archiveEditData(unit);
     for(const record of records)record.editData=editData;
     // Validate all documents before touching the archive. Persist one consistent batch.
     try {
      const originalArchive=localStorage.getItem(archiveKey)||'[]';
      const stored=JSON.parse(originalArchive);
      const next = [...(Array.isArray(stored)?stored:settlementArchive)];
      const attachments=await heatingRecords();
      const pendingPdfs=[];
      for (const record of records) {
       const idx=next.findIndex(item=>item.id===record.id||(record.leaseId&&String(item.year)===record.year&&item.leaseId===record.leaseId&&item.periodStart===record.periodStart&&item.periodEnd===record.periodEnd));
       const previous=next[idx];
       record.attachmentSignature=await pdfAttachmentSignature(record,attachments);
       const unchanged=previous&&settlementContent(previous)===settlementContent(record)&&previous.attachmentSignature===record.attachmentSignature;
       if(unchanged&&previous.pdfId){next[idx]={...previous,editData:record.editData,editing:false};continue;}
       if(previous&&settlementSending.has(previous.id)){window.alert('Eine Abrechnung wird gerade versendet. Bitte danach erneut erstellen.');return false;}
       if(previous?.sentAt&&!window.confirm('Die Abrechnung für '+record.tenantName+' wurde bereits versendet. Möchtest du eine Korrektur speichern?'))return false;
       const corrected=!!(previous?.sentAt||previous?.version>0);
       const history=previous?.history||[];
       const {history:ignored,...priorVersion}=previous||{};
       const pdf=await createSettlementPdf(record,attachments);
       const pdfId=crypto.randomUUID();pendingPdfs.push({id:pdfId,pdf});
       const saved={...record,editing:false,pdfId,version:corrected?(Number(previous.version)||0)+1:0,sentAt:null,history:corrected?[...history,priorVersion]:history};
       if(idx<0)next.push(saved);else next[idx]=saved;
      }
      if(pendingPdfs.length)await settlementPdfTransaction('readwrite',store=>{for(const pdf of pendingPdfs)store.add(pdf);});
      if((localStorage.getItem(archiveKey)||'[]')!==originalArchive)throw Error('Das Archiv wurde zwischenzeitlich geändert. Bitte erneut erstellen.');
      localStorage.setItem(archiveKey,JSON.stringify(next));
      settlementArchive=next;
     } catch(error) {window.alert(error.message||'Die Abrechnungen konnten nicht gespeichert werden.');return false;}
     if (!resetActiveBilling()) window.alert('Die Vorschau ist gespeichert. Der Browser konnte den aktiven Arbeitsstand nicht zurücksetzen.');
     previewOverlay.classList.remove('open');
     archiveDetail.hidden=true;
     renderSettlementList();
     const filters=archiveContent.querySelectorAll('select,input');
     if(filters.length===3){filters[0].value='';filters[1].value=year;filters[2].value='';filters[1].dispatchEvent(new Event('change'));}
     archivePanel.scrollIntoView({block:'start'});
     return true;
    }
    previewModes.append(action('Vermietervorschau', () => { landlordMode = true; fillPreview(); }));
    previewModes.firstElementChild.addEventListener('click', () => { landlordMode = false; fillPreview(); });
    async function openSettlementPreview(leaseId) {
     if (!checkWizardInputs(3)) return;
     if (!saveReviewedPositions()) {
      setWizardStep(2, true);
      byId('positionReviewStatus').focus();
      return;
     }
     archiveDetail.hidden=true;
     refreshPositionAllocations();
     if(!saveDraft(notes, '')){window.alert(notes.textContent);return;}
     landlordMode = false;
     const timeline = billingTimeline();
     yearlyChoices.replaceChildren();
     yearlyDocument = null;
     downloadSettlement.disabled = true;
     previewModes.hidden = !!timeline?.length;
     previewOverlay.classList.remove('landlord-mode');
     previewOverlay.classList.add('tenant-mode');
     root.querySelectorAll('[data-preview-mode]').forEach(button => {
      button.classList.toggle('active', button.dataset.previewMode === 'tenant');
     });
     if (timeline?.length) {
      const button=byId('showPreview');if(button.disabled)return;
      button.disabled=true;
      try{await showYearlyPreview(timeline);}finally{button.disabled=false;}
      return;
     }
     if (timeline === null && !timeReady() && timePeriod() && timeRelevantRows().length) {
      previewOverlay.classList.remove('open');
      setWizardStep(3, true);
      const open = timeRelevantRows().find(row => timeRow(row, timePeriod()).amount === null);
      window.alert(open.querySelector('.review-position').value + ' · Für den Teilzeitraum fehlt ein zugeordneter Betrag.');
      return;
     }
     setWizardStep(3,true);
     window.alert(timeline ? 'Der Abrechnungszeitraum oder ein gespeichertes Mietverhältnis ist ungültig.'
      : 'Für die ausgewählte Wohnung fehlt ein gespeichertes Mietverhältnis.');
    }
    byId('showPreview').addEventListener('click', () => openSettlementPreview());
    root.querySelector('[data-page="abrechnung"]').click();
    setWizardStep(0);

    const close = byId('closePreview');
    const open = byId('showPreview');
    close.addEventListener('click', () => open.focus());
    return {startManual, createSettlementPdf};
  }

  const entryActions = [
    {action: 'upload', mode: 'upload', title: 'WEG-Abrechnung hochladen', description: 'Fertige Jahresabrechnung automatisch einlesen'},
    {action: 'manual', mode: 'manuell', title: 'Manuelle Erfassung', description: 'Betriebskosten selbst eintragen'}
  ];

  function prepareLanding(host) {
    const fallback = document.createElement('div');
    fallback.className = 'nic-settlement-actions nic-copy-tile-grid';
    for (const {action, mode, title, description} of entryActions) {
      const existing = host.querySelector('[data-nic-settlement-action="' + action + '"]') ||
        [...host.querySelectorAll('a.nic-copy-tile')].find(link =>
          link.querySelector('.nic-copy-tile__title')?.textContent.trim() === title
        );
      const control = existing || document.createElement('a');
      control.dataset.nicSettlementAction = action;
      if (control.matches('a')) {
        const destination = new URL(location.href);
        destination.searchParams.set('modus', mode);
        destination.hash = '';
        control.href = destination.href;
        if(mode==='upload'&&!control.dataset.directUpload){
          control.dataset.directUpload='true';
          control.addEventListener('click',event=>{
            if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
            event.preventDefault();event.stopImmediatePropagation();
            // Mount synchronously within the click so the native picker retains user activation.
            // Open a persistent input BEFORE mounting or changing the route, while Safari still has the user gesture.
            const picker=getLandingUploadPicker();picker.value='';picker.click();
            history.pushState(history.state,'',destination.href);mount();
          });
        }
      }
      if (!existing) {
        control.className = 'nic-copy-tile';
        const label = document.createElement('strong');
        label.className = 'nic-copy-tile__title';
        label.textContent = title;
        const subtitle = document.createElement('small');
        subtitle.className = 'nic-copy-tile__description';
        subtitle.textContent = description;
        control.append(label, subtitle);
        fallback.append(control);
      }
    }
    if (fallback.childElementCount) host.append(fallback);
  }

  let savedWorkspace,landingUploadPicker;
  let landingImportGeneration=0;
  function getLandingUploadPicker(){
    if(landingUploadPicker?.isConnected)return landingUploadPicker;
    const picker=document.createElement('input');picker.type='file';picker.accept='.pdf,.xlsx,.csv,image/*';picker.multiple=true;picker.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';picker.tabIndex=-1;picker.setAttribute('aria-hidden','true');picker.id='nicLandingWegUpload';
    picker.addEventListener('change',async()=>{
      const files=Array.from(picker.files||[]);picker.value='';
      if(!files.length)return;
      if(new URLSearchParams(location.search).get('modus')!=='upload'){const target=new URL(location.href);target.searchParams.set('modus','upload');history.replaceState(history.state,'',target.href);}
      const generation=++landingImportGeneration;
      mount();
      const initialStatus=savedWorkspace?.shadowRoot?.getElementById('uploadSelection');
      if(initialStatus){initialStatus.hidden=false;initialStatus.textContent='Beleg wird zum Einlesen vorbereitet …';}
      // Layout readiness is optional: never lose the File objects waiting for a shared layout promise.
      await Promise.race([Promise.resolve(window.NICInitialLayout?.ready).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1500))]);
      await new Promise(resolve=>setTimeout(resolve,0));
      if(generation!==landingImportGeneration)return;
      if(new URLSearchParams(location.search).get('modus')!=='upload'){const target=new URL(location.href);target.searchParams.set('modus','upload');history.replaceState(history.state,'',target.href);}
      mount();
      const input=savedWorkspace?.shadowRoot?.getElementById('wegUploadInput');
      if(input&&savedWorkspace.isConnected)input.dispatchEvent(new CustomEvent('nic-weg-files',{detail:files}));
      else window.alert('Die Belegmaske konnte nicht geöffnet werden. Bitte den Upload erneut starten.');
    });
    document.body.append(picker);landingUploadPicker=picker;return picker;
  }
  function placeWorkspace(host, workspace) {
    host.replaceChildren(workspace);
  }
  function mount() {
    if (!/\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(location.pathname)) return;
    // The direct route can render before the shared navigation finishes loading its settings.
    const host = document.getElementById('nicContentView');
    if (!host) return;
    const mode = new URLSearchParams(location.search).get('modus');
    if (!entryActions.some(action => action.mode === mode)) {
      prepareLanding(host);
      return;
    }
    if (host.querySelector('[data-settlement]')) return;
    if (savedWorkspace) {
      placeWorkspace(host, savedWorkspace);
      return;
    }
    const workspace = document.createElement('section');
    workspace.dataset.settlement = '';
    workspace.setAttribute('aria-label', 'Nebenkostenabrechnung');
    const root = workspace.attachShadow({mode: 'open'});
    const style = document.createElement('style');
    // The workspace uses a shadow root, so the shared page button states need a local rule.
    style.textContent = styles + settlementReportCss + `
      :host{font-family:var(--nic-body-font-family,var(--nic-font));--nic-settlement-surface:#edf4fc}
      .page-head h2{font-size:var(--nic-h2-font-size,22px)}
      .wizard-panel h3,.card h3{font-size:var(--nic-h3-font-size,18px)}
      .card h4{font-size:var(--nic-h4-font-size,15px)}
      .mini,.table th,.keyline.head,.metric span,.wizard-step span{font-size:var(--nic-hint-font-size,12px)}
      .review-input,.step-heading-actions .back-step{font-size:var(--nic-subtext-font-size,14px)}
      @media print{.settlement-payment-editor{display:none!important}}
      .contact-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--nic-border);padding:4px 0}
      .contact-edit,.contact-delete{color:var(--nic-ink);background:transparent;border:0;cursor:pointer}
      .contact-edit{min-width:0;padding:6px 4px;text-align:left;font-size:var(--nic-subtext-font-size,14px);font-weight:650;overflow-wrap:anywhere}
      .contact-delete{flex:none;width:32px;height:32px;color:var(--nic-red);font-size:1.3em;line-height:1}
      .record-edit{display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:36px}
      .foot-actions .editor-delete{margin-inline-end:auto}
      .foot-actions .editor-delete[hidden]{display:none}
      #einheiten .record-edit-cell{text-align:right;width:36px;padding-inline:0;vertical-align:middle}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)){transition:filter .14s ease,box-shadow .14s ease,transform .12s ease}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period,.wizard-step)):not(:where(.open-object,.settings-logo-remove,.letter-logo-remove,#closePreview,.letter-preview-dialog .entry-heading > button)):enabled:hover{filter:brightness(.94);box-shadow:0 5px 12px rgba(15,23,42,.16)}
      #abrechnung .wizard-step.active,#abrechnung .wizard-step:focus-visible{background:var(--nic-settlement-surface);border-color:#a9c5e5;color:var(--nic-ink)}
      @media(hover:hover){#abrechnung .wizard-step:enabled:hover{background:var(--nic-settlement-surface);border-color:#a9c5e5;color:var(--nic-ink);filter:none;box-shadow:none}}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:translateY(2px);filter:brightness(.88);box-shadow:0 1px 2px rgba(15,23,42,.16)}
      :is(.tab,.contact-edit,.settlement-exit-button,.back-step,.add-rent-period):is(:hover,:focus-visible){color:var(--nic-green)}
      .btn:not(.primary,.settlement-highlight):enabled:hover{background-color:var(--nic-settlement-surface)}
      #abrechnung [data-panel="0"] .actions > .btn:not(.settlement-highlight):enabled:hover:not(:active){filter:none}
      @media(prefers-reduced-motion:reduce){button{transition:none}button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:none}}
    `;
    root.innerHTML = markup;
    root.prepend(style);
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'settlement-exit-button';
    exit.innerHTML = '<span aria-hidden="true">←</span> Beenden';
    exit.addEventListener('click', () => {
      const landing = new URL(location.href);
      landing.searchParams.delete('modus');
      landing.hash = '';
      location.assign(landing.href);
    });
    const exitActions = document.createElement('div');
    exitActions.className = 'settlement-exit';
    const gear=document.createElement('button');gear.type='button';gear.className='settlement-exit-button settings-gear';gear.setAttribute('aria-label','Einstellungen öffnen');gear.title='Einstellungen';
    gear.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
    const settings=document.createElement('dialog');settings.className='settings-dialog';settings.setAttribute('aria-labelledby','settingsWindowTitle');
    const settingsMenu = [
      ['einstellungen', '1. Verteilerschlüssel'],
      ['schluessel', '2. Verteilerschlüssel-Zuordnung'],
      ['vorlagen', '3. Vorlagen'],
      ['logo', '4. Logo'],
      ['datenexport', '5. Datenexport']
    ];
    settings.innerHTML = `<div class="entry-heading"><h2 id="settingsWindowTitle">Einstellungen</h2><button type="button" class="contact-edit settings-close" aria-label="Einstellungen schließen">×</button></div>
      <nav class="settings-tabs" aria-label="Einstellungsbereiche">
        ${settingsMenu.map(([id, label]) => `<button type="button" class="contact-edit" data-settings-page="${id}">${label}</button>`).join('')}
      </nav>`;
    const settingsNavigation = createSectionMenu(settingsMenu, 'Einstellungsbereich', selectSettings);
    settingsNavigation.element.classList.add('settings-menu');
    settings.append(settingsNavigation.element);
    const settingsButtons = settings.querySelectorAll('[data-settings-page]');
    const settingsPages=['einstellungen','schluessel'].map(id=>root.getElementById(id));
    const logoPage = document.createElement('section');
    logoPage.className = 'page';
    logoPage.id = 'logo';
    logoPage.innerHTML = `<article class="card">
      <h3>Logo</h3>
      <p>JPG, PNG oder SVG bis 5 MB. Das Logo wird proportional angepasst.</p>
      <div class="settings-logo-preview" hidden><button type="button" class="settings-logo-zoom" aria-label="Logo vergrößern" aria-expanded="false"><img class="letter-logo settings-logo-image" alt="Gespeichertes Logo" hidden></button><span class="settings-logo-tooltip" aria-hidden="true"></span><button type="button" class="settings-logo-remove" aria-label="Gespeichertes Logo löschen" title="Logo löschen">×</button></div>
      <input type="file" accept=".jpg,.jpeg,.png,.svg" hidden>
      <button type="button" class="btn settlement-highlight">Logo hochladen und speichern</button>
      <p role="status"></p>
    </article>`;
    const logoFile = logoPage.querySelector('input');
    const logoUpload = logoPage.querySelector('.settlement-highlight');
    const logoPreviewBox = logoPage.querySelector('.settings-logo-preview');
    const logoRemove = logoPage.querySelector('.settings-logo-remove');
    const logoZoom = logoPage.querySelector('.settings-logo-zoom');
    const logoTooltip = logoPage.querySelector('.settings-logo-tooltip');
    function setLogoZoom(expanded) {
      logoPreviewBox.classList.toggle('is-expanded', expanded);
      logoZoom.setAttribute('aria-expanded', String(expanded));
      logoZoom.setAttribute('aria-label', expanded ? 'Logo verkleinern' : 'Logo vergrößern');
    }
    logoZoom.addEventListener('click', () => {
      setLogoZoom(!logoPreviewBox.classList.contains('is-expanded'));
      sizeSettings();
    });
    const logoStatus = logoPage.querySelector('[role="status"]');
    const logoPreview = logoPage.querySelector('img');
    async function refreshSavedLogo() {
      const id = await readLogo('current');
      const logo = id && await readLogo(id);
      setLogoZoom(false);
      if (!logo) {
        logoPreviewBox.hidden = true;
        logoPreview.hidden = true;
        logoPreview.removeAttribute('src');
        logoTooltip.textContent = '';
        insertLogo.disabled = true;
        return;
      }
      await logoSrc(logoPreview, logo);
      logoPreviewBox.hidden = false;
      logoPreview.hidden = false;
      logoTooltip.textContent = logo.name || '';
      insertLogo.disabled = false;
    }
    logoRemove.addEventListener('click', async () => {
      if (!window.confirm('Gespeichertes Logo wirklich löschen?')) return;
      logoRemove.disabled = true;
      logoUpload.disabled = true;
      try {
        // Preserve historical image blobs referenced by saved letters.
        await logoTransaction('readwrite', store => store.delete('current'));
        await refreshSavedLogo();
        logoStatus.textContent = 'Logo entfernt.';
        sizeSettings();
      } catch (error) {
        logoStatus.textContent = error.message || 'Das Logo konnte nicht gelöscht werden.';
      } finally {
        logoRemove.disabled = false;
        logoUpload.disabled = false;
      }
    });
    logoUpload.addEventListener('click', () => logoFile.click());
    logoFile.addEventListener('change', async () => {
      const file = logoFile.files[0];
      logoFile.value = '';
      if (!file) return;
      logoUpload.disabled = true;
      logoRemove.disabled = true;
      logoStatus.textContent = 'Logo wird gespeichert …';
      try {
        const logo = await prepareLogo(file);
        await logoTransaction('readwrite', store => {
          store.put(logo, logo.id);
          return store.put(logo.id, 'current');
        });
        await refreshSavedLogo();
        logoStatus.textContent = 'Logo in diesem Browser gespeichert.';
        sizeSettings();
      } catch (error) {
        logoStatus.textContent = error.message || 'Das Logo konnte nicht gespeichert werden.';
      } finally {
        logoUpload.disabled = false;
        logoRemove.disabled = false;
      }
    });
    const templates = document.createElement('section');
    templates.className = 'page';
    templates.id = 'vorlagen';
    const formatting = [
      ['bold', 'Fett', '<b>B</b>'], ['italic', 'Kursiv', '<i>I</i>'],
      ['underline', 'Unterstrichen', '<u>U</u>'],
      ...['Left', 'Center', 'Right', 'Full'].map((alignment, index) => [
        'justify' + alignment, ['Linksbündig', 'Zentriert', 'Rechtsbündig', 'Blocksatz'][index],
        '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4h16M2 12h16' +
        ['M2 8h10M2 16h10', 'M5 8h10M5 16h10', 'M8 8h10M8 16h10', 'M2 8h16M2 16h16'][index] + '"/></svg>'
      ]),
      ['insertUnorderedList', 'Aufzählung', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4h2M2 10h2M2 16h2M7 4h11M7 10h11M7 16h11"/></svg>']
    ];
    templates.innerHTML = `<article class="card">
      <div class="entry-heading letter-template-heading">
        <h3>Anschreiben</h3>
        <button type="button" class="contact-edit letter-preview-button" aria-label="A4-PDF-Vorschau öffnen" title="A4-PDF-Vorschau">
          <svg viewBox="0 0 24 24" aria-hidden="true">${previewIcon}</svg>
        </button>
      </div>
      <div id="settlementLetterLabel">Text des Anschreibens</div>
      <div class="letter-formatting" role="group" aria-label="Textformatierung">
        <select aria-label="Schriftart" data-format="fontName">
          <option value="" selected disabled>Schriftart</option>
          ${Object.keys(letterFonts).map(name => `<option>${name}</option>`).join('')}
        </select>
        <select aria-label="Schriftgröße" data-format="fontSize">
          <option value="" selected disabled>Schriftgröße</option>
          ${letterSizes.map((size, index) => `<option value="${index + 1}">${size} pt</option>`).join('')}
        </select>
        ${formatting.map(([command, label, icon]) =>
          `<button type="button" class="btn" data-format="${command}" aria-label="${label}" title="${label}">${icon}</button>`).join('')}
        <input type="color" aria-label="Textfarbe" title="Textfarbe" data-format="foreColor">
      </div>
      <div id="settlementLetterTemplate" lang="de" contenteditable="true" role="textbox"
        aria-multiline="true" aria-labelledby="settlementLetterLabel"></div>
      <p>Wähle ein Datenfeld aus, um es an der Cursorposition einzufügen.</p>
      <div class="actions letter-template-fields">
        <button type="button" class="btn insert-letter-logo" disabled>Logo einfügen</button>
      </div>
      <div class="foot-actions">
        <span role="status"></span>
        <button type="button" class="btn settlement-highlight">Vorlage speichern</button>
      </div>
      <section class="letter-live-preview" aria-label="Live-PDF-Vorschau"><h3>Live-Vorschau · A4</h3><p>Mit Beispieldaten. Zeilen- und Seitenumbrüche entsprechen dem erzeugten PDF.</p><p class="letter-live-status" role="status"></p><iframe title="Live-Vorschau des Anschreibens als PDF" hidden></iframe></section>
    </article>`;
    const editor = templates.querySelector('[contenteditable]');
    const status = templates.querySelector('[role="status"]');
    editor.append(...readRichLetter().childNodes);
    let lastRange, selectedLogo;
    const insertLogo = templates.querySelector('.insert-letter-logo');
    loadLetterLogos(editor).catch(error => { status.textContent = error.message; });
    function selectLogo(image) {
      selectedLogo?.classList.remove('letter-logo-selected');
      selectedLogo = image;
      selectedLogo?.classList.add('letter-logo-selected');
    }
    editor.addEventListener('click', event => selectLogo(event.target.closest('img[data-letter-logo]')));
    const removeLogo = document.createElement('button');
    removeLogo.type = 'button';
    removeLogo.className = 'letter-logo-remove';
    removeLogo.textContent = '×';
    removeLogo.setAttribute('aria-label', 'Logo aus Vorlage entfernen');
    removeLogo.hidden = true;
    editor.parentElement.style.position = 'relative';
    editor.after(removeLogo);
    let hoveredLogo;
    function showLogoRemove(image) {
      hoveredLogo = image;
      if (!image) { removeLogo.hidden = true; return; }
      const box = image.getBoundingClientRect(), host = editor.parentElement.getBoundingClientRect();
      const scale = host.width / editor.parentElement.offsetWidth || 1;
      removeLogo.style.left = (box.right - host.left) / scale - 28 + 'px';
      removeLogo.style.top = (box.top - host.top) / scale + 'px';
      removeLogo.hidden = false;
    }
    editor.addEventListener('pointerover', event => {
      const image = event.target.closest('img[data-letter-logo]');
      if (image) showLogoRemove(image);
    });
    editor.addEventListener('pointerout', event => {
      if (event.target === hoveredLogo && event.relatedTarget !== removeLogo) showLogoRemove(null);
    });
    removeLogo.addEventListener('pointerleave', event => {
      if (event.relatedTarget !== hoveredLogo) showLogoRemove(null);
    });
    removeLogo.addEventListener('click', () => {
      hoveredLogo?.remove(); selectLogo(null); showLogoRemove(null); lastRange = null;
      status.textContent = '';
    });
    const logoCommands = {justifyLeft:'left', justifyCenter:'center', justifyRight:'right'};
    insertLogo.addEventListener('pointerdown', event => {
      rememberSelection();
      event.preventDefault();
    });
    insertLogo.addEventListener('click', async () => {
      try {
        const logo = await readLogo(await readLogo('current'));
        if (!logo) throw Error('Speichere zuerst ein Logo unter Einstellungen → 4. Logo.');
        const image = document.createElement('img');
        image.className = 'letter-logo';
        image.alt = 'Logo';
        image.contentEditable = 'false';
        image.dataset.letterLogo = logo.id;
        image.dataset.align = 'right';
        await logoSrc(image, logo);
        image.id = 'letter-logo-' + crypto.randomUUID();
        formatLetter('insertHTML', image.outerHTML);
        const inserted = editor.querySelector('#' + image.id);
        inserted?.removeAttribute('id');
        selectLogo(inserted);
      } catch (error) {
        status.textContent = error.message || 'Das Logo konnte nicht eingefügt werden.';
      }
    });
    function selection() {
      return root.getSelection?.() || document.getSelection();
    }
    function rememberSelection() {
      const current = selection();
      if (current.rangeCount && editor.contains(current.getRangeAt(0).commonAncestorContainer)) {
        lastRange = current.getRangeAt(0).cloneRange();
      }
    }
    function formatLetter(command, value) {
      editor.focus();
      if (lastRange && editor.contains(lastRange.commonAncestorContainer)) {
        const current = selection();
        current.removeAllRanges();
        current.addRange(lastRange);
      }
      if (Object.hasOwn(logoCommands, command) && editor.contains(selectedLogo)) {
        selectedLogo.dataset.align = logoCommands[command];
      } else {
        document.execCommand(command, false, value);
      }
      rememberSelection();
      status.textContent = '';
    }
    for (const event of ['input', 'pointerup', 'keyup', 'focusout']) {
      editor.addEventListener(event, rememberSelection);
    }
    editor.addEventListener('paste', event => {
      event.preventDefault();
      rememberSelection();
      formatLetter('insertText', event.clipboardData.getData('text/plain'));
    });
    editor.addEventListener('drop', event => event.preventDefault());
    for (const control of templates.querySelectorAll('[data-format]')) {
      control.addEventListener('pointerdown', event => {
        rememberSelection();
        if (control.matches('button')) event.preventDefault();
      });
      control.addEventListener(control.matches('button') ? 'click' : 'change', () => {
        formatLetter(control.dataset.format, control.value);
        if (control.matches('select')) control.selectedIndex = 0;
      });
    }
    for (const [category, fields] of Object.entries(letterFieldGroups)) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', category);
      select.className = 'letter-field-select';
      select.append(new Option(category, ''));
      for (const field of fields) select.append(new Option(field === 'Datum' ? 'Aktuelles Datum (TT.MM.JJJJ)' : field, field));
      select.addEventListener('pointerdown', rememberSelection);
      select.addEventListener('change', () => {
        if (select.value) formatLetter('insertText', '{{' + select.value + '}}');
        select.selectedIndex = 0;
      });
      templates.querySelector('.letter-template-fields').append(select);
    }
    editor.addEventListener('input', () => {
      selectLogo(null);
      status.textContent = '';
    });
    editor.addEventListener('keydown', event => {
      if (!editor.contains(selectedLogo) || !['Backspace', 'Delete'].includes(event.key)) return;
      event.preventDefault();
      selectedLogo.remove();
      selectLogo(null);
    });
    function validatedLetter() {
      if (!editor.textContent.trim() && !editor.querySelector('img[data-letter-logo]')) {
        status.textContent = 'Gib einen Text für das Anschreiben ein.';
        editor.focus();
        return null;
      }
      const unknown = [...editor.textContent.matchAll(letterPlaceholder)]
        .find(([, field]) => !letterFieldNames.includes(field));
      if (unknown) {
        status.textContent = 'Unbekanntes Datenfeld: ' + unknown[1];
        editor.focus();
        return null;
      }
      return letterContent(editor.innerHTML);
    }
    templates.querySelector('.foot-actions button').addEventListener('click', () => {
      const letter = validatedLetter();
      if (!letter) return;
      try {
        localStorage.setItem(richLetterKey, letter.innerHTML);
        status.textContent = 'Vorlage in diesem Browser gespeichert.';
      } catch {
        status.textContent = 'Vorlage konnte nicht gespeichert werden.';
      }
    });
    const letterPreview = document.createElement('dialog');
    letterPreview.className = 'letter-preview-dialog';
    letterPreview.setAttribute('aria-labelledby', 'letterPreviewTitle');
    letterPreview.innerHTML = `<div class="entry-heading"><h2 id="letterPreviewTitle">Anschreiben · A4-PDF</h2>
      <button type="button" class="contact-edit">Schließen</button></div>`;
    const previewButton = templates.querySelector('.letter-preview-button');
    let previewFrame, previewUrl;
    letterPreview.querySelector('button').addEventListener('click', () => letterPreview.close());
    letterPreview.addEventListener('close', () => {
      previewFrame.remove();
      URL.revokeObjectURL(previewUrl);
      previewButton.focus();
    });
    previewButton.addEventListener('click', async () => {
      const letter = validatedLetter();
      if (!letter) return;
      const values = letterPreviewValues();
      previewButton.disabled = true;
      status.textContent = 'PDF-Vorschau wird erstellt …';
      try {
        const pdf = await renderLetterPreview(letter.innerHTML, values);
        status.textContent = '';
        if (!settings.open) return;
        previewUrl = URL.createObjectURL(pdf);
        previewFrame = document.createElement('iframe');
        previewFrame.title = 'Anschreiben als A4-PDF';
        previewFrame.src = previewUrl;
        letterPreview.append(previewFrame);
        letterPreview.showModal();
      } catch {
        status.textContent = 'PDF-Vorschau konnte nicht erstellt werden.';
      } finally {
        previewButton.disabled = false;
      }
    });
    function letterPreviewValues() {
      const values = {
        Datum: currentLetterDate(),
        Anrede:'Guten Tag Max Mustermann', Mieter:'Max Mustermann',
        Abrechnungszeitraum:'01.01.2025 bis 31.12.2025', Abrechnungsjahr:'2025',
        Wohnung:'Wohnung 1', Abrechnungsergebnis:'Ihr Guthaben beträgt 25,00 €.',
        Vermieter:'Erika Musterfrau'
      };
      for (const field of letterFieldNames) if (!Object.hasOwn(values,field)) values[field] = 'Muster ' + field;
      return values;
    }
    function renderLetterPreview(html, values = letterPreviewValues()) {
      return createSettlementPdf({letter:[
        ['div', letterContent(html, values).innerHTML, 'letter-body', 'formatted']
      ]});
    }
    const liveFrame = templates.querySelector('.letter-live-preview iframe');
    const liveStatus = templates.querySelector('.letter-live-status');
    let liveTimer, liveUrl, liveRevision = 0;
    function stopLivePreview() {
      clearTimeout(liveTimer);
      liveRevision++;
      liveFrame.hidden = true;
      liveFrame.removeAttribute('src');
      if (liveUrl) URL.revokeObjectURL(liveUrl);
      liveUrl = null;
    }
    function scheduleLivePreview() {
      if (!settings.open || !templates.classList.contains('settings-active')) return;
      clearTimeout(liveTimer);
      const revision = ++liveRevision;
      liveStatus.textContent = 'Vorschau wird aktualisiert …';
      liveTimer = setTimeout(async () => {
        try {
          const html = letterContent(editor.innerHTML).innerHTML;
          const pdf = await renderLetterPreview(html);
          if (revision !== liveRevision || !settings.open) return;
          const previous = liveUrl;
          liveUrl = URL.createObjectURL(pdf);
          liveFrame.src = liveUrl + '#toolbar=0&navpanes=0';
          liveFrame.hidden = false;
          if (previous) URL.revokeObjectURL(previous);
          liveStatus.textContent = '';
        } catch {
          if (revision === liveRevision) {
            liveFrame.hidden = true;
            liveStatus.textContent = 'Live-Vorschau konnte nicht erstellt werden.';
          }
        }
      }, 450);
    }
    new MutationObserver(scheduleLivePreview).observe(editor, {
      subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['style','data-align','data-letter-logo','align','color','face','size']
    });
    root.append(letterPreview);
    const exportPage = document.createElement('section');
    exportPage.className = 'page';
    exportPage.id = 'datenexport';
    exportPage.innerHTML = `<div class="card">
      <h3>Datenexport</h3>
      <div class="export-tiles">
        <article>
          <h4>Objekt- und Kundendaten</h4>
          <p>Gespeicherte Objekte, Einheiten, Kontakte und Mietverhältnisse als Excel-Datei.</p>
          <button type="button" class="btn" data-export="master">Objekt- und Kundendaten herunterladen</button>
        </article>
        <article>
          <h4>Mieterabrechnungsdaten</h4>
          <p>Gespeicherte Abrechnungen je Objekt, Einheit, Jahr und Mieter oder Vermieter als Excel-Datei.</p>
          <button type="button" class="btn" data-export="archive">Mieterabrechnungsdaten herunterladen</button>
        </article>
      </div>
      <p class="muted export-status" role="status"></p>
    </div>`;
    settingsPages.push(templates, logoPage, exportPage);
    const settingsBody=document.createElement('div');settingsBody.className='settings-body';
    for(const page of settingsPages)settingsBody.append(page);
    settings.append(settingsBody);
    root.append(settings);
    function selectSettings(id) {
      for (const page of settingsPages) page.classList.toggle('settings-active', page.id === id);
      for (const button of settingsButtons) {
        const active = button.dataset.settingsPage === id;
        button.classList.toggle('settings-selected', active);
        button.setAttribute('aria-pressed', String(active));
      }
      settingsNavigation.setActive(id);
      settingsBody.scrollTop = 0;
      if (id === 'vorlagen') scheduleLivePreview();
      else stopLivePreview();
    }
    settingsButtons.forEach(button => button.addEventListener('click', () => selectSettings(button.dataset.settingsPage)));
    settings.querySelector('.settings-close').addEventListener('click',()=>settings.close());
    function sizeSettings(){
     if(!settings.open)return;
     const active=settingsPages.find(page=>page.classList.contains('settings-active'));
     if(!active)return;
     const originalHeight=settings.style.height;
     settings.style.height='auto';
     settings.classList.add('settings-measuring');
     let tallest=0;
     for(const page of settingsPages){
      for(const other of settingsPages)other.classList.toggle('settings-active',other===page);
      tallest=Math.max(tallest,settingsBody.scrollHeight);
     }
     for(const page of settingsPages)page.classList.toggle('settings-active',page===active);
     settings.classList.remove('settings-measuring');
     const chrome=settings.getBoundingClientRect().height-settingsBody.getBoundingClientRect().height;
     settings.style.height=originalHeight;
     settings.style.height=Math.ceil(tallest+chrome)+'px';
    }
    gear.addEventListener('click',()=>{selectSettings('einstellungen');settings.showModal();sizeSettings();settingsBody.scrollTop=0;});
    window.addEventListener('resize',sizeSettings);
    const portrait = window.matchMedia('(max-width:700px) and (orientation:portrait)');
    const stepFooterActions = Array.from(
      root.querySelectorAll('#abrechnung .wizard-panel .step-heading :is([data-next], #showPreview)'),
      button => {
        const panel = button.closest('.wizard-panel');
        const originalPosition = document.createComment('step action position');
        button.before(originalPosition);
        const footer = document.createElement('div');
        footer.className = 'step-footer-actions';
        return { button, panel, originalPosition, footer };
      }
    );
    function positionStepActions() {
      for (const { button, panel, originalPosition, footer } of stepFooterActions) {
        const focused = root.activeElement === button;
        if (portrait.matches) {
          panel.append(footer);
          footer.append(button);
        } else {
          originalPosition.after(button);
          footer.remove();
        }
        if (focused) button.focus({ preventScroll: true });
      }
    }
    positionStepActions();
    portrait.addEventListener('change', () => {
      positionStepActions();
      root.querySelectorAll('.settlement-section-menu[open]').forEach(menu => { menu.open = false; });
    });
    refreshSavedLogo().then(sizeSettings).catch(() => {
      logoStatus.textContent = 'Das gespeicherte Logo konnte nicht geladen werden.';
    });
    settings.addEventListener('close',()=>{stopLivePreview();gear.focus();});
    exitActions.append(exit,gear);
    root.querySelector('.tabs').before(exitActions);
    root.addEventListener('pointerdown', event => {
      const path = event.composedPath();
      for (const menu of root.querySelectorAll('.settlement-section-menu[open]')) {
        if (!path.includes(menu)) menu.open = false;
      }
    });
    style.textContent += `
      #abrechnung > .page-head{display:flex;flex-direction:row;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:10px 16px}
      #abrechnung > .page-head > div:first-child{flex:1 1 210px;min-width:0}
      #abrechnung > .page-head .actions{display:flex;flex:0 1 416px;flex-wrap:nowrap;justify-content:flex-end;align-items:center;margin-inline-start:auto;min-width:0;max-width:100%;gap:8px}
      #abrechnung > .page-head .actions > .btn{flex:1 1 0;width:204px;min-width:0;max-width:204px;min-height:38px;white-space:nowrap;text-align:center}
      .settlement-draft-status{color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);text-align:right;margin:0 0 10px}
      #abrechnung > .page-head .actions{flex-basis:204px}
      .settlement-draft-status:empty{display:none}
      @container (max-width:520px){
        #abrechnung > .page-head .actions{width:100%;flex:0 1 100%;gap:4px}
        #abrechnung > .page-head .actions > .btn{width:auto;padding-inline:4px;font-size:clamp(10px,2.7cqi,13px)}
      }
      :is(#kontakte,#objekte) > .page-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:10px 16px}
      :is(#kontakte,#objekte) > .page-head > div:first-child{min-width:0}
      :is(#kontakte,#objekte) > .page-head > .actions{justify-self:end;justify-content:flex-end;flex-wrap:nowrap;margin:0}
      :is(#addContact,#addObject){white-space:nowrap;min-height:38px}
      @container (max-width:420px){
        :is(#kontakte,#objekte) > .page-head{column-gap:8px}
        :is(#addContact,#addObject){padding-inline:8px;font-size:clamp(11px,3.2cqi,14px)}
      }
      #einheiten > .page-head{flex-direction:row;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px 16px}
      #einheiten > .page-head > div:first-child{flex:1 1 180px;min-width:0}
      .object-header-actions{display:flex;flex:0 1 auto;justify-content:flex-end;align-items:center;margin-inline-start:auto;max-width:100%;gap:8px}
      .object-header-actions .object-switcher{margin:0;min-width:0;max-width:100%}
      .object-header-actions .object-switcher select{width:204px;max-width:100%;min-width:0}
      .object-header-actions .btn{white-space:nowrap;min-height:46px}
      @container (max-width:520px){
        .object-header-actions{flex-wrap:wrap}
      }
      .settlement-exit{padding:10px 20px 0;display:flex;align-items:center;justify-content:space-between}
      .settings-gear{padding:6px;color:var(--nic-green)}
      :is(.settings-dialog,.letter-preview-dialog){width:min(1100px,94vw);max-height:90dvh;box-sizing:border-box;border:1px solid var(--nic-border);border-radius:16px;background:#fff;color:inherit;padding:20px;overflow:hidden}
      :is(.settings-dialog,.letter-preview-dialog)[open]{display:flex;flex-direction:column}
      .settings-dialog > .entry-heading,.settings-dialog > .settings-tabs{flex:none}
      .settings-body{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable}
      .settings-dialog.settings-measuring .settings-body{flex:0 0 auto;overflow:visible}
      :is(.settings-dialog,.letter-preview-dialog)::backdrop{background:rgba(15,23,42,.35)}
      .settings-dialog .entry-heading h2{margin:0}
      .settings-close{font-size:1.5em}
      .settings-close:is(:focus,:focus-visible,:active){outline:none;box-shadow:none;border-color:transparent}
      .settings-close:focus-visible{color:var(--nic-green)}
      .letter-template-heading{margin-bottom:12px}
      .letter-template-heading h3{margin:0}
      .letter-preview-button{margin-inline-start:auto;display:grid;place-items:center;min-width:44px;min-height:44px}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,#closePreview):is(:focus,:active){outline:none!important;box-shadow:none!important}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,#closePreview):focus-visible{outline:none!important;text-decoration:underline;text-underline-offset:4px;color:var(--nic-green)}
      .letter-preview-dialog .entry-heading > button{margin-inline-start:auto;border:0!important;background:transparent!important;box-shadow:none!important;outline:0!important;font-weight:700}
      .letter-preview-dialog .entry-heading > button:is(:focus,:focus-visible,:active){outline:0!important;box-shadow:none!important;border:0!important;text-decoration:none;color:var(--nic-green)}
      .letter-preview-button svg,.letter-formatting svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6}
      .letter-template-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19em),1fr));gap:8px}
      .letter-template-fields :is(select,button){width:100%;height:44px;min-width:0;font:inherit}
      .letter-formatting{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-block:6px}
      .letter-formatting :is(button,select,input){width:auto;height:44px;min-height:44px;font:inherit}
      .letter-formatting button{display:grid;place-items:center;min-width:44px;padding:4px}
      .letter-formatting input[type="color"]{width:44px;padding:4px;cursor:pointer}
      #settlementLetterTemplate{width:100%;box-sizing:border-box;min-height:14em;padding:12px;border:1px solid var(--nic-border);border-radius:10px;font:inherit;hyphens:auto;overflow-wrap:anywhere}
      .letter-preview-dialog{height:88dvh}
      .letter-preview-dialog iframe{border:0;width:100%;flex:1;min-height:0;margin-top:12px}
      .letter-live-preview{margin-top:24px;min-width:0}
      .letter-live-preview iframe{display:block;width:100%;height:70dvh;border:0;background:#f5f5f5}
      .letter-live-preview iframe[hidden],.letter-live-status:empty{display:none}
      .letter-live-preview p{margin:6px 0}
      .settlement-letter div.letter-body{white-space:normal;hyphens:auto}
      ${letterLogoCss}
      .settings-logo-preview{position:relative;width:100px;height:100px;max-width:100%;margin:0 auto 10px 0;align-self:flex-start}
      .settings-logo-preview.is-expanded{width:413px;height:236px}
      .settings-logo-zoom{display:block;width:100%;height:100%;padding:0;border:0;background:transparent;cursor:zoom-in}
      .settings-logo-preview.is-expanded .settings-logo-zoom{cursor:zoom-out}
      .settings-logo-tooltip{
        display:none;position:absolute;inset-inline-start:0;bottom:0;z-index:3;
        box-sizing:border-box;width:max-content;max-width:min(28ch,70vw);padding:4px 8px;
        border-radius:4px;background:var(--nic-ink);color:white;
        font-size:var(--nic-hint-font-size,12px);overflow-wrap:anywhere;pointer-events:none;
      }
      @media (hover:hover){
        .settings-logo-zoom:hover + .settings-logo-tooltip:not(:empty){display:block}
      }
      .settings-logo-preview[hidden],.settings-logo-image[hidden]{display:none}
      .settings-logo-preview .settings-logo-image{display:block;width:100%;height:100%;margin:0;max-width:100%;object-fit:contain;object-position:left center}
      .settings-logo-remove{position:absolute;top:0;right:0;z-index:2;border:0;background:transparent;color:#b42318;font:inherit;font-size:24px;line-height:1;width:28px;height:28px;padding:0;cursor:pointer;text-shadow:0 0 3px white,0 0 5px white}
      .settings-logo-remove:hover,.settings-logo-remove:focus-visible{color:#801b13}
      .letter-logo-selected{outline:2px solid var(--nic-green);outline-offset:2px}
      .letter-logo-remove{position:absolute;z-index:2;width:28px;height:28px;border:1px solid var(--nic-border);border-radius:5px;background:white;color:#b42318;font-size:22px;line-height:1;cursor:pointer}
      .letter-logo-remove[hidden]{display:none}
      .settings-tabs{display:flex;flex-wrap:wrap;gap:16px;border-bottom:1px solid var(--nic-border);margin-top:12px}
      .export-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px}
      .export-tiles article{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;border:1px solid var(--nic-border);border-radius:var(--nic-radius,14px);background:var(--nic-settlement-surface)}
      .export-tiles :is(h4,p){margin:0}
      .export-tiles article p{flex:1}
      .export-tiles .btn{max-width:100%;white-space:normal;text-align:left;margin-top:auto;min-height:44px;box-sizing:border-box}
      .export-status:empty{display:none}
      .settings-selected{color:var(--nic-green);border-bottom:3px solid var(--nic-green)}
      .settings-dialog .page{display:none;padding:16px 0 0}
      .settings-dialog .page.settings-active{display:block}
      #schluessel .object-switcher{margin:0 0 12px}
      #keyObjectSelect{width:100%;font-weight:700}
      #schluessel .form-grid[hidden]{display:none!important}
      #schluessel .custom-position-input-row{display:flex;align-items:center;gap:6px;min-width:0;width:100%}
      #schluessel .custom-position-input-row select{flex:1 1 0;min-width:0;width:0}
      #schluessel .custom-position-remove,#schluessel .custom-position-spacer{flex:0 0 32px;width:32px;height:32px}
      #schluessel .custom-position-remove{display:inline-flex;align-items:center;justify-content:center;padding:0;line-height:1;font-size:20px}
      .settlement-exit-button,.add-rent-period{border:0;background:transparent;text-decoration:none;cursor:pointer;text-align:left}
      .settlement-exit-button{display:inline-flex;align-items:center;gap:8px;padding:6px 0;color:var(--nic-ink);font-size:max(16px,var(--nic-body-font-size,16px));font-weight:700}
      .settlement-exit-button span{font-size:1.25em;line-height:1}
      .settlement-exit-button:focus-visible{outline:2px solid currentColor;outline-offset:3px}
      #abrechnung .wizard-panel{height:auto;min-height:0}
      .billing-group{border:1px solid var(--nic-border);border-radius:12px;padding:0 12px;margin-bottom:10px;min-width:0}
      .billing-group summary{display:flex;align-items:center;gap:8px;width:100%;list-style:none;padding:10px 0;font-weight:700;cursor:pointer}
      .billing-group summary::-webkit-details-marker{display:none}
      .entry-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .entry-toggle{flex:none;font-size:1.4em;color:var(--nic-green);padding:4px 8px}
      #contactEntryBody[hidden],#objectEntryBody[hidden],#unitEntryBody[hidden],#objectOverview[hidden]{display:none!important}
      .object-entry-grid.entry-open{grid-template-columns:minmax(0,1fr)}
      .object-entry-grid.entry-open #objectDetailPanel{grid-column:1/-1}
      #kontakte .grid > article:last-child,#objectDetailPanel,#unitEntryCard{background:var(--nic-settlement-surface)}
      .entry-heading h3{margin:0}
      #kontakte > .grid, .object-entry-grid, #einheiten > .grid{align-items:start}
      #kontakte .grid > article:last-child, #objectDetailPanel, #unitEntryCard{align-self:start}
      #kontakte .grid > article:last-child > .entry-heading, #objectDetailPanel > .split, #unitEntryCard > .entry-heading{min-height:62px;align-items:center}
      #kontakte .grid > article:last-child > .entry-heading h3, #objectDetailPanel > .split h3, #unitEntryCard > .entry-heading h3{margin:0 0 14px;line-height:1.25}
      #kontakte .grid > article:last-child > .entry-heading .muted, #objectDetailPanel > .split .muted, #unitEntryCard > .entry-heading .muted{line-height:1.5}
      #kontakte .grid > article:last-child > .entry-heading > div, #objectDetailPanel > .split > div, #unitEntryCard > .entry-heading > div{min-width:0}

      #contactEntryBody,#unitEntryBody,#objectEntryBody{padding-top:14px}
      .billing-contact-select-line{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .billing-contact-select-line select{flex:1;min-width:160px}
      .billing-contact-select-line .contact-edit{white-space:nowrap;text-decoration:none;background:transparent;border:0;box-shadow:none}
      .allocation-mapping-group{min-width:0;grid-column:1/-1}
      .allocation-mapping-group > .form-grid{padding-top:8px;min-width:0}
      .allocation-mapping-group > summary{font-weight:400}
      .allocation-mapping-group > summary::after{font-weight:700}
      .allocation-mapping-group > summary:hover{box-shadow:none;background:transparent}
      .billing-group summary::after{content:'+';margin-inline-start:auto;flex:none;color:var(--nic-green)}
      .billing-group[open] summary::after{content:'−'}
      .billing-group > :not(summary){margin-bottom:12px}
      .billing-group .field{min-width:0}
      .table-import-panel{margin-top:16px;min-width:0}
      .table-import-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:14px 0}
      .table-import-filters .field{min-width:0}
      .table-import-rows{display:grid;gap:5px;margin:12px 0}
      .import-row-select{display:flex;align-items:center;gap:8px;overflow-wrap:anywhere}
      .import-row-select input{width:16px;height:16px;flex:none}
      .table-import-map{width:100%;table-layout:fixed}
      .table-import-map td,.table-import-map th{overflow-wrap:anywhere;vertical-align:top}
      .table-import-map select{width:100%;min-width:0}
      .import-mapped{color:var(--nic-green)}
      .table-import-panel .foot-actions{flex-wrap:wrap;gap:8px}
      @container(max-width:520px){.table-import-map,.table-import-map tbody,.table-import-map tr,.table-import-map td{display:block;width:100%}.table-import-map thead{display:none}.table-import-map tr{padding:8px 0;border-bottom:1px solid var(--nic-border)}}

      .archive-link{display:block;text-align:left;line-height:1.5;white-space:nowrap;flex:1 1 auto;min-width:max-content}
      .archive-sent{color:var(--nic-green)}
      .mobile-unit-overview{display:none}
      @media (max-width:700px) and (orientation:portrait){
        #einheiten .unit-overview-card{padding-inline:0;border:0;box-shadow:none}
        #einheiten .unit-overview-card > table{display:none}
        #einheiten .mobile-unit-overview{display:block;min-width:0}
        .mobile-unit-tools{display:flex;align-items:center;gap:8px;margin-block:4px 8px}
        .mobile-unit-tools .mini{margin-inline-end:auto}
        .mobile-unit-tools button,.mobile-unit-mark{color:var(--nic-green)}
        .mobile-unit-tools button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:36px}
        .mobile-unit-overview [hidden]{display:none!important}
        .mobile-unit-overview input,.mobile-unit-overview select{box-sizing:border-box;width:100%;min-width:0;min-height:var(--nic-field-height);font-size:max(16px,var(--nic-body-font-size,16px))}
        .mobile-unit-overview > input[type=search]:not([hidden]){margin-block-end:5px}
        .mobile-unit-filters{display:grid;gap:8px;margin-block:8px}
        .mobile-unit-entry{border-top:1px solid var(--nic-border);padding-block:6px}
        .mobile-unit-entry-head{display:flex;align-items:center;gap:6px}
        .mobile-unit-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;min-width:0;min-height:44px;padding-inline:0;line-height:1.4;hyphens:none}
        .mobile-unit-toggle span:first-child{min-width:0;overflow-wrap:anywhere}
        .mobile-unit-mark{font-size:1.3em;flex:none}
        .mobile-unit-entry-head .record-edit{flex:none}
        .mobile-unit-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:4px 0;padding:10px;background:var(--nic-settlement-surface);border-radius:8px}
        .mobile-unit-detail dt,.mobile-unit-detail dd{margin:0;min-width:0;overflow-wrap:anywhere}
        .mobile-unit-detail dd{text-align:right;font-weight:650}
      }
      .archive-filter-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .archive-filter-heading h3{margin:0;min-width:0}
      .archive-filter-toggle,.archive-filter-summary{display:none}
      @media (max-width:700px) and (orientation:portrait){
        #settlementArchive{border:0;box-shadow:none;padding-inline:0}
        .archive-filter-toggle{display:inline-flex;align-items:center;gap:3px;flex:none;color:var(--nic-green);min-height:44px;padding:4px}
        .archive-filter-toggle:is(:hover,:active),.archive-filter-chip:is(:hover,:active){box-shadow:none;filter:none;transform:none}
        .archive-filters-open .archive-filter-chevron{transform:rotate(180deg)}
        #settlementArchive .archive-filter-fields{display:none;grid-template-columns:minmax(0,1fr)}
        #settlementArchive.archive-filters-open .archive-filter-fields{display:grid}
        #settlementArchive .archive-filter-fields .field select{width:100%;min-width:0;max-width:100%;box-sizing:border-box;height:var(--nic-field-height);min-height:var(--nic-field-height);font-size:max(16px,var(--nic-body-font-size,16px))}
        .archive-filter-summary{display:flex;flex-wrap:wrap;gap:6px;margin-block:8px 14px}
        .archive-filters-open .archive-filter-summary{display:none}
        .archive-filter-chip{background:#f1f5f8;border-radius:6px;padding:6px 9px;max-width:100%;overflow-wrap:anywhere;font-weight:400}
      }
      #settlementArchiveContent > div:last-child{overflow-x:auto}
      .settlement-archive-row{display:flex;align-items:center;flex-wrap:nowrap;min-width:max-content;gap:12px;padding-block:12px}
      .settlement-archive-row .archive-delete{display:inline-flex!important;visibility:visible!important;align-items:center;justify-content:center;flex:0 0 32px;margin-inline-start:auto;color:var(--nic-red);background:transparent;border:0}
      .archive-actions{display:flex;flex:0 0 auto;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:6px;margin-inline-start:auto}
      .archive-actions .archive-icon-button{display:grid;place-items:center;min-width:36px;min-height:36px}
      .archive-actions .archive-icon-button:disabled{visibility:visible;opacity:.55}
      .archive-icon-button svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      .settlement-archive .a4-page{display:block;width:auto;min-height:0;margin-block:12px;box-shadow:none}
      .settlement-archive .settlement-letter{white-space:pre-line}
      .archive-block{white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0}
      .shell > .page{padding-inline:0;width:100%;max-width:none;box-sizing:border-box}
      .settlement-archive{margin-top:16px;width:100%;max-width:none;box-sizing:border-box}
      .shell > .page > .wizard-panel,.shell > .page > .grid,.shell > .page > .summary{width:100%;max-width:none;box-sizing:border-box}
      #settlementArchiveContent[hidden]{display:none!important}
      #settlementArchiveContent:not([hidden]){padding-top:12px}
      #tenantDetails .billing-group{margin-bottom:10px}
      .unit-features{margin-top:16px}
      .unit-features .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      .unit-feature-checks{display:flex;flex-direction:row;flex-wrap:wrap;gap:12px 18px;grid-column:1/-1}
      .unit-feature-checks label{display:flex;align-items:center;gap:6px;cursor:pointer}
      .unit-feature-checks input[type=checkbox]{width:16px;height:16px;margin:0;flex:none}
      #abrechnung .wizard-panel[data-panel="1"] .billing-unit-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      .billing-unit-grid .field{min-width:0}
      .billing-unit-area-row{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;min-width:0}
      @container(max-width:520px){.billing-unit-area-row{grid-template-columns:1fr}}
      @media(max-width:600px){.billing-unit-area-row{grid-template-columns:1fr}}
      .billing-object-grid{display:grid;gap:12px;min-width:0}
      .billing-object-row{display:grid;gap:12px;min-width:0}
      .billing-object-row-1{grid-template-columns:minmax(0,1fr)}
      .billing-object-row-2{grid-template-columns:repeat(2,minmax(0,1fr))}
      .billing-object-row-3{grid-template-columns:repeat(3,minmax(0,1fr))}
      .billing-object-row .field{min-width:0}
      .billing-object-row input,.billing-object-row select{width:100%;min-width:0}
      #objectDetailPanel .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      #objectDetailPanel .object-contact-first{grid-column:1}
      #objectDetailPanel .field{min-width:0}
      .contact-detail-group:first-of-type{margin-top:16px}
      .contact-detail-group summary:focus-visible{outline:2px solid var(--nic-green);outline-offset:2px}
      .billing-contact-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;margin:10px 0;overflow-wrap:anywhere}
      .billing-contact-fields dt{font-size:var(--nic-subtext-font-size,14px);color:var(--nic-muted)}
      .billing-contact-fields dd{margin:0}
      .billing-contact-group{margin-top:12px;min-width:0}
      .billing-contact-group > .section-title{margin:0 0 6px}
      .billing-contact-group > .billing-contact-fields{margin:0}
      .billing-contact-group:nth-child(2) .billing-contact-fields > div:first-child{grid-column:1/-1}
      #abrechnung .wizard-panel[data-panel="2"] .position-table-wrap{overflow:visible;max-height:none;container-type:inline-size}
      .position-table{min-width:0;table-layout:fixed;--position-euro-width:1.35em}
      .position-table th{white-space:nowrap;font-size:var(--nic-subtext-font-size,14px)}
      .position-table .group-row td{padding:0;background:#fff;border:0;box-shadow:inset 0 0 0 1px var(--nic-border);border-radius:12px;overflow:hidden}
      #abrechnung [data-panel="1"] .billing-group{background:#fff}
      #abrechnung [data-panel="1"] .billing-group[open]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="2"] .position-section-toggle[aria-expanded="true"]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="1"] .billing-group:not([open]) > summary,
      #abrechnung [data-panel="2"] .position-section-toggle[aria-expanded="false"]{background:#fff}
      #abrechnung [data-panel="2"] .position-table{border-spacing:0}
      #abrechnung [data-panel="2"] .position-table .group-row td{border-radius:12px}
      #abrechnung [data-panel="2"] .position-table .group-row:has([aria-expanded="true"]) td{background:var(--nic-settlement-surface);border-radius:12px 12px 0 0;box-shadow:none}
      #abrechnung [data-panel="2"] .position-table .group-row:has([aria-expanded="true"]) .position-section-toggle{border-radius:12px 12px 0 0}
      #abrechnung [data-panel="2"] .position-table :is(.review-position-row,.subtotal-row:not(.grand-total-row),.add-row){background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="2"] .position-table :is(.review-position-row,.subtotal-row:not(.grand-total-row),.add-row) td{background:transparent}
      #abrechnung [data-panel="2"] .position-table .add-row{border-radius:0 0 12px 12px}
      #abrechnung [data-panel="2"] .position-table .add-row td{border-radius:0 0 12px 12px;background:var(--nic-settlement-surface);padding-bottom:10px}
      #abrechnung [data-panel="2"] .position-table .group-row:not(:first-child) td{border-top:10px solid #fff}
      #abrechnung [data-panel="2"] .position-table .review-input,
      #abrechnung [data-panel="1"] .billing-group :is(input:not([type=checkbox],[type=radio]),select,textarea){background-color:#fff}
      #abrechnung #unitReviewTable:not(.position-table-stacked) .review-position-row td.position-action-cell{vertical-align:top}
      #abrechnung #unitReviewTable:not(.position-table-stacked) .review-position-row td:not(.position-action-cell){vertical-align:top}
      #abrechnung [data-panel="2"] .position-table-stacked tr:not(.group-row):not(.grand-total-row){margin-bottom:0}
      #abrechnung [data-panel="2"] .position-table-stacked .group-row:has([aria-expanded="true"]){margin-bottom:0}
      #abrechnung [data-panel="2"] .position-table-stacked .review-position-row{border-radius:0}
      #abrechnung [data-panel="2"] .position-table-stacked .add-row{margin-bottom:10px}

      .position-table .subtotal-row td:first-child{border-radius:12px 0 0 12px}
      .position-table .subtotal-row td:last-child{border-radius:0 12px 12px 0}
      .position-balance-panel{border-radius:12px;background:var(--nic-settlement-surface);padding:10px 12px;margin-block:10px}
      .position-balance-panel summary{border-radius:12px;cursor:pointer}
      .position-controls{position:relative;display:flex;align-items:center;gap:5px;min-width:0}
      .position-controls .review-position{flex:1;min-width:0;width:0}
      .position-suggestions{position:absolute;z-index:21;inset-block-start:calc(100% + 4px);inset-inline-start:0;width:max-content;min-width:min(100%,calc(100cqw - 24px));max-width:calc(100cqw - 24px);max-height:14rem;overflow:auto;box-sizing:border-box;padding:4px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow)}
      .position-suggestions[hidden]{display:none}
      .position-suggestions [role="option"]{padding:6px 10px;border-radius:4px;cursor:pointer;white-space:normal;overflow-wrap:anywhere}
      .position-suggestions [role="option"]:is(:hover,[aria-selected="true"]){background:var(--nic-settlement-surface)}
      .position-note{flex:0 0 auto}
      .position-note-toggle{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;background:transparent;box-shadow:none;color:var(--nic-green);font-size:20px;font-weight:700;line-height:1}
      .position-note:has(.review-note:not(:placeholder-shown)) .position-note-toggle,.position-note-toggle:hover{background:transparent;border:0;box-shadow:none}
      .position-note .review-note{position:absolute;z-index:20;top:calc(100% + 6px);left:0;width:23em;box-sizing:border-box;max-width:calc(100cqw - 24px);padding:10px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow);font:inherit}
      .position-note .review-note[hidden]{display:none!important}
      #unitReviewTable .review-confirmation-slot{height:32px;min-height:32px;box-sizing:border-box;padding-top:4px;min-width:0}
      #unitReviewTable .review-confirmation-slot .confirm-review-field{height:28px;min-height:0;max-width:100%;box-sizing:border-box;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
      #positionReviewStatus:empty{display:none}
      .position-table .review-position-row td.position-action-cell{vertical-align:middle}
      #unitReviewTable .review-position-row .remove-position{display:inline-flex;align-items:center;justify-content:center;vertical-align:top;width:32px;height:var(--nic-review-field-height);padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--nic-red);font-size:1.3em;line-height:1;cursor:pointer}
      #unitReviewTable .review-position-row .remove-position:is(:hover,:active){border:0;background:transparent;box-shadow:none;transform:none;filter:none}
      #unitReviewTable .review-position-row td.position-action-cell{vertical-align:middle}
      .position-money-field{position:relative;min-width:0}
      .position-money-field::after{content:'€';position:absolute;inset-inline-end:9px;top:calc(var(--nic-review-field-height) / 2);transform:translateY(-50%);color:var(--nic-muted);pointer-events:none;font-size:var(--nic-subtext-font-size,14px);font-variant-numeric:tabular-nums}
      .position-money-field .review-input{padding-inline-end:calc(8px + var(--position-euro-width));text-align:right}
      .position-table-stacked .subtotal-row{border-radius:12px;overflow:hidden;background:var(--nic-settlement-surface)}
      /* Match the 10px gap between the accordion groups in the details step. */
      .position-table{border-spacing:0 10px}
      .position-table-stacked .group-row{margin-bottom:10px}
      .position-section-toggle{border-radius:12px}
      #abrechnung button[data-add-position]{
        box-sizing:border-box;display:inline-flex;justify-content:flex-start;align-items:center;
        width:300px;max-width:100%;min-height:42px;white-space:normal;text-align:left;
        background:#f6c944;border-color:#e1b52b;color:#302600;
      }
      #abrechnung button[data-add-position]:hover{background:#edbd2f}
      #abrechnung .position-table .add-row td{padding-inline:0}
      #abrechnung #positionModeHint[hidden]{display:none!important}
      .position-section-toggle{display:grid;grid-template-columns:var(--position-column-tracks);align-items:center;justify-content:space-between;gap:0;width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;padding:10px 0;cursor:pointer;box-shadow:none}
      .position-section-toggle .section-summary-title{grid-column:1/3;min-width:0;overflow-wrap:anywhere;padding-inline:9px}
      .position-section-toggle .section-summary-total{grid-column:3}
      .position-section-toggle .section-summary-share{grid-column:6}
      .position-section-toggle :is(.section-summary-total,.section-summary-share){min-width:0;padding-inline:9px;color:var(--nic-ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
      .position-section-toggle .position-section-symbol{grid-column:7;padding-inline-end:10px}
      .position-section-toggle[aria-expanded="true"] .section-summary-title{grid-column:1/7}
      .position-section-toggle[aria-expanded="true"] :is(.section-summary-total,.section-summary-share){display:none}
      .position-table-stacked .position-section-toggle{grid-template-columns:minmax(0,1fr) auto;row-gap:6px}
      .position-table-stacked .position-section-toggle .section-summary-title,.position-table-stacked .position-section-toggle[aria-expanded="true"] .section-summary-title{grid-column:1;grid-row:1}
      .position-table-stacked .position-section-toggle .position-section-symbol{grid-column:2;grid-row:1}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share){grid-column:1/-1;font-size:.9em}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share):empty{display:none}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share):not(:empty)::before{content:attr(data-label) ': ';font-weight:400}
      .position-table :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){white-space:nowrap}
      .position-section-symbol{margin-inline-start:auto;flex:none;color:var(--nic-green)}
      .position-section-symbol::before{content:'+'}
      .position-section-toggle[aria-expanded="true"] .position-section-symbol::before{content:'−'}
      .position-section-toggle:focus-visible{outline:2px solid var(--nic-green);outline-offset:-2px}
      #positionTemplateBody.collapsed-umlagefaehig > :is([data-category="umlagefaehig"],[data-subtotal="umlagefaehig"],[data-position-section="umlagefaehig"]),
      #positionTemplateBody.collapsed-nicht_umlagefaehig > :is([data-category="nicht_umlagefaehig"],[data-subtotal="nicht_umlagefaehig"],[data-position-section="nicht_umlagefaehig"]),
      #positionTemplateBody.collapsed-ruecklage > :is([data-category="ruecklage"],[data-subtotal="ruecklage"],[data-position-section="ruecklage"]),
      #positionTemplateBody.collapsed-einnahmen > :is([data-category="einnahmen"],[data-subtotal="einnahmen"],[data-position-section="einnahmen"]){display:none!important}
      .position-table thead th{position:static;vertical-align:top}
      .position-table .review-input{max-width:100%}
      .position-table thead th,.position-table .review-position-row td{box-sizing:border-box;padding-inline:6px}
      .position-table .review-position-row td{vertical-align:middle}
      .position-table :is(.review-money,.review-base,.review-share,.review-result){
        display:block;width:100%;text-align:right;font-variant-numeric:tabular-nums;
      }
      .position-table :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){
        text-align:right;padding-inline:6px 15px;font-variant-numeric:tabular-nums;
      }
      .position-table-stacked,.position-table-stacked tbody{display:block}
      .position-table-stacked thead{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
      .position-table-stacked tr{display:block;margin-bottom:8px}
      .position-table-stacked td{display:block}
      .position-table-stacked td:empty{display:none}
      .position-table-stacked .review-position-row{
        display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--position-card-field-width)),1fr));
        gap:4px;border:1px solid var(--nic-border);border-radius:8px;padding:3px;
      }
      .position-table-stacked .review-position-row td{min-width:0;border:0}
      .position-table-stacked .review-position-row td:first-child{grid-column:1/-1}
      .position-table-stacked .review-position-row td:not(:empty)::before{content:attr(data-label);display:block;color:var(--nic-muted);overflow-wrap:anywhere}
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){
        display:flex;justify-content:space-between;gap:8px;text-align:right;
      }
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share):empty{display:none}
      .position-table-stacked :is(.subtotal-total,.grand-total)::before{content:'Gesamtbetrag: '}
      .position-table-stacked :is(.subtotal-share,.grand-share)::before{content:'Ihr Betrag: '}
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share)::before{
        min-width:0;text-align:left;white-space:normal;overflow-wrap:anywhere;
      }
      @media screen{
        .preview-overlay{position:static;z-index:auto;background:transparent;overflow:visible;padding:14px 0;scroll-margin-top:80px}
        .preview-toolbar{color:var(--nic-ink);flex-wrap:wrap;gap:8px}
        .preview-toolbar > div,.preview-modes{display:flex;gap:8px;flex-wrap:wrap}
        .a4-page{max-width:100%;overflow:visible;overflow-wrap:anywhere}
        .a4-table .num{white-space:normal}
      }
      /* Shared control dimensions, including native iOS Safari selects. */
      :host{--nic-field-height:max(46px,calc(1.5em + 22px));--nic-review-field-height:40px;--nic-next-width:19em}
      .field input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),.field select,.object-switcher select,
      #abrechnung .wizard-panel[data-panel="1"] .field input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),
      #abrechnung .wizard-panel[data-panel="1"] .field select{
        box-sizing:border-box;height:var(--nic-field-height);min-height:var(--nic-field-height);padding:10px 12px;
        font:inherit;line-height:1.5;min-width:0;
      }
      select.field,.field select,.object-switcher select,select.review-input{
        appearance:none;-webkit-appearance:none;
        background-color:#fff;
        background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23596674' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat:no-repeat;background-position:right 10px center;background-size:16px;
        padding-inline-end:32px;
      }
      #abrechnung .wizard-panel[data-panel="1"] .field select{padding-inline-end:32px}
      .review-input{box-sizing:border-box;height:var(--nic-review-field-height);min-height:var(--nic-review-field-height);line-height:1.5}
      select.review-input{padding-inline-end:30px}
      .wizard-panel .step-heading{flex-wrap:wrap}
      .step-heading-actions{justify-content:flex-end;flex-wrap:wrap;min-width:0;max-width:100%;margin-inline-start:auto}
      .step-heading-actions .back-step{border:0;background:transparent;box-shadow:none}
      :is(.step-heading-actions .back-step,.settlement-exit-button,.add-rent-period):is(:hover,:active){background:transparent;border-color:transparent;box-shadow:none;filter:none;transform:none;text-decoration:none}
      .btn.settlement-highlight{background:#f6c944;border-color:#e1b52b;color:#302600}
      .btn.settlement-highlight:enabled:hover{background:#edbd2f;filter:none}
      .import-assignment-dialog{width:min(760px,calc(100% - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid var(--nic-border);border-radius:12px;background:white;color:var(--nic-ink);padding:20px}
      .import-assignment-dialog::backdrop{background:rgba(15,23,42,.35)}
      .import-assignment-group{border-top:1px solid var(--nic-border);padding:16px 0;display:grid;gap:20px}
      .import-assignment-group [hidden]{display:none!important}
      .import-log-section{margin-block:20px}.import-log-section h3{margin:0}.import-log-section [hidden]{display:none!important}.import-log-detail{padding:8px 0 12px}.import-log-detail p{overflow-wrap:anywhere}.import-log-entry .contact-delete{margin-inline-start:auto}
      .import-object-heading{display:grid;gap:4px}.import-object-heading h4,.import-object-heading p{margin:0}.import-assignment-dialog .import-object-heading h4{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}
      .import-assignment-group label.field{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}.import-assignment-group label.field :is(input,select){font-weight:400}
      .import-progress-dialog{width:min(480px,calc(100% - 32px));border:1px solid var(--nic-border);border-radius:12px;background:white;color:var(--nic-ink);padding:20px}.import-progress-dialog::backdrop{background:rgba(15,23,42,.35)}.import-progress-dialog p{margin:0;font-size:var(--nic-body-font-size,16px);font-weight:700}.import-progress-dialog button{margin-top:16px}
      .import-assignment-dialog .foot-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
      .import-assignment-dialog [role=status]{color:var(--nic-red)}


      #abrechnung .wizard-step.completed{position:relative;background:#e7f4eb;border-color:#a9cfb4;color:var(--nic-ink)}
      .wizard-completion-mark{position:absolute;inset-block-start:4px;inset-inline-end:6px;font-style:normal;color:var(--nic-green)}
      .step-heading-actions .back-step:focus-visible{outline:2px solid var(--nic-green);outline-offset:2px}
      .wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{
        box-sizing:border-box;width:var(--nic-next-width);min-width:0;max-width:100%;flex:0 0 auto;
        min-height:44px;margin-inline-start:auto;align-self:flex-end;white-space:normal;
      }
      @container (max-width:900px){
        .step-heading-actions{width:100%}
        .wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{width:min(100%,var(--nic-next-width))}
      }
      @media(max-width:600px){
        .field input:not([type=checkbox]):not([type=radio]):not([type=file]),.field select,.object-switcher select,.review-input,
        #abrechnung .wizard-panel[data-panel="1"] .field input:not([type=checkbox]):not([type=radio]):not([type=file]),
        #abrechnung .wizard-panel[data-panel="1"] .field select{font-size:16px}
      }
      .settlement-section-menu{display:none;position:relative;font-size:max(16px,var(--nic-body-font-size,16px))}
      .settings-menu{margin:12px 0 0;flex:none;z-index:10}
      #wegUploadButton,#startManual{min-height:var(--nic-field-height);display:inline-flex;align-items:center;justify-content:center}
      .intake-button-label{display:grid;grid-template-columns:1.2em minmax(0,1fr);gap:8px;align-items:center;width:16ch;max-width:100%;text-align:left;white-space:nowrap}
      .intake-button-label > span:first-child{text-align:center}
      .settlement-section-menu > summary{
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        min-height:46px;box-sizing:border-box;padding:8px 10px;
        border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);background:var(--nic-settlement-surface);
        cursor:pointer;list-style:none;font-weight:700;hyphens:none;overflow-wrap:anywhere;
      }
      .settlement-section-menu > summary::-webkit-details-marker{display:none}
      .settlement-section-menu > summary::after{
        content:'';flex:none;width:7px;height:7px;margin-inline:2px;
        border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg);
      }
      .settlement-section-menu[open] > summary::after{transform:translateY(2px) rotate(225deg)}
      .settlement-section-menu > ul{
        position:absolute;inset:calc(100% + 4px) 0 auto;z-index:5;box-sizing:border-box;
        margin:0;padding:4px 0;list-style:none;border:1px solid var(--nic-border);
        border-radius:var(--nic-radius,12px);background:#fff;box-shadow:0 6px 16px rgba(15,23,42,.16);
        max-height:50dvh;overflow:auto;
      }
      .settlement-section-menu li > button{
        display:block;box-sizing:border-box;width:100%;min-height:44px;padding:8px 10px;
        font:inherit;line-height:1.35;hyphens:none;
      }
      .settlement-section-menu button:is([aria-current="true"],:hover,:focus-visible){
        color:var(--nic-green);background:var(--nic-settlement-surface);
      }
      .settlement-section-menu button:focus-visible{outline-offset:-2px}
      @media (max-width:700px) and (orientation:portrait){
        .shell > .tabs{display:none}
        .settlement-section-menu{display:block}
        .settlement-page-menu{margin:12px 0}
        #abrechnung .wizard-steps{grid-template-columns:minmax(0,1fr)}
        #abrechnung .wizard-step{width:100%;min-width:0;padding-inline-end:24px}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions){width:100%}
        #abrechnung .step-heading-actions .back-step{text-align:start;padding-inline-start:0}
        #abrechnung .step-footer-actions{margin-block-start:16px}
        #abrechnung .step-footer-actions > .btn{
          box-sizing:border-box;width:100%;min-height:var(--nic-field-height);height:auto;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        #abrechnung [data-panel="0"] .actions{flex-wrap:wrap}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions) > .btn,
        #abrechnung [data-panel="0"] #heaterUpload{
          box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:0 0 auto;
          margin-inline:0;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        .settings-dialog{width:min(1100px,98vw);max-width:98vw;padding-inline:clamp(8px,2.5vw,12px)}
        .settings-dialog .settings-body{padding-inline:4px;box-sizing:border-box}
        .settings-dialog #schluessel .field{min-width:0}
        .settings-dialog #schluessel .field :is(input,select){min-width:0;max-width:100%;width:100%;box-sizing:border-box}
        .settings-dialog > .settings-tabs{display:none}
        .settings-body{scrollbar-gutter:auto}
        .settings-dialog #schluessel select{font-size:max(16px,var(--nic-body-font-size,16px))}
        #schluessel > .card{border:0;box-shadow:none;padding:0}
        #schluessel .allocation-mapping-group{padding-inline:8px}
        #schluessel .allocation-mapping-group > summary{gap:4px;hyphens:none}
      }
      .input-with-unit{position:relative;width:100%;min-width:0}
      .input-with-unit::after{content:attr(data-unit);position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%);color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);line-height:1;pointer-events:none}
      .field .input-with-unit input,#abrechnung .wizard-panel[data-panel="1"] .field .input-with-unit input{padding-inline-end:48px}
      .input-with-unit input[type=number]{appearance:textfield;-moz-appearance:textfield}
      .input-with-unit input[type=number]::-webkit-inner-spin-button,.input-with-unit input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
      /* One shared size for all top-level menu header action buttons. */
      :host{--nic-header-action-width:204px;--nic-header-action-height:46px;--nic-header-action-font:var(--nic-subtext-font-size,14px)}
      #kontakte > .page-head > .actions > .btn,
      #objekte > .page-head > .actions > .btn,
      #einheiten > .page-head > .actions > .btn,
      #abrechnung > .page-head > .actions > .btn{
        box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;
        flex:0 0 var(--nic-header-action-width);width:var(--nic-header-action-width);min-width:0;max-width:var(--nic-header-action-width);
        height:var(--nic-header-action-height);min-height:var(--nic-header-action-height);
        padding:8px 6px;font-size:var(--nic-header-action-font);white-space:nowrap;text-align:center;
      }
      #abrechnung > .page-head > .actions{flex-basis:calc(2 * var(--nic-header-action-width) + 8px)}
      @container (max-width:520px){
        :host{--nic-header-action-width:min(204px,calc((100cqi - 76px)/2));--nic-header-action-font:clamp(10px,2.7cqi,14px)}
        #abrechnung > .page-head > .actions{flex-basis:100%;gap:4px}
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn{padding-inline:3px}
      }
      @media (max-width:700px) and (orientation:portrait){
        #einheiten > .page-head > div:first-child{flex-basis:100%}
        #einheiten > .page-head > .object-header-actions{
          width:100%;flex:0 0 100%;flex-direction:column;align-items:stretch;margin-inline:0;
        }
        .object-header-actions .object-switcher{width:100%}
        .object-header-actions #unitObjectSelect{display:none}
        .unit-object-menu{width:100%;min-width:0}
        .unit-object-menu > summary{font-weight:400}
        #einheiten > .page-head > .actions > .btn{
          width:100%;max-width:100%;flex:none;padding-inline:10px;
          font-size:var(--nic-subtext-font-size,14px);white-space:normal;
        }
      }
      .step-heading h3[tabindex="-1"]:focus{outline:none}
      .distribution-inner{border:0;border-radius:0;background:transparent;padding:0;width:100%;min-width:0;box-sizing:border-box}
      #timeDistribution{container-type:inline-size;width:100%;min-width:0}
      .distribution-summary{width:100%;table-layout:fixed}
      .distribution-summary th,.distribution-summary td{box-sizing:border-box;overflow-wrap:anywhere;vertical-align:middle;text-align:left}
      .distribution-summary th{width:25%}
      .distribution-summary th:nth-child(3){width:34%}
      .distribution-summary th:nth-child(2){width:21%}
      .distribution-summary th:last-child{width:30%}
      .distribution-summary th:nth-child(3){width:29%}
      .distribution-summary th:first-child{width:20%}
      .distribution-balance-money{display:inline-block;min-width:var(--balance-money-width,0ch);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .distribution-balance-label{white-space:normal;overflow-wrap:normal}
      @container (max-width:760px){.distribution-balance-label{display:block}.distribution-summary th:last-child{width:26%}.distribution-summary th:nth-child(3){width:30%}.distribution-summary th:first-child{width:23%}}
      .distribution-payment-editor{display:flex;align-items:center;flex-wrap:wrap;gap:5px}
      .distribution-payment-editor.field input{flex:0 0 auto;width:calc(var(--payment-width,10ch) + 24px);max-width:100%;text-align:right;font-variant-numeric:tabular-nums}
      .distribution-amount-field{display:contents}
      @media (max-width:700px) and (orientation:portrait){
        #timeDistribution .distribution-amount-field{display:block;position:relative;min-width:0}
        #timeDistribution .distribution-amount-field::after{content:'€';position:absolute;inset-inline-end:10px;top:50%;transform:translateY(-50%);color:var(--nic-muted);pointer-events:none}
      }
      .distribution-payment-editor input.payment-pending{border-color:var(--nic-red)}
      .distribution-payment-editor .btn{padding:4px 7px;min-width:0;max-width:100%;min-height:0;font-size:.8em;white-space:normal;overflow-wrap:anywhere}
      .distribution-payment-message:not(:has(span:not(:empty))){display:none}
      .distribution-summary tr:has(+ .distribution-payment-message span:not(:empty)) td{border-bottom:0;padding-block:8px}
      .distribution-summary .distribution-payment-message td{padding-block:0 8px}
      .distribution-payment-message span:not(:empty){display:block}
      .distribution-summary .current-tenant-status{display:inline;color:var(--nic-green);font-weight:400;white-space:nowrap}
      @container (min-width:760px){
        .distribution-summary td:first-child{overflow-wrap:normal}
      }
      .distribution-summary + fieldset{margin-block-start:16px}
      @container (max-width:520px){
        .distribution-summary th,.distribution-summary td{padding-inline:3px}
      }
      .wizard-intro{margin:0 0 16px;font-family:var(--nic-body-font-family,var(--nic-font));font-size:var(--nic-body-font-size,16px);line-height:1.5;hyphens:auto}
      #abrechnung .wizard-panel .step-heading{margin-block-end:calc(12px + 1.5 * var(--nic-body-font-size,16px))}
      #abrechnung .wizard-panel .wizard-intro{padding-block-end:3em}
      #abrechnung .wizard-panel #billingMasterStatus:empty,#abrechnung .wizard-panel #positionModeHint[hidden]{display:none}
      /* Shared settlement message layout; preserve semantic colors. */
      #abrechnung #billingMasterStatus.billing-master-error, .callout {
       box-sizing:border-box; width:fit-content; max-width:100%; margin-inline:auto;
       border-radius:var(--nic-brand-radius,9px); font-weight:700; text-align:center;
       overflow-wrap:anywhere; padding-inline:16px;
      }
      #abrechnung #billingMasterStatus.billing-master-error {
       padding:8px 12px;margin:0 auto 10px;border-inline-start:3px solid var(--nic-red);
       background:var(--nic-red-bg);color:var(--nic-ink);
      }

      #abrechnung :is(.billing-group > summary,.position-section-toggle){font-family:var(--nic-body-font-family,var(--nic-font));font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.5;color:var(--nic-ink)}
      #abrechnung .position-table .group-row td{font-weight:700;color:var(--nic-ink)}
      #abrechnung .position-table thead th{text-align:left}
      #uploadSelection{margin:0 0 16px;font-size:var(--nic-body-font-size,16px);line-height:1.5}
      #uploadSelection:empty{display:none}
      #tenantDetails{margin-block-start:16px}
      #tenantDetails .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      #tenantDetails .field,#tenantDetails .field input{min-width:0}
      #tenantDetails .field > span{display:block;font-size:var(--nic-subtext-font-size,14px);color:#596674;margin-bottom:5px}
      .tenant-rent-period{position:relative;border:0;border-radius:0;margin:0 0 12px;padding:0;min-width:0;width:100%;box-sizing:border-box}
      .tenant-rent-period legend{font-weight:650;padding:0 36px 8px 0;max-width:100%;box-sizing:border-box}
      .tenant-rent-period+.tenant-rent-period{margin-top:16px}
      .rent-period-delete{position:absolute;top:-24px;right:0;background:transparent}
      .add-rent-period{justify-self:start;padding:6px 0;color:var(--nic-green);font-size:var(--nic-subtext-font-size,14px);font-weight:650}
      @media(max-width:600px){
        .settlement-exit{padding-inline:10px}
      }
      @media (max-width:700px) and (orientation:portrait){
        :host{--nic-field-height:max(46px,calc(1.5 * var(--nic-body-font-size,16px) + 22px));--nic-review-field-height:var(--nic-field-height)}
        :is(.form-grid,.billing-object-row,.billing-unit-area-row,#objectDetailPanel .form-grid,#tenantDetails .form-grid,
          .position-table-stacked .review-position-row){grid-template-columns:minmax(0,1fr)}
        .form-grid > .field{min-width:0;grid-column:1/-1}
        :is(.field,.object-switcher,.letter-formatting,.table-import-panel) :is(input:not([type=hidden],[type=file],[type=checkbox],[type=radio],[type=color]),select),
        #abrechnung .wizard-panel[data-panel="1"] .field :is(input:not([type=hidden],[type=file],[type=checkbox],[type=radio]),select),
        .position-table .review-input{
          box-sizing:border-box;width:100%;min-width:0;max-width:100%;
          height:var(--nic-field-height);min-height:var(--nic-field-height);
          font-size:max(16px,var(--nic-body-font-size,16px));
        }
        .field input[type=date]{-webkit-appearance:none;appearance:none}
        .field input[type=date]::-webkit-date-and-time-value{text-align:left;min-height:1.5em}
        .settlement-section-menu > summary{min-height:var(--nic-field-height)}
        .billing-contact-select-line{display:grid;grid-template-columns:minmax(0,1fr)}
        #timeDistribution .distribution-summary{display:block;width:100%;border-spacing:0}
        #timeDistribution .distribution-summary thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
        #timeDistribution .distribution-summary tbody{display:block;width:100%}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message){display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px 0;border-top:1px solid var(--nic-border)}
        #timeDistribution .distribution-summary td{display:block;width:100%;min-width:0;padding:0;border:0;overflow-wrap:normal;hyphens:none}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:first-child{font-weight:700}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(2){font-size:var(--nic-subtext-font-size,14px);color:var(--nic-muted);white-space:normal;overflow-wrap:normal}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(3)::before{content:'Geleistete Vorauszahlung';display:block;margin:4px 0 6px}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(4){display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;font-weight:650;margin-top:4px}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(4)::before{content:'Saldo';margin-inline-end:auto;font-weight:700}
        #timeDistribution .distribution-balance-money{min-width:0}
        #timeDistribution .distribution-balance-label{display:inline}
        #timeDistribution .distribution-payment-editor{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}
        #timeDistribution .distribution-payment-editor.field input{width:100%;min-width:0;max-width:100%;height:var(--nic-field-height);min-height:var(--nic-field-height);padding-inline-end:30px}
        #timeDistribution .distribution-payment-editor .btn{width:auto;min-height:var(--nic-field-height);height:var(--nic-field-height);padding-inline:10px;font-size:var(--nic-subtext-font-size,14px);white-space:nowrap}
        #timeDistribution .distribution-payment-editor .input-with-unit{min-width:0}
        #timeDistribution .distribution-payment-message:has(span:not(:empty)){display:block;padding:0 0 12px}
        #timeDistribution .distribution-payment-message td:empty{display:none}
        #timeDistribution .distribution-summary tr:has(+ .distribution-payment-message span:not(:empty)) td{padding-block:0}
        #timeDistribution .distribution-summary tbody{border-bottom:1px solid var(--nic-border)}
        #timeDistribution .distribution-balance-money[data-balance-kind="Guthaben"],#timeDistribution .distribution-balance-label[data-balance-kind="Guthaben"]{color:var(--nic-green)}
        #timeDistribution .distribution-balance-money[data-balance-kind="Nachzahlung"],#timeDistribution .distribution-balance-label[data-balance-kind="Nachzahlung"]{color:var(--nic-red)}
        :is(#kontakte,#objekte) > .page-head{grid-template-columns:minmax(0,1fr)}
        :is(#kontakte,#objekte) > .page-head > .actions{width:100%;justify-self:stretch}
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn,
        #abrechnung .wizard-panel[data-panel="0"] .actions > .btn,
        #abrechnung .step-footer-actions > .btn,
        :is(.foot-actions,.distribution-payment-editor,.export-tiles) .btn,
        .billing-contact-select-line .contact-edit,.add-rent-period,
        #abrechnung button[data-add-position]{
          box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:none;
          min-height:var(--nic-field-height);height:auto;white-space:normal;
        }
      }
    `;

    if (!document.getElementById('settlement-print-style')) {
      const printStyle = document.createElement('style');
      printStyle.id = 'settlement-print-style';
      printStyle.textContent = `
        @media screen {
          body:has(#nicContentView > [data-settlement]) :is(footer,.footer,.app > .footer-note):not(:has([data-settlement])) {display:none!important}
          #nicContentView:has(> [data-settlement]) {
            background: #fff;
            min-height: max(520px, calc(100dvh - var(--settlement-top, 360px)));
          }
        }
      `;
      document.head.append(printStyle);
    }
    let startManual, createSettlementPdf;
    try {
      ({startManual, createSettlementPdf} = initialize(root));
    } catch (error) {
      console.error('Nebenkostenabrechnung konnte nicht initialisiert werden', error);
      const landing = new URL(location.href);
      landing.searchParams.delete('modus');
      history.replaceState(history.state, '', landing.href);
      prepareLanding(host);
      const notice = document.createElement('p');
      notice.setAttribute('role','alert');
      notice.textContent = 'Die Nebenkostenabrechnung konnte nicht geöffnet werden. Bitte versuche es erneut.';
      host.append(notice);
      return;
    }
    savedWorkspace = workspace;
    placeWorkspace(host, workspace);
    const resizeWorkspace=()=>{if(workspace.isConnected){const top=Math.max(0,host.getBoundingClientRect().top+window.scrollY);host.style.setProperty('--settlement-top',top+'px');const shell=root.querySelector('.shell');if(shell){const shellTop=Math.max(0,shell.getBoundingClientRect().top+window.scrollY);shell.style.minHeight=Math.max(0,window.innerHeight-shellTop)+'px';}}};
    resizeWorkspace();requestAnimationFrame(resizeWorkspace);window.addEventListener('resize',resizeWorkspace);
    window.NICInitialLayout?.ready?.then(resizeWorkspace);
    const layoutObserver=new ResizeObserver(resizeWorkspace);const hero=document.querySelector('.app>.hero');if(hero)layoutObserver.observe(hero);
    if (mode === 'manuell') {
      const layoutReady = window.NICInitialLayout?.ready;
      startManual(!layoutReady);
      // The shared shell is hidden until its settings and layout have been applied.
      layoutReady?.then(() => {
        if (workspace.isConnected && document.activeElement === document.body) startManual();
      });
    }
  }
  function boot() {
    mount();
    window.addEventListener('nic-route-changed', mount);
    window.addEventListener('popstate',()=>{if(savedWorkspace?.isConnected&&!new URLSearchParams(location.search).has('modus'))location.reload();else mount();});
    new MutationObserver(mount).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once: true});
  else boot();
})();

,'i'))?.[1]||'';
       const part=after.match(new RegExp('^\\s*('+amount+'|\\d+)\\s*='))?.[1]||'';
       rows.push({block,account,name,key:key[1].replace(/\bm[?2](?=\s|$)/gi,'m²'),values,share:right.length===1?right[0]:null,blank,base,part});
      }
      return {rows,refs};
     }
     const first=scan(primary),second=scan(secondary);
     if(first.rows.length<5||second.rows.length<5)return '';
     const refs=second.refs;
     if(!refs.all||[...new Set(first.rows.map(r=>r.block))].some(block=>!refs[block]))return '';
     const chosen=[],used=new Set();
     for(const a of first.rows){
      const available=second.rows.filter(b=>b.block===a.block&&!used.has(b));
      const exact=available.filter(b=>normalizedLabel(a.name)===normalizedLabel(b.name));
      const account=a.account?available.filter(b=>b.account===a.account):[];
      const b=exact.length===1?exact[0]:account.length===1&&first.rows.filter(r=>r.block===a.block&&r.account===a.account).length===1?account[0]:null;
      if(!b)return '';used.add(b);
      const total=b.values.length===1&&a.values.includes(b.values[0])?b.values[0]:b.values.length===0&&a.values.length===1?a.values[0]:null;
      if(total===null)return '';
      const share=b.share!==null?b.share:b.blank?'':null;
      if(share===null)return '';
      const base=b.base||a.base;
      let part=b.part;
      if(!part&&share!==''&&a.part&&base&&parseGermanNumber(base)>0&&Math.abs(parseGermanNumber(total)*parseGermanNumber(a.part)/parseGermanNumber(base)-parseGermanNumber(share))<=0.015)part=a.part;
      if(share==='')part='';
      chosen.push({...a,total,share,base,part});
     }
     const lines=['Einzelabrechnung','Verteilerschlüssel Ihr Betrag'];
     // Preserve source identity and dates, but not the corrupted financial rows.
     const prefix=primary.split(/\r?\n/).slice(0,25).filter(l=>/^(?:Objekt|Vertrag|Einheit|Wohnungsnummer|Name|Ihr Abrechnungszeitraum|Abrechnungsperiode)\s*:/i.test(l));
     lines.push(...prefix);
     for(const block of [...new Set(chosen.map(r=>r.block))]){
      lines.push(labels[block]);
      for(const row of chosen.filter(r=>r.block===block))lines.push([row.name,row.key,row.total+' €',':',row.base,row.base&&/Wohneinheiten/i.test(row.key)?'St.':row.base?'m²':'','x',row.part,'=',row.share?row.share+' €':'€'].filter(Boolean).join(' '));
      lines.push(refs[block].line);
     }
     lines.push(refs.all.line);
     const candidate=lines.join('\n'),quality=assessOcrText(candidate);
     // A reconstruction is a proposal unless EVERY section and grand total reconciles.
     if(quality.rows!==chosen.length||quality.checked<Object.keys(refs).length||quality.issues.some(i=>i.startsWith('Summenabweichung')))return '';
     return candidate;
    }
    const paddleEnginePromises=new Map();
    function ocrDeadline(promise,ms,label){let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' – Zeitlimit erreicht')),ms);})]).finally(()=>clearTimeout(timer));}
    function loadPaddleEngine(variant){
     if(!['small','tiny'].includes(variant))throw new Error('Unbekanntes OCR-Modell');
     if(!paddleEnginePromises.has(variant))paddleEnginePromises.set(variant,import('https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm').then(({PaddleOCR})=>PaddleOCR.create({
      textDetectionModelName:'PP-OCRv6_'+variant+'_det',textRecognitionModelName:'PP-OCRv6_'+variant+'_rec',
      ortOptions:{backend:'wasm',numThreads:1,wasmPaths:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/'}
     })).catch(error=>{paddleEnginePromises.delete(variant);throw error;}));
     return paddleEnginePromises.get(variant);
    }
    // Correct the skew of photographed tables before assigning cells to rows.
    function ocrSpatialBoxes(items){
     const boxes=items.filter(i=>typeof i.text==='string'&&Array.isArray(i.poly)&&i.poly.length>=4).map(i=>{
      const points=i.poly.map(p=>[Number(p[0]),Number(p[1])]);
      const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),x=Math.min(...xs),right=Math.max(...xs);
      const edges=points.map((p,j)=>{const q=points[(j+1)%points.length],dx=q[0]-p[0],dy=q[1]-p[1];return {dx,dy};}).filter(v=>Math.abs(v.dx)>3*Math.abs(v.dy)&&Math.abs(v.dx)>8).sort((a,b)=>Math.abs(b.dx)-Math.abs(a.dx));
      const slopes=edges.slice(0,2).map(v=>v.dy/v.dx);
      const slope=slopes.length?slopes.reduce((a,b)=>a+b,0)/slopes.length:0;
      const cy=ys.reduce((a,b)=>a+b,0)/ys.length,cx=xs.reduce((a,b)=>a+b,0)/xs.length;
      const corrected=points.map(p=>p[1]-slope*(p[0]-cx));
      return {text:i.text.trim(),x,right,cx,y:cy,h:Math.max(...corrected)-Math.min(...corrected),slope,score:Number(i.score)};
     }).filter(b=>b.text&&Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.h>0);
     const slopes=boxes.filter(b=>b.right-b.x>4*b.h&&Math.abs(b.slope)<0.25).map(b=>b.slope).sort((a,b)=>a-b);
     const slope=slopes.length?slopes[Math.floor(slopes.length/2)]:0;
     return boxes.map(b=>({...b,y:b.y-slope*b.cx})).sort((a,b)=>a.y-b.y);
    }
    function groupOcrLines(boxes){
     const lines=[];
     for(const box of boxes){let best=null,dist=Infinity;
      for(const line of lines){const d=Math.abs(line.y-box.y);if(d<=Math.min(line.h,box.h)*0.65&&d<dist){best=line;dist=d;}}
      if(best)best.boxes.push(box);else lines.push({y:box.y,h:box.h,boxes:[box]});
     }
     return lines.map(line=>({y:line.y,text:line.boxes.sort((a,b)=>a.x-b.x).map(box=>box.text).join(' ')}));
    }
    function paddleAccountLines(items){
     const boxes=ocrSpatialBoxes(items);
     const accounts=boxes.filter(b=>/^\d{5}(?:\s|$)/.test(b.text));
     if(accounts.length<5)return '';
     const heights=accounts.map(b=>b.h).sort((a,b)=>a-b),h=heights[Math.floor(heights.length/2)];
     const gaps=accounts.slice(1).map((b,i)=>b.y-accounts[i].y).filter(g=>g>h*0.5).sort((a,b)=>a-b);
     const tolerance=Math.min(h*0.9,gaps.length?gaps[Math.floor(gaps.length/2)]*0.43:h*0.9);
     const boundaries=boxes.filter(b=>/^(?:\d[.\s]*)?(?:nicht umlagefähige kosten|umlagefähige kosten|zuführung zur erhaltungsrücklage|kosten (?:nicht )?umlagefähig|zwischensumme|beiträge zur rücklage|abrechnungssumme|verrechnet mit|abrechnungsspitze|nachrichtlich|ihr hausgeldsaldo|abrechnungssaldo)/i.test(b.text)&&!/^\d{5}/.test(b.text));
     const anchors=[...accounts,...boundaries].sort((a,b)=>a.y-b.y),groups=anchors.map(a=>({a,boxes:[a]})),used=new Set(anchors);
     for(const box of boxes){
      if(used.has(box))continue;
      let best=null,dist=Infinity;
      for(const g of groups){const dy=Math.abs(box.y-g.a.y);if(dy<=tolerance&&dy<dist){best=g;dist=dy;}}
      if(best){best.boxes.push(box);used.add(box);}
     }
     const output=groups.map(g=>({y:g.a.y,text:g.boxes.sort((a,b)=>a.x-b.x).map(b=>b.text).join(' ')}));
     output.push(...groupOcrLines(boxes.filter(b=>!used.has(b))));
     return output.sort((a,b)=>a.y-b.y).map(b=>b.text).join('\n');
    }
    function paddleReadingLines(items){
     return groupOcrLines(ocrSpatialBoxes(items)).sort((a,b)=>a.y-b.y).map(b=>b.text).join('\n');
    }
    let engineScript;
    function loadEngine() {
     if (!engineScript) engineScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => { engineScript = null; script.remove(); reject(new Error('OCR konnte nicht geladen werden.')); };
      document.head.append(script);
     });
     return engineScript;
    }
    async function readWegFiles(files){
     if (!files.length)return;
     if(!beginBillingIntake()){importStatus.hidden=false;importStatus.textContent=ocrRunning?'Ein Beleg wird bereits verarbeitet.':'Import abgebrochen oder Entwurf konnte nicht gespeichert werden.';return;}
     root.querySelector('[data-page="abrechnung"]').click();
     setEntryMode('upload');setWizardStep(0,true);
     clearImportTransient();
     ocrRunning = true;
     byId('wegUploadButton').disabled = true;
     importStatus.hidden=false;
     importStatus.setAttribute('role','status');
     importStatus.textContent = 'Belege werden gelesen …';
     // Yield to the browser so the first status is painted before PDF decoding begins.
     await new Promise(resolve=>setTimeout(resolve,0));
     let worker, pdfjs;
     const pages = [], pageStarts=[], recognitionLog=[];
     const fileInfo=files.map(f=>f.name+' ('+f.size+' Bytes, '+(f.type||'unbekannter Dateityp')+')').join('; ');
     ocrImportAudit={phase:'Datei angenommen',fileInfo,recognitionLog,imported:0,rejected:[],conflicts:0,total:0,share:0};renderOcrImportAudit();saveDraft(notes,'');
     try {
      const failedPaddleVariants=new Set(),deviceProfile=ocrDeviceProfile();
      const recognize = async image => {
       // Decode the original file once, including browser-supported photo formats, and limit pixel memory.
       if(image instanceof Blob){const url=URL.createObjectURL(image);try{const decoded=new Image();decoded.src=url;await ocrDeadline(decoded.decode(),15000,'Bilddekodierung');const factor=Math.min(1,3200/Math.max(decoded.naturalWidth,decoded.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(decoded.naturalWidth*factor));canvas.height=Math.max(1,Math.round(decoded.naturalHeight*factor));canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height);image=canvas;}finally{URL.revokeObjectURL(url);}}
       let primary='',primaryQuality=null;
       const report={primary:'PaddleOCR / ONNX',paddle:'nicht ausgeführt',device:deviceProfile.device,order:deviceProfile.order,variants:{},quality:{},tesseract:'nicht ausgeführt',selected:'offen'};recognitionLog.push(report);
       for(const variant of deviceProfile.order){
        if(failedPaddleVariants.has(variant)){report.variants[variant]='nach vorherigem Fehler übersprungen';continue;}
        const model='PaddleOCR '+(variant==='small'?'Small':'Tiny');
        try{
         importStatus.textContent=model+' · KI-Texterkennung im Browser …';
         report.variants[variant]='Modell wird geladen';report.paddle=model+' wird geladen';renderOcrImportAudit();
         const engine=await ocrDeadline(loadPaddleEngine(variant),90000,model+' Modell');
         report.variants[variant]='Bild wird erkannt';renderOcrImportAudit();
         const [result]=await ocrDeadline(engine.predict(image,{textRecScoreThresh:0.3}),90000,model+' Bilderkennung');
         const raw=(result.items||[]).map(item=>item.text).join('\n').slice(0,100000);
         const baseline=paddleReadingLines(result.items||[])||raw;
         const reconstructed=paddleAccountLines(result.items||[]);
         const candidate=reconstructed&&preferOcrQuality(assessOcrText(reconstructed,result.items||[]),assessOcrText(baseline,result.items||[]))?reconstructed:baseline;
         report.reconstruction=report.reconstruction||{};report.reconstruction[variant]={baseline:assessOcrText(baseline).rows,accountAnchored:reconstructed?assessOcrText(reconstructed).rows:0,used:candidate!==baseline};
         const quality=assessOcrText(candidate,result.items||[]);
         report.quality[variant]=quality;
         report.variants[variant]=candidate.trim()?'Text erkannt':'kein Text erkannt';
         report.paddle=report.variants[variant];report.textBlocks=result.items?.length||0;
         if(candidate.trim()){
          // Prefer the first valid reading; replace only when it has no usable rows or the alternate reconciles sums that the first cannot.
          const better=preferOcrQuality(quality,primaryQuality);
          if(primary&&candidate!==primary)proposals.push({Hinweis:'Abweichende PaddleOCR-Modelle: Beträge mit dem Original vergleichen.',model:variant,text:candidate.slice(0,50000)});
          if(better){primary=candidate;primaryQuality=quality;report.rawPaddle=raw;report.paddleModel=variant;}
         }
         renderOcrImportAudit();saveDraft(notes,'');
         if(candidate.trim()&&!quality.issues.length)break;
        }catch(error){failedPaddleVariants.add(variant);report.variants[variant]='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);report.paddle=report.variants[variant];renderOcrImportAudit();saveDraft(notes,'');}
       }
       try{
        importStatus.textContent='Tesseract · alternative Texterkennung im Browser …';
        if (!worker) {
         report.tesseract='Modell wird geladen';renderOcrImportAudit();
         const engine = await ocrDeadline(loadEngine(),30000,'Tesseract Bibliothek');
         worker = await ocrDeadline(engine.createWorker('deu'),60000,'Tesseract Sprachmodell');
         await worker.setParameters({tessedit_pageseg_mode:engine.PSM.AUTO});
        }
        report.tesseract='Bild wird erkannt';renderOcrImportAudit();
        const data=(await ocrDeadline(worker.recognize(image,{}, {text:true,blocks:true}),90000,'Tesseract Bilderkennung')).data;
        const words=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[]))).filter(w=>w.bbox&&w.text).map(w=>({text:w.text,score:w.confidence/100,poly:[[w.bbox.x0,w.bbox.y0],[w.bbox.x1,w.bbox.y0],[w.bbox.x1,w.bbox.y1],[w.bbox.x0,w.bbox.y1]]}));
        const structured=paddleReadingLines(words),plain=data.text||'';
        const secondary=extractRows(structured).length>extractRows(plain).length?structured:plain;
        report.rawTesseract=secondary.slice(0,100000);renderOcrImportAudit();saveDraft(notes,'');
        report.tesseract=secondary.trim()?'Text erkannt':'kein Text erkannt';
        if(!primary){report.quality.tesseract=assessOcrText(secondary);report.selected='Tesseract';return secondary;}
        const first=extractRows(primary),second=extractRows(secondary);
        report.quality.tesseract=assessOcrText(secondary);
        // Never combine unverified duplicate rows or silently replace disagreeing amounts.
        const firstValid=selectWegPages([primary]).length&&first.length;
        const secondValid=selectWegPages([secondary]).length&&second.length;
        let selected=secondValid&&(!firstValid||preferOcrQuality(report.quality.tesseract,primaryQuality))?secondary:primary;
        const reconciled=reconcileOcrReadings(primary,plain);
        if(reconciled){report.quality.reconciled=assessOcrText(reconciled);selected=reconciled;}
        report.selected=reconciled?'PaddleOCR + Tesseract (Summenabgleich)':selected===primary?'PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny'):'Tesseract';
        const alternate=selected===primary?secondary:primary;
        if(primaryQuality?.signature!==report.quality.tesseract.signature)report.reviewRequired=true;
        if(alternate.trim()&&alternate.trim()!==selected.trim())proposals.push({Hinweis:'Abweichende OCR-Zweitlesung: mit dem Original vergleichen.',text:alternate.slice(0,50000)});
        return selected;
       }catch(error){report.tesseract='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);renderOcrImportAudit();if(primary){report.selected='PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny');return primary;}throw error;}
      };
      const endpoint = window.nicWegImportEndpoint;
      const proposals = [];
      for (const file of files) {
       pageStarts.push(pages.length);
       if (endpoint) {
        const url = new URL(endpoint, window.location.href);
        if (url.origin !== window.location.origin) throw new Error('Der OCR-Dienst muss zur selben Website gehören.');
        const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        importStatus.textContent = 'Beleg wird auf dem eigenen Erkennungsdienst verarbeitet …';
        const response = await fetch(url, {method:'POST', headers:{'Content-Type':'application/octet-stream','X-Weg-Type':pdf?'pdf':'image'}, body:file,cache:'no-store'});
        if (!response.ok) throw new Error('Erkennungsdienst: HTTP ' + response.status);
        const result = await response.json();
        if (!Array.isArray(result) || !result.length) {
         throw new Error(file.name + ': Der Erkennungsdienst hat keine Seiten zurückgegeben.');
        }
        for (const page of result) {
         const content = Array.isArray(page?.text) ? page.text.join('\n') : page?.text;
         if (typeof content !== 'string') {
          throw new Error(file.name + ': Die erkannten Seiten konnten nicht gelesen werden.');
         }
         pages.push(content);
         if (page.qwenProposal) proposals.push(page.qwenProposal);
         if (page.secondReadError) proposals.push({Hinweis:'Qwen konnte den Beleg nicht erneut lesen.'});
        }
        continue;
       }
       if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (!pdfjs) {
         const path = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
         pdfjs = await import(path + 'pdf.mjs');
         pdfjs.GlobalWorkerOptions.workerSrc = path + 'pdf.worker.mjs';
        }
        const pdf = await pdfjs.getDocument({data: await file.arrayBuffer(), isEvalSupported:false}).promise;
        try {
         for (let i = 1; i <= pdf.numPages; i++) {
          importStatus.textContent = 'PDF-Seite ' + i + ' von ' + pdf.numPages + ' wird gelesen …';
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const embedded = pdfTextLines(content.items);
          if (selectWegPages([embedded]).length && extractRows(embedded).length) {
           pages.push(embedded);
           page.cleanup();
           continue;
          }
          const viewport = page.getViewport({scale: 2.6});
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          await page.render({canvasContext: canvas.getContext('2d'), viewport}).promise;
          try{pages.push(await recognize(canvas));}finally{canvas.width=0;canvas.height=0;page.cleanup();}
         }
        } finally { await pdf.destroy(); }
       } else {
        importStatus.textContent = 'Bild ' + (pages.length + 1) + ' wird gelesen …';
        pages.push(await recognize(file));
       }
      }
      const selectedPages=selectWegPages(pages,pageStarts);
      const rawText=pages.join('\n\n').slice(0,200000);
      const recognized=selectedPages.map((p,i)=>(i&& (p.index!==selectedPages[i-1].index+1||pageStarts.includes(p.index))?'\nNIC_DOCUMENT_BOUNDARY\n':'')+p.text).join('\n\n');
      if(!selectedPages.length){ocrImportAudit={phase:'Keine Einzelabrechnung erkannt',fileInfo,rawText,recognitionLog,imported:0,rejected:pages.flatMap(page=>page.split(/\r?\n/).filter(line=>/\d,\d{2}/.test(line))),conflicts:0,total:0,share:0};renderOcrImportAudit();if(!saveDraft(notes,'')){importStatus.textContent=notes.textContent;return;}importStatus.textContent='Keine eindeutig erkennbare Einzelabrechnung gefunden. Bitte die relevanten Seiten mit Überschrift hochladen.';return;}
      const rejectedNames=[];
      const extracted = extractRows(recognized,rejectedNames);
      const units = Array.from(new Set([...recognized.matchAll(/(?:Wohnungsnummer|Einheit)\s*:\s*([^\n]+)/gi)].map(match => match[1].trim())));
      if (units.length > 1) {
       importStatus.textContent = 'Mehrere unterschiedliche Wohnungsangaben erkannt. Bitte nur die Seiten einer Wohnung gemeinsam einlesen.';
       ocrImportAudit={phase:'Prüfung erforderlich',fileInfo,rawText,error:importStatus.textContent,recognitionLog,imported:0,rejected:rejectedNames,conflicts:0,proposals,total:0,share:0};renderOcrImportAudit();saveDraft(notes,'');return;
      }
      if (!extracted.length) {
       ocrImportAudit={phase:'Keine Kostenpositionen erkannt',fileInfo,rawText,recognitionLog,imported:0,rejected:rejectedNames,conflicts:0,proposals,total:0,share:0};renderOcrImportAudit();
       if(!saveDraft(notes,'')){importStatus.textContent=notes.textContent;return;}
       importStatus.textContent = 'Keine eindeutigen Kostenpositionen erkannt. Bitte prüfe den erkannten Belegtext.';
       return;
      }
      if (units.length === 1 && !byId('reviewUnit').value) byId('reviewUnit').value = units[0];
      const year = recognized.match(/01\.01\.(20\d{2})\s*[-–]\s*31\.12\.\1/);
      if (year && !byId('wizardYear').value) { byId('wizardYear').value = year[1]; syncBillingPeriodFields(); }
      let imported = 0, conflicts=0;
      // Only persist OCR mappings when the bill has an explicitly selected saved object.
      const selectedObject=objectByName(byId('objectName').value);
      const previousMapping=selectedObject?.allocationMapping,previousSources=selectedObject?.allocationSources;
      const ocrKeys=new Map(),ambiguous=new Set();
      for(const item of extracted){if(!item.block||!allocationKeys.includes(item.key))continue;const key=item.block+'|'+normalizedLabel(item.name);if(ocrKeys.has(key)&&ocrKeys.get(key)!==item.key)ambiguous.add(key);ocrKeys.set(key,item.key);}
      if(selectedObject){selectedObject.allocationMapping={...defaultMappings(),...previousMapping};selectedObject.allocationSources={...previousSources};}
      for (const item of extracted) {
       if (!item.block) continue;
       const existing = reviewRows().find(row => row.dataset.category === item.block &&
        normalizedLabel(valuesOf(row)[0]) === normalizedLabel(item.name) && !valuesOf(row)[2] && !valuesOf(row)[5]);
       const row = existing || insertPosition(item.block, item.name);
       row.dataset.ocrOriginal=item.originalName;row.dataset.ocrInitial=item.name;row.dataset.ocrValues=JSON.stringify(item);attachWegLabelReview(row);
       if(item.suggestion){const input=row.querySelector('.review-position');input.title+=' · Vorschlag: '+item.suggestion;flagReviewField(input);}
       const mapKey=item.block+'|'+normalizedLabel(item.name);
       const manual=selectedObject?.allocationSources?.[mapKey]==='manual';
       const conflict=manual&&item.key&&selectedObject.allocationMapping[mapKey]!==item.key;
       const uncertain=ambiguous.has(mapKey);
       if(selectedObject&&objectKeyFields.has(mapKey)&&allocationKeys.includes(item.key)&&!manual&&!uncertain){selectedObject.allocationMapping[mapKey]=item.key;selectedObject.allocationSources[mapKey]='ocr';}
       const effective=manual?selectedObject.allocationMapping[mapKey]:(!uncertain&&item.key)||selectedObject?.allocationMapping?.[mapKey]||defaultObjectKeys.get(mapKey)||'';
       const keyField=row.querySelector('.review-key');keyField.value=effective||'Objektvorgabe';
       const reviewNeeded=conflict||uncertain||item.external||(effective&&item.key!==effective);
       if(reviewNeeded){conflicts++;keyField.title='Abweichender Belegschlüssel: '+(item.key||'unbekannt')+'. Bitte prüfen.';flagReviewField(keyField);}
       row.querySelector('.review-base').value = item.base;
       row.querySelector('.review-share').value = item.part;
       row.querySelector('.review-money').value = item.total;
       row.querySelector('.review-result').value = item.share;
       row.querySelector('.review-result').dataset.calculated='false';
       for (const [field, value] of [['key',effective],['base',row.querySelector('.review-base').value],['share',row.querySelector('.review-share').value],['result',row.querySelector('.review-result').value]]) {
        if (!value || (reviewNeeded && field!=='key')) flagReviewField(row.querySelector('.review-' + field));
       }
       imported++;
      }
      updateSubtotals();
      ocrImportAudit={fileInfo,rawText,recognitionLog,imported,rejected:rejectedNames,conflicts,proposals,total:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.total),0),share:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.share),0)};renderOcrImportAudit();
      importStatus.textContent = selectedPages.length+' von '+pages.length+' Seiten ausgewertet. '+imported + ' Positionen übernommen. Vergleiche Beträge und Zuordnung mit dem Beleg. ' +
       (extracted.length - imported ? (extracted.length - imported) + ' Zeilen ohne eindeutigen Kostenblock stehen im erkannten Belegtext.' : '');
      if(rejectedNames.length)importStatus.textContent+=' '+rejectedNames.length+' Kostenzeilen mit unklarer Bezeichnung nicht übernommen. Bitte im erkannten Belegtext prüfen.';
      if(conflicts)importStatus.textContent+=' '+conflicts+' abweichende oder mehrdeutige Verteilerschlüssel bitte prüfen; manuelle Vorgaben bleiben erhalten.';
      if(imported)readBalanceReferences(recognized);
      let saved = false;
      if(imported&&selectedObject){const status=document.createElement('span');saved=saveDraft(status,'');if(!saved){selectedObject.allocationMapping=previousMapping;selectedObject.allocationSources=previousSources;importStatus.textContent+=' Objektzuordnungen konnten nicht gespeichert werden.';}else if(byId('keyObjectSelect').value===selectedObject.id)loadObjectMappings();}
      if(imported&&!selectedObject)importStatus.textContent+=' Kein gespeichertes Objekt ausgewählt: erkannte Schlüssel gelten zunächst nur für diese Abrechnung.';
      if (imported) {
       if (!selectedObject) {
        saved = saveDraft(notes, '');
        if (!saved) importStatus.textContent += ' ' + notes.textContent;
       }
       if (saved) {
        const persisted=JSON.parse(localStorage.getItem(storageKey)||'{}');
        if(JSON.stringify(persisted.rows?.map(r=>[r[0],r[1],r[3]?.ocrValues]))!==JSON.stringify(reviewRows().map(row=>[row.dataset.category,valuesOf(row),JSON.parse(row.dataset.ocrValues||'null')]))||persisted.ocrImportAudit?.imported!==imported){importStatus.textContent+=' Speicherkontrolle fehlgeschlagen. Bitte nicht fortfahren.';return;}
        importStatus.textContent+=' Speicherkontrolle erfolgreich.';
        if(recognitionLog.length)importStatus.textContent+=' Bilderkennung: '+[...new Set(recognitionLog.map(entry=>entry.selected))].join(', ')+'.';
        completeWizardStep(0);
        setWizardStep(1,true);
       }
      }
     } catch (error) {
      importStatus.textContent = 'Beleg konnte nicht gelesen werden: ' + error.message;
      ocrImportAudit={...(ocrImportAudit||{imported:0,rejected:[],conflicts:0,total:0,share:0}),phase:'Fehlgeschlagen',error:importStatus.textContent,recognitionLog};renderOcrImportAudit();saveDraft(notes,'');
     } finally {
      try { if(worker)await ocrDeadline(worker.terminate(),5000,'OCR Beenden').catch(()=>{}); }
      finally { ocrRunning = false; byId('wegUploadButton').disabled = false; }
     }
    }
    function dispatchBillingFiles(files){
     if(!files?.length)return;
     const tables=files.filter(file=>/\.(xlsx|csv)$/i.test(file.name));
     const documents=files.filter(file=>/\.(pdf|jpe?g|png|webp|bmp|tiff?)$/i.test(file.name)||file.type.startsWith('image/')||file.type==='application/pdf');
     if(tables.length===1&&files.length===1){void readBillingTable(tables[0]);return;}
     if(documents.length===files.length){void readWegFiles(documents);return;}
     importStatus.hidden=false;importStatus.textContent='Bitte eine Excel-/CSV-Datei oder zusammengehörige PDF-/Bilddateien auswählen. Unterschiedliche Importarten bitte getrennt einlesen.';
    }
    byId('wegUploadInput').addEventListener('change',event=>{const files=Array.from(event.target.files);event.target.value='';dispatchBillingFiles(files);});
    byId('wegUploadInput').addEventListener('nic-weg-files',event=>dispatchBillingFiles(event.detail));
    

    
    const contactCard = root.querySelector('#kontakte .grid article:last-child');
    const contactFields = Array.from(contactCard.querySelectorAll('input,select'));
    contactFields.forEach((field, index) => {
     field.id = 'settlementContactField' + index;
     field.previousElementSibling.htmlFor = field.id;
    });
    // Keep the existing positional fields and tenancy slot compatible with saved drafts.
    const companyIndex = contactFields.length + 1;
    const companyGroup = document.createElement('details');
    companyGroup.className = 'billing-group contact-detail-group';
    companyGroup.innerHTML = `<summary>Firma</summary><div class="form-grid">
     <div class="field full"><label for="contactCompany">Firma</label><input id="contactCompany" name="name" autocomplete="organization"></div>
     <div class="field full"><label for="contactTaxNumber">Steuer-Nr.</label><input id="contactTaxNumber" name="taxNumber"></div>
     <div class="field full"><label for="contactTaxId">Steuer ID</label><input id="contactTaxId" name="taxId"></div>
     <div class="field full"><label for="contactHra">HRA</label><input id="contactHra" name="hra"></div>
     <div class="field full"><label for="contactHrb">HRB</label><input id="contactHrb" name="hrb"></div>
    </div>`;
    contactCard.querySelector('.contact-detail-group').after(companyGroup);
    const companyFields = [...companyGroup.querySelectorAll('input')];
    function contactName(contact) {
     return contact?.slice(1, 3).filter(Boolean).join(' ') || contact?.[companyIndex]?.name || '';
    }
    let contacts = [];
    const contactSelections = [
     ['tenantContact','Mieter/in'], ['unitTenant','Mieter/in'], ['billingUnitTenant','Mieter/in'],
     ['objectLandlord','Vermieter/in'], ['objectManager','Verwalter/in'],
     ['billingObjectLandlord','Vermieter/in'], ['billingLandlord','Vermieter/in']
    ];
    function updateContacts() {
     for (const [id, role] of contactSelections) {
      const select = byId(id);
      const previous = select.value;
      select.replaceChildren(new Option('Kontakt auswählen',''));
      contacts.forEach((contact, index) => {
       if (contact?.[0] === role) select.add(new Option(contactName(contact),String(index)));
      });
      select.value = previous;
     }
     renderBillingContacts();
    }
    function action(label, handler) {
     const button = document.createElement('button');
     button.type = 'button';
     button.className = 'btn';
     button.textContent = label;
     button.addEventListener('click', handler);
     return button;
    }
    const contactList = root.querySelector('#kontakte .grid article:first-child');
    const contactTitle = contactCard.querySelector('h3');
    const contactRole = contactFields[0];
    const tenancyPanel = document.createElement('section');
    tenancyPanel.id = 'tenantDetails';
    tenancyPanel.hidden = true;
    tenancyPanel.innerHTML = `<details class="billing-group"><summary>Mietverhältnis</summary>
     <div class="form-grid">
      <div class="field"><label for="tenantStart">Mietbeginn</label><input type="date" id="tenantStart"></div>
      <div class="field"><label for="tenantEnd">Mietende</label><input type="date" id="tenantEnd"></div>
     </div></details>
     <details class="billing-group"><summary>Miete und Vorauszahlungen</summary><div id="tenantRentHistory"></div><div class="field full"><label for="tenantDeposit">Mietkaution (€)</label><input id="tenantDeposit" type="number" min="0" step="0.01" inputmode="decimal"></div></details>
     <details class="billing-group"><summary>Mieterabrechnungen</summary><div id="tenantSettlementHistory"></div></details>`;
    contactCard.append(tenancyPanel);
    const tenantStart = byId('tenantStart');
    const tenantEnd = byId('tenantEnd');
    const rentHistory = byId('tenantRentHistory');
    const tenantDeposit = byId('tenantDeposit');
    tenantDeposit.addEventListener('blur',()=>{if(tenantDeposit.value!==''&&tenantDeposit.validity.valid)tenantDeposit.value=Number(tenantDeposit.value).toFixed(2);});
    const rentFields = [
     ['validFrom', 'Gültig ab'], ['coldRent', 'Kaltmiete (€)'],
     ['operatingCosts', 'Betriebskosten (€)'], ['heatingCosts', 'Heizkosten (€)']
    ];
    let editingContact = null;
    let contactReturnTarget='';
    const archiveKey='nic-settlement-archive-v1';
    let settlementArchive=[];
    try{const records=JSON.parse(localStorage.getItem(archiveKey)||'[]');if(Array.isArray(records))settlementArchive=records;}catch{}
    // Documents are stored separately from the transient import and draft state.
    let heatingDatabase;
    function heatingDB(){
     if(!heatingDatabase)heatingDatabase=new Promise((resolve,reject)=>{
      const req=indexedDB.open('nic-heating-documents-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('documents',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     }).catch(e=>{heatingDatabase=null;throw e;});
     return heatingDatabase;
    }
    async function heatingTransaction(mode,operation){
     const db=await heatingDB();
     return new Promise((resolve,reject)=>{const tx=db.transaction('documents',mode);const req=operation(tx.objectStore('documents'));tx.oncomplete=()=>resolve(req.result);tx.onabort=tx.onerror=()=>reject(tx.error||req.error);});
    }
    const heatingRecords=()=>heatingTransaction('readonly',store=>store.getAll());
    let settlementPdfDatabase;
    function settlementPdfDB(){
     if(!settlementPdfDatabase)settlementPdfDatabase=new Promise((resolve,reject)=>{
      const req=indexedDB.open('nic-settlement-pdfs-v1',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('pdfs',{keyPath:'id'});
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
     }).catch(error=>{settlementPdfDatabase=null;throw error;});
     return settlementPdfDatabase;
    }
    async function settlementPdfTransaction(mode,operation){
     const db=await settlementPdfDB();
     return new Promise((resolve,reject)=>{
      const tx=db.transaction('pdfs',mode);
      let result;
      try{result=operation(tx.objectStore('pdfs'));}catch(error){tx.abort();reject(error);return;}
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=tx.onerror=()=>reject(tx.error||Error('PDF-Speicherung fehlgeschlagen.'));
     });
    }
    async function archivedPdf(record){
     if(!record.pdfId)throw Error('Für diese ältere Abrechnung ist noch kein verbindliches PDF gespeichert. Bitte erstelle die Abrechnung erneut.');
     const stored=await settlementPdfTransaction('readonly',store=>store.get(record.pdfId));
     if(!(stored?.pdf instanceof Blob))throw Error('Die gespeicherte PDF-Datei fehlt. Bitte stelle sie aus einer Sicherung wieder her.');
     return stored.pdf;
    }
    async function pdfAttachmentSignature(record,attachments){
     const matching=attachments.filter(item=>item.year===record.year&&item.leaseId===record.leaseId&&item.tenantId===record.tenantId&&item.unitId===record.unitId);
     return JSON.stringify(await Promise.all(matching.map(async item=>[item.id,item.name,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await item.pdf.arrayBuffer())),byte=>byte.toString(16).padStart(2,'0')).join('')])));
    }
    function heatingCandidates(year){
     if(!/^[1-9][0-9]{3}$/.test(year))return [];
     return savedLeases.filter(l=>l.start<=year+'-12-31'&&(!l.end||l.end>=year+'-01-01')&&contacts[Number(l.tenantId)]?.[0]==='Mieter/in'&&savedUnits.some(u=>u.id===l.unitId));
    }
    function heatingLeaseLabel(l,year){
     const c=contacts[Number(l.tenantId)],u=savedUnits.find(x=>x.id===l.unitId),o=savedObjects.find(x=>x.id===u?.objectId);
     const from=l.start>year+'-01-01'?l.start:year+'-01-01',to=l.end&&l.end<year+'-12-31'?l.end:year+'-12-31';
     return [contactName(c),o?.fields.propertyName,u?.name,from+' – '+to].filter(Boolean).join(' · ');
    }
    const settlementMailWarning=10000000, settlementMailLimit=15000000;
    function settlementMailSize(pdfBytes){
     const encoded=4*Math.ceil(pdfBytes/3);
     return encoded+2*Math.ceil(encoded/76)+8192;
    }
    const mailMB=bytes=>(bytes/1000000).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' MB';
    function openHeatingDialog(){
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     dialog.innerHTML='<h3>Anlagen hinzufügen</h3><p class="muted">Wähle Abrechnungsjahr und Mieter für deine PDF-Anlagen. Auch ausgezogene Mieter werden für ihren Mietzeitraum angezeigt. Empfohlene E-Mail-Größe inklusive Abrechnung und Anlagen: 10 MB; Versandlimit: 15 MB.</p><div class="form-grid"><label class="field full">Abrechnungsjahr<input type="number" min="1900" max="9999" required></label><label class="field full">Mieter/in<select required></select></label></div><input type="file" accept=".pdf,application/pdf" multiple hidden><p role="status"></p><div class="foot-actions"></div>';
     const year=dialog.querySelector('input[type=number]'),select=dialog.querySelector('select'),file=dialog.querySelector('input[type=file]'),status=dialog.querySelector('[role=status]');
     year.value=byId('wizardYear').value||String(new Date().getFullYear()-1);
     const upload=action('PDFs auswählen',()=>{if(year.reportValidity()&&select.reportValidity()){file.value='';file.click();}});upload.classList.add('settlement-highlight');
     let busy=false;
     dialog.querySelector('.foot-actions').append(action('Abbrechen',()=>{if(!busy)dialog.close();}),upload);
     const refresh=()=>{select.replaceChildren(new Option('Mieter auswählen',''));for(const l of heatingCandidates(year.value))select.add(new Option(heatingLeaseLabel(l,year.value),l.id));upload.disabled=select.options.length===1;status.textContent=upload.disabled?'Für dieses Jahr ist noch kein Mietverhältnis hinterlegt.':'';};
     year.addEventListener('input',refresh);refresh();
     dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     file.addEventListener('change',async()=>{
      const files=[...file.files],y=year.value,l=heatingCandidates(y).find(x=>x.id===select.value);file.value='';
      if(!files.length||!l||busy)return;
      busy=true;upload.disabled=true;year.disabled=true;select.disabled=true;status.textContent='Anlagen werden gespeichert …';
      try{
       for (const pdf of files) {
        if (pdf.size > 20000000 || pdf.size < 5 || await pdf.slice(0, 5).text() !== '%PDF-') {
         throw Error('Ungültige PDF-Datei oder größer als 20 MB: ' + pdf.name);
        }
       }
       if(!heatingCandidates(y).some(x=>x.id===l.id&&String(x.tenantId)===String(l.tenantId)&&x.unitId===l.unitId))throw Error('Mietverhältnis nicht mehr gültig.');
       const existing=(await heatingRecords()).filter(item=>item.year===y&&item.leaseId===l.id&&item.tenantId===String(l.tenantId)&&item.unitId===l.unitId);
       const archive=settlementArchive.find(item=>String(item.year)===y&&item.leaseId===l.id&&item.unitId===l.unitId&&item.report);
       const base=archive ? (await createSettlementPdf(archive,[])).size : 1000000;
       const estimate=settlementMailSize(base+[...existing.map(item=>item.pdf),...files].reduce((sum,pdf)=>sum+pdf.size,0));
       const estimateText='Voraussichtliche E-Mail-Größe: '+mailMB(estimate)+(archive?'':' (mit 1 MB Reserve für die noch nicht erstellte Abrechnung)');
       if(estimate>settlementMailLimit)throw Error(estimateText+'. Das Versandlimit von 15 MB wird überschritten. Bitte verkleinere die PDF-Anlagen.');
       if(estimate>settlementMailWarning){
        status.textContent=estimateText+'. Bitte verkleinere deine PDF-Anlagen, damit die E-Mail möglichst unter 10 MB bleibt.';
        if(!window.confirm(status.textContent+' Anlagen trotzdem übernehmen?'))return;
       }
       const records = files.map(pdf => ({
        id: modelId(), year: y, leaseId: l.id, tenantId: String(l.tenantId),
        unitId: l.unitId, name: pdf.name, pdf
       }));
       await heatingTransaction('readwrite', store => {
        let request;
        for (const record of records) request = store.add(record);
        return request;
       });
       byId('heatingSelection').textContent=records.length+' PDF-Anlagen gespeichert · '+heatingLeaseLabel(l,y)+' · '+estimateText+(estimate>settlementMailWarning?' · Bitte Anlagen verkleinern (empfohlen: 10 MB).':'');
       renderTenantSettlementHistory(editingContact);dialog.close();
      }catch(e){status.textContent=e.message||'PDF konnte nicht gespeichert werden.';}
      finally{busy=false;upload.disabled=false;year.disabled=false;select.disabled=false;}
     });
     root.append(dialog);dialog.showModal();
    }
    function downloadHeating(record){
     const url=URL.createObjectURL(record.pdf),a=document.createElement('a');a.href=url;a.download=record.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    function appendHeatingDocuments(container,records,redraw){
     for(const record of records){
      const row=document.createElement('div');row.className='contact-row';
      const lease=savedLeases.find(l=>l.id===record.leaseId&&String(l.tenantId)===record.tenantId&&l.unitId===record.unitId);
      const link=action(record.name+' · '+(lease?heatingLeaseLabel(lease,record.year):record.year),()=>downloadHeating(record));link.className='contact-edit';
      row.append(link);
      if(redraw)row.append(recordRemoveButton(record.name,async()=>{if(!window.confirm('Anlage '+record.name+' wirklich löschen?'))return;try{await heatingTransaction('readwrite',store=>store.delete(record.id));redraw();}catch{window.alert('PDF konnte nicht gelöscht werden.');}}));
      container.append(row);
     }
    }
    async function showHeatingAttachments(container,match){
     try{const records=(await heatingRecords()).filter(match);container.replaceChildren();if(!records.length){container.textContent='Keine Anlagen hinterlegt.';return;}appendHeatingDocuments(container,records);}
     catch{container.textContent='Anlagen konnten nicht geladen werden.';}
    }
    function renderTenantSettlementHistory(index){
     const container=byId('tenantSettlementHistory');
     container.replaceChildren();
     const records=index===null?[]:settlementArchive.filter(record=>String(record.tenantId)===String(index));
     renderArchiveLinks(container,records);
     if(index===null)return;
     const docs=document.createElement('div');container.append(docs);
     heatingRecords().then(items=>{if(!docs.isConnected)return;appendHeatingDocuments(docs,items.filter(x=>x.tenantId===String(index)),()=>renderTenantSettlementHistory(index));}).catch(()=>{docs.textContent='Anlagen konnten nicht geladen werden.';});
    }
    function deleteArchivedSettlement(record,redraw){
     if(settlementSending.has(record.id)){window.alert('Die Abrechnung wird gerade versendet.');return;}
     if(!window.confirm('Gespeicherte Mieterabrechnung '+record.year+' · '+record.unit+' wirklich löschen? Kontakte, Objekte, Einheiten, Mietverhältnisse und separat gespeicherte Heizkosten-PDFs bleiben erhalten.'))return;
     const next=settlementArchive.filter(r=>r.id!==record.id);
     if(next.length===settlementArchive.length){window.alert('Die gespeicherte Abrechnung ist nicht mehr vorhanden.');return;}
     try{localStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}
     catch{window.alert('Die Abrechnung konnte nicht gelöscht werden.');return;}
     renderTenantSettlementHistory(editingContact);
     notes.textContent='Gespeicherte Abrechnung gelöscht. Ein eventuell vorhandener Entwurf bleibt erhalten.';
     if(redraw)redraw();else if(activeWizardStep===4)renderSettlementList();
    }
    const settlementSending = new Set();
    async function sendArchivedSettlement(record,redraw) {
     if(settlementSending.has(record.id))return;
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current || current.editing || current.savedAt!==record.savedAt){window.alert('Die Abrechnung wurde geändert. Bitte erneut auswählen.');return;}
     const contact=record.tenantId != null ? contacts[Number(record.tenantId)] : null;
     const recipient=contact?.[0]==='Mieter/in' ? String(contact[4]||'').trim() : '';
     if(!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)){window.alert('Bitte hinterlege eine gültige E-Mail-Adresse beim Mieter.');return;}
     if(!window.confirm((current.sentAt?'Abrechnung erneut versenden?':'Abrechnung versenden?')+'\nEmpfänger: '+recipient))return;
     settlementSending.add(record.id);
     try {
      const api='/api/index.php?r=';
      const me=await fetch(api+'me',{credentials:'same-origin',cache:'no-store'});
      const session=await me.json();
      if(!me.ok||!session.csrf)throw Error('Bitte zuerst anmelden.');
      const pdf=await archivedPdf(current);
      const mailSize=settlementMailSize(pdf.size);
      if(mailSize>settlementMailLimit)throw Error('Die E-Mail einschließlich Abrechnung und Anlagen ist '+mailMB(mailSize)+' groß. Das Versandlimit beträgt 15 MB. Bitte verkleinere deine PDF-Anlagen.');
      const largeMailConfirmed=mailSize>settlementMailWarning;
      if(largeMailConfirmed&&!window.confirm('Die E-Mail ist voraussichtlich '+mailMB(mailSize)+' groß und überschreitet die empfohlenen 10 MB. Bitte verkleinere deine PDF-Anlagen, um eine Ablehnung zu vermeiden. Trotzdem versenden?'))return;
      const bytes=new Uint8Array(await pdf.arrayBuffer());
      let binary='';
      for(let offset=0;offset<bytes.length;offset+=8192)binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
      const response=await fetch(api+'settlement-send',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-NIC-Request':'1','X-NIC-CSRF':session.csrf},body:JSON.stringify({recipient,subject:reportTitle(current),pdf:btoa(binary),largeMailConfirmed})});
      const result=await response.json();
      if(!response.ok||result.smtpAccepted!==true||typeof result.sentAt!=='string')throw Error(result.error||'Der Versand konnte nicht bestätigt werden.');
      const entries=JSON.parse(localStorage.getItem(archiveKey)||'[]');
      const index=entries.findIndex(item=>item.id===current.id&&item.savedAt===current.savedAt);
      if(index<0)throw Error('E-Mail versendet, aber die aktuelle Abrechnung wurde inzwischen geändert.');
      entries[index]={...entries[index],sentAt:result.sentAt,sentTo:recipient};
      try {localStorage.setItem(archiveKey,JSON.stringify(entries));}catch{throw Error('E-Mail versendet, aber der Versandstatus konnte nicht gespeichert werden.');}
      settlementArchive=entries;
      redraw();
      window.alert('Die Abrechnung wurde vom Mailserver angenommen.');
     }catch(error){window.alert(error.message||'Der Versand konnte nicht bestätigt werden.');}
     finally{settlementSending.delete(record.id);}
    }
    const printIcon = '<path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h1"/>';
    const sendIcon = '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>';
    const archivePencilIcon='<path d="m16 3 5 5M4 20l4-1 13-13a2 2 0 0 0-4-4L4 15z"/>';
    function archiveEditData(unit) {
     const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
     const leases=savedLeases.filter(lease=>lease.unitId===unit.id);
     const keys=leases.map(settlementPaymentKey);
     return {fields:Object.fromEntries(draftFields.filter(field=>field.closest('#abrechnung')).map(field=>[field.id,field.value])),
      rows:saved.rows,references:saved.references,manualTemplatePrepared,
      payments:Object.fromEntries(keys.filter(key=>Object.hasOwn(settlementPayments,key)).map(key=>[key,settlementPayments[key]])),
      master:JSON.stringify([savedObjects.find(o=>o.id===unit.objectId),unit,leases])};
    }
    function restorePositionRow(block, values, flagged = [], timing = {}, normalizeNote = false) {
     const row = insertPosition(block, '');
     positionFields.forEach((name,i)=>row.querySelector('.review-'+name).value=values[i]);
     for(const n of ['base','share']){
      const field=row.querySelector('.review-'+n);
      if(timing.autoFields?.includes(n))field.dataset.autoValue=field.value;
      if(timing.manualFields?.includes(n))field.dataset.manualValue='true';
     }
     if(timing.calculated)row.querySelector('.review-result').dataset.calculated='true';
     row.dataset.timeBasis=timing.basis||'';row.dataset.timeMethod=timing.method||'';
     if(timing.meter)row.dataset.meter=JSON.stringify(timing.meter);
     row.querySelector('.review-note').value=normalizeNote?(typeof timing.note==='string'?timing.note.slice(0,500):''):(timing.note||'');
     if(timing.ocrOriginal){
      if(timing.ocrValues)row.dataset.ocrValues=JSON.stringify(timing.ocrValues);
      row.dataset.ocrOriginal=timing.ocrOriginal;row.dataset.ocrInitial=timing.ocrInitial||values[0];
      const field=row.querySelector('.review-position');
      if(field.value===row.dataset.ocrInitial){const clean=validateWegPositionName(cleanWegPositionName(field.value),block);if(clean){field.value=wegLabelMatch(clean,block).name;row.dataset.ocrInitial=field.value;}else if(field.value){field.value='';flagReviewField(field);}}
      attachWegLabelReview(row);
     }
     for(const field of flagged)if(positionFields.includes(field))flagReviewField(row.querySelector('.review-'+field));
    }
    function editArchivedSettlement(record) {
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current?.editData){window.alert('Für diese ältere Abrechnung sind keine ursprünglichen Bearbeitungsdaten gespeichert.');return;}
     const data=current.editData;
     const unit=savedUnits.find(u=>u.id===current.unitId&&u.objectId===current.objectId);
     if(!unit||archiveEditData(unit).master!==data.master){window.alert('Die zugehörigen Objekt-, Wohnungs- oder Mietvertragsdaten haben sich geändert. Bitte prüfe die Stammdaten, bevor du diese historische Abrechnung korrigierst.');return;}
     if(!window.confirm('Gespeicherte Abrechnung zur Bearbeitung laden? Der aktuelle Erfassungsstand wird ersetzt. Die bisherige PDF-Version bleibt erhalten, die Abrechnungsverknüpfung wird bis zur erneuten Erstellung aufgehoben.'))return;
     invalidateWizardSteps(0);
     completeWizardStep(0);
     root.querySelector('[data-page="abrechnung"]').click();
     archiveDetail.hidden=true;
     previewOverlay.classList.remove('open');
     for(const field of draftFields)if(field.closest('#abrechnung')&&Object.hasOwn(data.fields,field.id))field.value=data.fields[field.id]??'';
     manualTemplatePrepared=data.manualTemplatePrepared===true;
     for(const lease of savedLeases.filter(l=>l.unitId===unit.id))delete settlementPayments[settlementPaymentKey(lease)];
     Object.assign(settlementPayments,data.payments);
     for(const [key,fields] of Object.entries(balanceFields))fields.forEach(({input},index)=>{input.value=data.references?.[key]?.[index]||'';});
     byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row=>row.remove());
     for(const [block,values,flagged=[],timing={}] of data.rows)restorePositionRow(block,values,flagged,timing);
     renderUnits();renderBillingContacts();updateSubtotals();updateBalance();
     if(!saveDraft(notes,'')){window.alert(notes.textContent);return;}
     const next=settlementArchive.map(r=>r.objectId===current.objectId&&r.unitId===current.unitId&&String(r.year)===String(current.year)?{...r,editing:true}:r);
     try{localStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}catch{window.alert('Bearbeitungsstatus konnte nicht gespeichert werden.');return;}
     setWizardStep(2,true);
    }
    function appendArchiveRow(container,link,record,redraw){
     const row=document.createElement('div');row.className='contact-row settlement-archive-row';
     row.append(link);
     const controls = document.createElement('div');
     controls.className = 'archive-actions';
     const addControl = (symbol, name, handler, icon) => {
      const button = action(symbol, handler);
      button.className = 'contact-edit';
      if (icon) {
       button.classList.add('archive-icon-button');
       button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${icon}</svg>`;
      }
      button.title = name;
      button.setAttribute('aria-label', name);
      controls.append(button);
      return button;
     };
     if (redraw && record?.report) {
      const edit=addControl('', 'Abrechnung korrigieren',()=>editArchivedSettlement(record),archivePencilIcon);
      edit.disabled=!record.editData;if(edit.disabled)edit.title='Ursprüngliche Bearbeitungsdaten fehlen.';
      addControl('', 'Vorschau öffnen', () => showArchivedSettlement(record), previewIcon);
      addControl('', 'Abrechnung drucken', () => printReport(reportTitle(record), reportPages(record)), printIcon);
      addControl('↓', 'Gespeichertes PDF mit Anlagen herunterladen', async () => {
       try {
        downloadHeating({name: reportTitle(record) + '.pdf', pdf: await archivedPdf(record)});
       } catch (error) { window.alert(error.message || 'PDF konnte nicht erstellt werden.'); }
      });
     }
     if (redraw && record) {
      const canSend = !record.editing && Boolean(record.report) && record.tenantId != null && record.tenantId !== '';
      const send = addControl('', 'Abrechnung versenden', () => sendArchivedSettlement(record, redraw), sendIcon);
      send.disabled = !canSend;
      if (!canSend) send.title = 'Versand ist für vollständige Mieterabrechnungen verfügbar.';
      const remove = recordRemoveButton('Mieterabrechnung ' + record.year, () => deleteArchivedSettlement(record,redraw));
      remove.classList.add('archive-delete');
      controls.append(remove);
     }
     if (controls.childElementCount) row.append(controls);
     container.append(row);
    }
    function settlementStatus(record) {
     return record.editing?'In Bearbeitung':(record.version > 0 ? 'Korrigiert V'+record.version+' · ' : '') + (record.sentAt ? 'Versendet' : 'Nicht versendet');
    }
    function orderedArchive(records) {
     return [...records].sort((a,b)=>String(b.year).localeCompare(String(a.year))||String(a.objectName).localeCompare(String(b.objectName),'de')||String(a.unit).localeCompare(String(b.unit),'de',{numeric:true})||Number(!!a.leaseId)-Number(!!b.leaseId)||String(a.periodStart).localeCompare(String(b.periodStart))||String(a.tenantName).localeCompare(String(b.tenantName),'de'));
    }
    function renderArchiveLinks(container,records,redraw){
     if(!records.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Noch keine gespeicherten Mieterabrechnungen.';container.append(empty);return;}
     for(const record of orderedArchive(records)){
      const link=action([record.year,record.objectName,record.unit,record.tenantName].filter(Boolean).join(' · ')+' · ',()=>showArchivedSettlement(record));
      const status=document.createElement('span');status.className=record.sentAt?'archive-status archive-sent':'archive-status';status.textContent=settlementStatus(record);link.append(status);
      link.className='contact-edit archive-link';appendArchiveRow(container,link,record,redraw);
     }
    }
    function showArchivedSettlement(record){
     previewOverlay.classList.remove('open');
     root.querySelector('[data-page="abrechnung"]').click();
     setWizardStep(4);
     archiveDetail.hidden=false;
     archiveDetail.replaceChildren();
     const header=document.createElement('div');header.className='entry-heading';
     const heading=document.createElement('h3');heading.textContent='Mieterabrechnung '+record.year;
     const closeArchive=action('Schließen',()=>{archiveDetail.hidden=true;archiveDetail.replaceChildren();archivePanel.scrollIntoView({block:'start'});});
     closeArchive.className='contact-edit';
     header.append(heading,closeArchive);archiveDetail.append(header);
     if (record.report) {
      archiveDetail.append(...reportPages(record));
      loadLetterLogos(archiveDetail).catch(error => {
       archiveDetail.append(error.message);
      });
     }
     for(const block of record.blocks||[]){
      const part=document.createElement('div');part.className='archive-block';part.textContent=block;archiveDetail.append(part);
     }
     const attachments=document.createElement('div');archiveDetail.append(attachments);
     if(record.leaseId)void showHeatingAttachments(attachments,x=>x.year===String(record.year)&&x.leaseId===record.leaseId&&x.tenantId===String(record.tenantId)&&x.unitId===record.unitId);
     archiveDetail.scrollIntoView({block:'start'});
    }
    const archivePanel=document.createElement('article');archivePanel.className='card settlement-archive';
    archivePanel.id='settlementArchive';
    const archiveTitle=document.createElement('h3');archiveTitle.textContent='Gespeicherte Abrechnungen';
    const archiveHeading=document.createElement('div');archiveHeading.className='archive-filter-heading';
    const archiveToggle=document.createElement('button');archiveToggle.type='button';archiveToggle.className='contact-edit archive-filter-toggle';
    archiveToggle.setAttribute('aria-label','Abrechnungen filtern');archiveToggle.setAttribute('aria-controls','archiveFilterFields');archiveToggle.setAttribute('aria-expanded','false');
    archiveToggle.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><svg class="archive-filter-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    archiveHeading.append(archiveTitle,archiveToggle);
    const archiveContent=document.createElement('div');archiveContent.id='settlementArchiveContent';
    const archiveDetail=document.createElement('article');archiveDetail.className='card settlement-archive';archiveDetail.hidden=true;
    let archiveFiltersOpen=false;
    const setArchiveFiltersOpen=open=>{
     archiveFiltersOpen=open;archiveToggle.setAttribute('aria-expanded',String(open));archivePanel.classList.toggle('archive-filters-open',open);
    };
    archiveToggle.addEventListener('click',()=>setArchiveFiltersOpen(!archiveFiltersOpen));
    archivePanel.append(archiveHeading,archiveContent);
    wizardPanels[4].append(archivePanel,archiveDetail);
    function renderSettlementList(){
     const previousFilters=[...archiveContent.querySelectorAll('select,input')].map(field=>field.value);
     archiveContent.replaceChildren();
     const objectSelect=document.createElement('select'),yearInput=document.createElement('select'),statusSelect=document.createElement('select');
     setObjectOptions(objectSelect,'Alle Objekte','');
     const currentYear=new Date().getFullYear();
     yearInput.add(new Option('Alle Jahre',''));
     for(let year=currentYear;year>=2000;year--)yearInput.add(new Option(String(year),String(year)));
     yearInput.value=String(currentYear-1);
     for(const [v,t] of [['','Alle Status'],['Nicht versendet','Entwurf'],['Versendet','Versendet']])statusSelect.add(new Option(t,v));
     if(previousFilters.length){
      if([...objectSelect.options].some(option=>option.value===previousFilters[0]))objectSelect.value=previousFilters[0];
      if([...yearInput.options].some(option=>option.value===previousFilters[1]))yearInput.value=previousFilters[1];
      statusSelect.value=previousFilters[2];
     }
     const filters=document.createElement('div');filters.className='table-import-filters archive-filter-fields';filters.id='archiveFilterFields';
     for(const [title,el] of [['Objekt',objectSelect],['Jahr',yearInput],['Status',statusSelect]]){const label=document.createElement('label');label.className='field';el.id='archiveFilter'+title;label.htmlFor=el.id;label.append(document.createTextNode(title),el);el.setAttribute('aria-label',title);filters.append(label);}
     const summary=document.createElement('div');summary.className='archive-filter-summary';
     const results=document.createElement('div');archiveContent.append(summary,filters,results);
     const draw=()=>{
      summary.replaceChildren();
      for(const field of [objectSelect,yearInput,statusSelect]){
       const chip=document.createElement('button');chip.type='button';chip.className='contact-edit archive-filter-chip';
       chip.textContent=field.selectedOptions[0]?.textContent||'';
       chip.addEventListener('click',()=>{setArchiveFiltersOpen(true);field.focus();});summary.append(chip);
      }
      results.replaceChildren();const year=yearInput.value;
      const records=settlementArchive.filter(r=>(!year||String(r.year)===year)&&
       (!objectSelect.value||r.objectId===objectSelect.value)&&
       (!statusSelect.value||statusSelect.value===(r.sentAt?'Versendet':'Nicht versendet')));
      renderArchiveLinks(results,records,draw);
     };
     for(const el of [objectSelect,yearInput,statusSelect])el.addEventListener('change',draw);draw();
    }

    function addRentPeriod(values = {}) {
     const row = document.createElement('fieldset');
     row.className = 'form-grid tenant-rent-period';
     const legend = document.createElement('legend');
     legend.textContent = 'Mietkonditionen';
     row.append(legend);
     for (const [key, caption] of rentFields) {
      const label = document.createElement('label');
      label.className = 'field';
      const name = document.createElement('span');
      name.textContent = caption;
      const input = document.createElement('input');
      input.name = key;
      input.type = key === 'validFrom' ? 'date' : 'number';
      if (input.type === 'number') {
       input.min = '0';
       input.step = '0.01';
       input.inputMode = 'decimal';
      }
      input.value = values[key] ?? '';
      label.append(name, input);
      row.append(label);
     }
     const remove = action('×', () => {
      if (!window.confirm('Diese Mietkonditionen entfernen?')) return;
      row.remove();
      if (!rentHistory.childElementCount) addRentPeriod();
      rentHistory.lastElementChild.append(addPeriod);
      addPeriod.focus();
     });
     remove.className = 'contact-delete rent-period-delete';
     remove.setAttribute('aria-label', 'Mietkonditionen entfernen');
     remove.title = 'Mietkonditionen entfernen';
     row.append(remove);
     rentHistory.append(row);
     row.append(addPeriod);
     return row.querySelector('input');
    }

    const addPeriod = action('＋ Mietanpassung hinzufügen', () => addRentPeriod().focus());
    addPeriod.className = 'full add-rent-period';
    function syncTenancyPanel() {
     tenancyPanel.hidden = contactRole.value !== 'Mieter/in';
    }
    contactRole.addEventListener('change', syncTenancyPanel);

    function openContact(index = null) {
     editingContact = index;
     const contact = contacts[index];
     const tenancy = contact?.[contactFields.length];
     contactFields.forEach((field, i) => { field.value = contact?.[i] ?? ''; });
     companyFields.forEach(field => { field.value = contact?.[companyIndex]?.[field.name] ?? ''; });
     companyGroup.open = false;
     tenantStart.value = tenancy?.start ?? '';
     tenantEnd.value = tenancy?.end ?? '';
     tenantDeposit.value = tenancy?.deposit === undefined || tenancy.deposit === '' ? '' : Number(tenancy.deposit).toFixed(2);
     rentHistory.replaceChildren();
     for (const period of tenancy?.periods?.length ? tenancy.periods : [{}]) addRentPeriod(period);
     syncTenancyPanel();
     tenancyPanel.querySelectorAll('details').forEach(group=>group.open=false);
     renderTenantSettlementHistory(index);
     contactTitle.textContent = index === null ? 'Kontakt erfassen' : 'Kontakt bearbeiten';
     saveContact.textContent = index === null ? 'Kontakt übernehmen' : 'Änderungen speichern';
     contactStatus.textContent = '';
     setEditorDeleteTarget(removeContact, index === null ? null : contactName(contact));
     toggleContactEntry(true);
    }

    function readTenancy() {
     for(const field of [tenantStart,tenantEnd,tenantDeposit]){
      if(!field.validity.valid){field.closest('details').open=true;field.reportValidity();return null;}
     }
     if (tenantStart.value && tenantEnd.value && tenantEnd.value < tenantStart.value) {
      contactStatus.textContent = 'Das Mietende darf nicht vor dem Mietbeginn liegen.';
      tenantEnd.closest('details').open=true;tenantEnd.focus();
      return null;
     }
     const periods = [];
     const dates = new Set();
     for (const row of rentHistory.children) {
      const inputs = [...row.querySelectorAll('input')];
      if (inputs.every(input => !input.value && !input.validity.badInput)) continue;
      for (const input of inputs) {
       input.required = input.name !== 'heatingCosts';
       if(!input.validity.valid)input.closest('details').open=true;
       const valid = input.reportValidity();
       input.required = false;
       if (!valid) return null;
      }
      const effectiveDate = inputs[0].value;
      if (dates.has(effectiveDate)) {
       contactStatus.textContent = 'Für dieses Gültigkeitsdatum gibt es bereits einen Eintrag.';
       inputs[0].closest('details').open=true;inputs[0].focus();
       return null;
      }
      dates.add(effectiveDate);
      periods.push(Object.fromEntries(inputs.map(input => [input.name, input.value])));
     }
     periods.sort((first, second) => first.validFrom.localeCompare(second.validFrom));
     if(periods.some(p=>!tenantStart.value||p.validFrom<tenantStart.value||tenantEnd.value&&p.validFrom>tenantEnd.value)){contactStatus.textContent='Mietänderung muss innerhalb des Mietverhältnisses liegen.';return null;}
     return {start: tenantStart.value, end: tenantEnd.value, periods, deposit:tenantDeposit.value===''?'':Number(tenantDeposit.value).toFixed(2)};
    }

    const contactActions = document.createElement('div');
    contactActions.className = 'foot-actions';
    const contactStatus = document.createElement('span');
    contactStatus.setAttribute('role', 'status');
    const saveContact = action('Kontakt übernehmen', () => {
     contactStatus.textContent = '';
     const contact = contactFields.map(field => field.value.trim());
     const company = Object.fromEntries(companyFields.map(field => [field.name, field.value.trim()]));
     if (!contact[0] || !(contact[1] || contact[2] || company.name)) { contactRole.focus(); return; }
     if (contact[0] === 'Mieter/in') {
      const tenancy = readTenancy();
      if (!tenancy) return;
      contact.push(tenancy);
     }
     if (Object.values(company).some(Boolean)) contact[companyIndex] = company;
     const index = editingContact ?? contacts.length;
     const previous=contacts,previousLeases=savedLeases,linked=savedLeases.filter(x=>String(x.tenantId)===String(index));
     if(linked.length>1){contactStatus.textContent='Mehrere Mietverhältnisse vorhanden. Mietdaten bitte nicht über den Kontakt überschreiben.';return;}
     if(linked.length&&contact[0]!=='Mieter/in'){contactStatus.textContent='Kontakt ist einem Mietverhältnis zugeordnet.';return;}
     contacts=contacts.slice();contacts[index]=contact;
     if(linked.length){const t=contact[contactFields.length];savedLeases=savedLeases.map(x=>x.id===linked[0].id?{...x,start:t.start,end:t.end,periods:t.periods}:x);}
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){contacts=previous;savedLeases=previousLeases;contactStatus.textContent=error;return;}
     if(!saveDraft(contactStatus,'')){contacts=previous;savedLeases=previousLeases;return;}
     const returnTarget=contactReturnTarget;
     contactReturnTarget='';
     openContact(editingContact === null ? null : index);
     updateContacts();
     renderContacts();
     renderUnits();
     if(returnTarget){
      byId(returnTarget).value=String(index);
      if(returnTarget==='billingLandlord')byId('billingObjectLandlord').value=String(index);
      renderBillingContacts();
      root.querySelector('[data-page="abrechnung"]').click();setWizardStep(1);
      byId(returnTarget).closest('details').open=true;byId(returnTarget).focus();
      saveDraft(contactStatus,'');
     }
    });
    saveContact.classList.add('settlement-highlight');
    const removeContact = editorDeleteButton(() => {
     if (editingContact !== null) deleteContact(editingContact, contactName(contacts[editingContact]));
    });
    contactActions.append(removeContact, contactStatus, saveContact);
    contactCard.append(contactActions);
    const contactForm=document.createElement('div');contactForm.id='contactEntryBody';
    for(const child of [...contactCard.children])if(child!==contactTitle)contactForm.append(child);
    contactCard.append(contactForm);
    const contactToggle=document.createElement('button');contactToggle.type='button';contactToggle.className='contact-edit entry-toggle';contactToggle.setAttribute('aria-controls','contactEntryBody');
    const contactHeading=document.createElement('div');contactHeading.className='entry-heading';contactTitle.before(contactHeading);const contactHeadingText=document.createElement('div');const contactHint=document.createElement('div');contactHint.className='muted';contactHint.textContent='Mieterdaten und Verantwortliche';contactHeadingText.append(contactTitle,contactHint);contactHeading.append(contactHeadingText,contactToggle);
    function toggleContactEntry(open){contactForm.hidden=!open;contactToggle.textContent=open?'−':'+';contactToggle.setAttribute('aria-expanded',String(open));contactToggle.setAttribute('aria-label',open?'Kontakterfassung schließen':'Kontakterfassung öffnen');}
    contactToggle.addEventListener('click',()=>toggleContactEntry(contactForm.hidden));
    openContact();toggleContactEntry(false);
    byId('addContact').addEventListener('click', () => {
     contactReturnTarget='';openContact();
     contactRole.focus();
    });
    function activeArchiveMatches(predicate){return settlementArchive.filter(r=>!r.editing&&predicate(r));}
    function archiveBlockMessage(records){return 'Löschen nicht möglich: '+records.map(r=>[r.year,r.objectName,r.unit,r.tenantName].filter(Boolean).join(' · ')).join('; ');}
    function removeLeaseDependencies(predicate){
     const ids=new Set(savedLeases.filter(predicate).map(l=>l.id));
     savedLeases=savedLeases.filter(l=>!ids.has(l.id));
     settlementPayments=Object.fromEntries(Object.entries(settlementPayments).filter(([key])=>{try{return !ids.has(JSON.parse(key)[0]);}catch{return true;}}));
    }
    function masterDeleteSnapshot(){return {contacts,savedUnits,savedObjects,savedLeases,settlementPayments,modelBlocked,fields:Object.fromEntries(draftFields.map(f=>[f.id,f.value]))};}
    function commitMasterDeletion(previous,status){
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(!error)modelBlocked=false;
     if(!error&&saveDraft(status,''))return true;
     if(error)status.textContent=error;
     ({contacts,savedUnits,savedObjects,savedLeases,settlementPayments,modelBlocked}=previous);
     for(const [id,value] of Object.entries(previous.fields))if(byId(id))byId(id).value=value;
     return false;
    }
    function deleteContact(index, name) {
     const key=String(index);
     const landlordObjects=new Set(savedObjects.filter(o=>String(o.fields.objectLandlord)===key).map(o=>o.id));
     const blocked=activeArchiveMatches(r=>String(r.tenantId)===key||landlordObjects.has(r.objectId));
     if(blocked.length){contactStatus.textContent=archiveBlockMessage(blocked);return;}
     const count=savedLeases.filter(l=>String(l.tenantId)===key).length;
     if(!window.confirm('Kontakt „'+name+'“ löschen? '+count+' Mietverhältnis(se) werden entfernt. Objekte und Einheiten bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     contacts=contacts.slice();contacts[index]=null;
     removeLeaseDependencies(l=>String(l.tenantId)===key);
     savedUnits=savedUnits.map(u=>String(u.tenant)===key?{...u,tenant:''}:u);
     savedObjects=savedObjects.map(o=>({...o,fields:{...o.fields,...(String(o.fields.objectLandlord)===key?{objectLandlord:''}:{}),...(String(o.fields.objectManager)===key?{objectManager:''}:{})}}));
     for(const [id] of contactSelections){const field=byId(id);if(field.value===key)field.value='';}
     if(!commitMasterDeletion(previous,contactStatus))return;
     if(editingContact===index){openContact();toggleContactEntry(false);}
     updateContacts();renderContacts();renderUnits();renderBillingContacts();refreshPositionAllocations();byId('addContact').focus();
    }
    function renderContacts() {
     contactList.replaceChildren();
     contacts.forEach((contact, index) => {
      if (!contact) return;
      const [role, first, last] = contact;
      const label = [first,last].some(Boolean) ? [first,last,role].filter(Boolean).join(' · ') : [contactName(contact),role].join(' · ');
      const open = () => {
       contactReturnTarget='';openContact(index);
       contactRole.focus();
      };
      const edit = action(label, open);
      edit.className = 'contact-edit';
      const line = document.createElement('div');
      line.className = 'contact-row';
      line.append(edit, recordEditButton(label, open));
      contactList.append(line);
     });
     if (!contactList.childElementCount) contactList.textContent = 'Noch keine Kontakte vorhanden';
    }
    const notes = document.createElement('div');
    notes.setAttribute('role','status');
    
    const amountPattern = /^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/;
    function cents(value) {
     const cleaned = value.trim().replace(/\s*€$/, '');
     return amountPattern.test(cleaned) ? Number(cleaned.replace(/\./g, '').replace(',', '').replace('−','-')) : null;
    }
    const balanceBlocks = [...standardSections, {id:'all',title:'Endsumme WEG'}];
    const balancePanel = document.createElement('details');
    balancePanel.className='position-balance-panel';
    balancePanel.innerHTML = '<summary>Zwischen- und Endsummen mit dem Beleg abgleichen</summary>';
    const balanceFields = {};
    for (const {id,title} of balanceBlocks) {
     const group = document.createElement('fieldset');
     group.className = 'form-grid';
     const legend = document.createElement('legend');
     legend.textContent = title;
     group.append(legend);
     balanceFields[id] = ['Gesamtbetrag laut Beleg','Wohnungsbetrag laut Beleg'].map(label => {
      const field = document.createElement('label');
      field.textContent = label + ' ';
      const input = document.createElement('input');
      input.inputMode = 'decimal';
      input.placeholder = '0,00';
      const status = document.createElement('small');
      status.setAttribute('aria-live','polite');
      field.append(input, status);
      group.append(field);
      input.addEventListener('input', updateBalance);
      return {input,status};
     });
     balancePanel.append(group);
    }
    const positionTable = byId('unitReviewTable');
    const positionWrap = positionTable.closest('.position-table-wrap');
    positionWrap.after(balancePanel);
    const positionColumns = [...positionTable.tHead.rows[0].cells];
    const positionMeasure = document.createElement('canvas').getContext('2d');
    const positionObserver = new ResizeObserver(schedulePositionLayout);
    positionObserver.observe(positionWrap);
    document.fonts?.ready.then(schedulePositionLayout);
    function schedulePositionLayout() {
     if (!positionLayoutFrame) positionLayoutFrame = requestAnimationFrame(layoutPositionColumns);
    }
    function layoutPositionColumns() {
     positionLayoutFrame = 0;
     const width = positionWrap.clientWidth;
     if (!width) return;
     const measure = (element, values, extra = '') => {
      const style = getComputedStyle(element);
      positionMeasure.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
      const spacing = parseFloat(style.letterSpacing) || 0;
      return Math.max(...values.map(value => {
       const text = value + extra;
       return positionMeasure.measureText(text).width + text.length * spacing;
      }));
     };
     const rows = reviewRows();
     for (const row of rows) {
      const name = row.querySelector('.review-position');
      const key = row.querySelector('.review-key');
      name.title = name.value + (row.dataset.ocrOriginal ? ' · Original im Beleg: '+row.dataset.ocrOriginal : '');
      key.title = key.selectedOptions[0]?.textContent ?? '';
     }
     const numberColumns = [
      {index: 2, input: '.review-money', sums: '.subtotal-total,.grand-total,.section-summary-total', sample: '88.888.888,88'},
      {index: 3, input: '.review-base', sample: '8888,88'},
      {index: 4, input: '.review-share', sample: '888,88'},
      {index: 5, input: '.review-result', sums: '.subtotal-share,.grand-share,.section-summary-share', sample: '888.888,88'},
     ];
     const widths = positionColumns.map(column => Math.ceil(measure(column, [column.textContent])) + 12);
     const firstInput = rows[0]?.querySelector('.review-position') ?? positionColumns[0];
     // Keep the previous position field width, with two extra characters and tighter gaps.
     const oldMoneyMinimum = 9 * (parseFloat(getComputedStyle(positionTable).getPropertyValue('--nic-body-font-size')) || 16) + 34;
     const oldPositionWidth = .42 * (width - Math.max(.20 * width, oldMoneyMinimum) -
      Math.max(.17 * width, oldMoneyMinimum) - 36);
     const positionNames=rows.map(row=>row.querySelector('.review-position').value).filter(Boolean);
     widths[0] = Math.max(132, Math.ceil(oldPositionWidth + measure(firstInput, ['88']) - 11), Math.ceil(measure(firstInput,positionNames.length?positionNames:['Position'],'88')+70));
     widths[6] = 44;
     let widestNumberField = 0;
     for (const {index, input, sums, sample} of numberColumns) {
      const fields = rows.map(row => row.querySelector(input));
      const font = fields[0] ?? positionColumns[index];
      const values = fields.map(field => field.value);
      const suffix = sums ? ' €' : '';
      const suffixWidth = measure(font, [suffix]);
      if (sums) positionTable.style.setProperty('--position-euro-width', suffixWidth + 'px');
      let content = Math.max(measure(font, [sample], suffix), measure(font, values.length ? values : [''], (sums ? '88.' : '88') + suffix));
      if (sums) {
       for (const sum of positionTable.querySelectorAll(sums)) {
        const value = sum.textContent.replace(/ €$/, '');
        content = Math.max(content, measure(sum, [value], '88. €'));
       }
      }
      const fieldWidth = Math.ceil(content) + 20;
      widestNumberField = Math.max(widestNumberField, fieldWidth);
      widths[index] = Math.max(widths[index], fieldWidth + 12);
     }
     const spare = width - widths.reduce((sum, track) => sum + track, 0);
     const stacked = width <= 720 || spare < 0;
     positionTable.classList.toggle('position-table-stacked', stacked);
     positionTable.style.setProperty('--position-card-field-width', widestNumberField + 12 + 'px');
     if (stacked) return;
     widths[2] += Math.ceil(spare / 2);
     widths[5] += Math.floor(spare / 2);
     positionColumns.forEach((column, index) => { column.style.width = widths[index] + 'px'; });
     positionTable.style.setProperty('--position-column-tracks', widths.map(track => track + 'px').join(' '));
    }
    function updateBalance() {
     for (const {id} of balanceBlocks) {
      const rows = reviewRows().filter(row => (id === 'all' || row.dataset.category === id) &&
       (valuesOf(row)[2].trim() || valuesOf(row)[5].trim()));
      balanceFields[id].forEach(({input,status}, index) => {
       const expected = cents(input.value);
       if (expected === null) {
        status.textContent = input.value.trim() ? ' Betrag mit zwei Nachkommastellen eingeben.' : '';
        return;
       }
       const amounts = rows.map(row => cents(valuesOf(row)[index ? 5 : 2]));
       if (!amounts.length || amounts.includes(null)) {
        status.textContent = ' Abgleich offen · Beträge fehlen oder sind ungültig.';
        return;
       }
       const sum = amounts.reduce((total, value) => total + value, 0);
       const difference = sum - expected;
       status.textContent = difference === 0 ? ' Summe stimmt · ' + germanMoney(sum / 100) :
        ' Erfasst: ' + germanMoney(sum / 100) + ' · Differenz zum Beleg: ' + germanMoney(difference / 100);
      });
     }
    }
    function readBalanceReferences(text) {
     const map = [
      [/^(?:summe )?kosten nicht umlag|^summe nicht umlag/i,'nicht_umlagefaehig'],
      [/^(?:summe )?kosten umlag|^summe umlag/i,'umlagefaehig'],
      [/^summe (?:erhaltungsrücklage|zuführung)|^beiträge zur rücklage/i,'ruecklage'],
      [/^summe einnahmen/i,'einnahmen'],
      [/^abrechnungssumme\b/i,'all']
     ];
     for (const line of text.split(/\r?\n/)) {
      const match = map.find(([pattern]) => pattern.test(line.trim()));
      if (!match) continue;
      const values = [...line.matchAll(/(?<![\d.,])([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?![\d.,])(?:\s*(?:€|EUR))?/gi)];
      if (values.length !== 2) continue;
      balanceFields[match[1]].forEach(({input},i) => { if (!input.value) input.value = values[i][1]; });
      balancePanel.open = true;
     }
     updateBalance();
    }
    
    // Per-position defaults for the currently stored object, using the existing catalogue.
    const keyPanel=root.querySelector('#schluessel article');
    const mappingTitle=keyPanel.querySelector('h3');
    mappingTitle.textContent='Verteilerschlüssel je Kostenposition';
    keyPanel.querySelector('p').textContent='Übliche WEG-Verteilerschlüssel sind als Vorschlag vorbelegt. Prüfe sie anhand der WEG-Abrechnung, Beschlüsse und des Mietvertrags. Heiz- und Wasserkosten können mehrere Schlüssel benötigen; ohne Zuordnung bleibt die Objektvorgabe offen.';
    const mappingGrid=document.createElement('div');mappingGrid.className='form-grid';
    const objectKeyFields=new Map();
    const defaultObjectKeys=new Map();
    const timeMethods={days:'Kalendertage',gtz:'Gradtagszahlen',meter:'Zwischenablesung / Mieterbetrag',review:'Grundlage prüfen'};
    function defaultTimeMethod(label){
     const n=normalizedLabel(label);
     if(/heizunggrundkosten|heizungsgrundkosten/.test(n))return 'gtz';
     if(/verbrauchskosten/.test(n))return 'meter';
     if(/heiz|warmwasser/.test(n)&&!/grundkosten/.test(n))return 'review';
     return 'days';
    }
    const gtzMonths=[170,150,130,80,40,0,0,0,30,80,120,160];
    const dayMs=86400000;
    function dateDay(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return NaN;const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s?d/dayMs:NaN;}
    function gtzWeight(from,to){let sum=0;for(let day=from;day<=to;day++){const d=new Date(day*dayMs),m=d.getUTCMonth(),y=d.getUTCFullYear();sum+=m>=5&&m<=7?40/92:gtzMonths[m]/new Date(Date.UTC(y,m+1,0)).getUTCDate();}return sum;}
    function billingUnitRecord() {
     const object = objectByName(byId('objectName').value);
     return savedUnits.find(unit => unit.objectId === object?.id &&
      canonical(unit.name) === canonical(byId('reviewUnit').value));
    }
    function billingTimeline() {
     const unit = billingUnitRecord();
     const leases = savedLeases.filter(lease => lease.unitId === unit?.id)
      .sort((a, b) => a.start.localeCompare(b.start));
     if (!leases.length) return null;
     const from = dateDay(byId('wizardFrom').value), to = dateDay(byId('wizardTo').value);
     if (!Number.isFinite(from) || !Number.isFinite(to) || to < from || to - from > 3660 ||
         leases.some(lease => leaseError(lease, leases))) return [];
     const segments = [];
     let cursor = from;
     for (const lease of leases) {
      const start = Math.max(from, dateDay(lease.start));
      const end = Math.min(to, lease.end ? dateDay(lease.end) : to);
      if (start > end) continue;
      if (cursor < start) segments.push({start: cursor, end: start - 1});
      segments.push({start, end, lease});
      cursor = end + 1;
     }
     if (cursor <= to) segments.push({start: cursor, end: to});
     return segments;
    }
    function segmentDate(day) { return new Date(day * dayMs).toISOString().slice(0, 10); }
    function segmentLabel(segment) {
     return (segment.lease ? tenantLabel(segment.lease.tenantId) : 'Leerstand · Eigentümer') +
      ' · ' + segmentDate(segment.start) + ' – ' + segmentDate(segment.end);
    }
    function timePeriod(){
     const a=dateDay(byId('wizardFrom').value),b=dateDay(byId('wizardTo').value),c=dateDay(byId('tenantFrom').value),d=dateDay(byId('tenantTo').value);
     if(![a,b,c,d].every(Number.isFinite)||b<a||d<c||Math.max(a,c)>Math.min(b,d)||b-a>3660)return null;
     const start=Math.max(a,c),end=Math.min(b,d),days=end-start+1,total=b-a+1;
     return {start,end,days,total,partial:days!==total,dayFactor:days/total,gtzFactor:gtzWeight(start,end)/gtzWeight(a,b)};
    }
    function timeRow(row,period){
     const name=row.querySelector('.review-position').value,raw=row.querySelector('.review-result').value;
     const object=objectByName(byId('objectName').value),key=row.dataset.category+'|'+normalizedLabel(name);
     const allocationKey = resolvedAllocationKey(row);
     const areaHeatingCosts = /^Wohnfläche(?:\s+mit\s+WW)?$/i.test(allocationKey.trim()) &&
      defaultTimeMethod(name) === 'review';
     const objectMethod = object?.timeMapping?.[key];
     const defaultMethod = allocationKey === 'Verbrauch' ? 'meter'
      : areaHeatingCosts ? 'days'
      : defaultTimeMethod(name);
     const method = row.dataset.timeMethod || (areaHeatingCosts && objectMethod === 'review' ? defaultMethod : objectMethod || defaultMethod);
     if(!validAllocatedPosition(row))return {method,amount:null,factor:null};
     const amount=parseGermanNumber(raw);
     if(!period)return {method,amount:null,factor:null};
     if(!period.partial||row.dataset.timeBasis==='tenant')return {method,amount,factor:1};
     if(row.dataset.timeBasis!=='unit'||method==='meter'||method==='review')return {method,amount:null,factor:null};
     const factor=method==='gtz'?period.gtzFactor:period.dayFactor;
     return {method,amount:Math.round(amount*factor*100)/100,factor};
    }
    function validAllocatedPosition(row){
     const [name, , total, , , amount] = valuesOf(row);
     return !!name.trim() && validReviewNumber(amount) && (!total.trim() || validReviewNumber(total));
    }
    function timeRelevantRows(){return reviewRows().filter(r=>r.dataset.category==='umlagefaehig'&&(r.querySelector('.review-money').value.trim()||r.querySelector('.review-result').value.trim()));}
    function timeReady(){
     const p = timePeriod();
     return billingTimeline() === null && !!p && timeRelevantRows().every(r=>timeRow(r,p).amount!==null);
    }
    function renderTimeDistribution(){
     const panel=byId('timeDistribution');if(!panel)return;
     paymentEditors.clear();
     panel.replaceChildren();const p=timePeriod();
     const timeline = billingTimeline();
     const selectedTenant = byId('tenantContact').value;
     if (timeline?.length || timeline === null && selectedTenant !== '') {
      const table = document.createElement('table');
      table.className = 'table distribution-summary';
      table.setAttribute('aria-label', 'Miet- und Leerstandszeiträume');
      const header = table.createTHead().insertRow();
      for (const title of ['Name', 'Zeitraum', 'Geleistete Vorauszahlung', 'Saldo']) {
       const cell = document.createElement('th');
       cell.scope = 'col';
       cell.textContent = title;
       header.append(cell);
      }
      const rows = table.createTBody();
      const updateSummary = () => {
       if (timeline) renderDistributionSummary(rows, timeline);
       else renderManualDistributionSummary(rows, selectedTenant, p);
      };
      if (timeline?.some(segment => segment.lease)) {
       const heading = document.createElement('h4');
       heading.textContent = 'Tatsächliche Vorauszahlung korrigieren?';
       panel.append(heading);
      }
      panel.append(table);
      updateSummary();
      if (timeline) {
       renderMeterReadings(panel, timeline, updateSummary);
       return;
      }
     }
     const info=document.createElement('p');info.className='muted';panel.append(info);
     if (timeline) {
      info.textContent = 'Abrechnungszeitraum und gespeicherte Mietverhältnisse prüfen.';
      return;
     }
     if(!p){info.textContent='Bitte gültigen Abrechnungs- und Mietzeitraum eingeben.';return;}
     if(!p.partial){info.textContent='Mietzeitraum entspricht der Abrechnungsperiode. Keine zeitliche Kürzung.';return;}
     info.textContent=p.days+' von '+p.total+' Tagen · Bitte je Position bestätigen, ob der Betrag für die gesamte Abrechnungsperiode der Wohnung oder bereits für den Mieter gilt.';
     for(const row of timeRelevantRows()){
      const line=document.createElement('div');line.className='form-grid';line.style.marginBottom='12px';
      const title=document.createElement('strong');title.className='full';title.textContent=row.querySelector('.review-position').value;line.append(title);
      const basis=document.createElement('select');basis.setAttribute('aria-label','Betragsgrundlage '+title.textContent);
      for(const [v,t] of [['','Bitte auswählen'],['unit','Wohnungsbetrag gesamte Periode'],['tenant','Bereits Mieterbetrag / Zwischenablesung']])basis.add(new Option(t,v));
      basis.value=row.dataset.timeBasis||'';
      const method=document.createElement('select');method.setAttribute('aria-label','Zeitverteiler '+title.textContent);
      for(const [v,t] of Object.entries(timeMethods))method.add(new Option(t,v));
      method.value=timeRow(row,p).method;
      const result=document.createElement('p');result.className='full muted';
      function update(){const t=timeRow(row,p);result.textContent=t.amount===null?'Offen – Betragsgrundlage oder Zwischenablesung prüfen.':germanMoney(t.amount)+' · '+(t.factor*100).toLocaleString('de-DE',{maximumFractionDigits:2})+' %';}
      basis.addEventListener('change',()=>{row.dataset.timeBasis=basis.value;update();renderManualDistributionSummary(panel.querySelector('tbody'),selectedTenant,p);});
      method.addEventListener('change',()=>{row.dataset.timeMethod=method.value;update();renderManualDistributionSummary(panel.querySelector('tbody'),selectedTenant,p);});
      line.append(basis,method,result);panel.append(line);update();
     }
    }
    const mappingSources=new Map(),mappingTouched=new Set(),mappingGroups=new Map();
    const allocationKeys=['Wohnfläche','Wohneinheit','MEA','Verbrauch','Direktzuordnung','Objektfläche','Objektfläche der Verwaltungseinheit','Personenanzahl','Personentage','Stellplätze'];
    function allocationKeyLabel(key) {
     if (key === 'Wohneinheit') return 'Gleicher Anteil je Einheit';
     if (key === 'Objektfläche') return 'Objektfläche gesamt';
     if (key === 'Objektfläche der Verwaltungseinheit') return 'Objektfläche der Einheit';
     return key;
    }
    // Editable starting suggestions for WEG accounting, not binding allocation rules.
    const suggestedAllocationKey=(section,label)=>{
     const custom = customPositions.find(item => item.category === section && item.label === label);
     if (custom) return custom.key;
     if(label==='Heiz- und Wasserkosten'||label.endsWith('Verbrauchskosten'))return 'Verbrauch';
     if(label.endsWith('Grundkosten'))return 'Wohnfläche';
     if(['Rauchmelderservice','Breitbandkabelgebühren','Verwaltervergütung'].includes(label))return 'Wohneinheit';
     if(['Grundsteuer','Mahngebühren','CO₂-Gutschrift (Vermieteranteil)','CO₂-Kosten (Vermieteranteil)'].includes(label))return 'Direktzuordnung';
     if(['Kaltwasser','Abwasser / Schmutzwasser'].includes(label))return 'Verbrauch';
     if(label==='Wasser – Grundkosten')return 'Wohnfläche';
     if(label==='Erstattungen')return 'MEA'; // Provisional WEG default; use the related expense key when known.
     return 'MEA';
    };
    let mappingFieldSerial=0;
    for(const section of standardSections){
     const group=document.createElement('details');group.className='billing-group full allocation-mapping-group';
     const title=document.createElement('summary');title.textContent=section.title;group.append(title);
     const fields=document.createElement('div');fields.className='form-grid';group.append(fields);mappingGrid.append(group);
     mappingGroups.set(section.id, {group, fields});
     for(const label of section.positions) appendMappingField(section,label,fields);
    }
    function appendMappingField(section,label,fields){
      const field=document.createElement('div');field.className='field';
      const select=document.createElement('select');select.id='objectPositionKey'+mappingFieldSerial++;
      select.add(new Option('Standard wiederherstellen',''));
      for(const key of allocationKeys)select.add(new Option(allocationKeyLabel(key),key));
      select.value=suggestedAllocationKey(section.id,label);
      const caption=document.createElement('label');caption.htmlFor=select.id;caption.textContent=label;
      const source=document.createElement('small');source.className='muted';source.textContent='Standard';
      const inputRow=document.createElement('div');inputRow.className='custom-position-input-row';
      inputRow.append(select);
      const custom=customPositions.find(item=>item.category===section.id&&item.label===label);
      if(custom)source.textContent=custom.origin==='learned'?'Individuell · Angelernt':'Individuell · Manuell angelegt';
      source.style.display='block';field.append(caption,inputRow,source);fields.append(field);
      const mapKey=section.id+'|'+normalizedLabel(label);objectKeyFields.set(mapKey,select);defaultObjectKeys.set(mapKey,select.value);mappingSources.set(mapKey,source);
      select.addEventListener('change',()=>{mappingTouched.add(mapKey);source.textContent='Manuell · noch nicht gespeichert';});
      if(customPositions.some(item=>item.category===section.id&&item.label===label)){
       const remove=action('×',()=>removeCustomPosition(section,label,field,mapKey));
       remove.className='contact-delete custom-position-remove';
       remove.setAttribute('aria-label','Kostenposition '+label+' löschen');remove.title='Kostenposition löschen';
       inputRow.append(remove);
      }else{
       const spacer=document.createElement('span');spacer.className='custom-position-spacer';spacer.setAttribute('aria-hidden','true');inputRow.append(spacer);
      }
    }
    const mappingStatus=document.createElement('div');mappingStatus.setAttribute('role','status');
    function removeCustomPosition(section,label,field,mapKey){
     const record=customPositions.find(item=>item.category===section.id&&item.label===label);
     if(!record)return;
     // Keep a currently entered settlement intact: make its effective key explicit
     // before removing the catalogue default. Archived documents are not edited.
     const affected=reviewRows().filter(row=>row.dataset.category===section.id&&normalizedLabel(row.querySelector('.review-position').value)===normalizedLabel(label)&&row.querySelector('.review-key').value==='Objektvorgabe');
     const populated=affected.filter(row=>valuesOf(row).slice(2).some(value=>String(value??'').trim()));
     const matches=record=>Array.isArray(record.editData?.rows)&&record.editData.rows.some(([category,values])=>category===section.id&&normalizedLabel(String(values?.[0]??''))===normalizedLabel(label));
     const drafts=settlementArchive.filter(item=>!item.sentAt&&matches(item));
     const sent=settlementArchive.filter(item=>item.sentAt&&matches(item));
     const active=reviewRows().some(row=>row.dataset.category===section.id&&normalizedLabel(row.querySelector('.review-position').value)===normalizedLabel(label)&&valuesOf(row).slice(2).some(value=>String(value??'').trim()));
     const warning=(active||drafts.length?' Diese Kostenposition wird in einem aktuellen Entwurf verwendet. Bitte prüfe die betroffenen Abrechnungen; vorhandene Beträge bleiben erhalten.':'')+(sent.length?' Bereits versendete Abrechnungen und ihre PDFs bleiben unverändert.':'');
     if(!window.confirm('Individuelle Kostenposition „'+label+'“ aus der zukünftigen Auswahl entfernen?'+warning))return;
     const preserved=populated.map(row=>({row,select:row.querySelector('.review-key'),key:resolvedAllocationKey(row)}));
     for(const item of preserved)if(allocationKeys.includes(item.key))item.select.value=item.key;
     if(preserved.length&&!saveDraft(mappingStatus,'')){
      for(const item of preserved)item.select.value='Objektvorgabe';
      return;
     }
     const next=customPositions.filter(item=>item!==record);
     try{localStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
     catch{mappingStatus.textContent='Kostenposition konnte nicht gelöscht werden.';return;}
     customPositions=next;
     const index=section.positions.indexOf(label);
     if(index>=0)section.positions.splice(index,1);
     objectKeyFields.delete(mapKey);defaultObjectKeys.delete(mapKey);mappingSources.delete(mapKey);mappingTouched.delete(mapKey);
     field.remove();
     for(const row of affected)if(!populated.includes(row))row.remove();
     updateSubtotals();
     mappingStatus.textContent='Kostenposition „'+label+'“ aus dem Katalog gelöscht.';
    }
    function defaultMappings(){return Object.fromEntries(defaultObjectKeys);}
    function repairAllocationDefaults(object){
     const mapping=object.allocationMapping||{},sources=object.allocationSources||{};
     for(const [key,value] of defaultObjectKeys){if(!allocationKeys.includes(mapping[key])){mapping[key]=value;delete sources[key];}}
     object.allocationMapping=mapping;object.allocationSources=sources;
    }
    function loadObjectMappings(){
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     mappingTouched.clear();
     for(const [key,field] of objectKeyFields){
      field.value=object?.allocationMapping?.[key]??defaultObjectKeys.get(key)??'';
      const custom=customPositions.find(item=>item.category+'|'+normalizedLabel(item.label)===key);
      const origin=custom?(custom.origin==='learned'?'Individuell · Angelernt':'Individuell · Manuell angelegt'):'Standard';
      const assignment=({manual:'Manuelle Zuordnung',ocr:'KI/OCR-Zuordnung'})[object?.allocationSources?.[key]];
      mappingSources.get(key).textContent=origin+(assignment?' · '+assignment:'');
     }
     mappingStatus.textContent='';
    }
    byId('keyObjectSelect').addEventListener('change',loadObjectMappings);
    const mappingSave=action('Zuordnungen speichern',()=>{
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     if(!object){mappingStatus.textContent='Wähle zuerst ein gespeichertes Objekt.';return;}
     const previous=object.allocationMapping,previousSources=object.allocationSources,previousTime=object.timeMapping;
     object.allocationMapping={...defaultMappings(),...previous};
     object.allocationSources={...previousSources};
     for(const key of mappingTouched){const value=objectKeyFields.get(key).value;if(allocationKeys.includes(value)){object.allocationMapping[key]=value;object.allocationSources[key]='manual';}else{object.allocationMapping[key]=defaultObjectKeys.get(key);delete object.allocationSources[key];}}
     if(!saveDraft(mappingStatus,'Zuordnungen für '+object.fields.propertyName+' gespeichert.')){object.allocationMapping=previous;object.allocationSources=previousSources;object.timeMapping=previousTime;return;}
     loadObjectMappings();mappingStatus.textContent='Zuordnungen für '+object.fields.propertyName+' gespeichert.';
     refreshPositionAllocations();
    });mappingSave.classList.add('settlement-highlight');
    const mappingReset=action('Standard wiederherstellen',()=>{
     const object=savedObjects.find(o=>o.id===byId('keyObjectSelect').value);
     if(!object){mappingStatus.textContent='Wähle zuerst ein gespeichertes Objekt.';return;}
     if(!window.confirm('Alle Verteilerschlüssel für dieses Objekt auf Standard zurücksetzen? Der manuelle Schutz entfällt.'))return;
     const previous=object.allocationMapping,previousSources=object.allocationSources;
     const previousTime=object.timeMapping;object.allocationMapping=defaultMappings();object.allocationSources={};
     if(!saveDraft(mappingStatus,'')){object.allocationMapping=previous;object.allocationSources=previousSources;object.timeMapping=previousTime;return;}
     loadObjectMappings();mappingStatus.textContent='Standard wiederhergestellt.';refreshPositionAllocations();
    });
    const mappingActions=document.createElement('div');mappingActions.className='foot-actions';mappingActions.append(mappingStatus,mappingReset,mappingSave);
    const customEditor=document.createElement('div');
    customEditor.className='form-grid full';
    customEditor.hidden=true;
    const customName=document.createElement('input');customName.id='customPositionName';customName.maxLength=160;
    const customCategory=document.createElement('select');customCategory.id='customPositionCategory';
    for(const section of standardSections)customCategory.add(new Option(section.title,section.id));
    const customKey=document.createElement('select');customKey.id='customPositionKey';
    for(const key of allocationKeys)customKey.add(new Option(allocationKeyLabel(key),key));
    for(const [caption,input] of [['Kostenbezeichnung',customName],['Kategorie',customCategory],['Verteilerschlüssel',customKey]]){
     const field=document.createElement('div');field.className='field';
     const label=document.createElement('label');label.htmlFor=input.id;label.textContent=caption;
     field.append(label,input);customEditor.append(field);
    }
    const customStatus=document.createElement('p');customStatus.className='full';customStatus.setAttribute('role','status');
    const customSave=action('Kostenposition speichern',()=>{
     const label=customName.value.trim().replace(/\s+/g,' ');
     const section=standardSections.find(item=>item.id===customCategory.value);
     const key=customKey.value;
     if(!label||!section||!allocationKeys.includes(key)){customStatus.textContent='Bitte Bezeichnung, Kategorie und Verteilerschlüssel angeben.';return;}
     if(!normalizedLabel(label)||section.positions.some(name=>normalizedLabel(name)===normalizedLabel(label))){customStatus.textContent='Diese Kostenposition existiert bereits oder hat keine gültige Bezeichnung.';return;}
     const next=[...customPositions,{category:section.id,label,key,origin:'manual'}];
     try{localStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
     catch{customStatus.textContent='Kostenposition konnte nicht gespeichert werden.';return;}
     customPositions=next;section.positions.push(label);
     const target=mappingGroups.get(section.id);
     appendMappingField(section,label,target.fields);
     target.group.open=true;
     customEditor.hidden=true;customName.value='';customStatus.textContent='';
     mappingStatus.textContent='Individuelle Kostenposition „'+label+'“ gespeichert.';
     refreshPositionAllocations();
    });customSave.classList.add('settlement-highlight');
    const customCancel=action('Abbrechen',()=>{customEditor.hidden=true;customStatus.textContent='';});
    const customActions=document.createElement('div');customActions.className='foot-actions full';customActions.append(customCancel,customSave);
    customEditor.append(customStatus,customActions);
    const addCustomPosition=action('＋ Kostenposition hinzufügen',()=>{customEditor.hidden=!customEditor.hidden;if(!customEditor.hidden){customName.focus();customEditor.scrollIntoView({block:'nearest'});}});
    addCustomPosition.classList.add('settlement-highlight');
    addCustomPosition.style.marginInlineEnd='auto';
    mappingActions.prepend(addCustomPosition);
    keyPanel.append(mappingGrid,customEditor,mappingActions);
    function decimalFromMaster(value,htmlNumber=false){
     const v=String(value??'').trim();
     if(!v)return '';
     if(htmlNumber&&/^\d+(?:\.\d+)?$/.test(v))return v.replace('.',',');
     return validReviewNumber(v)&&parseGermanNumber(v)>=0?v:'';
    }
    function meaParts(value){
     const v=String(value??'').trim();
     const ratio=v.match(/^([^/]+)\/([^/]+)$/);
     if(ratio)return [decimalFromMaster(ratio[1]),decimalFromMaster(ratio[2])];
     const percent=v.match(/^(.+?)\s*%$/);
     if(percent)return [decimalFromMaster(percent[1]),'100'];
     return [decimalFromMaster(v),''];
    }
    function allocationValues(key){
     const val=id=>byId(id).value;
     if(key==='Objektfläche der Verwaltungseinheit')return ['',decimalFromMaster(val('billingUnitObjectArea'))];
     if(key==='Objektfläche')return [decimalFromMaster(val('billingObjectArea'),true),decimalFromMaster(val('billingUnitObjectArea'))];
     if(key==='Wohnfläche')return [decimalFromMaster(val('billingObjectArea'),true),decimalFromMaster(val('billingUnitArea'))];
     // Person counts, person-days and parking counts are document-specific; do not infer them from contacts or a parking checkbox.
     if(key==='Wohneinheit')return [decimalFromMaster(val('billingObjectUnits'),true),val('reviewUnit').trim()?'1':''];
     if(key==='MEA'){
      const [total,totalDen]=meaParts(val('billingObjectShare'));
      const [part,partDen]=meaParts(val('billingUnitShare'));
      if(totalDen&&partDen&&parseGermanNumber(totalDen)!==parseGermanNumber(partDen))return ['',''];
      if(!totalDen&&partDen&&parseGermanNumber(total)!==parseGermanNumber(partDen))return ['',''];
      if(totalDen&&!partDen)return [total,''];
      return [total,part];
     }
     if(key==='Direktzuordnung'&&val('reviewUnit').trim())return ['1','1'];
     return ['',''];
    }
    function resolvedAllocationKey(row) {
     const selectedKey = row.querySelector('.review-key').value;
     if (selectedKey !== 'Objektvorgabe') return selectedKey;
     const object = objectByName(byId('objectName').value);
     const mapKey = row.dataset.category + '|' + normalizedLabel(row.querySelector('.review-position').value);
     return object?.allocationMapping?.[mapKey] ?? defaultObjectKeys.get(mapKey) ?? '';
    }
    function applyPositionAllocation(row,keyChanged=false){
     const key = resolvedAllocationKey(row);
     const values=allocationValues(key);
     ['base','share'].forEach((name,i)=>{
      const field=row.querySelector('.review-'+name);
      if(keyChanged)delete field.dataset.manualValue;
      if(field.dataset.manualValue)return;
      if(keyChanged||!field.value.trim()||field.dataset.autoValue!==undefined){
       field.value=values[i];if(values[i])field.dataset.autoValue=values[i];else delete field.dataset.autoValue;
      }
     });
     const result=row.querySelector('.review-result');
     if(keyChanged)result.value='';
     if(result.dataset.calculated||!result.value.trim())recalculateReviewRow(row);
    }
    function refreshPositionAllocations(){
     for(const row of reviewRows())applyPositionAllocation(row);
     updateSubtotals();
    }
    const draftFields = [...root.querySelectorAll('#abrechnung input[id]:not([type=file]), #abrechnung select[id]:not(#objectMatch,#billingUnit,#billingUnitTenant), #objectDetailPanel input[id], #objectDetailPanel select[id], #schluessel select[id^=objectPositionKey]')];
    const storageKey = 'nic-settlement-draft-v1';
    let savedUnits = [];
    let savedObjects=[], savedLeases=[];
    let modelBlocked=false;
    const modelId=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
    const canonical=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
    const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const overlaps=(a,b)=>a.start<=(b.end||'9999-12-31')&&b.start<=(a.end||'9999-12-31');
    function leaseError(lease,others){
     if(!Number.isFinite(dateDay(lease.start))||lease.end&&(!Number.isFinite(dateDay(lease.end))||lease.end<lease.start))return 'Mietbeginn und Mietende prüfen.';
     if(others.some(x=>x.id!==lease.id&&x.unitId===lease.unitId&&overlaps(x,lease)))return 'Zeitliche Überschneidung in derselben Einheit.';
     const seen=new Set();
     for(const p of lease.periods||[]){
      if(!p.validFrom||p.validFrom<lease.start||lease.end&&p.validFrom>lease.end||seen.has(p.validFrom))return 'Mietänderung liegt außerhalb des Mietverhältnisses oder ist doppelt.';
      if (['coldRent', 'operatingCosts'].some(key => p[key] == null || p[key] === '' || !Number.isFinite(Number(p[key])) || Number(p[key]) < 0)) return 'Kaltmiete und Betriebskosten müssen vollständig und nicht negativ sein.';
      if (p.heatingCosts != null && (!Number.isFinite(Number(p.heatingCosts)) || Number(p.heatingCosts) < 0)) return 'Heizkosten müssen nicht negativ sein.';
      seen.add(p.validFrom);
     }return '';
    }
    function currentLease(unitId,date=todayISO()){return savedLeases.find(x=>x.unitId===unitId&&x.start<=date&&(!x.end||x.end>=date));}
    function objectByName(name){return savedObjects.find(o=>canonical(o.fields.propertyName)===canonical(name));}
    function modelError(objects,units,leases){
     for(const o of objects){const max=Number(o.fields.propertyUnits),count=units.filter(u=>u.objectId===o.id).length;if(count&&(!Number.isInteger(max)||max<1||count>max))return 'Einheitenzahl für '+o.fields.propertyName+' fehlt oder ist überschritten.';}
     for(const u of units)if(!objects.some(o=>o.id===u.objectId))return 'Einheit ohne eindeutiges Objekt.';
     for(const lease of leases){if(!units.some(u=>u.id===lease.unitId)||!contacts[Number(lease.tenantId)])return 'Mietverhältnis ohne Einheit oder Kontakt.';const error=leaseError(lease,leases);if(error)return error;}
     return '';
    }
    function setObjectOptions(select,placeholder,selected){select.replaceChildren(new Option(placeholder,''));for(const o of savedObjects)select.add(new Option(o.fields.propertyName,o.id));select.value=selected||'';}
    function propertySnapshot(){return Object.fromEntries([...root.querySelectorAll('#objectDetailPanel input[id],#objectDetailPanel select[id]')].map(f=>[f.id,f.value]));}
    let editingObjectId='';
    function editObject(o){editingObjectId=o?.id||'';byId('objectDetailTitle').textContent=o?'Objekt bearbeiten':'Objekt erfassen';for(const [id,v] of Object.entries(o?.fields||Object.fromEntries(Object.keys(propertySnapshot()).map(k=>[k,'']))))if(byId(id))byId(id).value=v;setEditorDeleteTarget(removeObject,o?.fields.propertyName??null);objectAllocationButton.hidden=!o;toggleObjectEntry(true);}
    function recordEditButton(name, callback) {
     const button = action('', callback);
     button.className = 'contact-edit record-edit';
     button.title = name + ' bearbeiten';
     button.setAttribute('aria-label', button.title);
     button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15l-1 5z"/></svg>';
     return button;
    }
    function editorDeleteButton(callback) {
     const button = recordRemoveButton('', callback);
     button.classList.add('editor-delete');
     button.hidden = true;
     return button;
    }
    function setEditorDeleteTarget(button, name) {
     button.hidden = name === null;
     button.title = name === null ? '' : name + ' löschen';
     button.setAttribute('aria-label', button.title);
    }
    const removeObject = editorDeleteButton(() => deleteObject(editingObjectId));
    byId('saveProperty').parentElement.prepend(removeObject);
    const objectAllocationButton = action('Kostenpositionen und Verteilerschlüssel', () => {
     const objectSelect = byId('keyObjectSelect');
     objectSelect.value = editingObjectId;
     loadObjectMappings();
     mappingGrid.querySelector('.allocation-mapping-group').open = true;
     root.querySelector('.settings-gear').click();
     root.querySelector('[data-settings-page="schluessel"]').click();
     objectSelect.focus();
    });
    objectAllocationButton.hidden = true;
    byId('saveProperty').before(objectAllocationButton);
    function recordRemoveButton(name,callback){
     const button=action('×',callback);button.className='contact-delete';button.setAttribute('aria-label',name+' löschen');button.title=name+' löschen';return button;
    }
    function deleteObject(id){
     const o=savedObjects.find(x=>x.id===id);if(!o)return;
     const ids=new Set(savedUnits.filter(u=>u.objectId===id).map(u=>u.id));
     const blocked=activeArchiveMatches(r=>r.objectId===id||ids.has(r.unitId));
     if(blocked.length){window.alert(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>ids.has(l.unitId)).length;
     if(!window.confirm('Objekt „'+o.fields.propertyName+'“ wirklich löschen? '+ids.size+' Einheit(en) und '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Kontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===id)for(const key of [...objectFields.map(x=>x[1]),'objectMatch','billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant','billingLandlord'])byId(key).value='';
     removeLeaseDependencies(l=>ids.has(l.unitId));
     savedUnits=savedUnits.filter(u=>!ids.has(u.id));savedObjects=savedObjects.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){window.alert(status.textContent);return;}
     if(editingObjectId===id){editObject(null);toggleObjectEntry(false);}
     if(ids.has(editingUnitId)){editUnit();toggleUnitEntry(false);}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function deleteUnit(id){
     const u=savedUnits.find(x=>x.id===id);if(!u)return;
     const blocked=activeArchiveMatches(r=>r.unitId===id);
     if(blocked.length){window.alert(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>l.unitId===id).length;
     if(!window.confirm('Einheit „'+u.name+'“ wirklich löschen? '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Mieterkontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===u.objectId&&canonical(byId('reviewUnit').value)===canonical(u.name))for(const key of ['billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant'])byId(key).value='';
     removeLeaseDependencies(l=>l.unitId===id);savedUnits=savedUnits.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){window.alert(status.textContent);return;}
     if(editingUnitId===id){editUnit();toggleUnitEntry(false);byId('addUnit').focus();}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function renderObjects(){
     const list=byId('objectOverview');list.replaceChildren();
     if(!savedObjects.length){list.textContent='Noch keine Objekte vorhanden';return;}
     for(const o of savedObjects){const row=document.createElement('div');row.className='contact-row';const link=action(o.fields.propertyName,()=>editObject(o));link.className='contact-edit';row.append(link,recordEditButton(o.fields.propertyName,()=>{editObject(o);byId('propertyName').focus();}));list.append(row);}
    }
    const objectFields = [
     ['propertyName','objectName'], ['propertyStreet','objectStreet'],
     ['propertyPostal','objectPostal'], ['propertyCity','objectCity'],
     ['propertyArea','billingObjectArea'], ['propertyUnits','billingObjectUnits'],
     ['propertyOwnershipShare','billingObjectShare'], ['objectLandlord','billingObjectLandlord']
    ];
    function refreshBillingChoices(){
     const object=objectByName(byId('objectName').value),keySelect=byId('keyObjectSelect');
     setObjectOptions(byId('objectMatch'),'Objekt auswählen',object?.id);
     const selectedKeyObject=keySelect.value||object?.id||(savedObjects.length===1?savedObjects[0].id:'');
     setObjectOptions(keySelect,'Objekt wählen',selectedKeyObject);loadObjectMappings();
     const unitSelect=byId('billingUnit');unitSelect.replaceChildren(new Option('Wohnung auswählen',''));
     for(const u of savedUnits.filter(u=>u.objectId===object?.id))unitSelect.add(new Option(u.name,u.id));
     unitSelect.value=savedUnits.find(u=>u.objectId===object?.id&&canonical(u.name)===canonical(byId('reviewUnit').value))?.id||'';
    }
    byId('objectMatch').addEventListener('change',event=>{
     const o=savedObjects.find(x=>x.id===event.target.value);if(!o)return;
     for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
     byId('billingLandlord').value=byId('billingObjectLandlord').value;
     for(const id of ['reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact'])byId(id).value='';
     refreshBillingChoices();renderBillingContacts();applyLearnedWegLabels(o);refreshPositionAllocations();
    });
    byId('billingObjectLandlord').addEventListener('change', () => {
     byId('billingLandlord').value = byId('billingObjectLandlord').value;
     renderBillingContacts();
    });
    byId('billingUnit').addEventListener('change', event => {
     const unit = savedUnits.find(item => item.id === event.target.value);
     if (!unit) return;
     for (const [id,value] of Object.entries({
      reviewUnit:unit.name, unitLocation:unit.floor, billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,
      billingUnitShare:unit.share, tenantContact:currentLease(unit.id,byId('wizardFrom').value||todayISO())?.tenantId||''
     })) byId(id).value = value ?? '';
     renderBillingContacts();refreshPositionAllocations();
    });
    function appendBillingDetails(container, entries) {
     const list = document.createElement('dl');
     list.className = 'billing-contact-fields';
     for (const [label,value] of entries) {
      const field = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value || '';
      field.append(term,detail);
      list.append(field);
     }
     container.append(list);
    }
    function renderBillingContacts() {
     const timeline = billingTimeline();
     const segment = timeline?.find(item => item.lease);
     for (const id of ['tenantContact', 'billingUnitTenant', 'tenantFrom', 'tenantTo']) {
      byId(id).disabled = timeline !== null;
     }
     if (timeline !== null) {
      byId('tenantContact').value = segment ? String(segment.lease.tenantId) : '';
      byId('tenantFrom').value = segment ? segmentDate(segment.start) : '';
      byId('tenantTo').value = segment ? segmentDate(segment.end) : '';
     }
     byId('billingUnitTenant').value = byId('tenantContact').value;
     const addTenant = byId('tenantContact').nextElementSibling;
     if (addTenant) addTenant.hidden = timeline !== null;
     byId('billingTenancySummary').textContent = timeline
      ? timeline.map(segmentLabel).join(' | ') || 'Abrechnungszeitraum prüfen.'
      : '';
     for (const [selectId,containerId] of [['tenantContact','billingTenantDetails'],['billingLandlord','billingLandlordDetails']]) {
      const container = byId(containerId);
      container.replaceChildren();
      const index = byId(selectId).value;
      const contact = index === '' ? null : contacts[Number(index)];
      for (const [title,indices] of [['Name',[1,2]],['Anschrift',[5,6,7]],['Kontakt',[3,4]],['Bankverbindung',[8,9,10,11]]]) {
       const group = document.createElement('section');
       group.className = 'billing-contact-group';
       const heading = document.createElement('h4');
       heading.className = 'section-title';
       heading.textContent = title;
       group.append(heading);
       appendBillingDetails(group,indices.map(i => [contactFields[i].previousElementSibling.textContent,contact?.[i]]));
       container.append(group);
      }
      if (selectId === 'tenantContact') {
       const tenancy = timeline === null ? contact?.[contactFields.length] : segment?.lease;
       appendBillingDetails(container,[['Mietbeginn',tenancy?.start?.split('-').reverse().join('.')],['Mietende',tenancy?.end?.split('-').reverse().join('.')]]);
       for (const period of tenancy?.periods ?? []) {
        appendBillingDetails(container,rentFields.map(([key,label]) => [label,key === 'validFrom' ?
         period[key].split('-').reverse().join('.') : period[key] && germanMoney(Number(period[key]))]));
       }
      }
     }
    }
    const billingTenancySummary = document.createElement('p');
    billingTenancySummary.id = 'billingTenancySummary';
    billingTenancySummary.className = 'mini';
    byId('billingTenantDetails').before(billingTenancySummary);
    for (const id of ['wizardFrom', 'wizardTo', 'wizardYear', 'reviewUnit', 'objectName']) {
     byId(id).addEventListener('input', renderBillingContacts);
    }
    for (const id of ['tenantContact','billingLandlord']){
     const select=byId(id),line=document.createElement('div');line.className='billing-contact-select-line';select.before(line);line.append(select);
     const add=action('+ Kontakt hinzufügen',()=>{root.querySelector('[data-page="kontakte"]').click();openContact();contactReturnTarget=id;contactRole.value=id==='tenantContact'?'Mieter/in':'Vermieter/in';syncTenancyPanel();contactRole.focus();});add.className='contact-edit';line.append(add);
     select.addEventListener('change',()=>{if(id==='billingLandlord')byId('billingObjectLandlord').value=select.value;renderBillingContacts();});
    }
    root.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{contactReturnTarget='';}));
    byId('billingUnitTenant').addEventListener('change',event => {
     byId('tenantContact').value = event.target.value;
     renderBillingContacts();
    });
    function toggleUnitEntry(open){const body=byId('unitEntryBody'),button=byId('unitEntryToggle');body.hidden=!open;button.textContent=open?'−':'+';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Einheitenerfassung schließen':'Einheitenerfassung öffnen');}
    byId('unitEntryToggle').addEventListener('click',()=>toggleUnitEntry(byId('unitEntryBody').hidden));
    let editingUnitId='';
    const leaseEditor=document.createElement('details');leaseEditor.className='billing-group';
    const leaseSummary=document.createElement('summary');leaseSummary.textContent='Mieterwechsel';leaseEditor.append(leaseSummary);
    const leaseHistory=document.createElement('div');leaseEditor.append(leaseHistory);
    const leaseForm=document.createElement('div');leaseForm.className='form-grid';leaseEditor.append(leaseForm);
    function leaseField(label,input){const f=document.createElement('label');f.className='field';f.textContent=label;f.append(input);leaseForm.append(f);return input;}
    const previousTenant=leaseField('Aktueller Mieter',document.createElement('select'));
    const previousEnd=leaseField('Mietende',document.createElement('input'));previousEnd.type='date';
    const nextTenant=leaseField('Neuer Mieter',document.createElement('select'));
    const nextStart=leaseField('Mietbeginn',document.createElement('input'));nextStart.type='date';
    const leaseStatus=document.createElement('p');leaseStatus.className='mini';leaseStatus.setAttribute('role','status');
    function tenantLabel(id){const t=contacts[Number(id)];return t?contactName(t):'Unbekannter Kontakt';}
    function refreshLeaseEditor(unit){
     leaseEditor.hidden=!unit;leaseEditor.open=false;leaseStatus.textContent='';leaseHistory.replaceChildren();
     const leases=unit?savedLeases.filter(l=>l.unitId===unit.id).sort((a,b)=>a.start.localeCompare(b.start)):[];
     previousTenant.replaceChildren(new Option('Kein bisheriges Mietverhältnis ändern',''));
     for(const l of leases){const p=document.createElement('p');p.className='mini';p.textContent=tenantLabel(l.tenantId)+' · '+l.start+' – '+(l.end||'offen');leaseHistory.append(p);previousTenant.add(new Option(p.textContent,l.id));}
     previousTenant.value=leases.at(-1)?.id||'';previousEnd.value=leases.at(-1)?.end||'';
     nextTenant.replaceChildren(new Option('Mieter auswählen',''));
     contacts.forEach((t,i)=>{if(t?.[0]==='Mieter/in')nextTenant.add(new Option(tenantLabel(i),String(i)));});nextStart.value='';
    }
    previousTenant.addEventListener('change',()=>{previousEnd.value=savedLeases.find(l=>l.id===previousTenant.value)?.end||'';});
    nextTenant.addEventListener('change',()=>{nextStart.value=nextTenant.value!==''?(contacts[Number(nextTenant.value)]?.[contactFields.length]?.start||''):'';});
    function prepareLeaseChange(unit,status){
     const fail=m=>{status.textContent=m;leaseStatus.textContent=m;return null;};const old=savedLeases.find(l=>l.id===previousTenant.value&&l.unitId===unit.id);
     const id=nextTenant.value,t=id!==''?contacts[Number(id)]:null,start=nextStart.value,end=previousEnd.value;
     if(!t||!Number.isFinite(dateDay(start)))return fail('Bitte neuen Mieter und gültigen Mietbeginn auswählen.');
     if(old&&(!Number.isFinite(dateDay(end))||end<old.start||end>=start))return fail('Das bisherige Mietverhältnis muss vor dem neuen beginnen bzw. enden.');
     if(old&&old.end&&old.end!==end)return fail('Ein bereits beendetes Mietverhältnis bitte über den Kontakt korrigieren.');
     const tenancy=t[contactFields.length]||{};
     if(tenancy.start&&tenancy.start!==start)return fail('Mietbeginn stimmt nicht mit dem Kontakt überein. Bitte dort korrigieren.');
     if(tenancy.end&&tenancy.end<start)return fail('Mietende des neuen Kontakts liegt vor Mietbeginn.');
     let candidate=savedLeases.map(l=>old&&l.id===old.id?{...l,end}:l);
     // Reopening an already recorded change must preserve the successor's identity and history.
     const matching=candidate.filter(l=>l.unitId===unit.id&&String(l.tenantId)===id&&l.start===start);
     if(matching.length>1)return fail('Mehrere identische Mietverhältnisse vorhanden. Bitte Datenbestand prüfen.');
     const successor=matching[0];
     if(successor&&successor.id===old?.id)return fail('Alter und neuer Mietvertrag dürfen nicht identisch sein.');
     if(!successor)candidate.push({id:modelId(),unitId:unit.id,tenantId:id,start,end:tenancy.end||'',periods:tenancy.periods||[]});
     const error=modelError(savedObjects,savedUnits,candidate);if(error)return fail(error);
     const nextContacts=contacts.slice();
     if(!successor){
      nextContacts[Number(id)]=t.slice();
      nextContacts[Number(id)][contactFields.length]={...tenancy,start,end:tenancy.end||'',periods:tenancy.periods||[]};
     }
     if(old&&String(old.tenantId)!==id&&savedLeases.filter(l=>String(l.tenantId)===String(old.tenantId)).length===1){
      const previousIndex=Number(old.tenantId),previousContact=contacts[previousIndex];
      if(previousContact){
       nextContacts[previousIndex]=previousContact.slice();
       nextContacts[previousIndex][contactFields.length]={...(previousContact[contactFields.length]||{}),start:old.start,end,periods:old.periods||[]};
      }
     }
     return {leases:candidate,contacts:nextContacts};
    }
    leaseEditor.append(leaseStatus);
    root.querySelector('.unit-features').after(leaseEditor);leaseEditor.hidden=true;

    const unitEditFields={unitName:'name',unitFloor:'floor',unitArea:'area',unitObjectArea:'objectArea',unitShare:'share',unitRooms:'rooms',unitGardenArea:'gardenArea'};
    const unitObjectSelect = byId('unitObjectSelect');
    const unitObjectMenu = createSectionMenu([], unitObjectSelect.getAttribute('aria-label'), id => {
     unitObjectSelect.value = id;
     unitObjectSelect.dispatchEvent(new Event('change'));
    });
    unitObjectMenu.element.classList.add('unit-object-menu');
    unitObjectSelect.after(unitObjectMenu.element);
    function editUnit(unit=null){
     editingUnitId=unit?.id||'';toggleUnitEntry(true);
     if (unit) {
      unitObjectSelect.value = unit.objectId;
      unitObjectMenu.setActive(unitObjectSelect.value);
     }
     for(const [id,key] of Object.entries(unitEditFields))byId(id).value=unit?.[key]??'';
     for(const [id,key] of [['unitBalcony','balcony'],['unitCellar','cellar'],['unitParking','parking']])byId(id).checked=!!unit?.[key];
     const lease=unit?currentLease(unit.id):null;
     byId('unitTenant').value=lease?String(lease.tenantId):'';
     byId('unitTenant').disabled=!!unit&&savedLeases.some(l=>l.unitId===unit.id);
     byId('saveUnit').textContent=unit?'Änderungen speichern':'Einheit übernehmen';
     byId('unitName').closest('article').querySelector('h3').textContent=unit?'Einheit bearbeiten':'Einheit erfassen';
     setEditorDeleteTarget(removeUnit, unit?.name ?? null);
     byId('unitSaveStatus').hidden=true;
     root.querySelector('.unit-features').open=false;
     refreshLeaseEditor(unit);
    }
    const removeUnit = editorDeleteButton(() => deleteUnit(editingUnitId));
    byId('saveUnit').before(removeUnit);
    const unitRows=byId('unitRows'),unitOverviewTable=unitRows.closest('table'),unitOverviewCard=unitOverviewTable.closest('article');
    const mobileUnits=document.createElement('div');mobileUnits.className='mobile-unit-overview';
    const mobileUnitTools=document.createElement('div');mobileUnitTools.className='mobile-unit-tools';
    const mobileUnitCount=document.createElement('span');mobileUnitCount.className='mini';
    const mobileUnitSearchToggle=action('',()=>{mobileUnitSearch.hidden=!mobileUnitSearch.hidden;mobileUnitSearchToggle.setAttribute('aria-expanded',String(!mobileUnitSearch.hidden));if(!mobileUnitSearch.hidden)mobileUnitSearch.focus();});
    mobileUnitSearchToggle.className='contact-edit';mobileUnitSearchToggle.setAttribute('aria-label','Einheiten suchen');mobileUnitSearchToggle.setAttribute('aria-expanded','false');
    mobileUnitSearchToggle.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
    const mobileUnitFilterToggle=action('',()=>{mobileUnitFilters.hidden=!mobileUnitFilters.hidden;mobileUnitFilterToggle.setAttribute('aria-expanded',String(!mobileUnitFilters.hidden));});
    mobileUnitFilterToggle.className='contact-edit';mobileUnitFilterToggle.setAttribute('aria-label','Einheiten filtern');mobileUnitFilterToggle.setAttribute('aria-expanded','false');
    mobileUnitFilterToggle.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>';
    const mobileUnitSearch=document.createElement('input');mobileUnitSearch.type='search';mobileUnitSearch.placeholder='Einheit oder Mieter suchen';mobileUnitSearch.setAttribute('aria-label','Einheiten suchen');mobileUnitSearch.hidden=true;
    const mobileUnitFilters=document.createElement('div');mobileUnitFilters.className='mobile-unit-filters';mobileUnitFilters.hidden=true;
    const mobileUnitFloor=document.createElement('select'),mobileUnitStatus=document.createElement('select');
    mobileUnitFloor.setAttribute('aria-label','Etage / Lage');mobileUnitStatus.setAttribute('aria-label','Vermietungsstatus');
    for(const [value,label] of [['','Alle Mietstatus'],['rented','Vermietet'],['vacant','Nicht aktuell vermietet']])mobileUnitStatus.add(new Option(label,value));
    for(const [label,control] of [['Etage / Lage',mobileUnitFloor],['Vermietungsstatus',mobileUnitStatus]]){const field=document.createElement('label');field.className='field';field.append(document.createTextNode(label),control);mobileUnitFilters.append(field);}
    const mobileUnitList=document.createElement('div');mobileUnitList.className='mobile-unit-list';
    mobileUnitTools.append(mobileUnitCount,mobileUnitSearchToggle,mobileUnitFilterToggle);
    mobileUnits.append(mobileUnitTools,mobileUnitSearch,mobileUnitFilters,mobileUnitList);unitOverviewTable.after(mobileUnits);unitOverviewCard.classList.add('unit-overview-card');
    let mobileUnitData=[],mobileOpenUnit='';
    function renderMobileUnitList(){
     const q=mobileUnitSearch.value.trim().toLocaleLowerCase('de');
     const filtered=mobileUnitData.filter(u=>{const lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;return (!q||[u.name,u.floor,contact?contactName(contact):''].some(v=>String(v??'').toLocaleLowerCase('de').includes(q)))&&(!mobileUnitFloor.value||String(u.floor??'')===mobileUnitFloor.value)&&(!mobileUnitStatus.value||(mobileUnitStatus.value==='rented'?!!lease:!lease));});
     mobileUnitCount.textContent=(filtered.length===mobileUnitData.length?String(filtered.length):filtered.length+' von '+mobileUnitData.length)+' '+(mobileUnitData.length===1?'Einheit':'Einheiten');
     mobileUnitList.replaceChildren();
     for(const u of filtered){
      const entry=document.createElement('div');entry.className='mobile-unit-entry';
      const head=document.createElement('div');head.className='mobile-unit-entry-head';
      const lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;
      const toggle=document.createElement('button');toggle.type='button';toggle.className='contact-edit mobile-unit-toggle';toggle.setAttribute('aria-expanded',String(mobileOpenUnit===u.id));
      const title=document.createElement('span');title.textContent=u.name;const mark=document.createElement('span');mark.className='mobile-unit-mark';mark.setAttribute('aria-hidden','true');mark.textContent=mobileOpenUnit===u.id?'−':'+';
      toggle.append(title,mark);
      toggle.addEventListener('click',()=>{mobileOpenUnit=mobileOpenUnit===u.id?'':u.id;renderMobileUnitList();const active=Array.from(mobileUnitList.querySelectorAll('.mobile-unit-toggle')).find(b=>b.dataset.unitId===u.id);active?.focus({preventScroll:true});});toggle.dataset.unitId=u.id;
      const edit=recordEditButton(u.name,()=>{editUnit(u);byId('unitName').focus();});
      head.append(toggle,edit);entry.append(head);
      if(mobileOpenUnit===u.id){
       const detail=document.createElement('dl');detail.className='mobile-unit-detail';
       for(const [label,value] of [['Etage / Lage',u.floor],['Fläche',u.area?u.area+' m²':''],['MEA',u.share],['Mieter/in',contact?contactName(contact):'Nicht zugeordnet']]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value||'–';detail.append(dt,dd);}
       entry.append(detail);
      }
      mobileUnitList.append(entry);
     }
     if(!filtered.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=mobileUnitData.length?'Keine passenden Einheiten.':'Noch keine Einheiten erfasst.';mobileUnitList.append(empty);}
    }
    mobileUnitSearch.addEventListener('input',renderMobileUnitList);mobileUnitFloor.addEventListener('change',renderMobileUnitList);mobileUnitStatus.addEventListener('change',renderMobileUnitList);
    function renderUnits(){
     const select=byId('unitObjectSelect'),previous=select.value;
     setObjectOptions(select,'Objekt wählen',savedObjects.some(o=>o.id===previous)?previous:(savedObjects[0]?.id||''));
     unitObjectMenu.replaceItems(Array.from(select.options, option => [option.value, option.text]));
     unitObjectMenu.setActive(select.value);
     const units=savedUnits.filter(u=>u.objectId===select.value),rows=byId('unitRows');
     rows.replaceChildren();
     for(const u of units){
      const row=rows.insertRow(),lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;
      const edit=action(u.name,()=>{editUnit(u);byId('unitName').focus();});edit.className='contact-edit';row.insertCell().append(edit);
      for(const v of [u.floor,u.area?u.area+' m²':'',u.share,contact?contactName(contact):''])row.insertCell().textContent=v||'';
      const cell=row.insertCell();cell.className='record-edit-cell';cell.append(recordEditButton(u.name,()=>{editUnit(u);byId('unitName').focus();}));
     }
     if(!units.length){const cell=rows.insertRow().insertCell();cell.colSpan=6;cell.textContent='Noch keine Einheiten erfasst.';}
     mobileUnitData=units.slice().sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}));
     const previousFloor=mobileUnitFloor.value;mobileUnitFloor.replaceChildren(new Option('Alle Etagen',''));
     for(const floor of [...new Set(units.map(u=>String(u.floor??'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{numeric:true})))mobileUnitFloor.add(new Option(floor,floor));
     if(Array.from(mobileUnitFloor.options).some(option=>option.value===previousFloor))mobileUnitFloor.value=previousFloor;
     if(!units.some(u=>u.id===mobileOpenUnit))mobileOpenUnit='';
     renderMobileUnitList();
     byId('unitCount').textContent=units.length;byId('rentedCount').textContent=units.filter(u=>currentLease(u.id)).length;
     renderObjects();refreshBillingChoices();
    }
    function openUnitsPage(){
     const selected=byId('unitObjectSelect').value;const firstUnit=savedUnits.filter(u=>!selected||u.objectId===selected).sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}))[0];
     editUnit(firstUnit);
     renderUnits();
    }
    byId('unitObjectSelect').addEventListener('change',()=>{openUnitsPage();});
    byId('addObject').addEventListener('click',()=>editObject(null));
    byId('addUnit').addEventListener('click', () => {editUnit();byId('unitName').focus();});
    byId('saveUnit').addEventListener('click', () => {
     const status = byId('unitSaveStatus');
     status.hidden = false;
     if (!byId('unitObjectSelect').value) {
      status.textContent = 'Speichere zuerst ein Objekt mit einer Bezeichnung.';
      return;
     }
     const unit = {name:byId('unitName').value.trim(), floor:byId('unitFloor').value.trim(),
      area:byId('unitArea').value.trim(),objectArea:byId('unitObjectArea').value.trim(), share:byId('unitShare').value.trim(), tenant:byId('unitTenant').value,
      rooms:byId('unitRooms').value, gardenArea:byId('unitGardenArea').value,
      balcony:byId('unitBalcony').checked, cellar:byId('unitCellar').checked, parking:byId('unitParking').checked};
     if (!unit.name) {
      status.textContent = 'Gib eine Bezeichnung für die Einheit ein.';
      byId('unitName').focus();
      return;
     }
     const objectId=byId('unitObjectSelect').value,existing=savedUnits.find(u=>u.objectId===objectId&&canonical(u.name)===canonical(unit.name));
     const previous=savedUnits,previousLeases=savedLeases,previousContacts=contacts;
     const edited=savedUnits.find(u=>u.id===editingUnitId);
     if(editingUnitId&&(!edited||edited.objectId!==objectId)){status.textContent='Einheit nicht mehr vorhanden oder Objekt geändert.';return;}
     unit.id=edited?.id||modelId();unit.objectId=objectId;
     if(existing&&existing.id!==unit.id){status.textContent='Einheit bereits vorhanden. Kein automatisches Überschreiben.';return;}
     let nextLeases=[...savedLeases];
     const pendingChange=edited&&(nextTenant.value!==''||nextStart.value!==''||previousEnd.value!==(savedLeases.find(l=>l.id===previousTenant.value)?.end||''));
     if(pendingChange){const change=prepareLeaseChange(edited,status);if(!change)return;nextLeases=change.leases;contacts=change.contacts;}
     const linked=edited&&savedLeases.some(l=>l.unitId===edited.id);
     if(linked)unit.tenant=edited.tenant||'';
     if(!linked&&!pendingChange&&unit.tenant!==''){
      const t=contacts[Number(unit.tenant)]?.[contactFields.length];
      if(!t?.start){status.textContent='Bitte zuerst Mietbeginn beim Kontakt erfassen.';return;}
      nextLeases.push({id:modelId(),unitId:unit.id,tenantId:unit.tenant,start:t.start,end:t.end||'',periods:t.periods||[]});
     }
     savedUnits=edited?savedUnits.map(u=>u.id===edited.id?{...u,...unit}:u):[...savedUnits,unit];savedLeases=nextLeases;
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;status.textContent=error;return;}
     const billingMatches=edited&&objectByName(byId('objectName').value)?.id===objectId&&canonical(byId('reviewUnit').value)===canonical(edited.name);
     const oldBilling={};
     if(billingMatches)for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,billingUnitShare:unit.share})){oldBilling[id]=byId(id).value;byId(id).value=value;}
     if(!saveDraft(status,'')){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;for(const [id,value] of Object.entries(oldBilling))byId(id).value=value;return;}
     if(pendingChange){updateContacts();renderContacts();}editUnit();toggleUnitEntry(false);renderUnits();if(billingMatches){renderBillingContacts();refreshPositionAllocations();}
    });
    function saveBillingMasterData(){
     const status=byId('billingMasterStatus');
     status.classList.remove('billing-master-error');
     const fail=message=>{status.textContent=message;return false;};
     const fields=Object.fromEntries(objectFields.map(([source,target])=>[source,byId(target).value.trim()]));
     fields.objectLandlord=byId('billingLandlord').value||fields.objectLandlord;
     const name=byId('reviewUnit').value.trim();
     if(!fields.propertyName||!name||!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1)return fail('Bitte zuerst die fehlenden Daten erfassen: Objektbezeichnung, Anzahl der Wohneinheiten und Wohnungsbezeichnung.');
     if(fields.objectLandlord==='')return fail('Bitte zuerst die Vermieterdaten erfassen. Wähle einen Vermieter aus oder lege einen Kontakt an.');
     const o=objectByName(fields.propertyName);
     if(byId('objectMatch').value&&byId('objectMatch').value!==o?.id)return fail('Objektbezeichnung stimmt nicht mit der Auswahl überein.');
     const objectId=o?.id||modelId();
     const u=savedUnits.find(x=>x.objectId===objectId&&canonical(x.name)===canonical(name));
     if(byId('billingUnit').value&&byId('billingUnit').value!==u?.id)return fail('Wohnungsbezeichnung stimmt nicht mit der Auswahl überein.');
     const unit={id:u?.id||modelId(),objectId,name,floor:byId('unitLocation').value.trim(),area:byId('billingUnitArea').value.trim(),objectArea:byId('billingUnitObjectArea').value.trim(),share:byId('billingUnitShare').value.trim(),tenant:'',rooms:'',gardenArea:'',balcony:false,cellar:false,parking:false};
     const previous=[savedObjects,savedUnits];
     // Billing may register a new object or unit. Tenancies are managed in Units.
     if(!o)savedObjects=[...savedObjects,{id:objectId,fields,allocationMapping:defaultMappings()}];
     if(!u)savedUnits=[...savedUnits,unit];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error||!saveDraft(status,'Stammdaten und Abrechnungsangaben gespeichert.')){[savedObjects,savedUnits]=previous;if(error)return fail(error);return false;}
     renderUnits();renderBillingContacts();return true;
    }
    let settlementPayments = {};
    function saveDraft(status, message, resetBilling = false) {
     try {
      if(modelBlocked){status.textContent='Altdatenkonflikt: Speicherung gesperrt. Bitte Daten prüfen.';return false;}
      localStorage.setItem(storageKey, JSON.stringify({
       modelVersion:2, ocrImportAudit:resetBilling?null:ocrImportAudit, objects:savedObjects, leases:savedLeases, settlementPayments, manualTemplatePrepared: !resetBilling && manualTemplatePrepared,
       fields: Object.fromEntries(draftFields.filter(field=>!field.id.startsWith('objectPositionKey') && (!resetBilling || !field.closest('#abrechnung'))).map(field => [field.id, field.value])),
       references: resetBilling ? {} : Object.fromEntries(Object.entries(balanceFields).map(([key, fields]) => [key, fields.map(field => field.input.value)])),
       contacts, units: savedUnits, rows: resetBilling ? [] : reviewRows().map(row => [row.dataset.category, valuesOf(row), positionFields.filter(field => row.querySelector(".review-" + field).getAttribute("aria-invalid") === "true"),{basis:row.dataset.timeBasis||'',method:row.dataset.timeMethod||'',meter:JSON.parse(row.dataset.meter||'{}'),ocrOriginal:row.dataset.ocrOriginal||'',ocrInitial:row.dataset.ocrInitial||'',ocrValues:JSON.parse(row.dataset.ocrValues||'null'),note:row.querySelector('.review-note').value.trim(),autoFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.autoValue!==undefined),manualFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.manualValue),calculated:row.querySelector('.review-result').dataset.calculated==='true'}])
      }));
      status.textContent = message;
      return true;
     } catch { status.textContent = 'Der Browser konnte die Angaben nicht speichern.'; return false; }
    }

    const exportPage = root.getElementById('datenexport');
    const exportStatus = exportPage.querySelector('[role="status"]');
    for (const [key, download, empty] of [
     ['master', exportMasterData, 'Keine gespeicherten Objekt- oder Kundendaten vorhanden.'],
     ['archive', exportSettlementData, 'Keine gespeicherten Mieterabrechnungen vorhanden.']
    ]) {
     exportPage.querySelector('[data-export="'+key+'"]').addEventListener('click', () => {
      try { exportStatus.textContent = download() ? '' : empty; }
      catch { exportStatus.textContent = 'Die Excel-Datei konnte nicht erstellt werden.'; }
     });
    }

    // Local table import: CSV and unencrypted OOXML XLSX; no external service.
    const importTargetGroups = [
     ['Kontakte – Mieterdaten', [
      ['tenantName', "Mieter/in", ['mietername','mieter','name des mieters']],
      ['firstName', "Vorname", ['vorname']],
      ['lastName', "Nachname", ['nachname','firmenname']],
      ['phone', "Telefon", ['telefon','telefonnummer']],
      ['email', "E-Mail", ['e-mail','email']],
      ['tenantStreet', "Straße und Hausnummer" + ' (Straße oder vollständige Anschrift)', ['mieter straße','mieter strasse']],
      ['tenantHouse', "Straße und Hausnummer" + ' (nur Hausnummer)', ['mieter hausnummer']],
      ['tenantPostal', "Postleitzahl", ['mieter postleitzahl','mieter plz']],
      ['tenantCity', "Ort", ['mieter ort']],
      ['start', "Mietbeginn", ['mietbeginn','vertragsbeginn','einzug']],
      ['end', "Mietende", ['mietende','vertragsende','auszug']],
      ['validFrom', rentFields.find(([key]) => key === 'validFrom')[1], ['letzte mietänderung','gültig ab']],
      ['coldRent', rentFields.find(([key]) => key === 'coldRent')[1], ['kaltmiete (netto)','kaltmiete','nettokaltmiete','grundmiete']],
      ['operatingCosts', rentFields.find(([key]) => key === 'operatingCosts')[1], ['betriebskosten (netto)','betriebskosten','betriebskostenvorauszahlung']],
      ['heatingCosts', rentFields.find(([key]) => key === 'heatingCosts')[1], ['heizkosten (netto)','heizkosten','heizkostenvorauszahlung']],
      ['deposit', "Mietkaution (€)", ['mietkaution','kaution']],
     ]],
     ['Objekte', [
      ['objectName', "Objektbezeichnung · WEG + Straße", ['objekt','objektbezeichnung','liegenschaft']],
      ['objectArea', "Objektfläche Gesamt (m²)", ['gesamtfläche','objektfläche gesamt','objektfläche gesamt (m²)']],
      ['objectShare', "Eigentumsanteile Gesamt", ['gesamteigentumsanteile','eigentumsanteile gesamt']],
      ['objectUnits', "Anzahl Wohneinheiten", ['anzahl wohneinheiten','anzahl einheiten','wohneinheiten gesamt']],
      ['objectStreet', "Straße und Hausnummer" + ' (Straße oder vollständige Anschrift)', ['straße','strasse','anschrift']],
      ['houseNumber', "Straße und Hausnummer" + ' (nur Hausnummer)', ['hausnummer','hausnr']],
      ['objectPostal', "Postleitzahl", ['plz','postleitzahl']],
      ['objectCity', "Ort", ['ort','stadt']],
     ]],
     ['Einheiten', [
      ['reviewUnit', "Bezeichnung der Wohnungseinheit", ['einheit','wohnung','wohnungsnummer','bezeichnung der wohnungseinheit']],
      ['unitLocation', "Etage / Lagezusatz", ['etage','lage','geschoss']],
      ['billingUnitArea', "Wohnfläche", ['wohnfläche','wohnflaeche','wohnungsfläche','wohnfläche (m²)']],
      ['billingUnitObjectArea', "Objektfläche der Einheit (m²)", ['objektfläche der einheit','objektfläche der einheit (m²)','objektflaeche der einheit']],
      ['billingUnitShare', "Eigentumsanteil", ['mea','eigentumsanteil','miteigentumsanteil']],
      ['rooms', "Anzahl Zimmer", ['anzahl zimmer','zimmer']],
      ['gardenArea', "Garten-Nutzfläche", ['garten-nutzfläche','gartenfläche']],
     ]],
     ['Mieterabrechnung', [
      ['wizardYear', "Abrechnungsjahr", ['abrechnungsjahr']],
      ['position', "Position", ['kostenposition','position','kostenart']],
      ['key', "Verteilerschlüssel", ['verteilerschlüssel','umlagenschlüssel']],
      ['money', "Gesamtbetrag", ['gesamtbetrag','verteilungsrelevanter betrag']],
      ['base', "Gesamtverteiler", ['gesamtverteiler']],
      ['share', "Ihr Anteil", ['ihr anteil','wohnungsanteil']],
      ['result', "Ihr Betrag", ['ihr betrag','wohnungsbetrag']],
     ]],
    ];
    const importTargets = [['','Nicht importieren',[]], ...importTargetGroups.flatMap(([, fields]) => fields)];
    const normImport=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
    const importGuess=v=>importTargets.find(t=>t[2].includes(normImport(v)))?.[0]||'';
    const xmlNodes=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
    async function readXlsx(file){
     const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer), files=new Map();
     let end=bytes.length-22;
     while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
     if(end<0||view.getUint32(end,true)!==0x06054b50)throw Error('Keine gültige XLSX-Datei.');
     let offset=view.getUint32(end+16,true), count=view.getUint16(end+10,true);
     if(count>3000)throw Error('Zu viele Excel-Dateibestandteile.');
     for(let n=0;n<count;n++){
      if(view.getUint32(offset,true)!==0x02014b50)throw Error('Ungültiges Excel-Archiv.');
      const method=view.getUint16(offset+10,true), size=view.getUint32(offset+20,true), rawSize=view.getUint32(offset+24,true), nameSize=view.getUint16(offset+28,true), extra=view.getUint16(offset+30,true), comment=view.getUint16(offset+32,true), loc=view.getUint32(offset+42,true);
      const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+nameSize));
      if(rawSize>20000000)throw Error('Excel-Datei zu groß.');
      files.set(name,{method,size,loc});offset+=46+nameSize+extra+comment;
     }
     async function read(name){
      const f=files.get(name);if(!f)return '';
      const at=f.loc+30+view.getUint16(f.loc+26,true)+view.getUint16(f.loc+28,true);
      const data=bytes.slice(at,at+f.size);
      if(f.method===0)return new TextDecoder().decode(data);
      if(f.method!==8||typeof DecompressionStream==='undefined')throw Error('Excel-Entpacken wird in diesem Browser nicht unterstützt. Bitte CSV verwenden.');
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
     }
     const parse=t=>new DOMParser().parseFromString(t,'application/xml');
     const shared=xmlNodes(parse(await read('xl/sharedStrings.xml')),'si').map(si=>xmlNodes(si,'t').map(t=>t.textContent).join(''));
     const workbook=parse(await read('xl/workbook.xml')), sheet=xmlNodes(workbook,'sheet')[0];
     const rid=sheet?.getAttribute('r:id');
     const rel=xmlNodes(parse(await read('xl/_rels/workbook.xml.rels')),'Relationship').find(x=>x.getAttribute('Id')===rid);
     const target=rel?.getAttribute('Target')||'worksheets/sheet1.xml';
     const path=target.startsWith('/')?target.slice(1):'xl/'+target;
     const doc=parse(await read(path));
     if(!xmlNodes(doc,'sheetData').length)throw Error('Kein lesbares Tabellenblatt gefunden.');
     return xmlNodes(doc,'row').map(row=>{
      const vals=[];
      for(const cell of xmlNodes(row,'c')){
       const ref=cell.getAttribute('r')||'', letters=ref.match(/^[A-Z]+/)?.[0]||'A';
       const index=[...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
       if(index>500)throw Error('Zu viele Spalten.');
       const raw=xmlNodes(cell,'v')[0]?.textContent||'', type=cell.getAttribute('t');
       vals[index]=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?xmlNodes(cell,'t').map(x=>x.textContent).join(''):raw;
      }return Array.from(vals,v=>v??'');
     });
    }
    function parseCsv(input){
     const src=input.replace(/^\uFEFF/,'');
     function split(delimiter){
      let rows=[],row=[],value='',quoted=false;
      for(let i=0;i<src.length;i++){
       const c=src[i];
       if(c==='"'){if(quoted&&src[i+1]==='"'){value+='"';i++;}else quoted=!quoted;}
       else if(!quoted&&c===delimiter){row.push(value);value='';}
       else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&src[i+1]==='\n')i++;row.push(value);rows.push(row);row=[];value='';}
       else value+=c;
      }if(quoted)throw Error('CSV enthält ein nicht geschlossenes Anführungszeichen.');
      row.push(value);rows.push(row);return rows;
     }
     let best, score = -1;
     for (const delimiter of [';', ',', '\t']) {
      const rows = split(delimiter);
      const widths = new Map();
      for (const row of rows.slice(0, 25)) {
       if (row.length > 1) widths.set(row.length, (widths.get(row.length) || 0) + 1);
      }
      const headerMatches = rows.slice(0, 25).reduce((max, row) =>
       Math.max(max, new Set(row.map(importGuess).filter(Boolean)).size), 0);
      const candidate = headerMatches * 100 + Math.max(0, ...widths.values());
      if (candidate > score) { best = rows; score = candidate; }
     }
     return best;
    }
    function importDate(v){
     const t=String(v||'').trim(),m=t.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
     const iso = m ? m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0') : t;
     if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return Number.isFinite(dateDay(iso)) ? iso : '';
     if(/^\d{5}(?:\.\d+)?$/.test(t))return new Date(Date.UTC(1899,11,30)+Math.floor(Number(t))*86400000).toISOString().slice(0,10);
     return '';
    }
    function importNumber(value, sourceType = 'de') {
     const text = String(value ?? '').trim().replace(/\s*€$/, '').replace(/\s/g, '').replace('−', '-');
     if (sourceType === 'xlsx' && /^-?\d+(?:\.\d+)?$/.test(text)) return text;
     if (/^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(text)) return text.replace(/\./g, '').replace(',', '.');
     return text;
    }
    const importFile=byId('wegUploadInput');
    // XLSX download: standalone OOXML writer using stored ZIP entries.
    const masterHeaders=['Objektkennung','Objektbezeichnung','Straße','Hausnummer','Postleitzahl','Ort','Anzahl Wohneinheiten','Gesamtfläche','Gesamteigentumsanteile','Einheitenkennung','Wohnungsnummer','Etage','Wohnfläche','Objektfläche der Einheit','Eigentumsanteil','Anzahl Zimmer','Gartenfläche','Mieterkennung','Anrede','Vorname','Nachname','Telefon','E-Mail','Mieter Straße','Mieter Hausnummer','Mieter Postleitzahl','Mieter Ort','Mietbeginn','Mietende','Gültig ab','Kaltmiete','Betriebskosten','Heizkosten','Mietkaution','Zählernummer','Zählerart','Raum','Maßeinheit'];
    const masterGroups=[['Objektdaten',9,'344B65'],['Einheitendaten',8,'25638B'],['Mieterdaten',10,'28715B'],['Mietverhältnis',7,'946516'],['Zählerdaten (optional)',4,'68548B']];
    const xEsc=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
    const xCol=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
    function xZip(entries){
      const enc=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
      const crc=bytes=>{let v=0xffffffff;for(const b of bytes){v^=b;for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0);}return (v^0xffffffff)>>>0;};
      for(const [name,value] of Object.entries(entries)){
        const n=enc.encode(name),b=enc.encode(value),sum=crc(b),h=new Uint8Array(30),d=new DataView(h.buffer),q=new Uint8Array(46),e=new DataView(q.buffer);
        d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);
        e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,sum,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
        chunks.push(h,n,b);central.push(q,n);offset+=h.length+n.length+b.length;centralSize+=q.length+n.length;
      }
      const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length/2,true);d.setUint16(10,central.length/2,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
      return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    }
    function downloadWorkbook(filename,headers,groups,data,instructions,extra){
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
      const cell=(v,i,r,s=0)=>'<c r="'+xCol(i)+r+'" s="'+s+'"'+(typeof v==='number'?'><v>'+v+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xEsc(v)+'</t></is></c>');
      let at=0,top='',merges=[],styles=[],idx=[];
      groups.forEach(([name,count,color],g)=>{top+=cell(name,at,1,g+1);if(count>1)merges.push('<mergeCell ref="'+xCol(at)+'1:'+xCol(at+count-1)+'1"/>');for(let i=0;i<count;i++)idx.push(g+1);at+=count;styles.push(color);});
      const sheet='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+headers.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(18,h.length+4)+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+top+'</row><row r="2">'+headers.map((h,i)=>cell(h,i,2,idx[i])).join('')+'</row>'+data.map((row,j)=>'<row r="'+(j+3)+'">'+row.map((v,i)=>cell(v,i,j+3)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A2:'+xCol(headers.length-1)+Math.max(3,data.length+2)+'"/><mergeCells count="'+merges.length+'">'+merges.join('')+'</mergeCells></worksheet>';
      const extraSheet = extra && '<worksheet xmlns="'+ns+'"><cols>'+extra.headers.map((header,i)=>
       '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(20,header.length+4)+'" customWidth="1"/>').join('')+
       '</cols><sheetData><row r="1">'+extra.headers.map((header,i)=>cell(header,i,1,1)).join('')+'</row>'+
       extra.rows.map((row,j)=>'<row r="'+(j+2)+'">'+row.map((value,i)=>cell(value,i,j+2)).join('')+'</row>').join('')+
       '</sheetData><autoFilter ref="A1:'+xCol(extra.headers.length-1)+Math.max(1,extra.rows.length+1)+'"/></worksheet>';
      const guide='<worksheet xmlns="'+ns+'"><cols><col min="1" max="1" width="100" customWidth="1"/></cols><sheetData>'+instructions.map((v,i)=>'<row r="'+(i+1)+'">'+cell(v,0,i+1,i===0?1:0)+'</row>').join('')+'</sheetData></worksheet>';
      const style='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="'+(styles.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+styles.map(v=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+v+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="'+(styles.length+1)+'"><xf fontId="0" fillId="0" borderId="0" xfId="0"/>'+styles.map((v,i)=>'<xf fontId="1" fillId="'+(i+2)+'" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>').join('')+'</cellXfs></styleSheet>';
      const blob=xZip({'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>','_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Daten" sheetId="1" r:id="rId1"/><sheet name="'+xEsc(extra?.name ?? 'Anleitung')+'" sheetId="2" r:id="rId2"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':style,'xl/worksheets/sheet1.xml':sheet,'xl/worksheets/sheet2.xml':extraSheet ?? guide});
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function exportNumber(value, localized = false) {
     const text = String(value ?? '').trim();
     if (!text || text === 'Offen') return '';
     const number = localized || text.includes(',') ? parseGermanNumber(text) : Number(text);
     return Number.isFinite(number) ? number : text;
    }
    function exportAddress(value) {
     const text = String(value ?? '').trim();
     return text.match(/^(.*?)[ ,]+(\d+\s*[a-z]?(?:\s*[-–/]\s*\d+\s*[a-z]?)?)$/i)?.slice(1) ?? [text, ''];
    }
    function exportMasterData() {
     const rows = savedObjects.flatMap(object => {
      const f = object.fields;
      const property = [object.id, f.propertyName, ...exportAddress(f.propertyStreet), f.propertyPostal, f.propertyCity,
       ...[f.propertyUnits, f.propertyArea, f.propertyOwnershipShare].map(value => exportNumber(value))];
      const units = savedUnits.filter(unit => unit.objectId === object.id);
      if (!units.length) return [property];
      return units.flatMap(unit => {
       const base = [...property, unit.id, unit.name, unit.floor,
        ...[unit.area, unit.objectArea, unit.share, unit.rooms, unit.gardenArea].map(value => exportNumber(value))];
       const leases = savedLeases.filter(lease => lease.unitId === unit.id);
       if (!leases.length) return [base];
       return leases.flatMap(lease => {
        const contact = contacts[Number(lease.tenantId)] ?? [];
        const tenant = [String(lease.tenantId), '', contact[1], contact[2], contact[3], contact[4],
         ...exportAddress(contact[5]), contact[6], contact[7], lease.start, lease.end];
        const periods = lease.periods?.length ? lease.periods : [{}];
        return periods.map(period => [...base, ...tenant, period.validFrom,
         ...[period.coldRent, period.operatingCosts, period.heatingCosts, contact[contactFields.length]?.deposit]
          .map(value => exportNumber(value))]);
       });
      });
     });
     const customers = contacts.flatMap((contact, index) => {
      if (!contact?.[0]) return [];
      const company = contact[companyIndex] ?? {};
      return [[String(index), ...contact.slice(0, 12), company.name, company.taxNumber, company.taxId, company.hra, company.hrb,
       exportNumber(contact[contactFields.length]?.deposit)]];
     });
     if (!rows.length && !customers.length) return false;
     downloadWorkbook('ImmoCheck_Objekt_und_Kundendaten.xlsx', masterHeaders, masterGroups, rows, [], {
      name: 'Kontakte',
      headers: ['Kontaktkennung', 'Kontaktrolle', 'Vorname', 'Name', 'Telefon', 'E-Mail', 'Straße und Hausnummer',
       'Postleitzahl', 'Ort', 'Kontoinhaber/in', 'Kreditinstitut', 'IBAN', 'BIC', 'Firma', 'Steuer-Nr.', 'Steuer-ID', 'HRA', 'HRB', 'Mietkaution'],
      rows: customers
     });
     return true;
    }
    function exportSettlementData() {
     const records = JSON.parse(localStorage.getItem(archiveKey) || '[]');
     if (!records.length) return false;
     const details = [];
     const rows = orderedArchive(records).map((record, index) => {
      const key = index + 1;
      const report = record.report ? restoreReportNode(record.report) : null;
      const totals = report?.querySelector('.settlement-totals');
      const readTotals = !record.leaseId || !totals ? [] : [...totals.querySelectorAll('dd')].map(node => exportNumber(node.textContent, true));
      const [cost, advance] = readTotals;
      const balance = typeof cost === 'number' && typeof advance === 'number' ? (Math.round(advance * 100) - Math.round(cost * 100)) / 100 : '';
      let part = '';
      for (const element of report?.querySelector('.tenant-content')?.children ?? []) {
       if (element.matches('p') && element.textContent.includes('Abrechnungszeitraum:')) part = element.textContent;
       if (!element.matches('table')) continue;
       for (const row of element.querySelectorAll('tbody tr:not(.total)')) {
        const [position, note, allocation, total, base, share, amount] = [...row.cells].map(cell => cell.textContent);
        details.push([key, part, element.previousElementSibling?.textContent, position, note, allocation,
         ...[total, base, share, amount].map(value => exportNumber(value, true))]);
       }
      }
      const role = record.leaseId ? 'Mieter/in' : 'Vermieter/in';
      return [key, record.objectId, record.objectName, record.unitId, record.unit, exportNumber(record.year), role,
       record.tenantName, record.periodStart, record.periodEnd, settlementStatus(record), record.savedAt, record.sentAt, cost, advance, balance];
     });
     const headers = ['Nr.', 'Objektkennung', 'Objektbezeichnung', 'Einheitenkennung', 'Wohnungseinheit', 'Abrechnungsjahr',
      'Rolle', 'Name', 'Zeitraum von', 'Zeitraum bis', 'Status', 'Gespeichert am', 'Versendet am',
      'Gesamtkosten (€)', 'Vorauszahlung (€)', 'Saldo (€)'];
     const groups = [['Objekt und Einheit', 5, '344B65'], ['Abrechnung', 8, '28715B'], ['Beträge', 3, '946516']];
     downloadWorkbook('ImmoCheck_Mieterabrechnungsdaten.xlsx', headers, groups, rows, [], {
      name: 'Kostenpositionen',
      headers: ['Abrechnungs-Nr.', 'Abrechnungsabschnitt', 'Kostengruppe', 'Position', 'Hinweis', 'Schlüssel',
       'Gesamtkosten (€)', 'Gesamtanteil', 'Ihr Anteil', 'Ihr Betrag (€)'],
      rows: details
     });
     return true;
    }
    const masterGuide=['ImmoCheck | Importanleitung','Die Musterzeile vor dem Upload überschreiben oder löschen.','Eine Zeile pro Einheit und Mieter; beide Kopfzeilen unverändert lassen.','Objektkennung und Anschrift bei allen Einheiten desselben Objekts identisch angeben.','Einheitenkennung innerhalb des Objekts eindeutig vergeben; Wohnungsnummer als Text belassen.','Vorname, Nachname, Anschrift, Telefon und E-Mail möglichst vollständig erfassen.','Datumsangaben als JJJJ-MM-TT, Mietende bei laufendem Vertrag leer lassen. Beträge in Euro, Flächen in m².'];
    const templateLink=document.createElement('a');templateLink.href='#';templateLink.textContent='Objekt- und Mieterdaten';templateLink.addEventListener('click',event=>{event.preventDefault();downloadWorkbook('ImmoCheck_Objekt_und_Mieterdaten.xlsx',masterHeaders,masterGroups,[['OBJ-001','WEG – Musterstraße','Musterstraße','12','20095','Hamburg',12,840,10000,'WE-001','092','2. OG links',70,70,833,3,0,'MI-001','Herr','Max','Mustermann','040 000000','max.mustermann@example.com','Musterstraße','12','20095','Hamburg','2025-01-01','','2025-01-01',750,150,90,2250,'MUSTER-001','Kaltwasser','Bad','m³']],masterGuide);});
    const templateIntro=wizardPanels[0].querySelector('.wizard-intro');if(templateIntro){templateIntro.append(document.createTextNode(' Importvorlage: '),templateLink);}

    const importPanel=document.createElement('section');importPanel.className='card table-import-panel';importPanel.hidden=true;
    wizardPanels[0].append(importPanel);
    const importLogKey='nic-settlement-import-logs-v1';
    let importLogs=[];try{const stored=JSON.parse(localStorage.getItem(importLogKey)||'[]');if(Array.isArray(stored))importLogs=stored.slice(0,10);}catch{}
    const logSection=document.createElement('section');logSection.className='import-log-section';
    const logHead=document.createElement('div');logHead.className='entry-heading';
    const logTitle=document.createElement('h3');logTitle.textContent='Importprotokolle';
    const logList=document.createElement('div');logList.id='settlementImportLogs';logList.hidden=true;
    const logToggle=action('+',()=>{logList.hidden=!logList.hidden;logToggle.textContent=logList.hidden?'+':'−';logToggle.setAttribute('aria-expanded',String(!logList.hidden));});
    logToggle.className='contact-edit entry-toggle';logToggle.setAttribute('aria-label','Importprotokolle ein- oder ausblenden');logToggle.setAttribute('aria-controls',logList.id);logToggle.setAttribute('aria-expanded','false');
    logHead.append(logTitle,logToggle);logSection.append(logHead,logList);importPanel.before(logSection);
    function saveImportLogs(next){try{localStorage.setItem(importLogKey,JSON.stringify(next));importLogs=next;renderImportLogs();return true;}catch{notes.textContent='Importprotokoll konnte nicht gespeichert werden.';return false;}}
    function importLogName(filename){
     const now=new Date(),pad=n=>String(n).padStart(2,'0');
     return 'Import '+now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+' '+pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds())+' '+filename;
    }
    function downloadImportLog(text){
     const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='Importprotokoll.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function recordImportLog(st,accepted,rejected){
     return saveImportLogs([{id:modelId(),name:importLogName(st.filename),type:'table',accepted,rejected},...importLogs].slice(0,10));
    }
    function renderImportLogs(){
     logList.replaceChildren();
     if(!importLogs.length){logList.append(makeImportEl('p','Noch keine Importprotokolle vorhanden.','muted'));return;}
     for(const log of importLogs){
      const entry=makeImportEl('div',undefined,'import-log-entry'),row=makeImportEl('div',undefined,'contact-row'),detail=makeImportEl('div',undefined,'import-log-detail');detail.hidden=!(log.type==='ocr'&&log.id===activeOcrLogId);
      const link=action(log.name,()=>{detail.hidden=!detail.hidden;link.setAttribute('aria-expanded',String(!detail.hidden));});link.className='contact-edit';link.setAttribute('aria-expanded',String(!detail.hidden));
      const remove=recordRemoveButton(log.name,()=>{if(window.confirm('Importprotokoll wirklich löschen?')){if(log.id===activeOcrLogId){activeOcrLogId=null;ocrImportAudit=null;saveDraft(notes,'');}saveImportLogs(importLogs.filter(x=>x.id!==log.id));}});
      row.append(link,remove);entry.append(row,detail);
      if(log.type==='ocr'&&log.audit){appendOcrLogDetail(detail,log.audit);}else{
      const reportLines=[log.name];
      for(const [title,records] of [['Importiert',log.accepted||[]],['Nicht importiert',log.rejected||[]]]){
       reportLines.push(title+' ('+records.length+')');
       detail.append(makeImportEl('h4',title+' ('+records.length+')'));
       for(const item of records){const line=[item.line?'Zeile '+item.line:'',item.object,item.unit,item.tenant,item.period,item.reason].filter(Boolean).join(' · ');detail.append(makeImportEl('p',line));reportLines.push(line);}
      }
      detail.append(action('Importprotokoll herunterladen',()=>downloadImportLog(reportLines.join('\n'))));}
      logList.append(entry);
     }
    }
    renderImportLogs();
    let importState=null;
    function makeImportEl(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;}
    function drawImport(){
     const st=importState;if(!st)return;
     importPanel.replaceChildren();
     const heading=makeImportEl('div',undefined,'split');heading.append(makeImportEl('h3','Import Excel / CSV'),makeImportEl('span',st.filename,'muted'));importPanel.append(heading);
     const filters=makeImportEl('div',undefined,'table-import-filters'), filterDefs=[['objectName','Objekt'],['status','Mietstatus'],['reviewUnit','Einheit']];
     function indexFor(key){return key==='status'?st.headers.findIndex(h=>normImport(h)==='mietstatus'):st.mapping.indexOf(key);}
     const filterControls=[];
     for(const [key,label] of filterDefs){
      const index=indexFor(key);if(index<0)continue;
      const field=makeImportEl('label',label,'field'),sel=document.createElement('select');sel.add(new Option('Alle',''));
      for(const val of [...new Set(st.rows.map(r=>r[index]).filter(Boolean))].sort())sel.add(new Option(val,val));
      sel.value=st.filters[key]||'';sel.addEventListener('change',()=>{st.filters[key]=sel.value;refresh();});field.append(sel);filters.append(field);filterControls.push([key,index,sel]);
     }
     const yearField=makeImportEl('label','Abrechnungsjahr','field'),year=document.createElement('input');year.type='number';year.placeholder='Alle Jahre';year.value=st.year||'';year.addEventListener('input',()=>{st.year=year.value;refresh();});yearField.append(year);filters.append(yearField);
     const searchField=makeImportEl('label','Suchen','field'),search=document.createElement('input');search.type='search';search.value=st.search||'';search.addEventListener('input',()=>{st.search=search.value;refresh();});searchField.append(search);filters.append(searchField);
     importPanel.append(filters);
     const stats=makeImportEl('p',undefined,'muted');importPanel.append(stats);
     const rowsBox=makeImportEl('div',undefined,'table-import-rows');importPanel.append(rowsBox);
     const mapTable=makeImportEl('table',undefined,'table table-import-map');
     const head=mapTable.createTHead().insertRow();for(const label of ['Tabellenfeld','Beispielwert','ImmoCheck-Feld','Status'])head.append(makeImportEl('th',label));
     const body=mapTable.createTBody(), examples=[];
     st.headers.forEach((label,i)=>{
      const tr=body.insertRow();tr.insertCell().textContent=label;
      const sample=tr.insertCell();examples.push(sample);
      const sel=document.createElement('select');sel.setAttribute('aria-label','Zuordnung '+label);
      sel.add(new Option('Nicht importieren', ''));
      for (const [label, fields] of importTargetGroups) {
       const group = document.createElement('optgroup');
       group.label = label;
       for (const [key, title] of fields) group.append(new Option(label + ' · ' + title, key));
       sel.append(group);
      }
      sel.value=st.mapping[i];tr.insertCell().append(sel);
      const state=tr.insertCell();const update=()=>{state.textContent=sel.value?'Zugeordnet':'Nicht importiert';state.className=sel.value?'import-mapped':'muted';};
      sel.addEventListener('change',()=>{st.mapping[i]=sel.value;update();drawImport();});update();
     });
     importPanel.append(mapTable,makeImportEl('p','Nicht erkannte Felder werden angezeigt, aber nicht importiert. Die Zuordnung kann manuell geändert werden.','muted'));
     const status=makeImportEl('p','');status.setAttribute('role','status');
     const actions=makeImportEl('div',undefined,'foot-actions');
     const cancel=action('Abbrechen',()=>clearImportTransient());
     const reset=action('Zurücksetzen',()=>{st.mapping=st.headers.map(importGuess);st.filters={};st.year='';st.search='';st.selected.clear();drawImport();});
     const template=action('Zuordnung speichern',()=>{try{localStorage.setItem('nic-import-map-v2:'+JSON.stringify(st.headers),JSON.stringify(st.mapping));status.textContent='Zuordnung lokal gespeichert.';}catch{status.textContent='Zuordnung konnte nicht gespeichert werden.';}});
     const apply=action('Import übernehmen',()=>applyImport(st,status));apply.classList.add('settlement-highlight');actions.append(cancel,reset,template,apply);importPanel.append(actions,status);
     function refresh(){
      const visible=st.rows.map((row,i)=>({row,i})).filter(({row})=>{
       if(filterControls.some(([key,index,sel])=>sel.value&&row[index]!==sel.value))return false;
       if(st.search&&!row.some(v=>normImport(v).includes(normImport(st.search))))return false;
       if(/^\d{4}$/.test(st.year||'')){
        const from=importDate(row[indexFor('start')]),to=importDate(row[indexFor('end')]),yi=indexFor('wizardYear');
        if(yi>=0&&row[yi]&&row[yi]!==st.year)return false;
        if(from&&from>st.year+'-12-31'||to&&to<st.year+'-01-01')return false;
       }return true;
      });
      stats.textContent=st.rows.length+' Datensätze erkannt · '+st.excluded+' Zeilen ausgeschlossen · '+visible.length+' sichtbar · '+visible.filter(x=>st.selected.has(x.i)).length+' ausgewählt';
      rowsBox.replaceChildren();
      const all=makeImportEl('label',' Sichtbare auswählen','import-row-select'),cb=document.createElement('input');cb.type='checkbox';cb.checked=!!visible.length&&visible.every(x=>st.selected.has(x.i));cb.addEventListener('change',()=>{for(const x of visible)cb.checked?st.selected.add(x.i):st.selected.delete(x.i);refresh();});all.prepend(cb);rowsBox.append(all);
      for(const {row,i} of visible){
       const label=makeImportEl('label', [row[indexFor('objectName')],row[indexFor('reviewUnit')],row[indexFor('tenantName')],row[indexFor('position')]].filter(Boolean).join(' · ')||'Datensatz '+(i+1),'import-row-select');
       const check=document.createElement('input');check.type='checkbox';check.checked=st.selected.has(i);check.addEventListener('change',()=>{check.checked?st.selected.add(i):st.selected.delete(i);refresh();});label.prepend(check);rowsBox.append(label);
      }
      st.visible=visible.map(x=>x.i);const sample=visible[0]?.row||[];examples.forEach((el,i)=>el.textContent=sample[i]||'');
     }refresh();
    }
    function importObjectKey(d){return JSON.stringify([d.objectName,d.objectPostal,d.objectCity,d.objectStreet,d.houseNumber].map(canonical));}
    function importUnitKey(d){return canonical(d.reviewUnit);}
    function importObjectFields(data, sourceType) {
     const values = {
      propertyName: data.objectName,
      propertyStreet: [data.objectStreet, data.houseNumber].filter(Boolean).join(' '),
      propertyPostal: data.objectPostal,
      propertyCity: data.objectCity,
      propertyUnits: importNumber(data.objectUnits, sourceType),
      propertyArea: importNumber(data.objectArea, sourceType),
      propertyOwnershipShare: importNumber(data.objectShare, sourceType)
     };
     return Object.fromEntries(Object.entries(values).filter(([, value]) => value?.trim()));
    }
    function chooseImportTargets(st,data,chosen){
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     const title=makeImportEl('h3','Objekte und Einheiten zuordnen');
     const intro=makeImportEl('p','Prüfe die Zuordnung und entscheide bei bestehenden Objekten, ob die Objektstammdaten aktualisiert werden sollen.','muted');
     const content=makeImportEl('div'),error=makeImportEl('p');error.setAttribute('role','status');
     const actions=makeImportEl('div',undefined,'foot-actions');
     const cancel=action('Zurück',()=>dialog.close()),confirm=action('Zuordnung bestätigen',validate);confirm.classList.add('settlement-highlight');
     actions.append(cancel,confirm);dialog.append(title,intro,content,error,actions);root.append(dialog);
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     const groups=new Map();
     for(const d of data){const key=importObjectKey(d);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);}
     const controls=[];
     const address=o=>[o.fields.propertyStreet,o.fields.propertyPostal,o.fields.propertyCity].filter(Boolean).join(', ');
     const addrMatch=(d,o)=>{
      const postal=canonical(d.objectPostal),city=canonical(d.objectCity),street=canonical([d.objectStreet,d.houseNumber].filter(Boolean).join(' '));
      const p=canonical(o.fields.propertyPostal),c=canonical(o.fields.propertyCity),s=canonical(o.fields.propertyStreet);
      if(postal&&p&&postal!==p||city&&c&&city!==c||street&&s&&street!==s)return -1;
      return (postal&&postal===p?2:0)+(city&&city===c?2:0)+(street&&street===s?5:0)+(canonical(d.objectName)===canonical(o.fields.propertyName)?4:0);
     };
     function field(parent,label,el){const wrap=makeImportEl('label',label,'field');wrap.append(el);parent.append(wrap);return el;}
     for(const [key,rows] of groups){
      const d=rows[0],section=makeImportEl('section',undefined,'import-assignment-group');
      const objectHeading=makeImportEl('div',undefined,'import-object-heading');objectHeading.append(makeImportEl('h4',d.objectName||'Objekt aus Datei'),makeImportEl('p',[d.objectStreet,d.houseNumber,d.objectPostal,d.objectCity].filter(Boolean).join(' '),'muted'));section.append(objectHeading);
      const select=document.createElement('select');select.add(new Option('Bitte Objekt auswählen',''));
      const ranked=savedObjects.map(o=>({o,score:addrMatch(d,o)})).sort((a,b)=>b.score-a.score);
      for(const {o,score} of ranked)select.add(new Option((score>=4?'Vorschlag: ':'')+o.fields.propertyName+' · '+address(o),o.id));
      select.add(new Option('Neues Objekt anlegen','__new__'));
      const top=ranked.filter(x=>x.score>=4);
      if (top.length === 1) select.value = top[0].o.id;
      else if (!top.length && d.objectName && !objectByName(d.objectName)) select.value = '__new__';
      field(section,'Vorhandenes oder neues Objekt',select);
      const update = document.createElement('select');
      update.add(new Option('Bitte auswählen', ''));
      update.add(new Option('Ja, Objektstammdaten aktualisieren', 'update'));
      update.add(new Option('Nein, Objektstammdaten beibehalten', 'keep'));
      field(section,'Vorhandene Objektstammdaten aktualisieren?',update);
      const newFields=makeImportEl('div',undefined,'form-grid');
      const name=document.createElement('input');name.value=d.objectName||'';field(newFields,'Objektbezeichnung',name);
      const max=document.createElement('input');max.type='number';max.min='1';max.step='1';max.value=d.objectUnits||'';field(newFields,'Tatsächliche Anzahl Wohneinheiten',max);
      section.append(newFields);
      const unitsArea=makeImportEl('div');section.append(unitsArea);content.append(section);
      const control={key,rows,select,update,name,max,units:[]};controls.push(control);
      function renderUnitChoices(){
       newFields.hidden=select.value!=='__new__';
       update.parentElement.hidden=!select.value||select.value==='__new__';
       update.value='';
       unitsArea.replaceChildren();control.units=[];
       if(!select.value)return;
       const unique=new Map();for(const row of rows){const k=importUnitKey(row);if(!unique.has(k))unique.set(k,row);}
       for(const [k,row] of unique){
        const unitSelect=document.createElement('select');unitSelect.add(new Option('Bitte Einheit auswählen',''));
        const candidates=savedUnits.filter(u=>u.objectId===select.value);
        const exact=candidates.filter(u=>canonical(u.name)===k);
        for(const u of candidates)unitSelect.add(new Option(u.name+(u.floor?' · '+u.floor:'')+(u.area?' · '+u.area+' m²':''),u.id));
        unitSelect.add(new Option('Neue Einheit anlegen','__new__'));
        if(exact.length===1)unitSelect.value=exact[0].id;else if(!exact.length&&row.reviewUnit)unitSelect.value='__new__';
        const rowBox=makeImportEl('div',undefined,'form-grid');
        field(rowBox,'Einheit aus Datei: '+(row.reviewUnit||'Nicht erkannt'),unitSelect);
        const unitName=document.createElement('input');unitName.value=row.reviewUnit||'';field(rowBox,'Bezeichnung der neuen Einheit',unitName);
        const sync=()=>{unitName.parentElement.hidden=unitSelect.value!=='__new__';};unitSelect.addEventListener('change',sync);sync();
        unitsArea.append(rowBox);control.units.push({key:k,select:unitSelect,name:unitName});
       }
      }
      select.addEventListener('change',renderUnitChoices);renderUnitChoices();
     }
     function validate(){
      error.textContent='';const objects=new Map(),units=new Map(),newNames=new Set();
      for(const c of controls){
       if(!c.select.value){error.textContent='Bitte jedes Objekt zuordnen.';return;}
       const d=c.rows[0],create=c.select.value==='__new__';
       let target;
       if(create){
        const name=c.name.value.trim(),max=Number(c.max.value);
        if(!name||!Number.isInteger(max)||max<1){error.textContent='Bitte Objektbezeichnung und tatsächliche Anzahl Wohneinheiten eingeben.';return;}
        if(objectByName(name)||newNames.has(canonical(name))){error.textContent='Objektbezeichnung bereits vorhanden. Bitte vorhandenes Objekt auswählen oder eindeutige Bezeichnung verwenden.';return;}
        newNames.add(canonical(name));
        target = {id:modelId(), create:true, fields:{
         ...importObjectFields(d, st.sourceType), propertyName:name, propertyUnits:String(max)
        }};
       } else {
        const existing = savedObjects.find(o => o.id === c.select.value);
        if (!existing) { error.textContent = 'Objekt nicht mehr vorhanden.'; return; }
        if (!c.update.value) {
         error.textContent = 'Bitte entscheide, ob die Stammdaten für „' + existing.fields.propertyName + '“ aktualisiert werden sollen.';
         c.update.focus();return;
        }
        const updates = c.update.value === 'update' ? importObjectFields(d, st.sourceType) : {};
        const propertyName = updates.propertyName || existing.fields.propertyName;
        if (savedObjects.some(o => o.id !== existing.id && canonical(o.fields.propertyName) === canonical(propertyName))) {
         error.textContent = 'Die Objektbezeichnung „' + propertyName + '“ ist bereits vergeben.';return;
        }
        target = {...existing, update:c.update.value === 'update', fields:{...existing.fields, ...updates}};
       }
       objects.set(c.key,target);
       for(const u of c.units){
        if(!u.select.value){error.textContent='Bitte jede Einheit zuordnen.';return;}
        let unit;
        if(u.select.value==='__new__'){
         const name=u.name.value.trim();if(!name){error.textContent='Bitte Bezeichnung der neuen Einheit eingeben.';return;}
         const existing=savedUnits.find(x=>x.objectId===target.id&&canonical(x.name)===canonical(name));
         if(existing){error.textContent='Einheit bereits vorhanden. Bitte vorhandene Einheit auswählen.';return;}
         const duplicate=[...units.values()].find(x=>x.objectId===target.id&&canonical(x.name)===canonical(name));
         unit=duplicate||{id:modelId(),objectId:target.id,name,create:true};
        }else{unit=savedUnits.find(x=>x.id===u.select.value&&x.objectId===target.id);if(!unit){error.textContent='Einheit gehört nicht zum gewählten Objekt.';return;}}
        units.set(JSON.stringify([c.key,u.key]),unit);
       }
      }
      for(const target of objects.values()){
       const count=savedUnits.filter(u=>u.objectId===target.id).length+new Set([...units.values()].filter(u=>u.objectId===target.id&&u.create).map(u=>u.id)).size;
       const max=Number(target.fields.propertyUnits);
       if(!Number.isInteger(max)||max<1||count>max){error.textContent=target.fields.propertyName+': '+count+' Einheiten nach Import, maximal '+(max||'nicht hinterlegt')+'. Bitte Zuordnung oder Objektstammdaten korrigieren.';return;}
      }
      if (dialog.open) dialog.close();
      else dialog.remove();
      const progress=document.createElement('dialog');progress.className='card import-progress-dialog';progress.setAttribute('aria-label','Importstatus');const message=makeImportEl('p','Der Import wird jetzt durchgeführt!');message.setAttribute('role','status');progress.append(message);root.append(progress);progress.addEventListener('cancel',event=>event.preventDefault());progress.addEventListener('close',()=>progress.remove(),{once:true});progress.showModal();
      // Start after the browser has painted the modal. Keep its original message
      // visible for five seconds, or until a longer import actually finishes.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
       const shownAt=performance.now();
       let failure='';
       try{applyImport(st,st.assignmentStatus,{objects,units,chosen});if(importState===st)failure=st.assignmentStatus.textContent||'Import konnte nicht abgeschlossen werden.';}
       catch(error){console.error(error);failure='Import konnte nicht abgeschlossen werden.';}
       setTimeout(()=>{if(!progress.open)return;if(failure){message.textContent=failure;const close=action('Schließen',()=>progress.close());progress.append(close);close.focus();}else progress.close();},Math.max(0,5000-(performance.now()-shownAt)));
      }));
     }
     if (controls.every(control => control.select.value === '__new__')) validate();
     if (dialog.isConnected && !dialog.open) dialog.showModal();
    }
    function applyImport(st,status,assignment=null){
     if(st!==importState)return;
     const chosen=st.visible.filter(i=>st.selected.has(i));
     if(!chosen.length){status.textContent='Wähle mindestens einen Datensatz aus.';return;}
     const used=st.mapping.filter(Boolean);if(new Set(used).size!==used.length){status.textContent='Bitte jedes Zielfeld nur einmal zuordnen.';return;}
     const data=chosen.map(i=>Object.fromEntries(st.mapping.flatMap((key,j)=>key?[[key,st.rows[i][j]||'']]:[])));
     const positions=data.every(d=>d.position);
     const readNumber = value => importNumber(value, st.sourceType);

     if(positions){
      const seen = new Set();
      const updates = [];
      for(const d of data){
       const original=String(d.position).trim();
       const candidates=standardSections.map(section=>({section,match:wegLabelMatch(validateWegPositionName(cleanWegPositionName(original),section.id),section.id)})).filter(({section,match})=>section.positions.includes(match.name));
       const matches=candidates.map(x=>x.section);
       const canonicalName=candidates.length===1?candidates[0].match.name:original;
       const name=normalizedLabel(canonicalName);
       if(matches.length!==1 || seen.has(name)){
        status.textContent='Unbekannte, doppelte oder nicht eindeutige Kostenposition: '+d.position+'.';
        return;
       }
       seen.add(name);
       if(d.key&&!allocationKeys.includes(d.key)){status.textContent='Unbekannter Verteilerschlüssel: '+d.key;return;}
       const values = Object.fromEntries(['money','base','share','result'].filter(key=>d[key]).map(key=>[key,readNumber(d[key]).replace('.',',')]));
       if(!values.money || Object.values(values).some(value=>!validReviewNumber(value))){
        status.textContent='Ungültiger Betrag oder Verteiler für '+d.position+'.';
        return;
       }
       updates.push({section:matches[0],name:canonicalName,original,values:d.key ? {...values,key:d.key} : values});
      }
      for(const {section,name,original,values} of updates){
       const row = insertPosition(section.id, name);
       row.dataset.ocrOriginal=original;row.dataset.ocrInitial=name;attachWegLabelReview(row);
       setPositionSectionExpanded(section.id, true);
       for(const [key,value] of Object.entries(values)){
        const field=row.querySelector('.review-'+key);field.value=value;
        if(key==='base'||key==='share'){delete field.dataset.autoValue;field.dataset.manualValue='true';}
       }
       if (!values.result) {
        row.querySelector('.review-result').value = '';
        recalculateReviewRow(row);
       }
       else delete row.querySelector('.review-result').dataset.calculated;
      }
      updateSubtotals();if(!saveDraft(status,''))return;
      recordImportLog(st,data.map((d,i)=>({line:st.sourceLines?.[chosen[i]],reason:d.position+' übernommen'})),[]);clearImportTransient();completeWizardStep(0);setWizardStep(1,true);return;
     }
     if(!assignment){st.assignmentStatus=status;chooseImportTargets(st,data,chosen);return;}
     if(JSON.stringify(chosen)!==JSON.stringify(assignment.chosen)){status.textContent='Auswahl wurde geändert. Bitte erneut zuordnen.';return;}
     // Validate the complete batch before committing any master data.
     if(modelBlocked){status.textContent='Altdatenkonflikt: Import gesperrt.';return;}
     const oldContacts=contacts,oldObjects=savedObjects,oldUnits=savedUnits,oldLeases=savedLeases;
     contacts=structuredClone(contacts);savedObjects=structuredClone(savedObjects);savedUnits=structuredClone(savedUnits);savedLeases=structuredClone(savedLeases);
     const fail=message=>{contacts=oldContacts;savedObjects=oldObjects;savedUnits=oldUnits;savedLeases=oldLeases;status.textContent=message;};
     let added=0,firstImported=null;const rejected=[], accepted=[], importedObjects=new Set(), importedUnits=new Set();
     for(const [i,d] of data.entries()){
      const prefix='Datensatz '+(chosen[i]+1)+': ';
      const rowState=structuredClone([contacts,savedObjects,savedUnits,savedLeases]);
      const rowInfo={line:st.sourceLines?.[chosen[i]]??chosen[i]+1,object:d.objectName,unit:d.reviewUnit,tenant:d.tenantName||[d.firstName,d.lastName].filter(Boolean).join(' '),period:[d.start,d.end].filter(Boolean).join(' – ')};
      const reject=reason=>{[contacts,savedObjects,savedUnits,savedLeases]=rowState;rejected.push({...rowInfo,reason});};
      const accept=reason=>accepted.push({...rowInfo,reason});
      const hasTenant=Boolean(d.tenantName||d.firstName||d.lastName);const masterOnly=!hasTenant&&!d.start&&!d.end&&!d.validFrom&&!d.coldRent&&!d.operatingCosts&&!d.heatingCosts&&!d.deposit;
      const target=assignment.objects.get(importObjectKey(d)),unitTarget=assignment.units.get(JSON.stringify([importObjectKey(d),importUnitKey(d)]));
      if(!target||!unitTarget){fail(prefix+'Zuordnung fehlt.');return;}
      let o=savedObjects.find(x=>x.id===target.id);
      if(!o){if(!target.create){fail(prefix+'Objekt nicht mehr vorhanden.');return;}o={id:target.id,fields:{...target.fields},allocationMapping:defaultMappings()};savedObjects.push(o);}
      let unit=savedUnits.find(u=>u.id===unitTarget.id&&u.objectId===o.id);
      if(!unit){if(!unitTarget.create){fail(prefix+'Einheit nicht mehr vorhanden.');return;}unit={id:unitTarget.id,objectId:o.id,name:unitTarget.name,floor:d.unitLocation||'',area:readNumber(d.billingUnitArea).replace('.',','),objectArea:readNumber(d.billingUnitObjectArea).replace('.',','),share:d.billingUnitShare||'',rooms:readNumber(d.rooms),gardenArea:readNumber(d.gardenArea),tenant:''};savedUnits.push(unit);}
      else if(d.billingUnitArea&&unit.area&&importNumber(unit.area)!==readNumber(d.billingUnitArea)){reject('Abweichende Wohnfläche. Bitte Stammdaten prüfen.');continue;}
      if(d.billingUnitObjectArea&&unit.objectArea&&importNumber(unit.objectArea)!==readNumber(d.billingUnitObjectArea)){reject('Abweichende Objektfläche der Einheit. Bitte Stammdaten prüfen.');continue;}
      if(d.billingUnitObjectArea&&!unit.objectArea)unit.objectArea=readNumber(d.billingUnitObjectArea).replace('.',',');
      if(masterOnly){if(target.update)o.fields={...target.fields};importedObjects.add(o.id);importedUnits.add(unit.id);accept('Objekt- und Einheitenstammdaten übernommen');continue;}
      if(!masterOnly&&(!hasTenant||!importDate(d.start))){reject('Mieter oder Mietbeginn fehlt bzw. ist ungültig.');continue;}
      if(d.end&&!importDate(d.end)||d.validFrom&&!importDate(d.validFrom)){reject('Ungültiges Datum.');continue;}
      const parts=String(d.tenantName||'').trim().split(/\s+/),first=d.firstName||parts.slice(0,-1).join(' '),last=d.lastName||parts.at(-1)||'';
      const start=importDate(d.start),end=importDate(d.end);
      const matched=savedLeases.filter(x=>x.unitId===unit.id&&x.start===start&&x.end===end&&canonical(contacts[Number(x.tenantId)]?.[1])===canonical(first)&&canonical(contacts[Number(x.tenantId)]?.[2])===canonical(last));
      const period={validFrom:importDate(d.validFrom||d.start),coldRent:readNumber(d.coldRent),operatingCosts:readNumber(d.operatingCosts),heatingCosts:readNumber(d.heatingCosts)};
      const hasRent=['coldRent','operatingCosts','heatingCosts'].some(k=>d[k]!==undefined&&d[k]!=='');
      if(matched.length===1){
       const existing=matched[0];
       if(hasRent){const previous=existing.periods.find(p=>p.validFrom===period.validFrom);if(previous&&['coldRent','operatingCosts','heatingCosts'].some(k=>Number(previous[k] ?? '')!==Number(period[k] ?? ''))){reject('Abweichende Mietkonditionen zum selben Datum.');continue;}if(!previous){const proposed={...existing,periods:[...existing.periods,period]};const reason=leaseError(proposed,savedLeases);if(reason){reject(reason);continue;}existing.periods.push(period);}}
       if (target.update) o.fields = {...target.fields};
       importedObjects.add(o.id);importedUnits.add(unit.id);accept('Vorhandenes Mietverhältnis geprüft / ergänzt');
       if(!firstImported)firstImported={o,unit,lease:existing};continue;
      }
      // Do not identify a person solely by their name. An existing email must also match.
      const candidate={id:modelId(),unitId:unit.id,start,end,periods:hasRent?[period]:[]};const candidateError=leaseError(candidate,savedLeases);if(candidateError){reject(candidateError);continue;}
      let index=d.email?contacts.findIndex(c=>c?.[0]==='Mieter/in'&&canonical(c[1])===canonical(first)&&canonical(c[2])===canonical(last)&&canonical(c[4])===canonical(d.email)):-1;
      if(index<0){index=contacts.length;contacts.push(['Mieter/in',first,last,d.phone||'',d.email||'',[d.tenantStreet,d.tenantHouse].filter(Boolean).join(' '),d.tenantPostal||'',d.tenantCity||'','','','','',{start,end,periods:hasRent?[period]:[],deposit:readNumber(d.deposit)}]);}
      const lease={id:modelId(),unitId:unit.id,tenantId:String(index),start,end,periods:hasRent?[period]:[]};
      const error=leaseError(lease,savedLeases);if(error){reject(error);continue;}
      savedLeases.push(lease);
      if (target.update) o.fields = {...target.fields};
      importedObjects.add(o.id);importedUnits.add(unit.id);accept('Mietverhältnis übernommen');
      added++;if(!firstImported)firstImported={o,unit,lease};
     }
     const newObjectIds = new Set(savedObjects.filter(o => !oldObjects.some(old => old.id === o.id)).map(o => o.id));
     const newUnitIds = new Set(savedUnits.filter(u => !oldUnits.some(old => old.id === u.id)).map(u => u.id));
     savedUnits = savedUnits.filter(u => !newUnitIds.has(u.id) || importedUnits.has(u.id) || savedLeases.some(lease => lease.unitId === u.id));
     savedObjects = savedObjects.filter(o => !newObjectIds.has(o.id) || importedObjects.has(o.id));
     const error=modelError(savedObjects,savedUnits,savedLeases);if(error){fail(error);return;}
     if(!saveDraft(status,'')){fail('Import konnte nicht gespeichert werden. Keine Datensätze übernommen.');return;}
     updateContacts();renderContacts();renderUnits();
     const selectedImportedUnit=savedUnits.find(u=>importedUnits.has(u.id));if(selectedImportedUnit){byId('unitObjectSelect').value=selectedImportedUnit.objectId;renderUnits();}
     if(data.length===1&&firstImported){
      const {o,unit,lease}=firstImported;
      for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
      for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitShare:unit.share,tenantContact:lease.tenantId}))byId(id).value=value||'';
      if(st.year)byId('wizardYear').value=st.year;syncBillingPeriodFields();refreshBillingChoices();renderBillingContacts();
     }
     recordImportLog(st,accepted,rejected);
     clearImportTransient();
     importStatus.hidden=false;
     const createdObjects = savedObjects.filter(o => newObjectIds.has(o.id)).length;
     const createdUnits = savedUnits.filter(u => newUnitIds.has(u.id)).length;
     importStatus.textContent='Import abgeschlossen: '+createdObjects+' neue Objekte · '+createdUnits+' neue Einheiten · '+added+' neue Mietverhältnisse · '+rejected.length+' nicht importierte Datensätze.';

     if (importedObjects.size) { completeWizardStep(0); setWizardStep(1,true); }
    }
    async function readBillingTable(file){
     if(!file||!beginBillingIntake())return;
     clearImportTransient();const generation=tableImportGeneration;
     setEntryMode('upload');importPanel.hidden=false;importPanel.textContent='Datei wird eingelesen …';
     try{
      if(file.size>10000000)throw Error('Datei ist größer als 10 MB.');
      const rows=/\.xlsx$/i.test(file.name)?await readXlsx(file):/\.csv$/i.test(file.name)?parseCsv(await file.text()):null;
      if(generation!==tableImportGeneration)return;
      if(!rows||!rows.length)throw Error('Bitte XLSX oder CSV auswählen.');
      const ranked=rows.slice(0,25).map((row,i)=>({i,score:row.filter(v=>importGuess(v)).length,width:row.filter(Boolean).length})).sort((a,b)=>b.score-a.score||b.width-a.width);
      const hi=ranked[0].i,headers=rows[hi].map((v,i)=>String(v||'Spalte '+(i+1)));
      if(headers.length<2)throw Error('Keine Tabellenüberschriften erkannt.');
      const obj=headers.findIndex(h=>importGuess(h)==='objectName'),unit=headers.findIndex(h=>importGuess(h)==='reviewUnit');
      const candidates=rows.slice(hi+1).filter(row=>row.some(v=>String(v).trim()));
      const data=candidates.filter(row=>!(/^(summe|gesamt|total)\b/i.test(String(row[0]||'')))&&!(obj>=0&&unit>=0&&!row[obj]&&!row[unit]));
      if(data.length>5000)throw Error('Bitte maximal 5.000 Datensätze pro Datei importieren.');
      let mapping=headers.map(importGuess);try{const saved=JSON.parse(localStorage.getItem('nic-import-map-v2:'+JSON.stringify(headers))||'null');if(Array.isArray(saved)&&saved.length===headers.length&&saved.every(v=>importTargets.some(t=>t[0]===v)))mapping=saved;}catch{}
      importState={filename:file.name,sourceType:/\.xlsx$/i.test(file.name)?'xlsx':'de',headers,rows:data,sourceLines:data.map(row=>rows.indexOf(row)+1),excluded:candidates.length-data.length,mapping,filters:{},selected:new Set(data.length === 1 ? [0] : []),year:'',search:''};drawImport();
     }catch(error){if(generation!==tableImportGeneration)return;importState=null;importPanel.replaceChildren(makeImportEl('p',error.message||'Datei konnte nicht eingelesen werden.'),action('Schließen',()=>{clearImportTransient();}));}
    }
    notes.className = 'settlement-draft-status';
    root.querySelector('#abrechnung > .page-head').after(notes);
    byId('saveProperty').addEventListener('click', () => {
     for (const field of root.querySelectorAll('#objectDetailPanel input[type="number"]')) {
      if (!field.reportValidity()) return;
     }
     const status=byId('propertySaveStatus'),fields=propertySnapshot();
     if(!fields.propertyName.trim()||!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1){status.textContent='Objektbezeichnung und Anzahl Wohneinheiten sind erforderlich.';return;}
     if(savedObjects.some(o=>o.id!==editingObjectId&&canonical(o.fields.propertyName)===canonical(fields.propertyName))){status.textContent='Objekt bereits vorhanden.';return;}
     const previous=savedObjects,id=editingObjectId||modelId();
     savedObjects=[...savedObjects.filter(o=>o.id!==id),{...savedObjects.find(o=>o.id===id),id,fields,allocationMapping:savedObjects.find(o=>o.id===id)?.allocationMapping??defaultMappings()}];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){savedObjects=previous;status.textContent=error;return;}
     if(saveDraft(status,'')){editingObjectId=id;renderUnits();toggleObjectEntry(false);byId('objectDetailTitle').textContent='Objekt erfassen';editingObjectId='';setEditorDeleteTarget(removeObject,null);for(const key of Object.keys(propertySnapshot()))byId(key).value='';}else savedObjects=previous;
    });
    try {
     const saved = JSON.parse(localStorage.getItem(storageKey));
     if (saved) {
      settlementPayments = saved.settlementPayments || {};
      ocrImportAudit=saved.ocrImportAudit||null;renderOcrImportAudit();
      manualTemplatePrepared=saved.manualTemplatePrepared===true;
      if(manualTemplatePrepared)entryMode='manual';
      contacts = Array.isArray(saved.contacts) ? saved.contacts : [];
      savedUnits = Array.isArray(saved.units) ? saved.units : [];
      if(saved.modelVersion===2){savedObjects=Array.isArray(saved.objects)?saved.objects:[];savedLeases=Array.isArray(saved.leases)?saved.leases:[];}
      else{
       const backupKey=storageKey+'-backup-v1';
       if(!localStorage.getItem(backupKey))localStorage.setItem(backupKey,JSON.stringify(saved));
       const fields=Object.fromEntries(Object.keys(propertySnapshot()).map(id=>[id,saved.fields?.[id]||'']));
       if(fields.propertyName){const id=modelId();savedObjects=[{id,fields}];savedUnits=savedUnits.map(u=>({...u,id:modelId(),objectId:id}));}
       for(const u of savedUnits){const t=u.tenant!==''?contacts[Number(u.tenant)]?.[contactFields.length]:null;if(t?.start)savedLeases.push({id:modelId(),unitId:u.id,tenantId:u.tenant,start:t.start,end:t.end||'',periods:t.periods||[]});else if(u.tenant!==''&&u.tenant!==undefined)modelBlocked=true;}
       if(modelError(savedObjects,savedUnits,savedLeases))modelBlocked=true;
      }
      for (const [key, fields] of Object.entries(balanceFields)) fields.forEach(({input}, index) => { input.value = saved.references?.[key]?.[index] || ''; });
      updateContacts();
      renderContacts();
      for (const field of draftFields) if(!field.id.startsWith('objectPositionKey')&&Object.hasOwn(saved.fields,field.id))field.value=saved.fields[field.id]??'';
      const legacyOwner=objectByName(saved.fields?.propertyName);
      for(const o of savedObjects){
       if(!o.allocationMapping){o.allocationMapping=defaultMappings();if(o===legacyOwner)for(const [key,field] of objectKeyFields){const v=saved.fields?.[field.id];if(allocationKeys.includes(v))o.allocationMapping[key]=v;}}
       if(!o.allocationSources){o.allocationSources={};for(const [key,value] of Object.entries(o.allocationMapping))if(allocationKeys.includes(value)&&value!==defaultObjectKeys.get(key))o.allocationSources[key]='manual';}
       repairAllocationDefaults(o);
      }
      if (!Object.hasOwn(saved.fields,'billingLandlord')) byId('billingLandlord').value = byId('objectLandlord').value;
      byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row => row.remove());
      for (const [block, values, flagged = [], timing = {}] of saved.rows) {
       if(!manualTemplatePrepared&&!values.slice(2).some(v=>String(v??'').trim())&&standardSections.find(section=>section.id===block)?.positions.includes(values[0]))continue;
       restorePositionRow(block,values,flagged,timing,true);
      }
      updateSubtotals();
     }
    } catch { notes.textContent = 'Der gespeicherte Entwurf konnte nicht geladen werden.'; }
    
    renderUnits();
    if(modelBlocked)notes.textContent='Altdaten enthalten einen Konflikt. Originaldaten wurden gesichert; Änderungen sind gesperrt.';
    renderBillingContacts();
    updateBalance();
    byId('unitReviewTable').addEventListener('input', updateBalance);
    byId('unitReviewTable').addEventListener('click', updateBalance);
    const previewModes = previewOverlay.querySelector('.preview-modes');
    let landlordMode = false;
    const heatingPreview=document.createElement('div');heatingPreview.className='mini';previewOverlay.append(heatingPreview);
    function updateHeatingPreview(){
     const year=byId('wizardYear').value,tenant=byId('tenantContact').value,unit=byId('billingUnit').value,from=byId('tenantFrom').value,to=byId('tenantTo').value;
     const leases=heatingCandidates(year).filter(l=>String(l.tenantId)===tenant&&l.unitId===unit&&from&&to&&l.start<=from&&(!l.end||l.end>=to));
     heatingPreview.replaceChildren();
     if(leases.length!==1){heatingPreview.textContent='Heizkostenanlage: Mietverhältnis nicht eindeutig zugeordnet.';return;}
     const target=document.createElement('div');heatingPreview.append(target);
     void showHeatingAttachments(target,x=>x.year===year&&x.leaseId===leases[0].id&&x.tenantId===tenant&&x.unitId===unit);
    }
    function fillPreview() {
     updateHeatingPreview();
     const name = id => {
      const index = byId(id).value;
      return index === '' ? [] : contacts[Number(index)] || [];
     };
     const owner = name('billingLandlord'), tenant = name('tenantContact');
     const doc = previewOverlay.querySelector('.tenant-doc');
     prepareReportHeader(doc, landlordMode ? 'Vermietervorschau' : 'Mietervorschau');
     tenantContent.replaceChildren();
     const period = timePeriod();
     const amounts = new Map(timeRelevantRows().map(row => [row, timeRow(row, period).amount]));
     const total = amounts.size && [...amounts.values()].every(value => value !== null)
      ? [...amounts.values()].reduce((sum, value) => sum + Math.round(value * 100), 0) : null;
     const paid = period ? scheduledAdvanceCents(tenant[contactFields.length], period.start, period.end) : null;
     appendReportSummary(tenantContent, landlordMode ? 'Vermieter/in' : 'Mieter/in',
      contactName(landlordMode ? owner : tenant), period, total, paid);
     appendReportDistribution(tenantContent);
     if (amounts.size) tenantContent.append(reportSection('Aufteilung der Gesamtkosten'));
     appendPositionTables(tenantContent, landlordMode ? standardSections : standardSections.filter(section => section.id === 'umlagefaehig'),
      row => amounts.get(row) === null ? 'Offen' : germanMoney(amounts.get(row)).replace(' €',''));
     doc.querySelector('.a4-note').textContent = '';
     const footer = previewOverlay.querySelector('.a4-footer');
     footer.children[0].textContent = ['Vermieter/in',contactName(owner),...owner.slice(3,8)].filter(Boolean).join(' · ');
     footer.children[1].textContent = owner.slice(8,12).some(Boolean) ? ['Bankverbindung',...owner.slice(8,12)].filter(Boolean).join(' · ') : '';
    }
    function allocateTimelineAmount(amount, weights) {
     const sum = weights.reduce((total, weight) => total + weight, 0);
     if (!Number.isSafeInteger(amount) || !Number.isFinite(sum) || sum <= 0) return null;
     const exact = weights.map(weight => Math.abs(amount) * weight / sum);
     const result = exact.map(Math.floor);
     const remainder = Math.abs(amount) - result.reduce((total, value) => total + value, 0);
     const order = exact.map((value, index) => ({index, fraction: value - result[index]}))
      .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
     for (const {index} of order.slice(0, remainder)) result[index]++;
     return result.map(value => value * Math.sign(amount));
    }
    function settlementPaymentKey(lease) {
     return JSON.stringify([lease.id, byId('wizardFrom').value, byId('wizardTo').value]);
    }
    function scheduledAdvanceCents(lease,start,end) {
     if(!lease||!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
     const periods=(lease.periods||[]).map(p=>({...p,day:dateDay(p.validFrom)})).filter(p=>Number.isFinite(p.day)).sort((a,b)=>a.day-b.day);
     let total=0, index=-1;
     for(let day=start;day<=end;day++){
      while(index+1<periods.length&&periods[index+1].day<=day)index++;
      const p=periods[index];
      if (!p || p.operatingCosts == null || p.operatingCosts === '') return null;
      const operatingCosts = Number(p.operatingCosts);
      const heatingCosts = Number(p.heatingCosts ?? 0);
      if ([operatingCosts, heatingCosts].some(value => !Number.isFinite(value) || value < 0)) return null;
      const date=new Date(day*dayMs);
      const days=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
      total+=(Math.round(operatingCosts*100)+Math.round(heatingCosts*100))/days;
     }
     return Math.round(total);
    }
    function advanceCents(lease,start,end){
     const stored=settlementPayments[settlementPaymentKey(lease)];
     return stored!==undefined&&stored!==''?cents(stored):scheduledAdvanceCents(lease,start,end);
    }
    function timelineCosts(positions, index) {
     return positions.length && positions.every(position => position.shares)
      ? positions.reduce((total, position) => total + position.shares[index], 0)
      : null;
    }
    function setDistributionBalance(cell,amount,suffix=''){
     const money=document.createElement('span');money.className='distribution-balance-money';money.textContent=amount;
     const label=document.createElement('span');label.className='distribution-balance-label';label.textContent=suffix;
     money.dataset.balanceKind=suffix;label.dataset.balanceKind=suffix;
     cell.replaceChildren(money,document.createTextNode(suffix?' ':''),label);
     const table=cell.closest('table');
     if(table){
      const amounts=[...table.querySelectorAll('.distribution-balance-money')];
      const width=Math.max(0,...amounts.map(el=>el.textContent.length));
      table.style.setProperty('--balance-money-width',width+'ch');
     }
    }
    function renderManualDistributionSummary(rows, tenantId, period) {
     if (!rows) return;
     rows.replaceChildren();
     const row = rows.insertRow();
     row.insertCell().textContent = tenantLabel(tenantId);
     const displayDate = day => segmentDate(day).split('-').reverse().join('.');
     row.insertCell().textContent = period ? displayDate(period.start) + ' – ' + displayDate(period.end) : 'Offen';
     const tenancy = contacts[Number(tenantId)]?.[contactFields.length];
     const paid = period && tenancy ? scheduledAdvanceCents(tenancy, period.start, period.end) : null;
     row.insertCell().textContent = paid === null ? 'Offen' : germanMoney(paid / 100);
     const positions = timeRelevantRows();
     const allocations = positions.map(position => timeRow(position, period).amount);
     const costs = allocations.length && allocations.every(amount => amount !== null)
      ? allocations.reduce((sum, amount) => sum + Math.round(amount * 100), 0) : null;
     const difference = costs === null || paid === null ? null : costs - paid;
     const balance=row.insertCell();
     if(difference===null)balance.textContent='Offen';else setDistributionBalance(balance,germanMoney(Math.abs(difference)/100),difference>0?'Nachzahlung':difference<0?'Guthaben':'');
    }
    function renderDistributionSummary(rows, timeline) {
     const positions = yearlyPositions(timeline);
     const activeLease = currentLease(billingUnitRecord()?.id);
     const formatDate = day => segmentDate(day).split('-').reverse().join('.');
     rows.replaceChildren();
     for (const [index, {lease, start, end}] of timeline.entries()) {
      const row = rows.insertRow();
      const name = row.insertCell();
      name.textContent = lease ? tenantLabel(lease.tenantId) : 'Leerstand · Eigentümer';
      if (lease && lease.id === activeLease?.id) {
       const status = document.createElement('span');
       status.className = 'current-tenant-status';
       status.textContent = ' (aktuell)';
       name.append(status);
      }
      row.insertCell().textContent = formatDate(start) + ' – ' + formatDate(end);
      const payment = row.insertCell();
      const balance = row.insertCell();
      const costs = timelineCosts(positions, index);
      const updateBalance = (enteredAmount) => {
       const paid = lease ? enteredAmount ?? advanceCents(lease, start, end) : null;
       if (costs === null || (lease && paid === null)) {
        balance.textContent = costs === null ? distributionIssue(positions) : 'Vorauszahlung fehlt';
        return;
       }
       const difference = costs - (paid ?? 0);
       const amount = germanMoney(Math.abs(difference) / 100);
       setDistributionBalance(balance,amount,lease?(difference===0?'':difference>0?'Nachzahlung':'Guthaben'):'Eigentümeranteil');
      };
      if (lease) renderPaymentEditor(payment, lease, start, end, updateBalance);
      else payment.textContent = '–';
      updateBalance();
     }
    }
    function renderPaymentEditor(cell, lease, start, end, updateBalance) {
     const paymentRow = cell.parentElement;
     const messageRow = paymentRow.parentElement.insertRow(paymentRow.sectionRowIndex + 1);
     messageRow.className = 'distribution-payment-message';
     messageRow.insertCell().colSpan = 2;
     const messageCell = messageRow.insertCell();
     messageRow.insertCell();
     const editor = document.createElement('div');
     editor.className = 'distribution-payment-editor field';
     const input = document.createElement('input');
     input.inputMode = 'decimal';
     input.setAttribute('aria-label', 'Geleistete Vorauszahlung für ' + tenantLabel(lease.tenantId) + ' in Euro');
     const showSavedAmount = () => {
      const paid = advanceCents(lease, start, end);
      input.value = paid === null ? '' : (paid / 100).toFixed(2).replace('.', ',');
     };
     input.placeholder = 'Offen';
     const paymentKey = settlementPaymentKey(lease);
     input.classList.toggle('payment-pending', !settlementPayments[paymentKey]);
     showSavedAmount();
     const status = document.createElement('span');
     status.setAttribute('role', 'status');
     const warning = document.createElement('span');
     warning.className = 'mini';
     const suggested = scheduledAdvanceCents(lease, start, end);
     const check = () => {
      const actual = paymentInputCents(input.value);
      input.style.setProperty('--payment-width', Math.max(10, input.value.length + 2) + 'ch');
      updateBalance(actual);
      warning.textContent = suggested !== null && actual !== null && actual !== suggested
       ? 'Abweichung vom Vorschlag ' + germanMoney(suggested / 100) + '. Bitte prüfe die tatsächlich geleisteten Vorauszahlungen.'
       : '';
     };
     input.addEventListener('input', () => {
      input.removeAttribute('aria-invalid');
      input.classList.add('payment-pending');
      status.textContent = '';
      check();
     });
     input.addEventListener('blur', () => {
      const amount = paymentInputCents(input.value);
      if (amount !== null) input.value = (amount / 100).toFixed(2).replace('.', ',');
      check();
     });
     paymentEditors.set(paymentKey, {input, status, initialValue: input.value});
     const button = action('Übernehmen', () => setWizardStep(4, true));
     button.classList.add('settlement-highlight');
     button.setAttribute('aria-label', 'Vorauszahlung für ' + tenantLabel(lease.tenantId) + ' übernehmen');
     const amountField=document.createElement('span');amountField.className='distribution-amount-field';amountField.append(input);
     editor.append(amountField, button);
     cell.append(editor);
     messageCell.append(status, warning);
     check();
    }
    function paymentInputCents(value) {
     const normalized = value.trim();
     if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(normalized)) return null;
     const [whole, decimals = ''] = normalized.split(',');
     const amount = cents(whole + ',' + decimals.padEnd(2, '0'));
     return Number.isSafeInteger(amount) ? amount : null;
    }
    function savePaymentEditors() {
     const changes = {};
     let saveStatus;
     for (const [key, {input, status, initialValue}] of paymentEditors) {
      const value = input.value.trim();
      if (value === initialValue) continue;
      const amount = paymentInputCents(value);
      if (value && amount === null) {
       input.setAttribute('aria-invalid', 'true');
       status.textContent = 'Bitte einen gültigen Betrag mit bis zu zwei Nachkommastellen eingeben.';
       input.focus();
       return false;
      }
      changes[key] = value ? (amount / 100).toFixed(2).replace('.', ',') : '';
      saveStatus = status;
     }
     if (!saveStatus) return true;
     const previous = settlementPayments;
     settlementPayments = {...previous, ...changes};
     if (saveDraft(saveStatus, 'Vorauszahlungen gespeichert.')) return true;
     settlementPayments = previous;
     return false;
    }
    function meterSegmentKey(segment) {
     return JSON.stringify([billingUnitRecord()?.id, segment.lease?.id || '', segment.start, segment.end]);
    }
    function renderMeterReadings(panel, timeline, updateSummary) {
     if (timeline.length < 2) return;
     for (const row of timeRelevantRows().filter(row => timeRow(row, null).method === 'meter')) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = row.querySelector('.review-position').value + ' · Verbrauch aus Zwischenablesung';
      group.append(legend);
      const readings = JSON.parse(row.dataset.meter || '{}');
      const editors = timeline.map(segment => {
       const key = meterSegmentKey(segment);
       const label = document.createElement('label');
       label.className = 'field';
       label.textContent = segmentLabel(segment);
       const input = document.createElement('input');
       input.inputMode = 'decimal';
       input.value = readings[key] || '';
       label.append(input);
       group.append(label);
       return [key, input];
      });
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      group.append(action('Zwischenablesungen übernehmen', () => {
       const values = editors.map(([key, input]) => [key, input.value.trim()]);
       if (values.some(([, value]) => value && (!validReviewNumber(value) || parseGermanNumber(value) < 0))) {
        status.textContent = 'Bitte Verbrauchswerte als positive Zahl oder null eingeben.';
        return;
       }
       const previous = row.dataset.meter || '{}';
       row.dataset.meter = JSON.stringify({...readings, ...Object.fromEntries(values)});
       if (saveDraft(status, 'Zwischenablesungen gespeichert.')) updateSummary();
       else row.dataset.meter = previous;
      }), status);
      panel.append(group);
     }
    }
    function yearlyPositions(timeline) {
     return timeRelevantRows().map(row => {
      const [name, key, total, base, part, raw] = valuesOf(row);
      const method = timeRow(row, null).method;
      const tenantAmount = row.dataset.timeBasis === 'tenant';
      const valid = validAllocatedPosition(row);
      const eligible = !(timeline.length > 1 && (method === 'review' || /^Personen(?:anzahl|tage)$/.test(resolvedAllocationKey(row))));
      const soleTenant = timeline.filter(segment => segment.lease).length === 1;
      const meter = method === 'meter' && timeline.length > 1;
      const savedReadings = JSON.parse(row.dataset.meter || '{}');
      const weights = timeline.map(segment => {
       if (meter) {
        const value = savedReadings[meterSegmentKey(segment)];
        return validReviewNumber(value) ? parseGermanNumber(value) : NaN;
       }
       const {start, end} = segment;
       return method === 'gtz' ? gtzWeight(start, end) : end - start + 1;
      });
      const complete = weights.every(weight => Number.isFinite(weight) && weight >= 0);
      const amount = Math.round(parseGermanNumber(raw) * 100);
      const shares = !valid ? null : tenantAmount
       ? soleTenant && Number.isSafeInteger(amount) ? timeline.map(segment => segment.lease ? amount : 0) : null
       : eligible && complete ? allocateTimelineAmount(amount, weights) : null;
      const issue = !valid ? (!name.trim() ? 'Positionsbezeichnung fehlt' : 'Ein gültiger Betrag fehlt')
       : tenantAmount ? 'Mieterbetrag keinem einzelnen Mietverhältnis zugeordnet'
       : !eligible ? 'Zeitliche Zuordnung für den Verteilerschlüssel prüfen'
       : meter ? 'Zwischenablesungen prüfen' : 'Zeitraum oder Verteilungswerte prüfen';
      const note = row.querySelector('.review-note').value.trim();
      return {name, key, total, base, part, method, shares, note, issue};
     });
    }
    function distributionIssue(positions) {
     const open = positions.find(position => !position.shares);
     if (open) return (open.name || 'Position ohne Bezeichnung') + ' · ' + open.issue;
     return 'Bitte umlagefähige Kostenpositionen erfassen.';
    }
    const yearlyChoices = document.createElement('div');
    yearlyChoices.className = 'preview-modes';
    previewModes.after(yearlyChoices);
    let yearlyDocument = null;
    function settlementLetterFields(statement) {
      const tenant = tenantLabel(statement.lease.tenantId);
      const recipient = contacts[Number(statement.lease.tenantId)];
      const dateLabel = date => date.split('-').reverse().join('.');
      const values = {
       Datum: currentLetterDate(),
       Anrede: tenant ? 'Guten Tag ' + tenant : 'Guten Tag',
       Mieter: tenant,
       Abrechnungszeitraum: [statement.periodStart, statement.periodEnd].map(dateLabel).join(' bis '),
       Abrechnungsjahr: byId('wizardYear').value,
       Wohnung: byId('reviewUnit').value,
       Abrechnungsergebnis: statement.result,
       Vermieter: contactName(contacts[Number(byId('billingLandlord').value)])
      };
      const fieldIds = {'Objektbezeichnung':'objectName','Objektstraße':'objectStreet','Objekt-PLZ':'objectPostal','Objektort':'objectCity','Objektfläche':'billingObjectArea','Anzahl Wohneinheiten':'billingObjectUnits','Objekt-Eigentumsanteil':'billingObjectShare','Etage / Lage':'unitLocation','Wohnfläche':'billingUnitArea','Objektfläche der Einheit':'billingUnitObjectArea','Einheit-Eigentumsanteil':'billingUnitShare'};
      for (const [field,id] of Object.entries(fieldIds)) values[field] = byId(id)?.value || '';
      const object = savedObjects.find(o=>o.id===byId('objectMatch').value) || objectByName(byId('objectName').value);
      const getContact = id => id === '' || id == null ? undefined : contacts[Number(id)];
      const roles = {Mieter:recipient,Vermieter:getContact(byId('billingLandlord').value),Verwalter:getContact(object?.fields?.objectManager)};
      for (const [role,contact] of Object.entries(roles)) {
        values[role] = contactName(contact);
        contactLetterFields.slice(0,11).forEach((field,index)=>{values[role+' '+field]=contact?.[index+1] || '';});
        const company = contact?.[companyIndex];
        ['name','taxNumber','taxId','hra','hrb'].forEach((key,index)=>{values[role+' '+contactLetterFields[index+11]]=company?.[key] || '';});
      }
      Object.assign(values, {Abrechnungsbeginn:dateLabel(statement.periodStart),Abrechnungsende:dateLabel(statement.periodEnd),Mietbeginn:dateLabel(statement.lease.start || ''),Mietende:dateLabel(statement.lease.end || '')});
      const letter = letterContent(readRichLetter().innerHTML, values);
      return [
       ['div', letter.innerHTML, 'letter-body', 'formatted']
      ];
    }
    function reportTitle(report) {
     return ['Betriebskostenabrechnung ' + report.year, report.unit, report.tenantName]
      .filter(Boolean).join(' – ').replace(/[<>:"/\\|?*]/g, '-');
    }
    function serializeReportNode(node) {
     if (node.nodeType === Node.TEXT_NODE) return node.textContent;
     return [node.localName, node.className, node.getAttribute('colspan'),
      [...node.childNodes].filter(child => child.nodeType === 1 || child.nodeType === 3).map(serializeReportNode)];
    }
    function restoreReportNode(data) {
     if (typeof data === 'string') return document.createTextNode(data);
     const [tag, className, colspan, children] = data;
     const allowedTags = ['section','article','header','footer','div','span','p','h1','h2','h3','dl','dt','dd','table','thead','tbody','tr','th','td'];
     const element = document.createElement(allowedTags.includes(tag) ? tag : 'div');
     element.className = className;
     if (colspan && element.matches('td,th')) element.setAttribute('colspan', colspan);
     element.append(...children.map(restoreReportNode));
     return element;
    }
    function reportPages(record) {
     const letter = document.createElement('section');
     letter.className = 'a4-page settlement-letter';
     letter.lang = 'de';
     for (const [tag, content, className, format] of record.letter) {
      const element = document.createElement(format === 'formatted' ? 'div' : tag === 'h1' ? 'h1' : 'p');
      if (format === 'formatted') element.append(...letterContent(content).childNodes);
      else element.textContent = content;
      if (className) element.className = className;
      letter.append(element);
     }
     const report = restoreReportNode(record.report);
     return record.letter.length ? [letter, report] : [report];
    }
    function snapshotSettlement(statement) {
     const {lease,periodStart,periodEnd,doc} = statement;
     const year = byId('wizardYear').value;
     const unit = byId('reviewUnit').value;
     const objectName = byId('objectName').value;
     const tenantName = tenantLabel(lease.tenantId);
     const copy = doc.cloneNode(true);
     copy.querySelectorAll('.settlement-payment-editor').forEach(editor => editor.remove());
     return {
      id: JSON.stringify([year,lease.id,periodStart,periodEnd]), savedAt: new Date().toISOString(),
      year, unit, objectName, tenantName, periodStart, periodEnd, objectId: billingUnitRecord()?.objectId,
      leaseId: lease.id, tenantId: String(lease.tenantId), unitId: lease.unitId,
      letter: settlementLetterFields(statement), report: serializeReportNode(copy)
     };
    }
    function settlementContent(record) {
     return JSON.stringify([record.year,record.unit,record.objectName,record.tenantName,record.periodStart,record.periodEnd,record.objectId,record.unitId,record.tenantId,record.leaseId,record.letter,record.report]);
    }
    function printSettlement() {
     if (yearlyDocument) {
      const record = snapshotSettlement(yearlyDocument);
      printReport(reportTitle({...record, unit:''}), reportPages(record));
      return;
     }
     if (yearlyChoices.childElementCount && !landlordMode) {
      window.alert('Bitte zuerst eine vollständige Einzelabrechnung auswählen.');
      return;
     }
     const copy = previewOverlay.querySelector('.tenant-doc').cloneNode(true);
     copy.querySelectorAll('.settlement-payment-editor').forEach(editor => editor.remove());
     printReport(reportTitle({year:byId('wizardYear').value, unit:byId('reviewUnit').value}), [copy]);
    }
    async function printReport(title, pages) {
     const printWindow = window.open('', '_blank', 'popup');
     if (!printWindow) {
      window.alert('Bitte erlaube Pop-ups für den Ausdruck.');
      return;
     }
     printWindow.opener = null;
     const printDocument = printWindow.document;
     printDocument.documentElement.lang = 'de';
     printDocument.title = title;
     const style = printDocument.createElement('style');
     style.textContent = styles.replaceAll(':host{', ':root{') + `
      @page { size: A4 portrait; margin: ${pdfMargins.vertical}mm ${pdfMargins.horizontal}mm; }
      @page settlement-letter { size: A4 portrait; margin: ${pdfMargins.vertical}mm ${pdfMargins.horizontal}mm; }
      body { margin: 0; background: white; }
      .a4-page.tenant-doc, .a4-page.landlord-doc, .a4-page.settlement-letter {
       display: block; position: static; width: auto; height: auto; min-height: 0;
       margin: 0; padding: 0; box-shadow: none; overflow: visible; break-after: page;
      }
      .a4-page:last-child { break-after: auto; }
      .a4-footer { position: static; margin-top: 8mm; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      .settlement-letter { page: settlement-letter; font-size: 11pt; }
      .settlement-letter .recipient { margin-block: 16mm; white-space: pre-line; }
      .settlement-letter .letter-body { white-space: pre-wrap; hyphens: auto; overflow-wrap: anywhere; }
      .settlement-letter div.letter-body { white-space: normal; }
      .a4-table { font-size: 9pt; }
      .a4-table th { font-size: inherit; }
     `;
     style.textContent += letterLogoCss + settlementReportCss + `
      .settlement-report, .settlement-report .a4-head, .settlement-report .a4-section,
      .settlement-report .a4-table th, .settlement-report .a4-table .total td { print-color-adjust:exact; }
     `;
     const layout = getComputedStyle(root.host.isConnected ? root.host : document.documentElement);
     for (const property of reportLayoutProperties) {
      printDocument.documentElement.style.setProperty(property, layout.getPropertyValue(property));
     }
     try {
      await Promise.all(pages.map(loadLetterLogos));
     } catch (error) {
      printWindow.close();
      window.alert(error.message || 'Das Logo konnte nicht geladen werden.');
      return;
     }
     printDocument.head.append(style);
     for (const page of pages) printDocument.body.append(printDocument.importNode(page, true));
     printWindow.focus();
     printWindow.print();
    }
    byId('printPreviewButton').addEventListener('click', printSettlement);
    const downloadStatus = document.createElement('span');
    downloadStatus.setAttribute('role', 'status');
    let pdfLibrary;
    function loadSettlementPdfLibrary() {
     pdfLibrary ??= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
      script.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(Error('PDF-Bibliothek fehlt.'));
      script.onerror = () => reject(Error('PDF-Bibliothek konnte nicht geladen werden.'));
      document.head.append(script);
     }).catch(error => { pdfLibrary = null; throw error; });
     return pdfLibrary;
    }
    async function createSettlementPdf(statement, attachmentOverride) {
     const {year, leaseId, tenantId, unitId} = statement;
     const title = statement.report ? reportTitle(statement) : 'Anschreiben – Vorschau';
     const letter = statement.letter;
     const [{PDFDocument, StandardFonts, rgb}, records, german] = await Promise.all([
      loadSettlementPdfLibrary(), statement.report ? (attachmentOverride ?? heatingRecords()) : [],
      letter.some(([, , , format]) => format === 'formatted')
       ? import('https://cdn.jsdelivr.net/npm/hyphen@1.10.6/de-1996/+esm').catch(() => null) : null
     ]);
     const pdf = await PDFDocument.create();
     pdf.setTitle(title);
     const font = await pdf.embedFont(StandardFonts.Helvetica);
     const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
     let page, y;
     function newPage() {
      page = pdf.addPage([595.28, 841.89]);
      y = page.getHeight() - pdfMm(pdfMargins.vertical);
     }
     function wrap(text, size, face, width) {
      const supported = Array.from(String(text).replace(/\r\n?/g, '\n'), char => {
       if (char === '\n') return char;
       try { face.encodeText(char); return char; } catch { return '?'; }
      }).join('');
      const lines = [];
      for (let paragraph of supported.split('\n')) {
       do {
        let count = paragraph.length;
        while (count > 1 && face.widthOfTextAtSize(paragraph.slice(0, count), size) > width) count--;
        if (count < paragraph.length) {
         const split = paragraph.lastIndexOf(' ', count - 1);
         if (split > 0) count = split;
        }
        lines.push(paragraph.slice(0, count));
        paragraph = paragraph.slice(count).trimStart();
       } while (paragraph);
      }
      return lines;
     }
     const letterMargin = pdfMm(pdfMargins.horizontal);
     const verticalMargin = pdfMm(pdfMargins.vertical);
     const reportWidth = 595.28 - 2 * letterMargin;
     const reportRight = 595.28 - letterMargin;
     function line(text, size = 10, face = font, margin = letterMargin, color) {
      for (const value of wrap(text, size, face, page.getWidth() - 2 * margin)) {
       if (y < verticalMargin + size) {
        newPage();
        y = page.getHeight() - verticalMargin - size;
       }
       if (value) page.drawText(value, {x:margin, y, size, font:face, color});
       y -= size + 4;
      }
     }
     function drawCosts(table, size = 9, regular = font, heavy = bold, currentLayout = false) {
      const columns = table.tHead.rows[0].cells.length;
      const widths = currentLayout ? settlementReportWidths.map(percent => reportWidth * percent / 100) : {
       5: [116, 88, 81, 124, 86],
       6: [113, 103, 97, 66, 53, 63],
       7: [96, 70, 79, 79, 63, 46, 62]
      }[columns].map(width => width * reportWidth / 495);
      const leading = size * 1.2, padding = 2;
      const prepare = (row, face) => {
       let index = 0;
       return [...row.cells].map(cell => {
        const width = widths.slice(index, index + cell.colSpan).reduce((total, value) => total + value, 0);
        index += cell.colSpan;
        return {width, lines:wrap(cell.textContent, size, face, width - padding * 2), right:cell.classList.contains('num')};
       });
      };
      const heading = prepare(table.tHead.rows[0], heavy);
      const height = cells => Math.max(...cells.map(cell => cell.lines.length)) * leading + padding * 2;
      function drawRow(cells, face, shaded = false) {
       let first = 0;
       const count = Math.max(...cells.map(cell => cell.lines.length));
       while (first < count) {
        const available = Math.floor((y - verticalMargin - 2 * padding) / leading);
        if (available < 1) { newPage(); continue; }
        const end = Math.min(first + available, count);
        const rowHeight = (end - first) * leading + 2 * padding;
        if (shaded) page.drawRectangle({x:letterMargin,y:y-rowHeight,width:reportWidth,height:rowHeight,color:rgb(.95,.96,.96)});
        let x = letterMargin;
        for (const {width, lines, right} of cells) {
         lines.slice(first, end).forEach((value, n) => {
          if (!value) return;
          const offset = right ? width - padding - face.widthOfTextAtSize(value, size) : padding;
          page.drawText(value, {x:x + offset, y:y - padding - size - n * leading, size, font:face});
         });
         x += width;
        }
        y -= rowHeight;
        page.drawLine({start:{x:letterMargin,y},end:{x:reportRight,y},thickness:0.4});
        first = end;
       }
      }
      const rows = [...table.tBodies[0].rows].map(row => {
       const subtotal = row.classList.contains('total');
       const face = subtotal ? heavy : regular;
       return {cells:prepare(row, face), face, subtotal};
      });
      if (y - height(heading) - (rows.length ? Math.min(height(rows[0].cells), leading * 3) : 0) < verticalMargin) newPage();
      drawRow(heading, heavy, true);
      for (const {cells, face, subtotal} of rows) {
       if (y - Math.min(height(cells), 680) < verticalMargin) {
        newPage();
        drawRow(heading, heavy, true);
       }
       drawRow(cells, face, subtotal);
      }
      y -= 8;
     }
     async function drawSettlementReport(copy) {
      const layout = getComputedStyle(root.host.isConnected ? root.host : document.documentElement);
      const size = (name, fallback) => (parseFloat(layout.getPropertyValue(name)) || fallback) * .75;
      const subtext = size('--nic-subtext-font-size', 14);
      const hint = size('--nic-hint-font-size', 14);
      const h1 = size('--nic-h1-font-size', 30);
      const h2 = size('--nic-h2-font-size', 18);
      const family = layout.getPropertyValue('--nic-body-font-family').toLowerCase();
      const standard = /mono|courier/i.test(family) ? 'Courier' :
       /georgia|times|(?:^|,\s*)serif/i.test(family) ? 'TimesRoman' : 'Helvetica';
      const regular = standard === 'Helvetica' ? font : await pdf.embedFont(StandardFonts[standard]);
      const heavy = standard === 'Helvetica' ? bold : await pdf.embedFont(StandardFonts[standard + 'Bold']);
      const green = rgb(.027,.36,.33);
      const divider = color => page.drawLine({start:{x:letterMargin,y},end:{x:reportRight,y},color,thickness:1.3});
      function drawDetails(list) {
       const totals = list.classList.contains('settlement-totals');
       const cols = totals ? 3 : 2;
       if (totals) y -= subtext * 1.35;
       const fields = [...list.children];
       const width = reportWidth / cols;
       for (let i = 0; i < fields.length; i += cols) {
        const row = fields.slice(i, i + cols).map(field =>
         list.classList.contains('settlement-distribution') ? wrap([...field.children].map(cell => cell.textContent).join(': '), subtext, regular, width - 8) : [...field.children].flatMap(cell => wrap(cell.textContent, subtext, regular, width - 8)));
        const height = Math.max(...row.map(lines => lines.length)) * subtext * 1.35;
        if (y - height < verticalMargin) newPage();
        row.forEach((lines, column) => lines.forEach((value, n) => {
         if (value) page.drawText(value, {x:letterMargin + column * width, y:y - n * subtext * 1.35, size:subtext, font:regular});
        }));
        y -= height + 4;
       }
       if (totals) y -= 2 * subtext * 1.35;
      }
      function drawReportHeader(header) {
       line(header.querySelector('h1').textContent, h1, heavy, letterMargin, green);
       for (const subtitle of header.querySelectorAll('p')) line(subtitle.textContent, subtext, regular);
       divider(green);
       y -= 16;
      }
      drawReportHeader(copy.querySelector('.a4-head'));
      for (const element of copy.querySelectorAll('.tenant-content > *, .a4-note, .a4-footer p')) {
       if (element.matches('.report-part-break')) { newPage(); drawReportHeader(element.querySelector('.a4-head')); }
       else if (element.matches('table')) drawCosts(element, hint, regular, heavy, true);
       else if (element.matches('dl')) drawDetails(element);
       else if (element.matches('.a4-section')) {
        const lines = wrap(element.textContent, h2, heavy, reportWidth - 12);
        const height = lines.length * (h2 + 4) + 8;
        if (y - height - subtext * 5 < verticalMargin) newPage();
        page.drawRectangle({x:letterMargin,y:y-height+h2+4,width:reportWidth,height,color:rgb(.91,.94,.93)});
        line(element.textContent, h2, heavy, letterMargin + 6);
        y -= 8;
       } else if (element.textContent) line(element.textContent, subtext, regular);
      }
     }
     async function drawFormattedLetter(html) {
      const margin = letterMargin;
      const width = page.getWidth() - 2 * margin;
      const content = letterContent(html);
      const logos = new Map(await Promise.all([...content.querySelectorAll('img[data-letter-logo]')].map(async node => {
       const logo = await readLogo(node.dataset.letterLogo);
       if (!logo) throw Error('Gespeichertes Logo fehlt.');
       return [node, {...logo, image:await pdf.embedPng(await logo.blob.arrayBuffer())}];
      })));
      const faces = {};
      await Promise.all(Object.values(letterFonts).flatMap(family =>
       ['', 'Bold', 'Italic', 'BoldItalic'].map(async variant => {
        let name = family + variant;
        if (family !== 'TimesRoman') name = name.replace('Italic', 'Oblique');
        faces[family + variant] = await pdf.embedFont(StandardFonts[name]);
       })));
      let runs = [], pending = [], align = 'left', indent = 0;
      let logoFloat;
      function nextLetterPage() {
       newPage();
       y = page.getHeight() - verticalMargin;
       logoFloat = null;
      }
      function textBounds() {
       const active = logoFloat && y > logoFloat.bottom;
       const left = margin + indent + (active && logoFloat.align === 'left' ? logoFloat.space : 0);
       const right = page.getWidth() - margin - (active && logoFloat.align === 'right' ? logoFloat.space : 0);
       return {left, width:right - left};
      }
      function drawLogo(node) {
       placeWord();
       if (runs.length) drawLine(true);
       if (logoFloat) y = Math.min(y, logoFloat.bottom);
       const logo = logos.get(node);
       const alignment = node.dataset.align;
       const imageWidth = logo.widthMm * 72 / 25.4;
       const imageHeight = logo.heightMm * 72 / 25.4;
       const gap = logoGapPx * 72 / 96;
       if (y - imageHeight < verticalMargin) nextLetterPage();
       const reservedWidth = imageWidth;
       const reservedHeight = imageHeight;
       const spare = width - reservedWidth;
       const x = margin + (alignment === 'center' ? spare / 2 : alignment === 'right' ? spare : 0) + reservedWidth - imageWidth;
       page.drawImage(logo.image, {x, y:y - imageHeight, width:imageWidth, height:imageHeight});
       const bottom = y - reservedHeight - gap;
       if (alignment === 'center') {
        y = bottom;
        logoFloat = null;
       } else logoFloat = {align:alignment, bottom, space:reservedWidth + gap};
      }
      const base = {family:'Helvetica', size:11, bold:false, italic:false, underline:false, color:rgb(0, 0, 0)};
      const measure = items => items.reduce((sum, item) => sum + item.width, 0);
      function run(text, style) {
       const face = faces[style.family + (style.bold ? 'Bold' : '') + (style.italic ? 'Italic' : '')];
       const value = Array.from(text, char => {
        try { face.encodeText(char); return char; } catch { return '?'; }
       }).join('');
       return {...style, face, value, width:face.widthOfTextAtSize(value, style.size)};
      }
      function drawLine(last) {
       while (runs.at(-1)?.value === ' ') runs.pop();
       const size = Math.max(11, ...runs.map(item => item.size));
       if (y - size < verticalMargin) {
        nextLetterPage();
       }
       const bounds = textBounds();
       y -= size;
       const spare = Math.max(0, bounds.width - measure(runs));
       const spaces = runs.filter(item => item.value === ' ').length;
       const spacing = !last && align === 'justify' && spaces ? spare / spaces : 0;
       let x = bounds.left + (align === 'right' ? spare : align === 'center' ? spare / 2 : 0);
       for (const item of runs) {
        page.drawText(item.value, {x, y, size:item.size, font:item.face, color:item.color});
        if (item.underline) page.drawLine({start:{x,y:y-1}, end:{x:x+item.width,y:y-1}, thickness:0.6, color:item.color});
        x += item.width + (item.value === ' ' ? spacing : 0);
       }
       y -= 4;
       runs = [];
      }
      function placeWord() {
       while (pending.length) {
        const available = textBounds().width - measure(runs);
        if (measure(pending) <= available) {
         runs.push(...pending);
         pending = [];
         break;
        }
        const word = pending.map(item => item.value).join('');
        const syllables = (german ? german.default.hyphenateSync(word) : word).split('\u00ad');
        function take(count) {
         const left = [], right = [];
         for (const item of pending) {
          const split = Math.max(0, Math.min(count, item.value.length));
          if (split) left.push(run(item.value.slice(0, split), item));
          if (split < item.value.length) right.push(run(item.value.slice(split), item));
          count -= split;
         }
         return [left, right];
        }
        let split = null;
        for (let n = syllables.length - 1; n > 0; n--) {
         const [left, right] = take(syllables.slice(0, n).join('').length);
         const dash = run('-', left.at(-1));
         if (measure(left) + dash.width <= available) {
          split = [[...left, dash], right];
          break;
         }
        }
        if (split) {
         runs.push(...split[0]);
         pending = split[1];
        } else if (!runs.length) {
         let count = word.length - 1;
         split = take(count);
         while (count > 1 && measure(split[0]) > available) split = take(--count);
         runs.push(...split[0]);
         pending = split[1];
        }
        drawLine(false);
       }
      }
      function walk(node, inherited) {
       if (node.nodeType === Node.TEXT_NODE) {
        for (const token of node.data.split(/(\s+)/).filter(Boolean)) {
         if (/^\s+$/.test(token)) {
          placeWord();
          if (runs.length && runs.at(-1).value !== ' ') runs.push(run(' ', inherited));
         } else pending.push(run(token, inherited));
        }
        return;
       }
       if (logos.has(node)) {
        drawLogo(node);
        return;
       }
       const {style} = node;
       const color = style.color.match(/\d+/g);
       const format = {
        family:letterFonts[style.fontFamily.replace(/["']/g, '')] || inherited.family,
        size:parseFloat(style.fontSize) || inherited.size,
        bold:node.matches('b,strong') || style.fontWeight === 'bold' || inherited.bold,
        italic:node.matches('i,em') || style.fontStyle === 'italic' || inherited.italic,
        underline:node.matches('u') || style.textDecorationLine.includes('underline') || inherited.underline,
        color:color ? rgb(...color.slice(0, 3).map(value => Number(value) / 255)) : inherited.color
       };
       if (node.matches('br')) {
        placeWord();
        drawLine(true);
        return;
       }
       const block = node.matches('div,p,li,ol,ul');
       const previousAlign = align, previousIndent = indent;
       if (block) {
        placeWord();
        if (runs.length) drawLine(true);
        align = style.textAlign || align;
        if (node.matches('li')) {
         indent += 14;
         const list = node.parentElement;
         const marker = list.matches('ol') ? ([...list.children].indexOf(node) + 1) + '. ' : '• ';
         runs.push(run(marker, format));
        }
       }
       for (const child of node.childNodes) walk(child, format);
       if (block) {
        placeWord();
        if (runs.length) drawLine(true);
        align = previousAlign;
        indent = previousIndent;
       }
      }
      y = Math.min(y, page.getHeight() - verticalMargin);
      for (const node of content.childNodes) walk(node, base);
      placeWord();
      if (runs.length) drawLine(true);
     }
     if (letter.length) {
      newPage();
      y = page.getHeight() - verticalMargin - 11;
      for (const [tag, value, , format] of letter) {
       if (format === 'formatted') await drawFormattedLetter(value);
       else {
        line(value, tag === 'h1' ? 16 : 11, tag === 'h1' ? bold : font, letterMargin);
        y -= 10;
       }
      }
     }
     if (!statement.report) return new Blob([await pdf.save()], {type:'application/pdf'});
     newPage();
     const copy = restoreReportNode(statement.report);
     if (copy.matches('.settlement-report')) await drawSettlementReport(copy);
     else for (const element of copy.querySelectorAll('.a4-head h2, .a4-head p, .a4-meta, .tenant-content > *, .a4-note, .a4-footer p')) {
      if (element.matches('table')) {
       drawCosts(element);
      } else if (element.matches('dl')) {
       for (const field of element.children) line([...field.children].map(cell => cell.textContent).join('  '));
      } else line(element.textContent, element.matches('h2') ? 15 : 10, element.matches('h2,h3,.a4-section') ? bold : font);
     }
     for (const record of records.filter(item => item.year === year && item.leaseId === leaseId &&
      item.tenantId === tenantId && item.unitId === unitId)) {
      try {
       const attachment = await PDFDocument.load(await record.pdf.arrayBuffer());
       for (const attachmentPage of await pdf.copyPages(attachment, attachment.getPageIndices())) pdf.addPage(attachmentPage);
      } catch {
       throw Error('Anlage konnte nicht übernommen werden: ' + record.name);
      }
     }
     return new Blob([await pdf.save()], {type:'application/pdf'});
    }
    const downloadSettlement = action('PDF mit Anlagen herunterladen', async () => {
     if (!yearlyDocument) return;
     const statement = snapshotSettlement(yearlyDocument);
     downloadSettlement.disabled = true;
     downloadStatus.textContent = 'PDF wird erstellt …';
     try {
      downloadHeating({name: reportTitle(statement) + '.pdf', pdf: await createSettlementPdf(statement)});
      downloadStatus.textContent = 'PDF erstellt.';
     } catch (error) {
      downloadStatus.textContent = error.message || 'PDF konnte nicht erstellt werden.';
     } finally {
      downloadSettlement.disabled = !yearlyDocument;
     }
    });
    downloadSettlement.disabled = true;
    byId('printPreviewButton').after(downloadSettlement, downloadStatus);
    function renderYearlyReport(doc, timeline, positions, index) {
     let statement = null;
     const segment = timeline[index];
     const ownerId = byId('billingLandlord').value;
     const owner = ownerId === '' ? [] : contacts[Number(ownerId)] || [];
     const tenant = segment?.lease ? contacts[Number(segment.lease.tenantId)] || [] : [];
     const tenantContent = doc.querySelector('.tenant-content');
     prepareReportHeader(doc, segment ? 'Mietervorschau' : 'Vermieterübersicht · Mietverhältnisse und Leerstand');
     doc.querySelector('.a4-footer').children[0].textContent = ['Vermieter/in', contactName(owner), ...owner.slice(3,8)].filter(Boolean).join(' · ');
     doc.querySelector('.a4-footer').children[1].textContent = owner.slice(8,12).filter(Boolean).join(' · ');
     tenantContent.replaceChildren();
     const allocations = new Map(timeRelevantRows().map((row, index) => [row, positions[index]]));
     const targets = segment ? [[index, segment]] : timeline.entries();
     const billable = standardSections.filter(section => section.id === 'umlagefaehig');
     let renderedParts = 0;
     function startReportPart() {
      if (renderedParts++) {
       const part = document.createElement('div');
       part.className = 'report-part-break';
       part.append(doc.querySelector('.a4-head').cloneNode(true));
       tenantContent.append(part);
      }
     }
     for (const [i, target] of targets) {
      startReportPart();
      const totalCents = timelineCosts(positions, i);
      const periodStart = byId('wizardFrom').value, periodEnd = byId('wizardTo').value;
      const paidCents = target.lease ? advanceCents(target.lease,target.start,target.end) : null;
      appendReportSummary(tenantContent, target.lease ? 'Mieter/in' : 'Leerstand',
       target.lease ? tenantLabel(target.lease.tenantId) : byId('reviewUnit').value, target, totalCents, paidCents);
      appendReportDistribution(tenantContent);
      if (positions.length) tenantContent.append(reportSection('Aufteilung der Gesamtkosten'));
      appendPositionTables(tenantContent, billable, row => {
       const shares = allocations.get(row)?.shares;
       return shares ? germanMoney(shares[i] / 100).replace(' €','') : 'Offen';
      });
      if (!target.lease) continue;
      const balance = totalCents === null || paidCents === null ? null : totalCents - paidCents;
      if (segment && balance !== null && owner[0] === 'Vermieter/in' && tenant[0] === 'Mieter/in') {
       statement = {lease: target.lease, periodStart, periodEnd, doc,
        result: (balance < 0 ? 'Ihr Guthaben beträgt ' : balance > 0 ? 'Ihre Nachzahlung beträgt ' : 'Der Saldo beträgt ') + germanMoney(Math.abs(balance) / 100) + '.'};
      }
     }
     if (index < 0) {
      startReportPart();
      const period = timeline.length ? {start:timeline[0].start,end:timeline.at(-1).end} : null;
      appendReportSummary(tenantContent, 'Vermieter/in', contactName(owner), period, null, null);
      appendReportDistribution(tenantContent);
      appendPositionTables(tenantContent, standardSections.filter(section => section.id !== 'umlagefaehig'));
     }
     doc.querySelector('.a4-note').textContent = '';
     return statement;
    }
    async function showYearlyPreview(timeline) {
     const doc = previewOverlay.querySelector('.tenant-doc');
     const positions = yearlyPositions(timeline);
     const unit = billingUnitRecord();
     const year = byId('wizardYear').value;
     const periodStart = byId('wizardFrom').value, periodEnd = byId('wizardTo').value;
     if (!unit || !positions.length || positions.some(position => !position.shares)) {
      setWizardStep(3,true);
      window.alert(unit ? distributionIssue(positions) : 'Bitte die abzurechnende Wohnung auswählen.');
      return false;
     }
     const ownerDoc = doc.cloneNode(true);
     renderYearlyReport(ownerDoc,timeline,positions,-1);
     const records = [{
      id: JSON.stringify(['owner',year,unit.id,periodStart,periodEnd]), savedAt: new Date().toISOString(),
      year, unit: unit.name, objectName: byId('objectName').value, tenantName: 'Vermieter gesamt',
      periodStart, periodEnd, objectId: unit.objectId, unitId: unit.id, letter: [], report: serializeReportNode(ownerDoc)
     }];
     for (const [tenantIndex, segment] of timeline.entries()) {
      if (!segment.lease) continue;
      const statement = renderYearlyReport(doc.cloneNode(true),timeline,positions,tenantIndex);
      if (!statement) {
       setWizardStep(3,true);
       window.alert('Die Abrechnung für '+segmentLabel(segment)+' ist noch nicht vollständig. Bitte prüfe die Angaben und Vorauszahlungen.');
       return false;
      }
      records.push(snapshotSettlement(statement));
     }
     const editData=archiveEditData(unit);
     for(const record of records)record.editData=editData;
     // Validate all documents before touching the archive. Persist one consistent batch.
     try {
      const originalArchive=localStorage.getItem(archiveKey)||'[]';
      const stored=JSON.parse(originalArchive);
      const next = [...(Array.isArray(stored)?stored:settlementArchive)];
      const attachments=await heatingRecords();
      const pendingPdfs=[];
      for (const record of records) {
       const idx=next.findIndex(item=>item.id===record.id||(record.leaseId&&String(item.year)===record.year&&item.leaseId===record.leaseId&&item.periodStart===record.periodStart&&item.periodEnd===record.periodEnd));
       const previous=next[idx];
       record.attachmentSignature=await pdfAttachmentSignature(record,attachments);
       const unchanged=previous&&settlementContent(previous)===settlementContent(record)&&previous.attachmentSignature===record.attachmentSignature;
       if(unchanged&&previous.pdfId){next[idx]={...previous,editData:record.editData,editing:false};continue;}
       if(previous&&settlementSending.has(previous.id)){window.alert('Eine Abrechnung wird gerade versendet. Bitte danach erneut erstellen.');return false;}
       if(previous?.sentAt&&!window.confirm('Die Abrechnung für '+record.tenantName+' wurde bereits versendet. Möchtest du eine Korrektur speichern?'))return false;
       const corrected=!!(previous?.sentAt||previous?.version>0);
       const history=previous?.history||[];
       const {history:ignored,...priorVersion}=previous||{};
       const pdf=await createSettlementPdf(record,attachments);
       const pdfId=crypto.randomUUID();pendingPdfs.push({id:pdfId,pdf});
       const saved={...record,editing:false,pdfId,version:corrected?(Number(previous.version)||0)+1:0,sentAt:null,history:corrected?[...history,priorVersion]:history};
       if(idx<0)next.push(saved);else next[idx]=saved;
      }
      if(pendingPdfs.length)await settlementPdfTransaction('readwrite',store=>{for(const pdf of pendingPdfs)store.add(pdf);});
      if((localStorage.getItem(archiveKey)||'[]')!==originalArchive)throw Error('Das Archiv wurde zwischenzeitlich geändert. Bitte erneut erstellen.');
      localStorage.setItem(archiveKey,JSON.stringify(next));
      settlementArchive=next;
     } catch(error) {window.alert(error.message||'Die Abrechnungen konnten nicht gespeichert werden.');return false;}
     if (!resetActiveBilling()) window.alert('Die Vorschau ist gespeichert. Der Browser konnte den aktiven Arbeitsstand nicht zurücksetzen.');
     previewOverlay.classList.remove('open');
     archiveDetail.hidden=true;
     renderSettlementList();
     const filters=archiveContent.querySelectorAll('select,input');
     if(filters.length===3){filters[0].value='';filters[1].value=year;filters[2].value='';filters[1].dispatchEvent(new Event('change'));}
     archivePanel.scrollIntoView({block:'start'});
     return true;
    }
    previewModes.append(action('Vermietervorschau', () => { landlordMode = true; fillPreview(); }));
    previewModes.firstElementChild.addEventListener('click', () => { landlordMode = false; fillPreview(); });
    async function openSettlementPreview(leaseId) {
     if (!checkWizardInputs(3)) return;
     if (!saveReviewedPositions()) {
      setWizardStep(2, true);
      byId('positionReviewStatus').focus();
      return;
     }
     archiveDetail.hidden=true;
     refreshPositionAllocations();
     if(!saveDraft(notes, '')){window.alert(notes.textContent);return;}
     landlordMode = false;
     const timeline = billingTimeline();
     yearlyChoices.replaceChildren();
     yearlyDocument = null;
     downloadSettlement.disabled = true;
     previewModes.hidden = !!timeline?.length;
     previewOverlay.classList.remove('landlord-mode');
     previewOverlay.classList.add('tenant-mode');
     root.querySelectorAll('[data-preview-mode]').forEach(button => {
      button.classList.toggle('active', button.dataset.previewMode === 'tenant');
     });
     if (timeline?.length) {
      const button=byId('showPreview');if(button.disabled)return;
      button.disabled=true;
      try{await showYearlyPreview(timeline);}finally{button.disabled=false;}
      return;
     }
     if (timeline === null && !timeReady() && timePeriod() && timeRelevantRows().length) {
      previewOverlay.classList.remove('open');
      setWizardStep(3, true);
      const open = timeRelevantRows().find(row => timeRow(row, timePeriod()).amount === null);
      window.alert(open.querySelector('.review-position').value + ' · Für den Teilzeitraum fehlt ein zugeordneter Betrag.');
      return;
     }
     setWizardStep(3,true);
     window.alert(timeline ? 'Der Abrechnungszeitraum oder ein gespeichertes Mietverhältnis ist ungültig.'
      : 'Für die ausgewählte Wohnung fehlt ein gespeichertes Mietverhältnis.');
    }
    byId('showPreview').addEventListener('click', () => openSettlementPreview());
    root.querySelector('[data-page="abrechnung"]').click();
    setWizardStep(0);

    const close = byId('closePreview');
    const open = byId('showPreview');
    close.addEventListener('click', () => open.focus());
    return {startManual, createSettlementPdf};
  }

  const entryActions = [
    {action: 'upload', mode: 'upload', title: 'WEG-Abrechnung hochladen', description: 'Fertige Jahresabrechnung automatisch einlesen'},
    {action: 'manual', mode: 'manuell', title: 'Manuelle Erfassung', description: 'Betriebskosten selbst eintragen'}
  ];

  function prepareLanding(host) {
    const fallback = document.createElement('div');
    fallback.className = 'nic-settlement-actions nic-copy-tile-grid';
    for (const {action, mode, title, description} of entryActions) {
      const existing = host.querySelector('[data-nic-settlement-action="' + action + '"]') ||
        [...host.querySelectorAll('a.nic-copy-tile')].find(link =>
          link.querySelector('.nic-copy-tile__title')?.textContent.trim() === title
        );
      const control = existing || document.createElement('a');
      control.dataset.nicSettlementAction = action;
      if (control.matches('a')) {
        const destination = new URL(location.href);
        destination.searchParams.set('modus', mode);
        destination.hash = '';
        control.href = destination.href;
        if(mode==='upload'&&!control.dataset.directUpload){
          control.dataset.directUpload='true';
          control.addEventListener('click',event=>{
            if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
            event.preventDefault();event.stopImmediatePropagation();
            // Mount synchronously within the click so the native picker retains user activation.
            // Open a persistent input BEFORE mounting or changing the route, while Safari still has the user gesture.
            const picker=getLandingUploadPicker();picker.value='';picker.click();
            history.pushState(history.state,'',destination.href);mount();
          });
        }
      }
      if (!existing) {
        control.className = 'nic-copy-tile';
        const label = document.createElement('strong');
        label.className = 'nic-copy-tile__title';
        label.textContent = title;
        const subtitle = document.createElement('small');
        subtitle.className = 'nic-copy-tile__description';
        subtitle.textContent = description;
        control.append(label, subtitle);
        fallback.append(control);
      }
    }
    if (fallback.childElementCount) host.append(fallback);
  }

  let savedWorkspace,landingUploadPicker;
  let landingImportGeneration=0;
  function getLandingUploadPicker(){
    if(landingUploadPicker?.isConnected)return landingUploadPicker;
    const picker=document.createElement('input');picker.type='file';picker.accept='.pdf,.xlsx,.csv,image/*';picker.multiple=true;picker.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';picker.tabIndex=-1;picker.setAttribute('aria-hidden','true');picker.id='nicLandingWegUpload';
    picker.addEventListener('change',async()=>{
      const files=Array.from(picker.files||[]);picker.value='';
      if(!files.length)return;
      if(new URLSearchParams(location.search).get('modus')!=='upload'){const target=new URL(location.href);target.searchParams.set('modus','upload');history.replaceState(history.state,'',target.href);}
      const generation=++landingImportGeneration;
      mount();
      const initialStatus=savedWorkspace?.shadowRoot?.getElementById('uploadSelection');
      if(initialStatus){initialStatus.hidden=false;initialStatus.textContent='Beleg wird zum Einlesen vorbereitet …';}
      // Layout readiness is optional: never lose the File objects waiting for a shared layout promise.
      await Promise.race([Promise.resolve(window.NICInitialLayout?.ready).catch(()=>{}),new Promise(resolve=>setTimeout(resolve,1500))]);
      await new Promise(resolve=>setTimeout(resolve,0));
      if(generation!==landingImportGeneration)return;
      if(new URLSearchParams(location.search).get('modus')!=='upload'){const target=new URL(location.href);target.searchParams.set('modus','upload');history.replaceState(history.state,'',target.href);}
      mount();
      const input=savedWorkspace?.shadowRoot?.getElementById('wegUploadInput');
      if(input&&savedWorkspace.isConnected)input.dispatchEvent(new CustomEvent('nic-weg-files',{detail:files}));
      else window.alert('Die Belegmaske konnte nicht geöffnet werden. Bitte den Upload erneut starten.');
    });
    document.body.append(picker);landingUploadPicker=picker;return picker;
  }
  function placeWorkspace(host, workspace) {
    host.replaceChildren(workspace);
  }
  function mount() {
    if (!/\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(location.pathname)) return;
    // The direct route can render before the shared navigation finishes loading its settings.
    const host = document.getElementById('nicContentView');
    if (!host) return;
    const mode = new URLSearchParams(location.search).get('modus');
    if (!entryActions.some(action => action.mode === mode)) {
      prepareLanding(host);
      return;
    }
    if (host.querySelector('[data-settlement]')) return;
    if (savedWorkspace) {
      placeWorkspace(host, savedWorkspace);
      return;
    }
    const workspace = document.createElement('section');
    workspace.dataset.settlement = '';
    workspace.setAttribute('aria-label', 'Nebenkostenabrechnung');
    const root = workspace.attachShadow({mode: 'open'});
    const style = document.createElement('style');
    // The workspace uses a shadow root, so the shared page button states need a local rule.
    style.textContent = styles + settlementReportCss + `
      :host{font-family:var(--nic-body-font-family,var(--nic-font));--nic-settlement-surface:#edf4fc}
      .page-head h2{font-size:var(--nic-h2-font-size,22px)}
      .wizard-panel h3,.card h3{font-size:var(--nic-h3-font-size,18px)}
      .card h4{font-size:var(--nic-h4-font-size,15px)}
      .mini,.table th,.keyline.head,.metric span,.wizard-step span{font-size:var(--nic-hint-font-size,12px)}
      .review-input,.step-heading-actions .back-step{font-size:var(--nic-subtext-font-size,14px)}
      @media print{.settlement-payment-editor{display:none!important}}
      .contact-row{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid var(--nic-border);padding:4px 0}
      .contact-edit,.contact-delete{color:var(--nic-ink);background:transparent;border:0;cursor:pointer}
      .contact-edit{min-width:0;padding:6px 4px;text-align:left;font-size:var(--nic-subtext-font-size,14px);font-weight:650;overflow-wrap:anywhere}
      .contact-delete{flex:none;width:32px;height:32px;color:var(--nic-red);font-size:1.3em;line-height:1}
      .record-edit{display:inline-flex;align-items:center;justify-content:center;min-width:36px;min-height:36px}
      .foot-actions .editor-delete{margin-inline-end:auto}
      .foot-actions .editor-delete[hidden]{display:none}
      #einheiten .record-edit-cell{text-align:right;width:36px;padding-inline:0;vertical-align:middle}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)){transition:filter .14s ease,box-shadow .14s ease,transform .12s ease}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period,.wizard-step)):not(:where(.open-object,.settings-logo-remove,.letter-logo-remove,#closePreview,.letter-preview-dialog .entry-heading > button)):enabled:hover{filter:brightness(.94);box-shadow:0 5px 12px rgba(15,23,42,.16)}
      #abrechnung .wizard-step.active,#abrechnung .wizard-step:focus-visible{background:var(--nic-settlement-surface);border-color:#a9c5e5;color:var(--nic-ink)}
      @media(hover:hover){#abrechnung .wizard-step:enabled:hover{background:var(--nic-settlement-surface);border-color:#a9c5e5;color:var(--nic-ink);filter:none;box-shadow:none}}
      button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:translateY(2px);filter:brightness(.88);box-shadow:0 1px 2px rgba(15,23,42,.16)}
      :is(.tab,.contact-edit,.settlement-exit-button,.back-step,.add-rent-period):is(:hover,:focus-visible){color:var(--nic-green)}
      .btn:not(.primary,.settlement-highlight):enabled:hover{background-color:var(--nic-settlement-surface)}
      #abrechnung [data-panel="0"] .actions > .btn:not(.settlement-highlight):enabled:hover:not(:active){filter:none}
      @media(prefers-reduced-motion:reduce){button{transition:none}button:not(:is(.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:none}}
    `;
    root.innerHTML = markup;
    root.prepend(style);
    const exit = document.createElement('button');
    exit.type = 'button';
    exit.className = 'settlement-exit-button';
    exit.innerHTML = '<span aria-hidden="true">←</span> Beenden';
    exit.addEventListener('click', () => {
      const landing = new URL(location.href);
      landing.searchParams.delete('modus');
      landing.hash = '';
      location.assign(landing.href);
    });
    const exitActions = document.createElement('div');
    exitActions.className = 'settlement-exit';
    const gear=document.createElement('button');gear.type='button';gear.className='settlement-exit-button settings-gear';gear.setAttribute('aria-label','Einstellungen öffnen');gear.title='Einstellungen';
    gear.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.1a2 2 0 0 1-1-1.72v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
    const settings=document.createElement('dialog');settings.className='settings-dialog';settings.setAttribute('aria-labelledby','settingsWindowTitle');
    const settingsMenu = [
      ['einstellungen', '1. Verteilerschlüssel'],
      ['schluessel', '2. Verteilerschlüssel-Zuordnung'],
      ['vorlagen', '3. Vorlagen'],
      ['logo', '4. Logo'],
      ['datenexport', '5. Datenexport']
    ];
    settings.innerHTML = `<div class="entry-heading"><h2 id="settingsWindowTitle">Einstellungen</h2><button type="button" class="contact-edit settings-close" aria-label="Einstellungen schließen">×</button></div>
      <nav class="settings-tabs" aria-label="Einstellungsbereiche">
        ${settingsMenu.map(([id, label]) => `<button type="button" class="contact-edit" data-settings-page="${id}">${label}</button>`).join('')}
      </nav>`;
    const settingsNavigation = createSectionMenu(settingsMenu, 'Einstellungsbereich', selectSettings);
    settingsNavigation.element.classList.add('settings-menu');
    settings.append(settingsNavigation.element);
    const settingsButtons = settings.querySelectorAll('[data-settings-page]');
    const settingsPages=['einstellungen','schluessel'].map(id=>root.getElementById(id));
    const logoPage = document.createElement('section');
    logoPage.className = 'page';
    logoPage.id = 'logo';
    logoPage.innerHTML = `<article class="card">
      <h3>Logo</h3>
      <p>JPG, PNG oder SVG bis 5 MB. Das Logo wird proportional angepasst.</p>
      <div class="settings-logo-preview" hidden><button type="button" class="settings-logo-zoom" aria-label="Logo vergrößern" aria-expanded="false"><img class="letter-logo settings-logo-image" alt="Gespeichertes Logo" hidden></button><span class="settings-logo-tooltip" aria-hidden="true"></span><button type="button" class="settings-logo-remove" aria-label="Gespeichertes Logo löschen" title="Logo löschen">×</button></div>
      <input type="file" accept=".jpg,.jpeg,.png,.svg" hidden>
      <button type="button" class="btn settlement-highlight">Logo hochladen und speichern</button>
      <p role="status"></p>
    </article>`;
    const logoFile = logoPage.querySelector('input');
    const logoUpload = logoPage.querySelector('.settlement-highlight');
    const logoPreviewBox = logoPage.querySelector('.settings-logo-preview');
    const logoRemove = logoPage.querySelector('.settings-logo-remove');
    const logoZoom = logoPage.querySelector('.settings-logo-zoom');
    const logoTooltip = logoPage.querySelector('.settings-logo-tooltip');
    function setLogoZoom(expanded) {
      logoPreviewBox.classList.toggle('is-expanded', expanded);
      logoZoom.setAttribute('aria-expanded', String(expanded));
      logoZoom.setAttribute('aria-label', expanded ? 'Logo verkleinern' : 'Logo vergrößern');
    }
    logoZoom.addEventListener('click', () => {
      setLogoZoom(!logoPreviewBox.classList.contains('is-expanded'));
      sizeSettings();
    });
    const logoStatus = logoPage.querySelector('[role="status"]');
    const logoPreview = logoPage.querySelector('img');
    async function refreshSavedLogo() {
      const id = await readLogo('current');
      const logo = id && await readLogo(id);
      setLogoZoom(false);
      if (!logo) {
        logoPreviewBox.hidden = true;
        logoPreview.hidden = true;
        logoPreview.removeAttribute('src');
        logoTooltip.textContent = '';
        insertLogo.disabled = true;
        return;
      }
      await logoSrc(logoPreview, logo);
      logoPreviewBox.hidden = false;
      logoPreview.hidden = false;
      logoTooltip.textContent = logo.name || '';
      insertLogo.disabled = false;
    }
    logoRemove.addEventListener('click', async () => {
      if (!window.confirm('Gespeichertes Logo wirklich löschen?')) return;
      logoRemove.disabled = true;
      logoUpload.disabled = true;
      try {
        // Preserve historical image blobs referenced by saved letters.
        await logoTransaction('readwrite', store => store.delete('current'));
        await refreshSavedLogo();
        logoStatus.textContent = 'Logo entfernt.';
        sizeSettings();
      } catch (error) {
        logoStatus.textContent = error.message || 'Das Logo konnte nicht gelöscht werden.';
      } finally {
        logoRemove.disabled = false;
        logoUpload.disabled = false;
      }
    });
    logoUpload.addEventListener('click', () => logoFile.click());
    logoFile.addEventListener('change', async () => {
      const file = logoFile.files[0];
      logoFile.value = '';
      if (!file) return;
      logoUpload.disabled = true;
      logoRemove.disabled = true;
      logoStatus.textContent = 'Logo wird gespeichert …';
      try {
        const logo = await prepareLogo(file);
        await logoTransaction('readwrite', store => {
          store.put(logo, logo.id);
          return store.put(logo.id, 'current');
        });
        await refreshSavedLogo();
        logoStatus.textContent = 'Logo in diesem Browser gespeichert.';
        sizeSettings();
      } catch (error) {
        logoStatus.textContent = error.message || 'Das Logo konnte nicht gespeichert werden.';
      } finally {
        logoUpload.disabled = false;
        logoRemove.disabled = false;
      }
    });
    const templates = document.createElement('section');
    templates.className = 'page';
    templates.id = 'vorlagen';
    const formatting = [
      ['bold', 'Fett', '<b>B</b>'], ['italic', 'Kursiv', '<i>I</i>'],
      ['underline', 'Unterstrichen', '<u>U</u>'],
      ...['Left', 'Center', 'Right', 'Full'].map((alignment, index) => [
        'justify' + alignment, ['Linksbündig', 'Zentriert', 'Rechtsbündig', 'Blocksatz'][index],
        '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4h16M2 12h16' +
        ['M2 8h10M2 16h10', 'M5 8h10M5 16h10', 'M8 8h10M8 16h10', 'M2 8h16M2 16h16'][index] + '"/></svg>'
      ]),
      ['insertUnorderedList', 'Aufzählung', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 4h2M2 10h2M2 16h2M7 4h11M7 10h11M7 16h11"/></svg>']
    ];
    templates.innerHTML = `<article class="card">
      <div class="entry-heading letter-template-heading">
        <h3>Anschreiben</h3>
        <button type="button" class="contact-edit letter-preview-button" aria-label="A4-PDF-Vorschau öffnen" title="A4-PDF-Vorschau">
          <svg viewBox="0 0 24 24" aria-hidden="true">${previewIcon}</svg>
        </button>
      </div>
      <div id="settlementLetterLabel">Text des Anschreibens</div>
      <div class="letter-formatting" role="group" aria-label="Textformatierung">
        <select aria-label="Schriftart" data-format="fontName">
          <option value="" selected disabled>Schriftart</option>
          ${Object.keys(letterFonts).map(name => `<option>${name}</option>`).join('')}
        </select>
        <select aria-label="Schriftgröße" data-format="fontSize">
          <option value="" selected disabled>Schriftgröße</option>
          ${letterSizes.map((size, index) => `<option value="${index + 1}">${size} pt</option>`).join('')}
        </select>
        ${formatting.map(([command, label, icon]) =>
          `<button type="button" class="btn" data-format="${command}" aria-label="${label}" title="${label}">${icon}</button>`).join('')}
        <input type="color" aria-label="Textfarbe" title="Textfarbe" data-format="foreColor">
      </div>
      <div id="settlementLetterTemplate" lang="de" contenteditable="true" role="textbox"
        aria-multiline="true" aria-labelledby="settlementLetterLabel"></div>
      <p>Wähle ein Datenfeld aus, um es an der Cursorposition einzufügen.</p>
      <div class="actions letter-template-fields">
        <button type="button" class="btn insert-letter-logo" disabled>Logo einfügen</button>
      </div>
      <div class="foot-actions">
        <span role="status"></span>
        <button type="button" class="btn settlement-highlight">Vorlage speichern</button>
      </div>
      <section class="letter-live-preview" aria-label="Live-PDF-Vorschau"><h3>Live-Vorschau · A4</h3><p>Mit Beispieldaten. Zeilen- und Seitenumbrüche entsprechen dem erzeugten PDF.</p><p class="letter-live-status" role="status"></p><iframe title="Live-Vorschau des Anschreibens als PDF" hidden></iframe></section>
    </article>`;
    const editor = templates.querySelector('[contenteditable]');
    const status = templates.querySelector('[role="status"]');
    editor.append(...readRichLetter().childNodes);
    let lastRange, selectedLogo;
    const insertLogo = templates.querySelector('.insert-letter-logo');
    loadLetterLogos(editor).catch(error => { status.textContent = error.message; });
    function selectLogo(image) {
      selectedLogo?.classList.remove('letter-logo-selected');
      selectedLogo = image;
      selectedLogo?.classList.add('letter-logo-selected');
    }
    editor.addEventListener('click', event => selectLogo(event.target.closest('img[data-letter-logo]')));
    const removeLogo = document.createElement('button');
    removeLogo.type = 'button';
    removeLogo.className = 'letter-logo-remove';
    removeLogo.textContent = '×';
    removeLogo.setAttribute('aria-label', 'Logo aus Vorlage entfernen');
    removeLogo.hidden = true;
    editor.parentElement.style.position = 'relative';
    editor.after(removeLogo);
    let hoveredLogo;
    function showLogoRemove(image) {
      hoveredLogo = image;
      if (!image) { removeLogo.hidden = true; return; }
      const box = image.getBoundingClientRect(), host = editor.parentElement.getBoundingClientRect();
      const scale = host.width / editor.parentElement.offsetWidth || 1;
      removeLogo.style.left = (box.right - host.left) / scale - 28 + 'px';
      removeLogo.style.top = (box.top - host.top) / scale + 'px';
      removeLogo.hidden = false;
    }
    editor.addEventListener('pointerover', event => {
      const image = event.target.closest('img[data-letter-logo]');
      if (image) showLogoRemove(image);
    });
    editor.addEventListener('pointerout', event => {
      if (event.target === hoveredLogo && event.relatedTarget !== removeLogo) showLogoRemove(null);
    });
    removeLogo.addEventListener('pointerleave', event => {
      if (event.relatedTarget !== hoveredLogo) showLogoRemove(null);
    });
    removeLogo.addEventListener('click', () => {
      hoveredLogo?.remove(); selectLogo(null); showLogoRemove(null); lastRange = null;
      status.textContent = '';
    });
    const logoCommands = {justifyLeft:'left', justifyCenter:'center', justifyRight:'right'};
    insertLogo.addEventListener('pointerdown', event => {
      rememberSelection();
      event.preventDefault();
    });
    insertLogo.addEventListener('click', async () => {
      try {
        const logo = await readLogo(await readLogo('current'));
        if (!logo) throw Error('Speichere zuerst ein Logo unter Einstellungen → 4. Logo.');
        const image = document.createElement('img');
        image.className = 'letter-logo';
        image.alt = 'Logo';
        image.contentEditable = 'false';
        image.dataset.letterLogo = logo.id;
        image.dataset.align = 'right';
        await logoSrc(image, logo);
        image.id = 'letter-logo-' + crypto.randomUUID();
        formatLetter('insertHTML', image.outerHTML);
        const inserted = editor.querySelector('#' + image.id);
        inserted?.removeAttribute('id');
        selectLogo(inserted);
      } catch (error) {
        status.textContent = error.message || 'Das Logo konnte nicht eingefügt werden.';
      }
    });
    function selection() {
      return root.getSelection?.() || document.getSelection();
    }
    function rememberSelection() {
      const current = selection();
      if (current.rangeCount && editor.contains(current.getRangeAt(0).commonAncestorContainer)) {
        lastRange = current.getRangeAt(0).cloneRange();
      }
    }
    function formatLetter(command, value) {
      editor.focus();
      if (lastRange && editor.contains(lastRange.commonAncestorContainer)) {
        const current = selection();
        current.removeAllRanges();
        current.addRange(lastRange);
      }
      if (Object.hasOwn(logoCommands, command) && editor.contains(selectedLogo)) {
        selectedLogo.dataset.align = logoCommands[command];
      } else {
        document.execCommand(command, false, value);
      }
      rememberSelection();
      status.textContent = '';
    }
    for (const event of ['input', 'pointerup', 'keyup', 'focusout']) {
      editor.addEventListener(event, rememberSelection);
    }
    editor.addEventListener('paste', event => {
      event.preventDefault();
      rememberSelection();
      formatLetter('insertText', event.clipboardData.getData('text/plain'));
    });
    editor.addEventListener('drop', event => event.preventDefault());
    for (const control of templates.querySelectorAll('[data-format]')) {
      control.addEventListener('pointerdown', event => {
        rememberSelection();
        if (control.matches('button')) event.preventDefault();
      });
      control.addEventListener(control.matches('button') ? 'click' : 'change', () => {
        formatLetter(control.dataset.format, control.value);
        if (control.matches('select')) control.selectedIndex = 0;
      });
    }
    for (const [category, fields] of Object.entries(letterFieldGroups)) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', category);
      select.className = 'letter-field-select';
      select.append(new Option(category, ''));
      for (const field of fields) select.append(new Option(field === 'Datum' ? 'Aktuelles Datum (TT.MM.JJJJ)' : field, field));
      select.addEventListener('pointerdown', rememberSelection);
      select.addEventListener('change', () => {
        if (select.value) formatLetter('insertText', '{{' + select.value + '}}');
        select.selectedIndex = 0;
      });
      templates.querySelector('.letter-template-fields').append(select);
    }
    editor.addEventListener('input', () => {
      selectLogo(null);
      status.textContent = '';
    });
    editor.addEventListener('keydown', event => {
      if (!editor.contains(selectedLogo) || !['Backspace', 'Delete'].includes(event.key)) return;
      event.preventDefault();
      selectedLogo.remove();
      selectLogo(null);
    });
    function validatedLetter() {
      if (!editor.textContent.trim() && !editor.querySelector('img[data-letter-logo]')) {
        status.textContent = 'Gib einen Text für das Anschreiben ein.';
        editor.focus();
        return null;
      }
      const unknown = [...editor.textContent.matchAll(letterPlaceholder)]
        .find(([, field]) => !letterFieldNames.includes(field));
      if (unknown) {
        status.textContent = 'Unbekanntes Datenfeld: ' + unknown[1];
        editor.focus();
        return null;
      }
      return letterContent(editor.innerHTML);
    }
    templates.querySelector('.foot-actions button').addEventListener('click', () => {
      const letter = validatedLetter();
      if (!letter) return;
      try {
        localStorage.setItem(richLetterKey, letter.innerHTML);
        status.textContent = 'Vorlage in diesem Browser gespeichert.';
      } catch {
        status.textContent = 'Vorlage konnte nicht gespeichert werden.';
      }
    });
    const letterPreview = document.createElement('dialog');
    letterPreview.className = 'letter-preview-dialog';
    letterPreview.setAttribute('aria-labelledby', 'letterPreviewTitle');
    letterPreview.innerHTML = `<div class="entry-heading"><h2 id="letterPreviewTitle">Anschreiben · A4-PDF</h2>
      <button type="button" class="contact-edit">Schließen</button></div>`;
    const previewButton = templates.querySelector('.letter-preview-button');
    let previewFrame, previewUrl;
    letterPreview.querySelector('button').addEventListener('click', () => letterPreview.close());
    letterPreview.addEventListener('close', () => {
      previewFrame.remove();
      URL.revokeObjectURL(previewUrl);
      previewButton.focus();
    });
    previewButton.addEventListener('click', async () => {
      const letter = validatedLetter();
      if (!letter) return;
      const values = letterPreviewValues();
      previewButton.disabled = true;
      status.textContent = 'PDF-Vorschau wird erstellt …';
      try {
        const pdf = await renderLetterPreview(letter.innerHTML, values);
        status.textContent = '';
        if (!settings.open) return;
        previewUrl = URL.createObjectURL(pdf);
        previewFrame = document.createElement('iframe');
        previewFrame.title = 'Anschreiben als A4-PDF';
        previewFrame.src = previewUrl;
        letterPreview.append(previewFrame);
        letterPreview.showModal();
      } catch {
        status.textContent = 'PDF-Vorschau konnte nicht erstellt werden.';
      } finally {
        previewButton.disabled = false;
      }
    });
    function letterPreviewValues() {
      const values = {
        Datum: currentLetterDate(),
        Anrede:'Guten Tag Max Mustermann', Mieter:'Max Mustermann',
        Abrechnungszeitraum:'01.01.2025 bis 31.12.2025', Abrechnungsjahr:'2025',
        Wohnung:'Wohnung 1', Abrechnungsergebnis:'Ihr Guthaben beträgt 25,00 €.',
        Vermieter:'Erika Musterfrau'
      };
      for (const field of letterFieldNames) if (!Object.hasOwn(values,field)) values[field] = 'Muster ' + field;
      return values;
    }
    function renderLetterPreview(html, values = letterPreviewValues()) {
      return createSettlementPdf({letter:[
        ['div', letterContent(html, values).innerHTML, 'letter-body', 'formatted']
      ]});
    }
    const liveFrame = templates.querySelector('.letter-live-preview iframe');
    const liveStatus = templates.querySelector('.letter-live-status');
    let liveTimer, liveUrl, liveRevision = 0;
    function stopLivePreview() {
      clearTimeout(liveTimer);
      liveRevision++;
      liveFrame.hidden = true;
      liveFrame.removeAttribute('src');
      if (liveUrl) URL.revokeObjectURL(liveUrl);
      liveUrl = null;
    }
    function scheduleLivePreview() {
      if (!settings.open || !templates.classList.contains('settings-active')) return;
      clearTimeout(liveTimer);
      const revision = ++liveRevision;
      liveStatus.textContent = 'Vorschau wird aktualisiert …';
      liveTimer = setTimeout(async () => {
        try {
          const html = letterContent(editor.innerHTML).innerHTML;
          const pdf = await renderLetterPreview(html);
          if (revision !== liveRevision || !settings.open) return;
          const previous = liveUrl;
          liveUrl = URL.createObjectURL(pdf);
          liveFrame.src = liveUrl + '#toolbar=0&navpanes=0';
          liveFrame.hidden = false;
          if (previous) URL.revokeObjectURL(previous);
          liveStatus.textContent = '';
        } catch {
          if (revision === liveRevision) {
            liveFrame.hidden = true;
            liveStatus.textContent = 'Live-Vorschau konnte nicht erstellt werden.';
          }
        }
      }, 450);
    }
    new MutationObserver(scheduleLivePreview).observe(editor, {
      subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['style','data-align','data-letter-logo','align','color','face','size']
    });
    root.append(letterPreview);
    const exportPage = document.createElement('section');
    exportPage.className = 'page';
    exportPage.id = 'datenexport';
    exportPage.innerHTML = `<div class="card">
      <h3>Datenexport</h3>
      <div class="export-tiles">
        <article>
          <h4>Objekt- und Kundendaten</h4>
          <p>Gespeicherte Objekte, Einheiten, Kontakte und Mietverhältnisse als Excel-Datei.</p>
          <button type="button" class="btn" data-export="master">Objekt- und Kundendaten herunterladen</button>
        </article>
        <article>
          <h4>Mieterabrechnungsdaten</h4>
          <p>Gespeicherte Abrechnungen je Objekt, Einheit, Jahr und Mieter oder Vermieter als Excel-Datei.</p>
          <button type="button" class="btn" data-export="archive">Mieterabrechnungsdaten herunterladen</button>
        </article>
      </div>
      <p class="muted export-status" role="status"></p>
    </div>`;
    settingsPages.push(templates, logoPage, exportPage);
    const settingsBody=document.createElement('div');settingsBody.className='settings-body';
    for(const page of settingsPages)settingsBody.append(page);
    settings.append(settingsBody);
    root.append(settings);
    function selectSettings(id) {
      for (const page of settingsPages) page.classList.toggle('settings-active', page.id === id);
      for (const button of settingsButtons) {
        const active = button.dataset.settingsPage === id;
        button.classList.toggle('settings-selected', active);
        button.setAttribute('aria-pressed', String(active));
      }
      settingsNavigation.setActive(id);
      settingsBody.scrollTop = 0;
      if (id === 'vorlagen') scheduleLivePreview();
      else stopLivePreview();
    }
    settingsButtons.forEach(button => button.addEventListener('click', () => selectSettings(button.dataset.settingsPage)));
    settings.querySelector('.settings-close').addEventListener('click',()=>settings.close());
    function sizeSettings(){
     if(!settings.open)return;
     const active=settingsPages.find(page=>page.classList.contains('settings-active'));
     if(!active)return;
     const originalHeight=settings.style.height;
     settings.style.height='auto';
     settings.classList.add('settings-measuring');
     let tallest=0;
     for(const page of settingsPages){
      for(const other of settingsPages)other.classList.toggle('settings-active',other===page);
      tallest=Math.max(tallest,settingsBody.scrollHeight);
     }
     for(const page of settingsPages)page.classList.toggle('settings-active',page===active);
     settings.classList.remove('settings-measuring');
     const chrome=settings.getBoundingClientRect().height-settingsBody.getBoundingClientRect().height;
     settings.style.height=originalHeight;
     settings.style.height=Math.ceil(tallest+chrome)+'px';
    }
    gear.addEventListener('click',()=>{selectSettings('einstellungen');settings.showModal();sizeSettings();settingsBody.scrollTop=0;});
    window.addEventListener('resize',sizeSettings);
    const portrait = window.matchMedia('(max-width:700px) and (orientation:portrait)');
    const stepFooterActions = Array.from(
      root.querySelectorAll('#abrechnung .wizard-panel .step-heading :is([data-next], #showPreview)'),
      button => {
        const panel = button.closest('.wizard-panel');
        const originalPosition = document.createComment('step action position');
        button.before(originalPosition);
        const footer = document.createElement('div');
        footer.className = 'step-footer-actions';
        return { button, panel, originalPosition, footer };
      }
    );
    function positionStepActions() {
      for (const { button, panel, originalPosition, footer } of stepFooterActions) {
        const focused = root.activeElement === button;
        if (portrait.matches) {
          panel.append(footer);
          footer.append(button);
        } else {
          originalPosition.after(button);
          footer.remove();
        }
        if (focused) button.focus({ preventScroll: true });
      }
    }
    positionStepActions();
    portrait.addEventListener('change', () => {
      positionStepActions();
      root.querySelectorAll('.settlement-section-menu[open]').forEach(menu => { menu.open = false; });
    });
    refreshSavedLogo().then(sizeSettings).catch(() => {
      logoStatus.textContent = 'Das gespeicherte Logo konnte nicht geladen werden.';
    });
    settings.addEventListener('close',()=>{stopLivePreview();gear.focus();});
    exitActions.append(exit,gear);
    root.querySelector('.tabs').before(exitActions);
    root.addEventListener('pointerdown', event => {
      const path = event.composedPath();
      for (const menu of root.querySelectorAll('.settlement-section-menu[open]')) {
        if (!path.includes(menu)) menu.open = false;
      }
    });
    style.textContent += `
      #abrechnung > .page-head{display:flex;flex-direction:row;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:10px 16px}
      #abrechnung > .page-head > div:first-child{flex:1 1 210px;min-width:0}
      #abrechnung > .page-head .actions{display:flex;flex:0 1 416px;flex-wrap:nowrap;justify-content:flex-end;align-items:center;margin-inline-start:auto;min-width:0;max-width:100%;gap:8px}
      #abrechnung > .page-head .actions > .btn{flex:1 1 0;width:204px;min-width:0;max-width:204px;min-height:38px;white-space:nowrap;text-align:center}
      .settlement-draft-status{color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);text-align:right;margin:0 0 10px}
      #abrechnung > .page-head .actions{flex-basis:204px}
      .settlement-draft-status:empty{display:none}
      @container (max-width:520px){
        #abrechnung > .page-head .actions{width:100%;flex:0 1 100%;gap:4px}
        #abrechnung > .page-head .actions > .btn{width:auto;padding-inline:4px;font-size:clamp(10px,2.7cqi,13px)}
      }
      :is(#kontakte,#objekte) > .page-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:10px 16px}
      :is(#kontakte,#objekte) > .page-head > div:first-child{min-width:0}
      :is(#kontakte,#objekte) > .page-head > .actions{justify-self:end;justify-content:flex-end;flex-wrap:nowrap;margin:0}
      :is(#addContact,#addObject){white-space:nowrap;min-height:38px}
      @container (max-width:420px){
        :is(#kontakte,#objekte) > .page-head{column-gap:8px}
        :is(#addContact,#addObject){padding-inline:8px;font-size:clamp(11px,3.2cqi,14px)}
      }
      #einheiten > .page-head{flex-direction:row;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:10px 16px}
      #einheiten > .page-head > div:first-child{flex:1 1 180px;min-width:0}
      .object-header-actions{display:flex;flex:0 1 auto;justify-content:flex-end;align-items:center;margin-inline-start:auto;max-width:100%;gap:8px}
      .object-header-actions .object-switcher{margin:0;min-width:0;max-width:100%}
      .object-header-actions .object-switcher select{width:204px;max-width:100%;min-width:0}
      .object-header-actions .btn{white-space:nowrap;min-height:46px}
      @container (max-width:520px){
        .object-header-actions{flex-wrap:wrap}
      }
      .settlement-exit{padding:10px 20px 0;display:flex;align-items:center;justify-content:space-between}
      .settings-gear{padding:6px;color:var(--nic-green)}
      :is(.settings-dialog,.letter-preview-dialog){width:min(1100px,94vw);max-height:90dvh;box-sizing:border-box;border:1px solid var(--nic-border);border-radius:16px;background:#fff;color:inherit;padding:20px;overflow:hidden}
      :is(.settings-dialog,.letter-preview-dialog)[open]{display:flex;flex-direction:column}
      .settings-dialog > .entry-heading,.settings-dialog > .settings-tabs{flex:none}
      .settings-body{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable}
      .settings-dialog.settings-measuring .settings-body{flex:0 0 auto;overflow:visible}
      :is(.settings-dialog,.letter-preview-dialog)::backdrop{background:rgba(15,23,42,.35)}
      .settings-dialog .entry-heading h2{margin:0}
      .settings-close{font-size:1.5em}
      .settings-close:is(:focus,:focus-visible,:active){outline:none;box-shadow:none;border-color:transparent}
      .settings-close:focus-visible{color:var(--nic-green)}
      .letter-template-heading{margin-bottom:12px}
      .letter-template-heading h3{margin:0}
      .letter-preview-button{margin-inline-start:auto;display:grid;place-items:center;min-width:44px;min-height:44px}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,#closePreview):is(:focus,:active){outline:none!important;box-shadow:none!important}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,#closePreview):focus-visible{outline:none!important;text-decoration:underline;text-underline-offset:4px;color:var(--nic-green)}
      .letter-preview-dialog .entry-heading > button{margin-inline-start:auto;border:0!important;background:transparent!important;box-shadow:none!important;outline:0!important;font-weight:700}
      .letter-preview-dialog .entry-heading > button:is(:focus,:focus-visible,:active){outline:0!important;box-shadow:none!important;border:0!important;text-decoration:none;color:var(--nic-green)}
      .letter-preview-button svg,.letter-formatting svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6}
      .letter-template-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19em),1fr));gap:8px}
      .letter-template-fields :is(select,button){width:100%;height:44px;min-width:0;font:inherit}
      .letter-formatting{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin-block:6px}
      .letter-formatting :is(button,select,input){width:auto;height:44px;min-height:44px;font:inherit}
      .letter-formatting button{display:grid;place-items:center;min-width:44px;padding:4px}
      .letter-formatting input[type="color"]{width:44px;padding:4px;cursor:pointer}
      #settlementLetterTemplate{width:100%;box-sizing:border-box;min-height:14em;padding:12px;border:1px solid var(--nic-border);border-radius:10px;font:inherit;hyphens:auto;overflow-wrap:anywhere}
      .letter-preview-dialog{height:88dvh}
      .letter-preview-dialog iframe{border:0;width:100%;flex:1;min-height:0;margin-top:12px}
      .letter-live-preview{margin-top:24px;min-width:0}
      .letter-live-preview iframe{display:block;width:100%;height:70dvh;border:0;background:#f5f5f5}
      .letter-live-preview iframe[hidden],.letter-live-status:empty{display:none}
      .letter-live-preview p{margin:6px 0}
      .settlement-letter div.letter-body{white-space:normal;hyphens:auto}
      ${letterLogoCss}
      .settings-logo-preview{position:relative;width:100px;height:100px;max-width:100%;margin:0 auto 10px 0;align-self:flex-start}
      .settings-logo-preview.is-expanded{width:413px;height:236px}
      .settings-logo-zoom{display:block;width:100%;height:100%;padding:0;border:0;background:transparent;cursor:zoom-in}
      .settings-logo-preview.is-expanded .settings-logo-zoom{cursor:zoom-out}
      .settings-logo-tooltip{
        display:none;position:absolute;inset-inline-start:0;bottom:0;z-index:3;
        box-sizing:border-box;width:max-content;max-width:min(28ch,70vw);padding:4px 8px;
        border-radius:4px;background:var(--nic-ink);color:white;
        font-size:var(--nic-hint-font-size,12px);overflow-wrap:anywhere;pointer-events:none;
      }
      @media (hover:hover){
        .settings-logo-zoom:hover + .settings-logo-tooltip:not(:empty){display:block}
      }
      .settings-logo-preview[hidden],.settings-logo-image[hidden]{display:none}
      .settings-logo-preview .settings-logo-image{display:block;width:100%;height:100%;margin:0;max-width:100%;object-fit:contain;object-position:left center}
      .settings-logo-remove{position:absolute;top:0;right:0;z-index:2;border:0;background:transparent;color:#b42318;font:inherit;font-size:24px;line-height:1;width:28px;height:28px;padding:0;cursor:pointer;text-shadow:0 0 3px white,0 0 5px white}
      .settings-logo-remove:hover,.settings-logo-remove:focus-visible{color:#801b13}
      .letter-logo-selected{outline:2px solid var(--nic-green);outline-offset:2px}
      .letter-logo-remove{position:absolute;z-index:2;width:28px;height:28px;border:1px solid var(--nic-border);border-radius:5px;background:white;color:#b42318;font-size:22px;line-height:1;cursor:pointer}
      .letter-logo-remove[hidden]{display:none}
      .settings-tabs{display:flex;flex-wrap:wrap;gap:16px;border-bottom:1px solid var(--nic-border);margin-top:12px}
      .export-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px}
      .export-tiles article{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;border:1px solid var(--nic-border);border-radius:var(--nic-radius,14px);background:var(--nic-settlement-surface)}
      .export-tiles :is(h4,p){margin:0}
      .export-tiles article p{flex:1}
      .export-tiles .btn{max-width:100%;white-space:normal;text-align:left;margin-top:auto;min-height:44px;box-sizing:border-box}
      .export-status:empty{display:none}
      .settings-selected{color:var(--nic-green);border-bottom:3px solid var(--nic-green)}
      .settings-dialog .page{display:none;padding:16px 0 0}
      .settings-dialog .page.settings-active{display:block}
      #schluessel .object-switcher{margin:0 0 12px}
      #keyObjectSelect{width:100%;font-weight:700}
      #schluessel .form-grid[hidden]{display:none!important}
      #schluessel .custom-position-input-row{display:flex;align-items:center;gap:6px;min-width:0;width:100%}
      #schluessel .custom-position-input-row select{flex:1 1 0;min-width:0;width:0}
      #schluessel .custom-position-remove,#schluessel .custom-position-spacer{flex:0 0 32px;width:32px;height:32px}
      #schluessel .custom-position-remove{display:inline-flex;align-items:center;justify-content:center;padding:0;line-height:1;font-size:20px}
      .settlement-exit-button,.add-rent-period{border:0;background:transparent;text-decoration:none;cursor:pointer;text-align:left}
      .settlement-exit-button{display:inline-flex;align-items:center;gap:8px;padding:6px 0;color:var(--nic-ink);font-size:max(16px,var(--nic-body-font-size,16px));font-weight:700}
      .settlement-exit-button span{font-size:1.25em;line-height:1}
      .settlement-exit-button:focus-visible{outline:2px solid currentColor;outline-offset:3px}
      #abrechnung .wizard-panel{height:auto;min-height:0}
      .billing-group{border:1px solid var(--nic-border);border-radius:12px;padding:0 12px;margin-bottom:10px;min-width:0}
      .billing-group summary{display:flex;align-items:center;gap:8px;width:100%;list-style:none;padding:10px 0;font-weight:700;cursor:pointer}
      .billing-group summary::-webkit-details-marker{display:none}
      .entry-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .entry-toggle{flex:none;font-size:1.4em;color:var(--nic-green);padding:4px 8px}
      #contactEntryBody[hidden],#objectEntryBody[hidden],#unitEntryBody[hidden],#objectOverview[hidden]{display:none!important}
      .object-entry-grid.entry-open{grid-template-columns:minmax(0,1fr)}
      .object-entry-grid.entry-open #objectDetailPanel{grid-column:1/-1}
      #kontakte .grid > article:last-child,#objectDetailPanel,#unitEntryCard{background:var(--nic-settlement-surface)}
      .entry-heading h3{margin:0}
      #kontakte > .grid, .object-entry-grid, #einheiten > .grid{align-items:start}
      #kontakte .grid > article:last-child, #objectDetailPanel, #unitEntryCard{align-self:start}
      #kontakte .grid > article:last-child > .entry-heading, #objectDetailPanel > .split, #unitEntryCard > .entry-heading{min-height:62px;align-items:center}
      #kontakte .grid > article:last-child > .entry-heading h3, #objectDetailPanel > .split h3, #unitEntryCard > .entry-heading h3{margin:0 0 14px;line-height:1.25}
      #kontakte .grid > article:last-child > .entry-heading .muted, #objectDetailPanel > .split .muted, #unitEntryCard > .entry-heading .muted{line-height:1.5}
      #kontakte .grid > article:last-child > .entry-heading > div, #objectDetailPanel > .split > div, #unitEntryCard > .entry-heading > div{min-width:0}

      #contactEntryBody,#unitEntryBody,#objectEntryBody{padding-top:14px}
      .billing-contact-select-line{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .billing-contact-select-line select{flex:1;min-width:160px}
      .billing-contact-select-line .contact-edit{white-space:nowrap;text-decoration:none;background:transparent;border:0;box-shadow:none}
      .allocation-mapping-group{min-width:0;grid-column:1/-1}
      .allocation-mapping-group > .form-grid{padding-top:8px;min-width:0}
      .allocation-mapping-group > summary{font-weight:400}
      .allocation-mapping-group > summary::after{font-weight:700}
      .allocation-mapping-group > summary:hover{box-shadow:none;background:transparent}
      .billing-group summary::after{content:'+';margin-inline-start:auto;flex:none;color:var(--nic-green)}
      .billing-group[open] summary::after{content:'−'}
      .billing-group > :not(summary){margin-bottom:12px}
      .billing-group .field{min-width:0}
      .table-import-panel{margin-top:16px;min-width:0}
      .table-import-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:14px 0}
      .table-import-filters .field{min-width:0}
      .table-import-rows{display:grid;gap:5px;margin:12px 0}
      .import-row-select{display:flex;align-items:center;gap:8px;overflow-wrap:anywhere}
      .import-row-select input{width:16px;height:16px;flex:none}
      .table-import-map{width:100%;table-layout:fixed}
      .table-import-map td,.table-import-map th{overflow-wrap:anywhere;vertical-align:top}
      .table-import-map select{width:100%;min-width:0}
      .import-mapped{color:var(--nic-green)}
      .table-import-panel .foot-actions{flex-wrap:wrap;gap:8px}
      @container(max-width:520px){.table-import-map,.table-import-map tbody,.table-import-map tr,.table-import-map td{display:block;width:100%}.table-import-map thead{display:none}.table-import-map tr{padding:8px 0;border-bottom:1px solid var(--nic-border)}}

      .archive-link{display:block;text-align:left;line-height:1.5;white-space:nowrap;flex:1 1 auto;min-width:max-content}
      .archive-sent{color:var(--nic-green)}
      .mobile-unit-overview{display:none}
      @media (max-width:700px) and (orientation:portrait){
        #einheiten .unit-overview-card{padding-inline:0;border:0;box-shadow:none}
        #einheiten .unit-overview-card > table{display:none}
        #einheiten .mobile-unit-overview{display:block;min-width:0}
        .mobile-unit-tools{display:flex;align-items:center;gap:8px;margin-block:4px 8px}
        .mobile-unit-tools .mini{margin-inline-end:auto}
        .mobile-unit-tools button,.mobile-unit-mark{color:var(--nic-green)}
        .mobile-unit-tools button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:36px}
        .mobile-unit-overview [hidden]{display:none!important}
        .mobile-unit-overview input,.mobile-unit-overview select{box-sizing:border-box;width:100%;min-width:0;min-height:var(--nic-field-height);font-size:max(16px,var(--nic-body-font-size,16px))}
        .mobile-unit-overview > input[type=search]:not([hidden]){margin-block-end:5px}
        .mobile-unit-filters{display:grid;gap:8px;margin-block:8px}
        .mobile-unit-entry{border-top:1px solid var(--nic-border);padding-block:6px}
        .mobile-unit-entry-head{display:flex;align-items:center;gap:6px}
        .mobile-unit-toggle{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:1;min-width:0;min-height:44px;padding-inline:0;line-height:1.4;hyphens:none}
        .mobile-unit-toggle span:first-child{min-width:0;overflow-wrap:anywhere}
        .mobile-unit-mark{font-size:1.3em;flex:none}
        .mobile-unit-entry-head .record-edit{flex:none}
        .mobile-unit-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:4px 0;padding:10px;background:var(--nic-settlement-surface);border-radius:8px}
        .mobile-unit-detail dt,.mobile-unit-detail dd{margin:0;min-width:0;overflow-wrap:anywhere}
        .mobile-unit-detail dd{text-align:right;font-weight:650}
      }
      .archive-filter-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .archive-filter-heading h3{margin:0;min-width:0}
      .archive-filter-toggle,.archive-filter-summary{display:none}
      @media (max-width:700px) and (orientation:portrait){
        #settlementArchive{border:0;box-shadow:none;padding-inline:0}
        .archive-filter-toggle{display:inline-flex;align-items:center;gap:3px;flex:none;color:var(--nic-green);min-height:44px;padding:4px}
        .archive-filter-toggle:is(:hover,:active),.archive-filter-chip:is(:hover,:active){box-shadow:none;filter:none;transform:none}
        .archive-filters-open .archive-filter-chevron{transform:rotate(180deg)}
        #settlementArchive .archive-filter-fields{display:none;grid-template-columns:minmax(0,1fr)}
        #settlementArchive.archive-filters-open .archive-filter-fields{display:grid}
        #settlementArchive .archive-filter-fields .field select{width:100%;min-width:0;max-width:100%;box-sizing:border-box;height:var(--nic-field-height);min-height:var(--nic-field-height);font-size:max(16px,var(--nic-body-font-size,16px))}
        .archive-filter-summary{display:flex;flex-wrap:wrap;gap:6px;margin-block:8px 14px}
        .archive-filters-open .archive-filter-summary{display:none}
        .archive-filter-chip{background:#f1f5f8;border-radius:6px;padding:6px 9px;max-width:100%;overflow-wrap:anywhere;font-weight:400}
      }
      #settlementArchiveContent > div:last-child{overflow-x:auto}
      .settlement-archive-row{display:flex;align-items:center;flex-wrap:nowrap;min-width:max-content;gap:12px;padding-block:12px}
      .settlement-archive-row .archive-delete{display:inline-flex!important;visibility:visible!important;align-items:center;justify-content:center;flex:0 0 32px;margin-inline-start:auto;color:var(--nic-red);background:transparent;border:0}
      .archive-actions{display:flex;flex:0 0 auto;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:6px;margin-inline-start:auto}
      .archive-actions .archive-icon-button{display:grid;place-items:center;min-width:36px;min-height:36px}
      .archive-actions .archive-icon-button:disabled{visibility:visible;opacity:.55}
      .archive-icon-button svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      .settlement-archive .a4-page{display:block;width:auto;min-height:0;margin-block:12px;box-shadow:none}
      .settlement-archive .settlement-letter{white-space:pre-line}
      .archive-block{white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0}
      .shell > .page{padding-inline:0;width:100%;max-width:none;box-sizing:border-box}
      .settlement-archive{margin-top:16px;width:100%;max-width:none;box-sizing:border-box}
      .shell > .page > .wizard-panel,.shell > .page > .grid,.shell > .page > .summary{width:100%;max-width:none;box-sizing:border-box}
      #settlementArchiveContent[hidden]{display:none!important}
      #settlementArchiveContent:not([hidden]){padding-top:12px}
      #tenantDetails .billing-group{margin-bottom:10px}
      .unit-features{margin-top:16px}
      .unit-features .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      .unit-feature-checks{display:flex;flex-direction:row;flex-wrap:wrap;gap:12px 18px;grid-column:1/-1}
      .unit-feature-checks label{display:flex;align-items:center;gap:6px;cursor:pointer}
      .unit-feature-checks input[type=checkbox]{width:16px;height:16px;margin:0;flex:none}
      #abrechnung .wizard-panel[data-panel="1"] .billing-unit-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      .billing-unit-grid .field{min-width:0}
      .billing-unit-area-row{grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;min-width:0}
      @container(max-width:520px){.billing-unit-area-row{grid-template-columns:1fr}}
      @media(max-width:600px){.billing-unit-area-row{grid-template-columns:1fr}}
      .billing-object-grid{display:grid;gap:12px;min-width:0}
      .billing-object-row{display:grid;gap:12px;min-width:0}
      .billing-object-row-1{grid-template-columns:minmax(0,1fr)}
      .billing-object-row-2{grid-template-columns:repeat(2,minmax(0,1fr))}
      .billing-object-row-3{grid-template-columns:repeat(3,minmax(0,1fr))}
      .billing-object-row .field{min-width:0}
      .billing-object-row input,.billing-object-row select{width:100%;min-width:0}
      #objectDetailPanel .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      #objectDetailPanel .object-contact-first{grid-column:1}
      #objectDetailPanel .field{min-width:0}
      .contact-detail-group:first-of-type{margin-top:16px}
      .contact-detail-group summary:focus-visible{outline:2px solid var(--nic-green);outline-offset:2px}
      .billing-contact-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 12px;margin:10px 0;overflow-wrap:anywhere}
      .billing-contact-fields dt{font-size:var(--nic-subtext-font-size,14px);color:var(--nic-muted)}
      .billing-contact-fields dd{margin:0}
      .billing-contact-group{margin-top:12px;min-width:0}
      .billing-contact-group > .section-title{margin:0 0 6px}
      .billing-contact-group > .billing-contact-fields{margin:0}
      .billing-contact-group:nth-child(2) .billing-contact-fields > div:first-child{grid-column:1/-1}
      #abrechnung .wizard-panel[data-panel="2"] .position-table-wrap{overflow:visible;max-height:none;container-type:inline-size}
      .position-table{min-width:0;table-layout:fixed;--position-euro-width:1.35em}
      .position-table th{white-space:nowrap;font-size:var(--nic-subtext-font-size,14px)}
      .position-table .group-row td{padding:0;background:#fff;border:0;box-shadow:inset 0 0 0 1px var(--nic-border);border-radius:12px;overflow:hidden}
      #abrechnung [data-panel="1"] .billing-group{background:#fff}
      #abrechnung [data-panel="1"] .billing-group[open]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="2"] .position-section-toggle[aria-expanded="true"]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="1"] .billing-group:not([open]) > summary,
      #abrechnung [data-panel="2"] .position-section-toggle[aria-expanded="false"]{background:#fff}
      #abrechnung [data-panel="2"] .position-table{border-spacing:0}
      #abrechnung [data-panel="2"] .position-table .group-row td{border-radius:12px}
      #abrechnung [data-panel="2"] .position-table .group-row:has([aria-expanded="true"]) td{background:var(--nic-settlement-surface);border-radius:12px 12px 0 0;box-shadow:none}
      #abrechnung [data-panel="2"] .position-table .group-row:has([aria-expanded="true"]) .position-section-toggle{border-radius:12px 12px 0 0}
      #abrechnung [data-panel="2"] .position-table :is(.review-position-row,.subtotal-row:not(.grand-total-row),.add-row){background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="2"] .position-table :is(.review-position-row,.subtotal-row:not(.grand-total-row),.add-row) td{background:transparent}
      #abrechnung [data-panel="2"] .position-table .add-row{border-radius:0 0 12px 12px}
      #abrechnung [data-panel="2"] .position-table .add-row td{border-radius:0 0 12px 12px;background:var(--nic-settlement-surface);padding-bottom:10px}
      #abrechnung [data-panel="2"] .position-table .group-row:not(:first-child) td{border-top:10px solid #fff}
      #abrechnung [data-panel="2"] .position-table .review-input,
      #abrechnung [data-panel="1"] .billing-group :is(input:not([type=checkbox],[type=radio]),select,textarea){background-color:#fff}
      #abrechnung #unitReviewTable:not(.position-table-stacked) .review-position-row td.position-action-cell{vertical-align:top}
      #abrechnung #unitReviewTable:not(.position-table-stacked) .review-position-row td:not(.position-action-cell){vertical-align:top}
      #abrechnung [data-panel="2"] .position-table-stacked tr:not(.group-row):not(.grand-total-row){margin-bottom:0}
      #abrechnung [data-panel="2"] .position-table-stacked .group-row:has([aria-expanded="true"]){margin-bottom:0}
      #abrechnung [data-panel="2"] .position-table-stacked .review-position-row{border-radius:0}
      #abrechnung [data-panel="2"] .position-table-stacked .add-row{margin-bottom:10px}

      .position-table .subtotal-row td:first-child{border-radius:12px 0 0 12px}
      .position-table .subtotal-row td:last-child{border-radius:0 12px 12px 0}
      .position-balance-panel{border-radius:12px;background:var(--nic-settlement-surface);padding:10px 12px;margin-block:10px}
      .position-balance-panel summary{border-radius:12px;cursor:pointer}
      .position-controls{position:relative;display:flex;align-items:center;gap:5px;min-width:0}
      .position-controls .review-position{flex:1;min-width:0;width:0}
      .position-suggestions{position:absolute;z-index:21;inset-block-start:calc(100% + 4px);inset-inline-start:0;width:max-content;min-width:min(100%,calc(100cqw - 24px));max-width:calc(100cqw - 24px);max-height:14rem;overflow:auto;box-sizing:border-box;padding:4px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow)}
      .position-suggestions[hidden]{display:none}
      .position-suggestions [role="option"]{padding:6px 10px;border-radius:4px;cursor:pointer;white-space:normal;overflow-wrap:anywhere}
      .position-suggestions [role="option"]:is(:hover,[aria-selected="true"]){background:var(--nic-settlement-surface)}
      .position-note{flex:0 0 auto}
      .position-note-toggle{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;background:transparent;box-shadow:none;color:var(--nic-green);font-size:20px;font-weight:700;line-height:1}
      .position-note:has(.review-note:not(:placeholder-shown)) .position-note-toggle,.position-note-toggle:hover{background:transparent;border:0;box-shadow:none}
      .position-note .review-note{position:absolute;z-index:20;top:calc(100% + 6px);left:0;width:23em;box-sizing:border-box;max-width:calc(100cqw - 24px);padding:10px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow);font:inherit}
      .position-note .review-note[hidden]{display:none!important}
      #unitReviewTable .review-confirmation-slot{height:32px;min-height:32px;box-sizing:border-box;padding-top:4px;min-width:0}
      #unitReviewTable .review-confirmation-slot .confirm-review-field{height:28px;min-height:0;max-width:100%;box-sizing:border-box;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
      #positionReviewStatus:empty{display:none}
      .position-table .review-position-row td.position-action-cell{vertical-align:middle}
      #unitReviewTable .review-position-row .remove-position{display:inline-flex;align-items:center;justify-content:center;vertical-align:top;width:32px;height:var(--nic-review-field-height);padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--nic-red);font-size:1.3em;line-height:1;cursor:pointer}
      #unitReviewTable .review-position-row .remove-position:is(:hover,:active){border:0;background:transparent;box-shadow:none;transform:none;filter:none}
      #unitReviewTable .review-position-row td.position-action-cell{vertical-align:middle}
      .position-money-field{position:relative;min-width:0}
      .position-money-field::after{content:'€';position:absolute;inset-inline-end:9px;top:calc(var(--nic-review-field-height) / 2);transform:translateY(-50%);color:var(--nic-muted);pointer-events:none;font-size:var(--nic-subtext-font-size,14px);font-variant-numeric:tabular-nums}
      .position-money-field .review-input{padding-inline-end:calc(8px + var(--position-euro-width));text-align:right}
      .position-table-stacked .subtotal-row{border-radius:12px;overflow:hidden;background:var(--nic-settlement-surface)}
      /* Match the 10px gap between the accordion groups in the details step. */
      .position-table{border-spacing:0 10px}
      .position-table-stacked .group-row{margin-bottom:10px}
      .position-section-toggle{border-radius:12px}
      #abrechnung button[data-add-position]{
        box-sizing:border-box;display:inline-flex;justify-content:flex-start;align-items:center;
        width:300px;max-width:100%;min-height:42px;white-space:normal;text-align:left;
        background:#f6c944;border-color:#e1b52b;color:#302600;
      }
      #abrechnung button[data-add-position]:hover{background:#edbd2f}
      #abrechnung .position-table .add-row td{padding-inline:0}
      #abrechnung #positionModeHint[hidden]{display:none!important}
      .position-section-toggle{display:grid;grid-template-columns:var(--position-column-tracks);align-items:center;justify-content:space-between;gap:0;width:100%;border:0;background:transparent;color:inherit;font:inherit;text-align:left;padding:10px 0;cursor:pointer;box-shadow:none}
      .position-section-toggle .section-summary-title{grid-column:1/3;min-width:0;overflow-wrap:anywhere;padding-inline:9px}
      .position-section-toggle .section-summary-total{grid-column:3}
      .position-section-toggle .section-summary-share{grid-column:6}
      .position-section-toggle :is(.section-summary-total,.section-summary-share){min-width:0;padding-inline:9px;color:var(--nic-ink);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
      .position-section-toggle .position-section-symbol{grid-column:7;padding-inline-end:10px}
      .position-section-toggle[aria-expanded="true"] .section-summary-title{grid-column:1/7}
      .position-section-toggle[aria-expanded="true"] :is(.section-summary-total,.section-summary-share){display:none}
      .position-table-stacked .position-section-toggle{grid-template-columns:minmax(0,1fr) auto;row-gap:6px}
      .position-table-stacked .position-section-toggle .section-summary-title,.position-table-stacked .position-section-toggle[aria-expanded="true"] .section-summary-title{grid-column:1;grid-row:1}
      .position-table-stacked .position-section-toggle .position-section-symbol{grid-column:2;grid-row:1}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share){grid-column:1/-1;font-size:.9em}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share):empty{display:none}
      .position-table-stacked .position-section-toggle :is(.section-summary-total,.section-summary-share):not(:empty)::before{content:attr(data-label) ': ';font-weight:400}
      .position-table :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){white-space:nowrap}
      .position-section-symbol{margin-inline-start:auto;flex:none;color:var(--nic-green)}
      .position-section-symbol::before{content:'+'}
      .position-section-toggle[aria-expanded="true"] .position-section-symbol::before{content:'−'}
      .position-section-toggle:focus-visible{outline:2px solid var(--nic-green);outline-offset:-2px}
      #positionTemplateBody.collapsed-umlagefaehig > :is([data-category="umlagefaehig"],[data-subtotal="umlagefaehig"],[data-position-section="umlagefaehig"]),
      #positionTemplateBody.collapsed-nicht_umlagefaehig > :is([data-category="nicht_umlagefaehig"],[data-subtotal="nicht_umlagefaehig"],[data-position-section="nicht_umlagefaehig"]),
      #positionTemplateBody.collapsed-ruecklage > :is([data-category="ruecklage"],[data-subtotal="ruecklage"],[data-position-section="ruecklage"]),
      #positionTemplateBody.collapsed-einnahmen > :is([data-category="einnahmen"],[data-subtotal="einnahmen"],[data-position-section="einnahmen"]){display:none!important}
      .position-table thead th{position:static;vertical-align:top}
      .position-table .review-input{max-width:100%}
      .position-table thead th,.position-table .review-position-row td{box-sizing:border-box;padding-inline:6px}
      .position-table .review-position-row td{vertical-align:middle}
      .position-table :is(.review-money,.review-base,.review-share,.review-result){
        display:block;width:100%;text-align:right;font-variant-numeric:tabular-nums;
      }
      .position-table :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){
        text-align:right;padding-inline:6px 15px;font-variant-numeric:tabular-nums;
      }
      .position-table-stacked,.position-table-stacked tbody{display:block}
      .position-table-stacked thead{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
      .position-table-stacked tr{display:block;margin-bottom:8px}
      .position-table-stacked td{display:block}
      .position-table-stacked td:empty{display:none}
      .position-table-stacked .review-position-row{
        display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--position-card-field-width)),1fr));
        gap:4px;border:1px solid var(--nic-border);border-radius:8px;padding:3px;
      }
      .position-table-stacked .review-position-row td{min-width:0;border:0}
      .position-table-stacked .review-position-row td:first-child{grid-column:1/-1}
      .position-table-stacked .review-position-row td:not(:empty)::before{content:attr(data-label);display:block;color:var(--nic-muted);overflow-wrap:anywhere}
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share){
        display:flex;justify-content:space-between;gap:8px;text-align:right;
      }
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share):empty{display:none}
      .position-table-stacked :is(.subtotal-total,.grand-total)::before{content:'Gesamtbetrag: '}
      .position-table-stacked :is(.subtotal-share,.grand-share)::before{content:'Ihr Betrag: '}
      .position-table-stacked :is(.subtotal-total,.subtotal-share,.grand-total,.grand-share,.section-summary-total,.section-summary-share)::before{
        min-width:0;text-align:left;white-space:normal;overflow-wrap:anywhere;
      }
      @media screen{
        .preview-overlay{position:static;z-index:auto;background:transparent;overflow:visible;padding:14px 0;scroll-margin-top:80px}
        .preview-toolbar{color:var(--nic-ink);flex-wrap:wrap;gap:8px}
        .preview-toolbar > div,.preview-modes{display:flex;gap:8px;flex-wrap:wrap}
        .a4-page{max-width:100%;overflow:visible;overflow-wrap:anywhere}
        .a4-table .num{white-space:normal}
      }
      /* Shared control dimensions, including native iOS Safari selects. */
      :host{--nic-field-height:max(46px,calc(1.5em + 22px));--nic-review-field-height:40px;--nic-next-width:19em}
      .field input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),.field select,.object-switcher select,
      #abrechnung .wizard-panel[data-panel="1"] .field input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]),
      #abrechnung .wizard-panel[data-panel="1"] .field select{
        box-sizing:border-box;height:var(--nic-field-height);min-height:var(--nic-field-height);padding:10px 12px;
        font:inherit;line-height:1.5;min-width:0;
      }
      select.field,.field select,.object-switcher select,select.review-input{
        appearance:none;-webkit-appearance:none;
        background-color:#fff;
        background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M4 6l4 4 4-4' fill='none' stroke='%23596674' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
        background-repeat:no-repeat;background-position:right 10px center;background-size:16px;
        padding-inline-end:32px;
      }
      #abrechnung .wizard-panel[data-panel="1"] .field select{padding-inline-end:32px}
      .review-input{box-sizing:border-box;height:var(--nic-review-field-height);min-height:var(--nic-review-field-height);line-height:1.5}
      select.review-input{padding-inline-end:30px}
      .wizard-panel .step-heading{flex-wrap:wrap}
      .step-heading-actions{justify-content:flex-end;flex-wrap:wrap;min-width:0;max-width:100%;margin-inline-start:auto}
      .step-heading-actions .back-step{border:0;background:transparent;box-shadow:none}
      :is(.step-heading-actions .back-step,.settlement-exit-button,.add-rent-period):is(:hover,:active){background:transparent;border-color:transparent;box-shadow:none;filter:none;transform:none;text-decoration:none}
      .btn.settlement-highlight{background:#f6c944;border-color:#e1b52b;color:#302600}
      .btn.settlement-highlight:enabled:hover{background:#edbd2f;filter:none}
      .import-assignment-dialog{width:min(760px,calc(100% - 32px));max-height:calc(100dvh - 32px);overflow:auto;border:1px solid var(--nic-border);border-radius:12px;background:white;color:var(--nic-ink);padding:20px}
      .import-assignment-dialog::backdrop{background:rgba(15,23,42,.35)}
      .import-assignment-group{border-top:1px solid var(--nic-border);padding:16px 0;display:grid;gap:20px}
      .import-assignment-group [hidden]{display:none!important}
      .import-log-section{margin-block:20px}.import-log-section h3{margin:0}.import-log-section [hidden]{display:none!important}.import-log-detail{padding:8px 0 12px}.import-log-detail p{overflow-wrap:anywhere}.import-log-entry .contact-delete{margin-inline-start:auto}
      .import-object-heading{display:grid;gap:4px}.import-object-heading h4,.import-object-heading p{margin:0}.import-assignment-dialog .import-object-heading h4{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}
      .import-assignment-group label.field{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}.import-assignment-group label.field :is(input,select){font-weight:400}
      .import-progress-dialog{width:min(480px,calc(100% - 32px));border:1px solid var(--nic-border);border-radius:12px;background:white;color:var(--nic-ink);padding:20px}.import-progress-dialog::backdrop{background:rgba(15,23,42,.35)}.import-progress-dialog p{margin:0;font-size:var(--nic-body-font-size,16px);font-weight:700}.import-progress-dialog button{margin-top:16px}
      .import-assignment-dialog .foot-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
      .import-assignment-dialog [role=status]{color:var(--nic-red)}


      #abrechnung .wizard-step.completed{position:relative;background:#e7f4eb;border-color:#a9cfb4;color:var(--nic-ink)}
      .wizard-completion-mark{position:absolute;inset-block-start:4px;inset-inline-end:6px;font-style:normal;color:var(--nic-green)}
      .step-heading-actions .back-step:focus-visible{outline:2px solid var(--nic-green);outline-offset:2px}
      .wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{
        box-sizing:border-box;width:var(--nic-next-width);min-width:0;max-width:100%;flex:0 0 auto;
        min-height:44px;margin-inline-start:auto;align-self:flex-end;white-space:normal;
      }
      @container (max-width:900px){
        .step-heading-actions{width:100%}
        .wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{width:min(100%,var(--nic-next-width))}
      }
      @media(max-width:600px){
        .field input:not([type=checkbox]):not([type=radio]):not([type=file]),.field select,.object-switcher select,.review-input,
        #abrechnung .wizard-panel[data-panel="1"] .field input:not([type=checkbox]):not([type=radio]):not([type=file]),
        #abrechnung .wizard-panel[data-panel="1"] .field select{font-size:16px}
      }
      .settlement-section-menu{display:none;position:relative;font-size:max(16px,var(--nic-body-font-size,16px))}
      .settings-menu{margin:12px 0 0;flex:none;z-index:10}
      #wegUploadButton,#startManual{min-height:var(--nic-field-height);display:inline-flex;align-items:center;justify-content:center}
      .intake-button-label{display:grid;grid-template-columns:1.2em minmax(0,1fr);gap:8px;align-items:center;width:16ch;max-width:100%;text-align:left;white-space:nowrap}
      .intake-button-label > span:first-child{text-align:center}
      .settlement-section-menu > summary{
        display:flex;align-items:center;justify-content:space-between;gap:8px;
        min-height:46px;box-sizing:border-box;padding:8px 10px;
        border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);background:var(--nic-settlement-surface);
        cursor:pointer;list-style:none;font-weight:700;hyphens:none;overflow-wrap:anywhere;
      }
      .settlement-section-menu > summary::-webkit-details-marker{display:none}
      .settlement-section-menu > summary::after{
        content:'';flex:none;width:7px;height:7px;margin-inline:2px;
        border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg);
      }
      .settlement-section-menu[open] > summary::after{transform:translateY(2px) rotate(225deg)}
      .settlement-section-menu > ul{
        position:absolute;inset:calc(100% + 4px) 0 auto;z-index:5;box-sizing:border-box;
        margin:0;padding:4px 0;list-style:none;border:1px solid var(--nic-border);
        border-radius:var(--nic-radius,12px);background:#fff;box-shadow:0 6px 16px rgba(15,23,42,.16);
        max-height:50dvh;overflow:auto;
      }
      .settlement-section-menu li > button{
        display:block;box-sizing:border-box;width:100%;min-height:44px;padding:8px 10px;
        font:inherit;line-height:1.35;hyphens:none;
      }
      .settlement-section-menu button:is([aria-current="true"],:hover,:focus-visible){
        color:var(--nic-green);background:var(--nic-settlement-surface);
      }
      .settlement-section-menu button:focus-visible{outline-offset:-2px}
      @media (max-width:700px) and (orientation:portrait){
        .shell > .tabs{display:none}
        .settlement-section-menu{display:block}
        .settlement-page-menu{margin:12px 0}
        #abrechnung .wizard-steps{grid-template-columns:minmax(0,1fr)}
        #abrechnung .wizard-step{width:100%;min-width:0;padding-inline-end:24px}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions){width:100%}
        #abrechnung .step-heading-actions .back-step{text-align:start;padding-inline-start:0}
        #abrechnung .step-footer-actions{margin-block-start:16px}
        #abrechnung .step-footer-actions > .btn{
          box-sizing:border-box;width:100%;min-height:var(--nic-field-height);height:auto;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        #abrechnung [data-panel="0"] .actions{flex-wrap:wrap}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions) > .btn,
        #abrechnung [data-panel="0"] #heaterUpload{
          box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:0 0 auto;
          margin-inline:0;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        .settings-dialog{width:min(1100px,98vw);max-width:98vw;padding-inline:clamp(8px,2.5vw,12px)}
        .settings-dialog .settings-body{padding-inline:4px;box-sizing:border-box}
        .settings-dialog #schluessel .field{min-width:0}
        .settings-dialog #schluessel .field :is(input,select){min-width:0;max-width:100%;width:100%;box-sizing:border-box}
        .settings-dialog > .settings-tabs{display:none}
        .settings-body{scrollbar-gutter:auto}
        .settings-dialog #schluessel select{font-size:max(16px,var(--nic-body-font-size,16px))}
        #schluessel > .card{border:0;box-shadow:none;padding:0}
        #schluessel .allocation-mapping-group{padding-inline:8px}
        #schluessel .allocation-mapping-group > summary{gap:4px;hyphens:none}
      }
      .input-with-unit{position:relative;width:100%;min-width:0}
      .input-with-unit::after{content:attr(data-unit);position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%);color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);line-height:1;pointer-events:none}
      .field .input-with-unit input,#abrechnung .wizard-panel[data-panel="1"] .field .input-with-unit input{padding-inline-end:48px}
      .input-with-unit input[type=number]{appearance:textfield;-moz-appearance:textfield}
      .input-with-unit input[type=number]::-webkit-inner-spin-button,.input-with-unit input[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
      /* One shared size for all top-level menu header action buttons. */
      :host{--nic-header-action-width:204px;--nic-header-action-height:46px;--nic-header-action-font:var(--nic-subtext-font-size,14px)}
      #kontakte > .page-head > .actions > .btn,
      #objekte > .page-head > .actions > .btn,
      #einheiten > .page-head > .actions > .btn,
      #abrechnung > .page-head > .actions > .btn{
        box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;
        flex:0 0 var(--nic-header-action-width);width:var(--nic-header-action-width);min-width:0;max-width:var(--nic-header-action-width);
        height:var(--nic-header-action-height);min-height:var(--nic-header-action-height);
        padding:8px 6px;font-size:var(--nic-header-action-font);white-space:nowrap;text-align:center;
      }
      #abrechnung > .page-head > .actions{flex-basis:calc(2 * var(--nic-header-action-width) + 8px)}
      @container (max-width:520px){
        :host{--nic-header-action-width:min(204px,calc((100cqi - 76px)/2));--nic-header-action-font:clamp(10px,2.7cqi,14px)}
        #abrechnung > .page-head > .actions{flex-basis:100%;gap:4px}
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn{padding-inline:3px}
      }
      @media (max-width:700px) and (orientation:portrait){
        #einheiten > .page-head > div:first-child{flex-basis:100%}
        #einheiten > .page-head > .object-header-actions{
          width:100%;flex:0 0 100%;flex-direction:column;align-items:stretch;margin-inline:0;
        }
        .object-header-actions .object-switcher{width:100%}
        .object-header-actions #unitObjectSelect{display:none}
        .unit-object-menu{width:100%;min-width:0}
        .unit-object-menu > summary{font-weight:400}
        #einheiten > .page-head > .actions > .btn{
          width:100%;max-width:100%;flex:none;padding-inline:10px;
          font-size:var(--nic-subtext-font-size,14px);white-space:normal;
        }
      }
      .step-heading h3[tabindex="-1"]:focus{outline:none}
      .distribution-inner{border:0;border-radius:0;background:transparent;padding:0;width:100%;min-width:0;box-sizing:border-box}
      #timeDistribution{container-type:inline-size;width:100%;min-width:0}
      .distribution-summary{width:100%;table-layout:fixed}
      .distribution-summary th,.distribution-summary td{box-sizing:border-box;overflow-wrap:anywhere;vertical-align:middle;text-align:left}
      .distribution-summary th{width:25%}
      .distribution-summary th:nth-child(3){width:34%}
      .distribution-summary th:nth-child(2){width:21%}
      .distribution-summary th:last-child{width:30%}
      .distribution-summary th:nth-child(3){width:29%}
      .distribution-summary th:first-child{width:20%}
      .distribution-balance-money{display:inline-block;min-width:var(--balance-money-width,0ch);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .distribution-balance-label{white-space:normal;overflow-wrap:normal}
      @container (max-width:760px){.distribution-balance-label{display:block}.distribution-summary th:last-child{width:26%}.distribution-summary th:nth-child(3){width:30%}.distribution-summary th:first-child{width:23%}}
      .distribution-payment-editor{display:flex;align-items:center;flex-wrap:wrap;gap:5px}
      .distribution-payment-editor.field input{flex:0 0 auto;width:calc(var(--payment-width,10ch) + 24px);max-width:100%;text-align:right;font-variant-numeric:tabular-nums}
      .distribution-amount-field{display:contents}
      @media (max-width:700px) and (orientation:portrait){
        #timeDistribution .distribution-amount-field{display:block;position:relative;min-width:0}
        #timeDistribution .distribution-amount-field::after{content:'€';position:absolute;inset-inline-end:10px;top:50%;transform:translateY(-50%);color:var(--nic-muted);pointer-events:none}
      }
      .distribution-payment-editor input.payment-pending{border-color:var(--nic-red)}
      .distribution-payment-editor .btn{padding:4px 7px;min-width:0;max-width:100%;min-height:0;font-size:.8em;white-space:normal;overflow-wrap:anywhere}
      .distribution-payment-message:not(:has(span:not(:empty))){display:none}
      .distribution-summary tr:has(+ .distribution-payment-message span:not(:empty)) td{border-bottom:0;padding-block:8px}
      .distribution-summary .distribution-payment-message td{padding-block:0 8px}
      .distribution-payment-message span:not(:empty){display:block}
      .distribution-summary .current-tenant-status{display:inline;color:var(--nic-green);font-weight:400;white-space:nowrap}
      @container (min-width:760px){
        .distribution-summary td:first-child{overflow-wrap:normal}
      }
      .distribution-summary + fieldset{margin-block-start:16px}
      @container (max-width:520px){
        .distribution-summary th,.distribution-summary td{padding-inline:3px}
      }
      .wizard-intro{margin:0 0 16px;font-family:var(--nic-body-font-family,var(--nic-font));font-size:var(--nic-body-font-size,16px);line-height:1.5;hyphens:auto}
      #abrechnung .wizard-panel .step-heading{margin-block-end:calc(12px + 1.5 * var(--nic-body-font-size,16px))}
      #abrechnung .wizard-panel .wizard-intro{padding-block-end:3em}
      #abrechnung .wizard-panel #billingMasterStatus:empty,#abrechnung .wizard-panel #positionModeHint[hidden]{display:none}
      /* Shared settlement message layout; preserve semantic colors. */
      #abrechnung #billingMasterStatus.billing-master-error, .callout {
       box-sizing:border-box; width:fit-content; max-width:100%; margin-inline:auto;
       border-radius:var(--nic-brand-radius,9px); font-weight:700; text-align:center;
       overflow-wrap:anywhere; padding-inline:16px;
      }
      #abrechnung #billingMasterStatus.billing-master-error {
       padding:8px 12px;margin:0 auto 10px;border-inline-start:3px solid var(--nic-red);
       background:var(--nic-red-bg);color:var(--nic-ink);
      }

      #abrechnung :is(.billing-group > summary,.position-section-toggle){font-family:var(--nic-body-font-family,var(--nic-font));font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.5;color:var(--nic-ink)}
      #abrechnung .position-table .group-row td{font-weight:700;color:var(--nic-ink)}
      #abrechnung .position-table thead th{text-align:left}
      #uploadSelection{margin:0 0 16px;font-size:var(--nic-body-font-size,16px);line-height:1.5}
      #uploadSelection:empty{display:none}
      #tenantDetails{margin-block-start:16px}
      #tenantDetails .form-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
      #tenantDetails .field,#tenantDetails .field input{min-width:0}
      #tenantDetails .field > span{display:block;font-size:var(--nic-subtext-font-size,14px);color:#596674;margin-bottom:5px}
      .tenant-rent-period{position:relative;border:0;border-radius:0;margin:0 0 12px;padding:0;min-width:0;width:100%;box-sizing:border-box}
      .tenant-rent-period legend{font-weight:650;padding:0 36px 8px 0;max-width:100%;box-sizing:border-box}
      .tenant-rent-period+.tenant-rent-period{margin-top:16px}
      .rent-period-delete{position:absolute;top:-24px;right:0;background:transparent}
      .add-rent-period{justify-self:start;padding:6px 0;color:var(--nic-green);font-size:var(--nic-subtext-font-size,14px);font-weight:650}
      @media(max-width:600px){
        .settlement-exit{padding-inline:10px}
      }
      @media (max-width:700px) and (orientation:portrait){
        :host{--nic-field-height:max(46px,calc(1.5 * var(--nic-body-font-size,16px) + 22px));--nic-review-field-height:var(--nic-field-height)}
        :is(.form-grid,.billing-object-row,.billing-unit-area-row,#objectDetailPanel .form-grid,#tenantDetails .form-grid,
          .position-table-stacked .review-position-row){grid-template-columns:minmax(0,1fr)}
        .form-grid > .field{min-width:0;grid-column:1/-1}
        :is(.field,.object-switcher,.letter-formatting,.table-import-panel) :is(input:not([type=hidden],[type=file],[type=checkbox],[type=radio],[type=color]),select),
        #abrechnung .wizard-panel[data-panel="1"] .field :is(input:not([type=hidden],[type=file],[type=checkbox],[type=radio]),select),
        .position-table .review-input{
          box-sizing:border-box;width:100%;min-width:0;max-width:100%;
          height:var(--nic-field-height);min-height:var(--nic-field-height);
          font-size:max(16px,var(--nic-body-font-size,16px));
        }
        .field input[type=date]{-webkit-appearance:none;appearance:none}
        .field input[type=date]::-webkit-date-and-time-value{text-align:left;min-height:1.5em}
        .settlement-section-menu > summary{min-height:var(--nic-field-height)}
        .billing-contact-select-line{display:grid;grid-template-columns:minmax(0,1fr)}
        #timeDistribution .distribution-summary{display:block;width:100%;border-spacing:0}
        #timeDistribution .distribution-summary thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
        #timeDistribution .distribution-summary tbody{display:block;width:100%}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message){display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px 0;border-top:1px solid var(--nic-border)}
        #timeDistribution .distribution-summary td{display:block;width:100%;min-width:0;padding:0;border:0;overflow-wrap:normal;hyphens:none}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:first-child{font-weight:700}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(2){font-size:var(--nic-subtext-font-size,14px);color:var(--nic-muted);white-space:normal;overflow-wrap:normal}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(3)::before{content:'Geleistete Vorauszahlung';display:block;margin:4px 0 6px}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(4){display:flex;align-items:center;justify-content:flex-end;gap:6px;flex-wrap:wrap;font-weight:650;margin-top:4px}
        #timeDistribution .distribution-summary tr:not(.distribution-payment-message) td:nth-child(4)::before{content:'Saldo';margin-inline-end:auto;font-weight:700}
        #timeDistribution .distribution-balance-money{min-width:0}
        #timeDistribution .distribution-balance-label{display:inline}
        #timeDistribution .distribution-payment-editor{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}
        #timeDistribution .distribution-payment-editor.field input{width:100%;min-width:0;max-width:100%;height:var(--nic-field-height);min-height:var(--nic-field-height);padding-inline-end:30px}
        #timeDistribution .distribution-payment-editor .btn{width:auto;min-height:var(--nic-field-height);height:var(--nic-field-height);padding-inline:10px;font-size:var(--nic-subtext-font-size,14px);white-space:nowrap}
        #timeDistribution .distribution-payment-editor .input-with-unit{min-width:0}
        #timeDistribution .distribution-payment-message:has(span:not(:empty)){display:block;padding:0 0 12px}
        #timeDistribution .distribution-payment-message td:empty{display:none}
        #timeDistribution .distribution-summary tr:has(+ .distribution-payment-message span:not(:empty)) td{padding-block:0}
        #timeDistribution .distribution-summary tbody{border-bottom:1px solid var(--nic-border)}
        #timeDistribution .distribution-balance-money[data-balance-kind="Guthaben"],#timeDistribution .distribution-balance-label[data-balance-kind="Guthaben"]{color:var(--nic-green)}
        #timeDistribution .distribution-balance-money[data-balance-kind="Nachzahlung"],#timeDistribution .distribution-balance-label[data-balance-kind="Nachzahlung"]{color:var(--nic-red)}
        :is(#kontakte,#objekte) > .page-head{grid-template-columns:minmax(0,1fr)}
        :is(#kontakte,#objekte) > .page-head > .actions{width:100%;justify-self:stretch}
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn,
        #abrechnung .wizard-panel[data-panel="0"] .actions > .btn,
        #abrechnung .step-footer-actions > .btn,
        :is(.foot-actions,.distribution-payment-editor,.export-tiles) .btn,
        .billing-contact-select-line .contact-edit,.add-rent-period,
        #abrechnung button[data-add-position]{
          box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:none;
          min-height:var(--nic-field-height);height:auto;white-space:normal;
        }
      }
    `;

    if (!document.getElementById('settlement-print-style')) {
      const printStyle = document.createElement('style');
      printStyle.id = 'settlement-print-style';
      printStyle.textContent = `
        @media screen {
          body:has(#nicContentView > [data-settlement]) :is(footer,.footer,.app > .footer-note):not(:has([data-settlement])) {display:none!important}
          #nicContentView:has(> [data-settlement]) {
            background: #fff;
            min-height: max(520px, calc(100dvh - var(--settlement-top, 360px)));
          }
        }
      `;
      document.head.append(printStyle);
    }
    let startManual, createSettlementPdf;
    try {
      ({startManual, createSettlementPdf} = initialize(root));
    } catch (error) {
      console.error('Nebenkostenabrechnung konnte nicht initialisiert werden', error);
      const landing = new URL(location.href);
      landing.searchParams.delete('modus');
      history.replaceState(history.state, '', landing.href);
      prepareLanding(host);
      const notice = document.createElement('p');
      notice.setAttribute('role','alert');
      notice.textContent = 'Die Nebenkostenabrechnung konnte nicht geöffnet werden. Bitte versuche es erneut.';
      host.append(notice);
      return;
    }
    savedWorkspace = workspace;
    placeWorkspace(host, workspace);
    const resizeWorkspace=()=>{if(workspace.isConnected){const top=Math.max(0,host.getBoundingClientRect().top+window.scrollY);host.style.setProperty('--settlement-top',top+'px');const shell=root.querySelector('.shell');if(shell){const shellTop=Math.max(0,shell.getBoundingClientRect().top+window.scrollY);shell.style.minHeight=Math.max(0,window.innerHeight-shellTop)+'px';}}};
    resizeWorkspace();requestAnimationFrame(resizeWorkspace);window.addEventListener('resize',resizeWorkspace);
    window.NICInitialLayout?.ready?.then(resizeWorkspace);
    const layoutObserver=new ResizeObserver(resizeWorkspace);const hero=document.querySelector('.app>.hero');if(hero)layoutObserver.observe(hero);
    if (mode === 'manuell') {
      const layoutReady = window.NICInitialLayout?.ready;
      startManual(!layoutReady);
      // The shared shell is hidden until its settings and layout have been applied.
      layoutReady?.then(() => {
        if (workspace.isConnected && document.activeElement === document.body) startManual();
      });
    }
  }
  function boot() {
    mount();
    window.addEventListener('nic-route-changed', mount);
    window.addEventListener('popstate',()=>{if(savedWorkspace?.isConnected&&!new URLSearchParams(location.search).has('modus'))location.reload();else mount();});
    new MutationObserver(mount).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once: true});
  else boot();
})();

