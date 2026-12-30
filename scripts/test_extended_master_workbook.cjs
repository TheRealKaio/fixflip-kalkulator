'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
new Function(source);
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const line=needle=>{const result=source.split('\n').find(l=>l.includes(needle));assert.ok(result,needle);return result;};
const helpers=[
 slice('    const canonical=v=>','    const todayISO='),
 slice('  const heatingCatalogTemplates =','  // End heating catalog v1.'),
 line('function germanMoney(value)'),
 line('function parseGermanNumber(value)'),
 line('function validReviewNumber(value)'),
 line('function dateDay(s)'),
 slice('    function importDate(v){','    const importFile='),
 slice('    function exportNumber(value','    function exportAddress'),
 slice('  function euroInputText(value){','  function machineEuroDisplay(value){'),
 slice('    function formatAnnualPropertyTax(value){','    const unitType='),
 line('const allocationKeys='),
 slice('    function restoreTab(name,data)','    // Financing workbook v1:'),
 slice('    // Master detail sheets and their importer','    // End master workbook detail sheets.')
].join('\n');
const factory=new Function('structuredClone','const dayMs=86400000,contactFields=Array(12),companyIndex=13,contactNoteIndex=14;\n'+helpers+
 '\nreturn {standardHeatingCatalog,extendedMasterTabs,masterContactTab,importExtendedMasterTabs,mergeMasterCatalog,validateMasterExtensions,restoreWorkbookDatedRecords,restoreWorkbookMeterReadings,removeRetiredPropertyFields,canonicalActiveUnit,restoreTab,readRestoreTab};');
const api=factory(structuredClone);
const statisticsValidation=new Function(slice('  const statisticsKey=','  const heatingCatalogKey =')+'\n'+slice('  function validStatisticsSettings(value){','  function statisticsSettings(){')+'\nreturn {validStatisticsSettings,defaultPortfolioTiles,portfolioTileCatalog};')();
const chosenTiles=['income','coldRent','expenses','operatingAdvance','heatingAdvance','rate','allocatable','nonAllocatable','afterFinancing'];
assert.deepEqual(statisticsValidation.defaultPortfolioTiles,['income','expenses','coldRent','rate','afterFinancing','rentPerSqm']);
assert.equal(statisticsValidation.portfolioTileCatalog.length,10);
assert.equal(statisticsValidation.validStatisticsSettings({}),true,'Legacy settings without tile configuration');
assert.equal(statisticsValidation.validStatisticsSettings({showEstimate:false,years:{'2025':{tax:{source:'own',rate:42}}},tiles:chosenTiles}),true);
assert.equal(statisticsValidation.validStatisticsSettings({tiles:statisticsValidation.defaultPortfolioTiles}),true);
for(const tiles of [null,{},'income',[],chosenTiles.slice(0,5),chosenTiles.slice(0,7),chosenTiles.slice(0,8),[...chosenTiles.slice(0,5),'income'],[...chosenTiles.slice(0,5),'unknown'],[...chosenTiles,'rentPerSqm'],[...chosenTiles.slice(0,5),1]])assert.equal(statisticsValidation.validStatisticsSettings({tiles}),false);

const custom='custom-'+ 'a'.repeat(32);
const catalog=api.standardHeatingCatalog();
catalog.meters.push({id:custom,label:'Spezialzähler',units:['m³'],active:false,source:'custom'});
catalog.heating[0].label='Gas individuell';
const meter=(id,kind,number,unit)=>({id,kind,number,unit,label:'Zähler '+id,location:'Keller',installed:'2024-01-01',installedInferred:false,calibration:'2027-01-01',active:true,note:'Notiz',readings:[
 {date:'2024-01-01',value:'10.5',method:'Vor Ort',note:'Start'},
 {date:'2025-01-01',value:'20.5',method:'Fernablesung',note:'Ende'}
]});
const person=(role,name)=>{const c=Array(15).fill('');c[0]=role;c[1]=name;c[2]='Beispiel';c[12]={deposit:'1000'};c[13]={name:'Firma',taxNumber:'01',taxId:'ID',hra:'',hrb:''};c[14]='Notiz';return c;};
const fixture={objects:[{id:'o',fields:{propertyName:'Objekt A',propertyStreet:'Weg 1',propertyPostal:'01234',propertyCity:'Hamburg',propertyUnits:'1',propertyArea:'70,50',propertyOwnershipShare:'1000',propertyBuildYear:'1990',objectLandlord:'0',objectManager:'1'},
 heatingMaster:{supply:'central',energy:'heat-gas',technology:'',water:'water-heating',note:'Heizungsnotiz'},meters:[meter('m-o',custom,'001','m³')],allocationMapping:{'umlagefaehig|wasser':'Verbrauch'},allocationSources:{'umlagefaehig|wasser':'manual'},timeMapping:{'umlagefaehig|wasser':'days'}}],
 units:[{id:'u',objectId:'o',name:'WE 1',floor:'EG',area:'70,50',objectArea:'70,50',share:'1000',rooms:'2',gardenArea:'10',type:'Wohnung',annualPropertyTax:'125,50',balcony:true,cellar:false,parking:true,tenant:'2',
 heatingMaster:{supply:'inherit',energy:'',technology:'',water:'inherit',note:''},meters:[meter('m-u','meter-cold-water','002','m³')]}],
 contacts:[person('Vermieter/in','Eva'),person('Verwalter/in','Max'),person('Mieter/in','Anna')],leases:[{id:'l',unitId:'u',tenantId:'2',start:'2024-01-01',end:'',periods:[{validFrom:'2024-01-01',coldRent:'500',operatingCosts:'100',heatingCosts:'50'},{validFrom:'2025-01-01',coldRent:'550',operatingCosts:'110',heatingCosts:'55'}]}],heatingCatalog:catalog};
fixture.statistics={showEstimate:false,years:{'2025':{tax:{source:'own',rate:42}}},tiles:chosenTiles};
const workbook=data=>new Map([api.masterContactTab(data.contacts),...api.extendedMasterTabs(data.objects,data.units,data.contacts,data.heatingCatalog,data.leases),api.restoreTab('ImmoCheck-Stammdaten',data)].map(t=>[t.name,[t.headers,...t.rows].map(row=>Array.from(row,v=>String(v??'')))]));
const imported=(data,sheets)=>api.importExtendedMasterTabs(api.readRestoreTab(sheets.get('ImmoCheck-Stammdaten')||[api.restoreTab('ImmoCheck-Stammdaten',data).headers,...api.restoreTab('ImmoCheck-Stammdaten',data).rows],'ImmoCheck-Stammdaten'),sheets);
const clean=imported(fixture,workbook(fixture));
delete clean.masterImportIdentity;
assert.deepEqual(clean,fixture,'Unedited workbook round-trip must preserve every field and exact data type');
assert.deepEqual(clean.statistics.tiles,chosenTiles,'Workbook restore metadata preserves exact selected tile IDs and order');
console.log('PASS: tile selection allowlist, duplicate/maximum checks, legacy compatibility, workbook preferences roundtrip');
const joint=workbook(fixture);
joint.get('Kontakte')[3][21]='Lisien';
joint.get('Kontakte')[3][22]='Schmitz';
const jointResult=imported(fixture,joint);
assert.deepEqual(jointResult.contacts[2][16],{firstName:'Lisien',lastName:'Schmitz'});
assert.equal(jointResult.contacts.length,fixture.contacts.length);
assert.deepEqual(jointResult.leases,fixture.leases);
const removed=workbook(jointResult);
removed.get('Kontakte')[3][21]=removed.get('Kontakte')[3][22]='';
assert.equal(imported(jointResult,removed).contacts[2][16],null);
joint.get('Kontakte')[3][22]='';
assert.throws(()=>imported(fixture,joint),/Vor- und Nachnamen/);
const previousContactColumns=workbook(fixture);
previousContactColumns.set('Kontakte',previousContactColumns.get('Kontakte').map(row=>row.slice(0,21)));
assert.deepEqual(imported(fixture,previousContactColumns).contacts,fixture.contacts);
const wgFixture=structuredClone(fixture);
wgFixture.objects[0].wg=true;
wgFixture.leases[0].costMode='flat';
wgFixture.leases[0].deposit='900';
wgFixture.leases[0].residents=[{id:'resident',contactId:'1',role:'Untermieter',start:'2025-01-01',end:''}];
wgFixture.contacts[1].push(null,null,'resident');
const wgBook=workbook(wgFixture);
const restoredWg=imported(wgFixture,wgBook);
delete restoredWg.masterImportIdentity;
assert.deepEqual(restoredWg,wgFixture);
wgBook.get('Bewohnerzuordnungen')[1][5]='2025-06-30';
assert.equal(imported(wgFixture,wgBook).leases[0].residents[0].end,'2025-06-30');
const shortFixture=structuredClone(wgFixture);shortFixture.leases[0].residents[0].end='2025-03-31';
shortFixture.leases[0].residents[0].shortTerm={amountCents:150000,basis:'total',includeSurplus:true};
const shortBook=workbook(shortFixture),shortRestored=imported(shortFixture,shortBook);delete shortRestored.masterImportIdentity;
assert.deepEqual(shortRestored,shortFixture,'Short-term metadata round trips with original ID');
shortBook.get('Bewohnerzuordnungen')[1][7]='1650.25';
assert.equal(imported(shortFixture,shortBook).leases[0].residents[0].shortTerm.amountCents,165025);
shortBook.get('Bewohnerzuordnungen')[1][5]='';
assert.equal(imported(shortFixture,shortBook).leases[0].residents[0].end,'');
shortBook.get('Bewohnerzuordnungen')[1][8]='Monat';
assert.equal(imported(shortFixture,shortBook).leases[0].residents[0].shortTerm.basis,'monthly');
shortBook.get('Bewohnerzuordnungen')[1][10]='Ja';
const withDeduct=imported(shortFixture,shortBook);
assert.equal(withDeduct.leases[0].residents[0].shortTerm.deductAncillary,true);
assert.deepEqual(withDeduct.leases[0].periods,shortFixture.leases[0].periods);
const deductBook=workbook(withDeduct),deductRestored=imported(withDeduct,deductBook);
assert.equal(deductRestored.leases[0].residents[0].shortTerm.deductAncillary,true);
deductBook.get('Bewohnerzuordnungen')[1][10]='Nein';
assert.equal(imported(withDeduct,deductBook).leases[0].residents[0].shortTerm.deductAncillary,undefined);
const legacyShort=workbook(shortFixture);legacyShort.set('Bewohnerzuordnungen',legacyShort.get('Bewohnerzuordnungen').map(row=>row.slice(0,10)));
assert.deepEqual(imported(shortFixture,legacyShort).leases,shortFixture.leases);

const amended=structuredClone(withDeduct);delete amended.masterImportIdentity;
const amendment={id:'22468b86-df99-4211-8c77-bbb987c84a81',validFrom:'2026-01-01',amountCents:175000,basis:'monthly',includeSurplus:true,deductAncillary:true};
amended.leases[0].residents[0].shortTerm.terms=[amendment,{...amendment,id:'c2ccf55b-2a7f-4d94-8ab8-01ccf68d8a21',validFrom:'2027-01-01',amountCents:180000}];
const amendmentsBook=workbook(amended);
const amendmentsRoundTrip=imported(amended,amendmentsBook);delete amendmentsRoundTrip.masterImportIdentity;
assert.deepEqual(amendmentsRoundTrip,amended,'All amendment IDs, amounts and flags survive an unedited workbook');
const changedAmendments=workbook(amended);
changedAmendments.get('Bewohnerzuordnungen')[1][7]='1700.00';
changedAmendments.get('Untermietkonditionen')[2][3]='1825.25';
changedAmendments.get('Untermietkonditionen')[2][6]='Nein';
const newAmendments=imported(amended,changedAmendments).leases[0].residents[0].shortTerm;
assert.equal(newAmendments.amountCents,170000);assert.equal(newAmendments.terms[1].amountCents,182525);
assert.equal(newAmendments.terms[1].id,amended.leases[0].residents[0].shortTerm.terms[1].id);
assert.equal(newAmendments.terms[1].deductAncillary,undefined);
assert.deepEqual(newAmendments.terms[0],amendment);
const missingAmendments=workbook(amended);missingAmendments.delete('Untermietkonditionen');
assert.deepEqual(imported(amended,missingAmendments).leases,amended.leases,'Missing detail sheet must never erase amendments');
const duplicateAmendments=workbook(amended);duplicateAmendments.get('Untermietkonditionen')[2][2]='2026-01-01';
assert.throws(()=>imported(amended,duplicateAmendments),/doppelte Untermietkondition/);
const outsideAmendments=workbook(amended);outsideAmendments.get('Bewohnerzuordnungen')[1][5]='2026-12-31';
assert.throws(()=>imported(amended,outsideAmendments),/Untermietkondition/);
const changedId=workbook(amended);changedId.get('Untermietkonditionen')[1][1]='unknown';
assert.throws(()=>imported(amended,changedId),/Kennung/);
console.log('PASS: subtenant condition history roundtrip, dated edits, immutable IDs, legacy sheets and invalid intervals.');
const legacyResidents=workbook(wgFixture);legacyResidents.set('Bewohnerzuordnungen',legacyResidents.get('Bewohnerzuordnungen').map(row=>row.slice(0,6)));
assert.deepEqual(imported(wgFixture,legacyResidents).leases,wgFixture.leases);
const edit=workbook(fixture);
edit.get('Objekte')[1][4]='Lübeck';
edit.get('Einheiten')[1][10]='200,25';
edit.get('Einheiten')[1][11]='Nein';
edit.get('Heizung und Warmwasser')[1][6]='Neue Notiz';
edit.get('Zähler')[1][5]='0001';
edit.get('Zählerstände')[2][4]='2025-02-01';
edit.get('Zählerstände')[2][5]='21,25';
edit.get('Kontakte')[3][2]='Anne';
edit.get('Kontakte')[3][19]='ERP Nord';
edit.get('Kontakte')[3][20]='0007';
edit.get('Kontaktnotizen')[3][1]='Neu';
edit.get('Mietkonditionen')[2][1]='2025-02-01';
edit.get('Mietkonditionen')[2][2]='600.25';
edit.get('Verteilerschlüssel')[1][5]='meter';
edit.get('Einstellungen').find(row=>row[1]===custom)[4]='Ja';
const result=imported(fixture,edit);
assert.equal(result.objects[0].fields.propertyCity,'Lübeck');
assert.equal(result.units[0].annualPropertyTax,'200,25');
assert.equal(result.units[0].balcony,false);
assert.equal(result.objects[0].heatingMaster.note,'Neue Notiz');
assert.equal(result.objects[0].meters[0].number,'0001');
assert.equal(result.objects[0].meters[0].readings[1].date,'2025-02-01');
assert.equal(result.objects[0].meters[0].readings[1].value,'21.25');
assert.equal(result.contacts[2][1],'Anne');
assert.deepEqual(result.contacts[2][15],{source:'ERP Nord',number:'0007'});
assert.equal(workbook(result).get('Kontakte')[3][20],'0007');
assert.equal(result.contacts[2][14],'Neu');
assert.equal(result.masterImportIdentity.contacts[2][1],'Anna');
assert.equal(result.leases[0].periods[1].validFrom,'2025-02-01');
assert.equal(result.leases[0].periods[1].coldRent,'600.25');
assert.equal(result.objects[0].timeMapping['umlagefaehig|wasser'],'meter');
assert.equal(result.heatingCatalog.meters.find(v=>v.id===custom).active,true);
assert.equal(result.units[0].meters[0].number,'002');
const bad=(sheet,change,pattern)=>{const rows=workbook(fixture);change(rows.get(sheet));assert.throws(()=>imported(fixture,rows),pattern);};
bad('Zähler',r=>r[1][3]='foreign',/Kennung/);
bad('Zähler',r=>r.push([...r[1]]),/Doppelte Zeile/);
bad('Zählerstände',r=>r[2][4]='2024-01-01',/doppelte Ablesung/i);
bad('Zählerstände',r=>r[1][5]='-2',/Ungültige Zahl/);
bad('Einheiten',r=>r[1][1]='other',/Kennungen/);
bad('Kontakte',r=>r[1][1]='Mieter/in',/Kennungen/);
bad('Objekte',r=>r[1][9]='2',/Kontaktrolle/);
bad('Einstellungen',r=>r.find(row=>row[1]==='meter-cold-water')[3]='["Liter"]',/Ungültige Heizungs/);
const missing=workbook(fixture);missing.delete('Zähler');missing.get('Zählerstände').splice(1,1);
const kept=imported(fixture,missing);assert.deepEqual(kept.objects[0].meters,fixture.objects[0].meters,'Missing rows and tabs never delete data');
const old=workbook(fixture);for(const n of ['Heizung und Warmwasser','Zählerstände','Verteilerschlüssel'])old.set(n,old.get(n).map(r=>r.slice(0,-1)));old.set('Kontakte',old.get('Kontakte').map(row=>row.slice(0,19)));old.delete('Mietverhältnisse');old.delete('Mietkonditionen');
const previous=imported(fixture,old);delete previous.masterImportIdentity;assert.deepEqual(previous,fixture);
assert.deepEqual(imported(fixture,new Map()),fixture,'Legacy recovery-only file');
const withReadingIds=structuredClone(fixture);
const readingId='47d3fea1-fda1-4f20-8ba5-b49652a949d3';
withReadingIds.objects[0].meters[0].readings[1].id=readingId;
const roundTrip=workbook(withReadingIds);
const readingRows=roundTrip.get('Zählerstände');
assert.equal(readingRows[2][8],'');
assert.equal(readingRows[2][9],readingId);
readingRows[2][4]='2025-02-01';
const movedReading=imported(withReadingIds,roundTrip).objects[0].meters[0].readings[1];
assert.equal(movedReading.id,readingId);
assert.equal(movedReading.date,'2025-02-01');
readingRows[2][9]='unknown-id';
assert.throws(()=>imported(withReadingIds,roundTrip),/Kennung/);
const duplicateReadingId=structuredClone(withReadingIds);
duplicateReadingId.objects[0].meters[0].readings[0].id=readingId;
assert.throws(()=>api.validateMasterExtensions(duplicateReadingId.objects,duplicateReadingId.units),/doppelte Ablesung-ID/);
const oldReadings=workbook(fixture);
oldReadings.set('Zählerstände',oldReadings.get('Zählerstände').map(row=>row.slice(0,8)));
const fromEightColumns=imported(fixture,oldReadings);
delete fromEightColumns.masterImportIdentity;
assert.deepEqual(fromEightColumns,fixture);
const previousMeter=withReadingIds.objects[0].meters[0];
const fromLegacy=fixture.objects[0].meters[0];
const generate=()=> '3ca4f604-734a-4b39-a0c5-befa121c3612';
const restore=(record,previous)=>api.restoreWorkbookMeterReadings([record],previous,generate)[0];
assert.equal(restore(fromLegacy,[previousMeter]).readings[1].id,readingId);
assert.equal(restore({...previousMeter,readings:[movedReading]},[previousMeter]).readings[0].id,readingId);
assert.notEqual(restore({...previousMeter,readings:[movedReading]},[]).readings[0].id,readingId);
assert.throws(()=>restore({...previousMeter,readings:[movedReading,{...movedReading,id:undefined,date:'2025-01-01'}]},[previousMeter]),/denselben Zählerstand/);
const withTermId=structuredClone(fixture);
const termId='a40820a8-7717-4e51-9079-c51e6c1a669b';
withTermId.leases[0].periods[1].id=termId;
const termWorkbook=workbook(withTermId);
const termRow=termWorkbook.get('Mietkonditionen')[2];
assert.equal(termRow[5],'');
assert.equal(termRow[6],termId);
termRow[1]='2025-03-01';
const movedTerm=imported(withTermId,termWorkbook).leases[0].periods[1];
assert.equal(movedTerm.validFrom,'2025-03-01');
assert.equal(movedTerm.id,termId);
termRow[6]='unknown-term';
assert.throws(()=>imported(withTermId,termWorkbook),/Kennung/);
const oldTerms=workbook(fixture);
oldTerms.set('Mietkonditionen',oldTerms.get('Mietkonditionen').map(r=>r.slice(0,6)));
const withoutTermIds=imported(fixture,oldTerms);
delete withoutTermIds.masterImportIdentity;
assert.deepEqual(withoutTermIds,fixture);
const reconcileTerms=(terms,previous)=>api.restoreWorkbookDatedRecords(terms,previous,'validFrom',generate,'Doppelte Mietkondition.');
assert.equal(reconcileTerms([movedTerm],withTermId.leases[0].periods)[0].id,termId);
assert.equal(reconcileTerms([movedTerm],[])[0].id,generate());
const legacyTerm=fixture.leases[0].periods[1];
assert.equal(reconcileTerms([legacyTerm],withTermId.leases[0].periods)[0].id,termId);
const withContactIds=structuredClone(fixture);
const ids=['cf801ddd-3c72-475c-a437-bce2aaf962d1','70f536ed-8117-44b2-8097-6eb8dd28fe43','0a032944-60ba-4683-b5b9-121bd8a262e3'];
withContactIds.contacts=Object.fromEntries(withContactIds.contacts.map((person,index)=>[ids[index],person]));
withContactIds.objects[0].fields.objectLandlord=ids[0];
withContactIds.objects[0].fields.objectManager=ids[1];
withContactIds.units[0].tenant=ids[2];
withContactIds.leases[0].tenantId=ids[2];
const identifiedContactWorkbook=workbook(withContactIds);
assert.equal(identifiedContactWorkbook.get('Kontakte')[3][0],ids[2]);
assert.equal(identifiedContactWorkbook.get('Mietverhältnisse')[1][2],ids[2]);
identifiedContactWorkbook.get('Kontakte')[3][2]='Anne';
const identifiedResult=imported(withContactIds,identifiedContactWorkbook);
assert.equal(identifiedResult.leases[0].tenantId,ids[2]);
assert.equal(identifiedResult.contacts[ids[2]][1],'Anne');
const standard=api.standardHeatingCatalog();
assert.equal(api.mergeMasterCatalog(standard,catalog).heating[0].label,standard.heating[0].label);
assert.equal(api.mergeMasterCatalog(standard,catalog,true).heating[0].label,'Gas individuell');
assert.equal(api.mergeMasterCatalog(standard,catalog).meters.find(v=>v.id===custom).active,false);
assert.deepEqual(api.removeRetiredPropertyFields({id:'o',heating:{enabled:true},heatingPeriods:{2025:{}},heatingMaster:fixture.objects[0].heatingMaster}),{id:'o',heatingMaster:fixture.objects[0].heatingMaster});
const sparse=api.masterContactTab([['Mieter/in','Kurz']]);
assert.equal(sparse.rows[0].length,sparse.headers.length);
console.log('PASS: master workbook unchanged round-trip, edited fields, meter/date/ID integrity, legacy formats, catalog merge and heating-cost exclusion.');

const unitWithLegacy={id:'u',tenant:'t',heating:{enabled:true},heatingPeriods:{2025:{}},wealthBasis:{value:1},area:'60'};
assert.deepEqual(api.canonicalActiveUnit(unitWithLegacy,[{unitId:'u',tenantId:'t'}]),{id:'u',area:'60'});
assert.deepEqual(api.canonicalActiveUnit(unitWithLegacy,[{unitId:'other',tenantId:'t'}]),{id:'u',tenant:'t',area:'60'},'An unresolved legacy association is not silently discarded.');
assert.deepEqual(api.canonicalActiveUnit({id:'u',tenant:''},[]),{id:'u'});
assert.deepEqual(unitWithLegacy,{id:'u',tenant:'t',heating:{enabled:true},heatingPeriods:{2025:{}},wealthBasis:{value:1},area:'60'},'Original record / historical snapshots remain untouched.');

// These hashes were generated with the previous inline XLSX/ZIP writer.
// Its byte format, UTF-8 filenames and embedded PDF bytes must not change.
(async()=>{
 const {createHash}=require('node:crypto');
 const {buildWorkbook,xZip,readZip}=require('../assets/settlement-workbook.js');
 const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
 const xlsx=buildWorkbook('Test.xlsx',['A','B'],[['Gruppe',2,'345678']],[[13,'A & B < Ü']],['Hinweis'],[{name:'Köln',headers:['a','b'],rows:[['Müller','0']]}]).blob;
 assert.equal(hash(Buffer.from(await xlsx.arrayBuffer())),'b64ac768aa4037f0a07a783b2abf235057e4dd8f65e5d13dfb06ba5a12ca28c8');
 const file=xZip({'ä.pdf':Uint8Array.of(1,2,3),'Manifest.json':'{"a":1}'},'application/zip');
 assert.equal(hash(Buffer.from(await file.arrayBuffer())),'88456d42143bf131683d1407a551a8aa1ea4623b0a0294cfe573927f90618a67');
 const unpacked=await readZip(file,true);
 assert.deepEqual(unpacked.bytes('ä.pdf'),Uint8Array.of(1,2,3));
 assert.equal(await unpacked.read('Manifest.json'),'{"a":1}');
 await assert.rejects(readZip(new Blob([Uint8Array.of(1,2,3)]),true),/ZIP-Datei/);
 const {deflateRawSync}=require('node:zlib');
 const archiveWithSize=async(payload,declaredRawSize,method,badChecksum=false)=>{
  const stored=method===8?deflateRawSync(payload):payload;
  const bytes=new Uint8Array(await xZip({'test.xml':stored}).arrayBuffer()),view=new DataView(bytes.buffer);
  const central=view.getUint32(bytes.length-22+16,true);
  // Correct CRC32 of uncompressed payload from known-good independent writer path.
  const uncompressed=new DataView(await xZip({'test.xml':payload}).arrayBuffer());
  const checksum=uncompressed.getUint32(14,true)^(badChecksum?1:0);
  view.setUint32(14,checksum>>>0,true);view.setUint32(central+16,checksum>>>0,true);
  view.setUint16(8,method,true);view.setUint16(central+10,method,true);
  view.setUint32(22,declaredRawSize,true);view.setUint32(central+24,declaredRawSize,true);
  return new Blob([bytes]);
 };
 const content=Buffer.from('Müller – gültige UTF-8-Daten');
 const compressed=await readZip(await archiveWithSize(content,content.length,8));
 assert.equal(await compressed.read('test.xml'),content.toString(),'Gültige DEFLATE-XLSX-Inhalte unverändert lesbar.');
 const badCompressed=await readZip(await archiveWithSize(content,content.length,8,true));
 await assert.rejects(badCompressed.read('test.xml'),/Ungültige ZIP-Prüfsumme/);
 // Flip a stored PDF byte while retaining its exported CRC and size. Neither
 // ZIP version nor document type may bypass the reader's integrity check.
 const corruptedPdf=new Uint8Array(await xZip({'PDFs/1.pdf':'%PDF-1.4 fixture 1'},'application/zip').arrayBuffer());
 const pdfView=new DataView(corruptedPdf.buffer),pdfAt=30+pdfView.getUint16(26,true)+pdfView.getUint16(28,true);
 corruptedPdf[pdfAt+'%PDF-1.4 fixture '.length]='2'.charCodeAt(0);
 await assert.rejects(readZip(new Blob([corruptedPdf]),true),/Ungültige ZIP-Prüfsumme/);
 const tooSmall=await readZip(await archiveWithSize(content,1,8));
 await assert.rejects(tooSmall.read('test.xml'),/Ungültige entpackte Größe/);
 const tooLarge=await readZip(await archiveWithSize(content,content.length+1,8));
 await assert.rejects(tooLarge.read('test.xml'),/Ungültige entpackte Größe/);
 await assert.rejects(readZip(await archiveWithSize(content,1,0)),/Ungültiger ZIP-Dateibestandteil/);
 const forgedBomb=await readZip(await archiveWithSize(Buffer.alloc(20_000_001,97),1,8));
 await assert.rejects(forgedBomb.read('test.xml'),/Ungültige entpackte Größe/);
 assert.throws(()=>buildWorkbook('Zu-gross.xlsx',['Beispiel'],[['Daten',1,'344B65']],[],[],[{name:'Archiv',headers:['Daten'],rows:Array.from({length:1100},()=>['x'.repeat(10000)])}]),/Importgrenze von 10 MB/);
 console.log('PASS: extracted workbook/ZIP bytes unchanged, valid compression, bounded decoding, exact sizes and CRC32, oversized Excel export rejected.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Financing history shares the same workbook and validation path.
require("./test_loan_history_workbook.cjs");

// The visible WG and tenancy sheets expose their business fields without
// changing the technical snapshot/identity format.
const visible=workbook(amended);
assert.equal(visible.get('Objekte')[0][11],'WG-Objekt');
assert.equal(visible.get('Objekte')[1][11],'Ja');
assert.equal(visible.get('Einheiten')[0][14],'WG-Einheit');
assert.equal(visible.get('Einheiten')[1][14],'Nein');
assert.equal(visible.get('Mietverhältnisse')[1][7],'Anna Beispiel');
assert.equal(visible.get('Mietkonditionen')[1][7],'Anna Beispiel');
assert.equal(visible.get('Bewohnerzuordnungen')[1][11],'Max Beispiel');
assert.equal(visible.get('Bewohnerzuordnungen')[1][12],'Anna Beispiel');
assert.equal(visible.get('Untermietkonditionen')[1][7],'Max Beispiel');
visible.get('Objekte')[1][11]='Nein';visible.get('Einheiten')[1][14]='Ja';
const changedWg=imported(amended,visible);assert.equal(changedWg.objects[0].wg,false);assert.equal(changedWg.units[0].wg,true);
const previousVisible=workbook(amended);
for(const [sheet,width] of Object.entries({Objekte:11,Einheiten:14,Mietverhältnisse:7,Mietkonditionen:7,Bewohnerzuordnungen:11,Untermietkonditionen:7}))previousVisible.set(sheet,previousVisible.get(sheet).map(row=>row.slice(0,width)));
const legacyVisible=imported(amended,previousVisible);delete legacyVisible.masterImportIdentity;
assert.deepEqual(legacyVisible,amended);
const missingVisible=workbook(amended);missingVisible.get('Objekte').splice(1);missingVisible.get('Bewohnerzuordnungen').splice(1);
const missingResult=imported(amended,missingVisible);delete missingResult.masterImportIdentity;
assert.deepEqual(missingResult,amended);
console.log('PASS: visible WG flags and named tenancy relations, edits, missing rows, legacy sheet widths.');
