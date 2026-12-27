'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const {migrateAccountExport}=require('./migrate_settlement_contacts.cjs');

const source=fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+fs.readFileSync('assets/immo-profitability.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const draftKey='nic-settlement-draft-v1';
const owner='fixture-owner';
const original={
 modelVersion:2,
 contacts:[['Mieter/in','Anna','Bestand']],
 objects:[{id:'house',fields:{propertyName:'Objekt',propertyUnits:'1',propertyStreet:'Musterweg 1',propertyCity:'Musterstadt'}}],
 units:[{id:'unit',objectId:'house',name:'Wohnung A'}],
 leases:[{id:'lease',unitId:'unit',tenantId:'0',start:'2025-01-01',end:'',periods:[{id:'98c3feba-a052-41e6-b72c-00bb6c81e5ca',validFrom:'2025-01-01',coldRent:'250',operatingCosts:'0',heatingCosts:'0'}]}],
 fields:{},references:{},rows:[],
};
const html='<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>';

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  let revision=1,state={values:{[draftKey]:JSON.stringify(original)}},migrations=0;
  const documentRequests=[];
  await page.exposeFunction('fixturePrivateData',(namespace,payload,expected,id)=>{
   assert.equal(namespace,'settlement-state');
   assert.equal(id,owner);
   if(payload==null)return {payload:state,revision};
   assert.equal(expected,revision);
   const previous=JSON.parse(state.values[draftKey]).contacts;
   const current=JSON.parse(payload.values[draftKey]).contacts;
   const removed=Object.keys(previous).filter(key=>!Object.hasOwn(current,key));
   const deletedContacts=[...new Set([...(state.deletedContacts||[]),...removed])];
   const deletedMasterRecords=state.deletedMasterRecords||{};
   state={...payload,deletedContacts,deletedMasterRecords};
   return {ok:true,revision:++revision,deletedContacts,deletedMasterRecords};
  });
  await page.exposeFunction('fixtureMigrate',(expected,id)=>{
   assert.equal(expected,revision);
   assert.equal(id,owner);
   state=migrateAccountExport({
    format:'neustart-immocheck-account-export-v1',
    data:[{namespace:'settlement-state',payload:state}],documents:[],
   }).data[0].payload;
   migrations++;
   return {ok:true,applied:true,changeRequired:true,revision:++revision};
  });
  let documents;
  const objectDocuments=new Map(),deletedObjectDocuments=new Set();
  const deletedDocuments=new Set();
  await page.exposeFunction('fixturePrivateDocuments',(kind,action,body,id)=>{
   assert.equal(id,owner);
   if(kind==='objectdocs'){
    if(action==='list')return body.objectId===undefined?{keys:[...objectDocuments.keys()]}:
     {records:[...objectDocuments.values()].filter(item=>item.value.objectId===body.objectId).map(item=>item.value)};
    if(action==='get')return {record:objectDocuments.get(body.key)??null};
    if(action==='check-deleted')return {keys:body.keys.filter(key=>deletedObjectDocuments.has(key))};
    assert.equal(action,'write');
    for(const op of body.operations){
     if(op.action==='delete'){if(objectDocuments.delete(op.key))deletedObjectDocuments.add(op.key);continue;}
     assert.equal(op.action,'add');
     assert.equal(op.field,'blob');assert.equal(op.mime,'application/pdf');
     assert(draft().objects.some(object=>object.id===op.value.objectId),'PDF belongs to a saved object');
     assert(!objectDocuments.has(op.key)&&!deletedObjectDocuments.has(op.key));
     objectDocuments.set(op.key,op);
    }
    return {ok:true};
   }
   assert.equal(kind,'contactdocs');
   documentRequests.push(action);
   const contactId=JSON.parse(state.values[draftKey]).leases[0]?.tenantId;
   const fixture=(key,name,mime,contents)=>({value:{id:key,contactId,name,createdAt:'2026-12-19T13:00:00Z'},
    binary:Buffer.from(contents).toString('base64'),field:'blob',mime});
   documents??=new Map([
    ['fixture-doc',fixture('fixture-doc','fixture.txt','text/plain','fixture content')],
    ['fixture-pdf',fixture('fixture-pdf','fixture.pdf','application/pdf','%PDF-1.4 fixture')],
   ]);
   if(action==='list')return body.contactId===undefined?{keys:[...documents.keys()]}:
    {records:[...documents.values()].filter(item=>item.value.contactId===body.contactId).map(item=>item.value)};
   if(action==='get')return {record:documents.get(body.key)??null};
   if(action==='check-deleted')return {keys:body.keys.filter(key=>deletedDocuments.has(key))};
   assert.equal(action,'write');
   for(const op of body.operations){
    if(op.action==='delete'){if(documents.delete(op.key))deletedDocuments.add(op.key);continue;}
    assert.equal(op.action,'add');
    assert(!documents.has(op.key)&&!deletedDocuments.has(op.key),'ZIP did not submit the revoked ID');
    documents.set(op.key,op);
   }
   return {ok:true};
  });
  await page.addInitScript(id=>{
   window.NICAccess={
    enabled:true,user:{id},settlementContactMigrationReady:true,
    init:async()=>true,refresh:async()=>true,authorize:async()=>({ok:true}),
    privateData:(...args)=>window.fixturePrivateData(...args),
    privateDocuments:(...args)=>window.fixturePrivateDocuments(...args),
    migrateSettlementContacts:(...args)=>window.fixtureMigrate(...args),
   };
  },owner);
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:html}));
  const draft=()=>JSON.parse(state.values[draftKey]);
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.equal(migrations,1);
  const oldId=draft().leases[0].tenantId;
  assert.match(oldId,/^[a-f0-9-]{36}$/);
  assert.deepEqual(draft().contacts[oldId],original.contacts[0]);
  await page.locator('.tabs > [data-page="kontakte"]').click();
  await page.locator('#addContact').click();
  const newLeasePanel=page.locator('#contactLeasePanel');
  assert.equal(await newLeasePanel.isVisible(),false);
  await page.locator('#settlementContactField0').selectOption({label:'Mieter/in'});
  assert.equal(await newLeasePanel.isVisible(),true);
  assert.equal(await newLeasePanel.evaluate(el=>el.open),true);
  const directLease=newLeasePanel.getByRole('button',{name:'+ Hauptmietverhältnis hinzufügen',exact:true});
  await directLease.click();
  await page.getByText('Bitte Kontaktrolle und Namen eingeben.',{exact:true}).waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(Object.keys(draft().contacts).length,1,'Incomplete contact is not stored');
  await page.locator('#settlementContactField0').selectOption({label:'Vermieter/in'});
  assert.equal(await newLeasePanel.isVisible(),false);
  await page.locator('#settlementContactField0').selectOption({label:'Mieter/in'});
  await page.locator('#settlementContactField1').fill('Clara');
  await page.locator('#settlementContactField2').fill('Neu');
  await directLease.click();
  const firstLeaseDialog=page.locator('dialog[open]');
  await firstLeaseDialog.getByRole('heading',{name:'Hauptmietverhältnis hinzufügen'}).waitFor();
  await firstLeaseDialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await firstLeaseDialog.waitFor({state:'detached'});
  assert.equal(await newLeasePanel.isVisible(),true);
  assert.equal(await newLeasePanel.evaluate(el=>el.open),true);
  assert.equal(await page.getByRole('button',{name:'Änderungen speichern',exact:true}).isVisible(),true);
  await page.locator('#contactOverview').getByRole('button',{name:/Clara Neu/}).waitFor();
  await page.waitForLoadState('networkidle');
  const current=draft(),newId=Object.keys(current.contacts).find(id=>id!==oldId);
  assert.match(newId,/^[a-f0-9-]{36}$/);
  assert.equal(current.contacts[newId][1],'Clara');
  assert.equal(current.leases[0].tenantId,oldId);
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.equal(migrations,1);
  assert.equal(draft().contacts[newId][1],'Clara');
  await page.locator('.tabs > [data-page="kontakte"]').click();
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  const addPartner=page.getByRole('button',{name:'＋ Weitere Mitmieter (optional)',exact:true});
  await addPartner.click();
  await page.locator('#contractPartnerFirst').fill('Lisien');
  await page.locator('#contractPartnerLast').fill('Schmitz');
  const saveChanges=page.getByRole('button',{name:'Änderungen speichern',exact:true});
  await saveChanges.click();
  const jointContact=page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand & Lisien Schmitz/});
  await jointContact.waitFor();
  await page.waitForLoadState('networkidle');
  assert.deepEqual(draft().contacts[oldId][16],{firstName:'Lisien',lastName:'Schmitz'});
  assert.equal(draft().leases[0].tenantId,oldId);
  assert.equal(Object.keys(draft().contacts).length,2);
  await page.reload();
  await page.locator('.tabs > [data-page="kontakte"]').click();
  await jointContact.click();
  for(const width of [390,768,1440]){
   await page.setViewportSize({width,height:1000});
   for(const selector of ['#contractPartnerFirst','#contractPartnerLast']){
    const field=await page.locator(selector).boundingBox();
    assert(field&&field.x>=0&&field.x+field.width<=width,'Contract partner field fits the viewport');
   }
  }
  assert.equal(await page.locator('#contractPartnerLast').inputValue(),'Schmitz');
  await page.getByRole('button',{name:'Mitmieter entfernen',exact:true}).click();
  await saveChanges.click();
  await jointContact.waitFor({state:'detached'});
  await page.waitForLoadState('networkidle');
  assert.equal(draft().contacts[oldId][16],null);
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactEntryBody details').filter({has:page.getByText('Dokumente',{exact:true})}).locator('summary').click();
  const attached=page.locator('#contactDocumentList').getByRole('button',{name:/^fixture\.txt ·/});
  await attached.waitFor();
  assert.ok(documentRequests.length&&documentRequests.every(action=>action==='list'));
  const [document]=await Promise.all([page.waitForEvent('download'),attached.click()]);
  assert.equal(fs.readFileSync(await document.path(),'utf8'),'fixture content');
  assert.equal(documentRequests.filter(action=>action==='get').length,1);

  await page.locator('.settings-gear').click();
  await page.locator('.settings-menu > summary').click();
  await page.locator('[data-section-option="datenexport"]').click();
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="master"]').click()]);
  const earlierWorkbook={name:file.suggestedFilename(),mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:fs.readFileSync(await file.path())};
  async function checkImportActions(panel,cancelName,applyName){
   const row=panel.locator('.import-action-row');
   await row.getByRole('button',{name:cancelName,exact:true}).waitFor({state:'visible'});
   await row.getByRole('button',{name:applyName,exact:true}).waitFor({state:'visible'});
   // A viewport change can reflow the grid and scroll the document between
   // independent boundingBox RPCs. Measure all three elements in one frame,
   // after the responsive resize handlers have run, without relaxing geometry.
   const {bounds,cancel,apply}=await row.evaluate(async(el,{cancelName,applyName})=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const buttons=[...el.querySelectorAll('button')];
    const rect=node=>{
     if(!node||!node.getClientRects().length)return null;
     const r=node.getBoundingClientRect();
     return {x:r.x,y:r.y,width:r.width,height:r.height};
    };
    const byName=name=>buttons.find(button=>button.textContent.trim()===name);
    return {bounds:rect(el),cancel:rect(byName(cancelName)),apply:rect(byName(applyName))};
   },{cancelName,applyName});
   const geometry=JSON.stringify({bounds,cancel,apply});
   assert.ok(bounds&&cancel&&apply,'Both import actions visible '+geometry);
   assert.ok(Math.abs(cancel.y-apply.y)<1,'Cancel and apply use the same row '+geometry);
   assert.ok(Math.abs(cancel.x-bounds.x)<1,'Cancel aligns left '+geometry);
   assert.ok(Math.abs(apply.x+apply.width-(bounds.x+bounds.width))<1,'Apply aligns right '+geometry);
   assert.ok(cancel.x+cancel.width<apply.x,'Buttons do not overlap '+geometry);
  }
  await page.locator('[data-export-pdfs="master"]').check();
  const [zip]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="master"]').click()]);
  const earlierZip={name:zip.suggestedFilename(),mimeType:'application/zip',buffer:fs.readFileSync(await zip.path())};
  await page.locator('.settings-dialog .settings-close').click();
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  const deletePdf=page.getByRole('button',{name:'fixture.pdf löschen',exact:true});
  await deletePdf.waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await deletePdf.click();
  await deletePdf.waitFor({state:'detached'});
  assert(deletedDocuments.has('fixture-pdf'));
  await page.locator('.tabs > [data-page="abrechnung"]').evaluate(el=>el.click());
  await page.locator('#wegUploadInput').setInputFiles(earlierZip);
  let takePdf=page.getByRole('button',{name:'Stammdaten und PDFs übernehmen',exact:true});
  await takePdf.waitFor();
  await page.setViewportSize({width:320,height:900});
  await checkImportActions(page.locator('.table-import-panel'),'Abbrechen','Stammdaten und PDFs übernehmen');
  await page.setViewportSize({width:1440,height:1000});
  page.once('dialog',dialog=>dialog.dismiss());
  await takePdf.click();
  await page.getByText('1 gelöschte Dokumente übersprungen.',{exact:false}).last().waitFor();
  assert.equal(documents.has('fixture-pdf'),false);
  assert.equal(documents.size,1);
  // A second application of the old ZIP offers an explicitly fresh ID.
  await page.locator('#wegUploadInput').setInputFiles(earlierZip);
  takePdf=page.getByRole('button',{name:'Stammdaten und PDFs übernehmen',exact:true});
  await takePdf.waitFor();
  page.once('dialog',dialog=>dialog.accept());
  await takePdf.click();
  await page.getByText(/1 PDF-Anhänge zugeordnet/).waitFor();
  assert.equal(documents.has('fixture-pdf'),false);
  assert.equal(documents.size,2);
  const [newDoc]=[...documents.keys()].filter(key=>key!=='fixture-doc');
  assert.match(newDoc,/^[a-f0-9-]{36}$/);

  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Clara Neu/}).click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#contactEntryBody .editor-delete').click();
  await page.locator('#contactOverview').getByRole('button',{name:/Clara Neu/}).waitFor({state:'detached'});
  assert.deepEqual(state.deletedContacts,[newId]);
  assert.equal(Object.hasOwn(draft().contacts,newId),false);

  await page.locator('.tabs > [data-page="abrechnung"]').evaluate(el=>el.click());
  await page.locator('#wegUploadInput').setInputFiles(earlierWorkbook);
  const warning=page.getByText('Der gelöschte Kontakt „Clara Neu“ und seine verknüpften Importzeilen werden übersprungen.');
  await warning.waitFor();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText('Keine Änderungen ausgewählt.').waitFor();
  assert.equal(Object.keys(draft().contacts).length,1);
  await page.getByRole('button',{name:'Kontakt neu anlegen',exact:true}).click();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText(/1 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const restoredId=Object.keys(draft().contacts).find(id=>id!==oldId);
  assert.notEqual(restoredId,newId);
  assert.equal(draft().contacts[restoredId][1],'Clara');
  assert.deepEqual(state.deletedContacts,[newId]);

  // Compare a real exported workbook against changed fields on desktop and phone.
  const changed=draft();
  changed.objects[0].fields.propertyStreet='Teststraße 987';
  changed.objects[0].fields.propertyCity='Teststadt';
  state={...state,values:{...state.values,[draftKey]:JSON.stringify(changed)}};
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('#wegUploadInput').setInputFiles(earlierWorkbook);
  const review=page.locator('.table-import-panel');
  const all=review.getByRole('checkbox',{name:'Alle auswählen',exact:true});
  await all.waitFor();
  const individual=review.locator('.master-import-choice:not(.master-import-choice-all) input');
  assert.equal(await individual.count(),2);
  for(const width of [1440,768,390,320]){
   await page.setViewportSize({width,height:900});
   const geometry=await review.locator('.master-import-choice').evaluateAll(labels=>labels.map(label=>{
    const check=label.querySelector('input').getBoundingClientRect();
    const text=document.createRange();text.selectNodeContents(label.querySelector('span'));
    return [check.right,check.left,text.getBoundingClientRect().right,label.firstElementChild.tagName];
   }));
   for(const [right,left,textRight,first] of geometry){
    assert.ok(Math.abs(right-geometry[0][0])<1,'Checkboxes share right edge at '+width+'px');
    assert.ok(left-textRight>=7,'Text stays left of checkbox at '+width+'px');
    assert.equal(first,'SPAN');
   }
   assert.ok(geometry[0][0]<=width,'Checkboxes fit the viewport at '+width+'px');
   await checkImportActions(review,'Abbrechen','Auswahl übernehmen');
  }
  await review.getByText('Alle auswählen',{exact:true}).click();
  assert.deepEqual(await individual.evaluateAll(checks=>checks.map(check=>check.checked)),[true,true]);
  await individual.first().uncheck();
  assert.equal(await all.evaluate(check=>check.indeterminate),true);
  await checkImportActions(review,'Abbrechen','Auswahl übernehmen');
  await page.setViewportSize({width:1440,height:1000});
  await review.getByRole('button',{name:'Abbrechen',exact:true}).click();

  state={...state,values:{...state.values,[draftKey]:JSON.stringify({...draft(),objects:[],units:[],leases:[]})},
   deletedMasterRecords:{objects:['house'],units:['unit'],leases:['lease']}};
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('#wegUploadInput').setInputFiles(earlierWorkbook);
  await page.getByText('3 gelöschte Stammdatensätze und ihre abhängigen Importzeilen werden übersprungen.').waitFor();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText('Keine Änderungen ausgewählt.').waitFor();
  assert.deepEqual(draft().objects,[]);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Gelöschte Stammdaten als neu prüfen',exact:true}).click();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText(/3 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const [property]=draft().objects,[unit]=draft().units,[lease]=draft().leases;
  assert.notEqual(property.id,'house');
  assert.notEqual(unit.id,'unit');
  assert.notEqual(lease.id,'lease');
  assert.equal(unit.objectId,property.id);
  assert.equal(lease.unitId,unit.id);
  assert.equal(lease.tenantId,oldId);
  // CSV contact-only import: bulk applies only to unresolved new contacts.
  const uploadContacts=async lines=>{
   await page.locator('#wegUploadInput').setInputFiles({name:'Kontakte.csv',mimeType:'text/csv',buffer:Buffer.from(lines.join('\n'))});
   await checkImportActions(page.locator('.table-import-panel'),'Abbrechen','Import übernehmen');
   await page.getByText('Sichtbare auswählen',{exact:false}).getByRole('checkbox').check();
   await page.getByRole('button',{name:'Import übernehmen',exact:true}).click();
  };
  await uploadContacts([
   'Vorname;Nachname;Kontaktrolle;Externe Herkunft;Externe Kundennummer',
   'Mia;Nord;;ERP Nord;0007','Tara;Sued;;ERP Süd;0007','Ada;Firma;Verwalter/in;ERP Nord;0008'
  ]);
  await page.getByRole('heading',{name:'Kontaktrollen prüfen'}).waitFor();
  await page.setViewportSize({width:320,height:900});
  await checkImportActions(page.locator('.table-import-panel'),'Abbrechen','Kontaktrollen bestätigen');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByLabel('Rolle für ungeklärte neue Kontakte').selectOption({label:'Vermieter/in'});
  await page.getByRole('button',{name:'Kontaktrollen bestätigen',exact:true}).click();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText(/3 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const idByName=first=>Object.keys(draft().contacts).find(id=>draft().contacts[id][1]===first);
  const mia=idByName('Mia'),tara=idByName('Tara'),ada=idByName('Ada');
  assert.match(mia,/^[a-f0-9-]{36}$/);
  assert.notEqual(mia,tara);
  assert.deepEqual(draft().contacts[mia][15],{source:'ERP Nord',number:'0007'});
  assert.equal(draft().contacts[tara][0],'Vermieter/in');
  assert.equal(draft().contacts[ada][0],'Verwalter/in');
  await uploadContacts([
   'Vorname;Nachname;Kontaktrolle;Externe Herkunft;Externe Kundennummer',
   'Mia;Korrektur;Mieter/in;erp nord;0007'
  ]);
  await page.getByRole('heading',{name:'Kontaktrollen prüfen'}).waitFor();
  await page.locator('label').filter({hasText:'Mia Korrektur'}).locator('select').selectOption({label:'Vermieter/in'});
  await page.getByRole('button',{name:'Kontaktrollen bestätigen',exact:true}).click();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).waitFor();
  assert.equal(draft().contacts[mia][2],'Nord','No unreviewed overwrite');
  assert.equal(draft().contacts[mia][0],'Vermieter/in','Existing role stays unchanged');
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel summary').click();
  await page.getByRole('button',{name:'Hauptmietverhältnis bearbeiten',exact:true}).click();
  let dialog=page.locator('dialog[open]');
  assert.equal(await dialog.getByRole('button',{name:'Weiteren Kontakt zuordnen',exact:true}).count(),0);
  await dialog.getByRole('heading',{name:'Hauptmietverhältnis bearbeiten',exact:true}).waitFor();
  const modeBefore=await dialog.getByRole('combobox',{name:'Betriebskosten',exact:true}).inputValue();
  await dialog.getByRole('button',{name:'Information: Betriebskosten',exact:true}).click();
  const modeInfo=page.getByRole('dialog',{name:'Betriebskosten',exact:true});
  await modeInfo.getByText('Vorauszahlung:',{exact:true}).waitFor();
  await modeInfo.getByText('Pauschale einschließlich Heizkosten:',{exact:true}).waitFor();
  await modeInfo.getByRole('button',{name:'Schließen',exact:true}).click();
  await modeInfo.waitFor({state:'detached'});
  assert.equal(await dialog.getByRole('combobox',{name:'Betriebskosten',exact:true}).inputValue(),modeBefore);

  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  const unitName=draft().units.find(unit=>unit.id===draft().leases[0].unitId).name;
  await page.locator('.tabs > [data-page="einheiten"]').evaluate(el=>el.click());
  const unitButton=page.locator('#einheiten').getByRole('button',{name:unitName+' bearbeiten',exact:true});
  await unitButton.evaluate(button=>{button.closest('details').open=true;});
  await unitButton.click();
  const leaseEditor=page.locator('.unit-lease-editor');
  await leaseEditor.locator('summary').click();
  assert.equal(await leaseEditor.getByRole('button',{name:'Bewohner zuordnen',exact:true}).count(),0);
  const primaryBefore=draft().leases[0];
  const openCurrentSubtenantTerm=async()=>{if(!await dialog.locator('.subtenant-condition-editor').isVisible())await dialog.locator('.subtenant-condition-list > .subtenant-condition-row').getByRole('button',{name:/Mietkondition .* bearbeiten/}).click();};
  const assign=leaseEditor.getByRole('button',{name:'Untermieter zuordnen',exact:true});
  await assign.click();
  dialog=page.locator('dialog[open]');
  await dialog.getByText('Hauptmieter: Anna Bestand',{exact:false}).waitFor();
  assert.equal(await dialog.getByLabel('Kontakt',{exact:true}).locator('option[value="'+primaryBefore.tenantId+'"]').count(),0);
  await dialog.getByLabel('Kontakt',{exact:true}).selectOption(mia);
  assert.equal(await dialog.getByLabel('Einzugsdatum',{exact:true}).evaluate(el=>el.required),true);
  assert.equal(await dialog.getByLabel('Auszugsdatum (optional)',{exact:true}).evaluate(el=>el.required),false);
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  assert.equal(await dialog.getByLabel('Einzugsdatum',{exact:true}).evaluate(el=>el.validity.valueMissing),true);
  await dialog.getByLabel('Einzugsdatum').fill('2024-12-31');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.getByText('Ein- und Auszugsdatum müssen im Hauptmietzeitraum liegen.').waitFor();
  assert.deepEqual(draft().leases[0],primaryBefore);
  await dialog.getByLabel('Einzugsdatum').fill('2025-02-01');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  const resident=draft().leases[0].residents[0];
  assert.match(resident.id,/^[a-f0-9-]{36}$/);
  assert.deepEqual({...resident,id:undefined},{id:undefined,contactId:mia,role:'Untermieter',start:'2025-02-01',end:''});
  const {residents,...primaryAfter}=draft().leases[0];
  const {residents:previousResidents,...primaryTerms}=primaryBefore;
  assert.deepEqual(primaryAfter,primaryTerms,'Primary tenant and conditions must remain unchanged');
  assert.equal(draft().leases.length,1,'No additional billable tenancy');
  assert.equal(draft().contacts[mia][0],'Vermieter/in','Do not change existing contact role');
  assert.equal(await leaseEditor.getByRole('button',{name:'Frühere Mietverhältnisse',exact:true}).count(),0,'No disclosure when all residents are current');
  await assign.click();
  await dialog.getByLabel('Kontakt',{exact:true}).selectOption(mia);
  await dialog.getByLabel('Einzugsdatum').fill('2025-03-01');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.getByText('Für diesen Kontakt besteht bereits eine Zuordnung im Zeitraum.',{exact:false}).waitFor();
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  assert.equal(draft().leases[0].residents.length,1);
  // Same relationship can be edited directly in the main tenant's contact card.
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert(await dialog.getByRole('heading',{name:'Untermieter bearbeiten'}).evaluate(el=>el.getRootNode().activeElement===el),'Editing must not focus a native date field on opening');
  await dialog.getByLabel('Einzugsdatum').fill('2025-03-01');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().leases[0].residents[0].id,resident.id);
  assert.equal(draft().leases[0].residents[0].start,'2025-03-01');
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).isVisible(),false);
  await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).check();
  await dialog.getByLabel('Betrag gilt für',{exact:true}).selectOption('total');
  await dialog.getByLabel('Auszugsdatum (optional)').fill('2025-03-31');
  const shortAmount=dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true});
  await shortAmount.fill('1500');await shortAmount.blur();
  assert.equal(await shortAmount.inputValue(),'1.500,00');
  assert.equal(await shortAmount.evaluate(el=>el.parentElement.dataset.unit),'€');
  await dialog.getByLabel('Mehrerlös berücksichtigen',{exact:true}).check();
  await dialog.getByText('1.250,00 €',{exact:true}).waitFor();
  await dialog.getByText('1.500,00 €',{exact:true}).waitFor();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(draft().leases[0].residents[0].shortTerm,{amountCents:150000,basis:'total',includeSurplus:true});
  assert.equal(draft().leases.length,1);
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  const allFormerPanel=page.locator('#contactLeasePanel');
  const allFormerToggle=allFormerPanel.getByRole('button',{name:'Frühere Mietverhältnisse',exact:true});
  assert.equal(await allFormerToggle.getAttribute('aria-expanded'),'false');
  assert.equal(await allFormerPanel.locator('.lease-resident-overview:visible').count(),0,'All ended residents are initially hidden');
  assert.equal(await allFormerToggle.evaluate(el=>el.nextElementSibling.nextElementSibling.textContent),'Untermieter zuordnen');
  await allFormerToggle.click();
  await allFormerPanel.getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).isChecked(),true);
  assert.equal(await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).inputValue(),'1.500,00');
  await dialog.getByLabel('Auszugsdatum (optional)').fill('');
  await dialog.getByText('Speichern ohne Auszugsdatum möglich.',{exact:false}).waitFor();
  assert.equal(await dialog.getByLabel('Auszugsdatum (optional)').evaluate(el=>el.required),false);
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().leases[0].residents[0].end,'');
  assert.equal(draft().leases[0].residents[0].shortTerm.basis,'total');
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  await openCurrentSubtenantTerm();
  await dialog.getByLabel('Betrag gilt für',{exact:true}).selectOption('monthly');
  await dialog.getByText('1.250,00 €',{exact:true}).waitFor();
  await dialog.getByText('Laufend ohne Auszugsdatum:',{exact:false}).waitFor();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().leases[0].residents[0].shortTerm.basis,'monthly');
  assert.equal(draft().leases[0].residents[0].end,'');
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByLabel('Auszugsdatum (optional)').inputValue(),'');
  assert.equal(await dialog.getByLabel('Betrag gilt für',{exact:true}).inputValue(),'monthly');
  await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).uncheck();
  await dialog.getByLabel('Auszugsdatum (optional)').fill('');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().leases[0].residents[0].shortTerm,undefined);
  // Consecutive annual periods of the same subtenant must never overwrite
  // the primary lease terms, even after editing and server round-trips.
  const primarySnapshot=({residents,...main})=>main;
  const beforeAnnual=primarySnapshot(draft().leases[0]);
  assert.deepEqual(beforeAnnual,primaryTerms);
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  await dialog.getByLabel('Einzugsdatum').fill('2025-01-01');
  await dialog.getByLabel('Auszugsdatum (optional)').fill('2025-12-31');
  await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).check();
  await dialog.getByLabel('Betrag gilt für',{exact:true}).selectOption('monthly');
  await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).fill('1525');
  await dialog.getByLabel('Mehrerlös berücksichtigen',{exact:true}).check();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(primarySnapshot(draft().leases[0]),beforeAnnual);
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Untermieter zuordnen',exact:true}).click();
  await dialog.getByLabel('Kontakt',{exact:true}).selectOption(mia);
  await dialog.getByLabel('Einzugsdatum').fill('2026-01-01');
  await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).check();
  await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).fill('1550');
  await dialog.getByLabel('Mehrerlös berücksichtigen',{exact:true}).check();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  const afterAnnual=draft().leases[0];
  assert.deepEqual(primarySnapshot(afterAnnual),beforeAnnual);
  assert.equal(afterAnnual.residents.length,2);
  assert.deepEqual(afterAnnual.residents.map(r=>[r.start,r.end,r.shortTerm.amountCents,r.shortTerm.basis]),[
   ['2025-01-01','2025-12-31',152500,'monthly'],['2026-01-01','',155000,'monthly']
  ]);
  assert.equal(afterAnnual.residents[0].id,resident.id);
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.deepEqual(draft().leases[0],afterAnnual);
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Mia Nord.*Untermieter/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  const residentEntries=page.locator('#contactLeasePanel .lease-resident-overview');
  assert.equal(await residentEntries.count(),2);
  assert.match(await residentEntries.nth(0).locator('.contact-lease-tenant-row').innerText(),/^Untermieter · Mia Nord · 01\.01\.2026 – unbefristet/);
  assert.match(await residentEntries.nth(1).locator('.contact-lease-tenant-row').innerText(),/^Untermieter · Mia Nord · 01\.01\.2025 – 31\.12\.2025/);
  await residentEntries.nth(0).getByText('Mietkonditionen des Untermieters',{exact:true}).waitFor();
  await residentEntries.nth(0).locator('.lease-condition-line').filter({hasText:/01\.01\.2026.*1\.550,00/}).waitFor();
  assert.equal(await residentEntries.nth(1).isVisible(),false,'Own contact hides ended assignment');
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Frühere Mietverhältnisse',exact:true}).click();
  await residentEntries.nth(1).getByText(/01\.01\.2025.*1\.525,00/).waitFor();
  const annualReports=await page.evaluate(data=>[2025,2026].map(year=>{
   const result=window.NICProfitability.build({objects:data.objects,units:data.units,leases:data.leases,archive:[],year});
   return [result.totals.coldRent,result.totals.shortTermSurplus];
  }),draft());
  assert.deepEqual(annualReports,[[1830000,1530000],[1860000,1560000]]);
  console.log('PASS: two annual short-term rents persisted independently, immutable main rent and exact annual statistics');
  // Retain distinct main lease terms; choose whether the sublet price includes
  // both advances, with live preview and no double-counted income.
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  await page.locator('#contactLeasePanel').getByRole('button',{name:'Hauptmietverhältnis bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByText('Bestehende Bewohnerzuordnungen',{exact:true}).count(),0);
  assert.equal(await dialog.getByRole('button',{name:'Bewohnerzuordnung löschen',exact:true}).count(),0,'Subtenant must be managed only in its own editor');
  await dialog.locator('[name=operatingCosts]').first().fill('297');
  await dialog.locator('[name=heatingCosts]').first().fill('50');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  const mainWithCosts=primarySnapshot(draft().leases[0]);
  const secondPeriod=page.locator('#contactLeasePanel .contact-lease-tenant-row').filter({hasText:'01.01.2026'});
  await secondPeriod.getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  await openCurrentSubtenantTerm();
  const deduct=dialog.getByLabel('Betriebs- und Heizkosten verrechnen',{exact:true});
  assert.equal(await deduct.isChecked(),false);
  await deduct.check();
  await dialog.getByText('953,00 €',{exact:true}).waitFor();
  await dialog.getByText('1.203,00 €',{exact:true}).waitFor();
  await dialog.getByText('1.550,00 €',{exact:true}).waitFor();
  async function verifySubtenantTermLayout(){
  for(const width of [1440,1180,1024,768,390,320]){
   await page.setViewportSize({width,height:1000});
   const layout=await dialog.evaluate(el=>{
    const rect=label=>el.querySelector('[aria-label="'+label+'"]').closest('.field').getBoundingClientRect();
    const a=el.querySelector('[aria-label="Mehrerlös berücksichtigen"]').closest('.subtenant-option').getBoundingClientRect();
    const b=el.querySelector('[aria-label="Betriebs- und Heizkosten verrechnen"]').closest('.subtenant-option').getBoundingClientRect();
    const date=rect('Gültig ab'),amount=rect('Pauschalmiete des Untermieters'),basis=rect('Betrag gilt für');
    return {optionsPaired:Math.abs(a.top-b.top)<2&&b.left>=a.right-1,
      optionsBelow:Math.min(a.top,b.top)>=Math.max(amount.bottom,basis.bottom)+4,
      fullWidthOptions:Math.abs(a.left-amount.left)<2&&Math.abs(b.right-basis.right)<2,
      alignedColumns:Math.abs(a.right-amount.right)<2&&Math.abs(b.left-basis.left)<2,
      optionsStacked:b.top>=a.bottom-1,fieldsPaired:Math.abs(amount.bottom-basis.bottom)<2&&basis.left>=amount.right-1,
      fieldsStacked:basis.top>=amount.bottom-1,dateFull:amount.top>=date.bottom-1&&date.left<=amount.left+1&&date.right>=basis.right-1,
      overflow:el.scrollWidth-el.clientWidth};
   });
   assert(layout.dateFull&&layout.optionsBelow&&layout.fullWidthOptions&&layout.overflow<=1&&(width>700?layout.optionsPaired&&layout.fieldsPaired&&layout.alignedColumns:layout.optionsStacked&&layout.fieldsStacked),
    'Responsive subtenant date, amount and options at '+width+'px: '+JSON.stringify(layout));
  }
  await page.setViewportSize({width:1440,height:1000});
  }
  await verifySubtenantTermLayout();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.deepEqual(primarySnapshot(draft().leases[0]),mainWithCosts);
  assert.equal(draft().leases[0].residents[0].shortTerm.deductAncillary,undefined);
  assert.equal(draft().leases[0].residents[1].shortTerm.deductAncillary,true);
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.deepEqual(primarySnapshot(draft().leases[0]),mainWithCosts);
  assert.equal(draft().leases[0].residents[1].shortTerm.deductAncillary,true);
  const withAncillary=await page.evaluate(data=>{
   const result=window.NICProfitability.build({objects:data.objects,units:data.units,leases:data.leases,archive:[],year:2026});
   return [result.totals.coldRent,result.totals.shortTermSurplus,result.totals.operatingAdvance,result.totals.heatingAdvance,result.totals.income];
  },draft());
  assert.deepEqual(withAncillary,[1443600,1143600,356400,60000,1860000]);
  console.log('PASS: inclusive sublet cost option, desktop/mobile layout, exact preview and reload with unchanged main lease');
  // Amend a continuing relationship, not its parent tenancy or original terms.
  const preAmendmentState=structuredClone(state),beforeAmendment=structuredClone(draft().leases[0]);
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  await secondPeriod.getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByRole('heading',{name:'Untermieter bearbeiten',exact:true}).count(),1);
  assert.equal(await dialog.locator('input[name=operatingCosts],input[name=heatingCosts]').count(),0,'Subtenant has no separate ancillary fields');
  const amend=dialog.getByRole('button',{name:'+ Mietkonditionen hinzufügen',exact:true});
  assert.equal(await dialog.locator('.subtenant-condition-editor').isVisible(),false);
  await amend.click();
  const validFrom=dialog.getByLabel('Gültig ab',{exact:true});
  await validFrom.fill('2026-01-01');
  await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).fill('1600');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.getByText('Gültig ab muss nach dem Einzug',{exact:false}).waitFor();
  await validFrom.fill('2027-01-01');
  await verifySubtenantTermLayout();
  await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).blur();
  assert.equal(await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).inputValue(),'1.600,00');
  await dialog.getByText('1.003,00 €',{exact:true}).waitFor();
  await dialog.getByText('1.253,00 €',{exact:true}).waitFor();
  await dialog.getByText('1.600,00 €',{exact:true}).waitFor();
  const beforeCurrency=await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).evaluate(el=>({unit:el.parentElement.dataset.unit,align:getComputedStyle(el).textAlign}));
  assert.equal(beforeCurrency.unit,'€');assert.equal(beforeCurrency.align,'right');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();await dialog.waitFor({state:'detached'});
  const amended=structuredClone(draft().leases[0]),amendedResident=amended.residents[1];
  assert.deepEqual(primarySnapshot(amended),primarySnapshot(beforeAmendment));
  assert.equal(amended.residents.length,beforeAmendment.residents.length);
  assert.equal(amendedResident.id,beforeAmendment.residents[1].id);
  const {terms:amendedTerms,...unchangedBase}=amendedResident.shortTerm;
  assert.deepEqual(unchangedBase,beforeAmendment.residents[1].shortTerm);
  assert.equal(amendedTerms.length,1);assert.match(amendedTerms[0].id,/^[a-f0-9-]{36}$/);
  assert.deepEqual({...amendedTerms[0],id:undefined},{id:undefined,validFrom:'2027-01-01',amountCents:160000,basis:'monthly',includeSurplus:true,deductAncillary:true});
  await page.reload();await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.deepEqual(draft().leases[0],amended);
  const afterAmendment=await page.evaluate(data=>[2026,2027].map(year=>{
   const result=window.NICProfitability.build({objects:data.objects,units:data.units,leases:data.leases,archive:[],year});
   return [result.totals.coldRent,result.totals.shortTermSurplus,result.totals.income];
  }),draft());
  assert.deepEqual(afterAmendment,[[1443600,1143600,1860000],[1503600,1203600,1920000]]);
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  await page.locator('#contactLeasePanel').evaluate(el=>{el.open=true;});
  await secondPeriod.getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).click();
  assert.equal(await dialog.getByLabel('Mietkonditionen erfassen',{exact:true}).isChecked(),true,'Existing terms cannot be accidentally erased');
  await dialog.getByText('Die bestehenden Mietkonditionen bleiben erhalten.',{exact:false}).waitFor();
  const amendedEdit=dialog.getByRole('button',{name:'Mietkondition 01.01.2027 bearbeiten',exact:true});
  if(!await amendedEdit.count())await dialog.getByRole('button',{name:'Weitere Mietkonditionen',exact:true}).click();
  await amendedEdit.click();
  assert.equal(await dialog.getByLabel('Pauschalmiete des Untermieters',{exact:true}).inputValue(),'1.600,00');
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();await dialog.waitFor({state:'detached'});
  assert.deepEqual(draft().leases[0],amended);
  state=preAmendmentState;revision++;
  await page.reload();await page.locator('#contactOverview').waitFor({state:'attached'});
  console.log('PASS: dated subtenant amendment retained original lease and condition IDs, exact yearly calculation, no destructive toggle');
  // Verify a long, intentionally unsorted history without storing any UI state.
  // Use dates relative to the browser day so a scheduled amendment is never
  // accidentally considered effective when CI is run in a different year.
  const snapshotBeforeHistory=structuredClone(state);
  const historyFixture=draft();
  const day=await page.evaluate(()=>{const now=new Date();return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');});
  const tomorrow=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const historyLease=historyFixture.leases[0];
  const dates=['2025-01-01','2025-02-01','2025-03-01','2025-04-01','2025-05-01',tomorrow];
  historyLease.periods=dates.map((validFrom,i)=>({id:require('node:crypto').randomUUID(),validFrom,coldRent:String(250+i*10),operatingCosts:'297',heatingCosts:'50'})).reverse();
  const yesterday=new Date(Date.parse(day+'T00:00:00Z')-86400000).toISOString().slice(0,10);
  historyLease.residents.push(
   {id:require('node:crypto').randomUUID(),contactId:tara,role:'Untermieter',start:tomorrow,end:''},
   {id:require('node:crypto').randomUUID(),contactId:ada,role:'Mitmieter',start:'2025-01-01',end:day},
   {id:require('node:crypto').randomUUID(),contactId:tara,role:'Mitbewohner',start:'2025-01-01',end:yesterday});
  state={...state,values:{...state.values,[draftKey]:JSON.stringify(historyFixture)}};revision++;
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Bestand/}).click();
  const historyPanel=page.locator('#contactLeasePanel');
  await historyPanel.evaluate(el=>{el.open=true;});
  const mainHistory=historyPanel.locator('.lease-overview-entry').first();
  const latest=dates.filter(date=>date<=day).at(-1);
  assert.equal(await mainHistory.locator('.lease-condition-current').count(),1);
  assert.match(await mainHistory.locator('.lease-condition-current').innerText(),new RegExp(latest.split('-').reverse().join('\\.')));
  const history=mainHistory.locator('.lease-condition-history');
  const toggle=mainHistory.locator('button.lease-condition-toggle');
  assert.match(await toggle.innerText(),/weitere Konditionen anzeigen/);
  assert.equal(await history.isVisible(),false);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();
  assert.equal(await history.isVisible(),true);
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert.match(await toggle.innerText(),/weitere Konditionen ausblenden/);
  assert.equal(await history.locator('.lease-condition-line').count(),dates.length-1);
  assert.match(await history.locator('.lease-condition-line').first().innerText(),/^Geplant ab /);
  assert.equal(await history.evaluate(el=>getComputedStyle(el).overflowY),'auto');
  assert(await history.evaluate(el=>el.scrollHeight>el.clientHeight),'Expanded long history is actually scrollable');
  const formerToggle=historyPanel.getByRole('button',{name:'Frühere Mietverhältnisse',exact:true});
  const formerHistory=historyPanel.locator('.lease-resident-history');
  assert.equal(await formerToggle.getAttribute('aria-expanded'),'false');
  assert.equal(await formerHistory.isVisible(),false);
  const currentResidents=historyPanel.locator('.lease-overview-card > .lease-resident-overview');
  assert.equal(await currentResidents.count(),3,'Open, future and end today remain visible');
  assert.match(await currentResidents.nth(0).innerText(),/Tara Sued/);
  assert.match(await currentResidents.nth(1).innerText(),/Mia Nord.*unbefristet/);
  assert.match(await currentResidents.nth(1).locator('.lease-condition-line').innerText(),/1\.550,00 € \/ Mtl\. inkl\. Betriebs- und Heizkosten/);
  assert.match(await currentResidents.nth(2).innerText(),/Ada Firma/);
  assert.equal(await formerToggle.evaluate(el=>el.nextElementSibling.nextElementSibling.textContent),'Untermieter zuordnen');
  await formerToggle.press('Enter');
  assert.equal(await formerToggle.getAttribute('aria-expanded'),'true');
  assert.equal(await formerHistory.isVisible(),true);
  assert.equal(await formerHistory.locator('.lease-resident-overview').count(),2);
  const formerMia=formerHistory.locator('.lease-resident-overview').filter({hasText:'Mia Nord'});
  assert.doesNotMatch(await formerMia.locator('.lease-condition-line').innerText(),/inkl\./);
  await formerMia.getByRole('button',{name:'Untermieter Mia Nord bearbeiten',exact:true}).click();
  assert.equal(await dialog.getByLabel('Auszugsdatum (optional)').inputValue(),'2025-12-31');
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  await formerToggle.click();
  assert.equal(await formerHistory.isVisible(),false);
  for(const width of [1440,768,390]){
   await page.setViewportSize({width,height:1000});
   const geometry=await historyPanel.evaluate(el=>{
    const card=el.querySelector('.lease-overview-card'),add=el.querySelector(':scope > .settlement-highlight');
    const cardRect=card.getBoundingClientRect(),buttonRect=add.getBoundingClientRect();
    return {gap:buttonRect.top-cardRect.bottom,overflow:card.scrollWidth-card.clientWidth};
   });
   assert(geometry.gap>=7&&geometry.overflow<=1,'Button gap and responsive card: '+JSON.stringify(geometry));
  }
  await toggle.click();
  assert.equal(await history.isVisible(),false);
  assert.deepEqual(draft().leases[0],historyLease,'Reading and expanding history never changes stored terms');
  await page.setViewportSize({width:1440,height:1000});
  // The actual unit view must allow a prior assignment to be deleted without
  // editing the principal lease, and protect paid archived periods.
  const deletionArchiveKey='nic-settlement-archive-v1';
  const deletionFixture=structuredClone(historyFixture);
  const oldResident=deletionFixture.leases[0].residents.find(r=>r.contactId===mia&&r.end==='2025-12-31');
  assert(oldResident?.shortTerm?.includeSurplus);
  const archived={id:require('node:crypto').randomUUID(),unitId:deletionFixture.leases[0].unitId,objectId:deletionFixture.units[0].objectId,year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'};
  const previousState=structuredClone(state);
  async function openDeletionUnit(data,archive=[]){
   state={...previousState,values:{...previousState.values,[draftKey]:JSON.stringify(data),[deletionArchiveKey]:JSON.stringify(archive)}};revision++;
   await page.reload();await page.locator('#contactOverview').waitFor({state:'attached'});
   await page.locator('.tabs > [data-page="einheiten"]').evaluate(el=>el.click());
   const edit=page.locator('#einheiten').getByRole('button',{name:unitName+' bearbeiten',exact:true});
   await edit.evaluate(button=>{button.closest('details').open=true;});await edit.click();
   const panel=page.locator('.unit-lease-editor');
   await panel.locator('summary').click();
   await panel.getByRole('button',{name:'Frühere Mietverhältnisse',exact:true}).click();
   return panel.locator('.lease-resident-history').getByRole('button',{name:'Untermieter Mia Nord löschen',exact:true});
  }
  let removeResident=await openDeletionUnit(deletionFixture,[archived]);
  let protectionMessage='';
  page.once('dialog',d=>{protectionMessage=d.message();return d.accept();});
  await removeResident.click();
  assert.match(protectionMessage,/abgerechneten Zeitraum/);
  assert.deepEqual(draft().leases[0],deletionFixture.leases[0]);
  removeResident=await openDeletionUnit(deletionFixture);
  page.once('dialog',d=>d.dismiss());
  await removeResident.click();
  assert.deepEqual(draft().leases[0],deletionFixture.leases[0]);
  page.once('dialog',d=>d.accept());
  await removeResident.click();
  await removeResident.waitFor({state:'detached'});
  assert.deepEqual(draft().leases[0],{...deletionFixture.leases[0],residents:deletionFixture.leases[0].residents.filter(r=>r.id!==oldResident.id)});
  assert.deepEqual(draft().contacts,deletionFixture.contacts);
  // A non-statistical assignment can also be removed in an accounted year.
  const unpaidFixture=structuredClone(deletionFixture);
  unpaidFixture.leases[0].residents.find(r=>r.id===oldResident.id).shortTerm.includeSurplus=false;
  removeResident=await openDeletionUnit(unpaidFixture,[archived]);
  page.once('dialog',d=>d.accept());await removeResident.click();await removeResident.waitFor({state:'detached'});
  assert.deepEqual(JSON.parse(state.values[deletionArchiveKey]),[archived]);
  assert(!draft().leases[0].residents.some(r=>r.id===oldResident.id));
  assert.deepEqual(draft().contacts,unpaidFixture.contacts);
  console.log('PASS: unit history deletes only chosen unbilled or non-statistical subtenancy, blocks accounted income, preserves archive and main lease');
  state=snapshotBeforeHistory;revision++;
  console.log('PASS: localized tenant history, editable ended residents, inclusive end and future dates, effective conditions and responsive spacing');




  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Mia Nord.*Untermieter/}).click();
  await page.getByLabel('Postanschrift',{exact:true}).evaluate(field=>{field.closest('details').open=true;});
  await page.getByLabel('Postanschrift',{exact:true}).selectOption(resident.id);
  await page.getByRole('button',{name:'Änderungen speichern',exact:true}).click();
  await page.waitForLoadState('networkidle');
  assert.equal(draft().contacts[mia][17],resident.id);
  await page.locator('.tabs > [data-page="objekte"]').evaluate(el=>el.click());
  await page.locator('#objectOverview .immobilien-object-edit').click();
  const wg=page.getByRole('button',{name:'WG-Objekt für das Objekt',exact:true});
  await wg.click();
  dialog=page.locator('dialog[open]');
  for(const width of [390,768,1440]){
   await page.setViewportSize({width,height:1000});
   const box=await dialog.boundingBox();
   assert(box&&box.x>=0&&box.x+box.width<=width,'WG dialog fits the viewport');
  }
  await dialog.getByRole('checkbox',{name:'Als WG-Objekt führen'}).check();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().objects[0].wg,true);
  assert.equal(await wg.getAttribute('aria-pressed'),'true');
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#contactOverview').getByRole('button',{name:/Clara Neu/}).click();
  await page.locator('#contactLeasePanel summary').click();
  await page.getByRole('button',{name:/Hauptmietverhältnis hinzufügen/}).click();
  dialog=page.locator('dialog[open]');
  await dialog.getByLabel('Objekt und Einheit').selectOption(draft().units[0].id);
  await dialog.getByLabel('Mietbeginn',{exact:true}).fill('2025-02-01');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  assert.equal(draft().leases.length,2);
  assert.notEqual(draft().leases[0].id,draft().leases[1].id);
  assert.equal(draft().leases[1].tenantId,restoredId);
  await page.locator('.tabs > [data-page="objekte"]').evaluate(el=>el.click());
  await page.locator('#objectOverview .immobilien-object-edit').click();
  await wg.click();
  dialog=page.locator('dialog[open]');
  await dialog.getByRole('checkbox',{name:'Als WG-Objekt führen'}).uncheck();
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.getByText('Zwei Hauptmietverhältnisse überschneiden sich in derselben Einheit.',{exact:false}).waitFor();
  assert.equal(draft().objects[0].wg,true);
  await dialog.getByRole('button',{name:'Abbrechen',exact:true}).click();

  await page.reload();
  await page.locator('.tabs > [data-page="kontakte"]').click();
  await page.locator('#contactOverview').getByRole('button',{name:/Mia Nord.*Untermieter/}).click();
  assert.equal(await page.getByLabel('Postanschrift',{exact:true}).inputValue(),resident.id);
  // Upload a real PDF via the object editor, export it together with contact PDFs,
  // then restore the package into an empty current-model account.
  const realPdf=fs.readFileSync('scripts/fixtures/demo-hausgeld-heizkosten.pdf');
  await page.locator('.tabs > [data-page="objekte"]').evaluate(el=>el.click());
  const objectId=draft().objects[0].id;
  await page.locator('#objectOverview .immobilien-object-edit').click();
  await page.locator('#objectDocumentList').locator('..').locator(':scope > summary').click();
  await page.locator('#objectDocumentFile').setInputFiles({name:'Energieausweis.pdf',mimeType:'application/pdf',buffer:realPdf});
  await page.locator('#objectDocumentList').getByRole('button',{name:/Energieausweis.pdf ·/}).waitFor();
  assert.equal(objectDocuments.size,1);
  const [objectDocId]=objectDocuments.keys();
  const originalObjectDoc=objectDocuments.get(objectDocId);
  assert.equal(originalObjectDoc.value.objectId,objectId);
  await page.locator('.settings-gear').click();
  await page.locator('.settings-menu > summary').click();
  await page.locator('[data-section-option="datenexport"]').click();
  await page.locator('[data-export-pdfs="master"]').check();
  const [fullZip]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="master"]').click()]);
  const objectZip={name:fullZip.suggestedFilename(),mimeType:'application/zip',buffer:fs.readFileSync(await fullZip.path())};
  const sourceContactPdf=[...documents.values()].find(record=>record.mime==='application/pdf');
  assert(sourceContactPdf,'Contact PDF exists in the source account');
  // Simulate an empty account with no deletion register or document records.
  state={values:{[draftKey]:JSON.stringify({modelVersion:2,contactVersion:1,contacts:{},objects:[],units:[],leases:[],fields:{},references:{},rows:[]})}};
  revision++;
  documents.clear();deletedDocuments.clear();objectDocuments.clear();deletedObjectDocuments.clear();
  await page.reload();
  await page.locator('#contactOverview').waitFor({state:'attached'});
  await page.locator('.tabs > [data-page="abrechnung"]').evaluate(el=>el.click());
  await page.locator('#wegUploadInput').setInputFiles(objectZip);
  await page.getByRole('button',{name:'Stammdaten und PDFs übernehmen',exact:true}).click();
  await page.getByText(/2 PDF-Anhänge zugeordnet/).waitFor();
  assert.equal(objectDocuments.size,1);
  const restoredObjectDoc=objectDocuments.get(objectDocId);
  assert.deepEqual(restoredObjectDoc.value,originalObjectDoc.value);
  assert.deepEqual(Buffer.from(restoredObjectDoc.binary,'base64'),realPdf);
  assert.equal(documents.size,1);
  const restoredContactPdf=[...documents.values()][0];
  assert.equal(restoredContactPdf.binary,sourceContactPdf.binary);
  assert(Object.hasOwn(draft().contacts,restoredContactPdf.value.contactId));
  assert.equal(draft().contacts[restoredContactPdf.value.contactId][1],'Anna');
  await page.locator('.tabs > [data-page="objekte"]').evaluate(el=>el.click());
  await page.locator('#objectOverview .immobilien-object-edit').click();
  await page.locator('#objectDocumentList').locator('..').locator(':scope > summary').click();
  const restoredPdf=page.locator('#objectDocumentList').getByRole('button',{name:/Energieausweis.pdf ·/});
  await restoredPdf.waitFor();
  const [restoredDownload]=await Promise.all([page.waitForEvent('download'),restoredPdf.click()]);
  assert.deepEqual(fs.readFileSync(await restoredDownload.path()),realPdf);
  // The new-contact shortcut offers both primary leases and sublet assignments
  // without reopening or changing the saved contact or primary rent.
  await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
  await page.locator('#addContact').click();
  await page.locator('#settlementContactField0').selectOption({label:'Untermieter'});
  assert.equal(await newLeasePanel.isVisible(),true);
  assert.equal(await newLeasePanel.evaluate(el=>el.open),true);
  await page.locator('#settlementContactField1').fill('Nora');
  await page.locator('#settlementContactField2').fill('Direkt');
  await page.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
  const mainPicker=page.getByRole('dialog',{name:'Hauptmietverhältnis auswählen',exact:true});
  await mainPicker.waitFor();
  await mainPicker.getByRole('button',{name:'Später zuordnen'}).click();
  await mainPicker.waitFor({state:'detached'});
  assert.equal(await newLeasePanel.isVisible(),true);
  await page.waitForLoadState('networkidle');
  const contactId=Object.keys(draft().contacts).find(id=>draft().contacts[id][1]==='Nora');
  assert(contactId,'New subtenant has been saved');
  const beforeSublet=draft().leases[0],primaryCount=draft().leases.length;
  assert(!beforeSublet.residents?.some(r=>r.contactId===contactId),'Skipping does not create an assignment');
  await newLeasePanel.getByRole('button',{name:'Untermieter zuordnen',exact:true}).click();
  await mainPicker.getByRole('combobox',{name:'Hauptmietverhältnis',exact:true}).selectOption(beforeSublet.id);
  await mainPicker.getByRole('button',{name:'Weiter',exact:true}).click();
  const directSublet=page.locator('dialog[open]');
  await directSublet.getByRole('heading',{name:'Untermieter zuordnen',exact:true}).waitFor();
  assert.equal(await directSublet.getByRole('combobox',{name:'Kontakt',exact:true}).inputValue(),contactId);
  assert.equal(await directSublet.getByRole('combobox',{name:'Kontakt',exact:true}).isDisabled(),true);
  await directSublet.getByLabel('Einzugsdatum').fill(beforeSublet.start);
  await directSublet.getByRole('button',{name:'Speichern',exact:true}).click();
  await directSublet.waitFor({state:'detached'});
  const storedPrimary=draft().leases.find(lease=>lease.id===beforeSublet.id);
  assert.deepEqual(primarySnapshot(storedPrimary),primarySnapshot(beforeSublet));
  assert.equal(draft().leases.length,primaryCount);
  assert(storedPrimary.residents.some(r=>r.contactId===contactId&&r.role==='Untermieter'));
  await newLeasePanel.getByText(/^Untermieter · Nora Direkt/).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: new tenant and subtenant direct entry, cancel and later assignment, immutable primary lease');
  console.log('Browser: Kontaktmigration, UUID, Löschregister, ZIP-Rückimport inklusive Kontakt- und Objekt-PDFs und bytegenauer Download geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
