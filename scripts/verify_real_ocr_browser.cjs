// Real browser OCR, no mocked model, no private document.
const {chromium,devices}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
// Image-only PDF fixture with two pages and no personal data or text layer.
function scanPdf(images){
 const objects=[null,null,null];
 const pageIds=[];
 for(const jpeg of images){
  const pageId=objects.length,imageId=pageId+1,contentId=pageId+2;
  pageIds.push(pageId);
  objects.push(Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 720 400] /Resources << /XObject << /Scan '+imageId+' 0 R >> >> /Contents '+contentId+' 0 R >>'));
  objects.push(Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 1800 /Height 1000 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,Buffer.from('\nendstream')]));
  const content='q 720 0 0 400 0 0 cm /Scan Do Q';
  objects.push(Buffer.from('<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream'));
 }
 objects[1]=Buffer.from('<< /Type /Catalog /Pages 2 0 R >>');
 objects[2]=Buffer.from('<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>');
 const parts=[Buffer.from('%PDF-1.4\n')],offsets=[0];let offset=parts[0].length;
 for(let i=1;i<objects.length;i++){offsets.push(offset);const part=Buffer.concat([Buffer.from(i+' 0 obj\n'),objects[i],Buffer.from('\nendobj\n')]);parts.push(part);offset+=part.length;}
 parts.push(Buffer.from('xref\n0 '+objects.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'));
 return Buffer.concat(parts);
}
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
  const source=require('./read-settlement-source.cjs')().replace('    // The official SDK normalizes DOM images','    window.__ocrRegression={reconcileOcrReadings,assessOcrText,paddleAccountLines,extractRows,structuredWegTable,ocrCatalogMatch,ocrKeyRole,decodeOcrImage,convertHeicForOcr,isHeicImport};\n    // The official SDK normalizes DOM images');
  await page.route('http://localhost/**',route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname.startsWith('/ocr-runtime/')){
    const local=require('node:path').resolve('_site',pathname.slice(1));
    return route.fulfill({path:local,contentType:pathname.endsWith('.wasm')?'application/wasm':pathname.endsWith('.js')||pathname.endsWith('.mjs')?'text/javascript':'application/octet-stream'});
   }
   return route.fulfill(pathname.endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><main id="nicContentView"><a class="nic-copy-tile" href="/nebenkostenabrechnung/?modus=upload"><strong class="nic-copy-tile__title">WEG-Abrechnung hochladen</strong></a></main><script src="/app.js"></script>'});
  });
  await page.goto('http://localhost/nebenkostenabrechnung/');
  // Exercise shifted amounts and subtotal contamination without storing private source data.
  if(device==='desktop'){
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
   await page.waitForFunction(()=>!!window.__ocrRegression,null,{timeout:15000});
   // Real HEVC/HEIF fixture encoded from a synthetic 128x96 black square on white.
   const heic=await page.evaluate(async encoded=>{
    const api=window.__ocrRegression;
    const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
    const file=new File([bytes],'synthetic.HEIC',{type:''});
    const heif=new File([bytes],'synthetic.heif',{type:'application/octet-stream'});
    const jpeg=new File([bytes],'ordinary.jpg',{type:'image/jpeg'});
    const decoded=await api.convertHeicForOcr(file); // explicitly exercise the local worker on all browsers
    const canvas=await api.decodeOcrImage(heif); // actual import image path
    const ctx=canvas.getContext('2d');
    const pixel=(x,y)=>[...ctx.getImageData(x,y,1,1).data];
    const result={type:decoded.type,w:canvas.width,h:canvas.height,dark:pixel(32,32),light:pixel(100,48),
     formats:[api.isHeicImport(file),api.isHeicImport(heif),api.isHeicImport(jpeg)]};
    canvas.width=canvas.height=0;
    let invalidRejected=false;
    try{await api.convertHeicForOcr(new File(['invalid'],'bad.heic'));}catch{invalidRejected=true;}
    return {...result,invalidRejected};
   },'AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAVZtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAABegABAAAAAAAAAekAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA1mlwcnAAAAC3aXBjbwAAAHhodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQArQgEBA3AAAAMAkAAAAwAAAwAeoBAgYWW6kkprm4CGgwIAAAMAMgAAAwACEGIAAQAHRAHBcrAiQAAAABNjb2xybmNseAABAA0ABoAAAAAUaXNwZQAAAAAAAACAAAAAYAAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEgQIDBAAAAfFtZGF0AAAB5SgBrwa4ZDXnlf39GnQE/2++eouYhT5f313PQxd9RG5ZS5wJNCkJStgrMePv/YXub0NtGogGL0FkXpunMYeK/6iQXxbCF7jaP+nHfc7cY4/FY73+53MmDhZeiGAyXnULYlSkpYL/mXeSf/uMKc402QztxmBepqULOqCb/lvNwZtp050wzAO3VxPZdy1t/vGDrnKau5JoOb7xa2f8qAOs+3/Qgfxlr2j4qh0wtRrlTzCJRj/OxyT0aKj68LvsH7pkVk/9C7QxnL+/+cGCfxySqUBJeNNp/slfHALcu5mmwSt0MCkS9+vDxDv2Hk4Q8ZUZPvP8lYILzsecxla+SbZu+5MLe+/xbjB9ydm/oh7h5P9L7O7Y2PZjhLItKgOGX0/63630R5x4jA4g3PSNsrn7E/YT1XltxXF/jrYzfQCNSBonNshllJrGhNbKopcSOT8LhDd/xkPtcxd1V7zG3czrdO0qPjOEgxHgM5vOA5ELN72U00LftvDVxaY1HHAUGjcfoLlGznQrvKPsnPOfeu+gX5H/461FJXVsG/25kinL3SAM/5+Z4AA5nXHgfgmeQeBFdDfXt3b+nQzskPQ46mH4lRnRACwAKaL8h32SQMJzeb3WeLN1oQnbCdu4d7gDGsmbvVMpHGRS');
   assert.equal(heic.type,'image/png');
   assert.deepEqual([heic.w,heic.h],[128,96]);
   assert.ok(heic.dark[0]<50&&heic.light[0]>200,'HEIC fixture decodes to actual dark and light pixels');
   assert.deepEqual(heic.formats,[true,true,false]);
   assert.equal(heic.invalidRejected,true,'Corrupt HEIC fails cleanly');
   console.log('REAL LOCAL HEIC DECODER PASSED');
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
   assert.equal(result.quality.sections.find(section=>section.block==='all').difference[1],null,'A blank source share stays unconfirmed');
   assert.ok(result.quality.issues.some(issue=>issue.includes('Belegsumme all share nicht vollständig bestätigt')));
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
  const workerNames=[];
  page.on('worker',worker=>workerNames.push(worker.url()));
  await page.evaluate(()=>{
   window.__ocrHeartbeat={last:performance.now(),max:0};
   window.__importVisualStates={};
   // Keep the real preparation phase open long enough to inspect it before OCR.
   window.NICInitialLayout={ready:new Promise(resolve=>{window.__releaseImportLayout=resolve;})};
   const inspect=()=>{
    const root=document.querySelector('[data-settlement]')?.shadowRoot,status=root?.getElementById('uploadSelection'),icon=root?.querySelector('.billing-import-indicator');
    if(status&&icon&&status.dataset.processing==='true'){
     const key=status.textContent.includes('zum Einlesen vorbereitet')?'preparing':'reading';
     window.__importVisualStates[key]={visible:getComputedStyle(icon).display==='block',file:status.dataset.file||''};
    }
   };
   new MutationObserver(inspect).observe(document.body,{childList:true,subtree:true});
   setInterval(()=>{const now=performance.now(),h=window.__ocrHeartbeat;h.max=Math.max(h.max,now-h.last);h.last=now;inspect();},100);
  });
  const chooserPromise=page.waitForEvent('filechooser',{timeout:15000});
  await page.locator('[data-nic-settlement-action="upload"]').click();
  const chooser=await chooserPromise;
  const first=Buffer.from(img,'base64');
  if(device==='desktop'){
   const second=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1800;c.height=1000;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='44px Arial';g.fillText('Hinweise zur Abrechnung',70,100);g.fillText('Bitte bewahren Sie dieses Dokument auf.',70,220);return c.toDataURL('image/jpeg',0.95).split(',')[1];}),'base64');
   await chooser.setFiles({name:'synthetischer-scan.pdf',mimeType:'application/pdf',buffer:scanPdf([first,second])});
  }else await chooser.setFiles({name:'synthetischer-ocr-beleg.jpg',mimeType:'image/jpeg',buffer:first});
  try{
   await page.waitForFunction(()=>!!window.__importVisualStates.preparing,null,{timeout:10000});
   const preparation=await page.evaluate(()=>{window.__releaseImportLayout();return {...window.__importVisualStates.preparing,viewport:innerWidth};});
   assert.equal(preparation.viewport,device==='desktop'?1440:390,'Fixture must use the actual responsive viewport');
   assert.equal(preparation.visible,device==='desktop','Original indicator is shown from file preparation on desktop');
   assert.match(preparation.file,/^synthetischer-/);
   await page.waitForFunction(()=>{const root=document.querySelector('[data-settlement]')?.shadowRoot;return !!root&&root.getElementById('wegUploadButton')?.disabled===false&&!!root.getElementById('ocrIntakeLog')?.textContent?.includes('Positionen übernommen');},null,{timeout:600000});
   const visuals=await page.evaluate(()=>({reading:window.__importVisualStates.reading,finished:getComputedStyle(document.querySelector('[data-settlement]').shadowRoot.querySelector('.billing-import-indicator')).display}));
   assert.equal(visuals.reading?.visible,device==='desktop','Indicator remains visible during real OCR on desktop');
   assert.equal(visuals.finished,'none','Indicator stops after import');
  }catch(error){console.error('Import visual/recognition error '+device,error);throw error;}
  finally{
   const report=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')||'{}').ocrImportAudit||null);
   console.log('REAL OCR REPORT '+device,JSON.stringify(report));
   assert.ok(report,'Landing file chooser must dispatch and persist a report');
   assert.equal(report.recognitionLog?.[0]?.device,device);
   assert.equal(report.recognitionLog?.[0]?.order?.[0],preferred);
   assert.equal(report.recognitionLog?.[0]?.variants?.[preferred],'Text erkannt','Preferred PaddleOCR model must recognize actual pixels');
   const publicStatus=await page.evaluate(()=>{const root=document.querySelector('[data-settlement]').shadowRoot;return {text:root.getElementById('uploadSelection').textContent,logsHidden:root.querySelector('details.import-log-section').open===false,detailHidden:root.getElementById('ocrIntakeLog').hidden};});
   assert(!/PaddleOCR|Tesseract|ONNX|Qwen|KI-Texterkennung|Bilderkennung:/i.test(publicStatus.text),'Public status must not reveal recognition technology');
   assert(publicStatus.logsHidden&&publicStatus.detailHidden,'Technical import log must not open automatically');
   const reading=report.recognitionLog[0];
   assert.ok(report.durationMs>0,'Import log must record time to preview');
   if(device==='smartphone'&&reading.quality[preferred].valid&&reading.quality[preferred].checked>0&&!reading.quality[preferred].issues.length){
    assert.equal(reading.tesseract,'bei bestätigten Belegsummen übersprungen');
    assert.equal(Object.keys(reading.variants).length,1,'A confirmed first reading must skip the second PaddleOCR model');
   }else{
    assert.equal(reading.tesseract,'Text erkannt','Independent second reading is required for uncertain or multipage inputs');
   }
   assert.ok(workerNames.some(url=>/\/ocr-runtime\/.*worker-entry/i.test(url)),'Dedicated worker must be launched');
   const heartbeat=await page.evaluate(()=>window.__ocrHeartbeat.max);
   assert.ok(heartbeat<10000,'Browser event loop stalled for '+heartbeat+' ms');
   if(device==='desktop')assert.equal(report.recognitionLog.length,2,'Both scanned PDF pages must be processed');
   assert.equal(report.imported,3,'Three photographed rows must be imported');
   assert.equal(report.total,600);assert.equal(report.share,600);
  }
  }catch(e){failures.push(device+': '+e.message);console.error(device,e);}finally{await page.close();}
  }
  assert.deepEqual(failures,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
