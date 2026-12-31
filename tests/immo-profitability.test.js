'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');
const {build,estimateLoan}=require('../assets/immo-profitability.js');
const annual={periodStart:'2025-01-01',periodEnd:'2025-12-31'};
const financing=(monthlyRateCents,monthlyInterestCents,annualDepreciationCents=0)=>
 ({status:'financed',monthlyRateCents,monthlyInterestCents,annualDepreciationCents});
function unit(id='u',area='50,00',own){
 return {id,objectId:'o',name:'Wohnung '+id,area,...(own?{financing:{2025:own}}:{})};
}
function property({area='50.00',count='1',own}={}){
 return {id:'o',fields:{propertyArea:area,propertyUnits:count,propertyName:'Objekt Nord'},...(own?{financing:{2025:own}}:{})};
}
function row(block,name,amount,timing={},flags=[]){
 return [block,[name,'Direktzuordnung','10.000,00','','',amount],flags,timing];
}
function costRows(amount='1.000,00'){
 return [
  row('umlagefaehig','Wasser',amount),
  row('nicht_umlagefaehig','Verwalter','120,00'),
  row('ruecklage','Erhaltungsrücklage','240,00'),
  row('einnahmen','Gutschrift','-10,00')
 ];
}
function record(unitId='u',rows=costRows(),fields={}){
 return {objectId:'o',unitId,savedAt:'2026-03-19T12:15:00Z',...annual,editData:{rows},...fields};
}
function lease(id,start,end,periods,unitId='u'){
 return {id,unitId,start,end,periods:periods.map(([validFrom,coldRent,operatingCosts,heatingCosts])=>({validFrom,coldRent,operatingCosts,heatingCosts}))};
}
const buildOne=(overrides={})=>build({objects:[property()],units:[unit()],leases:[],archive:[record()],year:2025,...overrides});
test('loads as a browser script without Node CommonJS globals',()=>{
 const context=vm.createContext({});
 vm.runInContext(fs.readFileSync(require.resolve('../assets/immo-profitability.js'),'utf8'),context);
 assert.equal(typeof context.NICProfitability.build,'function');
});
test('actual lease intervals, rent increases, turnover and vacancy yield contractual annual amounts',()=>{
 const a=lease('a','2024-10-01','2025-09-30',[['2024-10-01','500','50','20'],['2025-07-01','600','50','20']]);
 const b=lease('b','2025-11-01','',[['2025-11-01','700','40','10']]);
 const one=buildOne({leases:[a,b]}).units[0];
 assert.equal(one.coldRent,620000);
 assert.equal(one.operatingAdvance,53000);
 assert.equal(one.heatingAdvance,20000);
 assert.equal(one.occupancy,'Zeitweise vermietet');
 assert.equal(one.rentPerSqm,1033);
 assert.equal(one.beforeFinancing,557000);
 assert.equal(one.rate,0);
 assert.equal(one.afterFinancing,557000);
 assert.equal(one.taxable,null);
});
test('mid-month changes use calendar days and overlapping leases do not double count',()=>{
 const a=lease('a','2024-02-15','2024-02-29',[['2024-02-15','580','0','0']]);
 const one=buildOne({year:2024,leases:[a]}).units[0];
 assert.equal(one.coldRent,30000);
 const b=lease('b','2024-02-20','2024-02-29',[['2024-02-20','900','0','0']]);
 assert.equal(buildOne({year:2024,leases:[a,b]}).units[0].coldRent,null);
});
test('parallel WG contracts sum rent and advances but count unit expenses and area once',()=>{
 const start='2025-01-01';
 const leases=[
  lease('a',start,'',[[start,'500','60','20']]),
  lease('b',start,'',[[start,'400','45','15']]),
  {...lease('c',start,'',[[start,'300','100','']]),costMode:'flat'},
  lease('d',start,'',[[start,'200','0','0']])
 ];
 const input={objects:[{...property(),wg:true}],leases,objectId:'o',asOf:'2025-12-01'};
 const two=buildOne({...input,leases:leases.slice(0,2)}).units[0];
 const four=buildOne(input).units[0];
 assert.equal(two.coldRent,1080000);
 assert.equal(four.coldRent,1680000);
 assert.equal(two.operatingAdvance,126000);
 assert.equal(four.operatingAdvance,126000);
 assert.equal(four.operatingFlatRate,120000);
 assert.equal(four.heatingAdvance,42000);
 assert.equal(four.income,1968000);
 assert.equal(four.costs,two.costs);
 assert.equal(four.area,two.area);
 assert.equal(four.occupancy,'Ganzjährig vermietet');
});
test('newest active snapshot replaces earlier tenant/owner year costs; embedded history is never summed',()=>{
 const base=record();
 const duplicate=record('u',costRows(),{leaseId:'other'});
 const corrected=record('u',costRows('1.234,00'),{leaseId:'new',version:1,savedAt:'2026-04-04T00:00:00Z',history:[base]});
 const result=buildOne({archive:[duplicate,base,corrected]}).units[0];
 assert.equal(result.allocatable,123400);
 assert.equal(result.costs,159400);
 assert.equal(result.credits,undefined);
 assert.equal(buildOne({archive:[base,{...corrected,editing:true}]}).units[0].costs,null);
});
test('non-overlapping periods are combined; cross-year costs are apportioned without duplicate cents',()=>{
 const left=record('u',costRows('365,00'),{periodStart:'2024-07-01',periodEnd:'2025-06-30'});
 const right=record('u',costRows('184,00'),{periodStart:'2025-07-01',periodEnd:'2025-12-31'});
 const result=buildOne({archive:[left,right]}).units[0];
 assert.equal(result.allocatable,36500);
 assert.equal(result.reserves,35901);
 assert(result.issues.some(value=>/Kalendertagen/.test(value)));
 assert.equal(buildOne({archive:[left]}).units[0].allocatable,18100);
 assert.equal(buildOne({archive:[left]}).units[0].months,6);
 assert.equal(buildOne({archive:[left,right,record()]}).units[0].costs,null);
});
test('both included blocks need evidence; unrelated totals and classifications are ignored',()=>{
 const allocatable=row('umlagefaehig','Wasser','499,00');
 const refs={umlagefaehig:['20.000,00','499,00'],nicht_umlagefaehig:['0,00','0,00'],ruecklage:['0,00','0,00'],all:['20.000,00','499,00']};
 const valid=record('u',[],{editData:{rows:[allocatable],references:refs}});
 const complete=buildOne({archive:[valid]}).units[0];
 assert.equal(complete.costs,49900);
 assert.equal(complete.nonAllocatable,0);
 assert.equal(complete.beforeFinancing,-49900);
 const noCreditTotal=record('u',[],{editData:{rows:[allocatable],references:{...refs,all:['','']}}});
 const noCosts=record('u',[allocatable]);
 assert.equal(buildOne({archive:[noCreditTotal]}).units[0].beforeFinancing,-49900);
 const partial=buildOne({archive:[noCosts]}).units[0];
 assert.equal(partial.costs,49900);
 assert.equal(partial.partialCosts,true);
 assert.equal(partial.afterFinancing,null);
 const invalid=record('u',[...costRows(),row('offen','Außenreinigung','40,00')]);
 assert.equal(buildOne({archive:[invalid]}).units[0].partialCosts,false);
});
test('same imported heating line with a duplicate source key is counted once; ambiguous totals are withheld',()=>{
 const original=row('umlagefaehig','Heizkosten','40,00',{ocrValues:{sourceKey:'beleg-1'}});
 const other=row('umlagefaehig','Heizkosten – Verbrauchskosten','25,00');
 assert.equal(buildOne({archive:[record('u',[...costRows(),original,original])]}).units[0].allocatable,104000);
 const partial=buildOne({archive:[record('u',[...costRows(),original,other])]}).units[0];
 assert.equal(partial.costs,36000);
 assert.equal(partial.partialCosts,true);
 assert.equal(partial.beforeFinancing,null);
});
test('building finance is counted once and area-distributed with additive unit loan without double-counting reserves',()=>{
 const obj=property({area:'100.00',count:'2',own:financing(20001,10000,100001)});
 const u1=unit('u','40,00',financing(5000,3000,120));
 const u2=unit('v','60,00');
 const {objects,units,totals}=buildOne({objects:[obj],units:[u1,u2],archive:[record('u'),record('v')]});
 assert.equal(objects[0].rate,300012);
 assert.equal(objects[0].interest,156000);
 assert.equal(objects[0].principal,144012);
 assert.equal(objects[0].depreciation,100121);
 assert.equal(objects[0].costs,272000);
 assert.equal(objects[0].reserves,48000);
 assert.equal(totals.rate,units[0].rate+units[1].rate);
 assert.equal(totals.depreciation,units[0].depreciation+units[1].depreciation);
 assert.equal(totals.afterFinancing,totals.beforeFinancing-totals.rate);
 assert.equal(totals.beforePrincipalAndDepreciation,totals.beforeFinancing-totals.interest);
});
test('incomplete area prevents allocation; explicit non-financing still permits AfA',()=>{
 const obj=property({area:'100.00',count:'2',own:financing(10000,5000)});
 const noSplit=buildOne({objects:[obj]});
 assert.equal(noSplit.totals.rate,120000);
 assert.equal(noSplit.units[0].rate,null);
 const afA=buildOne({units:[unit('u','50,00',{status:'unfinanced',annualDepreciationCents:75000})]});
 assert.equal(afA.units[0].rate,0);
 assert.equal(afA.units[0].depreciation,75000);
 assert.equal(afA.units[0].afterFinancing,afA.units[0].beforeFinancing);
 assert.equal(buildOne({year:2024,units:[unit('u','50,00',{status:'unfinanced',annualDepreciationCents:75000})]}).units[0].rate,0);
});
test('a verified and assigned document import can supply costs but not override a saved archive',()=>{
 const draft={rows:costRows('2.100,00'),fields:{objectName:'Objekt Nord',reviewUnit:'Wohnung u',wizardFrom:annual.periodStart,wizardTo:annual.periodEnd},
  ocrImportAudit:{...annual,periodFrom:annual.periodStart,periodTo:annual.periodEnd,reviewRequired:false,imported:4,
   verification:{checked:4},masterContext:{approvedObject:'o',approvedUnit:'u',approval:JSON.stringify(['identity-v2','objekt nord','wohnung u'])}}};
 assert.equal(buildOne({archive:[],draft}).units[0].allocatable,210000);
 assert.equal(buildOne({archive:[],draft}).units[0].reserves,24000);
 assert.equal(buildOne({draft}).units[0].allocatable,100000);
 draft.ocrImportAudit.reviewRequired=true;
 assert.equal(buildOne({archive:[],draft}).units[0].costs,null);
});
test('portfolio filter uses IDs and incomplete selected rows do not turn into zero',()=>{
 const second={...property(),id:'other'};
 const u2={...unit('other-unit'),objectId:'other'};
 const all=buildOne({objects:[property(),second],units:[unit(),u2]});
 assert.equal(all.totals.costs,136000);
 assert.deepEqual(all.totals.coverage.costs,{known:1,total:2});
 assert.equal(all.totals.beforeFinancing,null);
 assert.equal(all.totals.afterFinancing,null);
 assert.equal(all.availableBalance.availableBalance,-136000);
 assert.deepEqual(all.totals.coverage.beforeFinancing,{known:1,total:2});
 const filtered=buildOne({objects:[property(),second],units:[unit(),u2],objectId:'o'});
 assert.equal(filtered.totals.costs,136000);
 assert.equal(filtered.objects.length,1);
});
test('latest mode selects one billing year per unit and uses each covered period, not 12 months',()=>{
 const one=record('u',costRows('600,00'),{year:'2025',periodStart:'2025-07-01',periodEnd:'2025-12-31'});
 const two=record('v',costRows('300,00'),{year:'2024',periodStart:'2024-01-01',periodEnd:'2024-03-31'});
 const stale=record('u',costRows('999,00'),{year:'2024',periodStart:'2024-01-01',periodEnd:'2024-12-31'});
 const contracts=[lease('a','2024-01-01','',[['2024-01-01','500','50','20']]),lease('b','2024-01-01','',[['2024-01-01','500','50','20']],'v')];
 const u={...unit(),financingProfile:{...financing(20000,10000),startYear:2026}};
 const v={...unit('v'),financingProfile:{...financing(30000,10000),startYear:null}};
 const result=buildOne({year:'latest',units:[u,v],archive:[one,two,stale],leases:contracts});
 assert.deepEqual(result.totals.years,[2024,2025]);
 assert.deepEqual(result.units.map(x=>x.months),[6,3]);
 assert.deepEqual(result.units.map(x=>x.coldRent),[300000,150000]);
 assert.deepEqual(result.units.map(x=>x.rate),[120000,90000]);
 assert.equal(result.totals.monthly.rate,50000);
 assert.equal(result.totals.afterFinancing,141000);
 assert.equal(result.totals.monthly.afterFinancing,26000);
 assert.deepEqual(result.units.map(x=>x.afterFinancing),[126000,15000]);
 assert.equal(result.totals.mixedPeriods,true);
});
test('explicit financing removal suppresses legacy fallback, otherwise use most recent legacy profile',()=>{
 const legacy={...unit(),financing:{2025:financing(100,50),2026:financing(200,100)}};
 assert.equal(buildOne({units:[legacy]}).units[0].rate,2400);
 assert.equal(buildOne({units:[{...legacy,financingProfile:null}]}).units[0].rate,0);
 assert.equal(buildOne({units:[{...legacy,financingProfile:financing(300,100)}]}).units[0].rate,3600);
});
test('income includes contractual rent and advances; costs include contributions but exclude credits and financing',()=>{
 const one=lease('a','2025-01-01','',[['2025-01-01','500','50','20']]);
 const result=buildOne({year:2025,units:[{...unit(),financingProfile:financing(20000,10000)}],leases:[one]});
 assert.equal(result.totals.income,684000);
 assert.equal(result.totals.expenses,136000);
 assert.equal(result.totals.rate,240000);
 assert.equal(result.totals.monthly.income,57000);
 assert.equal(result.totals.monthly.expenses,11333);
 assert.equal(result.totals.rentPerSqm,1000);
 assert.deepEqual(result.totals.coverage.expenses,{known:1,total:1});
});
test('selection sums only available totals, identifies partial coverage, and respects actual months',()=>{
 const records=[record('u',costRows(),{year:'2025',periodStart:'2025-07-01',periodEnd:'2025-12-31'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','500','50','20']])];
 const result=buildOne({year:'latest',objectId:'o',units:[unit(),unit('v')],archive:records,leases});
 assert.equal(result.totals.income,342000);
 assert.equal(result.totals.expenses,136000);
 assert.equal(result.totals.monthly.income,57000);
 assert.equal(result.totals.rentPerSqm,500);
 assert.deepEqual(result.totals.coverage.income,{known:1,total:2});
 assert.deepEqual(result.totals.coverage.expenses,{known:1,total:2});
 assert.equal(result.totals.afterFinancing,null);
 assert.equal(result.availableBalance.availableBalance,206000);
 assert.deepEqual(result.totals.coverage.afterFinancing,{known:1,total:2});
 const explicit=buildOne({year:2025,units:[unit()],archive:records,leases});
 assert.equal(explicit.totals.income,342000);
 assert.deepEqual(explicit.totals.coverage.income,{known:0,total:1});
 assert.deepEqual(explicit.totals.coverage.expenses,{known:0,total:1});
});

test('restschuld estimates use report year, start month and term without assuming payoff at maturity',()=>{
 const loan={status:'financed',startYear:2025,startMonth:7,termMonths:18,principalCents:14000000,
  monthlyRateCents:72000,monthlyInterestCents:35000};
 assert.equal(estimateLoan(loan,2024),null);
 assert.deepEqual(estimateLoan(loan,2025),{cents:13778000,asOf:'2025-12-31',termLimited:false});
 assert.deepEqual(estimateLoan(loan,2026),{cents:13334000,asOf:'2026-12-31',termLimited:false});
 assert.deepEqual(estimateLoan(loan,2027),{cents:13334000,asOf:'2026-12-31',termLimited:true});
 assert.equal(estimateLoan({...loan,startMonth:null,termMonths:null,principalCents:40000},2025).cents,0);
 assert.equal(estimateLoan({...loan,status:'unfinanced'},2025),null);
 assert.equal(estimateLoan({...loan,monthlyInterestCents:null},2025),null);
 assert.equal(estimateLoan({...loan,termMonths:0},2025),null);
});

test('extra-only snapshots never displace eligible costs, and equivalent included rows do not conflict',()=>{
 const extra=row('ruecklage','Bestand der Erhaltungsrücklage','999,00');
 const credit=row('einnahmen','Gutschrift','999,00');
 const newest=record('u',[extra,credit],{year:2026,periodStart:'2026-01-01',periodEnd:'2026-12-31'});
 assert.deepEqual(buildOne({year:'latest',archive:[newest]}).objects,[]);
 const onlyExtras=buildOne({year:'latest',objectId:'o',archive:[newest]}).units[0];
 assert.equal(onlyExtras.costs,null);
 const mixed=buildOne({year:'latest',archive:[record(),newest,record('u',[...costRows(),extra,credit])]}).units[0];
 assert.deepEqual(mixed.years,[2025]);
 assert.equal(mixed.costs,136000);
 assert.equal(mixed.beforeFinancing,-136000);
 assert(!mixed.issues.some(issue=>issue.includes('widersprechen')));
});
test('archived owner and tenant reports from the same calculation share the original cost period',()=>{
 const rows=costRows();
 const editData={rows,fields:{wizardFrom:'2025-01-01',wizardTo:'2025-12-31'}};
 const owner=record('u',rows,{year:'2025',editData});
 const early=record('u',rows,{year:'2025',leaseId:'past',periodEnd:'2025-05-31',editData});
 const late=record('u',rows,{year:'2025',leaseId:'current',periodStart:'2025-06-01',editData});
 for(const year of ['latest',2025]){
  for(const archive of [[owner,early,late],[early,late],[late]]){
   const result=buildOne({year,archive}).units[0];
   assert.equal(result.allocatable,100000);
   assert.equal(result.nonAllocatable,36000);
   assert.equal(result.costs,136000);
   assert.deepEqual(result.periods,[{from:'2025-01-01',to:'2025-12-31'}]);
  }
 }
 const replacement={...late,savedAt:'2026-04-04T00:00:00Z',version:1,editData:{...editData,rows:costRows('1.234,00')},history:[late]};
 assert.equal(buildOne({archive:[owner,early,replacement]}).units[0].costs,159400);
 assert.equal(buildOne({archive:[owner,early,{...replacement,editing:true}]}).units[0].costs,null);
});

test('unrecorded financing does not block portfolio surplus; a recorded loan must supply its rate',()=>{
 const objects=[property(),{...property(),id:'p'}];
 const units=[{...unit(),financingProfile:financing(15000,10000)}, {...unit('v'),objectId:'p'}];
 const archive=[record('u'),record('v',costRows('1.300,00'),{objectId:'p'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','1000','100','10']]),
  lease('b','2025-01-01','',[['2025-01-01','500','50','10']],'v')];
 const run=(loan)=>build({objects,units:[units[0],{...units[1],...loan}],archive,leases,year:2025}).totals;
 const none=run({});
 assert.equal(none.rate,180000);
 assert.equal(none.afterFinancing,1522000);
 assert.deepEqual(none.coverage.rate,{known:2,total:2});
 const withLoan=run({financingProfile:financing(5000,1000)});
 assert.equal(withLoan.rate,240000);
 assert.equal(withLoan.afterFinancing,1462000);
 assert.equal(run({financingProfile:{status:'financed',monthlyRateCents:null}}).afterFinancing,null);
});

test('portfolio totals combine objects while the object filter preserves individual periods and totals',()=>{
 const objects=[property(),{...property(),id:'p'}];
 const units=[unit(),{...unit('v'),objectId:'p',financingProfile:financing(2000,1000)}];
 const archive=[record('u'),record('v',costRows('300,00'),{objectId:'p',year:'2024',periodStart:'2024-01-01',periodEnd:'2024-03-31'})];
 const leases=[lease('a','2024-01-01','',[['2024-01-01','500','50','20']]),
  lease('b','2024-01-01','',[['2024-01-01','600','60','20']],'v')];
 const parameters={objects,units,archive,leases,year:'latest'};
 const result=build(parameters);
 assert.deepEqual(result.objects.map(x=>x.afterFinancing),[548000,132000]);
 assert.equal(result.totals.afterFinancing,680000);
 assert.equal(result.totals.afterFinancing,result.totals.income-result.totals.expenses-result.totals.rate);
 assert.equal(result.totals.monthly.afterFinancing,result.totals.monthly.income-result.totals.monthly.expenses-result.totals.monthly.rate);
 assert.equal(result.totals.mixedPeriods,true);
 const filtered=build({...parameters,objectId:'p'});
 assert.equal(filtered.totals.afterFinancing,132000);
 assert.equal(filtered.totals.mixedPeriods,false);
});

test('uses verified owner-report subtotals for the assigned unit, including reserve contributions but not WEG totals',()=>{
 const node=(tag,cls='',...children)=>[tag,cls,null,children];
 const textCell=(v)=>node('td','',v);
 const h=(v)=>node('h2','a4-section',v);
 const table=(amounts,subtotal,grandTotal=subtotal)=>node('table','a4-table',
  node('thead','',node('tr','',...['Position','Hinweis','Schlüssel','Gesamtkosten','Gesamtanteil','Ihr Anteil','Ihr Betrag'].map(v=>node('th','',v)))),
  node('tbody','',...amounts.map((v,i)=>node('tr','',...(Array.isArray(v)?[v[0], '', 'Wohnfläche','12.345,00 €','1234','1',v[1]]:['Sachkosten '+i,'','Wohnfläche','12.345,00 €','1234','1',v]).map(textCell))),
   node('tr','total',...['Zwischensumme','12.345,00 €','','',subtotal].map(textCell)),
   node('tr','total',...['Gesamtsumme','36.789,00 €','','',grandTotal].map(textCell))));
 const part=(role,from,to)=>node('p','',role+': Beispiel · Abrechnungszeitraum: '+from+' – '+to+' / Anzahl Tage: 365');
 const report=(...lines)=>node('section','a4-page tenant-doc settlement-report',
  // Match prepareReportHeader() and the actual .tenant-doc markup.
  node('div','a4-head',node('div','',node('h1','','Betriebskostenabrechnung 2025'),
   node('p','','Vermieterübersicht · Mietverhältnisse und Leerstand'),node('p','','Objekt Nord · Wohnung u'))),
  node('div','tenant-content',...lines));
 const ownerReport=report(
  part('Mieter/in','01.01.2025','30.06.2025'),h('Umlagefähige Kosten'),table(['1.000,00 €'],'1.000,00 €'),
  part('Leerstand','01.07.2025','31.12.2025'),h('Umlagefähige Kosten'),table(['1.810,99 €'],'1.810,99 €'),
  part('Vermieter/in','01.01.2025','31.12.2025'),h('Nicht umlagefähige Kosten'),
  table(['439,65 €','1.961,23 €','-1.961,23 €'],'439,65 €','1.162,88 €'),
  h('Zuführung zu Rücklagen'),table(['723,23 €'],'723,23 €'),
  h('Einnahmen / Gutschriften'),table(['-10,00 €'],'-10,00 €'));
 const editData={rows:costRows(),fields:{wizardFrom:'2025-01-01',wizardTo:'2025-12-31'},
  references:{umlagefaehig:['','2.810,99'],nicht_umlagefaehig:['','1.162,88']}};
 const owner=record('u',[],{report:ownerReport,editData});
 const renter=record('u',[],{leaseId:'past',periodEnd:'2025-06-30',savedAt:'2026-03-19T12:15:01Z',editData});
 const result=buildOne({archive:[owner,renter]}).units[0];
 assert.equal(result.allocatable,281099);
 assert.equal(result.nonAllocatable,116288);
 assert.equal(result.reserves,72323);
 assert.equal(result.costs,397387);
 assert.equal(buildOne({archive:[{...owner,editData:undefined}]}).units[0].costs,397387);
 const embedded=report(
  part('Mieter/in','01.01.2025','31.12.2025'),h('Umlagefähige Kosten'),table(['2.810,99 €'],'2.810,99 €'),
  part('Vermieter/in','01.01.2025','31.12.2025'),h('Nicht umlagefähige Kosten'),
  table(['439,65 €',['Zuführung zur Erhaltungsrücklage','723,23 €'],['Entnahme aus der Erhaltungsrücklage','-10,00 €']],'1.152,88 €'),
  h('Zuführung zur Rücklage'),table([['Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)','723,23 €']],'723,23 €'));
 const embeddedStats=buildOne({archive:[{...owner,editData:undefined,report:embedded}]}).units[0];
 assert.equal(embeddedStats.reserves,72323);
 assert.equal(embeddedStats.nonAllocatable,116288);
 assert.equal(embeddedStats.expenses,397387);
 // With only the separate reserve table, its original imported label is
 // sufficient, even in old archived owner PDFs with no editData.
 const exactImported=report(
  part('Mieter/in','01.01.2025','31.12.2025'),h('Umlagefähige Kosten'),table(['2.810,99 €'],'2.810,99 €'),
  part('Vermieter/in','01.01.2025','31.12.2025'),h('Nicht umlagefähige Kosten'),table(['439,65 €'],'439,65 €'),
  h('Zuführung zu Rücklagen'),table([['Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)','723,23 €'],['Entnahme aus der Erhaltungsrücklage','-10,00 €']],'713,23 €'));
 const importedStats=buildOne({archive:[{...owner,editData:undefined,report:exactImported}]}).units[0];
 assert.equal(importedStats.reserves,72323);
 assert.equal(importedStats.nonAllocatable,116288);
 assert.equal(importedStats.expenses,397387);
 assert.equal(buildOne({archive:[{...owner,editing:true}]}).units[0].costs,null);
 assert.equal(buildOne({archive:[{...owner,unitId:'other'}]}).units[0].costs,null);
 assert.equal(buildOne({archive:[{...renter,report:ownerReport,editData:undefined}]}).units[0].costs,null);
 const corrected={...renter,version:1,editData:{...editData,rows:costRows('2.222,00'),references:{}}};
 assert.equal(buildOne({archive:[owner,corrected]}).units[0].allocatable,222200);
 const unreliable=report(part('Mieter/in','02.01.2025','31.12.2025'),h('Umlagefähige Kosten'),table(['2.810,99 €'],'2.810,99 €'),
  part('Vermieter/in','01.01.2025','31.12.2025'),h('Nicht umlagefähige Kosten'),table(['439,65 €'],'440,65 €'));
 assert.equal(buildOne({archive:[{...owner,editData:undefined,report:unreliable}]}).units[0].costs,null);
});

test('portfolio surplus uses known income without labeling missing heating advances alone as partial',()=>{
 const objects=[property(),{...property(),id:'p'}];
 const units=[{...unit(),financingProfile:financing(15000,10000)}, {...unit('v'),objectId:'p'}];
 const archive=[record('u'),record('v',costRows(),{objectId:'p'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','1000','100','']]),
  lease('b','2025-01-01','',[['2025-01-01','500','50','10']],'v')];
 const {totals,units:details}=build({objects,units,archive,leases,year:'latest'});
 assert.equal(totals.income,1992000);
 assert.equal(totals.expenses,272000);
 assert.equal(totals.rate,180000);
 assert.equal(totals.afterFinancing,1540000);
 assert.equal(totals.monthly.afterFinancing,totals.monthly.income-totals.monthly.expenses-totals.monthly.rate);
 assert.deepEqual(totals.coverage.afterFinancing,{known:2,total:2});
 assert.equal(details[0].heatingAdvance,null);
 assert.equal(totals.missingHeating,true);
 const unavailable=build({objects,units,archive:[],leases,year:'latest'}).totals;
 assert.equal(unavailable.expenses,null);
 assert.equal(unavailable.afterFinancing,null);
});


test('contribution aliases, embedded and separate disclosures and WEG totals count the unit amount once',()=>{
 const baseline=costRows().slice(0,2);
 for(const name of ['Zuführung zur Erhaltungsrücklage','Zuführung zur Rücklage','Zuführung zur Instandhaltungsrücklage','Einzahlung in die Rücklage','Rücklagen-Zuführung']){
  const rows=[...baseline,row('nicht_umlagefaehig',name,'240,00'),row('ruecklage','Erhaltungsrücklage','240,00')];
  for(const reference of ['120,00','360,00']){
   const editData={rows,references:{nicht_umlagefaehig:['51.000,00',reference],ruecklage:['19.000,00','240,00']}};
   const result=buildOne({archive:[record('u',rows,{editData})]});
   for(const stats of [result.units[0],result.objects[0],result.totals]){
    assert.equal(stats.reserves,24000,name);
    assert.equal(stats.monthly.reserves,2000,name);
    assert.equal(stats.nonAllocatable,36000,name);
    assert.equal(stats.expenses,136000,name);
    assert.equal(stats.beforeFinancing,-136000,name);
    assert.equal(stats.taxable,null,name);
   }
  }
 }
 const moved=buildOne({archive:[record('u',[...baseline,row('umlagefaehig','Zuführung zur Rücklage','240,00')])]}).units[0];
 assert.equal(moved.allocatable,100000);
 assert.equal(moved.nonAllocatable,36000);
});

test('different reserve funds add up, a matching subtotal is not added, and unresolved contributions are flagged',()=>{
 const baseline=costRows().slice(0,2);
 const house=row('ruecklage','Zuführung zur Erhaltungsrücklage – Gebäude','120,00');
 const garage=row('ruecklage','Zuführung zur Erhaltungsrücklage – Tiefgarage','60,00');
 const subtotal=row('ruecklage','Rücklagenzuführung gesamt','180,00');
 const excluded=[row('ruecklage','Entnahme aus der Erhaltungsrücklage','90,00'),row('ruecklage','Endbestand Erhaltungsrücklage','80.000,00')];
 for(const rows of [[house,garage],[house,garage,subtotal,...excluded]]){
  const one=buildOne({archive:[record('u',[...baseline,...rows])]}).units[0];
  assert.equal(one.reserves,18000);
  assert.equal(one.nonAllocatable,30000);
 }
 for(const rows of [[house,subtotal],[row('ruecklage','Zuführung zur Rücklage','')],[row('ruecklage','Zuführung zur Rücklage','42,00',{basis:'tenant'})]]){
  const one=buildOne({archive:[record('u',[...baseline,...rows])]}).units[0];
  assert.equal(one.reserves,null);
  assert.equal(one.expenses,112000);
  assert.equal(one.partialCosts,true);
  assert.equal(one.beforeFinancing,null);
  assert(one.issues.some(issue=>issue.includes('Rücklagenzuführung')));
 }
 const references={ruecklage:['19.000,00','0,00']};
 assert.equal(buildOne({archive:[record('u',[],{editData:{rows:baseline,references}})]}).units[0].reserves,0);
 const refund=buildOne({archive:[record('u',[...baseline,row('ruecklage','Zuführung zur Rücklage','-10,00')])]}).units[0];
 assert.equal(refund.reserves,-1000);
 assert.equal(refund.expenses,111000);
});

test('latest portfolio excludes objects and units without recorded operating costs, not their single-object views',()=>{
 const objects=[property({count:'2',area:'100',own:financing(20000,10000)}),{...property(),id:'p'},{...property(),id:'empty'}];
 const units=[unit(),unit('spare'),{...unit('v'),objectId:'p'}];
 const archive=[record(),record('v',[row('umlagefaehig','Wasser',''),row('umlagefaehig','Heizkosten','900,00')],{objectId:'p'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','500','50','10']]),
  lease('b','2025-01-01','',[['2025-01-01','1000','100','10']],'v')];
 const options={objects,units,archive,leases,year:'latest'};
 const portfolio=build(options);
 assert.deepEqual(portfolio.objects.map(x=>x.id),['o']);
 assert.deepEqual(portfolio.units.map(x=>x.id),['u']);
 assert.equal(portfolio.totals.income,672000);
 assert.equal(portfolio.totals.rate,120000,'only the reported unit share of building financing');
 assert.deepEqual(portfolio.totals.coverage.expenses,{known:1,total:1});
 assert.deepEqual(build({...options,objectId:'p'}).objects.map(x=>x.id),['p']);
 assert.equal(build({...options,objectId:'p'}).totals.coldRent,1200000);
 assert.equal(build({...options,year:2025}).objects.length,3,'calendar-year analysis remains unchanged');
 assert.deepEqual(build({...options,archive:[record('u',costRows(),{editing:true})]}).objects,[]);
});

test('missing heating expenses and advances alone do not mark portfolio totals as partial',()=>{
 const missing=row('umlagefaehig','Externe Heizkostenabrechnung','');
 const other=row('umlagefaehig','Versicherung','');
 const contracts=[lease('a','2025-01-01','',[['2025-01-01','500','50','10'],['2025-07-01','500','50','']])];
 const archive=[record('u',[...costRows(),missing])];
 const result=buildOne({year:'latest',archive,leases:contracts});
 assert.equal(result.totals.heatingAdvance,6000,'known heating advances remain included');
 assert.equal(result.totals.income,666000);
 assert.equal(result.totals.expenses,136000);
 assert.equal(result.totals.afterFinancing,530000);
 assert.equal(result.totals.missingHeating,true);
 assert.deepEqual(result.totals.coverage.expenses,{known:1,total:1});
 assert.deepEqual(result.totals.coverage.income,{known:1,total:1});
 assert.equal(buildOne({year:'latest',objectId:'o',archive,leases:contracts}).totals.partialCosts,true);
 for(const invalid of [other,row('umlagefaehig','Heizkosten','unlesbar')]){
  assert.equal(buildOne({year:'latest',archive:[record('u',[...costRows(),missing,invalid])]}).totals.partialCosts,true);
 }
 const disputed=record('u',[],{editData:{rows:[...costRows(),missing],references:{umlagefaehig:['','1.500,00']}}});
 assert.equal(buildOne({year:'latest',archive:[disputed]}).totals.partialCosts,true);
});

test('latest single-object view keeps complete rent metrics without a statement; costs and surplus stay unknown',()=>{
 const year=new Date().getFullYear();
 const policies=[lease('a',year+'-01-01','',[[year+'-01-01','283.33','207','90']])];
 const result=buildOne({year:'latest',objectId:'o',units:[unit('u','42,43')],archive:[],leases:policies});
 const detail=result.objects[0];
 for(const row of [detail,result.totals]){
  assert.equal(row.income,696396);
  assert.equal(row.rentPerSqm,668);
  assert.deepEqual(row.coverage.income,{known:1,total:1});
  assert.deepEqual(row.coverage.rentPerSqm,{known:1,total:1});
  assert.equal(row.expenses,null);
  assert.equal(row.afterFinancing,null);
 }
});

test('a short rent period remains partial for total income but not for its monthly rate per square metre',()=>{
 const start='2025-07-01';
 const parameters={objectId:'o',archive:[record('u',costRows(),{periodStart:start})],
  leases:[lease('a','2025-01-01','',[['2025-01-01','500','50','10']])]};
 for(const year of ['latest',2025]){
  const {totals:row}=buildOne({...parameters,year});
  assert.equal(row.income,336000);
  assert.equal(row.rentPerSqm,1000);
  assert.deepEqual(row.coverage.income,{known:0,total:1});
  assert.deepEqual(row.coverage.rentPerSqm,{known:1,total:1});
 }
});

test('unit shows all three results from known figures until a verified statement replaces them',()=>{
 const units=[unit('u','50',financing(60402,41888,214600))];
 const leases=[lease('a','2020-01-01','',[['2020-01-01','600','207','90']])];
 const result=buildOne({archive:[],units,leases,objectId:'o'});
 assert.deepEqual(result.units[0].resultsWithoutStatement,{
  beforeFinancing:{cents:720000,monthlyCents:60000,year:2025},
  beforePrincipalAndDepreciation:{cents:217344,monthlyCents:18112,year:2025},
  afterFinancing:{cents:-4824,monthlyCents:-402,year:2025}
 });
 for(const row of [result.units[0],result.objects[0],result.totals]){
  assert.equal(row.expenses,null);
  assert.equal(row.beforeFinancing,null);
  assert.equal(row.beforePrincipalAndDepreciation,null);
  assert.equal(row.afterFinancing,null);
 }
 assert.equal(result.totals.resultsWithoutStatement,undefined);
 assert.deepEqual(result.objects[0].resultsWithoutStatement,result.units[0].resultsWithoutStatement);
 assert.deepEqual(buildOne({archive:[],units,leases,objectId:''}).objects[0].resultsWithoutStatement,result.units[0].resultsWithoutStatement);
 const latest=buildOne({archive:[],units,leases,objectId:'o',year:'latest'});
 assert.equal(latest.units[0].resultsWithoutStatement.beforeFinancing.year,new Date().getFullYear());
 assert.deepEqual(buildOne({archive:[],units,leases,year:'latest'}).units,[]);
 const withStatement=buildOne({units,leases,objectId:'o'}).units[0];
 assert.equal(withStatement.resultsWithoutStatement,undefined);
 assert.equal(withStatement.expenses,136000);
 assert.equal(withStatement.beforeFinancing,940400);
 assert.equal(withStatement.beforePrincipalAndDepreciation,437744);
 assert.equal(withStatement.afterFinancing,215576);
 const missingInterest=buildOne({archive:[],units:[unit('u','50',financing(60402,null))],leases}).units[0];
 assert.equal(missingInterest.resultsWithoutStatement.beforeFinancing.cents,720000);
 assert.equal(missingInterest.resultsWithoutStatement.beforePrincipalAndDepreciation,undefined);
 assert.equal(missingInterest.resultsWithoutStatement.afterFinancing.cents,-4824);
 const missingRate=buildOne({archive:[],units:[unit('u','50',financing(null,100))],leases}).units[0];
 assert.equal(missingRate.resultsWithoutStatement.afterFinancing,undefined);
 assert.equal(buildOne({archive:[],units,leases:[lease('a','2025-01-01','',[['2025-01-01','','90','20']])]}).units[0].resultsWithoutStatement,undefined);
 const vacancy=buildOne({archive:[],units,leases:[]}).units[0].resultsWithoutStatement;
 assert.equal(vacancy.beforePrincipalAndDepreciation.cents,-502656);
});

test('object details combine billed and unbilled units without changing portfolio totals',()=>{
 const units=[unit('u','50',financing(60402,41888)),unit('v','70',financing(20000,10000))];
 const leases=[lease('a','2020-01-01','',[['2020-01-01','600','207','90']]),
  lease('b','2020-01-01','',[['2020-01-01','500','100','50']],'v')];
 const input={units,leases,objects:[property({count:'2',area:'120'})],archive:[record()],year:'current',asOf:'2025-12-01'};
 const report=build(input);
 const {objects:[object],units:[billed,unbilled],totals}=report;
 for(const key of ['beforeFinancing','beforePrincipalAndDepreciation','afterFinancing']){
  assert.equal(object[key],null);
  assert.equal(object.resultsWithoutStatement[key].cents,billed[key]+unbilled.resultsWithoutStatement[key].cents);
  assert.equal(object.resultsWithoutStatement[key].monthlyCents,billed.monthly[key]+unbilled.resultsWithoutStatement[key].monthlyCents);
 }
 assert.equal(totals.resultsWithoutStatement,undefined);
 assert.ok(report.availableBalance);
 assert.equal(build({...input,archive:[record(),record('v')]}).objects[0].resultsWithoutStatement,undefined);
});

test('selected object current rent per m² uses active contract terms and their corresponding areas',()=>{
 const unitTerms=(unitId,start,rent,end='',more=[])=>({unitId,start,end,periods:[{validFrom:start,coldRent:rent},...more]});
 const input={objects:[property({count:'4'})],units:[unit('one','40'),unit('two','60'),unit('vacant','200'),unit('no-area','')],
  leases:[unitTerms('one','2023-01-01','350','2024-12-31'),
   unitTerms('one','2025-01-01','400','',[{validFrom:'2026-04-01',coldRent:'500'},{validFrom:'2027-01-01',coldRent:'700'}]),
   unitTerms('two','2025-01-01','600'),unitTerms('vacant','2027-01-01','2000'),unitTerms('no-area','2026-01-01','450')],
  year:'current',objectId:'o'};
 const report=build({...input,asOf:'2026-04-01'});
 assert.equal(report.currentRent.currentRentPerSqm,1100);
 assert.deepEqual(report.currentRent.coverage.currentRentPerSqm,{known:2,total:3});
 assert.equal(build({...input,asOf:'2026-03-31'}).currentRent.currentRentPerSqm,1000);
 assert.equal(build({...input,year:'latest',asOf:'2026-04-01'}).currentRent.currentRentPerSqm,1100);
 assert.equal(build({...input,year:2025,objectId:'',asOf:'2026-04-01'}).currentRent,null);
 assert.equal(build({...input,year:2025,asOf:'2026-04-01'}).totals.rentPerSqm,333);
 assert.equal(build({...input,year:2025,asOf:'2026-04-01'}).currentRent,null);
 const currentOnly={objects:[property()],units:[unit('one')],leases:[unitTerms('one','2025-01-01','0')],year:'current',objectId:'o',asOf:'2026-04-01'};
 assert.equal(build(currentOnly).currentRent.currentRentPerSqm,0);
 assert.equal(build({...currentOnly,leases:[...currentOnly.leases,unitTerms('one','2025-03-01','500')]}).currentRent.currentRentPerSqm,null);
 assert.equal(build({...currentOnly,leases:[]}).currentRent.currentRentPerSqm,null);
});

test('current mode uses only the running calendar year for billed, partly billed and unbilled objects',()=>{
 const half=record('u',costRows('600,00'),{year:'2025',periodStart:'2025-07-01'});
 const older=record('u',costRows('999,00'),{year:'2024',periodStart:'2024-01-01',periodEnd:'2024-12-31'});
 const edited=record('v',costRows(),{objectId:'p',editing:true});
 const second={...property(),id:'p'};
 const u={...unit(),financingProfile:financing(20000,10000)};
 const v={...unit('v'),objectId:'p',financingProfile:financing(30000,10000)};
 const leases=[
  lease('a','2025-01-01','',[['2025-01-01','500','50','20'],['2027-01-01','950','60','20']]),
  lease('b','2026-01-01','',[['2026-01-01','200','25','5'],['2027-01-01','700','90','10']],'v'),
 ];
 const input={objects:[property(),second],units:[u,v],archive:[older,half,edited],leases,asOf:'2027-04-15'};
 const report=build({...input,year:'current'});
 assert.deepEqual(report.objects.map(r=>r.id),['o','p']);
 assert.equal(report.currentYear,2027);
 assert.deepEqual(report.units.map(r=>r.years),[[2027],[2027]]);
 assert.deepEqual(report.units.map(r=>r.months),[12,12]);
 assert.deepEqual(report.units.map(r=>r.coldRent),[1140000,840000]);
 assert.deepEqual(report.units.map(r=>r.rate),[240000,360000]);
 assert.deepEqual(report.units.map(r=>r.expenses),[null,null]);
 assert.equal(report.units[1].resultsWithoutStatement.afterFinancing.cents,480000);
 assert.equal(report.units[1].resultsWithoutStatement.afterFinancing.year,2027);
 assert.equal(report.totals.unbilledUnits,2);
 assert.equal(report.totals.mixedPeriods,false);
 assert.equal(report.totals.income,2196000);
 assert.equal(report.totals.rate,600000);
 assert.equal(report.totals.expenses,null);
 assert.deepEqual(report.availableBalance,{availableBalance:1596000,monthly:{availableBalance:133000}});
 assert.deepEqual(report.totals.coverage.expenses,{known:0,total:2});
 for(const key of ['beforeFinancing','beforePrincipalAndDepreciation','afterFinancing']){
  assert.equal(report.totals[key],null);
  assert.equal(report.totals.monthly[key],null);
 }
 const existing=build({...input,year:'latest'});
 assert.deepEqual(existing.units.map(r=>r.id),['u']);
 assert.equal(existing.totals.unbilledUnits,0);
 assert.equal(existing.totals.afterFinancing,126000);
 assert.equal(existing.availableBalance,null);
 const filtered=build({...input,year:'current',objectId:'p'});
 assert.equal(filtered.totals.expenses,null);
 assert.equal(filtered.totals.coldRent,840000);
 assert.equal(filtered.availableBalance.availableBalance,600000);
 const noIncome=build({objects:[property()],units:[u],year:'current',asOf:'2027-04-15',
  leases:[lease('a','2027-01-01','',[['2027-01-01','','','']])]});
 assert.equal(noIncome.availableBalance.availableBalance,null);
 const full=record('v',costRows(),{objectId:'p',year:'2027',periodStart:'2027-01-01',periodEnd:'2027-12-31'});
 const partial=record('u',costRows('600,00'),{year:'2027',periodStart:'2027-07-01',periodEnd:'2027-12-31'});
 const withStatement=build({...input,year:'current',archive:[older,half,full,partial]});
 assert.equal(withStatement.totals.unbilledUnits,0);
 assert.equal(withStatement.totals.partialCurrentUnits,1);
 assert.equal(withStatement.units[0].partialCosts,true);
 assert.equal(withStatement.units[0].expenses,96000);
 assert.equal(withStatement.units[1].expenses,136000);
 assert.equal(withStatement.units[1].resultsWithoutStatement,undefined);
 assert.equal(withStatement.totals.income,2196000);
 assert.equal(withStatement.totals.expenses,232000);
 assert.equal(withStatement.totals.afterFinancing,null);
 assert.equal(withStatement.availableBalance.availableBalance,1364000);
 assert.deepEqual(withStatement.totals.years,[2027]);
 assert.equal(withStatement.totals.months,12);
 const allBilled=build({...input,year:'current',archive:[older,half,full,{...partial,periodStart:'2027-01-01'}]});
 assert.equal(allBilled.totals.partialCurrentUnits,0);
 assert.equal(allBilled.totals.afterFinancing,1364000);
 assert.equal(allBilled.availableBalance,null);
 const mixedLatest=build({...input,year:'latest',archive:[older,half,full]});
 assert.deepEqual(mixedLatest.totals.years,[2025,2027]);
});

test('calendar-year surplus tile uses available income and rates even with no statements',()=>{
 const input={objects:[property(),{...property(),id:'p'}],units:[{...unit(),financingProfile:financing(20000,10000)},
  {...unit('v'),objectId:'p',financingProfile:financing(30000,10000)}],leases:[
   lease('a','2025-01-01','',[['2025-01-01','500','50','20']]),
   lease('b','2025-01-01','',[['2025-01-01','700','90','10']],'v')],year:2025};
 const report=build(input);
 assert.equal(report.totals.expenses,null);
 assert.equal(report.totals.afterFinancing,null);
 assert.deepEqual(report.availableBalance,{availableBalance:1044000,monthly:{availableBalance:87000}});
 const partial=build({...input,archive:[record()]});
 assert.equal(partial.totals.expenses,partial.units[0].expenses);
 assert.ok(partial.totals.expenses>0);
 const amounts=partial.availableBalance??partial.totals;
 const key=partial.availableBalance?'availableBalance':'afterFinancing';
 assert.equal(amounts[key],partial.totals.income-partial.totals.expenses-partial.totals.rate);
});

test('object rental area uses only rented unit master areas in each evaluated period',()=>{
 const data={objects:[property({area:'7754,58',count:'4'})],units:[unit('u','50,25'),unit('part','42,75'),unit('vacant','78,50')],
  leases:[lease('u-first','2025-01-01','2025-06-30',[['2025-01-01','500','100','50']]),
   lease('u-second','2025-07-01','',[['2025-07-01','500','100','50']]),
   lease('part','2025-03-01','2025-08-31',[['2025-03-01','400','90','40']],'part')],archive:[record(),record('part')]};
 const annualReport=build({...data,year:2025});
 assert.equal(annualReport.objects[0].area,93);
 assert.equal(annualReport.totals.area,93);
 assert.equal(Object.hasOwn(annualReport.objects[0].monthly,'area'),false);
 assert.equal(annualReport.units.find(row=>row.id==='u').area,50.25);
 assert.equal(annualReport.units.find(row=>row.id==='vacant').area,78.5);
 assert.equal(build({...data,year:2026}).objects[0].area,50.25);
 assert.equal(build({...data,year:'current',asOf:'2025-10-01'}).objects[0].area,93);
 assert.equal(build({...data,year:'latest'}).objects[0].area,93);
 assert.equal(build({...data,units:[unit('u','')],year:2025}).objects[0].area,null);
 assert.equal(build({...data,units:[],year:2025}).objects[0].area,null);
 assert.equal(build({...data,leases:[],year:2025}).objects[0].area,0);
});

test('year statuses distinguish absent, incomplete and completed statements by object',()=>{
 const {billingYearStatuses}=require('../assets/immo-profitability.js');
 const two={...property(),id:'two',fields:{...property().fields,propertyName:'Objekt Süd'}};
 const data={objects:[property(),two],units:[unit(),{...unit('other'),objectId:'two'}],archive:[record()],years:['2025','2024']};
 assert.deepEqual(billingYearStatuses(data),{'2025':'Abrechnung unvollständig','2024':'Abrechnung offen'});
 const rentWithMissingHeat=lease('lease','2025-01-01','2025-12-31',[['2025-01-01','500','100','']]);
 assert.equal(billingYearStatuses({...data,objectId:'o',leases:[rentWithMissingHeat]})['2025'],'Abrechnung erledigt');
 for(const [cold,advance,heating] of [['','100',''],['500','',''],['500','100','ungültig']]){
  const incompleteRent=lease('lease','2025-01-01','2025-12-31',[['2025-01-01',cold,advance,heating]]);
  assert.equal(billingYearStatuses({...data,objectId:'o',leases:[incompleteRent]})['2025'],'Abrechnung unvollständig');
 }
 assert.equal(billingYearStatuses({...data,objectId:'two'})['2025'],'Abrechnung offen');
 assert.equal(billingYearStatuses({...data,archive:[record('u',costRows(),{periodEnd:'2025-06-30'})],objectId:'o'})['2025'],'Abrechnung unvollständig');
 assert.equal(billingYearStatuses({...data,archive:[record('u',costRows(),{editing:true})],objectId:'o'})['2025'],'Abrechnung unvollständig');
 const draft={fields:{wizardYear:'2025',objectName:'Objekt Süd',reviewUnit:'Wohnung other'}};
 assert.equal(billingYearStatuses({...data,objectId:'two',draft})['2025'],'Abrechnung unvollständig');
 assert.equal(billingYearStatuses({...data,archive:[record(),{...record('other'),objectId:'two'}]})['2025'],'Abrechnung erledigt');
});

test('wealth uses principal and signed surplus, with no imputed component for unknown financing',()=>{
 const api=require('../assets/immo-profitability.js');
 const scope={objects:[property()],units:[unit('u','50',financing(20000,10000,5000))],
  leases:[lease('l','2025-01-01','2025-12-31',[['2025-01-01','100','0','0']])],
  archive:[record()],year:2025};
 const report=api.build(scope);
 const recorded=api.portfolioWealth(report,false);
 assert.equal(recorded.principal,120000);
 assert.ok(recorded.surplus<0);
 assert.equal(recorded.total,recorded.principal+recorded.surplus);
 const missing=api.build({...scope,archive:[],year:'current',asOf:'2025-08-01'});
 const partial=api.portfolioWealth(missing,Boolean(missing.availableBalance));
 assert.equal(partial.surplus,-120000);
 assert.equal(partial.total,0);
 assert.equal(partial.partial,true);
 const unknown=api.build({...scope,units:[unit('u','50',financing(null,10000))]});
 assert.equal(api.portfolioWealth(unknown,false).total,null);
 const unfinanced=api.build({...scope,units:[unit('u','50',{status:'unfinanced'})]});
 assert.equal(api.portfolioWealth(unfinanced,false).principal,0);
});

test('wealth follows the summary across period, object and partial balance filters',()=>{
 const api=require('../assets/immo-profitability.js');
 const data={objects:[property()],units:[unit('u','50',financing(20000,10000,5000))],
  leases:[lease('l','2025-01-01','2025-12-31',[['2025-01-01','500','0','0']])],asOf:'2025-08-01'};
 for(const year of ['current','latest',2025,2024])for(const objectId of ['','o'])for(const archive of [[],[record()]]){
  const report=api.build({...data,year,objectId,archive});
  if(!report.units.length)continue;
  const balance=report.availableBalance;
  const result=api.portfolioWealth(report,Number.isFinite(balance?.availableBalance));
  assert.equal(result.surplus,balance?.availableBalance??report.totals.afterFinancing);
  assert.equal(result.monthlySurplus,balance?.monthly.availableBalance??report.totals.monthly.afterFinancing);
  if(Number.isFinite(result.total))assert.equal(result.total,result.surplus+report.totals.principal);
 }
});
test('shared multi-year scope sums known values, deduplicates units and never backfills current financing',()=>{
 const api=require('../assets/immo-profitability.js');
 const objects=[property()];
 const units=[{...unit(),financing:{2024:financing(20000,10000)},financingProfile:financing(50000,10000)}];
 const input={objects,units,asOf:'2025-12-31',
  leases:[lease('l','2024-01-01','',[['2024-01-01','500','0','0'],['2025-01-01','700','0','0']])],
  archive:[record(),record('u',costRows(),{periodStart:'2024-01-01',periodEnd:'2024-12-31'})]};
 const report=api.build({...input,range:{from:2024,to:2025}});
 assert.equal(report.units.length,1);
 assert.equal(report.objects.length,1);
 assert.equal(report.totals.area,50);
 assert.equal(report.totals.coldRent,1440000);
 assert.equal(report.totals.monthly.coldRent,60000);
 assert.equal(report.totals.rate,840000);
 assert.equal(report.totals.monthly.rate,35000);
 const wealth=api.portfolioWealth(report,Boolean(report.availableBalance));
 assert.equal(wealth.surplus,report.totals.afterFinancing);
 const missing=api.build({...input,units:[{...units[0],financing:{}}],range:{from:2024,to:2025}});
 assert.equal(missing.rangeReports[0].totals.rate,null);
 assert.equal(missing.totals.rate,600000);
 assert.deepEqual(missing.totals.coverage.rate,{known:1,total:2});
 assert.equal(api.build({...input,range:{from:2025,to:2024}}).units.length,0);
});

test('retired acquisition information cannot restrict historical statistics or range reports',()=>{
 const input={objects:[property()],units:[unit()],leases:[lease('l','2024-01-01','2025-12-31',[['2024-01-01','500','100','20']])],
  archive:[record()],asOf:'2026-12-22',range:{from:2024,to:2025}};
 const retired={valueCents:16000000,date:'2025-08-01',acquiredOn:'2025-08-01'};
 const expected=build(input);
 assert.equal(expected.units[0].coldRent,1200000);
 for(const scope of ['objects','units']){
  assert.deepEqual(build({...input,[scope]:input[scope].map(record=>({...record,wealthBasis:retired}))}),expected);
 }
});

test('short-term income adds only the owner-approved surplus, never ancillary advances or extra tenancies',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2025-01-01','',[['2025-01-01','250','50','30']]);
 const sub=(id,start,end,amountCents,basis='total',includeSurplus=true)=>({id,contactId:id,role:'Untermieter',start,end,shortTerm:{amountCents,basis,includeSurplus}});
 const march=sub('sub','2025-03-01','2025-03-31',150000);
 assert.equal(api.regularColdRentFor(main,march.start,march.end),25000);
 assert.equal(api.shortTermSurplus({...main,residents:[march]},march.start,march.end),125000);
 const report=buildOne({leases:[{...main,residents:[march]}]});
 assert.equal(report.units[0].coldRent,425000);
 assert.equal(report.totals.shortTermSurplus,125000);
 assert.equal(report.units[0].operatingAdvance,60000);
 assert.equal(report.units[0].heatingAdvance,36000);
 assert.equal(report.totals.income,521000);
 assert.equal(report.units[0].occupancy,'Ganzjährig vermietet');
 const off=sub('sub','2025-03-01','2025-03-31',150000,'total',false);
 assert.equal(buildOne({leases:[{...main,residents:[off]}]}).totals.coldRent,300000);
 assert.equal(api.shortTermSurplus({...main,residents:[sub('small','2025-03-01','2025-03-31',15000)]},march.start,march.end),0);
 const monthly=sub('month','2025-03-01','2025-05-31',150000,'monthly');
 assert.equal(api.shortTermSurplus({...main,residents:[monthly]},monthly.start,monthly.end),375000);
 // Two simultaneous eligible bookings deduct the primary rent once.
 const overlap=sub('other','2025-03-01','2025-03-31',50000);
 assert.equal(api.shortTermSurplus({...main,residents:[march,overlap]},march.start,march.end),175000);
 const crossover=sub('cross','2025-12-15','2026-01-15',150000);
 const combined={...main,residents:[crossover]};
 const full=api.shortTermSurplus(combined,crossover.start,crossover.end);
 assert.equal(api.shortTermSurplus(combined,'2025-12-15','2025-12-31')+api.shortTermSurplus(combined,'2026-01-01','2026-01-15'),full);
 assert.equal(api.shortTermSurplus({...main,periods:[],residents:[march]},march.start,march.end),null);
 assert.equal(api.shortTermSurplus({...main,residents:[{...march,end:''}]},march.start,march.end),null);
});


test('open short-term rents are month-based, year-specific, and unresolved total rent remains informational',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2025-01-01','',[['2025-01-01','250','50','30']]);
 const open={id:'open',contactId:'open',role:'Untermieter',start:'2025-12-15',end:'',shortTerm:{amountCents:150000,basis:'monthly',includeSurplus:true}};
 const active={...main,residents:[open]};
 assert.equal(api.shortTermSurplus(active,'2025-01-01','2025-12-31'),68548);
 assert.equal(api.shortTermSurplus(active,'2026-01-01','2026-01-31'),125000);
 assert.equal(api.shortTermSurplus(active,'2025-12-01','2026-01-31'),193548);
 assert.equal(api.shortTermSurplus(active,'2025-12-01','2025-12-20')+api.shortTermSurplus(active,'2025-12-21','2025-12-31'),68548);
 assert.equal(buildOne({leases:[active]}).totals.coldRent,368548);
 const ended={...active,end:'2026-01-15'};
 assert.equal(api.shortTermSurplus(ended,'2026-01-01','2026-01-31'),60484);
 assert.equal(api.shortTermSurplus(active,'2025-01-01','2025-11-30'),0);
 const pending={...open,id:'pending',contactId:'pending',shortTerm:{...open.shortTerm,basis:'total'}};
 const unresolved=buildOne({leases:[{...main,residents:[pending]}]});
 assert.equal(unresolved.totals.coldRent,300000,'Known base rent is not lost');
 assert.equal(unresolved.totals.shortTermSurplus,0);
 assert(unresolved.units[0].issues.some(issue=>issue.includes('Gesamtpauschale ohne Auszugsdatum')));
 assert.equal(buildOne({leases:[{...main,residents:[pending,open]}]}).totals.coldRent,368548);
 const completed={...pending,end:'2025-12-31'};
 assert.equal(api.shortTermSurplus({...main,residents:[completed]},'2025-12-01','2025-12-31'),136290);
 const increased={...main,periods:[...main.periods,{validFrom:'2026-01-01',coldRent:'2000',operatingCosts:'50',heatingCosts:'30'}],residents:[open]};
 assert.equal(api.shortTermSurplus(increased,'2025-12-01','2026-01-31'),68548,'A later monthly loss must not reduce prior monthly surplus');
});

test('consecutive full-year short-term rent amounts never carry across the calendar-year boundary',()=>{
 const resident=(id,start,end,amountCents)=>({id,contactId:id,role:'Untermieter',start,end,shortTerm:{amountCents,basis:'monthly',includeSurplus:true}});
 const residents=[resident('2025','2025-01-01','2025-12-31',152500),resident('2026','2026-01-01','',155000)];
 for(const [base,expected2025,expected2026] of [['220',1566000,1596000],['1525',0,30000]]){
  const main={...lease('main','2022-03-01','',[['2022-03-01',base,'297','0']]),residents};
  const prior=buildOne({leases:[main],archive:[],year:2025}).totals;
  const next=buildOne({leases:[main],archive:[],year:2026}).totals;
  assert.equal(prior.coldRent,1830000);
  assert.equal(next.coldRent,1860000);
  assert.equal(prior.shortTermSurplus,expected2025);
  assert.equal(next.shortTermSurplus,expected2026);
  assert.equal(prior.operatingAdvance,356400);
  assert.equal(next.operatingAdvance,356400);
 }
});

test('inclusive sublet rent deducts contracted operating and heating costs once and preserves separate advances',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2025-01-01','',[['2025-01-01','250','297','0'],['2026-03-01','290','297','50']]);
 const sub=(id,start,end,amountCents,deductAncillary=true,basis='monthly')=>({id,contactId:id,role:'Untermieter',start,end,shortTerm:{amountCents,basis,includeSurplus:true,deductAncillary}});
 const active={...main,residents:[sub('2025','2025-01-01','2025-12-31',152500),sub('2026','2026-01-01','',155000)]};
 assert.deepEqual(api.shortTermCalculation(active,'2026-01-01','2026-01-31'),{surplus:100300,ancillary:29700});
 assert.equal(api.regularAncillaryFor(active,'2026-01-01','2026-01-31'),29700);
 assert.deepEqual(api.shortTermCalculation(active,'2026-03-01','2026-03-31'),{surplus:91300,ancillary:34700});
 const prior=buildOne({leases:[active],archive:[],year:2025}).totals;
 const next=buildOne({leases:[active],archive:[],year:2026}).totals;
 assert.equal(prior.coldRent,1473600);assert.equal(prior.shortTermSurplus,1173600);assert.equal(prior.operatingAdvance,356400);assert.equal(prior.income,1830000);
 assert.equal(next.coldRent,1453600);assert.equal(next.shortTermSurplus,1113600);assert.equal(next.operatingAdvance,356400);assert.equal(next.heatingAdvance,50000);assert.equal(next.income,1860000);
 const off={...active,residents:active.residents.map(r=>({...r,shortTerm:{...r.shortTerm,deductAncillary:false}}))};
 assert.equal(buildOne({leases:[off],archive:[],year:2025}).totals.coldRent,1830000);
 const overlapping={...main,residents:[sub('a','2025-01-01','2025-01-31',100000),sub('b','2025-01-01','2025-01-31',55000)]};
 assert.deepEqual(api.shortTermCalculation(overlapping,'2025-01-01','2025-01-31'),{surplus:100300,ancillary:29700});
 const partial={...main,residents:[sub('partial','2025-12-15','2026-01-15',155000)]};
 const full=api.shortTermCalculation(partial,'2025-12-01','2026-01-31');
 const p1=api.shortTermCalculation(partial,'2025-12-01','2025-12-31'),p2=api.shortTermCalculation(partial,'2026-01-01','2026-01-31');
 assert.equal(p1.surplus+p2.surplus,full.surplus);assert.equal(p1.ancillary+p2.ancillary,full.ancillary);
 const total={...main,residents:[sub('total','2025-01-01','2025-02-28',310000,true,'total')]};
 assert.deepEqual(api.shortTermCalculation(total,'2025-01-01','2025-02-28'),{surplus:200600,ancillary:59400});
 const flat={...overlapping,costMode:'flat',periods:[{validFrom:'2025-01-01',coldRent:'250',operatingCosts:'297',heatingCosts:''}]};
 assert.deepEqual(api.shortTermCalculation(flat,'2025-01-01','2025-01-31'),{surplus:100300,ancillary:29700});
 const unknown={...flat,costMode:'',periods:[{validFrom:'2025-01-01',coldRent:'250',operatingCosts:'297',heatingCosts:''}]};
 assert.equal(api.shortTermSurplus(unknown,'2025-01-01','2025-01-31'),null);
});


test('short-term income reaches the year-specific rent per m², cashflow and wealth exactly once',()=>{
 const api=require('../assets/immo-profitability.js');
 const sub=(id,start,end,amountCents,deductAncillary=false)=>({id,contactId:id,role:'Untermieter',start,end,shortTerm:{amountCents,basis:'monthly',includeSurplus:true,deductAncillary}});
 const main={...lease('main','2022-03-01','',[['2022-03-01','220','297','0'],['2024-03-01','250','297','0'],['2026-03-01','290','297','0']]),
  residents:[sub('2025','2025-01-01','2025-12-31',152500),sub('2026','2026-01-01','',155000)]};
 const financed=financing(60402,41888);
 const u={...unit('u','42,43',financed),financingProfile:financed};
 const data={objects:[property({area:'42.43'})],units:[u],leases:[main],archive:[],objectId:'o',asOf:'2026-12-25'};
 const baseline=api.build({...data,leases:[{...main,residents:[]}],year:2025});
 const y25=api.build({...data,year:2025});
 const y26=api.build({...data,year:2026});
 assert.equal(y25.currentRent,null);
 assert.equal(y26.currentRent,null);
 for(const row of [y25.totals,y25.objects[0],y25.units[0]]) {
  assert.equal(row.rentPerSqm,3594);
  assert.equal(row.coldRent,1830000);
  assert.equal(row.shortTermSurplus,1530000);
  assert.equal(row.income,2186400);
 }
 assert.equal(y25.totals.monthly.coldRent,152500);
 assert.equal(y25.availableBalance.availableBalance,1461576);
 assert.equal(y25.availableBalance.monthly.availableBalance,121798);
 const partialWealth=api.portfolioWealth(y25,true);
 assert.equal(partialWealth.principal,222168);
 assert.equal(partialWealth.total,1683744);
 assert.equal(partialWealth.monthly,140312);
 assert.equal(y25.availableBalance.availableBalance-baseline.availableBalance.availableBalance,1530000);
 assert.equal(partialWealth.total-api.portfolioWealth(baseline,true).total,1530000);
 assert.equal(y26.totals.rentPerSqm,3653);
 assert.equal(y26.totals.coldRent,1860000);
 assert.equal(y26.totals.shortTermSurplus,1520000);
 // The current view remains a today's-terms snapshot, including the active
 // sublet only; it must not replace the historical 2025 average.
 assert.equal(api.build({...data,year:'current'}).currentRent.currentRentPerSqm,3653);
 assert.equal(api.build({...data,year:'latest'}).currentRent.currentRentPerSqm,3653);
 const inclusive={...main,residents:main.residents.map(r=>({...r,shortTerm:{...r.shortTerm,deductAncillary:true}}))};
 const inc={...data,leases:[inclusive]};
 const y25inc=api.build({...inc,year:2025});
 const y26inc=api.build({...inc,year:2026});
 assert.equal(y25inc.totals.coldRent,1473600);
 assert.equal(y25inc.totals.rentPerSqm,Math.round(122800/42.43));
 assert.equal(y25inc.totals.income,1830000);
 assert.equal(y26inc.totals.rentPerSqm,Math.round(125300/42.43));
 assert.equal(y26inc.totals.income,1860000);
 assert.equal(api.build({...inc,year:'current'}).currentRent.currentRentPerSqm,Math.round(125300/42.43));
 const complete=api.build({...inc,year:2025,archive:[record()]});
 assert.equal(complete.totals.afterFinancing,complete.totals.income-complete.totals.costs-complete.totals.rate);
 assert.equal(api.portfolioWealth(complete,false).total,complete.totals.afterFinancing+complete.totals.principal);
 const range=api.build({...inc,range:{from:2025,to:2026}});
 assert.equal(range.totals.coldRent,y25inc.totals.coldRent+y26inc.totals.coldRent);
 assert.equal(range.totals.rentPerSqm,Math.round((122800+125300)/2/42.43));
 assert.deepEqual(main.periods,inclusive.periods);
});

test('current rent per m² prorates active bookings and excludes expired, future and unapproved sublets',()=>{
 const sub=(id,start,end,amountCents,includeSurplus=true,basis='monthly')=>({id,contactId:id,role:'Untermieter',start,end,shortTerm:{amountCents,basis,includeSurplus}});
 const residents=[sub('expired','2026-01-01','2026-01-12',250000),sub('active','2026-01-15','2026-02-15',150000),sub('future','2026-01-25','2026-01-31',200000),sub('off','2026-01-01','',999000,false),sub('pending','2026-01-01','',999000,true,'total')];
 const main={...lease('l','2025-01-01','',[['2025-01-01','250','297','0']]),residents};
 const data={objects:[property()],units:[unit()],leases:[main],archive:[],objectId:'o',year:'current',asOf:'2026-01-20'};
 assert.equal(build(data).currentRent.currentRentPerSqm,Math.round((25000+68548)/50));
 const unknown={...main,residents:[{...residents[1],shortTerm:{...residents[1].shortTerm,deductAncillary:true}}],periods:[{validFrom:'2025-01-01',coldRent:'250',operatingCosts:'297',heatingCosts:''}]};
 assert.equal(build({...data,leases:[unknown]}).currentRent.currentRentPerSqm,null);
});


test('dated subtenant rent changes are effective by calendar date, without changing primary terms or doubling advances',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2026-01-01','',[['2026-01-01','250','207','90'],['2026-03-01','290','207','90']]);
 const config={amountCents:155000,basis:'monthly',includeSurplus:true,deductAncillary:true};
 const amendment={id:'term-2027',validFrom:'2027-01-01',amountCents:160000,basis:'monthly',includeSurplus:true,deductAncillary:true};
 const sub={id:'sub',contactId:'contact',role:'Untermieter',start:'2026-01-01',end:'',shortTerm:{...config,terms:[amendment]}};
 const active={...main,residents:[sub]};
 const january=api.shortTermCalculation(active,'2027-01-01','2027-01-31');
 assert.deepEqual(january,{surplus:101300,ancillary:29700});
 assert.equal(api.regularColdRentFor(active,'2027-01-01','2027-01-31'),29000);
 const data={objects:[property({area:'42.43'})],units:[{...unit('u','42,43'),financingProfile:financing(60402,41888)}],leases:[active],archive:[],objectId:'o'};
 const y26=api.build({...data,year:2026}),y27=api.build({...data,year:2027});
 assert.equal(y26.totals.coldRent,1503600);assert.equal(y26.totals.shortTermSurplus,1163600);assert.equal(y26.totals.income,1860000);
 assert.equal(y27.totals.coldRent,1563600);assert.equal(y27.totals.shortTermSurplus,1215600);assert.equal(y27.totals.income,1920000);
 assert.equal(y27.totals.rentPerSqm,Math.round(130300/42.43));
 assert.equal(api.build({...data,year:'current',asOf:'2026-12-25'}).currentRent.currentRentPerSqm,Math.round(125300/42.43));
 assert.equal(api.build({...data,year:'current',asOf:'2027-01-25'}).currentRent.currentRentPerSqm,Math.round(130300/42.43));
 const noSub=api.build({...data,year:2027,leases:[main]});
 assert.equal(y27.availableBalance.availableBalance-noSub.availableBalance.availableBalance,1215600);
 assert.equal(api.portfolioWealth(y27,true).total-api.portfolioWealth(noSub,true).total,1215600);
 assert.deepEqual(active.periods,main.periods);assert.equal(sub.shortTerm.amountCents,155000);
 const mid={...main,residents:[{...sub,shortTerm:{...config,terms:[{...amendment,validFrom:'2027-01-16'}]}}]};
 assert.deepEqual(api.shortTermCalculation(mid,'2027-01-01','2027-01-31'),{surplus:98881,ancillary:29700});
 const halves=[['2027-01-01','2027-01-15'],['2027-01-16','2027-01-31']].map(([a,b])=>api.shortTermCalculation(mid,a,b));
 assert.equal(halves[0].surplus+halves[1].surplus,98881);assert.equal(halves[0].ancillary+halves[1].ancillary,29700);
 const flags={...main,residents:[{...sub,shortTerm:{...config,terms:[{...amendment,validFrom:'2027-01-01',includeSurplus:false},{...amendment,id:'term-two',validFrom:'2027-02-01',deductAncillary:false}]}}]};
 assert.deepEqual(api.shortTermCalculation(flags,'2027-01-01','2027-01-31'),{surplus:0,ancillary:0});
 assert.deepEqual(api.shortTermCalculation(flags,'2027-02-01','2027-02-28'),{surplus:131000,ancillary:0});
});

test('bounded and pending aggregate subtenant conditions use only their own durations',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2026-01-01','',[['2026-01-01','250','50','30']]);
 const base={amountCents:150000,basis:'total',includeSurplus:true};
 const sub={id:'sub',contactId:'sub',role:'Untermieter',start:'2026-01-01',end:'',shortTerm:{...base,terms:[{...base,id:'later',validFrom:'2026-02-01'}]}};
 const active={...main,residents:[sub]};
 assert.equal(api.shortTermSurplus(active,'2026-01-01','2026-01-31'),125000);
 assert.equal(api.shortTermSurplus(active,'2026-02-01','2026-02-28'),null);
 const report=buildOne({leases:[active],archive:[],year:2026});
 assert.equal(report.totals.coldRent,425000);assert.equal(report.totals.shortTermSurplus,125000);
 assert(report.units[0].issues.some(issue=>issue.includes('Gesamtpauschale ohne Auszugsdatum')));
 const ended={...active,residents:[{...sub,end:'2026-02-28'}]};
 assert.equal(api.shortTermSurplus(ended,'2026-01-01','2026-02-28'),250000);
 for(const terms of [null,[null],[{...base,validFrom:'2025-01-01'}],[{...base,validFrom:'2026-02-01'},{...base,validFrom:'2026-02-01'}]]){
  const invalid={...active,residents:[{...sub,shortTerm:{...base,terms}}]};
  assert.equal(api.shortTermSurplus(invalid,'2026-01-01','2026-01-31'),null);
 }
});

test('annual paid reserve label in the dedicated block is counted once in existing archives and approved imports',()=>{
 const label='Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)';
 const contribution=['ruecklage',[label,'Direktzuordnung','','','','132,00'],[],{basis:'unit',ocrValues:{name:'Zuführung zur Erhaltungsrücklage',originalName:label,unitOnly:true,sourceKey:'Wohnungsbezogener Jahresbetrag',total:'',share:'132,00'}}];
 const baseline=costRows().slice(0,2);
 const refs={umlagefaehig:['','1.000,00'],nicht_umlagefaehig:['','120,00']};
 const reserves=[contribution,row('ruecklage','Endbestand Erhaltungsrücklage','80.000,00'),row('ruecklage','Entnahme aus der Erhaltungsrücklage','100,00'),row('ruecklage','Erhaltungsrücklage (Soll, Summe ausgewählter Zeitraum)','144,00'),row('ruecklage','Erhaltungsrücklage Ist','999,00')];
 const rows=[...baseline,...reserves];
 const editData={rows,references:refs};
 const check=report=>{
  for(const stats of [report.units[0],report.objects[0],report.totals]){
   assert.equal(stats.reserves,13200);
   assert.equal(stats.monthly.reserves,1100);
   assert.equal(stats.allocatable,100000);
   assert.equal(stats.nonAllocatable,25200);
   assert.equal(stats.expenses,125200);
   assert.equal(stats.afterFinancing,-125200);
  }
 };
 check(buildOne({archive:[record('u',rows,{editData})]}));
 // An explicit printed reference agrees with the row, not another cost.
 check(buildOne({archive:[record('u',rows,{editData:{rows,references:{...refs,ruecklage:['19.000,00','132,00']}}})]}));
 // The same contribution reprinted in the non-allocable section is counted once.
 check(buildOne({archive:[record('u',[...rows,row('nicht_umlagefaehig','Zuführung zur Erhaltungsrücklage','132,00')],{editData:{rows:[...rows,row('nicht_umlagefaehig','Zuführung zur Erhaltungsrücklage','132,00')],references:{...refs,nicht_umlagefaehig:['','252,00']}}})]}));
 const draft={...editData,fields:{objectName:'Objekt Nord',reviewUnit:'Wohnung u',wizardFrom:annual.periodStart,wizardTo:annual.periodEnd},ocrImportAudit:{periodFrom:annual.periodStart,periodTo:annual.periodEnd,reviewRequired:false,imported:rows.length,verification:{checked:3},masterContext:{approvedObject:'o',approvedUnit:'u',approval:JSON.stringify(['identity-v2','objekt nord','wohnung u'])}}};
 check(buildOne({archive:[],draft}));
 // Exact source phrase without the dedicated contribution category is not
 // enough to infer cash expense; nor is a missing/tenant-only apartment share.
 assert.equal(buildOne({archive:[record('u',[...baseline,row('nicht_umlagefaehig',label,'132,00')])]}).totals.reserves,0);
 for(const replacement of [row('ruecklage',label,''),row('ruecklage',label,'132,00',{basis:'tenant'})]){
  assert.equal(buildOne({archive:[record('u',[...baseline,replacement])]}).totals.reserves,null);
 }
});


test('single-object averages are identical to the headline; latest portfolio weights only billed units across different years',()=>{
 const objects=[property({area:'40'}),{...property({area:'60'}),id:'p'},{...property({area:'80'}),id:'q'}];
 const units=[unit('u','40'),{...unit('v','60'),objectId:'p'},{...unit('w','80'),objectId:'q'}];
 const leases=[lease('a','2024-01-01','',[['2024-01-01','500','50','0'],['2026-01-01','600','50','0']]),
  lease('b','2024-01-01','',[['2024-01-01','900','50','0']],'v'),
  lease('c','2026-01-01','',[['2026-01-01','800','50','0']],'w')];
 const archive=[record('u'),record('v',costRows(),{objectId:'p',year:'2024',periodStart:'2024-01-01',periodEnd:'2024-12-31'})];
 const input={objects,units,leases,archive,asOf:'2026-12-26'};
 for(const year of ['current','latest',2025]){
  const single=build({...input,year,objectId:'o'});
  assert.equal(single.totals.rentPerSqm,year==='current'?1500:1250);
  assert.equal(single.objects[0].rentPerSqm,single.totals.rentPerSqm);
  assert.equal(single.units[0].rentPerSqm,single.totals.rentPerSqm);
  if(year==='current'||year==='latest')assert.equal(single.currentRent.currentRentPerSqm,1500,'Current contract snapshot is informational only');
 }
 const latest=build({...input,year:'latest'});
 assert.deepEqual(latest.units.map(u=>u.id),['u','v']);
 assert.equal(latest.totals.rentPerSqm,1400);
 assert.equal(latest.totals.mixedPeriods,true);
 assert.deepEqual(latest.totals.years,[2024,2025]);
 const current=build({...input,year:'current'});
 assert.deepEqual(current.units.map(u=>u.id),['u','v','w']);
 assert.equal(current.totals.rentPerSqm,Math.round((60000+90000+80000)/180));
 assert.equal(current.units[2].expenses,null);
 assert.equal(current.totals.unbilledUnits,3);
 assert.deepEqual(current.totals.years,[2026]);
});

test('multi-year object and headline aggregate exactly the same known-area bases',()=>{
 const input={objects:[property({count:'2',area:'40'})],units:[unit('u','40'),unit('v','')],
  leases:[lease('a','2024-01-01','',[['2024-01-01','500','0','0']]),lease('b','2024-01-01','',[['2024-01-01','1000','0','0']],'v')],
  archive:[],asOf:'2026-12-26',range:{from:2024,to:2025},objectId:'o'};
 const report=build(input);
 assert.equal(report.units[0].rentPerSqm,1250);
 assert.equal(report.units[1].rentPerSqm,null);
 assert.equal(report.objects[0].rentPerSqm,1250);
 assert.equal(report.totals.rentPerSqm,1250);
 assert.deepEqual(report.objects[0].rentPerSqmBasis,report.totals.rentPerSqmBasis);
});

test('multiple credits, dated conditions, annual bank values and undated corrections stay in their proper years',()=>{
 const first={id:'loan-a',name:'Immobilienkredit',start:'2020-01-01',end:'',termMonths:null,principalCents:15000000,undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,
  terms:[{id:'term-a',validFrom:'2020-01-01',monthlyRateCents:60000,monthlyInterestCents:20000},{id:'term-b',validFrom:'2026-07-01',monthlyRateCents:75000,monthlyInterestCents:26000}],
  annualValues:[{id:'bank-a',year:2025,interestCents:240000,principalCents:480000,specialRepaymentCents:500000}]};
 const second={id:'loan-b',name:'Modernisierungskredit',start:'2024-01-01',end:'',termMonths:null,principalCents:2500000,undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,
  terms:[{id:'term-c',validFrom:'2024-01-01',monthlyRateCents:18000,monthlyInterestCents:9000}],annualValues:[]};
 const profile={status:'financed',annualDepreciationCents:240000,loans:[first,second]};
 const api=require('../assets/immo-profitability.js'),overview=api.loanOverview(profile,'2026-12-26');
 assert.equal(overview.monthly,93000);assert.equal(overview.annual,1026000);
 const calc=year=>api.financeForPeriods(profile,[{from:Date.parse(year+'-01-01')/86400000,to:Date.parse(year+'-12-31')/86400000}]);
 assert.deepEqual(calc(2025),{rate:1436000,interest:348000,principal:1088000,depreciation:240000,partialSpecial:false});
 assert.deepEqual(calc(2026),{rate:1026000,interest:384000,principal:642000,depreciation:240000,partialSpecial:false});
 const estimated=api.estimatesFor(profile,2026);
 assert.deepEqual(estimated.map(x=>x.cents),[11086000,2176000]);
 const corrected={...profile,loans:[{...first,undatedSpecialRepaymentCents:100000,undatedSpecialRepaymentYear:2026},second]};
 assert.equal(api.estimatesFor(corrected,2025)[0].cents,api.estimatesFor(profile,2025)[0].cents);
 assert.equal(api.estimatesFor(corrected,2026)[0].cents,10986000);
 assert.equal(api.loanOverview(corrected,'2026-12-26').annual,overview.annual);
 const result=year=>buildOne({year,objects:[{...property(),financingProfile:profile}],units:[unit()],leases:[lease('a','2020-01-01','',[['2020-01-01','1200','100','50']])],archive:[record('u',costRows(),{year,periodStart:year+'-01-01',periodEnd:year+'-12-31'})]});
 assert.equal(result(2025).totals.rate,1436000);assert.equal(result(2025).totals.principal,1088000);
 assert.equal(result(2026).totals.rate,1026000);
 assert.deepEqual(result(2026).objects[0].loanEstimates.map(x=>x.cents),[11086000,2176000]);
 const range=buildOne({objects:[{...property(),financingProfile:profile}],units:[unit()],range:{from:2025,to:2026},asOf:'2026-12-26',leases:[lease('a','2020-01-01','',[['2020-01-01','1200','100','50']])],archive:[record(),record('u',costRows(),{year:2026,periodStart:'2026-01-01',periodEnd:'2026-12-31'})]});
 assert.equal(range.totals.rate,2462000);
 const partial=api.financeForPeriods(profile,[{from:Date.parse('2025-01-01')/86400000,to:Date.parse('2025-06-30')/86400000}]);
 assert.equal(partial.rate,null);assert.equal(partial.partialSpecial,true);
 const refinancing={...profile,loans:[{...first,end:'2026-06-30',terms:first.terms.slice(0,1)},{...second,id:'refinance',start:'2026-07-01',terms:[{...second.terms[0],validFrom:'2026-07-01',monthlyRateCents:75000,monthlyInterestCents:26000}]}]};
 assert.equal(api.loanOverview(refinancing,'2026-12-26').annual,810000);
 assert.equal(api.estimatesFor(refinancing,2026).length,1);
});

test('dated opening balance reconciles prior debt and controls the new debt estimate',()=>{
 const api=require('../assets/immo-profitability.js');
 const loan={id:'forward',name:'Anschlussfinanzierung',start:'2020-11-30',end:'',termMonths:60,principalCents:17000000,
  undatedSpecialRepaymentCents:5000000,undatedSpecialRepaymentYear:2025,terms:[
  {id:'initial',validFrom:'2020-11-30',monthlyRateCents:31200,monthlyInterestCents:200},
  {id:'forward-term',validFrom:'2025-11-30',monthlyRateCents:60402,monthlyInterestCents:41888}],
  annualValues:[{id:'bank-transition',year:2025,interestCents:40000,principalCents:350000,specialRepaymentCents:200000},
   {id:'bank-2026',year:2026,interestCents:500000,principalCents:240000,specialRepaymentCents:100000}]};
 const profile={status:'financed',annualDepreciationCents:null,loans:[loan]};
 const newProfile=structuredClone(profile);newProfile.loans[0].terms[1].openingBalanceCents=6000000;
 const calc=(p,y)=>api.financeForPeriods(p,[{from:Date.parse(y+'-01-01')/86400000,to:Date.parse(y+'-12-31')/86400000}]);
 assert.ok(api.estimatesFor(newProfile,2024)[0].cents<api.estimatesFor(profile,2024)[0].cents);
 const first=api.estimatesFor(newProfile,2025)[0];
 // From Nov 30 onward: one day of November and full December, no
 // pre-snapshot annual or cumulative payments subtracted again.
 assert.deepEqual(first,{cents:6000000-Math.round(18514*(1+1/30)),asOf:'2025-12-31',termLimited:false,label:'Anschlussfinanzierung',basisDate:'2025-11-30'});
 assert.equal(api.estimatesFor(newProfile,2026)[0].cents,first.cents-340000);
 assert.equal(api.estimatesFor(newProfile,2027)[0].cents,first.cents-340000-18514*12);
 for(const year of [2026,2027])assert.deepEqual(calc(newProfile,year),calc(profile,year));
 const diff=calc(newProfile,2024).estimatedAdditionalPrincipal;
 assert.ok(diff>0);assert.equal(calc(newProfile,2024).rate-calc(profile,2024).rate,diff);
 assert.equal(calc(newProfile,2024).principal-calc(profile,2024).principal,diff);
 assert.equal(calc(newProfile,2024).interest,calc(profile,2024).interest);
 const renewed=structuredClone(newProfile);renewed.loans[0].terms.push({id:'later',validFrom:'2027-01-01',monthlyRateCents:80000,monthlyInterestCents:30000,openingBalanceCents:5000000});
 assert.equal(api.estimatesFor(renewed,2027)[0].cents,4400000);
 assert.deepEqual(api.estimatesFor(renewed,2026),api.estimatesFor(newProfile,2026));
 const unknown=structuredClone(newProfile);unknown.loans[0].principalCents=null;
 assert.deepEqual(api.estimatesFor(unknown,2024),[]);
 assert.deepEqual(api.estimatesFor(unknown,2025),api.estimatesFor(newProfile,2025));
 const zero=structuredClone(newProfile);zero.loans[0].terms[1].openingBalanceCents=0;assert.equal(api.estimatesFor(zero,2026)[0].cents,0);
});
test('additional inferred principal spreads exactly across five years, excludes complete bank years and preserves wealth',()=>{
 const api=require('../assets/immo-profitability.js'),loan={id:'a',start:'2020-01-01',end:'',principalCents:15000000,termMonths:null,
  undatedSpecialRepaymentCents:null,undatedSpecialRepaymentYear:null,terms:[
  {id:'base',validFrom:'2020-01-01',monthlyRateCents:60000,monthlyInterestCents:10000},
  {id:'renewed',validFrom:'2025-01-01',monthlyRateCents:70000,monthlyInterestCents:20000,openingBalanceCents:7000000}],annualValues:[]};
 const profile={status:'financed',annualDepreciationCents:0,loans:[loan]},period=y=>({from:Date.parse(y+'-01-01')/86400000,to:Date.parse(y+'-12-31')/86400000});
 const base=structuredClone(profile);delete base.loans[0].terms[1].openingBalanceCents;
 const schedule=api.inferredPrincipalSchedule(loan,'2025-01-02');
 assert.deepEqual(schedule.items.map(x=>x.cents),[1000000,1000000,1000000,1000000,1000000]);
 assert.deepEqual(api.inferredPrincipalSchedule(loan,'2024-12-31').items,[]);
 for(let y=2020;y<2025;y++){
  const annual=api.financeForPeriods(profile,[period(y)]),ordinary=api.financeForPeriods(base,[period(y)]);
  assert.equal(annual.estimatedAdditionalPrincipal,1000000);
  assert.equal(annual.principal-ordinary.principal,1000000);
  assert.equal(annual.rate-ordinary.rate,1000000);
  assert.equal(annual.interest,ordinary.interest);
  assert.equal(annual.principal-annual.rate,ordinary.principal-ordinary.rate);
 }
 assert.equal(api.estimatesFor(profile,2024)[0].cents,7000000);
 assert.equal(api.estimatesFor(profile,2025)[0].cents,6400000);
 const known=structuredClone(loan);known.annualValues=[{id:'bank',year:2022,interestCents:120000,principalCents:600000,specialRepaymentCents:1000000}];
 assert.deepEqual(api.inferredPrincipalSchedule(known,'2025-01-02').items.map(x=>x.cents),[1000000,1000000,1000000,1000000]);
 assert.equal(api.financeForPeriods({...profile,loans:[known]},[period(2022)]).estimatedAdditionalPrincipal,undefined);
 const high=structuredClone(loan);high.terms[1].openingBalanceCents=14000000;
 assert.equal(api.inferredPrincipalSchedule(high,'2025-01-02').items.length,0);
 assert.equal(api.inferredPrincipalSchedule(high,'2025-01-02').unresolved.length,1);
 const half={from:Date.parse('2020-01-01')/86400000,to:Date.parse('2020-06-30')/86400000};
 assert.equal(api.financeForPeriods(profile,[half]).estimatedAdditionalPrincipal,500000);
});
test('subtenant deletion protects only positively paid, included, accounted periods',()=>{
 const api=require('../assets/immo-profitability.js');
 const main=lease('lease','2025-01-01','',[['2025-01-01','250','207','90']]);
 const sub={id:'sub',role:'Untermieter',start:'2025-01-01',end:'2026-12-31',shortTerm:{amountCents:152500,basis:'monthly',includeSurplus:true,terms:[{id:'later',validFrom:'2026-01-01',amountCents:155000,basis:'monthly',includeSurplus:false}]}};
 const archived=record('u'),future=record('u',[],{periodStart:'2026-01-01',periodEnd:'2026-12-31'});
 const protectedBy=(r,records)=>api.subtenantArchivedIncome(main,r,records);
 assert.equal(protectedBy(sub,[]),false);
 assert.equal(protectedBy(sub,[archived]),true);
 assert.equal(protectedBy(sub,[future]),false);
 assert.equal(protectedBy(sub,[record('other')]),false);
 assert.equal(protectedBy(sub,[{unitId:'u',year:'2025'}]),true);
 assert.equal(protectedBy(sub,[{unitId:'u',year:'2026'}]),false);
 assert.equal(protectedBy(sub,[{unitId:'other',history:[archived]}]),true);
 assert.equal(protectedBy({...sub,shortTerm:undefined},[archived]),false);
 assert.equal(protectedBy({...sub,shortTerm:{amountCents:0,basis:'monthly',includeSurplus:true}},[archived]),false);
 assert.equal(protectedBy({...sub,shortTerm:{amountCents:180000,basis:'monthly',includeSurplus:false}},[archived]),false);
 assert.equal(protectedBy({...sub,end:'',shortTerm:{amountCents:180000,basis:'total',includeSurplus:true}},[archived]),false);
 assert.equal(protectedBy(sub,[{...archived,leaseId:main.id,periodStart:'2025-12-01',periodEnd:'2025-12-31',editData:{fields:{wizardFrom:'2025-01-01',wizardTo:'2025-12-31'}}}]),true);
 const paid={...sub,end:'2025-12-31',shortTerm:{amountCents:152500,basis:'monthly',includeSurplus:true}};
 const unpaid={...paid,id:'unpaid',shortTerm:{amountCents:0,basis:'monthly',includeSurplus:true,deductAncillary:true}};
 assert.deepEqual(api.shortTermCalculation({...main,residents:[paid,unpaid]},'2025-01-01','2025-12-31'),api.shortTermCalculation({...main,residents:[paid]},'2025-01-01','2025-12-31'));
});

test('independent typed loans with overlapping periods distribute only their own special repayments',()=>{
 const api=require('../assets/immo-profitability.js');
 const date=s=>Date.parse(s)/86400000;
 const year=y=>({from:date(y+'-01-01'),to:date(y+'-12-31')});
 const a={id:'a',kind:'mortgage',name:'Immobiliendarlehen',start:'2020-01-01',end:'2024-12-31',termMonths:60,principalCents:20000000,specialRepaymentCents:4000000,terms:[{validFrom:'2020-01-01',monthlyRateCents:80000,monthlyInterestCents:30000}],annualValues:[]};
 const b={id:'b',kind:'refinancing',name:'Anschlussfinanzierung',start:'2025-01-01',end:'2034-12-31',termMonths:120,principalCents:13000000,specialRepaymentCents:1200000,terms:[{validFrom:'2025-01-01',monthlyRateCents:75000,monthlyInterestCents:35000}],annualValues:[]};
 const c={id:'c',kind:'subsidized',name:'Förderdarlehen',start:'2024-07-01',end:'2034-06-30',termMonths:120,principalCents:2000000,specialRepaymentCents:null,terms:[{validFrom:'2024-07-01',monthlyRateCents:15000,monthlyInterestCents:5000}],annualValues:[]};
 const profile={loans:[a,b,c],annualDepreciationCents:null};
 assert.equal(api.financeForPeriods(profile,[year(2020)]).estimatedAdditionalPrincipal,800000);
 assert.equal(api.financeForPeriods(profile,[year(2024)]).rate,1850000);
 assert.equal(api.financeForPeriods(profile,[year(2024)]).interest,390000);
 assert.equal(api.financeForPeriods(profile,[year(2024)]).principal,1460000);
 assert.equal(api.financeForPeriods(profile,[year(2025)]).rate,1200000);
 assert.equal(api.financeForPeriods(profile,[year(2025)]).interest,480000);
 assert.equal(api.financeForPeriods(profile,[year(2025)]).principal,720000);
 assert.equal(api.financeForPeriods(profile,[year(2035)]).rate,0);
 const partial={...a,start:'2020-04-15',end:'2025-04-14',specialRepaymentCents:4000001,annualValues:[]};
 partial.terms=[{...a.terms[0],validFrom:partial.start}];
 let total=0;for(let y=2020;y<=2025;y++)total+=api.financeForPeriods({loans:[partial]},[year(y)]).estimatedAdditionalPrincipal||0;
 assert.equal(total,4000001);
 const withOld={...a,annualValues:[{year:2022,interestCents:360000,principalCents:600000,specialRepaymentCents:800000}],undatedSpecialRepaymentCents:500000,undatedSpecialRepaymentYear:2022};
 assert.equal(api.financeForPeriods({loans:[withOld]},[year(2022)]).principal,1400000,'legacy annual special is not counted twice');
 assert.equal(api.estimatesFor({loans:[withOld]},2022)[0].cents,15800000);
});


test('independent loan end balance matches period principal and responds to special repayments',()=>{
 const api=require('../assets/immo-profitability.js');
 const loan={kind:'mortgage',start:'2020-11-30',end:'2025-11-29',principalCents:17960000,specialRepaymentCents:null,terms:[{validFrom:'2020-11-30',monthlyRateCents:32000,monthlyInterestCents:200}],annualValues:[]};
 assert.equal(api.loanEndBalance(loan),16052000);
 assert.equal(api.loanEndBalance({...loan,specialRepaymentCents:1052000}),15000000);
 assert.equal(api.loanEndBalance({...loan,specialRepaymentCents:17000000}),0);
 assert.equal(api.loanEndBalance({...loan,end:''}),null);
 assert.equal(api.loanEndBalance({...loan,principalCents:null}),null);
 assert.equal(api.loanEndBalance({...loan,specialRepaymentCents:18000000}),null);
 const bank={...loan,annualValues:[{year:2022,principalCents:500000}],specialRepaymentCents:500000};
 const day=value=>Date.parse(value+'T00:00:00Z')/86400000;
 assert.equal(api.loanEndBalance(bank),bank.principalCents-api.financeForPeriods({loans:[bank]},[{from:day(bank.start),to:day(bank.end)}]).principal);
});


test('overpayment is distinguishable from exact payoff without rewriting historical payments',()=>{
 const api=require('../assets/immo-profitability.js');
 const loan={kind:'mortgage',start:'2026-01-01',end:'2026-12-31',principalCents:1200000,specialRepaymentCents:null,terms:[{validFrom:'2026-01-01',monthlyRateCents:100000,monthlyInterestCents:0}],annualValues:[]};
 assert.deepEqual(api.loanEndBalanceCheck(loan),{balance:0,overpayment:0,principal:1200000});
 const over={...loan,specialRepaymentCents:100000};
 assert.deepEqual(api.loanEndBalanceCheck(over),{balance:0,overpayment:100000,principal:1300000});
 assert.deepEqual(api.loanEndBalanceCheck({...over,principalCents:1400000}),{balance:100000,overpayment:0,principal:1300000});
 assert.deepEqual(api.loanEndBalanceCheck({...loan,specialRepaymentCents:1300000}),{balance:0,overpayment:1300000,principal:2500000});
 const period={from:Date.parse(loan.start)/86400000,to:Date.parse(loan.end)/86400000};
 assert.equal(api.financeForPeriods({loans:[over,loan]},[period]).principal,2500000,'existing history is not silently capped');
 assert.equal(api.loanEndBalanceCheck({...loan,annualValues:[{year:2026,principalCents:1100000}]}).balance,100000);
 const partial={...loan,start:'2025-11-30',end:'2026-02-01',principalCents:206904,terms:[{...loan.terms[0],validFrom:'2025-11-30'}]};
 assert.equal(api.loanEndBalanceCheck(partial).overpayment,0);
 assert.equal(api.loanEndBalanceCheck({...partial,principalCents:206903}).overpayment,1);
 assert.equal(api.loanEndBalanceCheck({...loan,end:''}),null);
});


test('latest statistics exclude future statements, including a future end date and roll forward on New Year',()=>{
 const later=record('u',costRows('2.000,00'),{year:2027,periodStart:'2027-01-01',periodEnd:'2027-12-31'});
 const crossing=record('u',costRows('3.000,00'),{year:2026,periodStart:'2026-07-01',periodEnd:'2027-06-30'});
 const malformed=record('u',costRows('4.000,00'),{year:2035,periodStart:'2026-01-01',periodEnd:'2026-12-31'});
 for(const objectId of ['', 'o']){
  const input={year:'latest',objectId,archive:[record(),later,crossing,malformed]};
  const old=buildOne({...input,asOf:'2026-12-31'});
  assert.deepEqual(old.totals.years,[2025]);assert.equal(old.totals.allocatable,100000);
  const next=buildOne({...input,asOf:'2027-01-01'});
  assert.deepEqual(next.totals.years,[2027]);assert.equal(next.totals.allocatable,200000);
 }
});

test('cashflow for selected periods retains all vacancy costs and all credit payments, including full vacancy',()=>{
 const costs=[row('umlagefaehig','Wasser','1.200,00'),row('nicht_umlagefaehig','Verwalter','120,00'),row('ruecklage','Erhaltungsrücklage','240,00')];
 const archive=[record('u',costs)];
 const units=[{...unit(),financingProfile:financing(30000,10000,50000)}];
 const partial=lease('partial','2025-01-01','2025-06-30',[['2025-01-01','500','100','50']]);
 for(const year of ['current','latest',2025]){
  const input={objects:[property()],units,archive,year,asOf:'2025-09-30'};
  for(const [leases,expected,income,vacancy] of [[[partial],-126000,390000,184/365*100],[[],-516000,0,100]]){
   const report=build({...input,leases});
   for(const r of [report.units[0],report.objects[0],report.totals]){
    assert.equal(r.income,income);assert.equal(r.expenses,156000);assert.equal(r.nonAllocatable,36000);
    assert.equal(r.rate,360000);assert.equal(r.interest,120000);assert.equal(r.principal,240000);
    assert.equal(r.afterFinancing,expected);assert.equal(r.monthly.afterFinancing,expected/12);
    assert(Math.abs(r.vacancyPercent-vacancy)<1e-8);
   }
   assert.equal(report.availableBalance,null);
  }
 }
 const half=build({objects:[property()],units,archive:[record('u',costs,{periodStart:'2025-07-01'})],leases:[partial],year:'latest',asOf:'2025-12-31'});
 assert.equal(half.totals.months,6);assert.equal(half.totals.vacancyPercent,100);assert.equal(half.totals.afterFinancing,-336000);assert.equal(half.totals.monthly.afterFinancing,-56000);
});

test('missing rent or cost must not become complete cashflow at any rollup',()=>{
 const units=[{...unit(),financingProfile:financing(30000,10000)}];
 const valid=lease('partial','2025-01-01','2025-06-30',[['2025-01-01','500','100','50']]);
 const invalid=lease('partial','2025-01-01','2025-06-30',[['2025-01-01','','100','50']]);
 for(const [leases,archive,expected] of [
  [[invalid],[record('u',costRows('1.200,00'))],-426000],
  [[valid],[record('u',[row('umlagefaehig','Wasser','1.200,00')])],-90000]
 ]){
  const report=build({objects:[property()],units,leases,archive,year:2025,asOf:'2025-12-31'});
  for(const r of [report.units[0],report.objects[0],report.totals]){
   assert.equal(r.afterFinancing,null);assert.equal(r.monthly.afterFinancing,null);
   assert.deepEqual(r.coverage.afterFinancing,{known:0,total:1});
  }
  assert.equal(report.availableBalance.availableBalance,expected);
  assert.equal(report.availableBalance.monthly.availableBalance,expected/12);
 }
});
