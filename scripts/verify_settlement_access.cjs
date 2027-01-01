'use strict';
// Exercise the real shadow-DOM workspace, with an isolated account/settings transport.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><link rel="stylesheet" href="/theme.css"><main id="nicContentView"><p id="public-content">Informationen zur Mieterabrechnung</p><a class="nic-copy-tile" data-nic-settlement-action="manual" href="/nebenkostenabrechnung/?modus=manuell">Manuell erfassen</a></main><script src="/one-tap-select.js"></script><script src="/app.js"></script></html>';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']});
 try{
 for(const viewport of [{width:1440,height:950},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',route=>{
   const f=new URL(route.request().url()).pathname;
   if(f==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
   if(f==='/one-tap-select.js')return route.fulfill({contentType:'text/javascript',path:'assets/one-tap-select.js'});
   if(f==='/theme.css')return route.fulfill({contentType:'text/css',path:'assets/immocheck-brand-theme.css'});
   if(f==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
   return route.fulfill({contentType:'text/html',body:html});
  });
  let stored={revision:1,payload:{values:{
   'nic-settlement-draft-v1':JSON.stringify({modelVersion:2,contactVersion:1,contacts:{},objects:[],units:[],leases:[],fields:{},rows:[]}),
   'nic-settlement-archive-v1':JSON.stringify([{id:'fixture-report',year:2025,objectId:'fixture-object',objectName:'Testobjekt',unit:'WE 1',tenantName:'Vermieter gesamt',report:'Bericht',pdfId:'fixture-pdf',savedAt:'2026-01-01T00:00:00Z'}])
  }}};
  const baseline=JSON.stringify(stored);
  await page.exposeFunction('fixturePrivateData',async(namespace,value,revision)=>{
   assert.equal(namespace,'settlement-state');
   if(value===undefined)return stored;
   assert.equal(revision,stored.revision);
   stored={payload:value,revision:revision+1};
   return {ok:true,revision:stored.revision};
  });
  await page.addInitScript(()=>{
   const person=new URLSearchParams(location.search).get('person');
   const user=person?{id:'fixture-'+person,role:person==='admin'?'admin':'user'}:null;
   if(person==='demo')sessionStorage.setItem('nic-settlement-demo-v1:active',user.id);
   else sessionStorage.removeItem('nic-settlement-demo-v1:active');
   window.NICAccess={enabled:true,user,init:async()=>true,refresh:async()=>true,
    privateData:(...args)=>window.fixturePrivateData(...args),privateDocuments:async()=>({records:[],keys:[]})};
   const rules=new URLSearchParams(location.search).get('locked')==='app'?{app:'hidden'}:{contacts:'hidden',statistics:'users',step3:'hidden',settings:'users'};
   window.NICSettings={current:{access:{settlement:rules}}};
  });
  await page.goto('http://localhost/nebenkostenabrechnung/?locked=app');
  await page.locator('#public-content').waitFor();
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell&locked=app');
  await page.locator('[data-settlement-access-gate]').waitFor();
  assert.equal(await page.locator('[data-settlement]').count(),0);
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await page.locator('[data-settlement]').waitFor();
  for(const key of ['contacts','statistics','step3']){
   const controls=page.locator('[data-settlement-feature="'+key+'"]');
   assert(await controls.count()>0,key+' controls are present');
   assert.equal(await controls.first().getAttribute('aria-disabled'),'true',key+' controls disabled');
  }
  const settingsGear=page.locator('.settings-gear');
  assert(await settingsGear.isVisible(),'Settings remains visible when guest access is restricted');
  assert.equal(await settingsGear.getAttribute('aria-disabled'),'true','Guest needs registration for settings');
  await settingsGear.evaluate(el=>el.click());
  assert.equal(await page.locator('.settings-dialog[open]').count(),0,'Guest cannot open settings');
  await page.evaluate(()=>{NICSettings.current.access.settlement.settings='all';window.dispatchEvent(new Event('nic-settings-updated'));});
  await settingsGear.click();await page.locator('.settings-dialog[open]').waitFor();
  await page.evaluate(()=>{NICSettings.current.access.settlement.settings='hidden';window.dispatchEvent(new Event('nic-settings-updated'));});
  assert.equal(await page.locator('.settings-dialog[open]').count(),0,'Revoking access closes the open dialog');
  assert.equal(await settingsGear.getAttribute('aria-disabled'),'true');
  await settingsGear.evaluate(el=>el.click());assert.equal(await page.locator('.settings-dialog[open]').count(),0,'Disabled gear cannot reopen dialog');
  await page.evaluate(()=>document.querySelector('[data-settlement]').shadowRoot.querySelector('[data-page="kontakte"]').click());
  assert.equal(await page.locator('#kontakte.page.active').count(),0,'programmatic click denied');
  await page.evaluate(()=>{NICSettings.current.access.settlement.contacts='all';window.dispatchEvent(new Event('nic-settings-updated'));});
  await page.evaluate(()=>document.querySelector('[data-settlement]').shadowRoot.querySelector('[data-page="kontakte"]').click());
  assert.equal(await page.locator('#kontakte.page.active').count(),1,'reactivation permits the same action');
  // The actual combined menu must be reachable if either review or sending is enabled.
  for(const person of ['demo','admin','normal']){
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell&person='+person);
   await page.locator('[data-settlement]').waitFor();
   assert.equal(await page.locator('[data-settlement-feature="statistics"]').first().getAttribute('aria-disabled'),null,person+' signed in');
   assert.equal(await settingsGear.getAttribute('aria-disabled'),null,person+' signed in: settings available');
   await settingsGear.click();await page.locator('.settings-dialog[open]').waitFor();
   await page.evaluate(()=>{NICSettings.current.access.settlement.settings='hidden';window.dispatchEvent(new Event('nic-settings-updated'));});
   assert.equal(await page.locator('.settings-dialog[open]').count(),person==='admin'?1:0,person+' settings access');
   assert.equal(await settingsGear.getAttribute('aria-disabled'),person==='admin'?null:'true',person+' settings policy');
   if(person==='admin')await page.getByRole('button',{name:'Einstellungen schließen'}).click();
   await page.evaluate(()=>{Object.assign(NICSettings.current.access.settlement,{reports:'hidden',sending:'all'});window.dispatchEvent(new Event('nic-settings-updated'));});
   await page.evaluate(()=>document.querySelector('[data-settlement]').shadowRoot.querySelector('[data-page="abrechnungen"]').click());
   await page.locator('#abrechnungen.page.active').waitFor();
   // The seeded archive rows are for 2025, regardless of the current calendar year.
   await page.locator('#archiveFilterJahr').selectOption('2025',{force:true});
   const preview=page.locator('.archive-actions [data-settlement-feature="view"]').first();
   await preview.waitFor({state:'attached'});
   assert.equal(await preview.getAttribute('aria-disabled'),person==='admin'?null:'true',person+' review policy');
   const mark=page.locator('.archive-actions [data-settlement-feature="markSent"]').first();
   if(person==='normal'){
    assert.equal(await mark.getAttribute('aria-disabled'),null,'normal user can mark sent when review disabled');
    await mark.evaluate(el=>el.click());
    await page.waitForFunction(()=>document.querySelector('[data-settlement]').shadowRoot.querySelector('.archive-status')?.textContent.includes('Versand selbst bestätigt'));
    assert.equal(JSON.parse(stored.payload.values['nic-settlement-archive-v1'])[0].sentBy,'user','only authorized action updates archive');
   }else assert.equal(await mark.getAttribute('aria-disabled'),null,person+' authenticated demo permits local marking');
   await page.evaluate(()=>{Object.assign(NICSettings.current.access.settlement,{reports:'all',sending:'hidden'});window.dispatchEvent(new Event('nic-settings-updated'));});
   assert.equal(await preview.getAttribute('aria-disabled'),null,person+' review re-enabled');
   assert.equal(await mark.getAttribute('aria-disabled'),person==='admin'?null:'true',person+' send policy');
   const before=JSON.stringify(stored);
   await mark.evaluate(el=>el.click());
   assert.equal(JSON.stringify(stored),before,'disabled click cannot write account data');
   await page.evaluate(()=>{NICSettings.current.access.settlement.app='hidden';window.dispatchEvent(new Event('nic-settings-updated'));});
   if(person==='admin')assert.equal(await page.locator('[data-settlement-access-gate]').count(),0);else await page.locator('[data-settlement-access-gate]').waitFor();
   assert.equal(JSON.stringify(stored),before,'disabled app preserves saved data');
  }
  assert.notEqual(JSON.stringify(stored),baseline,'normal mode permitted mark operation exercised');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Settlement access, public content, app direct route, guest demo and reactivation:',viewport.width);
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
