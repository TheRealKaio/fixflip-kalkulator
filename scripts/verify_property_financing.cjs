'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('assets/immo-profitability.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const draftKey='nic-settlement-draft-v1';
const years={previous:String(new Date().getFullYear()-1),current:String(new Date().getFullYear())};
const fixture={modelVersion:2,objects:[{id:'o',fields:{propertyName:'Musterobjekt',propertyUnits:'1',propertyArea:'60'}}],
 units:[{id:'u',objectId:'o',name:'Wohnung A',area:'60'}],leases:[],contacts:[],fields:{},rows:[]};
const historical={status:'financed',principalCents:15000000,monthlyRateCents:123456,monthlyInterestCents:23456,annualDepreciationCents:120000};
const initial=(withHistory=false)=>{
 const data=structuredClone(fixture);
 if(withHistory)data.objects[0].financing={[years.previous]:historical};
 return {revision:1,payload:{values:{[draftKey]:JSON.stringify(data)}}};
};
const database=new Map([[1,initial(true)],[2,initial()]]);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  async function pageFor(owner){
   const page=await browser.newPage({viewport:{width:1440,height:950}});
   page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',error=>{errors.push(error.message);console.error(error.stack);});page.on('dialog',dialog=>dialog.message().startsWith('Alle aktuellen Finanzierungsangaben')?dialog.accept():dialog.dismiss());
   await page.route('http://localhost/**',route=>route.request().url().endsWith('/checkbox.css')?
    route.fulfill({contentType:'text/css',path:'assets/checkbox.css'}):route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:
    {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
   if(owner){
    await page.exposeFunction('financingTestState',async(namespace,payload,revision,id)=>{
     assert.equal(namespace,'settlement-state');assert.equal(id,owner);
     const state=database.get(id);if(!payload)return state;
     assert.equal(revision,state.revision);
     database.set(id,{payload:structuredClone(payload),revision:revision+1});
     return {ok:true,revision:revision+1};
    });
    await page.addInitScript(id=>{window.NICAccess={enabled:true,user:{id},init:async()=>true,refresh:async()=>true,
     privateData:(...args)=>window.financingTestState(...args)};},owner);
   }else{
    await page.addInitScript(({key,data})=>localStorage.setItem(key,JSON.stringify(data)),{key:draftKey,data:fixture});
   }
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
   await page.locator('#objectDetailPanel').waitFor({state:'attached'});
   return {page,errors};
  }
async function openPropertyView(page,name){
 const active=page.locator('.shell > .page.active');
 const current=await active.getAttribute('id');
 if(current!=='objekte'&&current!=='einheiten'){
  const menu=page.locator('.settlement-page-menu');
  if(await menu.isVisible()){await menu.locator('summary').click();await menu.locator('[data-section-option="objekte"]').click();}
  else await page.locator('.tabs > [data-page="objekte"]').click();
 }
 if(await active.getAttribute('id')!==name)await active.locator('.immobilien-view-switch').getByRole('button',{name:name==='objekte'?'Objekte':'Einheiten',exact:true}).click();
 assert.equal(await active.getAttribute('id'),name);
}
  async function open(page,scope='objekte'){
   await openPropertyView(page,scope);
   if(scope==='objekte'&&!await page.locator('#objectDetailPanel').isVisible())await page.locator('#objectOverview .immobilien-object-edit').first().click();
   if(scope==='einheiten'){
    const group=page.locator('.unit-building-group').first();
    if(!await group.evaluate(el=>el.open))await group.locator('summary').click();
    await group.getByRole('button',{name:'Wohnung A bearbeiten'}).click();
   }
   await page.getByRole('button',{name:scope==='objekte'?'Finanzierung für das Objekt':'Finanzierung für die Einheit',exact:true}).click();
   return page.getByRole('dialog',{name:'Finanzierung',exact:true});
  }
  const {page,errors}=await pageFor(1);
  let dlg=await open(page);
  const field=name=>dlg.getByLabel(name,{exact:true}).filter({visible:true});
  const persisted=()=>JSON.parse(database.get(1).payload.values[draftKey]);
  await dlg.getByRole('button',{name:'Bearbeiten',exact:true}).click();
  assert.equal(await field('Monatliche Kreditrate').inputValue(),'1.234,56');
  assert.equal(await field('Kreditbeginn').inputValue(),years.previous+'-01-01');
  assert.equal(await dlg.getByLabel('Restschuld bei Konditionsbeginn (optional)',{exact:true}).count(),0);
  await field('Finanzierte Summe').fill('150000');
  await field('Bisherige Sondertilgung ohne Jahresbezug (optional)').fill('12000,50');
  await field('Bisherige Sondertilgung ohne Jahresbezug (optional)').press('Tab');
  assert.equal(await field('Bisherige Sondertilgung ohne Jahresbezug (optional)').inputValue(),'12.000,50');
  await field('Davon Zinsen').fill('1300,01');
  assert.match(await field('Davon Zinsen').evaluate(el=>el.validationMessage),/nicht überschreiten/);
  await field('Davon Zinsen').fill('234,56');
  assert.equal(await field('Davon Tilgung').inputValue(),'1.000,00');
  for(const [width,height] of [[320,660],[844,390],[810,1080],[1440,950]]){
   await page.setViewportSize({width,height});
   const checked=await field('Monatliche Kreditrate').evaluate(el=>({align:getComputedStyle(el).textAlign,overflow:el.closest('dialog').scrollWidth-el.closest('dialog').clientWidth,unit:el.parentElement.dataset.unit}));
   assert.equal(checked.align,'right');assert.equal(checked.unit,'€');assert.ok(checked.overflow<=1);
   const fields=await dlg.evaluate(el=>{
    const visible=node=>node.getClientRects().length&&node.getBoundingClientRect().width>0;
    const elements=[...el.querySelectorAll('input:not([type=hidden])')].filter(visible);
    const rects=elements.map(input=>input.getBoundingClientRect());
    const overlap=rects.some((a,i)=>rects.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
    const dialog=el.getBoundingClientRect();
    const outside=rects.some(r=>r.left<dialog.left-1||r.right>dialog.right+1);
    const amounts=elements.filter(input=>input.parentElement.dataset.unit==='€');
    const invalid=amounts.some(input=>{const style=getComputedStyle(input),pseudo=getComputedStyle(input.parentElement,'::after');return style.textAlign!=='right'||!pseudo.content.includes('€')||!/^$|^[-.0-9]+,[0-9]{2}$/.test(input.value);});
    return {overlap,outside,invalid,amounts:amounts.length};
   });
   assert.ok(fields.amounts>=5&& !fields.overlap&&!fields.outside&&!fields.invalid,JSON.stringify({width,fields}));

  }
  await dlg.getByRole('button',{name:'+ Kreditkonditionen hinzufügen',exact:true}).click();
  // The new condition is immediately editable; its previous condition remains in history.
  const cards=dlg.locator('.financing-card').filter({has:page.getByLabel('Gültig ab',{exact:true})});
  const newTerm=cards.first();
  await newTerm.getByLabel('Gültig ab',{exact:true}).fill(years.current+'-01-01');
  await newTerm.getByLabel('Monatliche Kreditrate',{exact:true}).fill('900');
  await newTerm.getByLabel('Davon Zinsen',{exact:true}).fill('300');
  const opening=newTerm.getByLabel('Restschuld bei Konditionsbeginn (optional)',{exact:true});
  await opening.fill('60000');await opening.blur();
  assert.equal(await opening.inputValue(),'60.000,00');
  for(const [width,height] of [[1440,950],[810,1080],[390,844],[320,660]]){
   await page.setViewportSize({width,height});
   const geometry=await opening.evaluate(el=>{
    const row=el.closest('.financing-condition-date-fields'),date=row.querySelector('input[type=date]').getBoundingClientRect(),balance=el.closest('.input-with-unit').getBoundingClientRect(),dialog=el.closest('dialog');
    return {paired:Math.abs(date.bottom-balance.bottom)<2&&balance.left>=date.right+2,stacked:balance.top>=date.bottom+2,overflow:dialog.scrollWidth-dialog.clientWidth,unit:el.parentElement.dataset.unit,align:getComputedStyle(el).textAlign};
   });
   assert.ok((width>600?geometry.paired:geometry.stacked)&&geometry.overflow<=1&&geometry.unit==='€'&&geometry.align==='right',JSON.stringify({width,geometry}));
  }
  await page.setViewportSize({width:1440,height:950});
  await dlg.getByRole('button',{name:'+ Jahreswerte hinzufügen',exact:true}).click();
  const actual=dlg.locator('.financing-card').filter({hasText:'Ist laut Bank'});
  await actual.getByLabel('Abrechnungsjahr',{exact:true}).fill(years.previous);
  await actual.getByLabel('Zinsen',{exact:true}).fill('2400');
  await actual.getByLabel('Reguläre Tilgung',{exact:true}).fill('4800');
  await actual.getByLabel('Sondertilgung',{exact:true}).fill('5000');
  await dlg.getByRole('button',{name:'Kredit übernehmen',exact:true}).click();
  await dlg.getByLabel('Jährliche Abschreibung (AfA)').fill('2400');
  // The parent Save is the only persistent operation.
  assert.equal(persisted().objects[0].financingProfile,undefined);
  await dlg.getByRole('button',{name:'+ Kredit hinzufügen',exact:true}).click();
  await field('Kreditbezeichnung').fill('Modernisierungskredit');
  await field('Finanzierte Summe').fill('25000');
  await field('Monatliche Kreditrate').fill('180');
  await field('Davon Zinsen').fill('90');
  await dlg.getByRole('button',{name:'Kredit übernehmen',exact:true}).click();
  assert.equal(await dlg.getByRole('button',{name:'Bearbeiten',exact:true}).count(),2);
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();await dlg.waitFor({state:'detached'});
  assert.equal(persisted().objects[0].financingProfile.loans.length,2);
  const profile=persisted().objects[0].financingProfile;
  assert.equal(profile.annualDepreciationCents,240000);
  assert.equal(profile.loans[0].undatedSpecialRepaymentCents,1200050);
  assert.equal(profile.loans[0].terms.length,2);
  assert.equal(profile.loans[0].terms.find(term=>term.validFrom===years.current+'-01-01').openingBalanceCents,6000000);
  assert.equal(profile.loans[0].annualValues[0].specialRepaymentCents,500000);
  assert.deepEqual(persisted().objects[0].financing[years.previous],historical);
  await page.reload();dlg=await open(page);
  assert.equal(await dlg.getByRole('button',{name:'Bearbeiten',exact:true}).count(),2);
  await dlg.getByRole('button',{name:'Bearbeiten',exact:true}).first().click();
  assert.equal(await dlg.getByLabel('Bisherige Sondertilgung ohne Jahresbezug (optional)').inputValue(),'12.000,50');
  assert.equal(await dlg.getByLabel('Restschuld bei Konditionsbeginn (optional)',{exact:true}).inputValue(),'60.000,00');
  await dlg.getByRole('button',{name:'Abbrechen',exact:true}).click();
  await dlg.getByRole('button',{name:'Abbrechen',exact:true}).click();await dlg.waitFor({state:'detached'});
  dlg=await open(page,'einheiten');
  assert.match(await dlg.locator('.heating-master-info').innerText(),/Beim Objekt sind bereits/);
  await dlg.getByLabel('Jährliche Abschreibung (AfA)').fill('500');
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();await dlg.waitFor({state:'detached'});
  assert.equal(persisted().units[0].financingProfile.annualDepreciationCents,50000);
  assert.deepEqual(persisted().objects[0].financingProfile,profile);
  const other=await pageFor(2);const otherDialog=await open(other.page);
  assert.equal(await otherDialog.getByLabel('Jährliche Abschreibung (AfA)').inputValue(),'');
  assert.equal(await otherDialog.getByRole('button',{name:'Bearbeiten',exact:true}).count(),0);
  const guest=await pageFor(null);await open(guest.page);
  assert.equal(await guest.page.locator('dialog.property-financing').count(),0);
  assert.equal(JSON.parse(await guest.page.evaluate(k=>localStorage.getItem(k),draftKey)).objects[0].financing,undefined);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),draftKey),null);
  const demo=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'});
  const model=fs.readFileSync('assets/immo-profitability.js','utf8');
  const demoMode=fs.readFileSync('assets/settlement-demo.js','utf8');
  const oneTap=fs.readFileSync('assets/one-tap-select.js','utf8');
  const requests=[];
  demo.on('request',req=>requests.push(req.url()));
  demo.on('pageerror',error=>errors.push(error.message));
  demo.on('dialog',dialog=>dialog.accept());
  await demo.route('http://localhost/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
   if(url.pathname==='/app.js')return route.fulfill({contentType:'text/javascript',body:oneTap+'\n'+model+'\n'+demoMode+'\n'+source});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script>'});
  });
  await demo.addInitScript(key=>{
   if(!localStorage.getItem(key))localStorage.setItem(key,'{"test":"independent ordinary preview draft"}');
   window.NICAccess={user:null,enabled:false,init:async()=>false};
  },draftKey);
  await demo.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await demo.getByRole('button',{name:'Demo-Modus',exact:true}).waitFor();
  await demo.locator('#objectOverview').waitFor({state:'attached'});
  const selectMenu=demo.locator('nic-one-tap-options');
  const touch=await demo.context().newCDPSession(demo);
  async function swipe(x,from,to){
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:from}]});
   for(let i=1;i<=8;i++){
    await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:from+(to-from)*i/8}]});
   }
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await demo.setViewportSize({width:390,height:540});
  for(const [section,label,heading] of [['Objekte','das Objekt','Objekt'],['Einheiten','die Einheit','Einheit']]){
   await openPropertyView(demo,section==='Objekte'?'objekte':'einheiten');
   if(section==='Objekte'&&!await demo.locator('#objectDetailPanel').isVisible())await demo.locator('#objectOverview .immobilien-object-edit').first().click();
   if(section==='Einheiten'){
    const group=demo.locator('.unit-building-group').first();
    if(!await group.evaluate(el=>el.open))await group.locator('summary').click();
    await group.locator('tbody .master-list-button').first().click();
    assert.equal(await demo.locator('#unitEntryBody').isVisible(),true);
   }
   const trigger=demo.getByRole('button',{name:'Finanzierung für '+label,exact:true});
   const before=await trigger.evaluate(el=>{
    window.scrollTo(0,90);
    const y=window.scrollY;
    el.click();return y;
   });
   assert(before>0,'fixture must start on a scrolled page');
   const modal=demo.getByRole('dialog',{name:'Finanzierung',exact:true});
   await modal.waitFor();
   assert.match(await modal.locator('header p').innerText(),new RegExp('^'+heading));
   const existing=modal.getByRole('button',{name:'Bearbeiten',exact:true});
   if(await existing.count())await existing.first().click();
   else await modal.getByRole('button',{name:'+ Kredit hinzufügen',exact:true}).click();
   await modal.evaluate(el=>el.scrollTop=0);
   assert.equal(await demo.evaluate(()=>getComputedStyle(document.body).position),'fixed');
   await swipe(39,360,135);
   assert(await modal.evaluate(el=>el.scrollTop>0),'first swipe must scroll the '+heading+' dialog');
   assert(await modal.evaluate(el=>{
    const rect=el.getBoundingClientRect(),header=el.querySelector('header').getBoundingClientRect();
    const close=el.querySelector('.meter-close').getBoundingClientRect();
    return rect.top>=11&&rect.bottom<=innerHeight-11&&header.top>=rect.top-1&&close.top>=rect.top&&close.bottom<=rect.bottom;
   }),'financing header and close control remain visible after scrolling');
   assert.equal(await demo.evaluate(()=>window.scrollY),0,'only the dialog scrolls');
   await swipe(3,360,110);
   assert.equal(await demo.evaluate(()=>window.scrollY),0,'backdrop stays fixed');
   await demo.keyboard.press('Escape');
   await demo.keyboard.press('Escape');
   await modal.waitFor({state:'detached'});
   await demo.waitForFunction(y=>window.scrollY===y,before,{timeout:1500});
   assert.notEqual(await demo.evaluate(()=>getComputedStyle(document.body).position),'fixed');
  }
  await demo.setViewportSize({width:390,height:844});
  await openPropertyView(demo,'objekte');
  if(!await demo.locator('#objectDetailPanel').isVisible())await demo.locator('#objectOverview .immobilien-object-edit').first().click();
  let edit=demo.getByRole('dialog',{name:'Finanzierung',exact:true});
  await demo.getByRole('button',{name:'Finanzierung für das Objekt',exact:true}).click();
  await edit.getByRole('button',{name:'Bearbeiten',exact:true}).first().click();
  await demo.setViewportSize({width:844,height:390});
  const rateField=edit.getByLabel('Monatliche Kreditrate',{exact:true});
  await rateField.fill('800');
  await demo.setViewportSize({width:390,height:844});
  await edit.getByRole('button',{name:'Kredit übernehmen',exact:true}).click();
  await edit.getByRole('button',{name:'Speichern',exact:true}).click();
  await edit.waitFor({state:'detached'});
  const rate=()=>demo.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)).objects[0].financingProfile?.loans?.[0]?.terms?.[0]?.monthlyRateCents,draftKey);
  assert.equal(await rate(),80000);
  await demo.reload();
  await demo.locator('#objectOverview').waitFor({state:'attached'});
  assert.equal(await rate(),80000);
  await openPropertyView(demo,'objekte');
  if(!await demo.locator('#objectDetailPanel').isVisible())await demo.locator('#objectOverview .immobilien-object-edit').first().click();
  await demo.getByRole('button',{name:'Finanzierung für das Objekt',exact:true}).click();
  await edit.getByRole('button',{name:'Finanzierungsdaten löschen',exact:true}).click();
  await edit.waitFor({state:'detached'});
  assert.equal(await rate(),undefined);
  assert.equal(await demo.evaluate(k=>localStorage.getItem(k),draftKey),'{"test":"independent ordinary preview draft"}');
  assert.equal(await demo.evaluate(()=>localStorage.getItem('nic-settlement-archive-v1')),null);
  assert(!requests.some(url=>/\/api\/|neustart-immocheck\.de/.test(url)),'demo must not request the live API');
  assert.deepEqual([...errors,...other.errors,...guest.errors],[]);
  console.log('Finanzierungsdialoge, Eingabeprüfung, Kontoroundtrip, Demo-Persistenz und 4 Viewports geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
