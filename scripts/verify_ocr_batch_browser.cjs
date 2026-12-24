'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');

// Real file-input and settlement-draft flow with deterministic OCR transcripts.
async function verifyOcrBatch(browser,source){
 const header=(object,year,unit='01')=>['Einzelabrechnung '+year,'Objekt: '+object,'Einheit: '+unit];
 const first=header('Musterweg 1',2025).concat(['Verteilerschlüssel Ihr Betrag','Umlagefähige Kosten',
  'Hausmeister 100,00 € Direktzuordnung 100,00 €','Kosten umlagefähig 100,00 € 100,00 €']).join('\n');
 const second=header('Musterweg 1',2025).concat(['Verteilerschlüssel Ihr Betrag','Umlagefähige Kosten',
  'Gartenpflege 120,00 € Direktzuordnung 120,00 €','Kosten umlagefähig 120,00 € 120,00 €']).join('\n');
 const cases=[
  [[first,second.replace('Musterweg 1','Musterweg 2')],/Objekte/],
  [[first,second.replace('Einzelabrechnung 2025','Einzelabrechnung 2024')],/Abrechnungszeiträume/],
  [[first+'\nAbrechnungszeitraum: 01.01.2025 - 30.06.2025',second+'\nAbrechnungszeitraum: 01.07.2025 - 31.12.2025'],/Abrechnungszeiträume/],
  [[first,first],/mehrfach/],
  [[first,first+'\nBitte Unterlagen aufbewahren.'],/mehrfach/],
  [[first,second],null]
 ];
 for(const [texts,expected] of cases){
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  try{
   page.setDefaultTimeout(10000);
   const failures=[];page.on('pageerror',error=>failures.push(error.message));
   await page.addInitScript(()=>{window.nicWegImportEndpoint='/ocr-test';window.NICNotice=()=>{};});
   await page.route('http://localhost/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/ocr-test')return route.fulfill({json:[{text:texts[Number(route.request().postData())]}]});
    if(url.pathname==='/app.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:source});
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'});
   });
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
   await page.locator('#wegUploadInput').setInputFiles(texts.map((_,i)=>({name:'beleg-'+i+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(String(i))})));
   const status=page.locator('#uploadSelection');
   if(expected){
    await status.filter({hasText:'Belege getrennt einlesen.'}).waitFor();
    assert.match(await status.getAttribute('title'),expected);
   }else await status.filter({hasText:'2 Positionen'}).waitFor({state:'attached'});
   const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
   assert.equal(draft.ocrImportAudit.imported,expected?0:2);
   assert.equal(draft.rows.filter(row=>row[3]?.ocrValues).length,expected?0:2);
   assert.deepEqual(draft.objects,[]);
   assert.deepEqual(draft.units,[]);
   if(expected){
    assert.match(draft.ocrImportAudit.error,expected);
    assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'0');
   }
   assert.deepEqual(failures,[]);
  }finally{await page.close();}
 }
 // Use a generated, non-personal PDF through the actual PDF text-layer entry point.
 {
  const {PDFDocument,StandardFonts}=require('pdf-lib');
  const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);
  for(const text of require('./fixtures/reference-weg-pages.json')){
   const pdfPage=doc.addPage([1200,900]);
   text.split('\\n').forEach((line,i)=>pdfPage.drawText(line,{x:20,y:870-i*20,size:11,font}));
  }
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  try{
   page.setDefaultTimeout(20000);
   const failures=[];page.on('pageerror',error=>failures.push(error.message));
   await page.addInitScript(()=>{window.NICNotice=()=>{};});
   await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/**',route=>route.fulfill({
    path:require.resolve('pdfjs-dist/build/'+new URL(route.request().url()).pathname.split('/').at(-1)),
    contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}
   }));
   await page.route('http://localhost/**',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/app.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:source});
    return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script>'});
   });
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
   await page.locator('#wegUploadInput').setInputFiles({name:'reference-weg-test.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())});
   await page.locator('#uploadSelection').filter({hasText:'6 Positionen'}).waitFor({state:'attached'});
   const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
   const audit=draft.ocrImportAudit;
   assert.equal(audit.imported,6);
   assert.equal(audit.costRows.find(r=>r.block==='ruecklage').share,'132,00');
   assert.equal(audit.verification.reserveWithdrawals[0].net,'100,00');
   assert.equal(audit.verification.reserveWithdrawals[0].share,null);
   assert.ok(audit.verification.sections.every(s=>s.difference.every(x=>x===0)));
   assert.equal(audit.costRows.some(r=>r.name.includes('Rücklagenentnahme')),false);
   assert.equal(draft.rows.filter(r=>r[3]?.ocrValues).length,6);
   assert.deepEqual(draft.objects,[]);assert.deepEqual(draft.units,[]);
   await page.reload();
   await page.locator('#wegUploadInput').waitFor({state:'attached'});
   const restored=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
   assert.equal(restored.ocrImportAudit.verification.reserveWithdrawals[0].net,'100,00');
   assert.deepEqual(failures,[]);
  }finally{await page.close();}
 }
 console.log('PASS: numbered reference PDF, three cost groups, separate informational withdrawal and draft reload.');

 console.log('PASS: OCR source conflicts and repeated documents reject before any cost/master record; matching pages import together.');
}
module.exports=verifyOcrBatch;
if(require.main===module){
 (async()=>{
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
  try{await verifyOcrBatch(browser,require('./read-settlement-source.cjs')());}
  finally{await browser.close();}
 })().catch(error=>{console.error(error);process.exitCode=1;});
}
