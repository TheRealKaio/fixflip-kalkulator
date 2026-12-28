'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const line=needle=>{const result=source.split('\n').find(l=>l.includes(needle));assert.ok(result,needle);return result;};
const helpers=[
 'const dayMs=86400000,companyIndex=13,contactNoteIndex=14,externalContactIndex=15,contractPartnerIndex=16,contactRoles=["Mieter/in","Vermieter/in","Verwalter/in","Untermieter","Mitbewohner"],savedObjects=[];const defaultMappings=()=>({});',
 slice('    function canonicalModelId(value)','    function importContactCandidates('),
 slice('    const overlaps=','    function objectByName('),
 slice('    function residentError(','    function modelError('),
 slice('  const heatingCatalogTemplates =','  // End heating catalog v1.'),
 slice('  const propertyFinancingCentsMax=','  // The global module rule'),
 line('function germanMoney(value)'),line('function parseGermanNumber(value)'),line('function validReviewNumber(value)'),line('function dateDay(s)'),
 slice('    function importDate(v){','    const importFile='),line('const masterHeaders='),
 slice('    function exportNumber(value','    function exportAddress'),
 slice('  function euroInputText(value){','  function machineEuroDisplay(value){'),slice('    function formatAnnualPropertyTax(value){','    const unitType='),
 line('const allocationKeys='),slice('    // Financing workbook v1:','    // End master workbook detail sheets.'),
 slice('    // New input format uses','    function restoreDeletedMasterWorkbook('),slice('    // Import proposals are additive:','    function showMasterWorkbook(')
].join('\n');
const api=new Function(helpers+'\nreturn {masterInputFormat,currentMasterTemplateTabs,readCurrentMasterInputWorkbook,readMasterInputWorkbook,masterContactTab,extendedMasterTabs,importExtendedMasterTabs,loanHistoryWorkbookTab,importLoanHistoryTab,standardHeatingCatalog,mergeImportedFinancing,mergeImportedResidents};')();
const schemas=Object.fromEntries(api.currentMasterTemplateTabs().map(t=>[t.name,t.headers]));
if(process.argv[2]==='--headers'){console.log(JSON.stringify(schemas));process.exit(0);}
if(process.argv[2]){
 const raw=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 for(const [name,data] of Object.entries(raw)){
  const imported=api.readCurrentMasterInputWorkbook(new Map(Object.entries(data)));
  assert.equal(imported.objects.length,1,name);assert.equal(imported.units.length,1,name);
  assert.equal(imported.units[0].name,'092');
  assert.equal(imported.leases[0].deposit,'2500');assert.equal(imported.leases[0].periods.length,2);
  assert.equal(imported.leases[0].residents[0].shortTerm.terms.length,1);
  assert.equal(imported.leases[0].residents[0].shortTerm.terms[0].amountCents,155000);
  assert.equal(imported.objects[0].fields.objectLandlord,'VM-001');assert.equal(imported.units[0].annualPropertyTax,'125,00');
  if(name==='master'){
   const loans=imported.units[0].financingProfile.loans;assert.equal(loans.length,2);assert.equal(loans[0].specialRepaymentCents,500000);assert.equal(loans[1].terms[0].monthlyInterestCents,20000);
   const snapshot=structuredClone(imported),tables=new Map([api.masterContactTab(imported.contacts),...api.extendedMasterTabs(imported.objects,imported.units,imported.contacts,api.standardHeatingCatalog(),imported.leases),api.loanHistoryWorkbookTab(imported.objects,imported.units)].map(t=>[t.name,[t.headers,...t.rows].map(r=>r.map(v=>String(v??'')))]));
   const roundtrip=api.importLoanHistoryTab(api.importExtendedMasterTabs(structuredClone(snapshot),tables),tables.get('Kredithistorie'));delete roundtrip.masterImportIdentity;delete roundtrip.heatingCatalog;
   assert.deepEqual(roundtrip,snapshot,'Exact combined modern template → export detail sheets → import');
   const partial=structuredClone(imported.units[0].financingProfile);partial.loans.pop();assert.deepEqual(api.mergeImportedFinancing(imported.units[0].financingProfile,partial),imported.units[0].financingProfile,'Partial workbook must preserve other existing loans');
   const partialResidents=structuredClone(imported.leases[0].residents);delete partialResidents[0].shortTerm.terms;assert.deepEqual(api.mergeImportedResidents(imported.leases[0].residents,partialResidents),imported.leases[0].residents,'Earlier import preserves later subtenant terms');
   const missing=structuredClone(data);missing.Untermietkonditionen[1][2]='2024-01-01';assert.throws(()=>api.readCurrentMasterInputWorkbook(new Map(Object.entries(missing))),/Mietkonditionen/);
   const wrong=structuredClone(data);wrong.Kredithistorie[2][1]='unknown';assert.throws(()=>api.readCurrentMasterInputWorkbook(new Map(Object.entries(wrong))),/Kredithistorie/);
  }
  console.log('PASS actual '+name+' template: exact current schemas, populated rent/deposit/residents and loan fields.');
 }
}
const oldHeaders=line('const masterHeaders=').match(/\[(.*)\]/)[0].replace(/'/g,'"');
const fields=JSON.parse(oldHeaders);const people=[schemas.Kontakte.slice(0,19),['M','Mieter/in','Test','Person',...Array(15).fill('')]];
const row=Array(39).fill('');Object.assign(row,{0:'O',1:'Muster',6:'1',10:'U',11:'1',18:'M',28:'2025-01-01',30:'2025-01-01',31:'850.00',32:'100.25',33:'55.00',34:'2500.00'});
const old=api.readMasterInputWorkbook(new Map([['Daten',[[],fields,row]],['Kontakte',people]]));assert.equal(old.leases[0].deposit,'2500');
const different=row.slice();different[34]='2400';assert.throws(()=>api.readMasterInputWorkbook(new Map([['Daten',[[],fields,row,different]],['Kontakte',people]])),/Widersprüchliche Mietkaution/);
console.log('PASS legacy template deposit and conflict detection.');
