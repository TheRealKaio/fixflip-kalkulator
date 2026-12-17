(() => {
  'use strict';
  // Heating catalog v1. IDs remain stable when labels change or templates are reset.
  const heatingCatalogKey = 'nic-settlement-heating-catalog-v1';
  const heatingCatalogTemplates = {
    heating: [
      ['heat-gas','Gasheizung',['kWh','m³','Liter']],
      ['heat-oil','Ölheizung',['Liter']],
      ['heat-district','Fern- und Nahwärme',['kWh','MWh']],
      ['heat-pump','Wärmepumpe',['kWh']],
      ['heat-biomass','Biomasseheizung',['kg','t','m³']],
      ['heat-electric','Elektroheizung',['kWh']],
      ['heat-other','Sonstige Heizsysteme',['Individuell']]
    ],
    water: [
      ['water-heating','Zentral über Heizungsanlage',[]],
      ['water-separate','Zentral über separate Anlage',[]],
      ['water-electric','Dezentral – elektrisch',[]],
      ['water-gas','Dezentral – gasbetrieben',[]],
      ['water-other','Sonstige Warmwasserbereitung',[]]
    ],
    meters: [
      ['meter-cold-water','Kaltwasserzähler',['m³']],
      ['meter-hot-water','Warmwasserzähler',['m³']],
      ['meter-allocator','Heizkostenverteiler',['Einheiten']],
      ['meter-heat','Wärmemengenzähler',['kWh','MWh']],
      ['meter-gas','Gaszähler',['m³']],
      ['meter-electric','Stromzähler',['kWh']]
    ]
  };
  function meterReadingDifference(previous, current) {
    if (!previous?.date || !current?.date || previous.date >= current.date ||
        previous.value?.trim() === '' || current.value?.trim() === '') return null;
    const start = Number(previous.value);
    const end = Number(current.value);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < 0) return null;
    return end - start;
  }

  function standardHeatingCatalog(){
    return {version:1,...Object.fromEntries(Object.entries(heatingCatalogTemplates).map(([group,items])=>
      [group,items.map(([id,label,units])=>({id,label,units:[...units],active:true,source:'standard'}))]))};
  }
  function resetHeatingGroup(catalog,group){
    const standards=standardHeatingCatalog()[group];
    if(!standards||!Array.isArray(catalog[group]))throw Error('Unbekannter Stammdatenbereich.');
    // Preserve custom IDs and historical references, including after a reset.
    return {...catalog,[group]:[...standards,...catalog[group].filter(item=>item.source==='custom').map(item=>({...item,active:false}))]};
  }
  function validateHeatingCatalog(catalog){
    if(!catalog||catalog.version!==1||Object.keys(catalog).some(key=>!['version','heating','water','meters'].includes(key)))return false;
    const ids=new Set();
    for(const [group,templates] of Object.entries(heatingCatalogTemplates)){
      const rows=catalog[group];
      if(!Array.isArray(rows)||rows.length>100)return false;
      const standards=new Map(templates.map(([id,,units])=>[id,units]));
      for(const row of rows){
        if(!row||Object.keys(row).some(key=>!['id','label','units','active','source'].includes(key))||
          typeof row.id!=='string'||ids.has(row.id)||typeof row.label!=='string'||
          !row.label.trim()||row.label!==row.label.trim()||row.label.length>80||/[\u0000-\u001f\u007f]/u.test(row.label)||
          typeof row.active!=='boolean'||!Array.isArray(row.units)||row.units.length>6||
          row.units.some(unit=>typeof unit!=='string'||!unit.trim()||unit!==unit.trim()||unit.length>24||/[\u0000-\u001f\u007f]/u.test(unit))||
          new Set(row.units).size!==row.units.length)return false;
        ids.add(row.id);
        if(standards.has(row.id)){
          if(row.source!=='standard'||JSON.stringify(row.units)!==JSON.stringify(standards.get(row.id)))return false;
        }else if(row.source!=='custom'||!/^custom-[a-f0-9]{32}$/.test(row.id)||
          (group==='water'?row.units.length!==0:row.units.length===0))return false;
      }
      if(templates.some(([id])=>!rows.some(row=>row.id===id)))return false;
    }
    return true;
  }
  function newHeatingCatalogId(){
    const bytes=crypto.getRandomValues(new Uint8Array(16));
    return 'custom-'+Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  // End heating catalog v1.
  const deleteIcon = '<svg class="nic-delete-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>';
  function createPrivateSettlementStore(transport,owner,onStatus){
    let values=Object.create(null),revision=0,dirty=false,writing=null,failed=null,closed=false,unconfirmed=null;
    const notify=()=>onStatus(failed?'error':dirty||writing?'pending':'saved',failed);
    async function load(){
      const result=await transport('settlement-state',undefined,undefined,owner);
      if(!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('Ungültiger Speicherstand.');
      const payload=result.payload;
      if(payload!==null&&(!payload||typeof payload.values!=='object'||Array.isArray(payload.values)||!payload.values||Object.values(payload.values).some(value=>typeof value!=='string')))throw Error('Ungültige persönliche Daten.');
      values=Object.assign(Object.create(null),payload?.values||{});revision=result.revision;
    }
    function flush(){
      if(closed)return Promise.reject(Error('Benutzerkonto gewechselt.'));
      if(writing)return writing;
      if(!dirty)return failed?Promise.reject(failed):Promise.resolve();
      failed=null;
      writing=(async()=>{
        while(dirty&&!closed){
          dirty=false;
          const snapshot={values:{...values}};
          try{
            if(unconfirmed){
              const server=await transport('settlement-state',undefined,undefined,owner);
              const equal=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
              if(server.revision===revision+1&&equal(server.payload?.values,unconfirmed.values)){
                revision=server.revision;
                unconfirmed=null;
                if(equal(snapshot.values,server.payload.values))continue;
              }else if(server.revision===revision){unconfirmed=null;}
              else throw Error('Speicherkonflikt: Auf dem Server befindet sich ein anderer Datenstand. Deine Eingaben bleiben in dieser Sitzung erhalten. Bitte vor dem Neuladen sichern.');
            }
            if(closed)throw Error('Benutzerkonto gewechselt.');
            unconfirmed=snapshot;
            const result=await transport('settlement-state',snapshot,revision,owner);
            if(result.ok!==true||result.revision!==revision+1)throw Error('Speicherung nicht bestätigt.');
            revision=result.revision;unconfirmed=null;
          }catch(error){dirty=true;failed=error;throw error;}
        }
      })().finally(()=>{writing=null;notify();});
      notify();return writing;
    }
    return {owner,load,flush,get empty(){return revision===0&&Object.keys(values).length===0&&!dirty&&!writing;},getItem:key=>{if(closed)throw Error('Benutzerkonto gewechselt.');return values[key]??null;},setItem(key,value){
      if(closed)throw Error('Benutzerkonto gewechselt.');
      if(values[key]===String(value))return;
      values[key]=String(value);dirty=true;notify();
      if(!failed)flush().catch(()=>{});
    },get unsaved(){return dirty||Boolean(writing);},close(){closed=true;values=Object.create(null);},get failed(){return failed;}};
  }
  // A transaction adapter for the existing IndexedDB call sites. Binary data stays
  // separate from the revisioned text state and is never read from guest storage.
  async function privateDocumentTransaction(kind,mode,operation){
    const owner=privateSettlementStore.owner,access=window.NICAccess;
    const call=(action,body)=>access.privateDocuments(kind,action,body,owner);
    const requests=[];
    const request=(action,key,value)=>{const entry={action,key,value,result:undefined};requests.push(entry);return entry;};
    const store={get:key=>request('get',key),getAll:()=>request('list'),put:(value,key)=>request('put',key??value.id,value),add:value=>request('add',value.id,value),delete:key=>request('delete',key)};
    const result=operation(store);
    async function decode(row){
      if(!row)return undefined;
      const value=row.value;
      if(row.binary){
        const bytes=Uint8Array.from(atob(row.binary),c=>c.charCodeAt(0));
        value[row.field]=new Blob([bytes],{type:row.mime});
      }
      return value;
    }
    if(mode==='readonly'){
      for(const entry of requests){
        if(!['get','list'].includes(entry.action))throw Error('Ungültiger Lesevorgang.');
        const response=await call(entry.action,{key:entry.key});
        if(entry.action==='get')entry.result=await decode(response.record);
        else {entry.result=[];for(const key of response.keys){const item=await call('get',{key});const value=await decode(item.record);if(value!==undefined)entry.result.push(value);}}
      }
    }else{
      const operations=[];
      for(const entry of requests){
        if(!['put','add','delete'].includes(entry.action))throw Error('Ungültiger Schreibvorgang.');
        const item={action:entry.action,key:entry.key};
        if(entry.action!=='delete'){
          const value=entry.value,field=value?.pdf instanceof Blob?'pdf':value?.blob instanceof Blob?'blob':null;
          item.value=field?{...value}:value;
          if(field){
            const blob=value[field];if(blob.size>12000000)throw Error('Datei ist größer als 12 MB.');
            delete item.value[field];const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
            for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
            item.field=field;item.mime=blob.type;item.binary=btoa(binary);
          }
        }
        operations.push(item);
      }
      const response=await call('write',{operations});if(response.ok!==true)throw Error('Dokumentenspeicherung nicht bestätigt.');
    }
    if(access.user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
    return result?.result;
  }
  function settlementNotice(message,options) {
    if(typeof window.NICNotice==='function')return window.NICNotice(message,options);
    window.alert(message);
  }
  let privateSettlementStore=null,storageOwner=null,storageReady=false,storageLoading=null,storageError=null,storageNotice=null;
  // Only application-owned browser keys are eligible for a voluntary migration.
  function guestSettlementValues(storage){
    const fixed=new Set(['nic-settlement-draft-v1','nic-settlement-draft-v1-backup-v1','nic-settlement-archive-v1','nic-settlement-letter-template-v1','nic-settlement-letter-format-v1','nic-settlement-custom-positions-v1','nic-settlement-import-logs-v1',heatingCatalogKey]);
    const result=Object.create(null);
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);
      if(fixed.has(key)||key?.startsWith('nic-import-map-v2:')){
        const value=storage.getItem(key);if(typeof value==='string')result[key]=value;
      }
    }
    return result;
  }
  async function readGuestDocuments(database,storeName){
    // Read using an independent readonly transaction; do not modify guest data.
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(database,1);
      request.onupgradeneeded=()=>request.result.createObjectStore(storeName,storeName==='logos'?undefined:{keyPath:'id'});
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result;
        try{
          const tx=db.transaction(storeName,'readonly'),rows=[],cursor=tx.objectStore(storeName).openCursor();
          cursor.onsuccess=()=>{const item=cursor.result;if(item){rows.push({key:item.key,value:item.value});item.continue();}};
          tx.oncomplete=()=>{db.close();resolve(rows);};
          tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('Gastdokumente konnten nicht gelesen werden.'));};
        }catch(error){db.close();reject(error);}
      };
    });
  }
  async function encodeGuestDocument(kind,row){
    const {key,value}=row;
    const field=value?.pdf instanceof Blob?'pdf':value?.blob instanceof Blob?'blob':null;
    const result={kind,action:'add',key,value:field?{...value}:value};
    if(field){
      const blob=value[field];if(blob.size>12000000)throw Error('Eine Gastdatei ist größer als 12 MB.');
      delete result.value[field];const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
      for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      Object.assign(result,{field,mime:blob.type,binary:btoa(binary)});
    }
    return result;
  }
  async function offerGuestMigration(){
    const access=window.NICAccess,store=privateSettlementStore;
    if(!store?.empty)return;
    const values=guestSettlementValues(localStorage);
    if(!Object.keys(values).length)return;
    // Never open or upload guest documents until the owner explicitly agrees.
    const owner=store.owner;
    const accepted=window.confirm('Auf diesem Browser wurden lokale Nebenkosten-Daten gefunden. Möchtest du sie einschließlich vorhandener PDFs, Anlagen und Logos in dein angemeldetes Kundenkonto kopieren? Deine lokalen Daten bleiben als Sicherung erhalten. Ein bereits vorhandener persönlicher Datenbestand wird nicht überschrieben.');
    if(!accepted)return;
    const documents=[];
    for(const [kind,database,storeName] of [['logos','nic-settlement-logos-v1','logos'],['attachments','nic-heating-documents-v1','documents'],['pdfs','nic-settlement-pdfs-v1','pdfs']]){
      for(const row of await readGuestDocuments(database,storeName))documents.push(await encodeGuestDocument(kind,row));
    }
    if(access.user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
    if(!store.empty)throw Error('Persönliche Daten sind bereits vorhanden.');
    const payload={values,documents};
    if(new TextEncoder().encode(JSON.stringify(payload)).length>23000000)throw Error('Gastdaten sind für die gemeinsame Übernahme zu groß. Die lokalen Originaldaten bleiben erhalten.');
    const result=await access.privateDocuments('migration','migrate',payload,owner);
    if(result.ok!==true)throw Error('Übernahme nicht bestätigt.');
    await store.load();
    if(access.user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
  }
  const settlementStorage={
    getItem(key){if(privateSettlementStore)return privateSettlementStore.getItem(key);if(window.NICAccess?.user?.id)throw Error('Persönlicher Speicher noch nicht verfügbar.');return localStorage.getItem(key);},
    setItem(key,value){if(privateSettlementStore)return privateSettlementStore.setItem(key,value);if(window.NICAccess?.user?.id)throw Error('Persönlicher Speicher noch nicht verfügbar.');return localStorage.setItem(key,value);}
  };
  async function confirmSettlementStorage(store,owner,currentStore,currentOwner){
    if(!store)return;
    await store.flush();
    if(currentStore()!==store||currentOwner()!==owner)throw Error('Benutzerkonto gewechselt.');
    if(store.unsaved||store.failed)throw Error('Speicherung wurde nicht bestätigt.');
  }
  function settlementErrorMessage(error,fallback='Die Anfrage konnte nicht abgeschlossen werden. Bitte erneut versuchen.'){
    const message=String(error?.message||error||'');
    if(/abort|failed to fetch|fetch failed|networkerror|load failed|network request failed|timeout|zeitüberschreitung|net::err/i.test(message)||error?.name==='AbortError'||error?.name==='TypeError'&&/fetch/i.test(message))return 'Die Serververbindung wurde unterbrochen oder antwortet nicht. Bitte Verbindung prüfen und erneut versuchen.';
    if(/^(?:401|403)\b|sitzung.*abgelaufen|nicht angemeldet/i.test(message))return 'Die Sitzung ist abgelaufen oder die Berechtigung fehlt. Bitte Anmeldung prüfen.';
    return message||fallback;
  }
  function renderStorageStatus(state,error){
    if(!storageNotice?.isConnected)return;
    storageNotice.hidden=state!=='error';
    const message=storageNotice.querySelector('[data-storage-message]');
    if(message)message.textContent=state==='error'?'Speicherung nicht bestätigt. Deine Eingaben bleiben in dieser Sitzung erhalten. '+settlementErrorMessage(error):'';
    const retry=storageNotice.querySelector('button');if(retry)retry.hidden=state!=='error';
  }
  async function prepareSettlementStorage(){
    const access=window.NICAccess;
    if(access){await access.init();if(access.enabled)await access.refresh();}
    const owner=access?.user?.id||null;
    if(owner){
      const store=createPrivateSettlementStore(access.privateData,owner,renderStorageStatus);
      await store.load();
      if(access.user?.id!==owner){store.close();throw Error('Benutzerkonto gewechselt. Bitte neu laden.');}
      privateSettlementStore=store;
      try{await offerGuestMigration();}catch(error){settlementNotice('Gastdaten wurden nicht vollständig übernommen: '+error.message+' Die lokalen Originaldaten bleiben erhalten.');await store.load();}
      if(access.user?.id!==owner){store.close();privateSettlementStore=null;throw Error('Benutzerkonto gewechselt.');}
    }
    storageOwner=owner;storageReady=true;
  }
  function showStorageGate(host){
    let gate=host.querySelector('[data-settlement-storage-gate]');
    if(!gate){
      gate=document.createElement('section');gate.dataset.settlementStorageGate='';gate.setAttribute('role','status');
      const message=document.createElement('p');gate.append(message);
      const retry=document.createElement('button');retry.type='button';retry.textContent='Erneut versuchen';retry.addEventListener('click',()=>{storageError=null;mount();});gate.append(retry);host.replaceChildren(gate);
    }
    const message=storageError?'Persönlicher Speicher nicht verfügbar: '+storageError.message:'Datenspeicher wird vorbereitet …';
    if(gate.firstChild.textContent!==message)gate.firstChild.textContent=message;
    gate.lastChild.hidden=!storageError;
  }
  const templateUrl = new URL('ImmoCheck_Objekt_und_Mieterdaten_V4.xlsx', document.currentScript?.src || location.href);
  const paddleRuntimeUrl = new URL('ocr-runtime/entry.js', document.currentScript?.src || location.href);
  const previewIcon = '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>';
  const markup = "<main class=\"wrap\"><div class=\"shell\"><nav class=\"tabs\" aria-label=\"Bereiche\"><button type=\"button\" class=\"tab\" data-page=\"kontakte\">Kontakte</button><button type=\"button\" class=\"tab\" data-page=\"objekte\">Objekte</button><button type=\"button\" class=\"tab\" data-page=\"einheiten\">Einheiten</button><button type=\"button\" class=\"tab active\" data-page=\"abrechnung\">Abrechnung erstellen</button><button type=\"button\" class=\"tab\" data-page=\"abrechnungen\">Prüfen + Senden</button></nav>\n<section class=\"page\" id=\"objekte\"><div class=\"page-head\"><div><h2>Objekte</h2><div class=\"subtle\">Objekte werden bei Bedarf aus einer WEG-Abrechnung erkannt oder manuell erfasst.</div></div><div class=\"actions\"><button class=\"btn settlement-highlight\" id=\"addObject\">＋ Objekt hinzufügen</button></div></div><div class=\"grid two object-entry-grid\"><article class=\"card\" id=\"objectOverview\"><h3>Noch keine Objekte vorhanden</h3><p class=\"muted\">Beim Belegeinlesen wird nur das erkannte Objekt übernommen. Die Adresse kannst du vor dem Speichern korrigieren.</p></article><article class=\"card object-detail\" id=\"objectDetailPanel\"><div class=\"split\"><div><h3 id=\"objectDetailTitle\">Objekt erfassen</h3><div class=\"muted\">Objektadresse und Verantwortliche</div></div><button type=\"button\" class=\"contact-edit entry-toggle\" id=\"closeObjectDetail\" aria-expanded=\"false\" aria-controls=\"objectEntryBody\" aria-label=\"Objekterfassung öffnen\">+</button></div><div id=\"objectEntryBody\" hidden><div class=\"form-grid\"><div class=\"field full\"><label for=\"propertyName\">Objektbezeichnung · WEG + Straße</label><input id=\"propertyName\" placeholder=\"Zum Beispiel WEG + Straßenname\"></div><div class=\"field full\"><label for=\"propertyStreet\">Straße und Hausnummer</label><input id=\"propertyStreet\" placeholder=\"Wird aus dem WEG-Beleg übernommen\"></div><div class=\"field\"><label for=\"propertyPostal\">Postleitzahl</label><input id=\"propertyPostal\" placeholder=\"z. B. 20095\"></div><div class=\"field\"><label for=\"propertyCity\">Ort</label><input id=\"propertyCity\" placeholder=\"z. B. Hamburg\"></div><div class=\"field\"><label for=\"propertyArea\">Objektfläche Gesamt (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"propertyArea\" type=\"number\" inputmode=\"decimal\" min=\"0\" step=\"0.01\"></div></div><div class=\"field\"><label for=\"propertyUnits\">Anzahl Wohneinheiten</label><input id=\"propertyUnits\" type=\"number\" inputmode=\"numeric\" min=\"1\" step=\"1\" placeholder=\"z. B. 6\"></div><div class=\"field\"><label for=\"propertyOwnershipShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"propertyOwnershipShare\" type=\"text\"></div></div><div class=\"field\"><label for=\"propertyBuildYear\">Baujahr</label><input id=\"propertyBuildYear\" type=\"number\" min=\"1000\" max=\"9999\" step=\"1\" inputmode=\"numeric\"></div><div class=\"field object-contact-first\"><label for=\"objectLandlord\">Vermieter/in</label><select id=\"objectLandlord\"><option value=\"\">Kontakt auswählen</option></select></div><div class=\"field\"><label for=\"objectManager\">Hausverwaltung</label><select id=\"objectManager\"><option value=\"\">Kontakt auswählen</option></select></div></div><div class=\"foot-actions\"><span id=\"propertySaveStatus\" role=\"status\"></span><button class=\"btn settlement-highlight\" type=\"button\" id=\"saveProperty\">Objekt speichern</button></div></div></article></div></section>\n<section class=\"page\" id=\"einheiten\"><div class=\"page-head\"><div><h2>Einheiten</h2><div class=\"subtle\">Wohnungen werden aus vorhandenen Objektdaten übernommen oder einzeln erfasst.</div></div><div class=\"actions object-header-actions\"><div class=\"object-switcher\"><select id=\"unitObjectSelect\" aria-label=\"Objekt wählen\"><option value=\"\">Objekt wählen</option></select></div><button class=\"btn settlement-highlight\" type=\"button\" id=\"addUnit\">＋ Einheit hinzufügen</button></div></div><div class=\"summary\"><div class=\"metric\"><span>Wohneinheiten</span><strong id=\"unitCount\">0</strong></div><div class=\"metric\"><span>Aktuell vermietet</span><strong id=\"rentedCount\">0</strong></div><div class=\"metric\"><span>Leerstand</span><strong id=\"vacantCount\">0</strong></div></div><div class=\"grid two\"><article class=\"card\"><h3>Einheitenübersicht</h3><table class=\"table\"><thead><tr><th>Wohnungsnummer / Einheit</th><th>Etage / Lage</th><th>Fläche</th><th>MEA</th><th>Mieter/in</th><th class=\"record-edit-cell\" aria-label=\"Aktionen\"></th></tr></thead><tbody id=\"unitRows\"><tr><td colspan=\"6\" class=\"muted\">Noch keine Einheiten erfasst. Beim Einlesen wird nur die eindeutig erkannte Wohnung ergänzt.</td></tr></tbody></table></article><article class=\"card\" id=\"unitEntryCard\"><div class=\"entry-heading\"><div><h3>Einheit erfassen</h3><div class=\"muted\">Angaben zur Wohneinheit</div></div><button type=\"button\" class=\"contact-edit entry-toggle\" id=\"unitEntryToggle\" aria-controls=\"unitEntryBody\" aria-expanded=\"false\" aria-label=\"Einheitenerfassung öffnen\">+</button></div><div id=\"unitEntryBody\" hidden><div class=\"form-grid\"><div class=\"field full\"><label for=\"unitName\">Bezeichnung der Wohnungseinheit</label><input id=\"unitName\" placeholder=\"Wohnungsnummer, Einheit oder Vertragsnummer\"></div><div class=\"field full\"><label for=\"unitFloor\">Etage / Lagezusatz · optional</label><input id=\"unitFloor\" type=\"text\" placeholder=\"Nur eintragen, wenn bekannt\"></div><div class=\"field full\"><label for=\"unitArea\">Wohnfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitArea\" inputmode=\"decimal\"></div></div><div class=\"field full\"><label for=\"unitObjectArea\">Objektfläche der Einheit (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitObjectArea\" inputmode=\"decimal\"></div></div><div class=\"field full\"><label for=\"unitShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"unitShare\"></div></div></div><details class=\"billing-group unit-features\"><summary>Ausstattungsmerkmale</summary><div class=\"form-grid\"><div class=\"field\"><label for=\"unitRooms\">Anzahl Zimmer</label><input id=\"unitRooms\" type=\"number\" min=\"0\" step=\"0.5\" inputmode=\"decimal\"></div><div class=\"field\"><label for=\"unitGardenArea\">Garten-Nutzfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"unitGardenArea\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\"></div></div><div class=\"field full unit-feature-checks\"><label><input id=\"unitBalcony\" type=\"checkbox\"> Balkon</label><label><input id=\"unitCellar\" type=\"checkbox\"> Keller</label><label><input id=\"unitParking\" type=\"checkbox\"> Stellplatz</label></div></div></details><div class=\"foot-actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"saveUnit\">Einheit übernehmen</button></div><p id=\"unitSaveStatus\" role=\"status\" hidden></p></div></article></div></section>\n<section class=\"page\" id=\"kontakte\"><div class=\"page-head\"><div><h2>Kontakte</h2><div class=\"subtle\">Zentrale Kontaktverwaltung für Vermieter, Verwalter und Mieter</div></div><div class=\"actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"addContact\">＋ Kontakt hinzufügen</button></div></div><div class=\"grid two\"><article class=\"card\"><h3>Noch keine Kontakte vorhanden</h3><p class=\"muted\">Kontakte werden einmal zentral angelegt und anschließend einem Objekt oder einer Wohnung zugeordnet.</p></article><article class=\"card\"><h3>Kontakt erfassen</h3><div class=\"form-grid\"><div class=\"field full\"><label>Kontaktrolle</label><select><option value=\"\">Rolle auswählen</option><option>Vermieter/in</option><option>Verwalter/in</option><option>Mieter/in</option></select></div><div class=\"field full\"><label>Vorname</label><input></div><div class=\"field full\"><label>Name</label><input></div><div class=\"field full\"><label>Telefon</label><input></div><div class=\"field full\"><label>E-Mail</label><input></div></div><details class=\"billing-group contact-detail-group\"><summary>Anschrift</summary><div class=\"form-grid\"><div class=\"field full\"><label>Straße und Hausnummer</label><input></div><div class=\"field full\"><label>Postleitzahl</label><input inputmode=\"numeric\"></div><div class=\"field full\"><label>Ort</label><input></div></div></details><details class=\"billing-group contact-detail-group\"><summary>Bankverbindung</summary><div class=\"form-grid\"><div class=\"field full\"><label>Kontoinhaber/in</label><input></div><div class=\"field full\"><label>Kreditinstitut</label><input></div><div class=\"field full\"><label>IBAN</label><input autocomplete=\"off\"></div><div class=\"field full\"><label>BIC</label><input autocomplete=\"off\"></div></div></details></article></div></section>\n<section class=\"page\" id=\"schluessel\"><article class=\"card\"><h3>Noch keine objektbezogenen Zuordnungen</h3><p class=\"muted\">Nach Auswahl eines Objekts ordnest du den vorhandenen globalen Schlüsseln die benötigten Kostenpositionen zu. Die Wohnung liefert ihren jeweiligen Anteil.</p><div class=\"object-switcher\"><select id=\"keyObjectSelect\" aria-label=\"Objekt wählen\"><option value=\"\">Objekt wählen</option></select></div></article></section>\n<section class=\"page\" id=\"einstellungen\"><div class=\"grid two\"><article class=\"card\"><div class=\"split\"><div><h3>1. Verteilerschlüssel</h3><div class=\"muted\">Ein zentraler Katalog, aus dem jedes Objekt die benötigten Schlüssel auswählt.</div></div></div><table class=\"table\"><thead><tr><th>Verteilerschlüssel</th><th>Bezugsgröße</th><th>Einheit</th></tr></thead><tbody><tr><td><span class=\"name\">Wohnfläche</span></td><td>Fläche der Einheit</td><td>m²</td></tr><tr><td><span class=\"name\">Wohneinheit</span></td><td>Gleicher Anteil je Einheit</td><td>Einheit</td></tr><tr><td><span class=\"name\">Eigentumsanteil (MEA)</span></td><td>Miteigentumsanteile</td><td>MEA</td></tr><tr><td><span class=\"name\">Verbrauch</span></td><td>Messwerte der Einheit</td><td>Messgröße</td></tr><tr><td><span class=\"name\">Direktzuordnung</span></td><td>Direktzuordnung</td><td>Euro</td></tr><tr><td><span class=\"name\">Objektfläche gesamt</span></td><td>Objektfläche gesamt</td><td>m²</td></tr><tr><td><span class=\"name\">Objektfläche der Einheit</span></td><td>Objektfläche der Einheit</td><td>m²</td></tr><tr><td><span class=\"name\">Personenanzahl</span></td><td>Anzahl der Bewohner</td><td>Personen</td></tr><tr><td><span class=\"name\">Personentage</span></td><td>Bewohner × Tage</td><td>Personentage</td></tr><tr><td><span class=\"name\">Stellplätze</span></td><td>Anzahl der Stellplätze</td><td>Anzahl</td></tr></tbody></table><p class=\"mini\">Die Zuordnung zu Kostenarten und Objekten bleibt separat.</p></article><article class=\"card\"><h3>Zeitliche Kostenverteilung</h3><p>Bei einem Mieterwechsel innerhalb der Abrechnungsperiode können die Heizungsgrundkosten anhand der Gradtagszahlen (GTZ) zeitlich aufgeteilt werden. Die Tabelle gewichtet die Heizmonate unterschiedlich und umfasst insgesamt 1.000 ‰ pro Jahr.</p><p class=\"muted\">Unter „Verteilerschlüssel-Zuordnung“ legst du den Zeitverteiler je Kostenposition fest. Unter „Mieterabrechnung → Verteilung“ prüfst du den automatisch aus dem Mietzeitraum berechneten Anteil. Bereits mieterbezogene Heizkostenbeträge werden nicht erneut aufgeteilt. Verbrauchskosten werden grundsätzlich anhand der Zwischenablesung zugeordnet; Warmwassergrundkosten zeitanteilig.</p><details><summary>Gradtagszahlentabelle anzeigen</summary><table class=\"table\"><tbody><tr><td>Januar</td><td>170 ‰</td></tr><tr><td>Februar</td><td>150 ‰</td></tr><tr><td>März</td><td>130 ‰</td></tr><tr><td>April</td><td>80 ‰</td></tr><tr><td>Mai</td><td>40 ‰</td></tr><tr><td>Juni–August</td><td>40 ‰</td></tr><tr><td>September</td><td>30 ‰</td></tr><tr><td>Oktober</td><td>80 ‰</td></tr><tr><td>November</td><td>120 ‰</td></tr><tr><td>Dezember</td><td>160 ‰</td></tr></tbody></table></details></article></div></section>\n<section class=\"page active\" id=\"abrechnung\"><div class=\"page-head\"><div><h2>Mieterabrechnung</h2><div class=\"subtle\">Abrechnung aus einem WEG-Beleg einlesen oder manuell erfassen</div></div></div>\n\n<div class=\"wizard-steps\" role=\"tablist\" aria-label=\"Abrechnungsschritte\"><button class=\"wizard-step active\" type=\"button\" data-step=\"0\"><b>1 · Beleg</b><span>Hochladen und erkennen</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"1\"><b>2 · Stammdaten</b><span>Objekt, Wohnung, Kontakte</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"2\"><b>3 · Nebenkosten</b><span>Zuordnen und erfassen</span></button><button class=\"wizard-step\" type=\"button\" data-step=\"3\"><b>4 · Vorauszahlungen</b><span>Zeiträume und Saldo</span></button></div>\n<div class=\"wizard-panel active\" data-panel=\"0\"><div class=\"step-heading\"><h3>1. Beleg erfassen</h3><button class=\"btn settlement-highlight\" data-next>Weiter zu den Angaben →</button></div><p class=\"wizard-intro\">Lese hier deine WEG-Verwalterabrechnung ein oder Importiere Objekt und Mieterdaten. Auch kannst Du hier PDF-Belege für den Nebenkostenversand hinzufügen.</p>\n<div id=\"uploadSelection\" aria-live=\"polite\"></div><div class=\"actions\"><button class=\"btn settlement-highlight\" type=\"button\" id=\"wegUploadButton\"><span class=\"intake-button-label\"><span aria-hidden=\"true\">＋</span><span>Daten importieren</span></span></button><input id=\"wegUploadInput\" type=\"file\" accept=\".pdf,.xlsx,.csv,.zip,image/*\" multiple hidden><button class=\"btn\" type=\"button\" id=\"startManual\"><span class=\"intake-button-label\"><span aria-hidden=\"true\">＋</span><span>Manuell erfassen</span></span></button></div></div>\n<div class=\"wizard-panel\" data-panel=\"1\"><div class=\"step-heading\"><h3>2. Stammdaten prüfen</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" data-next>Weiter zu den Nebenkosten →</button></div></div>\n<div id=\"billingMasterStatus\" role=\"status\" class=\"mini\"></div><details class=\"billing-group\">\n <summary>1. Objekt</summary>\n<div class=\"billing-object-grid\"><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"objectMatch\">Vorhandenes Objekt übernehmen</label><select id=\"objectMatch\"><option value=\"\">Objekt auswählen</option></select></div><div class=\"field\"><label for=\"billingObjectLandlord\">Vermieter/in</label><select id=\"billingObjectLandlord\"></select></div></div><div class=\"billing-object-row billing-object-row-1\"><div class=\"field\"><label for=\"objectName\">Objektbezeichnung · WEG + Straße</label><input id=\"objectName\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-1\"><div class=\"field\"><label for=\"objectStreet\">Straße und Hausnummer</label><input id=\"objectStreet\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"objectPostal\">Postleitzahl</label><input id=\"objectPostal\" type=\"text\" inputmode=\"numeric\"></div><div class=\"field\"><label for=\"objectCity\">Ort</label><input id=\"objectCity\" type=\"text\"></div></div><div class=\"billing-object-row billing-object-row-4\"><div class=\"field\"><label for=\"billingObjectArea\">Objektfläche Gesamt (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingObjectArea\" type=\"number\" min=\"0\" step=\"0.01\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingObjectUnits\">Anzahl Wohneinheiten</label><input id=\"billingObjectUnits\" type=\"number\" min=\"1\" step=\"1\" inputmode=\"numeric\"></div><div class=\"field\"><label for=\"billingObjectShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"billingObjectShare\"></div></div><div class=\"field\"><label for=\"billingBuildYear\">Baujahr</label><input id=\"billingBuildYear\" type=\"number\" min=\"1000\" max=\"9999\" step=\"1\" inputmode=\"numeric\"></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"wizardYear\">Abrechnungsjahr</label><input id=\"wizardYear\" type=\"number\" placeholder=\"z. B. 2025\"></div></div><div class=\"billing-object-row billing-object-row-2\"><div class=\"field\"><label for=\"wizardFrom\">Abrechnungsperiode Beginn</label><input id=\"wizardFrom\" type=\"date\"></div><div class=\"field\"><label for=\"wizardTo\">Abrechnungsperiode Ende</label><input id=\"wizardTo\" type=\"date\"></div></div></div>\n</details>\n<details class=\"billing-group\">\n <summary>2. Wohnung</summary>\n <div class=\"form-grid billing-unit-grid\">\n  <div class=\"field\"><label for=\"billingUnit\">Vorhandene Wohnung übernehmen</label><select id=\"billingUnit\"><option value=\"\">Wohnung auswählen</option></select></div>\n  <div class=\"field\"><label for=\"billingUnitTenant\">Mieter/in</label><select id=\"billingUnitTenant\"></select></div>\n  <div class=\"field\"><label for=\"reviewUnit\">Bezeichnung der Wohnungseinheit</label><input id=\"reviewUnit\" type=\"text\"></div>\n  <div class=\"field\"><label for=\"unitLocation\">Etage / Lagezusatz</label><input id=\"unitLocation\" type=\"text\"></div>\n  <div class=\"billing-unit-area-row\"><div class=\"field\"><label for=\"billingUnitArea\">Wohnfläche</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingUnitArea\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingUnitObjectArea\">Objektfläche der Einheit (m²)</label><div class=\"input-with-unit\" data-unit=\"m²\"><input id=\"billingUnitObjectArea\" inputmode=\"decimal\"></div></div><div class=\"field\"><label for=\"billingUnitShare\">Eigentumsanteil</label><div class=\"input-with-unit\" data-unit=\"MEA\"><input id=\"billingUnitShare\"></div></div></div>\n  \n </div>\n</details>\n<details class=\"billing-group\">\n <summary>3. Mieter</summary>\n <div class=\"form-grid\">\n  <div class=\"field full\"><label for=\"tenantContact\">Mieter/in</label><select id=\"tenantContact\"></select></div>\n </div>\n <div id=\"billingTenantDetails\"></div>\n <div class=\"section-title\">Mietzeitraum für die Abrechnung</div>\n <div class=\"form-grid\">\n  <div class=\"field\"><label for=\"tenantFrom\">Beginn des Mietzeitraums</label><input id=\"tenantFrom\" type=\"date\"></div>\n  <div class=\"field\"><label for=\"tenantTo\">Ende des Mietzeitraums</label><input id=\"tenantTo\" type=\"date\"></div>\n </div>\n</details>\n<details class=\"billing-group\">\n <summary>4. Vermieter</summary>\n <div class=\"form-grid\">\n  <div class=\"field full\"><label for=\"billingLandlord\">Vermieter/in</label><select id=\"billingLandlord\"></select></div>\n </div>\n <div id=\"billingLandlordDetails\"></div>\n</details></div>\n<div class=\"wizard-panel\" data-panel=\"2\"><div class=\"step-heading\"><h3>3. Kostenpositionen prüfen</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" data-next>Weiter zu den Vorauszahlungen →</button></div></div><p class=\"muted\" id=\"positionModeHint\">Beim Upload werden erkannte Positionen und Beträge hier eingetragen. Bei manueller Erfassung bleiben die Betragsfelder leer; Standardpositionen sind bereits vorbereitet.</p><p id=\"positionReviewStatus\" role=\"status\" tabindex=\"-1\"></p><div class=\"position-table-wrap\"><table class=\"table review-table position-table\" id=\"unitReviewTable\"><thead><tr><th>Position</th><th>Verteilerschlüssel</th><th>Gesamtbetrag</th><th>Gesamtverteiler</th><th>Ihr Anteil</th><th>Ihr Betrag</th><th class=\"position-action-cell\" aria-label=\"Aktion\"></th></tr></thead><tbody id=\"positionTemplateBody\"></tbody></table></div></div>\n<div class=\"wizard-panel\" data-panel=\"3\"><div class=\"step-heading\"><h3>4. Vorauszahlungen und Saldo</h3><div class=\"step-heading-actions\"><button class=\"btn back-step\" data-prev>← Zurück</button><button class=\"btn settlement-highlight\" id=\"showPreview\">Weiter zu Prüfen + Senden →</button></div></div><p class=\"wizard-intro\">Prüfe bei einem Mieterwechsel oder einem unterjährigen Mietzeitraum, welcher Anteil der Wohnungskosten auf den ausgewählten Mieter entfällt. Die Abrechnung umfasst folgende Miet- und Leerstandszeiträume. Die Prüfvorschau zeigt die Anteile je Zeitraum und markiert offene Betragsgrundlagen.</p><div class=\"distribution-inner\" style=\"margin-top:14px\"><div id=\"timeDistribution\"></div></div><div class=\"wizard-nav\"></div></div>\n</section>\n<section class=\"page\" id=\"abrechnungen\"></section>\n</div></main>\n<div class=\"preview-overlay\" id=\"printPreview\" role=\"region\" aria-label=\"A4-Abrechnungsvorschau\">\n  <div class=\"preview-toolbar\"><span>Abrechnungsvorschau · A4 Hochformat</span><div><button class=\"btn\" id=\"closePreview\">Schließen</button><button class=\"btn primary\" id=\"printPreviewButton\">Drucken / PDF</button></div></div>\n  <div class=\"preview-modes\"><button class=\"btn active\" data-preview-mode=\"tenant\">Mietervorschau · ausgewählte Wohnung</button></div>\n  <section class=\"a4-page tenant-doc\"><div class=\"a4-head\"><div><h2>Betriebskostenabrechnung</h2><p><b>Mietervorschau · ausgewählte Wohnung</b></p><p>Objekt und Anschrift werden aus den bestätigten Angaben übernommen.</p></div><div class=\"a4-meta\">Abrechnungszeitraum<br><b>Zeitraum aus den bestätigten Angaben</b></div></div><div class=\"tenant-content\"></div><div class=\"a4-note\">Diese Mietervorschau enthält ausschließlich als umlagefähig gekennzeichnete Positionen. Vorauszahlungen und das daraus entstehende Guthaben oder die Nachzahlung werden in der fertigen Mieterabrechnung zusätzlich berücksichtigt.</div><footer class=\"a4-footer\"><p><b>Vermieter/in</b> · [Name] · [Anschrift]<br>[Telefon] · [E-Mail]</p></footer></section>\n</div>";
  const styles = "\n:host{--nic-font:system-ui,-apple-system,\"Segoe UI\",sans-serif;--nic-h1-size:45px;--nic-h2-size:22px;--nic-brand-radius:22px;--nic-background:#F5F7FB;--nic-outer-background:#F6F1E9;--nic-ink:#172033;--nic-green:#075C55;--nic-teal:#16867A;--nic-mint:#DDECE8;--nic-border:#E2E9E5;--nic-button:#0F172A;--nic-muted:#687385;--nic-red:#B42318;--nic-red-bg:#FEECEB;--nic-yellow:#FDE68A;--nic-card:#fff;--nic-shadow:0 10px 30px rgba(23,32,51,.07)}\n*{box-sizing:border-box}:host{display:block;min-width:0;color:var(--nic-ink);font:400 var(--nic-body-font-size,16px)/1.5 var(--nic-font)}button,input,select{font:inherit;color:inherit}button{cursor:pointer}.brandbar{background:#fff;border-bottom:1px solid #e9e1d6}.brand-inner{max-width:1240px;margin:auto;padding:14px 28px;min-height:86px;display:grid;grid-template-columns:250px 1fr auto;gap:22px;align-items:center}.brand{display:flex;align-items:center;gap:10px;color:var(--nic-green);font-weight:800;letter-spacing:-.04em;font-size:20px;white-space:nowrap}.brand-mark{width:34px;height:34px;border:3px solid var(--nic-green);border-radius:10px 10px 10px 2px;display:grid;place-items:center;font-size:17px}.brand-desc{border-left:1px solid #cbd2cf;padding-left:18px;font-size:13px;line-height:1.45;color:#52605e}.topnav{display:flex;align-items:center;gap:24px;font-size:14px;white-space:nowrap}.topnav a{color:var(--nic-ink);text-decoration:none}.topnav .portal{border-radius:14px;background:var(--nic-green);color:white;padding:9px 15px;font-weight:700}.hero{background:linear-gradient(95deg,#f6f1e9 0%,#f2eee8 53%,#e4ece6 100%);border-bottom:1px solid rgba(7,92,85,.08)}.hero-inner{max-width:1184px;margin:auto;padding:30px 28px 27px}.eyebrow{color:var(--nic-green);font-size:var(--nic-subtext-font-size,14px);font-weight:700;letter-spacing:.06em;text-transform:uppercase}.hero h1{font-size:var(--nic-h1-size);line-height:1.1;letter-spacing:-.035em;margin:5px 0 8px;color:var(--nic-green)}.hero p{margin:0;color:#354543;max-width:820px}.wrap{width:100%;max-width:none;margin:0;padding:0}.shell{background:var(--nic-card);border:1px solid var(--nic-border);border-radius:var(--nic-brand-radius);box-shadow:var(--nic-shadow);overflow:visible}.tabs{display:flex;gap:4px;padding:14px 20px 0;border-radius:21px 21px 0 0;border-bottom:1px solid var(--nic-border);background:#fff}.tab{border:0;background:transparent;padding:11px 18px 13px;color:#596674;border-bottom:3px solid transparent;font-weight:650}.tab.active{color:var(--nic-green);border-color:var(--nic-green)}.page{display:none;padding:24px}.page.active{display:block}.page-head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-bottom:20px}.object-switcher{display:flex;align-items:center;gap:10px;margin-top:12px}.object-switcher label{font-size:var(--nic-subtext-font-size,14px);font-weight:650;color:#596674}.object-switcher select{min-width:310px;border:1px solid #d8dfdc;border-radius:10px;background:#fff;padding:9px 12px;min-height:42px}.page-head h2{margin:0 0 3px;color:var(--nic-ink);font-size:var(--nic-h2-size);line-height:1.25}.subtle{color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px)}.actions{display:flex;gap:10px;flex-wrap:wrap}.btn{border:1px solid var(--nic-border);background:#fff;border-radius:var(--nic-bottom-button-radius,12px);padding:9px 14px;font-weight:650;font-size:var(--nic-subtext-font-size,14px)}.btn.primary{border-color:var(--nic-green);background:var(--nic-green);color:#fff}.btn.soft{color:var(--nic-green);background:#f2f8f6}#abrechnung>.page-head .actions{flex-wrap:nowrap;gap:8px}#abrechnung>.page-head .actions>.btn{flex:0 1 204px;width:204px;min-width:190px;padding:8px;font-size:13px;white-space:nowrap;text-align:center}#abrechnung [data-panel=\"0\"] .actions{flex-wrap:nowrap}#abrechnung [data-panel=\"0\"] .actions>.btn{flex:0 0 240px;width:240px;min-width:240px;white-space:nowrap;text-align:center}#abrechnung .wizard-step{white-space:nowrap}.grid{display:grid;gap:18px}.grid.two{grid-template-columns:1.15fr .85fr}.grid.equal{grid-template-columns:1fr 1fr}.card{background:#fff;border:1px solid var(--nic-border);border-radius:16px;padding:18px}.card h3{margin:0 0 14px;font-size:18px;line-height:1.25}.card h4{margin:0 0 10px;font-size:15px}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px 16px}.field label{display:block;font-size:var(--nic-subtext-font-size,14px);color:#596674;margin-bottom:5px}.field input,.field select{width:100%;border:1px solid #d8dfdc;border-radius:10px;background:#fff;padding:10px 12px;min-height:42px}.field .hint{display:block;margin-top:4px;color:var(--nic-muted);font-size:var(--nic-hint-font-size,12px)}.full{grid-column:1/-1}.toolbar{display:flex;gap:12px;align-items:center;margin-bottom:16px}.search{flex:1;max-width:400px;border:1px solid #d8dfdc;background:#f7f8f9;border-radius:11px;padding:10px 13px}.table{width:100%;border-collapse:collapse;font-size:var(--nic-subtext-font-size,14px)}.table th{text-align:left;color:#687385;font-size:12px;font-weight:700;border-bottom:1px solid var(--nic-border);padding:10px 9px}.table td{padding:12px 9px;border-bottom:1px solid #edf0ef;vertical-align:middle}.table tr:last-child td{border-bottom:0}.name{font-weight:680;color:var(--nic-ink)}.muted{color:var(--nic-muted)}.badge{display:inline-flex;align-items:center;border-radius:999px;padding:4px 10px;background:var(--nic-mint);color:var(--nic-green);font-size:12px;font-weight:750;white-space:nowrap}.badge.warn{background:#fff4d7;color:#7b5700}.badge.red{background:var(--nic-red-bg);color:var(--nic-red)}.section-title{display:flex;align-items:center;gap:9px;color:var(--nic-green);font-weight:750;margin:18px 0 10px}.section-title:first-child{margin-top:0}.icon{width:25px;height:25px;border-radius:8px;background:var(--nic-mint);display:inline-grid;place-items:center;color:var(--nic-green);font-size:14px}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:16px}.metric{border:1px solid var(--nic-border);border-radius:13px;background:#fbfcfc;padding:12px 14px}.metric span{display:block;color:var(--nic-muted);font-size:12px}.metric strong{font-size:17px}.meter-list{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.meter{border:1px solid var(--nic-border);border-radius:12px;padding:12px}.meter b{display:block;font-size:14px}.meter small{color:var(--nic-muted)}.callout{padding:12px 14px;background:#f1f8f6;border-left:3px solid var(--nic-green);border-radius:8px;color:#40514e;font-size:var(--nic-subtext-font-size,14px)}.split{display:flex;align-items:center;justify-content:space-between;gap:12px}.mini{font-size:12px;color:var(--nic-muted)}.footer{max-width:1184px;margin:16px auto 30px;padding:14px 28px;color:#64716e;font-size:12px;display:flex;justify-content:space-between}.badge-count{margin-left:6px;background:#e9eef1;color:#41515a;border-radius:999px;padding:2px 8px;font-size:12px}.screen-note{font-size:11px;color:#74817f;margin-top:12px}.keyline{display:grid;grid-template-columns:minmax(150px,1.1fr) minmax(190px,1.15fr) minmax(200px,1.2fr) minmax(100px,.75fr) 72px;gap:10px;align-items:center;padding:12px 10px;border-bottom:1px solid #edf0ef;font-size:var(--nic-subtext-font-size,14px)}.keyline>*{min-width:0;text-align:left;justify-self:stretch}.keyline.head{color:#687385;font-size:12px;font-weight:700}.keyline.head>*{text-align:left}.keyline select{text-align:left;text-align-last:left}.keyline:last-child{border-bottom:0}.grid.two>.card{min-width:0}.rent-history{width:100%;max-width:100%;min-width:0}.rent-history .keyline{grid-template-columns:minmax(0,1.55fr) minmax(0,.9fr) repeat(3,minmax(0,.85fr));gap:4px;min-width:0;padding:8px 3px;font-size:10px}.rent-history .keyline>*{white-space:normal;overflow-wrap:anywhere;line-height:1.3}.rent-history .keyline.head{display:grid}.control{color:var(--nic-green);font-weight:700}.bank{font-family:ui-monospace,monospace;font-size:12px}.right{text-align:right}.smallcaps{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#71807d}.foot-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:16px}\n.open-object{border:0;background:transparent;padding:0;font:inherit}.open-object:hover{text-decoration:underline}.object-detail{scroll-margin-top:20px}.review-toolbar{display:grid;grid-template-columns:1fr 1fr 150px;gap:14px;align-items:end;margin:12px 0}.review-period{border:1px solid var(--nic-border);border-radius:10px;padding:8px 12px;min-height:42px}.review-period span,.review-period strong{display:block}.review-period strong{font-size:15px}.review-table-wrap{width:100%;max-height:520px;overflow:auto}.position-table-wrap{width:100%;max-height:520px;overflow:auto;overscroll-behavior:contain}.position-table{width:100%;border-collapse:separate;border-spacing:0}.position-table thead th{position:sticky;top:0;background:#fff;z-index:5;box-shadow:0 1px 0 var(--nic-border)}.position-table .group-row td{background:#f1f8f6;color:var(--nic-green);font-weight:750}.position-table .subtotal-row td{background:var(--nic-settlement-surface);font-weight:700}.position-table .add-row td{padding:5px 9px}.position-table .review-input{min-width:0}.review-table{min-width:900px;table-layout:fixed}.review-table th:nth-child(1){width:16%}.review-table th:nth-child(2){width:17%}.review-table th:nth-child(3){width:19%}.review-table th:nth-child(4){width:16%}.review-table th:nth-child(5){width:13%}.review-table th:nth-child(6){width:13%}.review-table th:nth-child(7){width:6%}.position-action-cell{text-align:center!important;padding-left:2px!important;padding-right:2px!important}.remove-position{width:25px;height:25px;padding:0;border:1px solid #d8dfdc;border-radius:50%;background:#fff;color:#687385;font-size:18px;line-height:1}.remove-position:hover{border-color:#b42318;background:#feeceb;color:#b42318}.review-input{width:100%;min-width:0;min-height:38px;border:1px solid #d8dfdc;border-radius:8px;padding:7px 8px;background:#fff;font-size:13px}.wizard-steps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:4px 0 12px}.wizard-step{border:1px solid var(--nic-border);background:#fff;border-radius:14px;padding:11px 12px;text-align:left;color:var(--nic-ink)}.wizard-step b,.wizard-step span{display:block}.wizard-step span{font-size:12px;color:var(--nic-muted);margin-top:3px}.wizard-step.active,.wizard-step:focus-visible{border-color:#a9c5e5;background:var(--nic-settlement-surface);color:var(--nic-ink)}@media(hover:hover){.wizard-step:enabled:hover{border-color:#a9c5e5;background:var(--nic-settlement-surface);color:var(--nic-ink);filter:none}}.wizard-panel{display:none;height:420px;border:1px solid var(--nic-border);border-radius:16px;padding:18px;margin-bottom:18px;background:#fff}.wizard-panel.active{display:flex;flex-direction:column}#abrechnung .wizard-panel[data-panel=\"1\"]{height:auto;min-height:420px}#abrechnung .wizard-panel[data-panel=\"1\"] .form-grid{gap:8px 12px}#abrechnung .wizard-panel[data-panel=\"1\"] .field label{margin-bottom:3px}#abrechnung .wizard-panel[data-panel=\"1\"] .field input,#abrechnung .wizard-panel[data-panel=\"1\"] .field select{min-height:36px;padding:7px 9px}#abrechnung .wizard-panel[data-panel=\"2\"]{height:auto;min-height:420px}#abrechnung .wizard-panel[data-panel=\"2\"] .position-table-wrap{flex:none;min-height:0;max-height:520px;overflow:auto;overscroll-behavior:contain}.wizard-panel h3{margin:0;font-size:18px}.wizard-panel .step-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:12px}.step-heading-actions{display:flex;align-items:center;gap:14px;flex:0 0 auto}.step-heading-actions .back-step{font-size:13px;padding:7px 11px;min-height:36px;white-space:nowrap}.wizard-panel .step-heading h3{flex:1;min-width:0}.wizard-panel .step-heading button[data-next],.wizard-panel .step-heading #showPreview{width:220px;min-width:220px;flex:0 0 220px;white-space:nowrap;text-align:center;background:#f6c944;border-color:#e1b52b;color:#302600}.wizard-panel .step-heading button[data-next]:hover,.wizard-panel .step-heading #showPreview:hover{background:#edbd2f}.wizard-nav{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:auto;padding-top:18px}.wizard-nav .mini{flex:1}@media(max-width:850px){#abrechnung .wizard-panel[data-panel=\"1\"] .form-grid{grid-template-columns:1fr}.wizard-panel{height:520px}.review-toolbar{grid-template-columns:1fr}.review-table{min-width:860px}.wizard-steps{grid-template-columns:repeat(2,minmax(0,1fr))}.wizard-nav{flex-wrap:wrap}.wizard-nav .mini{flex-basis:100%;order:3}}\n.preview-overlay{display:none;position:fixed;inset:0;z-index:50;background:rgba(18,28,39,.72);overflow:auto;padding:24px}.preview-overlay.open{display:block}.preview-toolbar{max-width:210mm;margin:0 auto 14px;display:flex;justify-content:space-between;align-items:center;color:#fff}.preview-toolbar .btn{margin-left:8px;color:#172033}.preview-toolbar .btn.primary{color:#fff}.preview-modes{display:flex;gap:8px;margin:0 auto 14px;max-width:210mm}.preview-modes .btn.active{background:#dceeea;border-color:#8bbeb5;color:#075c55}.preview-overlay.landlord-mode .tenant-doc{display:none}.preview-overlay.tenant-mode .landlord-doc{display:none}.tenant-doc{display:none}.preview-overlay.tenant-mode .tenant-doc{display:block}.a4-page{position:relative;width:210mm;min-height:297mm;margin:0 auto 18px;padding:12mm 10mm;background:white;box-shadow:0 12px 44px rgba(0,0,0,.24);color:#172033;font:10px/1.35 Arial,sans-serif}.a4-head{display:flex;justify-content:space-between;gap:12px;border-bottom:2px solid #075c55;padding-bottom:8px;margin-bottom:9px}.a4-head h2{font-size:19px;margin:0 0 4px;color:#075c55}.a4-head p{margin:2px 0}.a4-meta{text-align:right;font-size:9px}.a4-section{margin:8px 0 3px;padding:4px 6px;background:#e9efed;color:#172033;font-weight:bold}.a4-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8px;line-height:1.2}.a4-table th{background:#f2f4f4;text-align:left;font-size:7px;padding:4px 3px;border:1px solid #cfd6d3}.a4-table td{padding:3px;border-bottom:1px solid #e3e7e5;vertical-align:top;overflow-wrap:anywhere}.a4-table .num{text-align:right;white-space:nowrap}.a4-table .total td{font-weight:bold;border-top:1px solid #89938f;background:#f8f9f9}.a4-summary{margin-top:9px;border-top:2px solid #075c55;padding-top:6px;display:flex;justify-content:space-between;font-size:10px;font-weight:bold}.a4-note{font-size:8px;color:#596674;margin-top:8px}.a4-footer{position:absolute;left:10mm;right:10mm;bottom:12mm;display:grid;grid-template-columns:minmax(0,1fr);gap:4px;padding-top:6px;border-top:1px solid #ccd5d2;font-size:8px;line-height:1.35;color:#596674}.a4-footer p{margin:0}.a4-page{padding-bottom:24mm}@media(max-width:850px){.preview-overlay{padding:10px}.a4-page{width:100%;min-height:0;padding:18px 18px 92px;overflow-x:auto}.a4-footer{left:18px;right:18px;bottom:16px;grid-template-columns:minmax(0,1fr);gap:4px}.preview-toolbar{padding:0 4px}}@media print{.preview-overlay{display:block!important;position:static;padding:0;background:white;overflow:visible}.preview-toolbar,.preview-modes,:host-context(body.settlement-printing) .wrap{display:none!important}.preview-overlay.landlord-mode .tenant-doc{display:none!important}.preview-overlay.tenant-mode .landlord-doc{display:none!important}.preview-overlay.tenant-mode .tenant-doc{display:block!important}.preview-overlay.landlord-mode .landlord-doc:nth-of-type(2){page-break-after:auto}.preview-overlay.tenant-mode .tenant-doc{page-break-after:auto}.a4-page{width:210mm;height:297mm;min-height:297mm;margin:0;box-shadow:none;page-break-after:always;overflow:hidden;padding:12mm 10mm}.a4-footer{left:10mm;right:10mm;bottom:12mm}.a4-page:last-child{page-break-after:auto}}\n@media(max-width:850px){.brand-inner{grid-template-columns:1fr auto}.brand-desc,.topnav a:not(.portal){display:none}.topnav{gap:8px}.hero h1{font-size:34px}.wrap{padding:0}.hero-inner{padding:22px 16px}.grid.two,.grid.equal{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,1fr)}.page{padding:16px}.keyline{grid-template-columns:1fr 1fr}.keyline.head{display:none}.footer{padding:12px 16px}}\n\n\n#unitReviewTable [aria-invalid=\"true\"]{border:2px solid #b42318;outline-offset:2px}\n#unitReviewTable .confirm-review-field{display:block;font-size:.75rem;margin-top:.25rem;padding:.2rem .35rem}\n\n.shell { border:0; border-radius:0; box-shadow:none; }\n.preview-overlay { z-index:10000; }\n@media print { .preview-overlay:not(.open) { display:none!important; } }\n\n@media screen {\n .tabs { flex-wrap:wrap; }\n}\n@container (max-width: 900px) {\n .tabs { padding-inline: 10px; }\n .page-head, .wizard-panel .step-heading { flex-direction:column; align-items:stretch; gap:10px; }\n .wizard-panel { height:auto; min-height:0; }\n #abrechnung .wizard-panel[data-panel=\"1\"], #abrechnung .wizard-panel[data-panel=\"2\"] { min-height:0; }\n #abrechnung > .page-head .actions, #abrechnung [data-panel=\"0\"] .actions, .step-heading-actions { flex-wrap:wrap; gap:8px; }\n #abrechnung > .page-head .actions > .btn, #abrechnung [data-panel=\"0\"] .actions > .btn,\n .wizard-panel .step-heading button[data-next], .wizard-panel .step-heading #showPreview {\n  flex:0 1 auto; min-width:0; width:auto; max-width:100%; white-space:normal;\n }\n}\n\n@media screen {\n :host { container-type:inline-size; }\n .object-switcher select { min-width:0; max-width:100%; }\n #abrechnung .wizard-steps { grid-template-columns:repeat(auto-fit,minmax(min(100%, 112px),1fr)); }\n #abrechnung .wizard-step { min-width:0; white-space:normal; overflow-wrap:anywhere; }\n}\n\n.btn.settlement-highlight {\n background: var(--nic-highlight-bg, #FDE68A);\n border-color: var(--nic-highlight-bg, #FDE68A);\n color: var(--nic-highlight-text, #172033);\n}\n.foot-actions { align-items:center; flex-wrap:wrap; }\n";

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
  function germanMoney(value){return Number(value||0).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'}
  const currentLetterDate = () => new Intl.DateTimeFormat('de-DE', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'Europe/Berlin'}).format(new Date());
  const letterFieldGroups = {
    'Datum':['Datum'],
    'Objektdaten':['Objektbezeichnung','Objektstraße','Objekt-PLZ','Objektort','Objektfläche','Anzahl Wohneinheiten','Objekt-Eigentumsanteil','Baujahr'],
    'Einheitendaten':['Wohnung','Etage / Lage','Wohnfläche','Objektfläche der Einheit','Einheit-Eigentumsanteil'],
    'Verwalterdaten':['Verwalter',...contactLetterFields.map(f=>'Verwalter '+f)],
    'Vermieterdaten':['Vermieter',...contactLetterFields.map(f=>'Vermieter '+f)],
    'Mieterdaten':['Anrede','Mieter',...contactLetterFields.map(f=>'Mieter '+f),'Mietbeginn','Mietende'],
    'Abrechnungsjahr':['Abrechnungsjahr'],
    'Abrechnungsperiode':['Abrechnungszeitraum','Abrechnungsbeginn','Abrechnungsende'],
    'Abrechnungsergebnis':['Abrechnungsergebnis','Betrag']
  };
  const letterFieldNames = Object.values(letterFieldGroups).flat();
  function readLetterTemplate() {
    try {
      return settlementStorage.getItem(letterTemplateKey) ?? defaultLetterTemplate;
    } catch {
      return defaultLetterTemplate;
    }
  }

  const richLetterKey = 'nic-settlement-letter-format-v1';
  const defaultMailMethodKey = 'nic-settlement-default-mail-method-v1';
  const defaultMailMethod = store => store?.getItem(defaultMailMethodKey)==='account'?'account':'central';
  const defaultCcKey = 'nic-settlement-default-cc-v1';
  const defaultCcEnabled = store => Boolean(store)&&store.getItem(defaultCcKey)!=='false';
  const settlementReportWidths = [23, 12, 13, 15, 13, 11, 13];
  const pdfMargins = Object.freeze({horizontal:10, vertical:12});
  const settlementLetterMargins = Object.freeze({left:25, right:20, top:25, bottom:20});
  const settlementPdfLayoutVersion = 7;
  const settlementDistributionSpacing = Object.freeze({headingGap:2, rowGap:1, sectionGap:4});
  function germanSyllables(module,word){
    const api=typeof module?.hyphenateSync==='function'?module:module?.default;
    if(typeof api?.hyphenateSync!=='function')return [word];
    try{
      const result=api.hyphenateSync(word);
      return typeof result==='string'&&result.replace(/\u00ad/g,'')===word?result.split('\u00ad'):[word];
    }catch{return [word];}
  }
  const settlementHeadingParts = Object.freeze({
   Gesamtkosten:['Ge','samt','kos','ten'],
   Gesamtanteil:['Ge','samt','an','teil'],
   Verteilerschlüssel:['Ver','tei','ler','schlüs','sel'],
   Miteigentumsanteil:['Mit','ei','gen','tums','an','teil'],
   Position:['Po','si','ti','on'],
   Hinweis:['Hin','weis'],
   Schlüssel:['Schlüs','sel'],
   Anteil:['An','teil'],
   Betrag:['Be','trag'],
   Warmwasseraufbereitung:['Warm','was','ser','auf','be','rei','tung']
  });
  function germanBreakPoints(module,word){
    const fromDictionary=germanSyllables(module,word);
    const parts=fromDictionary.length===1&&Object.hasOwn(settlementHeadingParts,word)?settlementHeadingParts[word]:fromDictionary;
    let offset=0;
    return parts.slice(0,-1).map(part=>offset+=part.length).filter(point=>
      word.slice(0,point).replace(/[^\p{L}\p{N}]/gu,'').length>=2 &&
      word.slice(point).replace(/[^\p{L}\p{N}]/gu,'').length>=2).reverse();
  }
  function wrapGermanPdfText(text,fits,hyphenation){
    const lines=[];
    for(const paragraph of String(text).replace(/\r\n?/g,'\n').split('\n')){
      let line='';
      for(let word of paragraph.trim().split(/\s+/).filter(Boolean)){
        while(!fits(line?line+' '+word:word)){
          const prefix=line?line+' ':'';
          const point=germanBreakPoints(hyphenation,word).find(index=>fits(prefix+word.slice(0,index)+'-'));
          if(point){
            lines.push(prefix+word.slice(0,point)+'-');
            word=word.slice(point);
            line='';
          }else if(line){lines.push(line);line='';}
          else break;
        }
        line=line?line+' '+word:word;
      }
      lines.push(line);
    }
    return lines;
  }
  const pdfMm = value => value * 72 / 25.4;
  const settlementReportCss = `
   .settlement-report { font: var(--nic-subtext-font-size,14px)/1.35 var(--nic-body-font-family,Arial,sans-serif); }
   .settlement-report .a4-head h1 { font-size:var(--nic-h1-font-size,30px); margin:0 0 .15em; color:#075c55; }
   .settlement-report .a4-section { font-size:var(--nic-h2-font-size,18px); margin:4mm 0 2mm; break-after:avoid; page-break-after:avoid; }
   .settlement-report .a4-table, .settlement-report .a4-table th,
   .settlement-report .a4-note, .settlement-report .a4-footer,
   .settlement-report .billing-contact-fields dt { font-size:inherit; }
   .settlement-report .a4-table { table-layout:fixed; font-size:var(--nic-hint-font-size,14px); hyphens:none; }
   .settlement-report .a4-table th { font-size:inherit; hyphens:auto; word-break:normal; }
   .settlement-report .a4-table td { hyphens:none; overflow-wrap:normal; }
   .settlement-report .a4-table .num { white-space:nowrap; }
   .settlement-report .a4-footer { grid-template-columns:minmax(0,1fr); hyphens:none; }
   .settlement-report .a4-footer p:empty, .settlement-report .a4-note:empty { display:none; }
   ${settlementReportWidths.map((width, index) =>
    `.settlement-report .a4-table th:nth-child(${index + 1}) { width:${width}%; }`).join('\n')}
   
   .settlement-report .a4-table th { overflow-wrap:normal; font-weight:bold; }
   .settlement-report .a4-table .num { font-variant-numeric:tabular-nums; }
   .settlement-report .billing-contact-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.5em 1em; }
   .settlement-report .billing-contact-fields dd { margin:0; }
   .settlement-report .settlement-distribution {margin:${settlementDistributionSpacing.headingGap}mm 0 ${settlementDistributionSpacing.sectionGap}mm;row-gap:${settlementDistributionSpacing.rowGap}mm;}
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
  const letterOutcomeCases = {
    credit: ['Guthaben', 'Aus Ihrer Abrechnung ergibt sich ein Guthaben von {{Betrag}}.'],
    payment: ['Nachzahlung', 'Bitte überweisen Sie {{Betrag}} auf das unten angegebene Konto.'],
    balanced: ['Ausgeglichen', 'Ihre Vorauszahlungen decken die abgerechneten Kosten vollständig.']
  };
  const letterOutcome = balance => balance < 0 ? 'credit' : balance > 0 ? 'payment' : 'balanced';
  function letterOutcomeTexts(block) {
    try {
      const texts = JSON.parse(block?.dataset.letterOutcome);
      if (Object.keys(letterOutcomeCases).every(key => typeof texts?.[key] === 'string' || typeof texts?.[key]?.html === 'string')) return texts;
    } catch {}
    return Object.fromEntries(Object.entries(letterOutcomeCases).map(([key, [, text]]) => [key, text]));
  }
  function legacyOutcomeHtml(text) {
    const fragment = document.createDocumentFragment();
    for (const [index, line] of String(text).split(/\r?\n/).entries()) {
      if (index) fragment.append(document.createElement('br'));
      fragment.append(document.createTextNode(line));
    }
    const wrapper = document.createElement('div');
    wrapper.append(fragment);
    return wrapper.innerHTML;
  }
  function outcomeCaseHtml(value) {
    return typeof value === 'string' ? legacyOutcomeHtml(value) : value?.html || '';
  }
  function letterOutcomeBlock(texts) {
    const block = document.createElement('span');
    block.className = 'letter-outcome';
    block.contentEditable = 'false';
    block.dataset.letterOutcome = JSON.stringify(texts);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'contact-edit';
    button.textContent = 'Bearbeiten';
    button.setAttribute('aria-label', 'Wenn-dann-Baustein bearbeiten');
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'contact-delete letter-block-remove';
    remove.innerHTML = deleteIcon;
    remove.setAttribute('aria-label', 'Wenn-dann-Baustein entfernen');
    remove.title = 'Baustein entfernen';
    block.append('Wenn–dann · Abrechnungsergebnis ', button, remove);
    return block;
  }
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
        if (node.matches('span[data-letter-outcome]')) {
          const texts = letterOutcomeTexts(node);
          if (!values) {
            destination.append(letterOutcomeBlock(texts));
          } else if (Object.hasOwn(letterOutcomeCases, values.outcome)) {
            const branch = document.createElement('template');
            branch.innerHTML = outcomeCaseHtml(texts[values.outcome]);
            copy(branch.content, destination);
          }
          continue;
        }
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
  function standardRichLetter() {
    const html=window.NICSettings?.published?.settlementLetterDefault;
    if(html){const result=letterContent(html);result.querySelectorAll('img[data-letter-logo]').forEach(node=>node.remove());return result;}
    return plainRichLetter(defaultLetterTemplate);
  }
  function readRichLetter() {
    try {
      const saved = settlementStorage.getItem(richLetterKey);
      if (saved === '') return standardRichLetter();
      if (saved !== null) return letterContent(saved);
      if (settlementStorage.getItem(letterTemplateKey) === null) return standardRichLetter();
    } catch {}
    return plainRichLetter(readLetterTemplate());
  }
  function plainRichLetter(text) {
    const result = document.createElement('div');
    for (const line of text.split(/\r?\n/)) {
      const block = document.createElement('div');
      block.append(line || document.createElement('br'));
      result.append(block);
    }
    return result;
  }

  let logoDatabase;
  async function logoTransaction(mode, operation) {
    if(privateSettlementStore)return privateDocumentTransaction('logos',mode,operation);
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

  const settlementPageIcons = {
    kontakte: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z"/>',
    objekte: '<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8"/>',
    einheiten: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    abrechnung: '<path d="M13 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M7 7h6M7 11h5M7 15h2"/><path d="m12 18 7-7 3 3-7 7-4 1Z"/>',
    abrechnungen: '<path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M7 9l2 2 4-4"/><path d="m11 15 11-4-4 11-3-5-4-2Zm4 2 7-6"/>'
  };
  function renderSettlementMenuLabel(target, id, label, icons) {
    target.textContent = label;
    if (!icons?.[id]) return;
    const icon = document.createElement('span');
    icon.className = 'settlement-menu-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + icons[id] + '</svg>';
    const text = document.createElement('span');
    text.className = 'settlement-menu-label';
    text.textContent = label;
    target.replaceChildren(icon, text);
  }

  function createSectionMenu(items, label, onSelect, icons = null) {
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
        renderSettlementMenuLabel(button, id, text, icons);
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
      const selected=options.get(id);if(!selected)return;
      renderSettlementMenuLabel(current, id, selected.textContent, icons);
      trigger.setAttribute('aria-label', label + ' · ' + current.textContent);
      for (const [value, button] of options) {
        button.setAttribute('aria-current', value === id ? 'true' : 'false');
      }
      close();
    }
    return {element, setActive, replaceItems};
  }

  // The global module rule always takes precedence over an individual feature.
  function settlementAccessDecision(settings, action, authenticated) {
    const rules={...settings?.access?.settlement};
    for(const [key,legacy] of [['objectHeating','heating'],['unitHeating','heating'],['objectMeters','meters'],['unitMeters','meters']])rules[key]??=rules[legacy]??'users';
    const keys=['module',action];
    if(['import','manual','reports','download','share'].includes(action))keys.push('billing');
    if(keys.some(key=>rules[key]==='hidden'))return 'hidden';
    if(!authenticated&&keys.some(key=>rules[key]==='users'))return 'users';
    return 'all';
  }
  function settlementAccess(action) {
    return settlementAccessDecision(window.NICSettings?.current,action,Boolean(window.NICAccess?.user));
  }
    function settlementMailMethodHidden(method){
     const rules=window.NICSettings?.current?.access?.mail;
     return settlementAccess('share')==='hidden'||rules?.module==='hidden'||rules?.[method]==='hidden';
    }
  function permitSettlement(action, notify=true) {
    const decision=settlementAccess(action);
    if(decision==='all')return true;
    if(notify)settlementNotice(decision==='users'?'Bitte melde dich an, um diese Funktion zu nutzen.':'Diese Funktion ist deaktiviert.');
    return false;
  }
  function settlementOAuthProviders(session){
   const providers=session.settlementMailOAuthProviders||{};
   return Object.fromEntries(['google','microsoft'].filter(key=>Object.hasOwn(providers,key)).map(key=>[key,providers[key]]));
  }
  function settlementOAuthConnection(session,providers){
   const linked=session.settlementMailOAuthConnection;
   return linked&&Object.hasOwn(providers,linked.provider)?linked:null;
  }
  function settlementMailConnectionStatus(connected,providerCount){
   if(connected)return connected.email+(connected.testRecipient?' verbunden. Testversand an '+connected.testRecipient+'.':connected.deliveryReady?' verbunden. Versand freigegeben.':' verbunden. Versand: Prüfen.');
   return providerCount?'Wähle den Anbieter für dein bestätigtes E-Mail-Konto.':'E-Mail-Anbieter noch nicht eingerichtet.';
  }
  const settlementPageRule={kontakte:'contacts',objekte:'objects',einheiten:'units',abrechnung:'billing',abrechnungen:'reports'};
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
     id => pageButtons.find(button => button.dataset.page === id).click(),
     settlementPageIcons
    );
    pageMenu.element.classList.add('settlement-page-menu');
    tabs.after(pageMenu.element);
    pageMenu.setActive(pageButtons.find(button => button.classList.contains('active')).dataset.page);
    for (const button of pageButtons) {
     renderSettlementMenuLabel(button, button.dataset.page, button.textContent, settlementPageIcons);
     button.addEventListener('click', () => {
      const id = button.dataset.page;
      if(!permitSettlement(settlementPageRule[id]||'module'))return;
      if(!guide.hidden){
       const url=new URL(location.href);url.searchParams.delete('info');
       history.replaceState(history.state,'',url);hideGuide(false);
      }
      const openingUnits = id === 'einheiten' && !button.classList.contains('active');
      if(id!=='abrechnung' && root.getElementById('abrechnung').classList.contains('active') && activeWizardStep===3 && !savePaymentEditors())return;
      for (const tab of pageButtons) tab.classList.toggle('active', tab === button);
      for (const page of root.querySelectorAll('.page')) page.classList.toggle('active', page.id === id);
      pageMenu.setActive(id);
      if (id !== 'abrechnung') previewOverlay.classList.remove('open');
      if(id==='objekte'&&objectEditorBaseline===null&&byId('objectEntryBody').hidden&&savedObjects.length){
       editObject(sortedObjects()[0]);toggleObjectEntry(false);renderObjects();
      }
      if (openingUnits) openUnitsPage();
      if(id==='abrechnungen')renderSettlementList();
     });
    }
    function revealMasterEditor(panelId,fieldId){
     const panel=root.getElementById(panelId),field=root.getElementById(fieldId);
     field?.focus({preventScroll:true});
     panel?.scrollIntoView({block:'start',behavior:'instant'});
    }
    let masterPickerSequence=0;
    function createEditorRecordPicker(label,placeholder,onSelect){
     const element=document.createElement('div');element.className='master-picker';
     const input=document.createElement('input');input.type='search';input.className='master-picker-input';
     input.placeholder=placeholder;input.setAttribute('aria-label',label);
     input.setAttribute('role','combobox');input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','false');
     const decoration=document.createElement('span');decoration.className='master-picker-decoration';decoration.setAttribute('aria-hidden','true');
     decoration.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
     const list=document.createElement('ul');list.className='master-picker-list';list.id='master-picker-list-'+(++masterPickerSequence);
     list.setAttribute('role','listbox');list.setAttribute('aria-label',label);list.hidden=true;
     input.setAttribute('aria-controls',list.id);element.append(decoration,input,list);
     let items=[],selected='',query='',matches=[],active=-1;
     const normalize=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('de');
     const display=()=>items.find(([id])=>id===selected)?.[1]||'';
     function close(){
      list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');
      delete element.dataset.keyboardNavigation;query='';active=-1;input.value=display();
     }
     function highlight(index,scroll=false){
      active=index;
      [...list.children].forEach((row,i)=>row.classList.toggle('is-active',i===active));
      const row=list.children[active];
      if(row&&matches.length){input.setAttribute('aria-activedescendant',row.id);if(scroll)row.scrollIntoView({block:'nearest'});}
      else input.removeAttribute('aria-activedescendant');
     }
     function choose(id){
      if(onSelect(id)!==false)selected=id;
      close();
     }
     function render(){
      const term=normalize(query.trim());
      matches=items.filter(([,text])=>!term||normalize(text).includes(term));
      list.replaceChildren();
      if(!matches.length){
       const empty=document.createElement('li');empty.className='master-picker-empty';empty.textContent='Keine passenden Einträge';list.append(empty);
      }
      matches.forEach(([id,text],index)=>{
       const row=document.createElement('li');row.id=list.id+'-option-'+index;row.setAttribute('role','option');
       row.setAttribute('aria-selected',String(id===selected));row.textContent=text;
       row.addEventListener('pointerdown',event=>event.preventDefault());
       row.addEventListener('click',()=>choose(id));list.append(row);
      });
      highlight(matches.findIndex(([id])=>id===selected));
     }
     function open(){
      if(!items.length&&input.disabled)return;
      if(!list.hidden)return;
      query='';list.hidden=false;input.setAttribute('aria-expanded','true');render();
     }
     input.addEventListener('focus',()=>{open();input.select();});
     input.addEventListener('click',open);
     input.addEventListener('input',()=>{
      delete element.dataset.keyboardNavigation;
      if(list.hidden){list.hidden=false;input.setAttribute('aria-expanded','true');}
      query=input.value;render();if(matches.length)highlight(0);
     });
     input.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopPropagation();close();return;}
      if(event.key==='Tab'){close();return;}
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){
       event.preventDefault();if(list.hidden)open();
       element.dataset.keyboardNavigation='';
       if(matches.length)highlight(active<0?(event.key==='ArrowDown'?0:matches.length-1):(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length,true);
      }else if(event.key==='Enter'&&!list.hidden&&matches[active]){
       event.preventDefault();choose(matches[active][0]);
      }
     });
     element.addEventListener('pointermove',()=>{delete element.dataset.keyboardNavigation;});
     element.addEventListener('focusout',event=>{if(!element.contains(event.relatedTarget))close();});
     return {element,input,
      replaceItems(next){items=next;input.disabled=!items.length;close();},
      setActive(id){selected=id||'';close();}
     };
    }
    function mountMasterSelection(anchor,picker,label){
     const selection=document.createElement('div');selection.className='master-selection';
     const caption=document.createElement('span');caption.className='master-selection-label';caption.textContent=label;
     selection.append(caption,picker.element);anchor.before(selection);return selection;
    }
    const objectOverviewGroup=document.createElement('div');
    objectOverviewGroup.className='editor-overview-group object-overview-group';
    const objectOverview=root.getElementById('objectOverview');
    objectOverview.before(objectOverviewGroup);
    objectOverviewGroup.append(objectOverview);
    objectOverviewGroup.before(root.getElementById('objectDetailPanel'));
    function toggleObjectEntry(open){
     const body=root.getElementById('objectEntryBody'),button=root.getElementById('closeObjectDetail');
     body.hidden=!open;
     byId('objectDetailTitle').textContent=open&&!editingObjectId?'Objekt erfassen':'Objekt bearbeiten';
     root.querySelector('.object-entry-grid').classList.toggle('entry-open',open);
     button.textContent=open?'−':'+';button.setAttribute('aria-expanded',String(open));
     button.setAttribute('aria-label',open?'Objekterfassung schließen':'Objekterfassung öffnen');
    }
    root.getElementById('closeObjectDetail')?.addEventListener('click',()=>{
     if(byId('objectEntryBody').hidden&&!editingObjectId&&!objectEditorDirty())editObject(sortedObjects()[0]||null);
     else toggleObjectEntry(byId('objectEntryBody').hidden);
    });
    const tenantContent=previewOverlay?.querySelector('.tenant-content');
    let activeWizardStep=0;
    const paymentEditors = new Map();
    let entryMode='';
    function highlightIntake(mode){root.getElementById('wegUploadButton').classList.toggle('settlement-highlight',mode==='upload');root.getElementById('startManual').classList.toggle('settlement-highlight',mode!=='upload');}
    highlightIntake(new URLSearchParams(location.search).get('modus'));
    let manualTemplatePrepared=false;
    let taxDraftUnit='';
    const wizardSteps=[...root.querySelectorAll('.wizard-step')];
    const finishStep=action('',()=>{
     if (activeWizardStep!==3) {
      if(!checkWizardInputs(3))return;
      setWizardStep(3,true);
     }
     if(activeWizardStep===3)void openSettlementPreview();
    });
    finishStep.className='wizard-step wizard-finish-step';
    finishStep.innerHTML='<b>5 · Prüfen + Senden</b><span>Vorschau und Versand</span>';
    root.querySelector('.wizard-steps').append(finishStep);
    // One responsive stepper: the same controls and status in every viewport.
    [...wizardSteps,finishStep].forEach((button,index)=>{
     const titleText=button.querySelector('b').textContent.replace(/^\d+\s*·\s*/,'');
     const description=button.querySelector('span').textContent;
     const number=document.createElement('i');
     number.className='wizard-step-number';
     number.setAttribute('aria-hidden','true');
     const digit=document.createElement('span');digit.className='wizard-step-digit';digit.textContent=String(index+1);
     number.append(digit);
     const title=document.createElement('strong');
     title.className='wizard-step-title';
     title.textContent=titleText;
     button.setAttribute('aria-label',(index+1)+' · '+titleText+' – '+description);
     button.replaceChildren(number,title);
    });
    const wizardPanels=[...root.querySelectorAll('.wizard-panel')];
    const completedSteps = new Set();
    const wizardProgress=document.createElement('div');wizardProgress.className='assistant-progress';wizardProgress.setAttribute('role','status');
    root.querySelector('.wizard-steps').before(wizardProgress);
    function updateAssistantProgress(){wizardProgress.textContent='Schritt '+(activeWizardStep+1)+' von 5';}
    const masterAccordionGroups = [detailsGroups[3], detailsGroups[0], detailsGroups[2], detailsGroups[1]];
    const masterTitles = ['Vermieter','Objekt','Mieter','Wohnung'];
    const masterLabels = masterAccordionGroups.map((group,index) => {
     const label = document.createElement('span');
     const name = document.createElement('small');
     label.append((index+1)+'. '+masterTitles[index],name);
     group.querySelector('summary').replaceChildren(label);
     group.classList.add('billing-master-group');
     group.lang = 'de';
     detailsPanel.append(group);
     return name;
    });
    const detailsNavigation=detailsPanel.querySelector('[data-next]').parentElement;
    detailsNavigation.classList.add('billing-master-navigation');
    detailsPanel.append(detailsNavigation);
    const detailsHeading=detailsPanel.querySelector('.step-heading');
    const wideStepLayout=window.matchMedia('(min-width:701px) and (orientation:portrait), (min-width:1024px) and (orientation:landscape)');
    function positionDetailsNavigation(){
     const focused=detailsNavigation.contains(root.activeElement)?root.activeElement:null;
     detailsNavigation.classList.toggle('step-heading-actions',wideStepLayout.matches);
     (wideStepLayout.matches?detailsHeading:detailsPanel).append(detailsNavigation);
     focused?.focus({preventScroll:true});
    }
    wideStepLayout.addEventListener('change',positionDetailsNavigation);
    positionDetailsNavigation();
    const masterIntro=document.createElement('p');
    masterIntro.className='wizard-intro';
    masterIntro.textContent='Vorhandene Daten übernehmen oder fehlende Angaben ergänzen.';
    detailsPanel.querySelector('.step-heading').after(masterIntro);
    function masterState() {
     const owner = byId('billingLandlord').value;
     const tenant = byId('tenantContact').value;
     const object = objectByName(byId('objectName').value);
     const unit = billingUnitRecord();
     const timeline = billingTimeline();
     return [
      [owner!=='' && contacts[Number(owner)]?.[0]==='Vermieter/in' && !contactMasterDirty('billingLandlord'), contactName(contacts[owner])],
      [!!object && validBillingPeriod() && objectFields.every(([key,id]) => String(object.fields[key]??'')===byId(id).value), byId('objectName').value],
      [(tenant!=='' && contacts[Number(tenant)]?.[0]==='Mieter/in' && !contactMasterDirty('tenantContact')) || !!timeline?.length && timeline.every(segment=>!segment.lease), contactName(contacts[tenant]) || timeline?.map(segmentLabel).join(' · ')],
      [!!unit && !!timeline?.length, byId('reviewUnit').value],
     ];
    }
    function renderMasterOverview(openMissing=false) {
     if (!contactMasterForms.size) return;
     const states = masterState();
     states.forEach(([,name], index) => {
      masterLabels[index].textContent=name||'';
     });
     if (openMissing) {
      const missing=states.findIndex(([ready])=>!ready);
      if (missing>=0) masterAccordionGroups[missing].open=true;
      else for(const group of masterAccordionGroups) group.open=false;
     }
    }
    const positionOverview=document.createElement('div');positionOverview.className='assistant-overview';const positionCount=document.createElement('p');positionCount.className='mini';positionCount.setAttribute('role','status');const positionFilter=document.createElement('div');positionFilter.className='assistant-pair';const allPositions=action('Alle Positionen',()=>setPositionFilter(false)),flaggedPositions=action('Nur auffällige',()=>setPositionFilter(true));positionFilter.append(allPositions,flaggedPositions);positionOverview.append(positionCount,positionFilter);
    const guideKey='umlagefaehigkeit-hausgeld';
    const guide=document.createElement('section');
    guide.className='hausgeld-guide';guide.lang='de';guide.hidden=true;
    const shell=tabs.parentElement;
    pageMenu.element.after(guide);
    let guideOrigin=null;
    function guideLink(label){
     const link=makeImportEl('a',label);
     const url=new URL(location.href);
     url.searchParams.set('info',guideKey);
     link.href=url.href;link.className='hausgeld-link';
     link.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button)return;
      event.preventDefault();
      guideOrigin={link,url:location.href,x:scrollX,y:scrollY};
      history.pushState({...history.state,hausgeldGuide:true},'',url);
      showGuide();
     });
     return link;
    }
    function hideGuide(restore){
     if(guide.hidden)return;
     guide.hidden=true;shell.classList.remove('reading-hausgeld');
     const settings=window.NICSettings;
     if(settings?.current){settings.applyHeader('settlement');settings.applyMeta(settings.current,'settlement');}
     if(restore&&guideOrigin){
      const origin=guideOrigin;
      requestAnimationFrame(()=>{
       if(!guide.hidden)return;
       origin.link.focus({preventScroll:true});
       window.scrollTo({left:origin.x,top:origin.y,behavior:'instant'});
      });
     }
    }
    function showGuide(){
     const settings=window.NICSettings,data=settings?.current||settings?.published;
     const content=data?.content?.hausgeld||settings?.contentPageDefaults?.hausgeld;
     if(!content)return;
     const header=makeImportEl('div',undefined,'hausgeld-title');
     const title=makeImportEl('h1',content.title);title.tabIndex=-1;
     const back=makeImportEl('a','← Zurück','hausgeld-link');
     const fallback=new URL(location.href);fallback.searchParams.delete('info');
     back.href=guideOrigin?.url||fallback.href;
     back.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      if(guideOrigin&&history.state?.hausgeldGuide){history.back();return;}
      history.replaceState(history.state,'',fallback);hideGuide(true);
     });
     header.append(title,back);
     const article=makeImportEl('article',undefined,'card');
     article.append(makeImportEl('h2',content.boxTitle),settings.contentFragment(content.description,data));
     for(const link of article.querySelectorAll('a[href]')){link.target='_blank';link.rel='noopener noreferrer';}
     guide.replaceChildren(header,article);guide.hidden=false;shell.classList.add('reading-hausgeld');
     if(settings.current){settings.applyHeader('hausgeld');settings.applyMeta(data,'hausgeld');}
     requestAnimationFrame(()=>{
      if(guide.hidden)return;
      title.focus({preventScroll:true});tabs.parentElement.scrollIntoView({block:'start',behavior:'instant'});
     });
    }
    function syncGuide(){
     if(!root.host.isConnected)return;
     if(new URLSearchParams(location.search).get('info')===guideKey)showGuide();
     else hideGuide(true);
    }
    window.addEventListener('popstate',syncGuide);
    window.addEventListener('nic-settings-updated',syncGuide);
    queueMicrotask(syncGuide);
    positionOverview.append(guideLink('Was ist umlagefähig?'));
    root.querySelector('#positionReviewStatus').after(positionOverview);
    let onlyFlagged=false;
    function positionHasData(row){return valuesOf(row).slice(2,6).some(v=>v.trim());}
    function positionFlagged(row){return !!row.querySelector('.archive-changed')||positionHasData(row)&&(!!row.querySelector('[aria-invalid="true"]')||!validAllocatedPosition(row)||!resolvedAllocationKey(row));}
    function updatePositionOverview(){const rows=reviewRows(),flags=rows.filter(positionFlagged);positionCount.textContent=rows.filter(positionHasData).length+' erfasste Positionen · '+flags.length+' zur Prüfung';allPositions.classList.toggle('settlement-highlight',!onlyFlagged);flaggedPositions.classList.toggle('settlement-highlight',onlyFlagged);allPositions.setAttribute('aria-pressed',String(!onlyFlagged));flaggedPositions.setAttribute('aria-pressed',String(onlyFlagged));for(const row of rows)row.classList.toggle('assistant-filtered',onlyFlagged&&!positionFlagged(row));}
    function setPositionFilter(value){onlyFlagged=value;const body=byId('positionTemplateBody');if(value){for(const section of standardSections){const expanded=reviewRows().some(row=>row.dataset.category===section.id&&positionFlagged(row));body.classList.toggle('collapsed-'+section.id,!expanded);body.querySelector('[data-toggle-position-section="'+section.id+'"]')?.setAttribute('aria-expanded',String(expanded));}}else{setPositionSectionExpanded(standardSections[0].id,true);}updatePositionOverview();}
    detailsPanel.addEventListener('input',()=>queueMicrotask(()=>renderMasterOverview()));detailsPanel.addEventListener('change',()=>queueMicrotask(()=>renderMasterOverview()));
    root.querySelector('#unitReviewTable').addEventListener('input',()=>queueMicrotask(updatePositionOverview));root.querySelector('#unitReviewTable').addEventListener('click',()=>queueMicrotask(updatePositionOverview));
    const completionMarks = wizardSteps.map(button => {
     const mark = document.createElement('i');
     mark.className = 'wizard-completion-mark';
     mark.setAttribute('aria-label', 'Erledigt');
     mark.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l5 5L19 6"/></svg>';
     mark.hidden = true;
     button.querySelector('.wizard-step-number').append(mark);
     return mark;
    });
    function renderWizardCompletion() {
     updateAssistantProgress();
     wizardSteps.forEach((button, index) => {
      const complete = completedSteps.has(index);
      button.classList.toggle('completed', complete);
      completionMarks[index].hidden = !complete;
      button.querySelector('.wizard-step-digit').hidden=complete;
      const label=button.getAttribute('aria-label').replace(/ · Erledigt$/,'');
      button.setAttribute('aria-label',label+(complete?' · Erledigt':''));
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
     // Re-selecting the distribution step also rebuilds its editors. Save first.
     if(activeWizardStep===3 && !savePaymentEditors())return;
     if (activeWizardStep === 2 && index >= 3 && !saveReviewedPositions()) return;
     activeWizardStep=Math.max(0,Math.min(3,index));
     previewOverlay.classList.remove('open');
     wizardSteps.forEach((button,i)=>{
      const skipped=false;
      button.disabled=skipped;
      button.classList.toggle('skipped',skipped);
      button.classList.toggle('active',i===activeWizardStep);
      button.setAttribute('aria-selected',i===activeWizardStep?'true':'false');
     });
     wizardPanels.forEach((panel,i)=>panel.classList.toggle('active',i===activeWizardStep));
     updateAssistantProgress();
     if(activeWizardStep===1){renderBillingContacts();renderMasterOverview(true);focusArchiveReview();}
     if(activeWizardStep===2){
      balancePanel.open=false;
      if(entryMode==='manual'&&!manualTemplatePrepared&&!reviewRows().length){
       prepareManualTemplate();
       const status=root.getElementById('billingMasterStatus');
       if(!saveDraft(status,'')){setWizardStep(1);return;}
      }
      if(!syncUnitPropertyTax(false))return;
      syncHeatingPositions();
      refreshPositionAllocations();updatePositionOverview();focusArchiveReview();
     }
     if(activeWizardStep===3){refreshPositionAllocations();renderTimeDistribution();}
     if (moveFocus) {
      const heading=wizardPanels[activeWizardStep].querySelector('.step-heading h3');
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'center'});
     }
    }
    function setEntryMode(mode, moveFocus = true){
     if(!permitSettlement(mode==='manual'?'manual':'import'))return;
     clearArchiveReviews();
     entryMode=mode;highlightIntake(mode);
     const detailsHint=root.getElementById('detailsModeHint');
     const positionHint=root.getElementById('positionModeHint');
     if(mode==='manual'){
      if(detailsHint)detailsHint.textContent='Gib Objekt, Abrechnungsjahr und Wohnung ein. Gehe anschließend zu den Kostenpositionen.';
      if(positionHint){positionHint.textContent='';positionHint.hidden=true;}
      completeWizardStep(0);
      setWizardStep(1,moveFocus);
     }else{
      if(detailsHint)detailsHint.textContent='Erkannte Stammdaten sind Vorschläge. Bitte ordne vorhandene Objekte und Wohnungen zu oder bestätige ausdrücklich eine Neuanlage.';
      if(positionHint){positionHint.hidden=false;positionHint.textContent='Erkannte Positionen und Beträge werden in die gleiche Vorlage übernommen. Nicht erkannte Zeilen kannst du ergänzen.';}
      setWizardStep(0);
     }
    }
    root.getElementById('wegUploadButton')?.addEventListener('click',()=>{if(!permitSettlement('import'))return;setEntryMode('upload');root.getElementById('wegUploadInput')?.click()});
    const startManual = (moveFocus = true) => {
     if(!permitSettlement('manual'))return;
     // Both entry points must activate the billing page, not just its hidden wizard.
     root.querySelector('[data-page="abrechnung"]').click();
     if(!byId('abrechnung').classList.contains('active'))return;
     setEntryMode('manual', moveFocus);
    };
    root.getElementById('startManual')?.addEventListener('click', () => { if (permitSettlement('manual')&&beginBillingIntake()) startManual(); });
    root.getElementById('startManual')?.addEventListener('nic-resume-manual',()=>startManual());
    // The OCR handler alone controls the selected-file lifecycle and wizard navigation.
    function showBillingMasterError(){
     if(activeWizardStep!==1)setWizardStep(1);
     const status=root.getElementById('billingMasterStatus');
     status.classList.add('billing-master-error');
     renderMasterOverview(true);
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
     if(destination>=2&&ocrMasterNeedsAssignment()&&!ocrMasterApproved()){if(activeWizardStep!==1)setWizardStep(1,true);byId('billingMasterStatus').textContent='Bitte bestätige zuerst die Zuordnung von Objekt und Wohnung.';showOcrMasterAssignment();return false;}
     const owner=objectByName(byId('objectName').value)?.fields.objectLandlord;
     if(byId('billingLandlord').value===''&&owner!==undefined&&owner!==''&&contacts[Number(owner)]?.[0]==='Vermieter/in'){byId('billingLandlord').value=String(owner);byId('billingObjectLandlord').value=String(owner);renderBillingContacts();}
     const needsMasterData = !billingUnitRecord() || !byId('billingLandlord').value;
     if(destination>=2 && (contactMasterDirty('billingLandlord')||contactMasterDirty('tenantContact'))){
      const id=contactMasterDirty('billingLandlord')?'billingLandlord':'tenantContact';
      if(activeWizardStep!==1)setWizardStep(1);
      return billingMasterError(contactMasterForms.get(id).inputs.get(2).id,'Bitte die Kontaktangaben übernehmen.');
     }
     const pendingTenancy=activeWizardStep===1 && !billingTimeline()?.some(segment=>segment.lease) &&
      byId('tenantContact').value!=='' && Boolean(masterDateDisplay.get('tenantFrom').value || masterDateDisplay.get('tenantTo').value);
     if(destination>=2 && (needsMasterData||pendingTenancy) && !saveBillingMasterData(pendingTenancy)){
      if(!pendingTenancy)showBillingMasterError();
      return false;
     }
     if (destination >= 2 && !validBillingPeriod()) {
      byId('billingMasterStatus').textContent = 'Bitte gib einen gültigen Abrechnungszeitraum ein.';
      showBillingMasterError();
      focusMasterDate('wizardFrom');
      return false;
     }
     if (destination >= 3 && !hasPositions) {
      setWizardStep(2, true);
      return showPositionProblem('Bitte erfasse mindestens eine Kostenposition. Auch ein ausdrücklich eingetragener Nullbetrag ist zulässig.');
     }
     if (destination >= 2 && activeWizardStep === 1 && !needsMasterData) {
      refreshPositionAllocations();
      if (!saveDraft(byId('billingMasterStatus'), '')) {
       showBillingMasterError();
       return false;
      }
     }
     if(destination>=2&&!billingTimeline()?.length){if(activeWizardStep!==1)setWizardStep(1,true);byId('billingMasterStatus').textContent='Bitte ein Mietverhältnis zuordnen oder vollständigen Leerstand ausdrücklich bestätigen.';showBillingMasterError();detailsGroups[1].open=true;return false;}
     if (destination >= 2) {completeWizardStep(0);completeWizardStep(1);}
     return true;
    }
    wizardSteps.forEach(button => button.addEventListener('click', () => {
     const next = Number(button.dataset.step);
     if (next > activeWizardStep && next < 4 && !checkWizardInputs(next)) return;
     setWizardStep(next);
    }));
    root.querySelectorAll('[data-next]').forEach(button => button.addEventListener('click', () => {
     const next = activeWizardStep + 1;
     if (checkWizardInputs(next)) setWizardStep(next, true);
    }));
    root.querySelectorAll('[data-prev]').forEach(button=>button.addEventListener('click',()=>{
     setWizardStep(activeWizardStep-1,true);
    }));
    const standardSections=[
     {id:'umlagefaehig',title:'Umlagefähige Kosten',positions:['Heizung – Grundkosten','Heizung – Verbrauchskosten','Warmwasser – Grundkosten','Warmwasser – Verbrauchskosten','Grundsteuer','Hausmeister','Gartenpflege','Winterdienst','Gebäudereinigung','Glasreinigung','Gebäudeversicherung','Haftpflichtversicherung','Beleuchtung','Breitbandkabelgebühren','Entwässerung','Straßenreinigung','Müllgebühren','Rauchmelderservice','Wartung Rauchabzug','Ungezieferbekämpfung','Heiz- und Wasserkosten','Kaltwasser','Wasser – Grundkosten','Abwasser / Schmutzwasser','Niederschlagswasser','Aufzugskosten','Aufzugswartung','Schornsteinfeger','Heizungswartung','Heizungsbetriebsstrom','Heizkostenabrechnungsservice','Wasserzähler / Zählermiete','Wartung Feuerlöscher','Dachrinnenreinigung','Wartung Lüftungsanlage','Wartung Hebeanlage','Gemeinschaftswaschanlage','Sonstige Betriebskosten','CO₂-Gutschrift (Vermieteranteil)','Fernwärme','Brennstoffkosten','Wärmepumpenstrom','Wartung Wasseraufbereitung','Wartung Gemeinschaftsantenne','Glasfaserbereitstellungsentgelt']},
     {id:'nicht_umlagefaehig',title:'Nicht umlagefähige Kosten',positions:['Laufende Erhaltung','Erhaltung allgemein','Erhaltung aus Rücklage','Rücklagenentnahme','Verwaltervergütung','Beiratsaufwandsentschädigung','Kontoführungsgebühren','Mahngebühren','Raumkosten Eigentümerversammlung','Gerichts- und Anwaltskosten','Honorare Sachverständige','Instandsetzung / Reparaturen','Modernisierung','Sonderumlage','Verwaltungskosten','Bankzinsen / Finanzierungskosten','Rechtsberatung','Versicherungsschäden – Selbstbeteiligung','Anschaffungs- und Erneuerungskosten','Nicht umlagefähiger Hausmeisteranteil','CO₂-Kosten (Vermieteranteil)']},
     {id:'ruecklage',title:'Zuführung zu Rücklagen',positions:["Zuführung zur Erhaltungsrücklage","Zuführung zur Erhaltungsrücklage – Gebäude","Zuführung zur Erhaltungsrücklage – Tiefgarage","Zuführung zur Erhaltungsrücklage – Stellplätze","Zuführung zur Erhaltungsrücklage – Aufzug","Zuführung zur Erhaltungsrücklage – Heizung","Zuführung zur Erhaltungsrücklage – Dach","Zuführung zur Erhaltungsrücklage – Fassade","Zuführung zur Modernisierungsrücklage","Zuführung zur Liquiditätsrücklage","Zuführung zur Sonderrücklage","Außerordentliche Rücklagenzuführung"]},
     {id:'einnahmen',title:'Einnahmen / Gutschriften',positions:['Waschgeld','Zinsen','Zinsen Festgeld','Erstattungen','Sonstige Einnahmen','Versicherungserstattungen','Mieteinnahmen Gemeinschaftseigentum','Energieeinspeisevergütung']}
    ];
    // User-defined defaults are shared by all objects in this browser.
    const customPositionStorageKey = 'nic-settlement-custom-positions-v1';
    let customPositions = [];
    try {
     const records = JSON.parse(settlementStorage.getItem(customPositionStorageKey) || '[]');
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
     const removeButton=canRemove?'<button class="remove-position" type="button" aria-label="Position löschen" title="Position löschen">'+deleteIcon+'</button>':'';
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
      if(!saveDraft(status,'')){settlementNotice(status.textContent);return;}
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
      cell.dataset.label = cell.classList.contains('position-action-cell') ? '' : control?.getAttribute('aria-label') || control?.querySelector('.review-position')?.getAttribute('aria-label') || '';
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
     // A move changes only DOM order; the existing draft serializer retains every row field.
     installPositionMove(tr,positionControls);
     return tr;
    }
    function installPositionMove(row,controls){
     const handle=document.createElement('button');
     handle.type='button';handle.className='position-move-handle';
     handle.textContent='⠿';handle.title='Position verschieben (oder Pfeiltasten)';
     handle.setAttribute('aria-label','Position verschieben: Pfeil nach oben oder unten');
     controls.prepend(handle);
     const peers=()=>reviewRows().filter(item=>item.dataset.category===row.dataset.category&&item.getClientRects().length);
     function move(target,after){
      if(!target||target===row||target.dataset.category!==row.dataset.category||!permitSettlement('billing'))return;
      if(after?target.nextElementSibling===row:row.nextElementSibling===target)return;
      const previousNext=row.nextElementSibling;
      if(after)target.after(row);else target.before(row);
      const status=byId('positionReviewStatus');
      if(!saveDraft(status,'')){row.parentNode.insertBefore(row,previousNext);settlementNotice(status.textContent);return;}
      handle.focus({preventScroll:true});
     }
     handle.addEventListener('keydown',event=>{
      if(!['ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      const rows=peers(),index=rows.indexOf(row),down=event.key==='ArrowDown';
      move(rows[index+(down?1:-1)],down);
     });
     let active=null,target=null,after=false,frame=0,lastY=0,lastX=0;
     function clearTarget(){if(target)target.classList.remove('position-drop-before','position-drop-after');target=null;}
     function locate(){
      clearTarget();
      const rows=peers();
      if(!rows.length)return;
      const bounds=rows.map(item=>({item,rect:item.getBoundingClientRect()}));
      const first=bounds[0].rect,last=bounds[bounds.length-1].rect;
      if(lastX<first.left-25||lastX>first.right+25||lastY<first.top-20||lastY>last.bottom+20)return;
      const nearest=bounds.reduce((a,b)=>Math.abs(lastY-(a.rect.top+a.rect.bottom)/2)<=Math.abs(lastY-(b.rect.top+b.rect.bottom)/2)?a:b);
      if(nearest.item===row)return;
      target=nearest.item;after=lastY>(nearest.rect.top+nearest.rect.bottom)/2;
      target.classList.add(after?'position-drop-after':'position-drop-before');
     }
     function scrollTick(){
      frame=0;if(!active||!active.moved)return;
      const edge=65, height=window.innerHeight;
      const delta=lastY<edge?-Math.ceil((edge-lastY)/5):lastY>height-edge?Math.ceil((lastY-height+edge)/5):0;
      if(delta){window.scrollBy(0,Math.max(-24,Math.min(24,delta)));locate();}
      frame=requestAnimationFrame(scrollTick);
     }
     function finish(event,commit){
      if(!active||event.pointerId!==active.id)return;
      const destination=target,insertAfter=after,moved=active.moved;
      active=null;cancelAnimationFrame(frame);frame=0;clearTarget();row.classList.remove('position-moving');
      if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);
      if(commit&&moved)move(destination,insertAfter);
     }
     handle.addEventListener('pointerdown',event=>{
      if(active||!event.isPrimary||event.button!==0||!permitSettlement('billing'))return;
      event.preventDefault();handle.focus({preventScroll:true});
      active={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
      handle.setPointerCapture(event.pointerId);
     });
     handle.addEventListener('pointermove',event=>{
      if(!active||event.pointerId!==active.id)return;
      lastX=event.clientX;lastY=event.clientY;
      if(!active.moved&&Math.hypot(lastX-active.x,lastY-active.y)<5)return;
      if(!active.moved){active.moved=true;row.classList.add('position-moving');frame=requestAnimationFrame(scrollTick);}
      locate();
     });
     handle.addEventListener('pointerup',event=>finish(event,true));
     handle.addEventListener('pointercancel',event=>finish(event,false));
     handle.addEventListener('lostpointercapture',event=>finish(event,false));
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
    function reviewRows(){return [...root.querySelectorAll('#unitReviewTable tbody tr.review-position-row')]}
    function recalculateReviewRow(row){
     if(isDirectImported(row)){delete row.querySelector('.review-result').dataset.calculated;return;}
     const amount=parseGermanNumber(row.querySelector('.review-money')?.value);
     const base=parseGermanNumber(row.querySelector('.review-base')?.value);
     const share=parseGermanNumber(row.querySelector('.review-share')?.value);
     const result=row.querySelector('.review-result');
     const fields=['money','base','share'].map(name=>row.querySelector('.review-'+name));
     if(base>0&&share>=0&&share<=base&&fields.every(field=>validReviewNumber(field.value))){
      result.value=germanMoney(amount*share/base).replace(' €','');
      result.dataset.calculated='true';
     }else if(result.dataset.calculated){result.value='';delete result.dataset.calculated}
    }
    function showPositionProblem(message,row=null,input=null){
     if(onlyFlagged)setPositionFilter(false);
     const status=byId('positionReviewStatus');
     status.textContent=message;
     status.classList.add('position-review-error');
     if(activeWizardStep!==2)setWizardStep(2,true);
     if(row)setPositionSectionExpanded(row.dataset.category,true);
     status.focus({preventScroll:true});
     status.scrollIntoView({block:'center'});
     if(input){input.focus({preventScroll:true});input.scrollIntoView({block:'center',inline:'nearest'});}
     return false;
    }
    function syncUnitPropertyTax(reviewed){
     const savePositions=()=>saveDraft(byId('positionReviewStatus'),'');
     const unit=billingUnitRecord();
     if(!unit||taxDraftUnit==='archive'||ocrImportAudit?.economicPlans?.length)return !reviewed||savePositions();
     if(ocrMasterNeedsAssignment()&&!ocrMasterApproved())return !reviewed||savePositions();
     const rows=reviewRows().filter(row=>/^grundsteuerb?$/.test(normalizedLabel(valuesOf(row)[0])));
     if(rows.length>1)return !reviewed||savePositions();
     let row=rows[0];
     if(row&&row.dataset.category!=='umlagefaehig')return !reviewed||savePositions();
     const previousUnit=taxDraftUnit;
     const previousUnits=savedUnits;
     const amount=formatAnnualPropertyTax(unit.annualPropertyTax);
     const source=row?.dataset.taxSource;
     const original=row&&valuesOf(row);
     const untouched=source&&original[2]===source&&original[5]===source;
     const blank=row&&!original[2]&&!original[5]&&!row.dataset.ocrValues;
     if(!reviewed){
      if(!row&&previousUnit===unit.id)return true;
      if(row&&previousUnit&&previousUnit!==unit.id&&!blank&&!untouched){
       flagReviewField(row.querySelector('.review-result'));
       byId('positionReviewStatus').textContent='Grundsteuer nach dem Wechsel der Einheit prüfen.';
       return true;
      }
      if(amount&&(!row||blank||untouched)){
       row??=insertPosition('umlagefaehig','Grundsteuer');
       row.querySelector('.review-key').value='Direktzuordnung';
       row.querySelector('.review-money').value=amount;
       row.dataset.taxSource=amount;
       applyPositionAllocation(row,true);
      }else if(untouched&&!amount){
       row.querySelector('.review-money').value='';
       row.querySelector('.review-result').value='';
       delete row.dataset.taxSource;
      }
      if(row)root.querySelector('[data-subtotal="umlagefaehig"]').before(row);
     }
     if(row&&(reviewed||!previousUnit)){
      const result=valuesOf(row)[5].trim();
      const value=formatAnnualPropertyTax(result);
      const imported=!!row.dataset.ocrValues&&row.querySelector('.review-result').getAttribute('aria-invalid')!=='true';
      const sameUnit=!previousUnit||previousUnit===unit.id;
      if(value&&sameUnit&&(reviewed||imported)&&!untouched&&value!==amount){
       savedUnits=savedUnits.map(item=>item.id===unit.id?{...item,annualPropertyTax:value}:item);
       if(editingUnitId===unit.id&&unitPropertyTax.value===(amount||''))unitPropertyTax.value=value;
      }
     }
     taxDraftUnit=unit.id;
     if(savePositions())return true;
     if(editingUnitId===unit.id)unitPropertyTax.value=amount||'';
     savedUnits=previousUnits;
     taxDraftUnit=previousUnit;
     return false;
    }
    function saveReviewedPositions() {
     if(!syncHeatingPositions())return false;
     refreshPositionAllocations();
     const status = byId('positionReviewStatus');
     status.classList.remove('position-review-error');
     for (const row of reviewRows()) {
      const [name, , total, , , result] = valuesOf(row);
      if (!total.trim() && !result.trim()) continue;
      const label=name.trim()||'Position ohne Bezeichnung';
      const billable = row.dataset.category === 'umlagefaehig';
      const totalValid=validReviewNumber(total),resultValid=validReviewNumber(result);
      if(!name.trim())return showPositionProblem(label+' · Bitte eine Bezeichnung eingeben oder die Position löschen.',row,row.querySelector('.review-position'));
      if(total.trim()&&!totalValid)return showPositionProblem(label+' · Der Gesamtbetrag ist keine gültige Zahl. Bitte korrigieren.',row,row.querySelector('.review-money'));
      if(result.trim()&&!resultValid)return showPositionProblem(label+' · Ihr Betrag ist keine gültige Zahl. Bitte korrigieren.',row,row.querySelector('.review-result'));
      if(billable&&!resultValid){
       if(totalValid&&parseGermanNumber(total)===0){row.querySelector('.review-result').value='0,00';}
       else return showPositionProblem(label+' · Ihr Betrag fehlt. Bitte Betrag eingeben oder die Position löschen.',row,row.querySelector('.review-result'));
      }
      // OCR uncertainty, scoped allocation keys and signed amounts are advisory.
      // Keep the original flags and entered values; navigation is not a review acknowledgement.
     }
     if (!syncUnitPropertyTax(true)) {
      return showPositionProblem(status.textContent||'Die Kostenpositionen konnten nicht gespeichert werden.');
     }
     completeWizardStep(2);
     return true;
    }
    function updateSubtotals(){
     const allRows=reviewRows();
     standardSections.forEach(section=>{
      const rows=allRows.filter(row=>row.dataset.category===section.id);
      const total=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-money')?.value),0);
      const share=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-result')?.value),0);
      const subtotal=root.querySelector('[data-subtotal="'+section.id+'"]');
      const totalText=sumDisplay(rows,'.review-money',total),shareText=sumDisplay(rows,'.review-result',share);
      if(subtotal){subtotal.querySelector('.subtotal-total').textContent=totalText;subtotal.querySelector('.subtotal-share').textContent=shareText}
      const toggle=root.querySelector('[data-toggle-position-section="'+section.id+'"]');
      if(toggle){toggle.querySelector('.section-summary-total').textContent=totalText;toggle.querySelector('.section-summary-share').textContent=shareText}
     });
     const rows=allRows;
     schedulePositionLayout();
     const grandTotal=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-money')?.value),0);
     const grandShare=rows.reduce((sum,row)=>sum+parseGermanNumber(row.querySelector('.review-result')?.value),0);
     const grandRow=root.querySelector('.grand-total-row');
     if(grandRow){grandRow.querySelector('.grand-total').textContent=sumDisplay(rows,'.review-money',grandTotal);grandRow.querySelector('.grand-share').textContent=sumDisplay(rows,'.review-result',grandShare)}
     refreshActualCostOverview();
    }
    function syncBillingPeriodFields(){
     const year=byId('wizardYear').value.trim();
     const validYear=/^[1-9]\d{3}$/.test(year);
     for(const [id,suffix] of [['wizardFrom','-01-01'],['wizardTo','-12-31']]){
      const field=byId(id);
      if(field&&!field.dataset.userEdited)field.value=validYear?year+suffix:'';
     }
    }
    root.getElementById('wizardYear')?.addEventListener('input',syncBillingPeriodFields);
    root.getElementById('wizardYear')?.addEventListener('change',syncBillingPeriodFields);
    for(const id of ['wizardFrom','wizardTo','wizardYear'])for(const event of ['input','change'])root.getElementById(id)?.addEventListener(event,refreshActualCostOverview);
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
     if(removeButton){if(!window.confirm('Diese Kostenposition wirklich löschen?'))return;const row=removeButton.closest('.review-position-row');if(!row)return;const next=row.nextElementSibling,parent=row.parentNode;row.remove();updateSubtotals();const status=byId('positionReviewStatus');if(!saveDraft(status,'')){parent.insertBefore(row,next);updateSubtotals();showPositionProblem(status.textContent||'Löschen konnte nicht gespeichert werden.');return;}invalidateWizardSteps(2);status.classList.remove('position-review-error');status.textContent='';return}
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
      title.textContent = 'Betriebskostenabrechnung ' + byId('wizardYear').value;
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
    // WebKit exposes no associated labels while this shadow root is detached.
    const fieldLabel = id => root.querySelector('label[for="'+CSS.escape(id)+'"]');
    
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
    // Shared semantic catalog, separate from financial values and legal allocation decisions.
    const ocrCatalogs={
     documents:{individual:['Abr. Hausgeldvorschüsse','Abrechnung Hausgeldvorschüsse','Hausgeldabrechnung','HG-Abrechnung','Wohngeldeinzelabrechnung','Einzelabrechnung','Einzeljahresabrechnung','Jahreseinzelabrechnung','Wohnungsabrechnung','WEG Einzelabrechnung','Hausgeld Einzelabrechnung'],operating:['Betriebskostenabrechnung','Nebenkostenabrechnung','Betriebskostenaufstellung'],generic:['Jahresabrechnung','WEG Abrechnung','Hausgeldabrechnung'],excluded:['Gesamtabrechnung','Gesamtjahresabrechnung','Gesamtkostenabrechnung','Wirtschaftsplan','Einzelwirtschaftsplan','Gesamtwirtschaftsplan','Vermögensbericht','Vermögensübersicht','Vermögensaufstellung','Rücklagenentwicklung','Entwicklung der Erhaltungsrücklage','Entwicklung der Instandhaltungsrücklage','Kontenblatt','Kontoauszug','Heizkostenabrechnung','Finanzkonten','Umbuchungen','Geldbewegungen']},
     sections:{nicht_umlagefaehig:['Nicht umlagefähige Kosten','Nicht umlagefähige Betriebskosten','Eigentümerkosten','Nicht umlegbare Kosten','Nicht umlagefähige Bewirtschaftungskosten','Nicht auf Mieter umlegbare Kosten'],umlagefaehig:['Umlagefähige Kosten','Umlagefähige Betriebskosten','Auf Mieter umlegbare Kosten','Üblicherweise umlagefähige Kosten','Umlegbare Betriebskosten'],ruecklage:['Zuführung zu Rücklagen','Zuführung zur Erhaltungsrücklage','Zuführung zur Instandhaltungsrücklage','Rücklagenzuführung','Erhaltungsrücklage','Instandhaltungsrücklage'],einnahmen:['Einnahmen und Gutschriften','Einnahmen / Gutschriften','Einnahmen','Gutschriften','Erträge','Rückvergütungen','Erstattungen']},
     columns:{account:['Konto','Kontonummer','Sachkonto','Kostenkonto','Kto'],name:['Abrechnungsposition','Bezeichnung','Kostenbezeichnung','Kostenart','Kostenposition','Buchungstext','Position','Kostenarten'],key:['Verteilerschlüssel','Umlageschlüssel','Umlageschlüsser','Verteilungsschlüssel','Verteilungsmaßstab','Umlagemaßstab','Verteiler'],total:['Verteilungsrelevante Beträge','Verteilungs','Gesamtbetrag','Gesamtkosten','Kosten gesamt','Gesamtaufwand','Betrag gesamt'],base:['Basis','Gesamtverteiler','Gesamtbezugsgröße','Gesamtmaßstab','Gesamtanteil','Umlagebasis','Gesamt'],part:['Anteil','Ihr Anteil','Ihr Verteiler','Ihre Bezugsgröße','Einzelanteil','Anteil Einheit'],share:['Ihr Betrag','Wohnungsbetrag','Ihre Kosten','Anteilige Kosten','Wohnungsanteil','Ihr Kostenanteil','Einzelbetrag','Betrag Wohnung']},
     positions:standardSections,
     keys:{'Wohnfläche':['Wohnfläche','m² Wohnfläche','Wohnfl','Wohnfläche ges','Wohnfläche gesamt'],'MEA':['MEA','Miteigentumsanteile','Miteigentumsanteil','ME Anteile','Tausendstel'],'Wohneinheit':['Wohneinheiten','Wohneinheit','WE','Einheiten','Anzahl Wohnungen'],'Verbrauch':['Verbrauch','Verbrauchseinheiten','Messwerte'],'Personenanzahl':['Personen','Personenanzahl','Bewohneranzahl'],'Personentage':['Personentage','Personentage gesamt','Bewohnertage'],'Direktzuordnung':['Direktzuordnung','Einzelzuordnung','Direkt zugeordnet'],'Objektfläche':['Objektfläche','Gesamtfläche','Nutzfläche'],'Stellplätze':['Stellplätze','Stellplatz','Garagen'],external:['Abrechnung Kalo','Abrechnung ista','Abrechnung Techem','Abrechnung Brunata','Externe Heizkostenabrechnung','Externe Abrechnung']},
     sums:{nicht_umlagefaehig:['Kosten nicht umlagefähig','Summe nicht umlagefähige Kosten','Nicht umlagefähige Kosten gesamt','Summe Eigentümerkosten'],umlagefaehig:['Kosten umlagefähig','Summe umlagefähige Kosten','Umlagefähige Kosten gesamt','Summe Betriebskosten'],ruecklage:['Beiträge zur Rücklage','Summe Erhaltungsrücklage','Summe Zuführung','Rücklagenzuführung gesamt'],einnahmen:['Summe Einnahmen','Summe Gutschriften','Einnahmen gesamt'],all:['Abrechnungssumme','Endsumme','Gesamtsumme','Gesamtbetrag der Abrechnung','Gesamtkosten'],intermediate:['Zwischensumme','Teilsumme','Summe Kosten','Zwischensumme Kosten'],carry:['Übertrag','Vortrag','Seitenübertrag'],footer:['Vorauszahlungen','Hausgeld Soll','Geleistete Zahlungen','Abrechnungsergebnis','Abrechnungsspitze','Saldo','Guthaben','Nachzahlung','Nachrichtlich','Ihr Hausgeldsaldo','Abrechnungssaldo','Verrechnet mit']}
    };
    function ocrNorm(value){return normalizedLabel(String(value??'').replace(/^\s*(?:[A-Z]\s*[.)]|\d+\s*[.)])\s*/i,'').replace(/ß/g,'ss'));}
    function ocrCatalogMatch(group,value,prefix=false){
     const n=ocrNorm(value);if(!n)return '';
     const matches=[];
     for(const [role,aliases] of Object.entries(ocrCatalogs[group]||{}))for(const alias of aliases){const a=ocrNorm(alias);if(n===a||prefix&&a.length>=7&&n.startsWith(a))matches.push({role,length:a.length});}
     matches.sort((a,b)=>b.length-a.length);
     return matches.length&&(!matches[1]||matches[0].length!==matches[1].length||matches[0].role===matches[1].role)?matches[0].role:'';
    }
    function scopedOcrKey(value) {
     const key=ocrNorm(value).replace(/^m2/,'').replace(/^wohnfache/,'wohnflache');
     if(/^wohnfl(?:ache)?(?:haus|hs|gebaude)\d/.test(key))return 'Wohnfläche';
     if(/^mea(?:tiefgarage|tg)(?:\d|$)/.test(key))return 'MEA';
     if(/^stellplatze(?:tiefgarage|tg)(?:\d|$)/.test(key))return 'Stellplätze';
     return '';
    }
    // Only interpret provider names in an allocation-key cell, never in arbitrary document prose.
    function externalMeteringKey(value){
     const n=ocrNorm(value);
     const provider='(?:brunata(?:metrona)?|metrona|ista|kalo|techem|minol|innotec|beyer(?:messdienst)?|messtechnik)';
     const kind='(?:extern(?:e|er|en))?(?:(?:heizkosten|verbrauchs|warmwasser|wasser)?abrechnung|messdienstleister)';
     const prefix='(?:laut|gemass?|lt|it|t)?';
     const descriptor='(?:'+kind+'|abrg|abr)';
     return new RegExp('^'+prefix+'(?:'+descriptor+'?'+provider+'(?:'+descriptor+'|messdienst)?|extern(?:e(?:heizkosten|verbrauchs|warmwasser|wasser)?abrechnung|ermessdienstleister))$').test(n);
    }
    function possibleExternalMeteringKey(value){
     return !externalMeteringKey(value)&&/^\s*(?:(?:lt\.?|laut|gemäß|gemaess)\s+|(?:externe\s+)?(?:Heizkosten|Verbrauchs)?abrechnung\s+|externer\s+Messdienstleister\s+)/iu.test(value);
    }
    function ocrKeyRole(value){if(externalMeteringKey(value))return 'external';const scoped=scopedOcrKey(value);if(scoped)return scoped;const n=ocrNorm(String(value??'').replace(/m[²2?]/gi,'m2')).replace(/^wohnfache/,'wohnflache');if(/^(?:m2)?wohnfl(?:ache)?(?:ges(?:amt)?|(?:hs|haus)[a-z0-9]+|\d+)?$/.test(n))return 'Wohnfläche';if(n==='meatiefgarage')return 'MEA';if(/^einheit(?:en)?$/.test(n))return 'Wohneinheit';if(n==='kostensondereigentum')return 'Direktzuordnung';if(/^(?:lt|it|t)?abrg(?:ista|kalo|techem|brunata)$/.test(n))return 'external';return ocrCatalogMatch('keys',value);}
    function ocrKnownPosition(value){const n=ocrNorm(cleanWegPositionName(value));return standardSections.some(section=>section.positions.some(p=>ocrNorm(p)===n)||Object.keys(wegAliases[section.id]||{}).some(p=>ocrNorm(p)===n));}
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
     name=tokens.join(' ').replace(/^[^\p{L}\p{N}]+/u,'').replace(/\s*[?©®™_@•●▪◦*|.,]+$/u,'').trim();
     // Strip short detached OCR account fragments only when the remainder is a known label in this block.
     const noisy=name.match(/^(?:(?:[\p{L}]{1,2}|[\dOolI]{1,6}|[_|]+)\s+)+(.+)$/u);
     if(noisy&&category){
      const candidate=cleanWegPositionName(noisy[1]).replace(/^[^\p{L}]+/u,'').trim();
      const known=standardSections.find(section=>section.id===category)?.positions||[];
      if(known.some(label=>normalizedLabel(label)===normalizedLabel(candidate))||Object.hasOwn(wegAliases[category]||{},normalizedLabel(candidate)))name=candidate;
     }
     if(!/^\p{L}{4}/u.test(name)||!/[\p{L}\p{N})]$/u.test(name))return '';
     if(!/^[\p{L}\p{N}\p{M} .,/&()+–—-]+$/u.test(name))return '';
     if(/^laufende Erhaltung Haus [A-Z]$/i.test(name))return name;
     const known=standardSections.filter(section=>!category||section.id===category).flatMap(section=>section.positions);
     const exact=known.find(label=>normalizedLabel(label)===normalizedLabel(name));
     if(exact)return exact;
     // Reject remaining mixed letter/digit fragments; known catalogue names are already accepted.
     if(/(?:^|\s)(?:\p{L}\d+|\d+\p{L}|\p{L})(?=\s|$)/u.test(name))return '';
     if(!/\p{L}{3}\)?$/u.test(name)&&!/(?:\b(?:Haus|Hs\.)\s+\d+(?:\s*[-–]\s*\d+)?|\(TG\)|\d+\s*[-–]\s*\d+\s*\/\s*\d+\s*[-–]\s*\d+)$/iu.test(name))return '';
     return name;
    }
    const wegAliases={
     umlagefaehig:{hausmeisterdienst:'Hausmeister',hausmeisterkosten:'Hausmeister',hauswart:'Hausmeister',hauswartkosten:'Hausmeister',hauswartservice:'Hausmeister',treppenhausreinigung:'Gebäudereinigung',flurreinigung:'Gebäudereinigung',gemeinschaftsflachenreinigung:'Gebäudereinigung',allgemeinstrom:'Beleuchtung',hausstrom:'Beleuchtung',abfallentsorgung:'Müllgebühren',mullbeseitigung:'Müllgebühren',abwasser:'Entwässerung',schmutzwasser:'Entwässerung',grunflachenpflege:'Gartenpflege',wohngebaudeversicherung:'Gebäudeversicherung',gartenpflegekosten:'Gartenpflege',winterdienstkosten:'Winterdienst',strassenreinigungskosten:'Straßenreinigung',muellabfuhr:'Müllgebühren',mullabfuhr:'Müllgebühren',muellgebuehren:'Müllgebühren',gebaudeversicherung:'Gebäudeversicherung',gebaeudeversicherung:'Gebäudeversicherung',gebaeudereinigung:'Gebäudereinigung'},
     ruecklage:{rucklagezufuhrung:'Zuführung zur Erhaltungsrücklage',rucklagenzufuhrung:'Zuführung zur Erhaltungsrücklage',rucklagenzufuehrung:'Zuführung zur Erhaltungsrücklage',ihrzufuhrung:'Zuführung zur Erhaltungsrücklage',erlzufuhrung:'Zuführung zur Erhaltungsrücklage',rucklagenbildung:'Zuführung zur Erhaltungsrücklage',ansparbetragrucklage:'Zuführung zur Erhaltungsrücklage',zufuhrungzurinstandhaltungsrucklage:'Zuführung zur Erhaltungsrücklage',instandhaltungsrucklagenzufuhrung:'Zuführung zur Erhaltungsrücklage',erhaltungsrucklagenzufuhrung:'Zuführung zur Erhaltungsrücklage'},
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
     const corrected=name.replace(/\bBeiratshaftpfichtversicherung\b/iu,'Beiratshaftpflichtversicherung')
      .replace(/\bGrundstückshaftpflichtvers\.(?=\s|$)/iu,'Grundstückshaftpflichtversicherung');
     if(corrected!==name)return {name:corrected};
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
      if(!saveDraft(status,'')){object.ocrPositionAliases=previous;settlementNotice(status.textContent);}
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
    function isIndividualEconomicPlan(text){
     return text.split(/\r?\n/).slice(0,30).some(line=>/^einzelwirtschaftsplan(?:20\d{2})?$/.test(normalizedLabel(line)));
    }
    // Shared OCR label corrections and legal suggestions; never infer legal status from a star alone.
    function canonicalCostLabel(name){
     const key=normalizedLabel(name);
     const aliases={gartenpfilege:'Gartenpflege',gartenpfiege:'Gartenpflege',gartenpfege:'Gartenpflege',gehwegreinigung:'Straßenreinigung',burgersteigreinigung:'Straßenreinigung',gehwegreinigungskosten:'Straßenreinigung',schadlingsbekampfung:'Ungezieferbekämpfung',schadlingsbekampfungskosten:'Ungezieferbekämpfung',beiratsverg0tung:'Beiratsaufwandsentschädigung',beiratsvergutung:'Beiratsaufwandsentschädigung',kostendesgeldverkehrs:'Kontoführungsgebühren',rechtsberatungskosten:'Rechtsberatung',wegversammlung:'Raumkosten Eigentümerversammlung',rauchwammeldermiete:'Rauchwarnmelder (Miete)',rauchwarmmeldermiete:'Rauchwarnmelder (Miete)'};
     return aliases[key]||name;
    }
    function costStatementYear(text){
     const years=[...String(text).matchAll(/(?:Abrechnungsjahr\s*:?\s*|(?:Abr\.?|Abrechnung)\s+Hausgeldvorschüsse\s+|(?:Einzel)?Wirtschaftsplan\s+)(20\d{2})\b/gi)].map(m=>Number(m[1]));
     return new Set(years).size===1?years[0]:null;
    }
    function actualCostSuggestion(name,year=null){
     const canonical=canonicalCostLabel(name);
     const result=planCostSuggestion(canonical,'',year);
     return {name:canonical,...result};
    }
    function classifyImportedCostRow(row,year){
     if(row.allocationStatus||row.auditOnly||['ruecklage','einnahmen'].includes(row.block))return row;
     const classification=actualCostSuggestion(row.originalName||row.name,year);
     const proposed=classification.status==='Grundsätzlich umlagefähig'?'umlagefaehig':'nicht_umlagefaehig';
     // Preserve an explicit owner classification until the discrepancy is reviewed.
     const block=row.block==='nicht_umlagefaehig'?'nicht_umlagefaehig':proposed;
     const disagreement=row.block&&row.block!==proposed;
     return {...row,block,allocationStatus:block==='umlagefaehig'?'Grundsätzlich umlagefähig':'Nicht umlagefähig',
      allocationReview:[row.allocationReview,classification.review,disagreement?'Beleggruppe weicht von der vorgeschlagenen Zuordnung ab. Bitte prüfen.':''].filter(Boolean).join(' · ')};
    }
    // Shared allocation suggestions; a review note is independent of the cost category.
    function planCostSuggestion(name,section,year=null){
     if(section==='ruecklage')return {status:'Rücklage'};
     const key=normalizedLabel(canonicalCostLabel(name));
     const yes='Grundsätzlich umlagefähig',no='Nicht umlagefähig';
     if(/^(?:rucklage|erhaltungsrucklage|instandhaltungsrucklage|zufuhrungzur.*rucklage|rucklagenzufuhrung)/.test(key))return {status:no};
     if(/^(?:sonstige|diverse|verschiedene|nichtnaherbezeichnete)(?:kosten|betriebskosten|aufwendungen)$|^kostensonstige$|^hausgelderstattung$/.test(key))return {status:no};
     if(/^(?:kabelfernsehen|breitbandkabel|kabelanschluss|kabelgebuhr|kabeltv)/.test(key))
      return {status:Number.isInteger(year)&&year<2024?yes:no,review:year===2024?'§ 2 Nr. 15 BetrKV · Den Jahresbetrag vorläufig nicht umlegen. Nur den belegten umlagefähigen Anteil bis zum 30. Juni 2024 nach Prüfung von Mietvertrag und Bestandsanlage übernehmen.':'§ 2 Nr. 15 BetrKV · Bestandsanlage, Mietvertrag und Abrechnungszeitraum prüfen. Übliche Kabelentgelte ab Juli 2024 nicht umlagefähig.'};
     if(/^(?:strom|hausstrom|allgemeinstrom|versicherungen|versicherung)$/.test(key))
      return {status:yes,review:'Leistungsinhalt prüfen: nur umlagefähige Sach-/Haftpflichtversicherungen bzw. Gemeinschaftsbeleuchtung.'};
     if(/^(?:heizung|heizkosten|warmwasser|wasserabwasser|wasserabwasserrwm|kaltwasser|abwasser|wasser)$/.test(key))
      return {status:yes,review:'Heiz-/Wasserkostenabrechnung und enthaltene Leistungen prüfen.'};
     if(/^(?:rauchwarnmelderprufung|rauchmelderprufung)$/.test(key))
      return {status:yes,review:'Regelmäßige Prüfung und entsprechende Mietvereinbarung prüfen.'};
     if(/^(?:reparatur|instandsetzung|instandhaltung|verwaltervergutung|beiratsaufwand|raumkosteneigentumerversammlung|rechtsberatung|kontofuhrungsgebuhr)/.test(key))return {status:no};
     if(/(?:miete|anmietung|leasing|anschaffung|kauf).*rauch(?:warn)?melder|rauch(?:warn)?melder.*(?:miete|leasing|kauf|anschaffung)/.test(key))return {status:no};
     if(/^(?:verwaltergebuhr|verwaltungskosten|bankspesen|kontofuhrungsgebuhr|reparaturen|instandsetzung|instandhaltung|vermogensschaden|co2gutschriftvermieteranteil)/.test(key))return {status:no};
     if(/^(?:stromhaus|stromhs|hausstrom|allgemeinstrom)\d*[a-z]?$/.test(key))
      return {status:yes,review:'§ 2 Nr. 11 BetrKV · Prüfen, ob der Strom für Gemeinschaftsbeleuchtung verwendet wird.'};
     if(/^(?:objektbetreuungwinterdienst|winterdienstobjektbetreuung|hausmeisterwinterdienst|hausmeister|objektbetreuung|hauswart|hausmeisterdienst|hausmeisterkosten|hauswartkosten|hauswartservice)$/.test(key))
      return {status:yes,review:'§ 2 Nr. 8 und 14 BetrKV · Verwaltung und Reparaturen herausrechnen. Bei gemischten Kosten nur den umlagefähigen Teilbetrag eintragen.'};
     if(/^dachrinnenreinigung/.test(key))
      return {status:yes,review:'§ 2 Nr. 17 BetrKV · Regelmäßige Reinigung und ausdrückliche Vereinbarung im Mietvertrag prüfen.'};
     if(/^(?:(?:wartung|prufung)(?:der)?rauch(?:warn)?melder|rauch(?:warn)?melder(?:wartung|service|prufung))$/.test(key))
      return {status:yes,review:'§ 2 Nr. 17 BetrKV · Regelmäßige Wartung und Vereinbarung im Mietvertrag prüfen.'};
     if(!/^(?:sonstige|diverse|verschiedene)/.test(key)){
      for(const category of ['nicht_umlagefaehig','umlagefaehig']){
       const positions=standardSections.find(group=>group.id===category)?.positions||[];
       if(positions.some(position=>normalizedLabel(position)===key)||Object.hasOwn(wegAliases[category],key))
        return {status:category==='umlagefaehig'?yes:no};
      }
      if(/^(?:mullgebuhr|regenwasser|treppenhausreinigung|gartenpflege|gebaudevers|haftpflichtversicherung|heizenergie|hausbeleuchtung|winterdienst|schneeraumung|streudienst)/.test(key))return {status:yes};
     }
     return {status:no,review:'§§ 1 und 2 BetrKV · Leistungsinhalt im Beleg prüfen. Bis zur Klärung dem Eigentümer zugeordnet.'};
    }
    function planPositionLabel(raw){
     // Only repair known whole-label OCR substitutions. Preserve ambiguous labels.
     const key=normalizedLabel(raw);
     if(/^malli(?:ge)?gebuhr(en)?$/.test(key))return key.endsWith('en')?'Müllgebühren':'Müllgebühr';
     if(key==='kabelfemsehen')return 'Kabelfernsehen';
     return raw;
    }
    function readIndividualEconomicPlan(text){
     const rows=[],rejected=[],sections=[];
     const amount=String.raw`[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}`;
     const quantity=String.raw`\d+(?:\.\d{3})*(?:,\d{1,4})?`;
     const rowPattern=new RegExp(String.raw`^(.+?)\s+(${amount})\s*(?:€|EUR)?\s*[|]?\s*(\p{L}.*?)\s+(${quantity})\s+(\s*${quantity})\s*[\]|]?\s+(${amount})\s*(?:€|EUR)?$`,'iu');
     const sumPattern=new RegExp(String.raw`^Summe\s+(${amount})\s*(?:€|EUR)?\s+(${amount})\s*(?:€|EUR)?$`,'iu');
     const cents=value=>Math.round(parseGermanNumber(value.replace('−','-'))*100);
     let section='',hasColumns=false;
     const seen=new Set();
     for(const raw of text.split(/\r?\n/)){
      const line=raw.trim(),label=normalizedLabel(line);
      if(/^kostenartgesamtkostenumlageschlusselbasisanteil(?:ihr)?betrag$/.test(label)){hasColumns=true;continue;}
      if(!hasColumns)continue;
      if(label==='wohngeld'||label==='rucklage'){
       if(section)rejected.push(line);
       section=label==='rucklage'?'ruecklage':label;seen.add(section);continue;
      }
      if(!section)continue;
      const sum=line.match(sumPattern);
      if(sum){
       const expected=sum.slice(1).map(cents);
       const group=rows.filter(row=>row.section===section);
       const actual=['total','share'].map(field=>group.reduce((result,row)=>result+cents(row[field]),0));
       sections.push({section,expected,actual,confirmed:group.length>0&&expected.every((value,index)=>value===actual[index])});
       section='';continue;
      }
      const match=line.match(rowPattern);
      if(match){
       const [,rawName,total,sourceKey,base,part,share]=match;
       const name=section==='wohngeld'?planPositionLabel(rawName):rawName;
       rows.push({section,name,...(name!==rawName?{rawName}:{}),total,sourceKey,base,part:part.trim(),share,...planCostSuggestion(name,section,costStatementYear(text))});
      }else if(line)rejected.push(line);
     }
     const checked=sections.length;
     const issues=[];
     if(!rows.length)issues.push('Keine Planpositionen erkannt');
     if(rejected.length)issues.push('Nicht zugeordnete Planzeilen: '+rejected.length);
     if(!seen.has('wohngeld')||checked!==seen.size||section)issues.push('Belegsumme für einen Planabschnitt fehlt');
     if(sections.some(sum=>!sum.confirmed))issues.push('Summenabweichung im Wirtschaftsplan');
     return {plan:true,rows,rejected,sections,issues,checked,valid:rows.length>0};
    }
    function ocrReadingReady(quality){
     return quality?.valid&&quality.checked>0&&!quality.issues.length;
    }
    function economicPlanMonthlyTotals(plan){
     const annual={allocatable:0,owner:0,pending:0};
     let pendingRows=0;
     for(const row of plan.rows){
      if(row.section!=='wohngeld')continue;
      const amount=ocrCents(row.share);
      if(amount===null)continue;
      if(Number.isSafeInteger(row.allocatableCents)){
       annual.allocatable+=row.allocatableCents;annual.owner+=amount-row.allocatableCents;
      }else if(row.status==='Grundsätzlich umlagefähig')annual.allocatable+=amount;
      else if(row.status==='Nicht umlagefähig')annual.owner+=amount;
      else if(amount!==0){annual.pending+=amount;pendingRows++;}
     }
     const reference=plan.sections.find(sum=>sum.section==='wohngeld');
     const recognized=annual.allocatable+annual.owner+annual.pending;
     const reported=reference?.expected[1]??null;
     const difference=reported===null?null:reported-recognized;
     const month=cents=>Math.sign(cents)*Math.round(Math.abs(cents)/12);
     const monthly={allocatable:month(annual.allocatable),owner:month(annual.owner),pending:month(annual.pending)};
     // Put the rounding cent in the largest component so zero amounts stay zero.
     const largest=Object.keys(annual).reduce((a,b)=>Math.abs(annual[b])>Math.abs(annual[a])?b:a);
     monthly[largest]+=month(recognized)-monthly.allocatable-monthly.owner-monthly.pending;
     const reserve=plan.sections.find(sum=>sum.section==='ruecklage');
     const hasReserve=Boolean(reserve)||plan.rows.some(row=>row.section==='ruecklage');
     const wohngeld=reported===null?null:month(reported);
     const reserveMonthly=reserve?month(reserve.expected[1]):null;
     const reserveMissing=hasReserve&&reserveMonthly===null;
     const owner=reserveMissing?null:monthly.owner+(reserveMonthly??0);
     const totalMonthly=wohngeld===null||reserveMissing?null:wohngeld+(reserveMonthly??0);
     return {...monthly,owner,wohngeld,hasReserve,reserveMonthly,totalMonthly,pendingRows,difference,confirmed:reference?.confirmed===true};
    }
    // Shared presentation for every recognized cost import, regardless of document title.
    function importedPeriodMonths(from,to){
     if(!/^\d{4}-\d{2}-\d{2}$/.test(from||'')||!/^\d{4}-\d{2}-\d{2}$/.test(to||'')||from>to)return null;
     const start=new Date(from+'T00:00:00Z'),end=new Date(to+'T00:00:00Z');
     if(!Number.isFinite(+start)||!Number.isFinite(+end)||start.toISOString().slice(0,10)!==from||end.toISOString().slice(0,10)!==to)return null;
     let months=0;
     for(let cursor=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth(),1));cursor<=end;){
      const next=new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,1));
      months+=(Math.min(+next,+end+86400000)-Math.max(+cursor,+start))/(+next-+cursor);
      cursor=next;
     }
     return months>0?months:null;
    }
    function renderImportedCostTotals(overview,labels,values,months=null,showMonthly=false){
     overview.replaceChildren();
     for(const [key,label] of Object.entries(labels)){
      const term=makeImportEl('dt',label);
      const amount=makeImportEl('dd',values[key]===null?'Offen':germanMoney(values[key]/100));
      if(key===Object.keys(labels)[0]){term.className='economic-plan-total';amount.className='economic-plan-total';}
      if(showMonthly){const monthly=makeImportEl('small',months&&Number.isFinite(values[key])?germanMoney(values[key]/100/months)+' / Mtl.':'Offen / Mtl.','imported-cost-monthly-value');amount.append(monthly);}
      overview.append(term,amount);
     }
    }
    function importedActualCostTotals(rows){
     const groups={allocatable:0,owner:0,pending:0};
     let incomplete=false,unassigned=0;
     for(const row of rows){
      // Income is separate from costs; never treat it as an owner expense.
      if(row.block==='einnahmen')continue;
      const amount=ocrCents(row.share);
      if(amount===null){incomplete=true;continue;}
      if(row.block==='umlagefaehig')groups.allocatable+=amount;
      else if(['nicht_umlagefaehig','ruecklage'].includes(row.block))groups.owner+=amount;
      else{groups.pending+=amount;unassigned++;}
     }
     return {total:incomplete?null:groups.allocatable+groups.owner+groups.pending,
      allocatable:incomplete?null:groups.allocatable,owner:incomplete?null:groups.owner,
      pending:groups.pending,unassigned,incomplete};
    }
    function appendActualCostOverview(container,audit){
     if(!audit?.costRows?.some(row=>row.block!=='einnahmen'))return;
     const panel=makeImportEl('section',undefined,'economic-plan-preview imported-actual-overview');
     panel.lang='de';
     const overview=makeImportEl('dl',undefined,'economic-plan-monthly');
     const values=importedActualCostTotals(audit.costRows);
     panel.append(makeImportEl('h3','Kostenübersicht – Abrechnungswerte'),
      makeImportEl('p','Erkannte Kostenanteile der Wohnung im Abrechnungszeitraum. Die Zuordnungen sind Vorschläge. Bitte prüfe sie anhand von Mietvertrag und Leistungsumfang.'),
      overview);
     renderImportedCostTotals(overview,{total:'Gesamtkosten der Wohnung',allocatable:'Grundsätzlich umlagefähig',owner:'Nicht umlagefähig'},values,importedPeriodMonths(audit.periodFrom,audit.periodTo),true);
     const verification=audit.verification;
     const confirmed=verification?.checked>0&&verification.sections?.length>0&&verification.sections.every(section=>section.difference.every(value=>value!==null&&Math.abs(value)<=1))&&!verification.issues?.some(issue=>/Summenabweichung|Belegsumme|Gesamtbetrag fehlt/.test(issue));
     const status=makeImportEl('p',confirmed?'Erkannte Belegsummen bestätigt.':'Belegsummen nicht oder nicht vollständig bestätigt. Bitte Original prüfen.');
     status.setAttribute('role','status');
     if(values.incomplete)status.append(' Wohnungsbeträge fehlen oder sind ungültig.');
     if(values.unassigned)status.append(' Nicht zugeordnete Kosten: '+germanMoney(values.pending/100)+'.');
     panel.append(status);
     const details=makeImportEl('details');
     details.append(makeImportEl('summary',audit.costRows.length+' Einzelpositionen · '+(audit.reviewRequired?'Noch zu prüfen':'Importierte Zuordnung')));
     for(const row of audit.costRows){
      const category=row.allocationStatus||standardSections.find(section=>section.id===row.block)?.title||'Zuordnung offen';
      const amount=ocrCents(row.share);
      details.append(makeImportEl('p',row.name+' · '+(amount===null?'Betrag offen':germanMoney(amount/100))+' · '+category+(row.review?' · Bitte prüfen: '+row.review:'')));
     }
     panel.append(details);
     container.append(panel);
    }
    function refreshActualCostOverview(){
     if(!root.querySelector('.wizard-panel .imported-actual-overview')&&!root.querySelector('.imported-actual-overview[data-live-costs]'))return;
     const rows=reviewRows().filter(row=>row.dataset.ocrOriginal||['money','result'].some(field=>row.querySelector('.review-'+field)?.value.trim())).map(row=>({name:row.querySelector('.review-position').value,block:row.dataset.category,allocationStatus:(()=>{try{const v=JSON.parse(row.dataset.ocrValues||'{}');return v.allocationStatus||'';}catch{return '';}})(),share:validReviewNumber(row.querySelector('.review-result').value)?germanMoney(parseGermanNumber(row.querySelector('.review-result').value)).replace(' €',''):''}));
     const values=importedActualCostTotals(rows);
     const months=importedPeriodMonths(byId('wizardFrom').value,byId('wizardTo').value);
     for(const panel of root.querySelectorAll('.imported-actual-overview[data-live-costs]')){
      renderImportedCostTotals(panel.querySelector('dl'),{total:'Gesamtkosten der Wohnung',allocatable:'Grundsätzlich umlagefähig',owner:'Nicht umlagefähig'},values,months,true);
      const status=panel.querySelector('[role=status]');if(status)status.textContent='Aktuelle Kostenpositionen · ursprüngliche Belegprüfung siehe Importprotokoll.'+(values.incomplete?' Wohnungsbeträge fehlen oder sind ungültig.':'')+(values.unassigned?' Zuordnung offen / bedingt: '+germanMoney(values.pending/100)+'.':'');
      const details=panel.querySelector('details');if(details){const summary=makeImportEl('summary',rows.length+' Einzelpositionen · Aktueller Stand');details.replaceChildren(summary);for(const row of rows)details.append(makeImportEl('p',row.name+' · '+(ocrCents(row.share)===null?'Betrag offen':germanMoney(ocrCents(row.share)/100))+' · '+(standardSections.find(section=>section.id===row.block)?.title||'Zuordnung offen')));}
     }
    }
    function showActualCostOverview(audit){
     for(const panel of wizardPanels.slice(0,3)){
      panel.querySelector(':scope > .imported-actual-overview')?.remove();
      appendActualCostOverview(panel,audit?.costRows?{...audit,periodFrom:byId('wizardFrom').value||audit.periodFrom,periodTo:byId('wizardTo').value||audit.periodTo}:audit);
      const overview=panel.querySelector(':scope > .imported-actual-overview');
      if(overview){overview.dataset.liveCosts='true';if(panel===wizardPanels[0])logSection.before(overview);else panel.prepend(overview);}
     }
    }
    function appendPlanMonthlyOverview(container,plan,openPending){
     const overview=makeImportEl('dl');
     overview.className='economic-plan-monthly';
     const comparison=makeImportEl('div');
     comparison.setAttribute('role','status');
     container.append(makeImportEl('h4','Monatliche Planwerte der Wohnung'),overview,comparison);
     const labels={totalMonthly:'Gesamtwohngeld inkl. Rücklage',allocatable:'Grundsätzlich umlagefähig',owner:'Nicht umlagefähig'};
     const update=()=>{
      const values=economicPlanMonthlyTotals(plan);
      renderImportedCostTotals(overview,labels,values);
      comparison.textContent=values.difference===null?'Die Wohngeldsumme fehlt im erkannten Beleg.':
       values.difference?'Abweichung zur jährlichen Wohngeldsumme · '+germanMoney(Math.abs(values.difference)/100):
       values.confirmed?'Belegsumme stimmt.':'Wohnungsbetrag stimmt. Bitte die WEG-Gesamtsumme prüfen.';
      if(values.hasReserve&&values.reserveMonthly===null)comparison.textContent+=' Die Rücklagensumme ist noch offen.';
      const reviewRows=plan.rows.filter(row=>row.review&&ocrCents(row.share)&&!Number.isSafeInteger(row.allocatableCents));
      if(reviewRows.length){
       const button=makeImportEl('button','Noch zu prüfen');
       button.type='button';button.className='economic-plan-pending';
       const list=makeImportEl('ul');
       list.hidden=true;
       for(const row of reviewRows){
        list.append(makeImportEl('li',row.name+' · '+row.share+' €/Jahr · '+row.review));
       }
       button.setAttribute('aria-expanded','false');
       button.addEventListener('click',()=>{
        list.hidden=!list.hidden;
        button.setAttribute('aria-expanded',String(!list.hidden));
        button.textContent=list.hidden?'Noch zu prüfen':'Liste schließen';
        if(!list.hidden)openPending();
       });
       comparison.append(' '+reviewRows.length+' Vorschläge zur Prüfung · ',button,list);
      }
     };
     update();
     return update;
    }
    function appendEconomicPlanPreview(container,plans,onChange){
     if(onChange){
      const preview=makeImportEl('section');
      preview.className='economic-plan-preview';
      preview.lang='de';
      container.append(preview);
      container=preview;
     }
     const intro=makeImportEl('p','Die Beträge dienen der Planung. Die Zuordnungen sind Vorschläge. Bitte prüfe sie anhand von Mietvertrag und Leistungsumfang. Für die Mieterabrechnung gelten die tatsächlichen Kosten. Die Betriebskostenverordnung (BetrKV) definiert in § 2 insgesamt 17 Kostenarten. ');
     intro.append(guideLink('Hier erfährst du mehr zu den umlegbaren Kosten.'));
     container.append(makeImportEl('h3','Einzelwirtschaftsplan – Planwerte'),intro);
     for(const plan of plans){
      if(plan.issues.length)container.append(makeImportEl('p',plan.issues.join(' · ')));
      const details=makeImportEl('details');
      details.open=false;
      const updateMonthly=onChange&&appendPlanMonthlyOverview(container,plan,()=>{
       details.open=true;

      });
      details.append(makeImportEl('summary',plan.rows.length+' Planpositionen · '+(plan.issues.length?'Bitte prüfen':'Belegsummen bestätigt')));
      for(const subtotal of plan.sections){
       const label=subtotal.section==='ruecklage'?'Rücklage':'Wohngeld';
       details.append(makeImportEl('p',label+' laut Beleg · Gesamt '+germanMoney(subtotal.expected[0]/100)+' · Wohnungsbetrag '+germanMoney(subtotal.expected[1]/100)));
      }
      const wrapper=makeImportEl('div');
      wrapper.style.overflowX='auto';
      const table=makeImportEl('table');
      table.className='table';
      const header=makeImportEl('tr');
      for(const label of ['Position','Gesamtkosten','Schlüssel','Basis','Anteil','Wohnungsbetrag','Umlagefähig'])header.append(makeImportEl('th',label));
      const head=makeImportEl('thead');head.append(header);table.append(head);
      const body=makeImportEl('tbody');
      for(const row of plan.rows){
       const tr=makeImportEl('tr');
       for(const value of [row.name,row.total+' €',row.sourceKey,row.base,row.part,row.share+' €'])tr.append(makeImportEl('td',value));
       if(row.rawName)tr.firstElementChild.append(makeImportEl('br'),makeImportEl('small','Scan: '+row.rawName));
       const allocation=makeImportEl('td');
       allocation.append(makeImportEl('span',row.status));
       if(row.section==='wohngeld'&&onChange&&ocrCents(row.share)!==0){
        const amount=ocrCents(row.share);
        const box=makeImportEl('input');
        box.type='checkbox';
        box.setAttribute('aria-label','Umlagefähig: '+row.name);
        const note=makeImportEl('span');
        const partial=makeImportEl('details');
        const field=makeImportEl('input');
        const label=makeImportEl('label','Umlagefähiger Betrag (€/Jahr)');
        label.append(field);
        partial.append(makeImportEl('summary','Teilweise umlagefähig'),label);
        partial.addEventListener('toggle',()=>{
         if(partial.open){field.focus();return;}
         field.value=box.indeterminate?germanMoney(row.allocatableCents/100).replace(/\s*€$/,''):'';
         field.setCustomValidity('');
        });
        const refresh=()=>{
         const assigned=Number.isSafeInteger(row.allocatableCents);
         box.checked=assigned?row.allocatableCents===amount:row.status==='Grundsätzlich umlagefähig';
         box.indeterminate=assigned&&!box.checked&&row.allocatableCents!==0;
         partial.open=box.indeterminate;
         note.textContent=box.indeterminate?germanMoney(row.allocatableCents/100)+' umlagefähig':box.checked?'Ja':'Nein';
         field.value=box.indeterminate?germanMoney(row.allocatableCents/100).replace(/\s*€$/,''):'';
         field.setCustomValidity('');
        };
        const assign=value=>{
         if(value===null)delete row.allocatableCents;
         else row.allocatableCents=value;
         refresh();updateMonthly();onChange();
        };
        box.addEventListener('change',()=>assign(box.checked?amount:0));
        refresh();
        field.inputMode='decimal';
        field.setAttribute('aria-label','Jährlicher umlagefähiger Betrag für '+row.name);
        field.placeholder='0,00';
        field.addEventListener('input',()=>field.setCustomValidity(''));
        field.addEventListener('change',()=>{
         const amount=ocrCents(row.share),entered=field.value.trim();
         const parsed=validReviewNumber(entered)&&!/,\d{3,}$/.test(entered)?Math.round(parseGermanNumber(entered)*100):NaN;
         if(entered&&(!Number.isSafeInteger(parsed)||parsed<Math.min(0,amount)||parsed>Math.max(0,amount))){
          field.setCustomValidity('Bitte nur den umlagefähigen Anteil zwischen 0 € und '+germanMoney(amount/100)+' mit maximal zwei Nachkommastellen eingeben.');
          field.reportValidity();return;
         }
         assign(entered?parsed:null);
        });
        allocation.replaceChildren(box,' ',note,partial);
       }else if(row.section==='wohngeld'&&ocrCents(row.share)===0){
        allocation.textContent=(row.status==='Grundsätzlich umlagefähig'?'Ja':'Nein')+' · Kein Anteil';
       }else if(Number.isSafeInteger(row.allocatableCents)){
        allocation.textContent=germanMoney(row.allocatableCents/100)+' umlagefähig';

       }
       if(row.review&&ocrCents(row.share)){
        const hint=makeImportEl('details');
        hint.append(makeImportEl('summary','Bitte prüfen'),makeImportEl('small',row.review));
        allocation.append(hint);
       }
       tr.append(allocation);body.append(tr);
      }
      table.append(body);wrapper.append(table);details.append(wrapper);container.append(details);
     }
    }
    function selectWegPages(pages,starts=[0]){
     const selected=[];let active=false;
     for(let i=0;i<pages.length;i++){
      if(starts.includes(i))active=false;
      const text=String(pages[i]??'');
      const lines=text.split(/\r?\n/).map(normalizedLabel).filter(Boolean);
      const top=lines.slice(0,20),header=top.join('');
      const catalogDocument=text.split(/\r?\n/).slice(0,25).map(l=>ocrCatalogMatch('documents',l,true));
      const individual=catalogDocument.includes('individual')||catalogDocument.includes('operating')||top.some(x=>/^(?:(?:weg|wohngeld|hausgeld|jahres)*einzel(?:jahres)?abrechnung)(?:$|fur|vom|20|der|wohnung|einheit|seite|abrechnungszeitraum)/.test(x))||
       /(?:wohngeld|hausgeld|jahres)einzel(?:jahres)?abrechnung|einzeljahresabrechnung/.test(header);
      const planned=top.some(x=>/^(?:hgvorschusse|hausgeldvorschusse|hausgeldvorschussberechnung|wirtschaftsplan)(?:20\d{2})?$/.test(x));
      if(planned&&!individual){active=false;continue;}
      const other=top.some(x=>/^(?:gesamtjahresabrechnung|jahresgesamtabrechnung|gesamtabrechnung|wirtschaftsplan|vermogen(?:sbericht|saufstellung)|heizkostenabrechnung|einzelwirtschaftsplan|kontenblatt|kontoauszug|entwicklungder(?:erhaltungs|instandhaltungs)rucklage)/.test(x));
      const excluded= text.split(/\r?\n/).slice(0,20).some(wegExcludedHeading);
      if((other||excluded||catalogDocument.includes('excluded'))&&!individual){active=false;continue;}
      const joined=lines.join('');
      const personal=/ihr(?:e[rsn]?)?(?:anteil|betrag|kosten)|anteilder(?:wohnung|einheit)|wohnungsanteil|einzelbetrag/.test(joined);
      const distributor=/verteilerschlussel|umlageschlussel|gesamtverteiler|verteilungs(?:schlussel|massstab)|verteiler|umlagebasis/.test(joined);
      const cost=/nichtumlagefahig|umlagefahig|kostennichtumlag|kostenumlag|erhaltungsrucklage|instandhaltungsrucklage|einnahmen|gutschriften/.test(joined);
      const amounts=/(?:\d,\d{2})(?:\s*(?:€|EUR))?/i.test(text);
      const catalogColumns=text.split(/\r?\n/).flatMap(l=>Object.entries(ocrCatalogs.columns).filter(([,aliases])=>aliases.some(a=>ocrNorm(a).length>=7&&ocrNorm(l).includes(ocrNorm(a)))).map(([role])=>role));
      const tableEvidence=(personal&&distributor&&cost||catalogColumns.includes('share')&&catalogColumns.includes('total')&&catalogColumns.includes('name')&&cost)&&amounts;
      const continuation=cost&&amounts || personal&&distributor&&amounts || text.split(/\r?\n/).some(columnWegHeader)&&amounts;
      if(individual||tableEvidence||amounts&&text.split(/\r?\n/).some(annualMonthlyHeader)){active=true;selected.push({index:i,text});}
      else if(active&&continuation)selected.push({index:i,text});
      else active=false;
     }
     return selected;
    }
    // Six-column statements: position | total | key | base | part | share.
    // Infer column order from the shared vocabulary, not the issuer or a fixed template.
    function columnWegHeader(line){
     const n=ocrNorm(line),hits=[];
     for(const [role,aliases] of Object.entries(ocrCatalogs.columns))for(const alias of aliases){
      const label=ocrNorm(alias);if(!label)continue;
      let index=n.indexOf(label);
      while(index>=0){hits.push({role,index,end:index+label.length,length:label.length});index=n.indexOf(label,index+label.length);}
     }
     hits.sort((a,b)=>b.length-a.length||a.index-b.index);
     const selected=[];
     for(const hit of hits)if(!selected.some(x=>x.index<hit.end&&hit.index<x.end))selected.push(hit);
     selected.sort((a,b)=>a.index-b.index);
     const roles=selected.map(x=>x.role);
     if(new Set(roles).size!==roles.length||!['name','total','share','key','base','part'].every(r=>roles.includes(r)))return null;
     // Formula-style tables without explicit Basis/Anteil headers retain the legacy path.
     if(!/basis|gesamtbezugsgr|gesamtverteiler|gesamtma|gesamtanteil/.test(n))return null;
     return roles;
    }
    function columnWegRow(line,block,roles){
     const patterns={name:String.raw`(.+?)`,account:String.raw`(\d{3,10})`,key:String.raw`(.+?)`,total:String.raw`([„“−-]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*€`,share:String.raw`([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}|\d+)\s*€`,base:String.raw`(\d{1,3}(?:,\d{3})+,\d{4}|\d+(?:\.\d{3})*(?:,\d{1,4})?)`,part:String.raw`(\d+(?:\.\d{3})*[,\.]\d{4}|\d+(?:,\d{1,3})?)`};
     const matcher=new RegExp('^'+roles.map((r,i)=>(i?(roles[i-1]==='total'||roles[i-1]==='share'?'\\s*':'\\s+'):'')+patterns[r]).join('')+'[.\\s]*$','u');
     const m=line.match(matcher);if(!m)return null;
     const cells=Object.fromEntries(roles.map((role,i)=>[role,m[i+1]]));
     const rawName=cells.name.trim(),sourceKey=cells.key.trim();
     const originalName=rawName.replace(/[.,]+$/u,'');
     const name=ocrKeyRole(sourceKey)?originalName.replace(/^s{2}\s+(?=\p{L}{4})/iu,''):originalName;
     if(!/^\p{L}{4}/u.test(name)||!/^[\p{L}\p{N}\p{M} .,/&()+–—-]+$/u.test(name))return null;
     const role=ocrKeyRole(sourceKey),external=role==='external';
     const key=external?'Direktzuordnung':role;
     const scoped=Boolean(scopedOcrKey(sourceKey));
     const part=cells.part.includes(',')?cells.part:/^\d+\.\d{4}$/.test(cells.part)?cells.part.replace('.',','):cells.part;
     const share=cells.share.includes(',')?cells.share.replace('−','-'):'';
     const total=/^[„“]/.test(cells.total)?'':cells.total.replace('−','-');
     const base=/^\d{1,3}(?:,\d{3})+,\d{4}$/.test(cells.base)?'':cells.base;
     const expected=parseGermanNumber(base)>0?parseGermanNumber(total)*parseGermanNumber(part)/parseGermanNumber(base):null;
     const mismatch=share!==''&&!external&&expected!==null&&Math.abs(expected-parseGermanNumber(share))>0.015;
     const match=wegLabelMatch(name,block);
     return {name:match.name,originalName:rawName,sourceKey,external,block,key,base,part,total,share,scoped,...(!base?{uncertainBase:cells.base}:{}),unresolved:!total||!base||!share||!key&&!external||mismatch||scoped,suggestion:match.suggestion||'',...(share===''?{uncertainShare:cells.share}:{}),...(!total?{uncertainTotal:cells.total}:{})};
    }
    function columnWegReferences(text,rows){
     text=normalizeWegReversedRows(text);
     const references={},issues=[],corrections=[];let block='',checked=0,roles=null;
     const lines=text.split(/\r?\n/);
     for(const [index,raw] of lines.entries()){
      const line=raw.trim(),section=ocrCatalogMatch('sections',line);
      const header=columnWegHeader(line);if(header){roles=header;continue;}
      if(section){block=section;continue;}
      const sum=line.match(/^(Zwischensumme|Teilsumme|Summe|Gesamtsumme|Endsumme)\s+_?([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*€\s+([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*€\s*$/i);
      if(!sum)continue;
      const scope=/^(?:zwischen|teil)summe$/i.test(sum[1])?block:block==='ruecklage'?'ruecklage':'wohngeld';
      if(!scope)continue;
      const values=sum.slice(2).map(v=>v.replace('−','-'));
      if(roles&&roles.indexOf('share')<roles.indexOf('total'))values.reverse();
      if(scope==='ruecklage'){
       const repeated=lines[index+1]?.match(/^Der auf Ihre Einheit entfallende Rücklagenanteil beträgt\s+([-−]?\d[\d.]*,\d{2})\s*€/i)?.[1]?.replace('−','-');
       if(repeated&&ocrCents(repeated)<0&&ocrCents(repeated)===-ocrCents(values[1])&&ocrCents(values[0])<0){
        corrections.push({row:'Summe Instandhaltungsrücklage',field:'Belegsumme',from:values[1],to:repeated,block:scope,
         source:'Wiederholter Eigentümeranteil im Beleg',reason:'Der nachfolgende Rücklagenanteil weist das Minuszeichen ausdrücklich aus'});
        values[1]=repeated;
       }
      }
      if(references[scope]){if(references[scope].some((v,i)=>v!==values[i]))issues.push('Summenabweichung '+scope+' mehrdeutiger Abschluss');continue;}
      references[scope]=values;
      const group=rows.filter(r=>scope==='wohngeld'?r.block!=='ruecklage':r.block===scope);
      // A page-2-only reading cannot verify the cross-page Wohngeld total.
      if(scope==='wohngeld'&&!rows.some(r=>r.block==='umlagefaehig'))continue;
      checked++;
      for(const [i,field] of ['total','share'].entries()){
       if(group.some(r=>!r[field])||Math.abs(group.reduce((a,r)=>a+Math.round(parseGermanNumber(r[field])*100),0)-Math.round(parseGermanNumber(values[i])*100))>1)issues.push('Summenabweichung '+scope+' '+field);
      }
     }
     return {references,issues,checked,corrections};
    }
    function ocrMasterContext(text,rows){
     const fields={},issues=[],lines=text.split(/\r?\n/);
     function unique(id,values){const v=[...new Set(values.filter(Boolean).map(x=>x.trim()))];if(v.length===1)fields[id]=v[0];else if(v.length>1)issues.push('Mehrdeutige Angabe: '+(fieldLabel(id)?.textContent || 'Stammdaten'));}
     const capture=p=>lines.flatMap(line=>{const m=line.match(p);return m?[m[1]]:[];});
     unique('objectName',capture(/^\s*(?:Objekt(?:bezeichnung)?|Liegenschaft|WEG)\s*:\s*(.+)$/i));
     unique('reviewUnit',capture(/^\s*(?:Wohnungsnummer|Wohnung|Einheitsnummer|Einheit|Vertragsnummer)\s*:\s*(.+)$/i));
     if(fields.objectName){const a=fields.objectName.match(/^(.+?),\s*(\d{5})\s+([\p{L} .-]+)$/u);if(a){fields.objectStreet=a[1].replace(/^WEG\s+/i,'');fields.objectPostal=a[2];fields.objectCity=a[3];}}
     const labels={billingObjectArea:/^\s*(?:Gesamt(?:wohn)?fläche|Objektfläche Gesamt)\s*[:=]?\s*([\d.,]+)\s*(?:m²|qm)?\s*$/i,billingUnitArea:/^\s*(?:Wohnfläche(?: der Einheit)?|qm[- ]Wohnfläche)\s*[:=]?\s*([\d.,]+)\s*(?:m²|qm)?\s*$/i,billingObjectUnits:/^\s*(?:Anzahl Wohneinheiten|Wohneinheiten(?: gesamt)?|Anzahl Wohnungen)\s*[:=]?\s*(\d+)\s*$/i};
     for(const [id,p] of Object.entries(labels))unique(id,capture(p));
     unique('billingBuildYear',capture(/^\s*Baujahr\s*[:=]?\s*(\d{4})\s*$/i));
     function common(key,field,id){if(fields[id])return;unique(id,rows.filter(r=>r.key===key&&!r.scoped&&!r.external&&!r.unresolved&&r[field]&&parseGermanNumber(r[field])>0).map(r=>String(parseGermanNumber(r[field])).replace('.',',')));}
     common('Wohnfläche','base','billingObjectArea');common('Wohnfläche','part','billingUnitArea');common('Wohneinheit','base','billingObjectUnits');common('MEA','base','billingObjectShare');common('MEA','part','billingUnitShare');
     const names={};
     for(const [role,pattern] of [
      ['billingLandlord',/^\s*(?:Vermieter(?:\/in)?|Eigentümer(?:\/in)?)\s*:\s*(.+)$/i],
      ['billingObjectManager',/^\s*(?:Hausverwaltung|Verwalter(?:\/in)?)\s*:\s*(.+)$/i],
      ['tenantContact',/^\s*Mieter(?:\/in)?\s*:\s*(.+)$/i],
     ]){
      const values=[...new Set(capture(pattern).map(name=>name.trim()))];
      if(values.length===1)names[role]=values[0];
      if(values.length>1)issues.push('Mehrere unterschiedliche Kontakte für '+({billingLandlord:'Vermieter',billingObjectManager:'Hausverwaltung',tenantContact:'Mieter'}[role])+' erkannt.');
     }
     return {fields,issues,names};
    }
    function ocrMasterNeedsAssignment(){return Boolean(Object.keys(ocrImportAudit?.masterContext?.fields||{}).length);}
    function ocrMasterSignature(){
     return JSON.stringify(['identity-v2',canonical(byId('objectName').value),canonical(byId('reviewUnit').value)]);
    }
    function ocrMasterApproved(){const c=ocrImportAudit?.masterContext;if(!c||c.approval!==ocrMasterSignature())return false;const o=objectByName(byId('objectName').value),u=billingUnitRecord();return (c.approvedObject==='__new__'?!o:o?.id===c.approvedObject)&&(c.approvedUnit==='__new__'?!u:u?.id===c.approvedUnit);}
    function showOcrMasterAssignment(onConfirmed){
     if(ocrMasterApproved()||root.querySelector('[data-ocr-master-assignment]'))return;
     const context=ocrImportAudit?.masterContext;if(!context)return;
     const ownerStore=privateSettlementStore;
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';dialog.dataset.ocrMasterAssignment='';
     dialog.setAttribute('aria-label','Erkannte Stammdaten zuordnen');
     const title=makeImportEl('h3','Erkannte Stammdaten zuordnen');
     const intro=makeImportEl('p',ocrImportAudit?.reviewRequired?'Belegimport abgeschlossen. Einige Angaben sollten anhand des Originalbelegs geprüft werden. Markierte Felder bleiben sichtbar; weitere fachliche Bestätigungen sind nicht erforderlich. Bestehende Stammdaten bleiben unverändert.':'Belegimport abgeschlossen. Bitte bestätige Objekt und Wohnung einmalig. Bestehende Stammdaten bleiben unverändert.');
     const detected=makeImportEl('p',Object.entries(context.fields||{}).map(([id,value])=>(fieldLabel(id)?.textContent||byId(id)?.getAttribute('aria-label')||({objectName:'Objekt',reviewUnit:'Wohnung',objectStreet:'Straße',objectPostal:'PLZ',objectCity:'Ort',billingObjectArea:'Objektfläche',billingUnitArea:'Wohnfläche',billingObjectUnits:'Einheiten',billingObjectShare:'Gesamtanteile',billingUnitShare:'Eigentumsanteil',billingBuildYear:'Baujahr'}[id]||id))+': '+value).join(' · '),'muted');
     const objectSelect=document.createElement('select'),unitSelect=document.createElement('select');
     objectSelect.id='ocrMasterObject';unitSelect.id='ocrMasterUnit';
     objectSelect.setAttribute('aria-label','Objekt');unitSelect.setAttribute('aria-label','Wohnung / Einheit');
     const objectLabel=makeImportEl('label','Objekt','field'),unitLabel=makeImportEl('label','Wohnung / Einheit','field');
     const info=makeImportEl('p','','muted'),error=makeImportEl('p');error.setAttribute('role','status');
     const newUnitLabel=makeImportEl('label','Bezeichnung der neuen Wohnung','field');
     const newUnitName=document.createElement('input');
     newUnitName.type='text';
     newUnitName.value=byId('reviewUnit').value.trim()||context.fields?.reviewUnit||'';
     newUnitLabel.append(newUnitName);
     const refreshNewUnitName=()=>{newUnitLabel.hidden=unitSelect.value!=='__new__';};
     unitSelect.addEventListener('change',()=>{
      refreshNewUnitName();
      if(!newUnitLabel.hidden)newUnitName.focus();
     });
     const norm=v=>ocrNorm(String(v||'').replace(/^\s*WEG\s+/i,'').replace(/str\.(?=\s|$)/gi,'straße'));
     const f=context.fields||{};
     const matches=o=>Boolean(f.objectName&&norm(o.fields.propertyName)===norm(f.objectName)||f.objectStreet&&norm(o.fields.propertyStreet)===norm(f.objectStreet)&&(!f.objectPostal||!o.fields.propertyPostal||f.objectPostal===o.fields.propertyPostal)&&(!f.objectCity||!o.fields.propertyCity||norm(f.objectCity)===norm(o.fields.propertyCity)));
     objectSelect.add(new Option('Bitte auswählen',''));
     for(const o of savedObjects)objectSelect.add(new Option((matches(o)?'Möglicher Treffer: ':'')+[o.fields.propertyName,o.fields.propertyStreet,o.fields.propertyPostal,o.fields.propertyCity].filter(Boolean).join(' · '),o.id));
     const currentName=byId('objectName').value.trim();
     const currentObject=objectByName(currentName);
     objectSelect.add(new Option(currentName&&!currentObject?'Neues Objekt anlegen: '+currentName:'Neues Objekt anlegen','__new__'));
     const candidates=savedObjects.filter(matches);
     if(currentObject)objectSelect.value=currentObject.id;
     else if(candidates.length===1)objectSelect.value=candidates[0].id;
     const refreshUnits=()=>{
      unitSelect.replaceChildren(new Option('Bitte auswählen',''));
      const o=savedObjects.find(x=>x.id===objectSelect.value);
      const units=savedUnits.filter(u=>u.objectId===o?.id);
      for(const u of units)unitSelect.add(new Option((f.reviewUnit&&norm(u.name)===norm(f.reviewUnit)?'Möglicher Treffer: ':'')+u.name+(u.area?' · '+u.area+' m²':''),u.id));
      if(objectSelect.value)unitSelect.add(new Option('Neue Wohnung anlegen','__new__'));
      const proposedUnit=byId('reviewUnit').value.trim()||f.reviewUnit;
      const matching=units.filter(u=>proposedUnit&&norm(u.name)===norm(proposedUnit));
      if(matching.length===1)unitSelect.value=matching[0].id;
      unitSelect.disabled=!objectSelect.value;
      refreshNewUnitName();
      info.textContent=(o?'Vorhandenes Objekt: '+o.fields.propertyName+' · '+units.length+' gespeicherte Einheiten.':objectSelect.value==='__new__'?'Neuanlage: '+(byId('objectName').value||'Objektbezeichnung bitte ergänzen')+'.':'Bitte Objekt auswählen.')+' '+(matching.length?'Passende Wohnung gefunden.':'');
     };
     objectSelect.addEventListener('change',refreshUnits);refreshUnits();
     objectLabel.htmlFor=objectSelect.id;unitLabel.htmlFor=unitSelect.id;objectLabel.append(objectSelect);unitLabel.append(unitSelect);
     const actions=makeImportEl('div',undefined,'foot-actions');
     const cancel=action('Noch nicht übernehmen',()=>dialog.close());
     const confirm=action('Auswahl bestätigen',()=>{
      if(privateSettlementStore!==ownerStore||ocrImportAudit?.masterContext!==context){error.textContent='Arbeitsstand geändert. Bitte erneut öffnen.';return;}
      if(!objectSelect.value||!unitSelect.value){error.textContent='Bitte Objekt und Wohnung ausdrücklich auswählen.';return;}
      const o=savedObjects.find(x=>x.id===objectSelect.value),u=savedUnits.find(x=>x.id===unitSelect.value);
      if(objectSelect.value!=='__new__'&&!o||unitSelect.value!=='__new__'&&(!u||u.objectId!==o?.id)){error.textContent='Zuordnung nicht mehr verfügbar.';return;}
      if(!o&&objectByName(byId('objectName').value)){error.textContent='Objektbezeichnung bereits vorhanden. Bitte vorhandenes Objekt auswählen.';return;}
      const name=newUnitName.value.trim();
      if(!u && !name){error.textContent='Bitte gib die Bezeichnung der neuen Wohnung ein.';newUnitName.focus();return;}
      if(o&&!u&&savedUnits.some(x=>x.objectId===o.id&&(canonical(x.name)===canonical(name)||norm(x.name)===norm(name)))){error.textContent='Wohnung bereits vorhanden. Bitte zuordnen oder eine andere Bezeichnung eingeben.';newUnitName.focus();return;}
      if(o){const landlord=byId('billingLandlord').value;for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';byId('billingLandlord').value=o.fields.objectLandlord||landlord;}
      if(u)applyBillingUnitFields(u);
      else byId('reviewUnit').value=name;
      refreshBillingChoices();renderBillingContacts();refreshPositionAllocations();
      context.approval=ocrMasterSignature();
      context.approvedObject=o?.id||'__new__';context.approvedUnit=u?.id||'__new__';
      if(!saveDraft(byId('billingMasterStatus'),'')){delete context.approval;error.textContent='Freigabe konnte nicht gespeichert werden.';return;}
      byId('billingMasterStatus').textContent='Zuordnung bestätigt. Prüfe die Angaben und gehe anschließend weiter.';
      dialog.close();
      onConfirmed?.();
     });confirm.classList.add('settlement-highlight');
     actions.append(cancel,confirm);dialog.append(title,intro,detected,objectLabel,unitLabel,newUnitLabel,info,error,actions);
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});root.append(dialog);dialog.showModal();
    }
    function applyOcrMasterContext(text,rows){
     const {fields,issues,names}=ocrMasterContext(text,rows);
     const norm=v=>ocrNorm(String(v||'').replace(/^\s*WEG\s+/i,'').replace(/str\.(?=\s|$)/gi,'straße'));
     const name=fields.objectName,unitName=fields.reviewUnit;
     const candidates=name?savedObjects.filter(o=>norm(o.fields.propertyName)===norm(name)||fields.objectPostal&&fields.objectStreet&&norm(o.fields.propertyStreet)===norm(fields.objectStreet)&&o.fields.propertyPostal===fields.objectPostal&&norm(o.fields.propertyCity)===norm(fields.objectCity)):[];
     if(candidates.length>1)issues.push('Mehrere passende Objekte – bitte auswählen.');
     const object=candidates.length===1?candidates[0]:null;
     const units=object&&unitName?savedUnits.filter(u=>u.objectId===object.id&&norm(u.name)===norm(unitName)):[];
     if(units.length>1)issues.push('Mehrere passende Einheiten – bitte auswählen.');
     const unit=units.length===1?units[0]:null;
     function fill(id,value,stored){if(!value&&!stored)return;const field=byId(id);if(!field)return;if(stored&&value&&norm(stored)!==norm(value)&&!(validReviewNumber(stored)&&validReviewNumber(value)&&parseGermanNumber(stored)===parseGermanNumber(value)))issues.push('Abweichung bei '+id+': Beleg '+value+' / Stammdaten '+stored);if(stored||!field.value){const v=stored||value;field.value=field.type==='number'&&!stored?String(parseGermanNumber(v)):v;}}
     if(candidates.length<=1){
      for(const [source,target] of objectFields)fill(target,fields[target],object?.fields[source]);
      if(object)fill('billingLandlord',object.fields.objectLandlord);
      if(units.length<=1){fill('reviewUnit',unitName,unit?.name);fill('billingUnitArea',fields.billingUnitArea,unit?.area);fill('billingUnitObjectArea','',unit?.objectArea);fill('billingUnitShare',fields.billingUnitShare,unit?.share);fill('unitLocation','',unit?.floor);}
     }
     refreshBillingChoices();renderBillingContacts();
     for(const [id,name] of Object.entries(names||{})){
      const selected=byId(id);
      const matches=masterRecords[id]().filter(([,label])=>norm(label)===norm(name));
      if(matches.length===1 && !selected.value){
       selected.value=matches[0][0];
       if(id==='billingLandlord')byId('billingObjectLandlord').value=selected.value;
      }else if(matches.length>1 || selected.value && matches[0]?.[0]!==selected.value){
       issues.push('Abweichender Kontakt im Beleg: '+name);
      }else if(!matches.length && !selected.value && contactMasterForms.has(id)){
       const form=contactMasterForms.get(id);
       if(!contactMasterDirty(id))form.inputs.get(2).value=name;
      }
     }
     renderBillingContacts();
     byId('billingMasterStatus').textContent=[object?'Vorhandenes Objekt erkannt.':name&&candidates.length===0?'Neues Objekt zur Übernahme vorbereitet.':'Objekt bitte prüfen.',unit?'Vorhandene Einheit erkannt.':unitName&&units.length===0?'Neue Einheit zur Übernahme vorbereitet.':'',...issues].filter(Boolean).join(' ');
     return {object:object?.id||'',unit:unit?.id||'',fields,issues};
    }
    function applyOcrBillingPeriod(text) {
     const dates=[...text.matchAll(/(?:Abrechnungszeitraum|Abrechnungsperiode|Abrechnung vom)\s*:?\s*(\d{1,2}\.\d{1,2}\.\d{4})\s*(?:[-–—]|bis)\s*(\d{1,2}\.\d{1,2}\.\d{4})/gi)]
      .map(match=>[importDate(match[1]),importDate(match[2])]).filter(([from,to])=>from&&to&&from<=to);
     const distinct=[...new Map(dates.map(pair=>[pair.join('/'),pair])).values()];
     const year=text.match(/(?:Abrechnungsjahr\s*:?\s*|01\.01\.|(?:Abr\.?|Abrechnung)\s+Hausgeldvorschüsse\s+)(20\d{2})(?=\s|$)/i)?.[1];
     const [from,to]=distinct.length===1?distinct[0]:[];
     if(distinct.length>1)return 'Mehrere unterschiedliche Abrechnungsperioden erkannt. Bitte Zeitraum prüfen.';
     if(!byId('wizardYear').value && (from||year)){
      byId('wizardYear').value=year||from.slice(0,4);
      syncBillingPeriodFields();
     }
     if(!from)return '';
     if([['wizardFrom',from],['wizardTo',to]].some(([id,value])=>byId(id).dataset.userEdited&&byId(id).value!==value)){
      return 'Der erkannte Abrechnungszeitraum weicht von der vorhandenen Eingabe ab.';
     }
     for(const [id,value] of [['wizardFrom',from],['wizardTo',to]]){
      byId(id).value=value;
      byId(id).dataset.userEdited='true';
     }
     return '';
    }
    function normalizeWegReversedRows(text){
     const lines=String(text).split(/\r?\n/),out=[];
     let block='',roles=null;
     for(let i=0;i<lines.length;i++){
      const line=lines[i].trim(),next=(lines[i+1]||'').trim();
      const header=columnWegHeader(line);if(header)roles=header;
      const section=ocrCatalogMatch('sections',line);if(section)block=section;
      if(line==='NIC_DOCUMENT_BOUNDARY'){block='';roles=null;}
      // Only pair adjacent, complete cells in the explicitly identified reserve block.
      if(block&&roles&&roles[0]==='name'&&/^[-−]?\d/.test(line)&&/^\p{L}/u.test(next)&&!/\d,\d{2}\s*(?:€|$)/u.test(next)&&!ocrCatalogMatch('sections',next)&&!ocrCatalogMatch('sums',next,true)){
       const amounts=line.replace(/(€)\s+\p{Lu}$/u,'$1');
       const combined=next+' '+amounts;
       const row=columnWegRow(combined,block,roles);
       if(row?.key&&(line===amounts||row.scoped)){
        out.push(combined);i++;continue;
       }
      }
      if(block==='ruecklage'&&/^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}\s*€\s+[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}\s*€$/.test(line)&&/^Summe$/i.test(next)){
       out.push(next+' '+line);i++;block='';continue;
      }
      out.push(lines[i]);
     }
     return out.join('\n');
    }
    // Annual/monthly columns are two views of the same unit expense, not two expenses.
    function annualMonthlyHeader(line){
     const n=ocrNorm(line);
     return /kosten(?:bezeichnung|bazeichnung|art|position)|abrechnungsposition/.test(n)&&/gesamtkosten|gesamtbetrag/.test(n)&&/kostenpa|jahreskosten|jahrlich/.test(n)&&/kostenpm|monatskosten|monatlich/.test(n);
    }
    function annualMonthlyReferences(text){
      const sumLines=text.split(/\r?\n/).filter(line=>/^gesamtsumm/.test(ocrNorm(line)));
      return sumLines.map(line=>[...line.matchAll(/[-−]?(?:\d{1,3}(?:[. ]\d{3})+|\d+)[,.]\d{2}\s*€/gu)].map(m=>m[0].replace(/\s*€$/,'').replace(/ /g,'.').replace(/−/g,'-').replace(/([.,])(\d{2})$/,',$2'))).filter(a=>a.length===3&&a.every(v=>ocrCents(v)!==null));
    }
    function annualMonthlyRows(text,rejected,refundEvidence=[]){
     const lines=text.split(/\r?\n/),rows=[];
     let active=false,seen=false;
     const currency=/[-−]?(?:\d{1,3}(?:[. ]\d{3})+|\d+)[,.]\d{2}\s*€/gu;
     const trailingAmount=/(?<![\d.,])([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+)[,.]\d{2})\s*€/gu;
     const normalizeMoney=value=>value.replace(/\s*€$/,'').replace(/ /g,'.').replace(/−/g,'-').replace(/([.,])(\d{2})$/,',$2');
     for(const raw of lines){
      // Explicit dash cells are zero; bare currency symbols remain unknown.
      const line=raw.trim().replace(/(?<![\d.,])[-–—−]\s*€/gu,'0,00 €'),n=ocrNorm(line);
      if(annualMonthlyHeader(line)){active=true;seen=true;continue;}
      if(!active)continue;
      if(/^(?:gesamtsumm|gesamtzahl|ihregeleisteten|gezahlteshausgeld|anzurechnende|nachzahlung|abrechnungsspitze|anteillohnkosten|kontoauszug|nicdocumentboundary)/.test(n)||wegExcludedHeading(line)){active=false;continue;}
      if(!line)continue;
      const firstMatch=currency.exec(line);currency.lastIndex=0;
      // A scope number belongs to the label. With flattened OCR text it can
      // otherwise look like the thousands group of the adjacent currency cell.
      if(firstMatch&&/\b(?:WEG|Haus|Hs\.?|Gebäude|Gebaeude|Kostenstelle|Block|Aufgang)\s*$/iu.test(line.slice(0,firstMatch.index))){
       const scope=firstMatch[0].match(/^\d{1,3} +/);
       if(scope){firstMatch[0]=firstMatch[0].slice(scope[0].length);firstMatch.index+=scope[0].length;}
      }
      const tailStart=firstMatch?firstMatch.index+firstMatch[0].length:0;
      // The final number of a ratio is a quantity even if the following
      // unreadable money cell consists solely of a currency sign.
      const basis=line.slice(tailStart).match(/^\s*(?:qm|m[²2]|whg\.?|wohneinheiten?|mea)\s+[\d.,]+\s*\/\s*[\d.,]+(?:[ \u00a0]\d{3}(?:[.,]\d+)?)*(?=\s|€|$)/iu);
      const tailAmounts=Array.from(line.slice(tailStart).matchAll(trailingAmount),match=>{match.index+=tailStart;return match;});
      // If both currency columns were read, keep their original boundaries.
      const amounts=firstMatch?[firstMatch,...tailAmounts.filter(match=>tailAmounts.length>=2||match.index>=tailStart+(basis?.[0].length??0))]:[];
      if(amounts.length){
       const first=amounts[0],label=line.slice(0,first.index).trim();
       // Explicit empty yearly and monthly cells anchor a signed WEG refund.
       const tail=line.slice(first.index+first[0].length);
       const spatial=refundEvidence.includes(normalizeMoney(first[0]))&&lines.filter(value=>/^hausgelderstattung/.test(ocrNorm(value))).length===1&&/^\s*[€|]*\s*$/u.test(tail);
       if(ocrNorm(label)==='hausgelderstattung'&&(spatial||/^[-−]/u.test(first[0])&&/^\s*\|?\s*€\s*\|?\s*€\s*$/u.test(tail))){
        rows.push({name:label,originalName:label,block:'nicht_umlagefaehig',total:normalizeMoney(first[0]),share:'',key:'',base:'',part:'',auditOnly:true,refundTotalCandidate:true});continue;
       }
      }
      if(amounts.length===1){
       const first=amounts[0],label=line.slice(0,first.index).trim().replace(/[*”"“]+$/u,'').trim();
       const tail=line.slice(first.index+first[0].length).trim();
       // Currency signs without digits are missing cells, not zero amounts.
       const cleanTail=tail.replace(/\s*[€|]+\s*/g,' ').trim();
       // A single refund amount inside the cost table has no reliable unit/WEG column
       // assignment or accounting sign. Preserve as evidence, not as a new expense.
       if(ocrNorm(label)==='hausgelderstattung'&&!cleanTail){
        rows.push({name:'Hausgelderstattung',originalName:label,block:'nicht_umlagefaehig',total:'',share:'',key:'',base:'',part:'',sourceKey:'',allocationStatus:'Nicht umlagefähig',allocationReview:'',auditOnly:true,unresolved:true,uncertainTotal:normalizeMoney(first[0]),unplacedAmount:normalizeMoney(first[0]),refundEvidence:true});continue;
       }
       if(/^[\p{L}][\p{L}\p{M}\p{N} ,./&()+–—-]{3,100}$/u.test(label)&&!/hausgeld|erstattung|gutschrift|zahlung|summe|rucklage/i.test(ocrNorm(label))&&/^(?:qm|m²|m2|whg\.?|wohneinheiten?|mea)(?:\s|$)/iu.test(cleanTail)){
        const classification=actualCostSuggestion(label,costStatementYear(text));
        rows.push({name:classification.name,originalName:label,block:classification.status==='Grundsätzlich umlagefähig'?'umlagefaehig':'nicht_umlagefaehig',total:normalizeMoney(first[0]),share:'',key:'',base:'',part:'',sourceKey:cleanTail,allocationStatus:classification.status,allocationReview:classification.review||'',auditOnly:true,unresolved:true});continue;
       }
      }
      if(amounts.length!==3){if(/\d/.test(line))rejected.push(raw.trim());continue;}
      const [first,annual,monthly]=amounts;
      if(line.slice(monthly.index+monthly[0].length).trim()){rejected.push(line);continue;}
      const label=line.slice(0,first.index).trim();
      const annotated=label.match(/^(.+?)[*”"“]+\s+\S.*$/u);
      const knownLabel=annotated?.[1].trim();
      const originalName=knownLabel&&(ocrKnownPosition(knownLabel)||/^(?:versicherungen|treppenhausreinigung)$/u.test(ocrNorm(knownLabel)))
       ?knownLabel:label.replace(/[*”"“]+$/u,'').trim();
      const name=validateWegPositionName(originalName,'')||(/^[\p{L}][\p{L}\p{M}\p{N} ,./&()+–—-]{3,100}$/u.test(originalName)&&/\p{L}{3}/u.test(originalName)?originalName:'');
      if(!name||/hausgeld|erstattung|gutschrift|zahlung|summe/i.test(ocrNorm(name))||/entnahme|entwicklung|bestand/i.test(ocrNorm(name))&&/rucklage/i.test(ocrNorm(name))){rejected.push(line);continue;}
      const total=normalizeMoney(first[0]),share=normalizeMoney(annual[0]),month=normalizeMoney(monthly[0]);
      const cents=ocrCents(share),monthlyCents=ocrCents(month);
      if(cents===null||monthlyCents===null){rejected.push(line);continue;}
      const monthlyMismatch=Math.abs(cents/12-monthlyCents)>2;
      const distribution=line.slice(first.index+first[0].length,annual.index).trim();
      const ratio=distribution.match(/^(qm|m²|m2|whg\.?|wohneinheiten?|mea)\s+([\d.,]+)\s*\/\s*([\d., ]+)$/iu);
      const quantity=value=>value.trim().replace(/ /g,'.').replace(/\.(\d{2})$/,',$1');
      const external=externalMeteringKey(distribution);
      const key=external?'Direktzuordnung':ratio?(/^whg|^wohn/i.test(ratio[1])?'Wohneinheit':/^mea/i.test(ratio[1])?'MEA':'Wohnfläche'):'';
      const base=ratio?quantity(ratio[3]):'',part=ratio?quantity(ratio[2]):'';
      const allocation=ocrAllocationCheck({total,share,base,part,key,external});
      const classification=actualCostSuggestion(name,costStatementYear(text));
      const reserve=/^(?:erhaltungsrucklage|instandhaltungsrucklage|rucklage|rucklagenzufuhrung|zufuhrungzur.*rucklage)/.test(ocrNorm(name));
      const block=reserve?'ruecklage':classification.status==='Grundsätzlich umlagefähig'?'umlagefaehig':'nicht_umlagefaehig';
      const match=wegLabelMatch(classification.name,block);
      rows.push({name:match.name,originalName,sourceKey:distribution,external,block,key,base,part,total,share,suggestion:match.suggestion||'',allocationStatus:classification.status,allocationReview:[classification.review,possibleExternalMeteringKey(distribution)?'Mögliche Direktzuordnung durch externen Messdienstleister prüfen.':''].filter(Boolean).join(' · '),month,monthlyMismatch,calculatedShare:allocation?.expected??null,allocationDifference:allocation?.difference??null,unresolved:true});
     }
     const refundRows=rows.filter(row=>row.refundTotalCandidate);
     if(refundRows.length){
      const references=annualMonthlyReferences(text);
      const total=ocrSectionAmounts(rows.filter(row=>!row.refundEvidence))[0];
      if(references.length!==1||total!==ocrCents(references[0][0])){
       for(const row of refundRows)Object.assign(row,{unplacedAmount:row.total,total:'',refundEvidence:true,unresolved:true});
      }
     }
     return seen?rows:null;
    }
    // A repeated reserve disclosure is not automatically an additional expense.
    function separateReserveEvidence(text,rows){
     if(!text.split(/\r?\n/).some(annualMonthlyHeader))return null;
     const values=[];
     for(const line of text.split(/\r?\n/)){
      const match=line.match(/^\s*(?:Ihr\s+(?:zugef[üu]hrter\s+)?Ante(?:i|l|I)l?\s+(?:zur|an der)\s+(?:Erhaltungs|Instandhaltungs)r[üu]cklage|(?:Zuf[üu]hrung zur|Beitrag zur)\s+(?:Erhaltungs|Instandhaltungs)r[üu]cklage)\s*[:=]?\s*([-−]?\d[\d.]*,\d{2})\s*€/iu);
      if(match&&ocrCents(match[1])!==null)values.push(match[1]);
     }
     if(!values.length)return null;
     const amounts=[...new Set(values.map(ocrCents))];
     const recorded=rows.filter(row=>row.block==='ruecklage'&&!row.auditOnly);
     const included=amounts.length===1&&recorded.length>0&&ocrSectionAmounts(recorded)[1]===amounts[0];
     return {amounts, included, note:included?'Rücklagenanteil bereits in Positionen enthalten; nicht erneut addiert.':'Separater Rücklagenanteil erkannt; nicht erneut addiert, da Einbeziehung in die Belegsumme nicht eindeutig belegt ist.'};
    }
    function extractRows(text, rejected=[], refundEvidence=[]) {
     const annualMonthly=annualMonthlyRows(text,rejected,refundEvidence);
     if(annualMonthly!==null)return annualMonthly;
     text=normalizeWegReversedRows(text);
     let category = '',columnLayout=false;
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
      if(line==='NIC_DOCUMENT_BOUNDARY'){category='';columnLayout=false;continue;}
      const detectedColumns=columnWegHeader(line);if(detectedColumns){columnLayout=detectedColumns;continue;}
      if(/^(?:Ihre Vorauszahlungen|Der auf Ihre Einheit entfallende|Abrechnungsergebnis)/i.test(line)){category='';continue;}
      if(wegExcludedHeading(line)){category='';continue;}
      const heading = normalizedLabel(cleanWegPositionName(line)).replace(/^\d+/, '');
      // A subtotal closes a cost block; a page carry-forward does not.
      if (/^(?:zwischensumme|teilsumme|summe|abrechnungssumme|saldo|gesamtbetrag|gesamtsumme|endbetrag|abrechnungssaldo|gesamtkosten|abrechnungsergebnis|nachzahlung|guthaben|vorauszahlungen|hausgeldzahlungen|wirtschaftsplan|vermogen(?:sbericht|saufstellung)|kontenblatt|kontoauszug|heizkostenabrechnung|entwicklungder(?:erhaltungs|instandhaltungs)rucklage|gesamtjahresabrechnung|gesamtabrechnung|jahresgesamtabrechnung)/.test(heading)) { category=''; continue; }
      if (/^(?:vortrag|ubertrag|seitenubertrag|gesamtverteiler|kontobezeichnung|kostenbezeichnung)/.test(heading)) continue;
      const hasAmount=/(?:\d,\d{2})(?:\s*(?:€|EUR))?\s*$/i.test(line);
      const semanticSection=!hasAmount?ocrCatalogMatch('sections',line):'';
      if(semanticSection){category=semanticSection;continue;}
      const semanticSum=ocrCatalogMatch('sums',line,true);
      if(semanticSum&&hasAmount){if(semanticSum!=='carry')category='';continue;}
      if (/^(?:nichtumlag|kostennichtumlag)/.test(heading)&&!hasAmount) { category = 'nicht_umlagefaehig'; continue; }
      if (/^(?:(?:ublicherweise)?umlag|kostenumlag)/.test(heading)&&!hasAmount) { category = 'umlagefaehig'; continue; }
      if (/^(?:erhaltungsrucklage|instandhaltungsrucklage|zufuhrungzur(?:erhaltungs|instandhaltungs)rucklage|beitragezurrucklage|rucklagen)$/.test(heading)) { category = 'ruecklage'; continue; }
      if (/^(?:einnahmen|ertrage|gutschriften|einnahmenundgutschriften)$/.test(heading)) { category = 'einnahmen'; continue; }
      if(!category){if(hasAmount)rejected.push(line);continue;}
      if(columnLayout){const row=columnWegRow(line,category,columnLayout);if(row){rows.push(row);continue;}if(hasAmount)rejected.push(line);continue;}
      const cells=line.replace(/：/g,':').replace(/\s*€\s*/g,' € ').split(/€|\bEUR\b/i);
      let first,last,namePart,distribution='',total='',share='',uncertainTotal='';
      if(cells.length>=2){
       first=cells[0].match(moneyPattern);
       last=cells.length>=3?cells.at(-2).match(moneyPattern):null;
       if(!first||cells.length===2){
        // A damaged total must never be replaced with a guessed amount. Recover only an explicit
        // allocation formula with a catalogue label, two quantities and a readable final share.
        const formula=line.match(/^(.*?)\s+((?:m[²2?]\s*)?Wohnfläche\s+(?:ges\.?|gesamt|\d+))\s+([-−]?\d[\d.,]*)\s*(?:€|EUR)?\s*:?\s+(\d+(?:\.\d{3})*(?:,\d+)?)\s*m[²2?]\s+[xX×Nn]\s+(\d+(?:\.\d{3})*(?:,\d+)?)\s*=\s*([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*(?:€|EUR)?\s*$/iu);
        const label=formula&&validateWegPositionName(formula[1],category);
        const mapped=label&&wegLabelMatch(label,category).name;
        const known=mapped&&standardSections.find(section=>section.id===category)?.positions.some(p=>normalizedLabel(p)===normalizedLabel(mapped));
        if(formula&&known){
         namePart=formula[1]+' '+formula[2];distribution=formula[4]+' m² x '+formula[5];share=formula[6];
         if(moneyPattern.test(formula[3]))total=formula[3];else uncertainTotal=formula[3];
        }else if(!first||hasAmount&&cells.length===2&&/=\s*[-−]?\d[\d.,]*\s*(?:€|EUR)?\s*$/i.test(line)){if(hasAmount)rejected.push(line);continue;}
       }
       if(!namePart){
        namePart=cells[0].slice(0,first.index);
        distribution=last&&cells.length===3?(cells[1]||'').slice(0,last.index):(cells[1]||'');
        total=first[1];share=last?.[1]||'';
       }
      }else{
       // Tables with a currency label in the header instead of each cell.
       const match=line.match(/^(.*?)\s+([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})\s*$/);
       if(!match||!category){if(/\d[, .]\d{2}(?:\s*€|\s*$)/.test(line))rejected.push(line);continue;}
       const prefix=match[1];const amounts=[...prefix.matchAll(/(?:^|\s)([-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})(?=\s|$)/g)];
       if(!amounts.length){if(hasAmount)rejected.push(line);continue;}
       const a=amounts[0];namePart=prefix.slice(0,a.index);distribution=prefix.slice(a.index+a[0].length);total=a[1];share=match[2];
      }
      const explicitKey=namePart.match(/\s+(?:(?:m[²2?]\s*)?Wohnfläche\s+(?:ges\.?|gesamt|\d+)|(?:(?:Abrechnung\s+|lt\.\s+)?(?:Kalo|ista|Techem|Brunata(?:\s+Metrona)?|Metrona|Minol|Innotec)|Externe\s+(?:Heizkosten|Verbrauchs|Warmwasser|Wasser)?abrechnung)|Mahngebühren|Wohneinheiten)\s*$/iu);
      const scopedKey=distribution.trim().match(/^(?:Wohnfläche\s+(?:Hs\.?|Haus|Gebäude)\s*\d+(?:\s*[-–]\s*\d+)?|(?:MEA|Stellplätze)\s+(?:Tiefgarage|TG))(?=\s|$)/iu)?.[0]||'';
      const sourceKey=explicitKey?.[0].trim()||scopedKey;
      const scoped=Boolean(scopedOcrKey(sourceKey));
      const external=ocrKeyRole(sourceKey)==='external';
      const key=(external?'Direktzuordnung':ocrKeyRole(sourceKey)||detectKey(sourceKey)||detectKey(namePart)||detectKey(distribution))||(/\s+m[?²2]\s*$/iu.test(namePart)?'Wohnfläche':'');
      // Remove an allocation-key column at the end of the name, not words inside the actual description.
      let name=cleanWegPositionName((explicitKey?namePart.slice(0,explicitKey.index):namePart).replace(/\s+Objektfl(?:äche|aeche)\s+(?:(?:der\s+)?Verwaltungseinheit|gesamt)\s*$/iu,'').replace(/\s+m[?²2]\s*$/iu,'').replace(/\s+(?:m[²2^]+\s+)?Wohnfläche\s+ges\.?\s*$/i,'').replace(/\s+(?:MEA|Miteigentumsanteil(?:e|en)?|Wohnfl(?:äche|aeche|\.?)|Nutzfläche|Objektfläche|Gesamtfläche|Personentage|Personenanzahl|Personen|Stellplätze|Stellplatz|Garagen|Wohneinheit(?:en)?|Einheit(?:en)?|Verbrauch|Direktzuordnung|m²)\s*$/iu,''));
      const originalName=(explicitKey?namePart.slice(0,explicitKey.index):namePart).trim();
      name=validateWegPositionName(scoped?name.replace(/^s{2}\s+(?=\p{L}{4})/iu,''):name,category);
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
      const quantities=[...distribution.trim().slice(scopedKey.length).replace(/m[²2?]/gi,' ').matchAll(/(?<![\d.,])\d+(?:\.\d{3})*(?:,\d+)?(?![\d.,])/g)].map(m=>m[0]);
      rows.push({name,originalName,sourceKey,external,suggestion:match.suggestion||'',block,key,scoped,base:quantities.length>=1?quantities[0]:'',part:quantities.length===2?quantities[1]:'',total:total.replace('−','-'),share:share.replace('−','-'),...(uncertainTotal?{uncertainTotal,unresolved:true}:{})});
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

    }
    function appendOcrLogDetail(detail,audit){
     if(audit.economicPlans?.length)appendEconomicPlanPreview(detail,audit.economicPlans);
     else appendActualCostOverview(detail,audit);
     const phase=audit.phase||'abgeschlossen';
     const lines=[audit.fileInfo||'',phase,audit.error||'',...(audit.recognitionLog||[]).map((e,i)=>'Bild '+(i+1)+': PaddleOCR – '+e.paddle+'; Gerät: '+(e.device||'unbekannt')+'; Reihenfolge: '+(e.order||[]).join(' → ')+'; Modelle: '+JSON.stringify(e.variants||{})+'; Tesseract – '+e.tesseract+'; übernommen: '+e.selected), audit.economicPlans?.length?'Planwerte zur Vorschau · keine Übernahme als Ist-Kosten':(audit.imported||0)+' Positionen übernommen', (audit.rejected||[]).length+' nicht zugeordnete Text-/Betragsfragmente (keine Anzahl fehlender Positionen)', (audit.conflicts||0)+' Schlüsselkonflikte',audit.economicPlans?.length?'':'Erkannte Gesamtbeträge: '+germanMoney(audit.total||0)+' · Summe bekannter Wohnungsbeträge: '+germanMoney(audit.share||0)].filter(Boolean);
     if(Number.isFinite(audit.durationMs))lines.push('Einlesedauer: '+(audit.durationMs/1000).toLocaleString('de-DE',{maximumFractionDigits:1})+' s');
     for(const e of audit.recognitionLog||[])for(const [m,q] of Object.entries(e.quality||{}))lines.push(m+': '+q.rows+' Positionen, '+q.checked+' Summen geprüft, '+(q.issues.join('; ')||'keine Auffälligkeiten'));
     for(const e of audit.recognitionLog||[])if(e.tableEvidence)lines.push('Tabellenidentifikation: '+e.tableEvidence.score+'/100 · '+e.tableEvidence.columns.join(', '));
     if(audit.verification){lines.push('Übernommenes Ergebnis: '+audit.verification.checked+' Summen geprüft · '+(audit.verification.issues.join('; ')||'keine Auffälligkeiten'));for(const [block,values] of Object.entries(audit.verification.references||{}))lines.push('Belegsumme '+block+': '+values.join(' / ')+' €');}
     if(Number.isInteger(audit.recognized))lines.push(audit.recognized+' Einzelpositionen erkannt', (audit.corrections||[]).filter(c=>!['Position','Belegsumme'].includes(c.field)).length+' Einzelwerte automatisch korrigiert');
     for(const section of audit.verification?.sections||[]){
      const format=values=>values.map(value=>value===null?'offen':germanMoney(value/100)).join(' / ');
      lines.push('Erkannte Summe '+section.block+': '+format(section.actual)+' · Abweichung: '+format(section.difference));
     }
     for(const correction of audit.corrections||[])lines.push(correction.row+' · '+correction.field+': '+(correction.from||'fehlte')+' → '+correction.to+' · '+correction.source+' · '+correction.reason);
     const raw=audit.rawText||(audit.recognitionLog||[]).map(e=>[e.rawPaddle,e.rawTesseract].filter(Boolean).join('\n\n')).join('\n\n')||'Kein Text von den Erkennungssystemen zurückgegeben.';
     detail.id=audit.logId===activeOcrLogId?'ocrIntakeLog':'ocrLog-'+audit.logId;
     detail.append(makeImportEl('p',lines.join(' | ')));
     const output=document.createElement('textarea');output.readOnly=true;output.value=raw;output.setAttribute('aria-label','Vollständiger erkannter Belegtext');output.style.cssText='display:block;width:100%;box-sizing:border-box;min-height:220px;max-height:400px;overflow:auto;white-space:pre-wrap;font-size:13px';detail.append(output);
     const rejected=(audit.rejected||[]).join('\n'),proposals=audit.proposals?.length?JSON.stringify(audit.proposals,null,2):'';
     if(rejected){detail.append(makeImportEl('h4','Nicht zugeordnete Betragszeilen'));const pre=makeImportEl('pre',rejected);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';detail.append(pre);}
     if(proposals){const extra=document.createElement('details');extra.append(makeImportEl('summary','Ergänzende Prüfung · nur Vorschläge, keine automatische Buchung'));const pre=makeImportEl('pre',proposals);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';extra.append(pre);detail.append(extra);}
     detail.append(action('Importprotokoll herunterladen',()=>downloadImportLog(lines.join('\n')+'\n\n'+raw+'\n\nNicht zugeordnet:\n'+rejected+'\n\nZweitprüfung:\n'+proposals)));
    }
    let tableImportGeneration=0;
    function clearImportTransient(){
     ++tableImportGeneration;importState=null;importPanel.replaceChildren();importPanel.hidden=true;importFile.value='';
     showActualCostOverview(null);
     importStatus.textContent='';root.querySelector('[data-import-rejected]')?.remove();
    }
    function clearBillingImportDraft(){
     clearArchiveReviews();
     ocrImportAudit=null;renderOcrImportAudit();showActualCostOverview(null);
     renderStandardTemplate();
     for(const id of ['objectName','objectStreet','objectPostal','objectCity','billingObjectArea','billingObjectUnits','billingObjectShare','billingBuildYear','billingObjectLandlord','billingObjectManager','objectMatch','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','billingUnit','tenantContact','billingUnitTenant','billingLandlord','wizardYear','wizardFrom','wizardTo','tenantFrom','tenantTo']){const field=byId(id);field.value='';delete field.dataset.userEdited;}
     for(const fields of Object.values(balanceFields))for(const {input} of fields)input.value='';
     clearBillingLeaseFields();
     for(const id of ['wizardFrom','wizardTo']) masterDateDisplay.get(id).setCustomValidity('');
     for(const form of contactMasterForms.values()){
      form.loaded=null;
      for(const input of form.inputs.values())input.value='';
     }
     byId('billingMasterStatus').textContent='';tenantContent.replaceChildren();previewOverlay.classList.remove('open');refreshBillingChoices();renderBillingContacts();updateBalance();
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
     clearConfirmedBilling();
     return true;
    }
    function clearConfirmedBilling(){
     taxDraftUnit='';
     clearImportTransient();
     byId('wegUploadInput').value = '';
     clearBillingImportDraft();
     byId('positionReviewStatus').textContent = '';
     byId('timeDistribution').replaceChildren();
     paymentEditors.clear();
     entryMode = '';confirmedVacancy='';onlyFlagged=false;
     invalidateWizardSteps(0);
    }
    // Keep the form and payments intact until the reset itself is confirmed.
    async function resetSavedBilling(confirmStorage){
     const previousPayments=settlementPayments;
     const previousDraft=settlementStorage.getItem(storageKey);
     settlementPayments={...previousPayments};
     const unit=billingUnitRecord();
     for(const lease of savedLeases)if(lease.unitId===unit?.id)delete settlementPayments[settlementPaymentKey(lease)];
     try{
      if(!saveDraft(notes,'',true))throw Error(notes.textContent||'Arbeitsstand konnte nicht gespeichert werden.');
      await confirmStorage();
     }catch(error){
      settlementPayments=previousPayments;
      if(previousDraft!==null)settlementStorage.setItem(storageKey,previousDraft);
      throw error;
     }
     clearConfirmedBilling();
    }
    function beginBillingIntake() {
     return !ocrRunning && confirmReplaceBilling() && resetActiveBilling();
    }
    function hasActiveBillingDraft(){
     return reviewRows().some(row=>valuesOf(row).slice(2).some(value=>value.trim()))||
      ['objectName','reviewUnit','wizardYear','tenantContact','billingLandlord'].some(id=>byId(id).value);
    }
    function confirmReplaceBilling(){
     return !hasActiveBillingDraft()||window.confirm('Die bisherigen Angaben und Positionen des aktuellen Entwurfs werden für den neuen Vorgang zurückgesetzt. Gespeicherte Stammdaten und archivierte Abrechnungen bleiben erhalten. Fortfahren?');
    }
    const importStatus = byId('uploadSelection');
    // Browser-only OCR: pinned official SDK; ONNX Runtime Web is its inference backend.
    function ocrDeviceProfile(){
     const mobile=/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent)||navigator.userAgentData?.mobile===true||((navigator.maxTouchPoints||0)>0&&Math.min(screen.width,screen.height)<=600);
     return {device:mobile?'smartphone':'desktop',order:mobile?['tiny','small']:['small','tiny']};
    }
    function preferOcrQuality(next,previous){
     if(!previous)return true;
     if(Boolean(next.plan)!==Boolean(previous.plan))return Boolean(next.plan);
     if(next.valid!==previous.valid)return next.valid;
     // A complete WEG total column takes priority over unit shares and row count.
     const wegTotalQuality=q=>{
      const all=q.sections?.find(section=>section.block==='all');
      if(!all||all.difference?.[0]==null)return null;
      const expected=ocrCents(all.expected[0]);
      const difference=Math.abs(all.difference[0]);
      return {confirmed:difference===0,relative:difference/Math.max(1,Math.abs(expected??0))};
     };
     const a=wegTotalQuality(next),b=wegTotalQuality(previous);
     if(a?.confirmed!==b?.confirmed&&(a?.confirmed||b?.confirmed))return Boolean(a?.confirmed);
     if(a&&b&&a.relative!==b.relative)return a.relative<b.relative;
     const mismatches=q=>q.issues.filter(i=>i.startsWith('Summenabweichung')).length;
     const clean=q=>q.checked>0&&mismatches(q)===0&&!q.issues.some(i=>/Nicht zugeordnete Betragszeilen|Gesamtbetrag fehlt/.test(i));
     if(clean(next)!==clean(previous))return clean(next);
     // Missing reference totals are not evidence of fewer discrepancies.
     if((next.checked>0)!==(previous.checked>0))return next.checked>0;
     if(mismatches(next)!==mismatches(previous))return mismatches(next)<mismatches(previous);
     const unitDelta=q=>Math.abs(q.sections?.find(section=>section.block==='all')?.difference?.[1]??Infinity);
     if(unitDelta(next)!==unitDelta(previous))return unitDelta(next)<unitDelta(previous);
     for(const prefix of ['Verteilungsrechnung prüfen','Jahres-/Monatsbetrag','Niedrige Erkennungssicherheit']){
      const count=q=>q.issues.filter(issue=>issue.startsWith(prefix)).length;
      if(count(next)!==count(previous))return count(next)<count(previous);
     }
     if(next.rows!==previous.rows)return next.rows>previous.rows;
     if(next.checked!==previous.checked)return next.checked>previous.checked;
     return next.issues.length<previous.issues.length;
    }
    function assessOcrText(text,items=[],finalRows=null){
     if(isIndividualEconomicPlan(text)){
      const plan=readIndividualEconomicPlan(text);
      const issues=[...plan.issues];
      if(items.some(i=>Number.isFinite(Number(i.score))&&Number(i.score)<0.8&&/\d/.test(i.text||'')))issues.push('Niedrige Erkennungssicherheit');
      return {plan:true,rows:plan.rows.length,checked:plan.checked,issues,valid:plan.valid,signature:JSON.stringify(plan.rows)};
     }
     const rejected=[],rows=finalRows||extractRows(text,rejected),issues=[],corrections=[];
     if(!selectWegPages([text]).length)issues.push('Einzelabrechnung nicht eindeutig');
     if(!rows.length)issues.push('Keine Kostenpositionen');
     if(rejected.length)issues.push('Nicht zugeordnete Betragszeilen: '+rejected.length);
     if(rows.some(r=>!r.key&&!r.external))issues.push('Verteilerschlüssel fehlen');
     if(rows.some(r=>!r.share||r.uncertainShare||r.uncertainBase||(r.unresolved&&!r.scoped)))issues.push('Einzelwerte müssen geprüft werden');
     for(const row of rows)if(row.refundEvidence)issues.push('Hausgelderstattung: '+row.unplacedAmount+' € erkannt; Betragsspalte und buchhalterisches Vorzeichen am Original prüfen. Nicht als zusätzliche Kosten übernommen.');else if(row.uncertainTotal)issues.push('Gesamtbetrag fehlt: '+row.name);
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
     if(text.split(/\r?\n/).some(annualMonthlyHeader)){
      const candidates=annualMonthlyReferences(text);
      if(candidates.length===1){
       references.all=candidates[0].slice(0,2);checked++;
       if(Math.abs(ocrCents(candidates[0][1])/12-ocrCents(candidates[0][2]))>2)issues.push('Jahres-/Monatsbetrag der Belegsumme weicht ab – Original prüfen');
       const actual=ocrSectionAmounts(rows.filter(row=>!row.refundEvidence));
       const knownShare=rows.filter(row=>!row.auditOnly).reduce((sum,row)=>sum+(ocrCents(row.share)??0),0);
       if(actual[0]===null||Math.abs(actual[0]-ocrCents(references.all[0]))>1)issues.push('Summenabweichung all total');
       if(actual[1]===null){const delta=knownShare-ocrCents(references.all[1]);issues.push('Wohnungsanteile fehlen – bekannte Teilbeträge: '+germanMoney(knownShare/100)+' · Differenz der bekannten Beträge zur Belegsumme: '+germanMoney(delta/100)+(Math.abs(delta)<=2?' (geringfügig; fehlende Anteile bleiben offen)':''));}
       else if(Math.abs(actual[1]-ocrCents(references.all[1]))>1)issues.push('Summenabweichung all share');
      }
      if(rows.some(row=>row.monthlyMismatch))issues.push('Jahres-/Monatsbetrag weicht ab – Original prüfen');

      const reserve=separateReserveEvidence(text,rows);if(reserve&&!reserve.included)issues.push(reserve.note+' '+reserve.amounts.map(c=>germanMoney(c/100)).join(' / '));
     }
     if(text.split(/\r?\n/).some(columnWegHeader)){const q=columnWegReferences(text,rows);checked+=q.checked;Object.assign(references,q.references);issues.push(...q.issues);corrections.push(...q.corrections);}
     for(const row of rows){
      const allocation=ocrAllocationCheck(row);
      if(!allocation||Math.abs(allocation.difference)<=2)continue;
      issues.push('Verteilungsrechnung prüfen: '+(row.originalName||row.name)+' · WEG '+row.total+' € · '+(row.sourceKey||row.key)+' · Gesamtbezugsgröße '+row.base+' · Wohnungsbezugsgröße '+row.part+' · rechnerischer Anteil '+germanMoney(allocation.expected/100)+' · erkannt '+row.share+' € · Differenz '+germanMoney(allocation.difference/100)+' · Mögliche Ursache: erkannter Betrag, Bezugsgröße oder Rundung');
     }
     if(!checked)issues.push('Keine eindeutige Belegsumme zum Abgleich');
     const sections=Object.entries(references).map(([block,values])=>{
      const actual=ocrSectionAmounts(rows.filter(row=>!row.refundEvidence&&(block==='all'||(block==='wohngeld'?row.block!=='ruecklage':row.block===block))));
      return {block,expected:values,actual,difference:actual.map((value,i)=>value===null?null:value-ocrCents(values[i])),fieldStatus:actual.map((value,i)=>value===null?'offen':Math.abs(value-ocrCents(values[i]))<=1?'bestätigt':i===1&&Math.abs(value-ocrCents(values[i]))<=2?'geringfügige Abweichung':'Abweichung')};
     });
     return {rows:rows.length,checked,references,sections,corrections,issues:[...new Set(issues)],valid:selectWegPages([text]).length>0&&rows.length>0,signature:JSON.stringify(rows.map(r=>[r.block,r.name,r.total,r.share,r.key,r.base,r.part]))};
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
       const base=before.match(new RegExp('('+amount+'|\\d+)\\s*(?:m[²2?]|St\\.)\\s*$','i'))?.[1]||'';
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
    function boundedOcrScale(width,height,requested=2.6){
     if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Ungültige Seitengröße');
     return Math.min(requested,3200/Math.max(width,height),Math.sqrt(6000000/(width*height)));
    }
    function ocrDeadline(promise,ms,label){let timer;return Promise.race([Promise.resolve(promise),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(new Error(label+' – Zeitlimit erreicht'),{ocrTimeout:true})),ms);})]).finally(()=>clearTimeout(timer));}
    // The official SDK normalizes DOM images before transferring them to
    // its own worker. Do not initialize the DOM-dependent SDK inside a custom worker.
    async function releasePaddleEngine(variant){
     const engine=paddleEnginePromises.get(variant);
     if(!engine)return;
     paddleEnginePromises.delete(variant);
     await ocrDeadline(engine.dispose(),5000,'OCR-Speicher freigeben');
    }
    async function loadPaddleEngine(variant){
     if(!['small','tiny'].includes(variant))throw Error('Unbekanntes OCR-Modell');
     if(paddleEnginePromises.has(variant))return paddleEnginePromises.get(variant);
     const {PaddleOCR}=await ocrDeadline(import(paddleRuntimeUrl.href),30000,'OCR Laufzeit');
     const engine=await ocrDeadline(PaddleOCR.create({
      worker:true,initialize:false,
      textDetectionModelName:'PP-OCRv6_'+variant+'_det',textRecognitionModelName:'PP-OCRv6_'+variant+'_rec',textDetectionBatchSize:1,textRecognitionBatchSize:1,
      ortOptions:{backend:'wasm',numThreads:1,wasmPaths:'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/'}
     }),30000,'OCR Worker');
     paddleEnginePromises.set(variant,engine);
     try{await ocrDeadline(engine.initialize(),90000,'OCR Modell');return engine;}catch(error){await releasePaddleEngine(variant).catch(()=>{});throw error;}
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
     return lines.map(line=>({y:line.y,h:line.h,boxes:line.boxes.sort((a,b)=>a.x-b.x),text:line.boxes.map(box=>box.text).join(' ')}));
    }
    function annualMonthlyRefundEvidence(items){
     const lines=groupOcrLines(ocrSpatialBoxes(items)).sort((a,b)=>a.y-b.y);
     const header=lines.findIndex(line=>annualMonthlyHeader(line.text));
     if(header<0)return [];
     const end=lines.findIndex((line,i)=>i>header&&/^gesamtsumm/.test(ocrNorm(line.text)));
     if(end<0)return [];
     const body=lines.slice(header+1,end);
     const money=/^[-−]?(?:\d{1,3}(?:[. ]\d{3})+|\d+)[,.]\d{2}\s*€?$/u;
     const amounts=line=>{
      const found=[];
      for(let i=0;i<line.boxes.length;i++){
       const box=line.boxes[i],next=line.boxes[i+1],after=line.boxes[i+2];
       const positionLabel=/^Hausgeld\s*erstattung\s*[:.]?\s*/iu;
       const start=box.text.replace(positionLabel,'').trim();
       if(!start)continue;
       let value=start,last=box;
       // Some engines split the thousands group into a separate word box.
       if(/^[-−]?\d{1,3}$/u.test(start)&&next&&/^[\d.,]+\s*€?$/u.test(next.text)&&next.x-box.right<=box.h){
        value+=' '+next.text;last=next;
       }
       if(!money.test(value))continue;
       if(!value.endsWith('€')){
        const symbol=last===box?next:after;
        if(symbol?.text!=='€'||symbol.x-last.right>box.h*2)continue;
        last=symbol;
       }
       found.push({...box,text:value,right:last.right});
       if(last!==box)i+=last===after?2:1;
      }
      return found;
     };
     const candidates=body.filter(line=>/^hausgelderstattung/.test(ocrNorm(line.text)));
     if(candidates.length!==1)return [];
     const refund=amounts(candidates[0]);
     if(refund.length!==1)return [];
     const value=refund[0];
     const witnesses=body.map(amounts).filter(values=>values.length>=2&&values[1].x>values[0].right+value.h);
     const aligned=witnesses.filter(values=>Math.abs(values[0].right-value.right)<=value.h&&
      values[1].x>value.right+value.h);
     // A separately read column header supplies the boundary even when
     // OCR joins some cells or omits currency signs in neighboring rows.
     const labels=lines[header].boxes;
     const total=labels.find(box=>/^(?:gesamtkosten|gesamtbetrag)$/.test(ocrNorm(box.text)));
     const following=total&&labels.find(box=>box.x>=total.right&&/^(?:abrnach|abr|grundlage|kostenpa)$/.test(ocrNorm(box.text)));
     const withinTotal=total&&following&&value.right>=total.x&&value.right<following.x&&
      aligned.filter(values=>values[0].right<following.x).length>=2;
     if(!withinTotal&&(aligned.length<3||aligned.length*2<=witnesses.length))return [];
     return [value.text.replace(/\s*€$/,'').replace(/ /g,'.').replace('−','-').replace(/\.(\d{2})$/,',$1')];
    }
    function structuredWegTable(items){
     const boxes=ocrSpatialBoxes(items),norm=b=>normalizedLabel(b.text);
     const roles=Object.keys(ocrCatalogs.columns);
     let headers;
     for(const seed of boxes.filter(b=>ocrCatalogMatch('columns',b.text)==='total')){
      const near=boxes.filter(b=>Math.abs(b.y-seed.y)<=Math.max(b.h,seed.h)*3);
      const group=roles.map(role=>near.filter(b=>ocrCatalogMatch('columns',b.text)===role).sort((a,b)=>Math.abs(a.y-seed.y)-Math.abs(b.y-seed.y))[0]);
      const present=group.map((b,i)=>b&&({...b,role:roles[i],index:i})).filter(Boolean);
      if(!['name','total','share'].every(role=>present.some(b=>b.role===role))||present.length<3)continue;
      if(present.some((b,i)=>present.some((c,j)=>i!==j&&Math.abs(b.cx-c.cx)<Math.min(b.h,c.h))))continue;
      if(!headers||present.length>headers.length)headers=present;
     }
     if(!headers)return null;
     headers.sort((a,b)=>a.cx-b.cx);
     const heights=headers.map(b=>b.h).sort((a,b)=>a-b),h=heights[Math.floor(heights.length/2)],bottom=Math.max(...headers.map(b=>b.y+b.h/2));
     const centers=headers.map(b=>b.cx),bounds=centers.slice(1).map((x,i)=>(centers[i]+x)/2);
     const col=b=>{const i=bounds.findIndex(x=>b.cx<x);return headers[i<0?headers.length-1:i].index;};
     const body=boxes.filter(b=>b.y>bottom+h*.25);
     const sections=[[/^\d*nichtumlagefahigekosten$/,'nicht_umlagefaehig'],[/^\d*umlagefahigekosten$/,'umlagefaehig'],[/^zufuhrungzurerhaltungsrucklage$/,'ruecklage'],[/^einnahmen(?:undgutschriften)?$/,'einnahmen']];
     const sums=[[/^(?:summe)?kostennichtumlag|^summenichtumlag/,'nicht_umlagefaehig'],[/^(?:summe)?kostenumlag|^summeumlag/,'umlagefaehig'],[/^beitragezurrucklage|^summeerhaltungsrucklage/,'ruecklage'],[/^summeeinnahmen/,'einnahmen'],[/^abrechnungssumme/,'all'],[/^zwischensumme/,'intermediate']];
     const anchors=[];
     for(const b of body){const n=norm(b),sectionRole=ocrCatalogMatch('sections',b.text),sumRole=ocrCatalogMatch('sums',b.text),section=sectionRole?[null,sectionRole]:sections.find(([p])=>p.test(n)),sum=sumRole?[null,sumRole]:sums.find(([p])=>p.test(n));
      // A label next to an account number belongs to the row, not to a new section.
      const sameAccount=col(b)!==0&&body.some(a=>col(a)===0&&/^\d{3,10}(?:\s|$)/.test(a.text)&&Math.abs(a.y-b.y)<=h*.5);
      if(section&&!sameAccount)anchors.push({b,type:'section',block:section[1]});
      else if(sum&&sum[1]!=='carry'&&sum[1]!=='footer')anchors.push({b,type:'sum',block:sum[1]});
      else if(sumRole==='footer')anchors.push({b,type:'footer'});
      else if(/^(?:verrechnetmit|abrechnungsspitze|nachrichtlich|ihrhausgeldsaldo|abrechnungssaldo)/.test(n))anchors.push({b,type:'footer'});
      else if(col(b)===0&&/^\d{3,10}(?:\s|$)/.test(b.text))anchors.push({b,type:'row'});
      else if(!headers.some(h=>h.role==='account')&&col(b)===1&&validateWegPositionName(b.text)&&body.some(a=>col(a)===3&&Math.abs(a.y-b.y)<=h*.65&&/\d,\d{2}/.test(a.text))&&body.some(a=>col(a)===6&&Math.abs(a.y-b.y)<=h*.65&&/\d,\d{2}/.test(a.text)))anchors.push({b,type:'row'});
     }
     if(anchors.filter(a=>a.type==='row').length<3)return null;
     anchors.sort((a,b)=>a.b.y-b.b.y);
     const gaps=anchors.slice(1).map((a,i)=>a.b.y-anchors[i].b.y).filter(d=>d>h*.5).sort((a,b)=>a-b);
     const tolerance=Math.min(h*1.05,(gaps[Math.floor(gaps.length/2)]||h)*.43);
     const groups=anchors.map(a=>({...a,cells:Array.from({length:7},()=>[])})),used=new Set(anchors.map(a=>a.b)),unassigned=[];
     for(const g of groups)if(g.type==='row')g.cells[col(g.b)].push(g.b);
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
       const scope=g.block==='intermediate'?block:g.block;if(scope&&total!==null&&share!==null)references[scope]=[total,share];else if(scope)issues.push('Summenzeile nicht eindeutig: '+scope);
       block='';continue;}
      if(!block)continue;
      const originalName=cells[1],name=validateWegPositionName(originalName,block);
      if(!name){issues.push('Kostenbezeichnung nicht eindeutig: '+cells[0]);continue;}
      const sourceKey=cells[2],keyRole=ocrKeyRole(sourceKey),external=keyRole==='external';
      const key=external?'Direktzuordnung':keyRole;
      const total=read(g.cells[3],money),share=read(g.cells[6],money),base=read(g.cells[4],numeric),part=read(g.cells[5],numeric);
      const unresolved=total===null||share===null&&cells[6].replace(/[€\s]/g,'')!==''||base===null&&!!cells[4].replace(/[€:\s]/g,'')||part===null&&!!cells[5].replace(/[€=\s]/g,'');
      if(unresolved)issues.push('Zellen prüfen: '+cells[0]+' '+name);
      const match=wegLabelMatch(name,block);
      rows.push({name:match.name,originalName,sourceKey,external,suggestion:match.suggestion||'',block,key,base:base??'',part:part??'',total:total??'',share:share??'',account:cells[0],sourceCells:cells,scoped:Boolean(scopedOcrKey(sourceKey)),unresolved:unresolved||!key||/^(?:wohnf(?:l)?ache(?:hs|haus)\d|meatiefgarage)/.test(ocrNorm(sourceKey))});
     }
     if(!rows.length)return null;
     for(const [section,values] of Object.entries(references))for(const [i,field] of ['total','share'].entries()){
      const actual=rows.filter(r=>section==='all'||r.block===section).reduce((sum,r)=>sum+Math.round(parseGermanNumber(r[field])*100),0);
      if(actual!==Math.round(parseGermanNumber(values[i])*100))issues.push('Summenabweichung '+section+' '+field);
     }
     if(!Object.keys(references).length)issues.push('Endsumme nicht eindeutig');
     const known=rows.filter(r=>ocrKnownPosition(r.originalName)).length;
     const document=boxes.slice(0,40).map(b=>ocrCatalogMatch('documents',b.text,true));
     const evidence={geometry:25,columns:Math.round(headers.length/roles.length*20),positions:Math.round(known/rows.length*20),sums:Math.min(15,Object.keys(references).length*5),document:document.some(d=>d==='individual'||d==='operating')?10:0,sections:groups.some(g=>g.type==='section')?10:0};
     const score=Object.values(evidence).reduce((a,b)=>a+b,0);
     if(document.includes('excluded')&&!document.some(d=>d==='individual'||d==='operating'))return null;
     return {rows,references,issues,grid,unassigned,columns:headers.map(b=>({role:b.role,center:b.cx})),method:'Tabellenzellen',score,evidence};
    }
    function ocrRowIdentity(row){
     const scope=row.scoped?String(row.sourceKey||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
      .replace(/^m[²2?]\s*/,'').replace(/^wohnfache/,'wohnflache')
      .replace(/^(wohnfl(?:ache)?)\s*(?:hs|haus|gebaude)\.?[,]?\s*/,'wohnflache hs ')
      .replace(/[–—]/g,'-').replace(/\s*-\s*/g,'-').trim():'';
     // Keep a suffix in the original label even when a catalogue alias has removed it.
     const building=String(row.originalName||row.name).match(/\b(?:weg|kostenstelle|block|aufgang|hs\.?|haus|gebäude)\s*(\d+(?:\s*[-–]\s*\d+)?|[a-z]\b)|\((tg)\)/iu);
     const area=building?.[1]?.replace(/\s+/g,'').replace('–','-').toLowerCase()||building?.[2]?.toLowerCase()||'';
     return JSON.stringify([row.block,ocrNorm(row.name),scope,area]);
    }
    function ocrCents(value){
     return typeof value==='string'&&/^[-−]?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/.test(value)
      ?Math.round(parseGermanNumber(value)*100):null;
    }
    function ocrAllocationCheck(row){
     if(row.external||row.key==='Direktzuordnung'||!row.key)return null;
     const quantity=/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/u;
     if(!quantity.test(row.base)||!quantity.test(row.part))return null;
     const total=ocrCents(row.total),share=ocrCents(row.share);
     const base=parseGermanNumber(row.base),part=parseGermanNumber(row.part);
     if(total===null||share===null||base<=0||part>base)return null;
     const expected=Math.round(total*part/base);
     return {expected,difference:share-expected};
    }
    function ocrSectionAmounts(rows){
     return ['total','share'].map(field=>{
      const amounts=rows.filter(row=>field!=='share'||!row.refundTotalCandidate).map(row=>ocrCents(row[field]));
      return amounts.includes(null)?null:amounts.reduce((sum,value)=>sum+value,0);
     });
    }
    function reconcileOcrArithmetic(rows,references){
     const result=rows.slice(),corrections=[];
     for(const [block,values] of Object.entries(references)){
      if(!['einnahmen','umlagefaehig','nicht_umlagefaehig','ruecklage'].includes(block))continue;
      const indexes=rows.flatMap((row,index)=>row.block===block?[index]:[]);
      const changes=[];
      const group=indexes.map(index=>{
       const next={...rows[index]};
       const start=changes.length;
       function correct(field,value,hint){
        changes.push({row:next.name,field,from:next[field]||hint,to:value,block,source:'OCR-Zellen und Bereichssumme',
         reason:'Der erkannte Zahlenwert ist mit den Belegbeträgen des Bereichs vereinbar'});
        next[field]=value;
       }
       if(next.uncertainTotal&&/^[„“]/.test(next.uncertainTotal)){
        correct('total',next.uncertainTotal.replace(/^[„“]/,'-'),next.uncertainTotal);
        delete next.uncertainTotal;
       }
       if(next.external||!next.key||!next.part)return next;
       const base=next.base||next.uncertainBase?.replace(/,(?=\d{3}(?:,|\.))/g,'.');
       const denominator=parseGermanNumber(base),part=parseGermanNumber(next.part);
       if(denominator<=0||part<=0||part>denominator)return next;
       const expected=Math.round(Math.abs(parseGermanNumber(next.total)*part/denominator)*100);
       if(next.uncertainShare&&/^\d+$/.test(next.uncertainShare)&&Number(next.uncertainShare)===expected){
        const share=(parseGermanNumber(next.total)<0?-expected:expected)/100;
        correct('share',share.toFixed(2).replace('.',','),next.uncertainShare);
        delete next.uncertainShare;
       }else if(ocrCents(next.total)>0&&ocrCents(next.share)<0&&Math.abs(ocrCents(next.share))===expected){
        correct('total','-'+next.total,'');
       }
       if(!next.base&&next.uncertainBase&&Math.abs(ocrCents(next.share))===expected){
        correct('base',base,next.uncertainBase);
        delete next.uncertainBase;
       }
       if(changes.length>start&&next.key&&next.total&&next.share&&!next.uncertainTotal&&!next.uncertainShare&&!next.uncertainBase)next.unresolved=!!next.scoped;
       return next;
      });
      const expected=values.map(ocrCents);
      if(!changes.length||expected.includes(null)||!ocrSectionAmounts(group).every((value,i)=>value===expected[i]))continue;
      indexes.forEach((index,i)=>{result[index]=group[i];});
      corrections.push(...changes);
     }
     return {rows:result,corrections};
    }
    function reconcileAnnualMonthlyRows(rows,references,readings,text=''){
     const expected=ocrCents(references.all?.[0]);
     if(expected===null||ocrSectionAmounts(rows)[0]===expected)return {rows,corrections:[]};
     const candidates=new Map();
     let resolvedFragments=[];
     for(const source of [rows,...readings]){
      const ids=source.map(ocrRowIdentity);
      if(new Set(ids).size!==ids.length||rows.some(row=>!ids.includes(ocrRowIdentity(row))))continue;
      const updated=source.map(row=>{
       if(row.refundEvidence&&row.refundTotalCandidate)return {...row,total:row.unplacedAmount,refundEvidence:false,unresolved:false};
       const check=ocrAllocationCheck(row);
       if(!check||Math.abs(check.difference)<=2)return row;
       const alternatives=[rows,...readings].flat().filter(candidate=>
        ocrRowIdentity(candidate)===ocrRowIdentity(row)&&candidate.key===row.key&&
        candidate.base===row.base&&candidate.part===row.part&&ocrCents(candidate.share)===ocrCents(row.share)&&
        ocrAllocationCheck(candidate)?.difference===0);
       if(new Set(alternatives.map(candidate=>ocrCents(candidate.total))).size!==1)return row;
       return {...row,total:alternatives[0].total,calculatedShare:ocrCents(row.share),allocationDifference:0};
      });
      if(ocrSectionAmounts(updated.filter(row=>!row.refundEvidence))[0]!==expected)continue;
      if(updated.some(row=>{
       const previous=rows.find(value=>ocrRowIdentity(value)===ocrRowIdentity(row));
       if(row.refundTotalCandidate)return false;
       if(!previous)return ocrAllocationCheck(row)?.difference!==0;
       if(ocrCents(previous.total)===ocrCents(row.total)&&ocrCents(previous.share)===ocrCents(row.share))return false;
       return ocrCents(previous.share)!==ocrCents(row.share)||previous.key!==row.key||previous.base!==row.base||
        previous.part!==row.part||ocrAllocationCheck(row)?.difference!==0||Math.abs(ocrAllocationCheck(previous)?.difference??0)<=2;
      }))continue;
      candidates.set(JSON.stringify(updated.map(row=>[ocrRowIdentity(row),ocrCents(row.total),ocrCents(row.share)]).sort()),updated);
     }
     if(!candidates.size){
      // A text reading may keep all amounts on a line while losing its label.
      // Recover it only when another reading names that exact distribution row.
      const orphans=text.split(/\r?\n/).filter(line=>/^\s*\d/.test(line)).flatMap(line=>
       (annualMonthlyRows('Kostenbezeichnung Gesamtkosten Grundlage Kosten p.a. Kosten p.M\nPrüfposition '+line,[])||[]).map(row=>({...row,fragment:line.trim()})));
      const signature=row=>JSON.stringify([row.key,parseGermanNumber(row.base),parseGermanNumber(row.part),ocrCents(row.total),ocrCents(row.share),row.month]);
      const unresolvedRefunds=rows.filter(row=>row.refundEvidence);
      const refund=unresolvedRefunds.length===1?ocrCents(unresolvedRefunds[0].unplacedAmount):null;
      const byEvidence=new Map();
      for(const row of readings.flat()){
       if(!row.month||row.monthlyMismatch||ocrAllocationCheck(row)?.difference!==0||
        rows.some(existing=>ocrRowIdentity(existing)===ocrRowIdentity(row)||signature(existing)===signature(row)))continue;
       const key=signature(row);
       if(orphans.filter(orphan=>signature(orphan)===key).length!==1)continue;
       if(!byEvidence.has(key))byEvidence.set(key,new Map());
       byEvidence.get(key).set(ocrRowIdentity(row),row);
      }
      const added=[...byEvidence.values()].filter(matches=>matches.size===1).map(matches=>[...matches.values()][0]);
      const recovered=[...rows,...added];
      const sum=ocrSectionAmounts(recovered.filter(row=>!row.refundEvidence))[0];
      if(added.length&&sum!==null&&(sum===expected||refund!==null&&expected-sum===refund)){
       const checked=recovered.map(row=>row===unresolvedRefunds[0]&&row.refundTotalCandidate&&expected-sum===refund
        ?{...row,total:row.unplacedAmount,refundEvidence:false,unresolved:false}
        :row);
       candidates.set('orphanRows',checked);
       const recoveredKeys=new Set(added.map(signature));
       resolvedFragments=orphans.filter(row=>recoveredKeys.has(signature(row))).map(row=>row.fragment);
      }
     }
     if(candidates.size!==1)return {rows,corrections:[]};
     const result=[...candidates.values()][0];
     const corrections=result.flatMap(row=>{
      const previous=rows.find(value=>ocrRowIdentity(value)===ocrRowIdentity(row));
      if(ocrCents(previous?.total)===ocrCents(row.total))return [];
      return [{row:row.name,field:previous?'total':'Position',from:previous?.total||'',to:row.total,source:'OCR-Tabellenzeilen und WEG-Summe',reason:row.refundTotalCandidate?'Position der Erstattung und WEG-Summe bestätigt':'Betragszeile und Verteilungsrechnung abgeglichen'}];
     });
     return {rows:result,corrections,resolvedFragments};
    }
    function reconcileOcrSections(rows,references,readings){
     const result=rows.slice(),corrections=[];
     for(const block of ['einnahmen','umlagefaehig','nicht_umlagefaehig','ruecklage']){
      const ref=references[block]?.map(ocrCents);
      if(!ref||ref.includes(null))continue;
      const indexes=result.flatMap((row,index)=>row.block===block?[index]:[]);
      const current=indexes.map(index=>result[index]);
      if(ocrSectionAmounts(current).every((value,i)=>value===ref[i]))continue;
      const candidates=new Map();
      for(const {model,rows:alternate,references:other} of readings){
       if(!other[block]?.every((value,i)=>ocrCents(value)===ref[i]))continue;
       const group=alternate.filter(row=>row.block===block);
       if(group.length<current.length||!ocrSectionAmounts(group).every((value,i)=>value===ref[i]))continue;
       const byIdentity=new Map(group.map(row=>[ocrRowIdentity(row),row]));
       const currentIds=new Set(current.map(ocrRowIdentity));
       if(byIdentity.size!==group.length||currentIds.size!==current.length)continue;
       const changes=[];
       let valid=true;
       for(const row of current){
        const next=byIdentity.get(ocrRowIdentity(row));
        if(!next||(row.account&&next.account&&row.account!==next.account)||
         (row.key&&next.key&&row.key!==next.key)||
         ['base','part'].some(field=>row[field]&&next[field]&&parseGermanNumber(row[field])!==parseGermanNumber(next[field]))){
         valid=false;break;
        }
        for(const field of ['total','share']){
         if(ocrCents(row[field])===ocrCents(next[field]))continue;
         changes.push({row:row.name,field,from:row[field]||row[field==='total'?'uncertainTotal':'uncertainShare']||'',to:next[field]});
        }
       }
       const added=group.filter(row=>!currentIds.has(ocrRowIdentity(row)));
       if(!valid||added.some(row=>!row.key||!ocrKnownPosition(row.name)))continue;
       const replacements=current.map(row=>{
        const next=byIdentity.get(ocrRowIdentity(row));
        const updated={...row,total:next.total,share:next.share};
        if(row.uncertainBase&&row.key&&row.key===next.key&&next.base&&next.part&&parseGermanNumber(next.base)>0){
         const normalized=row.uncertainBase.replace(/,(?=\d{3},)/g,'.');
         const expected=parseGermanNumber(next.total)*parseGermanNumber(next.part)/parseGermanNumber(next.base);
         if(parseGermanNumber(normalized)===parseGermanNumber(next.base)&&Math.abs(expected-parseGermanNumber(next.share))<=.015){
          updated.base=next.base;
          changes.push({row:row.name,field:'base',from:row.uncertainBase,to:next.base});
          delete updated.uncertainBase;
         }
        }
        delete updated.uncertainTotal;delete updated.uncertainShare;
        updated.unresolved=!updated.key||updated.scoped||!!updated.uncertainBase||Boolean(
         !updated.external&&updated.base&&updated.part&&parseGermanNumber(updated.base)>0&&
         Math.abs(parseGermanNumber(updated.total)*parseGermanNumber(updated.part)/parseGermanNumber(updated.base)-parseGermanNumber(updated.share))>.015);
        return updated;
       });
       const signature=JSON.stringify([...replacements,...added].map(row=>[ocrRowIdentity(row),row.total,row.share,row.key,row.base,row.part]));
       const entry=candidates.get(signature);
       if(entry)entry.models.add(model);
       else candidates.set(signature,{replacements,added,changes,models:new Set([model])});
      }
      if(candidates.size!==1)continue;
      const {replacements,added,changes,models}=candidates.values().next().value;
      indexes.forEach((index,i)=>{result[index]=replacements[i];});
      result.push(...added);
      const source=[...models].join(', ');
      const reason='Beide Beträge der Bereichssumme stimmen in der unabhängigen Lesung überein';
      corrections.push(...changes.map(change=>({...change,block,source,reason})));
      corrections.push(...added.map(row=>({row:row.name,field:'Position',from:'',to:row.total+' / '+row.share+' €',block,source,reason})));
     }
     return {rows:result,corrections};
    }
    function recoverVerifiedSectionRows(tableRows,references,candidates){
     const rows=tableRows.slice(),recovered=[];
     const cents=v=>Math.round(parseGermanNumber(v)*100);
     for(const [block,ref] of Object.entries(references)){
      if(!['umlagefaehig','nicht_umlagefaehig','ruecklage','einnahmen'].includes(block))continue;
      const current=rows.filter(r=>r.block===block);
      const sums=group=>['total','share'].map(k=>group.reduce((n,r)=>n+cents(r[k]),0));
      const expected=ref.map(cents);
      if(sums(current).every((v,i)=>v===expected[i]))continue;
      const identity=ocrRowIdentity;
      const possible=[];
      for(const candidate of candidates){
       const own=candidate.quality.references[block];
       if(!own||!own.every((v,i)=>cents(v)===expected[i]))continue;
       const group=candidate.rows.filter(r=>r.block===block);
       if(group.length<=current.length||!sums(group).every((v,i)=>v===expected[i]))continue;
       const used=new Set();let valid=true;
       for(const row of current){
        const matches=group.filter(r=>!used.has(r)&&identity(r)===identity(row)&&['total','share'].every(k=>cents(r[k])===cents(row[k])));
        if(matches.length!==1){valid=false;break;}used.add(matches[0]);
       }
       if(!valid)continue;
       const missing=group.filter(r=>!used.has(r));
       if(missing.some(r=>!r.total||!r.share||!r.key||r.uncertainTotal||r.uncertainShare||!ocrKnownPosition(r.name)||group.filter(g=>identity(g)===identity(r)).length!==1))continue;
       possible.push(missing);
      }
      if(!possible.length)continue;
      const signature=group=>JSON.stringify(group.map(r=>[identity(r),r.key,...['total','share','base','part'].map(k=>cents(r[k]))]).sort());
      if(possible.some(group=>signature(group)!==signature(possible[0])))continue;
      for(const row of possible[0]){rows.push({...row,recoveredFromText:true});recovered.push(row);}
     }
     return {rows,recovered};
    }
    function verifyStructuredRows(table,...texts){
     const result={...table,rows:table.rows.map(r=>({...r})),references:{...table.references},issues:[]};
     const readings=texts.filter(Boolean).map(text=>({rows:extractRows(text),quality:assessOcrText(text)}));
     const recovered=recoverVerifiedSectionRows(result.rows,result.references,readings);
     result.rows=recovered.rows;
     // Preserve unmatched cells unless they match exactly a recovered source value.
     for(const row of recovered.recovered){for(const field of ['total','base','part','share']){const index=result.unassigned.findIndex(v=>{const m=String(v).match(/[-−]?\d[\d.,]*/);return m&&row[field]&&parseGermanNumber(m[0])===parseGermanNumber(row[field]);});if(index>=0)result.unassigned=result.unassigned.filter((_,i)=>i!==index);}}
     const candidates=readings.filter(c=>c.quality.checked>0&&!c.quality.issues.some(i=>i.startsWith('Summenabweichung')));
     // Only a fully reconciled reading covering the identical row set can repair empty cells.
     for(const candidate of candidates){
      if(candidate.rows.length!==result.rows.length||!candidate.quality.references.all)continue;
      const used=new Set(),pairs=[];
      for(const row of result.rows){
       const matches=candidate.rows.filter(r=>!used.has(r)&&ocrRowIdentity(r)===ocrRowIdentity(row));
       if(matches.length!==1){pairs.length=0;break;}used.add(matches[0]);pairs.push([row,matches[0]]);
      }
      if(pairs.length!==result.rows.length)continue;
      if(pairs.some(([a,b])=>['total','share'].some(k=>a[k]&&b[k]&&parseGermanNumber(a[k])!==parseGermanNumber(b[k]))))continue;
      const next=pairs.map(([a,b])=>({...a,total:a.total||b.total,share:a.share||b.share,key:a.key||b.key,sourceKey:b.sourceKey||a.sourceKey,base:a.base||b.base,part:a.part||b.part,external:a.external||b.external,unresolved:false}));
      const refs=candidate.quality.references;
      if(Object.entries(refs).some(([block,values])=>['total','share'].some((field,i)=>next.filter(r=>block==='all'||r.block===block).reduce((sum,r)=>sum+Math.round(parseGermanNumber(r[field])*100),0)!==Math.round(parseGermanNumber(values[i])*100))))continue;
      result.rows=next;result.references={...refs};result.reconciled=true;break;
     }
     if(!result.reconciled)result.issues.push(...table.issues.filter(i=>!i.startsWith('Summenabweichung')));
     for(const row of result.rows){if(!row.total)result.issues.push('Gesamtbetrag fehlt: '+row.name);if(!row.key&&!row.external)result.issues.push('Verteilerschlüssel offen: '+row.name);}
     for(const [block,values] of Object.entries(result.references))for(const [i,field] of ['total','share'].entries()){
      const actual=result.rows.filter(r=>block==='all'||r.block===block).reduce((sum,r)=>sum+Math.round(parseGermanNumber(r[field])*100),0);
      if(actual!==Math.round(parseGermanNumber(values[i])*100))result.issues.push('Summenabweichung '+block+' '+field);
     }
     if(!result.references.all)result.issues.push('Endsumme nicht bestätigt');
     result.issues=[...new Set(result.issues)];return result;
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
     if (!files.length||!permitSettlement('import'))return;
     if(!beginBillingIntake()){importStatus.hidden=false;importStatus.textContent=ocrRunning?'Ein Beleg wird bereits verarbeitet.':'Import abgebrochen oder Entwurf konnte nicht gespeichert werden.';return;}
     root.querySelector('[data-page="abrechnung"]').click();
     setEntryMode('upload');setWizardStep(0,true);
     clearImportTransient();
     ocrRunning = true;
     byId('wegUploadButton').disabled = true;
     importStatus.hidden=false;
     importStatus.setAttribute('role','status');
     importStatus.textContent = 'Dateien werden vorbereitet …';
     setImportLogsOpen(false);
     // Yield to the browser so the first status is painted before PDF decoding begins.
     await new Promise(resolve=>setTimeout(resolve,0));
     const startedAt=performance.now();
     let worker, pdfjs;
     const pages = [], pageStarts=[], recognitionLog=[],pageTables=new Map(),pageReadings=new Map(),pageRefundEvidence=new Map();
     const fileInfo=files.map(f=>f.name+' ('+f.size+' Bytes, '+(f.type||'unbekannter Dateityp')+')').join('; ');
     ocrImportAudit={phase:'Datei angenommen',fileInfo,recognitionLog,imported:0,rejected:[],conflicts:0,total:0,share:0};renderOcrImportAudit();saveDraft(notes,'');
     try {
      const failedPaddleVariants=new Set(),deviceProfile=ocrDeviceProfile();
      // Retain at most one Paddle model on capable desktops for this import only.
      // Mobile and unknown/low-memory devices retain the previous release policy.
      const reuseWorkers=deviceProfile.device==='desktop'&&Number(navigator.deviceMemory)>=8&&!(navigator.maxTouchPoints>0);
      let retainedPaddle=null;
      const recognize = async (image,allowEarlyPreview) => {
       const originalImage=image;
       // Decode the original file once, including browser-supported photo formats, and limit pixel memory.
       if(image instanceof Blob){const url=URL.createObjectURL(image);try{const decoded=new Image();decoded.src=url;await ocrDeadline(decoded.decode(),15000,'Bilddekodierung');const factor=boundedOcrScale(decoded.naturalWidth,decoded.naturalHeight,1);const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(decoded.naturalWidth*factor));canvas.height=Math.max(1,Math.round(decoded.naturalHeight*factor));canvas.getContext('2d').drawImage(decoded,0,0,canvas.width,canvas.height);image=canvas;}finally{URL.revokeObjectURL(url);}}
       const ownedCanvas=image instanceof HTMLCanvasElement&&image!==originalImage;
       try{
       let primary='',primaryQuality=null;
       const readings={};pageReadings.set(pages.length,readings);
       const report={primary:'PaddleOCR / ONNX',paddle:'nicht ausgeführt',device:deviceProfile.device,order:deviceProfile.order,variants:{},quality:{},tesseract:'nicht ausgeführt',selected:'offen'};recognitionLog.push(report);
       for(const variant of deviceProfile.order){
        if(failedPaddleVariants.has(variant)){report.variants[variant]='nach vorherigem Fehler übersprungen';continue;}
        const model='PaddleOCR '+(variant==='small'?'Small':'Tiny');
        try{
         importStatus.textContent='Beleginhalte werden erfasst …';
         report.variants[variant]='Modell wird geladen';report.paddle=model+' wird geladen';renderOcrImportAudit();
         if(retainedPaddle&&retainedPaddle!==variant){await releasePaddleEngine(retainedPaddle);retainedPaddle=null;}
         const engine=await loadPaddleEngine(variant);
         retainedPaddle=variant;
         importStatus.textContent='Angaben und Beträge werden gelesen …';
         report.variants[variant]='Bild wird erkannt';renderOcrImportAudit();
         const [result]=await ocrDeadline(engine.predict(image,{textRecScoreThresh:0.3}),90000,model+' Bilderkennung');
         const raw=(result.items||[]).map(item=>item.text).join('\n').slice(0,100000);
         const refundEvidence=annualMonthlyRefundEvidence(result.items||[]);
         if(refundEvidence.length)pageRefundEvidence.set(pages.length,[...(pageRefundEvidence.get(pages.length)||[]),...refundEvidence]);
         const table=structuredWegTable(result.items||[]);if(table){report.tables=report.tables||{};report.tables[variant]=table;}
         const baseline=paddleReadingLines(result.items||[])||raw;
         const reconstructed=paddleAccountLines(result.items||[]);
         importStatus.textContent='Positionen und Summen werden geprüft …';
         const baselineQuality=assessOcrText(baseline,result.items||[]);
         const reconstructedQuality=reconstructed?assessOcrText(reconstructed,result.items||[]):null;
         const useReconstructed=!!reconstructedQuality&&preferOcrQuality(reconstructedQuality,baselineQuality);
         const candidate=useReconstructed?reconstructed:baseline;
         report.reconstruction=report.reconstruction||{};report.reconstruction[variant]={baseline:baselineQuality.rows,accountAnchored:reconstructedQuality?.rows||0,used:candidate!==baseline};
         const quality=useReconstructed?reconstructedQuality:baselineQuality;
         report.quality[variant]=quality;
         report.variants[variant]=candidate.trim()?'Text erkannt':'kein Text erkannt';
         report.paddle=report.variants[variant];report.textBlocks=result.items?.length||0;
         if(candidate.trim()){
          readings[model]=candidate;
          // Prefer the first valid reading; replace only when it has no usable rows or the alternate reconciles sums that the first cannot.
          const better=preferOcrQuality(quality,primaryQuality);
          if(primary&&candidate!==primary)proposals.push({Hinweis:'Abweichende PaddleOCR-Modelle: Beträge mit dem Original vergleichen.',model:variant,text:candidate.slice(0,50000)});
          if(better){primary=candidate;primaryQuality=quality;report.rawPaddle=raw;report.paddleModel=variant;}
         }
         renderOcrImportAudit();
         // On phones keep a balanced plan when only OCR confidence is low.
         if(deviceProfile.device==='smartphone'&&quality.plan&&quality.valid&&quality.checked>0&&quality.issues.length===1&&quality.issues[0]==='Niedrige Erkennungssicherheit'){
          report.tesseract='Plansummen bestätigt, Sichtprüfung empfohlen';report.selected=model;
          report.planConfidenceWarning=true;return candidate;
         }
         if(ocrReadingReady(quality)){
          if(allowEarlyPreview){report.tesseract='bei bestätigten Belegsummen übersprungen';report.selected=model;return candidate;}
          break;
         }
        }catch(error){if(error?.ocrTimeout&&!primaryQuality?.valid)throw error;failedPaddleVariants.add(variant);report.variants[variant]='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);report.paddle=report.variants[variant];renderOcrImportAudit();saveDraft(notes,'');}finally{if(!reuseWorkers||failedPaddleVariants.has(variant)||retainedPaddle!==variant){await releasePaddleEngine(variant);if(retainedPaddle===variant)retainedPaddle=null;}}
        await new Promise(resolve=>setTimeout(resolve,0));
       }
       try{
        importStatus.textContent='Zweitprüfung läuft …';
        if (!worker) {
         report.tesseract='Modell wird geladen';renderOcrImportAudit();
         const engine = await ocrDeadline(loadEngine(),30000,'Tesseract Bibliothek');
         worker = await ocrDeadline(engine.createWorker('deu'),60000,'Tesseract Sprachmodell');
         await worker.setParameters({tessedit_pageseg_mode:engine.PSM.AUTO});
        }
        report.tesseract='Bild wird erkannt';renderOcrImportAudit();
        const data=(await ocrDeadline(worker.recognize(image,{}, {text:true,blocks:true}),90000,'Tesseract Bilderkennung')).data;
        const words=(data.blocks||[]).flatMap(b=>(b.paragraphs||[]).flatMap(p=>(p.lines||[]).flatMap(l=>l.words||[]))).filter(w=>w.bbox&&w.text).map(w=>({text:w.text,score:w.confidence/100,poly:[[w.bbox.x0,w.bbox.y0],[w.bbox.x1,w.bbox.y0],[w.bbox.x1,w.bbox.y1],[w.bbox.x0,w.bbox.y1]]}));
        const refundEvidence=annualMonthlyRefundEvidence(words);
        if(refundEvidence.length)pageRefundEvidence.set(pages.length,[...(pageRefundEvidence.get(pages.length)||[]),...refundEvidence]);
        const structured=paddleReadingLines(words),plain=data.text||'';
        const plainQuality=assessOcrText(plain);
        const structuredQuality=structured&&structured!==plain?assessOcrText(structured):null;
        const useStructured=structuredQuality&&preferOcrQuality(structuredQuality,plainQuality);
        const secondary=useStructured?structured:plain;
        readings.Tesseract=secondary;
        report.rawTesseract=secondary.slice(0,100000);renderOcrImportAudit();
        report.tesseract=secondary.trim()?'Text erkannt':'kein Text erkannt';
        if(!primary){report.quality.tesseract=useStructured?structuredQuality:plainQuality;report.selected='Tesseract';return secondary;}
        report.quality.tesseract=useStructured?structuredQuality:plainQuality;
        // Never combine unverified duplicate rows or silently replace disagreeing amounts.
        let selected=preferOcrQuality(report.quality.tesseract,primaryQuality)?secondary:primary;
        const structuredTable=Object.values(report.tables||{}).sort((a,b)=>a.issues.length-b.issues.length||b.score-a.score||b.rows.length-a.rows.length)[0];
        if(structuredTable&&!primaryQuality?.plan&&!report.quality.tesseract.plan){
          const checked=verifyStructuredRows(structuredTable,primary,plain);
          report.tableEvidence={score:checked.score,features:checked.evidence,columns:checked.columns.map(c=>c.role)};
          const tableQuality={rows:checked.rows.length,checked:Object.keys(checked.references).length,issues:[...checked.issues],valid:checked.rows.length>0&&!!selectWegPages([primary||plain]).length};
          if(checked.unassigned?.length)tableQuality.issues.push('Nicht zugeordnete Betragsfragmente: '+checked.unassigned.length);
          report.quality.table=tableQuality;
          const textQuality=assessOcrText(selected);
          // Geometry alone is not evidence of valid amounts. Never replace a complete,
          // reconciled text result with fewer rows or an unverified table.
          if(tableQuality.checked>0&&tableQuality.rows>=textQuality.rows&&!checked.unassigned?.length&&!tableQuality.issues.some(i=>/Summenabweichung|nicht bestätigt|nicht eindeutig|Zellen prüfen|Gesamtbetrag fehlt|Verteilerschlüssel offen/i.test(i))&&preferOcrQuality(tableQuality,textQuality)){
           pageTables.set(pages.length,checked);report.selected='Tabellenzellen';report.reviewRequired=!!checked.issues.length;return primary||plain;
          }
         }
        const reconciliation=reconcileOcrReadings(primary,plain);
        const reconciliationQuality=reconciliation?assessOcrText(reconciliation):null;
        const reconciled=reconciliationQuality&&preferOcrQuality(reconciliationQuality,assessOcrText(selected))?reconciliation:'';
        if(reconciled){report.quality.reconciled=reconciliationQuality;selected=reconciled;}
        report.selected=reconciled?'PaddleOCR + Tesseract (Summenabgleich)':selected===primary?'PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny'):'Tesseract';
        const alternate=selected===primary?secondary:primary;
        if(primaryQuality?.signature!==report.quality.tesseract.signature)report.reviewRequired=true;
        if(alternate.trim()&&alternate.trim()!==selected.trim())proposals.push({Hinweis:'Abweichende OCR-Zweitlesung: mit dem Original vergleichen.',text:alternate.slice(0,50000)});
        return selected;
       }catch(error){if(worker){const current=worker;worker=null;await ocrDeadline(current.terminate(),5000,'OCR Beenden').catch(()=>{});}if(error?.ocrTimeout&&!primaryQuality?.valid)throw error;report.tesseract='Fehler: '+String(error?.message||error?.name||'Error').slice(0,180);renderOcrImportAudit();if(primary){report.selected='PaddleOCR '+(report.paddleModel==='small'?'Small':'Tiny');return primary;}throw error;}
       }finally{if(ownedCanvas){image.width=0;image.height=0;}if(worker&&!reuseWorkers){const current=worker;worker=null;await ocrDeadline(current.terminate(),5000,'OCR Beenden');}}
      };
      const endpoint = window.nicWegImportEndpoint;
      const proposals = [];
      for (const file of files) {
       pageStarts.push(pages.length);
       if (endpoint) {
        const url = new URL(endpoint, window.location.href);
        if (url.origin !== window.location.origin) throw new Error('Der OCR-Dienst muss zur selben Website gehören.');
        const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        importStatus.textContent = 'Beleginhalte werden erfasst …';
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
        const task=pdfjs.getDocument({data: await file.arrayBuffer(), isEvalSupported:false});
        let pdf;
        try{pdf=await ocrDeadline(task.promise,45000,'PDF öffnen');}catch(error){void task.destroy().catch(()=>{});throw error;}
        try {
         for (let i = 1; i <= pdf.numPages; i++) {
          importStatus.textContent = 'PDF-Seite ' + i + ' von ' + pdf.numPages + ' wird gelesen …';
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const page = await ocrDeadline(pdf.getPage(i),30000,'PDF-Seite öffnen');
          const content = await ocrDeadline(page.getTextContent(),30000,'PDF-Text lesen');
          const embedded = pdfTextLines(content.items);
          if ((selectWegPages([embedded]).length && extractRows(embedded).length)||
           (isIndividualEconomicPlan(embedded)&&ocrReadingReady(assessOcrText(embedded)))) {
           pages.push(embedded);
           page.cleanup();
           continue;
          }
          const natural=page.getViewport({scale:1});
          const viewport = page.getViewport({scale:boundedOcrScale(natural.width,natural.height)});
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const render=page.render({canvasContext: canvas.getContext('2d',{alpha:false}), viewport});
          try{await ocrDeadline(render.promise,45000,'PDF-Bild aufbereiten');pages.push(await recognize(canvas,files.length===1&&pdf.numPages===1));saveDraft(notes,'');}catch(error){render.cancel();throw error;}finally{canvas.width=0;canvas.height=0;page.cleanup();}
         }
        } finally { await ocrDeadline(pdf.destroy(),5000,'PDF schließen'); }
       } else {
        importStatus.textContent = 'Bild ' + (pages.length + 1) + ' wird gelesen …';
        pages.push(await recognize(file,files.length===1));
       }
      }
      importStatus.textContent='Relevante Abrechnungsseiten werden ausgewählt …';
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const selectedPages=selectWegPages(pages,pageStarts);
      const rawText=pages.join('\n\n').slice(0,200000);
      const sourceDocuments=pageStarts.map((start,index)=>pages.slice(start,pageStarts[index+1]).join('\n'));
      const planDocuments=sourceDocuments.filter(isIndividualEconomicPlan);
      if(planDocuments.length){
       const economicPlans=planDocuments.map(readIndividualEconomicPlan);
       if(recognitionLog.some(report=>report.planConfidenceWarning)){
        for(const plan of economicPlans)plan.issues.push('Summen bestätigt. Einzelne Angaben sind unsicher. Bitte mit dem Original vergleichen.');
       }
       if(recognitionLog.some(report=>report.reviewRequired&&Object.values(report.quality).some(quality=>quality.plan))){
        for(const plan of economicPlans)plan.issues.push('OCR-Lesungen weichen voneinander ab. Bitte mit dem Original vergleichen.');
       }
       const rejected=economicPlans.flatMap(plan=>plan.rejected);
       const recognized=economicPlans.reduce((count,plan)=>count+plan.rows.length,0);
       importPanel.hidden=false;
       appendEconomicPlanPreview(importPanel,economicPlans,()=>{renderOcrImportAudit();saveDraft(notes,'');});
       importStatus.textContent='Einzelwirtschaftsplan erkannt. '+recognized+' Planpositionen in der Vorschau.';
       if(planDocuments.length!==sourceDocuments.length)importStatus.textContent+=' Bitte lade die übrigen Abrechnungsdateien einzeln hoch.';
       ocrImportAudit={phase:'Einzelwirtschaftsplan – Planwerte',fileInfo,rawText,recognitionLog,economicPlans,recognized,imported:0,rejected,durationMs:Math.round(performance.now()-startedAt)};
       renderOcrImportAudit();saveDraft(notes,'');
       return;
      }
      const recognized=selectedPages.map((p,i)=>(i&& (p.index!==selectedPages[i-1].index+1||pageStarts.includes(p.index))?'\nNIC_DOCUMENT_BOUNDARY\n':'')+p.text).join('\n\n');
      if(!selectedPages.length){ocrImportAudit={phase:'Keine Einzelabrechnung erkannt',fileInfo,rawText,recognitionLog,imported:0,rejected:pages.flatMap(page=>page.split(/\r?\n/).filter(line=>/\d,\d{2}/.test(line))),conflicts:0,total:0,share:0};renderOcrImportAudit();if(!saveDraft(notes,'')){importStatus.textContent=notes.textContent;return;}importStatus.textContent='Keine eindeutig erkennbare Einzelabrechnung gefunden. Bitte die relevanten Seiten mit Überschrift hochladen.';return;}
      importStatus.textContent='Kostenpositionen und Verteilerschlüssel werden zugeordnet …';
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const rejectedNames=[],extracted=[],corrections=[],documentVerifications=[];
      let documentPages=[];
      const flushDocument=()=>{
       if(!documentPages.length)return;
       const documentText=documentPages.map(page=>page.text).join('\n');
       const rows=[],fragments=[];
       const refundEvidence=documentPages.flatMap(page=>pageRefundEvidence.get(page.index)||[]);
       let textBatch=[];
       const flushText=()=>{
        if(textBatch.length){
         const evidence=textBatch.flatMap(page=>pageRefundEvidence.get(page.index)||[]);
         rows.push(...extractRows(textBatch.map(page=>page.text).join('\n'),fragments,evidence));
        }
        textBatch=[];
       };
       for(const page of documentPages){
        const table=pageTables.get(page.index);
        if(table){flushText();rows.push(...table.rows);fragments.push(...table.unassigned);}
        else textBatch.push(page);
       }
       flushText();
       const quality=assessOcrText(documentText,[],rows);
       const models=new Set(documentPages.flatMap(page=>Object.keys(pageReadings.get(page.index)||{})));
       const alternate=[];
       for(const model of models){
        // Compare an alternate model wherever it ran. Keep the chosen reading
        // on the other pages so sections spanning a page break stay intact.
        const text=documentPages.map(page=>pageReadings.get(page.index)?.[model]||page.text).join('\n');
        if(text===documentText)continue;
        const otherRows=extractRows(text,[],refundEvidence);
        alternate.push({model,rows:otherRows,references:assessOcrText(text,[],otherRows).references});
       }
       const annual=documentText.split(/\r?\n/).some(annualMonthlyHeader)
        ?reconcileAnnualMonthlyRows(rows,quality.references,alternate.filter(reading=>reading.references.all?.[0]===quality.references.all?.[0]).map(reading=>reading.rows),documentText)
        :{rows,corrections:[]};
       const reconciled=reconcileOcrSections(annual.rows,quality.references,alternate);
       const arithmetic=reconcileOcrArithmetic(reconciled.rows,quality.references);
       const year=costStatementYear(documentText);
       extracted.push(...arithmetic.rows.map(row=>classifyImportedCostRow(row,year)));
       corrections.push(...quality.corrections,...annual.corrections,...reconciled.corrections,...arithmetic.corrections);
       for(const fragment of new Set(fragments))if(!annual.resolvedFragments?.includes(fragment))rejectedNames.push(fragment);
       documentVerifications.push(assessOcrText(documentText,[],arithmetic.rows));
       documentPages=[];
      };
      for(const page of selectedPages){
       if(documentPages.length&&(pageStarts.includes(page.index)||page.index!==documentPages.at(-1).index+1))flushDocument();
       documentPages.push(page);
      }
      flushDocument();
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
      const periodIssue=applyOcrBillingPeriod(recognized);
      let imported = 0, conflicts=0;
      // Object mappings are persisted only by the explicit assignment workflow.
      const masterContext=applyOcrMasterContext(recognized,extracted);
      if(periodIssue)masterContext.issues.push(periodIssue);
      // OCR suggestions must never modify saved object mappings before explicit assignment.
      const ocrKeys=new Map(),ambiguous=new Set();
      for(const item of extracted){if(!item.block||!allocationKeys.includes(item.key))continue;const key=ocrRowIdentity(item);if(ocrKeys.has(key)&&ocrKeys.get(key)!==item.key)ambiguous.add(key);ocrKeys.set(key,item.key);}
      for (const item of extracted) {
       if (!item.block||item.auditOnly) continue;
       const existing = reviewRows().find(row => row.dataset.category === item.block &&
        normalizedLabel(valuesOf(row)[0]) === normalizedLabel(item.name) && !row.dataset.ocrValues && !valuesOf(row)[2] && !valuesOf(row)[5]);
       const row = existing || insertPosition(item.block, item.name);
       row.dataset.ocrOriginal=item.originalName;row.dataset.ocrInitial=item.name;row.dataset.ocrValues=JSON.stringify(item);attachWegLabelReview(row);
       if(item.suggestion||item.allocationReview){const input=row.querySelector('.review-position');input.title+=' · '+[item.suggestion?'Vorschlag: '+item.suggestion:'',item.allocationStatus,item.allocationReview].filter(Boolean).join(' · ');flagReviewField(input);}
       const mapKey=item.block+'|'+normalizedLabel(item.name);
       const uncertain=ambiguous.has(ocrRowIdentity(item));
       const effective=item.external?'Direktzuordnung':(!uncertain&&item.key)||(!item.scoped&&defaultObjectKeys.get(mapKey))||'';
       const keyField=row.querySelector('.review-key');keyField.value=effective||'Objektvorgabe';
       const keyConflict=uncertain||(!item.external&&!!effective&&effective!==item.key);
       const reviewNeeded=keyConflict||item.unresolved;
       if(keyConflict)conflicts++;
       if(reviewNeeded){keyField.title='Belegschlüssel: '+(item.sourceKey||item.key||'unbekannt')+'. Bitte prüfen.';flagReviewField(keyField);}
       row.querySelector('.review-base').value = item.base;
       row.querySelector('.review-share').value = item.part;
       if(item.scoped){for(const name of ['base','share']){const field=row.querySelector('.review-'+name);delete field.dataset.autoValue;field.dataset.manualValue='true';}}
       row.querySelector('.review-money').value = item.total;
       if(!item.total||item.uncertainTotal){const money=row.querySelector('.review-money');if(item.uncertainTotal)money.title='Unsicherer Originalbetrag: '+item.uncertainTotal+' – bitte mit dem Beleg abgleichen.';flagReviewField(money);}
       row.querySelector('.review-result').value = item.share;
       if(item.uncertainShare)row.querySelector('.review-result').title='Unsicherer Originalbetrag: '+item.uncertainShare+' – bitte mit dem Beleg abgleichen.';
       delete row.querySelector('.review-result').dataset.calculated;
       for (const [field, value] of [['key',effective],['base',row.querySelector('.review-base').value],['share',row.querySelector('.review-share').value],['result',row.querySelector('.review-result').value]]) {
        if(item.external&&['base','share'].includes(field))continue;
        if (!value || (reviewNeeded && field!=='key')) flagReviewField(row.querySelector('.review-' + field));
       }
       if(item.external){row.dataset.directImported='true';row.querySelector('.review-note').value=(item.sourceKey||'Externe Abrechnung').slice(0,20);applyPositionAllocation(row);}
       imported++;
      }
      importStatus.textContent='Beträge und Belegsummen werden abgeglichen …';
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      updateSubtotals();
      const verification={checked:0,references:{},issues:[],sections:[]};
      for(const q of documentVerifications){
       verification.checked+=q.checked;
       verification.sections.push(...q.sections);
       verification.issues.push(...q.issues);
       if(documentVerifications.length===1)Object.assign(verification.references,q.references);
      }
      verification.issues=[...new Set(verification.issues)];
      const sumsUnconfirmed=!verification.checked||verification.issues.some(issue=>/Summenabweichung|Belegsumme|Gesamtbetrag fehlt/.test(issue))||verification.sections.some(section=>section.difference.includes(null));
      const requiresReview=sumsUnconfirmed||conflicts>0||masterContext.issues.length>0||extracted.some(item=>!item.key||!item.total||!item.share||item.uncertainTotal||item.uncertainShare||item.uncertainBase||item.unresolved||item.scoped||[item.total,item.share].some(v=>validReviewNumber(v)&&parseGermanNumber(v)<=0))||rejectedNames.length>0;
      const phase=sumsUnconfirmed?'Prüfung erforderlich – Belegsummen nicht bestätigt':requiresReview?'Prüfung erforderlich':'abgeschlossen';
      ocrImportAudit={phase,periodFrom:byId('wizardFrom').value,periodTo:byId('wizardTo').value,costRows:extracted.filter(item=>!item.auditOnly).map(item=>({name:item.name,block:item.block||'',share:item.share,allocationStatus:item.allocationStatus,review:[item.allocationReview||'',item.unresolved?'Einzelwerte prüfen':'',item.uncertainShare?'Wohnungsbetrag unsicher':'',!item.key&&!item.external?'Verteilerschlüssel offen':'',(!item.allocationStatus?planCostSuggestion(item.name,item.block).review:'')||''].filter(Boolean).join(' · ')})),durationMs:Math.round(performance.now()-startedAt),reviewRequired:requiresReview,verification,masterContext,fileInfo,rawText,recognitionLog,recognized:extracted.length,corrections,imported,rejected:rejectedNames,conflicts,proposals,total:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.total),0),share:extracted.reduce((sum,item)=>sum+parseGermanNumber(item.share),0)};renderOcrImportAudit();showActualCostOverview(ocrImportAudit);
      importStatus.textContent = selectedPages.length+' von '+pages.length+' Seiten ausgewertet. '+imported + ' Positionen übernommen. Vergleiche Beträge und Zuordnung mit dem Beleg. ' +
       (extracted.length - imported ? (extracted.length - imported) + ' Zeilen ohne eindeutigen Kostenblock stehen im erkannten Belegtext.' : '');
      if(rejectedNames.length)importStatus.textContent+=' '+rejectedNames.length+' nicht zugeordnete Text-/Betragsfragmente. Dies ist nicht die Anzahl fehlender Kostenpositionen. Bitte im erkannten Belegtext prüfen.';
      if(conflicts)importStatus.textContent+=' '+conflicts+' abweichende oder mehrdeutige Verteilerschlüssel bitte prüfen; manuelle Vorgaben bleiben erhalten.';
      if(imported){readBalanceReferences(recognized);for(const [block,values] of Object.entries(verification.references)){if(balanceFields[block])balanceFields[block].forEach(({input},i)=>{input.value=values[i];});}updateBalance();}
      if(sumsUnconfirmed){importStatus.textContent+=' ACHTUNG: Belegsummen nicht bestätigt. Bitte Beträge unter Nebenkosten prüfen.';byId('positionReviewStatus').textContent='Belegsummen nicht bestätigt. Bitte mit dem Original abgleichen.';}
      if(imported)importStatus.textContent+=' Kein gespeichertes Objekt ausgewählt: erkannte Schlüssel gelten zunächst nur für diese Abrechnung.';
      if (imported) {
       const saved = saveDraft(notes, '');
       if (!saved) importStatus.textContent += ' ' + notes.textContent;
       if (saved) {
        const persisted=JSON.parse(settlementStorage.getItem(storageKey)||'{}');
        if(JSON.stringify(persisted.rows?.map(r=>[r[0],r[1],r[3]?.ocrValues]))!==JSON.stringify(reviewRows().map(row=>[row.dataset.category,valuesOf(row),JSON.parse(row.dataset.ocrValues||'null')]))||persisted.ocrImportAudit?.imported!==imported){importStatus.textContent+=' Speicherkontrolle fehlgeschlagen. Bitte nicht fortfahren.';return;}
        importStatus.textContent+=' Speicherkontrolle erfolgreich.';

        completeWizardStep(0);
        setWizardStep(1,true);
        if(masterContext.object&&masterContext.unit&&billingUnitRecord()?.id===masterContext.unit&&objectByName(byId('objectName').value)?.id===masterContext.object&&!masterContext.issues.length){masterContext.approval=ocrMasterSignature();masterContext.approvedObject=masterContext.object;masterContext.approvedUnit=masterContext.unit;if(!saveDraft(byId('billingMasterStatus'),'')){delete masterContext.approval;showOcrMasterAssignment();}}
        renderMasterOverview(true);
        if(requiresReview)settlementNotice('Der Beleg ist eingelesen und du kannst direkt weiterarbeiten, solltest aber die markierten Angaben am Original prüfen.',{title:'Hinweis zum Belegimport'});
       }
      }
     } catch (error) {
      importStatus.textContent = error?.ocrTimeout?'Die Verarbeitung wurde wegen einer Zeitüberschreitung beendet. Bitte versuche es mit einzelnen PDF-Seiten.':'Der Beleg konnte nicht vollständig eingelesen werden. Bitte prüfe die Datei und versuche es erneut oder erfasse die Angaben manuell.';
      if(typeof window.NICNotice==='function')settlementNotice(importStatus.textContent,{title:'Belegimport nicht abgeschlossen'});
      ocrImportAudit={...(ocrImportAudit||{imported:0,rejected:[],conflicts:0,total:0,share:0}),phase:'Fehlgeschlagen',error:String(error?.message||error?.name||error),recognitionLog};renderOcrImportAudit();saveDraft(notes,'');
     } finally {
      try { if(worker)await ocrDeadline(worker.terminate(),5000,'OCR Beenden').catch(()=>{});for(const variant of [...paddleEnginePromises.keys()])await releasePaddleEngine(variant).catch(()=>{}); }
      finally { ocrRunning = false; byId('wegUploadButton').disabled = false; }
     }
    }
    function dispatchBillingFiles(files){
     if(!files?.length)return;
     const tables=files.filter(file=>/\.(xlsx|csv|zip)$/i.test(file.name));
     const documents=files.filter(file=>/\.(pdf|jpe?g|png|webp|bmp|tiff?)$/i.test(file.name)||file.type.startsWith('image/')||file.type==='application/pdf');
     if(tables.length===1&&files.length===1){void readBillingTable(tables[0]);return;}
     if(documents.length===files.length){void readWegFiles(documents);return;}
     importStatus.hidden=false;importStatus.textContent='Bitte eine Excel-, CSV- oder ImmoCheck-ZIP-Datei oder zusammengehörige PDF-/Bilddateien auswählen. Unterschiedliche Importarten bitte getrennt einlesen.';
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
    const contactNoteIndex = companyIndex + 1;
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
     ['tenantContact','Mieter/in'], ['billingUnitTenant','Mieter/in'],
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
     `;
    contactCard.append(tenancyPanel);
    const contactArchiveGroup=document.createElement("details");
    contactArchiveGroup.className="billing-group contact-detail-group";
    contactArchiveGroup.innerHTML='<summary>Abrechnungen</summary><div id="tenantSettlementHistory"></div>';
    contactArchiveGroup.hidden=true;
    contactCard.append(contactArchiveGroup);
    const contactNoteGroup=document.createElement('details');
    contactNoteGroup.className='billing-group contact-detail-group';
    contactNoteGroup.innerHTML='<summary>Notiz</summary><div class="field"><label for="contactInternalNote">Interne Notiz</label><textarea id="contactInternalNote" maxlength="200" rows="3" placeholder="Allgemeine Notiz zum Kontakt …"></textarea><span class="muted" id="contactNoteCount">0 / 200 Zeichen</span></div>';
    const contactDocumentsGroup=document.createElement('details');
    contactDocumentsGroup.className='billing-group contact-detail-group';
    contactDocumentsGroup.innerHTML='<summary>Dokumente</summary><div id="contactDocumentList"></div><div class="contact-document-actions"><button type="button" class="btn settlement-highlight" id="contactDocumentUpload">Dokument hochladen</button></div><input type="file" id="contactDocumentFile" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.txt"><p class="muted" id="contactDocumentStatus" role="status"></p>';
    contactCard.append(contactDocumentsGroup,contactNoteGroup);
    const contactDocumentList=byId('contactDocumentList'),contactDocumentFile=byId('contactDocumentFile'),contactDocumentUpload=byId('contactDocumentUpload'),contactDocumentStatus=byId('contactDocumentStatus');
    const contactDocumentMimes={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',txt:'text/plain'};
    let contactDocumentGeneration=0,contactDocumentBusy=false;
    const contactDocumentTransaction=(mode,op)=>privateDocumentTransaction('contactdocs',mode,op);
    function contactDocumentScope(index){
      return index!==null&&contacts[index]&&privateSettlementStore&&window.NICAccess?.user?.id===privateSettlementStore.owner;
    }
    async function renderContactDocuments(index){
      const generation=++contactDocumentGeneration;
      contactDocumentList.replaceChildren();
      contactDocumentUpload.disabled=contactDocumentBusy||!contactDocumentScope(index);
      contactDocumentStatus.textContent='';
      if(!contactDocumentScope(index)){contactDocumentStatus.textContent='Bitte zuerst anmelden und den Kontakt speichern.';return;}
      try{
        const records=(await contactDocumentTransaction('readonly',store=>store.getAll())).filter(r=>r.contactId===String(index));
        if(generation!==contactDocumentGeneration)return;
        if(!records.length)contactDocumentList.textContent='Keine Dokumente hinterlegt.';
        for(const record of records){
          const row=document.createElement('div');row.className='contact-row';
          const link=action(record.name+' · '+new Date(record.createdAt).toLocaleDateString('de-DE'),()=>{
            if(!permitSettlement('download')||!contactDocumentScope(index)||editingContact!==index)return;
            const url=URL.createObjectURL(record.blob),a=document.createElement('a');a.href=url;a.download=record.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
          });link.className='contact-edit';row.append(link);
          row.append(recordRemoveButton(record.name,async()=>{
            if(!contactDocumentScope(index)||editingContact!==index||contactDocumentBusy||!window.confirm('Dokument wirklich löschen?'))return;
            contactDocumentBusy=true;contactDocumentUpload.disabled=true;
            try{await contactDocumentTransaction('readwrite',store=>store.delete(record.id));}
            catch{settlementNotice('Dokument konnte nicht gelöscht werden.');}
            finally{contactDocumentBusy=false;void renderContactDocuments(editingContact);}
          }));contactDocumentList.append(row);
        }
      }catch{if(generation===contactDocumentGeneration)contactDocumentStatus.textContent='Dokumente konnten nicht geladen werden.';}
    }
    contactDocumentsGroup.addEventListener('toggle',()=>{if(contactDocumentsGroup.open)void renderContactDocuments(editingContact);});
    contactDocumentUpload.addEventListener('click',()=>{if(contactDocumentScope(editingContact)&&!contactDocumentBusy)contactDocumentFile.click();});
    contactDocumentFile.addEventListener('change',async()=>{
      const file=contactDocumentFile.files[0],index=editingContact,store=privateSettlementStore;contactDocumentFile.value='';
      if(!file||!contactDocumentScope(index)||contactDocumentBusy)return;
      const mime=contactDocumentMimes[file.name.split('.').pop().toLowerCase()];
      if(!mime||!file.size||file.size>12000000){contactDocumentStatus.textContent='Ungültige Datei oder größer als 12 MB.';return;}
      contactDocumentBusy=true;contactDocumentUpload.disabled=true;contactDocumentStatus.textContent='Dokument wird gespeichert …';
      try{
        await store.flush();
        if(store!==privateSettlementStore||!contactDocumentScope(index)||editingContact!==index)throw Error('Kontakt gewechselt.');
        const record={id:modelId(),contactId:String(index),name:file.name,createdAt:new Date().toISOString(),blob:file.slice(0,file.size,mime)};
        await contactDocumentTransaction('readwrite',db=>db.add(record));
        contactDocumentBusy=false;await renderContactDocuments(editingContact);
      }catch(e){contactDocumentStatus.textContent=e.message||'Dokument konnte nicht gespeichert werden.';}
      finally{contactDocumentBusy=false;contactDocumentUpload.disabled=!contactDocumentScope(editingContact);}
    });
    const contactInternalNote=byId('contactInternalNote');
    const updateNoteCount=()=>{byId('contactNoteCount').textContent=contactInternalNote.value.length+' / 200 Zeichen';};
    contactInternalNote.addEventListener('input',updateNoteCount);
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
    let contactReturnTarget='',contactReturnUnit='';
    const archiveKey='nic-settlement-archive-v1';
    let settlementArchive=[];
    try{const records=JSON.parse(settlementStorage.getItem(archiveKey)||'[]');if(Array.isArray(records))settlementArchive=records;}catch{}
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
     if(privateSettlementStore)return privateDocumentTransaction('attachments',mode,operation);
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
     if(privateSettlementStore)return privateDocumentTransaction('pdfs',mode,operation);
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
     return encoded+2*Math.ceil(encoded/76)+250000;
    }
    const mailMB=bytes=>(bytes/1000000).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' MB';
    function openHeatingDialog(targetLease, resultStatus){
     const targetYear=byId('wizardYear').value;
     const target=heatingCandidates(targetYear).find(l=>l.id===targetLease.id&&l.unitId===targetLease.unitId&&String(l.tenantId)===String(targetLease.tenantId));
     if(!target){settlementNotice('Bitte Abrechnungsjahr und gespeichertes Mietverhältnis prüfen.');return;}
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     dialog.innerHTML='<h3>Anlagen hinzufügen</h3><p class="muted">Die PDF-Anlagen werden dem ausgewählten Mietverhältnis und Abrechnungsjahr zugeordnet. Empfohlene E-Mail-Größe inklusive Abrechnung und Anlagen: 10 MB; Versandlimit: 15 MB.</p><div class="form-grid"><label class="field full">Abrechnungsjahr<input type="number" min="1900" max="9999" required></label><label class="field full">Mieter/in<select required></select></label></div><input type="file" accept=".pdf,application/pdf" multiple hidden><p role="status"></p><div class="foot-actions"></div>';
     const year=dialog.querySelector('input[type=number]'),select=dialog.querySelector('select'),file=dialog.querySelector('input[type=file]'),status=dialog.querySelector('[role=status]');
     year.value=targetYear;year.readOnly=true;
     select.add(new Option(heatingLeaseLabel(target,targetYear),target.id));select.value=target.id;select.disabled=true;
     const upload=action('PDFs auswählen',()=>{if(year.reportValidity()&&select.reportValidity()){file.value='';file.click();}});upload.classList.add('settlement-highlight');
     let busy=false;
     dialog.querySelector('.foot-actions').append(action('Abbrechen',()=>{if(!busy)dialog.close();}),upload);

     dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     file.addEventListener('change',async()=>{
      const files=[...file.files],y=targetYear,l=heatingCandidates(y).find(x=>x.id===target.id&&x.unitId===target.unitId&&String(x.tenantId)===String(target.tenantId));file.value='';
      if(!files.length||!l||busy)return;
      busy=true;upload.disabled=true;year.disabled=true;select.disabled=true;status.textContent='Anlagen werden gespeichert …';
      try{
       for (const pdf of files) {
        let title, message;
        if(pdf.size>20000000){
         title='PDF ist zu groß';
         message='Die Anlage wurde nicht gespeichert. Verkleinere das PDF auf höchstens 20 MB oder wähle eine andere Datei.';
        }else if(pdf.size<5||await pdf.slice(0,5).text()!=='%PDF-'){
         title='PDF kann nicht gelesen werden';
         message='Die Anlage wurde nicht gespeichert. Öffne die Datei zur Kontrolle oder wähle ein gültiges PDF.';
        }
        if(message){
         status.textContent=message;
         settlementNotice(message,{title,details:pdf.name});
         return;
        }
       }
       if(!heatingCandidates(y).some(x=>x.id===l.id&&String(x.tenantId)===String(l.tenantId)&&x.unitId===l.unitId))throw Error('Mietverhältnis nicht mehr gültig.');
       const existing=(await heatingRecords()).filter(item=>item.year===y&&item.leaseId===l.id&&item.tenantId===String(l.tenantId)&&item.unitId===l.unitId);
       // Attachments can be stored before a statement exists. Rendering an old archive is not an upload prerequisite.
       const base=1000000;
       const estimate=settlementMailSize(base+[...existing.map(item=>item.pdf),...files].reduce((sum,pdf)=>sum+pdf.size,0));
       const estimateText='Voraussichtliche E-Mail-Größe: '+mailMB(estimate)+' (mit 1 MB Reserve für die Abrechnung)';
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
       const confirmed=await heatingRecords();
       if(!records.every(record=>confirmed.some(item=>item.id===record.id&&item.leaseId===record.leaseId&&item.tenantId===record.tenantId&&item.unitId===record.unitId&&item.year===record.year&&item.pdf instanceof Blob&&item.pdf.size===record.pdf.size)))throw Error('Anlagenspeicherung konnte nicht bestätigt werden. Bitte vor erneutem Upload das Archiv prüfen.');
       resultStatus.textContent=records.length===1?'1 PDF-Anlage gespeichert.':records.length+' PDF-Anlagen gespeichert.';
       renderTenantSettlementHistory(editingContact);dialog.close();
      }catch(e){status.textContent=e.message||'PDF konnte nicht gespeichert werden.';}
      finally{busy=false;upload.disabled=false;year.disabled=false;}
     });
     root.append(dialog);dialog.showModal();
    }
    function saveSettlementFile(file,name){
     const url=URL.createObjectURL(file),link=document.createElement('a');
     link.href=url;link.download=name;
     document.body.append(link);link.click();link.remove();
     setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    function downloadHeating(record){
     if(permitSettlement('download'))saveSettlementFile(record.pdf,record.name);
    }
    function appendHeatingDocuments(container,records,redraw){
     for(const record of records){
      const row=document.createElement('div');row.className='contact-row';
      const lease=savedLeases.find(l=>l.id===record.leaseId&&String(l.tenantId)===record.tenantId&&l.unitId===record.unitId);
      const unit=savedUnits.find(u=>u.id===record.unitId);
      const object=savedObjects.find(o=>o.id===unit?.objectId);
      const link=action([record.year,object?.fields.propertyName,record.name].filter(Boolean).join(' · '),()=>downloadHeating(record));link.className='contact-edit';
      row.append(link);
      if(redraw)row.append(recordRemoveButton(record.name,async()=>{if(!window.confirm('Anlage '+record.name+' wirklich löschen?'))return;try{await heatingTransaction('readwrite',store=>store.delete(record.id));redraw();}catch{settlementNotice('PDF konnte nicht gelöscht werden.');}}));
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
     if(settlementSending.has(record.id)){settlementNotice('Die Abrechnung wird gerade versendet.');return;}
     if(!window.confirm('Gespeicherte Mieterabrechnung '+record.year+' · '+record.unit+' wirklich löschen? Kontakte, Objekte, Einheiten, Mietverhältnisse und separat gespeicherte Heizkosten-PDFs bleiben erhalten.'))return;
     const next=settlementArchive.filter(r=>r.id!==record.id);
     if(next.length===settlementArchive.length){settlementNotice('Die gespeicherte Abrechnung ist nicht mehr vorhanden.');return;}
     try{settlementStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}
     catch{settlementNotice('Die Abrechnung konnte nicht gelöscht werden.');return;}
     renderTenantSettlementHistory(editingContact);
     notes.textContent='Gespeicherte Abrechnung gelöscht. Ein eventuell vorhandener Entwurf bleibt erhalten.';
     if(redraw)redraw();else if(byId('abrechnungen').classList.contains('active'))renderSettlementList();
    }
    const settlementSending = new Set();
    function canSendArchivedSettlement(record){
     return !record.editing&&Boolean(record.report)&&(record.leaseId?record.tenantId!=null&&record.tenantId!=='':Boolean(record.objectId));
    }
    async function updateArchivedDelivery(record,store,redraw,delivery){
     if(privateSettlementStore!==store)throw Error('Benutzerkonto gewechselt.');
     const entries=JSON.parse(settlementStorage.getItem(archiveKey)||'[]');
     const index=entries.findIndex(item=>item.id===record.id&&item.savedAt===record.savedAt&&!item.editing);
     if(index<0)throw Error('Die Abrechnung wurde inzwischen geändert.');
     const current=entries[index],confirmations=[...(current.mailConfirmations||[])];
     const marking=delivery.sentBy==='user';
     const clearing=!delivery.sentAt;
     if(marking&&current.sentAt)return false;
     if(clearing&&(current.sentBy!=='user'||current.sentAt!==record.sentAt))return false;
     if(delivery.sentAt&&delivery.sentBy!=='user'&&!confirmations.some(entry=>
      entry.sentAt===delivery.sentAt&&entry.sentTo===delivery.sentTo&&entry.sentBy===delivery.sentBy)){
      confirmations.push(delivery);
     }
     entries[index]={...current,...delivery,mailConfirmations:confirmations};
     settlementStorage.setItem(archiveKey,JSON.stringify(entries));
     settlementArchive=entries;
     try{if(store)await store.flush();}
     finally{if(privateSettlementStore===store)redraw();}
     return true;
    }
    async function toggleArchivedManualDelivery(record,redraw){
     if(!record.id||record.editing||settlementSending.has(record.id))return;
     const undo=record.sentBy==='user'&&!!record.sentAt;
     if(record.sentAt&&!undo)return;
     settlementSending.add(record.id);
     try{
      await updateArchivedDelivery(record,privateSettlementStore,redraw,{
       sentAt:undo?null:new Date().toISOString(),sentTo:null,sentBy:undo?null:'user'
      });
     }catch(error){settlementNotice(error.message||'Die Versandmarkierung konnte nicht gespeichert werden.');}
     finally{settlementSending.delete(record.id);}
    }
    function mountSettlementMailPage(page, onCancel){
     const shell=tabs.parentElement;
     const previous=root.querySelector('.settlement-direct-preview[open]');
     if(previous){previous.dataset.mailSuspended='true';previous.close();}
     shell.classList.add('settlement-mail-active');
     pageMenu.element.after(page);
     const heading=page.querySelector('h3');
     heading.tabIndex=-1;
     heading.focus({preventScroll:true});
     page.scrollIntoView({block:'start'});
     const cancelNavigation=()=>onCancel();
     pageButtons.forEach(button=>button.addEventListener('click',cancelNavigation,{capture:true}));
     return (restorePreview=false)=>{
      pageButtons.forEach(button=>button.removeEventListener('click',cancelNavigation,{capture:true}));
      page.remove();shell.classList.remove('settlement-mail-active');
      if(previous){
       delete previous.dataset.mailSuspended;
       if(restorePreview&&previous.isConnected)previous.showModal();else previous.remove();
      }
     };
    }
    function settlementMailSuccess(message,pdf,sentAt){
     const page=document.createElement('section');
     page.className='card settlement-mail-page settlement-mail-success';
     page.setAttribute('aria-labelledby','settlementMailSuccessTitle');
     page.innerHTML='<h3 id="settlementMailSuccessTitle">Betriebskostenabrechnung versenden</h3><div class="settlement-mail-success-banner" role="status"><span class="settlement-mail-success-check" aria-hidden="true">✓</span><div><h4>Erfolgreich versendet</h4><p>Die Betriebskostenabrechnung wurde vom Mailserver angenommen.</p></div></div><dl class="settlement-mail-summary"></dl><div class="foot-actions"><button type="button" class="btn settlement-highlight">Zur manuellen Erfassung</button></div>';
     const summary=page.querySelector('dl');
     const date=new Date(sentAt);
     for(const [label,value] of [['Empfänger',message.recipient],['Betreff',message.subject],['Anlagen','PDF-Abrechnung einschließlich archivierter Anlagen · '+mailMB(pdf.size)],['Versandzeit',Number.isNaN(date.getTime())?sentAt:date.toLocaleString('de-DE')],['Status','Versendet']]){
      const row=document.createElement('div'),term=document.createElement('dt'),description=document.createElement('dd');
      term.textContent=label;description.textContent=value;
      if(label==='Status')description.className='settlement-mail-success-status';
      row.append(term,description);summary.append(row);
     }
     const unmount=mountSettlementMailPage(page,()=>unmount());
     page.querySelector('button').addEventListener('click',()=>{
      if(!permitSettlement('manual'))return;
      unmount();startManual();
     });
    }
    function settlementMailDialog(record, recipient, user, pdf, modes, personalReplyReady, connection, defaultCc, previewOnly=false, alternateRecipient='') {
     const dialog=document.createElement('section');
     dialog.className='card settlement-mail-page settlement-mail-dialog';
     dialog.setAttribute('aria-labelledby','settlementMailTitle');
     dialog.innerHTML=`<h3 id="settlementMailTitle">Abrechnung per E-Mail versenden</h3>
      <form class="form-grid">
       <p class="full" data-mail-standard-reply hidden>E-Mail-Versand derzeit nicht verfügbar. Bitte E-Mail-Konfiguration in den Einstellungen prüfen.</p>
       <label class="field full" data-central-mail><strong>Absendername</strong><input name="fromName" required maxlength="120"></label>
       <div class="field full" data-reply-info><strong>Antwortadresse</strong><span data-reply-value></span></div>
       <label class="field full"><strong>Empfänger</strong><input name="recipient" type="email" required></label>
       <label class="field full"><strong>CC</strong><input name="cc" type="email" multiple></label>
       <label class="field full">Betreff<input name="subject" required maxlength="160"></label>
       <label class="field full settlement-mail-message">Nachricht<textarea name="message" rows="5" required maxlength="8000"></textarea></label>
       <p class="full" data-mail-attachment></p>
       <div class="foot-actions full"><button type="button" class="btn" data-mail-cancel>Abbrechen</button><button type="submit" class="btn settlement-highlight">Versenden</button></div>
      </form>`;
     const form=dialog.querySelector('form');
     form.elements.fromName.value=[user?.first_name,user?.last_name].filter(Boolean).join(' ');
     const method=defaultMailMethod(privateSettlementStore);
     const replyTo=method==='account'?(connection?.email||''):(user?.mailReplyTo||user?.email||'');
     form.querySelector('[data-reply-value]').textContent=replyTo;
     form.elements.recipient.value=recipient;
     if(alternateRecipient&&alternateRecipient!==recipient){
      const addresses=document.createElement('datalist');
      addresses.id='settlementMailRecipientOptions';
      addresses.append(new Option('E-Mail meines Nutzerkontos',alternateRecipient),new Option('E-Mail des Vermieterkontakts',recipient));
      form.elements.recipient.setAttribute('list',addresses.id);
      form.append(addresses);
     }
     form.elements.subject.value=['Betriebskostenabrechnung '+record.year,record.objectName].filter(Boolean).join(' – ').replace(/[\r\n\x00]/g,' ').slice(0,160);
     form.elements.message.value=`Guten Tag${record.leaseId&&record.tenantName?' '+record.tenantName:''},

anbei erhalten Sie Ihre Betriebskostenabrechnung für den Zeitraum ${String(record.periodStart||'').split('-').reverse().join('.')} bis ${String(record.periodEnd||'').split('-').reverse().join('.')}.

Bei Rückfragen stehe ich Ihnen gerne zur Verfügung.

Mit freundlichen Grüßen

${form.elements.fromName.value}`;
     const submit=form.querySelector('[type=submit]');
     const testRecipient=method==='account'?connection?.testRecipient:'';
     const ready=!previewOnly&&modes.includes(method)&&(method==='account'?connection?.deliveryReady:personalReplyReady);
     submit.disabled=!ready;
     if(testRecipient){form.elements.recipient.value=testRecipient;form.elements.recipient.readOnly=true;}
     form.querySelector('[data-central-mail]').hidden=method!=='central';
     form.elements.fromName.required=method==='central';
     form.querySelector('[data-mail-standard-reply]').hidden=ready||previewOnly;
     const copiesAllowed=!testRecipient&&window.NICSettings?.current?.access?.mailLimits?.allowCopies!==false;
     form.elements.cc.closest('label').hidden=!copiesAllowed;
     form.elements.cc.disabled=!copiesAllowed;
     const automaticBcc=defaultCc&&copiesAllowed&&method==='central'?replyTo:'';
     dialog.querySelector('[data-mail-attachment]').textContent='PDF-Abrechnung einschließlich archivierter Anlagen · '+mailMB(pdf.size);
     if(previewOnly){
      const notice=document.createElement('p');
      notice.className='full settlement-mail-preview-notice';
      notice.textContent='Dies ist eine Testvorschau. Der E-Mail-Versand ist hier deaktiviert.';
      form.prepend(notice);
     }
     return new Promise(resolve=>{
      let result=null;
      let unmount;
      const finish=(restore=false)=>{unmount(restore);resolve(result);};
      dialog.querySelector('[data-mail-cancel]').addEventListener('click',()=>finish(true));
      form.addEventListener('submit',event=>{
       event.preventDefault();
       if(submit.disabled)return;
       const fields=Object.fromEntries(new FormData(form));
       result={...fields,method,bcc:automaticBcc,expectedReplyTo:replyTo};
       finish();
      });
      unmount=mountSettlementMailPage(dialog,()=>finish());
      const messageField=form.elements.message;
      const grow=()=>{messageField.style.height='auto';messageField.style.height=(messageField.scrollHeight+messageField.offsetHeight-messageField.clientHeight)+'px';};
      messageField.addEventListener('input',grow);
      const observer=new ResizeObserver(()=>{const width=messageField.clientWidth;if(width!==lastWidth){lastWidth=width;grow();}});
      let lastWidth=messageField.clientWidth;
      observer.observe(messageField);
      const originalUnmount=unmount;
      unmount=restore=>{observer.disconnect();originalUnmount(restore);};
      grow();
     });
    }
    async function sendArchivedSettlement(record,redraw) {
     if(!permitSettlement('share'))return;
     if(settlementSending.has(record.id))return;
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current || current.editing || current.savedAt!==record.savedAt){settlementNotice('Die Abrechnung wurde geändert. Bitte erneut auswählen.');return;}
     const role=current.leaseId?'Mieter/in':'Vermieter/in';
     const objectOwner=savedObjects.find(object=>object.id===current.objectId)?.fields.objectLandlord;
     const recipientIds=current.leaseId?[current.tenantId]:[current.editData?.fields?.billingLandlord,objectOwner];
     const recipient=recipientIds.map(id=>contacts[id]).flatMap(contact=>
      contact?.[0]===role&&String(contact[4]||'').trim()?[String(contact[4]).trim()]:[])[0]||'';
     const store=privateSettlementStore;
     settlementSending.add(record.id);
     try {
      const access=window.NICAccess;
      if(access?.init && await access.init()===false){
       const pdf=await archivedPdf(current);
       await settlementMailDialog(current,recipient,null,pdf,[],false,null,false,true);
       return;
      }
      const mail=access.settlementMail;
      const session=await mail.status();
      const user=session.csrf&&session.user?.id?session.user:null;
      const owner=store?.owner||user?.id;
      if((store&&user?.id!==owner)||privateSettlementStore!==store)throw Error('Benutzerkonto gewechselt.');
      const providers=settlementOAuthProviders(session);
      const connection=settlementOAuthConnection(session,providers);
      const modes=[];
      const unavailableModes=[];
      if(user&&!settlementMailMethodHidden('central'))modes.push('central');
      if(user&&!settlementMailMethodHidden('account')){
       (connection?.deliveryReady===true?modes:unavailableModes).push('account');
      }
      if(!modes.length&&!unavailableModes.length)throw Error(user?'E-Mail-Versand ist deaktiviert.':'Bitte zuerst anmelden.');

      if(store)await store.flush();
      const pdf=await archivedPdf(current);
      const mailSize=settlementMailSize(pdf.size);
      const post=(route,body)=>mail.request(route,body,session);
      const accountEmail=String(user?.email||'').trim();
      const message=await settlementMailDialog(current,recipient||(!record.leaseId?accountEmail:''),user,pdf,modes,
       session.settlementMailPersonalReplyReady===true,connection,defaultCcEnabled(store),false,!record.leaseId?accountEmail:'');
      if(!message)return;
      if(mailSize>settlementMailLimit)throw Error('Die E-Mail einschließlich Abrechnung und Anlagen ist '+mailMB(mailSize)+' groß. Das Versandlimit beträgt 15 MB. Bitte verkleinere deine PDF-Anlagen.');
      const largeMailConfirmed=mailSize>settlementMailWarning;
      if(largeMailConfirmed&&!window.confirm('Die E-Mail ist voraussichtlich '+mailMB(mailSize)+' groß und überschreitet die empfohlenen 10 MB. Bitte verkleinere die Anlagen, um eine Ablehnung zu vermeiden. Trotzdem versenden?'))return;
      if(privateSettlementStore!==store||(store&&window.NICAccess?.user?.id!==owner))throw Error('Benutzerkonto gewechselt.');
      if(!permitSettlement('share',false)||settlementMailMethodHidden(message.method))throw Error('E-Mail-Versand wurde deaktiviert.');
      const result=await post('settlement-send',{owner,...message,attempt:crypto.randomUUID(),pdfId:current.pdfId,savedAt:current.savedAt,largeMailConfirmed});
      const oauthDelivery=message.method==='account';
      if((oauthDelivery?result.providerAccepted:result.smtpAccepted)!==true||typeof result.sentAt!=='string')throw Error(result.error||'Der Versand konnte nicht bestätigt werden.');
      try { await updateArchivedDelivery(current,store,redraw,{sentAt:result.sentAt,sentTo:message.recipient,sentBy:oauthDelivery?'oauth':'smtp'}); }
      catch { throw Error('Der Mailserver hat die Abrechnung angenommen. Der Archivstatus konnte nicht bestätigt werden.'); }
      settlementMailSuccess(message,pdf,result.sentAt);
     }catch(error){settlementNotice(error.message||'Der Versand konnte nicht bestätigt werden.');}
     finally{settlementSending.delete(record.id);}
    }
    const printIcon = '<path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6zM6 12h1"/>';
    const archiveDownloadIcon = '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>';
    const sendIcon = '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>';
    const archiveConfirmIcon='<path d="M5 12l4 4L19 6"/>';
    const archiveUndoIcon='<path d="M9 10H4V5m0 5 4-4a7 7 0 1 1 0 11"/>';
    const archivePencilIcon='<path d="m16 3 5 5M4 20l4-1 13-13a2 2 0 0 0-4-4L4 15z"/>';
    function archiveEditData(unit) {
     const saved=JSON.parse(settlementStorage.getItem(storageKey)||'{}');
     const leases=savedLeases.filter(lease=>lease.unitId===unit.id);
     const keys=leases.map(settlementPaymentKey);
     const rows=reviewRows(),relevant=timeRelevantRows();
     const distribution=yearlyPositions(billingTimeline()||[]);
     return {fields:Object.fromEntries(draftFields.filter(field=>field.closest('#abrechnung')).map(field=>[field.id,field.value])),
      contactSnapshot:archiveContacts(savedObjects.find(o=>o.id===unit.objectId),leases),
      resolvedKeys:rows.map(resolvedAllocationKey),
      timeMethods:rows.map(row=>timeRow(row,null).method),
      distributions:rows.map(row=>distribution[relevant.indexOf(row)]?.shares??null),
      rows:saved.rows,references:saved.references,ocrVerification:saved.ocrImportAudit?.verification||null,manualTemplatePrepared,
      payments:Object.fromEntries(keys.filter(key=>Object.hasOwn(settlementPayments,key)).map(key=>[key,settlementPayments[key]])),
      master:JSON.stringify([savedObjects.find(o=>o.id===unit.objectId),unit,leases])};
    }
    function restorePositionRow(block, values, flagged = [], timing = {}, normalizeNote = false) {
     const row = insertPosition(block, '');
     positionFields.forEach((name,i)=>row.querySelector('.review-'+name).value=name==='key'&&values[i]==='Externe Abrechnung'?'Direktzuordnung':values[i]);
     if(values[1]==='Externe Abrechnung')row.dataset.directImported='true';
     for(const n of ['base','share']){
      const field=row.querySelector('.review-'+n);
      if(timing.autoFields?.includes(n))field.dataset.autoValue=field.value;
      if(timing.manualFields?.includes(n))field.dataset.manualValue='true';
     }
     // Preserve historical allocation metadata without exposing a separate editor.
     if(typeof timing.scope==='string'&&timing.scope)row.dataset.allocationScope=timing.scope.slice(0,120);
     if(timing.calculated)row.querySelector('.review-result').dataset.calculated='true';
     row.dataset.timeBasis=timing.basis||'';row.dataset.timeMethod=timing.method||'';
     if(timing.meter)row.dataset.meter=JSON.stringify(timing.meter);
     if(timing.taxSource)row.dataset.taxSource=timing.taxSource;
     if(timing.directImported)row.dataset.directImported='true';
     if(timing.heatingSource)markHeatingRow(row,timing.heatingSource);
     if(typeof timing.externalTarget==='string')row.dataset.externalTarget=timing.externalTarget;
     row.querySelector('.review-note').value=normalizeNote?(typeof timing.note==='string'?timing.note.slice(0,500):''):(timing.note||'');
     if(timing.ocrOriginal){
      if(timing.ocrValues)row.dataset.ocrValues=JSON.stringify(timing.ocrValues);
      row.dataset.ocrOriginal=timing.ocrOriginal;row.dataset.ocrInitial=timing.ocrInitial||values[0];
      const field=row.querySelector('.review-position');
      if(field.value===row.dataset.ocrInitial){const clean=validateWegPositionName(cleanWegPositionName(field.value),block);if(clean){field.value=wegLabelMatch(clean,block).name;row.dataset.ocrInitial=field.value;}else if(field.value){field.value='';flagReviewField(field);}}
      attachWegLabelReview(row);
     }
     for(const field of flagged)if(positionFields.includes(field))flagReviewField(row.querySelector('.review-'+field));
     if(isDirectImported(row))applyPositionAllocation(row);
     return row;
    }
    function archiveMasterChanges(data,object,unit,leases){
     let snapshot;
     try{snapshot=JSON.parse(data.master);}catch{return null;}
     if(!Array.isArray(snapshot))return null;
     const [oldObject,oldUnit,oldLeases]=snapshot;
     if(!oldObject?.fields||!oldUnit||!Array.isArray(oldLeases)||oldLeases.some(l=>!l?.id))return null;
     const changes=new Map();
     const text=value=>String(value??'').trim();
     const decimal=value=>text(value).replace(/^(\d+)[.,](\d*?)0*$/,(_,n,f)=>f?n+'.'+f:n);
     function compare(before,after,mapping){
      for(const [key,id] of mapping){
       const normalize=/Area|Share|Units|BuildYear/.test(id)?decimal:text;
       if(normalize(before[key])!==normalize(after[key]))changes.set(id,text(after[key]));
      }
     }
     compare(oldObject.fields,object.fields,objectFields);
     compare(oldUnit,unit,[['name','reviewUnit'],['floor','unitLocation'],['area','billingUnitArea'],['objectArea','billingUnitObjectArea'],['share','billingUnitShare']]);
     const {wizardFrom:from,wizardTo:to}=data.fields;
     const relevant=list=>list.filter(l=>l.start<=to&&(!l.end||l.end>=from)).sort((a,b)=>a.start.localeCompare(b.start));
     const previous=relevant(oldLeases),current=relevant(leases);
     function terms(l){
      const periods=(l.periods||[]).filter(p=>p.validFrom<=to&&(!l.end||p.validFrom<=l.end)).sort((a,b)=>a.validFrom.localeCompare(b.validFrom));
      return JSON.stringify(periods.filter((p,i)=>!periods[i+1]||periods[i+1].validFrom>from).map(p=>[p.validFrom,decimal(p.coldRent),decimal(p.operatingCosts),decimal(p.heatingCosts)]));
     }
     // Only the first tenant has individual inputs. Later segments share the timeline.
     for(const lease of current){
      const old=previous.find(l=>l.id===lease.id);
      if(!old||terms(old)!==terms(lease))changes.set('billingTenancySummary',null);
      if(!old)continue;
      for(const [key,id] of [['start','tenantFrom'],['end','tenantTo'],['tenantId','tenantContact']]){
       if(text(old[key])!==text(lease[key]))changes.set(lease===current[0]?id:'billingTenancySummary',null);
      }
     }
     if(previous.some(old=>!current.some(l=>l.id===old.id)))changes.set('billingTenancySummary',null);
     return changes;
    }
    const archiveReviews=new Map();
    // Keep only the contact fields actually used by this billing period.
    function archiveContacts(object,leases,ownerId=byId('billingLandlord').value){
     const read=(id,end)=>id==null||id===''?null:contacts[Number(id)]?.slice(1,end).map(v=>String(v??'').trim())||null;
     return {
      owner:read(ownerId,12),
      manager:read(object?.fields.objectManager,8),
      tenants:leases.filter(leaseIntersectsBillingPeriod).map(l=>({id:l.id,fields:read(l.tenantId,8)}))
     };
    }
    function compareArchiveContacts(data,object,leases,changes){
     const old=data.contactSnapshot;
     if(!old)return;
     const now=archiveContacts(object,leases,changes.get('billingObjectLandlord')??data.fields.billingLandlord??'');
     function compare(before,after,prefix,fallback){
      if(!before||!after){if(before!==after)changes.set(fallback,null);return;}
      before.forEach((value,i)=>{
       if(value!==after[i])changes.set(prefix?prefix+'Field'+(i+1):fallback,null);
      });
     }
     compare(old.owner,now.owner,'billingLandlord','billingLandlord');
     compare(old.manager,now.manager,null,'billingObjectManager');
     const first=leases.filter(leaseIntersectsBillingPeriod).sort((a,b)=>a.start.localeCompare(b.start))[0];
     for(const tenant of now.tenants){
      const previous=old.tenants?.find(t=>t.id===tenant.id);
      if(previous)compare(previous.fields,tenant.fields,first?.id===tenant.id?'tenantContact':null,'billingTenancySummary');
     }
    }
    const archivePaymentChecks=new Set();
    function flagArchiveInput(target,input=target,onReview=()=>{}){
     if(archiveReviews.has(target))return;
     const group=target.closest('.billing-master-group');
     group?.classList.add('archive-review-pending');
     target.classList.add('archive-changed');
     const clear=()=>{
      target.classList.remove('archive-changed');
      target.removeEventListener('input',confirm);
      input.removeEventListener('change',confirm);
      check.remove();
      archiveReviews.delete(target);
      if(!group?.querySelector('.archive-changed'))group?.classList.remove('archive-review-pending');
     };
     const confirm=()=>{clear();onReview();updatePositionOverview();};
     const check=action('Prüfen',()=>{confirm();focusArchiveReview();});
     check.className='contact-edit archive-check';
     check.title='Angabe als geprüft markieren';
     const slot=target.closest('.review-position-row td')?.querySelector('.review-confirmation-slot');
     if(slot){
      slot.append(check);
      slot.closest('td').querySelector('.confirm-review-field')?.addEventListener('click',()=>{
       if(!target.hasAttribute('aria-invalid'))confirm();
      },{once:true});
     }
     else (target.closest('.billing-master-picker,.input-with-unit,.distribution-amount-field')||target).after(check);
     target.addEventListener('input',confirm);
     input.addEventListener('change',confirm);
     archiveReviews.set(target,clear);
    }
    function reviewArchiveCalculations(data,unit,rows){
     const [oldObject,oldUnit,oldLeases]=JSON.parse(data.master);
     const tax=formatAnnualPropertyTax(unit.annualPropertyTax);
     const taxChanged=formatAnnualPropertyTax(oldUnit.annualPropertyTax)!==tax;
     const timeline=billingTimeline()||[];
     const allocations=timeline.length?yearlyPositions(timeline):[];
     const relevant=timeRelevantRows();
     for(const segment of timeline){
      if(!segment.lease)continue;
      const lease=segment.lease,old=oldLeases.find(l=>l.id===lease.id);
      const oldStart=old&&Math.max(dateDay(old.start),dateDay(data.fields.wizardFrom));
      const oldEnd=old&&Math.min(dateDay(old.end||data.fields.wizardTo),dateDay(data.fields.wizardTo));
      if(!old||old.tenantId!==lease.tenantId||oldStart!==segment.start||oldEnd!==segment.end||
         scheduledAdvanceCents(old,oldStart,oldEnd)!==scheduledAdvanceCents(lease,segment.start,segment.end)){
       archivePaymentChecks.add(settlementPaymentKey(lease));
      }
     }
     let hasTax=false;
     rows.forEach((row,i)=>{
      const [block,values]=data.rows[i];
      const name=normalizedLabel(values[0]),current=valuesOf(row);
      const flag=field=>flagArchiveInput(row.querySelector('.review-'+field));
      if(/^grundsteuerb?$/.test(name)){
       hasTax=true;
       if(taxChanged)flag(values[2]||!values[5]?'money':'result');
      }
      if(!positionHasData(row)&&!values.slice(2).some(Boolean))return;
      const mapKey=block+'|'+name;
      const previousKey=data.resolvedKeys?.[i]??oldObject.allocationMapping?.[mapKey]??defaultObjectKeys.get(mapKey)??'';
      if(values[1]==='Objektvorgabe'&&previousKey!==resolvedAllocationKey(row))flag('key');
      for(const index of [2,3,4,5]){
       if(current[index]!==values[index]&&(!current[index]||!values[index]||parseGermanNumber(current[index])!==parseGermanNumber(values[index])))flag(positionFields[index]);
      }
      const previousMethod=data.timeMethods?.[i]??oldObject.timeMapping?.[mapKey];
      if(previousMethod&&!row.dataset.timeMethod&&previousMethod!==timeRow(row,null).method)flag('key');
      const previous=data.distributions?.[i];
      if(previous&&JSON.stringify(previous)!==JSON.stringify(allocations[relevant.indexOf(row)]?.shares))flag('result');
     });
     if(taxChanged&&tax&&!hasTax){
      const row=insertPosition('umlagefaehig','Grundsteuer');
      row.querySelector('.review-key').value='Direktzuordnung';
      flagArchiveInput(row.querySelector('.review-money'));
     }
     updatePositionOverview();
    }

    function clearArchiveReviews(){
     archivePaymentChecks.clear();
     for(const clear of archiveReviews.values())clear();
    }
    function focusArchiveReview(){
     const first=wizardPanels[activeWizardStep]?.querySelector('.archive-changed');
     if(!first)return;
     for(let group=first.closest('details');group;group=group.parentElement.closest('details'))group.open=true;
     const row=first.closest('.review-position-row');
     if(row)setPositionSectionExpanded(row.dataset.category,true);
     first.scrollIntoView({block:'center'});
    }
    function markArchiveChanges(changes){
     for(const id of changes.keys()){
      const input=byId(id==='billingObjectLandlord'?'billingLandlord':id);
      const picker=input.closest('.billing-master-picker')||(id==='billingObjectManager'?input.previousElementSibling:null);
      const target=picker?.hidden?input.closest('.billing-master-group').querySelector('summary'):
       masterDateDisplay.get(id)||picker?.querySelector('.billing-master-trigger:not([hidden])')||picker||input;
      flagArchiveInput(target,input);
     }
     focusArchiveReview();
     const sections=[];
     if(changes.size)sections.push('Stammdaten');
     if(reviewRows().some(row=>row.querySelector('.archive-changed')))sections.push('Positionen');
     if(archivePaymentChecks.size)sections.push('Vorauszahlungen');
     settlementNotice('Stammdaten oder Berechnungsgrundlagen haben sich geändert. Bitte prüfe die markierten Angaben ('+sections.join(', ')+').');
    }
    function editArchivedSettlement(record) {
     if(!permitSettlement('billing'))return;
     const current=settlementArchive.find(item=>item.id===record.id);
     if(!current?.editData){settlementNotice('Für diese ältere Abrechnung sind keine ursprünglichen Bearbeitungsdaten gespeichert.');return;}
     const data=current.editData;
     const unit=savedUnits.find(u=>u.id===current.unitId&&u.objectId===current.objectId);
     const object=savedObjects.find(o=>o.id===current.objectId);
     if(!object||!unit){settlementNotice('Das ursprüngliche Objekt oder die Wohnung fehlt. Bitte stelle die Zuordnung vor der Korrektur wieder her.');return;}
     const leases=savedLeases.filter(l=>l.unitId===unit.id);
     const changes=archiveMasterChanges(data,object,unit,leases);
     if(!changes){settlementNotice('Der ursprüngliche Stammdatenstand ist unvollständig.');return;}
     compareArchiveContacts(data,object,leases,changes);
     if(!window.confirm('Gespeicherte Abrechnung zur Bearbeitung laden? Der aktuelle Erfassungsstand wird ersetzt. Die bisherige PDF-Version bleibt erhalten, die Abrechnungsverknüpfung wird bis zur erneuten Erstellung aufgehoben.'))return;
     invalidateWizardSteps(0);
     completeWizardStep(0);
     root.querySelector('[data-page="abrechnung"]').click();
     archiveDetail.hidden=true;
     previewOverlay.classList.remove('open');
     for(const field of draftFields)if(field.closest('#abrechnung')&&Object.hasOwn(data.fields,field.id))field.value=data.fields[field.id]??'';
     clearArchiveReviews();
     clearImportTransient();
     ocrImportAudit=null;activeOcrLogId=null;
     for(const [id,value] of changes)if(value!==null)byId(id).value=value;
     if(changes.has('billingObjectLandlord'))byId('billingLandlord').value=byId('billingObjectLandlord').value;
     if(changes.size){
      clearBillingLeaseFields();
      byId('tenantContact').value='';
      refreshBillingChoices();
     }
     taxDraftUnit='archive';
     manualTemplatePrepared=data.manualTemplatePrepared===true;
     const originals=JSON.parse(data.master)[2];
     for(const lease of leases){
      if(!originals.some(old=>old.id===lease.id&&String(old.tenantId)===String(lease.tenantId)))continue;
      const key=settlementPaymentKey(lease);
      if(Object.hasOwn(settlementPayments,key)&&settlementPayments[key]!==''&&
         paymentInputCents(String(settlementPayments[key]))!==paymentInputCents(String(data.payments?.[key]??'')))archivePaymentChecks.add(key);
      if(Object.hasOwn(data.payments||{},key))settlementPayments[key]=data.payments[key];
      else delete settlementPayments[key];
     }
     for(const [key,fields] of Object.entries(balanceFields))fields.forEach(({input},index)=>{input.value=data.references?.[key]?.[index]||'';});
     byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row=>row.remove());
     const restored=data.rows.map(([block,values,flagged=[],timing={}])=>restorePositionRow(block,values,flagged,timing));
     renderUnits();renderBillingContacts();updateSubtotals();updateBalance();
     if(!saveDraft(notes,'')){settlementNotice(notes.textContent);return;}
     const next=settlementArchive.map(r=>r.objectId===current.objectId&&r.unitId===current.unitId&&String(r.year)===String(current.year)?{...r,editing:true}:r);
     try{settlementStorage.setItem(archiveKey,JSON.stringify(next));settlementArchive=next;}catch{settlementNotice('Bearbeitungsstatus konnte nicht gespeichert werden.');return;}
     setWizardStep(changes.size?1:2,true);
     if(changes.size)refreshPositionAllocations();
     reviewArchiveCalculations(data,unit,restored);
     if(changes.size||archiveReviews.size||archivePaymentChecks.size)markArchiveChanges(changes);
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
      if(settlementAccess('download')!=='hidden')addControl('', 'Abrechnung drucken', () => {if(permitSettlement('download'))void printSettlementPdf(reportTitle(record),()=>archivedPdf(record));}, printIcon);
      if(settlementAccess('download')!=='hidden')addControl('', 'Gespeichertes PDF mit Anlagen herunterladen', async () => {
       if(!permitSettlement('download'))return;
       try {
        const pdf=await archivedPdf(record);
        await window.NICAccess?.authorizeSettlementPdfDownload?.(record.pdfId);
        downloadHeating({name: reportTitle(record) + '.pdf', pdf});
       } catch (error) { settlementNotice(error.message || 'PDF konnte nicht erstellt werden.'); }
      }, archiveDownloadIcon);
     }
     if (redraw && record) {
      const canSend = canSendArchivedSettlement(record);
      const send = addControl('', 'Abrechnung versenden', () => sendArchivedSettlement(record, redraw), sendIcon);
      send.disabled = !canSend;
      send.hidden=settlementMailMethodHidden('central')&&settlementMailMethodHidden('account');
      if (!canSend) send.title = 'Versand ist für vollständig gespeicherte Abrechnungen verfügbar.';
      {
       const locked=record.sentAt&&record.sentBy!=='user';
       const undo=record.sentBy==='user'&&!!record.sentAt;
       const mark=addControl('',locked?'Bereits per E-Mail versendet':undo?'Versandmarkierung zurücknehmen':'Als versendet markieren',
        ()=>toggleArchivedManualDelivery(record,redraw),undo?archiveUndoIcon:archiveConfirmIcon);
       mark.disabled=!!locked||!!record.editing||!record.id;
       if(record.editing)mark.title='Bitte zuerst die Korrektur abschließen.';
       else if(!record.id)mark.title='Eindeutige Abrechnungskennung fehlt.';
      }
      const remove = recordRemoveButton('Mieterabrechnung ' + record.year, () => deleteArchivedSettlement(record,redraw));
      remove.classList.add('archive-delete');
      controls.append(remove);
     }
     if (controls.childElementCount) row.append(controls);
     container.append(row);
    }
    function settlementStatus(record) {
     return record.editing?'In Bearbeitung':(record.version > 0 ? 'Korrigiert V'+record.version+' · ' : '') + (record.sentAt ? (record.sentBy==='user'?'Versand selbst bestätigt':'Versendet') : 'Nicht versendet');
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
    function showArchivedSettlement(record, direct=false, tenantReports=[], openDialog=null){
     if(!permitSettlement('reports'))return;
     previewOverlay.classList.remove('open');
     const detail=direct?(openDialog||document.createElement('dialog')):archiveDetail;
     if(direct){
      detail.className='card settlement-archive settlement-direct-preview';
      detail.setAttribute('aria-label','PDF-Vorschau '+record.tenantName);
      if(openDialog)detail.replaceChildren();
      else{
       detail.addEventListener('close',()=>{if(!detail.dataset.mailSuspended&& !detail.open)detail.remove();});
       root.append(detail);
      }
     }else{
      root.querySelector('[data-page="abrechnungen"]').click();
      detail.hidden=false;
      detail.replaceChildren();
     }
     const content=direct?document.createElement('div'):detail;
     if(direct){
      content.className='settlement-preview-scroll';
      content.tabIndex=0;
      content.setAttribute('role','region');
      content.setAttribute('aria-label','PDF-Seiten');
      detail.append(content);
     }
     const header=document.createElement('div');header.className='entry-heading archive-preview-heading';
     const closeArchive=action('Schließen',()=>{
      if(direct){detail.close();return;}
      detail.hidden=true;detail.replaceChildren();archivePanel.scrollIntoView({block:'start'});
     });
     closeArchive.className='contact-edit';
     if(direct)closeArchive.autofocus=true;
     header.append(closeArchive);content.append(header);
     if(tenantReports.length>1){
      const index=tenantReports.findIndex(item=>item.id===record.id);
      const navigation=makeImportEl('div',undefined,'settlement-tenant-preview-navigation');
      const move=step=>showArchivedSettlement(tenantReports[index+step],true,tenantReports,detail);
      const previous=action('‹ Vorheriger',()=>move(-1));
      const next=action('Nächster ›',()=>move(1));
      previous.setAttribute('aria-label','Vorheriger Mieter');
      next.setAttribute('aria-label','Nächster Mieter');
      previous.disabled=index===0;
      next.disabled=index===tenantReports.length-1;
      const position=makeImportEl('div');
      position.setAttribute('role','status');
      position.append(makeImportEl('strong',record.tenantName+' · '+(index+1)+' von '+tenantReports.length),
       makeImportEl('small',tenantReportPeriod(record)));
      navigation.append(previous,position,next);
      content.append(navigation);
     }
     if(direct && record.pdfId && canSendArchivedSettlement(record) && settlementAccess('share')!=='hidden' &&
       (!settlementMailMethodHidden('central') || !settlementMailMethodHidden('account'))){
      const send=action('Jetzt senden',()=>sendArchivedSettlement(record,renderSettlementList));
      send.classList.add('settlement-highlight','settlement-preview-send');
      content.append(send);
     }
     if (record.report) {
      const preview=document.createElement('div');
      preview.style.cssText='display:grid;gap:12px;min-width:0;width:100%;';
      preview.textContent='PDF-Vorschau wird geladen …';
      content.append(preview);
      void (async()=>{
       let pdf;
       try{
        const blob=await archivedPdf(record);
        const path='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
        const renderer=await import(path+'pdf.mjs');
        renderer.GlobalWorkerOptions.workerSrc=path+'pdf.worker.mjs';
        pdf=await renderer.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false}).promise;
        if(!preview.isConnected)return;
        preview.replaceChildren();
        for(let i=1;i<=pdf.numPages&&preview.isConnected;i++){
         const page=await pdf.getPage(i);
         const viewport=page.getViewport({scale:1.75});
         const canvas=document.createElement('canvas');
         canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
         canvas.style.cssText='display:block;width:100%;max-width:var(--settlement-pdf-preview-width, 210mm);height:auto;margin:0 auto;background:white;box-shadow:0 1px 5px #0003;';
         canvas.setAttribute('role','img');canvas.setAttribute('aria-label','PDF-Seite '+i+' von '+pdf.numPages);
         await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
         if(preview.isConnected)preview.append(canvas);
         page.cleanup();
        }
       }catch(error){
        if(!preview.isConnected)return;
        preview.replaceChildren(makeImportEl('p',error.message||'PDF-Vorschau konnte nicht geladen werden.','muted'));
        preview.append(...reportPages(record));
       }
       finally{if(pdf)await pdf.destroy();}
      })();
     }
     for(const block of record.blocks||[]){
      const part=document.createElement('div');part.className='archive-block';part.textContent=block;content.append(part);
     }
     const attachments=document.createElement('div');attachments.className='settlement-attachment-note';content.append(attachments);
     if(record.leaseId)void showHeatingAttachments(attachments,x=>x.year===String(record.year)&&x.leaseId===record.leaseId&&x.tenantId===String(record.tenantId)&&x.unitId===record.unitId);
     if(openDialog)closeArchive.focus();
     else if(direct)detail.showModal();
     else detail.scrollIntoView({block:'start'});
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
    const assistantFinish=document.createElement('section');assistantFinish.className='assistant-overview assistant-finish';assistantFinish.hidden=true;archivePanel.append(assistantFinish,archiveHeading,archiveContent);
    let assistantRecordIds=[];
    function tenantReportPeriod(record){
     return [record.periodStart,record.periodEnd].map(date=>String(date||'').split('-').reverse().join('.')).filter(Boolean).join(' bis ');
    }
    function renderAssistantFinish(){
     assistantFinish.replaceChildren();
     const records=assistantRecordIds.map(id=>settlementArchive.find(r=>r.id===id)).filter(Boolean);
     assistantFinish.hidden=!records.length;
     if(!records.length)return;
     const tenants=records.filter(r=>r.leaseId).sort((a,b)=>a.periodStart.localeCompare(b.periodStart));
     const owner=records.find(r=>!r.leaseId);
     assistantFinish.append(
      makeImportEl('p','Schritt 5 von 5 · Prüfen + Senden','mini assistant-finish-progress'),
      makeImportEl('h3','Abrechnung erstellt und gespeichert'),
      makeImportEl('p','✓ Stammdaten · Kosten · Vorauszahlungen vollständig','assistant-ok')
     );
     const selection=document.createElement('select');
     selection.className='assistant-tenant-selection';
     selection.setAttribute('aria-label','Erstellte Mieterabrechnung auswählen');
     const prompt=new Option('Bitte Mieter wählen','');
     prompt.disabled=true;
     selection.add(prompt);
     for(const record of tenants)selection.add(new Option(record.tenantName+' · '+tenantReportPeriod(record),record.id));
     selection.value='';
     const tiles=makeImportEl('div',undefined,'assistant-pair');
     function tile(label,handler){
      const button=action('',handler);
      button.classList.add('assistant-preview-tile');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      svg.innerHTML=previewIcon;
      button.append(svg,makeImportEl('span','Vorschau'),makeImportEl('span',label));
      button.setAttribute('aria-label','Vorschau '+label);
      return button;
     }
     const tenant=tile('Mieter',()=>{
      const record=tenants.length===1?tenants[0]:tenants.find(r=>r.id===selection.value);
      if(record)showArchivedSettlement(record,true,tenants);
     });
     const landlord=tile('Vermieter',()=>{if(owner)showArchivedSettlement(owner,true);});
     tenant.disabled=tenants.length!==1;
     landlord.disabled=!owner;
     selection.addEventListener('change',()=>{tenant.disabled=!selection.value;});
     if(tenants.length>1)assistantFinish.append(selection);
     else if(tenants.length===1)assistantFinish.append(makeImportEl('p',tenants[0].tenantName+' · '+tenantReportPeriod(tenants[0])));
     tiles.append(tenant,landlord);
     const close=action('Zur Abrechnungsübersicht',()=>{assistantRecordIds=[];renderAssistantFinish();});
     close.className='contact-edit assistant-finish-return';
     assistantFinish.append(tiles,close);
    }
    byId('abrechnungen').append(archivePanel,archiveDetail);
    function appendCombinedSettlements(container,records) {
     const groups=new Map();
     for(const record of records){
      const lease=savedLeases.find(item=>item.id===record.leaseId);
      if(!record.pdfId||!record.report||record.editing||!lease||
        String(lease.tenantId)!==String(record.tenantId)||lease.unitId!==record.unitId)continue;
      const key=JSON.stringify([record.objectId,record.tenantId,record.periodStart,record.periodEnd]);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(record);
     }
     for(const group of groups.values()){
      if(group.length<2||new Set(group.map(record=>record.unitId)).size!==group.length)continue;
      const first=group[0];
      const label=[first.tenantName,first.periodStart+' – '+first.periodEnd].join(' · ');
      const button=action('Gemeinsame Abrechnung · '+label,()=>openCombinedSettlement(group));
      button.classList.add('settlement-highlight');container.append(button);
     }
    }
    function openCombinedSettlement(records){
     if(!permitSettlement('billing')||!permitSettlement('download'))return;
     const dialog=makeImportEl('dialog',undefined,'card import-assignment-dialog');
     dialog.append(makeImportEl('h3','Gemeinsame Abrechnung'));
     const options=records.map(record=>{
      const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=true;
      const label=makeImportEl('label',record.unit,'import-row-select');
      label.append(checkbox);dialog.append(label);return {record,checkbox};
     });
     const status=makeImportEl('p');status.setAttribute('role','status');
     const submit=action('Gemeinsame PDF herunterladen',async()=>{
      if(!permitSettlement('billing')||!permitSettlement('download'))return;
      const selected=options.filter(option=>option.checkbox.checked).map(option=>option.record);
      if(selected.length<2){status.textContent='Wähle mindestens zwei Einheiten.';return;}
      submit.disabled=true;
      try{
       const typed=selected.map(record=>{
        if(!settlementArchive.some(current=>current.id===record.id&&current.pdfId===record.pdfId&&!current.editing)){
         throw Error('Eine Abrechnung wurde geändert. Bitte die Auswahl erneut öffnen.');
        }
        const report=restoreReportNode(record.report);
        const summary=report.querySelectorAll('.settlement-totals');
        const amounts=Array.from(summary[0]?.querySelectorAll('dd')||[],element=>cents(element.textContent.trim().replace(/\s*€$/,'')));
        if(summary.length!==1||amounts.length<2||amounts.slice(0,2).some(value=>value===null)){
         throw Error('Die Beträge für '+record.unit+' konnten nicht eindeutig ermittelt werden.');
        }
        return {record,cost:amounts[0],advance:amounts[1]};
       });
       const [{PDFDocument,StandardFonts},...files]=await Promise.all([
        loadSettlementPdfLibrary(),...typed.map(({record})=>archivedPdf(record))
       ]);
       const pdf=await PDFDocument.create();
       const cover=pdf.addPage([595.28,841.89]);
       const font=await pdf.embedFont(StandardFonts.Helvetica);
       const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
       const first=selected[0];
       let y=783;
       const line=(text,weight=font,size=11)=>{
        // Standard PDF fonts have a limited glyph set; the original documents retain their own fonts.
        let encoded='';
        for(const letter of String(text).replace(/CO₂/g,'CO2')){try{weight.encodeText(letter);encoded+=letter;}catch{encoded+='?';}}
        while(encoded.length&&weight.widthOfTextAtSize(encoded,size)>483)encoded=encoded.slice(0,-1);
        cover.drawText(encoded,{x:56,y,size,font:weight});y-=size+12;
       };
       line('Gemeinsame Betriebskostenabrechnung',bold,18);
       line(first.tenantName);line(first.objectName);
       line(first.periodStart+' – '+first.periodEnd);
       const total=typed.reduce((sum,item)=>sum+item.cost,0),advance=typed.reduce((sum,item)=>sum+item.advance,0);
       line('Gesamtkosten: '+germanMoney(total/100),bold);
       line('Vorauszahlungen: '+germanMoney(advance/100));
       line((advance>=total?'Guthaben: ':'Nachzahlung: ')+germanMoney(Math.abs(advance-total)/100),bold);
       line('Enthaltene Einheiten: '+selected.length);
       for(const blob of files){
        const original=await PDFDocument.load(await blob.arrayBuffer());
        for(const page of await pdf.copyPages(original,original.getPageIndices()))pdf.addPage(page);
       }
       if(!dialog.isConnected||!permitSettlement('download',false))return;
       downloadHeating({pdf:new Blob([await pdf.save()],{type:'application/pdf'}),name:'Gemeinsame_Betriebskostenabrechnung_'+first.year+'.pdf'});
       dialog.close();
      }catch(error){status.textContent=error.message||'Die gemeinsame Abrechnung konnte nicht erstellt werden.';}
      finally{submit.disabled=false;}
     });
     submit.classList.add('settlement-highlight');
     const actions=makeImportEl('div',undefined,'foot-actions');
     actions.append(action('Schließen',()=>dialog.close()),submit);
     dialog.append(actions,status);root.append(dialog);
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     dialog.showModal();
    }
    function renderSettlementList(){
     renderAssistantFinish();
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
      appendCombinedSettlements(results,records);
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
     const remove = action('', () => {
      if (!window.confirm('Diese Mietkonditionen entfernen?')) return;
      row.remove();
      if (!rentHistory.childElementCount) addRentPeriod();
      rentHistory.lastElementChild.append(addPeriod);
      addPeriod.focus();
     });
     remove.className = 'contact-delete rent-period-delete';
     remove.innerHTML=deleteIcon;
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
     const isTenant=contactRole.value==='Mieter/in';
     tenancyPanel.hidden = !isTenant||(editingContact!==null&&savedLeases.some(x=>String(x.tenantId)===String(editingContact)));
     contactArchiveGroup.hidden=!isTenant||editingContact===null;
     if(contactArchiveGroup.hidden)contactArchiveGroup.open=false;
     contactLeasePanel.hidden=!isTenant||editingContact===null;
    }
    contactRole.addEventListener('change', syncTenancyPanel);

    function openContact(index = null) {
     cancelDistributionTenant.hidden=true;
     editingContact = index;
     const contact = contacts[index];
     const tenancy = contact?.[contactFields.length];
     contactFields.forEach((field, i) => { field.value = contact?.[i] ?? ''; });
     companyFields.forEach(field => { field.value = contact?.[companyIndex]?.[field.name] ?? ''; });
     companyGroup.open = false;
     contactNoteGroup.open=false;
     contactArchiveGroup.open=false;
     contactLeasePanel.open=false;
     contactDocumentsGroup.open=false;
     contactDocumentGeneration++;contactDocumentList.replaceChildren();contactDocumentUpload.disabled=true;contactDocumentStatus.textContent='';
     contactInternalNote.value=typeof contact?.[contactNoteIndex]==='string'?contact[contactNoteIndex].slice(0,200):'';
     updateNoteCount();
     tenantStart.value = tenancy?.start ?? '';
     tenantEnd.value = tenancy?.end ?? '';
     tenantDeposit.value = tenancy?.deposit === undefined || tenancy.deposit === '' ? '' : Number(tenancy.deposit).toFixed(2);
     rentHistory.replaceChildren();
     for (const period of tenancy?.periods?.length ? tenancy.periods : [{}]) addRentPeriod(period);
     syncTenancyPanel();
     tenancyPanel.querySelectorAll('details').forEach(group=>group.open=false);
     renderTenantSettlementHistory(index);
     renderContactLeases(index);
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

    const contactLeasePanel=document.createElement('details');contactLeasePanel.id='contactLeasePanel';contactLeasePanel.className='billing-group contact-detail-group';contactLeasePanel.hidden=true;contactArchiveGroup.before(contactLeasePanel);
    function renderContactLeases(index){
     contactLeasePanel.replaceChildren();contactLeasePanel.hidden=index===null||contacts[index]?.[0]!=='Mieter/in'||contactRole.value!=='Mieter/in';if(contactLeasePanel.hidden)return;
     const heading=document.createElement('summary');heading.textContent='Mietverhältnisse';contactLeasePanel.append(heading);
     const items=savedLeases.filter(l=>String(l.tenantId)===String(index));
     for(const lease of items){
      const unit=savedUnits.find(u=>u.id===lease.unitId),obj=savedObjects.find(o=>o.id===unit?.objectId);
      const card=document.createElement('article');card.className='card';const h=document.createElement('h4');h.textContent=[obj?.fields?.propertyName,unit?.name,unit?.type].filter(Boolean).join(' · ');
      const p=document.createElement('p');p.textContent=lease.start+' – '+(lease.end||'unbefristet');card.append(h,p);
      for(const period of lease.periods||[]){const info=document.createElement('p');info.className='mini';info.textContent=period.validFrom+' · Kaltmiete '+germanMoney(Number(period.coldRent||0))+' · Betriebskosten '+germanMoney(Number(period.operatingCosts||0))+' · Heizkosten '+germanMoney(Number(period.heatingCosts||0));card.append(info);}
      const edit=action('Bearbeiten',()=>editContactLease(index,lease));edit.className='contact-edit';card.append(edit);contactLeasePanel.append(card);
     }
     const add=action('+ Weiteres Mietverhältnis hinzufügen',()=>editContactLease(index,null));add.className='btn settlement-highlight';contactLeasePanel.append(add);
    }
    function openDistributionTenant() {
     const unit=billingUnitRecord();
     if(!unit || !savePaymentEditors())return;
     const dialog=document.createElement('dialog');
     dialog.className='card import-assignment-dialog';
     dialog.setAttribute('aria-label','Weiteren Mieter zur Abrechnung hinzufügen');
     const title=makeImportEl('h3','Weiteren Mieter zur Abrechnung hinzufügen');
     const tenantLabelField=makeImportEl('label','Vorhandenen Mieter auswählen','field');
     const tenant=document.createElement('select');
     tenant.setAttribute('aria-label','Vorhandenen Mieter auswählen');
     tenant.add(new Option('Mieter auswählen',''));
     contacts.forEach((contact,index)=>{if(contact?.[0]==='Mieter/in')tenant.add(new Option(tenantLabel(index),String(index)));});
     tenantLabelField.append(tenant);
     tenantLabelField.hidden=tenant.options.length===1;
     const leaseLabel=makeImportEl('label','Mietverhältnis','field');
     const lease=document.createElement('select');
     lease.setAttribute('aria-label','Mietverhältnis');
     leaseLabel.append(lease);
     const apply=action('Weiter',()=>{
      if(tenant.value==='')return;
      dialog.close();
      if(lease.value==='__new__')editContactLease(Number(tenant.value),null,'distribution');
      else restoreDistribution('Das gewählte Mietverhältnis ist bereits in der Verteilung enthalten.');
     });
     apply.classList.add('settlement-highlight');
     function updateLeases(){
      lease.replaceChildren(new Option('Neues Mietverhältnis erfassen','__new__'));
      for(const segment of billingTimeline()||[]){
       if(segment.lease && String(segment.lease.tenantId)===tenant.value){
        const date=value=>value.split('-').reverse().join('.');
        lease.add(new Option(date(segmentDate(segment.start))+' bis '+date(segmentDate(segment.end)),segment.lease.id));
       }
      }
      leaseLabel.hidden=tenant.value==='';
      apply.hidden=tenant.value==='';
     }
     tenant.addEventListener('change',updateLeases);
     updateLeases();
     const create=action('Neues Mietverhältnis erfassen',()=>{
      if(!permitSettlement('contacts'))return;
      dialog.close();
      root.querySelector('[data-page="kontakte"]').click();
      if(!byId('kontakte').classList.contains('active'))return;
      openContact();
      contactReturnTarget='distributionTenant';
      contactReturnUnit=unit.id;
      contactRole.value='Mieter/in';
      syncTenancyPanel();
      contactFields[5].closest('details').open=true;
      tenantStart.closest('details').open=true;
      cancelDistributionTenant.hidden=false;
      contactFields[1].focus();
     });
     const actions=makeImportEl('div',undefined,'foot-actions');
     actions.append(action('Abbrechen',()=>dialog.close()),apply);
     dialog.append(title,tenantLabelField,leaseLabel,create,actions);
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     root.append(dialog);
     dialog.showModal();
    }
    function restoreDistribution(message=''){
     cancelDistributionTenant.hidden=true;
     root.querySelector('[data-page="abrechnung"]').click();
     setWizardStep(3);
     byId('assistantDistributionStatus').textContent=message;
     byId('addDistributionTenant')?.focus();
    }
    function leaseIntersectsBillingPeriod(lease){
     return overlaps(lease,{start:byId('wizardFrom').value,end:byId('wizardTo').value});
    }
    function editContactLease(index,existing,fromBilling=false){
     const owner=contacts[index];if(!owner||owner[0]!=='Mieter/in')return;
     const dialog=document.createElement('dialog');dialog.className='card import-assignment-dialog';
     const title=document.createElement('h3');title.textContent=existing?'Mietverhältnis bearbeiten':'Mietverhältnis hinzufügen';dialog.append(title);
     const form=document.createElement('form');form.className='form-grid';dialog.append(form);
     const field=(caption,type,value='')=>{const label=document.createElement('label');label.className='field full';const span=document.createElement('span');span.textContent=caption;const input=document.createElement(type==='select'?'select':'input');if(type!=='select')input.type=type;input.value=value;label.append(span,input);form.append(label);return input;};
     const unit=field('Objekt und Einheit','select');unit.add(new Option('Einheit auswählen',''));
     for(const u of savedUnits){const o=savedObjects.find(x=>x.id===u.objectId);unit.add(new Option([o?.fields?.propertyName,u.name].filter(Boolean).join(' · '),u.id));}
     const defaults=fromBilling===true?owner[contactFields.length]||{}:{};
     unit.required=true;unit.value=existing?.unitId||(fromBilling?billingUnitRecord()?.id:'')||'';unit.disabled=!!existing||fromBilling;
     const start=field('Mietbeginn','date',existing?.start||defaults.start||''),end=field('Mietende (optional)','date',existing?.end||defaults.end||'');start.required=true;
     const periods=document.createElement('div');periods.className='full';form.append(periods);
     function addTerms(values={}){
      const group=document.createElement('fieldset');group.className='form-grid';const legend=document.createElement('legend');legend.textContent='Mietkonditionen';group.append(legend);
      for(const [key,caption] of rentFields){const label=document.createElement('label');label.className='field';const span=document.createElement('span');span.textContent=caption;const input=document.createElement('input');input.name=key;input.type=key==='validFrom'?'date':'number';if(input.type==='number'){input.min='0';input.step='0.01';}input.value=values[key]??'';input.required=key!=='heatingCosts';label.append(span,input);group.append(label);}
      const remove=action('Mietkonditionen entfernen',()=>group.remove());remove.className='contact-edit';group.append(remove);periods.append(group);
     }
     for(const p of existing?.periods||defaults.periods||[])addTerms(p);
     const add=action('+ Mietkonditionen hinzufügen',()=>addTerms({validFrom:start.value}));add.className='btn full';form.append(add);
     const status=document.createElement('p');status.className='full';status.setAttribute('role','status');form.append(status);
     const cancel=action('Abbrechen',()=>dialog.close());cancel.className='btn';const save=document.createElement('button');save.type='submit';save.className='btn settlement-highlight';save.textContent='Speichern';form.append(cancel,save);
     form.addEventListener('submit',async e=>{e.preventDefault();if(contacts[index]!==owner){status.textContent='Kontakt wurde geändert. Bitte erneut öffnen.';return;}
      const next={...(existing||{}),id:existing?.id||modelId(),unitId:unit.value,tenantId:String(index),start:start.value,end:end.value,periods:[...periods.querySelectorAll('fieldset')].map(group=>Object.fromEntries([...group.querySelectorAll('input')].map(i=>[i.name,i.value])))};
      if(existing&&settlementArchive.some(record=>record.leaseId===existing.id)){status.textContent='Für dieses Mietverhältnis existieren gespeicherte Abrechnungen. Änderungen bitte über die bestehende Abrechnungskorrektur prüfen.';return;}
      if(fromBilling==='distribution'&&!leaseIntersectsBillingPeriod(next)){status.textContent='Der Mietzeitraum muss mindestens einen Tag in der Abrechnungsperiode liegen.';return;}
      const before=savedLeases;const candidate=existing?before.map(l=>l.id===existing.id?next:l):[...before,next];const error=modelError(savedObjects,savedUnits,candidate);if(error){status.textContent=error;return;}
      savedLeases=candidate;if(!saveDraft(status,'')){savedLeases=before;return;}save.disabled=true;
      try{if(privateSettlementStore)await privateSettlementStore.flush();dialog.close();syncTenancyPanel();renderContactLeases(index);renderUnits();renderBillingContacts();if(fromBilling==='distribution'){restoreDistribution('Mietverhältnis übernommen.');}else if(fromBilling){setWizardStep(1);byId('billingMasterStatus').textContent='Mietverhältnis übernommen. Bitte weiter zur Belegprüfung.';saveDraft(byId('billingMasterStatus'),byId('billingMasterStatus').textContent);}}catch(error){status.textContent=settlementErrorMessage(error,'Speicherung nicht bestätigt.');save.disabled=false;}
     });
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});root.append(dialog);dialog.showModal();
    }
    const contactActions = document.createElement('div');
    contactActions.className = 'foot-actions';
    const contactStatus = document.createElement('span');
    contactStatus.setAttribute('role', 'status');
    const saveContact = action('Kontakt übernehmen', () => {
     contactStatus.textContent = '';
     const contact = contactFields.map(field => field.value.trim());
     const company = Object.fromEntries(companyFields.map(field => [field.name, field.value.trim()]));
     if (!contact[0] || !(contact[1] || contact[2] || company.name)) {
      contactStatus.textContent='Bitte Kontaktrolle und Namen eingeben.';
      (contact[0]?contactFields[2]:contactRole).focus();
      return;
     }
     if(contactReturnTarget==='billingObjectManager' && contact[0]!=='Verwalter/in'){
      contactStatus.textContent='Bitte die Kontaktrolle Verwalter/in wählen.';
      contactRole.focus();
      return;
     }
     if (contact[0] === 'Mieter/in') {
      const tenancy = savedLeases.some(x=>String(x.tenantId)===String(editingContact)) ? (contacts[editingContact]?.[contactFields.length]||{start:'',end:'',periods:[]}) : readTenancy();
      if (!tenancy) return;
      contact.push(tenancy);
     }
     if (Object.values(company).some(Boolean)) contact[companyIndex] = company;
     if(contactInternalNote.value.trim())contact[contactNoteIndex]=contactInternalNote.value.slice(0,200);
     const managerDuplicate=contactReturnTarget==='billingObjectManager' ? contacts.findIndex(candidate=>candidate?.[0]==='Verwalter/in' &&
      canonical(contactName(candidate))===canonical(contactName(contact)) &&
      [4,5,6,7].every(i=>canonical(candidate[i])===canonical(contact[i]))) : -1;
     if(managerDuplicate>=0){
      billingManager.value=String(managerDuplicate);
      returnFromBillingManager();
      renderBillingContacts();
      return;
     }
     const index = editingContact ?? contacts.length;
     const previous=contacts,previousLeases=savedLeases,linked=savedLeases.filter(x=>String(x.tenantId)===String(index));
     let newLease=null;
     if(contactReturnTarget==='tenantContact'||contactReturnTarget==='distributionTenant'){
      const unit=billingUnitRecord(),tenancy=contact[contactFields.length];
      if(contact[0]!=='Mieter/in'||!unit||unit.id!==contactReturnUnit){contactStatus.textContent='Bitte die Wohnung und den Mieterkontakt prüfen.';return;}
      if(!tenancy||!Number.isFinite(dateDay(tenancy.start))){contactStatus.textContent='Bitte den tatsächlichen Mietbeginn eingeben.';tenantStart.closest('details').open=true;tenantStart.focus();return;}
      newLease={id:modelId(),unitId:unit.id,tenantId:String(index),start:tenancy.start,end:tenancy.end||'',periods:tenancy.periods||[]};
      if(contactReturnTarget==='distributionTenant'&&!leaseIntersectsBillingPeriod(newLease)){contactStatus.textContent='Der Mietzeitraum muss mindestens einen Tag in der Abrechnungsperiode liegen.';return;}
     }
     
     if(linked.length&&contact[0]!=='Mieter/in'){contactStatus.textContent='Kontakt ist einem Mietverhältnis zugeordnet.';return;}
     contacts=contacts.slice();contacts[index]=contact;
     if(linked.length)contact[contactFields.length]=previous[index]?.[contactFields.length]||{start:'',end:'',periods:[]};
     if(newLease)savedLeases=[...savedLeases,newLease];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){contacts=previous;savedLeases=previousLeases;contactStatus.textContent=error;return;}
     if(!saveDraft(contactStatus,'')){contacts=previous;savedLeases=previousLeases;return;}
     const returnTarget=contactReturnTarget;
     contactReturnTarget='';contactReturnUnit='';
     openContact(editingContact === null ? null : index);
     updateContacts();
     renderContacts();
     renderUnits();
     if(returnTarget==='billingObjectManager'){
      billingManager.value=String(index);
      returnFromBillingManager();
      renderBillingContacts();
     }else if(returnTarget==='distributionTenant'){
      renderBillingContacts();
      restoreDistribution('Mieter und Mietverhältnis übernommen.');
     }else if(returnTarget){
      byId(returnTarget).value=String(index);
      if(returnTarget==='billingLandlord')byId('billingObjectLandlord').value=String(index);
      renderBillingContacts();
      root.querySelector('[data-page="abrechnung"]').click();setWizardStep(1);
      byId(returnTarget).closest('details').open=true;byId(returnTarget).focus();
      if(newLease){byId('billingMasterStatus').textContent='Mieter und Mietverhältnis übernommen. '+(billingTimeline()?.some(segment=>segment.lease?.id===newLease.id)?'':'Mietzeitraum liegt außerhalb der Abrechnungsperiode. Bitte prüfen.');}
      saveDraft(byId('billingMasterStatus'),byId('billingMasterStatus').textContent);
     }
    });
    saveContact.classList.add('settlement-highlight');
    const removeContact = editorDeleteButton(() => {
     if (editingContact !== null) deleteContact(editingContact, contactName(contacts[editingContact]));
    });
    const cancelDistributionTenant=action('Zurück zur Verteilung',()=>restoreDistribution());
    cancelDistributionTenant.hidden=true;
    contactActions.append(cancelDistributionTenant,removeContact, contactStatus, saveContact);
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
    async function deleteContact(index, name) {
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
     const deletionStore=privateSettlementStore;
     if(deletionStore){
      const owner=deletionStore.owner;
      const checkOwner=()=>{if(privateSettlementStore!==deletionStore||window.NICAccess?.user?.id!==owner||contacts[index])throw Error('Kontakt oder Benutzerkonto gewechselt.');};
      const cleanup=async()=>{
       checkOwner();
       const docs=(await contactDocumentTransaction('readonly',db=>db.getAll())).filter(r=>String(r.contactId)===key);
       checkOwner();
       if(docs.length)await contactDocumentTransaction('readwrite',db=>{let req;for(const doc of docs)req=db.delete(doc.id);return req;});
       checkOwner();
       const remaining=(await contactDocumentTransaction('readonly',db=>db.getAll())).some(r=>String(r.contactId)===key);
       if(remaining)throw Error('Es sind noch zugehörige Dokumente vorhanden.');
       return docs.length;
      };
      const retryBox=makeImportEl('div');
      const detail=makeImportEl('p');retryBox.append(detail);
      const retry=action('Löschung erneut prüfen',async()=>{
       retry.disabled=true;
       try{
        checkOwner();
        await deletionStore.flush();
        await cleanup();
        retryBox.replaceChildren(makeImportEl('p','Kontakt und zugehörige Dokumente sind gelöscht.'));
       }catch(error){detail.textContent=settlementErrorMessage(error);retry.disabled=false;}
      });
      retry.classList.add('settlement-highlight');retryBox.append(retry);
      let confirmed=false;
      try{
       await deletionStore.flush();confirmed=true;
       const removed=await cleanup();
       settlementNotice(removed?'Kontakt und zugehörige Dokumente wurden gelöscht.':'Kontakt wurde gelöscht.',{persistent:false});
      }catch(error){
       detail.textContent=(confirmed?'Kontakt gelöscht. Die Löschung zugehöriger Dokumente ist noch nicht bestätigt. ':'Kontaktlöschung ist noch nicht vom Server bestätigt. ')+settlementErrorMessage(error);
       contactList.before(retryBox);
      }
     }else settlementNotice('Kontakt wurde gelöscht.',{persistent:false});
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
    const positionScrollHint = document.createElement('p');
    positionScrollHint.className = 'mini position-scroll-hint';
    positionScrollHint.id = 'positionScrollHint';
    positionScrollHint.textContent = 'Tabelle seitlich scrollen, um alle Spalten zu sehen.';
    positionScrollHint.hidden = true;
    positionWrap.before(positionScrollHint);
    positionWrap.after(balancePanel);
    const positionColumns = [...positionTable.tHead.rows[0].cells];
    const positionMeasure = document.createElement('canvas').getContext('2d');
    let observedPositionWidth=-1;
    const positionObserver = new ResizeObserver(entries=>{const width=Math.round(entries[0].contentRect.width);if(width===observedPositionWidth)return;observedPositionWidth=width;schedulePositionLayout();});
    positionObserver.observe(positionWrap);
    window.matchMedia('(max-width: 700px)').addEventListener('change',schedulePositionLayout);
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
      {index: 2, input: '.review-money', sums: '.subtotal-total,.grand-total,.section-summary-total', sample: '0,00'},
      {index: 3, input: '.review-base', sample: '8888,88'},
      {index: 4, input: '.review-share', sample: '888,88'},
      {index: 5, input: '.review-result', sums: '.subtotal-share,.grand-share,.section-summary-share', sample: '0,00'},
     ];
     const widths = positionColumns.map(column => Math.ceil(measure(column, [column.textContent])) + 12);
     const firstInput = rows[0]?.querySelector('.review-position') ?? positionColumns[0];
     // Keep the previous position field width, with two extra characters and tighter gaps.
     const oldMoneyMinimum = 9 * (parseFloat(getComputedStyle(positionTable).getPropertyValue('--nic-body-font-size')) || 16) + 34;
     const oldPositionWidth = .42 * (width - Math.max(.20 * width, oldMoneyMinimum) -
      Math.max(.17 * width, oldMoneyMinimum) - 36);
     const positionNames=rows.map(row=>row.querySelector('.review-position').value).filter(Boolean);
     // Name text, input padding, two controls, two gaps and cell padding.
     const minimumPositionWidth = Math.max(132, Math.ceil(measure(firstInput, positionNames.length ? positionNames : ['Position'], '88') + 98));
     const preferredPositionWidth = Math.ceil(Math.min(oldPositionWidth + measure(firstInput, ['88']) - 11, width * .28));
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
      const fieldWidth = Math.ceil(content) + (sums ? 26 : 36);
      widestNumberField = Math.max(widestNumberField, fieldWidth);
      widths[index] = Math.max(widths[index], fieldWidth + 12);
     }
     const remainingPositionWidth = width - widths.slice(1).reduce((sum, track) => sum + track, 0);
     const desktopPositionLayout = window.matchMedia('screen and (min-width:1025px) and (hover:hover) and (pointer:fine)').matches;
     // Keep numeric tracks intact; exceptionally long names retain their full title.
     const effectivePositionMinimum = desktopPositionLayout
      ? Math.min(minimumPositionWidth, Math.max(132, remainingPositionWidth))
      : minimumPositionWidth;
     widths[0] = Math.max(effectivePositionMinimum, Math.min(preferredPositionWidth, remainingPositionWidth));
     const spare = Math.max(0,width - widths.reduce((sum, track) => sum + track, 0));
     // Only phone-sized viewports use cards. Wider screens keep all seven table columns.
     const stacked = window.matchMedia('(max-width: 700px)').matches;
     positionTable.classList.toggle('position-table-stacked', stacked);
     positionTable.style.setProperty('--position-card-field-width', widestNumberField + 12 + 'px');
     if (stacked) {
      positionTable.style.removeProperty('min-width');
     } else {
      widths[2] += Math.ceil(spare / 2);
      widths[5] += Math.floor(spare / 2);
      positionTable.style.minWidth = widths.reduce((sum,track)=>sum+track,0)+'px';
      positionColumns.forEach((column, index) => { column.style.width = widths[index] + 'px'; });
      positionTable.style.setProperty('--position-column-tracks', widths.map(track => track + 'px').join(' '));
     }
     // Use actual rendered overflow, including browser table sizing and rounding.
     const scrollable = !stacked && positionWrap.scrollWidth > positionWrap.clientWidth + 1;
     positionScrollHint.hidden = !scrollable;
     positionWrap.classList.toggle('position-table-scrollable', scrollable);
     if (scrollable) {
      positionWrap.tabIndex = 0;
      positionWrap.setAttribute('role', 'region');
      positionWrap.setAttribute('aria-label', 'Kostenpositionen');
      positionWrap.setAttribute('aria-describedby', positionScrollHint.id);
     } else {
      for (const attr of ['tabindex', 'role', 'aria-label', 'aria-describedby']) positionWrap.removeAttribute(attr);
     }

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
     }
     updateBalance();
    }
    
    // Per-position defaults for the currently stored object, using the existing catalogue.
    const keyPanel=root.querySelector('#schluessel article');
    const mappingTitle=keyPanel.querySelector('h3');
    mappingTitle.textContent='2. Verteilerschlüssel-Zuordnung';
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
    function vacancyKey(){return JSON.stringify([billingUnitRecord()?.id||'',byId('wizardFrom').value,byId('wizardTo').value]);}
    let confirmedVacancy='';
    function billingTimeline() {
     const unit = billingUnitRecord();
     const leases = savedLeases.filter(lease => lease.unitId === unit?.id)
      .sort((a, b) => a.start.localeCompare(b.start));
     if (!leases.length){if(unit&&confirmedVacancy===vacancyKey()&&validBillingPeriod())return [{start:dateDay(byId('wizardFrom').value),end:dateDay(byId('wizardTo').value)}];return null;}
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
     const defaultMethod = isDirectImported(row) ? directDefaultTimeMethod(name) : allocationKey === 'Verbrauch' ? 'meter'
      : areaHeatingCosts ? 'days'
      : defaultTimeMethod(name);
     const method = row.dataset.timeMethod || (isDirectImported(row)?defaultMethod:(areaHeatingCosts && objectMethod === 'review' ? defaultMethod : objectMethod || defaultMethod));
     if(!validAllocatedPosition(row))return {method,amount:null,factor:null};
     const amount=parseGermanNumber(raw);
     if(!period)return {method,amount:null,factor:null};
     if(isDirectImported(row)&&row.dataset.externalTarget)return row.dataset.externalTarget===externalManualTarget()?{method,amount,factor:1}:{method,amount:null,factor:null};
     if(!period.partial||row.dataset.timeBasis==='tenant')return {method,amount,factor:1};
     if((row.dataset.timeBasis!=='unit'&&!isDirectImported(row))||method==='meter'||method==='review')return {method,amount:null,factor:null};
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
    function directDefaultTimeMethod(name){return /heiz|warmwasser/.test(normalizedLabel(name))?'review':'days';}
    function externalManualTarget(){return JSON.stringify([byId('objectName').value,byId('reviewUnit').value,byId('wizardFrom').value,byId('wizardTo').value,byId('tenantContact').value,byId('tenantFrom').value,byId('tenantTo').value]);}
    function externalSegmentTarget(segment){return meterSegmentKey(segment);}
    function renderDirectAssignments(panel,timeline,updateSummary){
     for(const row of timeRelevantRows().filter(isDirectImported)){
      const label=document.createElement('label');label.className='field';label.classList.add('direct-time-assignment');const positionName=row.querySelector('.review-position').value;
      const hideTitle=positionName.trim().toLowerCase()==='heizkosten';
      label.textContent=hideTitle?'':positionName+' · Zeitliche Zuordnung';
      const select=document.createElement('select');select.setAttribute('aria-label',positionName+' · Zeitliche Zuordnung');
      const name=positionName;
      select.add(new Option('Automatisch / Grundlage prüfen',''));
      select.add(new Option('Wohnungsbetrag nach Kalendertagen (Standard)','method:days'));
      if(/heiz/i.test(name)&&!/wasser|verbrauch/i.test(name))select.add(new Option('Wohnungsbetrag nach Gradtagszahlen (nur geeignete Heizkosten)','method:gtz'));
      if(timeline){for(const segment of timeline)select.add(new Option('Personenbezogen / zeitraumbezogen: '+segmentLabel(segment),'target:'+externalSegmentTarget(segment)));}
      else if(byId('tenantContact').value!=='')select.add(new Option('Personenbezogen / zeitraumbezogen: '+tenantLabel(byId('tenantContact').value),'target:'+externalManualTarget()));
      select.value=row.dataset.externalTarget?'target:'+row.dataset.externalTarget:row.dataset.timeMethod?'method:'+row.dataset.timeMethod:directDefaultTimeMethod(name)==='days'?'method:days':'';
      label.append(select);panel.append(label);
      if(/heiz|warmwasser/i.test(name)){const hint=document.createElement('p');hint.className='muted direct-time-hint';hint.textContent='Bei Mieterwechsel bitte die detaillierte Heizkostenabrechnung prüfen. Gradtagszahlen nicht pauschal für zusammengefasste Heiz- und Warmwasserkosten verwenden.';panel.append(hint);}
      select.addEventListener('change',()=>{if(!savePaymentEditors())return;const oldTarget=row.dataset.externalTarget||'',oldMethod=row.dataset.timeMethod||'';row.dataset.externalTarget=select.value.startsWith('target:')?select.value.slice(7):'';row.dataset.timeMethod=select.value.startsWith('method:')?select.value.slice(7):'';const status=document.createElement('span');if(!saveDraft(status,'')){row.dataset.externalTarget=oldTarget;row.dataset.timeMethod=oldMethod;select.value=oldTarget?'target:'+oldTarget:oldMethod?'method:'+oldMethod:'';settlementNotice(status.textContent);}updateSummary();});
     }
    }
    function renderTimeDistribution(){
     const panel=byId('timeDistribution');if(!panel)return;
     for(const {input} of paymentEditors.values())archiveReviews.get(input)?.();
     paymentEditors.clear();
     panel.replaceChildren();const p=timePeriod();
     const distributionStatus=document.createElement('p');distributionStatus.id='assistantDistributionStatus';distributionStatus.className='mini';distributionStatus.setAttribute('role','status');distributionStatus.tabIndex=-1;panel.append(distributionStatus);
     const timeline = billingTimeline();
     const selectedTenant = byId('tenantContact').value;
     if (timeline?.length || timeline === null && selectedTenant !== '') {
      const table = document.createElement('table');
      table.className = 'table distribution-summary';
      table.setAttribute('aria-label', 'Miet- und Leerstandszeiträume');
      const header = table.createTHead().insertRow();
      for (const title of ['Name', 'Zeitraum', 'Geleistete Vorauszahlung', 'Saldo', '']) {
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
      if(billingUnitRecord()){
       const addTenant=action('+ Weiteren Mieter zur Abrechnung hinzufügen',openDistributionTenant);
       addTenant.id='addDistributionTenant';
       addTenant.className='contact-edit distribution-add-tenant';
       panel.append(addTenant);
      }
      if(timeline ? timeline.length>1 : p?.partial)renderDirectAssignments(panel,timeline,updateSummary);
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
     if(selectedTenant===''){info.textContent='Bitte zuerst einen Mieter und ein Mietverhältnis zur Wohnung erfassen.';const back=action('Mieter erfassen',()=>setWizardStep(1,true));back.classList.add('settlement-highlight');panel.append(back);return;}
     if(!p){info.textContent='Bitte gültigen Abrechnungs- und Mietzeitraum eingeben.';return;}
     if(!p.partial){info.textContent='Mietzeitraum entspricht der Abrechnungsperiode. Keine zeitliche Kürzung.';return;}
     info.textContent=p.days+' von '+p.total+' Tagen · Bitte je Position bestätigen, ob der Betrag für die gesamte Abrechnungsperiode der Wohnung oder bereits für den Mieter gilt.';
     for(const row of timeRelevantRows()){
      if(isDirectImported(row))continue;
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
       const remove=action('',()=>removeCustomPosition(section,label,field,mapKey));remove.innerHTML=deleteIcon;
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
     try{settlementStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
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
     for(const [key,value] of defaultObjectKeys){if(mapping[key]==='Externe Abrechnung')mapping[key]='Direktzuordnung';if(!allocationKeys.includes(mapping[key])){mapping[key]=value;delete sources[key];}}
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
     try{settlementStorage.setItem(customPositionStorageKey,JSON.stringify(next));}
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
     if(key==='Objektfläche')return [decimalFromMaster(val('billingObjectArea')),decimalFromMaster(val('billingUnitObjectArea'))];
     if(key==='Wohnfläche')return [decimalFromMaster(val('billingObjectArea')),decimalFromMaster(val('billingUnitArea'))];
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
    function isDirectImported(row){return resolvedAllocationKey(row)==='Direktzuordnung'&&(row.dataset.directImported==='true'||(()=>{try{return JSON.parse(row.dataset.ocrValues||'null')?.external===true;}catch{return false;}})());}
    function applyPositionAllocation(row,keyChanged=false){
     const key = resolvedAllocationKey(row);
     const external=isDirectImported(row);
     for(const name of ['base','share']){const field=row.querySelector('.review-'+name);field.disabled=external;if(external){field.value='';delete field.dataset.autoValue;delete field.dataset.manualValue;field.removeAttribute('aria-invalid');field.closest('td')?.querySelector('.confirm-review-field')?.remove();}}
     if(external){delete row.querySelector('.review-result').dataset.calculated;return;}
     if(keyChanged){delete row.dataset.externalTarget;delete row.dataset.timeMethod;}
     let source=null;try{source=JSON.parse(row.dataset.ocrValues||'null');}catch{}
     // Scoped source denominators must never be replaced by whole-object master data.
     if(source?.scoped||row.dataset.allocationScope){
      for(const name of ['base','share']){const field=row.querySelector('.review-'+name);delete field.dataset.autoValue;field.dataset.manualValue='true';}
      if(keyChanged){flagReviewField(row.querySelector('.review-base'));flagReviewField(row.querySelector('.review-share'));flagReviewField(row.querySelector('.review-result'));}
      if(row.querySelector('.review-result').dataset.calculated||!row.querySelector('.review-result').value.trim())recalculateReviewRow(row);
      return;
     }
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
    let editingObjectId='',objectEditorBaseline=null;
    const objectMasterPicker=createEditorRecordPicker('Objekt auswählen','Objekt suchen oder auswählen',id=>{
     const object=savedObjects.find(o=>o.id===id);
     if(!object||!requestObjectEdit(object))return false;
     revealMasterEditor('objectDetailPanel','propertyName');return true;
    });
    const objectSelection=mountMasterSelection(root.querySelector('#objekte > .object-entry-grid'),objectMasterPicker,'Objekt auswählen');
    const objectNameField=byId('propertyName').closest('.field');
    const objectNameRow=document.createElement('div');objectNameRow.className='object-name-row';
    const objectUnitLink=document.createElement('a');objectUnitLink.className='object-unit-link';
    objectUnitLink.href='#einheiten';objectUnitLink.textContent='Einheit hinzufügen';objectUnitLink.hidden=true;
    objectNameField.before(objectNameRow);objectNameRow.append(objectNameField,objectUnitLink);
    objectUnitLink.addEventListener('click',event=>{
     event.preventDefault();
     if(!editingObjectId||!permitSettlement('units')||!canReplaceUnit())return;
     unitObjectSelect.value=editingObjectId;unitPageInitialized=true;
     editUnit();renderUnits();
     pageButtons.find(button=>button.dataset.page==='einheiten').click();
     revealMasterEditor('unitEntryCard','unitName');
    });
    function objectEditorDirty(){return objectEditorBaseline!==null&&JSON.stringify(propertySnapshot())!==objectEditorBaseline;}
    function requestObjectEdit(object){
     if(object&&object.id===editingObjectId){toggleObjectEntry(true);return true;}
     if(objectEditorDirty()&&!window.confirm('Ungespeicherte Änderungen am Objekt verwerfen?'))return false;
     editObject(object);return true;
    }
    function editObject(o){
     editingObjectId=o?.id||'';
     for(const id of Object.keys(propertySnapshot()))if(byId(id))byId(id).value=o?.fields?.[id]||'';
     setEditorDeleteTarget(removeObject,o?.fields.propertyName??null);objectAllocationButton.hidden=!o;
     objectMasterPicker.setActive(editingObjectId);
     objectUnitLink.hidden=!o||settlementAccess('units')!=='all';toggleObjectEntry(true);
     objectEditorBaseline=JSON.stringify(propertySnapshot());
    }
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
     const preparation=button.closest('article')?.querySelector('.editor-preparation-actions');
     if(preparation)preparation.hidden=name===null;
    }
    function addPreparationActions(saveButton,context,heading,scope){
     const footer=saveButton.closest('.foot-actions');
     const actions=heatingElementForEditor('div','editor-preparation-actions');actions.hidden=true;
     const icons=[
      ['Heizen und Warmwasser','Heizung & Warmwasser','<path d="M12 22c4.4 0 7-3 7-6.8 0-3.5-2-5.8-4.1-7.6.1 2.2-1.1 3.2-2 3.9C13.2 7.4 10.4 4.5 8 2c.2 3.4-1.1 5.7-2.7 8.3C3.9 12.5 3 14.2 3 16.3 3 19.8 6.4 22 12 22Z"/>'],
      ['Zählerverwaltung','Zähler','<path d="M4.2 18a9 9 0 1 1 15.6 0H4.2Z"/><path d="m12 14 4-5M7 13h.1M9 8h.1M14 7h.1M18 12h.1"/><circle cx="12" cy="14" r="1"/>']
     ];
     for(const [label,caption,path] of icons){
      const button=preparationButton(label,caption,path,context);
      button.dataset.settlementFeature=caption==='Zähler'?(scope==='objects'?'objectMeters':'unitMeters'):(scope==='objects'?'objectHeating':'unitHeating');
      button.addEventListener('click',()=>caption==='Zähler'?openMeterEditor(scope):openHeatingMaster(scope));
      actions.append(button);
     }
     const remove=footer.querySelector('.editor-delete');
     const symbols=heatingElementForEditor('div','editor-footer-symbols');
     remove.before(symbols);
     symbols.append(remove);
     heading.insertBefore(actions,heading.querySelector('.entry-toggle'));
     return actions;
    }
    function heatingBasis(object,year){
     const units=savedUnits.filter(u=>u.objectId===object.id).map(u=>({
      id:u.id,area:parseGermanNumber(u.area),meters:(u.meters||[]).filter(m=>['meter-heat','meter-allocator','meter-hot-water'].includes(m.kind))
     })).sort((a,b)=>a.id.localeCompare(b.id));
     return {year,units,area:Number(String(object.fields.propertyArea).replace(',','.')),
      count:Number(object.fields.propertyUnits),config:object.heating};
    }
    function heatingResult(basis,input){
     const {year,units,area,count,config}=basis;
     if(!config?.enabled||config.water!=='water-separate'||config.system!=='central'||!config.metered||
        !['heat-gas','heat-district','heat-pump','heat-electric'].includes(config.type)||!config.fuel)
      throw Error('Bitte getrennte zentrale Anlagen mit Verbrauchserfassung prüfen. Gemeinsame Anlagen, Lagerbestände und Sonderfälle benötigen eine externe Abrechnung.');
     if(!units.length||units.length!==count||!area||units.some(u=>!(u.area>0))||
        Math.abs(units.reduce((sum,u)=>sum+u.area,0)-area)>0.001)
      throw Error('Bitte alle Wohnungen und die Gesamtwohnfläche abgleichen.');
     if(!input.confirmed||!['required','standard'].includes(input.rule))throw Error('Bitte die Verteilungsregel und die Voraussetzungen prüfen.');
     const kg=Number(input.kg);
     if(!Number.isFinite(kg)||kg<0||input.kg==='')throw Error('CO₂-Ausstoß laut Beleg fehlt.');
     const density=Math.round(kg/area*10)/10;
     const stage=[12,17,22,27,32,37,42,47,52].filter(limit=>density>=limit).length;
     const percent=stage===9?95:stage*10;
     const result={density,percent,units:Object.fromEntries(units.map(u=>[u.id,{}]))};
     const from=year+'-01-01',to=year+'-12-31';
     const heatKinds=new Set(units.flatMap(u=>u.meters).filter(m=>m.kind!=='meter-hot-water'&&m.installed<=to).map(m=>m.kind));
     if(heatKinds.size!==1)throw Error('Bitte einheitliche Wärmemessung für alle Wohnungen prüfen.');
     let carbon=0;
     for(const key of ['heat','water']){
      const kind=key==='heat'?[...heatKinds][0]:'meter-hot-water';
      const rate=Number(input[key+'Rate']);
      const levy=Math.round(Number(input[key+'Carbon'])*100);
      const cost=input.costs.filter(c=>c.kind===key&&c.billable).reduce((sum,c)=>sum+Math.round(Number(c.amount)*100),0);
      if(![50,60,70].includes(rate)||key==='heat'&&input.rule==='required'&&rate!==70||
         !Number.isSafeInteger(cost)||cost<=0||!Number.isSafeInteger(levy)||levy<0||levy>cost)
       throw Error('Je Bereich sind positive umlagefähige Kosten, passende CO₂-Beträge und zulässige Verbrauchsanteile erforderlich.');
      carbon+=levy;
      const consumption=units.map(u=>{
       const meters=u.meters.filter(m=>m.kind===kind&&m.installed<=to);
       if(!meters.length)throw Error('Mindestens einer Wohnung fehlt ein Zähler.');
       return meters.reduce((sum,m)=>{
        if(!m.active||m.installed>from)throw Error('Bitte Zählerwechsel separat abrechnen.');
        const start=m.readings.find(r=>r.date===from)||m.readings.find(r=>r.date===(Number(year)-1)+'-12-31');
        const end=m.readings.find(r=>r.date===to);
        const delta=meterReadingDifference(start,end);
        if(delta===null||delta<0)throw Error('Stichtagswerte fehlen oder sind rückläufig. Bitte '+m.label+' prüfen.');
        if(kind==='meter-allocator'&&!input.cumulative)throw Error('Bitte fortlaufende Werte ohne Geräte-Reset bestätigen.');
        const factor=kind==='meter-allocator'&&!m.rated?Number(m.factor):m.unit==='MWh'?1000:1;
        if(!Number.isFinite(factor)||factor<=0)throw Error('Bitte Bewertungsfaktor ergänzen.');
        return sum+delta*factor;
       },0);
      });
      const landlord=Math.round(levy*percent/100);
      const variable=Math.round((cost-landlord)*rate/100);
      const base=allocateTimelineAmount(cost-landlord-variable,units.map(u=>u.area));
      const usage=allocateTimelineAmount(variable,consumption);
      if(!usage)throw Error('Gesamtverbrauch ist null oder ungültig.');
      const ownerUsage=allocateTimelineAmount(Math.round(landlord*rate/100),consumption);
      const ownerBase=allocateTimelineAmount(landlord-Math.round(landlord*rate/100),units.map(u=>u.area));
      units.forEach((unit,i)=>{
       result.units[unit.id][key]={base:base[i],usage:usage[i],total:base[i]+usage[i],owner:ownerBase[i]+ownerUsage[i],
        consumption:consumption[i],measure:kind==='meter-allocator'?'Einheiten':key==='heat'?'kWh':'m³'};
      });
     }
     if(Boolean(kg)!==Boolean(carbon)||!carbon&&['heat-gas','heat-district'].includes(config.type))throw Error('CO₂-Kosten und Ausstoß bitte anhand der Belege prüfen.');
     return result;
    }
    function currentHeat(object,year){
     const period=object?.heatingPeriods?.[year];
     if(!period||!object.heating?.enabled)return;
     const basis=heatingBasis(object,year);
     if(JSON.stringify(basis)!==period.basis)return;
     try{return {period,result:heatingResult(basis,period.input)};}catch{return;}
    }
    function openHeatingMaster(scope){
     const isObject=scope==='objects',feature=isObject?'objectHeating':'unitHeating';
     if(!permitSettlement(scope)||!permitSettlement(feature))return;
     const store=privateSettlementStore;
     if(!store&&window.NICAccess?.user?.id){settlementNotice('Persönlicher Speicher noch nicht verfügbar.');return;}
     const id=isObject?editingObjectId:editingUnitId;
     const records=()=>isObject?savedObjects:savedUnits;
     const record=records().find(r=>r.id===id);if(!record)return;
     const parent=isObject?null:savedObjects.find(o=>o.id===record.objectId);
     const data=structuredClone(record.heatingMaster||{supply:isObject?'':'inherit',energy:'',technology:'',water:isObject?'':'inherit',note:''});
     const supplies=[['','Bitte auswählen'],['central','Zentralheizung'],['floor','Etagenheizung'],['room','Einzelraumheizung'],['mixed','Gemischte Versorgung'],['none','Keine Heizungsanlage'],['unknown','Nicht bekannt']];
     // Structural billing choices are independent of technical equipment catalogs.
     const waterCategory=value=>({combined:'water-heating',separate:'water-separate',flow:'decentral',boiler:'decentral',gas:'decentral',pump:'decentral','water-electric':'decentral','water-gas':'decentral',other:'unknown','water-other':'unknown',mixed:'mixed'}[value]||(['','inherit','water-heating','water-separate','decentral','unknown','none'].includes(value)?value:'unknown'));
     const waters=[['','Bitte auswählen'],['water-heating','Gemeinsam zentral mit Heizung'],['water-separate','Zentral, getrennt von der Heizung'],['decentral','Dezentral in den Einheiten'],['unknown','Nicht bekannt'],['none','Keine Warmwasserbereitung'],['mixed','Unterschiedlich je Einheit']];
     const el=(tag,cls='',value='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;};
     const dialog=el('dialog','card import-assignment-dialog meter-editor heating-master');dialog.lang='de';dialog.setAttribute('aria-label','Heizung & Warmwasser');
     const header=el('header','meter-editor-heading'),title=el('div'),icon=el('span','meter-heading-icon');
     icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 22c4.4 0 7-3 7-6.8 0-3.5-2-5.8-4.1-7.6.1 2.2-1.1 3.2-2 3.9C13.2 7.4 10.4 4.5 8 2c.2 3.4-1.1 5.7-2.7 8.3C3.9 12.5 3 14.2 3 16.3 3 19.8 6.4 22 12 22Z"/></svg>';
     title.append(el('h3','','Heizung & Warmwasser'),el('p','muted',isObject?'Objekt · '+record.fields.propertyName:'Einheit · '+record.name));
     let busy=false;
     const close=action('×',()=>{if(!busy)dialog.close();});close.className='contact-edit meter-close';close.setAttribute('aria-label','Schließen');header.append(icon,title,close);
     const body=el('div','meter-editor-body'),form=el('form','meter-form heating-master-form');
     function select(label,choices,value,showLabel=true){const row=el('label','field');if(showLabel)row.append(el('span','meter-field-label',label));const control=el('select');if(!showLabel)control.setAttribute('aria-label',label);for(const [v,t] of choices)control.add(new Option(t,v));control.value=value;row.append(control);form.append(row);return {row,control};}
     let energy=null;
     if(isObject){
      let catalog;
      try{catalog=JSON.parse(settlementStorage.getItem(heatingCatalogKey)||'null')||standardHeatingCatalog();if(!validateHeatingCatalog(catalog))throw Error();}
      catch{settlementNotice('Heizungsarten konnten nicht geladen werden.');return;}
      const legacyEnergy={gas:'heat-gas',oil:'heat-oil',electric:'heat-electric',district:'heat-district',wood:'heat-biomass',other:'heat-other'};
      const current=data.energy==='electric'&&data.technology==='Wärmepumpe'?'heat-pump':legacyEnergy[data.energy]||data.energy||'';
      const choices=[['','Heizungsart auswählen'],...catalog.heating.filter(item=>item.active||item.id===current).map(item=>[item.id,item.label+(item.active?'':' (inaktiv)')])];
      if(current&&!choices.some(item=>item[0]===current))choices.push([current,'Bisherige Heizungsart: '+current]);
      energy=select('Heizungsart',choices,current,false);
     }
     const supply=select('Heizungsversorgung',isObject?supplies:[['inherit','Vom Objekt übernehmen'],...supplies],data.supply);
     const inherited=el('p','muted heating-master-inherited');form.append(inherited);
     const water=select('Warmwasser-Erzeugung',isObject?waters:[['inherit','Vom Objekt übernehmen'],...waters],waterCategory(data.water));
     const inheritedWater=el('p','muted heating-master-inherited');form.append(inheritedWater);
     const explanation=el('p','muted heating-master-info');explanation.setAttribute('aria-live','polite');form.append(explanation);
     const explanations={
      'water-heating':'Werden Heizwärme und Warmwasser gemeinsam erzeugt, müssen gemeinsame Kosten vor der Verteilung auf die Einheiten getrennt werden.',
      'water-separate':'Bei getrennten Anlagen mit separater Kostenerfassung können Heizungs- und Warmwasserkosten direkt getrennt erfasst werden.',
      decentral:'Bei dezentraler Erzeugung zahlt der Mieter die Energie häufig direkt. Prüfe, welche Kosten tatsächlich über den Vermieter abgerechnet werden.',
      mixed:'Prüfe die Warmwasser-Erzeugung je Einheit. Eine gemeinsame Verteilung ist nicht automatisch möglich.',
      none:'Es fallen keine Kosten für eine Warmwasseranlage an.',
      unknown:'Bitte prüfe die Angaben in den Anlagenunterlagen oder der Heizkostenabrechnung.'
     };
     function refresh(){
      const p=parent?.heatingMaster;
      inherited.hidden=supply.control.value!=='inherit';
      inherited.textContent=supplies.find(item=>item[0]===p?.supply&&item[0])?.[1]||'Objektangaben noch nicht erfasst.';
      inheritedWater.hidden=water.control.value!=='inherit';
      const effective=water.control.value==='inherit'?waterCategory(p?.water||''):water.control.value;
      inheritedWater.textContent=waters.find(item=>item[0]===effective&&item[0])?.[1]||'Objektangaben noch nicht erfasst.';
      explanation.textContent=explanations[effective]||'Diese Angaben helfen festzustellen, ob Heizungs- und Warmwasserkosten getrennt ermittelt werden müssen. Technische Details sind hierfür nicht erforderlich.';
     }
     supply.control.required=true;water.control.required=true;
     supply.control.addEventListener('change',refresh);water.control.addEventListener('change',refresh);refresh();
     const noteLabel=el('label','field meter-note'),note=el('textarea');note.maxLength=200;note.rows=2;note.value=data.note||'';note.placeholder='Hier kannst du eine kurze Notiz erfassen …';
     const count=el('span','meter-note-count');const update=()=>count.textContent=note.value.length+' / 200';note.addEventListener('input',update);update();noteLabel.append(el('span','meter-field-label','Kurznotiz (optional)'),note,count);form.append(noteLabel);
     const status=el('p','meter-status');status.setAttribute('role','status');form.append(status);
     const footer=el('div','foot-actions meter-editor-footer'),cancel=action('Abbrechen',()=>{if(!busy)dialog.close();}),save=el('button','btn primary meter-save','Speichern');save.type='submit';footer.append(cancel,save);form.append(footer);
     form.addEventListener('submit',async e=>{e.preventDefault();if(busy||!permitSettlement(scope)||!permitSettlement(feature)||store!==privateSettlementStore||(!store&&!!window.NICAccess?.user?.id))return;
      const old=records();
      // Retain historic technical values; do not overwrite them with blank selections.
      const heatingMaster={...data,supply:supply.control.value,energy:isObject?energy.control.value:data.energy||'',technology:data.technology||'',water:water.control.value,note:note.value.trim()};
      if(waterCategory(data.water)===water.control.value&&data.water!==water.control.value)heatingMaster.water=data.water;
      if(!heatingMaster.supply||!heatingMaster.water){status.textContent='Bitte Heizungsversorgung und Warmwasser-Erzeugung auswählen.';return;}
      const next=old.map(r=>r.id===id?{...r,heatingMaster}:r);if(isObject)savedObjects=next;else savedUnits=next;
      if(!saveDraft(status,'')){if(isObject)savedObjects=old;else savedUnits=old;return;}
      busy=true;form.inert=true;close.disabled=true;
      try{await confirmSettlementStorage(store,store?.owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);dialog.close();}
      catch(error){status.textContent=settlementErrorMessage(error);}finally{busy=false;form.inert=false;close.disabled=false;}
     });
     dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>dialog.remove(),{once:true});body.append(form);dialog.append(header,body);root.append(dialog);dialog.showModal();
    }
    function openPropertyHeating(scope,initialYear,objectId){
     if(!permitSettlement(scope)||!permitSettlement('heating')||!permitSettlement('meters'))return;
     const store=privateSettlementStore;
     if(!store&&window.NICAccess?.user?.id){settlementNotice('Persönlicher Speicher noch nicht verfügbar.');return;}
     const unit=scope==='units'?savedUnits.find(u=>u.id===editingUnitId):null;
     const object=savedObjects.find(o=>o.id===(objectId||(scope==='units'?unit?.objectId:editingObjectId)));
     if(!object)return;
     const catalog=JSON.parse(settlementStorage.getItem(heatingCatalogKey)||'null')||standardHeatingCatalog();
     const config=structuredClone(object.heating||{enabled:false,type:'',water:'',system:'',fuel:'',metered:false,meterIds:[]});
     const dialog=heatingElementForEditor('dialog','card import-assignment-dialog');
     dialog.lang='de';dialog.setAttribute('aria-label','Heizung und Warmwasser');
     dialog.innerHTML='<h3>Heizung &amp; Warmwasser</h3><p></p><form><div class="form-grid"></div><section></section><p role="status"></p><div class="foot-actions"></div></form>';
     dialog.querySelector('p').textContent=[object.fields.propertyName,unit?.name,unit?unit.area+' m²':object.fields.propertyArea+' m²'].filter(Boolean).join(' · ');
     const form=dialog.querySelector('form'),grid=form.querySelector('div'),panel=form.querySelector('section');
     const status=form.querySelector('[role=status]'),footer=form.querySelector('.foot-actions');
     function field(parent,title,data,key,type='text'){
      const label=heatingElementForEditor('label','field');label.textContent=title;
      const control=document.createElement(Array.isArray(type)?'select':'input');
      if(Array.isArray(type))for(const [id,name] of type)control.add(new Option(name,id));
      else control.type=type;
      if(type==='checkbox')control.checked=!!data[key];
      else control.value=data[key]??'';
      if(type==='number'){control.min='0';control.step='0.01';}
      control.addEventListener('input',()=>{data[key]=type==='checkbox'?control.checked:control.value;});
      label.append(control);parent.append(label);return control;
     }
     const options=(group,value)=>[['','Bitte auswählen'],...catalog[group].filter(m=>m.active||m.id===value).map(m=>[m.id,m.label])];
     const enabled=field(grid,'Eigene Berechnung aktivieren',config,'enabled','checkbox');
     field(grid,'Heizungsart',config,'type',options('heating',config.type));
     field(grid,'Anlage',config,'system',[['','Bitte auswählen'],['central','Zentral'],['local','Dezentral']]);
     field(grid,'Energieträger',config,'fuel');
     field(grid,'Warmwasser',config,'water',options('water',config.water));
     field(grid,'Verbrauchserfassung vorhanden',config,'metered','checkbox');
     for(const m of object.meters||[]){
      const selected={value:config.meterIds.includes(m.id)};
      field(grid,'Hauptzähler · '+m.label,selected,'value','checkbox').addEventListener('input',()=>{
       config.meterIds=config.meterIds.filter(id=>id!==m.id);
       if(selected.value)config.meterIds.push(m.id);
      });
     }
     if(unit){
      grid.querySelectorAll('input,select').forEach(el=>el.disabled=true);
      const list=document.createElement('p');list.textContent=(unit.meters||[]).map(m=>m.label+' · '+m.number).join(', ');grid.append(list);
     }
     const selected={year:initialYear||byId('wizardYear').value||String(new Date().getFullYear()-1)};
     const year=field(grid,'Kalenderjahr',selected,'year','number');year.min='2023';year.max='9999';year.step='1';year.required=true;
     let input,busy=false;
     function render(){
      panel.replaceChildren();status.textContent='';
      panel.hidden=!config.enabled;
      const saved=object.heatingPeriods?.[selected.year];
      input=structuredClone(saved?.input||{costs:[],heatRate:'70',waterRate:'70',kg:'',heatCarbon:'',waterCarbon:'',rule:'',confirmed:false,cumulative:false});
      if(!config.enabled&&unit)return;
      if(!unit){
       const rows=document.createElement('div'),sum=document.createElement('p');
       const totals=()=>{sum.textContent='Umlagefähig · '+germanMoney(input.costs.reduce((total,c)=>total+(c.billable?Number(c.amount):0),0));};
       function draw(){
        rows.replaceChildren();
        for(const cost of input.costs){
         const row=heatingElementForEditor('div','form-grid');
         field(row,'Kostenart',cost,'name').required=true;
         field(row,'Betrag (€)',cost,'amount','number').required=true;
         field(row,'Zuordnung',cost,'kind',[['heat','Heizung'],['water','Warmwasser']]);
         field(row,'Umlagefähig',cost,'billable','checkbox');
         field(row,'Belegdatum',cost,'date','date');field(row,'Bemerkung',cost,'note');
         row.append(action('Eintrag entfernen',()=>{input.costs.splice(input.costs.indexOf(cost),1);draw();}));
         rows.append(row);
        }
        totals();
       }
       rows.addEventListener('input',totals);
       const choice=document.createElement('select');choice.setAttribute('aria-label','Kostenart hinzufügen');
       for(const name of [config.fuel||'Energie','Betriebsstrom','Heizungswartung','Messdienst','Ablesung','Verbrauchserfassung','Weitere Kosten'])choice.add(new Option(name,name));
       panel.append(rows,choice,action('+ Kosten hinzufügen',()=>{
        input.costs.push({name:choice.value,amount:'',kind:'heat',billable:false,date:'',note:''});draw();
       }),sum);draw();
       const rules=heatingElementForEditor('div','form-grid');panel.append(rules);
       for(const [key,name] of [['heat','Heizung'],['water','Warmwasser']]){
        field(rules,name+' · Verbrauch',input,key+'Rate',[['50','50 %'],['60','60 %'],['70','70 %']]);
        field(rules,name+' · enthaltene CO₂-Kosten (€)',input,key+'Carbon','number');
       }
       field(rules,'CO₂-Ausstoß (kg/Jahr)',input,'kg','number');
       field(rules,'Öl/Gas, Wärmeschutz 1994 unterschritten und freiliegende Leitungen überwiegend gedämmt?',input,'rule',[['','Bitte prüfen'],['required','Ja · 70 % Pflicht'],['standard','Nein']]);
       field(rules,'Heizkostenverteiler ohne Geräte-Reset',input,'cumulative','checkbox');
       field(rules,'Getrennte zentrale Anlagen, reine Wohnnutzung, Umlagefähigkeit und CO₂-Regelfall geprüft',input,'confirmed','checkbox');
      }
      const current=currentHeat(object,selected.year);
      if(!current){status.textContent=saved?'Grundlagen geändert · bitte neu berechnen.':'Für dieses Jahr fehlt die Berechnung.';return;}
      const summary=document.createElement('p');
      summary.textContent='CO₂ · '+current.result.density+' kg/m²/a · Vermieter '+current.result.percent+' %';
      panel.append(summary);
      for(const [id,parts] of Object.entries(current.result.units)){
       if(unit&&unit.id!==id)continue;
       const item=document.createElement('p');
       item.textContent=savedUnits.find(u=>u.id===id)?.name+' · '+germanMoney((parts.heat.total+parts.water.total)/100);
       for(const [key,label] of [['heat','Heizung'],['water','Warmwasser']]){
        const v=parts[key];
        item.append(document.createElement('br'),label+' · '+v.consumption.toLocaleString('de-DE')+' '+v.measure+
         ' · Grundkosten '+germanMoney(v.base/100)+' · Verbrauch '+germanMoney(v.usage/100)+' · CO₂-Vermieteranteil '+germanMoney(v.owner/100));
       }
       panel.append(item);
      }
     }
     year.addEventListener('change',render);enabled.addEventListener('change',()=>{panel.hidden=!enabled.checked;});
     footer.append(action('Schließen',()=>{if(!busy)dialog.close();}));
     async function save(calculate){
      if(unit||busy||store!==privateSettlementStore||(!store&&!!window.NICAccess?.user?.id)||!permitSettlement('objects')||!permitSettlement('heating')||!permitSettlement('meters'))return;
      const next={...object,heating:config};
      if(calculate){
       if(!form.reportValidity())return;
       const basis=heatingBasis(next,selected.year);
       try{heatingResult(basis,input);}catch(error){status.textContent=error.message;return;}
       const old=object.heatingPeriods?.[selected.year];
       const history=old?[...old.history,{basis:old.basis,input:old.input,at:old.at}]:[];
       next.heatingPeriods={...object.heatingPeriods,[selected.year]:{input,basis:JSON.stringify(basis),at:new Date().toISOString(),history}};
      }
      const previous=savedObjects;
      savedObjects=previous.map(o=>o.id===object.id?next:o);
      if(!saveDraft(status,'')){savedObjects=previous;return;}
      busy=true;form.inert=true;
      try{
       await confirmSettlementStorage(store,store?.owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
       dialog.close();if(calculate)openPropertyHeating(scope,selected.year,object.id);
      }catch(error){status.textContent=settlementErrorMessage(error);}
      finally{busy=false;form.inert=false;}
     }
     if(!unit){
      const calculate=action('Berechnen und speichern',()=>save(true));
      calculate.classList.add('settlement-highlight');
      footer.append(action('Nur Anlage speichern',()=>save(false)),calculate);
     }
     form.addEventListener('submit',e=>e.preventDefault());
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     render();root.append(dialog);dialog.showModal();
    }
    function markHeatingRow(row,source){
     row.dataset.heatingSource=JSON.stringify(source);
     const icon=document.createElement('span');icon.textContent='♨';icon.title='Objektberechnung '+source.year;
     row.querySelector('.review-position').before(icon);
     for(const name of ['position','money','result'])row.querySelector('.review-'+name).readOnly=true;
     row.querySelector('.review-key').disabled=true;
    }
    function syncHeatingPositions(){
     const unit=billingUnitRecord(),object=savedObjects.find(o=>o.id===unit?.objectId);
     const year=byId('wizardYear').value,from=byId('wizardFrom').value,to=byId('wizardTo').value;
     if(!unit||taxDraftUnit==='archive'||settlementArchive.some(r=>r.unitId===unit.id&&r.periodStart===from&&r.periodEnd===to&&!r.editing))return true;
     const rows=reviewRows(),automatic=rows.filter(row=>row.dataset.heatingSource);
     if(!object?.heating?.enabled&&!automatic.length)return true;
     const status=byId('positionReviewStatus');
     const timeline=billingTimeline();
     const current=permitSettlement('heating',false)&&permitSettlement('meters',false)&&
      from===year+'-01-01'&&to===year+'-12-31'&&timeline?.length===1&&timeline[0].lease&&currentHeat(object,year);
     const conflict=rows.some(row=>!row.dataset.heatingSource&&[2,5].some(i=>valuesOf(row)[i].trim())&&/heiz|warmwasser|fernwärme|brennstoff|wärmepumpe|co₂|co2/i.test(valuesOf(row)[0]));
     const entry=current?.result?.units[unit.id];
     if(entry&&!conflict&&automatic.length===2&&automatic.every(row=>{
      const source=JSON.parse(row.dataset.heatingSource);
      return source.unit===unit.id&&source.at===current.period.at;
     }))return true;
     automatic.forEach(row=>row.remove());
     if(entry&&!conflict){
      for(const [kind,name] of [['heat','Heizkosten'],['water','Warmwasserkosten']]){
       const source={unit:unit.id,year,kind,at:current.period.at};
       const amount=(entry[kind].total/100).toFixed(2).replace('.',',');
       restorePositionRow('umlagefaehig',[name,'Direktzuordnung','','','',amount],[],{directImported:true,heatingSource:source,
        note:'Objekt '+year+' · CO₂ '+current.result.density+' kg/m²/a · Vermieter '+current.result.percent+' % ('+germanMoney(entry[kind].owner/100)+')'});
      }
     }
     updateSubtotals();
     if(!saveDraft(status,''))return false;
     if(conflict&&entry)status.textContent='Vorhandene Heiz- oder Warmwasserkosten haben Vorrang. Für die eigene Berechnung bitte die betreffenden Einträge prüfen und entfernen.';
     if(!entry&&object?.heating?.enabled&&!conflict){
      status.textContent='Eigene Heizkosten fehlen oder sind veraltet. Bitte Anlage, Zeitraum und Mietverhältnis prüfen und neu berechnen oder externe Kosten erfassen.';
      return false;
     }
     return true;
    }
    function openMeterEditor(scope){
     if(!permitSettlement(scope)||!permitSettlement(scope==='objects'?'objectMeters':'unitMeters'))return;
     const store=privateSettlementStore;
     if(!store&&window.NICAccess?.user?.id){settlementNotice('Persönlicher Speicher noch nicht verfügbar.');return;}
     const objectScope=scope==='objects';
     const records=()=>objectScope?savedObjects:savedUnits;
     const setRecords=next=>{if(objectScope)savedObjects=next;else savedUnits=next;};
     const id=objectScope?editingObjectId:editingUnitId;
     const subject=records().find(record=>record.id===id);
     if(!subject)return;
     let catalog;
     try{
      const raw=settlementStorage.getItem(heatingCatalogKey);
      catalog=raw?JSON.parse(raw):standardHeatingCatalog();
      if(!validateHeatingCatalog(catalog))throw Error();
     }catch{settlementNotice('Der Zählerarten-Katalog konnte nicht geladen werden.');return;}
     const prefix=objectScope?'Objektzähler':'Einheitenzähler';
     const context=objectScope?'Objekt · '+subject.fields.propertyName:
      'Einheit · '+[subject.name,subject.floor].filter(Boolean).join(' · ');
     const other={id:'meter-other',label:'Sonstiger Zähler',units:[],active:true};
     const order=['meter-electric','meter-gas','meter-cold-water','meter-hot-water','meter-heat','meter-allocator','meter-other'];
     const symbols={'meter-electric':['⚡','#d99c0b'],'meter-gas':['♨','#e59c1e'],'meter-cold-water':['💧','#167cb8'],'meter-hot-water':['♨','#dc5635'],'meter-heat':['≋','#dc5635'],'meter-allocator':['▥','#16834f'],'meter-other':['◴','#172033']};
     const money=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
     const formatReading=value=>value!==''&&Number.isFinite(Number(value))?money.format(Number(value)):'';
     const allowedFor=meter=>{
      const choices=[...catalog.meters,other].filter(item=>item.id===meter.kind||
       (item.active&&(!objectScope||item.id!=='meter-allocator')));
      if(meter.kind&&!choices.some(item=>item.id===meter.kind))
       choices.push({id:meter.kind,label:meter.label||meter.kind,units:[meter.unit]});
      return choices.sort((a,b)=>(order.indexOf(a.id)<0?99:order.indexOf(a.id))-(order.indexOf(b.id)<0?99:order.indexOf(b.id)));
     };
     const element=(tag,cls='',value='')=>{
      const node=document.createElement(tag);node.className=cls;node.textContent=value;return node;
     };
     const iconFor=kind=>{
      const [glyph,color]=symbols[kind]||symbols['meter-other'];
      const node=element('span','meter-kind-icon',glyph);node.style.color=color;node.setAttribute('aria-hidden','true');return node;
     };
     const dialog=element('dialog','card import-assignment-dialog meter-editor');
     const heading=element('header','meter-editor-heading');
     const headingText=element('div');
     const title=element('h3','','Zähler erfassen');
     headingText.append(title,element('p','muted',context));
     const close=action('×',()=>{if(!busy)dialog.close();});close.className='contact-edit meter-close';close.setAttribute('aria-label','Schließen');
     const headingIcon=element('span','meter-heading-icon');headingIcon.setAttribute('aria-hidden','true');headingIcon.innerHTML=objectScope?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 22V10l7-3v15M10 22V3l8-2v21M18 22V8l3 2v12M1 22h22M13 6v2m3-3v2m-3 3v2m3-3v2m-3 3v2m3-3v2M6 12v2m0 2v2"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m2 11 10-9 10 9M5 10v12h5v-8h4v8h5V10"/></svg>';heading.append(headingIcon,headingText,close);
     const body=element('div','meter-editor-body');
     dialog.append(heading,body);
     dialog.lang='de';dialog.setAttribute('aria-label',prefix+' verwalten');
     let busy=false;
     dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
     dialog.addEventListener('close',()=>dialog.remove(),{once:true});
     function field(container,labelText,type,value,required=false){
      const label=element('label','field');
      const caption=element('span','meter-field-label',labelText);
      if(required)caption.append(element('span','meter-required',' *'));
      const input=element('input');input.type=type;
      if(type==='checkbox')input.checked=!!value;else input.value=value??'';
      if(type==='text')input.maxLength=200;
      if(type==='date'){input.min='1000-01-01';input.max='9999-12-31';}
      input.required=required;label.append(caption,input);container.append(label);return input;
     }
     function currentMeters(){return records().find(record=>record.id===id)?.meters||[];}
     function makeFooter(form,back){
      const footer=element('div','foot-actions meter-editor-footer');
      const cancel=action('Abbrechen',back);
      const submit=element('button','btn primary meter-save','Speichern');submit.type='submit';
      footer.append(cancel,submit);form.append(footer);return footer;
     }
     function showList(){
      title.textContent=prefix;dialog.setAttribute('aria-label',prefix);
      body.replaceChildren();
      for(const meter of currentMeters()){
       const button=action('',()=>showForm(meter));button.className='meter-list-row';
       const text=element('span','meter-list-text');
       text.append(element('strong','',meter.label),element('small','muted',[meter.number,meter.location].filter(Boolean).join(' · ')));
       const last=[...(meter.readings||[])].sort((a,b)=>b.date.localeCompare(a.date))[0];
       button.append(iconFor(meter.kind),text,element('span','meter-list-value',last?formatReading(last.value)+' '+meter.unit:''),element('span','meter-list-edit','✎'));
       body.append(button);
      }
      const add=action('+ Zähler hinzufügen',()=>showForm());add.className='btn primary meter-save meter-add';
      body.append(add);
     }
     function showForm(original){
      title.textContent=prefix+' erfassen';dialog.setAttribute('aria-label',title.textContent);
      const meter=original?structuredClone(original):{id:modelId(),kind:'',label:'',number:'',location:'',unit:'',installed:'',active:true,readings:[]};
      const choices=allowedFor(meter);
      const form=element('form','meter-form'),status=element('p','meter-status');status.setAttribute('role','status');
      body.replaceChildren(form);
      const typeLabel=element('label','field');const typeCaption=element('span','meter-field-label','Zählerart');typeCaption.append(element('span','meter-required',' *'));typeLabel.append(typeCaption);
      // Native select preserves keyboard navigation and device accessibility. Its options carry the same colored symbols as the list.
      const kind=element('select');kind.required=true;kind.append(new Option('Zählerart auswählen',''));
      for(const item of choices)kind.append(new Option((symbols[item.id]||symbols['meter-other'])[0]+'  '+item.label,item.id));
      kind.value=meter.kind;typeLabel.append(kind);form.append(typeLabel);
      const number=field(form,'Zählernummer','text',meter.number,true);
      const location=field(form,'Raum / Einbauort','text',meter.location,true);
      const installed=field(form,'Einbaudatum (optional)','date',meter.installedInferred?'':meter.installed);
      const unitBox=element('div','meter-unit-choice');form.append(unitBox);
      let unitInput=null;
      function syncUnit(){
       const choice=choices.find(item=>item.id===kind.value),options=choice?.units||[];
       unitBox.replaceChildren();unitInput=null;
       if(kind.value==='meter-other'){
        unitInput=field(unitBox,'Maßeinheit','text',meter.unit,true);
        unitInput.maxLength=24;unitInput.placeholder='z. B. Liter';
       }else if(options.length>1){
        const label=element('label','field');label.append(element('span','meter-field-label','Maßeinheit'));
        unitInput=element('select');for(const unit of options)unitInput.append(new Option(unit,unit));
        if(!options.includes(meter.unit))meter.unit=options[0];
        unitInput.value=meter.unit;label.append(unitInput);unitBox.append(label);
       }else if(options.length===1){meter.unit=options[0];}
       else if(!kind.value){meter.unit='';}
       if(unitInput)unitInput.addEventListener('input',()=>{meter.unit=unitInput.value.trim();updateConsumption();});
      }
      const readingsTitle=element('h4','meter-readings-title','Ablesewerte');
      const history=element('div','meter-history');
      const consumption=element('div','meter-consumption');consumption.setAttribute('aria-live','polite');
      const addReading=action('+ Weiteren Ablesewert hinzufügen',()=>{meter.readings.push({date:'',value:'',method:'Vor Ort',note:''});renderReadings();history.querySelector('.meter-reading-row:last-child input')?.focus();});
      addReading.className='btn meter-add-reading';
      form.append(readingsTitle,history,addReading,consumption);
      const extra=element('details','meter-extra');
      const extraTitle=element('summary','','Weitere Angaben');extra.append(extraTitle);
      const extraFields=element('div','meter-extra-fields');extra.append(extraFields);form.append(extra);
      const calibration=field(extraFields,'Eich- oder Austauschdatum','date',meter.calibration);
      const labelInput=field(extraFields,'Individuelle Bezeichnung','text',meter.label);
      const noteLabel=element('label','field meter-note');
      const noteTitle=element('span','meter-field-label','Kurznotiz (optional)');
      const note=element('textarea');note.value=meter.note||'';note.maxLength=200;note.rows=2;note.placeholder='Hier kannst du eine kurze Notiz erfassen …';
      const noteCount=element('span','meter-note-count');
      const countNote=()=>{noteCount.textContent=note.value.length+' / 200';};
      note.addEventListener('input',countNote);countNote();
      noteLabel.append(noteTitle,note,noteCount);form.insertBefore(noteLabel,extra);
      const active=field(extraFields,'Aktiver Zähler','checkbox',meter.active!==false);
      const allocator=element('div','meter-extra-fields');extraFields.append(allocator);
      const radiator=field(allocator,'Heizkörper','text',meter.radiator);
      const factor=field(allocator,'Bewertungsfaktor','text',meter.factor);
      factor.inputMode='decimal';
      const rated=field(allocator,'Werte bereits bewertet','checkbox',meter.rated);
      const readingExtras=element('div','meter-extra-fields');extraFields.append(readingExtras);
      form.append(status);
      makeFooter(form,()=>{if(!busy){if(currentMeters().length)showList();else dialog.close();}});
      if(!meter.readings.length)meter.readings.push({date:'',value:'',method:'Vor Ort',note:''});
      function updateConsumption(){
       const completed=meter.readings.filter(r=>r.date&&r.value!==''&&Number.isFinite(Number(r.value))).sort((a,b)=>a.date.localeCompare(b.date));
       const start=completed[0],end=completed[completed.length-1],difference=completed.length>1?meterReadingDifference(start,end):null;
       for(const badge of history.querySelectorAll('.meter-reading-unit'))badge.textContent=meter.unit||'–';
       const year=end?.date?.slice(0,4);
       const annual=end?.date===year+'-12-31'&&(start?.date===year+'-01-01'||start?.date===(Number(year)-1)+'-12-31');
       consumption.classList.toggle('meter-consumption-warning',difference!==null&&difference<0);
       consumption.replaceChildren();
       if(difference===null||difference<0){consumption.textContent=difference===null?'Verbrauch wird aus zwei Ablesewerten ermittelt.':'Ablesewert ist rückläufig – bitte prüfen.';}
       else{consumption.append(element('strong','meter-consumption-label',kind.value==='meter-allocator'?'Ablesedifferenz':annual?'Jahresverbrauch':'Verbrauch im Ablesezeitraum'),element('strong','meter-consumption-value',money.format(difference)+' '+meter.unit));}
      }
      function renderReadings(){
       history.replaceChildren();readingExtras.replaceChildren();
       const header=element('div','meter-reading-row meter-reading-header');
       header.append(element('strong','','Datum *'),element('strong','','Zählerstand *'),element('span'));history.append(header);
       // Most recent reading first. Empty new rows stay at the bottom.
       const ordered=[...meter.readings].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
       ordered.forEach((reading,index)=>{
        const row=element('div','meter-reading-row');
        const date=element('input');date.type='date';date.required=true;date.min='1000-01-01';date.max='9999-12-31';date.value=reading.date;date.setAttribute('aria-label','Datum der Ablesung '+(index+1));
        const valueWrap=element('div','meter-reading-value');
        const value=element('input');value.type='text';value.inputMode='decimal';value.required=true;value.value=formatReading(reading.value);value.setAttribute('aria-label','Zählerstand '+(index+1));
        const unit=element('span','meter-reading-unit',meter.unit||'–');
        valueWrap.append(value,unit);
        const remove=action('',()=>{
         if(original?.readings?.some(r=>r.date===reading.date)&&!window.confirm('Diese Ablesung wirklich löschen?'))return;
         meter.readings=meter.readings.filter(r=>r!==reading);
         if(!meter.readings.length)meter.readings.push({date:'',value:'',method:'Vor Ort',note:''});
         renderReadings();
        });remove.className='btn meter-reading-delete';remove.innerHTML=deleteIcon;remove.title='Ablesung löschen';remove.setAttribute('aria-label','Ablesung '+(index+1)+' löschen');
        date.addEventListener('input',()=>{reading.date=date.value;updateConsumption();});
        value.addEventListener('input',()=>{
         const raw=value.value.trim();
         const valid=/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(raw);
         const normalized=valid?Number(raw.replace(/\./g,'').replace(',','.')):NaN;
         reading.value=raw&&Number.isFinite(normalized)&&normalized>=0?String(normalized):'';
         value.setCustomValidity(raw&&!reading.value?'Bitte einen gültigen Zählerstand eingeben (z. B. 1.234,50).':'');
         updateConsumption();
        });
        value.addEventListener('blur',()=>{if(reading.value!=='')value.value=formatReading(reading.value);});
        const dateCaption=element('span','meter-reading-mobile-label meter-reading-date-label','Datum *');dateCaption.setAttribute('aria-hidden','true');
        const valueCaption=element('span','meter-reading-mobile-label meter-reading-value-label','Zählerstand *');valueCaption.setAttribute('aria-hidden','true');
        row.append(dateCaption,date,valueCaption,valueWrap,remove);history.append(row);
        // Existing reading details remain available without cluttering the main mask.
        if(reading.note||reading.method!=='Vor Ort'){
         const method=element('select');
         for(const mode of ['Vor Ort','Fernablesung','Selbstablesung'])method.append(new Option(mode,mode));
         method.value=reading.method||'Vor Ort';method.addEventListener('change',()=>{reading.method=method.value;});
         const methodLabel=element('label','field');methodLabel.append(element('span','','Ableseart · '+(reading.date||'Neue Ablesung')),method);readingExtras.append(methodLabel);
         const rn=field(readingExtras,'Ablesebemerkung','text',reading.note);rn.addEventListener('input',()=>{reading.note=rn.value;});
        }
       });
       updateConsumption();
      }
      function syncKind(){
       allocator.hidden=kind.value!=='meter-allocator';
       syncUnit();updateConsumption();
      }
      kind.addEventListener('change',()=>{meter.kind=kind.value;meter.unit='';syncKind();});
      syncKind();renderReadings();
      form.addEventListener('invalid',event=>{const parent=event.target.closest('details');if(parent)parent.open=true;},true);
      form.addEventListener('submit',async event=>{
       event.preventDefault();
       if(busy||!permitSettlement(scope)||!permitSettlement(scope==='objects'?'objectMeters':'unitMeters')||privateSettlementStore!==store||(!store&&!!window.NICAccess?.user?.id)||
          !records().some(record=>record.id===id))return;
       meter.kind=kind.value;meter.number=number.value.trim();meter.location=location.value.trim();
       if(unitInput)meter.unit=unitInput.value.trim();
       const selected=choices.find(item=>item.id===meter.kind);
       meter.label=labelInput.value.trim()||selected?.label||'Zähler';
       if(original&&original.kind!==meter.kind&&meter.label===original.label)meter.label=selected?.label||meter.label;
       meter.calibration=calibration.value;meter.note=note.value;meter.active=active.checked;
       const dates=meter.readings.map(r=>r.date).sort();
       meter.installed=installed.value||dates[0]||'';
       meter.installedInferred=!installed.value;
       if(meter.kind==='meter-allocator'){
        meter.room=meter.location;meter.radiator=radiator.value;meter.rated=rated.checked;
        const raw=factor.value.trim().replace(',','.');
        meter.factor=raw;
       }
       const duplicate=currentMeters().some(item=>item.id!==meter.id&&canonical(item.number)===canonical(meter.number));
       if(!selected||!meter.number||!meter.location||!meter.unit||duplicate||!meter.installed||(meter.note.length>200&&meter.note!==(original?.note||''))||
          new Set(dates).size!==dates.length||meter.readings.some(r=>!r.date||r.value===''||!Number.isFinite(Number(r.value))||Number(r.value)<0||r.date<meter.installed)||
          (meter.calibration&&meter.calibration<meter.installed)||
          (meter.kind==='meter-allocator'&&meter.factor&&(!Number.isFinite(Number(meter.factor))||Number(meter.factor)<=0))){
        status.textContent=duplicate?'Diese Zählernummer ist bereits vorhanden.':'Bitte Zählerart, Zählernummer, Einbauort und Ablesewerte prüfen. Je Datum ist nur eine Ablesung möglich.';return;
       }
       const previous=records();
       const nextMeters=currentMeters().map(item=>item.id===meter.id?structuredClone(meter):item);
       if(!currentMeters().some(item=>item.id===meter.id))nextMeters.push(structuredClone(meter));
       setRecords(previous.map(record=>record.id===id?{...record,meters:nextMeters}:record));
       if(!saveDraft(status,'')){setRecords(previous);return;}
       busy=true;form.inert=true;close.disabled=true;
       try{
        await confirmSettlementStorage(store,store?.owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
        dialog.close();
       }catch(error){status.textContent=settlementErrorMessage(error);}
       finally{busy=false;form.inert=false;close.disabled=false;}
      });
     }
     if(currentMeters().length)showList();else showForm();
     root.append(dialog);dialog.showModal();
    }
    function preparationButton(label,caption,path,context){
     const button=document.createElement('button');button.type='button';button.className='contact-edit editor-preparation-button';
     button.title=label;button.setAttribute('aria-label',label+' für '+context);
     button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+path+'</svg>';
     const text=document.createElement('span');text.className='editor-preparation-caption';text.textContent=caption;button.append(text);
     return button;
    }
    function heatingElementForEditor(tag,cls){const element=document.createElement(tag);element.className=cls;return element;}
    const removeObject = editorDeleteButton(() => deleteObject(editingObjectId));
    byId('saveProperty').parentElement.prepend(removeObject);
    const objectPreparation=addPreparationActions(byId('saveProperty'),'das Objekt',byId('objectDetailPanel').querySelector('.split'),'objects');
    byId('saveProperty').closest('.foot-actions').before(byId('propertySaveStatus'));

    function openObjectAllocation(objectId){
     const objectSelect = byId('keyObjectSelect');
     if(!savedObjects.some(object=>object.id===objectId))return;
     objectSelect.value = objectId;
     loadObjectMappings();
     mappingGrid.querySelector('.allocation-mapping-group').open = true;
     root.querySelector('.settings-gear').click();
     root.querySelector('.settings-menu [data-section-option="schluessel"]').click();
     objectSelect.focus();
    }
    const allocationPath='<path d="M4 5h2m4 0h10M4 10h2m4 0h10M4 15h2m4 0h10M10 20h10"/>';
    function addAllocationAction(actions,context,getObjectId){
     const button=preparationButton('Kostenpositionen und Verteilerschlüssel','Kosten & Schlüssel',allocationPath,context);
     button.addEventListener('click',()=>openObjectAllocation(getObjectId()));actions.append(button);return button;
    }
    const objectAllocationButton=addAllocationAction(objectPreparation,'das Objekt',()=>editingObjectId);
    function recordRemoveButton(name,callback){
     const button=action('',callback);button.innerHTML=deleteIcon;button.className='contact-delete';button.setAttribute('aria-label',name+' löschen');button.title=name+' löschen';return button;
    }
    function deleteObject(id){
     const o=savedObjects.find(x=>x.id===id);if(!o)return;
     const ids=new Set(savedUnits.filter(u=>u.objectId===id).map(u=>u.id));
     const blocked=activeArchiveMatches(r=>r.objectId===id||ids.has(r.unitId));
     if(blocked.length){settlementNotice(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>ids.has(l.unitId)).length;
     if(!window.confirm('Objekt „'+o.fields.propertyName+'“ wirklich löschen? '+ids.size+' Einheit(en) und '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Kontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===id)for(const key of [...objectFields.map(x=>x[1]),'objectMatch','billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant','billingLandlord'])byId(key).value='';
     removeLeaseDependencies(l=>ids.has(l.unitId));
     savedUnits=savedUnits.filter(u=>!ids.has(u.id));savedObjects=savedObjects.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){settlementNotice(status.textContent);return;}
     if(editingObjectId===id){editObject(null);toggleObjectEntry(false);}
     if(ids.has(editingUnitId)){editUnit();toggleUnitEntry(false);}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function deleteUnit(id){
     const u=savedUnits.find(x=>x.id===id);if(!u)return;
     const blocked=activeArchiveMatches(r=>r.unitId===id);
     if(blocked.length){settlementNotice(archiveBlockMessage(blocked));return;}
     const count=savedLeases.filter(l=>l.unitId===id).length;
     if(!window.confirm('Einheit „'+u.name+'“ wirklich löschen? '+count+' Mietverhältnis(se) werden ebenfalls gelöscht. Mieterkontakte bleiben erhalten. Gespeicherte Abrechnungen: 0.'))return;
     const previous=masterDeleteSnapshot();
     if(objectByName(byId('objectName').value)?.id===u.objectId&&canonical(byId('reviewUnit').value)===canonical(u.name))for(const key of ['billingUnit','reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare','tenantContact','billingUnitTenant'])byId(key).value='';
     removeLeaseDependencies(l=>l.unitId===id);savedUnits=savedUnits.filter(x=>x.id!==id);
     const status=makeImportEl('p','');if(!commitMasterDeletion(previous,status)){settlementNotice(status.textContent);return;}
     if(editingUnitId===id){editUnit();toggleUnitEntry(false);byId('addUnit').focus();}
     renderUnits();renderBillingContacts();refreshPositionAllocations();
    }
    function sortedObjects(){
     return savedObjects.slice().sort((a,b)=>a.fields.propertyName.localeCompare(b.fields.propertyName,'de',{numeric:true,sensitivity:'base'}));
    }
    function renderObjects(){
     const list=byId('objectOverview');list.replaceChildren();
     const objects=sortedObjects();
     objectMasterPicker.replaceItems(objects.map(o=>[o.id,o.fields.propertyName]));
     objectMasterPicker.setActive(editingObjectId);
     objectSelection.hidden=!objects.length;
     if(!savedObjects.length){list.textContent='Noch keine Objekte vorhanden';return;}
     for(const o of objects){
      list.append(masterListButton(o.fields.propertyName,()=>{if(requestObjectEdit(o))revealMasterEditor('objectDetailPanel','propertyName');}));
     }
    }
    function masterListButton(name,open){
     const button=recordEditButton(name,open);button.className='master-list-button';
     button.removeAttribute('title');
     const title=document.createElement('span');title.textContent=name;
     button.prepend(title);return button;
    }
    const objectFields = [
     ['propertyName','objectName'], ['propertyStreet','objectStreet'],
     ['propertyPostal','objectPostal'], ['propertyCity','objectCity'],
     ['propertyArea','billingObjectArea'], ['propertyUnits','billingObjectUnits'], ['objectManager','billingObjectManager'],
     ['propertyOwnershipShare','billingObjectShare'], ['propertyBuildYear','billingBuildYear'], ['objectLandlord','billingObjectLandlord']
    ];
    // All selection paths share one mapping; restoring a draft fills only missing fields.
    function applyBillingUnitFields(unit,onlyMissing=false){
     if(!unit)return;
     for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,billingUnitShare:unit.share})){
      const field=byId(id);
      if(!onlyMissing||!field.value.trim())field.value=value??'';
     }
    }
    function refreshBillingChoices(){
     const object=objectByName(byId('objectName').value),keySelect=byId('keyObjectSelect');
     setObjectOptions(byId('objectMatch'),'Objekt auswählen',object?.id);
     const selectedKeyObject=keySelect.value||object?.id||(savedObjects.length===1?savedObjects[0].id:'');
     setObjectOptions(keySelect,'Objekt wählen',selectedKeyObject);loadObjectMappings();
     const unitSelect=byId('billingUnit');unitSelect.replaceChildren(new Option('Wohnung auswählen',''));
     for(const u of billingUnitChoices())unitSelect.add(new Option(u.name,u.id));
     const selected=savedUnits.find(u=>u.objectId===object?.id&&canonical(u.name)===canonical(byId('reviewUnit').value));
     unitSelect.value=selected?.id||'';
     applyBillingUnitFields(selected,true);
    }
    byId('objectMatch').addEventListener('change',event=>{
     const o=savedObjects.find(x=>x.id===event.target.value);if(!o)return;
     const conflict = objectFields.some(([source,target]) => {
      const value=byId(target).value;
      return value && value!==String(o.fields[source]??'');
     }) || byId('reviewUnit').value;
     if (conflict && activeWizardStep===1 && !window.confirm('Abweichende Objekt- und Wohnungsangaben durch die Auswahl ersetzen?')) {
      refreshBillingChoices();
      renderBillingContacts();
      return;
     }
     for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
     byId('billingLandlord').value=byId('billingObjectLandlord').value;
     for(const id of ['reviewUnit','unitLocation','billingUnitArea','billingUnitObjectArea','billingUnitShare'])byId(id).value='';
     clearBillingLeaseFields();
     refreshBillingChoices();renderBillingContacts();applyLearnedWegLabels(o);refreshPositionAllocations();
    });
    byId('billingObjectLandlord').addEventListener('change', () => {
     byId('billingLandlord').value = byId('billingObjectLandlord').value;
     renderBillingContacts();
    });
    byId('billingUnit').addEventListener('change', event => {
     const unit = billingUnitChoices().find(item => item.id === event.target.value);
     if (!unit) return;
     const object = savedObjects.find(record => record.id === unit.objectId);
     if (object && object.id !== byId('objectMatch').value) {
      byId('objectMatch').value = object.id;
      byId('objectMatch').dispatchEvent(new Event('change'));
      if (byId('objectMatch').value !== object.id) return;
     }
     const previousUnit=billingUnitRecord();
     if (previousUnit?.id!==unit.id && byId('reviewUnit').value &&
         !window.confirm('Abweichende Wohnungsangaben durch die Auswahl ersetzen?')) {
      refreshBillingChoices();
      renderBillingContacts();
      return;
     }
     applyBillingUnitFields(unit);
     byId('billingUnit').value = unit.id;
     const lease=billingTimeline()?.find(segment=>segment.lease)?.lease;
     if(lease) byId('tenantContact').value=String(lease.tenantId);
     if(!lease && previousUnit?.id!==unit.id) clearBillingLeaseFields();
     renderBillingContacts();refreshPositionAllocations();
    });
    byId('reviewUnit').addEventListener('change',()=>{
     const unit=billingUnitRecord();
     byId('billingUnit').value=unit?.id||'';
     if(!unit){renderBillingContacts();refreshPositionAllocations();return;}
     applyBillingUnitFields(unit);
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
    function clearBillingLeaseFields() {
     for (const id of ['tenantFrom','tenantTo']) {
      const field=byId(id);
      field.value='';
      delete field.dataset.leaseId;
      delete field.dataset.leaseUnit;
      masterDateDisplay.get(id).setCustomValidity('');
     }
    }
    function renderBillingContacts() {
     const timeline = billingTimeline();
     const segment = timeline?.find(item => item.lease);
     byId('tenantContact').disabled = !!timeline?.some(item=>item.lease);

     if (timeline !== null && ((segment?.lease.id || '') !== byId('tenantFrom').dataset.leaseId || byId('tenantFrom').dataset.leaseUnit !== billingUnitRecord()?.id)) {
      if (segment) byId('tenantContact').value = String(segment.lease.tenantId);
      byId('tenantFrom').value = segment?.lease.start || '';
      byId('tenantTo').value = segment?.lease.end || '';
      for(const id of ['tenantFrom','tenantTo'])masterDateDisplay.get(id).setCustomValidity('');
      byId('tenantFrom').dataset.leaseId = segment?.lease.id || '';
      byId('tenantFrom').dataset.leaseUnit = billingUnitRecord()?.id || '';
     }
     ownerLink?.setAttribute('data-value',contactName(contacts[byId('billingLandlord').value]));
     tenantLink?.setAttribute('data-value',contactName(contacts[byId('tenantContact').value]));
     objectLink?.setAttribute('data-value',byId('objectName').value);
     byId('billingUnitTenant').value = byId('tenantContact').value;
     const vacancy=byId('assistantVacancy');if(vacancy){const explicit=!!billingUnitRecord()&&confirmedVacancy===vacancyKey();vacancy.hidden=!explicit&&(timeline!==null||!validBillingPeriod());vacancy.textContent=explicit?'Leerstand rückgängig machen':'Gesamter Zeitraum: Leerstand';}
     const linkTenant=byId('billingLinkTenant');if(linkTenant)linkTenant.hidden=timeline!==null||!masterRecords.tenantContact().length;
     byId('billingTenancySummary').textContent = timeline
      ? timeline.map(segmentLabel).join(' | ') || 'Abrechnungszeitraum prüfen.'
      : '';
     syncInlineContact('billingLandlord');
     syncInlineContact('tenantContact');
     for (const picker of masterPickers.values()) picker.refresh();
     syncMasterDateDisplays();
     renderMasterOverview();
    }
    const billingTenancySummary = document.createElement('p');
    billingTenancySummary.id = 'billingTenancySummary';
    billingTenancySummary.className = 'mini';
    byId('billingTenantDetails').before(billingTenancySummary);
    const vacancyButton=action('Gesamter Zeitraum: Leerstand',()=>{if(!billingUnitRecord()&&!saveBillingMasterData()){showBillingMasterError();return;}if(!validBillingPeriod())return;const old=confirmedVacancy;confirmedVacancy=old===vacancyKey()?'':vacancyKey();if(!saveDraft(byId('billingMasterStatus'),confirmedVacancy?'Leerstand bestätigt.':'Leerstand aufgehoben.')){confirmedVacancy=old;return;}renderBillingContacts();renderMasterOverview();});vacancyButton.classList.add('contact-edit');vacancyButton.id='assistantVacancy';billingTenancySummary.after(vacancyButton);
    for (const id of ['wizardFrom', 'wizardTo', 'wizardYear', 'reviewUnit', 'objectName']) {
     byId(id).addEventListener('input', renderBillingContacts);
    }
    const billingManager = document.createElement('select');
    billingManager.id = 'billingObjectManager';
    contactSelections.push([billingManager.id, 'Verwalter/in']);
    detailsGroups[0].append(billingManager);

    function billingUnitChoices(){
     const object=objectByName(byId('objectName').value);
     return object ? savedUnits.filter(unit=>unit.objectId===object.id) : savedUnits;
    }
    const masterRecords = {
     billingLandlord: () => billingContactRecords('Vermieter/in'),
     objectMatch: () => savedObjects.map(({id, fields:f}) => [id, f.propertyName, [f.propertyStreet, f.propertyPostal, f.propertyCity]]),
     tenantContact: () => billingContactRecords('Mieter/in'),
     billingUnit: () => billingUnitChoices().map(u => {
      const o = savedObjects.find(record => record.id === u.objectId)?.fields;
      return [u.id, [u.name, u.floor].filter(Boolean).join(' · '), [o?.propertyName, o?.propertyStreet, o?.propertyPostal, o?.propertyCity]];
     }),
     billingObjectManager: () => billingContactRecords('Verwalter/in'),
    };
    function billingContactRecords(role) {
     return contacts.flatMap((contact, index) => contact?.[0] === role ?
      [[String(index), contactName(contact), [...contact.slice(5, 8), contact[companyIndex]?.name]]] : []);
    }
    const masterPickers = new Map();
    function createMasterPicker(id, placeholder, addManager) {
     const select = byId(id);
     const wrapper = document.createElement('div');
     wrapper.className = 'billing-master-picker';
     const trigger = action(placeholder, () => menu.hidden ? open() : close());
     trigger.classList.add('billing-master-trigger');
     const menu = document.createElement('div');
     menu.className = 'billing-master-menu';
     menu.hidden = true;
     trigger.setAttribute('aria-expanded', 'false');
     const search = document.createElement('input');
     search.type = 'search';
     search.className = 'billing-master-search';
     search.placeholder = 'Suchen…';
     search.setAttribute('aria-label', placeholder + ' – Bestand durchsuchen');
     const results = document.createElement('div');
     results.className = 'billing-master-results';
     function open() {
      if (trigger.hidden) return;
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      search.value = '';
      showMatches();
      search.focus();
     }
     function close() {
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
     }
     function choose(value) {
      if (value!==select.value && contactMasterForms.has(id) && contactMasterDirty(id) &&
       !window.confirm('Geänderte Kontaktangaben durch die Auswahl ersetzen?')) return;
      close();
      select.value = value;
      select.dispatchEvent(new Event('change', {bubbles:true}));
      refresh();
      trigger.focus();
     }
     function showMatches() {
      const terms = canonical(search.value).split(' ');
      const matches = masterRecords[id]().filter(([, label, detail]) =>
       terms.every(term => canonical([label, ...detail].join(' ')).includes(term)));
      results.replaceChildren(...matches.map(([value, label, detail]) => {
       const button = action(label, () => choose(value));
       button.className = 'contact-edit billing-master-choice';
       const subtitle = document.createElement('small');
       subtitle.textContent = detail.filter(Boolean).join(' · ');
       button.append(subtitle);
       return button;
      }));
      if (!matches.length) results.textContent = 'Keine passenden Datensätze gefunden.';
     }
     const remove = addManager && action('Zuordnung entfernen', () => choose(''));
     const add = addManager && action('+ Verwalterkontakt anlegen', addManager);
     if(remove)remove.classList.add('billing-master-manager-action');
     if(add)add.classList.add('billing-master-manager-action');
     const detach = !addManager && action('Auswahl lösen', () => {
      if (contactMasterForms.has(id)) {
       choose('');
      } else {
       select.value='';
       refresh();
      }
     });
     if(detach) detach.className='contact-edit';
     function refresh() {
      const records = masterRecords[id]();
      if (!records.length) close();
      trigger.hidden = !records.length;
      wrapper.hidden = !records.length && !add;
      if(detach)detach.hidden=!select.value;
      trigger.textContent = records.find(([key]) => key === select.value)?.[1] || placeholder;
      if (add) {
       remove.hidden = !select.value;
       const container = records.length ? menu : wrapper;
       if (add.parentElement !== container) container.append(add);
      }
     }
     search.addEventListener('input', showMatches);
     wrapper.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) { event.stopPropagation(); close(); trigger.focus(); }
     });
     wrapper.addEventListener('focusout', event => {
      if (event.relatedTarget && !wrapper.contains(event.relatedTarget)) close();
     });
     menu.append(search, results);
     if (remove) menu.append(remove);
     wrapper.append(trigger, menu);
     if(detach) wrapper.append(detach);
     select.before(wrapper);
     select.hidden = true;
     const label = fieldLabel(id);
     if (label) label.hidden = true;
     masterPickers.set(id, {refresh, open, focus: () => (trigger.hidden ? add : trigger)?.focus()});
     refresh();
    }
    const contactMasterForms = new Map();
    function createBillingContactForm(id, fields, hasBank) {
     const container = byId(id === 'billingLandlord' ? 'billingLandlordDetails' : 'billingTenantDetails');
     const grid = document.createElement('div');
     grid.className = 'form-grid billing-master-grid';
     const inputs = new Map();
     function addField(index, target) {
      const field = contactFields[index].parentElement.cloneNode(true);
      const input = field.querySelector('input');
      input.id = id + 'Field' + index;
      input.value = '';
      field.querySelector('label').htmlFor = input.id;
      field.classList.toggle('full', index === 5 || (hasBank && [4,8,9,10].includes(index)));
      target.append(field);
      inputs.set(index,input);
     }
     fields.forEach(index => addField(index, grid));
     container.append(grid);
     if (hasBank) {
      const bank = document.createElement('details');
      bank.className = 'billing-group billing-master-bank';
      const summary = document.createElement('summary');
      summary.textContent = 'Bankverbindung';
      const bankGrid = grid.cloneNode(false);
      for (const index of [8,9,10,11]) addField(index, bankGrid);
      bank.append(summary, bankGrid);
      container.append(bank);
     }
     contactMasterForms.set(id, {inputs, loaded:null});
    }
    function syncInlineContact(id) {
     const form = contactMasterForms.get(id);
     if (!form) return;
     const key = byId(id).value;
     const contact = key === '' ? null : contacts[Number(key)];
     if (form.loaded === contact) return;
     form.loaded = contact;
     for (const [index,input] of form.inputs) input.value = contact?.[index] || '';
    }
    function contactMasterDirty(id) {
     const form = contactMasterForms.get(id);
     return [...form.inputs].some(([index,input]) => input.value.trim() !== (form.loaded?.[index] || ''));
    }
    function takeBillingContact(id) {
     const form = contactMasterForms.get(id);
     const select = byId(id);
     const status = byId('billingMasterStatus');
     const role = id === 'billingLandlord' ? 'Vermieter/in' : 'Mieter/in';
     const contact = form.loaded?.slice() || [role];
     for (const [index,input] of form.inputs) contact[index] = input.value.trim();
     if (!contactName(contact)) {
      status.textContent = 'Bitte einen Namen eingeben.';
      form.inputs.get(2).focus();
      return false;
     }
     const duplicate = contacts.findIndex(candidate => candidate?.[0] === role &&
      [1,2,4,5,6,7].every(index => canonical(candidate[index]) === canonical(contact[index])));
     if (select.value!=='' && contactMasterDirty(id) && !window.confirm('Änderungen für den vorhandenen Kontakt übernehmen?')) return false;
     if (select.value !== '' && duplicate >= 0 && duplicate !== Number(select.value)) {
      status.textContent = 'Dieser Kontakt ist bereits vorhanden. Bitte wähle ihn aus dem Bestand.';
      return false;
     }
     const index = select.value === '' ? (duplicate < 0 ? contacts.length : duplicate) : Number(select.value);
     const previous = contacts;
     if (duplicate < 0 || select.value !== '') {
      contacts = contacts.slice();
      contacts[index] = contact;
     }
     const old = select.value;
     updateContacts();
     select.value = String(index);
     if (id === 'billingLandlord') byId('billingObjectLandlord').value = select.value;
     if (!saveDraft(status, '')) {
      contacts = previous;
      updateContacts();
      select.value = old;
      if (id === 'billingLandlord') byId('billingObjectLandlord').value = old;
      renderBillingContacts();
      return false;
     }
     renderContacts();
     renderBillingContacts();
     return true;
    }
    function beginBillingManager() {
     root.querySelector('[data-page="kontakte"]').click();
     openContact();
     contactReturnTarget = billingManager.id;
     contactRole.value = 'Verwalter/in';
     syncTenancyPanel();
     cancelBillingManager.hidden = false;
     contactFields[1].focus();
    }
    function returnFromBillingManager() {
     cancelBillingManager.hidden = true;
     root.querySelector('[data-page="abrechnung"]').click();
     setWizardStep(1);
     detailsGroups[0].open = true;
     masterPickers.get(billingManager.id).focus();
    }
    const cancelBillingManager = action('Abbrechen', returnFromBillingManager);
    cancelBillingManager.hidden = true;
    contactActions.append(cancelBillingManager);
    for (const [id,label] of [['billingLandlord','Vermieter'],['objectMatch','Objekt'],['tenantContact','Mieter'],['billingUnit','Wohnung'],[billingManager.id,'Verwaltung']]) {
     createMasterPicker(id,'Bitte '+label+' wählen',id === billingManager.id ? beginBillingManager : null);
    }
    createBillingContactForm('billingLandlord',[1,2,5,6,7,3,4],true);
    createBillingContactForm('tenantContact',[1,2,3,4,5,6,7],false);
    for (const id of ['billingLandlord','tenantContact']) {
     byId(id).addEventListener('change', () => {
      if (id === 'billingLandlord') byId('billingObjectLandlord').value = byId(id).value;
      syncInlineContact(id);
      renderMasterOverview();
     });
    }
    const linkTenant=action('Mieter der Wohnung zuordnen',()=>{
     masterAccordionGroups[2].open=true;
     masterPickers.get('tenantContact').open();
    });
    linkTenant.id='billingLinkTenant';
    linkTenant.hidden=true;
    const billingMasterStatus = byId('billingMasterStatus');
    const masterSave = [
     () => takeBillingContact('billingLandlord'),
     () => saveBillingObject(),
     () => takeBillingContact('tenantContact'),
     () => saveBillingMasterData(true),
    ];
    masterAccordionGroups.forEach((group,index) => {
     const button = action('Daten übernehmen', () => {
      billingMasterStatus.textContent = '';
      if(index===3 && ocrMasterNeedsAssignment()&&!ocrMasterApproved()){
       showOcrMasterAssignment(()=>button.click());
       return;
      }
      if (!masterSave[index]()) {
       if(!masterAccordionGroups.some(candidate=>candidate.open))group.open=true;
       return;
      }
      renderMasterOverview();
      const next = masterState().findIndex(([ready], nextIndex) => nextIndex>index && !ready);
      group.open=false;
      if (next>=0) {
       masterAccordionGroups[next].open=true;
       masterAccordionGroups[next].querySelector('summary').focus();
      } else {
       detailsNavigation.querySelector('[data-next]').focus();
      }
     });
     button.classList.add('settlement-highlight','billing-master-save');
     group.append(button);
    });
    function compactBillingLink(id, label) {
     const select=byId(id);
     const field=select.closest('.field');
     const output=document.createElement('p');
     output.className='billing-master-link';
     output.dataset.label=label;
     field.replaceWith(output);
     output.append(select);
     select.hidden=true;
     return output;
    }
    const ownerLink=compactBillingLink('billingObjectLandlord','Vermieter');
    const tenantLink=compactBillingLink('billingUnitTenant','Mieter');
    const objectLink=document.createElement('p');
    objectLink.className='billing-master-link';
    objectLink.dataset.label='Objekt';
    tenantLink.before(objectLink);
    for(const id of ['objectMatch','tenantContact','billingLandlord','billingUnit']){
     const select=byId(id);
     const field=select.closest('.field');
     const picker=select.previousElementSibling;
     const group=select.closest('.billing-master-group');
     group.querySelector('summary').after(picker);
     picker.append(select);
     field.remove();
    }
    const unitGrid=byId('reviewUnit').closest('.form-grid');
    unitGrid.classList.add('billing-master-grid');
    for (const id of ['reviewUnit','unitLocation','billingUnitShare']) byId(id).closest('.field').classList.add('full');
    unitGrid.append(...byId('billingUnitArea').closest('.billing-unit-area-row').children);
    unitGrid.querySelector('.billing-unit-area-row').remove();
    const dateGrid=byId('tenantFrom').closest('.form-grid');
    dateGrid.previousElementSibling.remove();
    for (const [id,label] of [['tenantFrom','Mietbeginn'],['tenantTo','Mietende (optional)']]) {
     fieldLabel(id).textContent=label;
     unitGrid.append(byId(id).closest('.field'));
    }
    dateGrid.remove();
    unitGrid.before(objectLink,tenantLink);
    unitGrid.after(billingTenancySummary,vacancyButton,linkTenant);
    draftFields.push(billingManager);
    const objectGrid=byId('objectName').closest('.billing-object-grid');
    objectGrid.classList.add('form-grid','billing-master-grid');
    for (const row of [...objectGrid.children]) {
     const fields=[...row.querySelectorAll('.field')];
     if (fields.length===1) fields[0].classList.add('full');
     row.replaceWith(...fields);
    }
    objectGrid.before(ownerLink);
    for(const [id,label] of [['billingObjectArea','Objektfläche gesamt'],['billingUnitObjectArea','Objektfläche der Einheit']]) fieldLabel(id).textContent=label;
    const masterDateDisplay = new Map();
    function syncMasterDateDisplays() {
     for (const [id, input] of masterDateDisplay) {
      if (input.validity.customError && !byId(id).value) continue;
      input.setCustomValidity('');
      input.value = byId(id).value.split('-').reverse().join('.');
     }
    }
    function focusMasterDate(id) {
     (masterDateDisplay.get(id)||byId(id)).focus();
    }
    for (const id of ['wizardFrom','wizardTo','tenantFrom','tenantTo']) {
     const canonicalDate = byId(id);
     const display = document.createElement('input');
     display.type = 'text';
     display.id = id+'Display';
     display.className = 'billing-master-date';
     display.inputMode = 'numeric';
     display.placeholder = 'TT.MM.JJJJ';
     display.autocomplete = 'off';
     fieldLabel(id).htmlFor = display.id;
     canonicalDate.hidden = true;
     canonicalDate.after(display);
     masterDateDisplay.set(id, display);
     display.addEventListener('input', () => {
      const raw=display.value.trim();
      const digits=raw.replace(/\D/g,'').slice(0,8);
      const formatted=[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join('.');
      const iso=/^(?:\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})$/.test(raw)
       ? importDate(raw) : digits.length===8 ? importDate(formatted) : '';
      display.value=iso ? iso.split('-').reverse().join('.') : formatted;
      canonicalDate.value=iso;
      display.setCustomValidity(!display.value||iso?'':'Bitte ein gültiges Datum als TT.MM.JJJJ eingeben.');
      canonicalDate.dispatchEvent(new Event('input',{bubbles:true}));
     });
    }
    const unitCount=byId('billingObjectUnits');
    const countWrap=document.createElement('div');
    countWrap.className='input-with-unit';
    countWrap.dataset.unit='WE';
    unitCount.before(countWrap);
    countWrap.append(unitCount);

    function masterDecimal(value, machine=false) {
     const raw=String(value??'').trim();
     if(!raw) return '';
     if(!/^\d+(?:[.,]\d+)?$/.test(raw) && !/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw)) return null;
     return Number(raw.includes(',') ? raw.replace(/\./g,'').replace(',','.') :
      !machine && /^\d{1,3}(?:\.\d{3})+$/.test(raw) ? raw.replace(/\./g,'') : raw);
    }
    const masterDecimalIds=['billingObjectArea','billingObjectShare','billingUnitArea','billingUnitObjectArea','billingUnitShare'];
    byId('billingObjectArea').type='text';
    for (const id of masterDecimalIds) {
     const field=byId(id);
     field.inputMode='decimal';
     field.addEventListener('blur', () => {
      const value=masterDecimal(field.value);
      if (value!==null && value!=='') field.value=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
     });
    }
    function billingMasterError(id, message) {
     billingMasterStatus.textContent=message;
     const field=masterDateDisplay.get(id)||byId(id);
     field.closest('.billing-master-group').open=true;
     field.setAttribute('aria-invalid','true');
     const error=document.createElement('small');
     error.id='billingMasterFieldError';
     error.className='billing-master-field-error';
     error.textContent=message;
     byId(error.id)?.remove();
     field.closest('.field').append(error);
     field.setAttribute('aria-describedby',error.id);
     field.addEventListener('input',()=>{
      error.remove();
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
     },{once:true});
     field.focus();
     return false;
    }
    function saveBillingObject() {
     const fields=Object.fromEntries(objectFields.map(([key,id])=>[key,byId(id).value.trim()]));
     if(!fields.propertyName) return billingMasterError('objectName','Bitte die Objektbezeichnung eingeben.');
     if(!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1) return billingMasterError('billingObjectUnits','Bitte die Anzahl der Wohneinheiten eingeben.');
     if(!byId('billingBuildYear').checkValidity()) return billingMasterError('billingBuildYear','Bitte ein vierstelliges Baujahr eingeben.');
     if(!validBillingPeriod()) return billingMasterError(!byId('wizardFrom').value?'wizardFrom':'wizardTo','Bitte einen gültigen Abrechnungszeitraum eingeben.');
     for(const id of ['billingObjectArea','billingObjectShare']) if(masterDecimal(byId(id).value)===null) return billingMasterError(id,'Bitte eine gültige Zahl eingeben.');
     const old=savedObjects;
     const selected=savedObjects.find(o=>o.id===byId('objectMatch').value);
     const named=objectByName(fields.propertyName);
     if(selected && objectFields.some(([key,id])=>String(selected.fields[key]??'')!==byId(id).value) &&
       !window.confirm('Änderungen für das vorhandene Objekt übernehmen?')) return false;
     if(named && named!==selected && selected) return billingMasterError('objectName','Ein anderes Objekt verwendet bereits diese Bezeichnung.');
     const existing=selected||named;
     if(existing && !selected && !objectFields.every(([key,id])=>String(existing.fields[key]??'')===byId(id).value)) return billingMasterError('objectName','Bitte das vorhandene Objekt aus dem Bestand auswählen.');
     if(existing && fields.objectLandlord==='' && existing.fields.objectLandlord) return billingMasterError('objectName','Bitte den Vermieter auswählen.');
     const record=existing ? {...existing,fields:{...existing.fields,...fields}} : {id:modelId(),fields,allocationMapping:defaultMappings()};
     savedObjects=existing?savedObjects.map(o=>o.id===record.id?record:o):[...savedObjects,record];
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error||!saveDraft(billingMasterStatus,'')){
      savedObjects=old;
      if(error) billingMasterError('billingObjectUnits',error);
      return false;
     }
     refreshBillingChoices();
     renderUnits();
     renderBillingContacts();
     return true;
    }
    root.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{contactReturnTarget='';contactReturnUnit='';cancelDistributionTenant.hidden=true;}));
    byId('billingUnitTenant').addEventListener('change',event => {
     byId('tenantContact').value = event.target.value;
     renderBillingContacts();
    });
    function toggleUnitEntry(open){
     const body=byId('unitEntryBody'),button=byId('unitEntryToggle');body.hidden=!open;
     byId('unitEntryCard').querySelector('.entry-heading h3').textContent=open&&!editingUnitId?'Einheit erfassen':'Einheit bearbeiten';
     button.textContent=open?'−':'+';button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Einheitenerfassung schließen':'Einheitenerfassung öffnen');
    }
    byId('unitEntryToggle').addEventListener('click',()=>{
     if(byId('unitEntryBody').hidden&&unitEditorBaseline===null)editUnit();
     else toggleUnitEntry(byId('unitEntryBody').hidden);
    });
    let editingUnitId='',unitEditorBaseline=null,unitPageInitialized=false;
    const leaseEditor=document.createElement('details');leaseEditor.className='billing-group';
    const leaseSummary=document.createElement('summary');leaseSummary.textContent='Mietverhältnisse';leaseEditor.append(leaseSummary);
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
     // Unit leases have independent dates; contact dates are legacy defaults only.
     const independent=savedLeases.some(l=>String(l.tenantId)===id&&l.unitId!==unit.id)||Boolean(tenancy.start&&tenancy.start!==start);
     let candidate=savedLeases.map(l=>old&&l.id===old.id?{...l,end}:l);
     // Reopening an already recorded change must preserve the successor's identity and history.
     const matching=candidate.filter(l=>l.unitId===unit.id&&String(l.tenantId)===id&&l.start===start);
     if(matching.length>1)return fail('Mehrere identische Mietverhältnisse vorhanden. Bitte Datenbestand prüfen.');
     const successor=matching[0];
     if(successor&&successor.id===old?.id)return fail('Alter und neuer Mietvertrag dürfen nicht identisch sein.');
     if(!successor)candidate.push({id:modelId(),unitId:unit.id,tenantId:id,start,end:independent?'':tenancy.end||'',periods:independent?[]:tenancy.periods||[]});
     const error=modelError(savedObjects,savedUnits,candidate);if(error)return fail(error);
     const nextContacts=contacts.slice();
     if(!successor&&!independent){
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

    const unitPropertyTax=makeImportEl('input');
    unitPropertyTax.id='unitPropertyTax';
    unitPropertyTax.inputMode='decimal';
    const propertyTaxField=byId('unitShare').closest('.field').cloneNode(false);
    const propertyTaxLabel=makeImportEl('label','Grundsteuer');
    propertyTaxLabel.htmlFor=unitPropertyTax.id;
    const propertyTaxInput=makeImportEl('div');
    propertyTaxInput.className='input-with-unit annual-tax-input';
    propertyTaxInput.dataset.unit='Euro/Jahr';
    const propertyTaxUnit=makeImportEl('span','Euro/Jahr');
    propertyTaxUnit.id='unitPropertyTaxUnit';
    propertyTaxUnit.className='annual-tax-unit';
    unitPropertyTax.setAttribute('aria-describedby',propertyTaxUnit.id);
    propertyTaxInput.append(unitPropertyTax,propertyTaxUnit);
    propertyTaxField.append(propertyTaxLabel,propertyTaxInput);
    byId('unitShare').closest('.field').after(propertyTaxField);

    function formatAnnualPropertyTax(value){
     const text=String(value??'').trim();
     if(!text)return '';
     const localized=/^\d+\.\d{1,2}$/.test(text)?text.replace('.',','):text;
     if(!validReviewNumber(localized)||localized.startsWith('-')||localized.startsWith('−'))return null;
     const number=Number(localized.replace(/\./g,'').replace(',','.'));
     return Number.isSafeInteger(Math.round(number*100))?germanMoney(number).replace(/\s*€$/u,''):null;
    }
    unitPropertyTax.addEventListener('blur',()=>{
     const formatted=formatAnnualPropertyTax(unitPropertyTax.value);
     if(formatted!==null)unitPropertyTax.value=formatted;
    });
    const unitType=document.createElement('select');unitType.id='unitType';for(const kind of ['Wohnung','Garage','Stellplatz','Gewerbeeinheit','Sonstige Einheit'])unitType.add(new Option(kind,kind));const unitTypeField=document.createElement('div');unitTypeField.className='field full';const unitTypeLabel=document.createElement('label');unitTypeLabel.htmlFor='unitType';unitTypeLabel.textContent='Einheitenart';unitTypeField.append(unitTypeLabel,unitType);byId('unitShare').closest('.form-grid').append(unitTypeField);
    const unitEditFields={unitName:'name',unitFloor:'floor',unitArea:'area',unitObjectArea:'objectArea',unitShare:'share',unitRooms:'rooms',unitGardenArea:'gardenArea'};
    const unitObjectSelect = byId('unitObjectSelect');
    const oldUnitObjectSwitcher=unitObjectSelect.closest('.object-switcher');
    const unitObjectMenu=createEditorRecordPicker('Objekt auswählen','Objekt suchen oder auswählen',id=>{
     if(id===unitObjectSelect.value)return true;
     if(editingUnitId&&!canReplaceUnit())return false;
     unitObjectSelect.value=id;unitObjectSelect.dispatchEvent(new Event('change'));return true;
    });
    unitObjectMenu.element.classList.add('unit-object-menu');
    unitObjectSelect.hidden=true;
    const unitObjectField=document.createElement('div');
    unitObjectField.className='master-selection unit-object-field';
    const unitObjectLabel=document.createElement('span');
    unitObjectLabel.className='master-selection-label';unitObjectLabel.textContent='Objekt auswählen';
    unitObjectField.append(unitObjectLabel,unitObjectMenu.element,unitObjectSelect);
    byId('unitEntryCard').parentElement.before(unitObjectField);
    oldUnitObjectSwitcher.remove();
    const unitMasterPicker=createEditorRecordPicker('Einheit auswählen','Einheit suchen oder auswählen',id=>{
     const unit=savedUnits.find(u=>u.id===id);
     if(!unit||!requestUnitEdit(unit))return false;
     revealMasterEditor('unitEntryCard','unitName');return true;
    });
    const unitSelection=mountMasterSelection(byId('unitEntryCard').parentElement,unitMasterPicker,'Einheit auswählen');
    function unitEditorState(){
     return JSON.stringify([unitObjectSelect.value,...Object.keys(unitEditFields).map(id=>byId(id).value),
      unitPropertyTax.value,unitType.value,...['unitBalcony','unitCellar','unitParking'].map(id=>byId(id).checked),
      previousTenant.value,previousEnd.value,nextTenant.value,nextStart.value]);
    }
    function canReplaceUnit(){
     return unitEditorBaseline===null||unitEditorState()===unitEditorBaseline||
      window.confirm('Ungespeicherte Änderungen an der Einheit verwerfen?');
    }
    function requestUnitEdit(unit){
     if(unit&&unit.id===editingUnitId){toggleUnitEntry(true);return true;}
     if(!canReplaceUnit())return false;
     editUnit(unit);return true;
    }
    function refreshUnitMasterPicker(){
     const units=savedUnits.filter(u=>u.objectId===unitObjectSelect.value)
      .sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}));
     unitMasterPicker.replaceItems(units.map(u=>[u.id,u.name]));unitMasterPicker.setActive(editingUnitId);
     unitSelection.hidden=!units.length;
    }
    function editUnit(unit=null){
     editingUnitId=unit?.id||'';toggleUnitEntry(true);
     if (unit) {
      unitObjectSelect.value = unit.objectId;
      unitObjectMenu.setActive(unitObjectSelect.value);
      for(const rows of root.querySelectorAll('.unit-building-group tbody')){
       if(rows.closest('.unit-building-group').dataset.objectId===unit.objectId)rows.id='unitRows';
       else if(rows.id==='unitRows')rows.removeAttribute('id');
      }
     }
     refreshUnitMasterPicker();
     updateUnitMetrics();
     for(const [id,key] of Object.entries(unitEditFields))byId(id).value=unit?.[key]??'';
     unitPropertyTax.value=formatAnnualPropertyTax(unit?.annualPropertyTax)??'';
     unitType.value=unit?.type==='Tiefgarage'?'Garage':unit?.type||'Wohnung';
     for(const [id,key] of [['unitBalcony','balcony'],['unitCellar','cellar'],['unitParking','parking']])byId(id).checked=!!unit?.[key];
     byId('saveUnit').textContent=unit?'Änderungen speichern':'Einheit übernehmen';
     byId('unitName').closest('article').querySelector('h3').textContent=unit?'Einheit bearbeiten':'Einheit erfassen';
     setEditorDeleteTarget(removeUnit, unit?.name ?? null);
     byId('unitSaveStatus').hidden=true;
     root.querySelector('.unit-features').open=false;
     refreshLeaseEditor(unit);
     unitEditorBaseline=unitEditorState();
    }
    const removeUnit = editorDeleteButton(() => deleteUnit(editingUnitId));
    byId('saveUnit').before(removeUnit);
    const unitPreparation=addPreparationActions(byId('saveUnit'),'die Einheit',byId('unitEntryCard').querySelector('.entry-heading'),'units');
    addAllocationAction(unitPreparation,'das zugehörige Objekt der Einheit',()=>unitObjectSelect.value);
    const unitOverviewTable=byId('unitRows').closest('table'),unitOverviewCard=unitOverviewTable.closest('article');
    const unitOverviewColumn=document.createElement('div');
    unitOverviewColumn.className='unit-overview-column';
    byId('unitEntryCard').after(unitOverviewColumn);
    unitOverviewCard.remove();
    const unitListTools=document.createElement('div');unitListTools.className='unit-list-tools';unitListTools.hidden=true;
    const unitListSearch=document.createElement('input');unitListSearch.type='search';unitListSearch.placeholder='Einheit, Objekt oder Mieter/in suchen';unitListSearch.setAttribute('aria-label','Einheiten suchen');
    const unitListFilters=document.createElement('details');unitListFilters.className='billing-group unit-list-filters';
    const unitListFilterTitle=document.createElement('summary');unitListFilterTitle.textContent='Einheiten filtern';unitListFilters.append(unitListFilterTitle);
    const unitListFilterFields=document.createElement('div');unitListFilterFields.className='form-grid';unitListFilters.append(unitListFilterFields);
    const unitListFloor=document.createElement('select'),unitListStatus=document.createElement('select');
    for(const [label,control] of [['Etage / Lage',unitListFloor],['Vermietungsstatus',unitListStatus]]){
     const field=document.createElement('label');field.className='field';field.append(document.createTextNode(label),control);unitListFilterFields.append(field);
    }
    for(const [value,label] of [['','Alle Mietstatus'],['rented','Vermietet'],['vacant','Nicht aktuell vermietet']])unitListStatus.add(new Option(label,value));
    unitListTools.append(unitListSearch,unitListFilters);
    const unitGroupList=document.createElement('div');unitGroupList.className='unit-group-list';
    unitOverviewColumn.append(unitListTools,unitGroupList);
    const unitGroupOpen=new Map();let unitFilterActive=false;
    function renderUnitGroups(){
     if(!unitFilterActive)for(const group of unitGroupList.querySelectorAll('.unit-building-group'))unitGroupOpen.set(group.dataset.objectId,group.open);
     const query=unitListSearch.value.trim().toLocaleLowerCase('de'),floor=unitListFloor.value,status=unitListStatus.value;
     unitFilterActive=!!(query||floor||status);
     unitGroupList.replaceChildren();
     const unitsByObject=new Map();
     for(const unit of savedUnits){
      if(!unitsByObject.has(unit.objectId))unitsByObject.set(unit.objectId,[]);
      unitsByObject.get(unit.objectId).push(unit);
     }
     const objects=savedObjects.slice().sort((a,b)=>a.fields.propertyName.localeCompare(b.fields.propertyName,'de',{numeric:true,sensitivity:'base'}));
     for(const object of objects){
      const units=(unitsByObject.get(object.id)||[]).sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}));
      const matches=!unitFilterActive?units:units.filter(u=>{
       const lease=currentLease(u.id),contact=lease?contacts[Number(lease.tenantId)]:null;
       return (!query||[u.name,u.floor,object.fields.propertyName,contact?contactName(contact):''].some(v=>String(v??'').toLocaleLowerCase('de').includes(query)))&&
        (!floor||String(u.floor??'')===floor)&&(!status||(status==='rented'?!!lease:!lease));
      });
      if(unitFilterActive&&!matches.length)continue;
      const group=document.createElement('details');group.className='unit-building-group';group.dataset.objectId=object.id;
      const summary=document.createElement('summary');summary.textContent=object.fields.propertyName;group.append(summary);
      const table=document.createElement('table');table.className='table';table.setAttribute('aria-label','Einheiten · '+object.fields.propertyName);
      const rows=table.createTBody();if(object.id===unitObjectSelect.value)rows.id='unitRows';
      let populated=false;
      const populate=()=>{
       if(populated)return;populated=true;
       for(const u of matches){
        const cell=rows.insertRow().insertCell();
        cell.append(masterListButton(u.name,()=>{if(requestUnitEdit(u))revealMasterEditor('unitEntryCard','unitName');}));
       }
       if(!matches.length){const cell=rows.insertRow().insertCell();cell.textContent='Noch keine Einheiten erfasst.';cell.className='muted';}
      };
      summary.addEventListener('click',()=>{if(!group.open)populate();});
      group.addEventListener('toggle',()=>{if(group.open)populate();});
      group.append(table);group.open=unitFilterActive||!!unitGroupOpen.get(object.id);
      if(group.open)populate();
      unitGroupList.append(group);
     }
     if(!unitGroupList.children.length){const empty=document.createElement('p');empty.className='muted';empty.textContent=unitFilterActive?'Keine passenden Einheiten.':'Noch keine Objekte vorhanden.';unitGroupList.append(empty);}
    }
    unitListSearch.addEventListener('input',renderUnitGroups);unitListFloor.addEventListener('change',renderUnitGroups);unitListStatus.addEventListener('change',renderUnitGroups);
    function hasLeaseGap(unitId){
     const periods = savedLeases.filter(lease => lease.unitId === unitId)
      .map(lease => ({start: dateDay(lease.start), end: lease.end ? dateDay(lease.end) : Infinity}))
      .filter(({start,end}) => Number.isFinite(start) && end >= start)
      .sort((a,b) => a.start-b.start);
     let coveredThrough = periods[0]?.end;
     for (const {start,end} of periods.slice(1)) {
      if (start > coveredThrough + 1) return true;
      coveredThrough = Math.max(coveredThrough,end);
     }
     return false;
    }
    function updateUnitMetrics(){
     const units=savedUnits.filter(u=>u.objectId===unitObjectSelect.value);
     byId('unitCount').textContent=units.length;byId('rentedCount').textContent=units.filter(u=>currentLease(u.id)).length;
     byId('vacantCount').textContent=units.filter(unit=>hasLeaseGap(unit.id)).length;
    }
    function renderUnits(){
     const select=byId('unitObjectSelect'),previous=select.value;
     setObjectOptions(select,'Objekt wählen',savedObjects.some(o=>o.id===previous)?previous:(savedObjects[0]?.id||''));
     unitObjectMenu.replaceItems(Array.from(select.options).filter(option=>option.value).map(option=>[option.value,option.text]));
     unitObjectMenu.setActive(select.value);
     unitObjectField.hidden=!savedObjects.length;
     refreshUnitMasterPicker();
     unitListTools.hidden=savedUnits.length<=8;
     if(unitListTools.hidden){unitListSearch.value='';unitListStatus.value='';}
     const previousFloor=unitListFloor.value;
     unitListFloor.replaceChildren(new Option('Alle Etagen',''));
     for(const floor of [...new Set(savedUnits.map(u=>String(u.floor??'')).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de',{numeric:true})))unitListFloor.add(new Option(floor,floor));
     if(Array.from(unitListFloor.options).some(option=>option.value===previousFloor)&&!unitListTools.hidden)unitListFloor.value=previousFloor;
     renderUnitGroups();
     updateUnitMetrics();
     renderObjects();refreshBillingChoices();
    }
    function openUnitsPage(force=false){
     if(unitPageInitialized&&!force){renderUnits();return;}
     unitPageInitialized=true;
     const selected=byId('unitObjectSelect').value;const firstUnit=savedUnits.filter(u=>!selected||u.objectId===selected).sort((a,b)=>a.name.localeCompare(b.name,'de',{numeric:true,sensitivity:'base'}))[0];
     editUnit(firstUnit);
     renderUnits();
    }
    byId('unitObjectSelect').addEventListener('change',()=>{if(editingUnitId)openUnitsPage(true);else renderUnits();});
    byId('addObject').addEventListener('click',()=>{if(requestObjectEdit(null))revealMasterEditor('objectDetailPanel','propertyName');});
    byId('addUnit').addEventListener('click',()=>{if(requestUnitEdit(null))revealMasterEditor('unitEntryCard','unitName');});
    byId('saveUnit').addEventListener('click', () => {
     const status = byId('unitSaveStatus');
     status.hidden = false;
     if (!byId('unitObjectSelect').value) {
      status.textContent = 'Speichere zuerst ein Objekt mit einer Bezeichnung.';
      return;
     }
     const annualPropertyTax=formatAnnualPropertyTax(unitPropertyTax.value);
     if(annualPropertyTax===null){
      status.textContent='Gib die Grundsteuer als gültigen Jahresbetrag ein.';
      unitPropertyTax.focus();return;
     }
     const unit = {annualPropertyTax,type:unitType.value,name:byId('unitName').value.trim(), floor:byId('unitFloor').value.trim(),
      area:byId('unitArea').value.trim(),objectArea:byId('unitObjectArea').value.trim(), share:byId('unitShare').value.trim(),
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
     // Keep the legacy tenant field only for compatibility with existing imports/migrations.
     // New units never create a lease; existing leases change only through the lease editor.
     unit.tenant=edited?.tenant??'';
     savedUnits=edited?savedUnits.map(u=>u.id===edited.id?{...u,...unit}:u):[...savedUnits,unit];savedLeases=nextLeases;
     const error=modelError(savedObjects,savedUnits,savedLeases);
     if(error){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;status.textContent=error;return;}
     const billingMatches=edited&&objectByName(byId('objectName').value)?.id===objectId&&canonical(byId('reviewUnit').value)===canonical(edited.name);
     const oldBilling={};
     if(billingMatches)for(const [id,value] of Object.entries({reviewUnit:unit.name,unitLocation:unit.floor,billingUnitArea:unit.area,billingUnitObjectArea:unit.objectArea,billingUnitShare:unit.share})){oldBilling[id]=byId(id).value;byId(id).value=value;}
     if(!saveDraft(status,'')){savedUnits=previous;savedLeases=previousLeases;contacts=previousContacts;for(const [id,value] of Object.entries(oldBilling))byId(id).value=value;return;}
     if(pendingChange){updateContacts();renderContacts();}editUnit(unit);toggleUnitEntry(false);renderUnits();if(billingMatches){renderBillingContacts();refreshPositionAllocations();}
    });
    function saveBillingMasterData(saveLease=false){
     const status=byId('billingMasterStatus');
     status.classList.remove('billing-master-error');
     const fail=message=>{status.textContent=message;return false;};
     if(ocrMasterNeedsAssignment()&&!ocrMasterApproved()){showOcrMasterAssignment();return fail('Bitte die Stammdatenzuordnung bestätigen.');}
     const fields=Object.fromEntries(objectFields.map(([source,target])=>[source,byId(target).value.trim()]));
     fields.objectLandlord=byId('billingLandlord').value||fields.objectLandlord;
     const name=byId('reviewUnit').value.trim();
     if(ocrImportAudit?.masterContext?.issues.some(i=>i.startsWith('Mehrere passende Objekte'))&&!ocrMasterApproved()&&!byId('objectMatch').value)return fail('Bitte das erkannte Objekt eindeutig auswählen.');
     if(!byId('billingBuildYear').checkValidity())return fail('Bitte ein vierstelliges Baujahr eingeben.');
     if(!fields.propertyName||!name||!Number.isInteger(Number(fields.propertyUnits))||Number(fields.propertyUnits)<1)return fail('Bitte zuerst die fehlenden Daten erfassen: Objektbezeichnung, Anzahl der Wohneinheiten und Wohnungsbezeichnung.');
     if(fields.objectLandlord==='')return fail('Bitte zuerst die Vermieterdaten erfassen. Wähle einen Vermieter aus oder lege einen Kontakt an.');
     const o=objectByName(fields.propertyName);
     if(byId('objectMatch').value&&byId('objectMatch').value!==o?.id)return fail('Objektbezeichnung stimmt nicht mit der Auswahl überein.');
     const objectId=o?.id||modelId();
     const u=savedUnits.find(x=>x.objectId===objectId&&canonical(x.name)===canonical(name));
     if(byId('billingUnit').value&&byId('billingUnit').value!==u?.id)return fail('Wohnungsbezeichnung stimmt nicht mit der Auswahl überein.');
     const unit={id:u?.id||modelId(),objectId,name,floor:byId('unitLocation').value.trim(),area:byId('billingUnitArea').value.trim(),objectArea:byId('billingUnitObjectArea').value.trim(),share:byId('billingUnitShare').value.trim(),tenant:'',rooms:'',gardenArea:'',balcony:false,cellar:false,parking:false};
     const previous=[savedObjects,savedUnits,savedLeases];
     if(saveLease){
      for(const id of masterDecimalIds.slice(2)) if(masterDecimal(byId(id).value)===null) return billingMasterError(id,'Bitte eine gültige Zahl eingeben.');
      const tenant=byId('tenantContact').value;
      const start=byId('tenantFrom').value;
      const end=byId('tenantTo').value;
      const leaseId=byId('tenantFrom').dataset.leaseId;
      const existing=savedLeases.find(lease=>lease.id===leaseId&&lease.unitId===unit.id&&lease.tenantId===tenant);
      const hasLeases=savedLeases.some(lease=>lease.unitId===unit.id);
      if(tenant!=='' && !masterDateDisplay.get('tenantTo').checkValidity())return billingMasterError('tenantTo','Bitte ein gültiges Mietende als TT.MM.JJJJ eingeben oder das Feld leer lassen.');
      if(tenant!=='' && (start || end || !hasLeases)){
       if(!Number.isFinite(dateDay(start)))return billingMasterError('tenantFrom','Bitte einen gültigen Mietbeginn eingeben.');
       if(end && (!Number.isFinite(dateDay(end)) || end<start))return billingMasterError('tenantTo','Mietende muss am oder nach dem Mietbeginn liegen.');
       const contactTerms=contacts[Number(tenant)]?.[contactFields.length]?.periods||[];
       const periods=existing?.periods||contactTerms.filter(period=>period.validFrom>=start&&(!end||period.validFrom<=end));
       const lease={...existing,id:existing?.id||modelId(),unitId:unit.id,tenantId:tenant,start,end,periods};
       const issue=leaseError(lease,savedLeases);
       if(issue)return billingMasterError('tenantFrom',issue);
       savedLeases=existing?savedLeases.map(item=>item.id===existing.id?lease:item):[...savedLeases,lease];
      }
     }
     if(!o)savedObjects=[...savedObjects,{id:objectId,fields,allocationMapping:defaultMappings()}];
     if(!u)savedUnits=[...savedUnits,unit];
     else if(saveLease)savedUnits=savedUnits.map(item=>item.id===u.id?{...u,name:unit.name,floor:unit.floor,area:unit.area,objectArea:unit.objectArea,share:unit.share}:item);
     const error=modelError(savedObjects,savedUnits,savedLeases);
     const masterContext=ocrImportAudit?.masterContext;
     const previousApproval=masterContext && {
      approvedObject:masterContext.approvedObject,approvedUnit:masterContext.approvedUnit,approval:masterContext.approval
     };
     if(!error&&masterContext)Object.assign(masterContext,{approvedObject:objectId,approvedUnit:unit.id,approval:ocrMasterSignature()});
     if(error||!saveDraft(status,'')){
      [savedObjects,savedUnits,savedLeases]=previous;
      if(masterContext)Object.assign(masterContext,previousApproval);
      if(error)return fail(error);
      return false;
     }
     renderUnits();renderBillingContacts();return true;
    }
    let settlementPayments = {};
    function saveDraft(status, message, resetBilling = false) {
     try {
      if(modelBlocked){status.textContent='Altdatenkonflikt: Speicherung gesperrt. Bitte Daten prüfen.';return false;}
      settlementStorage.setItem(storageKey, JSON.stringify({
       modelVersion:2, taxDraftUnit:resetBilling?'':taxDraftUnit, confirmedVacancy:resetBilling?'':confirmedVacancy, ocrImportAudit:resetBilling?null:ocrImportAudit, objects:savedObjects, leases:savedLeases, settlementPayments, manualTemplatePrepared: !resetBilling && manualTemplatePrepared,
       fields: Object.fromEntries(draftFields.filter(field=>!field.id.startsWith('objectPositionKey') && (!resetBilling || !field.closest('#abrechnung'))).map(field => [field.id, field.value])),
       references: resetBilling ? {} : Object.fromEntries(Object.entries(balanceFields).map(([key, fields]) => [key, fields.map(field => field.input.value)])),
       contacts, units: savedUnits, rows: resetBilling ? [] : reviewRows().map(row => [row.dataset.category, valuesOf(row), positionFields.filter(field => row.querySelector(".review-" + field).getAttribute("aria-invalid") === "true"),{taxSource:row.dataset.taxSource||'',scope:row.dataset.allocationScope||'',basis:row.dataset.timeBasis||'',method:row.dataset.timeMethod||'',meter:JSON.parse(row.dataset.meter||'{}'),externalTarget:row.dataset.externalTarget||'',directImported:row.dataset.directImported==='true',heatingSource:JSON.parse(row.dataset.heatingSource||'null'),ocrOriginal:row.dataset.ocrOriginal||'',ocrInitial:row.dataset.ocrInitial||'',ocrValues:JSON.parse(row.dataset.ocrValues||'null'),note:row.querySelector('.review-note').value.trim(),autoFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.autoValue!==undefined),manualFields:['base','share'].filter(n=>row.querySelector('.review-'+n).dataset.manualValue),calculated:row.querySelector('.review-result').dataset.calculated==='true'}])
      }));
      status.textContent = privateSettlementStore?(message?'Änderung übernommen – Serverbestätigung beachten.':''):message;
      return true;
     } catch { status.textContent = 'Die Angaben konnten nicht gespeichert werden.'; return false; }
    }

    const exportPage = root.getElementById('datenexport');
    const exportStatus = exportPage.querySelector('[role="status"]');
    for (const [key, download, empty] of [
     ['master', exportMasterData, 'Keine gespeicherten Objekt- oder Kundendaten vorhanden.'],
     ['archive', exportSettlementData, 'Keine gespeicherten Mieterabrechnungen vorhanden.']
    ]) {
     const button=exportPage.querySelector('[data-export="'+key+'"]');
     const checkbox=exportPage.querySelector('[data-export-pdfs="'+key+'"]');
     checkbox.addEventListener('change',()=>{button.textContent=checkbox.checked?'ZIP herunterladen':'Excel herunterladen';});
     button.addEventListener('click',async()=>{
      button.disabled=checkbox.disabled=true;
      exportStatus.textContent='';
      try{
       const workbook=download();
       if(!workbook){exportStatus.textContent=empty;return;}
       if(checkbox.checked)await downloadPdfExport(key,workbook);
       else downloadExportFile(workbook.filename,workbook.blob);
      }catch(error){exportStatus.textContent=error.message||'Die Exportdatei konnte nicht erstellt werden.';}
      finally{button.disabled=checkbox.disabled=false;}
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
      ['objectBuildYear','Baujahr',['baujahr','errichtungsjahr']],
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
      ['annualPropertyTax','Grundsteuer (Euro/Jahr)',['grundsteuer','grundsteuer (euro/jahr)','grundsteuer (€/jahr)','grundsteuer jährlich']],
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
    const pdfExportLimit=75000000;
    const excelImportLimit=10000000;
    const pdfDocumentLimit=12000000;
    async function readZip(file,packageFile=false){
     const bytes=new Uint8Array(await file.arrayBuffer()), view=new DataView(bytes.buffer), files=new Map();
     if(bytes.length<22)throw Error(packageFile?'Keine gültige ZIP-Datei.':'Keine gültige XLSX-Datei.');
     let end=bytes.length-22;
     while(end>=Math.max(0,bytes.length-65557)&&view.getUint32(end,true)!==0x06054b50)end--;
     if(end<0||view.getUint32(end,true)!==0x06054b50||end+22+view.getUint16(end+20,true)!==bytes.length)throw Error(packageFile?'Keine gültige ZIP-Datei.':'Keine gültige XLSX-Datei.');
     let offset=view.getUint32(end+16,true), count=view.getUint16(end+10,true);
     if(count>3000)throw Error('Zu viele Excel-Dateibestandteile.');
     let totalRawSize=0;
     for(let n=0;n<count;n++){
      if(offset+46>end||view.getUint32(offset,true)!==0x02014b50)throw Error('Ungültiges Excel-Archiv.');
      const method=view.getUint16(offset+10,true), size=view.getUint32(offset+20,true), rawSize=view.getUint32(offset+24,true), nameSize=view.getUint16(offset+28,true), extra=view.getUint16(offset+30,true), comment=view.getUint16(offset+32,true), loc=view.getUint32(offset+42,true);
      const name=new TextDecoder().decode(bytes.slice(offset+46,offset+46+nameSize));
      totalRawSize+=rawSize;
      if(rawSize>(packageFile?pdfDocumentLimit:20000000)||totalRawSize>(packageFile?pdfExportLimit:40000000))throw Error('Excel-Datei zu groß.');
      if(files.has(name)||offset+46+nameSize+extra+comment>end||loc+30>offset||view.getUint32(loc,true)!==0x04034b50)throw Error('Ungültiger Excel-Dateibestandteil.');
      const at=loc+30+view.getUint16(loc+26,true)+view.getUint16(loc+28,true);
      if(at+size>offset||packageFile&&(method!==0||size!==rawSize))throw Error('Ungültiger ZIP-Dateibestandteil.');
      files.set(name,{method,size,at});offset+=46+nameSize+extra+comment;
     }
     async function read(name){
      const f=files.get(name);if(!f)return '';
      const data=bytes.subarray(f.at,f.at+f.size);
      if(f.method===0)return new TextDecoder().decode(data);
      if(f.method!==8||typeof DecompressionStream==='undefined')throw Error('Excel-Entpacken wird in diesem Browser nicht unterstützt. Bitte CSV verwenden.');
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
     }
     return {files,read,bytes:name=>{const f=files.get(name);if(!f)throw Error('Datei im ZIP fehlt: '+name);return bytes.subarray(f.at,f.at+f.size);}};
    }
    async function readXlsx(file){
     const {read}=await readZip(file);
     const parse=t=>new DOMParser().parseFromString(t,'application/xml');
     const shared=xmlNodes(parse(await read('xl/sharedStrings.xml')),'si').map(si=>xmlNodes(si,'t').map(t=>t.textContent).join(''));
     const workbook=parse(await read('xl/workbook.xml'));
     const relationships=xmlNodes(parse(await read('xl/_rels/workbook.xml.rels')),'Relationship');
     const sheets=xmlNodes(workbook,'sheet');
     if(!sheets.length||sheets.length>64)throw Error('Ungültige Anzahl von Excel-Tabellenblättern.');
     const tables=new Map();
     for(const sheet of sheets){
      const name=sheet.getAttribute('name');
      const rel=relationships.find(item=>item.getAttribute('Id')===sheet.getAttribute('r:id'));
      const target=rel?.getAttribute('Target')||'';
      const path=target.startsWith('/')?target.slice(1):'xl/'+target;
      if(!name||tables.has(name)||!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw Error('Ungültige Excel-Tabellenblattzuordnung.');
      const doc=parse(await read(path));
      if(!xmlNodes(doc,'sheetData').length)throw Error('Kein lesbares Tabellenblatt gefunden.');
      const rows=xmlNodes(doc,'row').map(row=>{
       const values=[];
       for(const cell of xmlNodes(row,'c')){
        const letters=(cell.getAttribute('r')||'A').match(/^[A-Z]+/)?.[0]||'A';
        const index=[...letters].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
        if(index>500)throw Error('Zu viele Spalten.');
        const raw=xmlNodes(cell,'v')[0]?.textContent||'',type=cell.getAttribute('t');
        values[index]=type==='s'?shared[Number(raw)]||'':type==='inlineStr'?xmlNodes(cell,'t').map(node=>node.textContent).join(''):raw;
       }
       return Array.from(values,value=>value??'');
      });
      tables.set(name,rows);
     }
     return tables;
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
    const masterHeaders=['Objektkennung','Objektbezeichnung','Straße','Hausnummer','Postleitzahl','Ort','Anzahl Wohneinheiten','Gesamtfläche','Gesamteigentumsanteile','Baujahr','Einheitenkennung','Wohnungsnummer','Etage','Wohnfläche','Objektfläche der Einheit','Eigentumsanteil','Anzahl Zimmer','Gartenfläche','Mieterkennung','Anrede','Vorname','Nachname','Telefon','E-Mail','Mieter Straße','Mieter Hausnummer','Mieter Postleitzahl','Mieter Ort','Mietbeginn','Mietende','Gültig ab','Kaltmiete','Betriebskosten','Heizkosten','Mietkaution','Zählernummer','Zählerart','Raum','Maßeinheit'];
    const masterGroups=[['Objektdaten',10,'344B65'],['Einheitendaten',8,'25638B'],['Mieterdaten',10,'28715B'],['Mietverhältnis',7,'946516'],['Zählerdaten (optional)',4,'68548B']];
    const xEsc=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
    const xCol=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
    function xZip(entries,type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'){
      const enc=new TextEncoder(),chunks=[],central=[];let offset=0,centralSize=0;
      const crcTable=Uint32Array.from({length:256},(_,value)=>{
       for(let bit=0;bit<8;bit++)value=(value>>>1)^((value&1)?0xedb88320:0);
       return value;
      });
      const crc=bytes=>{
       let value=0xffffffff;
       for(const byte of bytes)value=(value>>>8)^crcTable[(value^byte)&255];
       return (value^0xffffffff)>>>0;
      };
      for(const [name,value] of Object.entries(entries)){
        const n=enc.encode(name),b=typeof value==='string'?enc.encode(value):value,sum=crc(b),h=new Uint8Array(30),d=new DataView(h.buffer),q=new Uint8Array(46),e=new DataView(q.buffer);
        d.setUint32(0,0x04034b50,true);d.setUint16(4,20,true);d.setUint32(14,sum,true);d.setUint32(18,b.length,true);d.setUint32(22,b.length,true);d.setUint16(26,n.length,true);
        e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint32(16,sum,true);e.setUint32(20,b.length,true);e.setUint32(24,b.length,true);e.setUint16(28,n.length,true);e.setUint32(42,offset,true);
        chunks.push(h,n,b);central.push(q,n);offset+=h.length+n.length+b.length;centralSize+=q.length+n.length;
      }
      const end=new Uint8Array(22),d=new DataView(end.buffer);d.setUint32(0,0x06054b50,true);d.setUint16(8,central.length/2,true);d.setUint16(10,central.length/2,true);d.setUint32(12,centralSize,true);d.setUint32(16,offset,true);
      return new Blob([...chunks,...central,end],{type});
    }
    function downloadWorkbook(...args){
      const {filename,blob}=buildWorkbook(...args);
      downloadExportFile(filename,blob);
    }
    function downloadExportFile(filename,blob){
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }
    function buildWorkbook(filename,headers,groups,data,instructions,extra){
      const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
      const cell=(v,i,r,s=0)=>'<c r="'+xCol(i)+r+'" s="'+s+'"'+(typeof v==='number'?'><v>'+v+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xEsc(v)+'</t></is></c>');
      let at=0,top='',merges=[],styles=[],idx=[];
      groups.forEach(([name,count,color],g)=>{top+=cell(name,at,1,g+1);if(count>1)merges.push('<mergeCell ref="'+xCol(at)+'1:'+xCol(at+count-1)+'1"/>');for(let i=0;i<count;i++)idx.push(g+1);at+=count;styles.push(color);});
      const sheet='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+headers.map((h,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.max(18,h.length+4)+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+top+'</row><row r="2">'+headers.map((h,i)=>cell(h,i,2,idx[i])).join('')+'</row>'+data.map((row,j)=>'<row r="'+(j+3)+'">'+row.map((v,i)=>cell(v,i,j+3)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A2:'+xCol(headers.length-1)+Math.max(3,data.length+2)+'"/><mergeCells count="'+merges.length+'">'+merges.join('')+'</mergeCells></worksheet>';
      const extras=extra?(Array.isArray(extra)?extra:[extra]):[];
      const extraSheet=tab=>'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+tab.headers.map((header,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+Math.min(55,Math.max(20,header.length+4))+'" customWidth="1"/>').join('')+'</cols><sheetData><row r="1">'+tab.headers.map((header,i)=>cell(header,i,1,1)).join('')+'</row>'+tab.rows.map((row,j)=>'<row r="'+(j+2)+'">'+row.map((value,i)=>cell(value,i,j+2)).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+xCol(tab.headers.length-1)+Math.max(1,tab.rows.length+1)+'"/></worksheet>';
      const guide='<worksheet xmlns="'+ns+'"><cols><col min="1" max="1" width="100" customWidth="1"/></cols><sheetData>'+instructions.map((v,i)=>'<row r="'+(i+1)+'">'+cell(v,0,i+1,i===0?1:0)+'</row>').join('')+'</sheetData></worksheet>';
      const style='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="'+(styles.length+2)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+styles.map(v=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+v+'"/><bgColor indexed="64"/></patternFill></fill>').join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="'+(styles.length+1)+'"><xf fontId="0" fillId="0" borderId="0" xfId="0"/>'+styles.map((v,i)=>'<xf fontId="1" fillId="'+(i+2)+'" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>').join('')+'</cellXfs></styleSheet>';
      const tabs=[{name:'Daten',xml:sheet},...(extras.length?extras.map(tab=>({name:tab.name,xml:extraSheet(tab)})):[{name:'Anleitung',xml:guide}])];
      const worksheetType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml';
      const entries={'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+tabs.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="'+worksheetType+'"/>').join('')+'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
       '_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
       'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tabs.map((tab,i)=>'<sheet name="'+xEsc(tab.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
       'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'">'+tabs.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(tabs.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':style};
      tabs.forEach((tab,i)=>{entries['xl/worksheets/sheet'+(i+1)+'.xml']=tab.xml;});
      return {filename,blob:xZip(entries)};
    }
    function archivePdfIds(records){
     const ids=new Set();
     function collect(record){
      if(record.pdfId)ids.add(record.pdfId);
      for(const previous of record.history||[])collect(previous);
     }
     records.forEach(collect);
     return ids;
    }
    async function downloadPdfExport(kind,workbook){
     const store=privateSettlementStore;
     const snapshot=kind==='master'?settlementStorage.getItem(storageKey):null;
     const checkOwner=()=>{
      if(store!==privateSettlementStore||store&&window.NICAccess?.user?.id!==store.owner)throw Error('Benutzerkonto gewechselt.');
      if(kind==='master'&&snapshot!==settlementStorage.getItem(storageKey))throw Error('Stammdaten wurden geändert. Bitte Export erneut starten.');
     };
     const entries=Object.create(null),documents=[];
     let total=workbook.blob.size,missing=0;
     if(total>excelImportLimit)throw Error('Die Excel-Datei im Export überschreitet 10 MB.');
     entries[workbook.filename]=new Uint8Array(await workbook.blob.arrayBuffer());
     async function add(metadata,blob){
      checkOwner();
      if(!(blob instanceof Blob)||blob.size<5||blob.size>pdfDocumentLimit||(total+=blob.size)>pdfExportLimit)throw Error('Ein PDF fehlt, ist ungültig oder das ZIP-Größenlimit wurde überschritten.');
      const path='PDFs/'+String(documents.length+1).padStart(3,'0')+'.pdf';
      const bytes=new Uint8Array(await blob.arrayBuffer());
      if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('Ein gespeichertes Dokument ist keine gültige PDF-Datei.');
      entries[path]=bytes;
      documents.push({...metadata,path});
     }
     if(kind==='master'){
      if(!store)throw Error('Bitte für den Export der Kundenstamm-PDFs anmelden.');
      const records=await contactDocumentTransaction('readonly',target=>target.getAll());
      for(const {blob,id,contactId,name,createdAt} of records){
       if(contacts[Number(contactId)]&&blob?.type==='application/pdf')await add({id,contactId,name,createdAt},blob);
      }
     }else{
      for(const id of archivePdfIds(workbook.records)){
       checkOwner();
       const stored=await settlementPdfTransaction('readonly',target=>target.get(id));
       if(stored)await add({id},stored.pdf);
       else missing++;
      }
     }
     checkOwner();
     entries['ImmoCheck-Export.json']=JSON.stringify({format:'immocheck-pdf-export-v1',kind,workbook:workbook.filename,documents});
     const zip=xZip(entries,'application/zip');
     if(zip.size>pdfExportLimit||documents.length>2998)throw Error('Das ZIP-Paket überschreitet die Importgrenze von 75 MB oder enthält zu viele PDFs.');
     downloadExportFile(workbook.filename.replace(/\.xlsx$/,'.zip'),zip);
     if(missing)exportStatus.textContent='ZIP erstellt. '+missing+' referenzierte Original-PDFs waren im Archiv nicht verfügbar.';
     else if(!documents.length)exportStatus.textContent='ZIP erstellt. Für diesen Export sind keine gespeicherten PDFs verfügbar.';
    }
    async function readPdfExport(file){
     const zip=await readZip(file,true);
     const manifest=JSON.parse(await zip.read('ImmoCheck-Export.json'));
     const workbooks={master:'ImmoCheck_Objekt_und_Kundendaten.xlsx',archive:'ImmoCheck_Mieterabrechnungsdaten.xlsx'};
     if(manifest?.format!=='immocheck-pdf-export-v1'||!Object.hasOwn(workbooks,manifest.kind)||manifest.workbook!==workbooks[manifest.kind]||!Array.isArray(manifest.documents)||zip.files.size!==manifest.documents.length+2)throw Error('Kein gültiges ImmoCheck-Exportpaket.');
     const workbook=zip.bytes(manifest.workbook);
     if(workbook.length>excelImportLimit)throw Error('Die Excel-Datei im ZIP überschreitet 10 MB.');
     const ids=new Set(),paths=new Set();
     const documents=manifest.documents.map(item=>{
      if(!item||typeof item.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(item.id)||ids.has(item.id)||typeof item.path!=='string'||!/^PDFs\/\d+\.pdf$/.test(item.path)||paths.has(item.path))throw Error('Ungültige PDF-Zuordnung im ZIP.');
      ids.add(item.id);paths.add(item.path);
      const bytes=zip.bytes(item.path);
      if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('Ungültige PDF-Datei im ZIP.');
      return {...item,pdf:new Blob([bytes],{type:'application/pdf'})};
     });
     return {kind:manifest.kind,documents,sheets:await readXlsx(new Blob([workbook]))};
    }
    async function exportPdfDigest(blob){
     const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
     return Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
    }
    function exportNumber(value, localized = false) {
     const text = String(value ?? '').trim();
     if (!text || text === 'Offen') return '';
     const cleaned=text.replace(/\s*€$/,'');
     const number = localized || text.includes(',') ? (validReviewNumber(cleaned)?parseGermanNumber(cleaned):NaN) : Number(cleaned);
     return Number.isFinite(number) ? number : text;
    }
    function exportAddress(value) {
     const text = String(value ?? '').trim();
     return text.match(/^(.*?)[ ,]+(\d+\s*[a-z]?(?:\s*[-–/]\s*\d+\s*[a-z]?)?)$/i)?.slice(1) ?? [text, ''];
    }
    function restoreTab(name,data) {
     return {
      name,
      headers:[name+' v1','Daten'],
      rows:(JSON.stringify(data).match(/[\s\S]{1,12000}/gu)||[]).map((part,index)=>[index+1,part])
     };
    }
    function readRestoreTab(rows,name) {
     if(rows[0]?.[0]!==name+' v1'||rows.length<2||
       rows.slice(1).some(([index,part],i)=>Number(index)!==i+1||!part)){
      throw Error('Ungültiges Wiederherstellungsblatt: '+name+'.');
     }
     return JSON.parse(rows.slice(1).map(row=>row[1]).join(''));
    }
    function exportMasterData() {
     const rows = savedObjects.flatMap(object => {
      const f = object.fields;
      const property = [object.id, f.propertyName, ...exportAddress(f.propertyStreet), f.propertyPostal, f.propertyCity,
       ...[f.propertyUnits, f.propertyArea, f.propertyOwnershipShare, f.propertyBuildYear].map(value => exportNumber(value))];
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
     return buildWorkbook('ImmoCheck_Objekt_und_Kundendaten.xlsx', masterHeaders, masterGroups, rows, [], [{
      name: 'Kontakte',
      headers: ['Kontaktkennung', 'Kontaktrolle', 'Vorname', 'Name', 'Telefon', 'E-Mail', 'Straße und Hausnummer',
       'Postleitzahl', 'Ort', 'Kontoinhaber/in', 'Kreditinstitut', 'IBAN', 'BIC', 'Firma', 'Steuer-Nr.', 'Steuer-ID', 'HRA', 'HRB', 'Mietkaution'],
      rows: customers
     },restoreTab('ImmoCheck-Stammdaten',{objects:savedObjects,units:savedUnits,leases:savedLeases,contacts})]);
    }
    function exportSettlementData() {
     const records=JSON.parse(settlementStorage.getItem(archiveKey)||'[]');
     const draft=JSON.parse(settlementStorage.getItem(storageKey)||'{}');
     const hasDraft=Object.entries(draft.fields||{}).some(([k,v])=>['wizardYear','objectName','reviewUnit'].includes(k)&&String(v||'').trim())||(draft.rows||[]).some(row=>row[1]?.slice(2).some(v=>String(v||'').trim()));
     if(!records.length&&!hasDraft)return false;
     const details=[],distribution=[],periods=[],payments=[],meters=[],results=[],checks=[],history=[],inputs=[],rows=[];
     const money=v=>exportNumber(v,true), date=v=>Number.isFinite(v)?segmentDate(v):'';
     const safeJson=(v,fallback)=>{try{return typeof v==='string'?JSON.parse(v):v??fallback;}catch{return fallback;}};
     function addRecord(record,versionLabel){
      const link=[rows.length+1,record.id||'Entwurf',record.version??0];
      const report=record.report?restoreReportNode(record.report):null;
      const edit=record.editData||{},master=safeJson(edit.master,[]),leases=Array.isArray(master?.[2])?master[2]:[];
      const role=record.leaseId?'Mieter/in':versionLabel==='Entwurf'?'Entwurf':'Vermieter/in';
      let part='',section=0,summary=[];
      for(const element of report?.querySelector('.tenant-content')?.children||[]){
       if(element.matches('p')&&element.textContent.includes('Abrechnungszeitraum:')){part=element.textContent;section++;}
       if(element.matches('.settlement-totals')){
        const [cost,advance]=Array.from(element.querySelectorAll('dd'),n=>money(n.textContent));
        const balance=typeof cost==='number'&&typeof advance==='number'?Math.round((advance-cost)*100)/100:'';
        results.push([...link,section,part,cost,advance,balance]);summary.push({cost,advance,balance});
       }
       if(element.matches('.settlement-distribution')){
        const labels=Array.from(element.querySelectorAll('dt'),n=>n.textContent);
        Array.from(element.querySelectorAll('dd')).forEach((n,i)=>distribution.push([...link,section,part,labels[i],money(n.textContent)]));
       }
       if(element.matches('table'))for(const row of element.querySelectorAll('tbody tr:not(.total)')){
        const values=Array.from(row.cells,n=>n.textContent);
        if(values.length!==7){history.push([...link,versionLabel,'Abweichende historische Tabellenstruktur',record.savedAt,record.sentAt]);continue;}
        const [position,note,allocation,total,base,share,amount]=values;
        details.push([...link,section,part,element.previousElementSibling?.textContent,position,note,allocation,...[total,base,share,amount].map(money)]);
       }
      }
      for(const lease of (record.leaseId?leases.filter(l=>l.id===record.leaseId):leases)){
       const from=Math.max(dateDay(record.periodStart),dateDay(lease.start)),to=Math.min(dateDay(record.periodEnd),lease.end?dateDay(lease.end):dateDay(record.periodEnd));
       if(Number.isFinite(from)&&Number.isFinite(to)&&to>=from&&to-from<=3660){
        const proposed=scheduledAdvanceCents(lease,from,to),stored=edit.payments?.[JSON.stringify([lease.id,record.periodStart,record.periodEnd])];
        const actual=stored!==undefined&&stored!==''?money(stored):'';
        payments.push([...link,lease.id,String(lease.tenantId),date(from),date(to),proposed===null?'':proposed/100,actual,typeof actual==='number'&&proposed!==null?Math.round((actual-proposed/100)*100)/100:'']);
       }
       for(const term of lease.periods||[])periods.push([...link,lease.id,String(lease.tenantId),lease.start,lease.end,term.validFrom,...[term.coldRent,term.operatingCosts,term.heatingCosts].map(v=>exportNumber(v))]);
      }
      for(const [i,row] of (edit.rows||[]).entries()){
       const [block,values,flags,timing]=row;if(!Array.isArray(values)||!values.slice(2).some(v=>String(v??'').trim()))continue;
       const [name,allocation,total,base,share,amount]=values,meta=timing||{},ocr=meta.ocrValues||{};
       inputs.push([...link,i+1,block,name,allocation,meta.note,...[total,base,share,amount].map(money),meta.basis,meta.method,meta.externalTarget,(flags||[]).join(', '),ocr.sourceKey,meta.scope||(ocr.scoped?'Ja':''),...['total','base','part','share'].map(k=>money(ocr[k]))]);
       for(const [segment,value] of Object.entries(meta.meter||{})){
        const ids=safeJson(segment,[]);meters.push([...link,i+1,name,ids[0],ids[1],date(ids[2]),date(ids[3]),money(value)]);
       }
      }
      for(const [block,values] of Object.entries(edit.references||{}))if(Array.isArray(values))checks.push([...link,block,money(values[0]),money(values[1]),'Gespeicherte Belegreferenz']);
      for(const [block,values] of Object.entries(edit.ocrVerification?.references||{}))if(Array.isArray(values))checks.push([...link,block,money(values[0]),money(values[1]),'OCR-Referenz']);
      for(const issue of edit.ocrVerification?.issues||[])checks.push([...link,'','','',String(issue)]);
      const totals=record.leaseId&&summary.length===1?summary[0]:{};
      history.push([...link,versionLabel,report?'Bericht vorhanden':edit.rows?.length?'Eingabedaten vorhanden; kein Bericht':'Keine strukturierten Details gespeichert',record.savedAt,record.sentAt]);
      rows.push([...link,record.objectId,record.objectName,record.unitId,record.unit,exportNumber(record.year),role,record.tenantName,record.leaseId,record.tenantId,record.periodStart,record.periodEnd,versionLabel==='Historie'?'Historie · '+settlementStatus(record):versionLabel==='Entwurf'?'Entwurf':settlementStatus(record),record.savedAt,record.sentAt,totals.cost,totals.advance,totals.balance]);
     }
     for(const record of orderedArchive(records)){
      addRecord(record,'Aktuell');
      for(const previous of record.history||[])addRecord({...previous,id:previous.id||record.id},'Historie');
     }
     if(hasDraft){
      const f=draft.fields||{},object=(draft.objects||[]).find(o=>o.fields?.propertyName===f.objectName),unit=(draft.units||[]).find(u=>u.objectId===object?.id&&u.name===f.reviewUnit);
      addRecord({id:'Entwurf',objectId:object?.id,unitId:unit?.id,objectName:f.objectName,unit:f.reviewUnit,year:f.wizardYear,periodStart:f.wizardFrom,periodEnd:f.wizardTo,editData:{rows:draft.rows,references:draft.references,ocrVerification:draft.ocrImportAudit?.verification,payments:draft.settlementPayments,master:[object,unit,(draft.leases||[]).filter(l=>l.unitId===unit?.id)]}},'Entwurf');
     }
     const keys=['Nr.','Abrechnungs-ID','Version'],tab=(name,headers,rows)=>({name,headers:[...keys,...headers],rows});
     const workbook=buildWorkbook('ImmoCheck_Mieterabrechnungsdaten.xlsx',[...keys,'Objektkennung','Objektbezeichnung','Einheitenkennung','Einheit','Abrechnungsjahr','Rolle','Name','Mietverhältnis-ID','Kontaktkennung','Zeitraum von','Zeitraum bis','Status','Gespeichert am','Versendet am','Gesamtkosten (€)','Vorauszahlung (€)','Saldo (€)'],
      [['Identifikation',3,'344B65'],['Objekt und Einheit',4,'25638B'],['Abrechnung',10,'28715B'],['Beträge',3,'946516']],rows,[],[
      tab('Kostenpositionen',['Abschnitt-Nr.','Abrechnungsabschnitt','Kostengruppe','Position','Hinweis','Schlüssel','Gesamtkosten (€)','Gesamtanteil','Ihr Anteil','Ihr Betrag (€)'],details),
      tab('Verteilerschlüssel',['Abschnitt-Nr.','Abrechnungsabschnitt','Bezugsgröße','Wert'],distribution),
      tab('Zeitliche Verteilung',['Mietverhältnis-ID','Kontaktkennung','Mietbeginn','Mietende','Gültig ab','Kaltmiete (€)','BK monatlich (€)','HK monatlich (€)'],periods),
      tab('Vorauszahlungen',['Mietverhältnis-ID','Kontaktkennung','Von','Bis','Soll (€)','Manuell erfasst (€)','Abweichung (€)'],payments),
      tab('Verbrauchsdaten',['Positions-Nr.','Position','Einheiten-ID','Mietverhältnis-ID','Von','Bis','Verbrauch'],meters),
      tab('Abrechnungsergebnisse',['Abschnitt-Nr.','Abrechnungsabschnitt','Gesamtkosten (€)','Vorauszahlung (€)','Saldo (€)'],results),
      tab('Belegkontrolle',['Kostengruppe','Gesamtbetrag (€)','Anteil (€)','Quelle / Hinweis'],checks),
      tab('Abrechnungshistorie',['Stand','Datenverfügbarkeit','Gespeichert am','Versendet am'],history),
      tab('Berechnungseingaben',['Positions-Nr.','Kostengruppe','Position','Schlüssel','Hinweis','Gesamtbetrag (€)','Gesamtanteil','Ihr Anteil','Einheitenbetrag (€)','Zeitbasis','Zeitmethode','Personenzuordnung','Offene Prüfungen','Originalschlüssel','Teilbereich','OCR Gesamtbetrag (€)','OCR Basis','OCR Anteil','OCR Ergebnis (€)'],inputs),
      restoreTab('ImmoCheck-Abrechnungen',{
       records,
       master:{objects:savedObjects,units:savedUnits,leases:savedLeases,contacts},
       draft:hasDraft?{
        fields:Object.fromEntries(draftFields.filter(field=>field.closest('#abrechnung')&&Object.hasOwn(draft.fields||{},field.id)).map(field=>[field.id,draft.fields[field.id]])),
        rows:draft.rows||[],references:draft.references||{},payments:draft.settlementPayments||{},
        manualTemplatePrepared:draft.manualTemplatePrepared===true,ocrImportAudit:draft.ocrImportAudit||null
       }:null
      })
     ]);
     return {...workbook,records};
    }
    const masterGuide=['ImmoCheck | Importanleitung','Die Musterzeile vor dem Upload überschreiben oder löschen.','Eine Zeile pro Einheit und Mieter; beide Kopfzeilen unverändert lassen.','Objektkennung und Anschrift bei allen Einheiten desselben Objekts identisch angeben.','Einheitenkennung innerhalb des Objekts eindeutig vergeben; Wohnungsnummer als Text belassen.','Vorname, Nachname, Anschrift, Telefon und E-Mail möglichst vollständig erfassen.','Datumsangaben als JJJJ-MM-TT, Mietende bei laufendem Vertrag leer lassen. Beträge in Euro, Flächen in m².'];
    const templateLink=document.createElement('a');templateLink.href='#';templateLink.textContent='Objekt- und Mieterdaten';templateLink.addEventListener('click',event=>{event.preventDefault();downloadWorkbook('ImmoCheck_Objekt_und_Mieterdaten.xlsx',masterHeaders,masterGroups,[['OBJ-001','WEG – Musterstraße','Musterstraße','12','20095','Hamburg',12,840,10000,1965,'WE-001','092','2. OG links',70,70,833,3,0,'MI-001','Herr','Max','Mustermann','040 000000','max.mustermann@example.com','Musterstraße','12','20095','Hamburg','2025-01-01','','2025-01-01',750,150,90,2250,'MUSTER-001','Kaltwasser','Bad','m³']],masterGuide);});
    const templateIntro=wizardPanels[0].querySelector('.wizard-intro');if(templateIntro){templateIntro.append(document.createTextNode(' Du kannst PDF-Dateien und Handyfotos als JPG/JPEG, PNG oder WebP sowie Excel-Dateien (XLSX) und CSV-Dateien hochladen. Importvorlage: '),templateLink,document.createTextNode('. ImmoCheck-ZIP-Exporte kannst du hier ebenfalls importieren.'));}

    const importPanel=document.createElement('section');importPanel.className='card table-import-panel';importPanel.hidden=true;
    wizardPanels[0].append(importPanel);
    const importLogKey='nic-settlement-import-logs-v1';
    let importLogs=[];try{const stored=JSON.parse(settlementStorage.getItem(importLogKey)||'[]');if(Array.isArray(stored))importLogs=stored.slice(0,10);}catch{}
    const logSection=document.createElement('section');logSection.className='import-log-section';
    const logHead=document.createElement('div');logHead.className='entry-heading';
    const logTitle=document.createElement('h3');
    const logList=document.createElement('div');logList.id='settlementImportLogs';logList.hidden=true;
    const logToggle=action('Importprotokolle',()=>setImportLogsOpen(logList.hidden));
    function setImportLogsOpen(open){
     logList.hidden=!open;
     logSymbol.textContent=open?'−':'+';
     logToggle.setAttribute('aria-expanded',String(open));
    }
    logToggle.className='contact-edit import-log-toggle';
    logToggle.setAttribute('aria-controls',logList.id);
    logToggle.setAttribute('aria-expanded','false');
    const logSymbol=document.createElement('span');logSymbol.textContent='+';
    logSymbol.setAttribute('aria-hidden','true');
    logToggle.append(logSymbol);logTitle.append(logToggle);
    logHead.append(logTitle);logSection.append(logHead,logList);importPanel.after(logSection);
    // Import examples: isolated from recognition and billing state.
    const examples=document.createElement('section');
    examples.className='nic-import-examples';
    const examplesStyle=document.createElement('style');
    examplesStyle.textContent=`
      .nic-import-examples{margin:20px 0 0;min-width:0}
      .nic-import-examples h3{margin:0 0 12px}
      .nic-example-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
      .nic-example-tile{min-width:0;border:1px solid var(--nic-border);border-radius:12px;background:var(--nic-card,#fff);padding:12px;text-align:left;display:flex;flex-direction:column;gap:8px;color:inherit;font:inherit}
      .nic-example-tile strong{font-size:var(--nic-subtext-font-size,14px);line-height:1.35;hyphens:auto;overflow-wrap:anywhere}
      .nic-example-tile img{width:100%;height:104px;object-fit:contain;display:block;margin:auto}
      .nic-example-tile:hover,.nic-example-tile:focus-visible{border-color:var(--nic-green);outline-offset:3px}
      .nic-example-dialog{box-sizing:border-box;width:min(720px,94vw);max-height:90vh;padding:20px;border:1px solid var(--nic-border);border-radius:16px;background:var(--nic-card,#fff);color:var(--nic-ink);overflow:auto;font:inherit}
      .nic-example-dialog::backdrop{background:rgba(18,28,39,.55)}
      .nic-example-dialog img{display:block;object-fit:contain;width:100%;height:auto;margin:12px 0}
      .nic-example-dialog .nic-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .nic-example-dialog .nic-dialog-head h3{margin:0;min-width:0;overflow-wrap:anywhere}
      .nic-example-close .nic-close-icon{display:none}
      @media(max-width:767px),(max-width:1023px) and (max-height:540px){
        .nic-example-dialog .nic-dialog-head .nic-example-close{flex:0 0 44px;width:44px;min-width:44px;height:44px;padding:0;display:grid;place-items:center}
        .nic-example-dialog .nic-dialog-head button.nic-example-close{appearance:none;border:0!important;background:transparent!important;outline:none!important;box-shadow:none!important}
        .nic-example-close .nic-close-label{display:none}
        .nic-example-close .nic-close-icon{display:block;width:clamp(14px,4vmin,18px);height:auto}
        .nic-example-close:focus-visible .nic-close-icon{color:var(--nic-green);stroke-width:2.5}
      }
      #abrechnung .wizard-panel[data-panel="0"]{height:auto;min-height:420px}
      @media(max-width:1023px){.nic-example-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    examples.append(examplesStyle);
    const exampleHeading=document.createElement('h3');exampleHeading.textContent='Welche Belege kann ich importieren?';examples.append(exampleHeading);
    const exampleGrid=document.createElement('div');exampleGrid.className='nic-example-grid';examples.append(exampleGrid);
    const sampleDialog=document.createElement('dialog');sampleDialog.className='nic-example-dialog';sampleDialog.setAttribute('aria-labelledby','nic-example-title');
    const sampleHead=document.createElement('div');sampleHead.className='nic-dialog-head';
    const sampleTitle=document.createElement('h3');sampleTitle.id='nic-example-title';
    const sampleClose=action('Schließen',()=>sampleDialog.close());
    sampleClose.classList.add('nic-example-close');
    sampleClose.setAttribute('aria-label','Schließen');
    sampleClose.innerHTML='<span class="nic-close-label">Schließen</span><svg class="nic-close-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 4L16 16M16 4L4 16"/></svg>';
    const sampleImage=document.createElement('img');sampleImage.alt='';
    const sampleDownload=action('Excel-Importvorlage herunterladen',()=>templateLink.click());
    sampleDownload.hidden=true;
    sampleHead.append(sampleTitle,sampleClose);sampleDialog.append(sampleHead,sampleImage,sampleDownload);root.append(sampleDialog);
    const sampleSpecs=[
      ['WEG-Jahresabrechnung','Hausgeldvorschüsse','weg-jahresabrechnung.png',false],
      ['WEG-Einzelabrechnung','Einzeljahresabrechnung','weg-einzelabrechnung.png',false],
      ['Betriebskostenabrechnung','Mieteranteile, Vorauszahlungen und Guthaben','mieterabrechnung.png',false],
      ['Kontakte und Objektdaten','Excel / CSV','kontakte-objekte.png',true]
    ];
    function showExample(label,description,file,spreadsheet=false){
      sampleTitle.textContent=label;
      sampleImage.src=new URL('import-samples/'+file,templateUrl).href;
      sampleImage.alt=description;
      sampleDownload.hidden=!spreadsheet;
      sampleDialog.showModal();
      sampleDialog.scrollTop=0;
    }
    sampleSpecs.forEach(([label,description,file,spreadsheet])=>{
      const tile=document.createElement('button');tile.type='button';tile.className='nic-example-tile';tile.lang='de';tile.setAttribute('aria-label',label+' – Muster ansehen');
      const heading=document.createElement('strong');heading.textContent=label;
      const img=document.createElement('img');img.src=new URL('import-samples/'+file,templateUrl).href;img.alt=description;img.loading='lazy';
      tile.append(heading,img);tile.addEventListener('click',()=>showExample(label,description,file,spreadsheet));exampleGrid.append(tile);
    });
    importPanel.before(examples);

    function saveImportLogs(next){try{settlementStorage.setItem(importLogKey,JSON.stringify(next));importLogs=next;renderImportLogs();return true;}catch{notes.textContent='Importprotokoll konnte nicht gespeichert werden.';return false;}}
    function importLogName(filename){
     const now=new Date(),pad=n=>String(n).padStart(2,'0');
     return 'Import '+now.getFullYear()+pad(now.getMonth()+1)+pad(now.getDate())+' '+pad(now.getHours())+':'+pad(now.getMinutes())+':'+pad(now.getSeconds())+' '+filename;
    }
    function downloadImportLog(text){
     const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='Importprotokoll.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    function recordImportLog(st,accepted,rejected,costRows){
     return saveImportLogs([{id:modelId(),name:importLogName(st.filename),type:'table',accepted,rejected,...(costRows?{costRows}:{})},...importLogs].slice(0,10));
    }
    function renderImportLogs(){
     logList.replaceChildren();
     if(!importLogs.length){logList.append(makeImportEl('p','Noch keine Importprotokolle vorhanden.','muted'));return;}
     for(const log of importLogs){
      const entry=makeImportEl('div',undefined,'import-log-entry'),row=makeImportEl('div',undefined,'contact-row'),detail=makeImportEl('div',undefined,'import-log-detail');detail.hidden=true;
      const link=action(log.name,()=>{detail.hidden=!detail.hidden;link.setAttribute('aria-expanded',String(!detail.hidden));});link.className='contact-edit';link.setAttribute('aria-expanded',String(!detail.hidden));
      const remove=recordRemoveButton(log.name,()=>{if(window.confirm('Importprotokoll wirklich löschen?')){if(log.id===activeOcrLogId){activeOcrLogId=null;ocrImportAudit=null;saveDraft(notes,'');}saveImportLogs(importLogs.filter(x=>x.id!==log.id));}});
      row.append(link,remove);entry.append(row,detail);
      if(log.type==='ocr'&&log.audit){appendOcrLogDetail(detail,log.audit);}else{
      if(log.costRows)appendActualCostOverview(detail,{costRows:log.costRows,reviewRequired:true});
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
     const template=action('Zuordnung speichern',()=>{try{settlementStorage.setItem('nic-import-map-v2:'+JSON.stringify(st.headers),JSON.stringify(st.mapping));status.textContent=privateSettlementStore?'Zuordnung übernommen – Serverbestätigung beachten.':'Zuordnung lokal gespeichert.';}catch{status.textContent='Zuordnung konnte nicht gespeichert werden.';}});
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
      const all=makeImportEl('label',' Sichtbare auswählen','import-row-select'),cb=document.createElement('input');cb.type='checkbox';cb.checked=!!visible.length&&visible.every(x=>st.selected.has(x.i));cb.addEventListener('change',()=>{for(const x of visible)cb.checked?st.selected.add(x.i):st.selected.delete(x.i);refresh();});all.append(cb);rowsBox.append(all);
      for(const {row,i} of visible){
       const label=makeImportEl('label', [row[indexFor('objectName')],row[indexFor('reviewUnit')],row[indexFor('tenantName')],row[indexFor('position')]].filter(Boolean).join(' · ')||'Datensatz '+(i+1),'import-row-select');
       const check=document.createElement('input');check.type='checkbox';check.checked=st.selected.has(i);check.addEventListener('change',()=>{check.checked?st.selected.add(i):st.selected.delete(i);refresh();});label.append(check);rowsBox.append(label);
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
      propertyOwnershipShare: importNumber(data.objectShare, sourceType),
      propertyBuildYear: /^\d{4}$/.test(String(data.objectBuildYear||'').trim())?String(data.objectBuildYear).trim():''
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
      const progress=window.NICNotice?.('Die ausgewählten Daten werden übernommen.',{
       title:'Import läuft',legacyClass:'import-progress-dialog'
      });
      // Give the browser a frame to show progress without blocking the rest of the form.
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
       let failure='';
       try{applyImport(st,st.assignmentStatus,{objects,units,chosen});if(importState===st)failure=st.assignmentStatus.textContent||'Bitte prüfe die Quelldatei und versuche es erneut.';}
       catch(error){console.error(error);failure='Bitte prüfe die Quelldatei und versuche es erneut.';}
       if(failure){
        st.assignmentStatus.textContent=failure;
        if(progress?.isConnected)settlementNotice(failure,{title:'Import nicht abgeschlossen'});
       }else{
        progress?.dismiss();
       }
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
       const canonical=canonicalCostLabel(original);
       const candidates=standardSections.map(section=>({section,match:wegLabelMatch(validateWegPositionName(cleanWegPositionName(canonical),section.id),section.id)})).filter(({section,match})=>section.positions.includes(match.name));
       const classified=actualCostSuggestion(canonical,null);
       const reserve=/^(?:erhaltungsrucklage|instandhaltungsrucklage|rucklage|rucklagenzufuhrung|zufuhrungzur.*rucklage)/.test(ocrNorm(canonical));
       const income=candidates.length===1&&candidates[0].section.id==='einnahmen';
       const target=reserve?'ruecklage':income?'einnahmen':classified.status==='Grundsätzlich umlagefähig'?'umlagefaehig':'nicht_umlagefaehig';
       const matches=standardSections.filter(section=>section.id===target);
       const canonicalName=candidates.find(x=>x.section.id===target)?.match.name||canonical;
       if(!validateWegPositionName(cleanWegPositionName(canonicalName),target)){status.textContent='Kostenbezeichnung nicht eindeutig: '+original;return;}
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
       updates.push({section:matches[0],name:canonicalName,original,review:income||reserve?'':classified.review||'',values:d.key ? {...values,key:d.key} : values});
      }
      if(!confirmReplaceBilling())return;
      clearBillingImportDraft();
      for(const {section,name,original,values,review} of updates){
       const row = insertPosition(section.id, name);
       row.dataset.ocrOriginal=original;row.dataset.ocrInitial=name;attachWegLabelReview(row);
       if(review){const field=row.querySelector('.review-position');field.title+=' · '+review;flagReviewField(field);}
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
      const costRows=reviewRows().map(row=>({name:row.querySelector('.review-position').value,block:row.dataset.category,share:row.querySelector('.review-result').value}));
     recordImportLog(st,data.map((d,i)=>({line:st.sourceLines?.[chosen[i]],reason:d.position+' übernommen'})),[],costRows);clearImportTransient();showActualCostOverview({costRows,reviewRequired:true,periodFrom:byId('wizardFrom').value,periodTo:byId('wizardTo').value});completeWizardStep(0);setWizardStep(1,true);return;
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
      if(String(d.annualPropertyTax??'').trim()){
       const tax=formatAnnualPropertyTax(d.annualPropertyTax);
       if(tax===null){reject('Ungültiger Jahresbetrag für die Grundsteuer.');continue;}
       unit.annualPropertyTax=tax;
      }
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
     if(data.length===1&&firstImported&&!hasActiveBillingDraft()){
      const {o,unit,lease}=firstImported;
      for(const [source,target] of objectFields)byId(target).value=o.fields[source]||'';
      applyBillingUnitFields(unit);byId('tenantContact').value=lease.tenantId??'';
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
    function readLegacyMasterWorkbook(sheets){
     const rows=sheets.get('Daten'),people=sheets.get('Kontakte');
     if(!rows||!people||!masterHeaders.every((name,index)=>rows[1]?.[index]===name)||
       people[0]?.[0]!=='Kontaktkennung'||people[0]?.[1]!=='Kontaktrolle'){
      throw Error('Das ältere Stammdatenformat wurde nicht eindeutig erkannt.');
     }
     const fieldNames=['propertyName','propertyStreet','propertyPostal','propertyCity',
      'propertyUnits','propertyArea','propertyOwnershipShare','propertyBuildYear'];
     const unitFields=['name','floor','area','objectArea','share','rooms','gardenArea'];
     const objects=new Map(),units=new Map(),leases=new Map(),ids=new Map(),contacts=[];
     const decimal=value=>/^-?\d+\.\d+$/.test(value)?value.replace('.',','):value;
     const address=(street,number)=>[street,number].filter(Boolean).join(' ');
     function addUnique(map,key,record){
      const existing=map.get(key);
      if(existing&&JSON.stringify(existing)!==JSON.stringify(record)){
       throw Error('Widersprüchliche Angaben zur Kennung '+key+'.');
      }
      if(!existing)map.set(key,record);
     }
     for(const raw of people.slice(1)){
      if(!raw.some(Boolean))continue;
      const row=Array.from({length:19},(_,index)=>raw[index]??'');
      const [id,role]=row;
      if(!id||!role||ids.has(id))throw Error('Fehlende oder doppelte Kontaktkennung.');
      const contact=row.slice(1,13);
      contact[contactFields.length]=row[18]?{deposit:row[18]}:null;
      contact[companyIndex]=Object.fromEntries(['name','taxNumber','taxId','hra','hrb'].map((key,i)=>[key,row[i+13]]));
      ids.set(id,contacts.push(contact)-1);
     }
     for(const raw of rows.slice(2)){
      if(!raw.some(Boolean))continue;
      const row=Array.from({length:masterHeaders.length},(_,index)=>raw[index]??'');
      const [objectId,propertyName,street,number,postal,city,count,area,share,year,unitId]=row;
      if(!objectId||!propertyName)throw Error('Objektkennung oder Objektbezeichnung fehlt.');
      const values=[propertyName,address(street,number),postal,city,count,area,share,year];
      addUnique(objects,objectId,{id:objectId,fields:Object.fromEntries(fieldNames.map((name,i)=>[name,values[i]])),
       allocationMapping:defaultMappings(),allocationSources:{}});
      if(!unitId){
       if(row.slice(11).some(Boolean))throw Error('Einheitenkennung fehlt.');
       continue;
      }
      const unit=Object.fromEntries(unitFields.map((name,i)=>[name,i>=2?decimal(row[i+11]):row[i+11]]));
      addUnique(units,unitId,{id:unitId,objectId,...unit,tenant:''});
      const person=row[18];
      const [from,to,change,rent,operating,heating]=row.slice(28,34);
      if(!person){
       if(row.slice(19).some(Boolean))throw Error('Mieterkennung fehlt.');
       continue;
      }
      if(!ids.has(person)||!from)throw Error('Kontakt oder Mietbeginn fehlt im älteren Export.');
      const id=JSON.stringify(['Excel',unitId,person,from,to]);
      if(!leases.has(id))leases.set(id,{id,unitId,tenantId:String(ids.get(person)),start:importDate(from),end:importDate(to),periods:[]});
      if(to&&!importDate(to))throw Error('Ungültiges Mietende im älteren Export.');
      if(change||rent||operating||heating){
       const period={validFrom:importDate(change),coldRent:rent,operatingCosts:operating,heatingCosts:heating};
       const periods=leases.get(id).periods;
       const duplicate=periods.find(item=>item.validFrom===period.validFrom);
       if(duplicate&&JSON.stringify(duplicate)!==JSON.stringify(period))throw Error('Widersprüchliche Mietkonditionen in der Datei.');
       if(!duplicate)periods.push(period);
      }
     }
     return {objects:[...objects.values()],units:[...units.values()],leases:[...leases.values()],contacts};
    }
    function showMasterWorkbook(incoming,legacy=false,documents=[]){
     const {objects,units,leases,contacts:importedContacts}=incoming;
     const validId=value=>typeof value==='string'&&value.length>0&&value.length<=200;
     const contactRole=value=>/^(0|[1-9]\d*)$/.test(String(value))?importedContacts[Number(value)]?.[0]:undefined;
     for(const items of [objects,units,leases]){
      if(!Array.isArray(items)||items.some(item=>!validId(item?.id))||
        new Set(items.map(item=>item.id)).size!==items.length)throw Error('Ungültige oder doppelte Stammdatenkennung.');
     }
     if(!Array.isArray(importedContacts)||importedContacts.some(contact=>contact!==null&&
       (!Array.isArray(contact)||!contactSelections.some(([,role])=>role===contact[0])))){
      throw Error('Ungültige Kontaktdaten.');
     }
     if(objects.some(object=>typeof object.fields?.propertyName!=='string'||!object.fields.propertyName.trim()||
       ['objectLandlord','objectManager'].some(key=>object.fields[key]!==undefined&&object.fields[key]!==''&&contactRole(object.fields[key])!==(key==='objectLandlord'?'Vermieter/in':'Verwalter/in')))||
       units.some(unit=>typeof unit.name!=='string'||!unit.name.trim()||!objects.some(object=>object.id===unit.objectId)||
        unit.tenant!==undefined&&unit.tenant!==''&&contactRole(unit.tenant)!=='Mieter/in')||
       leases.some(lease=>contactRole(lease.tenantId)!=='Mieter/in'||!Array.isArray(lease.periods)||!units.some(unit=>unit.id===lease.unitId))){
      throw Error('Fehlende oder ungültige Zuordnungen in den Stammdaten.');
     }
     const status=makeImportEl('p');status.setAttribute('role','status');
     const original=[contacts,savedObjects,savedUnits,savedLeases];
     const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
     const snapshot=JSON.stringify(original);
     const changes=[];
     const labels={propertyName:'Objektbezeichnung',propertyStreet:'Straße',propertyPostal:'PLZ',propertyCity:'Ort',propertyUnits:'Anzahl Einheiten',propertyArea:'Wohnfläche gesamt',propertyOwnershipShare:'Miteigentumsanteile gesamt',propertyBuildYear:'Baujahr',objectLandlord:'Vermieter/in',objectManager:'Verwalter/in',name:'Bezeichnung',floor:'Etage',area:'Wohnfläche',objectArea:'Objektfläche',share:'Miteigentumsanteil',rooms:'Zimmer',gardenArea:'Gartenfläche',annualPropertyTax:'Grundsteuer',type:'Einheitenart',start:'Mietbeginn',end:'Mietende',tenantId:'Mieter/in',tenant:'Mieter/in',active:'Aktiv',periods:'Mietkonditionen',validFrom:'Gültig ab',coldRent:'Kaltmiete',operatingCosts:'Betriebskostenvorauszahlung',heatingCosts:'Heizkostenvorauszahlung',taxNumber:'Steuer-Nr.',taxId:'Steuer-ID',hra:'HRA',hrb:'HRB',deposit:'Kaution',allocationMapping:'Verteilerschlüssel',allocationSources:'Verteilungsgrundlagen'};
     const nameFor=(path,kind)=>{
      if(kind==='Kontakt'){
       const n=Number(path[0]);
       if(n===companyIndex)return 'Firma'+(path.length>1?' / '+(labels[path[1]]||path[1]):'');
       if(n===contactNoteIndex)return 'Notiz';
       if(n===contactFields.length)return 'Mietangaben'+(path.length>1?' / '+(labels[path[1]]||path[1]):'');
       return contactFields[n]?.previousElementSibling?.textContent?.trim()||'Kontaktfeld '+(n+1);
      }
      return path.filter(x=>x!=='fields').map(x=>labels[x]||String(x)).join(' / ');
     };
     const selected=new Set();
     const plans=[];
     const nextContacts=contacts.slice();
     const matchedContacts=new Set();
     function compareFields(current,incoming,path,kind,record){
      if(equal(current,incoming))return;
      const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
      if(plain(incoming)&&(plain(current)||current==null)){
       for(const key of Object.keys(incoming)){
        if(['__proto__','constructor','prototype'].includes(key))throw Error('Ungültiger Feldname in der Importdatei.');
        compareFields(current?.[key],incoming[key],[...path,key],kind,record);
       }
      }else changes.push({kind,record,path,label:nameFor(path,kind),old:current,next:incoming,plan:plans.length-1});
     }
     const indexes=importedContacts.map(contact=>{
      if(!contact)return null;
      const candidates=contacts.flatMap((existing,index)=>existing&&!matchedContacts.has(index)&&
       (equal(existing,contact)||existing[0]===contact[0]&&canonical(existing[1])===canonical(contact[1])&&canonical(existing[2])===canonical(contact[2])&&canonical(existing[4])===canonical(contact[4])&&canonical(existing[companyIndex]?.name)===canonical(contact[companyIndex]?.name))?[index]:[]);
      if(candidates.length>1)throw Error('Kontakt „'+contactName(contact)+'“ ist nicht eindeutig. Bitte zuerst die Kontaktdaten prüfen.');
      if(!candidates.length){nextContacts.push(contact);return nextContacts.length-1;}
      const index=candidates[0];matchedContacts.add(index);
      plans.push({group:0,index});
      for(let n=1;n<contact.length;n++)if(Object.hasOwn(contact,n))compareFields(contacts[index][n],contact[n],[n],'Kontakt',contactName(contact));
      return index;
     });
     if(documents.some(item=>typeof item.contactId!=='string'||!/^(0|[1-9]\d*)$/.test(item.contactId)||!importedContacts[Number(item.contactId)]||
      typeof item.name!=='string'||!/\.pdf$/i.test(item.name)||new TextEncoder().encode(item.name).length>255||/[\u0000-\u001f]/.test(item.name)||!Number.isFinite(Date.parse(item.createdAt))))throw Error('Ungültige Kundendokumente im ZIP.');
     const ref=value=>value===undefined||value===''?value:String(indexes[Number(value)]);
     function merge(existing,records,naturalKey,kind,group){
      const result=existing.slice(),ids=new Map(),used=new Set();
      for(const record of records){
       const candidates=existing.flatMap((item,index)=>item.id===record.id||naturalKey(item)===naturalKey(record)?[index]:[]);
       if(candidates.length>1)throw Error(kind+' „'+naturalKey(record)+'“ ist nicht eindeutig. Bitte Stammdaten prüfen.');
       if(!candidates.length){
        if(result.some(item=>item.id===record.id||naturalKey(item)===naturalKey(record)))throw Error('Doppelte '+kind+'-Angaben in der Datei.');
        result.push(record);ids.set(record.id,record.id);continue;
       }
       const index=candidates[0],match=existing[index];
       if(used.has(index))throw Error('Mehrere Importdatensätze verweisen auf denselben Datensatz.');
       used.add(index);ids.set(record.id,match.id);
       plans.push({group,index});
       const recordName=kind==='Objekt'?match.fields.propertyName:kind==='Einheit'?match.name:(savedUnits.find(u=>u.id===match.unitId)?.name||match.unitId)+' · '+match.start;
       for(const key of Object.keys(record)){
        if(['__proto__','constructor','prototype'].includes(key))throw Error('Ungültiger Feldname in der Importdatei.');
        if(['id','objectId','unitId'].includes(key))continue;
        compareFields(match[key],record[key],[key],kind,recordName);
       }
       if(kind==='Einheit'&&match.objectId!==record.objectId||kind==='Mietverhältnis'&&match.unitId!==record.unitId)throw Error(kind+' „'+recordName+'“ hat eine abweichende Zuordnung. Bitte Zuordnung in den Stammdaten prüfen.');
      }
      return {result,ids};
     }
     const mappedObjects=objects.map(object=>{
      const fields={...object.fields};
      for(const key of ['objectLandlord','objectManager'])if(Object.hasOwn(fields,key))fields[key]=ref(fields[key]);
      return {...object,fields};
     });
     const objectPlan=merge(savedObjects,mappedObjects,o=>canonical(o.fields.propertyName),'Objekt',1);
     const mappedUnits=units.map(unit=>({...unit,objectId:objectPlan.ids.get(unit.objectId),...(unit.tenant!==undefined&&unit.tenant!==''?{tenant:ref(unit.tenant)}:{})}));
     const unitPlan=merge(savedUnits,mappedUnits,u=>JSON.stringify([u.objectId,canonical(u.name)]),'Einheit',2);
     const mappedLeases=leases.map(lease=>({...lease,unitId:unitPlan.ids.get(lease.unitId),tenantId:ref(lease.tenantId)}));
     const leasePlan=merge(savedLeases,mappedLeases,l=>JSON.stringify([l.unitId,l.start]),'Mietverhältnis',3);
     const base=[nextContacts,objectPlan.result,unitPlan.result,leasePlan.result];
     const added=base.reduce((sum,items,i)=>sum+items.length-original[i].length,0);
     const review=makeImportEl('section');review.style.cssText='display:grid;gap:12px;margin:16px 0;min-width:0;';
     const summary=makeImportEl('p');
     const allLabel=makeImportEl('label');allLabel.style.cssText='display:flex;align-items:center;justify-content:flex-end;gap:8px;';
     const all=document.createElement('input');all.type='checkbox';allLabel.append(all,document.createTextNode('Alle auswählen'));
     const checks=[];
     const display=(value,change)=>{
      if(value===undefined||value===null||value==='')return 'Nicht angegeben';
      if(['tenant','tenantId','objectLandlord','objectManager'].includes(change.path.at(-1)))return contactName(nextContacts[Number(value)])||String(value);
      if(typeof value==='object')return JSON.stringify(value);
      return String(value);
     };
     const refresh=()=>{
      summary.textContent=changes.length+' Abweichung(en) · '+selected.size+' ausgewählt · '+added+' neue Datensätze';
      all.checked=changes.length>0&&selected.size===changes.length;all.indeterminate=selected.size>0&&selected.size<changes.length;
      apply.textContent=documents.length?'Stammdaten und PDFs übernehmen':'Auswahl übernehmen ('+selected.size+')';
     };
     const apply=action('Auswahl übernehmen',async()=>{
      if(apply.disabled)return;
      apply.disabled=true;
      try{
       if(modelBlocked||!permitSettlement('import'))throw Error('Der Stammdatenimport ist gesperrt.');
       if(JSON.stringify([contacts,savedObjects,savedUnits,savedLeases])!==snapshot)throw Error('Stammdaten wurden inzwischen geändert. Bitte Importdatei erneut öffnen.');
       const next=structuredClone(base);
       for(const i of selected){
        const c=changes[i],p=plans[c.plan];let target=next[p.group][p.index];
        for(const key of c.path.slice(0,-1)){if(target[key]==null)target[key]={};target=target[key];}
        target[c.path.at(-1)]=structuredClone(c.next);
       }
       if(!added&&!selected.size&&!documents.length){status.textContent='Keine Änderungen ausgewählt.';return;}
       const documentStore=privateSettlementStore;
       if(documents.length&&!documentStore)throw Error('Bitte für den Import der Kundenstamm-PDFs anmelden.');
       [contacts,savedObjects,savedUnits,savedLeases]=next;
       try{
        const error=modelError(savedObjects,savedUnits,savedLeases);
        if(error)throw Error(error);
        if(new Set(savedObjects.map(o=>canonical(o.fields.propertyName))).size!==savedObjects.length)throw Error('Objektbezeichnung ist nach der Auswahl nicht eindeutig.');
        if(new Set(savedUnits.map(u=>JSON.stringify([u.objectId,canonical(u.name)]))).size!==savedUnits.length)throw Error('Einheitenbezeichnung ist nach der Auswahl nicht eindeutig.');
        if(!saveDraft(status,'Stammdaten übernommen.'))throw Error(status.textContent);
       }catch(error){[contacts,savedObjects,savedUnits,savedLeases]=original;throw error;}
       updateContacts();renderContacts();renderUnits();
       if(documents.length){
        await documentStore.flush();
        for(const {id,contactId,name,createdAt,pdf} of documents){
         const index=indexes[Number(contactId)];
         if(documentStore!==privateSettlementStore||!contactDocumentScope(index)||contacts[index]!==next[0][index])throw Error('Kontakt oder Benutzerkonto wurde gewechselt.');
         const digest=await exportPdfDigest(pdf);
         const keyDigest=await exportPdfDigest(new Blob([JSON.stringify([id,index,digest])]));
         if(documentStore!==privateSettlementStore||contacts[index]!==next[0][index])throw Error('Kontakt oder Benutzerkonto wurde gewechselt.');
         const existing=await contactDocumentTransaction('readonly',target=>target.get(id));
         if(existing?.contactId===String(index)&&existing.blob instanceof Blob&&await exportPdfDigest(existing.blob)===digest)continue;
         if(documentStore!==privateSettlementStore||contacts[index]!==next[0][index])throw Error('Kontakt oder Benutzerkonto wurde gewechselt.');
         const restored=await contactDocumentTransaction('readonly',target=>target.get(keyDigest));
         if(restored){
          if(restored.contactId!==String(index)||!(restored.blob instanceof Blob)||await exportPdfDigest(restored.blob)!==digest)throw Error('Eine PDF-Kennung ist bereits mit einer anderen Datei belegt.');
          continue;
         }
         if(documentStore!==privateSettlementStore||contacts[index]!==next[0][index])throw Error('Kontakt oder Benutzerkonto wurde gewechselt.');
         await contactDocumentTransaction('readwrite',target=>target.add({id:keyDigest,contactId:String(index),name,createdAt,blob:pdf}));
        }
        if(editingContact!==null)void renderContactDocuments(editingContact);
       }
       recordImportLog({filename:'ImmoCheck-Stammdaten'},[{reason:added+' neue Stammdatensätze, '+selected.size+' aktualisierte Felder'}],[]);
       const store=privateSettlementStore;
       clearImportTransient();importStatus.hidden=false;
       const message=added+' neue Datensätze · '+selected.size+' Felder aktualisiert · '+(changes.length-selected.size)+' unverändert.'+(documents.length?' '+documents.length+' PDF-Anhänge zugeordnet.':'');
       if(store){
        importStatus.textContent='Speicherung wird bestätigt …';
        try{await store.flush();if(privateSettlementStore===store)importStatus.textContent=message;}
        catch(error){if(privateSettlementStore===store)importStatus.textContent='Änderungen übernommen, Serverbestätigung fehlt. Bitte „Speicherung erneut versuchen“ verwenden.';}
       }else importStatus.textContent=message;
      }catch(error){status.textContent=settlementErrorMessage(error,'Stammdaten konnten nicht übernommen werden.');}
      finally{apply.disabled=false;}
     });
     apply.classList.add('settlement-highlight');
     review.append(summary);
     if(changes.length){
      review.append(makeImportEl('p','Nur markierte Felder werden überschrieben. Nicht markierte Werte bleiben unverändert.'),allLabel);
      changes.forEach((c,i)=>{
       const row=makeImportEl('div');row.style.cssText='display:grid;gap:6px;border-bottom:1px solid #ddd;padding:8px 0;min-width:0;';
       row.append(makeImportEl('strong',c.kind+' · '+c.record),makeImportEl('span',c.label));
       const old=makeImportEl('div','Bisheriger Wert: '+display(c.old,c));old.style.overflowWrap='anywhere';row.append(old);
       const line=makeImportEl('label');line.style.cssText='display:flex;align-items:center;gap:12px;min-width:0;';
       const value=makeImportEl('span', 'Importwert: '+display(c.next,c));value.style.cssText='flex:1;min-width:0;overflow-wrap:anywhere;';
       const check=document.createElement('input');check.type='checkbox';check.setAttribute('aria-label',c.kind+' '+c.record+' '+c.label+' übernehmen');check.style.flexShrink='0';
       check.addEventListener('change',()=>{if(check.checked)selected.add(i);else selected.delete(i);refresh();});
       checks.push(check);line.append(value,check);row.append(line);review.append(row);
      });
      all.addEventListener('change',()=>{selected.clear();checks.forEach((check,i)=>{check.checked=all.checked;if(all.checked)selected.add(i);});refresh();});
     }
     refresh();
     importPanel.replaceChildren(makeImportEl('h3','Objekt- und Kundendaten'),
      makeImportEl('p',objects.length+' Objekte · '+units.length+' Einheiten · '+leases.length+' Mietverhältnisse · '+importedContacts.filter(Boolean).length+' Kontakte'),
      review,action('Abbrechen',clearImportTransient),apply,status);
     if(documents.length)importPanel.insertBefore(makeImportEl('p',documents.length+' PDF-Anhänge werden ihren Kontakten zugeordnet.'),apply);
     if(legacy)importPanel.insertBefore(makeImportEl('p','Älterer Export. Enthaltene Stammdaten werden übernommen. Objekt-Kontakt-Zuordnungen, Einheitenarten und individuelle Verteilerschlüssel sind in dieser Datei nicht enthalten.','muted'),apply);
    }
    function showSettlementWorkbook(rows,filename,documents=[]){
     const {records,draft,master:sourceMaster}=readRestoreTab(rows,'ImmoCheck-Abrechnungen');
     const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
     const strings=value=>plain(value)&&Object.values(value).every(item=>typeof item==='string');
     const reportIsValid=(node,depth=0)=>typeof node==='string'||depth<32&&Array.isArray(node)&&
      typeof node[0]==='string'&&typeof node[1]==='string'&&(node[2]===null||typeof node[2]==='string')&&
      Array.isArray(node[3])&&node[3].every(child=>reportIsValid(child,depth+1));
     const recordIsValid=(record,depth=0)=>plain(record)&&typeof record.id==='string'&&record.id.length>0&&record.id.length<=512&&
      /^\d{4}$/.test(String(record.year))&&(!record.report||reportIsValid(record.report)&&Array.isArray(record.letter)&&
       record.letter.every(line=>Array.isArray(line)&&line.every(item=>typeof item==='string')))&&
      (!record.blocks||Array.isArray(record.blocks)&&record.blocks.every(item=>typeof item==='string'))&&
      (!record.history||depth<4&&Array.isArray(record.history)&&record.history.every(item=>recordIsValid(item,depth+1)));
     if(!Array.isArray(records)||!records.every(record=>recordIsValid(record))||new Set(records.map(record=>record.id)).size!==records.length){
      throw Error('Ungültige oder doppelte Abrechnungen in der Datei.');
     }
     const pdfIds=archivePdfIds(records);
     if(documents.some(({id})=>!pdfIds.has(id)))throw Error('Ein Original-PDF gehört zu keiner Abrechnung im ZIP.');
     if(draft!==null&&(!plain(draft)||!strings(draft.fields)||!strings(draft.payments)||!plain(draft.references)||
       Object.values(draft.references).some(items=>!Array.isArray(items)||items.some(value=>typeof value!=='string'))||
       !Array.isArray(draft.rows)||draft.rows.some(row=>!Array.isArray(row)||!standardSections.some(section=>section.id===row[0])||
        !Array.isArray(row[1])||row[1].length!==positionFields.length||row[1].some(value=>typeof value!=='string')||
        row[2]!==undefined&&(!Array.isArray(row[2])||row[2].some(field=>!positionFields.includes(field)))||
        row[3]!==undefined&&!plain(row[3])))){
      throw Error('Der exportierte Entwurf enthält ungültige Daten.');
     }
     const status=makeImportEl('p');status.setAttribute('role','status');
     const store=privateSettlementStore,owner=store?.owner;
     const confirmSaved=()=>confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
     const checkAccess=()=>{
      if(modelBlocked||store!==privateSettlementStore||!permitSettlement('import'))throw Error('Der Abrechnungsimport ist gesperrt.');
     };
     // Resolve only within the current owner's loaded master data. Never guess a contact
     // from a numeric index which may have changed during a separate master import.
     const selections=new Map();
     const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
     const exactName=(a,b)=>!!canonical(a)&&canonical(a)===canonical(b);
     const readKey=(value,length)=>{
      let key;try{key=JSON.parse(value);}catch{}
      if(!Array.isArray(key)||key.length!==length)throw Error('Eine interne Verknüpfung ist ungültig.');
      return key;
     };
     const choose=(key,label,candidates,display)=>{
      if(!candidates.length)throw Error(label+' fehlt oder widerspricht den Stammdaten. Bitte passenden Stammdatenexport importieren.');
      if(candidates.length===1)return candidates[0];
      const selected=selections.get(key);
      const item=candidates.find(x=>String(x.id)===selected);
      if(item)return item;
      const error=Error(label+' ist nicht eindeutig. Bitte Zuordnung auswählen.');
      error.assignment={key,label,candidates,display};throw error;
     };
     function contactMatch(id,role,hint,preferred){
      if(id===undefined||id===null||id==='')return id;
      const original=sourceMaster?.contacts?.[Number(id)];
      let candidates=contacts.flatMap((contact,index)=>contact?.[0]===role?[{id:String(index),contact}]:[]);
      if(original){
       if(original[0]!==role)throw Error('Kontaktrolle im Export widersprüchlich.');
       candidates=candidates.filter(x=>same(x.contact,original)||(
        exactName(contactName(x.contact),contactName(original))&&
        (original[4]?exactName(x.contact[4],original[4]):original[5]?exactName(x.contact[5],original[5])&&exactName(x.contact[6],original[6]):false)));
      }else if(hint)candidates=candidates.filter(x=>exactName(contactName(x.contact),hint));
      else if(preferred!==undefined)candidates=candidates.filter(x=>x.id===String(preferred));
      else throw Error('Kontakt '+id+' kann ohne ursprüngliche Kontaktdaten nicht sicher zugeordnet werden. Bitte aktuellen Export verwenden.');
      if(preferred!==undefined)candidates=candidates.filter(x=>x.id===String(preferred));
      return choose('contact:'+role+':'+id,'Kontakt '+(hint||contactName(original)||role),candidates,x=>[contactName(x.contact),x.contact[4],x.contact[5],x.contact[6]].filter(Boolean).join(' · ')).id;
     }
     function resolveRecord(record){
      if(!record.unitId&&!record.leaseId)return record;
      let oldMaster=[];if(record.editData?.master)oldMaster=readKey(record.editData.master,3);
      const oldObject=oldMaster[0]||sourceMaster?.objects?.find(x=>x.id===record.objectId);
      const oldUnit=oldMaster[1]||sourceMaster?.units?.find(x=>x.id===record.unitId);
      const objectName=oldObject?.fields?.propertyName||record.objectName;
      let objects=savedObjects.filter(x=>exactName(x.fields.propertyName,objectName));
      if(oldObject?.fields?.propertyStreet)objects=objects.filter(x=>exactName(x.fields.propertyStreet,oldObject.fields.propertyStreet)&&canonical(x.fields.propertyPostal)===canonical(oldObject.fields.propertyPostal));
      if(!objectName)objects=savedObjects.filter(x=>x.id===record.objectId);
      const object=choose('object:'+record.objectId,'Objekt '+(objectName||record.objectId),objects,x=>[x.fields.propertyName,x.fields.propertyStreet,x.fields.propertyPostal].filter(Boolean).join(' · '));
      const unit=choose('unit:'+record.unitId,'Einheit '+(oldUnit?.name||record.unit||record.unitId),savedUnits.filter(x=>x.objectId===object.id&&(oldUnit?.name||record.unit?exactName(x.name,oldUnit?.name||record.unit):x.id===record.unitId)),x=>x.name+' · '+(x.floor||''));
      const leaseMap=new Map(),contactMap=new Map();
      const bindContact=(oldId,newId)=>{if(oldId===undefined||oldId===null||oldId==='')return;if(contactMap.has(String(oldId))&&contactMap.get(String(oldId))!==String(newId))throw Error('Widersprüchliche Kontaktzuordnung.');contactMap.set(String(oldId),String(newId));};
      const sourceLeases=Array.isArray(oldMaster[2])?oldMaster[2]:sourceMaster?.leases?.filter(x=>x.unitId===record.unitId)||[];
      const resolveLease=(old,hint)=>{
       if(leaseMap.has(old.id))return leaseMap.get(old.id);
       let candidates=savedLeases.filter(x=>x.unitId===unit.id);
       if(old.start)candidates=candidates.filter(x=>x.start===old.start&&(x.end||'')===(old.end||''));
       else candidates=candidates.filter(x=>x.id===old.id);
       const original=sourceMaster?.contacts?.[Number(old.tenantId)];
       if(original||hint)candidates=candidates.filter(x=>{
        const c=contacts[Number(x.tenantId)];
        if(c?.[0]!=='Mieter/in')return false;
        if(original)return same(c,original)||(exactName(contactName(c),contactName(original))&&(original[4]?exactName(c[4],original[4]):original[5]?exactName(c[5],original[5])&&exactName(c[6],original[6]):false));
        return exactName(contactName(c),hint);
       });
       else if(!old.start)candidates=candidates.filter(x=>String(x.tenantId)===String(old.tenantId));
       const target=choose('lease:'+old.id,'Mietverhältnis '+(hint||contactName(original)||old.start||old.id),candidates,x=>tenantLabel(x.tenantId)+' · '+x.start+' – '+(x.end||'offen'));
       bindContact(old.tenantId,target.tenantId);leaseMap.set(old.id,target);return target;
      };
      for(const old of sourceLeases)resolveLease(old,old.id===record.leaseId?record.tenantName:records.find(x=>x.leaseId===old.id&&x.unitId===record.unitId)?.tenantName);
      let lease=null;
      if(record.leaseId)lease=resolveLease(sourceLeases.find(x=>x.id===record.leaseId)||{id:record.leaseId,tenantId:record.tenantId},record.tenantName);
      const mapContact=(value,role,hint,preferred)=>{
       if(value===undefined||value===null||value==='')return value;
       if(contactMap.has(String(value)))return contactMap.get(String(value));
       const mapped=contactMatch(value,role,hint,preferred);bindContact(value,mapped);return mapped;
      };
      const mapped={...record,objectId:object.id,unitId:unit.id};
      if(lease){mapped.leaseId=lease.id;mapped.tenantId=String(lease.tenantId);}
      const changed=object.id!==record.objectId||unit.id!==record.unitId||lease&&(lease.id!==record.leaseId||String(lease.tenantId)!==String(record.tenantId))||[...contactMap].some(([a,b])=>a!==b)||[...leaseMap].some(([id,l])=>id!==l.id);
      if(record.editData){
       const edit=JSON.parse(JSON.stringify(record.editData)),fields=edit.fields||{};
       const oldFields=oldObject?.fields||{};
       for(const [key,role,preferred] of [['billingLandlord','Vermieter/in',object.fields.objectLandlord],['billingObjectLandlord','Vermieter/in',object.fields.objectLandlord],['tenantContact','Mieter/in',lease?.tenantId],['billingUnitTenant','Mieter/in',lease?.tenantId]]){
        if(!Object.hasOwn(fields,key)||fields[key]==='')continue;
        // A legacy export has no full contact snapshot. A landlord must be
        // backed by the imported object's explicit assignment, not a bare index.
        const oldRole=role==='Vermieter/in'?'objectLandlord':'';
        const supported=oldRole&&String(oldFields[oldRole]??'')===String(fields[key])&&preferred!==undefined&&preferred!=='';
        if(!sourceMaster&&!contactMap.has(String(fields[key]))&&!supported){
         const sameIndex=contacts[Number(fields[key])];
         if(!changed&&sameIndex?.[0]===role)continue;
         if(role==='Vermieter/in'){
          const candidates=contacts.flatMap((c,i)=>c?.[0]===role?[{id:String(i),contact:c}]:[]);
          const picked=choose('legacy-owner:'+record.objectId+':'+fields[key],'Vermieter für '+object.fields.propertyName,candidates,x=>[contactName(x.contact),x.contact[4],x.contact[5]].filter(Boolean).join(' · '));
          bindContact(fields[key],picked.id);fields[key]=picked.id;continue;
         }
        }
        fields[key]=mapContact(fields[key],role,null,supported?preferred:undefined);
       }
       if(fields.objectMatch)fields.objectMatch=object.id;
       if(fields.billingUnit)fields.billingUnit=unit.id;
       if(fields.objectName)fields.objectName=object.fields.propertyName;
       if(fields.reviewUnit)fields.reviewUnit=unit.name;
       const mapLease=id=>{if(!id)return id;const target=leaseMap.get(id);if(!target)throw Error('Mietverhältnis in Berechnungsdaten nicht zugeordnet.');return target.id;};
       const mapSegment=key=>{const parts=readKey(key,4);if(parts[0]!==record.unitId)throw Error('Einheitenkennung in Verbrauchsdaten widersprüchlich.');parts[0]=unit.id;parts[1]=mapLease(parts[1]);return JSON.stringify(parts);};
       if(edit.contactSnapshot?.tenants)for(const tenant of edit.contactSnapshot.tenants)tenant.id=mapLease(tenant.id);
       if(edit.payments)edit.payments=Object.fromEntries(Object.entries(edit.payments).map(([key,value])=>{const parts=readKey(key,3);parts[0]=mapLease(parts[0]);return [JSON.stringify(parts),value];}));
       for(const row of edit.rows||[]){
        const timing=row[3];if(!timing)continue;
        if(timing.meter)timing.meter=Object.fromEntries(Object.entries(timing.meter).map(([key,value])=>[mapSegment(key),value]));
        if(timing.externalTarget){const parts=JSON.parse(timing.externalTarget);if(parts.length===4)timing.externalTarget=mapSegment(timing.externalTarget);else if(parts.length===7){parts[0]=object.fields.propertyName;parts[1]=unit.name;parts[4]=mapContact(parts[4],'Mieter/in');timing.externalTarget=JSON.stringify(parts);}else throw Error('Unbekannte zeitliche Zuordnung.');}
       }
       if(oldMaster.length){
        // Keep the historical snapshot, not today's financial conditions.
        const oldFieldsCopy={...oldMaster[0].fields};
        for(const [key,role] of [['objectLandlord','Vermieter/in'],['objectManager','Verwalter/in']])if(oldFieldsCopy[key]!==undefined&&oldFieldsCopy[key]!=='')oldFieldsCopy[key]=mapContact(oldFieldsCopy[key],role,null,object.fields[key]);
        const oldUnitCopy={...oldMaster[1],id:unit.id,objectId:object.id};
        if(oldUnitCopy.tenant!==undefined&&oldUnitCopy.tenant!=='')oldUnitCopy.tenant=mapContact(oldUnitCopy.tenant,'Mieter/in');
        edit.master=JSON.stringify([{...oldMaster[0],id:object.id,fields:oldFieldsCopy},oldUnitCopy,sourceLeases.map(old=>({...old,id:mapLease(old.id),unitId:unit.id,tenantId:String(leaseMap.get(old.id).tenantId)}))]);
       }
       mapped.editData=edit;
      }
      if(record.history)mapped.history=record.history.map(previous=>resolveRecord(previous));
      if(!changed&&same(mapped.editData,record.editData)&&same(mapped.history,record.history))return record;
      if(changed){
       mapped.id=JSON.stringify(lease?[String(record.year),lease.id,record.periodStart,record.periodEnd]:['owner',String(record.year),unit.id,record.periodStart,record.periodEnd]);
      }
      return mapped;
     }
     const control=makeImportEl('div',undefined,'form-grid');
     function updateControl(){
      control.replaceChildren();
      for(const record of records){
       const row=makeImportEl('div',undefined,'full');
       row.append(makeImportEl('p',[record.year,record.objectName,record.unit,record.tenantName].filter(Boolean).join(' · ')));
       try{
        const mapped=resolveRecord(record);
        row.append(makeImportEl('p',same(mapped,record)?'Stammdaten eindeutig erkannt.':'Stammdaten eindeutig zugeordnet; interne Kennungen angepasst.','muted'));
       }catch(error){
        row.append(makeImportEl('p',error.message,'muted'));
        if(error.assignment){
         const {key,label,candidates,display}=error.assignment;
         const field=makeImportEl('label',label,'field full'),select=document.createElement('select');
         select.add(new Option('Bitte zuordnen',''));
         for(const candidate of candidates)select.add(new Option(display(candidate),String(candidate.id)));
         select.value=selections.get(key)||'';
         select.addEventListener('change',()=>{selections.set(key,select.value);updateControl();});
         field.append(select);row.append(field);
        }
       }
       control.append(row);
      }
     }
     const applyArchive=action('Abrechnungen übernehmen',async()=>{
      applyArchive.disabled=true;
      try{
       checkAccess();
       const current=JSON.parse(settlementStorage.getItem(archiveKey)||'[]');
       const existing=new Map(current.map(record=>[record.id,record]));
       const resolved=records.map(resolveRecord);
       if(new Set(resolved.map(x=>x.id)).size!==resolved.length)throw Error('Mehrere Abrechnungen führen zur gleichen Zuordnung. Import abgebrochen.');
       const additional=resolved.filter(record=>{
        const stored=existing.get(record.id)||current.find(x=>x.unitId===record.unitId&&String(x.year)===String(record.year)&&String(x.leaseId||'')===String(record.leaseId||'')&&x.periodStart===record.periodStart&&x.periodEnd===record.periodEnd);
        if(stored&&!same(stored,record))throw Error('Eine vorhandene Abrechnung hat einen anderen Stand. Das Archiv wurde nicht überschrieben.');
        return !stored;
       });
       const store=privateSettlementStore;
       for(const {id,pdf} of documents){
        checkAccess();
        if(store!==privateSettlementStore)throw Error('Benutzerkonto gewechselt.');
        const existingPdf=await settlementPdfTransaction('readonly',target=>target.get(id));
        if(existingPdf){
         if(!(existingPdf.pdf instanceof Blob)||await exportPdfDigest(existingPdf.pdf)!==await exportPdfDigest(pdf))throw Error('Eine Original-PDF-Kennung ist bereits mit einer anderen Datei belegt.');
         continue;
        }
        checkAccess();
        if(store!==privateSettlementStore)throw Error('Benutzerkonto gewechselt.');
        await settlementPdfTransaction('readwrite',target=>target.add({id,pdf}));
       }
       if(!additional.length){status.textContent=documents.length?'Alle Abrechnungen und enthaltenen Original-PDFs sind vorhanden.':'Alle Abrechnungen sind bereits vorhanden.';return;}
       checkAccess();
       if(store!==privateSettlementStore||!same(current,JSON.parse(settlementStorage.getItem(archiveKey)||'[]')))throw Error('Das Archiv wurde zwischenzeitlich geändert. Bitte Import erneut öffnen.');
       const next=[...current,...additional];
       settlementStorage.setItem(archiveKey,JSON.stringify(next));
       settlementArchive=next;
       renderSettlementList();
       await confirmSaved();
       recordImportLog({filename},[{reason:additional.length+' archivierte Abrechnungen übernommen'}],[]);
       status.textContent=additional.length+' archivierte Abrechnungen übernommen.'+(documents.length?' '+documents.length+' Original-PDFs verfügbar.':'');
      }catch(error){status.textContent=error.message||'Abrechnungen konnten nicht übernommen werden.';}
      finally{applyArchive.disabled=false;}
     });
     applyArchive.classList.add('settlement-highlight');
     const applyDraft=action('Entwurf übernehmen',async()=>{
      applyDraft.disabled=true;
      try{
       checkAccess();
       if(!draft)return;
       const fields={...draft.fields};
       if(sourceMaster){for(const [key,role] of [['tenantContact','Mieter/in'],['billingUnitTenant','Mieter/in'],['billingLandlord','Vermieter/in'],['billingObjectLandlord','Vermieter/in']])if(fields[key])fields[key]=contactMatch(fields[key],role);}
       const object=fields.objectMatch?savedObjects.find(item=>item.id===fields.objectMatch):objectByName(fields.objectName);
       const selectedContacts=['tenantContact','billingUnitTenant','billingLandlord','billingObjectLandlord'];
       if(fields.objectMatch&&!object||
         fields.billingUnit&&!savedUnits.some(unit=>unit.id===fields.billingUnit&&unit.objectId===object?.id)||
         selectedContacts.some(key=>fields[key]&&!contacts[Number(fields[key])])){
        throw Error('Dem Entwurf fehlen passende Stammdaten. Importiere zuerst den zugehörigen Stammdatenexport.');
       }
       if(!confirmReplaceBilling())return;
       const current=JSON.parse(settlementStorage.getItem(storageKey)||'{}');
       const importedFields=Object.fromEntries(draftFields.filter(field=>field.closest('#abrechnung')&&
        Object.hasOwn(fields,field.id)).map(field=>[field.id,fields[field.id]]));
       const otherFields=Object.fromEntries(draftFields.filter(field=>!field.closest('#abrechnung')&&
        !field.id.startsWith('objectPositionKey')).map(field=>[field.id,field.value]));
       settlementStorage.setItem(storageKey,JSON.stringify({
        ...current,modelVersion:2,objects:savedObjects,units:savedUnits,leases:savedLeases,contacts,
        fields:{...otherFields,...importedFields},rows:draft.rows,references:draft.references,
        settlementPayments:{...settlementPayments,...draft.payments},
        manualTemplatePrepared:draft.manualTemplatePrepared===true,ocrImportAudit:draft.ocrImportAudit
       }));
       await confirmSaved();
       location.reload();
      }catch(error){status.textContent=error.message||'Entwurf konnte nicht übernommen werden.';}
      finally{applyDraft.disabled=false;}
     });
     importPanel.replaceChildren(makeImportEl('h3','Mieterabrechnungsdaten'),
      makeImportEl('p',records.length+' archivierte Abrechnungen'+(draft?' · 1 Entwurf':'')),
      makeImportEl('p',documents.length?documents.length+' Original-PDFs werden den gespeicherten Abrechnungen zugeordnet.':'Versandstatus und Historie werden aus der Datei übernommen. PDFs und Originalbelege sind separat gespeichert.','muted'),control);
     updateControl();
     const actions=makeImportEl('div',undefined,'foot-actions');
     actions.append(action('Schließen',clearImportTransient));
     if(records.length)actions.append(applyArchive);
     if(draft)actions.append(applyDraft);
     importPanel.append(actions,status);
    }
    async function readBillingTable(file){
     if(!file||ocrRunning||!permitSettlement('import'))return;
     clearImportTransient();const generation=tableImportGeneration;
     setEntryMode('upload');importPanel.hidden=false;importPanel.textContent='Datei wird eingelesen …';
     try{
      const isZip=/\.zip$/i.test(file.name);
      if(file.size>(isZip?pdfExportLimit:excelImportLimit))throw Error(isZip?'ZIP-Datei ist größer als 75 MB.':'Datei ist größer als 10 MB.');
      const packet=isZip?await readPdfExport(file):null;
      const sheets=packet?.sheets||(/\.xlsx$/i.test(file.name)?await readXlsx(file):null);
      const rows=sheets?sheets.values().next().value:/\.csv$/i.test(file.name)?parseCsv(await file.text()):null;
      if(generation!==tableImportGeneration)return;
      if(packet&&!sheets.has(packet.kind==='master'?'ImmoCheck-Stammdaten':'ImmoCheck-Abrechnungen'))throw Error('ZIP-Paket und Excel-Datei passen nicht zusammen.');
      if(sheets?.has('ImmoCheck-Stammdaten')&&packet?.kind!=='archive'){
       showMasterWorkbook(readRestoreTab(sheets.get('ImmoCheck-Stammdaten'),'ImmoCheck-Stammdaten'),false,packet?.documents);
       return;
      }
      if(sheets?.has('ImmoCheck-Abrechnungen')){
       showSettlementWorkbook(sheets.get('ImmoCheck-Abrechnungen'),file.name,packet?.documents);
       return;
      }
      if(sheets?.has('Kontakte')){
       showMasterWorkbook(readLegacyMasterWorkbook(sheets),true);
       return;
      }
      if(sheets?.has('Abrechnungshistorie')){
       throw Error('Dieser ImmoCheck-Export enthält mehrere Datenbereiche und kann mit diesem Importstand nicht vollständig übernommen werden.');
      }
      if(!rows||!rows.length)throw Error('Bitte XLSX oder CSV auswählen.');
      const ranked=rows.slice(0,25).map((row,i)=>({i,score:row.filter(v=>importGuess(v)).length,width:row.filter(Boolean).length})).sort((a,b)=>b.score-a.score||b.width-a.width);
      const hi=ranked[0].i,headers=rows[hi].map((v,i)=>String(v||'Spalte '+(i+1)));
      if(headers.length<2)throw Error('Keine Tabellenüberschriften erkannt.');
      const obj=headers.findIndex(h=>importGuess(h)==='objectName'),unit=headers.findIndex(h=>importGuess(h)==='reviewUnit');
      const candidates=rows.slice(hi+1).filter(row=>row.some(v=>String(v).trim()));
      const data=candidates.filter(row=>!(/^(summe|gesamt|total)\b/i.test(String(row[0]||'')))&&!(obj>=0&&unit>=0&&!row[obj]&&!row[unit]));
      if(data.length>5000)throw Error('Bitte maximal 5.000 Datensätze pro Datei importieren.');
      let mapping=headers.map(importGuess);try{const saved=JSON.parse(settlementStorage.getItem('nic-import-map-v2:'+JSON.stringify(headers))||'null');if(Array.isArray(saved)&&saved.length===headers.length&&saved.every(v=>importTargets.some(t=>t[0]===v)))mapping=saved;}catch{}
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
     if(saveDraft(status,'')){editObject(savedObjects.find(o=>o.id===id));toggleObjectEntry(false);renderUnits();}else savedObjects=previous;
    });
    try {
     const saved = JSON.parse(settlementStorage.getItem(storageKey));
     if (saved) {
      confirmedVacancy=typeof saved.confirmedVacancy==='string'?saved.confirmedVacancy:'';
      settlementPayments = saved.settlementPayments || {};
      ocrImportAudit=saved.ocrImportAudit||null;renderOcrImportAudit();showActualCostOverview(ocrImportAudit);
      taxDraftUnit=saved.taxDraftUnit||'';
      manualTemplatePrepared=saved.manualTemplatePrepared===true;
      if(manualTemplatePrepared)entryMode='manual';
      contacts = Array.isArray(saved.contacts) ? saved.contacts : [];
      savedUnits = Array.isArray(saved.units) ? saved.units.map(unit=>unit?.type==='Tiefgarage'?{...unit,type:'Garage'}:unit) : [];
      if(saved.modelVersion===2){savedObjects=Array.isArray(saved.objects)?saved.objects:[];savedLeases=Array.isArray(saved.leases)?saved.leases:[];}
      else{
       const backupKey=storageKey+'-backup-v1';
       if(!settlementStorage.getItem(backupKey))settlementStorage.setItem(backupKey,JSON.stringify(saved));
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
      const billingObject=objectByName(byId('objectName').value);
      for(const [key,id] of objectFields){
       if(!Object.hasOwn(saved.fields,id) && billingObject?.fields[key]!=null)byId(id).value=billingObject.fields[key];
      }
      if(byId('billingObjectLandlord').value===''&&byId('billingLandlord').value!=='')byId('billingObjectLandlord').value=byId('billingLandlord').value;
      const year=byId('wizardYear').value;
      for(const [id,suffix] of [['wizardFrom','-01-01'],['wizardTo','-12-31']]){
       const field=byId(id);
       if(field.value&&field.value!==year+suffix)field.dataset.userEdited='true';
      }
      byId('positionTemplateBody').querySelectorAll('.review-position-row').forEach(row => row.remove());
      for (const [block, values, flagged = [], timing = {}] of saved.rows) {
       if(!manualTemplatePrepared&&!values.slice(2).some(v=>String(v??'').trim())&&standardSections.find(section=>section.id===block)?.positions.includes(values[0]))continue;
       restorePositionRow(block,values,flagged,timing,true);
      }
      updateSubtotals();
      showActualCostOverview(ocrImportAudit);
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
    const heatingPreview=document.createElement('div');heatingPreview.className='mini settlement-attachment-note';previewOverlay.append(heatingPreview);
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
     if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return null;
     if(!lease)return 0;
     const periods=(lease.periods||[]).map(p=>({...p,day:dateDay(p.validFrom)})).filter(p=>Number.isFinite(p.day)).sort((a,b)=>a.day-b.day);
     let total=0, index=-1;
     for(let day=start;day<=end;day++){
      while(index+1<periods.length&&periods[index+1].day<=day)index++;
      const p=periods[index];
      if (!p) continue;
      const operatingCosts = Number(p.operatingCosts ?? 0);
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
    function renderDistributionAttachment(cell,lease){
     cell.className='distribution-attachment-cell';
     if(!lease)return;
     const status=document.createElement('span');status.className='mini distribution-attachment-status';status.setAttribute('role','status');
     const button=action('+ Anlage',()=>openHeatingDialog(lease,status));
     button.classList.add('settlement-highlight','distribution-attachment-button');
     button.setAttribute('aria-label','Anlagen hinzufügen für '+tenantLabel(lease.tenantId));
     cell.append(button);return status;
    }
    function renderManualDistributionSummary(rows, tenantId, period) {
     if (!rows) return;
     rows.replaceChildren();
     const row = rows.insertRow();
     row.insertCell().textContent = tenantLabel(tenantId);
     const displayDate = day => segmentDate(day).split('-').reverse().join('.');
     row.insertCell().textContent = period ? displayDate(period.start) + ' – ' + displayDate(period.end) : 'Offen';
     const tenancy = contacts[Number(tenantId)]?.[contactFields.length];
     const paid = period ? scheduledAdvanceCents(tenancy, period.start, period.end) : null;
     const payment=row.insertCell();payment.textContent=paid===null?'Offen':germanMoney(paid/100);
     const assign=action('Mietverhältnis zuordnen',()=>{if(!billingUnitRecord()){setWizardStep(1,true);return;}editContactLease(Number(tenantId),null,true);});assign.classList.add('settlement-highlight');payment.append(assign);
     const positions = timeRelevantRows();
     const allocations = positions.map(position => timeRow(position, period).amount);
     const costs = allocations.length && allocations.every(amount => amount !== null)
      ? allocations.reduce((sum, amount) => sum + Math.round(amount * 100), 0) : null;
     const difference = costs === null || paid === null ? null : costs - paid;
     const balance=row.insertCell();
     if(difference===null)balance.textContent='Offen';else setDistributionBalance(balance,germanMoney(Math.abs(difference)/100),difference>0?'Nachzahlung':difference<0?'Guthaben':'');
     renderDistributionAttachment(row.insertCell(),null);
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
      const attachmentStatus=renderDistributionAttachment(row.insertCell(),lease);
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
      if (lease) renderPaymentEditor(payment, lease, start, end, updateBalance,attachmentStatus);
      else payment.textContent = germanMoney(0);
      updateBalance();
     }

    }
    function renderPaymentEditor(cell, lease, start, end, updateBalance,attachmentStatus) {
     const paymentRow = cell.parentElement;
     const messageRow = paymentRow.parentElement.insertRow(paymentRow.sectionRowIndex + 1);
     messageRow.className = 'distribution-payment-message';
     const messageCell = messageRow.insertCell();messageCell.colSpan=5;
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
     input.classList.toggle('payment-pending', advanceCents(lease, start, end) === null);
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
     const button = action('Übernehmen', () => {if(savePaymentEditors())renderTimeDistribution();});
     button.classList.add('settlement-highlight');
     button.setAttribute('aria-label', 'Vorauszahlung für ' + tenantLabel(lease.tenantId) + ' übernehmen');
     const amountField=document.createElement('span');amountField.className='distribution-amount-field';amountField.append(input);
     editor.append(amountField, button);
     const landscapeAttachment=action('+ Anlage',()=>openHeatingDialog(lease,attachmentStatus));
     landscapeAttachment.classList.add('settlement-highlight','distribution-pano-attachment');
     landscapeAttachment.setAttribute('aria-label','Anlagen hinzufügen für '+tenantLabel(lease.tenantId));
     editor.append(landscapeAttachment);
     cell.append(editor);
     if(archivePaymentChecks.has(paymentKey))flagArchiveInput(input,input,()=>archivePaymentChecks.delete(paymentKey));
     messageCell.append(status, warning);if(attachmentStatus)messageCell.append(attachmentStatus);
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
      if(isDirectImported(row)){
        const selected=timeline.findIndex(segment=>externalSegmentTarget(segment)===row.dataset.externalTarget);
        const amount=Math.round(parseGermanNumber(raw)*100);
        let shares=null;
        if(validAllocatedPosition(row)&&Number.isSafeInteger(amount)){
         if(row.dataset.externalTarget){if(selected>=0)shares=timeline.map((segment,i)=>i===selected?amount:0);}
         else if(timeline.length===1)shares=[amount];
         else if(method==='days'||method==='gtz')shares=allocateTimelineAmount(amount,timeline.map(segment=>method==='gtz'?gtzWeight(segment.start,segment.end):segment.end-segment.start+1));
        }
        return {name,key:'Direktzuordnung',total,base:'',part:'',method,shares,note:row.querySelector('.review-note').value.trim(),issue:'Zeitliche Zuordnung bzw. personenbezogene Heizkostenabrechnung prüfen'};
       }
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
      const note = [row.querySelector('.review-note').value.trim(),row.dataset.allocationScope].filter(Boolean).join(' · ');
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
       Betrag: germanMoney(Math.abs(statement.balance) / 100),
       outcome: letterOutcome(statement.balance),
       Vermieter: contactName(contacts[Number(byId('billingLandlord').value)])
      };
      const fieldIds = {'Objektbezeichnung':'objectName','Objektstraße':'objectStreet','Objekt-PLZ':'objectPostal','Objektort':'objectCity','Objektfläche':'billingObjectArea','Anzahl Wohneinheiten':'billingObjectUnits','Objekt-Eigentumsanteil':'billingObjectShare','Baujahr':'billingBuildYear','Etage / Lage':'unitLocation','Wohnfläche':'billingUnitArea','Objektfläche der Einheit':'billingUnitObjectArea','Einheit-Eigentumsanteil':'billingUnitShare'};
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
     if(!permitSettlement('download'))return;
     if(yearlyDocument){
      const record=snapshotSettlement(yearlyDocument);
      void printSettlementPdf(reportTitle(record),()=>createSettlementPdf(record));
      return;
     }
     if(yearlyChoices.childElementCount&&!landlordMode){settlementNotice('Bitte zuerst eine vollständige Einzelabrechnung auswählen.');return;}
     const copy=previewOverlay.querySelector(landlordMode?'.landlord-doc':'.tenant-doc').cloneNode(true);
     copy.querySelectorAll('.settlement-payment-editor').forEach(editor=>editor.remove());
     const record={year:byId('wizardYear').value,unit:byId('reviewUnit').value,letter:[],report:serializeReportNode(copy)};
     void printSettlementPdf(reportTitle(record),()=>createSettlementPdf(record,[]));
    }
    // Print the same PDF bytes used for download and sending. Native PDF printing
    // remains an explicit user gesture, especially on iOS and embedded browsers.
    async function printSettlementPdf(title,loadPdf){
     const printWindow=window.open('','_blank');
     if(printWindow){
      printWindow.opener=null;
      printWindow.document.title=title;
      printWindow.document.body.textContent='PDF wird geladen …';
     }
     try{
      const blob=await loadPdf();
      if(!(blob instanceof Blob)||!blob.size)throw Error('PDF-Datei fehlt.');
      const url=URL.createObjectURL(blob);
      if(!printWindow||printWindow.closed){
       // A blocked popup must not prevent access to the actual PDF.
       downloadHeating({name:title+'.pdf',pdf:blob});
       URL.revokeObjectURL(url);
       return;
      }
      const doc=printWindow.document;
      doc.documentElement.lang='de';
      doc.body.replaceChildren();
      doc.body.style.cssText='margin:0;font:16px system-ui,sans-serif;background:#f4f4f4;color:#172019';
      const bar=doc.createElement('div');bar.style.cssText='display:flex;flex-wrap:wrap;gap:12px;padding:12px;align-items:center;background:white';
      const native=doc.createElement('a');native.href=url;native.textContent='PDF öffnen / drucken';native.style.cssText='font-weight:bold;padding:10px';
      const download=doc.createElement('a');download.href=url;download.download=title+'.pdf';download.textContent='PDF herunterladen';download.style.padding='10px';
      const hint=doc.createElement('span');hint.textContent='Im PDF-Druckmenü oder über Teilen → Drucken.';
      bar.append(native,download,hint);doc.body.append(bar);
      const mobile=/iPad|iPhone|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
      if(!mobile){
       const frame=doc.createElement('iframe');frame.title='Abrechnung als PDF';frame.src=url;frame.style.cssText='width:100%;height:calc(100vh - 85px);border:0';
       doc.body.append(frame);
       const button=doc.createElement('button');button.type='button';button.textContent='Drucken';
       button.addEventListener('click',()=>{try{frame.contentWindow.focus();frame.contentWindow.print();}catch{printWindow.location.href=url;}});
       bar.prepend(button);
      }
      // Do not revoke on navigation to the native viewer; it still needs the URL.
      const cleanup=setInterval(()=>{if(printWindow.closed){clearInterval(cleanup);URL.revokeObjectURL(url);}},2000);
      printWindow.focus();
     }catch(error){if(printWindow&&!printWindow.closed)printWindow.close();settlementNotice(error.message||'PDF konnte nicht zum Drucken geöffnet werden.');}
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
      import('https://cdn.jsdelivr.net/npm/hyphen@1.10.6/de-1996/+esm').catch(() => null)
     ]);
     const pdf = await PDFDocument.create();
     pdf.setTitle(title);
     const font = await pdf.embedFont(StandardFonts.Helvetica);
     const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
     let page, y, reportFooter = null, drawingLetter = false;
     let reportBottom = pdfMm(pdfMargins.vertical);
     function newPage() {
      page = pdf.addPage([595.28, 841.89]);
      y = page.getHeight() - pdfMm(drawingLetter ? settlementLetterMargins.top : pdfMargins.vertical);
      if(reportFooter)reportFooter(page);
     }
     function wrap(text, size, face, width) {
      const supported = Array.from(String(text).replace(/CO₂/g,'CO2').replace(/\r\n?/g, '\n'), char => {
       if (char === '\n') return char;
       try { face.encodeText(char); return char; } catch { return '?'; }
      }).join('');
      return wrapGermanPdfText(supported,value=>face.widthOfTextAtSize(value,size)<=width,german);
     }
     function fittedSize(text,size,face,width){
      const measured=face.widthOfTextAtSize(text,size);
      return measured>width?size*width/measured:size;
     }
     // Reports retain the compact margins; letters have their own asymmetric text area.
     const letterLeft=pdfMm(settlementLetterMargins.left), letterRight=pdfMm(settlementLetterMargins.right);
     const letterTop=pdfMm(settlementLetterMargins.top), letterBottom=pdfMm(settlementLetterMargins.bottom);
     const letterMargin = pdfMm(pdfMargins.horizontal);
     const verticalMargin = pdfMm(pdfMargins.vertical);
     const reportWidth = 595.28 - 2 * letterMargin;
     const reportRight = 595.28 - letterMargin;
     function line(text, size = 10, face = font, margin = letterMargin, color) {
      const width=page.getWidth() - margin - (drawingLetter?letterRight:margin);
      for (const value of wrap(text,size,face,width)) {
       if (y < (drawingLetter?letterBottom:reportBottom) + size) {
        newPage();
        y = page.getHeight() - (drawingLetter?letterTop:verticalMargin) - size;
       }
       if (value) page.drawText(value, {x:margin, y, size:fittedSize(value,size,face,width), font:face, color});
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
      const leading = size * 1.2, padding = pdfMm(1);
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
        const available = Math.floor((y - reportBottom - 2 * padding) / leading);
        if (available < 1) { newPage(); if(cells!==heading)drawRow(heading,heavy,true); continue; }
        const end = Math.min(first + available, count);
        const rowHeight = (end - first) * leading + 2 * padding;
        if (shaded) page.drawRectangle({x:letterMargin,y:y-rowHeight,width:reportWidth,height:rowHeight,color:rgb(.95,.96,.96)});
        let x = letterMargin;
        for (const {width, lines, right} of cells) {
         lines.slice(first, end).forEach((value, n) => {
          if (!value) return;
          const fitted=fittedSize(value,size,face,width-2*padding);
          const offset = right ? width - padding - face.widthOfTextAtSize(value,fitted) : padding;
          page.drawText(value, {x:x + offset, y:y - padding - size - n * leading, size:fitted, font:face});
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
      if (y - height(heading) - (rows.length ? Math.min(height(rows[0].cells), leading * 3) : 0) < reportBottom) newPage();
      drawRow(heading, heavy, true);
      for (const {cells, face, subtotal} of rows) {
       if (y - Math.min(height(cells), page.getHeight()-verticalMargin-reportBottom-height(heading)) < reportBottom) {
        newPage();
        drawRow(heading, heavy, true);
       }
       drawRow(cells, face, subtotal);
      }
      y -= pdfMm(4);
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
       const distribution = list.classList.contains('settlement-distribution');
       const cols = totals ? 3 : 2;
       if (totals) y -= subtext * 1.35;
       const fields = [...list.children];
       const width = reportWidth / cols;
       for (let i = 0; i < fields.length; i += cols) {
        const row = fields.slice(i, i + cols).map(field =>
         list.classList.contains('settlement-distribution') ? wrap([...field.children].map(cell => cell.textContent).join(': '), subtext, regular, width - 8) : [...field.children].flatMap(cell => wrap(cell.textContent, subtext, regular, width - 8)));
        const leading = subtext * 1.35;
        const height = Math.max(...row.map(lines => lines.length)) * leading;
        const baselineOffset = distribution ? regular.heightAtSize(subtext,{descender:false}) : 0;
        if (y - height < reportBottom) newPage();
        row.forEach((lines, column) => lines.forEach((value, n) => {
         if (value) page.drawText(value, {x:letterMargin + column * width, y:y - baselineOffset - n * leading, size:fittedSize(value,subtext,regular,width-8), font:regular});
        }));
        y -= height + (distribution ? pdfMm(i + cols >= fields.length ? settlementDistributionSpacing.sectionGap : settlementDistributionSpacing.rowGap) : 4);
       }
       if (totals) y -= pdfMm(5);
      }
      function drawReportHeader(header) {
       line(header.querySelector('h1').textContent, h1, heavy, letterMargin, green);
       y -= pdfMm(2);
       for (const subtitle of header.querySelectorAll('p')) line(subtitle.textContent, subtext, regular);
       divider(green);
       y -= pdfMm(4) + subtext;
      }
      const footerSize=subtext;
      const footerLines=[...copy.querySelectorAll('.a4-footer p')].flatMap(p=>p.textContent.trim()?wrap(p.textContent,footerSize,regular,reportWidth):[]);
      if(footerLines.length){
       const footerLeading=footerSize*1.35;
       const footerTop=verticalMargin+footerLines.length*footerLeading+pdfMm(2);
       reportBottom=footerTop+pdfMm(5);
       reportFooter=target=>{
        target.drawLine({start:{x:letterMargin,y:footerTop},end:{x:reportRight,y:footerTop},thickness:.5,color:rgb(.8,.83,.82)});
        footerLines.forEach((value,i)=>target.drawText(value,{x:letterMargin,y:footerTop-pdfMm(2)-footerSize-i*footerLeading,size:fittedSize(value,footerSize,regular,reportWidth),font:regular}));
       };
       reportFooter(page);
      }
      drawReportHeader(copy.querySelector('.a4-head'));
      for (const element of copy.querySelectorAll('.tenant-content > *, .a4-note')) {
       if (element.matches('.report-part-break')) { newPage(); drawReportHeader(element.querySelector('.a4-head')); }
       else if (element.matches('table')) drawCosts(element, hint, regular, heavy, true);
       else if (element.matches('dl')) drawDetails(element);
       else if (element.matches('.a4-section')) {
        const lines = wrap(element.textContent, h2, heavy, reportWidth - 12);
        const pad=pdfMm(1.5), leading=h2+4;
        const height=lines.length*leading+2*pad;
        let reserve=subtext*5;
        const next=element.nextElementSibling;
        if(next?.matches('table')){
         const widths=settlementReportWidths.map(p=>reportWidth*p/100);
         const rowHeight=(row,face)=>Math.max(...[...row.cells].map((cell,i)=>wrap(cell.textContent,hint,face,Math.max(1,widths[i]-pdfMm(2))).length))*hint*1.2+pdfMm(2);
         reserve=rowHeight(next.tHead.rows[0],heavy)+(next.tBodies[0]?.rows[0]?Math.min(rowHeight(next.tBodies[0].rows[0],regular),hint*3.6+pdfMm(2)):0);
        }
        if(y-height-pdfMm(2)-reserve<reportBottom)newPage();
        page.drawRectangle({x:letterMargin,y:y-height,width:reportWidth,height,color:rgb(.91,.94,.93)});
        lines.forEach((value,i)=>page.drawText(value,{x:letterMargin+6,y:y-pad-h2-i*leading,size:fittedSize(value,h2,heavy,reportWidth-12),font:heavy}));
        y-=height+pdfMm(next?.classList.contains('settlement-distribution') ? settlementDistributionSpacing.headingGap : 2);
       } else if (element.textContent) line(element.textContent, subtext, regular);
      }
     }
     async function drawFormattedLetter(html) {
      const margin = letterLeft;
      const width = page.getWidth() - margin - letterRight;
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
       y = page.getHeight() - letterTop;
       logoFloat = null;
      }
      function textBounds() {
       const active = logoFloat && y > logoFloat.bottom;
       const left = margin + indent + (active && logoFloat.align === 'left' ? logoFloat.space : 0);
       const right = page.getWidth() - letterRight - (active && logoFloat.align === 'right' ? logoFloat.space : 0);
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
       if (y - imageHeight < letterBottom) nextLetterPage();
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
       const value = Array.from(String(text).replace(/CO₂/g,'CO2'), char => {
        try { face.encodeText(char); return char; } catch { return '?'; }
       }).join('');
       return {...style, face, value, width:face.widthOfTextAtSize(value, style.size)};
      }
      function drawLine(last) {
       while (runs.at(-1)?.value === ' ') runs.pop();
       const size = Math.max(11, ...runs.map(item => item.size));
       if (y - size < letterBottom) {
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
        for (const point of germanBreakPoints(german,word)) {
         const [left, right] = take(point);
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
         if(logoFloat && y>logoFloat.bottom){
          y=logoFloat.bottom;
          continue;
         }
         const factor=Math.min(1,available/measure(pending));
         runs.push(...pending.map(item=>run(item.value,{...item,size:item.size*factor})));
         pending=[];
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
      y = Math.min(y, page.getHeight() - letterTop);
      for (const node of content.childNodes) walk(node, base);
      placeWord();
      if (runs.length) drawLine(true);
     }
     if (letter.length) {
      drawingLetter=true;
      newPage();
      y = page.getHeight() - letterTop - 11;
      for (const [tag, value, , format] of letter) {
       if (format === 'formatted') await drawFormattedLetter(value);
       else {
        line(value, tag === 'h1' ? 16 : 11, tag === 'h1' ? bold : font, letterLeft);
        y -= 10;
       }
      }
     }
     if (!statement.report) return new Blob([await pdf.save()], {type:'application/pdf'});
     drawingLetter=false;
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
       throw Object.assign(Error('Öffne das Anlagen-PDF zur Kontrolle oder lade eine neue Version hoch.'),{attachmentName:record.name});
      }
     }
     return new Blob([await pdf.save()], {type:'application/pdf'});
    }
    const downloadSettlement = action('PDF mit Anlagen herunterladen', async () => {
     if(!permitSettlement('download'))return;
     if (!yearlyDocument) return;
     const statement = snapshotSettlement(yearlyDocument);
     downloadSettlement.disabled = true;
     downloadStatus.textContent = 'PDF wird erstellt …';
     try {
      downloadHeating({name: reportTitle(statement) + '.pdf', pdf: await createSettlementPdf(statement)});
      downloadStatus.textContent = 'PDF erstellt.';
     } catch (error) {
      downloadStatus.textContent = error.message || 'PDF konnte nicht erstellt werden.';
      if(error.attachmentName)settlementNotice(error.message,{title:'PDF-Anlage fehlt in der Ausgabe',details:error.attachmentName});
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
       statement = {lease: target.lease, periodStart, periodEnd, doc, balance,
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
     if(!permitSettlement('reports'))return false;
     const doc = previewOverlay.querySelector('.tenant-doc');
     const positions = yearlyPositions(timeline);
     const unit = billingUnitRecord();
     const year = byId('wizardYear').value;
     const periodStart = byId('wizardFrom').value, periodEnd = byId('wizardTo').value;
     if (!unit || !positions.length || positions.some(position => !position.shares)) {
      setWizardStep(3,true);
      settlementNotice(unit ? distributionIssue(positions) : 'Bitte die abzurechnende Wohnung auswählen.');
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
       settlementNotice('Die Abrechnung für '+segmentLabel(segment)+' ist noch nicht vollständig. Bitte prüfe die Angaben und Vorauszahlungen.');
       return false;
      }
      records.push(snapshotSettlement(statement));
     }
     const editData=archiveEditData(unit);
     for(const record of records)record.editData=editData;
     // Validate all documents before touching the archive. Persist one consistent batch.
     const store=privateSettlementStore, owner=store?.owner;
     const confirmStorage=()=>confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
     const assertStorageOwner=()=>{if(privateSettlementStore!==store||(store&&window.NICAccess?.user?.id!==owner))throw Error('Benutzerkonto gewechselt.');};
     const button=byId('showPreview');
     try {
      await confirmStorage();
      assertStorageOwner();
      const originalArchive=settlementStorage.getItem(archiveKey)||'[]';
      const stored=JSON.parse(originalArchive);
      const next = [...(Array.isArray(stored)?stored:settlementArchive)];
      const attachments=await heatingRecords();
      const pendingPdfs=[];
      for (const record of records) {
       const idx=next.findIndex(item=>item.id===record.id||(record.leaseId&&String(item.year)===record.year&&item.leaseId===record.leaseId&&item.periodStart===record.periodStart&&item.periodEnd===record.periodEnd));
       const previous=next[idx];
       record.attachmentSignature=await pdfAttachmentSignature(record,attachments);
       const unchanged=previous&&settlementContent(previous)===settlementContent(record)&&previous.attachmentSignature===record.attachmentSignature;
       if(unchanged&&previous.pdfId&&(previous.sentAt||previous.pdfLayoutVersion===settlementPdfLayoutVersion)){
        // A missing unsent PDF may be recreated from the current validated draft.
        // Do not swallow storage failures or replace a sent original with a reconstruction.
        const existing=await settlementPdfTransaction('readonly',target=>target.get(previous.pdfId));
        if(existing?.pdf instanceof Blob){next[idx]={...previous,editData:record.editData,editing:false};continue;}
        if(previous.sentAt)throw Error('Die bereits versendete Original-PDF für '+record.tenantName+' fehlt. Bitte stelle sie aus einer Sicherung wieder her.');
       }
       if(previous&&settlementSending.has(previous.id)){settlementNotice('Eine Abrechnung wird gerade versendet. Bitte danach erneut erstellen.');return false;}
       if(previous?.sentAt&&!window.confirm('Die Abrechnung für '+record.tenantName+' wurde bereits versendet. Möchtest du eine Korrektur speichern?'))return false;
       const corrected=!!(previous?.sentAt||previous?.version>0);
       const history=previous?.history||[];
       const {history:ignored,...priorVersion}=previous||{};
       const pdf=await createSettlementPdf(record,attachments);
       const pdfId=crypto.randomUUID();pendingPdfs.push({id:pdfId,pdf});
       const saved={...record,editing:false,pdfId,pdfLayoutVersion:settlementPdfLayoutVersion,version:corrected?(Number(previous.version)||0)+1:0,sentAt:null,sentBy:null,mailConfirmations:[],history:corrected?[...history,priorVersion]:history};
       if(idx<0)next.push(saved);else next[idx]=saved;
      }
      button.textContent='Abrechnungen werden gespeichert …';
      assertStorageOwner();
      if((settlementStorage.getItem(archiveKey)||'[]')!==originalArchive)throw Error('Das Archiv wurde zwischenzeitlich geändert. Bitte erneut erstellen.');
      // Keep requests below the combined upload limit and verify the stored document before publishing its archive reference.
      for(const entry of pendingPdfs){
       assertStorageOwner();
       await settlementPdfTransaction('readwrite',target=>target.add(entry));
       const storedPdf=await archivedPdf({pdfId:entry.id});
       if(storedPdf.size!==entry.pdf.size||storedPdf.type!=='application/pdf')throw Error('Gespeichertes PDF konnte nicht bestätigt werden.');
      }
      assertStorageOwner();
      if((settlementStorage.getItem(archiveKey)||'[]')!==originalArchive)throw Error('Das Archiv wurde zwischenzeitlich geändert. Bitte erneut erstellen.');
      settlementStorage.setItem(archiveKey,JSON.stringify(next));
      await confirmStorage();
      assertStorageOwner();
      settlementArchive=next;
     } catch(error) {
      settlementNotice('Abrechnungen konnten nicht sicher gespeichert werden. Die Eingaben bleiben erhalten. Bitte erneut versuchen. '+(error.message||''));
      return false;
     }
     try{await resetSavedBilling(confirmStorage);}
     catch(error){settlementNotice('Die Abrechnung ist gespeichert. Der Arbeitsstand bleibt zur Sicherheit erhalten. '+(error.message||''));renderSettlementList();return false;}
     previewOverlay.classList.remove('open');
     archiveDetail.hidden=true;
     assistantRecordIds=records.map(record=>record.id);
     root.querySelector('[data-page="abrechnungen"]').click();
     const filters=archiveContent.querySelectorAll('select,input');
     if(filters.length===3){filters[0].value='';filters[1].value=year;filters[2].value='';filters[1].dispatchEvent(new Event('change'));}
     const finishHeading=assistantFinish.querySelector('h3');
     if(finishHeading){finishHeading.tabIndex=-1;finishHeading.focus({preventScroll:true});}
     assistantFinish.scrollIntoView({block:'start'});
     return true;
    }
    previewModes.append(action('Vermietervorschau', () => { landlordMode = true; fillPreview(); }));
    previewModes.firstElementChild.addEventListener('click', () => { landlordMode = false; fillPreview(); });
    async function openSettlementPreview(leaseId) {
     const button=byId('showPreview');
     if(button.disabled)return;
     const originalLabel=button.textContent;
     button.disabled=true;
     button.setAttribute('aria-busy','true');
     button.textContent='Abrechnungen werden erstellt …';
     try {
     if(!permitSettlement('reports'))return;
     if (!checkWizardInputs(3)) return;
     if (!savePaymentEditors())return;
     if (!saveReviewedPositions()) {
      setWizardStep(2, true);
      byId('positionReviewStatus').focus();
      return;
     }
     archiveDetail.hidden=true;
     refreshPositionAllocations();
     if(!saveDraft(notes, '')){settlementNotice(notes.textContent);return;}
     landlordMode = false;
     const timeline = billingTimeline();
     if(timeline?.length){const positions=yearlyPositions(timeline);const missing=timeline.find(segment=>segment.lease&&advanceCents(segment.lease,segment.start,segment.end)===null);if(!positions.length||positions.some(position=>!position.shares)||missing){setWizardStep(3,true);const status=byId('assistantDistributionStatus');status.textContent=missing?'Bitte die tatsächlich geleistete Vorauszahlung für '+tenantLabel(missing.lease.tenantId)+' erfassen (auch 0,00 € möglich).':distributionIssue(positions);status.focus();return;}}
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
      if(await showYearlyPreview(timeline))setWizardStep(0);
      return;
     }
     if (timeline === null && !timeReady() && timePeriod() && timeRelevantRows().length) {
      previewOverlay.classList.remove('open');
      setWizardStep(3, true);
      const open = timeRelevantRows().find(row => timeRow(row, timePeriod()).amount === null);
      settlementNotice(open.querySelector('.review-position').value + ' · Für den Teilzeitraum fehlt ein zugeordneter Betrag.');
      return;
     }
     setWizardStep(3,true);
     settlementNotice(timeline ? 'Der Abrechnungszeitraum oder ein gespeichertes Mietverhältnis ist ungültig.'
      : 'Für die ausgewählte Wohnung fehlt ein gespeichertes Mietverhältnis.');
     } catch(error) {
      settlementNotice('Abrechnung konnte nicht erstellt werden. '+(error.message||''));
     } finally {
      button.disabled=false;
      button.removeAttribute('aria-busy');
      button.textContent=originalLabel;
     }
    }
    byId('showPreview').addEventListener('click', () => openSettlementPreview());
    const heatingDistributionButton=action('Heizkostenverteilung erstellen',()=>{
     if(!permitSettlement('heating')||!permitSettlement('objects'))return;
     const dialog=heatingElementForEditor('dialog','card import-assignment-dialog meter-editor');
     const body=heatingElementForEditor('div','meter-editor-body');const title=document.createElement('h3');title.textContent='Heizkostenverteilung';
     const label=document.createElement('label');label.className='field';label.textContent='Objekt auswählen';const select=document.createElement('select');select.add(new Option('Bitte auswählen',''));for(const o of savedObjects)select.add(new Option(o.fields.propertyName,o.id));label.append(select);
     const footer=heatingElementForEditor('div','foot-actions');const go=action('Weiter',()=>{if(!select.value)return;dialog.close();openPropertyHeating('objects',undefined,select.value);});go.classList.add('meter-save');footer.append(action('Abbrechen',()=>dialog.close()),go);body.append(title,label,footer);dialog.append(body);dialog.addEventListener('close',()=>dialog.remove(),{once:true});root.append(dialog);dialog.showModal();
    });
    heatingDistributionButton.id='startHeatingDistribution';byId('startManual').after(heatingDistributionButton);
    function refreshSettlementAccess(){
     for(const button of root.querySelectorAll('[data-settlement-feature]'))button.hidden=settlementAccess(button.dataset.settlementFeature)==='hidden';
     heatingDistributionButton.hidden=settlementAccess('heating')==='hidden'||settlementAccess('objects')==='hidden'||settlementAccess('billing')==='hidden';
     for(const button of pageButtons){
      const rule=settlementPageRule[button.dataset.page]||'module';
      button.hidden=settlementAccess(rule)==='hidden';
      const option=pageMenu.element.querySelector('[data-section-option="'+button.dataset.page+'"]');
      if(option)option.closest('li').hidden=button.hidden;
      const panel=root.getElementById(button.dataset.page);
      if(panel){const blocked=settlementAccess(rule)!=='all';panel.inert=blocked;panel.style.display=blocked?'none':'';}
     }
     for(const [id,rule] of [['wegUploadButton','import'],['startManual','manual'],['showPreview','reports'],['printPreviewButton','download']]){
      const button=root.getElementById(id);if(button)button.hidden=settlementAccess(rule)==='hidden';
     }
     downloadSettlement.hidden=settlementAccess('download')==='hidden';
     const active=pageButtons.find(button=>button.classList.contains('active'));
     if(active&&settlementAccess(settlementPageRule[active.dataset.page]||'module')!=='all'){
      const allowed=pageButtons.find(button=>settlementAccess(settlementPageRule[button.dataset.page]||'module')==='all');
      if(allowed)allowed.click();
     }
    }
    const first=pageButtons.find(button=>button.dataset.page==='abrechnung'&&settlementAccess('billing')==='all')||pageButtons.find(button=>settlementAccess(settlementPageRule[button.dataset.page]||'module')==='all');
    if(first)first.click();
    setWizardStep(0);
    refreshSettlementAccess();
    window.addEventListener('nic-settings-updated',refreshSettlementAccess);
    window.addEventListener('nic-auth-changed',refreshSettlementAccess);

    const close = byId('closePreview');
    const open = byId('showPreview');
    close.addEventListener('click', () => {if(open.getClientRects().length)open.focus();});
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
      control.hidden=settlementAccess(action==='upload'?'import':'manual')==='hidden';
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
            if(!permitSettlement('import'))return;
            // Mount synchronously within the click so the native picker retains user activation.
            // Open a persistent input BEFORE mounting or changing the route, while Safari still has the user gesture.
            const picker=getLandingUploadPicker();picker.value='';picker.click();
            // Keep the original document AND the selected file alive until change.
            // Navigation happens only after a file was selected, not while the native picker is open.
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
    const picker=document.createElement('input');picker.type='file';picker.accept='.pdf,.xlsx,.csv,.zip,image/*';picker.multiple=true;picker.style.cssText='position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';picker.tabIndex=-1;picker.setAttribute('aria-hidden','true');picker.id='nicLandingWegUpload';
    picker.addEventListener('change',async()=>{
      const files=Array.from(picker.files||[]);picker.value='';
      if(!files.length||!permitSettlement('import'))return;
      if(new URLSearchParams(location.search).get('modus')!=='upload'){const target=new URL(location.href);target.searchParams.set('modus','upload');history.pushState(history.state,'',target.href);}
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
      if(storageLoading)await storageLoading;
      if(generation!==landingImportGeneration)return;
      const input=savedWorkspace?.shadowRoot?.getElementById('wegUploadInput');
      if(input&&savedWorkspace.isConnected)input.dispatchEvent(new CustomEvent('nic-weg-files',{detail:files}));
      else settlementNotice('Die Belegmaske konnte nicht geöffnet werden. Bitte den Upload erneut starten.');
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
    const decision=settlementAccess('module');
    let gate=host.querySelector('[data-settlement-access-gate]');
    if(decision!=='all'){
      for(const child of host.children)if(child!==gate){child.inert=true;child.hidden=true;}
      if(!gate){gate=document.createElement('section');gate.dataset.settlementAccessGate='';gate.setAttribute('role','status');host.append(gate);}
      const message=decision==='users'?'Bitte melde dich an, um die Nebenkostenabrechnung zu nutzen.':'Die Nebenkostenabrechnung ist derzeit deaktiviert.';
      if(gate.dataset.decision!==decision){gate.dataset.decision=decision;gate.replaceChildren(document.createTextNode(message));if(decision==='users'){const login=document.createElement('a');login.href='#anmelden';login.textContent='Zur Anmeldung';login.style.cssText='color:#000!important;background:transparent!important;border:0!important;padding:0!important;box-shadow:none!important;text-decoration:underline!important;display:inline!important;font:inherit;';login.addEventListener('click',async event=>{event.preventDefault();if(await window.NICAccess?.login())mount();});gate.append(document.createTextNode(' '),login);}}
      return;
    }
    if(gate){gate.remove();for(const child of host.children){child.inert=false;child.hidden=false;}}
    // The mounted workspace takes precedence over a missing or changed landing mode.
    if (host.querySelector('[data-settlement]')) {
      for(const child of [...host.children])if(!child.matches('[data-settlement]'))child.remove();
      return;
    }
    if (!entryActions.some(action => action.mode === mode)) {
      prepareLanding(host);
      return;
    }
    if(!storageReady){
      if(!storageLoading&&!storageError){
        // Public preview/guest mode remains synchronous, preserving the native file-picker flow.
        if(!window.NICAccess){storageReady=true;storageOwner=null;}
        else storageLoading=prepareSettlementStorage().catch(error=>{storageError=error;}).finally(()=>{storageLoading=null;mount();});
      }
      if(!storageReady){showStorageGate(host);return;}
    }
    if(host.querySelector('[data-settlement-storage-gate]'))host.replaceChildren();
    if (savedWorkspace) {
      placeWorkspace(host, savedWorkspace);
      if(mode==='manuell' && settlementAccess('manual')==='all') savedWorkspace.shadowRoot.getElementById('startManual')?.dispatchEvent(new CustomEvent('nic-resume-manual'));
      return;
    }
    const workspace = document.createElement('section');
    workspace.dataset.settlement = '';
    workspace.lang='de';
    workspace.setAttribute('aria-label', 'Nebenkostenabrechnung');
    const root = workspace.attachShadow({mode: 'open'});
    const style = document.createElement('style');
    // The workspace uses a shadow root, so the shared page button states need a local rule.
    style.textContent = styles + settlementReportCss + `
      :host{font-family:var(--nic-body-font-family,var(--nic-font));--nic-settlement-surface:#edf4fc}
      .heating-catalog,.heating-panel,.heating-list,.heating-row,.heating-new{min-width:0}
      .heating-catalog{hyphens:auto}
      .heating-tabs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) minmax(0,1.1fr);gap:4px;border-bottom:1px solid var(--nic-border);margin:16px 0}
      .heating-tabs .tab{min-width:0;padding:10px 3px;white-space:normal;overflow-wrap:anywhere;hyphens:auto;font-size:var(--nic-subtext-font-size,14px);line-height:1.3}
      .heating-tabs [aria-selected=true]{color:var(--nic-green);border-color:var(--nic-green)}
      .heating-list{display:grid;margin-bottom:16px}
      .heating-row{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(90px,.55fr);gap:12px;align-items:end;padding:12px 0;border-bottom:1px solid var(--nic-border)}
      .heating-row:has(> .heating-controls:nth-child(2)){grid-template-columns:minmax(0,1fr) minmax(90px,.4fr)}
      .heating-row .field,.heating-new .field{display:grid;gap:5px;min-width:0}
      .heating-row .field input,.heating-new .field input{width:100%;min-width:0}
      .heating-unit,.heating-controls{display:grid;gap:5px;min-width:0}
      .heating-unit > span{font-size:var(--nic-subtext-font-size,14px);color:var(--nic-muted)}
      .heating-unit strong{min-height:42px;display:flex;align-items:center;font-weight:500;overflow-wrap:anywhere}
      .heating-controls .settlement-check-row{margin:0;gap:8px;justify-content:space-between}
      .heating-new{margin-top:12px;padding:12px;border:1px solid var(--nic-border);border-radius:12px}
      .heating-new[hidden]{display:none!important}
      .heating-catalog .heating-add-entry,.heating-catalog .heating-add-entry:is(:hover,:focus,:focus-visible,:active),.object-unit-link,.object-unit-link:is(:hover,:focus,:focus-visible,:active){background:transparent!important;border:0!important;box-shadow:none!important;outline:none!important;color:var(--nic-green)!important;text-decoration:none!important}
      .heating-catalog .heating-add-entry{padding-inline:0!important;margin-inline:0!important;text-align:left}
      .heating-status{flex:1 0 100%;font-size:var(--nic-subtext-font-size,14px)}
      .heating-status:empty{display:none}
      .editor-preparation-actions{display:flex;align-items:center;gap:4px;flex:none}
      .editor-preparation-actions[hidden],.editor-preparation-button[hidden]{display:none!important}
      .editor-preparation-button{
       display:inline-flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;
       min-width:44px;min-height:44px;width:auto;height:auto;padding:4px 6px;flex:none;
       color:var(--nic-green);text-align:center;white-space:nowrap;
      }
      .editor-preparation-caption{font-size:var(--nic-hint-font-size,12px);font-weight:650;line-height:1.2}
      .editor-footer-symbols:has(> .editor-delete[hidden]){display:none!important}
      @media(max-width:360px){.heating-tabs .tab{font-size:13px;padding-inline:1px}}
      @media(max-width:700px){
       .heating-row,.heating-row:has(> .heating-controls:nth-child(2)){grid-template-columns:minmax(0,1fr);gap:8px}
       .heating-unit strong{min-height:0}
       .heating-controls{display:flex;align-items:center;justify-content:space-between}
       .heating-catalog .foot-actions .btn{width:auto;max-width:100%;white-space:normal}
      }
      .page-head h2{font-size:var(--nic-h2-font-size,22px)}
      .wizard-panel h3,.card h3{font-size:var(--nic-h3-font-size,18px)}
      .card h4{font-size:var(--nic-h4-font-size,15px)}
      .mini,.table th,.keyline.head,.metric span{font-size:var(--nic-hint-font-size,12px)}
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
      button:not(:is(.economic-plan-pending,.tab,.contact-edit,.master-list-button,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)){transition:filter .14s ease,box-shadow .14s ease,transform .12s ease}
      button:not(:is(.economic-plan-pending,.tab,.contact-edit,.master-list-button,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period,.wizard-step)):not(:where(.open-object,.settings-logo-remove,.letter-logo-remove,#closePreview,.letter-preview-dialog .entry-heading > button)):enabled:hover{filter:brightness(.94);box-shadow:0 5px 12px rgba(15,23,42,.16)}
      button:not(:is(.economic-plan-pending,.tab,.contact-edit,.master-list-button,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:translateY(2px);filter:brightness(.88);box-shadow:0 1px 2px rgba(15,23,42,.16)}
      :where(button,select,input,textarea,a,summary,[tabindex]):focus-visible{outline:2px solid var(--nic-green);outline-offset:2px}
      :is(.tab,.contact-edit,.settlement-exit-button,.back-step,.add-rent-period):is(:hover,:focus-visible){color:var(--nic-green)}
      .btn:not(.primary,.settlement-highlight):enabled:hover{background-color:var(--nic-settlement-surface)}
      #abrechnung [data-panel="0"] .actions > .btn:not(.settlement-highlight):enabled:hover:not(:active){filter:none}
      @media(prefers-reduced-motion:reduce){button{transition:none}button:not(:is(.economic-plan-pending,.tab,.contact-edit,.settlement-exit-button,.contact-delete,.position-section-toggle,.back-step,.add-rent-period)):enabled:active{transform:none}}
    `;
    root.innerHTML = markup;
    root.prepend(style);
    const checkboxStyles = document.querySelector('link[data-nic-checkboxes]');
    if (checkboxStyles) root.append(checkboxStyles.cloneNode());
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
      ['heizen-warmwasser', '3. Heizen und Warmwasser'],
      ['vorlagen', '4. Vorlagen'],
      ['logo', '5. Logo'],
      ['datenexport', '6. Datenexport'],
      ['mailkonfiguration', '7. E-Mail-Konfiguration']
    ];
    settings.innerHTML = `<div class="entry-heading"><h2 id="settingsWindowTitle">Einstellungen</h2><button type="button" class="contact-edit settings-close" aria-label="Einstellungen schließen">×</button></div>`;
    const settingsNavigation = createSectionMenu(settingsMenu, 'Einstellungsbereich', selectSettings);
    settingsNavigation.element.classList.add('settings-menu');
    settings.append(settingsNavigation.element);
    const settingsPages=['einstellungen','schluessel'].map(id=>root.getElementById(id));
    const heatingPage=document.createElement('section');
    heatingPage.className='page';heatingPage.id='heizen-warmwasser';
    heatingPage.innerHTML=`<article class="card heating-catalog">
      <h3>3. Heizen und Warmwasser</h3>
      <p class="muted">Verwalte deine Vorlagen für Heizarten, Warmwasserbereitung und Zählerarten. Änderungen gelten für deine persönlichen Stammdaten.</p>
      <div class="heating-tabs" role="tablist" aria-label="Stammdatenbereiche"></div>
      <div class="heating-panel" role="tabpanel"></div>
      <div class="foot-actions">
        <span class="heating-status" role="status"></span>
        <button type="button" class="btn heating-reset">↶ Vorlage auf Standard zurücksetzen</button>
        <button type="button" class="btn settlement-highlight heating-save">Stammdaten speichern</button>
      </div>
    </article>`;
    const heatingTabs=heatingPage.querySelector('.heating-tabs'),heatingPanel=heatingPage.querySelector('.heating-panel');
    const heatingStatus=heatingPage.querySelector('.heating-status'),heatingSave=heatingPage.querySelector('.heating-save');
    const heatingReset=heatingPage.querySelector('.heating-reset');
    const heatingGroups=[['heating','Heizarten'],['water','Warmwasser'],['meters','Zählerarten']];
    let heatingGroup='heating',heatingCatalog=null,heatingDirty=false,heatingSaving=false,heatingLoadError=false;
    function heatingElement(tag,text,cls){
      const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el;
    }
    function heatingChanged(){
      heatingDirty=true;heatingStatus.textContent='Ungespeicherte Änderungen.';
    }
    function selectHeatingGroup(group,focus=false){
      if(!heatingGroups.some(([id])=>id===group))return;
      heatingGroup=group;
      for(const button of heatingTabs.querySelectorAll('button')){
        const selected=button.dataset.group===group;
        button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
        if(selected&&focus)button.focus();
      }
      heatingPanel.id='heating-catalog-panel';
      heatingPanel.setAttribute('aria-labelledby','heating-catalog-tab-'+group);
      renderHeatingRows();sizeSettings();
    }
    for(const [group,title] of heatingGroups){
      const button=heatingElement('button',title,'tab');button.type='button';button.id='heating-catalog-tab-'+group;
      button.dataset.group=group;button.setAttribute('role','tab');
      button.setAttribute('aria-controls','heating-catalog-panel');
      button.addEventListener('click',()=>selectHeatingGroup(group));
      button.addEventListener('keydown',event=>{
        const index=heatingGroups.findIndex(([id])=>id===group);
        const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:
          event.key==='Home'?0:event.key==='End'?2:-1;
        if(next>=0){event.preventDefault();selectHeatingGroup(heatingGroups[next][0],true);}
      });
      heatingTabs.append(button);
    }
    function heatingField(label,value,change,maxLength){
      const field=heatingElement('label',label,'field');
      const input=heatingElement('input');input.type='text';input.value=value;input.maxLength=maxLength;
      input.addEventListener('input',()=>{change(input.value);heatingChanged();});
      field.append(input);return field;
    }
    function renderHeatingRows(){
      heatingPanel.replaceChildren();
      if(!heatingCatalog)return;
      const group=heatingGroup,rows=heatingCatalog[group];
      const list=heatingElement('div',undefined,'heating-list');
      for(const row of rows){
        const item=heatingElement('div',undefined,'heating-row');item.dataset.recordId=row.id;
        const name=heatingField('Bezeichnung',row.label,value=>{row.label=value;},80);
        item.append(name);
        if(group!=='water'){
          if(row.source==='custom'){
            item.append(heatingField('Maßeinheiten, durch Komma getrennt',row.units.join(', '),
              value=>{row.units=value.split(',').map(unit=>unit.trim());},150));
          }else{
            const unit=heatingElement('div',undefined,'heating-unit');
            unit.append(heatingElement('span','Maßeinheiten'),heatingElement('strong',row.units.join(' / ')));item.append(unit);
          }
        }
        const controls=heatingElement('div',undefined,'heating-controls');
        const origin=heatingElement('span',row.source==='standard'?'Standard':'Eigener Eintrag','mini');
        const active=heatingElement('label',undefined,'settlement-check-row');
        const checkbox=heatingElement('input');checkbox.type='checkbox';checkbox.checked=row.active;
        checkbox.setAttribute('aria-label','Eintrag aktiv');
        checkbox.addEventListener('change',()=>{row.active=checkbox.checked;heatingChanged();});
        active.append(heatingElement('span','Aktiv'),checkbox);controls.append(origin,active);item.append(controls);list.append(item);
      }
      const add=heatingElement('button','+ Eintrag hinzufügen','btn heating-add-entry');add.type='button';
      const editor=heatingElement('div',undefined,'heating-new');editor.hidden=true;
      const form=heatingElement('form',undefined,'form-grid');
      const nameLabel=heatingElement('label','Bezeichnung','field'),name=heatingElement('input');
      name.required=true;name.maxLength=80;nameLabel.append(name);form.append(nameLabel);
      let unitInput;
      if(group!=='water'){
        const unitLabel=heatingElement('label','Maßeinheiten, durch Komma getrennt','field');
        unitInput=heatingElement('input');unitInput.required=true;unitInput.maxLength=150;unitLabel.append(unitInput);form.append(unitLabel);
      }
      const formStatus=heatingElement('p','', 'full');formStatus.setAttribute('role','status');
      const actions=heatingElement('div',undefined,'foot-actions full');
      const cancel=heatingElement('button','Abbrechen','btn');cancel.type='button';
      const addConfirm=heatingElement('button','Hinzufügen','btn settlement-highlight');addConfirm.type='submit';
      actions.append(cancel,addConfirm);form.append(formStatus,actions);editor.append(form);
      add.addEventListener('click',()=>{editor.hidden=false;add.hidden=true;name.focus();sizeSettings();});
      cancel.addEventListener('click',()=>{editor.hidden=true;add.hidden=false;form.reset();formStatus.textContent='';add.focus();sizeSettings();});
      form.addEventListener('submit',event=>{
        event.preventDefault();
        const label=name.value.trim(),units=unitInput?unitInput.value.split(',').map(unit=>unit.trim()):[];
        const row={id:newHeatingCatalogId(),label,units,active:true,source:'custom'};
        const candidate={...heatingCatalog,[group]:[...rows,row]};
        if(!validateHeatingCatalog(candidate)){formStatus.textContent='Bitte eine gültige Bezeichnung und gegebenenfalls eindeutige Maßeinheiten angeben.';return;}
        heatingCatalog=candidate;heatingChanged();renderHeatingRows();
        heatingPanel.querySelector('[data-record-id="'+row.id+'"] input')?.focus();sizeSettings();
      });
      heatingPanel.append(list,add,editor);
    }
    function loadHeatingCatalog(){
      if(heatingCatalog)return;
      try{
        const raw=settlementStorage.getItem(heatingCatalogKey);
        const catalog=raw===null?standardHeatingCatalog():JSON.parse(raw);
        if(!validateHeatingCatalog(catalog))throw Error('Ungültiger gespeicherter Stammdatenstand.');
        heatingCatalog=catalog;selectHeatingGroup(heatingGroup);
      }catch(error){
        heatingLoadError=true;heatingStatus.textContent='Stammdaten konnten nicht geladen werden. '+settlementErrorMessage(error);
        heatingSave.disabled=heatingReset.disabled=true;
      }
    }
    heatingReset.addEventListener('click',()=>{
      if(!heatingCatalog||heatingSaving)return;
      if(!window.confirm('Vorlage für diesen Bereich auf Standard zurücksetzen? Eigene Einträge bleiben deaktiviert erhalten.'))return;
      heatingCatalog=resetHeatingGroup(heatingCatalog,heatingGroup);heatingChanged();renderHeatingRows();sizeSettings();
    });
    heatingSave.addEventListener('click',async()=>{
      if(!heatingCatalog||heatingSaving||heatingLoadError)return;
      const next=JSON.parse(JSON.stringify(heatingCatalog));
      for(const [group] of heatingGroups)for(const row of next[group]){
        row.label=row.label.trim();row.units=row.units.map(unit=>unit.trim());
      }
      if(!validateHeatingCatalog(next)){
        heatingStatus.textContent='Bitte alle Bezeichnungen und Maßeinheiten prüfen. Pro Eintrag sind höchstens sechs eindeutige Maßeinheiten möglich.';return;
      }
      const store=privateSettlementStore,owner=store?.owner;
      heatingSaving=true;heatingPage.inert=true;
      try{
        settlementStorage.setItem(heatingCatalogKey,JSON.stringify(next));
        await confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
        heatingCatalog=next;heatingDirty=false;heatingStatus.textContent='Stammdaten gespeichert.';renderHeatingRows();
      }catch(error){
        heatingDirty=true;heatingStatus.textContent='Speicherung nicht bestätigt. Bitte erneut versuchen. '+settlementErrorMessage(error);
      }finally{heatingSaving=false;heatingPage.inert=false;sizeSettings();}
    });
    loadHeatingCatalog();
    window.addEventListener('beforeunload',event=>{
      if(heatingDirty){event.preventDefault();event.returnValue='';}
    });
    const logoPage = document.createElement('section');
    logoPage.className = 'page';
    logoPage.id = 'logo';
    logoPage.innerHTML = `<article class="card">
      <h3>5. Logo</h3>
      <p>JPG, PNG oder SVG bis 5 MB. Das Logo wird proportional angepasst.</p>
      <div class="settings-logo-preview" hidden><button type="button" class="settings-logo-zoom" aria-label="Logo vergrößern" aria-expanded="false"><img class="letter-logo settings-logo-image" alt="Gespeichertes Logo" hidden></button><span class="settings-logo-tooltip" aria-hidden="true"></span><button type="button" class="settings-logo-remove" aria-label="Gespeichertes Logo löschen" title="Logo löschen">${deleteIcon}</button></div>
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
        logoStatus.textContent = privateSettlementStore?'Logo persönlich gespeichert.':'Logo in diesem Browser gespeichert.';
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
      <h3>4. Vorlagen</h3>
      <div class="entry-heading letter-template-heading">
        <h4>Anschreiben</h4>
        <button type="button" class="contact-edit letter-preview-button" aria-label="A4-PDF-Vorschau öffnen" title="A4-PDF-Vorschau">
          <svg viewBox="0 0 24 24" aria-hidden="true">${previewIcon}</svg>
        </button>
      </div>
      <div class="letter-template-layout"><div class="letter-editor-pane">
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
        <div class="letter-color-and-block">
          <input type="color" aria-label="Textfarbe" title="Textfarbe" data-format="foreColor">
          <select class="letter-insert-outcome" aria-label="Baustein einfügen">
            <option value="">Baustein einfügen</option>
            <option value="outcome">Wenn–dann: Abrechnungsergebnis</option>
          </select>
        </div>
      </div>
      <div id="settlementLetterTemplate" lang="de" contenteditable="true" role="textbox"
        aria-multiline="true" aria-labelledby="settlementLetterLabel"></div>
      <p>Wähle ein Datenfeld aus, um es an der Cursorposition einzufügen.</p>
      <div class="actions letter-template-fields">
        <button type="button" class="btn insert-letter-logo" disabled>Logo einfügen</button>
      </div>
      <div class="foot-actions">
        <span role="status"></span>
        <button type="button" class="letter-reset-standard">↶ Vorlage auf Standard zurücksetzen</button>
        <button type="button" class="btn letter-publish-standard" hidden>Als Admin-Standard veröffentlichen</button>
        <button type="button" class="btn settlement-highlight letter-save-personal">Vorlage speichern</button>
      </div>
      </div>
      <section class="letter-live-preview" aria-label="Live-PDF-Vorschau"><h3>Live-Vorschau · A4</h3><label>Abrechnungsergebnis <select class="letter-preview-outcome">
        ${Object.entries(letterOutcomeCases).map(([key, [label]]) => `<option value="${key}">${label}</option>`).join('')}
        </select></label><p>Mit Beispieldaten. Zeilen- und Seitenumbrüche entsprechen dem erzeugten PDF.</p><p class="letter-live-status" role="status"></p><div class="letter-live-frame" hidden><div class="letter-live-pages" role="img" aria-label="Alle Seiten der Anschreiben-PDF"></div><button type="button" class="letter-live-open" aria-label="PDF vergrößert anzeigen" title="PDF vergrößert anzeigen"><span>PDF vergrößern</span></button></div></section></div>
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
      showLogoRemove(selectedLogo);
    }
    editor.addEventListener('click', event => selectLogo(event.target.closest('img[data-letter-logo]')));
    const removeLogo = document.createElement('button');
    removeLogo.type = 'button';
    removeLogo.className = 'letter-logo-remove';
    removeLogo.innerHTML = deleteIcon;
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
      removeLogo.style.left = (box.right - host.left) / scale + 'px';
      removeLogo.style.top = (box.top - host.top) / scale + 'px';
      removeLogo.hidden = false;
    }
    editor.addEventListener('pointerover', event => {
      const image = event.target.closest('img[data-letter-logo]');
      if (image) showLogoRemove(image);
    });
    editor.addEventListener('pointerout', event => {
      if (event.target === hoveredLogo && !removeLogo.contains(event.relatedTarget)) showLogoRemove(selectedLogo);
    });
    removeLogo.addEventListener('pointerleave', event => {
      if (event.relatedTarget !== hoveredLogo) showLogoRemove(selectedLogo);
    });
    function removeTemplateLogo(image) {
      if (!editor.contains(image) || !window.confirm('Logo aus Vorlage entfernen?')) return;
      image.remove();
      selectLogo(null);
      lastRange = null;
      status.textContent = '';
      editor.focus();
    }
    removeLogo.addEventListener('click', () => removeTemplateLogo(hoveredLogo));
    new ResizeObserver(() => showLogoRemove(hoveredLogo)).observe(editor);
    const logoCommands = {justifyLeft:'left', justifyCenter:'center', justifyRight:'right'};
    insertLogo.addEventListener('pointerdown', event => {
      rememberSelection();
      event.preventDefault();
    });
    insertLogo.addEventListener('click', async () => {
      try {
        const logo = await readLogo(await readLogo('current'));
        if (!logo) throw Error('Speichere zuerst ein Logo unter Einstellungen → 5. Logo.');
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
        showLogoRemove(selectedLogo);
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
    const insertOutcome = templates.querySelector('.letter-insert-outcome');
    insertOutcome.addEventListener('pointerdown', rememberSelection);
    insertOutcome.addEventListener('change', () => {
      if (insertOutcome.value === 'outcome') {
        formatLetter('insertHTML', letterOutcomeBlock(letterOutcomeTexts()).outerHTML);
      }
      insertOutcome.selectedIndex = 0;
    });
    const outcomeDialog = document.createElement('dialog');
    outcomeDialog.className = 'letter-outcome-dialog';
    outcomeDialog.setAttribute('aria-labelledby', 'letterOutcomeTitle');
    outcomeDialog.innerHTML = `<form>
      <h3 id="letterOutcomeTitle">Wenn–dann · Abrechnungsergebnis</h3>
      ${Object.entries(letterOutcomeCases).map(([key, [label]]) => `<div class="letter-outcome-case">
        <h4>${label}</h4>
        <div class="letter-formatting letter-outcome-formatting" role="group" aria-label="Formatierung für ${label}">
          <select aria-label="Schriftart für ${label}" data-outcome-format="fontName">
            <option value="" selected disabled>Schriftart</option>
            ${Object.keys(letterFonts).map(name => `<option>${name}</option>`).join('')}
          </select>
          <select aria-label="Schriftgröße für ${label}" data-outcome-format="fontSize">
            <option value="" selected disabled>Schriftgröße</option>
            ${letterSizes.map((size, index) => `<option value="${index + 1}">${size} pt</option>`).join('')}
          </select>
          ${formatting.map(([command, label, icon]) =>
            `<button type="button" class="btn" data-outcome-format="${command}" aria-label="${label} für ${key}" title="${label}">${icon}</button>`).join('')}
          <input type="color" aria-label="Textfarbe für ${label}" title="Textfarbe" data-outcome-format="foreColor">
          <select aria-label="Datenfeld einfügen für ${label}" data-outcome-field>
            <option value="">Datenfeld einfügen</option>
            ${Object.entries(letterFieldGroups).map(([group, fields]) => `<optgroup label="${group}">
              ${fields.map(field => `<option value="${field}">${field}</option>`).join('')}
            </optgroup>`).join('')}
          </select>
        </div>
        <div class="letter-outcome-editor" data-outcome-editor="${key}" contenteditable="true" role="textbox" aria-label="${label}" aria-multiline="true"></div>
      </div>`).join('')}
      <p role="status"></p>
      <div class="foot-actions">
        <button type="button" class="btn" data-cancel>Abbrechen</button>
        <button class="btn settlement-highlight">Übernehmen</button>
      </div></form>`;
    const outcomeForm = outcomeDialog.querySelector('form');
    const outcomeStatus = outcomeForm.querySelector('[role="status"]');
    let editedOutcome;
    for (const section of outcomeForm.querySelectorAll('.letter-outcome-case')) {
      const fieldEditor = section.querySelector('[contenteditable]');
      const select = section.querySelector('[data-outcome-field]');
      let fieldRange;
      const currentSelection = () => root.getSelection?.() || document.getSelection();
      const rememberFieldRange = () => {
        const current = currentSelection();
        if (current.rangeCount && fieldEditor.contains(current.getRangeAt(0).commonAncestorContainer)) {
          fieldRange = current.getRangeAt(0).cloneRange();
        }
      };
      const applyFieldFormat = (command, value) => {
        fieldEditor.focus();
        if (fieldRange && fieldEditor.contains(fieldRange.commonAncestorContainer)) {
          const current = currentSelection();
          current.removeAllRanges();
          current.addRange(fieldRange);
        }
        document.execCommand(command, false, value);
        rememberFieldRange();
      };
      for (const event of ['input', 'pointerup', 'keyup', 'focusout']) fieldEditor.addEventListener(event, rememberFieldRange);
      fieldEditor.addEventListener('paste', event => {
        event.preventDefault();
        rememberFieldRange();
        applyFieldFormat('insertText', event.clipboardData.getData('text/plain'));
      });
      fieldEditor.addEventListener('drop', event => event.preventDefault());
      section.querySelectorAll('[data-outcome-format]').forEach(control => {
        control.addEventListener('pointerdown', event => {
          rememberFieldRange();
          if (control.matches('button')) event.preventDefault();
        });
        control.addEventListener(control.matches('button') ? 'click' : 'change', () => {
          applyFieldFormat(control.dataset.outcomeFormat, control.value);
          if (control.matches('select')) control.selectedIndex = 0;
        });
      });
      select.addEventListener('change', () => {
        if (!select.value) return;
        applyFieldFormat('insertText', '{{' + select.value + '}}');
        select.selectedIndex = 0;
      });
    }
    editor.addEventListener('click', event => {
      const block = event.target.closest('.letter-outcome');
      if (!block || !event.target.closest('button')) return;
      if (event.target.closest('.letter-block-remove')) {
        event.preventDefault();
        if (!window.confirm('Baustein wirklich entfernen?')) return;
        const range = document.createRange();
        range.setStartBefore(block);
        range.collapse(true);
        block.remove();
        editedOutcome = null;
        lastRange = range;
        status.textContent = '';
        editor.focus();
        const current = selection();
        if (current) {
          current.removeAllRanges();
          current.addRange(range);
        }
        lastRange = range.cloneRange();
        return;
      }
      editedOutcome = block;
      for (const [key, value] of Object.entries(letterOutcomeTexts(block))) {
        const fieldEditor = outcomeForm.querySelector(`[data-outcome-editor="${key}"]`);
        fieldEditor.innerHTML = letterContent(outcomeCaseHtml(value)).innerHTML;
      }
      outcomeStatus.textContent = '';
      outcomeDialog.showModal();
    });
    outcomeForm.querySelector('[data-cancel]').addEventListener('click', () => outcomeDialog.close());
    outcomeForm.addEventListener('submit', event => {
      event.preventDefault();
      const texts = Object.fromEntries([...outcomeForm.querySelectorAll('[data-outcome-editor]')]
        .map(fieldEditor => [fieldEditor.dataset.outcomeEditor, {html:letterContent(fieldEditor.innerHTML).innerHTML}]));
      const unknown = Object.values(texts).flatMap(({html}) => [...letterContent(html).textContent.matchAll(letterPlaceholder)])
        .find(([, field]) => !letterFieldNames.includes(field));
      if (unknown) {
        outcomeStatus.textContent = 'Unbekanntes Datenfeld: ' + unknown[1];
        return;
      }
      editedOutcome.dataset.letterOutcome = JSON.stringify(texts);
      outcomeDialog.close();
    });
    root.append(outcomeDialog);
    editor.addEventListener('input', () => {
      selectLogo(null);
      status.textContent = '';
    });
    editor.addEventListener('keydown', event => {
      if (!editor.contains(selectedLogo) || !['Backspace', 'Delete'].includes(event.key)) return;
      event.preventDefault();
      removeTemplateLogo(selectedLogo);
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
    const saveLetterButton=templates.querySelector('.letter-save-personal');
    const resetLetterButton=templates.querySelector('.letter-reset-standard');
    const publishLetterButton=templates.querySelector('.letter-publish-standard');
    publishLetterButton.hidden=window.NICAccess?.user?.role!=='admin';
    function confirmTemplate(title,message,action){
      if(typeof window.NICConfirm==='function')return window.NICConfirm(message,{title,action});
      return Promise.resolve(window.confirm(title+'\n\n'+message));
    }
    resetLetterButton.addEventListener('click',async()=>{
      if(!await confirmTemplate('Vorlage zurücksetzen?','Deine persönliche Vorlage wird durch die aktuelle Standardvorlage ersetzt. Deine individuellen Anpassungen gehen dabei verloren.','Zurücksetzen'))return;
      const store=privateSettlementStore,owner=store?.owner;
      resetLetterButton.disabled=saveLetterButton.disabled=true;
      try{
        if(window.NICSettings)await window.NICSettings.init();
        if(store!==privateSettlementStore||owner!==privateSettlementStore?.owner)throw Error('Benutzerkonto gewechselt.');
        selectLogo(null);lastRange=null;
        settlementStorage.setItem(richLetterKey,'');
        await confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
        editor.replaceChildren(...standardRichLetter().childNodes);
        status.textContent='Aktuelle Standardvorlage übernommen.';
      }catch(error){status.textContent='Zurücksetzen nicht bestätigt. '+error.message;}
      finally{resetLetterButton.disabled=saveLetterButton.disabled=false;}
    });
    publishLetterButton.addEventListener('click',async()=>{
      if(window.NICAccess?.user?.role!=='admin')return;
      const letter=validatedLetter();if(!letter)return;
      if(letter.querySelector('img[data-letter-logo]')){status.textContent='Bitte entferne persönliche Logos vor der Veröffentlichung der Standardvorlage.';return;}
      if(!await confirmTemplate('Standardvorlage veröffentlichen?','Der Text einschließlich Formatierungen und Bausteinen wird allen Nutzern ohne eigene Vorlage bereitgestellt. Bitte veröffentliche keine persönlichen Angaben.','Veröffentlichen'))return;
      publishLetterButton.disabled=true;
      try{
        const S=window.NICSettings;
        const latest=await S.init();
        if(window.NICAccess?.user?.role!=='admin')throw Error('Admin-Anmeldung erforderlich.');
        const saved=await S.saveGlobal({...latest,settlementLetterDefault:letter.innerHTML});
        if(saved.settlementLetterDefault!==letter.innerHTML)throw Error('Server unterstützt die Standardvorlage noch nicht.');
        status.textContent='Admin-Standardvorlage veröffentlicht.';
      }catch(error){status.textContent='Standardvorlage nicht veröffentlicht. '+error.message;}
      finally{publishLetterButton.disabled=false;}
    });
    saveLetterButton.addEventListener('click', async () => {
      const letter = validatedLetter();
      if (!letter) return;
      const store=privateSettlementStore, owner=store?.owner;
      saveLetterButton.disabled=true;
      try {
        status.textContent=store?'Vorlage wird auf dem Server gespeichert …':'Vorlage wird gespeichert …';
        settlementStorage.setItem(richLetterKey, letter.innerHTML);
        await confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
        status.textContent=store?'Vorlage im persönlichen Kundenkonto gespeichert.':'Vorlage in diesem Browser gespeichert.';
      } catch(error) {
        status.textContent='Vorlage konnte nicht bestätigt werden. '+(error?.message||'Bitte erneut speichern.');
      } finally {
        saveLetterButton.disabled=false;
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
        previewFrame.src = previewUrl + '#toolbar=0&navpanes=0&zoom=page-fit';
        letterPreview.append(previewFrame);
        letterPreview.showModal();
      } catch {
        status.textContent = 'PDF-Vorschau konnte nicht erstellt werden.';
      } finally {
        previewButton.disabled = false;
      }
    });
    const previewOutcome = templates.querySelector('.letter-preview-outcome');
    function letterPreviewValues() {
      const balance = {credit:-2500, payment:13842, balanced:0}[previewOutcome.value];
      const values = {
        Datum: currentLetterDate(),
        Anrede:'Guten Tag Max Mustermann', Mieter:'Max Mustermann',
        Abrechnungszeitraum:'01.01.2025 bis 31.12.2025', Abrechnungsjahr:'2025',
        Wohnung:'Wohnung 1',
        outcome: letterOutcome(balance),
        Betrag: germanMoney(Math.abs(balance) / 100),
        Abrechnungsergebnis: ({credit:'Ihr Guthaben beträgt ', payment:'Ihre Nachzahlung beträgt ', balanced:'Der Saldo beträgt '})[previewOutcome.value]
          + germanMoney(Math.abs(balance) / 100) + '.',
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
    const liveFrame = templates.querySelector('.letter-live-pages');
    const liveStatus = templates.querySelector('.letter-live-status');
    let liveTimer, livePdf, livePdfJs, liveResizeTimer, liveRevision = 0, liveRenderRevision = 0;
    async function renderLivePdf(pdfBlob) {
      const renderRevision = ++liveRenderRevision;
      if (!livePdfJs) {
        const path = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
        livePdfJs = import(path + 'pdf.mjs').then(module => {
          module.GlobalWorkerOptions.workerSrc = path + 'pdf.worker.mjs';
          return module;
        });
      }
      const pdfjs = await livePdfJs;
      const pdf = await pdfjs.getDocument({data:new Uint8Array(await pdfBlob.arrayBuffer()),isEvalSupported:false}).promise;
      try {
        const pages = [];
        let totalHeight = 0, maxWidth = 0;
        for (let index = 1; index <= pdf.numPages; index++) {
          const page = await pdf.getPage(index);
          const viewport = page.getViewport({scale:1});
          pages.push({page, width:viewport.width, height:viewport.height});
          totalHeight += viewport.height;
          maxWidth = Math.max(maxWidth, viewport.width);
        }
        const gap = 8;
        const scale = liveFrame.clientWidth / maxWidth;
        if (!(scale > 0) || !Number.isFinite(scale)) throw new Error('PDF-Seiten können nicht in den Vorschaurahmen eingepasst werden.');
        liveFrame.style.height = (totalHeight * scale + gap * (pages.length - 1)) + 'px';
        liveFrame.replaceChildren();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        for (const {page, width, height} of pages) {
          if (renderRevision !== liveRenderRevision) return;
          const cssWidth = width * scale, cssHeight = height * scale;
          const canvas = document.createElement('canvas');
          canvas.className = 'letter-live-page';
          canvas.width = Math.ceil(cssWidth * ratio);
          canvas.height = Math.ceil(cssHeight * ratio);
          canvas.style.width = cssWidth + 'px';
          canvas.style.height = cssHeight + 'px';
          liveFrame.append(canvas);
          await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:page.getViewport({scale:scale * ratio})}).promise;
        }
      } finally {
        await pdf.destroy();
      }
    }
    function stopLivePreview() {
      clearTimeout(liveTimer);
      clearTimeout(liveResizeTimer);
      liveRevision++;
      liveFrame.closest('.letter-live-frame').hidden = true;
      liveRenderRevision++;
      liveFrame.replaceChildren();
      liveFrame.style.height = '';
      livePdf = null;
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
          livePdf = pdf;
          liveFrame.closest('.letter-live-frame').hidden = false;
          await renderLivePdf(pdf);
          liveStatus.textContent = '';
        } catch {
          if (revision === liveRevision) {
            liveFrame.closest('.letter-live-frame').hidden = true;
            liveStatus.textContent = 'Live-Vorschau konnte nicht erstellt werden.';
          }
        }
      }, 450);
    }
    window.addEventListener('resize', () => {
      clearTimeout(liveResizeTimer);
      if (livePdf && !liveFrame.closest('.letter-live-frame').hidden) {
        liveResizeTimer = setTimeout(() => renderLivePdf(livePdf).catch(() => {
          liveStatus.textContent = 'Live-Vorschau konnte nicht angepasst werden.';
        }), 120);
      }
    });
    previewOutcome.addEventListener('change', scheduleLivePreview);
    templates.querySelector('.letter-live-open').addEventListener('click', () => previewButton.click());
    new MutationObserver(scheduleLivePreview).observe(editor, {
      subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['style','data-align','data-letter-logo','data-letter-outcome','align','color','face','size']
    });
    root.append(letterPreview);
    const exportPage = document.createElement('section');
    exportPage.className = 'page';
    exportPage.id = 'datenexport';
    exportPage.innerHTML = `<div class="card">
      <h3>6. Datenexport</h3>
      <div class="export-tiles">
        <article>
          <h4>Objekt- und Kundendaten</h4>
          <p>Gespeicherte Objekte, Einheiten, Kontakte und Mietverhältnisse exportieren.</p>
          <label class="export-pdf-option"><input type="checkbox" data-export-pdfs="master"><span>PDF-Anhänge aus dem Kundenstamm mit exportieren</span></label>
          <button type="button" class="btn settlement-highlight" data-export="master">Excel herunterladen</button>
        </article>
        <article>
          <h4>Mieterabrechnungsdaten</h4>
          <p>Gespeicherte Abrechnungen, Entwürfe, Kostenpositionen und Berechnungsdaten exportieren.</p>
          <label class="export-pdf-option"><input type="checkbox" data-export-pdfs="archive"><span>Original-Abrechnungs-PDFs mit exportieren</span></label>
          <button type="button" class="btn settlement-highlight" data-export="archive">Excel herunterladen</button>
        </article>
      </div>
      <p class="muted export-status" role="status"></p>
    </div>`;
    const mailPage=document.createElement('section');mailPage.className='page';mailPage.id='mailkonfiguration';
    mailPage.innerHTML=`<article class="card"><h3>7. E-Mail-Konfiguration</h3><div class="form-grid"><label class="field full" data-default-method-row hidden>Standardversandart<select data-default-method></select></label><div class="field full" data-central><strong>Zentraler E-Mail-Versand über <span style="white-space:nowrap;hyphens:none">ImmoCheck</span></strong><label class="settlement-check-row" data-default-cc-row hidden><span>BCC-Kopie an hinterlegte Standardmail</span><input type="checkbox" data-default-cc></label><p class="mini" data-default-cc-status role="status" hidden></p><div class="field" data-current-reply hidden><strong>Aktuelle Antwortadresse</strong><span data-current-reply-value></span></div><details class="mail-reply-settings">
        <summary>Antwortadresse ändern</summary>
        <div class="mail-verification-fields">
         <div class="mail-verification-row">
          <label class="field">Persönliche E-Mail-Adresse<input name="verificationEmail" type="email"></label>
          <button type="button" class="btn settlement-highlight" data-mail-address="request">Code senden</button>
         </div>
         <div class="mail-verification-row">
          <label class="field">Bestätigungscode<input name="verificationCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label>
          <button type="button" class="btn settlement-highlight" data-mail-address="verify">Adresse bestätigen</button>
         </div>
         <button type="button" class="btn settlement-highlight" data-mail-address="test">Test-E-Mail an mich senden</button>
         <p role="status" data-mail-verification-status></p>
        </div>
       </details></div><div class="field full" data-account><strong>Eigenes E-Mail-Konto</strong><p data-status role="status"></p><p class="mini" data-google-unavailable hidden>Google / Gmail ist für dieses Konto derzeit nicht freigegeben.</p><div class="mail-provider-actions"><label class="field"><span>Anbieter</span><select data-provider></select></label><button type="button" class="btn settlement-highlight" data-connect>E-Mail-Konto verbinden</button></div><button type="button" class="btn" data-disconnect hidden>Verbindung trennen</button></div><p class="full" data-message role="status"></p></div></article>`;
    let mailGeneration=0,renderedMailContext=null,mailConnecting=null;
    const mailContext=()=>JSON.stringify([window.NICAccess?.user?.id,window.NICAccess?.user?.email,window.NICAccess?.user?.mailReplyTo,mailSettingsAllowed('account'),settlementMailMethodHidden('central'),window.NICSettings?.current?.access?.mailLimits?.allowCopies]);
    function mailSettingsVisible(){return !settlementMailMethodHidden('central')||!settlementMailMethodHidden('account');}
    function mailSettingsAllowed(method){const rules=window.NICSettings?.current?.access?.mail||{};return !settlementMailMethodHidden(method)&&!!window.NICAccess?.user?.id&&rules.module!=='hidden'&&rules[method]!=='hidden'&&settlementAccess('share')==='all';}
    function refreshMailMenu(){
     const visible=mailSettingsVisible();
     const item=settingsNavigation.element.querySelector('[data-section-option="mailkonfiguration"]');if(item)item.parentElement.hidden=!visible;
     if(!visible&&mailPage.classList.contains('settings-active'))selectSettings('einstellungen');
    }
    async function renderMailSettings(){
      if(mailConnecting&&mailConnecting.context===mailContext())return;
     const generation=++mailGeneration,owner=window.NICAccess?.user?.id;
     renderedMailContext=mailContext();
     const account=mailPage.querySelector('[data-account]'),central=mailPage.querySelector('[data-central]'),message=mailPage.querySelector('[data-message]'),status=mailPage.querySelector('[data-status]'),provider=mailPage.querySelector('[data-provider]'),connect=mailPage.querySelector('[data-connect]'),disconnect=mailPage.querySelector('[data-disconnect]');
     const googleUnavailable=account.querySelector('[data-google-unavailable]');
     googleUnavailable.hidden=true;
     central.hidden=settlementMailMethodHidden('central');account.hidden=settlementMailMethodHidden('account');connect.disabled=true;connect.hidden=true;disconnect.hidden=true;provider.replaceChildren();provider.disabled=false;provider.closest('label').hidden=true;status.textContent='';message.textContent='';connect.onclick=null;disconnect.onclick=null;
     const ccRow=central.querySelector('[data-default-cc-row]'),cc=ccRow.querySelector('input'),ccStatus=central.querySelector('[data-default-cc-status]');
     const store=privateSettlementStore;
     mailPage.querySelector('[data-default-method-row]').hidden=true;
     central.querySelector('.mail-reply-settings').hidden=true;
     central.querySelector('[data-current-reply]').hidden=true;
     ccRow.hidden=!owner||!store||store.owner!==owner||!mailSettingsAllowed('central')||window.NICSettings?.current?.access?.mailLimits?.allowCopies===false;
     ccStatus.hidden=true;ccStatus.textContent='';cc.checked=!ccRow.hidden&&defaultCcEnabled(store);cc.disabled=false;cc.onchange=null;
     if(!ccRow.hidden)cc.onchange=async()=>{
      cc.disabled=true;
      try{
       if(privateSettlementStore!==store||window.NICAccess?.user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
       store.setItem(defaultCcKey,String(cc.checked));
       await confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);
      }catch(error){if(generation===mailGeneration){ccStatus.hidden=false;ccStatus.textContent=settlementErrorMessage(error);}}
      finally{if(generation===mailGeneration)cc.disabled=false;}
     };
     if(!owner){message.textContent='Bitte melde dich an, um den E-Mail-Versand einzurichten.';return;}
     try{
      const mail=window.NICAccess.settlementMail;
      const session=await mail.status();
      const current=()=>generation===mailGeneration&&window.NICAccess?.user?.id===owner;
      if(!current())return;if(session.user?.id!==owner||!session.csrf)throw Error('Anmeldung nicht bestätigt.');
      const providers=settlementOAuthProviders(session);
      for(const [key,label] of Object.entries(providers))provider.add(new Option(label,key));
      const linked=settlementOAuthConnection(session,providers);
      const methodSelect=mailPage.querySelector('[data-default-method]');
      const methodRow=methodSelect.closest('label');
      methodRow.hidden=!store||store.owner!==owner;
      methodSelect.replaceChildren(new Option('Zentraler E-Mail-Versand','central'));
      methodSelect.options[0].disabled=!mailSettingsAllowed('central');
      if(mailSettingsAllowed('account')||defaultMailMethod(store)==='account'){
       const opt=new Option('Eigenes E-Mail-Konto','account');
       opt.disabled=!mailSettingsAllowed('account')||!linked?.deliveryReady;
       methodSelect.add(opt);
      }
      methodSelect.value=defaultMailMethod(store);
      methodSelect.onchange=async()=>{
       if(!current()||privateSettlementStore!==store||!store)return;
       const previous=defaultMailMethod(store);
       const value=methodSelect.value;
       if(!mailSettingsAllowed(value)||value==='account'&&!linked?.deliveryReady){methodSelect.value=previous;return;}
       methodSelect.disabled=true;
       try{store.setItem(defaultMailMethodKey,value);await confirmSettlementStorage(store,owner,()=>privateSettlementStore,()=>window.NICAccess?.user?.id);}
       catch(error){store.setItem(defaultMailMethodKey,previous);methodSelect.value=previous;message.textContent=settlementErrorMessage(error);}
       finally{methodSelect.disabled=false;}
      };
      const replyDetails=central.querySelector('.mail-reply-settings');
      const replyInfo=central.querySelector('[data-current-reply]');
      const replyValue=replyInfo.querySelector('[data-current-reply-value]');
      const email=replyDetails.querySelector('[name=verificationEmail]');
      const code=replyDetails.querySelector('[name=verificationCode]');
      const replyStatus=replyDetails.querySelector('[data-mail-verification-status]');
      const addressButtons=[...replyDetails.querySelectorAll('[data-mail-address]')];
      replyDetails.hidden=replyInfo.hidden=!mailSettingsAllowed('central');
      replyValue.textContent=session.user.mailReplyTo||session.user.email||'';
      email.value=replyValue.textContent;code.value='';replyStatus.textContent='';
      for(const button of addressButtons){
       button.disabled=false;
       button.onclick=async()=>{
        if(!current()||!mailSettingsAllowed('central'))return;
        const action=button.dataset.mailAddress;
        if(action!=='test'&&(!email.value||!email.reportValidity())){replyStatus.textContent='Bitte eine gültige E-Mail-Adresse eingeben.';return;}
        addressButtons.forEach(control=>control.disabled=true);
        try{
         const fresh=await mail.status();
         if(!current()||fresh.user?.id!==owner||!fresh.csrf||!mailSettingsAllowed('central'))throw Error('Anmeldung oder Berechtigung geändert.');
         const fields=action==='test'?{action,expectedReplyTo:replyValue.textContent}:{action,email:email.value,code:code.value};
         const response=await mail.request('settlement-mail-address',fields,fresh);
         if(response.ok!==true)throw Error(response.error||'Die Antwortadresse konnte nicht bestätigt werden.');
         if(!current())return;
         if(action==='test'){
          if(response.smtpAccepted!==true)throw Error('Der Mailserver hat den Testversand nicht bestätigt.');
          replyStatus.textContent='Der Mailserver hat die Test-E-Mail angenommen.';
         }else{
          if(response.replyTo)replyValue.textContent=response.replyTo;
          replyStatus.textContent=response.replyTo?'Antwortadresse bestätigt.':response.alreadyVerified?'Die Registrierungsadresse ist bereits bestätigt. Wähle „Adresse bestätigen“, um sie zu übernehmen.':'Ein Bestätigungscode wurde an die eingegebene Adresse gesendet.';
         }
        }catch(error){if(current())replyStatus.textContent=settlementErrorMessage(error);}
        finally{if(current())addressButtons.forEach(control=>control.disabled=false);}
       };
      }
      if(!mailSettingsAllowed('account')){account.hidden=true;return;}
      googleUnavailable.hidden=!!linked||Object.hasOwn(providers,'google');
      status.textContent=settlementMailConnectionStatus(linked,provider.options.length);
      provider.closest('label').hidden=!!linked||!provider.options.length;connect.hidden=!!linked||!provider.options.length;connect.disabled=!provider.options.length;disconnect.hidden=!linked;
      const request=async fields=>{
       if(!current()||!mailSettingsAllowed('account'))throw Error('Berechtigung oder Benutzerkonto geändert.');
       const data=await mail.request('settlement-mail-oauth',fields,session);
       if(data.ok!==true)throw Error(data.error||'Die Kontoverbindung konnte nicht geändert werden.');
       return data;
      };
      connect.onclick=async()=>{
       if(mailConnecting?.context===mailContext())return;
       const operation={context:mailContext()};
       mailConnecting=operation;connect.disabled=true;provider.disabled=true;status.textContent='Verbindung wird geöffnet …';
       try{
        const data=await request({provider:provider.value});
        if(current())location.assign(data.authorizationUrl);
       }catch(error){if(current()){status.textContent=error.message;connect.disabled=false;}}
       finally{
        if(mailConnecting===operation)mailConnecting=null;
        if(current())provider.disabled=false;
        else if(settings.open&&mailPage.classList.contains('settings-active')&&!mailConnecting&&renderedMailContext!==mailContext())void renderMailSettings();
       }
      };
      disconnect.onclick=async()=>{if(!window.confirm('E-Mail-Kontoverbindung wirklich trennen?'))return;disconnect.disabled=true;try{await request({action:'disconnect'});if(current())await renderMailSettings();}catch(error){status.textContent=error.message;}finally{disconnect.disabled=false;}};
     }catch(error){if(generation===mailGeneration)message.textContent=error.message;}
    }
    settingsPages.push(heatingPage, templates, logoPage, exportPage, mailPage);
    const settingsBody=document.createElement('div');settingsBody.className='settings-body';
    for(const page of settingsPages)settingsBody.append(page);
    settings.append(settingsBody);
    root.append(settings);
    function selectSettings(id) {
      if(id==='heizen-warmwasser')loadHeatingCatalog();
      if(id==='mailkonfiguration'&&!mailSettingsVisible())id='einstellungen';
      if(id==='mailkonfiguration')void renderMailSettings();else {if(!mailConnecting)++mailGeneration;}
      for (const page of settingsPages) page.classList.toggle('settings-active', page.id === id);
      settingsNavigation.setActive(id);
      settingsBody.scrollTop = 0;
      if (id === 'vorlagen') scheduleLivePreview();
      else stopLivePreview();
    }
    settings.querySelector('.settings-close').addEventListener('click',()=>settings.close());
    settings.addEventListener('close',()=>{if(!mailConnecting)++mailGeneration;});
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
    const updateMailSettings=()=>{
     refreshMailMenu();
     if(settings.open&&mailPage.classList.contains('settings-active')&&renderedMailContext!==mailContext())void renderMailSettings();
    };
    window.addEventListener('nic-settings-updated',updateMailSettings);
    window.addEventListener('nic-auth-changed',updateMailSettings);
    gear.addEventListener('click',()=>{selectSettings('einstellungen');settings.showModal();refreshMailMenu();sizeSettings();settingsBody.scrollTop=0;});
    window.addEventListener('resize',sizeSettings);
    const portrait = window.matchMedia('(max-width:700px) and (orientation:portrait)');
    const stepFooterActions = Array.from(
      root.querySelectorAll('#abrechnung .wizard-panel:not([data-panel="1"]) .step-heading :is([data-next], #showPreview)'),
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
      .object-header-actions .btn{white-space:nowrap;min-height:46px}
      @container (max-width:520px){
        .object-header-actions{flex-wrap:wrap}
      }
      .settlement-exit{padding:10px 20px 0;display:flex;align-items:center;justify-content:space-between}
      .settings-gear{padding:6px;color:var(--nic-green)}
      :is(.settings-dialog,.letter-preview-dialog){width:min(1100px,94vw);max-height:90dvh;box-sizing:border-box;border:1px solid var(--nic-border);border-radius:16px;background:#fff;color:inherit;padding:20px;overflow:hidden}
      .letter-preview-dialog{width:min(1600px,98vw);max-width:98vw;max-height:96dvh;padding:14px}
      :is(.settings-dialog,.letter-preview-dialog)[open]{display:flex;flex-direction:column}
      .settings-body{flex:1 1 auto;min-height:0;overflow:auto;scrollbar-gutter:stable}
      #mailkonfiguration [data-default-cc-row]:not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr) max-content;column-gap:20px!important;align-items:center;justify-items:stretch;width:100%;box-sizing:border-box;margin-block:12px 0}
      #mailkonfiguration [data-default-cc-row] > span{display:block;min-width:0;margin:0;white-space:normal;overflow-wrap:anywhere;hyphens:auto}
      #mailkonfiguration [data-default-cc-row] > input[type=checkbox]{justify-self:end;flex:none;margin:0!important;border-radius:3px}
      #mailkonfiguration [data-current-reply]:not([hidden]){display:grid!important;grid-template-columns:minmax(0,1fr);gap:8px!important;min-width:0;margin-block:16px 0}
      #mailkonfiguration [data-current-reply] > strong{display:block;font-weight:700}
      #mailkonfiguration [data-current-reply-value]{display:block;min-width:0;margin:0;overflow-wrap:anywhere;hyphens:none;font-weight:400}
      #mailkonfiguration [data-default-method]{background-color:#edf2fc}
      #mailkonfiguration .mail-reply-settings{margin-top:16px;min-width:0}
      #mailkonfiguration .mail-reply-settings > summary{cursor:pointer;box-sizing:border-box;padding:12px;border:1px solid var(--nic-border);border-radius:10px;font-weight:400;line-height:1.4}
      #mailkonfiguration .mail-reply-settings[hidden],#mailkonfiguration [data-current-reply][hidden]{display:none!important}
      #mailkonfiguration .mail-verification-fields{display:grid;gap:12px;padding:12px 0}
      #mailkonfiguration .mail-verification-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:end}
      #mailkonfiguration .mail-verification-row .btn{min-height:var(--nic-field-height,46px);white-space:normal}
      #mailkonfiguration [data-mail-verification-status]{overflow-wrap:anywhere;margin:0}
      #mailkonfiguration [data-mail-verification-status]:empty{display:none}
      .settlement-mail-page [data-reply-value]{overflow-wrap:anywhere;font-weight:400}
      @media(max-width:700px) and (orientation:portrait){#mailkonfiguration .mail-verification-row{grid-template-columns:minmax(0,1fr)}#mailkonfiguration .mail-verification-fields .btn{width:100%}}

      #mailkonfiguration [data-default-cc-row][hidden]{display:none}
      #mailkonfiguration .mail-provider-actions{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:12px;min-width:0}
      #mailkonfiguration .mail-provider-actions > .field{min-width:0;margin:0}
      #mailkonfiguration .mail-provider-actions select{width:100%;min-width:0;max-width:100%}
      #mailkonfiguration .mail-provider-actions > .btn{min-height:46px;max-width:100%;margin:0;white-space:normal}
      #mailkonfiguration .mail-provider-actions > [hidden]{display:none!important}
      #mailkonfiguration .mail-provider-actions:has(> .field[hidden]){grid-template-columns:minmax(0,1fr)}
      @media(max-width:700px) and (orientation:portrait){
        #mailkonfiguration .mail-provider-actions{grid-template-columns:minmax(0,1fr)}
        #mailkonfiguration .mail-provider-actions > .btn{width:100%;min-height:var(--nic-field-height,46px)}
      }
      .settings-dialog.settings-measuring .settings-body{flex:0 0 auto;overflow:visible}
      :is(.settings-dialog,.letter-preview-dialog)::backdrop{background:rgba(15,23,42,.35)}
      .settings-dialog .entry-heading h2{margin:0}
      .settings-close{font-size:1.5em}
      .settings-close:is(:focus,:focus-visible,:active){outline:none;box-shadow:none;border-color:transparent}
      .settings-close:focus-visible{color:var(--nic-green)}
      .letter-editor-pane > .foot-actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
      .letter-editor-pane > .foot-actions > [role="status"]{flex:1 0 100%}
      .letter-editor-pane > .foot-actions > [role="status"]:empty{display:none}
      .letter-reset-standard{border:0!important;background:transparent!important;box-shadow:none!important;color:var(--nic-green);font:inherit;text-align:left;min-height:44px;padding:0;cursor:pointer;margin-inline-end:auto}
      .letter-reset-standard:focus-visible{text-decoration:underline}
      .letter-publish-standard[hidden]{display:none!important}
      @media(max-width:700px) and (orientation:portrait){.letter-editor-pane > .foot-actions{flex-direction:column;align-items:stretch}.letter-reset-standard{order:3;margin:0;text-align:center}.letter-save-personal{width:100%}}
      .letter-template-heading{margin-bottom:12px}
      .letter-template-heading :is(h3,h4){margin:0}
      .letter-preview-button{margin-inline-start:auto;display:grid;place-items:center;min-width:44px;min-height:44px}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,.archive-preview-heading > button,#closePreview):is(:focus,:active){outline:none!important;box-shadow:none!important}
      :is(.letter-preview-button,.letter-preview-dialog .entry-heading > button,.archive-preview-heading > button,#closePreview):focus-visible{outline:none!important;text-decoration:underline;text-underline-offset:4px;color:var(--nic-green)}
      .letter-preview-dialog .entry-heading > button{margin-inline-start:auto;border:0!important;background:transparent!important;box-shadow:none!important;outline:0!important;font-weight:700}
      .letter-preview-dialog .entry-heading > button:is(:focus,:focus-visible,:active){outline:0!important;box-shadow:none!important;border:0!important;color:var(--nic-green)}
      .letter-preview-button svg,.letter-formatting svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.6}
      .letter-template-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19em),1fr));gap:8px}
      .letter-template-fields :is(select,button){width:100%;height:44px;min-width:0;font:inherit}
      .letter-formatting{display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin-block:6px}
      .letter-formatting :is(button,select,input){width:auto;height:44px;min-height:44px;font:inherit}
      .letter-formatting .letter-insert-outcome{flex:1 1 0;min-width:0;max-width:100%;box-sizing:border-box}
      .letter-formatting button{display:grid;place-items:center;min-width:34px;padding:4px}
      .letter-formatting input[type="color"]{width:44px;padding:4px;cursor:pointer}
      #settlementLetterTemplate{width:100%;box-sizing:border-box;min-height:14em;padding:12px;border:1px solid var(--nic-border);border-radius:10px;font:inherit;hyphens:auto;overflow-wrap:anywhere}
      .letter-outcome{position:relative;display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 52px 8px 12px;box-sizing:border-box;max-width:100%;border-radius:8px;background:#e5f2fb}
      .letter-outcome .letter-block-remove{position:absolute;top:0;right:0;display:grid;place-items:center;width:44px;height:44px;padding:0}
      .letter-outcome-dialog{width:min(1100px,98vw);max-width:98vw;max-height:96dvh;overflow:auto;padding:16px}
      .letter-outcome-case{display:grid;gap:6px;margin-block:16px;padding:12px 0;border-bottom:1px solid var(--nic-border);min-width:0}
      .letter-outcome-case h4{margin:0;font-size:1em}
      .letter-outcome-formatting{margin:0}
      .letter-outcome-formatting select{max-width:100%;min-width:0}
      .letter-outcome-formatting > select[data-outcome-field]{flex:1 1 200px;min-width:0;max-width:100%;box-sizing:border-box}
      .letter-outcome-editor{width:100%;min-width:0;min-height:8em;padding:12px;border:1px solid var(--nic-border);border-radius:10px;background:#fff;overflow-wrap:anywhere;white-space:pre-wrap}
      .letter-outcome-editor:focus{outline:2px solid var(--nic-green);outline-offset:1px}
      .letter-outcome-dialog select,.letter-insert-outcome,.letter-preview-outcome{max-width:100%}
      .letter-preview-dialog{height:96dvh}
      .letter-preview-dialog iframe{border:0;width:100%;flex:1;min-height:0;margin-top:12px}
      .letter-template-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
      .letter-editor-pane,.letter-live-preview{min-width:0}
      .letter-live-preview{width:100%;padding:12px;border:1px solid var(--nic-border);border-radius:10px;background:#e5f2fb}
      .letter-live-frame{position:relative;width:100%;height:auto;min-height:0;overflow:hidden;background:#f5f5f5}
      .letter-live-pages{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;width:100%;height:100%;overflow:hidden}
      .letter-live-page{display:block;flex:0 1 auto;max-width:100%;max-height:100%;object-fit:contain;background:#fff}
      .letter-live-frame[hidden],.letter-live-status:empty{display:none}
      .letter-live-open{position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:flex-end;padding:8px;border:0;background:transparent;cursor:zoom-in}
      .letter-live-open span{padding:6px 10px;border-radius:8px;background:#fff;color:var(--nic-green);font-weight:700;box-shadow:0 2px 8px rgba(15,23,42,.14)}
      .letter-live-open:focus-visible{outline:2px solid var(--nic-green);outline-offset:-3px}
      .letter-live-preview > label{display:flex;align-items:center;flex-wrap:wrap;gap:12px}
      @media(max-width:700px) and (orientation:portrait){
        .letter-live-preview > label{display:flex;flex-direction:column;align-items:stretch}
        .letter-live-preview > label > .letter-preview-outcome{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
      }
      .letter-live-preview p{margin:6px 0}
      @media(max-width:700px){
        .letter-template-layout{gap:12px}
        .letter-template-heading{gap:8px}
        .letter-editor-pane .card{padding:12px}
        .letter-formatting{gap:5px}
        .letter-formatting :is(button,select,input){max-width:100%;min-height:42px;height:42px}
        .letter-formatting select{flex:1 1 130px}
        .letter-outcome-dialog{padding:12px}
        .letter-outcome-case{padding:8px 0}
        .letter-live-preview{padding:8px}
        .letter-live-frame{height:auto;min-height:0}
      }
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
      .letter-logo-remove{position:absolute;z-index:2;display:grid;place-items:center;width:44px;height:44px;padding:0;translate:-100% 0;border:1px solid var(--nic-border);border-radius:5px;background:white;color:#b42318;font-size:22px;line-height:1;cursor:pointer}
      .letter-logo-remove[hidden]{display:none}
      .export-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:12px}
      .export-tiles article{display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;border:1px solid var(--nic-border);border-radius:var(--nic-radius,14px);background:var(--nic-settlement-surface)}
      .export-tiles :is(h4,p){margin:0}
      .export-tiles article p{flex:1}
      .export-pdf-option{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:start;gap:8px;width:100%;padding-block:6px;cursor:pointer}
      .export-pdf-option input{margin:3px 0 0}
      .export-tiles .btn{width:100%;white-space:normal;text-align:center;min-height:44px;box-sizing:border-box}
      .export-status:empty{display:none}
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
      .billing-group[open] > summary::after{content:'−'}
      .billing-group > :not(summary){margin-bottom:12px}
      .billing-group .field{min-width:0}
      .table-import-panel{margin-top:16px;min-width:0}
      .table-import-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:14px 0}
      .table-import-filters .field{min-width:0}
      .table-import-rows{display:grid;gap:5px;margin:12px 0}
      .import-row-select{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:400;overflow-wrap:anywhere}
      .import-row-select input{margin-inline-start:auto;flex:none}
      .table-import-map{width:100%;table-layout:fixed}
      .table-import-map td,.table-import-map th{overflow-wrap:anywhere;vertical-align:top}
      .table-import-map select{width:100%;min-width:0}
      .import-mapped{color:var(--nic-green)}
      .table-import-panel .foot-actions{flex-wrap:wrap;gap:8px}
      @container(max-width:520px){.table-import-map,.table-import-map tbody,.table-import-map tr,.table-import-map td{display:block;width:100%}.table-import-map thead{display:none}.table-import-map tr{padding:8px 0;border-bottom:1px solid var(--nic-border)}}

      .archive-link{display:block;text-align:left;line-height:1.5;white-space:normal;overflow-wrap:anywhere;hyphens:none;flex:1 1 0;min-width:0;max-width:100%}
      .archive-sent{color:var(--nic-green)}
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
      .settlement-archive-row{display:flex;align-items:center;flex-wrap:wrap;min-width:0;max-width:100%;gap:12px;padding-block:12px}
      .settlement-archive-row .archive-link{white-space:normal;overflow-wrap:anywhere;min-width:0;max-width:100%}
      #tenantSettlementHistory,#contactDocumentList{min-width:0;max-width:100%}
      #contactDocumentList .contact-edit{min-width:0;white-space:normal;overflow-wrap:anywhere}
      .settlement-archive.settlement-direct-preview{--settlement-pdf-preview-width:210mm;width:min(100cqi,calc(100vw - 24px));max-height:calc(100dvh - 24px);margin:auto;overflow:hidden}
      .settlement-direct-preview[open]{display:flex;flex-direction:column}
      .settlement-preview-scroll{min-width:0;min-height:0;overflow:auto;scrollbar-width:thin}
      @media (forced-colors:none){
        .settlement-preview-scroll{scrollbar-color:#87918d transparent}
        @supports selector(::-webkit-scrollbar){
          .settlement-preview-scroll{scrollbar-width:auto;scrollbar-color:auto}
          .settlement-preview-scroll::-webkit-scrollbar{width:10px;height:10px}
          .settlement-preview-scroll::-webkit-scrollbar-button{display:none}
          .settlement-preview-scroll::-webkit-scrollbar-track{background:transparent}
          .settlement-preview-scroll::-webkit-scrollbar-thumb{background:#87918d;border:2px solid transparent;background-clip:padding-box;border-radius:999px}
        }
      }
      .settlement-preview-send{display:block;width:100%;max-width:var(--settlement-pdf-preview-width);margin:0 auto 12px}
      .assistant-tenant-selection{box-sizing:border-box;display:block;width:100%;min-height:44px;margin:12px 0 16px;padding:8px 12px;background:#f4f5f5;border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);font:inherit;color:inherit}
      .settlement-tenant-preview-navigation{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:center;gap:6px;max-width:var(--settlement-pdf-preview-width);margin:0 auto 12px;text-align:center;overflow-wrap:anywhere}
      .settlement-tenant-preview-navigation small{display:block}
      .settlement-tenant-preview-navigation button{min-width:0;white-space:normal}
      .archive-preview-heading{justify-content:flex-end}
      .settlement-direct-preview .archive-preview-heading{width:100%;max-width:var(--settlement-pdf-preview-width);margin-inline:auto}
      .archive-preview-heading .contact-edit{white-space:nowrap;hyphens:none;flex:none;width:auto}
      @media(max-width:700px) and (orientation:portrait){.settlement-archive-row .archive-link{flex-basis:100%}.archive-actions{flex:1 1 100%;max-width:100%;flex-wrap:wrap}}
      .settlement-archive-row .archive-delete{display:inline-flex!important;visibility:visible!important;align-items:center;justify-content:center;flex:0 0 32px;margin-inline-start:auto;color:var(--nic-red);background:transparent;border:0}
      .archive-actions{display:flex;flex:0 0 auto;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:6px;margin-inline-start:auto}
      .archive-actions .archive-icon-button{display:grid;place-items:center;min-width:36px;min-height:36px}
      .archive-actions .archive-icon-button:disabled{visibility:visible;opacity:.55}
      .archive-icon-button svg{display:block;width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
      .settlement-archive .a4-page{display:block;width:auto;min-height:0;margin-block:12px;box-shadow:none}
      .settlement-archive .settlement-letter{white-space:pre-line}
      .settlement-attachment-note:not(:empty){box-sizing:border-box;width:min(100%,210mm);margin:16px auto 0;padding-inline:min(calc(100% / 21),10mm);text-align:left}
      @media screen and (max-width:850px){.preview-overlay > .settlement-attachment-note:not(:empty){padding-inline:18px}}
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
      .settlement-check-row{display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:400}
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
      .billing-object-row-4{grid-template-columns:repeat(4,minmax(0,1fr))}
      @container(max-width:850px){.billing-object-row-4{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:700px) and (orientation:portrait){.billing-object-row-4{grid-template-columns:minmax(0,1fr)}}
      .billing-object-row .field{min-width:0}
      .billing-object-row input,.billing-object-row select{width:100%;min-width:0;max-width:100%;box-sizing:border-box}
      .billing-object-row:has(#wizardFrom){gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}
      .billing-object-row input[type=date]{display:block;-webkit-appearance:none;appearance:none;min-inline-size:0;max-inline-size:100%}
      .billing-object-row input[type=date]::-webkit-date-and-time-value{text-align:left;min-width:0}
      #abrechnung .billing-group > .form-grid{grid-template-columns:repeat(2,minmax(0,1fr));min-width:0;gap:12px}
      #abrechnung .billing-group > .form-grid > .field{min-width:0;max-width:100%}
      #abrechnung .billing-group .field input[type=date]{display:block;box-sizing:border-box;width:100%;min-width:0;max-width:100%;min-inline-size:0;max-inline-size:100%;-webkit-appearance:none;appearance:none}
      #abrechnung .billing-group .field input[type=date]::-webkit-date-and-time-value{text-align:left;min-width:0;min-height:1.5em}
      @media(max-width:700px) and (orientation:portrait){#abrechnung .billing-group > .form-grid{grid-template-columns:minmax(0,1fr)}}
      @container(max-width:520px){.billing-object-row:has(#wizardFrom){grid-template-columns:minmax(0,1fr)}}
      @media(max-width:700px) and (orientation:portrait){.billing-object-row:has(#wizardFrom){grid-template-columns:minmax(0,1fr)}}
      .contact-document-actions{display:flex;flex-wrap:wrap;gap:12px;margin-block:12px;min-width:0}
      .contact-document-actions .btn{max-width:100%;min-width:0;white-space:normal}
      @media(max-width:700px) and (orientation:portrait){.contact-document-actions .btn{width:100%}}
      #contactInternalNote{width:100%;max-width:100%;min-width:0;box-sizing:border-box;resize:vertical;font:inherit}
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
      @media(min-width:701px){#abrechnung .wizard-panel[data-panel="2"] .position-table-wrap{overflow-x:auto;max-height:none;min-width:0;max-width:100%}}
      .position-scroll-hint{margin-block:0 6px}
      .position-table-scrollable{scroll-padding-inline-end:44px}
      #abrechnung [data-panel="2"] .position-table-scrollable #unitReviewTable .position-action-cell{
        position:sticky;inset-inline-end:0;z-index:3;background:var(--nic-settlement-surface);background-clip:padding-box
      }
      #abrechnung [data-panel="2"] #unitReviewTable thead .position-action-cell,#abrechnung [data-panel="2"] .position-table-scrollable #unitReviewTable thead .position-action-cell{position:static;inset-inline-end:auto;background:#fff;z-index:auto;box-shadow:none}
      @media screen and (min-width:1025px) and (hover:hover) and (pointer:fine){
        /* Desktop: never let the action track cover the amount field. */
        #abrechnung [data-panel="2"] .position-table-scrollable #unitReviewTable .position-action-cell{position:static;inset-inline-end:auto;z-index:auto;background:transparent}
        #abrechnung [data-panel="2"] .position-table-scrollable #unitReviewTable thead .position-action-cell{background:#fff}
      }
      .position-scroll-hint,#mailkonfiguration :is([data-central],[data-account]) > strong{
        max-inline-size:none;hyphens:auto;overflow-wrap:break-word;
      }
      #mailkonfiguration [data-default-cc-row] input{flex-shrink:0}
      .position-table{min-width:0;table-layout:fixed;--position-euro-width:1.35em}
      .position-table th{white-space:nowrap;font-size:var(--nic-subtext-font-size,14px)}
      .position-table .group-row td{padding:0;background:#fff;border:0;box-shadow:inset 0 0 0 1px var(--nic-border);border-radius:12px;overflow:hidden}
      #abrechnung .wizard-steps{--step-circle:44px;position:relative;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-block:8px 16px;isolation:isolate}
      #abrechnung .wizard-steps::before{content:'';position:absolute;inset-inline:10%;top:calc(var(--step-circle) / 2 - 1px);height:2px;background:var(--nic-border);z-index:-1}
      #abrechnung .wizard-steps .wizard-step{position:relative;display:grid;grid-template-rows:var(--step-circle) minmax(44px,auto);justify-items:center;align-content:stretch;gap:8px;min-width:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;text-align:center;white-space:normal;color:var(--nic-ink)}
      #abrechnung .wizard-steps .wizard-step:is(.active,.completed,:hover,:focus-visible){background:transparent;border:0;box-shadow:none;filter:none}
      #abrechnung .wizard-step-number{display:grid;place-items:center;box-sizing:border-box;width:var(--step-circle);height:var(--step-circle);border:3px solid #fff;border-radius:50%;background:#edf0ef;color:var(--nic-muted);font-style:normal;font-weight:700;font-size:var(--nic-body-font-size,16px);line-height:1}
      #abrechnung .wizard-step-number .wizard-step-digit{display:block;color:inherit;font:inherit;margin:0}
      #abrechnung .wizard-step-number :is(.wizard-step-digit,.wizard-completion-mark)[hidden]{display:none}
      #abrechnung .wizard-completion-mark{display:grid;place-items:center;width:24px;height:24px;color:inherit;font-style:normal}
      #abrechnung .wizard-completion-mark svg{display:block;width:24px;height:24px}
      #abrechnung .wizard-step.completed .wizard-step-number{background:var(--nic-green);color:#fff}
      #abrechnung .wizard-step.active:not(.completed) .wizard-step-number{background:var(--nic-yellow,#f5cf48);color:var(--nic-ink)}
      #abrechnung .wizard-step-title{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:100%;min-width:0;min-height:44px;border:1px solid var(--nic-border);border-radius:999px;padding:5px 6px;background:#fff;font-size:var(--nic-subtext-font-size,14px);line-height:1.2;font-weight:500;hyphens:auto;overflow-wrap:break-word}
      #abrechnung .wizard-step.completed .wizard-step-title{background:#e7f4eb;border-color:#a9cfb4;color:var(--nic-green)}
      #abrechnung .wizard-step.active .wizard-step-title{background:var(--nic-settlement-surface);border-color:#a9c5e5;color:var(--nic-ink);font-weight:700}
      #abrechnung .wizard-step:focus-visible{outline:2px solid var(--nic-green);outline-offset:3px}
      @media (max-width:700px) and (orientation:portrait), (max-width:560px){
        #abrechnung .wizard-steps{grid-template-columns:minmax(0,1fr);gap:8px}
        #abrechnung .wizard-steps::before{inset-inline-start:calc(var(--step-circle) / 2 - 1px);inset-inline-end:auto;top:calc(var(--step-circle) / 2);bottom:calc(var(--step-circle) / 2);width:2px;height:auto}
        #abrechnung .wizard-steps .wizard-step{grid-template-columns:var(--step-circle) minmax(0,1fr);grid-template-rows:auto;align-items:center;gap:12px;width:100%}
      }
      #abrechnung .billing-master-group > summary span{min-width:0;hyphens:auto;overflow-wrap:anywhere}
      #abrechnung .billing-master-group > summary small{display:block;font-weight:400}
      #abrechnung .billing-master-group > summary small:empty{display:none}
      #abrechnung .billing-master-group{container-type:inline-size}
      #abrechnung .billing-master-group .billing-master-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      #abrechnung .billing-master-grid > .full{grid-column:1/-1}
      #abrechnung .billing-master-group .field input{text-align:start}
      #abrechnung .billing-master-group .field :is(.input-with-unit > input,input[type=number],.billing-master-date){text-align:end}
      #abrechnung .billing-master-group [hidden]{display:none!important}
      #abrechnung .billing-master-group .field label{hyphens:auto;overflow-wrap:break-word}
      #abrechnung .billing-master-bank{border:0;padding:0;background:transparent}
      #abrechnung .billing-master-save{width:100%;white-space:nowrap;justify-content:center}
      #abrechnung [data-panel="1"] [data-next]{white-space:nowrap;max-width:100%}
      #abrechnung [data-panel="1"] > .step-heading-actions{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px}
      #abrechnung .billing-master-picker .btn{width:100%;background:var(--nic-settlement-surface);justify-content:space-between}
      #abrechnung .billing-master-picker :is(.billing-master-trigger,.billing-master-menu .btn){background:#fff}
      #abrechnung .billing-master-picker .billing-master-trigger{display:flex;text-align:left;gap:8px;white-space:normal;overflow-wrap:anywhere}
      #abrechnung .billing-master-trigger::after{content:'⌄';margin-inline-start:auto}
      #abrechnung .billing-master-trigger[aria-expanded="true"]::after{content:'⌃'}
      #abrechnung .billing-master-menu{background:#fff;border:1px solid var(--nic-border);border-radius:12px;padding:8px;margin-top:4px}
      #abrechnung .billing-master-menu > .billing-master-manager-action:not([hidden]){display:flex;justify-content:center;box-sizing:border-box;min-height:var(--nic-field-height,46px);margin:12px 0 0!important;white-space:normal;hyphens:auto;text-align:center}
      #abrechnung .billing-master-menu > .billing-master-manager-action[hidden]{display:none!important}
      #abrechnung .billing-master-search{
        display:block;box-sizing:border-box;inline-size:100%;min-inline-size:0;
        min-block-size:var(--nic-field-height);padding:10px 40px 10px 12px;
        border:1px solid var(--nic-border);border-radius:10px;
        background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23596674' stroke-width='1.7' stroke-linecap='round'%3E%3Ccircle cx='10.5' cy='10.5' r='5.5'/%3E%3Cpath d='m15 15 4 4'/%3E%3C/svg%3E") right 12px center / 20px no-repeat;
        appearance:none;-webkit-appearance:none;font:inherit;color:var(--nic-ink);text-align:start;
      }
      #abrechnung .billing-master-search:focus{border-color:var(--nic-green);outline:2px solid var(--nic-green);outline-offset:1px}
      #abrechnung .billing-master-results{max-block-size:15rem;overflow:auto}
      #abrechnung .billing-master-choice{display:block;width:100%;text-align:start;padding:8px 12px;overflow-wrap:anywhere}
      #abrechnung .billing-master-choice small{display:block}
      #abrechnung .billing-master-link{display:flex;justify-content:space-between;gap:12px;margin:0 0 12px}
      #abrechnung .billing-master-link:not([data-value]),#abrechnung .billing-master-link[data-value=""]{display:none}
      #abrechnung .billing-master-link::before{content:attr(data-label)}
      #abrechnung .billing-master-link::after{content:attr(data-value);text-align:right}
      @container (max-width:510px){#abrechnung .billing-master-group .billing-master-grid{grid-template-columns:minmax(0,1fr)}}
      #abrechnung [data-panel="1"] > .billing-group{background:#fff}
      #abrechnung [data-panel="1"] > .billing-group[open]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="2"] .position-section-toggle[aria-expanded="true"]{background:var(--nic-settlement-surface)}
      #abrechnung [data-panel="1"] > .billing-group:not([open]) > summary,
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
      #unitReviewTable .position-move-handle{flex:0 0 24px;width:24px;height:var(--nic-review-field-height);padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--nic-muted);font:inherit;line-height:1;cursor:grab;touch-action:none;user-select:none;z-index:2}
      #unitReviewTable .position-move-handle:is(:hover,:active){background:transparent;box-shadow:none;transform:none;filter:none;color:var(--nic-ink)}
      #unitReviewTable .position-move-handle:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
      #unitReviewTable .position-moving{opacity:.55}
      #unitReviewTable .position-drop-before td{box-shadow:inset 0 3px #3279c8}
      #unitReviewTable .position-drop-after td{box-shadow:inset 0 -3px #3279c8}
      .position-suggestions{position:absolute;z-index:21;inset-block-start:calc(100% + 4px);inset-inline-start:0;width:max-content;min-width:min(100%,calc(100cqw - 24px));max-width:calc(100cqw - 24px);max-height:14rem;overflow:auto;box-sizing:border-box;padding:4px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow)}
      .position-suggestions[hidden]{display:none}
      .position-suggestions [role="option"]{padding:6px 10px;border-radius:4px;cursor:pointer;white-space:normal;hyphens:auto;overflow-wrap:break-word}
      .position-suggestions [role="option"]:is(:hover,[aria-selected="true"]){background:var(--nic-settlement-surface)}
      .position-note{flex:0 0 auto}
      .position-note-toggle{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;background:transparent;box-shadow:none;color:var(--nic-green);font-size:20px;font-weight:700;line-height:1}
      .position-note:has(.review-note:not(:placeholder-shown)) .position-note-toggle,.position-note-toggle:hover{background:transparent;border:0;box-shadow:none}
      .position-note .review-note{position:absolute;z-index:20;top:calc(100% + 6px);left:0;width:23em;box-sizing:border-box;max-width:calc(100cqw - 24px);padding:10px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;box-shadow:var(--nic-shadow);font:inherit}
      .position-note .review-note[hidden]{display:none!important}
      #unitReviewTable .review-confirmation-slot{height:20px;box-sizing:border-box;padding-top:1px;min-width:0}
      #unitReviewTable .review-position-row td:first-child .review-confirmation-slot{margin-inline-start:29px}
      #unitReviewTable .review-confirmation-slot .confirm-review-field{height:19px;min-height:0;padding-block:0;max-width:100%;box-sizing:border-box;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2}
      #positionReviewStatus:empty{display:none}
       #positionReviewStatus.position-review-error{color:#b42318;font-weight:600;overflow-wrap:anywhere;scroll-margin-block:20px}
      #unitReviewTable .review-position-row .remove-position{display:inline-flex;align-items:center;justify-content:center;vertical-align:top;width:32px;height:var(--nic-review-field-height);padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;color:var(--nic-red);font-size:1.3em;line-height:1;cursor:pointer}
      #unitReviewTable .review-position-row .remove-position:is(:hover,:active){border:0;background:transparent;box-shadow:none;transform:none;filter:none}
      .nic-delete-icon{display:inline-block;width:22px;height:22px;vertical-align:middle;flex:none;color:#b42318}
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
      .position-section-toggle .section-summary-title{grid-column:1/3;min-width:0;overflow-wrap:break-word;hyphens:auto;padding-inline:9px}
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
      .position-table thead th:first-child{padding-inline-start:35px}
      .position-table .review-position-row td{vertical-align:middle;padding-block:3px}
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
      .position-table-stacked .review-position-row td:not(:empty):not(.position-action-cell)::before{content:attr(data-label);display:block;color:var(--nic-muted);overflow-wrap:anywhere}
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
        padding-inline-end:var(--nic-field-end-padding,12px);font:inherit;line-height:1.5;min-width:0;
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
      .settlement-mail-dialog > h3,.settlement-mail-dialog .settlement-mail-preview-notice{margin:0}
      .settlement-mail-dialog .form-grid{
       --mail-focus-space:5px;
       display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;overflow:auto;
       margin-inline:calc(-1 * var(--mail-focus-space));padding:var(--mail-focus-space);
      }
      .settlement-mail-dialog .form-grid > *{flex:none}
      .settlement-mail-dialog .field{display:grid;gap:6px;min-width:0;margin:0}
      .settlement-mail-dialog .field :is(input,select,textarea){box-sizing:border-box;width:100%;min-width:0;max-width:100%}
      .settlement-mail-dialog .settlement-mail-message textarea{
       display:block;font:inherit;line-height:1.5;color:inherit;padding:10px 12px;
       border:1px solid var(--nic-border);border-radius:10px;
       min-height:calc(7.5em + 22px);resize:none;overflow:auto
      }
      .settlement-mail-dialog :is([data-mail-verification-status],[data-mail-connection-status],[data-mail-standard-reply],[data-mail-attachment]){margin:0;overflow-wrap:anywhere}
      .settlement-mail-dialog .btn{box-sizing:border-box;min-height:var(--nic-field-height,46px);margin:0;max-width:100%;min-width:0;white-space:normal;text-align:center;hyphens:auto}
      .settlement-mail-dialog [hidden]{display:none!important}
      .shell.settlement-mail-active > .page{display:none!important}
      .settlement-mail-page{box-sizing:border-box;width:100%;max-width:none;min-width:0;margin:12px 0;padding:16px;display:grid;gap:12px;hyphens:auto}
      .settlement-mail-page > h3{margin:0}
      .settlement-mail-page .form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:16px;row-gap:16px;margin:0;padding:4px;overflow:visible}
      .settlement-mail-page .form-grid > .full{grid-column:1/-1}
      .settlement-mail-page .form-grid > label:has(> :is([name=fromName],[name=recipient])){grid-column:1}
      .settlement-mail-page .form-grid > label:has(> [name=cc]){grid-column:2}
      .settlement-mail-page .form-grid > [data-reply-info]{display:grid;gap:8px;grid-column:1/-1;min-width:0}
      .settlement-mail-page .form-grid > [data-reply-info] > strong{font-weight:700}
      .settlement-mail-page .form-grid > [data-reply-info] > span{display:block;overflow-wrap:anywhere;hyphens:none}
      .settlement-mail-page .form-grid > label > strong{font-weight:700}
      .settlement-mail-page .form-grid > label:has(> :is([name=fromName],[name=recipient],[name=cc])){min-width:0;width:100%;max-width:none;box-sizing:border-box}
      .settlement-mail-page .settlement-mail-message textarea{font-size:max(16px,1em);overflow:hidden;min-height:calc(7.5em + 22px);max-height:none}
      .settlement-mail-page .foot-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0;position:static}
      .settlement-mail-page .foot-actions .btn{width:100%;min-height:var(--nic-field-height,46px);justify-content:center;white-space:normal}
      .settlement-mail-success-banner{display:flex;align-items:center;justify-content:center;gap:20px;padding:20px;background:#e5f4e9;border:1px solid #cce5d2;border-radius:12px;color:#164b2b}
      .settlement-mail-success-banner h4,.settlement-mail-success-banner p{margin:0}
      .settlement-mail-success-banner h4{font-size:clamp(20px,3vw,30px);margin-bottom:6px}
      .settlement-mail-success-check{display:grid;place-items:center;flex:none;width:52px;height:52px;border-radius:50%;background:#258345;color:white;font-size:32px;font-weight:700}
      .settlement-mail-summary{margin:0;padding:8px 14px;border:1px solid var(--nic-border);border-radius:12px;min-width:0}
      .settlement-mail-summary > div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:12px;padding:10px 0;border-bottom:1px solid var(--nic-border)}
      .settlement-mail-summary > div:last-child{border-bottom:0}
      .settlement-mail-summary dt{font-weight:700}
      .settlement-mail-summary dd{margin:0;overflow-wrap:anywhere}
      .settlement-mail-success-status{color:#258345;font-weight:700}
      .settlement-mail-success .foot-actions{display:flex;justify-content:center}
      .settlement-mail-success .foot-actions .btn{width:auto;min-width:min(100%,320px);padding-inline:20px}
      @media(max-width:700px) and (orientation:portrait){
       .settlement-mail-page{padding:8px}
       .settlement-mail-page .form-grid{grid-template-columns:minmax(0,1fr)}
       .settlement-mail-page .form-grid > label:has(> :is([name=fromName],[name=recipient],[name=cc])){grid-column:1/-1}
       .settlement-mail-success-banner{flex-direction:column;text-align:center;gap:10px}
       .settlement-mail-summary > div{grid-template-columns:minmax(0,1fr);gap:4px}
       .settlement-mail-success .foot-actions .btn{width:100%}
      }
      @media print{.settlement-mail-page{display:none!important}}
      @media(max-width:700px) and (orientation:portrait),(max-width:950px) and (max-height:600px){
       .settlement-mail-dialog .btn{width:100%;justify-content:center}
      }
      .import-assignment-dialog::backdrop{background:rgba(15,23,42,.35)}
      .meter-editor.import-assignment-dialog{width:min(560px,calc(100% - 24px));padding:0;border-radius:12px;box-shadow:0 12px 36px #17203330}
      .meter-editor,.meter-editor *{box-sizing:border-box}
      .meter-editor-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:20px;border-bottom:1px solid var(--nic-border)}
      .meter-editor-heading h3,.meter-editor-heading p{margin:0}.meter-editor-heading p{margin-top:5px}
      .meter-editor .meter-close{font-size:26px;font-weight:400;line-height:1;padding:2px 6px;min-width:32px;text-align:center}
      .meter-editor-body{padding:20px;min-width:0}
      .meter-form{display:grid;gap:14px;min-width:0}
      .meter-form .field{display:grid;gap:5px;min-width:0;margin:0}
      .meter-form .field>span{display:block}
      .meter-form > .field:not(.meter-note){grid-template-columns:minmax(0,1fr) minmax(0,2fr);align-items:center;gap:12px}
      .meter-form input[type=date]{text-align:right;font-variant-numeric:tabular-nums}
      .meter-form input[type=date]::-webkit-datetime-edit{text-align:right}
      .meter-form .meter-note{grid-template-columns:minmax(0,1fr);gap:5px;width:100%}
      .heating-master-form{gap:14px}.heating-master-form > .field:not(.meter-note){grid-template-columns:minmax(0,1fr);gap:5px;margin:0}.heating-master-form > .field select{height:var(--nic-field-height,44px);min-height:40px;margin:0}.heating-master-section{margin:0;font-size:var(--nic-h3-font-size,18px)}.heating-master-divider{border-top:1px solid var(--nic-border);padding-top:14px}.heating-master-inherited{margin:0}.heating-master-info{margin:0;line-height:1.45;hyphens:auto}.heating-master-form [hidden]{display:none!important}
      .meter-form .meter-note textarea{box-sizing:border-box;width:100%;min-width:0;max-width:100%;resize:vertical;min-height:64px;border:1px solid var(--nic-border);border-radius:8px;padding:10px;font:inherit;background:#fff;color:var(--nic-ink)}
      .meter-note-count{text-align:right;color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);font-variant-numeric:tabular-nums}
      .meter-heading-icon{width:32px;height:32px;flex:none;color:var(--nic-green)}.meter-heading-icon svg{width:100%;height:100%}
      .meter-editor-heading>div{flex:1;min-width:0}
      .meter-consumption{display:flex;justify-content:space-between;align-items:center;gap:8px}.meter-consumption-value{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .meter-editor .meter-add-reading{color:var(--nic-green)}
      @media(max-width:420px){.meter-form > .field:not(.meter-note){grid-template-columns:minmax(0,1fr);gap:5px}.meter-heading-icon{width:24px;height:24px}}
      .meter-form .meter-field-label{font-weight:650}
      .meter-form .meter-required{color:var(--nic-red);display:inline!important}
      .meter-form :is(input:not([type=checkbox]),select){width:100%;min-width:0;max-width:100%;height:var(--nic-field-height,44px);min-height:40px;padding:8px 10px;border:1px solid var(--nic-border);border-radius:8px;background:#fff;color:var(--nic-ink);font:inherit}
      .meter-form input[type=checkbox]{width:14px;height:14px;accent-color:var(--nic-green)}
      .meter-editor :is(input,select,textarea,button,summary):is(:focus,:focus-visible){outline:none!important;box-shadow:none!important}
      .meter-editor .meter-close:is(:focus,:focus-visible,:active){border-color:transparent!important;background:transparent!important}
      .meter-editor .meter-unit-choice:empty{display:none}
      .meter-editor .meter-readings-title{border-top:1px solid var(--nic-border);padding-top:16px;margin:2px 0 0;font-size:var(--nic-h3-font-size,18px)}
      .meter-history{border:0;border-radius:0;overflow:hidden;padding-bottom:0;min-width:0}
      .meter-reading-row{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1.2fr) 36px;gap:8px;align-items:center;padding:5px 8px;min-width:0}
      .meter-reading-header{background:transparent;border-bottom:1px solid var(--nic-border);padding-block:9px;margin-bottom:4px;font-size:var(--nic-subtext-font-size,14px)}
      .meter-reading-value{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:stretch;min-width:0;border:1px solid var(--nic-border);border-radius:8px;overflow:hidden}
      .meter-reading-value input{border:0!important;border-radius:0!important;text-align:right;font-variant-numeric:tabular-nums;padding-inline:5px!important}
      .meter-reading-unit{display:flex;align-items:center;justify-content:flex-end;max-width:10ch;overflow:hidden;padding:0 10px 0 3px;background:transparent;border:0;font-size:var(--nic-subtext-font-size,14px);white-space:nowrap;pointer-events:none}
      .meter-editor .meter-reading-delete{width:36px;min-width:0;height:36px;min-height:0;padding:5px;margin:0;display:grid;place-items:center}
      .meter-editor .meter-reading-delete svg{width:18px;height:18px}
      .meter-editor .meter-add-reading{justify-self:start;margin:0;white-space:normal;text-align:left;max-width:100%;border:0!important;background:transparent!important;box-shadow:none!important;padding-inline:0!important;color:var(--nic-green)!important}
      .meter-editor .meter-add-reading:is(:hover,:focus,:active){border:0!important;background:transparent!important;box-shadow:none!important}
      .meter-consumption{padding:10px 12px;background:var(--nic-mint);color:var(--nic-green);font-weight:650;border-radius:8px;overflow-wrap:anywhere}
      .meter-consumption-warning{background:#fff1df;color:#8a4809}
      .meter-extra{font-size:var(--nic-subtext-font-size,14px)}
      .meter-extra summary{cursor:pointer;color:var(--nic-muted);font-weight:500}
      .meter-extra-fields{display:grid;gap:10px;padding-top:8px;min-width:0}
      .meter-editor [hidden]{display:none!important}
      .meter-editor .meter-status{margin:0;overflow-wrap:anywhere}.meter-editor .meter-status:empty{display:none}
      .meter-editor .meter-editor-footer{display:flex;flex-flow:row nowrap;justify-content:flex-end;gap:8px;border-top:1px solid var(--nic-border);margin:4px -20px -20px;padding:16px 20px}
      .meter-editor .meter-editor-footer>.btn{width:auto;min-width:0;flex:0 1 auto;white-space:nowrap;hyphens:none;margin:0;text-align:center;padding-inline:16px}
      .meter-editor .meter-save{background:var(--nic-green);color:#fff;border-color:var(--nic-green);font-weight:650}
      .meter-editor .meter-list-row{display:flex;align-items:center;gap:10px;min-width:0;width:100%;border:0;border-bottom:1px solid var(--nic-border);background:#fff;text-align:left;padding:12px 0;color:var(--nic-ink)}
      .meter-kind-icon{font-size:22px;flex:none;min-width:26px;text-align:center}
      .meter-list-text{display:grid;gap:3px;flex:1;min-width:0;overflow-wrap:anywhere}
      .meter-list-value{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:var(--nic-subtext-font-size,14px)}
      .meter-list-edit{flex:none;color:var(--nic-muted)}
      .meter-editor .meter-add{margin-top:16px;white-space:normal}
      .meter-reading-mobile-label{display:none}
      @media(max-width:420px){.meter-editor-heading,.meter-editor-body{padding:14px}.meter-editor .meter-editor-footer{margin:4px -14px -14px;padding:12px 14px}.meter-reading-row{grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) 29px;gap:4px;padding-inline:4px}.meter-editor .meter-reading-delete{width:29px;height:32px}.meter-form .meter-reading-row input{font-size:12px;padding-inline:3px}.meter-reading-unit{font-size:12px;padding-inline:4px}.meter-list-value{white-space:normal;max-width:30%}}
      @media(max-width:700px) and (orientation:portrait){
       .meter-editor .meter-form .field:not(:has(input[type=checkbox])){display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:5px!important;align-items:start!important;width:100%;min-width:0}
       .meter-editor .meter-field-label{hyphens:none;overflow-wrap:normal}
       .meter-editor .meter-form :is(input:not([type=checkbox]),select,textarea){width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important;margin:0!important}
       .meter-editor .meter-form input[type=date]{display:block;min-inline-size:0!important;max-inline-size:100%!important;-webkit-min-logical-width:0}
       .meter-editor .meter-reading-header{display:none!important}
       .meter-editor .meter-reading-row:not(.meter-reading-header){display:grid;grid-template-columns:minmax(0,1fr) 44px;grid-template-areas:"dateLabel dateLabel" "date date" "valueLabel valueLabel" "value remove";gap:5px 8px;padding:8px 0 12px;align-items:center;min-width:0}
       .meter-editor .meter-reading-row:not(.meter-reading-header)+.meter-reading-row{border-top:1px solid var(--nic-border);padding-top:12px}
       .meter-editor .meter-reading-mobile-label{display:block;font-weight:650;hyphens:none}
       .meter-editor .meter-reading-date-label{grid-area:dateLabel}
       .meter-editor .meter-reading-value-label{grid-area:valueLabel;margin-top:5px}
       .meter-editor .meter-reading-row>input[type=date]{grid-area:date;min-width:0!important;width:100%!important;height:var(--nic-field-height,44px);font-size:inherit!important}
       .meter-editor .meter-reading-value{grid-area:value;width:100%;min-width:0;height:var(--nic-field-height,44px)}
       .meter-editor .meter-reading-value input{font-size:inherit!important;height:100%!important;min-height:0!important}
       .meter-editor .meter-reading-delete{grid-area:remove;width:44px!important;height:44px!important;align-self:center;justify-self:end}
       .meter-editor .meter-add-reading{justify-self:start;min-height:44px}
      }

      .import-assignment-group{border-top:1px solid var(--nic-border);padding:16px 0;display:grid;gap:20px}
      .import-assignment-group [hidden]{display:none!important}
      #abrechnung .archive-review-pending:not([open]) > summary > span::after{content:' · Prüfen';color:#b42318}
      #abrechnung .archive-changed{background-color:#fff4c2!important;border:2px solid #b42318!important}
      #abrechnung #unitReviewTable .review-confirmation-slot:has(.archive-check){height:auto;min-height:20px}
      #abrechnung #unitReviewTable .archive-check{padding:0;margin:0;min-height:19px;line-height:1.2}
      #abrechnung .archive-check{display:block;color:#b42318;font-weight:600;margin-top:4px}
      .import-log-section .entry-heading h3{width:100%}
      .import-log-section .import-log-toggle{display:flex;width:100%;align-items:center;justify-content:space-between;font:inherit;text-align:start;text-decoration:none}
      .import-log-section .import-log-toggle:hover{text-decoration:none}
      .import-log-section{margin-block:20px}.import-log-section h3{margin:0}.import-log-section [hidden]{display:none!important}.import-log-detail{padding:8px 0 12px}.import-log-detail p{overflow-wrap:anywhere}.import-log-entry .contact-delete{margin-inline-start:auto}
      .import-object-heading{display:grid;gap:4px}.import-object-heading h4,.import-object-heading p{margin:0}.import-assignment-dialog .import-object-heading h4{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}
      .import-assignment-group label.field{font-size:var(--nic-body-font-size,16px);font-weight:700;line-height:1.4}.import-assignment-group label.field :is(input,select){font-weight:400}
      .import-assignment-dialog .foot-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap}
      .import-assignment-dialog [role=status]{color:var(--nic-red)}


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
      .settlement-section-menu.settings-menu{display:block;align-self:stretch;margin:12px 0 0;flex:none;z-index:10}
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
      .settlement-page-menu > summary > span,.settlement-page-menu li > button{display:flex;align-items:center;gap:12px;min-width:0;text-align:left}
      .tabs > .tab{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:0;text-align:center}
      /* Compact horizontal navigation without changing the existing dropdown breakpoint. */
      @container (max-width:900px){
        .shell > .tabs{gap:2px;padding-inline:6px}
        .shell > .tabs > .tab{gap:5px;padding-inline:6px}
      }
      :is(.tabs,.settlement-page-menu) .settlement-menu-icon{display:inline-flex;flex:0 0 1.25em;width:1.25em;height:1.25em;align-items:center;justify-content:center}
      :is(.tabs,.settlement-page-menu) .settlement-menu-icon svg{display:block;width:100%;height:100%}
      :is(.tabs,.settlement-page-menu) .settlement-menu-label{min-width:0;overflow-wrap:normal;word-break:normal;hyphens:auto}
      .settlement-page-menu > summary{padding-inline:12px;gap:8px}
      .settlement-page-menu > ul{padding-block:4px;overflow-x:hidden}
      .settlement-page-menu li > button{padding-inline:12px;min-height:44px}
      @media (max-width:700px) and (orientation:portrait), (max-width:1023px) and (orientation:landscape){
        .shell > .tabs{display:none}
        .settlement-page-menu{display:block;width:100%;margin:12px 0}
      }
      @media (max-width:700px) and (orientation:portrait){
        .settlement-section-menu{display:block}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions){width:100%}
        #abrechnung .step-heading-actions .back-step{text-align:start;padding-inline-start:0}
        #abrechnung .step-footer-actions{margin-block-start:16px}
        #abrechnung .step-footer-actions > .btn{
          box-sizing:border-box;width:100%;min-height:var(--nic-field-height);height:auto;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        #abrechnung [data-panel="0"] .actions{flex-wrap:wrap}
        #abrechnung .wizard-panel :is(.step-heading,.step-heading-actions,.actions,.foot-actions) > .btn{
          box-sizing:border-box;width:100%;max-width:100%;min-width:0;flex:0 0 auto;
          margin-inline:0;white-space:normal;
          font-size:var(--nic-subtext-font-size,14px);
        }
        .settings-dialog{width:min(1100px,98vw);max-width:98vw;padding-inline:clamp(8px,2.5vw,12px)}
        .settings-dialog .settings-body{padding-inline:4px;box-sizing:border-box}
        .settings-dialog #schluessel .field{min-width:0}
        .settings-dialog #schluessel .field :is(input,select){min-width:0;max-width:100%;width:100%;box-sizing:border-box}
        .settings-body{scrollbar-gutter:auto}
        .settings-dialog #schluessel select{font-size:max(16px,var(--nic-body-font-size,16px))}
        #schluessel > .card{border:0;box-shadow:none;padding:0}
        #schluessel .allocation-mapping-group{padding-inline:8px}
        #schluessel .allocation-mapping-group > summary{gap:4px;hyphens:none}
      }
      .input-with-unit{position:relative;width:100%;min-width:0}
      .input-with-unit::after{content:attr(data-unit);position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%);color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);line-height:1;pointer-events:none}
      .field .input-with-unit input,#abrechnung .wizard-panel[data-panel="1"] .field .input-with-unit input{padding-inline-end:48px}
      .annual-tax-input{display:grid;grid-template-columns:minmax(0,1fr) max-content;align-items:center}
      .annual-tax-input::after{content:none}
      .annual-tax-input > *{grid-row:1}
      #einheiten .annual-tax-input #unitPropertyTax{grid-column:1/-1;text-align:right;padding-inline-end:calc(18px + 7ch)}
      .annual-tax-unit{grid-column:2;z-index:1;margin-inline-end:12px;color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);pointer-events:none}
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
      #einheiten > .summary{grid-template-columns:repeat(3,minmax(0,1fr))}
      #einheiten > .summary .metric{min-width:0;overflow-wrap:anywhere;hyphens:auto}
      .shell.reading-hausgeld > .page,.hausgeld-guide[hidden]{display:none!important}
      .hausgeld-link{color:var(--nic-green-bg,#075c55);text-decoration:underline;text-underline-offset:.18em;cursor:pointer}
      .hausgeld-link:hover{text-decoration-thickness:2px}
      .hausgeld-guide{box-sizing:border-box;width:100%;min-width:0;padding:24px 8px;line-height:1.55;hyphens:auto;-webkit-hyphens:auto;overflow-wrap:anywhere}
      .hausgeld-title{display:flex;align-items:baseline;justify-content:space-between;gap:12px 24px;margin-bottom:20px}
      .hausgeld-title a{white-space:nowrap;font-weight:650}
      .hausgeld-title h1{margin:0;font-size:var(--nic-h1-font-size,28px);line-height:1.25}
      .hausgeld-guide article.card{padding:clamp(16px,2.4vw,32px);width:100%;box-sizing:border-box}
      .hausgeld-guide article h2,.hausgeld-guide article h3{line-height:1.35;margin:26px 0 12px}
      .hausgeld-guide article h2:first-child,.hausgeld-guide article h3:first-child{margin-top:0}
      .hausgeld-guide article p{margin:0 0 14px}
      .hausgeld-guide article :last-child{margin-bottom:0}
      .hausgeld-guide ul{padding-inline-start:1.3em;margin:10px 0}
      .hausgeld-guide li{margin-block:6px}
      .hausgeld-guide article a{color:#075c55;text-decoration:underline}
      .hausgeld-guide .nic-content-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 32px;margin-block:24px}
      .hausgeld-guide .nic-content-columns-3{grid-template-columns:repeat(3,minmax(0,1fr))}
      .hausgeld-example{background:var(--nic-settlement-surface);padding:18px;border-radius:12px;margin:22px 0}
      .hausgeld-guide details{width:100%;border-bottom:1px solid #d5dfda}
      .hausgeld-guide summary{display:list-item;cursor:pointer;padding:14px 0;font-weight:650;white-space:normal}
      .hausgeld-guide img{max-width:100%;height:auto}
      @media(max-width:700px),(orientation:portrait) and (max-width:900px){
       .hausgeld-guide{padding:16px 0}
       .hausgeld-title{flex-direction:column-reverse;gap:12px;padding-inline:4px}
       .hausgeld-title a{align-self:flex-end}
       .hausgeld-guide .nic-content-columns{grid-template-columns:minmax(0,1fr)}
       .hausgeld-guide article.card{padding:16px 12px}
       .hausgeld-guide select,.hausgeld-guide summary{box-sizing:border-box;width:100%;max-width:100%}
      }
      .unit-overview-column{display:grid;min-width:0;gap:12px}
      .unit-object-menu > summary > span{min-width:0}
      .unit-object-menu li > button{white-space:normal;overflow-wrap:anywhere;text-align:start}
      @media (max-width:700px) and (orientation:portrait){
        :is(#kontakte,#objekte,#einheiten) > .page-head{display:grid;grid-template-columns:minmax(0,1fr)}
        :is(#kontakte,#objekte,#einheiten) > .page-head > .actions{
          justify-self:start;justify-content:flex-start;margin-inline:0
        }
        #einheiten > .summary{gap:6px}
        #einheiten > .summary .metric{padding-inline:8px}
      }
      .step-heading h3[tabindex="-1"]:focus{outline:none}
      .distribution-inner{border:0;border-radius:0;background:transparent;padding:0;width:100%;min-width:0;box-sizing:border-box}
      #timeDistribution{container-type:inline-size;width:100%;min-width:0}
      #timeDistribution .distribution-add-tenant{color:var(--nic-ink);margin-block:8px;white-space:normal}
      #timeDistribution .direct-time-assignment{margin-block:16px 8px;width:100%}
      #timeDistribution .direct-time-hint{margin-block:0 16px}
      :is(.field,.object-switcher,.letter-template-fields,.archive-filter-fields) select,#timeDistribution select{box-sizing:border-box;width:100%;max-width:100%;min-width:0}
      label:has(> select){min-width:0}
      label > select,.heating-master-form > .field > select{display:block;box-sizing:border-box;width:100%!important;min-width:0!important;max-width:100%!important;justify-self:stretch;align-self:stretch}
      .heating-master-form > .field:not(.meter-note){display:grid!important;grid-template-columns:minmax(0,1fr)!important;width:100%;min-width:0;justify-items:stretch}
      #timeDistribution .direct-time-assignment select{display:block;margin-top:8px;background-color:var(--nic-settlement-surface)}
      #timeDistribution .direct-time-hint{padding:0}
      .settlement-section-menu{max-width:100%;min-width:0}
      .settlement-section-menu > ul{box-sizing:border-box;width:100%}
      .distribution-summary{width:100%;table-layout:fixed}
      .distribution-summary th,.distribution-summary td{box-sizing:border-box;overflow-wrap:anywhere;vertical-align:middle;text-align:left}
      .distribution-summary th:first-child{width:19%}
      .distribution-summary th:nth-child(2){width:20%}
      .distribution-summary th:nth-child(3){width:29%}
      .distribution-summary th:nth-child(4){width:22%}
      .distribution-summary th:nth-child(5){width:10%}
      .distribution-summary .distribution-attachment-cell{text-align:right}
      .distribution-attachment-button.btn{padding:4px 7px;min-width:0;max-width:100%;min-height:0;font-size:.8em;white-space:normal;overflow-wrap:normal}
      .distribution-attachment-status:not(:empty){display:block;text-align:left;overflow-wrap:anywhere}
      .distribution-balance-money{display:inline-block;min-width:var(--balance-money-width,0ch);text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
      .distribution-balance-label{white-space:normal;overflow-wrap:normal}
      @container (max-width:760px){.distribution-balance-label{display:block}.distribution-summary th:first-child{width:18%}.distribution-summary th:nth-child(2){width:20%}.distribution-summary th:nth-child(3){width:28%}.distribution-summary th:nth-child(4){width:22%}.distribution-summary th:nth-child(5){width:12%}}
      .distribution-payment-editor{display:flex;align-items:center;flex-wrap:wrap;gap:5px}
      .distribution-payment-editor.field input{flex:0 0 auto;width:calc(var(--payment-width,10ch) + 24px);max-width:100%;text-align:right;font-variant-numeric:tabular-nums}
      .distribution-amount-field{display:contents}
      @media (max-width:700px) and (orientation:portrait){
        #timeDistribution .distribution-amount-field{display:block;position:relative;min-width:0}
        #timeDistribution .distribution-amount-field::after{content:'€';position:absolute;inset-inline-end:10px;top:50%;transform:translateY(-50%);color:var(--nic-muted);pointer-events:none}
      }
      .distribution-payment-editor input.payment-pending{border-color:var(--nic-red)}
      .distribution-payment-editor .btn{padding:4px 7px;min-width:0;max-width:100%;min-height:0;font-size:.8em;white-space:normal;overflow-wrap:anywhere}
      .distribution-summary :is(.distribution-payment-editor .btn,.distribution-attachment-button.btn){width:8em;min-width:8em;max-width:none;box-sizing:border-box;white-space:nowrap;overflow-wrap:normal}
      .distribution-summary th:nth-child(5){width:calc(8em + 12px)}
      .distribution-payment-message:not(:has(span:not(:empty))){display:none}
      .distribution-summary tr:has(+ .distribution-payment-message span:not(:empty)) td{border-bottom:0;padding-block:8px}
      .distribution-summary .distribution-payment-message td{padding-block:0 8px}
      .distribution-payment-message span:not(:empty){display:block}
      .distribution-summary .current-tenant-status{display:inline;color:var(--nic-green);font-weight:400;white-space:nowrap}
      @container (min-width:760px){
        .distribution-summary td:first-child{overflow-wrap:normal}
      }
      @media (orientation:landscape) and (max-width:1023px){
         #timeDistribution .distribution-summary th:nth-child(3){width:40%}
         #timeDistribution .distribution-summary :is(th,td):nth-child(5){display:none}
         #timeDistribution .distribution-payment-editor{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;min-width:0}
         #timeDistribution .distribution-amount-field{display:block;grid-column:1/-1;min-width:0}
         #timeDistribution .distribution-payment-editor.field input{width:100%;min-width:0;max-width:100%}
         #timeDistribution .distribution-payment-editor .btn{width:100%;min-width:0;max-width:100%;height:var(--nic-field-height);min-height:var(--nic-field-height);padding-inline:3px;font-size:var(--nic-subtext-font-size,14px)}
         #timeDistribution .distribution-payment-editor > button:not(.distribution-pano-attachment){grid-area:2 / 1 / 3 / 2}
         #timeDistribution .distribution-payment-editor > button.distribution-pano-attachment{grid-area:2 / 2 / 3 / 3}
         #timeDistribution .distribution-payment-editor > button.btn{box-sizing:border-box;align-self:stretch;justify-self:stretch;margin:0;min-width:0;max-width:100%;width:100%;line-height:1.2;white-space:normal;display:inline-flex;align-items:center;justify-content:center}
       }
       .distribution-summary + fieldset{margin-block-start:16px}
       #timeDistribution .distribution-pano-attachment{display:none}
       @media (orientation:landscape) and (max-width:1023px){#timeDistribution .distribution-pano-attachment{display:inline-flex}}
      @container (max-width:520px){
        .distribution-summary th,.distribution-summary td{padding-inline:3px}
      }
      .assistant-progress,.assistant-overview{min-width:0;max-width:100%;margin-block:0 12px;hyphens:auto;overflow-wrap:break-word;word-break:normal}
      .assistant-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}
      .assistant-summary-row{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;text-align:left;background:none;border:0;border-bottom:1px solid var(--nic-border);padding:8px 0;font:inherit;color:inherit;min-width:0}
      .assistant-summary-row>span:first-child{min-width:0;flex:1}.assistant-summary-row strong,.assistant-summary-row>span:first-child>span{display:block}.assistant-summary-row>span:first-child>span{font-size:var(--nic-subtext-font-size,14px)}
      .assistant-ok{color:var(--nic-green)}.assistant-open{color:var(--nic-red);font-weight:700}.assistant-filtered{display:none!important}
      .assistant-pair>.btn{width:100%;min-width:0;min-height:var(--nic-field-height,46px);height:auto;white-space:normal;hyphens:auto;overflow-wrap:break-word}
      .assistant-preview-tile{display:grid;grid-template-rows:28px auto auto;justify-items:center;align-content:center;gap:3px;padding:12px 4px;line-height:1.35}.assistant-preview-tile svg{width:28px;height:28px;fill:none;stroke:currentColor;stroke-width:1.6}.assistant-preview-tile span{display:block;text-align:center}
      .assistant-finish[hidden]{display:none}.assistant-finish .field select{width:100%;min-width:0}
      @media (min-width:701px) and (orientation:portrait), (min-width:1024px) and (orientation:landscape){
        #settlementArchive{margin:0;padding:0;border:0;border-radius:0;box-shadow:none;background:transparent}
        .assistant-finish{margin-block:0 44px}
        .assistant-finish > :is(.assistant-finish-progress,.assistant-finish-return){display:none}
        #settlementArchive .assistant-finish > h3{margin:0 0 3px;color:var(--nic-ink);font-size:var(--nic-h2-font-size,22px);line-height:1.25}
      }
      #abrechnung .assistant-overview .mini:empty,#assistantDistributionStatus:empty{display:none}
      @media(max-width:700px) and (orientation:portrait){.assistant-overview,.assistant-progress{padding-inline:0;width:100%;box-sizing:border-box}.assistant-pair{gap:6px}.assistant-summary-row{padding-inline:0}}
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
      .economic-plan-preview{container-type:inline-size}
      .economic-plan-preview > h3{margin:0 0 12px}
      .economic-plan-preview > h4{margin:0 0 8px}
      .economic-plan-preview > p{margin:0 0 16px}
      .economic-plan-preview > p[role="status"]{margin:12px 0}
      .economic-plan-preview > details + h4{margin-block-start:18px}
      .economic-plan-monthly{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:6px 12px;max-width:36rem;margin:0}
      .economic-plan-monthly dt{min-width:0;hyphens:auto;overflow-wrap:anywhere}
      .economic-plan-monthly dd{margin:0;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
      @container (min-width:34rem){
       .economic-plan-monthly{
        grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:auto auto;
        gap:8px 0;max-width:none;padding-block:14px;
        border-radius:calc(var(--nic-brand-radius,20px) / 2);
        background:color-mix(in srgb,var(--nic-background,#f5f7fb) 78%,#e0ebfa);
       }
       .economic-plan-monthly > :is(dt,dd){padding-inline:clamp(10px,2cqw,16px)}
       .economic-plan-monthly dt{grid-row:1;align-self:start;font-size:var(--nic-subtext-font-size,14px)}
       .economic-plan-monthly dd{
        grid-row:2;align-self:baseline;text-align:left;
        font-size:var(--nic-h2-size,22px);line-height:1.25;white-space:normal;
       }
       .economic-plan-monthly > :nth-child(3),.economic-plan-monthly > :nth-child(4){grid-column:2}
       .economic-plan-monthly > :nth-child(5),.economic-plan-monthly > :nth-child(6){grid-column:3}
       .economic-plan-monthly > :nth-child(n+3){border-inline-start:1px solid var(--nic-border,#d5e0eb)}
      }
      .economic-plan-total{font-weight:700}
      .imported-cost-monthly-value{display:block;margin-top:3px;font-size:var(--nic-subtext-font-size,13px);line-height:1.35;font-weight:400;color:var(--nic-muted,#546b83);white-space:nowrap}
      .economic-plan-preview button.economic-plan-pending{appearance:none;box-shadow:none!important;background:transparent!important;filter:none!important;transform:none!important;border:none!important;color:inherit!important;transition:none!important;text-underline-offset:.18em}
      .economic-plan-preview button.economic-plan-pending:hover{text-decoration-thickness:2px}
      .economic-plan-preview button.economic-plan-pending:focus-visible{outline:2px solid currentColor;outline-offset:3px}
      .economic-plan-preview td details{margin-block:6px}
      .economic-plan-preview td details label{display:grid;gap:6px;margin-block-start:10px}
      .economic-plan-preview td details input{min-width:9em;text-align:right;font-variant-numeric:tabular-nums}
      .economic-plan-preview button.economic-plan-pending{font:inherit;color:inherit;background:transparent;border:0;padding:0;min-height:44px;text-decoration:underline;cursor:pointer}
      #uploadSelection{margin:0 0 16px;font-size:var(--nic-body-font-size,16px);line-height:1.5;height:3em;box-sizing:content-box;overflow-y:auto;overflow-wrap:anywhere;align-self:start;scrollbar-width:thin}
      #uploadSelection:empty{display:block}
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
        #timeDistribution .distribution-attachment-cell:empty{display:none}
        #timeDistribution .distribution-attachment-cell{text-align:right}
        #timeDistribution .distribution-attachment-button.btn{min-height:var(--nic-field-height);height:var(--nic-field-height);font-size:var(--nic-subtext-font-size,14px);padding-inline:10px}
        #timeDistribution .distribution-balance-money{min-width:0}
        #timeDistribution .distribution-balance-label{display:inline}
        #timeDistribution .distribution-payment-editor{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}
        #timeDistribution .distribution-payment-editor.field input{width:100%;min-width:0;max-width:100%;height:var(--nic-field-height);min-height:var(--nic-field-height);padding-inline-end:30px}
        #timeDistribution .distribution-payment-editor .btn{width:8em;min-height:var(--nic-field-height);height:var(--nic-field-height);padding-inline:10px;font-size:var(--nic-subtext-font-size,14px);white-space:nowrap}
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

      /* Distribute the visible area navigation over the entire shell, without changing its mobile dropdown. */
      .shell > .tabs{box-sizing:border-box;width:100%;justify-content:space-between;gap:8px;padding-inline:8px}
      .shell > .tabs > .tab{flex:1 1 auto;min-width:0;min-height:44px;padding:8px 6px;white-space:normal;line-height:1.25}
      .shell > .tabs > .tab .settlement-menu-label{white-space:normal;overflow-wrap:break-word}
      /* Intake actions must size to their labels rather than a fixed character width. */
      #abrechnung .wizard-panel[data-panel="0"] .actions{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch;min-width:0;width:100%;box-sizing:border-box}
      #abrechnung .wizard-panel[data-panel="0"] .actions > :is(#wegUploadButton,#startManual,#startHeatingDistribution){
        box-sizing:border-box;flex:0 1 220px;width:220px;min-width:0;max-width:100%;
        height:auto;min-height:max(44px,var(--nic-field-height));padding:10px 14px;white-space:normal;line-height:1.25;margin:0;
      }
      #abrechnung .intake-button-label{display:flex;justify-content:center;align-items:center;gap:8px;width:auto;max-width:100%;min-width:0;white-space:normal;text-align:center}
      #abrechnung .intake-button-label > span:first-child{flex:none}
      #abrechnung .intake-button-label > span:last-child{min-width:0;overflow-wrap:break-word}
      @container (max-width:480px){
        #abrechnung .wizard-panel[data-panel="0"] .actions > :is(#wegUploadButton,#startManual,#startHeatingDistribution){flex:1 0 100%;width:100%}
      }

      /* Same action dimensions for all area headers and wizard forward buttons. */
      :host{--nic-primary-action-width: max(300px,19rem);--nic-primary-action-height:46px;--nic-primary-action-font:14px}
      :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions{
        display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:8px;min-width:0;max-width:100%;
      }
      #abrechnung > .page-head > .actions{flex:0 1 auto}
      :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn,
      #abrechnung .wizard-panel .step-heading :is(button[data-next],#showPreview),
      #abrechnung .wizard-panel .step-footer-actions > :is(button[data-next],#showPreview){
        box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;
        flex:0 0 auto;width:min(100%,var(--nic-primary-action-width));max-width:100%;min-width:0;
        height:var(--nic-primary-action-height);min-height:var(--nic-primary-action-height);
        padding:8px 12px;font-size:var(--nic-primary-action-font);line-height:1.2;
        white-space:nowrap;hyphens:none;overflow-wrap:normal;word-break:normal;text-align:center;
      }
      #abrechnung .wizard-panel .step-heading :is(button[data-next],#showPreview){margin-inline-start:auto}
      #abrechnung [data-panel="1"] .billing-master-group[open] > summary{margin-block-end:12px}
      #abrechnung [data-panel="1"] .billing-master-group .input-with-unit{--nic-field-end-padding:calc(4ch + 24px)}
      #abrechnung [data-panel="1"] :is(.wizard-intro,#billingMasterStatus,.billing-master-group p,.billing-master-field-error){
        -webkit-hyphens:auto;hyphens:auto;word-break:normal;overflow-wrap:break-word;text-align:start;
      }
      @media(min-width:390px){
        #abrechnung [data-panel="1"] :is(.wizard-intro,#billingMasterStatus,.billing-master-group p:not(.billing-master-link)){
          text-align:justify;
        }
      }
      #abrechnung [data-panel="1"] .billing-master-navigation{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
      #abrechnung [data-panel="1"] .billing-master-navigation [data-next]{flex:1}
      #abrechnung [data-panel="1"] .billing-master-field-error{color:var(--nic-red);display:block}
      #vorlagen .letter-formatting:not(.letter-outcome-formatting){min-width:0;gap:6px;align-items:center}
      #vorlagen .letter-formatting:not(.letter-outcome-formatting) > select{flex:0 1 auto;min-width:0;width:auto;max-width:100%}
      #vorlagen .letter-formatting:not(.letter-outcome-formatting) > button{flex:0 0 34px;width:34px;min-width:34px}
      #vorlagen .letter-color-and-block{display:flex;align-items:center;flex:1 1 200px;gap:6px;min-width:0;max-width:100%}
      #vorlagen .letter-color-and-block > input[type="color"]{flex:0 0 44px;width:44px;min-width:44px;box-sizing:border-box}
      #vorlagen .letter-color-and-block > .letter-insert-outcome{flex:1 1 0;width:0;min-width:0;max-width:100%;box-sizing:border-box}
      @media (max-width:700px) and (orientation:portrait){
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions{width:100%;flex-basis:100%}
        :is(#kontakte,#objekte,#einheiten,#abrechnung) > .page-head > .actions > .btn,
        #abrechnung .wizard-panel .step-heading :is(button[data-next],#showPreview),
        #abrechnung .wizard-panel .step-footer-actions > :is(button[data-next],#showPreview){
          width:100%;max-width:100%;padding-inline:6px;font-size:clamp(11px,3.5vw,14px);
        }
        #abrechnung .wizard-panel[data-panel="0"] .actions > :is(#wegUploadButton,#startManual,#startHeatingDistribution){font-size:clamp(11px,3.5vw,14px)}
      }
      @media (min-width:701px) and (orientation:portrait), (min-width:1024px) and (orientation:landscape){
        #abrechnung .wizard-panel > .step-heading{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:12px}
        #abrechnung .step-heading > h3{grid-column:1/-1;width:100%;margin:0;text-align:start}
        #abrechnung .step-heading > .step-heading-actions{
          grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:stretch;gap:12px;width:100%;margin:0
        }
        #abrechnung .step-heading > [data-next],
        #abrechnung .step-heading > .step-heading-actions > :is(.back-step,[data-next],#showPreview){
          box-sizing:border-box;display:flex;align-items:center;width:min(100%,var(--nic-primary-action-width));
          min-width:0;max-width:100%;min-height:var(--nic-primary-action-height);height:auto;padding:8px 10px;margin:0;
          font-size:var(--nic-primary-action-font);line-height:1.25;white-space:normal;overflow-wrap:anywhere;hyphens:auto
        }
        #abrechnung .step-heading > .step-heading-actions > .back-step{grid-column:1;justify-self:start;justify-content:flex-start;padding-inline-start:0;text-align:start}
        #abrechnung .step-heading :is([data-next],#showPreview){grid-column:2;justify-self:end;justify-content:center;text-align:center;align-self:stretch}
      }
      :is(#kontakte,#objekte,#einheiten) > .page-head > .actions{flex:none;width:204px;max-width:100%}
      :is(#kontakte,#objekte,#einheiten) > .page-head > .actions > .btn{
        width:100%;padding-inline:8px;font-size:var(--nic-subtext-font-size,14px)
      }

      /* Object and unit editors share the full content width on larger layouts. */
      .editor-overview-group{min-width:0}
      .editor-overview-group > summary{list-style:none;cursor:pointer}
      .editor-overview-group > summary::-webkit-details-marker{display:none}
      :is(#objectDetailPanel,#unitEntryCard) .editor-delete{
       display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;
       width:44px;height:44px;min-width:44px;min-height:44px;padding:0;
      }
      :is(#objectDetailPanel,#unitEntryCard) .editor-delete[hidden]{display:none!important}
      :is(#objectDetailPanel,#unitEntryCard) .editor-footer-symbols svg{
       width:22px;height:22px;flex:none;stroke-width:1.8;
      }
      @media (min-width:701px), (orientation:landscape){
       #objekte > .object-entry-grid,#einheiten > .grid.two{
        display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;
       }
       .object-entry-grid.entry-open #objectDetailPanel{grid-column:1/-1}
       .editor-overview-group{border:1px solid var(--nic-border);border-radius:var(--nic-radius,14px);background:white;overflow:hidden}
       .editor-overview-group > summary{
        display:flex;align-items:center;justify-content:space-between;gap:12px;
        min-height:48px;box-sizing:border-box;padding:10px 18px;font-weight:650;
       }
       .editor-overview-group > summary::after{content:"+";color:var(--nic-green);font-size:20px;line-height:1}
       .editor-overview-group[open] > summary::after{content:"−"}
       .editor-overview-group > .card{
        width:100%;box-sizing:border-box;border:0;border-top:1px solid var(--nic-border);
        border-radius:0;box-shadow:none;background:white;
       }
       #objectDetailPanel,#unitEntryCard{width:100%;min-width:0;box-sizing:border-box;padding:0;background:white;overflow:hidden}
       #objectDetailPanel > .split,#unitEntryCard > .entry-heading{
        padding:18px;background:var(--nic-settlement-surface);border-bottom:1px solid var(--nic-border);
       }
       #objectEntryBody,#unitEntryBody{padding:18px}
       #objectEntryBody > .form-grid,#unitEntryBody > .form-grid{
        display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 20px;
       }
       #unitEntryBody > .form-grid > .field.full{grid-column:auto}
       #unitEntryBody > .form-grid > .field:has(#unitName){grid-column:1/-1}
       :is(#objectEntryBody,#unitEntryBody) > .form-grid > .field{min-width:0}
      }
      @media (max-width:670px) and (orientation:landscape){
       #objectEntryBody > .form-grid,#unitEntryBody > .form-grid{grid-template-columns:minmax(0,1fr)}
      }
      /* Keep the editor above the lists, including on narrow screens. */
      #objekte > .object-entry-grid,#einheiten > .grid.two{
       display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start;
      }
      #objectDetailPanel,#unitEntryCard{scroll-margin-top:16px}
      .object-overview-group > summary{
       display:flex;align-items:center;justify-content:space-between;gap:12px;
       min-height:48px;box-sizing:border-box;padding:10px 18px;font-weight:650;
      }
      .object-overview-group > summary::after{content:"+";color:var(--nic-green);font-size:20px;line-height:1}
      .object-overview-group[open] > summary::after{content:"−"}
      #unitEntryCard{overflow:visible}
      #unitEntryCard > .entry-heading{border-radius:var(--nic-radius,14px) var(--nic-radius,14px) 0 0}
      .unit-object-field{margin-bottom:16px}
      .unit-object-field > span{display:block;font-weight:650;margin-bottom:4px}
      .unit-object-field .unit-object-menu{display:block;width:100%;min-width:0}
      .unit-object-field select[hidden]{display:none!important}
      .unit-overview-column,.unit-group-list{display:grid;min-width:0;gap:8px}
      .unit-building-group{
       min-width:0;border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);background:white;
      }
      .unit-building-group > summary{
       display:flex;align-items:center;justify-content:space-between;gap:12px;
       min-height:46px;box-sizing:border-box;padding:8px 12px;list-style:none;
       background:var(--nic-settlement-surface);border-radius:inherit;
       font-weight:700;cursor:pointer;overflow-wrap:anywhere;hyphens:none;
      }
      .unit-building-group > summary::-webkit-details-marker{display:none}
      .unit-building-group > summary::after{
       content:'+';color:var(--nic-green);font-size:20px;line-height:1;flex:none;
      }
      .unit-building-group[open] > summary{border-radius:var(--nic-radius,12px) var(--nic-radius,12px) 0 0}
      .unit-building-group[open] > summary::after{content:'−'}
      .unit-building-group > .table{width:calc(100% - 24px);margin:8px 12px 12px}
      .unit-list-tools:not([hidden]){display:grid;gap:8px;grid-template-columns:minmax(0,1fr) auto;align-items:start}
      .unit-list-tools[hidden]{display:none!important}
      .unit-list-tools > input{
       box-sizing:border-box;width:100%;min-width:0;min-height:var(--nic-field-height,46px);
       border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);background:white;
       padding:8px 12px;font:inherit;color:var(--nic-ink);
      }
      .unit-list-filters{margin:0}
      .unit-list-filters[open] .form-grid{padding-bottom:8px}
      @media(max-width:700px) and (orientation:portrait){
       .unit-list-tools:not([hidden]){grid-template-columns:minmax(0,1fr)}
       .unit-building-group > .table,.unit-building-group > .table tbody{display:block}
       .unit-building-group > .table thead{display:none}
       .unit-building-group > .table tbody tr{
        display:grid;grid-template-columns:repeat(2,minmax(0,1fr));position:relative;
        gap:8px 12px;padding:8px 0;border-bottom:1px solid var(--nic-border);
       }
       .unit-building-group > .table tbody td{display:block;padding:0;border:0;min-width:0;overflow-wrap:anywhere}
       .unit-building-group > .table tbody td:first-child{grid-column:1/-1;padding-inline-end:44px}
       .unit-building-group > .table tbody td[data-label]::before{
        content:attr(data-label);display:block;color:var(--nic-muted);font-size:var(--nic-subtext-font-size,14px);
       }
       .unit-building-group > .table tbody .record-edit-cell{position:absolute;inset:4px 0 auto auto;width:auto}
      }
      /* Shared object and unit editors. */
      :is(#objectDetailPanel,#unitEntryCard){
       box-sizing:border-box;width:100%;min-width:0;padding:0;overflow:visible;
       background:var(--nic-settlement-surface);border:0;
       border-radius:var(--nic-radius,14px);
      }
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading){
       padding:14px 18px;background:transparent;border:0;border-radius:inherit;
      }
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading) h3{margin:0 0 4px}
      :is(#objectEntryBody,#unitEntryBody){padding:4px 18px 18px}
      :is(#objectEntryBody,#unitEntryBody) :is(input:not([type=checkbox]):not([type=radio]),select,textarea){
       box-sizing:border-box;min-width:0;background-color:#fff;
      }
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading){
       display:flex;align-items:center;gap:10px;
      }
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading) > div:first-child{flex:1;min-width:0}
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading) > .entry-toggle{flex:none;min-width:36px}
      :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{
       margin-inline-start:12px;
      }
      :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-actions svg{
       width:22px;height:22px;flex:none;
      }
      :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-actions{gap:8px}
      :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-button{
       box-sizing:border-box;color:var(--nic-green);
      }
      :is(#objectDetailPanel,#unitEntryCard) .foot-actions:has(.editor-footer-symbols){
       display:flex;align-items:center;justify-content:space-between;gap:8px;
       margin-top:18px;padding-top:12px;border-top:1px solid var(--nic-border);
      }
      .editor-footer-symbols{display:flex;align-items:center;justify-content:flex-start}
      .editor-footer-symbols > .editor-delete{margin:0}
      :is(#objectDetailPanel,#unitEntryCard) .foot-actions:has(.editor-footer-symbols) > .btn{
       box-sizing:border-box;margin-inline-start:auto;width:var(--nic-header-action-width,204px);
       max-width:100%;height:var(--nic-header-action-height,46px);
       min-height:var(--nic-header-action-height,46px);padding:8px 6px;
       font-size:var(--nic-header-action-font,var(--nic-subtext-font-size,14px));white-space:nowrap;
      }
      @media(max-width:700px) and (orientation:portrait){
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading){gap:4px}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{margin-inline-start:8px}
       :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-actions{gap:0}
       .editor-preparation-button{width:44px;height:44px;padding:0}
       .editor-preparation-caption{display:none}
       :is(#objectDetailPanel,#unitEntryCard) .foot-actions:has(.editor-footer-symbols){
        display:grid;grid-template-columns:minmax(0,1fr);gap:8px;
       }
       :is(#objectDetailPanel,#unitEntryCard) .foot-actions:has(.editor-footer-symbols) > .btn{
        grid-row:2;justify-self:stretch;width:100%;margin:0;
       }
       :is(#objectDetailPanel,#unitEntryCard) .foot-actions:has(.editor-footer-symbols):not(:has(.editor-delete:not([hidden]))) > .btn{grid-row:1}
      }
      @media(max-width:370px) and (orientation:portrait){
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])){
        display:grid;grid-template-columns:minmax(0,1fr) auto;
       }
       :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-actions{
        grid-column:1/-1;grid-row:2;justify-self:end;
       }
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{grid-column:2;grid-row:1;margin-inline-start:0}
      }
      @media(max-width:670px) and (orientation:landscape){
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])){
        display:grid;grid-template-columns:minmax(0,1fr) auto;
       }
       :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-actions{
        grid-column:1/-1;grid-row:2;justify-self:end;
       }
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{grid-column:2;grid-row:1;margin-inline-start:0}
      }
      .master-selection{
       display:grid;grid-template-columns:minmax(145px,auto) minmax(0,1fr);
       align-items:center;gap:12px;margin:0 0 16px;position:relative;z-index:3;
      }
      .master-selection[hidden]{display:none!important}
      .master-selection:focus-within,.master-selection:has([aria-expanded=true]){z-index:5}
      .master-selection-label{font-weight:650}
      #objectDetailPanel .object-name-row{
       grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) max-content;
       gap:12px;align-items:end;min-width:0;
      }
      #objectDetailPanel .object-name-row > .field{grid-column:auto;min-width:0}
      .object-unit-link{
       display:inline-flex;align-items:center;min-height:var(--nic-field-height,46px);
       color:var(--nic-green);font-weight:650;text-decoration:underline;text-underline-offset:3px;
       white-space:nowrap;
      }
      .object-unit-link[hidden]{display:none!important}
      .object-unit-link:hover{text-decoration-thickness:2px}
      .master-picker{position:relative;display:block;width:100%;min-width:0}
      .master-selection .master-picker > .master-picker-input{
       box-sizing:border-box;width:100%;min-width:0;height:var(--nic-field-height,46px);
       min-height:var(--nic-field-height,46px);padding:8px 34px 8px 38px;
       border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);
       background:#fff;color:var(--nic-ink);font:inherit;text-align:start;
      }
      .master-picker-input::-webkit-search-cancel-button{display:none}
      .master-picker-input:focus-visible{outline:2px solid var(--nic-green);outline-offset:1px}
      .master-picker-decoration{
       position:absolute;inset-inline-start:12px;top:50%;transform:translateY(-50%);
       width:18px;height:18px;pointer-events:none;color:var(--nic-muted,#526172);
      }
      .master-picker-decoration svg{display:block;width:100%;height:100%}
      .master-picker::after{
       content:'';position:absolute;inset-inline-end:13px;top:50%;transform:translateY(-70%);
       border-inline:5px solid transparent;border-top:6px solid currentColor;pointer-events:none;
      }
      .master-picker:has([aria-expanded=true])::after{transform:translateY(-70%) rotate(180deg)}
      .master-picker-list{
       position:absolute;inset-inline:0;top:calc(100% + 3px);z-index:10;
       box-sizing:border-box;max-height:min(300px,40vh);overflow:auto;
       margin:0;padding:4px 0;list-style:none;background:#fff;color:var(--nic-ink);
       border:1px solid var(--nic-border);border-radius:var(--nic-radius,12px);box-shadow:0 5px 16px #17203324;
      }
      .master-picker-list[hidden]{display:none!important}
      .master-picker-list > li{padding:9px 12px;overflow-wrap:anywhere;line-height:1.35}
      .master-picker-list > [role=option]{cursor:pointer}
      .master-picker-list > [role=option],.master-picker-list > [role=option]:is(:hover,.is-active,[aria-selected=true]){
       background:transparent;color:inherit;font-weight:inherit;text-decoration:none;box-shadow:none;
      }
      .master-picker[data-keyboard-navigation] .master-picker-list > .is-active{
       outline:1px dotted currentColor;outline-offset:-3px;
      }
      .master-picker-empty{color:var(--nic-muted,#526172)}
      .object-overview-group{border:0;background:transparent;overflow:visible}
      #objectOverview{padding:0;border:0;background:transparent;box-shadow:none}
      .master-list-button{
       display:flex;align-items:center;justify-content:space-between;gap:12px;
       box-sizing:border-box;width:100%;min-height:46px;padding:8px 12px;
       border:0;border-bottom:1px solid var(--nic-border);border-radius:0;
       background:transparent;color:var(--nic-ink);font:inherit;text-align:start;cursor:pointer;
      }
      .master-list-button > span:first-child{min-width:0;overflow-wrap:anywhere}
      #objectOverview .master-list-button > span:first-child{font-weight:700}
      .master-list-button,.master-list-button:is(:hover,:active,:focus-visible){
       background:transparent;box-shadow:none;filter:none;transform:none;text-decoration:none;
      }
      .master-list-button > span:first-child,.master-list-button:hover > span:first-child{text-decoration:none}
      .master-list-button > svg{width:22px;height:22px;flex:none;color:var(--nic-green)}
      .unit-building-group{border:0;border-radius:0;background:transparent}
      .unit-building-group > summary,.unit-building-group > summary:hover,.unit-building-group[open] > summary{
       background:transparent;border-radius:0;border-bottom:1px solid var(--nic-border);
      }
      .unit-building-group > .table{display:table;width:100%;margin:0;border-collapse:collapse}
      .unit-building-group > .table tbody{display:table-row-group}
      .unit-building-group > .table tbody tr{display:table-row;padding:0;border:0}
      .unit-building-group > .table tbody td{display:table-cell;padding:0;border:0;min-width:0}
      .unit-building-group > .table tbody .master-list-button{padding-inline:12px}
      .unit-building-group > .table tbody td.muted{padding:12px}
      @media(max-width:700px) and (orientation:portrait){
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading){padding:12px}
       :is(#objectEntryBody,#unitEntryBody){padding:4px 12px 12px}
       .master-selection{grid-template-columns:minmax(0,1fr);gap:4px}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])){
        display:grid;grid-template-columns:minmax(0,1fr) max-content max-content;gap:4px 6px;align-items:start;
       }
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > div:first-child{display:contents}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) h3{grid-column:1;grid-row:1;align-self:center;margin:0;hyphens:none;overflow-wrap:normal}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) .muted{grid-column:1/-1;grid-row:2;margin:0;hyphens:none;overflow-wrap:normal}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .editor-preparation-actions{grid-column:2;grid-row:1;align-self:center;gap:2px}
       :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{grid-column:3;grid-row:1;align-self:center;margin-inline-start:8px;min-width:36px}
       :is(#objectDetailPanel,#unitEntryCard) .editor-preparation-button{width:44px;min-width:44px;height:44px;min-height:44px}
       #objectDetailPanel .object-name-row{grid-template-columns:minmax(0,1fr);gap:10px}
       #objectDetailPanel .object-name-row:has(.object-unit-link:not([hidden])){border-top:1px solid var(--nic-border);padding-top:8px}
       #objectDetailPanel .object-name-row > .field{grid-row:2}
       #objectDetailPanel .object-name-row:has(.object-unit-link[hidden]) > .field{grid-row:1}
       .object-unit-link{grid-row:1;justify-self:end;min-height:32px;font-size:var(--nic-subtext-font-size,14px);text-decoration:none}
       .object-unit-link::before{content:'+';font-size:20px;margin-inline-end:6px}
       .object-unit-link:hover{text-decoration:none}
       @media(max-width:480px){:is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) h3{grid-column:1/-1;grid-row:1} :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) .muted{grid-row:2} :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .editor-preparation-actions{grid-row:3;grid-column:1/3;justify-self:end} :is(#objectDetailPanel,#unitEntryCard) > :is(.split,.entry-heading):has(.editor-preparation-actions:not([hidden])) > .entry-toggle{grid-row:3;grid-column:3}}
       .unit-building-group > .table,.unit-building-group > .table tbody,.unit-building-group > .table tbody tr,
       .unit-building-group > .table tbody td{display:block;width:100%}
      }
    `;

    if (!document.getElementById('settlement-print-style')) {
      const printStyle = document.createElement('style');
      printStyle.id = 'settlement-print-style';
      printStyle.textContent = `
        @media screen {
          html[data-nic-page="settlement"] body.nic-content-active:not(.nic-legal-open):not(.nic-admin-open):has(#nicContentView > [data-settlement]) :is(footer,.footer,.app > .footer-note):not(:has([data-settlement])) {display:none!important}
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
      if (!host.querySelector('[data-settlement-start-error]')) {
        const notice = document.createElement('p');
        notice.dataset.settlementStartError = '';
        notice.setAttribute('role','alert');
        notice.textContent = 'Die Nebenkostenabrechnung konnte nicht geöffnet werden. Bitte versuche es erneut.';
        host.append(notice);
      }
      return;
    }
    savedWorkspace = workspace;
    placeWorkspace(host, workspace);
    if(privateSettlementStore){
      storageNotice=document.createElement('section');storageNotice.setAttribute('role','status');storageNotice.setAttribute('aria-live','polite');storageNotice.style.cssText='padding:8px 12px;font-size:var(--nic-subtext-font-size);';
      const msg=document.createElement('span');msg.dataset.storageMessage='';const retry=document.createElement('button');retry.type='button';retry.textContent='Speicherung erneut versuchen';retry.className='btn settlement-highlight';retry.style.margin='12px 0 0 12px';retry.addEventListener('click',()=>privateSettlementStore?.flush().catch(()=>{}));storageNotice.append(msg,retry);root.prepend(storageNotice);
      renderStorageStatus(privateSettlementStore.failed?'error':privateSettlementStore.unsaved?'pending':'saved',privateSettlementStore.failed);
    }
    const resizeWorkspace=()=>{if(workspace.isConnected){const top=Math.max(0,host.getBoundingClientRect().top+window.scrollY);host.style.setProperty('--settlement-top',top+'px');const shell=root.querySelector('.shell');if(shell){const shellTop=Math.max(0,shell.getBoundingClientRect().top+window.scrollY);shell.style.minHeight=Math.max(0,window.innerHeight-shellTop)+'px';}}};
    resizeWorkspace();requestAnimationFrame(resizeWorkspace);window.addEventListener('resize',resizeWorkspace);
    window.NICInitialLayout?.ready?.then(resizeWorkspace);
    const layoutObserver=new ResizeObserver(resizeWorkspace);const hero=document.querySelector('.app>.hero');if(hero)layoutObserver.observe(hero);
    if (mode === 'manuell' && settlementAccess('manual')==='all') {
      const layoutReady = window.NICInitialLayout?.ready;
      startManual(!layoutReady);
      // After layout readiness, focus the existing step without restarting the flow.
      layoutReady?.then(() => {
        if (workspace.isConnected && document.activeElement === document.body && root.querySelector('[data-panel="1"].active')) {
          const heading=root.querySelector('[data-panel="1"] .step-heading h3');
          heading?.focus({preventScroll:true});heading?.scrollIntoView({block:'center'});
        }
      });
    }
  }
  function boot() {
    mount();
    window.addEventListener('nic-route-changed', mount);
    window.addEventListener('nic-settings-updated', mount);
    window.addEventListener('nic-auth-changed',()=>{
      if(storageReady&&(window.NICAccess?.user?.id||null)!==storageOwner){
        if(privateSettlementStore?.unsaved)settlementNotice('Nicht bestätigte Änderungen können beim Kontowechsel verloren gehen.');
        privateSettlementStore?.close();savedWorkspace?.remove();savedWorkspace=null;
        location.reload();return;
      }
      mount();
    });
    window.addEventListener('beforeunload',event=>{if(privateSettlementStore?.unsaved){event.preventDefault();event.returnValue='';}});
    window.addEventListener('popstate',()=>{if(savedWorkspace?.isConnected&&!new URLSearchParams(location.search).has('modus'))location.reload();else mount();});
    new MutationObserver(mount).observe(document.body, {childList: true, subtree: true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once: true});
  else boot();
})();

