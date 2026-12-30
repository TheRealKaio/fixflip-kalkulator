'use strict';
// Exercise the real sandbox and real settlement editors with a synthetic
// account transport. No request goes to a real account or database.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const draftKey='nic-settlement-draft-v1',archiveKey='nic-settlement-archive-v1';
async function run(browserType,name){
 const browser=await browserType.launch({headless:true,...(name==='Chromium'?{executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']}:{} )});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:950}});
  const page=await context.newPage();page.setDefaultTimeout(10000);
  const calls=[],errors=[];
  const regularId='22468b86-df99-4211-8c77-bbb987c84a81';
  const regularDraft={modelVersion:2,contactVersion:1,contacts:{[regularId]:['Vermieter/in','Echter','Kundenbestand']},objects:[],units:[],leases:[],fields:{},rows:[]};
  page.on('pageerror',e=>errors.push(e.message));
  await page.exposeFunction('fixturePrivateCall',(action,owner)=>{
   calls.push({action,owner});
   if(owner==='regular'&&action==='read')return {revision:1,payload:{values:{[draftKey]:JSON.stringify(regularDraft),[archiveKey]:'[]'}}};
   if(owner==='regular'&&action==='documents:list')return {records:[]};
   if(owner==='regular'&&action==='documents:get')return {record:null};
   throw Error('Unexpected personal API access from '+owner);
  });
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'}));
  await page.route('https://**',route=>route.abort());
  await page.addInitScript(()=>{
   if(!sessionStorage.getItem('fixture-initialized')){sessionStorage.setItem('fixture-initialized','yes');sessionStorage.setItem('fixture-owner','admin-a');}
   window.NICSettings={current:{access:{settlement:{download:'all',share:'all'}}}};
   window.NICAccess={enabled:true,get user(){
    const id=sessionStorage.getItem('fixture-owner');return id?{id,role:id.startsWith('admin-')?'admin':'user'}:null;
   },init:async()=>true,refresh:async()=>window.NICAccess.user,
   privateData:(_namespace,value)=>window.fixturePrivateCall(value===undefined?'read':'write',window.NICAccess.user?.id),
   privateDocuments:(_kind,action)=>window.fixturePrivateCall('documents:'+action,window.NICAccess.user?.id),
   authorizeSettlementPdfDownload:()=>window.fixturePrivateCall('quota',window.NICAccess.user?.id),
   settlementMail:{status:()=>window.fixturePrivateCall('mail',window.NICAccess.user?.id),request:()=>window.fixturePrivateCall('mail',window.NICAccess.user?.id)}};
  });
  const ready=()=>page.locator('#contactOverview').waitFor({state:'attached'});
  const read=()=>page.evaluate(k=>JSON.parse(NICDemo.store().getItem(k)),draftKey);
  const identity=()=>page.evaluate(()=>({key:NICDemo.store().key,database:NICDemo.store().database}));
  const change=async(value)=>{
   await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.evaluate(value=>NICDemo.change(value),value)]);
   await ready();
  };
  const button=(mode)=>page.getByRole('button',{name:mode,exact:true});
  const goMode=async(current,next,action)=>{
   await button(current).click();
   await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.getByRole('dialog',{name:current,exact:true}).getByRole('button',{name:action,exact:true}).click()]);
   await ready();await button(next).waitFor();
  };
  const addContact=async(last)=>{
   await page.locator('.tabs > [data-page="kontakte"]').click();
   await page.locator('#addContact').click();
   // Non-tenant role intentionally avoids the optional lease creation prompt.
   await page.locator('#settlementContactField0').selectOption({label:'Vermieter/in'});
   await page.locator('#settlementContactField1').fill('Test');
   await page.locator('#settlementContactField2').fill(last);
   await page.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Test '+last)}).waitFor();
  };
  const setOwner=async(next)=>{
   const previous=await page.evaluate(()=>performance.timeOrigin);
   await page.evaluate(next=>{sessionStorage.setItem('fixture-owner',next);window.dispatchEvent(new Event('nic-auth-changed'));},next);
   await page.waitForFunction(previous=>performance.timeOrigin!==previous&&window.NICDemo,previous);await ready();
  };
  await page.goto(url);await ready();await button('Demo-Modus').waitFor();
  assert.equal(await page.evaluate(()=>NICDemo.testActive),false);
  const demoInitial=await read(),demoIdentity=await identity();
  assert.equal(demoInitial.objects.length,3);assert.equal(calls.length,0);
  await addContact('DemoA');
  assert(Object.values((await read()).contacts).some(c=>c[2]==='DemoA'));
  await goMode('Demo-Modus','Test-Modus','Demo-Modus beenden');
  assert.deepEqual(await page.evaluate(()=>[NICDemo.active,NICDemo.testActive]),[false,true]);
  const testIdentity=await identity(),empty=await read();
  assert.notEqual(testIdentity.database,demoIdentity.database);
  assert.notEqual(testIdentity.key,demoIdentity.key);
  assert.deepEqual(empty.objects,[]);assert.deepEqual(empty.contacts,{});assert.deepEqual(empty.units,[]);assert.deepEqual(empty.leases,[]);
  assert.deepEqual(await page.evaluate(k=>JSON.parse(NICDemo.store().getItem(k)),archiveKey),[]);
  await assert.rejects(page.evaluate(()=>NICDemo.publicationSnapshot()),/nicht als Demodaten/);
  await assert.rejects(page.evaluate(()=>NICDemo.store().reset()),/nicht durch die Demo-Wiederherstellung/);
  await addContact('EigenA');
  await page.locator('.tabs > [data-page="objekte"]').click();
  await page.locator('#addObject').click();
  await page.locator('#propertyName').fill('Eigenes Testobjekt');
  await page.locator('#propertyUnits').fill('1');
  await page.locator('#saveProperty').click();
  await page.locator('#objectOverview').getByRole('button',{name:'Eigenes Testobjekt bearbeiten',exact:true}).click();
  await page.locator('#objectDocumentList').locator('..').locator(':scope > summary').click();
  await page.locator('#objectDocumentUpload').waitFor({state:'visible'});
  await page.locator('#objectDocumentFile').setInputFiles({name:'nur-test.txt',mimeType:'text/plain',buffer:Buffer.from('isolated test document')});
  await page.locator('#objectDocumentList').getByRole('button',{name:/nur-test.txt ·/}).waitFor().catch(async error=>{throw Error(error.message+' · '+JSON.stringify(await page.locator('#objectDocumentList').evaluate(el=>({open:el.parentElement.open,status:el.parentElement.querySelector('[role=status]')?.textContent,list:el.textContent,input:el.parentElement.querySelector('input')?.files?.length}))));});
  const pdfBytes=Buffer.from('%PDF-1.4\n% isolated test bytes\n%%EOF','utf8');
  await page.locator('#objectDocumentFile').setInputFiles({name:'nur-test.pdf',mimeType:'application/pdf',buffer:pdfBytes});
  await page.locator('#objectDocumentList').getByRole('button',{name:/nur-test.pdf ·/}).waitFor();
  const rawDocs=()=>page.evaluate(async()=>{
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(NICDemo.store().database,1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   try{
    const rows=await new Promise((resolve,reject)=>{const r=db.transaction('contactDocuments','readonly').objectStore('contactDocuments').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    return rows.map(({name,blob})=>({name,type:blob.type,bytes:Array.from(blob.bytes)})).sort((a,b)=>a.name.localeCompare(b.name));
   }finally{db.close();}
  });
  const expectedDocs=[{name:'nur-test.pdf',type:'application/pdf',bytes:[...pdfBytes]},{name:'nur-test.txt',type:'text/plain',bytes:[...Buffer.from('isolated test document')]}];
  assert.deepEqual(await rawDocs(),expectedDocs);
  const freeData=await read();
  assert.equal(freeData.objects.length,1);assert.equal(Object.keys(freeData.contacts).length,1);
  assert.match(freeData.objects[0].id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(calls.length,0);
  await page.reload();await ready();await button('Test-Modus').waitFor();
  assert.deepEqual(await identity(),testIdentity);assert.deepEqual((await read()).objects,freeData.objects);
  await page.locator('.tabs > [data-page="objekte"]').click();
  await page.locator('#objectOverview').getByRole('button',{name:'Eigenes Testobjekt bearbeiten',exact:true}).click();
  await page.locator('#objectDocumentList').locator('..').locator(':scope > summary').click();
  await page.locator('#objectDocumentUpload').waitFor({state:'visible'});
  await page.locator('#objectDocumentList').getByRole('button',{name:/nur-test.txt ·/}).waitFor().catch(async error=>{throw Error(error.message+' · '+JSON.stringify(await page.locator('#objectDocumentList').evaluate(el=>({open:el.parentElement.open,status:el.parentElement.querySelector('[role=status]')?.textContent,list:el.textContent,input:el.parentElement.querySelector('input')?.files?.length}))));});
  await page.getByRole('button',{name:'Einstellungen öffnen'}).click();
  await page.locator('.settings-menu > summary').click();
  const mailOption=page.locator('[data-section-option="mailkonfiguration"]');
  assert.equal(await mailOption.isVisible(),true,'Admin test workspace can test mail configuration');
  await mailOption.click();
  const mailPage=page.locator('#mailkonfiguration');
  await mailPage.locator('.mail-reply-settings summary').click();
  await mailPage.locator('[data-mail-address="test"]').click();
  assert.match(await mailPage.locator('[data-mail-verification-status]').textContent(),/simuliert/);
  await mailPage.locator('[data-provider]').selectOption('microsoft');
  await mailPage.locator('[data-connect]').click();
  await mailPage.locator('[data-disconnect]').waitFor({state:'visible'});
  assert.match(await mailPage.locator('[data-status]').textContent(),/simuliert/);
  await mailPage.locator('[data-disconnect]').click();
  await mailPage.locator('[data-connect]').waitFor({state:'visible'});
  assert.equal(calls.length,0,'No actual mail or private API calls in admin test workspace');
  await page.getByRole('button',{name:'Einstellungen schließen'}).click();
  assert.equal(await page.locator('#printPreviewButton').isHidden(),true);
  await page.emulateMedia({media:'print'});assert.equal(await page.locator('[data-settlement]').isVisible(),false);await page.emulateMedia({media:'screen'});
  await goMode('Test-Modus','Demo-Modus','Demo-Modus aktivieren');
  assert.deepEqual(await identity(),demoIdentity);
  assert(Object.values((await read()).contacts).some(c=>c[2]==='DemoA'));
  assert(!Object.values((await read()).contacts).some(c=>c[2]==='EigenA'));
  await button('Demo-Modus').click();
  const modal=page.getByRole('dialog',{name:'Demo-Modus',exact:true});
  await modal.getByRole('button',{name:'Demo-Daten wiederherstellen'}).click();
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.getByRole('dialog',{name:'Demo-Daten zurücksetzen?'}).getByRole('button',{name:'Wiederherstellen',exact:true}).click()]);
  await ready();await button('Demo-Modus').waitFor();
  assert.deepEqual((await read()).objects,demoInitial.objects);
  assert(!Object.values((await read()).contacts).some(c=>c[2]==='DemoA'));
  assert.notEqual((await identity()).database,demoIdentity.database);
  await change(false);await button('Test-Modus').waitFor();
  assert.deepEqual(await identity(),testIdentity);
  assert.deepEqual((await read()).objects,freeData.objects,'Demo reset must not delete own test data');
  assert.deepEqual(await rawDocs(),expectedDocs,'Demo reset cannot alter test PDF or text bytes');
  await setOwner('admin-b');await button('Demo-Modus').waitFor();
  await change(false);await button('Test-Modus').waitFor();
  assert.deepEqual((await read()).objects,[]);assert.notEqual((await identity()).key,testIdentity.key);
  await setOwner('regular');assert.equal(await page.evaluate(()=>NICDemo.testActive),false);assert.equal(await page.locator('.nic-demo-indicator').count(),0);
  assert(calls.some(c=>c.owner==='regular'&&c.action==='read'));
  const regularContact=page.locator('#contactOverview').getByRole('button',{name:/Echter Kundenbestand/});
  await page.locator('.tabs > [data-page="kontakte"]').click();await regularContact.waitFor();
  await change(true);await button('Demo-Modus').waitFor();assert.equal((await read()).objects.length,3);
  assert(!Object.values((await read()).contacts).some(c=>c[2]==='Kundenbestand'));
  await change(false);assert.equal(await page.locator('.nic-demo-indicator').count(),0);
  await page.locator('.tabs > [data-page="kontakte"]').click();await regularContact.waitFor();
  await setOwner('');await button('Demo-Modus').waitFor();
  assert.equal((await read()).objects.length,3);
  assert(calls.every(c=>c.owner==='regular'&&['read','documents:list','documents:get'].includes(c.action)),'No administrator or guest private API activity: '+JSON.stringify(calls));
  assert.deepEqual(errors,[]);
  console.log(name+': admin demo reset and mode switching, separate test contacts/objects/files, account isolation, regular user and guest regression passed.');
 }finally{await browser.close();}
}
(async()=>{for(const [type,name] of (process.env.IMMO_WEBKIT_ONLY==='1'?[[webkit,'WebKit']]:[[chromium,'Chromium'],[webkit,'WebKit']]))await run(type,name);})().catch(error=>{console.error(error);process.exitCode=1;});
