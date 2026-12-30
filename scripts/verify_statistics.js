'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const site=process.argv[2]||'_site',coreCode=fs.readFileSync(site+'/statistics-core.js','utf8');
function core(){const context={Intl,Date,URL};context.window=context;vm.createContext(context);vm.runInContext(coreCode,context);return context.NICStatsCore;}
const C=core(),date=new Date('2026-10-23T09:00:00Z');let data=C.empty();
for(const type of ['page_view','calculator_use','calculate','pdf_download','pdf_share'])data=C.record(data,type,'rent',{device:'Smartphone',os:'iOS / iPadOS',source:'google.com'},date);
assert(C.CALCULATORS.includes('settlement'));assert(C.SECTIONS.includes('settlement'));
// Older local daily records do not have a settlement bucket: keep them intact.
data=C.record(data,'page_view','settlement',{device:'Smartphone',os:'iOS / iPadOS',source:'google.com'},date);
assert.equal(C.summary(data,30,date).calculators.settlement.page_view,1);
let s=C.summary(data,30,date);for(const type of Object.keys(C.EVENTS))assert.equal(s.events[type],type==='page_view'?2:1);assert.equal(s.calculators.rent.calculate,1);assert.equal(s.devices.Smartphone,2);assert.equal(s.systems['iOS / iPadOS'],2);assert.equal(s.sources['google.com'],2);
data=C.record(data,'calculate','own',{},new Date('2026-08-01T09:00:00Z'));assert.equal(C.summary(data,7,date).events.calculate,1);
data=C.record(data,'page_view',null,{device:'Desktop',os:'Linux',source:'__proto__'},date);assert.equal(C.summary(data,7,date).sources.__proto__,1);assert.equal({}.polluted,undefined);assert.equal(C.source('https://google.com/search?q=private','https://example.org/?email=private'),'google.com');assert.equal(C.source('','https://example.org/?utm_source=newsletter'),'newsletter');assert.equal(C.source('','https://example.org/?utm_source=private@email.com'),'Direkt / unbekannt');assert.equal(C.detectDevice({userAgent:'Mozilla/5.0 (iPhone)',maxTouchPoints:5}).device,'Smartphone');assert.equal(C.detectDevice({userAgent:'Mozilla/5.0 (Macintosh)',platform:'MacIntel',maxTouchPoints:5}).os,'iOS / iPadOS');assert.equal(C.dayKey(new Date('2026-10-23T22:30:00Z')),'2026-10-24');
function collector(){
 const values=new Map(),handlers={},added=[],docHandlers={},controls=[{id:'purchase',type:'text',value:'195000',readOnly:false}],root={querySelectorAll:()=>controls};
 const ctx={Intl,Date,URL,Event,console,clearTimeout,setTimeout,location:{href:'https://example.org/vermietung/?private=123',reload(){}},navigator:{userAgent:'Linux',platform:'Linux'},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)},document:{referrer:'https://google.com/search?q=private',visibilityState:'visible',addEventListener:(name,fn)=>docHandlers[name]=fn,querySelector:()=>null,getElementById:id=>id==='rentSection'?root:id==='rentPurchase'?{value:controls[0].value}:null,createElement:()=>({}),head:{append:s=>added.push(s)}},addEventListener:(k,f)=>handlers[k]=f,dispatchEvent(){}};
 ctx.window=ctx;ctx.NICSettings={ROOT:new URL('https://example.org/'),current:{meta:{website:{googleTag:'G-ROOT1234'},rent:{googleTag:'G-RENT1234'},own:{googleTag:''}}},pages:[['website','Website',''],['rent','Rent','vermietung/'],['own','Own','eigennutzung/']],pageMeta:()=>({title:'Rent'})};vm.createContext(ctx);vm.runInContext(coreCode,ctx);vm.runInContext(fs.readFileSync(site+'/statistics.js','utf8'),ctx);return {ctx,values,handlers,added,controls,docHandlers};
}
// A consented settlement visit is a page view, not a completed calculation.
const settlementTest=collector();
settlementTest.values.set('nic_statistics_consent_v1',JSON.stringify({status:'granted',at:Date.now()}));
settlementTest.ctx.NICAnalytics.start({section:'settlement',calculator:null});
const settlementDay=JSON.parse(settlementTest.values.get('nic_statistics_v1')).days[C.dayKey()];
assert.equal(settlementDay.calculators.settlement.page_view,1);
assert.equal(settlementDay.events.calculator_use,0);
const settlementEvent=settlementTest.ctx.dataLayer.filter(x=>x[0]==='event'&&x[1]==='nic_page_view')[0];
assert(settlementEvent[2].page_location.endsWith('/nebenkostenabrechnung/'));

let test=collector(),A=test.ctx.NICAnalytics;test.values.set(A.CONSENT,JSON.stringify({status:'denied',at:Date.now()}));A.start({section:'rent',calculator:'rent'});assert.equal(test.added.length,0);assert.equal(test.values.has(A.STORAGE),false);assert.equal(A.track('pdf_share','rent'),false);
test.values.set(A.CONSENT,JSON.stringify({status:'granted',at:Date.now()}));test.handlers.storage({key:A.CONSENT});assert.equal(test.added.length,1);assert(test.added[0].src.includes('G-RENT1234'));A.changeSection('rent');assert.equal(JSON.parse(test.values.get(A.STORAGE)).days[C.dayKey()].events.calculator_use,1);
const target={matches:()=>false,closest:()=>({})};test.controls[0].value='196000';test.docHandlers.input({isTrusted:true,target});test.controls[0].value='197000';test.docHandlers.input({isTrusted:true,target});A.flush();assert.equal(JSON.parse(test.values.get(A.STORAGE)).days[C.dayKey()].events.calculate,1);test.docHandlers.input({isTrusted:false,target});A.flush();assert.equal(JSON.parse(test.values.get(A.STORAGE)).days[C.dayKey()].events.calculate,1);
A.track('pdf_download','rent',{method:'share_fallback'});A.changeSection('own');A.track('pdf_share','own',{method:'web_share'});const events=test.ctx.dataLayer.filter(x=>x[0]==='event');assert(events.some(x=>x[1]==='nic_pdf_share'&&x[2].send_to==='G-ROOT1234'));assert.equal(events.filter(x=>x[1]==='nic_calculate').length,1);assert.equal(test.added.length,1);assert(!JSON.stringify(events).includes('197000'));assert(!JSON.stringify(events).includes('private'));assert(test.ctx.dataLayer.filter(x=>x[0]==='config').every(x=>x[2].send_page_view===false));test.values.set(A.CONSENT,JSON.stringify({status:'denied',at:Date.now()}));const before=events.length;A.track('calculate','rent');assert.equal(test.ctx.dataLayer.filter(x=>x[0]==='event').length,before);
// Exercise the actual instrumented PDF handlers with success, cancellation,
// fallback download and failure. The PDF renderer itself is stubbed here.
const html=fs.readFileSync(site+'/index.html','utf8');const main=html.slice(html.indexOf('async function sharePdf(){'),html.indexOf('\nconst OWN_BUDGET_INCOME_KEY'));const rental=html.slice(html.indexOf('  async function rentalPdf(kind){'),html.indexOf("  $r('sharePdf')",html.indexOf('  async function rentalPdf(kind){')));
const stressContext={};vm.createContext(stressContext);
vm.runInContext(html.slice(html.indexOf('function budgetReportStress('),html.indexOf('function pdfSafeText(s){')),stressContext);
const stress=stressContext.budgetReportStress({net:4000,childBenefit:250,expenses:1800,loanMonthlyRate:1600,minimumReserve:300});
assert.deepEqual(Array.from(stress,r=>Math.round(r.surplus)),[550,150,370,-30]);
async function pdf(type,outcome){const calls=[],alerts=[];const buttons={sharePdf:{textContent:'PDF teilen'},savePdf:{textContent:'↓'}};let mode='budget';const context={console:{error(){}},Date,Blob,File,URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout:()=>0,render(){},$:id=>buttons[id],currentDealType:()=>mode,preparePdfBrandLogo:async()=>{},buildPdf:()=>({output:()=>new Blob(['pdf']),save:()=>{if(outcome==='failure')throw Error('failed');}}),buildRentalPdf:()=>({output:()=>new Blob(['pdf']),save:()=>{if(outcome==='failure')throw Error('failed');}}),alert:msg=>alerts.push(msg),navigator:{canShare:()=>outcome!=='fallback',share:async()=>{mode='own';if(outcome==='cancel')throw Object.assign(Error('cancel'),{name:'AbortError'});if(outcome==='failure')throw Error('failed');}},document:{createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}}};context.window={NICAnalytics:{track:(...args)=>calls.push(args)}};vm.createContext(context);vm.runInContext(main+'\n'+rental,context);try{if(type==='main-share')await context.sharePdf();else if(type==='main-save')await context.savePdf();else await context.rentalPdf(type==='rent-save'?'save':'share');}catch(e){if(!['cancel','failure'].includes(outcome))throw e;}return {calls,alerts};}
(async()=>{for(const prefix of ['main','rent']){
 let result=await pdf(prefix+'-share','success');assert.equal(result.calls.length,1);assert.equal(result.calls[0][0],'pdf_share');assert.equal(result.calls[0][1],prefix==='main'?'budget':'rent');
 result=await pdf(prefix+'-share','cancel');assert.equal(result.calls.length,0);assert.equal(result.alerts.length,0);
 result=await pdf(prefix+'-share','fallback');assert.equal(result.calls.length,1);assert.equal(result.calls[0][0],'pdf_download');
 result=await pdf(prefix+'-save','success');assert.equal(result.calls.length,1);assert.equal(result.calls[0][0],'pdf_download');
 result=await pdf(prefix+'-save','failure');assert.equal(result.calls.length,0);
 }
 assert(fs.readFileSync(site+'/statistics.css','utf8').includes('.footer-version{font-weight:400!important}'));assert(!/\.footer-legal-links a\{[^}]*font-weight:700/.test(fs.readFileSync(site+'/statistics.css','utf8')));assert(!/\.public-footer a\{[^}]*font-weight:700/.test(fs.readFileSync(site+'/statistics.css','utf8')));assert(fs.readFileSync(site+'/admin.html','utf8').includes('id="tab-stats"'));
 console.log('Statistics passed: consent blocking, per-section tags, fallback routing, debounce, no financial data, date windows, devices, sources, PDF success/cancel/fallback/failure and footer typography.');
})().catch(e=>{console.error(e);process.exit(1);});
