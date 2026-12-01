// Real browser OCR, no mocked model, no private document.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  const profiles=[['smartphone','tiny',devices['iPhone 13']],['desktop','small',{viewport:{width:1440,height:900}}]];
  const failures=[];
  for(const [device,preferred,options] of profiles){
  const page=await browser.newPage(options);
  try{
  page.on('pageerror',e=>console.log('Page error:',e.message));
  page.on('requestfailed',r=>console.log('Network failure:',new URL(r.url()).hostname,r.failure()?.errorText));
  const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script>'}));
  await page.goto('http://localhost/nebenkostenabrechnung/');
  const img=await page.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1800;c.height=1000;
   const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='44px Arial';
   const lines=['Einzelabrechnung 2025','Verteilerschlüssel                         Ihr Betrag','Umlagefähige Kosten','Hausmeister 100,00 € Direktzuordnung 100,00 €','Gartenpflege 200,00 € Direktzuordnung 200,00 €','Müllgebühren 300,00 € Direktzuordnung 300,00 €','Kosten umlagefähig 600,00 € 600,00 €'];
   lines.forEach((s,i)=>g.fillText(s,70,100+i*110));return c.toDataURL('image/jpeg',0.95).split(',')[1];
  });
  const chooserPromise=page.waitForEvent('filechooser',{timeout:15000});
  await page.locator('[data-nic-settlement-action="upload"]').click();
  const chooser=await chooserPromise;
  await chooser.setFiles({name:'synthetischer-ocr-beleg.jpg',mimeType:'image/jpeg',buffer:Buffer.from(img,'base64')});
  try{
   await page.waitForFunction(()=>{const root=document.querySelector('[data-settlement]')?.shadowRoot;return !!root&&root.getElementById('wegUploadButton')?.disabled===false&&!!root.getElementById('ocrIntakeLog')?.textContent?.includes('Positionen übernommen');},null,{timeout:600000});
  }finally{
   const report=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')||'{}').ocrImportAudit||null);
   console.log('REAL OCR REPORT '+device,JSON.stringify(report));
   assert.ok(report,'Landing file chooser must dispatch and persist a report');
   assert.equal(report.recognitionLog?.[0]?.device,device);
   assert.equal(report.recognitionLog?.[0]?.order?.[0],preferred);
   assert.equal(report.recognitionLog?.[0]?.variants?.[preferred],'Text erkannt','Preferred PaddleOCR model must recognize actual pixels');
   assert.equal(report.recognitionLog?.[0]?.tesseract,'Text erkannt','Independent second reading must run');
   assert.equal(report.imported,3,'Three photographed rows must be imported');
   assert.equal(report.total,600);assert.equal(report.share,600);
  }
  }catch(e){failures.push(device+': '+e.message);console.error(device,e);}finally{await page.close();}
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
