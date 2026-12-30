'use strict';
// Exercise the *visible* action row on the final same-document calculator
// navigation, using the real PDF renderer and synthetic offline settings.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='http://localhost';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const options={headless:true};
 if(process.env.IMMO_CHROMIUM){options.executablePath=process.env.IMMO_CHROMIUM;options.args=['--no-sandbox','--disable-dev-shm-usage'];}
 const jspdf=process.env.IMMO_PDF_JSPDF||'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js';
 for(const width of [1440,390]){
  const browser=await chromium.launch(options);
  try{
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=700,serviceWorkers:'block'}),errors=[];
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
   await page.goto(origin+'/budget/',{waitUntil:'domcontentloaded'});
   const deny=page.getByRole('button',{name:'Ablehnen',exact:true});await deny.waitFor({state:'visible',timeout:15000});await deny.click();
   await page.waitForFunction(()=>window.NICPDF&&window.NICSettings?.ready&&window.jspdf&&window.NICCalculators?.active==='budget');
   const original=await page.evaluate(()=>{
    if(window.NICAccess)window.NICAccess.authorize=async()=>true;
    const capture=async blob=>{const bytes=new Uint8Array(await blob.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.slice(i,i+32768));window.__reportPDF=btoa(binary);};
    const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{if(blob?.type==='application/pdf')capture(blob);return create(blob);};
    window.open=()=>null;
    Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true});
    Object.defineProperty(navigator,'share',{value:async data=>{await capture(data.files[0]);},configurable:true});
    window.__downloadArrow=document.querySelector('#savePdf svg.save-arrow');
    return performance.timeOrigin;
   });
   const click=key=>page.locator('#'+key).click({timeout:10000});
   const button=page.locator('#savePdf');
   const checkArrow=async()=>{
    await page.waitForFunction(()=>window.__downloadArrow?.isConnected&&document.querySelector('#savePdf svg.save-arrow')===window.__downloadArrow&&!document.getElementById('savePdf').disabled&&!document.getElementById('savePdf').hasAttribute('aria-busy'));
    assert.equal(await button.locator('svg.save-arrow').count(),1);
    assert(await button.isVisible()&&await button.isEnabled());
   };
   const pdf=async key=>{
    await page.evaluate(()=>window.__reportPDF=null);
    await click(key);
    await page.waitForFunction(()=>typeof window.__reportPDF==='string',null,{timeout:15000});
    const bytes=Buffer.from(await page.evaluate(()=>window.__reportPDF),'base64');
    assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
    assert((bytes.toString('latin1').match(/\/Type \/Page\b/g)||[]).length>=2);
    await page.evaluate(()=>document.querySelectorAll('a[download]').forEach(a=>a.remove()));
    await checkArrow();
   };
   for(const key of ['budget','own','rent','flip','finance','budget']){
    if(await page.evaluate(()=>NICCalculators.active)!==key){
     await click('nicMobileCalculatorTrigger');
     await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
     await page.waitForFunction(k=>window.NICCalculators.active===k,key);
     assert.equal(await page.evaluate(()=>performance.timeOrigin),original,'Calculator navigation must retain the shared document');
    }
    await checkArrow();await pdf('savePdf');await pdf('sharePdf');
    // Simulate the OS share bridge while retaining the actual File and PDF.
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{value:()=>true,configurable:true}));
    await pdf('sharePdf');
    await page.evaluate(()=>Object.defineProperty(navigator,'canShare',{value:()=>false,configurable:true}));
    console.log('PASS '+width+' '+key+' download, share fallback, native share API, SVG retained');
   }
   assert.deepEqual(errors,[]);
   await page.close();
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
