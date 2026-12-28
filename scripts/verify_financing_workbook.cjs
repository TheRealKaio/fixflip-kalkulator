'use strict';

const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const draftKey='nic-settlement-draft-v1';
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const html='<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="nicContentView"></main><script src="/app.js"></script></html>';
const database=new Map();
const finance=(status,principalCents,monthlyRateCents,monthlyInterestCents,annualDepreciationCents)=>
 ({status,principalCents,monthlyRateCents,monthlyInterestCents,annualDepreciationCents});
const objectHistory={
 2024:finance('financed',15000000,97025,41011,234550),
 2025:finance('financed',15000000,97025,38700,234550)
};
const unitHistory={2025:finance('unfinanced',null,null,null,0),2026:finance('unfinanced',null,null,null,null)};
const profile={...objectHistory[2025],startYear:2020,startMonth:4,termMonths:180};
const fixture={modelVersion:2,fields:{},rows:[],objects:[{id:'o',fields:{propertyName:'WEG Rundreise',propertyUnits:'1'},financing:objectHistory,financingProfile:profile}],
 units:[{id:'u',objectId:'o',name:'Wohnung 1',financing:unitHistory,financingProfile:null}],contacts:[],leases:[]};

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  async function setup(owner,state){
   const page=await browser.newPage({viewport:{width:1440,height:1000}});
   page.setDefaultTimeout(8000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
    ?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:html}));
   if(owner){
    if(state)database.set(owner,{revision:1,payload:{values:{[draftKey]:JSON.stringify(state)}}});
    await page.exposeFunction('fixtureTransport',async (namespace,payload,revision,id)=>{
     assert.equal(namespace,'settlement-state');
     assert.equal(id,owner);
     const current=database.get(id)||{payload:null,revision:0};
     if(payload==null)return current;
     assert.equal(revision,current.revision);
     database.set(id,{payload:structuredClone(payload),revision:revision+1});
     return {ok:true,revision:revision+1};
    });
    await page.addInitScript(id=>{
     window.NICAccess={enabled:true,user:{id},init:async()=>true,refresh:async()=>true,
      privateData:(...args)=>window.fixtureTransport(...args)};
    },owner);
   }
   await page.goto(url);
   await page.locator('.settings-gear').waitFor();
   return {page,errors};
  }
  async function getWorkbook(page){
   await page.locator('.settings-gear').click();
   await page.locator('.settings-menu > summary').click();
   await page.locator('[data-section-option="datenexport"]').click();
   const [file]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="master"]').click()]);
   return {name:file.suggestedFilename(),mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:fs.readFileSync(await file.path())};
  }
  const original=await setup('owner-original',fixture);
  const xlsx=await getWorkbook(original.page);
  assert.match(xlsx.buffer.toString('utf8'),/sheet name="Finanzierung"/);
  assert.match(xlsx.buffer.toString('utf8'),/sheet name="Finanzierungsprofil"/);
  assert.match(xlsx.buffer.toString('utf8'),/Laufzeit in Monaten/);
  assert.match(xlsx.buffer.toString('utf8'),/<v>560\.14<\/v>/,'calculated repayment is an Excel number');
  assert.match(xlsx.buffer.toString('utf8'),/<v>2345\.5<\/v>/,'depreciation is an Excel number');

  const empty=await setup('owner-restore');
  const restore=await setup('owner-conflict',{
   ...fixture,
   objects:[{...fixture.objects[0],id:'different-o',financingProfile:{...profile,startYear:2016},financing:{
    2024:{...objectHistory[2024],monthlyRateCents:88888},
    2025:{...objectHistory[2025],monthlyRateCents:88111},
    2023:finance('unfinanced',null,null,null,8000)
   }}],
   units:[{...fixture.units[0],id:'different-u',objectId:'different-o',financingProfile:{...unitHistory[2025],startYear:null}}]
  });
  const put=({page})=>page.locator('#wegUploadInput').setInputFiles(xlsx);
  const submit=({page})=>page.getByRole('button',{name:/^Auswahl übernehmen/}).click();
  const read=id=>JSON.parse(database.get(id).payload.values[draftKey]);
  await put(empty);await submit(empty);
  await empty.page.getByText(/2 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  assert.deepEqual(read('owner-restore').objects[0].financing,objectHistory);
  assert.deepEqual(read('owner-restore').units[0].financing,unitHistory);
  assert.deepEqual(read('owner-restore').objects[0].financingProfile,profile);
  assert.equal(read('owner-restore').units[0].financingProfile,null);
  await empty.page.reload();
  const restoredWorkbook=await getWorkbook(empty.page);
  assert.match(restoredWorkbook.buffer.toString('utf8'),/<v>560\.14<\/v>/);

  await put(restore);
  const changes=restore.page.getByRole('checkbox',{name:/^Objekt .* Finanzierung \/ \d{4} übernehmen$/});
  await changes.first().waitFor();
  assert.equal(await changes.count(),2,'One conflict selection per year');
  await restore.page.getByRole('checkbox',{name:/^Objekt .* Finanzierung \/ 2024 übernehmen$/}).check();
  await restore.page.getByRole('checkbox',{name:/^Einheit .* Finanzierungsprofil übernehmen$/}).check();
  await submit(restore);
  await restore.page.getByText(/0 neue Datensätze · 2 Felder aktualisiert/).waitFor();
  const updated=read('owner-conflict');
  assert.equal(updated.objects[0].id,'different-o');
  assert.equal(updated.units[0].objectId,'different-o');
  assert.equal(updated.objects[0].financingProfile.startYear,2016);
  assert.equal(updated.units[0].financingProfile,null);
  assert.deepEqual(updated.objects[0].financing[2024],objectHistory[2024]);
  assert.equal(updated.objects[0].financing[2025].monthlyRateCents,88111);
  assert.equal(updated.objects[0].financing[2023].annualDepreciationCents,8000);

  const modernProfile={status:'financed',annualDepreciationCents:240000,loans:[{id:'loan-a',name:'Kaufkredit',start:'2020-01-01',end:'',termMonths:360,
   principalCents:15000000,undatedSpecialRepaymentCents:1234567,undatedSpecialRepaymentYear:2026,
   terms:[{id:'term-a',validFrom:'2020-01-01',monthlyRateCents:60000,monthlyInterestCents:20000},{id:'term-b',validFrom:'2026-07-01',monthlyRateCents:75000,monthlyInterestCents:26000}],
   annualValues:[{id:'annual-a',year:2025,interestCents:240000,principalCents:480000,specialRepaymentCents:500000}]},
   {id:'loan-independent',name:'Paralleles Förderdarlehen',kind:'subsidized',start:'2025-01-01',end:'2034-12-31',termMonths:120,principalCents:3000000,specialRepaymentCents:200037,undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,
    terms:[{id:'term-independent',validFrom:'2025-01-01',monthlyRateCents:24525,monthlyInterestCents:5000}],annualValues:[]}]};
  const modern=await setup('owner-modern',{...fixture,objects:[{...fixture.objects[0],financingProfile:modernProfile}]});
  const modernXlsx=await getWorkbook(modern.page);
  assert.match(modernXlsx.buffer.toString('utf8'),/Kredithistorie/);
  assert.match(modernXlsx.buffer.toString('utf8'),/<v>12345\.67<\/v>/);
  assert.match(modernXlsx.buffer.toString('utf8'),/Förderdarlehen/);
  assert.match(modernXlsx.buffer.toString('utf8'),/<v>2000\.37<\/v>/);
  assert.match(modernXlsx.buffer.toString('utf8'),/<v>195\.25<\/v>/);
  const modernRestore=await setup('owner-modern-restore');
  await modernRestore.page.locator('#wegUploadInput').setInputFiles(modernXlsx);
  await submit(modernRestore);await modernRestore.page.getByText(/2 neue Datensätze · 0 Felder aktualisiert/).waitFor();
  assert.deepEqual(read('owner-modern-restore').objects[0].financingProfile,modernProfile);
  assert.deepEqual(modern.errors,[]);assert.deepEqual(modernRestore.errors,[]);
  const templateOwner=await setup('owner-template');
  const template={name:'Neustart-ImmoCheck_Importvorlage-Kontakte-Objekte.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:fs.readFileSync('assets/import-samples/Neustart-ImmoCheck_Importvorlage-Kontakte-Objekte.xlsx')};
  await templateOwner.page.locator('#wegUploadInput').setInputFiles(template);
  await submit(templateOwner);await templateOwner.page.getByText(/neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const importedTemplate=read('owner-template');
  const unit=importedTemplate.units[0],lease=importedTemplate.leases[0];
  assert.equal(unit.name,'092');assert.equal(unit.annualPropertyTax,'125,00');assert.equal(unit.financingProfile.loans.length,2);
  assert.equal(unit.financingProfile.loans[0].specialRepaymentCents,500000);
  assert.equal(lease.deposit,'2500');assert.equal(lease.periods.length,2);assert.equal(lease.residents[0].shortTerm.terms[0].amountCents,155000);
  assert.equal(lease.unitId,unit.id);assert.equal(unit.objectId,importedTemplate.objects[0].id);
  const exportedTemplate=await getWorkbook(templateOwner.page);
  const templateRestore=await setup('owner-template-restore');
  await templateRestore.page.locator('#wegUploadInput').setInputFiles(exportedTemplate);await submit(templateRestore);
  await templateRestore.page.getByText(/neue Datensätze · 0 Felder aktualisiert/).waitFor();
  const restoredTemplate=read('owner-template-restore');
  assert.deepEqual(restoredTemplate.units[0].financingProfile,unit.financingProfile);
  assert.deepEqual(restoredTemplate.leases[0].periods,lease.periods);
  assert.deepEqual(restoredTemplate.leases[0].residents[0].shortTerm,lease.residents[0].shortTerm);
  assert.equal(restoredTemplate.leases[0].deposit,'2500');
  assert.deepEqual(templateOwner.errors,[]);assert.deepEqual(templateRestore.errors,[]);
  console.log('PASS: actual downloadable current master template → confirmed import → actual Excel export → confirmed re-import, parallel loans and full tenancy history.');
  const guest=await setup(null);
  await guest.page.locator('#wegUploadInput').setInputFiles({...xlsx,buffer:Buffer.from('invalid')});
  const malformed='Keine gültige XLSX-Datei.';
  await guest.page.getByText(malformed,{exact:true}).waitFor();
  assert.equal(await guest.page.getByText(malformed,{exact:true}).count(),1);
  assert.match(await guest.page.locator('#uploadSelection').innerText(),/Import nicht möglich · nichts übernommen/);
  assert.ok((await guest.page.locator('#uploadSelection').getAttribute('title')).includes(malformed));
  await put(guest);
  const guestError='Bitte für den Import von Finanzierungen anmelden.';
  await guest.page.getByText(guestError,{exact:true}).waitFor();
  assert.equal(await guest.page.getByText(guestError,{exact:true}).count(),1);
  assert.equal(await guest.page.locator('.table-import-panel').getByText(guestError,{exact:true}).isVisible(),true);
  assert.match(await guest.page.locator('#uploadSelection').innerText(),/Import nicht möglich · nichts übernommen/);
  assert.ok((await guest.page.locator('#uploadSelection').getAttribute('title')).includes(guestError));
  assert.equal(await guest.page.evaluate(key=>!localStorage.getItem(key)?.includes('financing'),draftKey),true);
  assert.equal(await original.page.evaluate(key=>!localStorage.getItem(key)?.includes('financing'),draftKey),true);
  for(const entry of [original,empty,restore,guest])assert.deepEqual(entry.errors,[]);
  console.log('PASS: Excel financing export, real XLSX restore, historical cent amounts, atomic yearly conflicts, mapped IDs and no guest finance persistence (simulated personal server).');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
