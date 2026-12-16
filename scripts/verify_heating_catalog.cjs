'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const key='nic-settlement-heating-catalog-v1';
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const html='<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script></html>';
const database=new Map();
let failWrite=false;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  async function setup({width=1440,height=1100,owner=null,guestCatalog=null}={}){
   const page=await browser.newPage({viewport:{width,height}});
   page.setDefaultTimeout(10000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
   page.on('dialog',dialog=>dialog.accept());
   await page.route('http://localhost/**',route=>{
    const url=route.request().url();
    if(url.endsWith('/checkbox.css'))return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
    return route.fulfill(url.endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:html});
   });
   if(guestCatalog){
    await page.addInitScript(({key,catalog})=>localStorage.setItem(key,JSON.stringify(catalog)),{key,catalog:guestCatalog});
   }
   if(owner){
    await page.exposeFunction('fixtureMigrate',async(kind,action,payload,id)=>{
     assert.equal(kind,'migration');assert.equal(action,'migrate');assert.equal(payload.owner,undefined);
     assert(!database.has(id));assert.equal(payload.documents.length,0);
     database.set(id,{payload:{values:payload.values},revision:1});return {ok:true,revision:1};
    });
    await page.exposeFunction('fixtureTransport',async (namespace,payload,revision,id)=>{
     assert.equal(namespace,'settlement-state');
     const current=database.get(id)||{payload:null,revision:0};
     if(payload===undefined||payload===null)return current;
     if(failWrite){failWrite=false;throw Error('Network unavailable');}
     assert.equal(revision,current.revision);
     database.set(id,{payload:JSON.parse(JSON.stringify(payload)),revision:revision+1});
     return {ok:true,revision:revision+1};
    });
    await page.addInitScript(id=>{
     window.NICAccess={enabled:true,user:{id},init:async()=>true,refresh:async()=>true,
      privateData:(...args)=>window.fixtureTransport(...args),
      privateDocuments:(...args)=>window.fixtureMigrate(...args,id)};
    },owner);
   }
   await page.goto(url);await page.locator('.settings-gear').waitFor();
   return {page,errors};
  }
  async function openSettings(page){
   await page.locator('.settings-gear').click();
   await page.locator('.settings-menu > summary').click();
   await page.locator('[data-section-option="heizen-warmwasser"]').click();
   await page.locator('#heizen-warmwasser').waitFor();
  }
  const screenshot=async(page,name)=>{
   if(!process.env.NIC_SCREENSHOT_DIR)return;
   fs.mkdirSync(process.env.NIC_SCREENSHOT_DIR,{recursive:true});
   await page.screenshot({path:path.join(process.env.NIC_SCREENSHOT_DIR,name),animations:'disabled'});
  };
  const {page,errors}=await setup();
  await openSettings(page);
  assert.deepEqual(await page.locator('.settings-menu [data-section-option]').evaluateAll(nodes=>nodes.map(n=>n.textContent.trim())),
   ['1. Verteilerschlüssel','2. Verteilerschlüssel-Zuordnung','3. Heizen und Warmwasser','4. Vorlagen','5. Logo','6. Datenexport','7. E-Mail-Konfiguration']);
  assert.equal(await page.locator('.heating-row').count(),7);
  await screenshot(page,'Heizen-Desktop.png');
  await page.getByRole('tab',{name:'Warmwasser'}).click();assert.equal(await page.locator('.heating-row').count(),5);
  await page.getByRole('tab',{name:'Zählerarten'}).click();assert.equal(await page.locator('.heating-row').count(),6);
  assert.match(await page.locator('[data-record-id="meter-allocator"]').innerText(),/Einheiten/);
  await page.getByRole('button',{name:'+ Eintrag hinzufügen'}).click();
  await page.locator('.heating-new').getByLabel('Bezeichnung').fill('Solarzähler');
  await page.locator('.heating-new').getByLabel('Maßeinheiten, durch Komma getrennt').fill('kWh, MWh');
  await page.locator('.heating-new').getByRole('button',{name:'Hinzufügen'}).click();
  assert.equal(await page.locator('.heating-row').count(),7);
  await page.locator('[data-record-id="meter-cold-water"] input[type=text]').fill('Kaltwasser im Haus');
  await page.locator('[data-record-id="meter-gas"] input[type=checkbox]').uncheck();
  await page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  let catalog=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const custom=catalog.meters.at(-1).id;
  assert.equal(catalog.meters[0].label,'Kaltwasser im Haus');assert.equal(catalog.meters[4].active,false);
  await page.reload();await openSettings(page);
  await page.getByRole('tab',{name:'Zählerarten'}).click();
  assert.equal(await page.locator('[data-record-id="meter-cold-water"] input[type=text]').inputValue(),'Kaltwasser im Haus');
  await page.getByRole('button',{name:'Vorlage auf Standard zurücksetzen'}).click();
  await page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  catalog=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(catalog.meters.at(-1).id,custom);assert.equal(catalog.meters.at(-1).active,false);
  await page.locator('.settings-close').click();
  assert.deepEqual(errors,[]);
  await page.close();

  const mobile=await setup({width:390,height:844});
  await openSettings(mobile.page);
  await screenshot(mobile.page,'Heizen-Smartphone.png');
  for(const width of [320,390,768,1024]){
   await mobile.page.setViewportSize({width,height:844});
   for(const name of ['Heizarten','Warmwasser','Zählerarten']){
    await mobile.page.getByRole('tab',{name}).click();
    const tabSize=await mobile.page.locator('.heating-tabs').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,children:[...el.children].map(c=>[c.clientWidth,c.scrollWidth,getComputedStyle(c).fontSize])}));
    assert(tabSize.scroll<=tabSize.width+1,'tab overflow '+width+' '+JSON.stringify(tabSize));
    assert(await mobile.page.locator('.heating-catalog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'card overflow '+width);
   }
  }
  await mobile.page.setViewportSize({width:390,height:844});
  await mobile.page.locator('.settings-close').click();
  await mobile.page.evaluate(()=>localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({
   modelVersion:2,objects:[{id:'o',fields:{propertyName:'Musterobjekt',propertyUnits:'1'}}],
   units:[{id:'u',objectId:'o',name:'Wohnung 1'}],leases:[],contacts:[]
  })));
  await mobile.page.reload();
  await mobile.page.locator('.settlement-page-menu > summary').click();
  await mobile.page.locator('.settlement-page-menu [data-section-option="objekte"]').click();
  await mobile.page.locator('#objectOverview').getByRole('button',{name:'Musterobjekt bearbeiten'}).click();
  const draftBefore=await mobile.page.evaluate(()=>localStorage.getItem('nic-settlement-draft-v1'));
  const footer=mobile.page.locator('#objectDetailPanel .foot-actions');
  assert.equal(await footer.locator('.editor-preparation-button').count(),2);
  assert.equal(await footer.locator('.editor-delete').isVisible(),true);
  const sameLine=async el=>el.locator('button').evaluateAll(nodes=>{
   const ys=nodes.filter(n=>n.getClientRects().length).map(n=>n.getBoundingClientRect().top);
   return Math.max(...ys)-Math.min(...ys)<12;
  });
  assert(await sameLine(footer),'object footer wraps');
  await footer.scrollIntoViewIfNeeded();await screenshot(mobile.page,'Objekt-Symbole.png');
  await mobile.page.locator('.settlement-page-menu > summary').click();
  await mobile.page.locator('.settlement-page-menu [data-section-option="einheiten"]').click();
  const unitFooter=mobile.page.locator('#unitEntryCard .foot-actions');
  assert.equal(await unitFooter.locator('.editor-preparation-button').count(),2);
  const unitState=await unitFooter.evaluate(el=>({html:el.outerHTML,visible:[...el.querySelectorAll('button')].map(b=>[b.title,b.getClientRects().length])}));
  assert.equal(await unitFooter.locator('.editor-preparation-button').first().isVisible(),true,JSON.stringify(unitState));
  assert(await sameLine(unitFooter),'unit footer wraps');
  await unitFooter.scrollIntoViewIfNeeded();await screenshot(mobile.page,'Einheit-Symbole.png');
  await unitFooter.getByRole('button',{name:'Zählerverwaltung für die Einheit'}).click();
  assert.equal(await mobile.page.evaluate(()=>localStorage.getItem('nic-settlement-draft-v1')),draftBefore,'Preparation changed master data');
  assert.deepEqual(mobile.errors,[]);await mobile.page.close();

  const auth=await setup({owner:'account-a'});
  await openSettings(auth.page);
  await auth.page.locator('[data-record-id="heat-gas"] input[type=text]').fill('Gas A');
  failWrite=true;
  await auth.page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await auth.page.getByText(/Speicherung nicht bestätigt. Bitte erneut versuchen/).waitFor();
  assert(!database.has('account-a'));
  await auth.page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await auth.page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  assert.equal(JSON.parse(database.get('account-a').payload.values[key]).heating[0].label,'Gas A');
  await auth.page.reload();await openSettings(auth.page);
  assert.equal(await auth.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gas A');
  assert.deepEqual(auth.errors,[]);
  const other=await setup({owner:'account-b'});await openSettings(other.page);
  assert.equal(await other.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gasheizung');
  assert(!database.has('account-b'));
  const guestCatalog=JSON.parse(fs.readFileSync('server/tests/fixtures/heating-catalog-v1.json','utf8'));
  guestCatalog.heating[0].label='Gast Gas';
  const migration=await setup({owner:'account-c',guestCatalog});
  await openSettings(migration.page);
  assert.equal(await migration.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gast Gas');
  assert.equal(JSON.parse(database.get('account-c').payload.values[key]).heating[0].label,'Gast Gas');
  assert.deepEqual(migration.errors,[]);
  await migration.page.close();
  await other.page.close();await auth.page.close();
  console.log('PASS: heating settings, responsive layout, prepared icons, persistence, retry and account isolation');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
