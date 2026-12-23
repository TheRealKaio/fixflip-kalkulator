'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');

const draftKey = 'nic-settlement-draft-v1';
const archiveKey = 'nic-settlement-archive-v1';
const source = ['immo-profitability.js','settlement-demo.js','nebenkostenabrechnung.js']
 .map(file=>fs.readFileSync('assets/'+file,'utf8')).join('\n');
const url = 'http://localhost/nebenkostenabrechnung/?modus=manuell';
const readDraft = page => page.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)),draftKey);

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try {
  const context=await browser.newContext({viewport:{width:1440,height:950}});
  const page=await context.newPage();
  const errors=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',error=>errors.push(error.message));
  const privateCalls=[];
  await page.exposeFunction('accountCall',(kind,owner,value)=>{
   privateCalls.push({kind,owner,value});
   if(kind==='read')return {revision:0,payload:null};
   throw Error('Unerwartete produktive Aktion aus der Demo.');
  });
  await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/**',route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop();
   return route.fulfill({path:require.resolve('pdfjs-dist/build/'+name),contentType:'text/javascript',
    headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.route('http://localhost/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path.startsWith('/import-samples/demo/'))return route.fulfill({path:'assets'+path});
   if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'});
  });
  await page.addInitScript(()=>{
   window.NICAccess={
    enabled:true,
    get user(){
     const id=sessionStorage.getItem('fixture-owner');
     return id?{id,role:id==='admin'?'admin':'user'}:null;
    },
    init:async()=>true, refresh:async()=>true,
    login:async(admin,register)=>{window.registrationOpened=register;},
    privateData:(namespace,value)=>window.accountCall(value===undefined?'read':'write',window.NICAccess.user.id,value),
    privateDocuments:()=>window.accountCall('documents',window.NICAccess.user?.id),
    authorizeSettlementPdfDownload:()=>window.accountCall('quota',window.NICAccess.user?.id)
   };
   window.NICSettings={current:{access:{settlement:{download:'hidden',share:'hidden'}}}};
  });
  page.on('dialog',dialog=>dialog.accept());
  const indicator=page.getByRole('button',{name:'Demo-Modus',exact:true});
  const ready=()=>page.locator('#contactOverview').waitFor({state:'attached'});
  const contactTab=()=>page.locator('.tabs > [data-page="kontakte"]').click();
  const addContact=async name=>{
   await contactTab();
   await page.locator('#addContact').click();
   await page.locator('#settlementContactField0').selectOption({label:'Mieter/in'});
   await page.locator('#settlementContactField1').fill('Nia');
   await page.locator('#settlementContactField2').fill(name);
   await page.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+name)}).waitFor();
  };
  await page.goto(url);
  await ready();
  await indicator.waitFor();
  const initial=await readDraft(page);
  assert.equal(initial.objects.length,3);
  assert.equal(initial.units.length,3);
  assert.equal(initial.leases.filter(lease=>lease.unitId===initial.units[2].id).length,2);
  assert.equal(initial.units[1].meters[0].readings.length,2);
  const calculations=await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store();
   const draft=JSON.parse(store.getItem(draftKey));
   const archive=JSON.parse(store.getItem(archiveKey));
   const api=window.NICProfitability;
   const statuses=draft.objects.map(object=>api.billingYearStatuses({...draft,archive,draft,objectId:object.id,years:[2025]})[2025]);
   const report=api.build({...draft,archive,draft,year:2025,objectId:draft.objects[0].id,asOf:'2025-12-31'});
   return {statuses,rent:report.totals.coldRent,wealth:api.portfolioWealth(report).total};
  },{draftKey,archiveKey});
  assert.deepEqual(calculations.statuses,['Abrechnung erledigt','Abrechnung unvollständig','Abrechnung erledigt']);
  assert.equal(calculations.rent,1020000);
  assert.equal(typeof calculations.wealth,'number');
  assert.equal(await page.locator('#printPreviewButton').isHidden(),true);
  await indicator.click();
  const modal=page.getByRole('dialog',{name:'Demo-Modus'});
  assert.equal(await modal.getByRole('button',{name:'Demo-Modus beenden'}).count(),0);
  assert.equal(await modal.getByText('Beispieldateien').count(),0);
  await modal.getByRole('button',{name:'Kostenlos registrieren'}).click();
  assert.equal(await page.evaluate(()=>window.registrationOpened),true);
  await page.evaluate(()=>window.NICSettings.current.access.settlement.download='all');
  await page.setViewportSize({width:390,height:700});
  await indicator.click();
  await modal.getByText('Beispieldateien',{exact:true}).click();
  const example=modal.getByRole('link',{name:'Hausgeldabrechnung mit Heizkostenanlage'});
  assert.match(await example.getAttribute('href'),/hausgeldabrechnung-mit-heizkostenanlage\.pdf$/);
  await example.click();
  const preview=page.getByRole('dialog',{name:'Hausgeldabrechnung mit Heizkostenanlage'});
  await preview.getByRole('img',{name:'PDF-Seite 2 von 2'}).waitFor({timeout:15000});
  assert.equal(context.pages().length,1,'PDF stays in the application');
  await preview.getByRole('button',{name:'Schließen',exact:true}).click();
  assert.equal(await example.evaluate(link=>document.activeElement===link),true);
  assert.equal(await modal.getByText('Beispieldateien',{exact:true}).isVisible(),true);
  await modal.getByRole('button',{name:'Schließen',exact:true}).click();
  await page.setViewportSize({width:1440,height:950});
  await addContact('Browserdemo');
  const created=Object.entries((await readDraft(page)).contacts).find(([,contact])=>contact[2]==='Browserdemo');
  assert.match(created[0],/^[a-f0-9-]{36}$/);
  await page.reload();
  await ready();
  assert.deepEqual((await readDraft(page)).contacts[created[0]],created[1]);
  const otherTab=await page.context().newPage();
  await otherTab.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}
   :{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'}));
  await otherTab.addInitScript(()=>{window.NICAccess={user:null,enabled:false,init:async()=>false};});
  await otherTab.goto(url);
  await otherTab.locator('#contactOverview').waitFor({state:'attached'});
  await contactTab();
  await page.locator('#contactOverview').getByRole('button',{name:/Nia Browserdemo/}).click();
  await page.locator('#contactDetailPanel .editor-delete').click();
  await page.locator('#contactOverview').getByRole('button',{name:/Nia Browserdemo/}).waitFor({state:'detached'});
  await otherTab.waitForFunction(({draftKey,id})=>window.NICDemo?.active&&
   !JSON.parse(window.NICDemo.store().getItem(draftKey)).contacts[id],{draftKey,id:created[0]});
  await otherTab.close();
  await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store();
   store.setItems({[draftKey]:JSON.stringify({modelVersion:2,contactVersion:1,objects:[],units:[],leases:[],contacts:{},fields:{},rows:[]}),[archiveKey]:'[]'});
  },{draftKey,archiveKey});
  await page.reload();
  await ready();
  assert.equal((await readDraft(page)).objects.length,0);
  await indicator.click();
  await modal.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
  await page.waitForLoadState('domcontentloaded');
  await ready();
  assert.deepEqual((await readDraft(page)).objects,initial.objects);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),draftKey),null);
  assert.deepEqual(privateCalls,[]);
  for(const owner of ['account','admin']){
   await page.evaluate(owner=>{
    sessionStorage.setItem('fixture-owner',owner);
    window.dispatchEvent(new Event('nic-auth-changed'));
   },owner);
   await page.waitForLoadState('domcontentloaded');
   await ready();
   assert.equal(await indicator.count(),0);
   assert.equal(await page.evaluate(()=>window.NICDemo.active),false);
   await page.evaluate(()=>window.NICDemo.change(true));
   await page.waitForLoadState('domcontentloaded');
   await indicator.waitFor();
   await ready();
   const calls=privateCalls.length;
   assert.equal((await readDraft(page)).contacts[created[0]],undefined);
   await addContact(owner);
   await contactTab();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+owner)}).click();
   await page.locator('#contactDetailPanel .editor-delete').click();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+owner)}).waitFor({state:'detached'});
   assert.equal(privateCalls.length,calls);
   await indicator.click();
   await modal.getByRole('button',{name:'Demo-Modus beenden'}).click();
   await page.waitForLoadState('domcontentloaded');
   await ready();
   assert.equal(await indicator.count(),0);
  }
  await page.evaluate(()=>sessionStorage.removeItem('fixture-owner'));
  await page.reload();
  await indicator.waitFor();
  assert.deepEqual(Object.keys((await readDraft(page)).contacts),Object.keys(initial.contacts));
  await page.goto(url.replace('manuell','upload'));
  await ready();
  await page.locator('#wegUploadInput').setInputFiles('assets/import-samples/demo/hausgeldabrechnung-mit-heizkostenanlage.pdf');
  await page.waitForFunction(key=>{
    const draft=JSON.parse(window.NICDemo.store().getItem(key));
    return draft.ocrImportAudit?.rawText?.includes('Heizkostenabrechnung') && draft.ocrImportAudit.imported>=4;
  },draftKey,{timeout:15000});
  const imported=await readDraft(page);
  assert.match(imported.ocrImportAudit.rawText,/1\.020,00/);
  assert.deepEqual(errors,[]);
  console.log('Demo-Start, Kontakte, persistentes Löschen, Reset, Kontowechsel, Admin und Funktionssperren geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
