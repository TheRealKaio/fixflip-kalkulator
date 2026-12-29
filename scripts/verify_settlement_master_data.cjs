const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(2500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const source=require('./read-settlement-source.cjs')();
 await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 // WebKit returns no associated labels before the workspace is attached.
 await page.addInitScript(()=>{
  for(const type of [HTMLInputElement,HTMLSelectElement]){
   const nativeLabels=Object.getOwnPropertyDescriptor(type.prototype,'labels');
   Object.defineProperty(type.prototype,'labels',{
    ...nativeLabels,
    get(){return this.isConnected?nativeLabels.get.call(this):[];},
   });
  }
 });
 await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const groups=page.locator('.billing-master-group');
 const open=()=>groups.filter({has:page.locator('summary')}).evaluateAll(nodes=>nodes.filter(n=>n.open).map(n=>n.querySelector('summary').innerText));
 const save=i=>groups.nth(i).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 const draft=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.match((await open())[0],/Vermieter/);
 assert.equal(await groups.nth(0).locator('.billing-master-trigger').isVisible(),false);
 const bank=groups.nth(0).locator('.billing-master-bank');
 const bankHeading=bank.locator(':scope > summary');
 assert.equal(await bankHeading.evaluate(el=>getComputedStyle(el,'::after').content),'"+"');
 assert.equal(await bankHeading.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 await bankHeading.click();
 assert.equal(await bankHeading.evaluate(el=>getComputedStyle(el,'::after').content),'"−"');
 assert.equal(await bank.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await bank.locator('input').first().isVisible(),true);
 await bankHeading.click();
 assert.match(await page.locator('#billingLandlordField1').evaluate(el=>getComputedStyle(el).textAlign),/^(start|left)$/);
 await page.locator('#billingLandlordField1').fill('Eva');
 await page.locator('#billingLandlordField2').fill('Test');
 await save(0);
 assert.match((await open())[0],/Objekt/);
 await page.locator('#objectName').fill('WEG Beispiel 10');
 await page.locator('#billingObjectUnits').fill('2');
 await page.locator('#wizardYear').fill('2025');
 assert.equal(await page.locator('#wizardFromDisplay').inputValue(),'01.01.2025');
 await page.locator('#wizardFromDisplay').fill('01.02.2025');
 await page.locator('#objectCity').fill('Hamburg');
 assert.equal(await page.locator('#wizardFromDisplay').inputValue(),'01.02.2025');
 await groups.nth(1).getByRole('button',{name:'+ Verwalterkontakt anlegen',exact:true}).click();
 await page.locator('#kontakte').getByRole('button',{name:'Abbrechen',exact:true}).click();
 assert.equal(await page.locator('#objectName').inputValue(),'WEG Beispiel 10');
 await groups.nth(1).getByRole('button',{name:'+ Verwalterkontakt anlegen',exact:true}).click();
 await page.locator('#settlementContactField2').fill('Hausverwaltung Test');
 await page.locator('#kontakte').getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
 assert.equal(await page.locator('#billingObjectManager').inputValue(),'1');
 assert.equal(await page.locator('#objectName').inputValue(),'WEG Beispiel 10');
 await save(1);
 assert.equal((await draft()).objects[0].fields.objectManager,'1');
 assert.match((await open())[0],/Mieter/);
 await page.locator('#tenantContactField1').fill('Anna');
 await page.locator('#tenantContactField2').fill('Test');
 await save(2);
 assert.equal((await draft()).leases.length,0);
 assert.match((await open())[0],/Wohnung/);
 await page.locator('#reviewUnit').fill('WE 1');
 await page.locator('#billingLinkTenant').click();
 assert.match((await open())[0],/Mieter/);
 const tenantSearch=groups.nth(2).getByRole('searchbox');
 assert.equal(await tenantSearch.evaluate(el=>el.getRootNode().activeElement===el),true);
 await groups.nth(2).getByRole('button',{name:'Anna Test',exact:true}).last().click();
 await groups.nth(3).locator(':scope > summary').click();
 const start=page.locator('#tenantFromDisplay'),end=page.locator('#tenantToDisplay');
 for(const field of [start,end]){
  assert.equal(await field.getAttribute('placeholder'),'TT.MM.JJJJ');
  assert.match(await field.evaluate(el=>getComputedStyle(el).textAlign),/^(end|right)$/);
 }
 // A selected tenant without a lease must direct the user to the actual missing date, not strand the assistant.
 await page.locator('[data-panel="1"] [data-next]').click();
 assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
 assert.match(await page.locator('#billingMasterStatus').textContent(),/Mietbeginn.*Mietverhältnis/);
 assert.equal(await start.evaluate(el=>el.getRootNode().activeElement===el),true);
 assert.equal(await page.locator('#tenantContact').inputValue(),'2');
 await start.fill('01022025');
 assert.equal(await start.inputValue(),'01.02.2025');
 assert.equal(await page.locator('#tenantFrom').inputValue(),'2025-02-01');
 await end.fill('31.02.2025');
 assert.equal(await end.evaluate(el=>el.checkValidity()),false);
 await end.fill('2025-12-31');
 assert.equal(await end.inputValue(),'31.12.2025');
 await end.clear();
 assert.equal(await page.locator('#billingOperatingCosts,#billingHeatingCosts').count(),0);
 for(const id of ['billingUnitArea','billingUnitObjectArea','billingUnitShare']){
  const padding=await page.locator('#'+id).evaluate(el=>parseFloat(getComputedStyle(el).paddingInlineEnd));
  assert.ok(padding>=44,'Space reserved for the unit in '+id);
  assert.match(await page.locator('#'+id).evaluate(el=>getComputedStyle(el).textAlign),/^(end|right)$/);
 }
 await save(3);
 const saved=await draft();
 assert.equal(saved.leases.length,1);
 assert.equal(saved.leases[0].end,'');
 assert.deepEqual(saved.leases[0].periods,[],'Billing master must not invent rental terms');
 assert.equal(Object.hasOwn(saved.fields,'billingOperatingCosts'),false);
 assert.equal(Object.hasOwn(saved.fields,'billingHeatingCosts'),false);
 // A separate restored fixture below verifies that existing rental terms survive billing master saves.
 saved.leases[0].periods=[{validFrom:'2025-02-01',coldRent:'500',operatingCosts:'150',heatingCosts:'90'}];
 assert.equal(saved.contacts.length,3);
 const overviewColors=()=>groups.evaluateAll(cards=>cards.map(card=>{
  const summary=card.querySelector(':scope > summary');
  return {
   open:card.open,
   fill:getComputedStyle(card).backgroundColor,
   headerFill:getComputedStyle(summary).backgroundColor,
   symbol:getComputedStyle(summary,'::after').content,
   symbolColor:getComputedStyle(summary,'::after').color,
  };
 }));
 const title=index=>groups.nth(index).locator(':scope > summary');
 await title(1).click();
 const first=await overviewColors();
 assert.deepEqual(first.map(card=>card.open),[false,true,false,false]);
 assert.notEqual(first[1].fill,'rgb(255, 255, 255)');
 assert.equal(first[1].headerFill,'rgba(0, 0, 0, 0)');
 assert.equal(first[1].symbol,'"−"');
 assert.equal(first[1].symbolColor,'rgb(7, 92, 85)');
 await title(3).press('Enter');
 const second=await overviewColors();
 assert.deepEqual(second.map(card=>card.open),[false,false,false,true]);
 assert.equal(second[3].fill,first[1].fill);
 assert.equal(second[3].headerFill,'rgba(0, 0, 0, 0)');
 assert.equal(second[1].fill,'rgb(255, 255, 255)');
 assert.equal(second[1].headerFill,second[1].fill);
 assert.equal(second[1].symbol,'"+"');
 assert.equal(second[1].symbolColor,first[1].symbolColor);
 assert.equal(await page.locator('#objectName').inputValue(),'WEG Beispiel 10');
 await title(3).press('Enter');
 assert.deepEqual((await overviewColors()).map(card=>card.open),[false,false,false,false]);
 assert.deepEqual(errors,[]);
 const screens=process.env.IMMO_STAMMDATEN_SCREENSHOTS;
 if(screens)fs.mkdirSync(screens,{recursive:true});
 for(const [width,height,file,group] of [
  [390,844,'Stammdaten-Mobil-Portraet.png',3],
  [844,390,null,3],
  [820,1180,null,3],
  [1180,820,'Stammdaten-Tablet-Panorama.png',3],
  [1440,1000,'Stammdaten-Desktop.png',1],
 ]){
  await page.setViewportSize({width,height});
  const back=page.locator('[data-panel="1"] button[data-prev]');
  const [arrowBox,groupBox]=await Promise.all([back.locator('.billing-back-arrow').boundingBox(),groups.last().boundingBox()]);
  assert.ok(Math.abs(arrowBox.x-groupBox.x)<=1,'Back arrow lines up with the master-data boxes at '+width+'×'+height);
  for(const state of ['normal','hover','focus']){
   if(state==='hover')await back.hover();
   if(state==='focus')await back.focus();
   const style=await back.evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.borderTopWidth,s.boxShadow];});
   assert.deepEqual(style,['rgba(0, 0, 0, 0)','0px','none'],'Back action has no box at '+width+'×'+height+' '+state);
  }
  const section=groups.nth(group);
  if(!await section.evaluate(el=>el.open))await section.locator('summary').click();
  const measured=await section.evaluate(el=>{
   const fields=el.querySelectorAll('.billing-master-grid .field');
   const start=el.querySelector('#tenantFromDisplay'),end=el.querySelector('#tenantToDisplay');
   return {
    overflow:[...fields].some(field=>field.scrollWidth>field.clientWidth+1),
    groupRadius:getComputedStyle(el).borderTopLeftRadius,
    summaryGap:getComputedStyle(el.querySelector(':scope > summary')).marginBlockEnd,
    sameRow:start&&end ? Math.abs(start.getBoundingClientRect().top-end.getBoundingClientRect().top)<=1 : null,
    button:el.querySelector('.billing-master-save').getBoundingClientRect().width,
    content:el.clientWidth-parseFloat(getComputedStyle(el).paddingInlineStart)-parseFloat(getComputedStyle(el).paddingInlineEnd),
   };
  });
  assert.equal(measured.overflow,false,'No clipped fields at '+width+'×'+height);
  assert.equal(measured.groupRadius,'12px','Accordion uses the existing rounded card');
  assert.equal(measured.summaryGap,'12px','Accordion uses the standard gap before its fields');
  assert.ok(Math.abs(measured.button-measured.content)<=1,'Full-width action at '+width+'×'+height);
  if(group===3)assert.equal(measured.sameRow,width>=820,'Responsive date pair at '+width+'×'+height);
  if(screens&&file) await page.locator('.wizard-panel[data-panel="1"]').screenshot({path:path.join(screens,file)});
 }
 await page.locator('[data-panel="1"] [data-next]').click();
 assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'2');
 const costPanel=page.locator('.wizard-panel[data-panel="2"]');
 const costToggle=costPanel.getByRole('button',{name:'Umlagefähige Kosten',exact:true});
 const help=costPanel.getByRole('link',{name:'Was ist umlagefähig?',exact:true});
 assert.equal(await help.count(),1);
 assert.equal(await costPanel.locator('.assistant-overview .hausgeld-link').count(),0);
 for(const [width,height] of [[320,740],[390,844],[844,390],[820,1180],[1440,1000]]){
  await page.setViewportSize({width,height});
  for(const expanded of ['false','true']){
   if(await costToggle.getAttribute('aria-expanded')!==expanded)await costToggle.press('Enter');
   assert.equal(await costToggle.getAttribute('aria-expanded'),expanded);
   assert.equal(await help.isVisible(),true);
   const v=await help.evaluate(link=>{
    const intro=link.closest('#positionModeHint'),root=link.getRootNode();
    const headings=[...root.querySelectorAll('.position-section-heading')];
    const metrics=head=>[getComputedStyle(head).paddingTop,getComputedStyle(head).paddingBottom,getComputedStyle(head.querySelector('.section-summary-title')).paddingInlineStart];
    const a=getComputedStyle(link),b=getComputedStyle(intro);
    return {inline:link.parentElement===intro&&a.display==='inline',sameType:a.fontSize===b.fontSize&&a.fontWeight===b.fontWeight&&a.lineHeight===b.lineHeight,
     text:intro.textContent,headingsConsistent:headings.every(head=>JSON.stringify(metrics(head))===JSON.stringify(metrics(headings[0]))),
     linkInHeader:headings.some(head=>head.contains(link))};
   });
   assert.equal(v.inline,true,width+' inline help');
   assert.equal(v.sameType,true,width+' help typography matches introduction');
   assert.match(v.text,/ergänze fehlende Angaben\. Nicht alle Kosten dürfen auf deine Mieter umgelegt werden\. Was ist umlagefähig\?/);
   assert.equal(v.headingsConsistent,true,width+' heading padding matches');
   assert.equal(v.linkInHeader,false);
  }
 }
 await page.setViewportSize({width:390,height:844});
 await costToggle.click({position:{x:14,y:10}});
 assert.equal(await costToggle.getAttribute('aria-expanded'),'false');
 await page.evaluate(()=>{
  document.documentElement.style.setProperty('--nic-section-title-size','23px');
  document.documentElement.style.setProperty('--nic-section-title-color','#172033');
  window.NICSettings={
   contentPageDefaults:{hausgeld:{title:'Test-Hilfe',boxTitle:'Kosten',description:'Test'}},
   contentFragment:()=>{const fragment=document.createDocumentFragment(),title=document.createElement('h3');title.textContent='Testabschnitt';fragment.append(title,document.createTextNode('Test'));return fragment;},
  };
 });
 await help.click();
 await page.getByRole('heading',{name:'Test-Hilfe',exact:true}).waitFor();
 const guideHeadings=await page.locator('.hausgeld-guide :is(h1,h2,h3)').evaluateAll(headings=>headings.map(el=>{const c=getComputedStyle(el);return {size:c.fontSize,color:c.color,align:c.textAlign};}));
 assert.equal(guideHeadings.length,3);
 assert(guideHeadings.every(c=>c.size==='23px'&&c.color==='rgb(23, 32, 51)'&&c.align==='center'),'Hausgeld text uses the shared site title standard inside Shadow DOM: '+JSON.stringify(guideHeadings));

 assert.equal(new URL(page.url()).searchParams.get('info'),'umlagefaehigkeit-hausgeld');
 await page.locator('.hausgeld-guide').getByRole('link',{name:'Zurück',exact:true}).click();
 await help.waitFor();
 assert.equal(await costToggle.getAttribute('aria-expanded'),'false');
 const populated=await browser.newPage({viewport:{width:1180,height:820}});
 await populated.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await populated.addInitScript(saved=>{
  const managers=Array.from({length:225},(_,index)=>['Verwalter/in','','Verwaltung '+index,'','','Eichweg '+index,'22041','Hamburg']);
  saved.contacts.push(...managers);
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(saved));
 },saved);
 await populated.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await populated.setViewportSize({width:390,height:844});
 const populatedGroups=populated.locator('.billing-master-group');
 for(const [index,id,query] of [[0,'billingLandlord','Eva Test'],[1,'objectMatch','WEG Beispiel 10'],[2,'tenantContact','Anna Test'],[3,'billingUnit','WE 1']]){
  const group=populatedGroups.nth(index);
  const title=group.locator(':scope > summary');
  if(!await group.evaluate(el=>el.open))await title.click();
  const picker=populated.locator('#'+id).locator('..');
  const trigger=picker.locator('.billing-master-trigger');
  assert.equal(await trigger.isVisible(),true,id+' shows its saved records');
  assert.equal(await trigger.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  await trigger.click();
  const search=picker.getByRole('searchbox');
  const layout=await search.evaluate(input=>{
   const style=getComputedStyle(input);
   const results=input.nextElementSibling;
   return {
    widthDifference:Math.abs(input.getBoundingClientRect().width-results.getBoundingClientRect().width),
    align:style.textAlign,
    border:style.borderInlineStartWidth,
    image:style.backgroundImage,
   };
  });
  assert.ok(layout.widthDifference<=1,id+' search and results have the same width');
  assert.match(layout.align,/^(start|left)$/);
  assert.equal(layout.border,'1px');
  assert.match(layout.image,/data:image/);
  await search.fill(query);
  assert.equal(await picker.locator('.billing-master-choice').count(),1);
  assert.match(await picker.locator('.billing-master-choice').first().innerText(),new RegExp(query));
  await picker.getByRole('searchbox').press('Escape');
 }
 await populated.setViewportSize({width:1180,height:820});
 const object=populated.locator('.billing-master-group').nth(1);
 if(!await object.evaluate(el=>el.open))await object.locator('summary').click();
 const manager=object.locator('.billing-master-picker').last();
 await manager.locator('.billing-master-trigger').click();
 assert.equal(await manager.locator('.billing-master-choice').count(),226);
 assert(await manager.locator('.billing-master-results').evaluate(el=>el.scrollHeight>el.clientHeight));
 await manager.getByRole('searchbox').fill('Eichweg 224');
 assert.equal(await manager.locator('.billing-master-choice').count(),1);
 await manager.getByRole('button',{name:/Verwaltung 224/}).click();
 assert.equal(await populated.locator('#billingObjectManager').inputValue(),'227');
 await manager.locator('.billing-master-trigger').click();
 // Both manager actions retain standard spacing, equal widths and heights at every layout.
 for(const [width,height] of [[390,844],[844,390],[820,1180],[1180,820],[1440,1000]]){
  await populated.setViewportSize({width,height});
  const geometry=await manager.locator('.billing-master-menu').evaluate(menu=>{
   const [remove,add]=[...menu.querySelectorAll('.billing-master-manager-action:not([hidden])')].map(el=>el.getBoundingClientRect());
   const bounds=menu.getBoundingClientRect();
   return {gap:add.top-remove.bottom,widthDiff:Math.abs(add.width-remove.width),heightDiff:Math.abs(add.height-remove.height),inside:remove.left>=bounds.left&&add.right<=bounds.right};
  });
  assert.ok(geometry.gap>=12-0.5,'Manager action gap at '+width+'×'+height+': '+JSON.stringify(geometry));
  assert.ok(geometry.widthDiff<=1&&geometry.heightDiff<=1&&geometry.inside,'Aligned manager actions at '+width+'×'+height+': '+JSON.stringify(geometry));
 }
 await populated.setViewportSize({width:1180,height:820});
 await manager.getByRole('button',{name:'Zuordnung entfernen',exact:true}).click();
 assert.equal(await populated.locator('#billingObjectManager').inputValue(),'');
 const existingUnit=populatedGroups.nth(3);
 if(!await existingUnit.evaluate(el=>el.open))await existingUnit.locator('summary').click();
 await existingUnit.getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 const restored=await populated.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.deepEqual(restored.leases[0].periods.map(({id,...period})=>period),saved.leases[0].periods,'Existing operating and heating terms must remain unchanged');
 assert.match(restored.leases[0].periods[0].id,/^[a-f0-9-]{36}$/);
 await populated.close();
 console.log('Stammdaten: Erfassung, Verwaltung, Zeitraum, Vorauszahlungen, Bestandssuche und fünf Bildschirmformate geprüft.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
