'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
new Function(source);
const slice=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i,a);return source.slice(i,j);};
const line=needle=>{const result=source.split('\n').find(l=>l.includes(needle));assert.ok(result,needle);return result;};
const helpers=[
 slice('  const heatingCatalogTemplates =','  // End heating catalog v1.'),
 line('function germanMoney(value)'),
 line('function parseGermanNumber(value)'),
 line('function validReviewNumber(value)'),
 line('function dateDay(s)'),
 slice('    function importDate(v){','    const importFile='),
 slice('    function exportNumber(value','    function exportAddress'),
 slice('    function formatAnnualPropertyTax(value){','    unitPropertyTax.addEventListener'),
 line('const allocationKeys='),
 slice('    function restoreTab(name,data)','    // Financing workbook v1:'),
 slice('    // Master detail sheets and their importer','    // End master workbook detail sheets.')
].join('\n');
const factory=new Function('structuredClone','const dayMs=86400000,contactFields=Array(12),companyIndex=13,contactNoteIndex=14;\n'+helpers+
 '\nreturn {standardHeatingCatalog,extendedMasterTabs,masterContactTab,importExtendedMasterTabs,mergeMasterCatalog,validateMasterExtensions,masterWorkbookRecord,restoreTab,readRestoreTab};');
const api=factory(structuredClone);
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
const workbook=data=>new Map([api.masterContactTab(data.contacts),...api.extendedMasterTabs(data.objects,data.units,data.contacts,data.heatingCatalog,data.leases),api.restoreTab('ImmoCheck-Stammdaten',data)].map(t=>[t.name,[t.headers,...t.rows].map(row=>Array.from(row,v=>String(v??'')))]));
const imported=(data,sheets)=>api.importExtendedMasterTabs(api.readRestoreTab(sheets.get('ImmoCheck-Stammdaten')||[api.restoreTab('ImmoCheck-Stammdaten',data).headers,...api.restoreTab('ImmoCheck-Stammdaten',data).rows],'ImmoCheck-Stammdaten'),sheets);
const clean=imported(fixture,workbook(fixture));
delete clean.masterImportIdentity;
assert.deepEqual(clean,fixture,'Unedited workbook round-trip must preserve every field and exact data type');
const edit=workbook(fixture);
edit.get('Objekte')[1][4]='Lübeck';
edit.get('Einheiten')[1][10]='200,25';
edit.get('Einheiten')[1][11]='Nein';
edit.get('Heizung und Warmwasser')[1][6]='Neue Notiz';
edit.get('Zähler')[1][5]='0001';
edit.get('Zählerstände')[2][4]='2025-02-01';
edit.get('Zählerstände')[2][5]='21,25';
edit.get('Kontakte')[3][2]='Anne';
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
const old=workbook(fixture);for(const n of ['Heizung und Warmwasser','Zählerstände','Verteilerschlüssel'])old.set(n,old.get(n).map(r=>r.slice(0,-1)));old.delete('Mietverhältnisse');old.delete('Mietkonditionen');
const previous=imported(fixture,old);delete previous.masterImportIdentity;assert.deepEqual(previous,fixture);
assert.deepEqual(imported(fixture,new Map()),fixture,'Legacy recovery-only file');
const standard=api.standardHeatingCatalog();
assert.equal(api.mergeMasterCatalog(standard,catalog).heating[0].label,standard.heating[0].label);
assert.equal(api.mergeMasterCatalog(standard,catalog,true).heating[0].label,'Gas individuell');
assert.equal(api.mergeMasterCatalog(standard,catalog).meters.find(v=>v.id===custom).active,false);
assert.deepEqual(api.masterWorkbookRecord({id:'o',heating:{enabled:true},heatingPeriods:{2025:{}},heatingMaster:fixture.objects[0].heatingMaster}),{id:'o',heatingMaster:fixture.objects[0].heatingMaster});
const sparse=api.masterContactTab([['Mieter/in','Kurz']]);
assert.equal(sparse.rows[0].length,sparse.headers.length);
console.log('PASS: master workbook unchanged round-trip, edited fields, meter/date/ID integrity, legacy formats, catalog merge and heating-cost exclusion.');
