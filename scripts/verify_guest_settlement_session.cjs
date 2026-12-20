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
  const pageErrors=[], confirmationPrompts=[], accountWrites=[];
  const guestLogoId='c54e35d6-bdb3-4934-8d81-a869ec7aaab4';
  const guestAttachmentId='fd5c876b-d95d-4489-8e61-78527293175b';

  page.on('pageerror',error=>pageErrors.push(error.message));
  page.on('dialog',dialog=>{
   if(dialog.type()==='confirm')confirmationPrompts.push(dialog.message());
   return dialog.type()==='confirm'&&!consent?dialog.dismiss():dialog.accept();
  });
  await page.exposeFunction('fixturePrivateData',(namespace,payload,revision,id)=>{
   assert.equal(namespace,'settlement-state');
   assert.equal(id,owner);
   privateCalls++;
   if(payload===undefined)return {revision:accountRevision,payload:accountState};
   assert.equal(revision,accountRevision);
   accountWrites.push(namespace);
   accountState=payload;
   return {ok:true,revision:++accountRevision};
  });
  await page.exposeFunction('fixturePrivateDocuments',(kind,action,payload,id)=>{
   assert.equal(id,owner);
   if(action==='check-deleted')return {keys:[]};
   if(kind!=='migration'){
    if(action==='get')return {record:migrated?.documents.find(record=>record.kind===kind&&record.key===payload.key)||null};
    if(action==='list')return {records:migrated?.documents.filter(record=>record.kind===kind)||[]};
    accountWrites.push([kind,action]);
    throw Error('Unerwarteter Dokumentenschreibvorgang im Gasttest');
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
  await page.evaluate(()=>sessionStorage.setItem('nic-settlement-letter-template-v1','Nur lokaler Gasttext'));
  const originalAccount=structuredClone(accountState),originalGuest=await inspect();
  const promptedBefore=confirmationPrompts.length;
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:900});
   await page.reload();
   await ready();
   assert.equal(await page.getByRole('button',{name:/^Gast-(Stammdaten|Entwurf|Dateien|Abrechnungen|Einstellungen) prüfen$/}).count(),0);
   assert.equal(await page.locator('#abrechnung .wizard-step').count(),5);
   assert.deepEqual(await inspect(),originalGuest);
  }
  assert.equal(confirmationPrompts.length,promptedBefore);
  assert.equal(transfers,2);
  assert.deepEqual(accountWrites,[]);
  assert.deepEqual(accountState,originalAccount);
  const localRecords=await page.evaluate(name=>new Promise((resolve,reject)=>{
   const request=indexedDB.open(name);
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result,names=['documents','logos','pdfs'];
    const tx=db.transaction(names,'readonly');
    const counts=names.map(store=>tx.objectStore(store).count());
    tx.oncomplete=()=>{db.close();resolve(counts.map(count=>count.result));};
    tx.onabort=()=>{db.close();reject(tx.error);};
   };
  }),originalGuest.files);
  assert.deepEqual(localRecords,[1,2,1]);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('nic-settlement-archive-v1')),guestArchive);
  await page.evaluate(()=>sessionStorage.removeItem('fixture-signed-in'));
  await page.reload();
  await ready();
  assert.deepEqual(await inspect(),originalGuest);
  assert.deepEqual(accountState,originalAccount);
  assert.deepEqual(pageErrors,[]);
  console.log('Browser: Gast-Erstübernahme und unveränderte lokale sowie persönliche Daten ohne separate Gastaktionen geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
