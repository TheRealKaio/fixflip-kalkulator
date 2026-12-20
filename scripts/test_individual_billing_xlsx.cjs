'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const section=(a,b)=>{const at=source.indexOf(a),end=source.indexOf(b,at+a.length);assert.ok(at>=0&&end>at,a);return source.slice(at,end);};
const parse=vm.runInNewContext([
 section('    const standardSections=','    // User-defined defaults'),
 section('    function normalizedLabel(','    function pdfTextLines('),
 'const dayMs=86400000;', 
 section('function dateDay(s)','\n'),
 section('function importDate(v)','    function importNumber('),
 section('const allocationKeys=','\n'),
 section('    function parseIndividualBillingSheets(', '    function reportBillingExcelStatus('),'parseIndividualBillingSheets'
].join('\n'));
const _meta=['Objektkennung','Einheitenkennung','Abrechnungsbeginn','Abrechnungsende','Verwendung'];
const _cost=['Kostengruppe','Position','Verteilerschlüssel','Gesamtbetrag','Gesamtverteiler','Ihr Anteil','Ihr Betrag'];
const meta=['OBJ-001','WE-001','01.01.2025','2025-12-31','Mieterabrechnung'];
const ul='Umlagefähige Kosten',nl='Nicht umlagefähige Kosten',rl='Zuführung zur Rücklage';
function workbook(positions,metadata=[meta],metaHead=_meta,costHead=_cost){
 return new Map([['Abrechnung',[metaHead,...metadata]],['Positionen',[costHead,...positions]]]);
}
let good=parse(workbook([
 [ul,'Wasser','MEA','3.600,00',10000,833,299.88],
 [ul,'Hausmeister','MEA',2400,10000,833,'199,92'],
 [nl,'Verwaltervergütung','Direktzuordnung','349,86','','','0'],
 [rl,'Zuführung zur Rücklage','MEA',3000,10000,833,''],
]));
assert.deepEqual([...good.errors],[]);
assert.equal(good.billing.mode,'tenant');
assert.equal(good.billing.start,'2025-01-01');
assert.equal(good.billing.rows[0][1][5],'299,88');
assert.equal(good.billing.rows[2][1][5],'0');
assert.equal(good.billing.rows[2][3].directImported,true);
assert.equal(good.billing.rows[3][0],'ruecklage');
assert.equal(good.billing.rows[3][1][0],'Zuführung zur Erhaltungsrücklage');
assert.equal(good.billing.rows[3][1][5],'249,90');
assert.equal(good.billing.rows[3][3].basis,'unit');
assert.equal(good.billing.rows[3][3].manualFields.join(','),'base,share');
good=parse(workbook([[ul,'Grundsteuer','MEA',-10,3,2,'']],[[...meta.slice(0,4),'']]));
assert.deepEqual([...good.errors],[]);
assert.equal(good.billing.mode,'weg');
assert.equal(good.billing.rows[0][1][5],'-6,67');
good=parse(workbook([[ul,'Gebäudereinigung','MEA',0,10000,0,'']]));
assert.deepEqual([...good.errors],[]);
assert.equal(good.billing.rows[0][1][5],'0,00');
good=parse(workbook([[ul,'Gebäudereinigung','MEA',20,'','',12]]));
assert.deepEqual([...good.errors],[]);
assert.equal(good.billing.rows[0][1][5],'12');
const badRow=Object.assign([ul,'Hausmeister','MEA','ca. 250 €',0,12,'abc'],{excelRow:8});
const bad=parse(workbook([
 badRow,
 [nl,'Hausmeisterdienst','MEA',150,12,17,100],
 [rl,'Rücklagenbestand','unbekannt',12,'','',''],
 [ul,'Einzahlung in die Rücklage','MEA',150,100,10,49],
 [rl,'Zuführung zur Erhaltungsrücklage','Direktzuordnung',12,3,1,''],
 [ul,'Gesamtsumme','MEA',200,100,10,20],
],[['','WE-1','2025-02-30','2024-01-01','falsch'],meta]));
const problem=(sheet,line,field)=>bad.errors.some(e=>e.sheet===sheet&&e.line===line&&e.field===field);
assert.ok(problem('Abrechnung',2,'Objektkennung'));
assert.ok(problem('Abrechnung',2,'Abrechnungsbeginn'));
assert.ok(problem('Abrechnung',2,'Verwendung'));
assert.ok(problem('Abrechnung',3,'Abrechnung'));
assert.ok(problem('Positionen',8,'Gesamtbetrag'));
assert.ok(problem('Positionen',8,'Gesamtverteiler'));
assert.ok(problem('Positionen',8,'Ihr Betrag'));
assert.ok(problem('Positionen',4,'Position'));
assert.ok(problem('Positionen',4,'Verteilerschlüssel'));
assert.ok(problem('Positionen',5,'Kostengruppe'));
assert.ok(problem('Positionen',5,'Ihr Betrag'));
assert.ok(problem('Positionen',6,'Ihr Betrag'));
assert.ok(problem('Positionen',7,'Position'));
assert.equal(bad.billing.rows.length,0);
const missing=parse(workbook([[ul,'Gebäudereinigung','MEA',0,10000,0,'']],undefined,['Einheitenkennung','Einheitenkennung'],['Position']));
assert.ok(missing.errors.some(e=>e.line===1&&e.field==='Objektkennung'));
assert.ok(missing.errors.some(e=>e.line===1&&e.field==='Einheitenkennung'&&e.message.includes('mehrfach')));
assert.ok(missing.errors.some(e=>e.line===1&&e.field==='Gesamtbetrag'));
const alias=parse(workbook([[rl,'Zuführung zur Rücklage','MEA',100,10,1,10],[rl,'Einzahlung in die Rücklage','MEA',100,10,1,10]]));
assert.ok(alias.errors.some(e=>e.line===3&&e.field==='Position'&&e.message.includes('Zeile 2')));
const amountCheck=parse(workbook([[ul,'Wasser','MEA','1.200,00',1000,'833,2345','999,89']]));
assert.equal(amountCheck.errors.length,0,'0.01 difference after rounding is allowed');
console.log('Full XLSX cost parser: valid, signed and zero values, physical coordinates, multiple errors, aliases, duplicates, unknown headings, and cent tolerance.');
if(process.argv[3]){
 const real=parse(new Map(JSON.parse(fs.readFileSync(process.argv[3],'utf8'))));
 assert.deepEqual([...real.errors],[]);
 assert.equal(real.billing.rows.length,4);
 assert.equal(real.billing.objectId,'OBJ-001');
 assert.equal(real.billing.unitId,'WE-001');
 assert.equal(real.billing.mode,'weg');
 assert.equal(real.billing.rows[3][0],'ruecklage');
 console.log('The actual generated Excel template parses into the expected four rows.');
}
