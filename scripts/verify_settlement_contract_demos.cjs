'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawnSync} = require('node:child_process');
const {chromium} = require('playwright');

function billingFixture(wg){
   const objects=[
    {id:'demo-mitmieter',fields:{propertyName:'TEST – Mitmieter',propertyUnits:'1',propertyArea:'80',objectLandlord:'5'}},
    {id:'demo-wg',wg:true,fields:{propertyName:'TEST – Wohngemeinschaft',propertyUnits:'1',propertyArea:'90',objectLandlord:'5'}}
   ];
   const units=objects.map(object=>({
    id:object.id+'-wohnung',objectId:object.id,name:'Wohnung',type:'Wohnung',area:object.fields.propertyArea
   }));
   const contacts=[
    ['Mieter/in','Max','Mustermann'],['Mieter/in','Lisa','Mustermann'],
    ['Mieter/in','Anna','Müller'],['Mieter/in','Peter','Schmidt'],['Mieter/in','Julia','Weber'],
    ['Vermieter/in','Eva','Beispiel','','','Musterstraße 1','20095','Hamburg']
   ];
   const start='2025-01-01';
   const contracts=[
    {tenantId:'0',unitId:units[0].id,coldRent:'800',operatingCosts:'100',heatingCosts:'80'},
    {tenantId:'2',unitId:units[1].id,coldRent:'400',operatingCosts:'60',heatingCosts:'0'},
    {tenantId:'3',unitId:units[1].id,coldRent:'400',operatingCosts:'70',heatingCosts:'0'},
    {tenantId:'4',unitId:units[1].id,coldRent:'400',operatingCosts:'66.67',heatingCosts:'0'}
   ];
   const leases=contracts.map(({tenantId,unitId,coldRent,operatingCosts,heatingCosts})=>({
    id:'demo-vertrag-'+tenantId,tenantId,unitId,start,end:'',
    periods:[{validFrom:start,coldRent,operatingCosts,heatingCosts}]
   }));
   leases[0].residents=[{id:'demo-mitmieter-lisa',contactId:'1',role:'Mitmieter',start:'',end:''}];
   leases[3].periods.push({...leases[3].periods[0],validFrom:'2025-12-01',operatingCosts:'66.63'});
   const unit=units[wg?1:0],object=objects[wg?1:0],end='2025-12-31';
   const timing={basis:'unit',method:'days'};
   return {
    modelVersion:2,objects,units,leases,contacts,
    fields:{objectName:object.fields.propertyName,reviewUnit:unit.name,wizardYear:'2025',wizardFrom:start,wizardTo:end,billingLandlord:'5'},
    rows:[['umlagefaehig',['Hausmeister','Direktzuordnung','','','','2.400,00'],[],timing]]
   };
  }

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
   await page.addInitScript(draft=>{
    window.NICAccess={user:null,enabled:false,init:async()=>false};
    localStorage.setItem('nic-settlement-demo-v1:guest',JSON.stringify({
      generation:crypto.randomUUID(),values:{'nic-settlement-draft-v1':JSON.stringify(draft)}
    }));
   },billingFixture(mode.endsWith('-wg')));
   await page.route('http://localhost/**',route=>{
    if(route.request().url().endsWith('/app.js'))return route.fulfill({body:['export-filenames.js','settlement-demo.js','settlement-workbook.js','nebenkostenabrechnung.js'].map(name=>fs.readFileSync('assets/'+name,'utf8')).join('\n'),contentType:'text/javascript'});
    return route.fulfill({contentType:'text/html',body:
     '<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="nicContentView"></main><script src="/app.js"></script></html>'});
   });
   await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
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
    assert.ok(file.suggestedFilename().startsWith('Neustart-ImmoCheck_Betriebskostenabrechnung_'));
    assert.ok(file.suggestedFilename().includes(name.replace(/ü/g,'ue').replace(/ /g,'-')));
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
   const stored=await storage();
   assert.equal(stored.draft,null);
   assert(stored.databases.every(({name})=>name.startsWith('nic-settlement-demo-files-v1-')));
   await page.reload();
   assert.equal(await page.locator('.settlement-archive-row:visible').count(),0);
   assert.deepEqual(errors,[]);
   console.log(mode+' · Vertragspartner, Vorauszahlungen, Salden, archivierte PDFs und Zurücksetzen geprüft.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
