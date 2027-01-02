(() => {
  'use strict';
  const prefix = 'nic-settlement-demo-v1:';
  const selection = prefix + 'active';
  const guest = 'guest';
  const assetBase = new URL('.',document.currentScript?.src||location.href);
  let owner, ownerRole, initialized = false, initialization, handleChange;
  let activeStore, changing = false, publishedTemplate=null;
  const account = () => window.NICAccess?.user?.id == null ? guest : String(window.NICAccess.user.id);
  const scopeKey = id => prefix + (id === guest ? guest : 'account:' + encodeURIComponent(id));
  const role = () => window.NICAccess?.user?.role || '';
  const adminDemo = () => role() === 'admin';
  // The administrator starts in the same demo as every other user. An
  // explicit opt-out selects an independent, empty local test workspace.
  const testSelected = id => id!==guest && id===account() && adminDemo() && sessionStorage.getItem(selection)==='test:'+id;
  const selected = id => id === guest || (id===account() && adminDemo() ? !testSelected(id) : sessionStorage.getItem(selection) === id);
  const testScopeKey = id => prefix + 'test:account:' + encodeURIComponent(id);

  const draftKey='nic-settlement-draft-v1', archiveKey='nic-settlement-archive-v1';
  const optionalTemplateKeys=['nic-settlement-statistics-v1','nic-settlement-heating-catalog-v1'];
  const emptyDraft=()=>({modelVersion:2,contactVersion:1,contacts:{},objects:[],units:[],leases:[],fields:{},rows:[]});
  // Only a dedicated demo store can be published. Never read the ordinary
  // account state, uploaded document databases, mail settings or raw import logs.
  function publicationSnapshot(){
    const access=window.NICAccess,preview=access?.enabled===false;
    if(!access||(!preview&&access.user?.role!=='admin'))throw Error('Administrator-Anmeldung erforderlich.');
    const id=preview?guest:account();
    if(!preview&&id===guest)throw Error('Administrator-Anmeldung erforderlich.');
    if(!preview&&testSelected(id))throw Error('Aktiviere zuerst den Demo-Modus. Eigene lokale Testdaten können nicht als Demodaten veröffentlicht werden.');
    if(activeStore?.key===scopeKey(id))activeStore.assertCurrent();
    const raw=localStorage.getItem(scopeKey(id));
    if(!raw)throw Error('Öffne zuerst den Demo-Modus und speichere deine Beispieldaten.');
    const snapshot=JSON.parse(raw),values=snapshot.values||{};
    const draft=values[draftKey]?JSON.parse(values[draftKey]):emptyDraft();
    if(!draft||draft.modelVersion!==2||!Array.isArray(draft.objects)||!Array.isArray(draft.units)||
       !Array.isArray(draft.leases)||!draft.contacts||Array.isArray(draft.contacts))throw Error('Die Demo-Stammdaten sind nicht vollständig migriert.');
    const cleanRows=rows=>(rows||[]).map(row=>{
      if(!Array.isArray(row))throw Error('Ungültige Kostenposition.');
      const [block,values,flags,timing]=row;
      if(!Array.isArray(values))throw Error('Ungültige Kostenposition.');
      const marks=Array.isArray(flags)?flags:[];
      if(!timing)return [block,values,marks];
      const {ocrOriginal,ocrInitial,...clean}=timing;
      return [block,values,marks,clean];
    });
    draft.ocrImportAudit=null;
    // Working follow-up drafts are private to the demo session, not a published demo template.
    delete draft.followUpDrafts;delete draft.activeFollowUpId;
    draft.rows=cleanRows(draft.rows);
    const archive=JSON.parse(values[archiveKey]||'[]').map(record=>{
      const {history,mailConfirmations,sentTo,attachmentSignature,pdfId,editData,...recordFields}=record;
      const cleanEdit=editData?{...editData,rows:cleanRows(editData.rows)}:undefined;
      if(cleanEdit)delete cleanEdit.ocrVerification;
      // Seed reports use the normal renderer, and other complete reports are
      // rebuilt from their structured snapshot. No original PDF is published.
      const seeded=/^demo-archive-[02]-20(?:23|24|25)(?:-|$)/.test(record.id||'')&&!record.report&&!!cleanEdit?.master;
      if(!seeded&&!record.report)throw Error('Eine Abrechnung ist nicht als Vorschau gespeichert. Bitte erstelle sie erneut oder lösche sie im Demo-Modus.');
      if(record.leaseId&&record.report&&(!Array.isArray(record.letter)||!record.letter.length))
        throw Error('Eine Mieterabrechnung enthält kein Anschreiben. Bitte erstelle sie erneut.');
      const virtualPdf=seeded?(pdfId?.startsWith('demo-file-')?pdfId:'demo-file-'+record.id):'demo-file-published-'+record.id;
      return {...recordFields,...(cleanEdit?{editData:cleanEdit}:{}),pdfId:virtualPdf,
        sentBy:record.sentAt?'demo':null,demoPreview:true};
    });
    const output={[draftKey]:JSON.stringify(draft),[archiveKey]:JSON.stringify(archive)};
    for(const key of optionalTemplateKeys)if(typeof values[key]==='string')output[key]=values[key];
    return {values:output,counts:{contacts:Object.keys(draft.contacts).length,objects:draft.objects.length,units:draft.units.length,archive:archive.length}};
  }
  async function refreshPublishedTemplate(required=false){
    try{
      const data=await window.NICAccess?.demoTemplate?.();
      if(!data)return;
      if(!Number.isSafeInteger(data.revision)||data.revision<0||(data.revision>0&&(!data.values||
        typeof data.values[draftKey]!=='string'||typeof data.values[archiveKey]!=='string')))
        throw Error('Veröffentlichte Demodaten sind ungültig.');
      publishedTemplate=data.revision?data:null;
    }catch(error){if(required)throw error;}
  }

  // Correct old untouched seed addresses without resetting local demo edits or files.
  function refreshSeedAddresses(values, defaults, previousRevision) {
    const draftKey='nic-settlement-draft-v1',archiveKey='nic-settlement-archive-v1';
    const fresh=JSON.parse(defaults[draftKey]);
    const oldCities=['Hamburg-Eimsbüttel','Hamburg-Schnelsen','Norderstedt'];
    let changed=false;
    const syncFields=(fields, objectId, cityKey, nameKey)=>{
      if(!fields)return;
      const i=fresh.objects.findIndex(object=>object.id===objectId);
      if(i<0)return;
      const next=fresh.objects[i].fields,old=oldCities[i];
      if((i===2||previousRevision!==1)&&fields[nameKey]==='WEG Beispielhof '+old){fields[nameKey]=next.propertyName;changed=true;}
      if(previousRevision!==1&&i<2&&fields[cityKey]===old){fields[cityKey]=next.propertyCity;changed=true;}
    };
    const syncContacts=contacts=>{
      if(previousRevision===1)return;
      for(const id of ['demo-owner','demo-manager']){
        const contact=contacts?.[id],next=fresh.contacts[id];
        if(Array.isArray(contact)&&contact.slice(0,3).every((v,i)=>v===next[i])&&
           [5,6,7].every(i=>!String(contact[i]||'').trim())){
          for(const i of [5,6,7])contact[i]=next[i];
          changed=true;
        }
      }
    };
    const syncObject=object=>syncFields(object?.fields,object?.id,'propertyCity','propertyName');
    const syncDraftFields=(fields,objects)=>{
      if(!fields)return;
      const legacyIndex=oldCities.findIndex(city=>fields.objectName==='WEG Beispielhof '+city);
      const object=objects?.find(item=>item.id==='demo-object-'+legacyIndex);
      if(object)syncFields(fields,object.id,'objectCity','objectName');
    };
    const draft=values[draftKey]&&JSON.parse(values[draftKey]);
    if(draft){
      for(const object of draft.objects||[])syncObject(object);
      syncDraftFields(draft.fields,draft.objects);
      syncContacts(draft.contacts);
      if(changed)values[draftKey]=JSON.stringify(draft);
    }
    const beforeArchive=changed;
    changed=false;
    const records=values[archiveKey]&&JSON.parse(values[archiveKey]);
    if(Array.isArray(records)){
      for(const record of records){
        if(!/^demo-archive-[02]-20(?:23|24|25)(?:-|$)/.test(record.id||''))continue;
        syncFields(record,record.objectId,'objectCity','objectName');
        const edit=record.editData;
        if(!edit)continue;
        syncFields(edit.fields,record.objectId,'objectCity','objectName');
        syncContacts(edit.demoContacts);
        const master=typeof edit.master==='string'&&JSON.parse(edit.master);
        if(Array.isArray(master)){
          const before=JSON.stringify(master);
          syncObject(master[0]);
          if(JSON.stringify(master)!==before)edit.master=JSON.stringify(master);
        }
      }
      if(changed)values[archiveKey]=JSON.stringify(records);
    }
    return beforeArchive||changed;
  }

  // Before the tenant PDFs were introduced, the persisted demo contained only
  // six internal owner records. Upgrade just those unchanged synthetic seed
  // identities; never restore deleted entries from the newer archive, touch
  // a user-created report or overwrite an in-progress correction.
  function refreshSeedArchive(values, defaults) {
    const key='nic-settlement-archive-v1';
    const records=values[key]&&JSON.parse(values[key]);
    if(!Array.isArray(records))return;
    const examples=JSON.parse(defaults[key]);
    const identity=record=>JSON.stringify([record.year,record.unitId,record.leaseId||'',record.periodStart,record.periodEnd]);
    const known=new Set(records.map(identity));
    let changed=false;
    for(const example of examples.filter(record=>!record.leaseId)){
      const index=records.findIndex(record=>record.id===example.id);
      if(index<0)continue;
      const previous=records[index];
      const legacyPdf=example.objectId==='demo-object-0'?'demo-file-eimsbuettel':'demo-file-norderstedt';
      if(identity(previous)!==identity(example)||previous.objectId!==example.objectId||
         previous.savedAt!==example.savedAt||previous.editing||previous.report||
         !previous.editData?.master||previous.editData.demoContacts||
         (previous.pdfId&&previous.pdfId!==legacyPdf&&previous.pdfId!=='demo-file-'+previous.id))continue;
      // Preserve any deliberate delivery marking of the old owner record.
      const delivery=Object.fromEntries(['sentAt','sentTo','sentBy','mailConfirmations'].filter(key=>Object.hasOwn(previous,key)).map(key=>[key,previous[key]]));
      records[index]={...example,...delivery};
      changed=true;
      for(const tenant of examples.filter(record=>record.leaseId&&record.unitId===example.unitId&&record.year===example.year)){
        const key=identity(tenant);
        if(known.has(key)||records.some(record=>record.id===tenant.id))continue;
        records.push(tenant);known.add(key);
      }
    }
    // Historical stores with the newer PDFs but no sample delivery marking
    // also get the illustrative status, unless a user has changed it.
    for(const example of examples.filter(record=>record.sentAt)){
      const record=records.find(record=>record.id===example.id);
      if(!record||identity(record)!==identity(example)||record.savedAt!==example.savedAt||
         record.pdfId!==example.pdfId||record.editing||record.report||
         Object.hasOwn(record,'sentAt')||Object.hasOwn(record,'sentBy'))continue;
      record.sentAt=example.sentAt;
      record.sentBy=example.sentBy;
      changed=true;
    }
    if(changed)values[key]=JSON.stringify(records);
  }

  // The retired Mitbewohner role had no billing function. Remove only the
  // unchanged synthetic sample, not a deliberately edited demo contact or
  // any real account contact. The supported Untermieter example stays intact.
  function refreshSeedResidents(values) {
    const contactId='demo-resident', residentId='demo-resident-1';
    const isLegacyContact=contact=>Array.isArray(contact)&&
      contact[0]==='Mitbewohner'&&contact[1]==='Nola'&&contact[2]==='Demoberg'&&
      contact.slice(3).every((v,i)=>v==null||v===''||(i===14&&v===residentId));
    const isLegacyResident=r=>r?.id===residentId&&r.contactId===contactId&&
      r.role==='Mitbewohner'&&r.start==='2025-02-01'&&r.end===''&&
      Object.keys(r).every(key=>['id','contactId','role','start','end'].includes(key));
    const references=leases=>leases.flatMap(lease=>(lease.residents||[])
      .filter(r=>r.contactId===contactId||r.id===residentId).map(r=>[lease,r]));
    const clean=(directory,leases)=>{
      if(!isLegacyContact(directory?.[contactId])||!Array.isArray(leases)||
         leases.some(lease=>lease.tenantId===contactId)||
         references(leases).some(([lease,r])=>lease.id!=='demo-lease-a'||!isLegacyResident(r)))return false;
      delete directory[contactId];
      for(const lease of leases){
        if(!lease.residents?.some(isLegacyResident))continue;
        lease.residents=lease.residents.filter(r=>!isLegacyResident(r));
        if(!lease.residents.length)delete lease.residents;
      }
      return true;
    };
    const draft=values[draftKey]&&JSON.parse(values[draftKey]);
    if(draft&&clean(draft.contacts,draft.leases))values[draftKey]=JSON.stringify(draft);
    const records=values[archiveKey]&&JSON.parse(values[archiveKey]);
    if(!Array.isArray(records))return;
    let changed=false;
    for(const record of records){
      if(!/^demo-archive-[02]-20(?:23|24|25)(?:-|$)/.test(record.id||'')||record.editing||record.report)continue;
      const edit=record.editData;
      if(!edit?.demoContacts||typeof edit.master!=='string')continue;
      const master=JSON.parse(edit.master);
      if(!Array.isArray(master)||!clean(edit.demoContacts,master[2]))continue;
      edit.master=JSON.stringify(master);
      changed=true;
    }
    if(changed)values[archiveKey]=JSON.stringify(records);
  }

  // Upgrade only untouched built-in accounting examples. User-created,
  // edited, deleted or deliberately published demo records stay as they are.
  function refreshSeedAllocations(values, defaults, legacy) {
    const prior=JSON.parse(legacy[archiveKey]), next=JSON.parse(defaults[archiveKey]);
    const records=values[archiveKey]&&JSON.parse(values[archiveKey]);
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const allocationFields=['billingObjectArea','billingObjectUnits','billingObjectShare','billingUnitArea','billingUnitObjectArea','billingUnitShare'];
    const sameBasis=(a,b)=>a&&b&&allocationFields.every(key=>String(a[key])===String(b[key]));
    if(Array.isArray(records)){
      let changed=false;
      for(const record of records){
        const old=prior.find(r=>r.id===record.id),example=next.find(r=>r.id===record.id);
        if(!old||!example||record.editing||record.report||record.pdfId!==old.pdfId||
           ['objectId','unitId','leaseId','tenantId','year','periodStart','periodEnd','savedAt'].some(key=>record[key]!==old[key])||
           !same(record.editData?.rows,old.editData.rows)||!sameBasis(record.editData?.fields,old.editData.fields))continue;
        record.editData.rows=example.editData.rows;changed=true;
      }
      if(changed)values[archiveKey]=JSON.stringify(records);
    }
    const draft=values[draftKey]&&JSON.parse(values[draftKey]), oldDraft=JSON.parse(legacy[draftKey]), newDraft=JSON.parse(defaults[draftKey]);
    if(draft&&same(draft.rows,oldDraft.rows)&&same(draft.fields,oldDraft.fields)&&same(draft.ocrImportAudit,oldDraft.ocrImportAudit)){
      draft.rows=newDraft.rows;values[draftKey]=JSON.stringify(draft);
    }
  }

  function openStore(id, seed, storage = localStorage, test = false) {
    const key = test ? testScopeKey(id) : scopeKey(id);
    const ownerRoleAtOpen=role();
    const fresh = () => {
      const values=test?{[draftKey]:JSON.stringify(emptyDraft()),[archiveKey]:'[]'}:{...(publishedTemplate?.values||seed())};
      if(!test)refreshSeedResidents(values);
      return JSON.stringify({generation:crypto.randomUUID(),seedAddressRevision:2,seedArchiveRevision:1,seedResidentRevision:1,seedAllocationRevision:1,
        templateRevision:test?0:publishedTemplate?.revision||0,values});
    };
    let snapshot = storage.getItem(key);
    if (snapshot === null) {
      snapshot = fresh();
      storage.setItem(key, snapshot);
    }
    let data = JSON.parse(snapshot);
    if(!test&&(data.seedAddressRevision!==2||data.seedArchiveRevision!==1||data.seedResidentRevision!==1||data.seedAllocationRevision!==1)){
      const defaults=seed();
      if(data.seedAddressRevision!==2){refreshSeedAddresses(data.values,defaults,data.seedAddressRevision);data.seedAddressRevision=2;}
      if(data.seedArchiveRevision!==1){refreshSeedArchive(data.values,defaults);data.seedArchiveRevision=1;}
      if(data.seedResidentRevision!==1){refreshSeedResidents(data.values);data.seedResidentRevision=1;}
      if(data.seedAllocationRevision!==1){if(!data.templateRevision)refreshSeedAllocations(data.values,defaults,seed(true));data.seedAllocationRevision=1;}
      snapshot=JSON.stringify(data);
      storage.setItem(key,snapshot);
    }
    function assertOwner(){
      if(account()!==id||role()!==ownerRoleAtOpen||(test?!testSelected(id):!selected(id)))throw Error('Benutzerkonto oder Testumgebung gewechselt.');
    }
    function assertCurrent() {
      assertOwner();
      if (storage.getItem(key) !== snapshot) throw Error('Die Demo- oder Testdaten wurden in einem anderen Tab geändert. Bitte neu laden.');
    }
    function write(serialized) {
      assertCurrent();
      storage.setItem(key, serialized);
      snapshot = serialized;
      data = JSON.parse(serialized);
    }
    return {
      key,
      get database() { return 'nic-settlement-demo-files-v1-' + data.generation; },
      getItem(name) { assertOwner();return Object.hasOwn(data.values, name) ? data.values[name] : null; },
      setItems(entries) { write(JSON.stringify({...data, values: {...data.values, ...entries}})); },
      assertCurrent,
      reset() { if(test)throw Error('Eigene Testdaten werden nicht durch die Demo-Wiederherstellung gelöscht.');write(fresh()); }
    };
  }

  function seed(legacyAllocation=false) {
    const year = 2025;
    const examples = [
      ['Hamburg', '20255', '78', '3', 28500000, 850, 21000000],
      ['Hamburg', '22457', '62', '2', 19500000, 670, 0],
      ['Norderstedt', '22846', '105', '4', 34500000, 950, 25500000]
    ];
    const contacts = {
      'demo-owner':['Vermieter/in','Elin','Beispiel','','','Fiktiver Vermieterweg 12','20095','Hamburg'],
      'demo-manager':['Verwalter/in','Taro','Muster','','','Fiktive Verwaltungsgasse 8','20095','Hamburg'],
      'demo-a':['Mieter/in','Jona','Beispielfeld'],
      'demo-b':['Mieter/in','Kira','Musterhain'],
      'demo-c':['Mieter/in','Rika','Beispielbach'],
      'demo-d':['Mieter/in','Mika','Musterufer'],
      'demo-subtenant':['Untermieter','Juri','Beispielrain']
    };
    // The existing contact tuple stores the optional contract partner at index 16.
    contacts['demo-b'][16]={firstName:'Levin',lastName:'Musterhain'};
    const meters = (id,multiplier,missing = false) => [{
      id:'demo-meter-'+id,kind:'meter-cold-water',label:'Kaltwasser',number:'DEMO-'+id,location:'Hausanschluss',
      unit:'m³',installed:'2022-01-01',active:true,
      readings:[2023,2024,2025].filter(y=>!missing||y!==2025).map((y,i)=>({
        id:'demo-reading-'+id+'-'+y,date:y+'-12-31',value:String(multiplier*(i+1)),method:'Vor Ort',note:'Beispielwert'
      }))
    }];
    const objects = examples.map(([place, postal, area, , valueCents, , principalCents], i) => ({
      id:'demo-object-' + i, wg:i === 2, meters:meters('O'+i,245),
      heatingMaster:{supply:i===1?'floor':'central',energy:i===2?'heat-district':'heat-gas',
        water:i===1?'water-gas':'water-heating',technology:'',note:''},
      fields:{propertyName:'WEG Beispielhof ' + (i + 1) + ' ' + place, propertyPostal:postal, propertyCity:place,
        propertyStreet:'Demo-Hof ' + (i + 1), propertyArea:String(Number(area) * 5), propertyUnits:'5',
        propertyOwnershipShare:'1000', objectLandlord:'demo-owner', objectManager:'demo-manager', propertyBuildYear:String(1989 + i * 7)},
      financingProfile:{status:principalCents?'financed':'unfinanced',startYear:principalCents?2022:null,
        termMonths:principalCents?360:null,principalCents:principalCents||null,monthlyRateCents:principalCents?105000:null,
        monthlyInterestCents:principalCents?52500:null,annualDepreciationCents:Math.round(valueCents*.016)}
    }));
    // An additional realistic demo case exercises the current loan portfolio
    // without modifying the already familiar first object's financing.
    objects[2].financingProfile={status:'financed',annualDepreciationCents:Math.round(examples[2][4]*.016),loans:[
      {id:'demo-credit-2a',name:'Immobiliendarlehen',kind:'mortgage',start:'2022-01-01',end:'2024-12-31',termMonths:36,principalCents:20500000,specialRepaymentCents:null,
       undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,terms:[
        {id:'demo-credit-term-2a-2022',validFrom:'2022-01-01',monthlyRateCents:80000,monthlyInterestCents:42500}],annualValues:[]},
      {id:'demo-credit-2c',name:'Anschlussfinanzierung',kind:'refinancing',start:'2025-01-01',end:'2034-12-31',termMonths:120,principalCents:19150000,specialRepaymentCents:500000,
       undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,terms:[
        {id:'demo-credit-term-2a-2025',validFrom:'2025-01-01',monthlyRateCents:85000,monthlyInterestCents:42500}],annualValues:[]},
      {id:'demo-credit-2b',name:'Förderdarlehen',kind:'subsidized',start:'2022-01-01',end:'2051-12-31',termMonths:360,principalCents:5000000,specialRepaymentCents:null,
       undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,terms:[
        {id:'demo-credit-term-2b-2022',validFrom:'2022-01-01',monthlyRateCents:20000,monthlyInterestCents:10000}],annualValues:[]}
    ]};
    const units = objects.map((object,i) => ({
      id:'demo-unit-' + i, objectId:object.id, name:'WE ' + (i + 1), floor:'1. OG',
      area:examples[i][2], objectArea:examples[i][2], rooms:examples[i][3], share:'200/1000',
      meters:meters('E'+i,49,i===1)
    }));
    const leases = [['a',0,850,120,70],['b',1,670,95,0],['c',2,480,65,45],['d',2,470,65,45]]
      .map(([letter,i,rent,operatingCosts,heatingCosts]) => ({
        id:'demo-lease-' + letter, tenantId:'demo-' + letter, unitId:units[i].id, start:'2023-01-01', end:'',
        periods:[2023, 2025].map(y => ({id:'demo-terms-' + letter + '-' + y, validFrom:y+'-01-01',
          coldRent:String(rent-(y===2023?25:0)),operatingCosts:String(operatingCosts),heatingCosts:String(heatingCosts)}))
      }));
    leases[2].residents=[{id:'demo-resident-2',contactId:'demo-subtenant',role:'Untermieter',start:'2025-03-01',end:''}];
    // Postal address index 17 selects the existing tenancy/resident relationship.
    for (const lease of leases) {
      if(lease.tenantId!=='demo-a') contacts[lease.tenantId][17]=lease.id;
      for(const resident of lease.residents||[]) contacts[resident.contactId][17]=resident.id;
    }
    contacts['demo-a'][5]='Mustergasse 13';
    contacts['demo-a'][6]='22559';
    contacts['demo-a'][7]='Hamburg';
    const position = (block,label,amount) => [block,[label,'Direktzuordnung','','','',amount],[],{directImported:true}];
    const allocated = (i,block,label,amount,key) => {
      if(legacyAllocation||key==='Direktzuordnung')return position(block,label,amount);
      // The sample unit has 1/5 of the building area, 1/5 of all MEA,
      // one of five units, and 49 of 245 m³ of annual consumption.
      const basis={Wohnfläche:[objects[i].fields.propertyArea,units[i].area],MEA:['1000','200'],
        Wohneinheit:['5','1'],Verbrauch:['245','49']}[key];
      const total=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})
        .format(Number(amount.replace(/\./g,'').replace(',','.'))*5);
      return [block,[label,key,total,...basis,amount],[],key==='Verbrauch'?{method:'meter',manualFields:['base','share'],calculated:true}:{autoFields:['base','share'],calculated:true}];
    };
    const rows = i => [
      allocated(i,'umlagefaehig','Grundsteuer','250,00','Direktzuordnung'),
      allocated(i,'umlagefaehig','Wasser und Abwasser','480,00','Verbrauch'),
      allocated(i,'umlagefaehig','Müllabfuhr','180,00','Wohneinheit'),
      allocated(i,'umlagefaehig','Hausmeister','420,00','Wohnfläche'),
      allocated(i,'umlagefaehig','Gebäudeversicherung','320,00','MEA'),
      allocated(i,'umlagefaehig','Allgemeinstrom','90,00','Wohnfläche'),
      ...(i===1?[]:[position('umlagefaehig','Heizung und Warmwasser',i===2?'1.020,00':'780,00')]),
      allocated(i,'nicht_umlagefaehig','Verwaltungskosten','360,00','Wohneinheit'),
      allocated(i,'nicht_umlagefaehig','Instandhaltung und Reparaturen','245,00','MEA'),
      allocated(i,'nicht_umlagefaehig','Bankgebühren der WEG','24,00','MEA'),
      allocated(i,'ruecklage','Zuführung zur Erhaltungsrücklage','600,00','MEA')
    ];
    const fields = (i,y) => {
      const o=objects[i].fields,u=units[i];
      return {objectName:o.propertyName,objectStreet:o.propertyStreet,objectPostal:o.propertyPostal,
        objectCity:o.propertyCity,billingObjectArea:o.propertyArea,billingObjectUnits:o.propertyUnits,
        billingObjectShare:o.propertyOwnershipShare,billingBuildYear:o.propertyBuildYear,billingObjectLandlord:o.objectLandlord,
        billingObjectManager:o.objectManager,billingLandlord:o.objectLandlord,reviewUnit:u.name,unitLocation:u.floor,
        billingUnitArea:u.area,billingUnitObjectArea:u.objectArea,billingUnitShare:u.share,
        wizardYear:String(y),wizardFrom:y+'-01-01',wizardTo:y+'-12-31'};
    };
    const positionRows = (i,y) => rows(i).map(([block,values,flags,timing])=>{
      if(i!==2||block!=='umlagefaehig')return [block,values,flags,timing];
      const tenants=leases.filter(lease=>lease.unitId===units[i].id);
      const day=date=>Date.parse(date)/86400000;
      const weights=tenants.map(lease=>[
        JSON.stringify([units[i].id,lease.id,day(y+'-01-01'),day(y+'-12-31')]),50
      ]);
      if(!legacyAllocation&&values[1]==='Verbrauch')return [block,values,flags,{...timing,meter:Object.fromEntries(weights.map(([key])=>[key,'24,5']))}];
      return [block,values,flags,{...timing,wgWeights:Object.fromEntries(weights)}];
    });
    const archive = [2023,2024,year].flatMap(y => [0,2].map(i => ({
      id:'demo-archive-'+i+'-'+y, objectId:objects[i].id, unitId:units[i].id,
      year:String(y),objectName:objects[i].fields.propertyName,unit:units[i].name,periodStart:y+'-01-01',periodEnd:y+'-12-31',savedAt:(y+1)+'-02-01T12:00:00Z',
      tenantName:'Vermieter gesamt',pdfId:'demo-file-owner-'+i+'-'+y,
      editData:{fields:fields(i,y),rows:positionRows(i,y),demoContacts:contacts,
        master:JSON.stringify([objects[i],units[i],leases.filter(l=>l.unitId===units[i].id)]),
        payments:Object.fromEntries(leases.filter(l=>l.unitId===units[i].id).map(l=>{
          const terms=l.periods.findLast(p=>p.validFrom<=y+'-01-01');
          return [JSON.stringify([l.id,y+'-01-01',y+'-12-31']),new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(12*(Number(terms.operatingCosts)+Number(terms.heatingCosts)))];
        }))}
    })));
    const tenantArchive = archive.flatMap(record=>leases.filter(lease=>lease.unitId===record.unitId).map(lease=>{
      const contact=contacts[lease.tenantId];
      return {...record,id:record.id+'-'+lease.id,leaseId:lease.id,tenantId:lease.tenantId,
        tenantName:contact.slice(1,3).join(' '),
        pdfId:'demo-file-tenant-'+lease.id+'-'+record.year,
        // A simulated historical delivery of the WG statements; no mail is sent.
        ...(record.year===String(year)&&record.unitId===units[2].id?{sentAt:'2026-02-02T10:00:00Z',sentBy:'demo'}:{}),
        editData:{...record.editData,fields:{...record.editData.fields,tenantContact:lease.tenantId,tenantFrom:record.periodStart,tenantTo:record.periodEnd}}};
    }));
    return {
      'nic-settlement-draft-v1':JSON.stringify({
        contactVersion:1,modelVersion:2,objects,units,leases,contacts,fields:fields(1,year),
        rows:rows(1).map(row=>row[1][0]==='Hausmeister'?['umlagefaehig',['Hausmeister','','420,00','','',''],['key','result'],{}]:row),
        ocrImportAudit:{phase:'Vorbereiteter Beispielimport',imported:rows(1).length,reviewRequired:true,periodFrom:year+'-01-01',periodTo:year+'-12-31'}
      }),
      'nic-settlement-archive-v1':JSON.stringify([...archive,...tenantArchive])
    };
  }

  function makeButton(text, handler, className = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.onclick = handler;
    return button;
  }

  const demoTiles = {
    restore:{text:'Wiederherstellen',compact:['Daten','zurücksetzen'],path:'M3 10h5m-5 0V5m0 5 4-4a8 8 0 1 1 1 13'},
    exit:{text:'Demo beenden',compact:['Demo','beenden'],path:'M12 3H4v18h8m-3-9h12m-5-5 5 5-5 5'},
    admin:{text:'Adminportal',compact:['Adminportal'],path:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'},
    register:{text:'Kostenlos registrieren',compact:['Kostenlos','registrieren'],path:'M16 21H3v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2M12 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0M19 8v6m-3-3h6'},
    activate:{text:'Demo aktivieren',compact:['Demo','aktivieren'],path:'M4 3h8v18H4zM21 12H9m5-5-5 5 5 5'}
  };
  function decorateDemoTile(button, type, label){
    const tile=demoTiles[type],ns='http://www.w3.org/2000/svg';
    button.classList.add('nic-demo-tile','nic-demo-tile-'+type);
    button.setAttribute('aria-label',label);
    const icon=document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
    const path=document.createElementNS(ns,'path');path.setAttribute('d',tile.path);icon.append(path);
    const full=document.createElement('span');full.className='nic-demo-tile-label';full.textContent=tile.text;full.setAttribute('aria-hidden','true');
    const compact=document.createElement('span');compact.className='nic-demo-tile-compact';compact.setAttribute('aria-hidden','true');
    for(const word of tile.compact){const line=document.createElement('span');line.textContent=word;compact.append(line);}
    button.replaceChildren(icon,full,compact);
  }

  function bindDemoTileLayout(modal, buttons){
    // WebKit can leave nested top-layer dialog media rules stale on resize.
    // The local layout state changes with the viewport, including orientation
    // changes; nothing is bound after this particular dialog is closed.
    const compact=window.matchMedia('(max-width:540px)'),stack=window.matchMedia('(max-width:340px)');
    const sync=()=>{
      buttons.classList.toggle('nic-demo-tiles-compact',compact.matches&&!stack.matches);
      buttons.classList.toggle('nic-demo-tiles-stack',stack.matches);
    };
    sync();
    compact.addEventListener('change',sync);stack.addEventListener('change',sync);
    window.addEventListener('resize',sync);
    modal.addEventListener('close',()=>{
      compact.removeEventListener('change',sync);stack.removeEventListener('change',sync);
      window.removeEventListener('resize',sync);
    },{once:true});
  }

  function dialog(title, text, actions, hint) {
    const modal = document.createElement('dialog');
    modal.className = 'nic-auth-dialog nic-demo-dialog';
    modal.setAttribute('aria-label', title);
    const heading = document.createElement('h2');
    heading.textContent = title;
    const description = document.createElement('p');
    description.textContent = text;
    const buttons = document.createElement('div');
    buttons.className = 'nic-auth-actions';
    if(actions.every(action=>action[3])){buttons.classList.add('nic-demo-tile-actions');bindDemoTileLayout(modal,buttons);}
    for (const [label, action, primary, tile] of actions) {
      const button = makeButton(label, async () => {
        for (const item of buttons.children) item.disabled = true;
        try { await action(modal); }
        catch (error) {
          status.textContent = error.message;
          for (const item of buttons.children) item.disabled = false;
        }
      }, primary ? 'nic-demo-primary' : '');
      if(tile)decorateDemoTile(button,tile,label);
      buttons.append(button);
    }
    const status = document.createElement('p');
    status.setAttribute('role','status');
    const header = document.createElement('header');
    header.className = 'nic-demo-dialog-head';
    const close = makeButton('',()=>modal.close(),'nic-demo-close');
    close.dataset.nicPlainClose='';
    close.setAttribute('aria-label','Schließen');
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
    const cross=document.createElementNS('http://www.w3.org/2000/svg','path');
    cross.setAttribute('d','M6 6l12 12M18 6L6 18');cross.setAttribute('fill','none');cross.setAttribute('stroke','currentColor');
    cross.setAttribute('stroke-width','1.5');cross.setAttribute('stroke-linecap','round');icon.append(cross);close.append(icon);
    header.append(heading,close);
    modal.append(header,description,buttons);
    if (hint) {
      const note = document.createElement('p');
      note.className = 'nic-demo-registration-hint';
      note.textContent = hint;
      modal.append(note);
    }
    modal.append(status);
    modal.addEventListener('close',()=>modal.remove(),{once:true});
    modal.addEventListener('click',event=>{if(event.target===modal)modal.close();});
    document.body.append(modal);
    modal.showModal();
    return modal;
  }

  async function change(enable) {
    const id = account();
    if (id === guest || changing || !initialized || id !== owner) return;
    changing = true;
    try {
      await handleChange?.();
      if (account() !== id) throw Error('Das Benutzerkonto wurde gewechselt.');
      if (enable) {
        if(!adminDemo())sessionStorage.setItem(selection,id);
        else sessionStorage.removeItem(selection);
        const workspace=new URL('nebenkostenabrechnung/?modus=manuell',assetBase);
        if (!/\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(location.pathname)||!location.search.includes('modus=')||location.hash) {
          location.assign(workspace);
          return;
        }
      } else if(adminDemo()){
        sessionStorage.setItem(selection,'test:'+id);
        const workspace=new URL('nebenkostenabrechnung/?modus=manuell',assetBase);
        if(!/\/nebenkostenabrechnung(?:\/index\.html|\/)?$/.test(location.pathname)||!location.search.includes('modus=')||location.hash){location.assign(workspace);return;}
      } else sessionStorage.removeItem(selection);
      location.reload();
    } finally { changing = false; }
  }

  function store() {
    if (!initialized || owner !== account() || ownerRole!==role() || (!selected(owner)&&!testSelected(owner))) throw Error('Der lokale Demo- oder Testdatenspeicher ist nicht verfügbar.');
    return activeStore ??= openStore(owner, seed, localStorage, testSelected(owner));
  }

  function confirmReset() {
    if(!window.NICDemo.active)return;
    const id=account(),initialRole=role();
    const modal=dialog('Demo-Daten zurücksetzen?', 'Persönliche Daten bleiben unverändert.', [
      ['Wiederherstellen',async()=>{
        await refreshPublishedTemplate(true);
        if(account()!==id||role()!==initialRole||!window.NICDemo.active)throw Error('Benutzerkonto oder Testumgebung gewechselt.');
        const current=store(), database=current.database;
        current.reset();
        indexedDB.deleteDatabase(database);
        location.reload();
      },true]
    ]);
    modal.classList.add('nic-demo-reset');
    return modal;
  }

  function openDialog() {
    if (!window.NICDemo.active&&!window.NICDemo.testActive) return;
    const indicator=document.querySelector('.nic-demo-indicator:not([hidden])');
    if(!indicator)return;
    const test=window.NICDemo.testActive,title=test?'Test-Modus':'Demo-Modus';
    const existing=document.querySelector('dialog.nic-demo-dialog[open][aria-label="'+title+'"]');
    if(existing)return existing;
    const anonymous = owner === guest, administrator=adminDemo();
    const modal=test?dialog(title,'Eigene Testdaten bleiben ausschließlich in diesem Browser gespeichert. Sie sind von den Demodaten und echten Kundenkonten getrennt. Sie können alle Funktionen testen. Der E-Mail-Versand wird nur simuliert.',[
      ['Demo-Modus aktivieren',()=>change(true),true,'activate'],
      ['Zum Adminportal',()=>location.assign(new URL('#admin',assetBase).href),false,'admin']
    ]):dialog(title,anonymous ?
      'Sie befinden sich in einer Beispielumgebung. Testen Sie die Funktionen und verändern oder löschen Sie Daten nach Belieben. Abrechnungen können nur angesehen, nicht versendet, gedruckt oder heruntergeladen werden.' :
      administrator?'Sie testen mit denselben Beispieldaten wie andere Nutzer. Eigene lokale Testdaten bleiben unverändert. Sie können alle Funktionen testen. Der E-Mail-Versand wird nur simuliert.':
      'Sie befinden sich in der Demo-Umgebung. Ihre persönlichen Daten bleiben unverändert. Sie können die freigegebenen Funktionen testen. Der E-Mail-Versand wird nur simuliert.', [
        ['Demo-Daten wiederherstellen', modal=>{modal.close();confirmReset();},false,'restore'],
        anonymous ? ['Kostenlos registrieren', modal=>{modal.close();return window.NICAccess.login(false,true);},true,'register'] :
          ['Demo-Modus beenden', ()=>change(false),true,'exit'],
        ...(administrator?[['Zum Adminportal',()=>location.assign(new URL('#admin',assetBase).href),false,'admin']]:[])
      ],anonymous?'Nach der Registrierung starten Sie mit Ihrem eigenen, leeren Benutzerkonto.':'');
    indicator.setAttribute('aria-expanded','true');
    modal.addEventListener('close',()=>indicator.setAttribute('aria-expanded','false'),{once:true});
    return modal;
  }

  function init() {
    if (!initialization) initialization = (async () => {
      if (!window.NICAccess || document.body.hasAttribute('data-nic-admin-entry')) return;
      await window.NICAccess.init();
      owner = account(); ownerRole=role();
      initialized = true;
      if (owner !== guest && !testSelected(owner) && (adminDemo() || !selected(owner))) sessionStorage.removeItem(selection);
      const reloadForAccountChange = () => {
        sessionStorage.removeItem(selection);
        document.documentElement.inert = true;
        location.reload();
      };
      const authSignal = prefix + 'auth-change';
      window.addEventListener('nic-auth-changed', () => {
        if (owner === account() && ownerRole === role()) return;
        try { localStorage.setItem(authSignal,crypto.randomUUID()); } catch {}
        reloadForAccountChange();
      });
      window.addEventListener('storage',event=>{
        if(event.key===authSignal)reloadForAccountChange();
      });
      if (!selected(owner)&&!testSelected(owner)) return;
      const button = makeButton('',openDialog,'nic-demo-indicator');
      button.hidden=true;
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-expanded','false');
      const label=document.createElement('span');
      label.className='nic-demo-indicator-label';label.textContent=testSelected(owner)?'Test-Modus':'Demo-Modus';
      const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');
      arrow.setAttribute('viewBox','0 0 24 24');arrow.setAttribute('aria-hidden','true');arrow.setAttribute('focusable','false');
      arrow.classList.add('nic-demo-indicator-chevron');
      const chevron=document.createElementNS('http://www.w3.org/2000/svg','path');
      chevron.setAttribute('d','m6 9 6 6 6-6');chevron.setAttribute('fill','none');chevron.setAttribute('stroke','currentColor');
      chevron.setAttribute('stroke-width','2');chevron.setAttribute('stroke-linecap','round');chevron.setAttribute('stroke-linejoin','round');
      arrow.append(chevron);button.append(label,arrow);
      const settlementPath = new URL('nebenkostenabrechnung/',assetBase).pathname.toLowerCase();
      // Match the settlement workspace's phone-only navigation decision. Tablets,
      // including a narrow portrait tablet, retain the in-card arrangement.
      const phone = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent) || navigator.userAgentData?.mobile === true;
      const syncIndicator = () => {
        const path = location.pathname.toLowerCase();
        const route = document.documentElement.dataset.nicPage;
        const hash = location.hash.slice(1);
        const legal = /^(impressum|agbs|datenschutz|haftungsausschluss|widerruf|avv|cookie-hinweis)$/.test(hash);
        // The shared router may leave the settlement path in place for legal
        // and account/admin overlays. Neither belongs to the settlement tool.
        const card=document.getElementById('nicContentView');
        const workspace=card?.querySelector(':scope > [data-settlement]:not([hidden]):not([inert])');
        const mode=new URLSearchParams(location.search).get('modus');
        // The landing/picker is informational. Show the control only after a
        // valid entry mode has actually mounted the usable billing workspace.
        const visible = (path===settlementPath||path===settlementPath+'index.html'||path===settlementPath.slice(0,-1)) &&
          ['manuell','upload'].includes(mode) && Boolean(!card?.hidden && workspace?.shadowRoot?.querySelector('.shell')) &&
          (!route||route==='settlement') && !legal && !/^(?:admin(?:-|$)|account$)/.test(hash) &&
          !document.body.matches('.nic-legal-open,.nic-admin-open');
        let parent=document.body, slot='';
        if(!phone && visible && workspace.shadowRoot.querySelector('slot[name="nic-demo-indicator"]')){
          parent=workspace;slot='nic-demo-indicator';
        }
        const inline=visible&&!phone&&parent!==document.body;
        if(button.hidden===visible)button.hidden=!visible;
        button.classList.toggle('nic-demo-inline',inline);
        if(button.slot!==slot)button.slot=slot;
        document.documentElement.classList.toggle('nic-demo-active',visible);
        document.documentElement.classList.toggle('nic-demo-fixed',visible&&!inline);
        const destination=parent||document.body;
        if(button.parentElement!==destination || (inline&&destination.lastElementChild!==button))destination.append(button);
      };
      syncIndicator();
      // The route renderer can replace the landing card or asynchronously mount
      // the shadow workspace. Rehome the same button without duplicating it.
      const observer=new MutationObserver(syncIndicator);
      observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','inert']});
      // Only observe the route-bearing attributes, not class changes in every
      // editor; overlays can change the active view without altering the path.
      const routeObserver=new MutationObserver(syncIndicator);
      routeObserver.observe(document.body,{attributes:true,attributeFilter:['class']});
      routeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-nic-page']});
      window.addEventListener('nic-route-changed',syncIndicator);
      window.addEventListener('popstate',syncIndicator);
      window.addEventListener('hashchange',syncIndicator);
      window.addEventListener('storage',event=>{
        if(event.key === activeStore?.key && event.newValue !== event.oldValue){
          document.documentElement.inert = true;
          location.reload();
        }
      });
    })();
    return initialization;
  }

  window.NICDemo = {
    init, store, change, publicationSnapshot, openDialog, confirmReset,
    async prepare(){
      await init();
      if(!testSelected(owner)&&!activeStore&&!localStorage.getItem(scopeKey(owner)))await refreshPublishedTemplate();
      return store();
    },
    beforeChange(callback) { handleChange = callback; },
    get active() { return initialized && owner === account() && ownerRole===role() && selected(owner); },
    get testActive() { return initialized && owner===account() && ownerRole===role() && testSelected(owner); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',()=>init().catch(()=>{}),{once:true});
  else init().catch(()=>{});
})();
