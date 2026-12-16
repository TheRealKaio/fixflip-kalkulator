const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/nebenkostenabrechnung.js', 'utf8');
const fields = {wizardFrom: {value: '2024-01-01'}, wizardTo: {value: '2024-12-31'}};
const leases = [];
const context = vm.createContext({
  byId: id => fields[id],
  savedLeases: leases,
  billingUnitRecord: () => ({id: 'unit'}),
});
const section = (start, end) => {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first, last);
};

vm.runInContext([
  section('    const gtzMonths=', '    function billingUnitRecord'),
  section('    function vacancyKey()', '    function segmentLabel'),
  section('    function validBillingPeriod()', '    function checkWizardInputs('),
  section('    const overlaps=', '    function currentLease'),
  section('    function allocateTimelineAmount', '    function yearlyPositions'),
].join('\n'), context);

const lease = (id, start, end = '') => ({unitId: 'unit', id, start, end});
const timeline = () => JSON.parse(JSON.stringify(vm.runInContext(
  'billingTimeline()?.map(s => [segmentDate(s.start), segmentDate(s.end), s.lease?.id ?? null]) ?? null',
  context,
)));
assert.equal(timeline(), null);
vm.runInContext('confirmedVacancy=vacancyKey()',context);
assert.deepEqual(timeline(),[['2024-01-01','2024-12-31',null]]);
fields.wizardTo.value='2024-12-30';assert.equal(timeline(),null);
fields.wizardTo.value='2024-12-31';vm.runInContext('confirmedVacancy=""',context);
leases.push(lease('A', '2023-01-01'));
assert.deepEqual(timeline(), [['2024-01-01', '2024-12-31', 'A']]);
leases[0].end = '2024-02-29';
leases.push(lease('B', '2024-03-01', '2024-07-31'));
assert.deepEqual(timeline(), [
  ['2024-01-01', '2024-02-29', 'A'],
  ['2024-03-01', '2024-07-31', 'B'],
  ['2024-08-01', '2024-12-31', null],
]);
leases.push(lease('C', '2024-09-01', '2024-12-31'), lease('D', '2025-01-01'));
assert.deepEqual(timeline().slice(2), [
  ['2024-08-01', '2024-08-31', null],
  ['2024-09-01', '2024-12-31', 'C'],
]);
leases[2].start = '2024-07-31';
assert.deepEqual(timeline(), []);
leases[2].start = '2024-02-30';
assert.deepEqual(timeline(), []);
assert.deepEqual(Array.from(vm.runInContext('allocateTimelineAmount(100, [1, 1, 1])', context)), [34, 33, 33]);
assert.deepEqual(Array.from(vm.runInContext('allocateTimelineAmount(-100, [1, 1, 1])', context)), [-34, -33, -33]);
assert.equal(vm.runInContext('dateDay("2024-03-01") - dateDay("2024-02-28")', context), 2);
assert.ok(Math.abs(vm.runInContext('gtzWeight(dateDay("2024-01-01"), dateDay("2024-12-31"))', context) - 1000) < 1e-8);
console.log('Mietzeiträume, Leerstand, Schaltjahr, Überschneidung, Gradtagsgewicht und Cent-Verteilung geprüft.');

const periodFields = Object.fromEntries(
  ['wizardYear', 'wizardFrom', 'wizardTo', 'tenantFrom', 'tenantTo']
    .map(id => [id, {value: '', dataset: {}}]),
);
const periodContext = vm.createContext({byId: id => periodFields[id]});
vm.runInContext(section('    function syncBillingPeriodFields()', "    root.getElementById('wizardYear')"), periodContext);
const setBillingYear = year => {
  periodFields.wizardYear.value = year;
  vm.runInContext('syncBillingPeriodFields()', periodContext);
};
setBillingYear('2025');
assert.equal(periodFields.wizardFrom.value, '2025-01-01');
assert.equal(periodFields.wizardTo.value, '2025-12-31');
periodFields.wizardFrom.value = '2025-04-01';
periodFields.wizardFrom.dataset.userEdited = 'true';
setBillingYear('202');
assert.equal(periodFields.wizardFrom.value, '2025-04-01');
assert.equal(periodFields.wizardTo.value, '');
setBillingYear('2025');
assert.equal(periodFields.wizardFrom.value, '2025-04-01');
assert.equal(periodFields.wizardTo.value, '2025-12-31');

vm.runInContext(section('    function pdfTextLines', '    let ocrRunning'), context);
vm.runInContext(section('    function parseCsv', '    const importFile='), context);
vm.runInContext(section('    function readLegacyMasterWorkbook', '    function showMasterWorkbook'), context);
vm.runInContext(section('    const masterHeaders=', '    const masterGroups='), context);
vm.runInContext(`
const contactFields=Array(12);
const companyIndex=13;
const defaultMappings=()=>({});
const legacyProperty=['property','Musterobjekt','Musterstraße','7','20095','Hamburg','2','189.5','10000','1980'];
const legacyUnit=['unit','092','2. OG','80.25','80.25','500/10000','3',''];
const legacyTenant=['3','','Anna','Beispiel','','anna@example.test','','','','','2024-01-01',''];
const legacyPerson=['3','Mieter/in','Anna','Beispiel','','anna@example.test','Musterstraße 7','20095','Hamburg','','','','','','','','','','1000'];
const legacyRows=[[],masterHeaders,
 [...legacyProperty,...legacyUnit,...legacyTenant,'2024-01-01','900','150','50'],
 [...legacyProperty,...legacyUnit,...legacyTenant,'2024-07-01','950','155','55']];
const legacyTables=new Map([['Daten',legacyRows],['Kontakte',[['Kontaktkennung','Kontaktrolle'],legacyPerson]]]);
`,context);
const importedLegacy=JSON.parse(JSON.stringify(vm.runInContext('readLegacyMasterWorkbook(legacyTables)',context)));
assert.equal(importedLegacy.objects[0].fields.propertyStreet,'Musterstraße 7');
assert.equal(importedLegacy.units[0].name,'092');
assert.equal(importedLegacy.units[0].area,'80,25');
assert.equal(importedLegacy.units[0].share,'500/10000');
assert.equal(importedLegacy.contacts[0][12].deposit,'1000');
assert.equal(importedLegacy.leases[0].tenantId,'0');
assert.deepEqual(importedLegacy.leases[0].periods.map(period=>[period.validFrom,period.coldRent]),[['2024-01-01','900'],['2024-07-01','950']]);
assert.throws(()=>vm.runInContext("legacyRows[3][31]='1000';legacyRows[3][30]='2024-01-01';readLegacyMasterWorkbook(legacyTables)",context),/Widersprüchliche Mietkonditionen/);
console.log('Ältere Stammdatenexporte: Kontakt, Wohnungsnummer, Bezugsgrößen und Mietkonditionen geprüft.');
context.importGuess = value => ['Wohnung', 'Betrag', 'Datum'].includes(value) ? value : '';
assert.equal(vm.runInContext(`pdfTextLines([
  {str:'10,00',transform:[1,0,0,1,120,100]},
  {str:'Wasser',transform:[1,0,0,1,10,101]},
  {str:'Kosten',transform:[1,0,0,1,10,125]}
])`, context), 'Kosten\nWasser 10,00');
assert.equal(vm.runInContext('parseCsv("Wohnung;Betrag\\n1;123,45")[1][1]', context), '123,45');
assert.equal(vm.runInContext('parseCsv("Wohnung,Betrag\\n1,\\"123,45\\"")[1][1]', context), '123,45');
assert.equal(vm.runInContext('parseCsv("Wohnung\\tBetrag\\n1\\t123,45")[1][1]', context), '123,45');
assert.equal(vm.runInContext('importDate("29.02.2024")', context), '2024-02-29');
assert.equal(vm.runInContext('importDate("29.02.2025")', context), '');
periodContext.importDate=value=>vm.runInContext('importDate('+JSON.stringify(value)+')',context);
vm.runInContext(section('    function applyOcrBillingPeriod(', '    function normalizeWegReversedRows('),periodContext);
const applyRecognizedPeriod=text=>vm.runInContext('applyOcrBillingPeriod('+JSON.stringify(text)+')',periodContext);
delete periodFields.wizardFrom.dataset.userEdited;
periodFields.wizardYear.value='';
periodFields.wizardFrom.value='';
periodFields.wizardTo.value='';
assert.equal(applyRecognizedPeriod('Abrechnungsjahr: 2025\nAbrechnungszeitraum: 01.04.2025 bis 31.03.2026'), '');
assert.equal(periodFields.wizardYear.value,'2025');
assert.equal(periodFields.wizardFrom.value,'2025-04-01');
assert.equal(periodFields.wizardTo.value,'2026-03-31');
assert.match(applyRecognizedPeriod('Abrechnungsperiode: 01.01.2025 – 31.12.2025'),/weicht/);
assert.equal(periodFields.wizardTo.value,'2026-03-31');
assert.match(applyRecognizedPeriod('Abrechnungszeitraum: 01.01.2025 – 31.12.2025\nAbrechnungsperiode: 01.01.2024 – 31.12.2024'),/Mehrere/);

assert.equal(vm.runInContext('importNumber("1.234,56 €")', context), '1234.56');
assert.equal(vm.runInContext('importNumber("1.234", "xlsx")', context), '1.234');
assert.equal(vm.runInContext('allocateTimelineAmount(100, [0, 0])', context), null);
assert.deepEqual(Array.from(vm.runInContext('allocateTimelineAmount(101, [2, 0, 1])', context)), [67, 0, 34]);
console.log('PDF-Textreihenfolge, CSV-Trennzeichen, Excel- und deutsche Zahlen, Datumsprüfung und Verbrauchsverteilung geprüft.');

const advances = (periods, start, end) => vm.runInContext(
  'scheduledAdvanceCents(' + JSON.stringify({periods}) + ',dateDay(' + JSON.stringify(start) + '),dateDay(' + JSON.stringify(end) + '))', context);
const rates = [{validFrom:'2024-01-01',coldRent:'999',operatingCosts:'150',heatingCosts:'100'}];
assert.equal(advances(rates,'2024-01-01','2024-12-31'),300000);
assert.equal(advances(rates,'2024-01-01','2024-11-30'),275000);
assert.equal(advances(rates,'2024-12-01','2024-12-31'),25000);
assert.equal(advances(rates,'2024-02-15','2024-02-29'),12931);
assert.equal(advances([...rates,{validFrom:'2024-07-01',operatingCosts:'200',heatingCosts:'100'}],'2024-01-01','2024-12-31'),330000);
assert.equal(advances([], '2024-01-01','2024-01-31'),0);
assert.equal(vm.runInContext('scheduledAdvanceCents(null,dateDay("2024-01-01"),dateDay("2024-01-31"))',context),0);
assert.equal(advances([{validFrom:'2024-07-01',operatingCosts:'150',heatingCosts:'100'}],'2024-01-01','2024-12-31'),150000);
assert.equal(advances([{validFrom:'2024-01-01',heatingCosts:'100'}],'2024-01-01','2024-01-31'),10000);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'',heatingCosts:''}],'2024-01-01','2024-01-31'),0);
assert.equal(advances(rates,'2024-02-01','2024-01-31'),null);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'invalid'}],'2024-01-01','2024-01-31'),null);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'0',heatingCosts:'0'}],'2024-01-01','2024-01-31'),0);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'150',heatingCosts:''}],'2024-01-01','2024-01-31'),15000);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'150'}],'2024-01-01','2024-01-31'),15000);
assert.equal(advances([{validFrom:'2024-01-01',operatingCosts:'150',heatingCosts:'-1'}],'2024-01-01','2024-01-31'),null);
console.log('Vorauszahlungen: Volljahr, Mieterwechsel, Teilmonat im Schaltjahr, Anpassung, Nullbetrag und fehlende Werte geprüft.');
{
 const amountPatternLine=source.match(/^    const amountPattern = .*;$/m);
 assert.ok(amountPatternLine);
 const paymentContext=vm.createContext({byId:id=>fields[id],settlementPayments:{},lease:{id:'payment-test',periods:rates}});
 vm.runInContext([
  section('    const gtzMonths=', '    function billingUnitRecord'),
  amountPatternLine[0],
  section('    function cents(value)', '    const balanceBlocks'),
  section('    function settlementPaymentKey(', '    function timelineCosts(')
 ].join('\n'),paymentContext);
 const paid=()=>vm.runInContext('advanceCents(lease,dateDay("2024-01-01"),dateDay("2024-12-31"))',paymentContext);
 assert.equal(paid(),300000);
 vm.runInContext('settlementPayments[settlementPaymentKey(lease)]="123,45"',paymentContext);
 assert.equal(paid(),12345);
 vm.runInContext('settlementPayments=JSON.parse(JSON.stringify(settlementPayments))',paymentContext);
 assert.equal(paid(),12345);
 vm.runInContext('settlementPayments[settlementPaymentKey(lease)]="0,00"',paymentContext);
 assert.equal(paid(),0);
 vm.runInContext('settlementPayments[settlementPaymentKey(lease)]=""',paymentContext);
 assert.equal(paid(),300000);
 console.log('Manuelle Vorauszahlungen, Null-Überschreibung, serialisierte Speicherung und Rückkehr zum Vorschlag geprüft.');
}


 // Re-saving an existing change must never create a second successor or lose its history.
 vm.runInContext(section('    function prepareLeaseChange(', '    leaseEditor.append(leaseStatus)'), context);
 const runChange = (existing, start, end, tenantId = '1') => {
   Object.assign(context, {
     savedLeases: JSON.parse(JSON.stringify(existing)), savedObjects: [], savedUnits: [{id:'unit'}],
     contacts: [['Mieter/in','Alt'], ['Mieter/in','Neu']],
     contactFields: [null,null],
     previousTenant: {value:'A'}, previousEnd:{value:end}, nextTenant:{value:tenantId}, nextStart:{value:start},
     leaseStatus:{}, modelId:()=> 'NEW',
   });
   context.modelError = (_objects,_units,candidates) => {
     context.candidates=candidates;
     return vm.runInContext('candidates.map(l=>leaseError(l,candidates)).find(Boolean)||""',context);
   };
   return vm.runInContext('prepareLeaseChange({id:"unit"},{})',context);
 };
 const oldLease={id:'A',unitId:'unit',tenantId:'0',start:'2021-01-01',end:'2025-11-30',periods:[]};
 const successorLease={id:'B',unitId:'unit',tenantId:'1',start:'2025-12-01',end:'',periods:[{validFrom:'2025-12-01',coldRent:'500',operatingCosts:'150',heatingCosts:'100'}]};
 const repeated=runChange([oldLease,successorLease],'2025-12-01','2025-11-30');
 assert.deepEqual(JSON.parse(JSON.stringify(repeated.leases)),[oldLease,successorLease]);
 assert.equal(runChange([oldLease],'2025-12-01','2025-11-30').leases.length,2);
 assert.equal(runChange([oldLease,successorLease],'2025-12-02','2025-11-30'),null);
 assert.equal(runChange([oldLease],'2025-11-30','2025-11-30'),null);
 assert.equal(runChange([oldLease],'2025-12-15','2025-11-30').leases.length,2);
 console.log('Mieterwechsel: erneutes Speichern, unveränderte IDs und Konditionen, Neuanlage, echte Überschneidung und Leerstand geprüft.');


vm.runInContext(section('    const standardSections=[','    let positionSuggestionId='),context);
vm.runInContext(section('    function normalizedLabel(', '    function attachWegLabelReview('),context);
for (const [original,expected] of [
 ['O0 Hausmeister m?','Hausmeister'],['OO Gartenpflege m?','Gartenpflege'],
 ['00 Winterdienst m²','Winterdienst'],['@Gebäudereinigung','Gebäudereinigung'],
 ['Beleuchtung m?','Beleuchtung'],['4711 Müllgebühren','Müllgebühren'],
 ['O0 m?',''],['@@',''],['ABC',''],['O0',''],['Hausmeister inklusive Reparaturen','Hausmeister inklusive Reparaturen']
]) {
 const actual=vm.runInContext('validateWegPositionName(cleanWegPositionName('+JSON.stringify(original)+'),"umlagefaehig")',context);
 assert.equal(actual,expected,original);
}
console.log('OCR-Randzeichen, Kontonummern, Mindestlänge und Flächeneinheiten geprüft.');

// Settlement access rules: module and billing restrictions cannot be bypassed by a child setting.
{
 const fsAccess=require('node:fs'),vmAccess=require('node:vm'),assertAccess=require('node:assert/strict');
 const sourceAccess=fsAccess.readFileSync('assets/nebenkostenabrechnung.js','utf8');
 const startAccess=sourceAccess.indexOf('  function settlementAccessDecision('),endAccess=sourceAccess.indexOf('  function settlementAccess(',startAccess);
 const decide=vmAccess.runInNewContext(sourceAccess.slice(startAccess,endAccess)+';settlementAccessDecision');
 const rules=settlement=>({access:{settlement}});
 assertAccess.equal(decide(rules({module:'hidden',manual:'all'}),'manual',true),'hidden');
 assertAccess.equal(decide(rules({billing:'users',import:'all'}),'import',false),'users');
 assertAccess.equal(decide(rules({billing:'users'}),'import',true),'all');
 assertAccess.equal(decide(rules({contacts:'hidden'}),'contacts',true),'hidden');
 assertAccess.equal(decide(rules({share:'users'}),'share',false),'users');
 assertAccess.equal(decide({},'manual',false),'all');
}

// Personal storage never reads the guest browser store and serializes revisions.
(async()=>{
 const start=source.indexOf('  function createPrivateSettlementStore('),end=source.indexOf('  let privateSettlementStore=',start);
 const create=vm.runInNewContext(source.slice(start,end)+';createPrivateSettlementStore');
 const calls=[];let revision=0;let fail=false;let persisted=null;let loseAck=false;
 const transport=async(ns,payload,rev,owner)=>{assert.equal(owner,'owner-a');assert.equal(ns,'settlement-state');if(payload===undefined)return {payload:persisted,revision};calls.push([rev,JSON.parse(JSON.stringify(payload))]);if(fail)throw Error('offline');assert.equal(rev,revision);persisted=JSON.parse(JSON.stringify(payload));revision++;if(loseAck)throw Error('offline');return {ok:true,revision};};
 const states=[];const store=create(transport,'owner-a',state=>states.push(state));
 await store.load();assert.equal(store.getItem('guest'),null);
 store.setItem('draft','one');store.setItem('draft','two');await store.flush();
 assert.equal(store.getItem('draft'),'two');assert.equal(calls.at(-1)[1].values.draft,'two');assert.equal(store.unsaved,false);
 fail=true;store.setItem('draft','three');await assert.rejects(store.flush(),/offline/);assert.equal(store.unsaved,true);assert.equal(states.at(-1),'error');
 fail=false;await store.flush();assert.equal(store.unsaved,false);
 loseAck=true;store.setItem('draft','four');await assert.rejects(store.flush(),/offline/);const writes=calls.length;loseAck=false;await store.flush();assert.equal(calls.length,writes);assert.equal(store.unsaved,false);
 loseAck=true;store.setItem('draft','five');await assert.rejects(store.flush(),/offline/);loseAck=false;store.setItem('draft','six');await store.flush();assert.equal(persisted.values.draft,'six');
 fail=true;store.setItem('draft','seven');await assert.rejects(store.flush(),/offline/);fail=false;revision++;persisted={values:{draft:'other device'}};await assert.rejects(store.flush(),/Speicherkonflikt/);assert.equal(store.getItem('draft'),'seven');assert.equal(persisted.values.draft,'other device');store.close();assert.throws(()=>store.getItem('draft'),/Benutzerkonto/);
 console.log('Private settlement state: owner binding, serialized revisions, retry, and closed-account isolation passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Guest migration only copies settlement-owned keys, never other browser data.
{
 const start=source.indexOf('  function guestSettlementValues('),end=source.indexOf('  async function readGuestDocuments(',start);
 const collect=vm.runInNewContext(source.slice(start,end)+';guestSettlementValues',{heatingCatalogKey:'nic-settlement-heating-catalog-v1'});
 const data={'nic-settlement-draft-v1':'draft','nic-settlement-heating-catalog-v1':'catalog','nic-import-map-v2:[1]':'map','other-app-secret':'secret'};
 const keys=Object.keys(data),storage={length:keys.length,key:i=>keys[i],getItem:key=>data[key]};
 assert.deepEqual(JSON.parse(JSON.stringify(collect(storage))),{'nic-settlement-draft-v1':'draft','nic-settlement-heating-catalog-v1':'catalog','nic-import-map-v2:[1]':'map'});
}

// Archive confirmation must wait for the real server response and reject failures.
(async()=>{
 const create=vm.runInNewContext(section('  function createPrivateSettlementStore(', '  // A transaction adapter')+';createPrivateSettlementStore');
 const confirm=vm.runInNewContext(section('  async function confirmSettlementStorage(', '  function renderStorageStatus(')+';confirmSettlementStorage');
 let revision=0, release, fail=false, persisted=null;
 const transport=async(ns,payload,rev)=>{
  if(payload===undefined)return {revision,payload:persisted};
  await new Promise(resolve=>{release=resolve;});
  if(fail)throw Error('offline');
  assert.equal(rev,revision);persisted=payload;return {ok:true,revision:++revision};
 };
 const store=create(transport,'a',()=>{});
 await store.load();
 store.setItem('archive','new');
 let confirmed=false;
 const pending=confirm(store,'a',()=>store,()=> 'a').then(()=>{confirmed=true;});
 await Promise.resolve();assert.equal(confirmed,false);release();await pending;
 assert.equal(persisted.values.archive,'new');
 fail=true;store.setItem('archive','next');
 const failed=confirm(store,'a',()=>store,()=> 'a');
 release();await assert.rejects(failed,/offline/);
 assert.equal(store.unsaved,true);assert.equal(persisted.values.archive,'new');
 fail=false;release=null;const retry=confirm(store,'a',()=>store,()=> 'a');while(!release)await Promise.resolve();release();await retry;
 assert.equal(persisted.values.archive,'next');
 await assert.rejects(confirm(store,'a',()=>store,()=> 'b'),/Benutzerkonto/);
 const flow=section('    async function showYearlyPreview(', '    previewModes.append');
 assert.ok(flow.indexOf('await confirmStorage();',flow.indexOf('settlementStorage.setItem(archiveKey'))<flow.indexOf('await resetSavedBilling(confirmStorage)'));
 console.log('Settlement archive confirmation: delayed response, failed save, retry and account isolation passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Optional German hyphenation must never prevent generation or archive persistence.
{
 const split=vm.runInNewContext(section('  function germanSyllables(', '  const settlementHeadingParts')+';germanSyllables');
 const word='Gesamtkosten', correct=()=> 'Gesamt\u00adkosten';
 for(const module of [null,undefined,{}, {default:{}},{default:{hyphenateSync:()=>{throw Error('offline');}}},{hyphenateSync:()=>42},{hyphenateSync:()=> 'wrong'}]){
  assert.deepEqual(Array.from(split(module,word)),[word]);
 }
 assert.deepEqual(Array.from(split({hyphenateSync:correct},word)),['Gesamt','kosten']);
 assert.deepEqual(Array.from(split({default:{hyphenateSync:correct}},word)),['Gesamt','kosten']);
 console.log('German hyphenation: named/default exports, missing library and invalid results safely handled.');
 const wrap=vm.runInNewContext(section('  function germanSyllables(', '  const pdfMm')+';wrapGermanPdfText');
 const fits=value=>value.length<=21;
 assert.deepEqual(Array.from(wrap('Warmwasseraufbereitung',fits,null)),['Warmwasseraufberei-','tung']);
 assert.deepEqual(Array.from(wrap('Heizung Entlüftung',value=>value.length<=10,{hyphenateSync:word=>word==='Entlüftung'?'Ent\u00adlüf\u00adtung':word})),['Heizung','Entlüftung']);
 assert.deepEqual(Array.from(wrap('Abrechnung',value=>value.length<=10,{hyphenateSync:()=> 'Abrechnun\u00adg'})),['Abrechnung']);
 assert.deepEqual(Array.from(wrap('Leerstand\n\nEigentümer',fits,null)),['Leerstand','','Eigentümer']);
}

// Confirm reset before clearing visible fields; restore draft/payment state on failure.
(async()=>{
 const writes=[];let cleared=0;let fail=true;
 const ctx=vm.createContext({settlementPayments:{a:42},settlementStorage:{getItem:()=> 'original-draft',setItem:(k,v)=>writes.push([k,v])},storageKey:'draft',billingUnitRecord:()=>({id:'u'}),savedLeases:[{id:'a',unitId:'u'}],settlementPaymentKey:l=>l.id,saveDraft:()=>true,notes:{},clearConfirmedBilling:()=>cleared++});
 vm.runInContext(section('    async function resetSavedBilling(', '    function beginBillingIntake()'),ctx);
 const confirm=async()=>{if(fail)throw Error('offline');};
 await assert.rejects(ctx.resetSavedBilling(confirm),/offline/);
 assert.equal(cleared,0);assert.equal(ctx.settlementPayments.a,42);assert.deepEqual(writes,[['draft','original-draft']]);
 fail=false;let release;const pending=ctx.resetSavedBilling(()=>new Promise(r=>release=r));
 assert.equal(cleared,0);release();await pending;assert.equal(cleared,1);assert.equal(ctx.settlementPayments.a,undefined);
 console.log('Settlement reset: failed confirmation preserves draft, successful confirmation clears it.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// A missing complete cost row can be restored by an independently confirmed section even if another section differs.
{
 const ctx=vm.createContext({parseGermanNumber:v=>Number(String(v||'0').replaceAll('.','').replace(',','.')),ocrNorm:v=>String(v).toLowerCase(),ocrKnownPosition:()=>true});
 vm.runInContext(section('    function ocrRowIdentity(', '    function ocrCents(')+section('    function recoverVerifiedSectionRows(', '    function verifyStructuredRows('),ctx);
 const reserve={block:'ruecklage',name:'Zuführung zur Erhaltungsrücklage',key:'Wohnfläche',total:'130.000,00',share:'723,23',base:'7754,38',part:'43,14'};
 const other={block:'umlagefaehig',name:'Gartenpflege',total:'100,00',share:'1,00'};
 const refs={ruecklage:['130.000,00','723,23'],umlagefaehig:['101,00','2,00']};
 const candidate={rows:[reserve],quality:{references:refs,issues:['Summenabweichung umlagefaehig total']}};
 const result=ctx.recoverVerifiedSectionRows([other],refs,[candidate]);
 assert.equal(result.rows.length,2);assert.equal(result.recovered[0].share,'723,23');
 assert.equal(ctx.recoverVerifiedSectionRows([other],refs,[{...candidate,rows:[{...reserve,share:'723,24'}]}]).recovered.length,0);
 assert.equal(ctx.recoverVerifiedSectionRows([other,reserve],refs,[candidate]).recovered.length,0);
 console.log('Missing reserve row recovered only with matching section totals; disagreement and duplicates rejected.');
}

// Unit master data and dated tenancy records are independent.
assert.ok(!source.includes('unitTenant'), 'Separate unit tenant selector removed');
const unitSaveStart = source.indexOf("    byId('saveUnit').addEventListener('click'");
const unitSaveEnd = source.indexOf('\n    });', unitSaveStart);
assert.ok(unitSaveStart >= 0 && unitSaveEnd > unitSaveStart);
const unitSaveSource = source.slice(unitSaveStart, unitSaveEnd);
assert.ok(unitSaveSource.includes("unit.tenant=edited?.tenant??''"), 'New units have no legacy tenant; existing legacy data preserved');
assert.ok(unitSaveSource.includes('const pendingChange=edited&&'), 'Lease changes require an existing unit');
assert.ok(!unitSaveSource.includes('nextLeases.push('), 'Unit save cannot directly create a lease');
assert.ok(unitSaveSource.includes('prepareLeaseChange(edited,status)'), 'Explicit dated lease workflow retained');
assert.ok(source.includes("leaseSummary.textContent='Mietverhältnisse'"));
console.log('Einheitenstammdaten ohne direkte Mieterzuordnung geprüft.');

// Formatted letter storage must await the server, not report a browser-only success.
(async()=>{
 const create=vm.runInNewContext(section('  function createPrivateSettlementStore(', '  // A transaction adapter')+';createPrivateSettlementStore');
 const confirm=vm.runInNewContext(section('  async function confirmSettlementStorage(', '  function renderStorageStatus(')+';confirmSettlementStorage');
 const key='nic-settlement-letter-format-v1', html='<div><strong>Brief</strong><img data-letter-logo="fixture"></div>';
 let revision=0,persisted=null,release,offline=false;
 const transport=async(ns,payload,rev,owner)=>{assert.equal(owner,'a');if(payload===undefined)return {revision,payload:persisted};await new Promise(r=>release=r);if(offline)throw Error('offline');assert.equal(rev,revision);persisted=payload;return {ok:true,revision:++revision};};
 const store=create(transport,'a',()=>{});await store.load();store.setItem(key,html);
 let confirmed=false;const pending=confirm(store,'a',()=>store,()=> 'a').then(()=>confirmed=true);await Promise.resolve();assert.equal(confirmed,false);release();await pending;
 const fresh=create(transport,'a',()=>{});await fresh.load();assert.equal(fresh.getItem(key),html);
 offline=true;store.setItem(key,html+'changed');const failed=confirm(store,'a',()=>store,()=> 'a');release();await assert.rejects(failed,/offline/);assert.equal(persisted.values[key],html);
 const handler=section('    const saveLetterButton=', '    const letterPreview =');assert.ok(handler.indexOf('await confirmSettlementStorage(')<handler.indexOf('Vorlage im persönlichen Kundenkonto gespeichert.'));
 console.log('Letter template: confirmed persistence, reload and offline failure tested.');
})().catch(error=>{console.error(error);process.exitCode=1;});

require('./test_weg_ocr_reconciliation.cjs').verifyReconciliation();

{
 const compare=vm.runInNewContext([
  section('    const objectFields = [','    // All selection paths'),
  section('    function archiveMasterChanges(', '    const archiveReviews='),
  'archiveMasterChanges'
 ].join('\n'));
 const obj={fields:{propertyArea:'800,00',propertyName:'A'}},unit={area:'50,00',floor:'EG'};
 const first={id:'a',tenantId:'1',start:'2024-01-01',end:'2024-06-30'};
 const second={id:'b',tenantId:'2',start:'2024-07-01',end:''};
 const data={master:JSON.stringify([obj,unit,[first,second]]),fields:{wizardFrom:'2024-01-01',wizardTo:'2024-12-31'}};
 const changed=(list)=>[...compare(data,obj,unit,list).keys()];
 assert.deepEqual(changed([second,first,{id:'c',start:'2026-01-01'}]),[]);
 assert.deepEqual(changed([{...first,end:'2024-06-29'},second]),['tenantTo']);
 assert.deepEqual(changed([first,{...second,tenantId:'3'}]),['billingTenancySummary']);
 assert.deepEqual(changed([first]),['billingTenancySummary']);
 assert.deepEqual(changed([first,{...second,periods:[{validFrom:'2024-08-01',operatingCosts:'80'}]}]),['billingTenancySummary']);
 assert.deepEqual([...compare(data,obj,{...unit,area:'50.0'},[first,second]).keys()],[]);
 assert.deepEqual([...compare(data,{fields:{...obj.fields,propertyName:'B'}},{...unit,area:'55'},[first,second]).keys()],['objectName','billingUnitArea']);
 assert.equal(compare({...data,master:'invalid'},obj,unit,[]),null);
}

{
 const contacts=[['Mieter/in','Tina','Test','','a@example.test'],['Vermieter/in','Erik','Muster'],['Verwalter/in','Eva','Haus']];
 const {archiveContacts,compareArchiveContacts}=vm.runInNewContext(
  section('    function archiveContacts(', '    const archivePaymentChecks=')+'\n({archiveContacts,compareArchiveContacts})',
  {contacts,leaseIntersectsBillingPeriod:l=>l.start<'2025-01-01'});
 const object={fields:{objectManager:'2'}};
 const leases=[{id:'one',start:'2024-01-01',tenantId:'0'},{id:'later',start:'2026-01-01',tenantId:'0'}];
 const data={fields:{billingLandlord:'1'},contactSnapshot:archiveContacts(object,leases,'1')};
 assert.equal(data.contactSnapshot.tenants.length,1);
 const changes=new Map();
 compareArchiveContacts(data,object,leases,changes);
 assert.equal(changes.size,0);
 contacts[0][4]='neu@example.test';contacts[1][2]='Test';contacts[2][1]='Erika';
 compareArchiveContacts(data,object,leases,changes);
 assert.deepEqual([...changes.keys()],['billingLandlordField2','billingObjectManager','tenantContactField4']);
}

vm.runInContext(section('  function meterReadingDifference(', '  function standardHeatingCatalog('), context);
const meterReadingDifference = vm.runInContext('meterReadingDifference', context);
const reading = (date, value) => ({date, value});
assert.equal(meterReadingDifference(reading('2024-01-01', '100'), reading('2025-01-01', '150.5')), 50.5);
assert.equal(meterReadingDifference(reading('2024-01-01', '0'), reading('2025-01-01', '0')), 0);
assert.equal(meterReadingDifference(reading('2024-01-01', '100'), reading('2025-01-01', '90')), -10);
assert.equal(meterReadingDifference(null, reading('2025-01-01', '0')), null);
assert.equal(meterReadingDifference(reading('2024-01-01', ''), reading('2025-01-01', '0')), null);
assert.equal(meterReadingDifference(reading('2025-01-01', '0'), reading('2025-01-01', '0')), null);
console.log('Zählerdifferenzen, echter Nullverbrauch, fehlende und rückläufige Werte geprüft.');

vm.runInContext(section('    function heatingResult(', '    function currentHeat('),context);
const resultFor=vm.runInContext('heatingResult',context);
const makeMeter=(kind,value)=>({kind,active:true,installed:'2020-01-01',readings:[
 reading('2023-12-31','0'),reading('2024-12-31',String(value))]});
const basis={year:'2024',area:100,count:2,config:{enabled:true,water:'water-separate',system:'central',metered:true,type:'heat-gas',fuel:'Gas'},
 units:[{id:'a',area:40,meters:[makeMeter('meter-heat',1000),makeMeter('meter-hot-water',0)]},
 {id:'b',area:60,meters:[makeMeter('meter-heat',3000),makeMeter('meter-hot-water',30)]}]};
const inputs={confirmed:true,rule:'required',kg:'2700',heatRate:'70',waterRate:'60',heatCarbon:'100',waterCarbon:'20',
 costs:[{kind:'heat',billable:true,amount:'1000'},{kind:'water',billable:true,amount:'300'},{kind:'heat',billable:false,amount:'200'}]};
const calculated=resultFor(basis,inputs);
assert.equal(calculated.percent,40);
assert.equal(calculated.units.a.heat.total,28320);
assert.equal(calculated.units.a.water.total,4672);
assert.equal(Object.values(calculated.units).reduce((sum,u)=>sum+u.heat.total+u.water.total+u.heat.owner+u.water.owner,0),130000);
assert.throws(()=>resultFor(basis,{...inputs,heatRate:'50'}),/Verbrauchsanteile/);
basis.units[0].meters[1].readings.pop();
assert.throws(()=>resultFor(basis,inputs),/Stichtagswerte/);
console.log('Heizkosten, CO₂, Vorjahresstand und Cent-Ausgleich geprüft.');
