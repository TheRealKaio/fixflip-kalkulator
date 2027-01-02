'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://www.neustart-immocheck.de';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const modes=[['eigennutzung','own'],['fix-flip','flip'],['vermietung','rent']];
const profiles=[{width:1440,height:950},{width:810,height:1080},{width:390,height:844},{width:844,height:390}];
async function verify(browser,engine,viewport,slug,mode){
 const page=await browser.newPage({viewport,serviceWorkers:'block'}),errors=[];
 const asNumber=n=>Number(n.replace(/\s/g,'').replace(/\./g,'').replace(',','.'))||0;
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
   if(url.origin!==origin||url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:''});
   if(url.pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
   let file=decodeURIComponent(url.pathname);if(file.endsWith('/'))file+='index.html';
   const source=path.join(process.cwd(),'_site',file);
   return fs.existsSync(source)?route.fulfill({path:source,contentType:mime[path.extname(source)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
  });
  const rent=mode==='rent',button=page.locator(rent?'#rentOpenReno':'#openReno'),panel=page.locator(rent?'#rentRenoPanel':'#renoBackdrop'),total=page.locator(rent?'#rentRenovation':'#reno');
  const area=panel.locator('[data-area-key="bathArea"]'),row=panel.locator('.trade-row-fixed:has([data-area-key="bathArea"])'),amount=row.locator(rent?'.rent-trade-amount':'.trade-amount');
  await page.goto(origin+'/'+slug+'/');
  await page.waitForFunction(()=>window.NICSettings?.current);
  const consent=page.locator('#nicConsentDialog[open]');await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Ablehnen',exact:true}).click();await consent.waitFor({state:'hidden'});
  await button.click();await area.waitFor({state:'visible'});
  assert.equal(await panel.locator('.trade-area-input input').count(),4,'All four area trades');
  assert.equal(await area.inputValue(),'');
  assert.equal(await amount.inputValue(),'');
  const baseline=asNumber(await total.inputValue()),other=await panel.locator(rent?'.rent-trade-amount':'.trade-amount').evaluateAll(fields=>fields.filter(e=>!e.closest('.trade-row-fixed')?.querySelector('[data-area-key="bathArea"]')).map(e=>[e.dataset.trade,e.value]));
  const geometry=await area.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),row=el.closest('.trade-row').getBoundingClientRect();return {bottom:s.borderBottomWidth,bottomStyle:s.borderBottomStyle,top:s.borderTopWidth,left:s.borderLeftWidth,right:s.borderRightWidth,height:r.height,within:r.left>=row.left&&r.right<=row.right};});
  assert.equal(geometry.bottomStyle,'solid',JSON.stringify({slug,viewport,geometry}));assert(parseFloat(geometry.bottom)>0);assert.equal(geometry.top,'0px');assert.equal(geometry.left,'0px');assert.equal(geometry.right,'0px');assert(geometry.within);
  assert.match(await area.getAttribute('aria-label'),/Badfläche/);
  await area.click();await area.pressSequentially('12,5',{delay:15});
  assert.equal(await area.evaluate(el=>el===document.activeElement),true,'Typing multiple digits must keep focus');
  assert.equal(await asNumber(await amount.inputValue()),18750,'12,5 m² × 1.500 €/m²');
  assert.equal(await asNumber(await total.inputValue()),baseline+18750,'Only this one trade amount enters the total');
  assert.deepEqual(await panel.locator(rent?'.rent-trade-amount':'.trade-amount').evaluateAll(fields=>fields.filter(e=>!e.closest('.trade-row-fixed')?.querySelector('[data-area-key="bathArea"]')).map(e=>[e.dataset.trade,e.value])),other,'Other positions unchanged');
  await area.fill('5');
  assert.equal(await asNumber(await amount.inputValue()),7500);
  assert.equal(await asNumber(await total.inputValue()),baseline+7500);
  await area.fill('');
  assert.equal(await asNumber(await amount.inputValue()),0);
  assert.equal(await asNumber(await total.inputValue()),baseline);
  await area.fill('5');
  await area.press('Tab');
  await page.reload();
  await page.waitForFunction(()=>window.NICSettings?.current);
  await page.waitForFunction(()=>window.NICAnalytics?.readConsent()==='denied');await consent.waitFor({state:'hidden'});
  if(!await area.isVisible())await button.click();
  await area.waitFor({state:'visible'});
  assert.equal(await area.inputValue(),'5');assert.equal(await asNumber(await amount.inputValue()),7500);assert.equal(await asNumber(await total.inputValue()),baseline+7500);
  await amount.fill('10000');await area.fill('7');
  assert.equal(await asNumber(await amount.inputValue()),10000,'Manual override must survive area entry');
  assert.equal(await asNumber(await total.inputValue()),baseline+10000);
  if(viewport.width===390){
   const reset=panel.locator('.nic-clear-reno');
   await reset.waitFor({state:'visible'});
   await reset.click();
   const confirm=page.getByRole('dialog',{name:'Eingaben zurücksetzen?'});
   await confirm.waitFor({state:'visible'});
   await confirm.getByRole('button',{name:'Abbrechen',exact:true}).click();
   await confirm.waitFor({state:'detached'});
   assert.equal(await asNumber(await amount.inputValue()),10000,'cancel retains existing calculator input');
   await reset.click();await confirm.waitFor({state:'visible'});
   await confirm.getByRole('button',{name:'Zurücksetzen',exact:true}).click();
   await confirm.waitFor({state:'detached'});
   assert.equal(await asNumber(await amount.inputValue()),0,'confirmed reset clears the calculator input');
  }
  assert.deepEqual(errors,[]);
  console.log(engine,viewport.width+'×'+viewport.height,slug,'underline; 12,5m² × 1.500; focus; individual total; clear; reload; manual override');
 }finally{await page.close();}
}
(async()=>{for(const [engine,browserType] of [['Chromium',chromium],...(!process.env.SQM_CHROMIUM_ONLY?[['WebKit',webkit]]:[])]){const browser=await browserType.launch({headless:true});try{for(const viewport of profiles)for(const [slug,mode] of modes)await verify(browser,engine,viewport,slug,mode);}finally{await browser.close();}}})().catch(err=>{console.error(err);process.exit(1);});
