'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const chunk=src.slice(src.indexOf('    function nextSettlementPeriod('),src.indexOf('    function followUpKey('));
const next=new Function('dateDay',chunk+'\nreturn nextSettlementPeriod;')(s=>{const d=Date.parse(s+'T00:00:00Z');return Number.isFinite(d)&&new Date(d).toISOString().slice(0,10)===s?d/86400000:NaN;});
assert.deepEqual(next({year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'}),{year:'2026',periodStart:'2026-01-01',periodEnd:'2026-12-31'});
assert.equal(next({year:'2023',periodStart:'2023-03-01',periodEnd:'2024-02-29'}).periodEnd,'2025-02-28');
assert.equal(next({year:'2022',periodStart:'2022-03-01',periodEnd:'2023-02-28'}).periodEnd,'2024-02-29');
assert.equal(next({year:'2025',periodStart:'2025-02-31',periodEnd:'2025-12-31'}),null);
assert.deepEqual(next({year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'},'2027'),{year:'2027',periodStart:'2027-01-01',periodEnd:'2027-12-31'});
assert.equal(next({year:'2023',periodStart:'2023-03-01',periodEnd:'2024-02-29'},2025).periodEnd,'2026-02-28');
assert.equal(next({year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'},'2025'),null);
assert.equal(next({year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'},'2024'),null);
assert.equal(next({year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31'},'20'),null);
assert.equal(next({year:'9998',periodStart:'9998-03-01',periodEnd:'9999-02-28'},9999),null);
const snapshot=src.slice(src.indexOf('    function followUpSnapshot('),src.indexOf('    function updateFollowUpNotice('));
const oldLease={id:'lease',unitId:'unit',tenantId:'tenant',start:'2025-01-01',end:'',periods:[]};
const unit={id:'unit',objectId:'obj',name:'WE1',area:'50'},object={id:'obj',fields:{propertyName:'Objekt'}};
const create=new Function('matchFollowUpUnit','savedObjects','draftFields','objectFields','savedLeases','modelId','restoredEuroInput','dateDay','scheduledAdvanceCents','euroInputDisplay',snapshot+'\nreturn followUpSnapshot;')(()=>unit,[object],[{id:'wizardYear',closest:()=>true}],[['propertyName','objectName']],[oldLease],()=> 'id',v=>v,s=>Date.parse(s+'T00:00:00Z')/86400000,()=>180000,n=>String(n/100));
const record={year:'2025',periodStart:'2025-01-01',periodEnd:'2025-12-31',editData:{fields:{wizardYear:'2025'},rows:[['umlagefaehig',['Wasser','Verbrauch','2.400,00','245','49','480,00'],[],{meter:{old:'1'},wgShares:{old:'25'},ocrOriginal:'beleg',externalTarget:'old',calculated:true}],['nicht_umlagefaehig',['Kosten','Direktzuordnung','','','','-25,00'],[],{}],['ruecklage',['Null','Direktzuordnung','','','','0,00'],[],{}]],references:{all:['2.400,00','480,00']},payments:{'["lease","2025-01-01","2025-12-31"]':'1.800,00'},master:JSON.stringify([object,unit,[oldLease]])}};
const before=JSON.stringify(record),draft=create(record,{year:'2026',periodStart:'2026-01-01',periodEnd:'2026-12-31',objectId:'obj',unitId:'unit'});
assert.equal(JSON.stringify(record),before);assert.deepEqual(draft.rows.map(r=>r[1]),record.editData.rows.map(r=>r[1]));assert.deepEqual(draft.rows[0][3].meter,{});assert.equal(draft.rows[0][3].externalTarget,'');assert.equal(draft.rows[0][3].ocrOriginal,undefined);assert.equal(draft.payments['["lease","2026-01-01","2026-12-31"]'],'1.800,00');assert.equal(draft.fields.wizardYear,'2026');
console.log('PASS: independent following-year snapshot, leap dates, exact signed/zero values, copied payments, no old evidence or mutation.');

// An interrupted or failed conflict resolution must not remove the ordinary form or parked drafts.
(async()=>{
 const vm=require('node:vm');
 const body=src.slice(src.indexOf('    async function discardBlockingBilling('),src.indexOf('    function showFollowUpSwitchDialog('));
 const active=[{id:'archive',unitId:'unit',objectId:'obj',year:'2025',editing:true,pdfId:'pdf'}];const parked=[{id:'target'}];
 const writes=[];let clear=0;
 const c=vm.createContext({activeFollowUpId:'',hasActiveBillingDraft:()=>true,settlementStorage:{getItem:k=>k==='draft'?'prior-draft':JSON.stringify(active),setItems:o=>writes.push(o)},storageKey:'draft',archiveKey:'archive',settlementArchive:active,settlementPayments:{p:42,q:77},followUpDrafts:parked,billingUnitRecord:()=>({id:'unit',objectId:'obj'}),byId:()=>({value:'2025'}),savedLeases:[{id:'p',unitId:'unit'},{id:'q',unitId:'other'}],settlementPaymentKey:l=>l.id,saveDraft:(status,message,reset,extra)=>{assert.equal(reset,true);assert.equal(JSON.parse(extra.archive)[0].editing,false);return true;},notes:{},clearConfirmedBilling:()=>clear++});
 vm.runInContext(body,c);
 await assert.rejects(c.discardBlockingBilling(async()=>{throw Error('offline');},()=>true),/offline/);
 assert.equal(clear,0);assert.equal(c.settlementPayments.p,42);assert.equal(c.followUpDrafts,parked);assert.equal(c.settlementArchive,active);assert.equal(writes.length,1);
 await c.discardBlockingBilling(async()=>{},()=>true);assert.equal(clear,1);assert.equal(c.settlementPayments.p,undefined);assert.equal(c.settlementPayments.q,77);assert.equal(c.followUpDrafts,parked);assert.equal(c.settlementArchive[0].editing,false);assert.equal(c.settlementArchive[0].pdfId,'pdf');
 console.log('PASS: conflict reset rollback, unrelated payments and parked drafts, archive PDF retained.');
})().catch(error=>{console.error(error);process.exitCode=1;});


// All settlement decisions use the shared asynchronous confirmation. A positive
// answer belongs only to the same account, storage mode and unchanged action.
(async()=>{
 const vm=require('node:vm');
 const body=src.slice(src.indexOf('  let settlementConfirmationPending='),src.indexOf('  // Only application-owned browser keys'));
 let response,opened=0,opts,valid=true;
 const user={id:'owner-a'},store={owner:user.id},demo={};
 const c=vm.createContext({
  privateSettlementStore:store,storageOwner:user.id,demoStore:demo,
  settlementPalette:{yellow:'#fa0'},
  window:{NICAccess:{user},NICConfirm:(message,options)=>{opened++;opts={message,...options};return new Promise(resolve=>{response=resolve;});},confirm(){throw Error('Native fallback not expected');}}
 });
 vm.runInContext(body,c);
 let pending=c.confirmSettlementAction('Entwurf wirklich löschen?','Entwurf löschen','Löschen',()=>valid);
 assert.equal(opts.message,'Entwurf wirklich löschen?');assert.equal(opts.title,'Entwurf löschen');assert.equal(opts.action,'Löschen');assert.equal(opts.signalColor,'#fa0');
 assert.equal(await c.confirmSettlementAction('Anderer Vorgang','Titel','OK'),false);
 assert.equal(opened,1,'A second action may not queue another confirmation');
 response(false);assert.equal(await pending,false,'Cancelling does not authorize mutation');
 pending=c.confirmSettlementAction('Ja?','Titel','OK');response(true);assert.equal(await pending,true);
 pending=c.confirmSettlementAction('Ja?','Titel','OK');user.id='owner-b';response(true);
 assert.equal(await pending,false,'A positive answer may not cross account boundaries');
 user.id='owner-a';
 pending=c.confirmSettlementAction('Ja?','Titel','OK');c.privateSettlementStore={owner:user.id};response(true);
 assert.equal(await pending,false,'A positive answer may not cross a recreated store');
 c.privateSettlementStore=store;
 pending=c.confirmSettlementAction('Ja?','Titel','OK');c.demoStore={};response(true);
 assert.equal(await pending,false,'A positive answer may not cross demo mode boundaries');
 c.demoStore=demo;
 pending=c.confirmSettlementAction('Ja?','Titel','OK',()=>valid);valid=false;response(true);
 assert.equal(await pending,false,'A stale target may not be changed');
 valid=true;
 c.window.NICConfirm=()=>{throw Error('Sheet unavailable');};
 assert.equal(await c.confirmSettlementAction('Ja?','Titel','OK'),false,'A component failure is a denial, not an automatic confirmation');
 delete c.window.NICConfirm;
 c.window.confirm=message=>message==='OK';
 assert.equal(await c.confirmSettlementAction('OK','Titel','OK'),true,'Standalone embed uses native prompt when the shared UI is absent');
 assert.equal(await c.confirmSettlementAction('NO','Titel','OK'),false);
 console.log('PASS: shared asynchronous confirmations, cancellation, overlapping operations, stale account/store/demo/target rejection and embedded fallback.');
})().catch(error=>{console.error(error);process.exitCode=1;});
