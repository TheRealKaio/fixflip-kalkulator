'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,devices}=require('playwright');
const source=fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const profitability=fs.readFileSync('assets/immo-profitability.js','utf8');
const {build}=require('../assets/immo-profitability.js');
const {verifyImportSamples}=require('./verify_import_samples.cjs');
const template='assets/import-samples/Neustart-ImmoCheck_Importvorlage-WEG-Einzelabrechnung.xlsx';
const xlsxMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const draftKey='nic-settlement-draft-v1';
const archiveKey='nic-settlement-archive-v1';
const templateUrl='/import-samples/Neustart-ImmoCheck_Importvorlage-WEG-Einzelabrechnung.xlsx';
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/workspace.js"></script></html>';
const {xEsc,xCol,xZip}=require('../assets/settlement-workbook.js');
const fields=['Objektkennung','Einheitenkennung','Abrechnungsbeginn','Abrechnungsende','Verwendung'];
const labels=['Kostengruppe','Position','Verteilerschlüssel','Gesamtbetrag','Gesamtverteiler','Ihr Anteil','Ihr Betrag'];
async function file(name,meta,positions){
 const tables=[['Abrechnung',[[1,fields],[2,meta]]],['Positionen',[[1,labels],...positions]]];
 const id=i=>'rId'+(i+1),path=i=>'worksheets/sheet'+(i+1)+'.xml';
 const parts={
  'xl/workbook.xml':'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+tables.map(([label],i)=>'<sheet name="'+label+'" r:id="'+id(i)+'"/>').join('')+'</sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships>'+tables.map((_,i)=>'<Relationship Id="'+id(i)+'" Target="'+path(i)+'"/>').join('')+'</Relationships>'
 };
 for(const [i,[,rows]] of tables.entries())parts['xl/'+path(i)]='<worksheet><sheetData>'+rows.map(([line,row])=>
  '<row r="'+line+'">'+row.map((v,j)=>'<c r="'+xCol(j)+line+'" t="inlineStr"><is><t>'+xEsc(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
 return {name,mimeType:xlsxMime,buffer:Buffer.from(await xZip(parts).arrayBuffer())};
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({...devices['iPhone 13'],viewport:{width:390,height:844},acceptDownloads:true});
  page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const templateBytes=fs.readFileSync(template);
  await page.route('http://localhost/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
   if(url.pathname==='/workspace.js')return route.fulfill({contentType:'text/javascript; charset=utf-8',body:profitability+'\n'+source});
   if(url.pathname===templateUrl)return route.fulfill({contentType:xlsxMime,body:templateBytes});
   if(url.pathname==='/import-samples/Neustart-ImmoCheck_Importvorlage-Kontakte-Objekte.xlsx')return route.fulfill({contentType:xlsxMime,path:'assets/import-samples/Neustart-ImmoCheck_Importvorlage-Kontakte-Objekte.xlsx'});
   if(/^\/import-samples\/[\w.-]+\.(png|xlsx)$/.test(url.pathname))return route.fulfill({
    path:'assets'+url.pathname,contentType:url.pathname.endsWith('.xlsx')?xlsxMime:'image/png'
   });
   return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  });
  const session=w=>page.evaluate(keys=>keys.map(key=>localStorage.getItem(key)),[draftKey,archiveKey]);
  const open=()=>page.goto('http://localhost/nebenkostenabrechnung/?modus=upload');
  const stepOne=page.locator('.wizard-step[data-step="0"]');
  const stepTwo=page.locator('.wizard-step[data-step="1"]');
  const continueButton=page.locator('.wizard-panel[data-panel="0"] [data-next]');
  const checkNoReceipt=async()=>{
   assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
   assert.match(await stepOne.getAttribute('aria-label'),/Ohne Beleg$/);
   const panel=page.locator('.wizard-panel.active');
   const back=panel.getByRole('button',{name:'Zurück',exact:true});
   const next=panel.getByRole('button',{name:'Weiter',exact:true});
   assert.equal(await back.locator('.billing-back-arrow path').getAttribute('d'),'M19 12H5m7-7-7 7 7 7');
   const [box,arrow,l,r]=await Promise.all([panel.locator('.billing-master-group').last().boundingBox(),back.locator('.billing-back-arrow').boundingBox(),back.boundingBox(),next.boundingBox()]);
   assert(Math.abs(l.x-box.x)<=1&&Math.abs(arrow.x-box.x)<=1&&Math.abs(r.x+r.width-box.x-box.width)<=1&&l.y===r.y&&l.width===r.width&&l.height===r.height,JSON.stringify({box,arrow,l,r}));
   await page.locator('.wizard-progress > summary').click();
   assert.equal(await stepOne.locator('.wizard-completion-mark path').getAttribute('d'),'M7 7l10 10M17 7L7 17');
   assert.equal(await stepOne.locator('.wizard-step-number').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(183, 64, 64)');
   assert.equal(await stepOne.locator('.wizard-step-number').evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   assert.equal(await stepOne.locator('.wizard-step-title').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(237, 244, 252)');
   for(const viewport of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1440,height:900}]){
    await page.setViewportSize(viewport);
    const circles=await page.locator('.wizard-progress .wizard-step-number').evaluateAll(elements=>elements.map(element=>{
     const {width,height}=element.getBoundingClientRect();
     const {borderTopWidth,borderTopColor,boxShadow}=getComputedStyle(element);
     return {width,height,borderTopWidth,borderTopColor,boxShadow};
    }));
    assert.equal(circles.length,5);
    const [skipped,...other]=circles;
    for(const circle of other){
     assert([circle.width,circle.height].every(size=>size>0));
     for(const key of ['width','height'])assert(Math.abs(skipped[key]-circle[key])<0.1,`X marker exterior ${key} at ${viewport.width}px`);
     for(const key of ['borderTopWidth','borderTopColor'])assert.equal(skipped[key],circle[key],`X marker exterior ${key} at ${viewport.width}px`);
    }
    assert.equal(skipped.boxShadow,'none');
   }
   await page.setViewportSize({width:390,height:844});
  };
  await open();
  await continueButton.click();
  await checkNoReceipt();
  await open();
  await page.locator('.wizard-progress > summary').click();
  await stepTwo.click();
  await checkNoReceipt();
  await open();
  const chooser=page.locator('#wegUploadInput'),status=page.locator('#uploadSelection');
  const templateLink=page.getByRole('link',{name:'Excel-Vorlage für Einzelabrechnungen herunterladen'});
  await page.locator('.wizard-step[data-step="0"]').evaluate(button=>button.click());
  await templateLink.waitFor();
  assert.equal(await templateLink.getAttribute('download'),templateUrl.split('/').at(-1));
  assert.equal(new URL(await templateLink.getAttribute('href')).pathname,templateUrl);
  const served=await templateLink.evaluate(async link=>Array.from(new Uint8Array(await (await fetch(link.href)).arrayBuffer())));
  assert.deepEqual(Buffer.from(served),templateBytes);
  for(const viewport of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1440,height:900}]){
   await page.setViewportSize(viewport);await verifyImportSamples(page,viewport.width);
  }
  await page.setViewportSize({width:390,height:844});
  const nativePicker=page.waitForEvent('filechooser');await page.locator('#wegUploadButton').click();
  assert.equal((await nativePicker).isMultiple(),true);
  assert.equal(await page.locator('dialog[open]').count(),0);

  const before=await session();
  const bad=await file('Fehler.xlsx',['unbekannt','unklar','2025-01-01','2025-12-31','WEG-Einzelabrechnung'],[
   [8,['Umlagefähige Kosten','Kaltwasser','MEA','ca. 250 €','1000','100','']],
   [12,['Unklar','Verwaltervergütung','Falscher Schlüssel','5000','1000','100','500']],
  ]);
  await chooser.setInputFiles(bad);
  await page.getByText('Excel-Datei überarbeiten',{exact:true}).waitFor();
  assert.match(await status.innerText(),/Import nicht möglich.*nichts übernommen/);
  const issueList=page.locator('.table-import-panel li');
  const issueText=(await issueList.allTextContents()).join('\n');
  assert.match(issueText,/Positionen · Zeile 8 · Gesamtbetrag/);
  assert.match(issueText,/Positionen · Zeile 12 · Kostengruppe/);
  assert.match(issueText,/Positionen · Zeile 12 · Verteilerschlüssel/);
  assert.deepEqual(await session(),before);
  await chooser.setInputFiles({name:'Einzelabrechnung.xlsx',mimeType:xlsxMime,buffer:templateBytes});
  await page.getByText('Excel-Einzelabrechnung prüfen',{exact:true}).waitFor();
  assert.match(await status.innerText(),/4 Kostenposition/);
  assert.deepEqual(await session(),before,'validated workbook has not yet written any state');
  await continueButton.click();
  assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'0');
  assert.equal(await page.getByRole('button',{name:'Abrechnung als Entwurf übernehmen',exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'Abrechnung als Entwurf übernehmen',exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')||'{}').ocrImportAudit?.source==='xlsx');
  const persisted=await session(), draft=JSON.parse(persisted[0]);
  assert.equal(persisted[1],before[1],'the import never archives or sends a bill');
  assert.equal(draft.objects.length,1);assert.equal(draft.units.length,1);
  assert.notEqual(draft.objects[0].id,'OBJ-001','new persistent IDs are assigned by ImmoCheck');
  assert.equal(draft.fields.reviewUnit,'092');assert.equal(draft.fields.wizardFrom,'2025-01-01');
  assert.equal(draft.ocrImportAudit.source,'xlsx');
  assert.deepEqual(draft.rows.map(row=>row[0]),['umlagefaehig','umlagefaehig','nicht_umlagefaehig','ruecklage']);
  assert.equal(build({...draft,draft}).totals.reserves,24990);
  assert.equal(build({...draft,draft}).totals.expenses,109956);
  const wizard=page.locator('#abrechnung');
  const costOverview=wizard.locator('[data-panel="0"] > details.imported-actual-overview');
  await costOverview.waitFor({state:'attached'});
  assert.equal(await costOverview.count(),1);
  assert.equal(await costOverview.evaluate(el=>el.open),false,'Cost overview starts collapsed');
  assert.equal(await costOverview.locator('dl').isVisible(),false);
  const costSummary=costOverview.locator(':scope > summary');
  assert.equal(await costSummary.textContent(),'Importergebnis');
  await costSummary.press('Enter');
  assert.equal(await costOverview.locator('dl').isVisible(),true);
  const reserveTerm=costOverview.locator('dt.imported-reserve-subtotal');
  const reserveValue=costOverview.locator('dd.imported-reserve-subtotal');
  assert.equal(await reserveTerm.textContent(),'Davon Zuführung zur Rücklage');
  assert.match(await reserveValue.textContent(),/249,90\s*€/);
  assert.match(await reserveValue.locator('small').textContent(),/20,83\s*€ \/ Mtl\./);
  const importedRows=costOverview.locator('.import-result-content > details');
  assert.equal(await importedRows.evaluate(el=>el.open),false,'Individual items open independently');
  await importedRows.locator('summary').click();
  assert.equal(await importedRows.locator('summary').textContent(),'4 Einzelpositionen');
  assert.equal(await importedRows.evaluate(el=>el.open),true);
  for(const viewport of [{width:320,height:740},{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1440,height:900}]){
   await page.setViewportSize(viewport);
   const layout=await costOverview.evaluate(el=>{
    const rect=n=>n.getBoundingClientRect();
    const card=rect(el),heading=rect(el.querySelector(':scope > summary')),body=el.querySelector('.import-result-content');
    const parts=[...body.children].map(rect);
    const amounts=el.querySelector('dl');
    return {top:parts[0].top-heading.bottom,bottom:card.bottom-parts.at(-1).bottom,
     left:Math.min(...parts.map(part=>part.left-card.left)),right:Math.min(...parts.map(part=>card.right-part.right)),
     gaps:parts.slice(1).map((part,i)=>part.top-parts[i].bottom),
     overflow:Math.max(body.scrollWidth-body.clientWidth,amounts.scrollWidth-amounts.clientWidth)};
   });
   assert(layout.top>=10&&layout.bottom>=10&&layout.left>=9&&layout.right>=9&&layout.gaps.every(gap=>gap>=10)&&layout.overflow<=1,JSON.stringify({viewport,layout}));
  }
  await page.setViewportSize({width:390,height:844});
  await costSummary.click();
  assert.equal(await costOverview.evaluate(el=>el.open),false);
  assert.equal(await wizard.locator('[data-panel="0"] > .imported-actual-overview').evaluate(el=>el.nextElementSibling?.matches('.import-log-section')),true);
  assert.equal(await wizard.locator(':is([data-panel="1"],[data-panel="2"]) .imported-actual-overview').count(),0);
  for(const viewport of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1440,height:900}]){
   await page.setViewportSize(viewport);
   const measurements=await wizard.locator('.wizard-panel').evaluateAll(panels=>{
    const active=panels.find(p=>p.classList.contains('active'));
    try{return panels.map(panel=>{
     for(const candidate of panels)candidate.classList.toggle('active',candidate===panel);
     const box=panel.getBoundingClientRect(),heading=panel.querySelector(':scope > .step-heading h3').getBoundingClientRect();
     return {top:heading.top-box.top,left:heading.left-box.left};
    });}finally{for(const panel of panels)panel.classList.toggle('active',panel===active);}
   });
   assert(measurements.length===4&&measurements.every(({top,left})=>Math.abs(top-measurements[0].top)<1&&Math.abs(left-measurements[0].left)<1),JSON.stringify({viewport,measurements}));
  }
  await page.setViewportSize({width:390,height:844});
  await continueButton.click();
  assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
  assert.match(await stepOne.getAttribute('aria-label'),/Erledigt$/);
  assert.equal(await stepOne.locator('.wizard-completion-mark path').getAttribute('d'),'M5 11l5 5L19 6');
  assert.deepEqual(await session(),persisted,'Weiter must preserve the imported draft');
  await stepOne.evaluate(button=>button.click());
  const unitId=draft.units.find(u=>u.name==='092').id,objectId=draft.objects[0].id;
  const follow=await file('Mieterabrechnung.xlsx',[objectId,unitId,'2025-01-01','2025-12-31','Mieterabrechnung'],[
   [2,['Umlagefähige Kosten','Kaltwasser','Direktzuordnung','100','','','100']]
  ]);
  await chooser.setInputFiles(follow);
  await page.getByText('Passende Mietverhältnisse im Abrechnungszeitraum:',{exact:true}).waitFor();
  assert.deepEqual(await session(),persisted,'resolving existing objects and leases is read-only before approval');
  await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
  assert.deepEqual(await session(),persisted);
  const badRef=await file('Kennung.xlsx',[objectId,'nicht-vorhanden','2025-01-01','2025-12-31','WEG-Einzelabrechnung'],[
   [2,['Umlagefähige Kosten','Kaltwasser','Direktzuordnung','100','','','100']]
  ]);
  await chooser.setInputFiles(badRef);
  await page.getByText('Excel-Datei überarbeiten',{exact:true}).waitFor();
  assert.match(await issueList.first().innerText(),/Einheitenkennung/);
  assert.deepEqual(await session(),persisted);
  assert.deepEqual(errors,[]);
  console.log('Excel single billing: exact download, physical error rows, no partial write, new stable IDs, verified costs/optional reserve, existing lease resolution and cancellation.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
