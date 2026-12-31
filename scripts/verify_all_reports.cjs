'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.IMMO_CHROMIUM?{executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try{
 const page=await browser.newPage({serviceWorkers:'block'});
 // The browser exercises the real UI, isolated from production, and records the
 // PDF bytes passed to the actual report preview/download functionality.
 await page.route('**/*',r=>r.abort());
 await page.route('**/jspdf.umd.min.js',r=>r.fulfill({path:'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js',contentType:'application/javascript'}));
 await page.route('http://127.0.0.1:8766/**',async r=>{
  let name=decodeURIComponent(new URL(r.request().url()).pathname);if(name.endsWith('/'))name+='index.html';
  const file=path.join(process.cwd(),'_site',name),ext=path.extname(file);
  if(!fs.existsSync(file))return r.fulfill({status:404,body:''});
  return r.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[ext]||'application/octet-stream'});
 });
 const publicSettings=process.env.IMMO_PDF_PUBLIC_SETTINGS?JSON.parse(fs.readFileSync(process.env.IMMO_PDF_PUBLIC_SETTINGS,'utf8')):null;
 fs.mkdirSync('tmp/pdfs',{recursive:true});
 for(const slug of ['budget','eigennutzung','vermietung','fix-flip','finanzierungsrechner']){
  await page.goto('http://127.0.0.1:8766/'+slug+'/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.NICPDF&&window.NICSettings&&window.jspdf);
  const standaloneFinance=slug==='finanzierungsrechner'&&await page.locator('#download').isVisible();
  if(slug==='finanzierungsrechner'&&!standaloneFinance)await page.locator('#nicFinanceModule [data-finance-id="loan"]').waitFor({state:'attached'});
  for(const size of [16,20,...(publicSettings?['live']:[])]){
   await page.evaluate(({size,publicSettings})=>{
    const s=JSON.parse(JSON.stringify(NICSettings.current));
    if(size==='live')Object.assign(s,publicSettings);else {s.layout.bodySize=size;s.layout.h2=size===16?18:24;s.layout.font=size===16?'system':'georgia';}
    NICSettings.save(s);NICSettings.apply(s);
    // Synthetic session, no authorization or analytics calls reach a server.
    if(window.NICAccess)window.NICAccess.authorize=async()=>true;
    if(!window.__captureInstalled){
     const create=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{if(blob?.type==='application/pdf')blob.arrayBuffer().then(buffer=>{const bytes=new Uint8Array(buffer);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.slice(i,i+32768));window.__reportPDF=btoa(binary);});return create(blob);};
     // Popup-blocked branch exposes a real named download link in the page.
     window.open=()=>null;window.__captureInstalled=true;
    }
    window.__reportPDF=null;
   },{size,publicSettings});
   const reject=page.getByRole('button',{name:'Ablehnen',exact:true});if(await reject.isVisible())await reject.click();
   if(slug==='budget'&&size!==16){
    const budget=await page.evaluate(()=>{
     for(const [id,value] of Object.entries({budgetIncomeEmployment:'4000',budgetFood:'800',budgetOther:'1000',budgetEquity:'50000',budgetInterest:'4',budgetRepayment:'2'})){
      const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));e.dispatchEvent(new Event('blur'));
     }
     render();const m=budgetModel();return {net:m.net,expenses:m.expenses,stress:budgetReportStress(m)};
    });
    assert.equal(budget.net,4000);assert.equal(budget.expenses,1800);
    assert(Math.abs(budget.stress[3].surplus-(budget.stress[0].surplus-580))<.01);
   }
   if(slug==='eigennutzung'&&size==='live')await page.evaluate(()=>{for(const [id,value] of Object.entries({purchase:'325000',area:'95',buildYear:'1998',plotArea:'420',energyClass:'D',energyDemand:'115',holding:'320',ownEquityInput:'85000',interest:'4,26',repayment:'1,50'})){const e=document.getElementById(id);if(e){e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}}});
   const button=page.locator(standaloneFinance?'#download':'#savePdf');
   const arrow=button.locator('svg.save-arrow');assert.equal(await arrow.count(),1,slug+' icon before download');
   await button.evaluate(el=>window.__downloadArrow=el.querySelector('svg.save-arrow'));
   await button.click({timeout:10000});
   await page.waitForFunction(()=>typeof window.__reportPDF==='string',null,{timeout:15000});
   await page.waitForFunction(()=>window.__downloadArrow?.isConnected&&!window.__downloadArrow.parentElement.disabled&&!window.__downloadArrow.parentElement.hasAttribute('aria-busy'));
   assert.equal(await arrow.count(),1,slug+' icon after download');
   const pdf=Buffer.from(await page.evaluate(()=>window.__reportPDF),'base64');
   assert(pdf.subarray(0,5).toString()==='%PDF-');
   const pages=(pdf.toString('latin1').match(/\/Type \/Page\b/g)||[]).length;assert(pages>=2);
   fs.writeFileSync(`tmp/pdfs/${slug}-${size}.pdf`,pdf);console.log('PASS report download UI',slug,size,pages,'pages');
   await page.evaluate(()=>document.querySelectorAll('a[download]').forEach(a=>a.remove()));
   if(size==='live'){
    await page.evaluate(()=>{window.__reportPDF=null;Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});});
    await page.locator(standaloneFinance?'#share':'#sharePdf').click({timeout:10000});
    await page.waitForFunction(()=>typeof window.__reportPDF==='string',null,{timeout:15000});
    const shared=Buffer.from(await page.evaluate(()=>window.__reportPDF),'base64');
    assert(shared.subarray(0,5).toString()==='%PDF-');
    assert.equal((shared.toString('latin1').match(/\/Type \/Page\b/g)||[]).length,pages);
    fs.writeFileSync(`tmp/pdfs/${slug}-share-live.pdf`,shared);console.log('PASS report share fallback UI',slug,pages,'pages');
    await page.evaluate(()=>document.querySelectorAll('a[download]').forEach(a=>a.remove()));
   }
  }
  await page.evaluate(()=>NICSettings.discard());
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
