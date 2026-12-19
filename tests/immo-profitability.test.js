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
 assert.equal(one.beforeFinancing,581000);
 assert.equal(one.rate,0);
 assert.equal(one.afterFinancing,581000);
 assert.equal(one.taxable,null);
});
test('mid-month changes use calendar days and overlapping leases do not double count',()=>{
 const a=lease('a','2024-02-15','2024-02-29',[['2024-02-15','580','0','0']]);
 const one=buildOne({year:2024,leases:[a]}).units[0];
 assert.equal(one.coldRent,30000);
 const b=lease('b','2024-02-20','2024-02-29',[['2024-02-20','900','0','0']]);
 assert.equal(buildOne({year:2024,leases:[a,b]}).units[0].coldRent,null);
});
test('newest active snapshot replaces earlier tenant/owner year costs; embedded history is never summed',()=>{
 const base=record();
 const duplicate=record('u',costRows(),{leaseId:'other'});
 const corrected=record('u',costRows('1.234,00'),{leaseId:'new',version:1,savedAt:'2026-04-04T00:00:00Z',history:[base]});
 const result=buildOne({archive:[duplicate,base,corrected]}).units[0];
 assert.equal(result.allocatable,123400);
 assert.equal(result.costs,135400);
 assert.equal(result.credits,undefined);
 assert.equal(buildOne({archive:[base,{...corrected,editing:true}]}).units[0].costs,null);
});
test('non-overlapping periods are combined; cross-year costs are apportioned without duplicate cents',()=>{
 const left=record('u',costRows('365,00'),{periodStart:'2024-07-01',periodEnd:'2025-06-30'});
 const right=record('u',costRows('184,00'),{periodStart:'2025-07-01',periodEnd:'2025-12-31'});
 const result=buildOne({archive:[left,right]}).units[0];
 assert.equal(result.allocatable,36500);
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
 assert.equal(partial.costs,12000);
 assert.equal(partial.partialCosts,true);
 assert.equal(partial.beforeFinancing,null);
});
test('building finance is counted once and area-distributed with additive unit loan and excludes reserves',()=>{
 const obj=property({area:'100.00',count:'2',own:financing(20001,10000,100001)});
 const u1=unit('u','40,00',financing(5000,3000,120));
 const u2=unit('v','60,00');
 const {objects,units,totals}=buildOne({objects:[obj],units:[u1,u2],archive:[record('u'),record('v')]});
 assert.equal(objects[0].rate,300012);
 assert.equal(objects[0].interest,156000);
 assert.equal(objects[0].principal,144012);
 assert.equal(objects[0].depreciation,100121);
 assert.equal(objects[0].costs,224000);
 assert.equal(objects[0].reserves,undefined);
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
 assert.equal(buildOne({draft}).units[0].allocatable,100000);
 draft.ocrImportAudit.reviewRequired=true;
 assert.equal(buildOne({archive:[],draft}).units[0].costs,null);
});
test('portfolio filter uses IDs and incomplete selected rows do not turn into zero',()=>{
 const second={...property(),id:'other'};
 const u2={...unit('other-unit'),objectId:'other'};
 const all=buildOne({objects:[property(),second],units:[unit(),u2]});
 assert.equal(all.totals.costs,112000);
 assert.deepEqual(all.totals.coverage.costs,{known:1,total:2});
 assert.equal(all.totals.beforeFinancing,-112000);
 assert.deepEqual(all.totals.coverage.beforeFinancing,{known:1,total:2});
 const filtered=buildOne({objects:[property(),second],units:[unit(),u2],objectId:'o'});
 assert.equal(filtered.totals.costs,112000);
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
 assert.equal(result.totals.afterFinancing,189000);
 assert.equal(result.totals.monthly.afterFinancing,38000);
 assert.deepEqual(result.units.map(x=>x.afterFinancing),[150000,39000]);
 assert.equal(result.totals.mixedPeriods,true);
});
test('explicit financing removal suppresses legacy fallback, otherwise use most recent legacy profile',()=>{
 const legacy={...unit(),financing:{2025:financing(100,50),2026:financing(200,100)}};
 assert.equal(buildOne({units:[legacy]}).units[0].rate,2400);
 assert.equal(buildOne({units:[{...legacy,financingProfile:null}]}).units[0].rate,0);
 assert.equal(buildOne({units:[{...legacy,financingProfile:financing(300,100)}]}).units[0].rate,3600);
});
test('income includes contractual rent and advances; costs exclude credits, reserves and financing',()=>{
 const one=lease('a','2025-01-01','',[['2025-01-01','500','50','20']]);
 const result=buildOne({year:2025,units:[{...unit(),financingProfile:financing(20000,10000)}],leases:[one]});
 assert.equal(result.totals.income,684000);
 assert.equal(result.totals.expenses,112000);
 assert.equal(result.totals.rate,240000);
 assert.equal(result.totals.monthly.income,57000);
 assert.equal(result.totals.monthly.expenses,9333);
 assert.equal(result.totals.rentPerSqm,1000);
 assert.deepEqual(result.totals.coverage.expenses,{known:1,total:1});
});
test('selection sums only available totals, identifies partial coverage, and respects actual months',()=>{
 const records=[record('u',costRows(),{year:'2025',periodStart:'2025-07-01',periodEnd:'2025-12-31'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','500','50','20']])];
 const result=buildOne({year:'latest',units:[unit(),unit('v')],archive:records,leases});
 assert.equal(result.totals.income,342000);
 assert.equal(result.totals.expenses,112000);
 assert.equal(result.totals.monthly.income,57000);
 assert.equal(result.totals.rentPerSqm,500);
 assert.deepEqual(result.totals.coverage.income,{known:1,total:2});
 assert.deepEqual(result.totals.coverage.expenses,{known:1,total:2});
 assert.equal(result.totals.afterFinancing,230000);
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
 const extra=row('ruecklage','Rücklage','999,00');
 const credit=row('einnahmen','Gutschrift','999,00');
 const newest=record('u',[extra,credit],{year:2026,periodStart:'2026-01-01',periodEnd:'2026-12-31'});
 const onlyExtras=buildOne({year:'latest',archive:[newest]}).units[0];
 assert.equal(onlyExtras.costs,null);
 const mixed=buildOne({year:'latest',archive:[record(),newest,record('u',[...costRows().slice(0,2),extra,credit])]}).units[0];
 assert.deepEqual(mixed.years,[2025]);
 assert.equal(mixed.costs,112000);
 assert.equal(mixed.beforeFinancing,-112000);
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
   assert.equal(result.nonAllocatable,12000);
   assert.equal(result.costs,112000);
   assert.deepEqual(result.periods,[{from:'2025-01-01',to:'2025-12-31'}]);
  }
 }
 const replacement={...late,savedAt:'2026-04-04T00:00:00Z',version:1,editData:{...editData,rows:costRows('1.234,00')},history:[late]};
 assert.equal(buildOne({archive:[owner,early,replacement]}).units[0].costs,135400);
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
 assert.equal(none.afterFinancing,1570000);
 assert.deepEqual(none.coverage.rate,{known:2,total:2});
 const withLoan=run({financingProfile:financing(5000,1000)});
 assert.equal(withLoan.rate,240000);
 assert.equal(withLoan.afterFinancing,1510000);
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
 assert.deepEqual(result.objects.map(x=>x.afterFinancing),[572000,156000]);
 assert.equal(result.totals.afterFinancing,728000);
 assert.equal(result.totals.afterFinancing,result.totals.income-result.totals.expenses-result.totals.rate);
 assert.equal(result.totals.monthly.afterFinancing,result.totals.monthly.income-result.totals.monthly.expenses-result.totals.monthly.rate);
 assert.equal(result.totals.mixedPeriods,true);
 const filtered=build({...parameters,objectId:'p'});
 assert.equal(filtered.totals.afterFinancing,156000);
 assert.equal(filtered.totals.mixedPeriods,false);
});

test('uses verified owner-report subtotals for the assigned unit, not WEG totals or reserves',()=>{
 const node=(tag,cls='',...children)=>[tag,cls,null,children];
 const textCell=(v)=>node('td','',v);
 const h=(v)=>node('h2','a4-section',v);
 const table=(amounts,subtotal,grandTotal=subtotal)=>node('table','a4-table',
  node('thead','',node('tr','',...['Position','Hinweis','Schlüssel','Gesamtkosten','Gesamtanteil','Ihr Anteil','Ihr Betrag'].map(v=>node('th','',v)))),
  node('tbody','',...amounts.map((v,i)=>node('tr','',...['Sachkosten '+i,'','Wohnfläche','12.345,00 €','1234','1',v].map(textCell))),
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
 assert.equal(result.nonAllocatable,43965);
 assert.equal(result.costs,325064);
 assert.equal(buildOne({archive:[{...owner,editData:undefined}]}).units[0].costs,325064);
 assert.equal(buildOne({archive:[{...owner,editing:true}]}).units[0].costs,null);
 assert.equal(buildOne({archive:[{...owner,unitId:'other'}]}).units[0].costs,null);
 assert.equal(buildOne({archive:[{...renter,report:ownerReport,editData:undefined}]}).units[0].costs,null);
 const corrected={...renter,version:1,editData:{...editData,rows:costRows('2.222,00'),references:{}}};
 assert.equal(buildOne({archive:[owner,corrected]}).units[0].allocatable,222200);
 const unreliable=report(part('Mieter/in','02.01.2025','31.12.2025'),h('Umlagefähige Kosten'),table(['2.810,99 €'],'2.810,99 €'),
  part('Vermieter/in','01.01.2025','31.12.2025'),h('Nicht umlagefähige Kosten'),table(['439,65 €'],'440,65 €'));
 assert.equal(buildOne({archive:[{...owner,editData:undefined,report:unreliable}]}).units[0].costs,null);
});

test('portfolio surplus uses known income minus archived costs and financing, preserving partial coverage',()=>{
 const objects=[property(),{...property(),id:'p'}];
 const units=[{...unit(),financingProfile:financing(15000,10000)}, {...unit('v'),objectId:'p'}];
 const archive=[record('u'),record('v',costRows(),{objectId:'p'})];
 const leases=[lease('a','2025-01-01','',[['2025-01-01','1000','100','']]),
  lease('b','2025-01-01','',[['2025-01-01','500','50','10']],'v')];
 const {totals,units:details}=build({objects,units,archive,leases,year:'latest'});
 assert.equal(totals.income,1992000);
 assert.equal(totals.expenses,224000);
 assert.equal(totals.rate,180000);
 assert.equal(totals.afterFinancing,1588000);
 assert.equal(totals.monthly.afterFinancing,totals.monthly.income-totals.monthly.expenses-totals.monthly.rate);
 assert.deepEqual(totals.coverage.afterFinancing,{known:1,total:2});
 assert.equal(details[0].afterFinancing,null);
 const unavailable=build({objects,units,archive:[],leases,year:'latest'}).totals;
 assert.equal(unavailable.expenses,null);
 assert.equal(unavailable.afterFinancing,null);
});
