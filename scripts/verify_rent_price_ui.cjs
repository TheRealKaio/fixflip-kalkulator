'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='http://localhost';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const options={headless:true};if(process.env.IMMO_CHROMIUM){options.executablePath=process.env.IMMO_CHROMIUM;options.args=['--no-sandbox','--disable-dev-shm-usage'];}
 for(const width of [1440,768,390,320]){
  const browser=await chromium.launch(options);
  try{
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=700,serviceWorkers:'block'}),errors=[],requests=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.on('dialog',d=>d.accept());
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/jspdf.umd.min.js'))return route.fulfill({path:'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js',contentType:'application/javascript'});
    if(u.pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
    if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
    if(u.origin!==origin)return route.fulfill({status:200,body:'',contentType:'text/plain'});
    if(u.pathname.startsWith('/rent-data/'))requests.push({path:u.pathname,search:u.search,post:route.request().postData()});
    let name=u.pathname;if(name.endsWith('/'))name+='index.html';const file=path.join(process.cwd(),'_site',name);
    return fs.existsSync(file)?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
   });
   await page.goto(origin+'/budget/',{waitUntil:'domcontentloaded'});const deny=page.getByRole('button',{name:'Ablehnen',exact:true});await deny.waitFor({state:'visible',timeout:15000});await deny.click();
   await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='budget');
   assert.equal(requests.length,0,'No data request from another calculator');
   assert.equal(await page.locator('input[autocomplete="postal-code"]:visible').count(),0,'Budget has no postcode control');
   async function navigate(key){
    await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
    await page.waitForFunction(k=>window.NICCalculators?.active===k,key);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   }
   const sharedPlz=page.locator('#dealPostalCode'),sharedState=page.locator('#state');
   async function checkGroup(id,state,plz){
    assert(await plz.isVisible());assert(await state.isVisible());
    const group=page.locator('#'+id);const [g,s,p]=await Promise.all([group.boundingBox(),state.boundingBox(),plz.boundingBox()]);
    assert(g.x>=0&&g.x+g.width<=width+1);assert(s.x+s.width<=p.x+3);assert(p.x+p.width<=g.x+g.width+1);
    assert.equal(await group.evaluate(el=>getComputedStyle(el).overflow),'hidden');
    assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+2,'No horizontal overflow');
   }
   await navigate('own');await sharedState.selectOption('Sachsen');await checkGroup('dealLocationGroup',sharedState,sharedPlz);
   assert.equal(await sharedPlz.getAttribute('placeholder'),'01067');assert.equal(await sharedPlz.inputValue(),'');
   await sharedPlz.fill('01067');assert.equal(await sharedPlz.inputValue(),'01067');
   await navigate('flip');await sharedState.selectOption('Hamburg');assert.equal(await sharedPlz.inputValue(),'');
   await checkGroup('dealLocationGroup',sharedState,sharedPlz);await sharedPlz.fill('20095');
   await navigate('own');assert.equal(await sharedState.inputValue(),'Sachsen');assert.equal(await sharedPlz.inputValue(),'01067');
   await navigate('flip');assert.equal(await sharedState.inputValue(),'Hamburg');assert.equal(await sharedPlz.inputValue(),'20095');
   await page.locator('#dealPlzRemove').click();assert.equal(await sharedPlz.inputValue(),'');assert(await sharedPlz.isVisible());
   assert.equal(requests.length,0,'Eigenheim/Fix & Flip never load rental references');
   await navigate('rent');
   const state=page.locator('#rentState'),plz=page.locator('#rentPostalCode'),rent=page.locator('#rentColdRent'),area=page.locator('#rentArea'),ref=page.locator('#rentMarketReference');
   await state.selectOption('Schleswig-Holstein');await area.fill('70');
   await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('10,86'),null,{timeout:15000});
   assert.match(await ref.innerText(),/9,14–12,43/);assert.match(await ref.innerText(),/Kreismittel/);assert.match(await ref.innerText(),/2025/);
   assert(await plz.isVisible());assert.equal(await plz.inputValue(),'');assert.equal(await plz.getAttribute('placeholder'),'24103');
   assert(!requests.some(r=>r.path.includes('.postal.')),'No postal data fetched until full PLZ');
   await page.waitForFunction(()=>window.rentalCalculation().coldRent===760);
   assert.equal(await rent.inputValue(),'760');assert(await rent.isEditable());assert(await rent.getAttribute('data-nic-estimate')!==null);
   assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),760,'Marked regional proposal enters calculation');
   assert.match(await page.locator('#rentPriceSuggestionNote').innerText(),/Regionaler Mietrichtwert/);
   await plz.fill('22846');await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('Segeberg: 12,12'));
   await page.waitForFunction(()=>window.rentalCalculation().coldRent===848);assert.equal(await rent.inputValue(),'848');assert.match(await ref.innerText(),/Kreis Segeberg/);
   assert.match(await ref.innerText(),/Quelle: Deutschlandatlas \/ BBSR/);
   const disclosure=ref.locator('details.rent-price-provenance');assert.equal(await disclosure.getAttribute('open'),null);
   await disclosure.locator('summary').click();assert.match(await disclosure.innerText(),/OpenStreetMap/);assert(await disclosure.getAttribute('open')!==null);await disclosure.locator('summary').click();assert.equal(await rent.inputValue(),'848');
   assert.equal(await page.locator('#rentPriceUse').count(),0,'No extra takeover button');
   assert.match(await page.evaluate(()=>window.NICRentPriceReference()),/Automatisch angesetzter regionaler Mietrichtwert/);
   await area.fill('75');await page.waitForFunction(()=>window.rentalCalculation().coldRent===909);assert.equal(await rent.inputValue(),'909');
   await rent.fill('850');await area.fill('70');await page.waitForTimeout(300);assert.equal(await rent.inputValue(),'850');assert.equal(await rent.getAttribute('data-nic-estimate'),null);assert.doesNotMatch(await page.evaluate(()=>window.NICRentPriceReference()),/^Automatisch angesetzter/);
   await state.selectOption('Sachsen');await plz.fill('01067');await page.waitForFunction(()=>/Dresden/.test(document.getElementById('rentMarketReference').textContent));assert.equal(await plz.inputValue(),'01067');assert.equal(await rent.inputValue(),'850');
   await checkGroup('rentLocationGroup',state,plz);
   await page.locator('#rentPlzRemove').click();assert(await plz.isVisible());assert.equal(await plz.inputValue(),'');await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('Sachsen'));
   const running=page.locator('#rentRunningToggle');if(await running.getAttribute('aria-expanded')==='false')await running.click();
   await page.locator('#rentHousegeld').fill('350');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'140');assert(await page.evaluate(()=>window.NICRentHousegeldReference()));
   await page.locator('#rentNonAlloc').fill('200');await page.locator('#rentHousegeld').fill('500');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'200');assert(!(await page.evaluate(()=>window.NICRentHousegeldReference())));
   // Switching modes must never restore the suggested amount over a manual input.
   await navigate('own');await navigate('rent');assert.equal(await rent.inputValue(),'850');
   if(width===1440){
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='rent');
    await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('Sachsen'));assert.equal(await rent.inputValue(),'850');
    // A subsequently cleared field is intentional. Only a calculator reset re-arms auto mode.
    await rent.fill('');await area.fill('90');await page.waitForTimeout(300);assert.equal(await rent.inputValue(),'');
   }
   assert(requests.every(r=>!r.search&&!r.post),'No query or property data transmitted');
   assert.deepEqual(errors,[]);await page.screenshot({path:'/tmp/rent-ui-'+width+'.png',fullPage:false});
   console.log('PASS '+width+'px area, PLZ, local/state estimates, user override, leading zero, housegeld and privacy');await page.close();
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
