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
   await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="rent"]').click();
   await page.waitForFunction(()=>window.NICCalculators?.active==='rent');
   const state=page.locator('#rentState'),plz=page.locator('#rentPostalCode'),rent=page.locator('#rentColdRent'),area=page.locator('#rentArea'),ref=page.locator('#rentMarketReference');
   await state.selectOption('Schleswig-Holstein');await area.fill('70');
   await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('10,86'),null,{timeout:15000});
   assert.match(await ref.innerText(),/9,14–12,43/);assert.match(await ref.innerText(),/Kreismittel/);assert.match(await ref.innerText(),/2025/);
   assert(!(await plz.isVisible()));assert.equal(await plz.inputValue(),'');assert.equal(await plz.getAttribute('placeholder'),'24103');
   assert(!requests.some(r=>r.path.includes('.postal.')),'No postal data fetched until full PLZ');
   assert.equal(await rent.getAttribute('placeholder'),'760');assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),0,'Grey proposal must not enter calculation');
   await page.locator('#rentPlzToggle').click();await plz.fill('22846');await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('Segeberg: 12,12'));
   assert.equal(await rent.getAttribute('placeholder'),'848');assert.match(await ref.innerText(),/Kreis Segeberg/);assert.notEqual(await rent.inputValue(),'848');assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),0);
   await page.locator('#rentPriceUse').click();assert.equal(await rent.inputValue(),'848');assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),848);assert.match(await page.evaluate(()=>window.NICRentPriceReference()),/Übernommener regionaler Mietvorschlag/);
   await rent.fill('850');await area.fill('75');await page.waitForTimeout(300);assert.equal(await rent.inputValue(),'850');assert.doesNotMatch(await page.evaluate(()=>window.NICRentPriceReference()),/^Übernommener/);
   await state.selectOption('Sachsen');await plz.fill('01067');await page.waitForFunction(()=>/Dresden/.test(document.getElementById('rentMarketReference').textContent));assert.equal(await plz.inputValue(),'01067');assert.equal(await rent.inputValue(),'850');
   const group=page.locator('#rentLocationGroup');const [g,s,p]=await Promise.all([group.boundingBox(),state.boundingBox(),plz.boundingBox()]);assert(g.x>=0&&g.x+g.width<=width+1);assert(s.x+s.width<=p.x+3);assert(p.x+p.width<=g.x+g.width+1);assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+2,'No horizontal overflow');
   await page.locator('#rentPlzRemove').click();assert(!(await plz.isVisible()));assert.equal(await plz.inputValue(),'');await page.waitForFunction(()=>document.getElementById('rentMarketReference').textContent.includes('Sachsen'));
   const running=page.locator('#rentRunningToggle');if(await running.getAttribute('aria-expanded')==='false')await running.click();
   await page.locator('#rentHousegeld').fill('350');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'140');assert(await page.evaluate(()=>window.NICRentHousegeldReference()));
   await page.locator('#rentNonAlloc').fill('200');await page.locator('#rentHousegeld').fill('500');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'200');assert(!(await page.evaluate(()=>window.NICRentHousegeldReference())));
   assert(requests.every(r=>!r.search&&!r.post),'No query or property data transmitted');
   assert.deepEqual(errors,[]);await page.screenshot({path:'/tmp/rent-ui-'+width+'.png',fullPage:false});
   console.log('PASS '+width+'px area, PLZ, local/state estimates, user override, leading zero, housegeld and privacy');await page.close();
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
