'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const origin='http://localhost';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const money=n=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:0}).format(n)+' EUR';
const normal=text=>text.replace(/€/g,'EUR').replace(/\s+/g,' ').replace(/-\s+/g,'').trim();
(async()=>{
 const options={headless:true};
 if(process.env.IMMO_CHROMIUM){options.executablePath=process.env.IMMO_CHROMIUM;options.args=['--no-sandbox','--disable-dev-shm-usage'];}
 const browser=await chromium.launch(options);
 const jspdf=process.env.IMMO_PDF_JSPDF||'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js';
 const pdfjs=await import(pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
 try{
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',err=>errors.push(err.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/jspdf.umd.min.js'))return route.fulfill({path:jspdf,contentType:'application/javascript'});
    if(u.pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
    if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
    if(u.origin!==origin)return route.fulfill({status:200,body:'',contentType:'text/plain'});
    let name=u.pathname;if(name.endsWith('/'))name+='index.html';const file=path.join(process.cwd(),'_site',name);
    return fs.existsSync(file)?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
   });
   await page.goto(origin+'/fix-flip/',{waitUntil:'domcontentloaded'});
   const deny=page.getByRole('button',{name:'Ablehnen',exact:true});await deny.waitFor({state:'visible',timeout:15000});await deny.click();
   await page.waitForFunction(()=>window.NICPDF&&window.NICSettings?.ready&&window.jspdf&&window.NICCalculators?.active==='flip'&&typeof window.flipReportAssessment==='function');
   await page.evaluate(()=>{
    if(window.NICAccess)window.NICAccess.authorize=async()=>true;
    document.querySelectorAll('#dealCalculatorContent details').forEach(el=>el.open=true);
    const create=URL.createObjectURL.bind(URL);
    URL.createObjectURL=blob=>{if(blob?.type==='application/pdf')blob.arrayBuffer().then(buffer=>{
      const bytes=new Uint8Array(buffer);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.slice(i,i+32768));window.__reportPDF=btoa(binary);
    });return create(blob);};window.open=()=>null;
   });
   const field=async(id,value)=>{const el=page.locator('#'+id);await el.evaluate(el=>{for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});await el.fill(String(value));await el.press('Tab');await page.waitForTimeout(100);};
   const state=()=>page.evaluate(()=>{const m=model(),assessment=flipReportAssessment(m);return {m,assessment,title:document.querySelector('#decisionTitle').textContent,text:document.querySelector('#decisionText').textContent,profit:document.querySelector('#profit').textContent,roi:document.querySelector('#roi').textContent,cls:document.querySelector('#result').className};});
   async function report(){
    await page.evaluate(()=>window.__reportPDF=null);
    await page.locator('#savePdf').click({timeout:10000});
    await page.waitForFunction(()=>typeof window.__reportPDF==='string',null,{timeout:15000});
    const bytes=Buffer.from(await page.evaluate(()=>window.__reportPDF),'base64');assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;let text='';
    for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i);text+=' '+(await p.getTextContent()).items.map(x=>x.str||'').join(' ');}
    await doc.destroy();await page.evaluate(()=>document.querySelectorAll('a[download]').forEach(a=>a.remove()));
    return normal(text);
   }
   // The former failure case: positive sale with zero purchase could display
   // attractive gain. No decision KPI may be produced from this partial basis.
   await field('purchase',0);await field('area',90);await field('months',6);
   await field('flipSaleTarget',450000);
   let result=await state();
   assert(result.m.profit>0,'Reproduce profitable-looking incomplete model');assert.equal(result.assessment.ready,false);
   assert.match(result.text,/Angaben fehlen/);assert(!result.cls.split(/\s+/).includes('go'));assert.equal(result.profit,'–');
   const missingReport=await report();assert.match(missingReport,/Angaben fehlen/);assert.match(missingReport,/Kaufpreis/);
   assert(!/Der Deal wirkt attraktiv|Rechnerische Ziele erreicht/.test(missingReport));assert.match(missingReport,/Keine Stress-Auswertung/);
   // A cost-derived price is not proof of achievable proceeds, nor is a
   // copied target benchmark. Neither unlocks a positive assessment.
   await field('purchase',200000);await field('ownEquityInput',50000);await field('holding',350);
   await page.waitForFunction(()=>!flipReportAssessment(model()).ready);
   assert.match((await state()).assessment.text,/Verkaufspreis-Annahme/);
   await page.locator('#projectGoalsSection').evaluate(el=>el.open=true);
   await page.locator('[data-vk-source="project"]').click();
   const transferConfirm=page.getByRole('dialog',{name:'Verkaufspreis übernehmen?'});
   await transferConfirm.waitFor({state:'visible'});
   await transferConfirm.getByRole('button',{name:'Übernehmen',exact:true}).click();
   await transferConfirm.waitFor({state:'detached'});
   await page.waitForTimeout(150);
   assert.equal((await state()).assessment.ready,false,'Benchmark cannot stand in for own sale-price assumption');
   await field('targetProfit',25000);await field('targetMargin',10);await field('targetRoi',15);
   await field('stressSalePct',5);await field('stressRenoPct',10);
   await field('flipSaleTarget',450000);
   result=await state();assert.equal(result.assessment.ready,true,JSON.stringify(result.assessment));
   assert.match(result.text,/Rechnerische Ziele erreicht/);assert(result.cls.split(/\s+/).includes('go'));
   const computed=await page.evaluate(()=>{const m=model(),a=flipReportAssessment(m),stress=model({sale:m.s*(1-a.stress.salePct/100),reno:m.renoBase*(1+a.stress.renoPct/100)});
    return {combined:stress.profit,shown:a.stress.combinedProfit,extraMonth:m.profit-model({months:m.months+1}).profit,shownExtra:a.stress.extraMonthCosts,cost:m.total,goal:m.goalSale};});
   assert(Math.abs(computed.combined-computed.shown)<.01);assert(Math.abs(computed.extraMonth-computed.shownExtra)<.01);
   const fullReport=await report();
   assert(!fullReport.includes('Ausfall von Mieteinnahmen / Leerstand')&&!fullReport.includes('Liquiditätsbedarf ohne Einnahmen je Monat'),'Fix & Flip is a sale model, not a rental cashflow report');
   for(const expected of ['Rechnerische Ziele erreicht','Entscheidungsgrenzen','Gewinn bei beiden Stressfällen','Ein Monat länger','Projektaufwand ohne Tilgung',money(computed.combined),money(computed.extraMonth),money(computed.cost)])assert(fullReport.includes(expected),expected+' missing from PDF');
   await field('stressSalePct',90);
   result=await state();assert.equal(result.assessment.ready,true);assert(result.assessment.stress.combinedProfit<0);
   assert.match(result.text,/Risiko und Reserve prüfen/);assert(!result.cls.split(/\s+/).includes('go'));
   const stressReport=await report();assert.match(stressReport,/Risiko und Reserve prüfen/);
   assert(!/Rechnerische Ziele erreicht/.test(stressReport));
   await field('ownEquityInput',0);await field('stressSalePct',5);await field('flipSaleTarget',450000);
   result=await state();assert.equal(result.assessment.ready,true);assert.equal(result.roi,'–');
   assert.match(await report(),/nicht definiert ohne Eigenkapital/);
   await field('months',0);await field('flipSaleTarget',450000);
   result=await state();assert.equal(result.assessment.ready,false);assert.match(result.assessment.text,/geplante Dauer/);
   assert.deepEqual(errors,[]);
   console.log('PASS Fix & Flip '+width+': zero/missing inputs, independent VK, benchmark gate, complete UI/PDF, combined stress and delay, project costs, undefined equity ROI.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
