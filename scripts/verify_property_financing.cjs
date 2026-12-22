'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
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
  const choice=()=>dlg.getByLabel('Finanzierungsstatus',{exact:true});
  const field=name=>dlg.getByLabel(name,{exact:true});
  assert.deepEqual(await choice().locator('option').allTextContents(),['Immobilie ist finanziert','Keine laufende Finanzierung']);
  const start='Jahr';
  const startGroup=dlg.getByRole('group',{name:'Finanzierungsbeginn',exact:true});
  assert.deepEqual(await startGroup.getByLabel('Monat',{exact:true}).locator('option').allTextContents(),['–',...Array.from({length:12},(_,i)=>String(i+1))]);
  assert.equal(await startGroup.getByLabel('Jahr',{exact:true}).getAttribute('inputmode'),'numeric');
  assert.equal(await field(start).inputValue(),'');
  assert.equal(await field('Monatliche Kreditrate').inputValue(),'1.234,56');
  await field(start).fill(years.previous);await field(start).press('Tab');
  await choice().selectOption('financed');
  await field('Finanzierte Summe').fill('150000');
  await field('Monatliche Kreditrate').fill('1.234,56');
  await field('Davon Zinsen').fill('234,56');
  await field('Jährliche Abschreibung (AfA)').fill('1200');
  assert.equal(await field('Finanzierte Summe').inputValue(),'150.000,00');
  assert.equal(await field('Davon Tilgung').inputValue(),'1.000,00');
  const bin=dlg.getByRole('button',{name:'Finanzierungsdaten löschen',exact:true});
  assert.equal(await bin.locator('svg').count(),1);
  const binBox=await bin.boundingBox(),saveBox=await dlg.getByRole('button',{name:'Speichern',exact:true}).boundingBox();
  assert.ok(binBox.x+binBox.width<saveBox.x);
  assert.equal(await dlg.getByLabel('Jahr der Schätzung').count(),0);
  await field('Monat').selectOption('7');
  await field('Laufzeit in Monaten').fill('0');
  assert.match(await field('Laufzeit in Monaten').evaluate(el=>el.validationMessage),/1.200 Monate/);
  await field('Laufzeit in Monaten').fill('180');
  assert.match(await dlg.locator('form > dl').innerText(),/14\.814,72\s*€/);
  assert.match(await dlg.locator('form > dl').innerText(),/8,00\s*%/);
  await field('Davon Zinsen').fill('1.300,01');
  assert.match(await field('Davon Zinsen').evaluate(el=>el.validationMessage),/nicht überschreiten/);
  await field('Davon Zinsen').fill('234,56');
  for(const [width,height] of [[320,660],[844,390],[810,1080],[1440,950]]){
   await page.setViewportSize({width,height});
   await field(start).focus();
   const layout=await dlg.evaluate(el=>{
    const a=el.querySelector('input[inputmode=decimal]'),s=el.querySelector('select');
    const [month,year]=[...el.querySelectorAll('.property-financing-start-fields :is(select,input)')].map(e=>e.getBoundingClientRect());
    return [getComputedStyle(a).textAlign,Math.abs(a.offsetHeight-s.offsetHeight),el.scrollWidth-el.clientWidth,
     Math.abs(month.top-year.top)<=1&&month.right<year.left&&Math.abs(month.height-year.height)<=1];
   });
   assert.equal(layout[0],'right');assert(layout[1]<=1,'field heights '+width+' '+layout);assert(layout[2]<=1,'dialog overflow '+width+' '+layout);assert(layout[3],'month and year next to each other at '+width);
  }
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();await dlg.waitFor({state:'detached'});
  dlg=await open(page);
  assert.equal(await field(start).inputValue(),years.previous);
  assert.equal(await field('Monat').inputValue(),'7');
  assert.equal(await field('Laufzeit in Monaten').inputValue(),'180');
  await field(start).fill(years.current);await field(start).press('Tab');
  assert.equal(await field('Monatliche Kreditrate').inputValue(),'1.234,56');
  await field('Monatliche Kreditrate').fill('');
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();
  await dlg.waitFor({state:'detached'});
  await page.reload();dlg=await open(page);
  assert.equal(await field('Monatliche Kreditrate').inputValue(),'');
  assert.equal(await field('Davon Zinsen').inputValue(),'234,56');
  await field(start).fill('');
  await choice().selectOption('unfinanced');
  assert.equal(await field('Monatliche Kreditrate').isVisible(),false);
  await field('Jährliche Abschreibung (AfA)').fill('2.400,00');
  assert.match(await dlg.locator('form > dl').innerText(),/200,00\s*€/);
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();await dlg.waitFor({state:'detached'});
  await page.reload();dlg=await open(page,'einheiten');
  assert.match(await dlg.locator('.heating-master-info').innerText(),/Beim Objekt sind bereits/);
  await choice().selectOption('unfinanced');
  await field('Jährliche Abschreibung (AfA)').fill('500');
  await dlg.getByRole('button',{name:'Speichern',exact:true}).click();await dlg.waitFor({state:'detached'});
  dlg=await open(page);
  assert.match(await dlg.locator('.heating-master-info').innerText(),/Bei mindestens einer Einheit sind bereits/);
  assert.equal(await field('Jährliche Abschreibung (AfA)').inputValue(),'2.400,00');
  await dlg.getByRole('button',{name:'Schließen',exact:true}).click();
  await dlg.waitFor({state:'detached'});
  if(!await page.locator('#objectDetailPanel').isVisible())await page.locator('#objectOverview .immobilien-object-edit').first().click();
  await page.locator('#propertyName').fill('Musterobjekt umbenannt');
  await page.locator('#saveProperty').click();
  await page.locator('#objectEntryBody').waitFor({state:'hidden'});
  dlg=await open(page);assert.equal(await field('Jährliche Abschreibung (AfA)').inputValue(),'2.400,00');
  const record=JSON.parse(database.get(1).payload.values[draftKey]);
  assert.deepEqual(record.objects[0].financing[years.previous],historical);
  assert.deepEqual(record.objects[0].financingProfile,{status:'unfinanced',startYear:null,principalCents:null,monthlyRateCents:null,monthlyInterestCents:null,annualDepreciationCents:240000});
  assert.equal(record.units[0].financingProfile.annualDepreciationCents,50000);
  await dlg.getByRole('button',{name:'Finanzierungsdaten löschen',exact:true}).click();
  await dlg.waitFor({state:'detached'});
  await page.reload();dlg=await open(page);
  assert.equal(await choice().inputValue(),'');
  assert.equal(await field('Jährliche Abschreibung (AfA)').inputValue(),'');
  assert.equal(JSON.parse(database.get(1).payload.values[draftKey]).objects[0].financingProfile,null);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),draftKey),null);
  const other=await pageFor(2);const otherDialog=await open(other.page);
  assert.equal(await otherDialog.getByLabel('Jährliche Abschreibung (AfA)').inputValue(),'');
  const guest=await pageFor(null);await open(guest.page);
  assert.equal(await guest.page.locator('dialog.property-financing').count(),0);
  assert.equal(JSON.parse(await guest.page.evaluate(k=>localStorage.getItem(k),draftKey)).objects[0].financing,undefined);
  const demo=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'});
  const model=fs.readFileSync('assets/immo-profitability.js','utf8');
  const marker='<meta name="nic-financing-demo" content="enabled">';
  const oneTap=fs.readFileSync('assets/one-tap-select.js','utf8');
  const requests=[];
  demo.on('request',req=>requests.push(req.url()));
  demo.on('pageerror',error=>errors.push(error.message));
  demo.on('dialog',dialog=>dialog.accept());
  await demo.route('http://localhost/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
   if(url.pathname==='/app.js')return route.fulfill({contentType:'text/javascript',body:oneTap+'\n'+model+'\n'+source});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
    (url.pathname.startsWith('/preview/')?marker:'')+'<link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script>'});
  });
  await demo.addInitScript(key=>{if(!localStorage.getItem(key))localStorage.setItem(key,'{"test":"independent ordinary preview draft"}');},draftKey);
  await demo.goto('http://localhost/no-marker/nebenkostenabrechnung/?demo=finanzierung');
  assert.equal(await demo.locator('.financing-demo-notice').count(),0,'query alone must not enable the demo');
  await demo.goto('http://localhost/preview/nebenkostenabrechnung/?demo=finanzierung');
  const demoStats=demo.locator('#statistik'),demoMetrics=demoStats.locator('.portfolio-metrics');
  await demoStats.waitFor();
  const selectMenu=demo.locator('nic-one-tap-options');
  await demoStats.locator('#portfolioGrouping').tap();
  await selectMenu.getByRole('option',{name:'Nach Einheiten'}).tap();
  assert.equal(await selectMenu.count(),0,'one tap should close the statistics dropdown');
  assert.equal(await demoStats.locator('#portfolioGrouping').inputValue(),'units');
  await demoStats.locator('#portfolioGrouping').tap();
  await selectMenu.getByRole('option',{name:'Nach Objekten'}).tap();
  assert.equal(await selectMenu.count(),0);
  const metric=key=>demoMetrics.locator('[data-metric="'+key+'"] b');
  assert.deepEqual(await demoMetrics.locator('[data-metric]').evaluateAll(tiles=>tiles.map(tile=>tile.dataset.metric)),
   ['afterFinancing','coldRent','operatingExpenses','rate','rentPerSqm','vacancyPercent']);
  assert.match(await metric('afterFinancing').innerText(),/9\.175,00/);
  assert.match(await metric('coldRent').innerText(),/18\.240,00/);
  assert.match(await metric('operatingExpenses').innerText(),/3\.980,00/);
  assert.match(await demoMetrics.locator('[data-metric="operatingExpenses"] b + .mini').innerText(),/^Ø pro Monat: 331,67/);
  assert.doesNotMatch(await demoMetrics.locator('[data-metric="rentPerSqm"], [data-metric="vacancyPercent"]').allInnerTexts().then(text=>text.join(' ')),/Ø pro Monat:/);
  assert.match(await metric('rate').innerText(),/8\.640,00/);
  assert.match(await metric('rentPerSqm').innerText(),/10,86/);
  assert.match(await demoMetrics.locator('[data-metric="rentPerSqm"]').innerText(),/Ø monatliche Kaltmiete je\u00a0m²/);
  const sqmLabel=demoMetrics.locator('[data-metric="rentPerSqm"] span').first();
  assert.deepEqual(await sqmLabel.evaluate(node=>[node.closest('[lang]').lang,getComputedStyle(node).hyphens]),['de','auto']);
  await demo.setViewportSize({width:320,height:680});
  assert.equal(await sqmLabel.evaluate(node=>{
   const tail=document.createRange(),text=node.firstChild,start=text.length-5;
   tail.setStart(text,start);tail.setEnd(text,text.length);
   return tail.getClientRects().length;
  }),1,'je m² wraps as a single unit on a narrow phone');
  await demo.setViewportSize({width:390,height:844});
  assert.doesNotMatch(await demoMetrics.innerText(),/\(Soll|\(Ø\)/);
  const vacancy=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})
   .format(100*92/(2*(365+(new Date(Number(years.previous),1,29).getMonth()===1?1:0))));
  assert.equal(await metric('vacancyPercent').innerText(),vacancy+' %');
  await demoStats.locator('#portfolioPeriod').selectOption('month');
  assert.match(await metric('rate').innerText(),/720,00/);
  assert.equal(await metric('vacancyPercent').innerText(),vacancy+' %');
  await demoStats.locator('#portfolioPeriod').selectOption('year');
  await demoStats.locator('#portfolioObject').selectOption('demo-a');
  assert.equal(await metric('vacancyPercent').innerText(),'0,00 %');
  const estimateRow=demoStats.locator('details[data-record-id="demo-a"]');
  await estimateRow.locator('summary').click();
  assert.match(await estimateRow.innerText(),/Restschuld \(geschätzt\).*126\.680,00/s);
  assert.equal(await estimateRow.getByText('Restschuld (geschätzt)',{exact:true}).count(),1);
  assert.deepEqual(await estimateRow.getByRole('heading',{level:3}).allTextContents(),['Vermietung','Abrechnung','Finanzierung','Ergebnis']);
  assert.equal(await estimateRow.getByText('Restschuld (geschätzt)',{exact:true})
   .locator('xpath=ancestor::section[1]/h3').innerText(),'Finanzierung');
  assert.equal(await estimateRow.locator('details').count(),0);
  assert(await estimateRow.evaluate(el=>el.scrollWidth<=el.clientWidth),'grouped phone details must not overflow');

  assert.doesNotMatch(await estimateRow.innerText(),/· Objektfinanzierung/);
  assert.match(await estimateRow.innerText(),/Einnahmen gesamt/);
  assert.doesNotMatch(await estimateRow.innerText(),/\(Soll|\(Ø\)/);
  assert.doesNotMatch(await estimateRow.innerText(),/Rücklagenzuführungen|Gutschriften/);
  const chooseYear=async value=>{
   const field=demoStats.locator('#portfolioYear');
   const label=await field.evaluate((select,id)=>Array.from(select.options).find(option=>option.value===id).label,String(value));
   await demoStats.locator('#portfolioYearTrigger').tap();
   await selectMenu.getByRole('option',{name:label,exact:true}).tap();
   assert.equal(await field.inputValue(),String(value));
  };
  await chooseYear(years.current);
  assert.match(await estimateRow.innerText(),/Restschuld \(geschätzt\).*122\.240,00/s);
  await chooseYear('latest');
  const metricsFit=await demoMetrics.evaluate(grid=>grid.scrollWidth<=grid.clientWidth);
  assert(metricsFit,'six cards must fit iPhone portrait');
  await demoStats.locator('#portfolioObject').selectOption('');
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
   await modal.getByLabel('Finanzierungsstatus',{exact:true}).selectOption('financed');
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
   await modal.waitFor({state:'detached'});
   await demo.waitForFunction(y=>window.scrollY===y,before,{timeout:1500});
   assert.notEqual(await demo.evaluate(()=>getComputedStyle(document.body).position),'fixed');
  }
  await demo.setViewportSize({width:390,height:844});
  await openPropertyView(demo,'objekte');
  if(!await demo.locator('#objectDetailPanel').isVisible())await demo.locator('#objectOverview .immobilien-object-edit').first().click();
  let edit=demo.getByRole('dialog',{name:'Finanzierung',exact:true});
  await demo.getByRole('button',{name:'Finanzierung für das Objekt',exact:true}).click();
  const status=edit.getByLabel('Finanzierungsstatus',{exact:true});
  await demo.setViewportSize({width:844,height:390});
  await status.tap();
  assert.equal(await edit.locator('nic-one-tap-options').count(),1,'the list belongs to the modal top layer');
  await selectMenu.getByRole('option',{name:'Keine laufende Finanzierung'}).tap();
  assert.equal(await selectMenu.count(),0);
  assert.equal(await status.inputValue(),'unfinanced');
  assert.equal(await edit.isVisible(),true,'choosing must leave the outer dialog open');
  assert.equal(await edit.getByLabel('Monatliche Kreditrate',{exact:true}).isVisible(),false);
  await status.tap();
  await selectMenu.getByRole('option',{name:'Keine laufende Finanzierung'}).tap();
  assert.equal(await selectMenu.count(),0,'tapping the current option must also close the list');
  await status.tap();
  await selectMenu.getByRole('option',{name:'Immobilie ist finanziert'}).tap();
  assert.equal(await selectMenu.count(),0);
  await edit.getByLabel('Monat',{exact:true}).tap();
  await selectMenu.getByRole('option',{name:'1',exact:true}).tap();
  assert.equal(await selectMenu.count(),0);
  await demo.setViewportSize({width:390,height:844});
  await edit.getByLabel('Monatliche Kreditrate',{exact:true}).fill('800');
  await edit.getByRole('button',{name:'Speichern',exact:true}).click();
  await edit.waitFor({state:'detached'});
  await demo.getByRole('button',{name:'Statistik',exact:true}).click();
  assert.match(await metric('rate').innerText(),/9\.600,00/);
  assert.match(await metric('afterFinancing').innerText(),/8\.215,00/);
  await openPropertyView(demo,'objekte');
  if(!await demo.locator('#objectDetailPanel').isVisible())await demo.locator('#objectOverview .immobilien-object-edit').first().click();
  await demo.getByRole('button',{name:'Finanzierung für das Objekt',exact:true}).click();
  await edit.getByRole('button',{name:'Finanzierungsdaten löschen',exact:true}).click();
  await edit.waitFor({state:'detached'});
  await demo.getByRole('button',{name:'Statistik',exact:true}).click();
  assert.doesNotMatch(await demoMetrics.innerText(),/9\.600,00/);
  await demo.reload();
  await demoStats.waitFor();
  assert.match(await demoMetrics.innerText(),/8\.640,00/);
  assert.equal(await demo.evaluate(k=>localStorage.getItem(k),draftKey),'{"test":"independent ordinary preview draft"}');
  assert.equal(await demo.evaluate(()=>localStorage.getItem('nic-settlement-archive-v1')),null);
  assert(!requests.some(url=>/\/api\/|neustart-immocheck\.de/.test(url)),'demo must not request the live API');
  assert.deepEqual([...errors,...other.errors,...guest.errors],[]);
  console.log('Finanzierungsdialoge, Eingabeprüfung, optionales Startjahr, Bearbeiten und Löschen, Kontoroundtrip, Gastschutz und 4 Viewports geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
