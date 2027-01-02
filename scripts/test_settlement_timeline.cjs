const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('assets/nebenkostenabrechnung.js', 'utf8');
const fields = {wizardFrom: {value: '2024-01-01'}, wizardTo: {value: '2024-12-31'}};
const leases = [];
const context = vm.createContext({
  byId: id => fields[id],
  savedLeases: leases,
  savedObjects: [],
  meterSegmentKey: segment=>JSON.stringify([segment.lease?.id||'',segment.start,segment.end]),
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
  section('    const overlaps=', '    function objectByName'),
  section('    function allocateTimelineAmount', '    function yearlyPositions'),
  section('    function residentError(', '    function modelError('),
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
leases[0].residents=[{id:'subtenant-assignment',contactId:'subtenant',role:'Untermieter',start:'2024-02-01',end:'2024-10-31'}];
assert.deepEqual(timeline(), [['2024-01-01', '2024-12-31', 'A']], 'Subtenancy must not create another billing segment');
delete leases[0].residents;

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
{
 const wgContext=vm.createContext({
  byId:id=>fields[id],savedObjects:[{id:'house',wg:true}],
  billingUnitRecord:()=>({id:'unit',objectId:'house'}),
  meterSegmentKey:segment=>segment.lease?.id||'owner',
  savedLeases:[{...lease('A','2024-01-01'),tenantId:'a'},{...lease('B','2024-02-01','2024-06-30'),tenantId:'b'}],
 });
 vm.runInContext([
  section('    const gtzMonths=', '    function billingUnitRecord'),
  section('    function vacancyKey()', '    function segmentLabel'),
  section('    const overlaps=', '    function objectByName'),
  section('    function needsWgShares(', '    function yearlyPositions('),
  section('    function allocateTimelineAmount(', '    function settlementPaymentKey('),
  section('    function residentError(', '    function modelError('),
 ].join('\n'),wgContext);
 assert.equal(vm.runInContext('billingTimeline().length',wgContext),2);
 assert.ok(vm.runInContext('billingTimeline().every(segment=>segment.lease)',wgContext));
 assert.deepEqual(Array.from(vm.runInContext('wgTimeWeights(billingTimeline())',wgContext)),[290.5,75.5]);
 assert.deepEqual(Array.from(vm.runInContext('allocateTimelineAmount(36600,wgTimeWeights(billingTimeline()))',wgContext)),[29050,7550]);
 assert.deepEqual(Array.from(vm.runInContext('allocateTimelineAmount(-36600,wgTimeWeights(billingTimeline()))',wgContext)),[-29050,-7550]);
 assert.ok(Math.abs(vm.runInContext('wgTimeWeights(billingTimeline(),"gtz").reduce((a,b)=>a+b,0)',wgContext)-1000)<1e-8);
 // October entrant: heating weights follow seasonal demand and split only overlapping days.
 const octoberWeights=vm.runInContext('wgTimeWeights([{start:dateDay("2025-01-01"),end:dateDay("2025-12-31"),lease:{}},{start:dateDay("2025-10-01"),end:dateDay("2025-12-31"),lease:{}}],"gtz")',wgContext);
 assert.ok(Math.abs(octoberWeights[0]-820)<1e-8);
 assert.ok(Math.abs(octoberWeights[1]-180)<1e-8);
 const weighted=vm.runInContext('wgTimeWeights([{start:1,end:4,lease:{id:"a"}},{start:3,end:4,lease:{id:"b"}}],"days",{a:70,b:30})',wgContext);
 assert.ok(Math.abs(weighted[0]-3.4)<1e-8);
 assert.ok(Math.abs(weighted[1]-.6)<1e-8);
 const assignmentContext=vm.createContext({normalizedLabel:s=>s.toLowerCase(),isDirectImported:r=>r.direct===true,resolvedAllocationKey:r=>r.key,timeRow:r=>({method:r.method||'days'})});
 vm.runInContext(section('    function canUseHeatingGtz(', '    function renderDirectAssignments('),assignmentContext);
 const eligible=vm.runInContext('showTimeAssignment',assignmentContext);
 const periods=[{start:1,end:10,lease:{}},{start:5,end:10,lease:{}}];
 const heatingRow=(name, key='MEA',method='days',basis='unit')=>({key,method,dataset:{timeBasis:basis},querySelector:()=>({value:name})});
 assert.equal(eligible(heatingRow('Heizkosten'),periods,true),true);
 assert.equal(eligible(heatingRow('Heiz- und Warmwasserkosten'),periods,true),false);
 assert.equal(eligible(heatingRow('Heizkosten','Verbrauch','meter'),periods,true),false);
 assert.equal(eligible(heatingRow('Heizkosten','MEA','days','tenant'),periods,true),false);
 assert.equal(eligible(heatingRow('Heizkosten'),[{start:1,end:10},{start:1,end:10}],true),false);
 assert.deepEqual(Array.from(vm.runInContext('wgTimeWeights([{start:1,end:1},{start:2,end:4,lease:{}},{start:3,end:3,lease:{}},{start:5,end:5}])',wgContext)),[1,2.5,.5,1]);
 assert.deepEqual(Array.from(vm.runInContext('wgTimeWeights([{start:1,end:3,lease:{}},{start:1,end:3,lease:{}}])',wgContext)),[1.5,1.5]);
 assert.equal(vm.runInContext(`residentError({...savedLeases[0],residents:[
  {id:'r',contactId:'b',role:'Mitbewohner',start:'2024-02-01',end:'2024-04-30'},
  {id:'s',contactId:'b',role:'Untermieter',start:'2024-05-01',end:''}
 ]},{b:['Mieter/in']})`,wgContext),'');
 assert.equal(vm.runInContext(`residentError({...savedLeases[0],residents:[
  {id:'partner',contactId:'b',role:'Mitmieter',start:'',end:''}
 ]},{b:['Mieter/in']})`,wgContext),'');
 assert.match(vm.runInContext(`residentError({...savedLeases[0],residents:[
  {id:'partner',contactId:'b',role:'Mitmieter',start:'',end:''},
  {id:'duplicate',contactId:'b',role:'Mitbewohner',start:'2024-06-01',end:''}
 ]},{b:['Mieter/in']})`,wgContext),/bereits/);
 assert.match(vm.runInContext(`residentError({...savedLeases[0],residents:[
  {id:'r',contactId:'missing',role:'Untermieter',start:'',end:''}
 ]},{})`,wgContext),/Ungültige/);
 wgContext.savedLeases.push({...lease('C','2024-03-01'),tenantId:'c'},{...lease('D','2024-03-01'),tenantId:'d'});
 assert.equal(vm.runInContext('billingTimeline().filter(segment=>segment.lease).length',wgContext),4);
 // Exercise the distribution step, including the actual per-position controls.
 const inputs=[],buttons=[],row={dataset:{},querySelector:()=>({value:'100,00'})};
 const element=()=>({replaceChildren(){},append(){},setAttribute(){},addEventListener(){},add(){},
  classList:{add(){}},createTHead:element,insertRow:element,createTBody:element});
 Object.assign(wgContext,{
  byId:id=>fields[id]||element(),document:{createElement:element},paymentEditors:new Map(),
  timePeriod:()=>null,renderDistributionSummary(){},openDistributionTenant(){},
  renderDirectAssignments(){},renderMeterReadings(){},
  action:(label,click)=>{buttons.push({label,click});return element();},
  makeImportEl:tag=>{const el=element();if(tag==='input')inputs.push(el);return el;},
  Option:class {},segmentLabel:s=>s.lease?.id||'owner',timeRelevantRows:()=>[row],
  savePaymentEditors:()=>true,saveDraft:()=>true,validReviewNumber:v=>!!v,
  parseGermanNumber:v=>Number(v.replace(',','.')),validAllocatedPosition:()=>true,
 });
 vm.runInContext([
  section('    function renderTimeDistribution()', '    const mappingSources='),
  'renderTimeDistribution()'
 ].join('\n'),wgContext);
 assert.equal(inputs.length,0);
 assert.ok(!buttons.some(b=>b.label==='Anteile übernehmen'));
 assert.ok(Math.abs(vm.runInContext('wgTimeWeights(billingTimeline()).reduce((a,b)=>a+b,0)',wgContext)-366)<1e-8);
 wgContext.savedObjects[0].wg=false;
 assert.equal(vm.runInContext('billingTimeline().length',wgContext),0);
}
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
vm.runInContext(section('    function readMasterInputWorkbook', '    function showMasterWorkbook'), context);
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
const importedLegacy=JSON.parse(JSON.stringify(vm.runInContext('readMasterInputWorkbook(legacyTables)',context)));
assert.equal(importedLegacy.objects[0].fields.propertyStreet,'Musterstraße 7');
assert.equal(importedLegacy.units[0].name,'092');
assert.ok(!Object.hasOwn(importedLegacy.units[0],'tenant'),'Input workbook uses dated leases only');
assert.equal(importedLegacy.units[0].area,'80,25');
assert.equal(importedLegacy.units[0].share,'500/10000');
assert.equal(importedLegacy.contacts[0][12],null);
assert.equal(importedLegacy.leases[0].tenantId,'0');
assert.deepEqual(importedLegacy.leases[0].periods.map(period=>[period.validFrom,period.coldRent]),[['2024-01-01','900'],['2024-07-01','950']]);
assert.throws(()=>vm.runInContext("legacyRows[3][31]='1000';legacyRows[3][30]='2024-01-01';readMasterInputWorkbook(legacyTables)",context),/Widersprüchliche Mietkonditionen/);
console.log('Aktuelle Stammdaten-Importvorlage: Kontakt, Wohnungsnummer, Bezugsgrößen und Mietkonditionen geprüft.');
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
// Subtenants are not additional rental contracts or advance payment parties.
const sublet={id:'lease-primary',tenantId:'primary',periods:rates,residents:[
 {id:'resident-one',contactId:'subtenant',role:'Untermieter',start:'2024-03-01',end:'2024-09-30'}
]};
assert.equal(vm.runInContext('scheduledAdvanceCents('+JSON.stringify(sublet)+',dateDay("2024-01-01"),dateDay("2024-12-31"))',context),300000);

assert.equal(advances(rates,'2024-01-01','2024-11-30'),275000);
assert.equal(advances(rates,'2024-12-01','2024-12-31'),25000);
assert.equal(advances(rates,'2024-02-15','2024-02-29'),12931);
assert.equal(advances([...rates,{validFrom:'2024-07-01',operatingCosts:'200',heatingCosts:'100'}],'2024-01-01','2024-12-31'),330000);
assert.equal(advances([], '2024-01-01','2024-01-31'),0);
assert.equal(vm.runInContext('scheduledAdvanceCents(null,dateDay("2024-01-01"),dateDay("2024-01-31"))',context),0);
// A rate change must sum both intervals, never extrapolate the last rate.
const changedRates=[{validFrom:'2025-01-01',operatingCosts:'245',heatingCosts:'0'},{validFrom:'2025-03-01',operatingCosts:'231',heatingCosts:'0'}];
assert.equal(advances(changedRates,'2025-01-01','2025-12-31'),280000);
assert.equal(advances(changedRates,'2025-03-01','2025-12-31'),231000);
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
 // Exercise persistence with the production save routine, including a real zero override.
 const saveContext=vm.createContext({settlementPayments:{},paymentEditors:new Map(),paymentInputCents:value=>value===''?null:Math.round(Number(value.replace(',','.'))*100),saveDraft:()=>true,permitSettlement:()=>true});
 vm.runInContext(section('    function savePaymentEditors()', '    function meterSegmentKey('),saveContext);
 const persist=(initial,value,scheduled)=>{saveContext.paymentEditors=new Map([['lease',{input:{value},status:{},initialValue:initial,scheduled}]]);return vm.runInContext('savePaymentEditors()',saveContext);};
 assert.equal(persist('3000,00','0,00',300000),true);
 assert.equal(saveContext.settlementPayments.lease,'0,00');
 assert.equal(persist('0,00','3000,00',300000),true);
 assert.equal(Object.hasOwn(saveContext.settlementPayments,'lease'),false);
 assert.equal(persist('0,00','25,00',0),true);
 assert.equal(saveContext.settlementPayments.lease,'25,00');
 assert.equal(persist('25,00','0,00',0),true);
 assert.equal(Object.hasOwn(saveContext.settlementPayments,'lease'),false);
 assert.equal(persist('3000,00','1500,00',300000),true);
 saveContext.saveDraft=()=>false;
 assert.equal(persist('1500,00','',300000),false);
 assert.equal(saveContext.settlementPayments.lease,'1500,00');
 console.log('Manuelle Vorauszahlungen, Null-Überschreibung, serialisierte Speicherung und Rückkehr zum Vorschlag geprüft.');
}


 // Re-saving an existing change must never create a second successor or lose its history.
 vm.runInContext([
  section('    function copyContactDirectory(', '    const contactSelections'),
  section('    function leaseTermsWithIds(', '    function leaseError('),
  section('    function prepareLeaseChange(', '    leaseEditor.append(leaseStatus)'),
 ].join('\n'),context);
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

{
 const webcrypto=require('node:crypto').webcrypto;
 const idFunction=section('    function modelId(){','\n    }')+'\n    };modelId';
 const options=[webcrypto,{getRandomValues:webcrypto.getRandomValues.bind(webcrypto)}];
 for(const crypto of options){
   const generate=vm.runInNewContext(idFunction,{crypto});
   const ids=Array.from({length:64},()=>generate());
   assert.equal(new Set(ids).size,ids.length);
   for(const id of ids)assert.match(id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
 }
 console.log('Frontend-Datensatz-IDs: UUIDv4 mit und ohne native randomUUID-Funktion geprüft.');
}

{
 const match=vm.runInNewContext([
   section('    const canonical=v=>','    const todayISO='),
   'importContactCandidates',
 ].join('\n'));
 const tenant=(first,last,phone='',email='',street='',postal='',city='')=>
   ['Mieter/in',first,last,phone,email,street,postal,city];
 const people=[
   tenant('Anna','Müller','040 123456','anna@example.test','Neuestraße 1','20095','Hamburg'),
   tenant('Anna','Müller','040 987654','andere@example.test','Nebenstraße 2','20095','Hamburg'),
   ['Vermieter/in','Anna','Müller','','anna@example.test'],
 ];
 const find=(incoming,candidates=people)=>Array.from(match(candidates,incoming,13));
 assert.deepEqual(find(tenant(' ANNA ','Mu\u0308ller','',' ANNA@example.test ')),['0']);
 assert.deepEqual(find(tenant('Anna','Müller','+49 (0)40 123456','','Nebenstr. 2','20095',' Hamburg ')),['1']);
 assert.deepEqual(find(tenant('Anna','Müller','0049 (40) 123456')),['0']);
 assert.deepEqual(find(tenant('Anna','Müller')),[]);
 assert.deepEqual(find(tenant('Anna','Müller','','','Neuestraße 1','20095')),[]);
 assert.deepEqual(find(tenant('Anna','Müller','','anna@example.test'),[...people,people[0]]),['0' ,'3']);
 const company=(name,taxId)=>Object.assign(['Verwalter/in'],{13:{name,taxId}});
 assert.deepEqual(find(company(' Hafen GmbH ','DE123'),[company('Hafen GmbH','DE123'),company('Hafen GmbH','DE456')]),['0']);
 assert.deepEqual(find(company('Hafen GmbH',''),[company('Hafen GmbH','DE123')]),[]);
 const storedId='80e5b55e-9894-4c26-ad2d-3d0e0b3285a1';
 assert.deepEqual(find(tenant('Anna','Müller','','anna@example.test'),{[storedId]:people[0]}),[storedId]);
 const withExternal=(person,source,number)=>Object.assign([...person],{15:{source,number}});
 const imported=withExternal(tenant('Ein','Geänderter Name','','andere@example.test'),' ERP Nord ','0007');
 const known={a:withExternal(people[0],'erp nord','0007'),b:withExternal(people[1],'erp süd','0007')};
 assert.deepEqual(find(imported,known),['a'],'Known source and external number have priority over names');
 assert.deepEqual(find(withExternal(imported,'ERP WEST','0007'),known),[],'Number without a matching source is not an identity');
 assert.deepEqual(find(imported,{...known,c:withExternal(people[1],'ERP Nord','0007')}),['a','c'],'Repeated external identifier is ambiguous');
 assert.deepEqual(find(withExternal(imported,'ERP Nord','7'),known),[],'Leading zeros are significant');
 const roleHelpers=vm.runInNewContext([
   section('    const canonical=v=>','    const todayISO='),
   section('    function inferExternalContactRole(','    function prepareExternalContactImport('),
   '({externalContactDirectoryError,externalContactReference,inferExternalContactRole})'
 ].join('\n'));
 assert.throws(()=>roleHelpers.externalContactReference('','0007'),/gemeinsam/);
 assert.equal(roleHelpers.externalContactDirectoryError({...known,c:withExternal(people[1],'ERP Nord','0007')},15).includes('mehrfach'),true);
 assert.equal(roleHelpers.inferExternalContactRole({landlordName:'Eva'}),'Vermieter/in');
 assert.equal(roleHelpers.inferExternalContactRole({managerName:'Haus GmbH'}),'Verwalter/in');
 assert.equal(roleHelpers.inferExternalContactRole({tenantName:'A',contactRole:'Verwalter/in'}),'');
 assert.equal(roleHelpers.inferExternalContactRole({contactRole:'Verwalter/in'},'Mieter/in'),'');
 assert.equal(roleHelpers.inferExternalContactRole({},'Mieter/in'),'Mieter/in');

 console.log('Kontaktabgleich: Kriterienreihenfolge, Normalisierung, gleiche Namen, Mehrdeutigkeit und Rollen geprüft.');
}

{
 const stage=vm.runInNewContext(section('    function restoreDeletedMasterWorkbook(', '    function showMasterWorkbook(')+';restoreDeletedMasterWorkbook');
 const workbook={
  objects:[{id:'o',meters:[{id:'m',readings:[{id:'r',value:'10'}]}]},{id:'other'}],
  units:[{id:'u',objectId:'o'},{id:'other-unit',objectId:'other'}],
  leases:[{id:'l',unitId:'u',tenantId:'tenant',periods:[{id:'p',coldRent:'500'}]}],
  contacts:{tenant:['Mieter/in','Test']},
 };
 const before=JSON.stringify(workbook);
 const blocked=new Set(['objects:o','units:u','leases:l','meters:m','readings:r','terms:p']);
 const isDeleted=(type,id)=>blocked.has(type+':'+id);
 const skipped=stage(workbook,isDeleted,false,()=>assert.fail('Generated an ID without confirmation'));
 assert.deepEqual(Array.from(skipped.data.objects,record=>record.id),['other']);
 assert.deepEqual(Array.from(skipped.data.units,record=>record.id),['other-unit']);
 assert.equal(skipped.data.leases.length,0);
 let next=0;
 const restored=stage(workbook,isDeleted,true,()=> 'replacement-'+ ++next);
 assert.equal(restored.deleted.size,6);
 assert.equal(restored.recreated.size,6);
 const [object]=restored.data.objects,[unit]=restored.data.units,[lease]=restored.data.leases;
 assert.equal(unit.objectId,object.id);
 assert.equal(lease.unitId,unit.id);
 assert.equal(lease.tenantId,'tenant');
 assert.equal(lease.periods[0].coldRent,'500');
 assert.equal(object.meters[0].readings[0].value,'10');
 const removedTerms=stage(workbook,(type,id)=>type==='terms'&&id==='p',false,()=>assert.fail('Generated an ID without confirmation'));
 assert.equal(removedTerms.data.leases[0].periods.length,0);
 assert.equal(JSON.stringify(workbook),before);
 console.log('Löschregister: abhängige Importzeilen und neue Kennungen nach bestätigter Neuanlage geprüft.');
}

// Contact updates rebuild the open unit editor's tenant choices without resetting its draft.
{
 const tenantSelect={
   options:[],value:'',
   replaceChildren(option){this.options=[option];this.value=option.value;},
   add(option){this.options.push(option);},
 };
 const people=[['Mieter/in','Anna','Test'],['Vermieter/in','Ben','Test']];
 const start={value:''};
 const pickerContext=vm.createContext({
   contacts:people,companyIndex:13,contractPartnerIndex:16,
   contactSelections:[],nextTenant:tenantSelect,nextStart:start,
   Option:class {constructor(text,value){Object.assign(this,{text,value});}},
   renderBillingContacts(){},
 });
 vm.runInContext([
   section('    function contactName(', '    const versionedGuest='),
   section('    function updateContacts(', '    function action('),
   section('    function billingContactRecords(', '    const masterPickers'),
   section('    function refreshLeaseTenantChoices(', "    previousTenant.addEventListener"),
 ].join('\n'),pickerContext);
 vm.runInContext('updateContacts()',pickerContext);
 assert.deepEqual(tenantSelect.options.map(option=>option.text),['Mieter auswählen','Anna Test']);
 tenantSelect.value='0';
 start.value='2026-02-01';
 people.push(['Mieter/in','Clara','Neu']);
 people[0][2]='Aktualisiert';
 vm.runInContext('updateContacts()',pickerContext);
 assert.deepEqual(tenantSelect.options.map(option=>option.text),['Mieter auswählen','Anna Aktualisiert','Clara Neu']);
 assert.equal(tenantSelect.value,'0');
 assert.equal(start.value,'2026-02-01');
 people[0][0]='Vermieter/in';
 vm.runInContext('updateContacts()',pickerContext);
 assert.equal(tenantSelect.value,'');
 assert.equal(start.value,'');
 const existingId='82515f92-fba7-4dad-ab07-89deafed54e0';
 const newId='8760a413-2b9c-402b-9ea1-a7ecfb6ee2b5';
 pickerContext.contacts={[existingId]:['Mieter/in','Anna','Test']};
 pickerContext.modelId=()=>newId;
 vm.runInContext(section('    function copyContactDirectory(', '    const contactSelections'),pickerContext);
 assert.equal(vm.runInContext('newContactKey(contacts)',pickerContext),newId);
 vm.runInContext('updateContacts()',pickerContext);
 tenantSelect.value=existingId;
 start.value='2026-02-01';
 pickerContext.contacts[newId]=['Mieter/in','Clara','Neu'];
 vm.runInContext('updateContacts()',pickerContext);
 assert.deepEqual(tenantSelect.options.map(option=>option.value),['',existingId,newId]);
 assert.equal(tenantSelect.value,existingId);
 assert.equal(start.value,'2026-02-01');
 console.log('Mieterauswahl: Neuanlage, Umbenennung und Rollenwechsel im geöffneten Einheiteneditor geprüft.');
}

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
 for(const policy of ['all','users','hidden'])for(const action of ['download','share']){
   assertAccess.equal(decide(rules({[action]:policy}),action,false,true),'hidden');
   assertAccess.equal(decide(rules({[action]:policy}),action,true,true),policy==='hidden'?'hidden':'all');
   assertAccess.equal(decide(rules({[action]:policy,module:'hidden'}),action,true,true,true),'all');
   assertAccess.equal(decide(rules({[action]:policy}),action,true,false),policy==='hidden'?'hidden':'all');
 }
 assertAccess.equal(decide(rules({reports:'users'}),'reports',true,true),'all');
 assertAccess.equal(decide(rules({reports:'hidden'}),'reports',true,true),'hidden');
 assertAccess.equal(decide(rules({app:'hidden'}),'module',false),'all');
 for(const action of ['contacts','objects','units','billing','reports','statistics','step1','step2','step3','step4','step5','print','download','markSent','subtenantConditions','objectWg','unitFinancing','settings']){
   assertAccess.equal(decide(rules({app:'hidden',[action]:'all'}),action,true),'hidden',action);
   assertAccess.equal(decide(rules({[action]:'users'}),action,false,true),['print','download','markSent'].includes(action)?'hidden':'users',action+' demo guest');
 }
 for(const [parent,child] of [['properties','objectFinancing'],['objects','objectWg'],['units','unitMeters'],['subtenants','subtenantConditions'],['step1','import'],['step2','manual'],['reports','view']]){
   assertAccess.equal(decide(rules({[parent]:'hidden',[child]:'all'}),child,true),'hidden');
 }
 assertAccess.equal(decide(rules({download:'hidden',print:'all'}),'print',true),'all');
 assertAccess.equal(decide(rules({share:'hidden',markSent:'all'}),'markSent',true),'all');
 assertAccess.equal(decide(rules({contacts:'hidden'}),'statistics',true),'all');
 assertAccess.equal(decide(rules({settings:'hidden'}),'settings',true),'hidden');
 assertAccess.equal(decide(rules({settings:'users'}),'settings',false,true),'users');
 assertAccess.equal(decide(rules({settings:'users'}),'settings',true,true),'all');
 assertAccess.equal(decide(rules({settings:'hidden',app:'hidden'}),'settings',true,true,true),'all');
 assertAccess.equal(decide(rules({settings:'hidden'}),'settings',true,true),'hidden');
 assertAccess.equal(decide(rules({sending:'hidden'}),'settings',true),'all');
 assertAccess.equal(decide(rules({settings:'hidden'}),'share',true),'all');
 assertAccess.equal(decide(rules({reports:'hidden',sending:'all'}),'archive',true),'all');
 assertAccess.equal(decide(rules({reports:'hidden',sending:'all'}),'share',true),'all');
 assertAccess.equal(decide(rules({reports:'hidden',sending:'all'}),'view',true),'hidden');
 assertAccess.equal(decide(rules({reports:'all',sending:'hidden'}),'view',true),'all');
 assertAccess.equal(decide(rules({reports:'all',sending:'hidden'}),'share',true),'hidden');
 assertAccess.equal(decide(rules({reports:'hidden'}),'share',true),'hidden','historical report lock preserved');
 assertAccess.equal(decide(rules({reports:'hidden',sending:'hidden'}),'archive',true),'hidden');



}

// Personal storage never reads the guest browser store and serializes revisions.
(async()=>{
 const start=source.indexOf('  function createPrivateSettlementStore('),end=source.indexOf('  let privateSettlementStore=',start);
 const create=vm.runInNewContext(source.slice(start,end)+';createPrivateSettlementStore');
 const calls=[];let revision=0;let fail=false;let persisted=null;let loseAck=false;
 const recordedId='7b5ee02d-9e83-4f34-9295-cebcfe5935ab';
 const transport=async(ns,payload,rev,owner)=>{assert.equal(owner,'owner-a');assert.equal(ns,'settlement-state');if(payload===undefined)return {payload:persisted,revision};calls.push([rev,JSON.parse(JSON.stringify(payload))]);if(fail)throw Error('offline');assert.equal(rev,revision);persisted={...JSON.parse(JSON.stringify(payload)),deletedContacts:[recordedId]};revision++;if(loseAck)throw Error('offline');return {ok:true,revision,deletedContacts:[recordedId]};};
 const states=[];const store=create(transport,'owner-a',state=>states.push(state));
 await store.load();assert.equal(store.getItem('guest'),null);
 store.setItem('draft','one');store.setItem('draft','two');await store.flush();
 assert.equal(store.getItem('draft'),'two');assert.equal(calls.at(-1)[1].values.draft,'two');assert.equal(store.wasContactDeleted(recordedId),true);assert.equal(calls.at(-1)[1].deletedContacts,undefined);assert.equal(store.unsaved,false);
 fail=true;store.setItem('draft','three');await assert.rejects(store.flush(),/offline/);assert.equal(store.unsaved,true);assert.equal(states.at(-1),'error');
 fail=false;await store.flush();assert.equal(store.unsaved,false);
 loseAck=true;store.setItem('draft','four');await assert.rejects(store.flush(),/offline/);const writes=calls.length;loseAck=false;await store.flush();assert.equal(calls.length,writes);assert.equal(store.unsaved,false);assert.equal(store.wasContactDeleted(recordedId),true);
 loseAck=true;store.setItem('draft','five');await assert.rejects(store.flush(),/offline/);loseAck=false;store.setItem('draft','six');await store.flush();assert.equal(persisted.values.draft,'six');
 fail=true;store.setItem('draft','seven');await assert.rejects(store.flush(),/offline/);fail=false;revision++;persisted={values:{draft:'other device'}};await assert.rejects(store.flush(),/Speicherkonflikt/);assert.equal(store.getItem('draft'),'seven');assert.equal(persisted.values.draft,'other device');store.close();assert.equal(store.wasContactDeleted(recordedId),false);assert.throws(()=>store.getItem('draft'),/Benutzerkonto/);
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
 const ctx=vm.createContext({followUpDrafts:[{id:'completed'},{id:'other'}],activeFollowUpId:'completed',settlementPayments:{a:42},settlementStorage:{getItem:()=> 'original-draft',setItem:(k,v)=>writes.push([k,v])},storageKey:'draft',billingUnitRecord:()=>({id:'u'}),savedLeases:[{id:'a',unitId:'u'}],settlementPaymentKey:l=>l.id,saveDraft:()=>true,notes:{},clearConfirmedBilling:()=>cleared++});
 vm.runInContext(section('    async function resetSavedBilling(', '    function beginBillingIntake()'),ctx);
 const confirm=async()=>{if(fail)throw Error('offline');};
 await assert.rejects(ctx.resetSavedBilling(confirm),/offline/);
 assert.equal(cleared,0);assert.equal(ctx.settlementPayments.a,42);assert.deepEqual(writes,[['draft','original-draft']]);assert.equal(ctx.followUpDrafts.length,2);assert.equal(ctx.activeFollowUpId,'completed');
 fail=false;let release;const pending=ctx.resetSavedBilling(()=>new Promise(r=>release=r));
 assert.equal(cleared,0);release();await pending;assert.equal(cleared,1);assert.equal(ctx.settlementPayments.a,undefined);assert.equal(ctx.followUpDrafts.length,1);assert.equal(ctx.followUpDrafts[0].id,'other');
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
assert.ok(unitSaveSource.includes("canonicalActiveUnit({...u,...unit},nextLeases)"), 'New units have no legacy tenant; only unresolved legacy data retained');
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
 assert.deepEqual(changed([{...first,residents:[{id:'partner',contactId:'4',role:'Mitmieter',start:'',end:''}]},second]),['billingTenancySummary']);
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

{
 const names=vm.runInNewContext(
  section('    function settlementContractNames(', '    function snapshotSettlement(')+'\nsettlementContractNames',
  {tenantLabel:id=>({main:'Max Mustermann',partner:'Lisa Mustermann'})[id]});
 const lease={tenantId:'main',start:'2025-01-01',residents:[
  {contactId:'partner',role:'Mitmieter',start:'2025-03-01',end:'2025-11-30'},
  {contactId:'other',role:'Untermieter',start:'',end:''}
 ]};
 assert.equal(names(lease,'2025-01-01','2025-12-31'),'Max Mustermann und Lisa Mustermann');
 assert.equal(names(lease,'2025-01-01','2025-02-28'),'Max Mustermann');
 assert.equal(names(lease,'2025-12-01','2025-12-31'),'Max Mustermann');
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


