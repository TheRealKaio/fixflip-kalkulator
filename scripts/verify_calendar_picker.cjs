'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const calendar=fs.readFileSync('assets/calendar-picker.js','utf8');
const density=fs.readFileSync('assets/desktop-density.css','utf8');
const source=['one-tap-select.js','calendar-picker.js','export-filenames.js','immo-profitability.js','settlement-demo.js','settlement-workbook.js','nebenkostenabrechnung.js'].map(x=>fs.readFileSync('assets/'+x,'utf8')).join('\n');
const plain='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+density+'</style><style>body{padding:10px}input[type=date]{height:44px;width:100%;font-size:16px;box-sizing:border-box} .box{width:min(360px,100%);overflow:hidden}dialog{width:min(550px,calc(100vw - 32px));max-height:80vh;padding:10px} dialog>div{height:20vh}</style><form id="form"><div class="box"><label for="start">Kreditbeginn</label><input id="start" type="date" name="start" value="2026-12-27" min="1990-01-01" max="2030-12-31" required><label for="end">Kreditende</label><input id="end" type="date" name="end"></div><button type="submit">Speichern</button></form><button id="outside">Außerhalb</button><dialog><h2 tabindex="-1" autofocus>Bearbeiten</h2><div></div><label>Gültig ab<input type="date" id="modalDate" value="2026-01-01"></label></dialog><div id="shell"></div><script src="/calendar.js"></script></html>';
const app='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script></html>';
async function popupFits(page,popup){
 await popup.waitFor({state:'visible'});
 const b=await popup.boundingBox(),v=page.viewportSize();
 assert.ok(b.x>=-1&&b.y>=-1&&b.x+b.width<=v.width+1&&b.y+b.height<=v.height+1,JSON.stringify({b,v}));
}
async function chooseDate(page,trigger,y,m,day){
 await trigger.click();
 const popup=page.locator('nic-date-popup');
 await popupFits(page,popup);
 await popup.getByRole('textbox',{name:'Jahr eingeben'}).fill(String(y));
 await popup.getByLabel('Monat auswählen',{exact:true}).selectOption(String(m));
 await popup.getByRole('button',{name:String(day).padStart(2,'0')+'.'+String(m).padStart(2,'0')+'.'+y,exact:true}).click();
 await popup.waitFor({state:'detached'});
}
async function basic(browser,profile){
 const page=await browser.newPage(profile);
 try{
  page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript; charset=utf-8',body:calendar}:{contentType:'text/html; charset=utf-8',body:plain}));
  await page.goto('http://localhost/');
  const native=page.locator('#start'),proxy=page.locator('nic-date-field').first(),editor=proxy.getByRole('textbox',{name:'Kreditbeginn'}),trigger=proxy.getByRole('button',{name:'Kalender öffnen: Kreditbeginn'});
  await editor.waitFor();
  assert.equal(await editor.inputValue(),'27.12.2026');
  assert.equal(await native.getAttribute('aria-hidden'),'true');
  await page.evaluate(()=>{window.dateEvents=[];for(const e of ['input','change'])document.getElementById('start').addEventListener(e,()=>window.dateEvents.push(e));});
  await editor.focus();assert.equal(await page.locator('nic-date-popup').count(),0,'Focus alone must never open the calendar');
  await chooseDate(page,trigger,2015,5,12);
  assert.equal(await native.inputValue(),'2015-05-12');assert.equal(await editor.inputValue(),'12.05.2015');
  assert.deepEqual(await page.evaluate(()=>window.dateEvents),['input','change']);
  assert.equal(await page.evaluate(()=>new FormData(document.getElementById('form')).get('start')),'2015-05-12');
  await editor.fill('29.02.2024');await editor.blur();assert.equal(await native.inputValue(),'2024-02-29');assert.equal(await editor.inputValue(),'29.02.2024');
  await editor.fill('29.02.2025');await editor.blur();assert.equal(await native.inputValue(),'');assert.equal(await native.evaluate(n=>n.validity.valid),false);
  assert.equal(await editor.getAttribute('aria-invalid'),'true');
  await editor.fill('15.03.2010');await editor.blur();assert.equal(await native.inputValue(),'2010-03-15');assert.equal(await native.evaluate(n=>n.validity.valid),true);
  await native.evaluate(n=>{n.value='1998-06-02';});assert.equal(await editor.inputValue(),'02.06.1998');
  await trigger.click();let popup=page.locator('nic-date-popup');await popupFits(page,popup);
  assert.equal(await popup.getByRole('button',{name:'Datum leeren'}).isVisible(),false);
  for(const [label,d] of [['Vorheriger Monat','m15 6-6 6 6 6'],['Nächster Monat','m9 6 6 6-6 6'],['Jahresliste öffnen','m6 9 6 6 6-6']]){
   const icon=popup.getByRole('button',{name:label}).locator('svg');assert.equal(await icon.locator('path').getAttribute('d'),d);assert.equal(await icon.getAttribute('width'),'20');
  }
  await popup.getByRole('button',{name:'Jahresliste öffnen'}).click();await popup.getByRole('button',{name:'Jahr 1995',exact:true}).click();
  assert.equal(await popup.getByRole('textbox',{name:'Jahr eingeben'}).inputValue(),'1995');
  await page.keyboard.press('Escape');await popup.waitFor({state:'detached'});assert.equal(await native.inputValue(),'1998-06-02');
  const end=page.getByRole('textbox',{name:'Kreditende',exact:true});await end.fill('27.12.2026');await end.blur();
  await page.getByRole('button',{name:'Kalender öffnen: Kreditende',exact:true}).click();await page.getByRole('button',{name:'Datum leeren',exact:true}).click();
  assert.equal(await page.locator('#end').inputValue(),'');assert.equal(await end.inputValue(),'');
  await native.evaluate(n=>n.disabled=true);await page.waitForFunction(()=>document.querySelector('nic-date-field').shadowRoot.querySelector('button').disabled);assert.equal(await trigger.isDisabled(),true);
  await native.evaluate(n=>n.disabled=false);
  await page.evaluate(()=>document.querySelector('dialog').showModal());
  await chooseDate(page,page.getByRole('button',{name:'Kalender öffnen: Gültig ab'}),2015,5,12);
  assert.equal(await page.locator('#modalDate').inputValue(),'2015-05-12');
  await page.evaluate(()=>document.querySelector('dialog').close());
  await page.evaluate(()=>{const root=document.querySelector('#shell').attachShadow({mode:'open'});root.innerHTML='<label>Ablesedatum<input id="reading" type="date" value="2026-12-01"></label>';window.NICDates.bind(root);});
  await chooseDate(page,page.getByRole('button',{name:'Kalender öffnen: Ablesedatum'}),2015,5,12);
  assert.equal(await page.locator('#reading').inputValue(),'2015-05-12');
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
}
async function actual(browser,profile){
 const page=await browser.newPage(profile);
 try{
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
  await page.route('http://localhost/**',r=>{const p=new URL(r.request().url()).pathname;return r.fulfill(p==='/checkbox.css'?{contentType:'text/css',path:'assets/checkbox.css'}:p==='/app.js'?{contentType:'text/javascript; charset=utf-8',body:source}:{contentType:'text/html; charset=utf-8',body:app});});
  await page.addInitScript(()=>{window.NICAccess={user:null,enabled:false,init:async()=>false};});
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await page.locator('#objectOverview').waitFor({state:'attached'});
  // The four wizard dates already had a German editable display, without
  // a calendar. Exercise the same shared popup without replacing their model.
  const wizardDate=page.locator('#wizardFromDisplay');
  await wizardDate.evaluate(el=>{el.closest('details').open=true;});
  await page.locator('#wizardYear').fill('2015');
  const wizardTrigger=page.getByRole('button',{name:'Kalender öffnen: Abrechnungsperiode Beginn',exact:true});
  try{await chooseDate(page,wizardTrigger,2015,5,12);}catch(error){
   console.error('Wizard calendar state:',JSON.stringify(await wizardDate.evaluate(el=>({rect:el.getBoundingClientRect().toJSON(),active:document.activeElement?.outerHTML?.slice(0,200),popup:document.querySelectorAll('nic-date-popup').length,shadowPopup:el.getRootNode().querySelectorAll('nic-date-popup').length,canonical:{hidden:el.getRootNode().getElementById('wizardFrom').hidden,disabled:el.getRootNode().getElementById('wizardFrom').disabled,readonly:el.getRootNode().getElementById('wizardFrom').readOnly},host:el.parentElement?.outerHTML.slice(0,500),viewport:{width:innerWidth,height:innerHeight},scroll:scrollY}))),JSON.stringify(errors));throw error;
  }
  assert.equal(await wizardDate.inputValue(),'12.05.2015');
  assert.equal(await page.locator('#wizardFrom').inputValue(),'2015-05-12');
  const menu=page.locator('.settlement-page-menu');
  if(await menu.isVisible()){await menu.locator('summary').click();await menu.locator('[data-section-option="objekte"]').click();}
  else await page.locator('.tabs > [data-page="objekte"]').click();
  if(!await page.locator('#objectDetailPanel').isVisible())await page.locator('#objectOverview .immobilien-object-edit').first().click();
  await page.getByRole('button',{name:'Finanzierung für das Objekt',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Finanzierung',exact:true});await dialog.waitFor();
  const exist=dialog.getByRole('button',{name:'Bearbeiten',exact:true});
  if(await exist.count())await exist.first().click();else await dialog.getByRole('button',{name:'+ Kredit hinzufügen',exact:true}).click();
  const begin=dialog.locator('nic-date-field').getByRole('textbox',{name:'Kreditbeginn',exact:true});
  await begin.waitFor();assert.equal(await page.locator('nic-date-popup').count(),0);
  await chooseDate(page,dialog.getByRole('button',{name:'Kalender öffnen: Kreditbeginn',exact:true}),2015,5,12);
  assert.equal(await begin.inputValue(),'12.05.2015');
  const data=await dialog.locator('input[type=date]').first().inputValue();assert.equal(data,'2015-05-12');
  assert.equal(await dialog.locator('input[type=date]').count(),await dialog.locator('nic-date-field').count(),'all actual loan date fields use central component');
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
}
(async()=>{
 for(const type of [chromium,webkit]){
  const browser=await type.launch({headless:true,...(type===chromium&&process.env.IMMO_CHROMIUM?{executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']}:{})});
  try{
   for(const profile of [{viewport:{width:1440,height:900}},{...devices['iPhone 13']},{viewport:{width:320,height:680},hasTouch:true}]){await basic(browser,profile);}
   await actual(browser,{viewport:{width:1440,height:900}});
   await actual(browser,{...devices['iPhone 13']});
   console.log('PASS '+type.name()+': central dates, decade navigation, direct German entry, leap dates, ISO events and form values, optional clear, constraints, no auto-open, shadow/dynamic fields and actual financing dialog.');
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
