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
  const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8').replace('    const paddleEnginePromises=new Map();','    window.__ocrRegression={reconcileOcrReadings,assessOcrText,paddleAccountLines,extractRows,structuredWegTable,ocrCatalogMatch,ocrKeyRole}; const paddleEnginePromises=new Map();');
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script>'}));
  await page.goto('http://localhost/nebenkostenabrechnung/');
  // Exercise shifted amounts and subtotal contamination without storing private source data.
  if(device==='desktop'){
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
   await page.waitForFunction(()=>!!window.__ocrRegression,null,{timeout:15000});
   const result=await page.evaluate(()=>{
    const api=window.__ocrRegression;
    const a=['Einzelabrechnung','Umlagefähige Kosten',
    '11111 0 Hausmeister m² Wohnfläche ges. 100,00 € : 200 m² x 100 = 50,00 € 100,00 €',
    '11112 0 Gartenpflege m² Wohnfläche ges. 200,00 € : 200 m² x 100 = 150,00 €',
    '11113 0 Winterdienst m² Wohnfläche ges. 300,00 € : 600,00 € 200 m² x 100 = 300,00 €',
    'Kosten umlagefähig','Nicht umlagefähige Kosten',
    '11114 0 Verwaltervergütung Wohneinheiten 405,00 € 400,00 € : 4 St. x 2 = 0,00 €',
    '11115 0 Mahngebühren Mahngebühren 5,00 € : € x 100 = 200,00 €',
    'Kosten nicht umlagefähig','Zuführung zur Erhaltungsrücklage',
    '11116 0 Rücklagezuführung m² Wohnfläche ges. 600,00 € : 600,00 € 200 m² x 100 = 300,00 € 300,00 €',
    'Beiträge zur Rücklage','Abrechnungssumme'].join('\n');
    const b=['Einzelabrechnung','N umlagefähige Kosten',
    'O0 Hausmeister m? Wohnfläche ges. 100,00 € : 200 m? x 50,00 €',
    'O0 Gartenpflege m? Wohnfläche ges. 200,00 € : 200 m? x 100,00 €',
    'O0 Winterdienst m? Wohnfläche ges. 300,00 € : 200 m? x 150,00 €',
    'Kosten umlagefähig 600,00 € 300,00 €','Nicht umlagefähige Kosten',
    '11114 0 Verwaltervergütung Wohneinheiten 400,00 € : 4 St. x 200,00 €',
    '11115 0 Mahngebühren Mahngebühren 500162 € x ©',
    'Kosten nicht umlagefähig 405,00 € 200,00 €','Zuführung zur Erhaltungsrücklage',
    '11116 0 Rücklagezuführung m? Wohnfläche ges. 600,00 € : 200 m? x 300,00 €',
    'Beiträge zur Rücklage 600,00 € 300,00 €','Abrechnungssumme 1.605,00 € 800,00 €'].join('\n');
    const text=api.reconcileOcrReadings(a,b);
    const rejected=api.reconcileOcrReadings(a,b.replace('800,00 €','801,00 €'));
    const items=[],add=(text,x,y,w)=>{const slope=-0.04;items.push({text,score:0.99,poly:[[x,y+slope*x],[x+w,y+slope*(x+w)],[x+w,y+10+slope*(x+w)],[x,y+10+slope*x]]});};
    add('Umlagefähige Kosten',20,10,160);
    for(let i=0;i<6;i++){let y=40+i*20;add(String(11111+i),10,y,45);add('Testposition '+i,85,y,125);add((i+1)+',00 €',320,y,70);add((i+11)+',00 €',800,y,70);}
    add('Kosten umlagefähig',85,180,160);add('21,00 €',320,180,70);add('81,00 €',800,180,70);
    const scopedRejected=[];
    const scopedRows=api.extractRows([
     'Einzelabrechnung','Umlagefähige Kosten',
     'Grundstückshaftpflichtvers, 100,00 € Wohnfläche 400,0000 40,0000 10,00 €',
     'SS Stromkosten (TG) 120,00 € MEA Tiefgarage 60,0000 6,0000 12,00 €',
     'Der auf Ihre Einheit entfallende Wohngeldanteil beträgt 22,00 €',
     'Zuführung zur Erhaltungsrücklage',
     'Ss Zuführung Rücklage Haus 5-11 300,00 € Wohnfläche Hs. 5-11 100,0000 10,0000 30,00 €'
    ].join('\n'),scopedRejected);
    const reversedRows=api.extractRows([
     'Einzelabrechnung','Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag',
     'Zuführung zur Erhaltungsrücklage',
     '-300,00 € Wohnfläche Hs. 5-11 100,0000 10,0000 -30,00 € D',
     'Entnahme Rücklage Haus 5-11'
    ].join('\n'));
    return {text,quality:api.assessOcrText(text),rows:api.extractRows(text),rejected,spatial:api.paddleAccountLines(items),scopedRows,scopedRejected,reversedRows};
   });
   assert.ok(result.text,'Independent readings should reconcile shifted and contaminated monetary cells');
   assert.equal(result.quality.checked,4);assert.equal(result.rows.length,6);
   assert.deepEqual(result.rows.map(r=>r.total),['100,00','200,00','300,00','400,00','5,00','600,00']);
   assert.deepEqual(result.rows.map(r=>r.share),['50,00','100,00','150,00','200,00','','300,00']);
   assert.equal(result.rejected,'','Reject reconstruction when a grand total disagrees');
   for(let i=0;i<6;i++)assert.ok(result.spatial.split('\n').some(line=>line.includes('Testposition '+i+' '+(i+1)+',00 € '+(i+11)+',00 €')),'Tilted cells must stay in their row');
   assert.ok(result.spatial.includes('Kosten umlagefähig 21,00 € 81,00 €'));
   assert.deepEqual(result.scopedRejected,[]);
   assert.equal(result.scopedRows.length,3);
   assert.equal(result.reversedRows.length,1);
   assert.equal(result.reversedRows[0].share,'-30,00');
   assert.deepEqual(result.scopedRows.slice(1).map(row=>[row.sourceKey,row.scoped,row.base,row.part]),
    [['MEA Tiefgarage',true,'60,0000','6,0000'],['Wohnfläche Hs. 5-11',true,'100,0000','10,0000']]);
   console.log('OCR GEOMETRY AND CROSS-READING REGRESSION PASSED');
   await page.goto('http://localhost/nebenkostenabrechnung/');
  }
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
   const publicStatus=await page.evaluate(()=>{const root=document.querySelector('[data-settlement]').shadowRoot;return {text:root.getElementById('uploadSelection').textContent,logsHidden:root.getElementById('settlementImportLogs').hidden,detailHidden:root.getElementById('ocrIntakeLog').hidden};});
   assert(!/PaddleOCR|Tesseract|ONNX|Qwen|KI-Texterkennung|Bilderkennung:/i.test(publicStatus.text),'Public status must not reveal recognition technology');
   assert(publicStatus.logsHidden&&publicStatus.detailHidden,'Technical import log must not open automatically');
   assert.equal(report.recognitionLog?.[0]?.tesseract,'Text erkannt','Independent second reading must run');
   assert.equal(report.imported,3,'Three photographed rows must be imported');
   assert.equal(report.total,600);assert.equal(report.share,600);
  }
  }catch(e){failures.push(device+': '+e.message);console.error(device,e);}finally{await page.close();}
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
