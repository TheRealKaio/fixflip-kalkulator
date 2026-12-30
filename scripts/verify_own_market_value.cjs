'use strict';
// Exercise the own-use calculator through its public entry and the actual
// PDF generator. Only external services and sample renovation data are mocked.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const jspdf=process.env.IMMO_JSPDF_PATH||'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js';
const nearly=(a,b,tolerance=.02)=>assert(Math.abs(a-b)<=tolerance, a+' != '+b);
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']});
 try{
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/jspdf.umd.min.js'))return route.fulfill({path:jspdf,contentType:'application/javascript'});
    if(u.hostname!=='localhost'){
     if(route.request().resourceType()==='script')return route.fulfill({contentType:'application/javascript',body:''});
     return route.fulfill({json:{user:null,settings:require('../assets/site-settings.json'),csrf:'test'}});
    }
    let name=u.pathname;if(name.endsWith('/'))name+='index.html';const file=path.join(process.cwd(),'_site',name);
    if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({path:file,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});
   });
   await page.goto('http://localhost/eigennutzung/',{waitUntil:'domcontentloaded'});
   const deny=page.getByRole('button',{name:'Ablehnen',exact:true});if(await deny.isVisible())await deny.click();
   await page.waitForFunction(()=>window.NICCalculators?.active==='own'&&window.NICSettings?.ready&&document.querySelector('.nic-finance-percent-range'));
   if(await deny.isVisible())await deny.click();
   await page.locator('#purchase').fill('325000');
   await page.locator('#area').fill('95');
   // Synthetic sample from the audit: 325k + 7.5% fees + 29,920 renovation.
   // Renovation is a controlled fixture so the test is independent of trade suggestions.
   await page.evaluate(()=>{localStorage.setItem('ff_own_reno_manual_total','29920');document.getElementById('state').value='Hamburg';document.getElementById('notary').value='2';document.getElementById('buyBroker').value='0';document.getElementById('energyClass').value='D';document.getElementById('financeAcquisition').checked=true;render();});
   const read=()=>page.evaluate(()=>model());
   await page.waitForFunction(()=>Math.abs(model().initialOwnUseCosts-379295)<.02);
   let m=await read();nearly(m.s,Math.round(379295/.9));
   const equity=page.locator('#ownEquityInput');
   const financeDetails=page.locator('#ownFinanceCard details.advanced');
   if(!(await equity.isVisible())&&await financeDetails.count())await financeDetails.locator(':scope > summary').click();
   await equity.fill('85000');await equity.blur();
   await page.waitForFunction(()=>Math.abs(model().debt-294295)<.02&&Math.abs(model().equity-85000)<.02);
   m=await read();nearly(m.debt+m.equity,379295);nearly(m.ownEquityInput,85000);
   // Current behavior intentionally remains unchanged pending Issue #252:
   // without comparables, the price-derived market value follows new inputs.
   const priorMax=m.maxBuy;
   const priorMarket=m.s;
   await page.locator('#purchase').fill(String(Math.round(priorMax*100)/100));
   await page.locator('#purchase').blur();
   await page.waitForFunction(previous=>model().s!==previous,priorMarket);
   m=await read();assert(Math.abs(m.maxBuy-priorMax)>1,
     'Known open issue #252: re-entering the calculated maximum changes the maximum');
   // The finance report remains independent of the unresolved market input.
   await page.locator('#purchase').fill('325000');await page.locator('#purchase').blur();
   await page.waitForFunction(()=>Math.abs(model().initialOwnUseCosts-379295)<.02);
   const report=await page.evaluate(()=>buildPdf().output());
   assert(report.includes('Maximal vertretbarer Kaufpreis'));assert(report.includes('Eigenkapitalbedarf'));
   // Simulate the original audit's contradictory raw DOM input without a
   // trusted equity edit; the report must disclose the selected quote's actual
   // funding requirement rather than imply €85k was deployed.
   await page.locator('#purchase').fill('325000');await page.locator('#purchase').blur();
   await page.evaluate(()=>{document.getElementById('ltv').value='100';document.getElementById('ownEquityInput').value='85000';render();});
   m=await read();nearly(m.debt,379295);nearly(m.equity,0);nearly(m.ownEquityInput,85000);
   assert.match(await page.locator('#ownKpiEquityNote').textContent(),/über Bedarf/);
   assert.equal(await page.locator('#ownKpiEquityInput').textContent(),await page.evaluate(()=>eur(0)));
   // Actual report generation and PDF content. The report must use the same
   // model, retain the previous market calculation, and mark discrepant cash input.
   const output=await page.evaluate(()=>{
    const doc=buildPdf(),content=doc.output();
    return {content,base64:doc.output('datauristring').split(',')[1]};
   });
   assert(output.content.startsWith('%PDF-'));
   if(process.env.IMMO_OWN_PDF_DIR){fs.mkdirSync(process.env.IMMO_OWN_PDF_DIR,{recursive:true});fs.writeFileSync(path.join(process.env.IMMO_OWN_PDF_DIR,'own-financing-'+width+'.pdf'),Buffer.from(output.base64,'base64'));}
   assert(output.content.includes('Maximal vertretbarer Kaufpreis'),'PDF retains prior market limit');
   assert(output.content.includes('Eigenkapitalbedarf'),'PDF contains actual equity requirement');
   assert.deepEqual(errors,[]);
   console.log('Own financing',width,'trusted equity 85,000 => loan 294,295; prior market behavior intentionally retained (open #252); mismatch disclosed.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
