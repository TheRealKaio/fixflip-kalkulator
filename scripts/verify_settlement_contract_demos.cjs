'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

const scenarios = [
 {mode:'mieterabrechnung', width:1440, height:1000, tenants:[
  {name:'Max Mustermann und Lisa Mustermann', payment:'2160,00', balance:'240,00', label:'Nachzahlung'}
 ]},
 {mode:'mieterabrechnung-wg', width:390, height:844, tenants:[
  {name:'Anna Müller', payment:'720,00', balance:'80,00', label:'Nachzahlung'},
  {name:'Peter Schmidt', payment:'840,00', balance:'40,00', label:'Guthaben'},
  {name:'Julia Weber', payment:'800,00', balance:'0,00', label:''}
 ]}
];

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  for(const {mode,width,height,tenants} of scenarios){
   const page=await browser.newPage({viewport:{width,height}});
   const errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('https://cdn.jsdelivr.net/**',route=>
    new URL(route.request().url()).pathname.endsWith('/pdf-lib.min.js')
     ?route.fulfill({path:process.env.IMMO_PDF_LIB,contentType:'application/javascript'})
     :route.abort());
   await page.route('http://localhost/**',route=>{
    if(route.request().url().endsWith('/app.js'))return route.fulfill({path:'assets/nebenkostenabrechnung.js',contentType:'text/javascript'});
    return route.fulfill({contentType:'text/html',body:
     '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="nic-financing-demo" content="enabled"><main id="nicContentView"></main><script src="/app.js"></script></html>'});
   });
   await page.goto('http://localhost/nebenkostenabrechnung/?demo='+mode);
   await page.locator('#billingTenancySummary').waitFor({state:'attached'});
   for(const tenant of tenants)assert.ok((await page.locator('#billingTenancySummary').textContent()).includes(tenant.name));
   await page.locator('.wizard-step[data-step="3"]').evaluate(button=>button.click());
   const table=page.locator('.distribution-summary');
   await table.waitFor({state:'visible'});
   for(const {name,payment,balance,label} of tenants){
    const row=table.locator('tr').filter({hasText:name}).first();
    assert.equal(await row.locator('.distribution-payment-editor input').inputValue(),payment);
    assert.ok((await row.innerText()).includes(balance));
    if(label)assert.ok((await row.innerText()).includes(label));
   }
   await page.locator('#showPreview').click();
   await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
   const archive=page.locator('.settlement-archive-row:visible');
   assert.equal(await archive.count(),tenants.length+1,await page.locator('.billing-generation-status').textContent());
   for(const {name,balance} of tenants){
    const row=archive.filter({hasText:name});
    assert.equal(await row.count(),1);
    const saved=page.waitForEvent('download');
    await row.getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click();
    const file=await saved;
    const pdfPath=await file.path();
    assert.equal(fs.readFileSync(pdfPath).subarray(0,5).toString(),'%PDF-');
    assert.ok(file.suggestedFilename().includes(name));
    const text=spawnSync('pdftotext',[pdfPath,'-'],{encoding:'utf8'});
    if(text.error?.code!=='ENOENT'){
     assert.equal(text.status,0,text.stderr);
     const normalized=text.stdout.replace(/\s+/g,' ');
     assert.ok(normalized.includes(name),normalized);
     assert.ok(normalized.includes(balance),normalized);
     for(const other of tenants.filter(tenant=>tenant.name!==name))assert.ok(!normalized.includes(other.name));
    }
   }
   const storage=()=>page.evaluate(async()=>({draft:localStorage.getItem('nic-settlement-draft-v1'), databases:await indexedDB.databases()}));
   assert.deepEqual(await storage(),{draft:null,databases:[]});
   await page.reload();
   assert.equal(await page.locator('.settlement-archive-row:visible').count(),0);
   assert.deepEqual(errors,[]);
   console.log(mode+' · Vertragspartner, Vorauszahlungen, Salden, archivierte PDFs und Zurücksetzen geprüft.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
