'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/nebenkostenabrechnung.js', 'utf8');
function section(start, end) {
 const begin = source.indexOf(start);
 const stop = source.indexOf(end, begin + start.length);
 assert.ok(begin >= 0 && stop > begin, start);
 return source.slice(begin, stop);
}
const api = vm.runInNewContext([
 section('    const standardSections=', '    // User-defined defaults'),
 section('    function parseGermanNumber(', '\n'),
 section('function germanMoney(value)', '\n'),
 section('    function normalizedLabel(', '    function pdfTextLines('),
 section('    function importDate(', '    function importNumber('),
 section('    function dateDay(', '\n'),
 'const dayMs=86400000;',
 section('    function preferOcrQuality(', '    const paddleEnginePromises=new Map();'),
 section('    function ocrSpatialBoxes(', '    function structuredWegTable('),
 section('    function ocrRowIdentity(', '    function recoverVerifiedSectionRows('),
 '({referenceWegDocument,reconcileOcrReadings,annualMonthlyRefundEvidence,reconcileAnnualMonthlyRows,extractRows,assessOcrText,reconcileOcrSections,reconcileOcrArithmetic,readIndividualEconomicPlan,ocrReadingReady,economicPlanMonthlyTotals,actualCostSuggestion,classifyImportedCostRow,separateReserveEvidence,annualMonthlyRows,importedActualCostTotals,preferOcrQuality,ocrBatchConflict,ocrConfirmedDocumentSignature})'
].join('\n'));
// Source identity is checked before any rows or new master records are imported.
{
 const {ocrBatchConflict:conflict,ocrConfirmedDocumentSignature:signature}=api;
 const page=(heading,object,unit,cost='Hausmeister 100,00 €')=>[heading,'Objekt: '+object,'Einheit: '+unit,'Umlagefähige Kosten',cost].join('\n');
 const inspect=(...texts)=>conflict(texts.map((text,index)=>({text,index})));
 const a=page('Einzelabrechnung 2025','Musterweg 1, 20095 Hamburg','01');
 assert.match(inspect(a,page('Einzelabrechnung 2025','Musterweg 2, 20095 Hamburg','01')),/Objekte/);
 assert.match(inspect(a,page('Einzelabrechnung 2025','Musterweg 1, 10115 Berlin','01')),/Objekte/);
 assert.match(inspect(a,page('Einzelabrechnung 2024','Musterweg 1, 20095 Hamburg','01')),/Abrechnungszeiträume/);
 assert.match(inspect(a,page('Einzelabrechnung 2025','Musterweg 1, 20095 Hamburg','02')),/Wohnungsangaben/);
 assert.match(inspect(a+'\nAbrechnungszeitraum: 01.01.2025 - 30.06.2025',a+'\nAbrechnungsperiode: 01.07.2025 bis 31.12.2025'),/Abrechnungszeiträume/);
 assert.match(inspect(a+'\nAbrechnungszeitraum: 01.01.2024 - 31.12.2024'),/Abrechnungszeiträume/);
 assert.match(inspect(a,a.replace(/\n/g,'\r\n')),/mehrfach/);
 assert.equal(inspect(a,page('Einzelabrechnung 2025','Musterweg 1','01','Gartenpflege 120,00 €')),'');
 assert.equal(inspect(a,'Nicht umlagefähige Kosten\nVerwaltervergütung 200,00 €'),'');
 assert.equal(inspect(a+'\nVertragsnummer: 987'),'');
 assert.equal(inspect(a+'\nAbrechnungszeitraum: 01.07.2024 - 30.06.2025'),'');
 const rows=[{name:'Hausmeister',key:'Direktzuordnung',block:'umlagefaehig',total:'100,00',share:'100,00'}];
 const confirmed={checked:1,issues:[]};
 assert.ok(signature(rows,confirmed));
 assert.equal(signature(rows,confirmed),signature(rows.map(row=>({...row,unused:'other OCR'})),confirmed));
 assert.notEqual(signature(rows,confirmed),signature(rows.map(row=>({...row,share:'90,00'})),confirmed));
 assert.equal(signature(rows,{checked:0,issues:[]}), '');
 assert.equal(signature(rows,{checked:1,issues:['Summenabweichung']}),'');
 console.log('OCR batch guard passed: mixed objects, units, periods, repeated pages, verified duplicate tables and valid continuations.');
}
function run() {
 const {extractRows,assessOcrText,reconcileOcrSections,reconcileOcrArithmetic} = api;
   const reference = [
    'Wohngeldeinzelabrechnung',
    'Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag',
    'Einnahmen',
    'Waschgeld -10,00 € MEA 100,0000 9,0000 -0,90 €',
    'Zwischensumme -10,00 € -0,90 €',
    'Umlagefähige Kosten',
    'Hausmeister 714,61 € MEA 10.000,0000 73,0000 5,22 €',
    'Hausstrom 100,00 € Wohnflache Hs, 2–4 100,0000 0,0000 0,00 €',
    'Hausstrom 200,00 € Wohnfäche Hs. 6–8 100,0000 0,0000 0,00 €',
    'Zwischensumme 1.014,61 € 5,22 €',
    'Summe 1.004,61 € 4,32 €'
   ].join('\n');
   const damaged = reference.replace('9,0000 -0,90 €', '9,0000 0,90 €')
    .replace('10.000,0000 73,0000 5,22 €', '10,000,0000 73,0000 522 €');
   const rows = extractRows(damaged);
   const references = assessOcrText(damaged).references;
   const reading = text => ({model:'PaddleOCR Tiny',rows:extractRows(text),references:assessOcrText(text).references});
   const corrected = reconcileOcrSections(rows,references,[reading(reference)]);
   const switched = reference.replace('Hs, 2–4','Hs, 12–14');
   const scopeConflict = reconcileOcrSections(rows,references,[reading(switched)]);
   const disputed = reference.replace('100,0000 0,0000 0,00 €','100,0000 0,0000 1,00 €')
    .replace('73,0000 5,22 €','73,0000 4,22 €');
   const unclear = reconcileOcrSections(rows,references,[reading(reference),reading(disputed)]);
   const arithmetic = reconcileOcrArithmetic(rows,references);
   return {corrected,scopeConflict,unclear,arithmetic,verification:assessOcrText(damaged,[],corrected.rows)};
}
function verifyReconciliation(){
  const result=JSON.parse(JSON.stringify(run()));
  assert.equal(result.corrected.rows.length,4);
  assert.deepEqual(result.corrected.rows.map(row => row.share), ['-0,90','5,22','0,00','0,00']);
  assert.equal(result.corrected.rows[1].base,'10.000,0000');
  assert.deepEqual(result.corrected.corrections.map(change => change.from), ['0,90','522','10,000,0000']);
  assert.ok(result.verification.sections.every(section => section.difference.every(value => value===0)));
  assert.equal(result.scopeConflict.rows[1].share,'');
  assert.equal(result.unclear.rows[1].share,'');
  assert.equal(result.arithmetic.rows[1].share,'5,22');
  console.log('OCR reconciliation passed: signed amounts, missing decimals, malformed basis, zero shares and scope conflicts.');
}
function verifyEconomicPlan(){
 const document=[
  'Einzelwirtschaftsplan 2025',
  'Kostenart Gesamtkosten Umlageschlüssel Basis Anteil Betrag',
  'Wohngeld',
  'Gartenpflege 100,00 €|Anteile 100,00 10,00 10,00 €',
  'Strom Haus 7 50,00 €MEA Hs. 7 100,00 0,00 0,00 €',
  'Verwaltergebühr 200,00 €Anzahl WE 20,00 1,00 10,00 €',
  'Objektbetreuung/Winterdienst 100,00 €Anteile 100,00 10,00 10,00 €',
  'Heizenergie 500,00 €Heizkosten Wirtschaftsplan 500,00 55,00 55,00 €',
  'Summe 950,00 € 85,00 €',
  'Kostenart Gesamtkosten Umlageschlüssel Basis Anteil Betrag',
  'Rücklage',
  'Zuführung Rücklage 100,00 €|Anteile 100,00 10,00] 10,00 €',
  'Summe 100,00 € 10,00 €',
  'Das neue Wohngeld inkl. Rücklage beträgt: 7,92 €'
 ].join('\n');
 const plan=JSON.parse(JSON.stringify(api.readIndividualEconomicPlan(document)));
 assert.equal(plan.rows.length,6);
 for(const raw of ['Malligebühr','mallige Gebühr','Malli Gebühr']){
  const corrected=api.readIndividualEconomicPlan(document.replace('Gartenpflege',raw));
  assert.equal(corrected.rows[0].name,'Müllgebühr');
  assert.equal(corrected.rows[0].rawName,raw);
  assert.equal(corrected.rows[0].status,'Grundsätzlich umlagefähig');
  assert.equal(corrected.rows[0].share,'10,00');
  assert.equal(corrected.issues.length,0);
 }
 for(const raw of ['Müllgebühr','Mahngebühr','Sonstige Gebühr','Malligebühr Verwaltung']){
  const row=api.readIndividualEconomicPlan(document.replace('Gartenpflege',raw)).rows[0];
  assert.equal(row.name,raw);
  assert.equal(row.rawName,undefined);
 }
 const cable=api.readIndividualEconomicPlan(document.replace('Gartenpflege','Kabelfemsehen')).rows[0];
 assert.equal(cable.name,'Kabelfernsehen');
 assert.equal(cable.status,'Nicht umlagefähig');
 for(const name of ['Winterdienst','Strom Haus 7','Wartung Rauchmelder','Rauchwarnmelderwartung','Dachrinnenreinigung','Objektbetreuung/Winterdienst','Grundsteuer','Hauswart']){
  const row=api.readIndividualEconomicPlan(document.replace('Gartenpflege',name)).rows[0];
  assert.equal(row.status,'Grundsätzlich umlagefähig',name);
  if(name!=='Winterdienst'&&name!=='Grundsteuer')assert.ok(row.review,name);
 }
 for(const name of ['Miete Rauchwarnmelder','Rauchmeldermiete','Breitbandkabelgebühren','Sonstige Kosten','Sonstige Betriebskosten','Unbekannt']){
  const row=api.readIndividualEconomicPlan(document.replace('Gartenpflege',name)).rows[0];
  assert.equal(row.status,'Nicht umlagefähig',name);
 }
 assert.deepEqual(plan.rows.map(row=>row.share),['10,00','0,00','10,00','10,00','55,00','10,00']);
 assert.deepEqual(plan.rows.map(row=>row.status),[
  'Grundsätzlich umlagefähig','Grundsätzlich umlagefähig','Nicht umlagefähig','Grundsätzlich umlagefähig','Grundsätzlich umlagefähig','Rücklage'
 ]);
 assert.equal(plan.rows[1].sourceKey,'MEA Hs. 7');
 assert.equal(plan.rows[5].part,'10,00');
 assert.equal(plan.checked,2);
 const totals=()=>JSON.parse(JSON.stringify(api.economicPlanMonthlyTotals(plan)));
 assert.deepEqual(totals(),{allocatable:625,owner:166,pending:0,wohngeld:708,hasReserve:true,reserveMonthly:83,totalMonthly:791,pendingRows:0,difference:0,confirmed:true});
 plan.rows[1].allocatableCents=0;
 plan.rows[3].allocatableCents=600;
 const assigned=totals();
 assert.equal(assigned.pendingRows,0);
 assert.equal(assigned.allocatable+assigned.owner,assigned.totalMonthly);
 assert.equal(assigned.wohngeld,708);
 const actualAmounts=JSON.parse(JSON.stringify(plan));
 actualAmounts.sections[0].expected[1]=296370;
 actualAmounts.sections[1].expected[1]=60955;
 const contribution=api.economicPlanMonthlyTotals(actualAmounts);
 assert.equal(contribution.wohngeld,24698);
 assert.equal(contribution.reserveMonthly,5080);
 assert.equal(contribution.totalMonthly,29778);
 actualAmounts.sections.pop();
 assert.equal(api.economicPlanMonthlyTotals(actualAmounts).totalMonthly,null);
 assert.equal(api.economicPlanMonthlyTotals(actualAmounts).owner,null);
 actualAmounts.rows=actualAmounts.rows.filter(row=>row.section!=='ruecklage');
 assert.equal(api.economicPlanMonthlyTotals(actualAmounts).totalMonthly,24698);


 assert.equal(api.extractRows(document).length,0,'Planwerte dürfen nicht als Ist-Kosten importiert werden');
 assert.ok(api.ocrReadingReady(api.assessOcrText(document)));
 assert.ok(!api.ocrReadingReady(api.assessOcrText(document.replace('950,00 € 85,00','950,00 € 80,00'))));
 assert.ok(!api.ocrReadingReady(api.assessOcrText(document.replace('Summe 100,00 € 10,00 €',''))));
 assert.ok(!api.ocrReadingReady(api.assessOcrText(document,[{text:'85,00',score:0.5}])));
 console.log('Economic plan passed: source columns, zero amounts, classification, reserves, sum checks and OCR fallback.');
}

function verifyAnnualMonthlyImport(){
 const doc=[
 'Abr. Hausgeldvorschüsse 2022',
 'Kostenbezeichnung Gesamtkosten Abr Nach Grundlage Kosten p.a. Kosten p.M',
 'Gartenpfilege 120,00 € qm 10 / 100 12,00 € 1,00 €',
 'Gehwegreinigung 120,00 € qm 10 / 100 12,00 € 1,00 €',
 'Sonstige Kosten 120,00 € qm 10 / 100 12,00 € 1,00 €',
 'Erhaltungsrücklage 120,00 € qm 10 / 100 12,00 € 1,00 €',
 'Reparaturen WEG 3 120,00 € qm',
 'Abwasser 0,00 € qm 10 / 100 – € – €',
 'Gesamtsummen 600,00 € 48,00 € 4,00 €',
 'Ihr zugeführter Anteil zur Erhaltungsrücklage: 12,00 €'
 ].join('\n');
 const rows=api.annualMonthlyRows(doc,[]);
 assert.equal(rows.length,6);
 assert.equal(rows[0].block,'umlagefaehig');
 assert.equal(rows[0].allocationDifference,0);
 const scoped = [
  'Kostenbezeichnung Gesamtkosten Grundlage Kosten p.a. Kosten p.M',
  'Reparaturen WEG 1 101,10 € qm 1 / 10 10,11 € 0,84 €',
  'Reparaturen WEG 2 703,76 € qm 43,14 / 1.896,23 16,01 € 1,33 €',
  'Reparaturen WEG 3 2 310,00 € qm 1 / 10 231,00 € 19,25 €',
  'Allgemeine Reparaturen 50,00 € qm 1 / 10 5,00 € 0,42 €',
  'Rauchwarnmelderprüfung 500,00 € qm 1 / 10 € €',
  'Hausgelderstattung -10,00 € € €',
  'Gesamtsummen 3.654,86 € 262,12 € 21,84 €'
 ].join('\n');
 const scopedRows=api.extractRows(scoped);
 assert.deepEqual(Array.from(scopedRows.slice(0,4),row=>row.name),[
  'Reparaturen WEG 1','Reparaturen WEG 2','Reparaturen WEG 3','Allgemeine Reparaturen'
 ]);
 assert.equal(scopedRows[1].total,'703,76');
 assert.equal(scopedRows[1].allocationDifference,0);
 assert.equal(scopedRows[2].total,'2.310,00');
 assert.equal(scopedRows[4].auditOnly,true);
 assert.equal(scopedRows[5].total,'-10,00');
 assert.equal(scopedRows[5].auditOnly,true);
 const reconciliation=api.assessOcrText(scoped);
 assert.equal(reconciliation.sections[0].difference[0],0);
 assert.equal(reconciliation.sections[0].difference[1],null);
 assert.equal(api.extractRows(scoped.replace('3.654,86','3.664,86'))[5].total,'');
 assert.equal(api.extractRows(scoped.replace('-10,00','10,00'))[5].total,'');
 const wrong=api.annualMonthlyRows(doc.replace('12,00 € 1,00 €','20,00 € 1,67 €'),[])[0];
 assert.equal(wrong.calculatedShare,1200);
 assert.equal(wrong.allocationDifference,800);
 const wrongIssue=api.assessOcrText(doc.replace('12,00 € 1,00 €','20,00 € 1,67 €')).issues.find(issue=>issue.startsWith('Verteilungsrechnung prüfen'));
 assert.match(wrongIssue,/Gartenpfilege.*WEG 120,00.*Gesamtbezugsgröße 100.*Wohnungsbezugsgröße 10.*Differenz 8,00/u);
 const monthlyConflict=api.assessOcrText(scoped.replace('262,12 € 21,84 €','262,12 € 99,00 €'));
 assert.equal(monthlyConflict.sections[0].difference[0],0);
 assert.ok(monthlyConflict.issues.some(issue=>issue.startsWith('Jahres-/Monatsbetrag der Belegsumme')));
 const quality=(delta,rows)=>({valid:true,checked:1,rows,issues:delta?['Summenabweichung all total']:[],sections:[{block:'all',expected:['600,00','48,00'],difference:[delta,null]}]});
 assert.ok(api.preferOcrQuality(quality(0,5),quality(100,10)));
 assert.ok(api.preferOcrQuality(quality(100,5),quality(200,10)));
 assert.ok(!api.preferOcrQuality(quality(200,10),quality(100,5)));
 assert.equal(rows[1].block,'umlagefaehig');
 assert.equal(rows[2].block,'nicht_umlagefaehig');
 assert.equal(rows[3].block,'ruecklage');
 assert.equal(rows[4].auditOnly,true);
 assert.equal(rows[4].share,'');
 assert.equal(rows[5].share,'0,00');
 assert.equal(api.separateReserveEvidence(doc,rows).included,true);
 assert.equal(api.separateReserveEvidence(doc.replace('Ihr zugeführter Anteil','Ihr zugeführter Antell'),rows).included,true);
 const missing=api.annualMonthlyRows(doc.replace('Reparaturen WEG 3 120,00 € qm','Rauchwarnmelder (Prüfung)* 120,00 € qm 10 / 100 € €'),[]);
 assert.equal(missing.length,6);
 assert.equal(missing[4].auditOnly,true);
 assert.equal(missing[4].total,'120,00');
 assert.equal(missing[4].share,'');
 assert.equal(missing[4].block,'umlagefaehig');
 const blankUnit=doc.replace('Reparaturen WEG 3 120,00 € qm','Rauchwarnmelder (Prüfung)* 120,00 € qm 43,14 / 7.754,58 € €');
 const blankRow=api.annualMonthlyRows(blankUnit,[])[4];
 assert.equal(blankRow.total,'120,00');
 assert.equal(blankRow.share,'');
 assert.equal(blankRow.auditOnly,true);
 assert.equal(api.assessOcrText(blankUnit).sections[0].difference[0],0);
 assert.equal(api.assessOcrText(blankUnit).sections[0].difference[1],null);
 const positiveRefund=doc.replace('Gesamtsummen 600,00','Hausgelderstattung 10,00 €\nGesamtsummen 610,00');
 const boxes=[];
 const box=(text,x,y,w)=>boxes.push({text,poly:[[x,y],[x+w,y],[x+w,y+8],[x,y+8]]});
 box('Kostenbezeichnung Gesamtkosten Grundlage Kosten p.a. Kosten p.M',0,10,380);
 for(let i=0;i<3;i++){
  const y=30+i*20;
  box('Testkosten',0,y,60);box('120,00 €',110,y,50);box('qm 10 / 100',175,y,68);
  box('12,00 €',260,y,45);box('1,00 €',325,y,45);
 }
 box('Hausgelderstattung',0,90,90);box('10,00 €',118,90,42);
 box('Gesamtsummen',0,110,100);
 const evidence=api.annualMonthlyRefundEvidence(boxes);
 assert.deepEqual(Array.from(evidence),['10,00']);
 assert.equal(api.extractRows(positiveRefund).at(-1).refundEvidence,true);
 const positive=api.extractRows(positiveRefund,[],evidence);
 assert.equal(positive.at(-1).total,'10,00');
 assert.equal(positive.at(-1).auditOnly,true);
 assert.equal(api.assessOcrText(positiveRefund,[],positive).sections[0].difference[0],0);
 assert.equal(api.extractRows(positiveRefund.replace('610,00','611,00'),[],evidence).at(-1).total,'');
 for(const point of boxes.at(-2).poly)point[0]+=145;
 assert.equal(api.annualMonthlyRefundEvidence(boxes).length,0);
 const merged=boxes.map(item=>({...item,poly:item.poly.map(point=>point.slice())}));
 merged.splice(-3,2,{text:'Hausgelderstattung 10,00 €',poly:[[0,90],[160,90],[160,98],[0,98]]});
 assert.deepEqual(Array.from(api.annualMonthlyRefundEvidence(merged)),['10,00']);
 const combined=[
  'Kostenbezeichnung Gesamtkosten Grundlage Kosten p.a. Kosten p.M',
  'Treppenhausreinigung* Randtext 130,00 € qm 10 / 100 13,00 € 1,08 €',
  'Versicherungen* Randtext 320,00 € qm 10 / 100 12,00 € 1,00 €',
  'Hausgelderstattung 10,00 €',
  'Gesamtsummen 260,00 € 25,00 € 2,08 €'
 ].join('\n');
 const primary=api.extractRows(combined,[],evidence);
 const secondary=api.extractRows(combined.replace(/Treppenhausreinigung[^\n]*\n/u,'').replace('320,00','120,00'),[],evidence);
 const combinedResult=api.reconcileAnnualMonthlyRows(secondary,{all:['260,00','25,00']},[primary]);
 assert.equal(combinedResult.rows.length,3);
 assert.equal(combinedResult.corrections.length,2);
 assert.equal(api.assessOcrText(combined,[],combinedResult.rows).sections[0].difference[0],0);
 assert.equal(api.reconcileAnnualMonthlyRows(secondary,{all:['261,00','25,00']},[primary]).corrections.length,0);
 assert.equal(api.reconcileAnnualMonthlyRows(primary,{all:['260,00','25,00']},[secondary]).rows[1].total,'120,00');
 const missingLabel=combined.replace('Treppenhausreinigung* Randtext ','').replace('320,00','120,00');
 const unmatched=api.extractRows(missingLabel);
 const recovery=api.reconcileAnnualMonthlyRows(unmatched,{all:['260,00','25,00']},[api.extractRows(combined)],missingLabel);
 assert.equal(recovery.rows[0].total,'120,00');
 assert.equal(recovery.rows.at(-1).name,'Gebäudereinigung');
 assert.equal(recovery.rows.at(-1).share,'13,00');
 assert.equal(recovery.rows.find(row=>row.name==='Hausgelderstattung').total,'');
 assert.equal(recovery.resolvedFragments.length,1);
 const spatialRecovery=api.reconcileAnnualMonthlyRows(api.extractRows(missingLabel,[],evidence),
  {all:['260,00','25,00']},[api.extractRows(combined,[],evidence)],missingLabel);
 assert.equal(spatialRecovery.rows.find(row=>row.name==='Hausgelderstattung').total,'10,00');
 assert.equal(spatialRecovery.rows.find(row=>row.name==='Hausgelderstattung').auditOnly,true);
 assert.equal(api.assessOcrText(combined,[],spatialRecovery.rows).sections[0].difference[0],0);

 assert.equal(api.reconcileAnnualMonthlyRows(unmatched,{all:['261,00','25,00']},[api.extractRows(combined)],missingLabel).corrections.length,0);
 assert.equal(api.reconcileAnnualMonthlyRows(unmatched,{all:['260,00','25,00']},[api.extractRows(combined)],missingLabel.replace('1,08 €','1,09 €')).corrections.length,0);
 const annotated=api.extractRows(doc.replace('Gartenpfilege','Treppenhausreinigung* WaM').replace('Gehwegreinigung','Versicherungen* WaM~?h'));
 assert.equal(annotated[0].name,'Gebäudereinigung');
 assert.equal(annotated[1].name,'Versicherungen');
 const refundDoc=doc.replace('Gesamtsummen','Hausgelderstattung -59,44 €\nGesamtsummen');
 const refundRows=api.annualMonthlyRows(refundDoc,[]);
 const refund=refundRows.find(r=>r.refundEvidence);
 assert.ok(refund);
 assert.equal(refund.block,'nicht_umlagefaehig');
 assert.equal(refund.unplacedAmount,'-59,44');
 assert.equal(refund.share,'');
 assert.equal(refund.total,'');
 assert.equal(refund.auditOnly,true);
 assert.equal(api.actualCostSuggestion('Hausgelderstattung',2022).review,undefined);
 assert.equal(api.actualCostSuggestion('Wasser / Abwasser / RWM',2022).status,'Grundsätzlich umlagefähig');
 assert.ok(api.assessOcrText(refundDoc).issues.some(i=>i.includes('Hausgelderstattung: -59,44')));
 assert.equal(api.separateReserveEvidence(doc,rows.filter(r=>r.block!=='ruecklage')).included,false);
 const amounts=api.importedActualCostTotals(rows.filter(r=>!r.auditOnly));
 assert.equal(amounts.total,4800);
 assert.equal(amounts.allocatable,2400);
 assert.equal(amounts.owner,2400);
 for(const name of ['Heizung','Wasser','Hausmeister','Strom','Versicherungen','Gartenpfilege','Gehwegreinigung']){
  assert.equal(api.actualCostSuggestion(name,2022).status,'Grundsätzlich umlagefähig',name);
 }
 for(const name of ['Sonstige Kosten','Kosten, sonstige','Diverse Kosten','Erhaltungsrücklage','Reparaturen','Verwaltervergütung']){
  const result=api.actualCostSuggestion(name,2022);
  assert.equal(result.status,'Nicht umlagefähig',name);
  assert.ok(!result.review,name);
 }
 assert.equal(api.actualCostSuggestion('Kabelgebühren',2022).status,'Grundsätzlich umlagefähig');
 for(const label of ['Wasser / Abwasser / RWM','Hausmeister','Strom','Versicherungen']){
  assert.equal(api.actualCostSuggestion(label,2024).status,'Grundsätzlich umlagefähig');
  assert.ok(api.actualCostSuggestion(label,2024).review);
 }
 const cable=api.classifyImportedCostRow({name:'Kabelgebühren',block:'umlagefaehig',total:'100,00'},2024);
 assert.equal(cable.block,'nicht_umlagefaehig');
 assert.equal(cable.total,'100,00');
 assert.match(cable.allocationReview,/Beleggruppe weicht/u);
 const owner=api.classifyImportedCostRow({name:'Hausmeister',block:'nicht_umlagefaehig'},2024);
 assert.equal(owner.block,'nicht_umlagefaehig');
 assert.match(owner.allocationReview,/Beleggruppe weicht/u);
 const water=api.classifyImportedCostRow({name:'Wasser / Abwasser / RWM',key:'Direktzuordnung',external:true},2024);
 assert.equal(water.block,'umlagefaehig');
 assert.equal(water.key,'Direktzuordnung');
 assert.equal(api.actualCostSuggestion('Kabelgebühren',2024).status,'Nicht umlagefähig');
 assert.match(api.actualCostSuggestion('Kabelgebühren',2024).review,/belegten umlagefähigen Anteil bis zum 30. Juni 2024/u);
 assert.equal(api.actualCostSuggestion('Kabelgebühren',2025).status,'Nicht umlagefähig');
 for(const provider of ['Brunata','Brunata Metrona','Kalo','Techem','ista','Minol','Metrona','Abrechnung Minol','lt. Techem','gemäß externer Heizkostenabrechnung Techem','Innotec','Externer Messdienstleister','Externe Verbrauchsabrechnung']){
  const row=api.annualMonthlyRows(doc.replace('Gartenpfilege 120,00 € qm 10 / 100','Heizung 120,00 € '+provider),[])[0];
  assert.equal(row.external,true,provider);
  assert.equal(row.key,'Direktzuordnung',provider);
  assert.equal(row.share,'12,00',provider);
 }
 const unknown=api.annualMonthlyRows(doc.replace('qm 10 / 100','Brunata Wohnfläche 10 / 100'),[])[0];
 assert.equal(unknown.external,false);
 const proposed=api.annualMonthlyRows(doc.replace('qm 10 / 100','laut Abrechnung Beispieldienst'),[])[0];
 assert.equal(proposed.external,false);
 assert.equal(proposed.key,'');
 assert.match(proposed.allocationReview,/Mögliche Direktzuordnung/);
 console.log('Annual/monthly OCR passed: classification, missing shares, explicit zero, reserves and historical cable costs.');
}

function verifyReserveAliases(){
 for(const label of ['Zuführung zur Rücklage','Einzahlung in die Rücklage','Rücklagenzuführung']){
  const doc=[
   'Wohngeldeinzelabrechnung',
   'Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag',
   label,
   label+' 2.400,00 € MEA 100,0000 10,0000 240,00 €'
  ].join('\n');
  const rows=api.extractRows(doc);
  assert.equal(rows.length,1,label);
  assert.equal(rows[0].block,'ruecklage',label);
  assert.equal(rows[0].share,'240,00',label);
 }
 console.log('Reserve OCR aliases passed: only the unit share is used.');
}

if(require.main===module){verifyReconciliation();verifyEconomicPlan();verifyAnnualMonthlyImport();verifyReserveAliases();}
module.exports={...api,verifyReconciliation};

// Keep ordinary scan resolution but cap pathological PDF canvas sizes.
{const scale=vm.runInNewContext(section('    function boundedOcrScale(', '    async function releasePaddleEngine(')+'\n boundedOcrScale');assert.equal(scale(595,842),2.6);assert.ok(scale(10000,10000)<=Math.sqrt(6000000/100000000));assert.throws(()=>scale(0,842));}

function verifyCrossReadingMissingShare(){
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
 const quality=JSON.parse(JSON.stringify(api.assessOcrText(text)));
 assert.ok(text,'Independent readings should reconcile known amounts despite an explicitly blank share');
 assert.equal(quality.checked,4);
 assert.equal(quality.sections.find(section=>section.block==='all').difference[1],null);
 assert.ok(quality.issues.some(issue=>issue.includes('Belegsumme all share nicht vollständig bestätigt')));
 assert.equal(rejected,'','A discrepancy in the known amounts must still block reconstruction');
}
verifyCrossReadingMissingShare();

// A numbered key legend and cost table separated from a payment summary and
// reserve-account movements. All identity and money values are fictional.
{
 const pages=require('./fixtures/reference-weg-pages.json');
 const result=api.referenceWegDocument(pages);
 assert.ok(result);
 assert.equal(result.rows.length,6);
 assert.deepEqual(JSON.parse(JSON.stringify(result.rows.map(r=>r.key))),['Direktzuordnung','Wohnfläche','Wohnfläche','Wohneinheit','MEA','Direktzuordnung']);
 assert.equal(result.rows.at(-1).share,'132,00');
 assert.equal(result.rows.at(-1).total,'','No made-up WEG contribution');
 assert.ok(result.verification.sections.every(s=>s.difference.every(x=>x===0)));
 assert.equal(result.verification.issues.length,0);
 assert.equal(result.verification.reserveWithdrawals[0].net,'100,00');
 assert.equal(result.verification.reserveWithdrawals[0].share,null);
 assert.equal(api.importedActualCostTotals(result.rows).total,27700);
 const overview=api.importedActualCostTotals(result.rows);
 assert.equal(overview.owner,15700);assert.equal(overview.reserveContribution,13200);assert.equal(overview.hasReserveContribution,true);
 const excelOverview=api.importedActualCostTotals([
  {block:'umlagefaehig',name:'Hausmeister',share:'500'},
  {block:'nicht_umlagefaehig',name:'Verwaltung',share:'-10,5'},
  {block:'ruecklage',name:'Zuführung zur Erhaltungsrücklage',share:'249,9'}]);
 assert.equal(excelOverview.reserveContribution,24990);assert.equal(excelOverview.owner,23940);assert.equal(excelOverview.total,73940);
 assert.equal(excelOverview.incomplete,false);
 assert.equal(api.importedActualCostTotals([{block:'ruecklage',name:'Zuführung zur Erhaltungsrücklage',share:'249,999'}]).reserveContribution,null);
 const partial=api.importedActualCostTotals([{block:'ruecklage',name:'Zuführung zur Erhaltungsrücklage',share:''}]);
 assert.equal(partial.reserveContribution,null);assert.equal(partial.hasReserveContribution,true);
 const zero=api.importedActualCostTotals([{block:'ruecklage',name:'Zuführung zur Erhaltungsrücklage',share:'0,00'}]);
 assert.equal(zero.reserveContribution,0);assert.equal(zero.hasReserveContribution,true);
 const withdrawal=api.importedActualCostTotals([{block:'ruecklage',name:'Entnahme aus der Erhaltungsrücklage',share:'-10,00'}]);
 assert.equal(withdrawal.hasReserveContribution,false);assert.equal(withdrawal.reserveContribution,null);
 assert.equal(result.rows.some(r=>r.name.includes('Rücklagenentnahme')),false);
 const without=api.referenceWegDocument(pages.filter((_,i)=>i!==2));
 assert.equal(without.verification.reserveWithdrawals.length,0);
 assert.equal(api.importedActualCostTotals(without.rows).total,27700);
 const incomplete=api.referenceWegDocument(pages.filter((_,i)=>i!==4));
 assert.ok(incomplete.verification.issues.some(i=>i.includes('Rücklagenzuführung')));
 assert.equal(incomplete.rows.some(r=>r.block==='ruecklage'),false);
 assert.equal(api.referenceWegDocument(['Einzelabrechnung','Umlagefähige Kosten']),null);
 console.log('Numbered WEG legends: signed cost sections, annual reserve contributions, and informational withdrawals passed.');
}
