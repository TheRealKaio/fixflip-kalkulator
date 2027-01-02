'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const source=fs.readFileSync('assets/immo-profitability.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const DK='nic-settlement-draft-v1',AK='nic-settlement-archive-v1';
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><link rel="stylesheet" href="/theme.css"><main id="nicContentView"></main><script src="/app.js"></script></html>';
const url='http://localhost/nebenkostenabrechnung/?bereich=pruefen&modus=manuell';
const fields={propertyName:'WEG Test',propertyStreet:'Musterweg 1',propertyCity:'Hamburg',propertyPostal:'20095',propertyArea:'200',propertyUnits:'3',propertyOwnershipShare:'1000',propertyBuildYear:'1990',objectLandlord:'owner',objectManager:''};
const object={id:'obj',fields};
const contacts={owner:['Vermieter/in','Elin','Beispiel'],tenant:['Mieter/in','Jona','Beispielfeld']};
const units=['1','2','3'].map(n=>({id:'u'+n,objectId:'obj',name:'WE '+n,area:'50',objectArea:'50',share:'250'}));
const leases=units.map(u=>({id:'lease-'+u.id,unitId:u.id,tenantId:'tenant',start:'2024-01-01',end:'',periods:[{validFrom:'2024-01-01',coldRent:'500',operatingCosts:'100',heatingCosts:'50'}]}));
const rows=[['umlagefaehig',['Wasser','Verbrauch','2.400,00','245','49','480,00'],[],{method:'meter',meter:{'["old","lease",1,2]':'17'},ocrOriginal:'old evidence',ocrValues:{total:'2.400,00'},calculated:true}],['nicht_umlagefaehig',['Verwaltung','Direktzuordnung','','','','-25,00'],[],{}],['ruecklage',['Rücklage','Direktzuordnung','','','','0,00'],[],{}]];
const record=(n,year)=>({id:'record-'+n+'-'+year,objectId:'obj',unitId:'u'+n,year:String(year),objectName:'WEG Test',unit:'WE '+n,tenantName:'Vermieter gesamt',periodStart:year+'-01-01',periodEnd:year+'-12-31',savedAt:'2026-01-01T00:00:00Z',sentAt:'2026-01-01T00:00:00Z',sentBy:'user',pdfId:'pdf-'+n+'-'+year,report:['div','',{},[]],editData:{fields:{objectName:'WEG Test',reviewUnit:'WE '+n,wizardYear:String(year),wizardFrom:year+'-01-01',wizardTo:year+'-12-31',billingLandlord:'owner'},rows,references:{umlagefaehig:['2.400,00','480,00']},payments:{[JSON.stringify(['lease-u'+n,year+'-01-01',year+'-12-31'])]:'1.800,00'},master:JSON.stringify([object,units[n-1],leases.filter(l=>l.unitId==='u'+n)])}});
const sourceRecords=[record(1,2025),record(2,2025),record(3,2025),record(3,2026),record(1,2024),{...record(1,2025),id:'tenant-report',leaseId:'lease-u1',tenantId:'tenant',tenantName:'Jona Beispielfeld'}];
const initial={modelVersion:2,contactVersion:1,contacts,objects:[object],units,leases,fields:{},rows:[]};
async function fixture(browser,privateMode=false,startState=initial,startArchive=sourceRecords){
 const page=await browser.newPage({viewport:{width:1440,height:950}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(7500);
 await page.route('http://localhost/**',route=>{
  const path=new URL(route.request().url()).pathname;
  if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
  if(path==='/theme.css')return route.fulfill({contentType:'text/css',path:'assets/immocheck-brand-theme.css'});
  if(path==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
  return route.fulfill({contentType:'text/html',body:html});
 });
 let stored={revision:1,payload:{values:{[DK]:JSON.stringify(startState),[AK]:JSON.stringify(startArchive)}}};
 if(privateMode){
  await page.exposeFunction('fixturePrivateData',async(namespace,value,revision,owner)=>{
   assert.equal(namespace,'settlement-state');assert.equal(owner,'fixture-owner');
   if(value===undefined)return stored;
   assert.equal(revision,stored.revision);stored={revision:revision+1,payload:value};return {ok:true,revision:stored.revision};
  });
  await page.addInitScript(()=>{window.NICAccess={enabled:true,user:{id:'fixture-owner',role:'user'},init:async()=>true,refresh:async()=>true,privateData:(...args)=>window.fixturePrivateData(...args),privateDocuments:async()=>({records:[],keys:[]})};});
 }else await page.addInitScript(({dk,ak,data,archive})=>{if(!localStorage.getItem(dk))localStorage.setItem(dk,JSON.stringify(data));if(!localStorage.getItem(ak))localStorage.setItem(ak,JSON.stringify(archive));},{dk:DK,ak:AK,data:startState,archive:startArchive});
 const read=async()=>privateMode?JSON.parse(stored.payload.values[DK]):page.evaluate(key=>JSON.parse(localStorage.getItem(key)),DK);
 const archive=async()=>privateMode?JSON.parse(stored.payload.values[AK]):page.evaluate(key=>JSON.parse(localStorage.getItem(key)),AK);
 await page.goto(url);await page.locator('#archiveFilterJahr').waitFor({state:'attached'});
 return {page,errors,read,archive};
}
async function allYears(page){
 await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 await page.locator('#archiveFilterJahr').evaluate(el=>{el.value='';el.dispatchEvent(new Event('change'));});
}
const row=(page,label)=>page.locator('#settlementArchiveContent .settlement-archive-row').filter({hasText:label});
async function copy(page,label,targetYear){
 await row(page,label).getByRole('button',{name:'Ins Zieljahr übernehmen',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Abrechnung ins Zieljahr übernehmen'});
 await dialog.waitFor();if(targetYear)await dialog.getByLabel('Zieljahr',{exact:true}).fill(targetYear);await dialog.getByRole('button',{name:'Übernehmen',exact:true}).click();
 await dialog.waitFor({state:'detached'});await page.locator('#abrechnung.page.active').waitFor({state:'visible'});
}
(async()=>{
 const browser=await (process.env.TEST_WEBKIT==='1'?webkit:chromium).launch({headless:true,...(process.env.TEST_WEBKIT==='1'?{}:{executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']})});
 try{
 for(const privateMode of process.env.TEST_WEBKIT==='1'?[false]:[false,true]){
  const {page,errors,read,archive}=await fixture(browser,privateMode);
  try{
   await allYears(page);
   // Even if the immediate next year is occupied, the owner can select a later free year.
   assert.equal(await row(page,'2025 · WEG Test · WE 3 · Vermieter gesamt').locator('[data-follow-up]').count(),1);
   assert.equal(await row(page,'Jona Beispielfeld').locator('[data-follow-up]').count(),0);
   assert.equal(await row(page,'2024 · WEG Test · WE 1 · Vermieter gesamt').locator('[data-follow-up]').count(),1);
   const first=row(page,'2025 · WEG Test · WE 1 · Vermieter gesamt');
   assert.equal(await first.locator('.archive-actions button').first().getAttribute('aria-label'),'Ins Zieljahr übernehmen');
   for(const width of [1440,320,390]){
    await page.setViewportSize({width,height:844});
    const style=await first.locator('.archive-actions').evaluate(el=>{
     const cal=el.querySelector('[data-follow-up]'),edit=el.querySelector('[aria-label="Abrechnung korrigieren"]');
     const metric=e=>{const svg=e.querySelector('svg'),r=svg.getBoundingClientRect(),b=svg.getBBox(),s=getComputedStyle(e);return {w:r.width,h:r.height,inkW:b.width,inkH:b.height,bg:s.backgroundColor,border:s.borderTopWidth};};
     return {cal:metric(cal),edit:metric(edit)};
    });
    assert.equal(style.cal.bg,'rgba(0, 0, 0, 0)',JSON.stringify(style));
    assert.equal(style.cal.border,'0px',JSON.stringify(style));
    assert.equal(style.cal.w,style.edit.w,JSON.stringify(style));
    assert.equal(style.cal.h,style.edit.h,JSON.stringify(style));
    assert.ok(style.cal.inkW>=style.edit.inkW-1&&style.cal.inkH>=style.edit.inkH-1,JSON.stringify(style));
    if(width===1440)continue;
    await page.setViewportSize({width,height:844});
    const geometry=await first.locator('.archive-actions').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,buttons:[...el.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,center:r.y+r.height/2};})}));
    assert.equal(geometry.buttons.length,8);
    assert.ok(geometry.scroll<=geometry.width+1,JSON.stringify({width,geometry}));
    const centers=geometry.buttons.map(b=>b.center);
    assert.ok(Math.max(...centers)-Math.min(...centers)<2,'all eight actions aligned in one mobile row: '+JSON.stringify({width,geometry}));
    assert.ok(geometry.buttons.every((b,i)=>!i||b.x>=geometry.buttons[i-1].x+geometry.buttons[i-1].w-1),JSON.stringify({width,geometry}));
   }
   const before=await archive();
   await first.getByRole('button',{name:'Ins Zieljahr übernehmen'}).click();
   const dialog=page.getByRole('dialog',{name:'Abrechnung ins Zieljahr übernehmen'});
   const heading=dialog.locator('#followUpDialogTitle');
   await heading.evaluate(el=>el.focus());
   assert.equal(await heading.evaluate(el=>getComputedStyle(el).outlineStyle),'none','the non-interactive dialog heading must not have a visible focus frame');
   await page.keyboard.press('Tab');
   const targetYear=dialog.getByLabel('Zieljahr',{exact:true});
   await targetYear.focus();
   assert.equal(await targetYear.evaluate(el=>el.matches(':focus-visible')),true,'keyboard focus remains visible on editable year');
   assert.equal(await targetYear.inputValue(),'2026');
   assert.equal(await dialog.getByRole('button',{name:'Vorheriges Zieljahr'}).isDisabled(),true);
   for(const [width,height,mobile] of [[320,680,true],[390,844,true],[844,390,true],[844,250,true],[1440,844,false]]){
    await page.setViewportSize({width,height});
    const layout=await dialog.locator('.follow-up-year-picker').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,items:[...el.children].map(c=>{const r=c.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};})}));
    assert.ok(layout.scroll<=layout.width+1,JSON.stringify({width,layout}));
    assert.ok(layout.items.every((v,i)=>!i||v.left>=layout.items[i-1].right-1),JSON.stringify({width,layout}));
    assert.ok(layout.items[1].width>=40,JSON.stringify({width,layout}));
    const geometry=await dialog.evaluate(el=>{const r=el.getBoundingClientRect();const style=getComputedStyle(el);return {left:r.left,right:r.right,bottom:r.bottom,top:r.top,height:r.height,vw:innerWidth,vh:innerHeight,scrollable:el.scrollHeight>el.clientHeight,animation:style.animationName};});
    assert.ok(geometry.left>=-1&&geometry.right<=geometry.vw+1&&geometry.top>=0&&geometry.bottom<=geometry.vh+1,JSON.stringify({width,geometry}));
    if(mobile){
     assert.ok(Math.abs(geometry.bottom-geometry.vh)<2&&geometry.height<=geometry.vh*.9+2,JSON.stringify({width,geometry}));
     assert.equal(geometry.animation,'nic-settlement-sheet-enter');
     if(height===250)assert.equal(geometry.scrollable,true,'the content exceeds the short landscape viewport and can scroll');
    }else{
     assert.ok(geometry.top>0&&geometry.bottom<geometry.vh,JSON.stringify(geometry));
     assert.equal(geometry.animation,'none');
    }
   }
   await page.setViewportSize({width:390,height:844});
   await page.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await dialog.evaluate(el=>getComputedStyle(el).animationName),'none','reduced motion disables the bottom-sheet animation');
   await page.emulateMedia({reducedMotion:'no-preference'});
   await dialog.getByRole('button',{name:'Nächstes Zieljahr'}).click();
   assert.equal(await targetYear.inputValue(),'2027');
   assert.match(await dialog.innerText(),/2025 für 2027 übernehmen/);
   await dialog.getByRole('button',{name:'Vorheriges Zieljahr'}).click();
   assert.equal(await targetYear.inputValue(),'2026');
   await targetYear.fill('2025');
   assert.equal(await dialog.getByRole('button',{name:'Übernehmen',exact:true}).isDisabled(),true);
   await targetYear.fill('20');
   assert.equal(await dialog.getByRole('button',{name:'Übernehmen',exact:true}).isDisabled(),true);
   await targetYear.fill('2027');
   assert.equal(await dialog.getByRole('button',{name:'Übernehmen',exact:true}).isEnabled(),true);
   await dialog.getByRole('button',{name:'Abbrechen'}).click();
   assert.deepEqual((await read()).followUpDrafts??[],[]);
   await row(page,'2025 · WEG Test · WE 3 · Vermieter gesamt').getByRole('button',{name:'Ins Zieljahr übernehmen'}).click();
   assert.equal(await dialog.getByLabel('Zieljahr',{exact:true}).inputValue(),'2026');
   assert.equal(await dialog.getByRole('button',{name:'Übernehmen',exact:true}).isDisabled(),true);
   assert.match(await dialog.locator('#followUpYearStatus').innerText(),/bereits eine Abrechnung/);
   await dialog.getByRole('button',{name:'Nächstes Zieljahr'}).click();
   assert.equal(await dialog.getByRole('button',{name:'Übernehmen',exact:true}).isEnabled(),true);
   await dialog.getByRole('button',{name:'Abbrechen'}).click();
   await copy(page,'2025 · WEG Test · WE 1 · Vermieter gesamt','2027');
   assert.equal(await page.locator('#wizardYear').inputValue(),'2027');
   assert.equal(await page.locator('#wizardFrom').inputValue(),'2027-01-01');
   assert.equal(await page.locator('#wizardTo').inputValue(),'2027-12-31');
   assert.equal(await page.locator('#reviewUnit').inputValue(),'WE 1');
   await page.locator('[data-follow-up-notice]').waitFor({state:'visible'});
   assert.match(await page.locator('[data-follow-up-notice]').innerText(),/Aus Abrechnung 2025 übernommen/);
   assert.equal(await page.locator('[data-follow-up-notice]').evaluate(el=>Boolean(el.closest('details'))),false,'notice must remain visible when the mobile stepper is collapsed');
   assert.deepEqual(await archive(),before,'source archive unchanged');
   let draft=await read();assert.equal(draft.followUpDrafts.length,1);
   const parked=draft.followUpDrafts[0];assert.equal(parked.year,'2027');assert.equal(parked.sourceYear,'2025');
   assert.equal(parked.rows[0][1][5],'480,00');assert.deepEqual(parked.rows[0][3].meter,{});assert.equal(parked.rows[0][3].ocrOriginal,'');
   assert.equal(parked.payments[JSON.stringify(['lease-u1','2027-01-01','2027-12-31'])],'1.800,00');
   await page.locator('.wizard-panel[data-panel="2"]').waitFor({state:'visible'});
   const costGroup=page.locator('[data-toggle-position-section="umlagefaehig"]');
   assert.equal(await costGroup.getAttribute('aria-expanded'),'true','the first populated cost group opens with the copied draft');
   const input=page.locator('.review-position-row[data-category="umlagefaehig"]').first().locator('.review-money');
   await input.fill('3.000,00');await input.press('Tab');
   await allYears(page);await copy(page,'2025 · WEG Test · WE 2 · Vermieter gesamt');
   draft=await read();assert.equal(draft.followUpDrafts.length,2);assert.equal(draft.followUpDrafts.find(d=>d.unitId==='u1').rows[0][1][2],'3.000,00');
   assert.deepEqual(await archive(),before);
   await allYears(page);await page.reload();await page.locator('#archiveFilterJahr').waitFor({state:'attached'});await allYears(page);
   assert.equal(await row(page,'2027 · WEG Test · WE 1 · Vermieter gesamt').getByRole('button',{name:'Entwurf öffnen'}).count(),1);
   await row(page,'2027 · WEG Test · WE 1 · Vermieter gesamt').getByRole('button',{name:'Entwurf öffnen'}).click();
   await page.locator('#abrechnung.page.active').waitFor({state:'visible'});
   assert.equal(await page.locator('#reviewUnit').inputValue(),'WE 1');assert.equal((await read()).followUpDrafts.length,2);assert.deepEqual(await archive(),before);
   await allYears(page);
   await first.getByRole('button',{name:'Ins Zieljahr übernehmen'}).click();
   await dialog.getByLabel('Zieljahr',{exact:true}).fill('2027');
   await dialog.getByRole('button',{name:'Entwurf öffnen',exact:true}).click();
   await page.locator('#abrechnung.page.active').waitFor({state:'visible'});
   assert.equal((await read()).followUpDrafts.length,2,'existing selected-year draft is opened, not duplicated');
   assert.equal((await read()).followUpDrafts.find(d=>d.unitId==='u1').rows[0][1][2],'3.000,00');
   if(privateMode)assert.equal(await page.evaluate(key=>localStorage.getItem(key),DK),null,'private account data never written to guest local storage');
   assert.deepEqual(errors,[]);
   console.log('PASS',privateMode?'private revisioned storage':'guest storage','follow-up icon, confirmation, copy, periods, previously saved values, multiple drafts, reload, no archive alteration.');
  }finally{await page.close();}
  // Real-world conflict: an ordinary, unrelated intake is occupied. Opening
  // a new archived draft must offer a safe choice rather than a dead-end notice.
  const working={...initial,fields:{...record(2,2025).editData.fields},rows:record(2,2025).editData.rows,references:record(2,2025).editData.references};
  const correcting=sourceRecords.map(r=>r.id==='record-2-2025'?{...r,editing:true}:r);
  const conflict=await fixture(browser,privateMode,working,correcting);
  const cp=conflict.page;
  try{
   await allYears(cp);await cp.setViewportSize({width:390,height:844});
   const originalArchive=await conflict.archive();
   await row(cp,'2025 · WEG Test · WE 1 · Vermieter gesamt').getByRole('button',{name:'Ins Zieljahr übernehmen'}).click();
   await cp.getByRole('dialog',{name:'Abrechnung ins Zieljahr übernehmen'}).getByRole('button',{name:'Übernehmen',exact:true}).click();
   const sheet=cp.getByRole('dialog',{name:'Welche Erfassung möchtest du öffnen?'});
   await sheet.waitFor();
   assert.match(await sheet.innerText(),/2026 · WEG Test · WE 1/);
   assert.match(await sheet.innerText(),/Bisherige Erfassung: 2025 · WEG Test · WE 2/);
   for(const width of [320,390,1440]){
    await cp.setViewportSize({width,height:844});
    const geometry=await sheet.evaluate(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom,top:r.top,scroll:el.scrollWidth,width:el.clientWidth,innerWidth:window.innerWidth,innerHeight:window.innerHeight};});
    assert.ok(geometry.left>=-1&&geometry.right<=geometry.innerWidth+1&&geometry.scroll<=geometry.width+1,JSON.stringify({width,geometry}));
    if(width<700)assert.ok(Math.abs(geometry.bottom-geometry.innerHeight)<2,JSON.stringify({width,geometry}));
    else assert.ok(geometry.top>0&&geometry.bottom<geometry.innerHeight,JSON.stringify({width,geometry}));
   }
   await cp.setViewportSize({width:390,height:844});
   await sheet.getByRole('button',{name:'Abbrechen',exact:true}).click();
   await sheet.waitFor({state:'detached'});
   const park=await conflict.read();
   assert.equal(park.fields.wizardYear,'2025');assert.equal(park.fields.reviewUnit,'WE 2');assert.equal(park.followUpDrafts.length,1);
   const target=()=>row(cp,'2026 · WEG Test · WE 1 · Vermieter gesamt').getByRole('button',{name:'Entwurf öffnen'});
   await allYears(cp);await target().click();await sheet.waitFor();
   await sheet.getByRole('button',{name:'Bisherige Erfassung fortsetzen'}).click();
   await cp.locator('#abrechnung.page.active').waitFor({state:'visible'});
   assert.equal(await cp.locator('#wizardYear').inputValue(),'2025');assert.equal(await cp.locator('#reviewUnit').inputValue(),'WE 2');
   assert.equal((await conflict.read()).followUpDrafts.length,1);assert.deepEqual(await conflict.archive(),originalArchive);
   await allYears(cp);await target().click();await sheet.waitFor();
   await sheet.getByRole('button',{name:'Verwerfen & Entwurf öffnen',exact:true}).click();
   await sheet.waitFor({state:'detached'});await cp.locator('#abrechnung.page.active').waitFor({state:'visible'});
   assert.equal(await cp.locator('#wizardYear').inputValue(),'2026');assert.equal(await cp.locator('#reviewUnit').inputValue(),'WE 1');
   const after=await conflict.read();assert.equal(after.followUpDrafts.length,1);
   assert.equal(after.followUpDrafts[0].id,park.followUpDrafts[0].id);assert.deepEqual(after.objects,park.objects);
   assert.deepEqual(await conflict.archive(),originalArchive.map(r=>r.id==='record-2-2025'?{...r,editing:false}:r));
   assert.deepEqual(conflict.errors,[]);
   console.log('PASS',privateMode?'private revisioned storage':'guest storage','conflict sheet: cancel, continue, discard, preserved parked draft and archived PDF state.');
  }finally{await cp.close();}
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
