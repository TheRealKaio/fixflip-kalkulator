'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');

const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const draftKey='nic-settlement-draft-v1';
const fileKey='nic-settlement-guest-file-session-v1';
const owner='guest-transfer-fixture';
const html='<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf1sAAAAASUVORK5CYII=','base64');

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(8000);
  let privateCalls=0,transfers=0,consent=false,fail=false,accountState=null,migrated=null,accountRevision=0;
  const pageErrors=[],personalPdfs=new Map();
  const personalAttachments=new Map(), personalLogos=new Map(), writes=[];
  const oldLogoId='9ad23bdd-31af-425f-9f2f-97aabb04425e';
  const guestLogoId='c54e35d6-bdb3-4934-8d81-a869ec7aaab4';
  const guestAttachmentId='fd5c876b-d95d-4489-8e61-78527293175b';
  let failAttachments=false;

  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('dialog',dialog=>dialog.type()==='confirm'&&!consent?dialog.dismiss():dialog.accept());
  await page.exposeFunction('fixturePrivateData',(namespace,payload,revision,id)=>{
   assert.equal(namespace,'settlement-state');
   assert.equal(id,owner);
   privateCalls++;
   if(payload===undefined)return {revision:accountRevision,payload:accountState};
   assert.equal(revision,accountRevision);
   accountState=payload;
   return {ok:true,revision:++accountRevision};
  });
  await page.exposeFunction('fixturePrivateDocuments',(kind,action,payload,id)=>{
   assert.equal(id,owner);
   if(action==='check-deleted')return {keys:[]};
   if(kind==='logos'||kind==='attachments'){
    const records=kind==='logos'?personalLogos:personalAttachments;
    if(action==='get'){
     const operation=records.get(payload.key)||migrated?.documents.find(record=>record.kind===kind&&record.key===payload.key);
     return {record:operation||null};
    }
    assert.equal(action,'write');
    if(kind==='attachments'&&failAttachments)throw Error('fixture offline');
    for(const operation of payload.operations){
     assert.equal(operation.action,'add');
     assert.ok(!records.has(operation.key),'guest imports never replace an existing document');
     records.set(operation.key,operation);
     writes.push([kind,operation.key]);
    }
    return {ok:true};
   }
   if(kind==='pdfs'){
    if(action==='get')return {record:personalPdfs.get(payload.key)||null};
    assert.equal(action,'write');
    for(const operation of payload.operations){
     assert.equal(operation.action,'add');
     personalPdfs.set(operation.key,operation);
    }
    return {ok:true};
   }
   assert.equal(kind,'migration');
   assert.equal(action,'migrate');
   transfers++;
   if(fail)throw Error('fixture offline');
   assert.equal(accountState,null);
   migrated=payload;
   accountState={values:payload.values};
   return {ok:true,revision:++accountRevision};
  });
  await page.addInitScript(id=>{
   window.NICAccess={
    enabled:true,settlementGuestSessionReady:true,
    get user(){return sessionStorage.getItem('fixture-signed-in')?{id}:null;},
    get settlementContactMigrationReady(){return Boolean(this.user);},
    init:async()=>true,refresh:async()=>true,authorize:async()=>({ok:true}),
    privateData:(...args)=>window.fixturePrivateData(...args),
    privateDocuments:(...args)=>window.fixturePrivateDocuments(...args),
   };
  },owner);
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:html}));
  const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
  const inspect=()=>page.evaluate(({draftKey,fileKey})=>({
   session:sessionStorage.getItem(draftKey),legacy:localStorage.getItem(draftKey),files:sessionStorage.getItem(fileKey),
  }),{draftKey,fileKey});
  const ready=()=>page.locator('#contactOverview').waitFor({state:'attached'});
  await page.goto(url);
  await ready();
  await page.locator('.tabs > [data-page="kontakte"]').click();
  await page.locator('#addContact').click();
  await page.locator('#settlementContactField0').selectOption({label:'Mieter/in'});
  await page.locator('#settlementContactField1').fill('Anna');
  await page.locator('#settlementContactField2').fill('Gast');
  await page.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
  await page.locator('#contactOverview').getByRole('button',{name:/Anna Gast/}).waitFor();

  await page.locator('.settings-gear').click();
  await page.locator('.settings-menu > summary').click();
  await page.locator('[data-section-option="logo"]').click();
  await page.locator('#logo input[type=file]').setInputFiles({name:'logo.png',mimeType:'image/png',buffer:png});
  await page.locator('#logo').getByText('Logo in diesem Browser gespeichert.').waitFor();
  const original=await inspect(),draft=JSON.parse(original.session);
  assert.equal(original.legacy,null);
  assert.match(original.files,/^nic-settlement-guest-v1-\d{13}-[a-f0-9-]{36}$/);
  assert.equal(draft.contactVersion,1);
  const [id]=Object.keys(draft.contacts);
  assert.match(id,/^[a-f0-9-]{36}$/);
  assert.equal(draft.contacts[id][1],'Anna');
  assert.equal(privateCalls,0);
  assert.equal(transfers,0);
  await page.reload();
  await ready();
  assert.deepEqual(await inspect(),original);
  assert.equal(privateCalls,0);

  await page.evaluate(()=>sessionStorage.setItem('fixture-signed-in','1'));
  await page.reload();
  await ready();
  assert.equal(transfers,0);
  assert.deepEqual(await inspect(),original);
  assert.equal(await page.locator('#contactOverview').getByRole('button',{name:/Anna Gast/}).count(),0);

  consent=true;fail=true;
  await page.reload();
  await ready();
  assert.equal(transfers,1);
  assert.equal(accountState,null);
  assert.deepEqual(await inspect(),original);

  fail=false;
  await page.reload();
  await ready();
  assert.equal(transfers,2);
  assert.deepEqual(JSON.parse(accountState.values[draftKey]).contacts,draft.contacts);
  assert.equal(migrated.documents.find(doc=>doc.kind==='logos'&&doc.key==='current').action,'add');
  assert.ok(migrated.documents.some(doc=>doc.kind==='logos'&&doc.mime==='image/png'&&doc.binary));
  assert.deepEqual(await inspect(),{session:null,legacy:null,files:null});
  const remaining=await page.evaluate(name=>new Promise((resolve,reject)=>{
   const request=indexedDB.open(name);
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result;
    const tx=db.transaction('logos','readonly'),count=tx.objectStore('logos').count();
    tx.oncomplete=()=>{db.close();resolve(count.result);};
    tx.onabort=()=>{db.close();reject(tx.error);};
   };
  }),original.files);
  assert.equal(remaining,0);

  const repeated='8a9197b2-48de-47f3-9878-054d986fc70d';
  const second='d9612087-8233-46a5-a67c-e7654cabc024';
  const mergeDraft=JSON.stringify({...draft,contacts:{[repeated]:['Mieter/in','Anna','Gast'],[second]:['Mieter/in','Clara','Neu']},
   objects:[{id:'guest-property',fields:{propertyName:'Objekt Gast',propertyUnits:'1'}}],
   units:[{id:'guest-unit',objectId:'guest-property',name:'Wohnung A'}],
   leases:[{id:'guest-lease',unitId:'guest-unit',tenantId:second,start:'2025-01-01',end:'',periods:[]}],
   fields:{objectMatch:'guest-property',billingUnit:'guest-unit',objectName:'Objekt Gast',reviewUnit:'Wohnung A',tenantContact:second,wizardYear:'2025',wizardFrom:'2025-01-01',wizardTo:'2025-12-31'},
   rows:[['umlagefaehig',['Wasser','Direktzuordnung','10,00','','','10,00'],[],{meter:{[JSON.stringify(['guest-unit','guest-lease',1,2])]:'3'}}]],
   settlementPayments:{[JSON.stringify(['guest-lease','2025-01-01','2025-12-31'])]:'25,00'},
  });
  const archivedPdfId='eba6c021-1119-4c75-9e68-ff46d2ee9c3d';
  const guestArchive=JSON.stringify([{id:'guest-invoice',pdfId:archivedPdfId,year:'2025',objectId:'guest-property',objectName:'Objekt Gast',
   unitId:'guest-unit',unit:'Wohnung A',leaseId:'guest-lease',tenantId:second,tenantName:'Clara Neu',
   periodStart:'2025-01-01',periodEnd:'2025-12-31',blocks:['Archivierter Beleg']}]);
  personalLogos.set('current',{value:oldLogoId});
  await page.evaluate(async({key,value,fileKey,pdfId,archive,guestLogoId,guestAttachmentId,tenantId,logoBinary})=>{
   sessionStorage.setItem(key,value);
   sessionStorage.setItem('nic-settlement-archive-v1',archive);
   const name='nic-settlement-guest-v1-'+Date.now()+'-'+crypto.randomUUID();
   sessionStorage.setItem(fileKey,name);
   await new Promise((resolve,reject)=>{
    const dbRequest=indexedDB.open(name,1);
    dbRequest.onupgradeneeded=()=>{
     dbRequest.result.createObjectStore('logos');
     for(const store of ['documents','pdfs'])dbRequest.result.createObjectStore(store,{keyPath:'id'});
    };
    dbRequest.onerror=()=>reject(dbRequest.error);
    dbRequest.onsuccess=()=>{
     const db=dbRequest.result,tx=db.transaction(['pdfs','documents','logos'],'readwrite');
     tx.objectStore('pdfs').add({id:pdfId,pdf:new Blob(['%PDF-1.4 fixture'],{type:'application/pdf'})});
     tx.objectStore('documents').add({id:guestAttachmentId,leaseId:'guest-lease',unitId:'guest-unit',tenantId,year:'2025',name:'Heizkosten.pdf',pdf:new Blob(['%PDF-1.4 guest heating'],{type:'application/pdf'})});
     tx.objectStore('logos').add({id:guestLogoId,name:'Gastlogo',blob:new Blob([Uint8Array.from(atob(logoBinary),c=>c.charCodeAt(0))],{type:'image/png'})},guestLogoId);
     tx.objectStore('logos').add(guestLogoId,'current');
     tx.oncomplete=()=>{db.close();resolve();};
     tx.onabort=()=>{db.close();reject(tx.error);};
    };
   });
  },{key:draftKey,value:mergeDraft,fileKey,pdfId:archivedPdfId,archive:guestArchive,guestLogoId,guestAttachmentId,tenantId:second,logoBinary:png.toString('base64')});
  await page.reload();
  await ready();
  await page.getByRole('button',{name:'Gast-Stammdaten prüfen',exact:true}).click();
  const assignment=page.getByRole('combobox',{name:/Anna Gast/});
  await assignment.selectOption('skip');
  await page.getByRole('button',{name:'Zuordnung bestätigen',exact:true}).click();
  await page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  await page.getByText(/4 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const merged=JSON.parse(accountState.values[draftKey]).contacts;
  assert.equal(merged[id][1],'Anna');
  const newId=Object.keys(merged).find(key=>key!==id);
  assert.notEqual(newId,second);
  assert.equal(merged[newId][1],'Clara');
  assert.equal(Object.keys(merged).length,2);
  assert.equal((await inspect()).session,mergeDraft);
  await page.getByRole('button',{name:'Gast-Abrechnungen prüfen',exact:true}).click();
  await page.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
  await page.getByText(/1 archivierte Abrechnungen übernommen\./).waitFor();
  const [archived]=JSON.parse(accountState.values['nic-settlement-archive-v1']);
  assert.equal(archived.tenantId,newId);
  assert.equal(archived.pdfId,archivedPdfId);
  assert.equal(Buffer.from(personalPdfs.get(archivedPdfId).binary,'base64').toString(),'%PDF-1.4 fixture');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('nic-settlement-archive-v1')),guestArchive);

  failAttachments=true;
  const copiedFiles=()=>page.getByRole('button',{name:'Gast-Dateien prüfen',exact:true}).click();
  await copiedFiles();
  const uploadFiles=()=>page.getByRole('button',{name:'Dateiauswahl übernehmen',exact:true}).click();
  await uploadFiles();
  await page.getByText(/1 Gast-Datei\(en\) im Konto bestätigt/).waitFor();
  assert.equal(personalAttachments.size,0);
  assert.equal(personalLogos.get('current').value,oldLogoId);
  assert.equal(personalLogos.get(guestLogoId).value.name,'Gastlogo');
  assert.equal((await inspect()).session,mergeDraft);

  failAttachments=false;
  await copiedFiles();
  await page.getByLabel('Bestätigte Dateien anschließend aus dieser Gastsitzung entfernen.').check();
  await uploadFiles();
  await page.getByText(/2 lokale Datei\(en\) entfernt/).waitFor();
  assert.equal(personalAttachments.get(guestAttachmentId).value.tenantId,newId);
  assert.equal(personalAttachments.get(guestAttachmentId).value.leaseId,'guest-lease');
  assert.deepEqual(writes,[['logos',guestLogoId],['attachments',guestAttachmentId]]);
  assert.equal(personalLogos.get('current').value,oldLogoId);

  await page.getByRole('button',{name:'Gast-Entwurf prüfen',exact:true}).click();
  const removeDraft=page.getByLabel(/Lokalen Gastentwurf nach bestätigter Übernahme entfernen/);
  await removeDraft.check();
  const reloaded=page.waitForEvent('load');
  await page.getByRole('button',{name:'Entwurf übernehmen',exact:true}).click();
  await reloaded;
  await ready();
  const saved=JSON.parse(accountState.values[draftKey]);
  assert.equal(saved.fields.tenantContact,newId);
  assert.equal(saved.fields.objectName,'Objekt Gast');
  assert.equal(saved.fields.reviewUnit,'Wohnung A');
  assert.equal(saved.rows[0][3].meter[JSON.stringify(['guest-unit','guest-lease',1,2])],'3');
  assert.equal(saved.settlementPayments[JSON.stringify(['guest-lease','2025-01-01','2025-12-31'])],'25,00');
  const remainingGuest=JSON.parse((await inspect()).session);
  assert.equal(remainingGuest.fields.objectMatch,undefined);
  assert.deepEqual(remainingGuest.rows,[]);
  assert.equal(remainingGuest.objects.length,1);
  // A second guest draft never replaces the confirmed active account draft.
  const secondGuest=JSON.stringify({...JSON.parse(mergeDraft),fields:{...JSON.parse(mergeDraft).fields,wizardYear:'2024'}});
  await page.evaluate(({key,value})=>sessionStorage.setItem(key,value),{key:draftKey,value:secondGuest});
  await page.getByRole('button',{name:'Gast-Entwurf prüfen',exact:true}).click();
  await page.getByRole('button',{name:'Entwurf übernehmen',exact:true}).click();
  await page.getByText(/bereits ein aktiver Entwurf vorhanden/).waitFor();
  assert.equal(JSON.parse(accountState.values[draftKey]).fields.wizardYear,'2025');
  assert.equal((await inspect()).session,secondGuest);
  assert.equal(transfers,2);
  assert.deepEqual(pageErrors,[]);
  console.log('Browser: Gastdaten mit sitzungslokalem Logo, ausdrückliche Zustimmung, Fehlererhalt und Bereinigung nach Bestätigung geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
