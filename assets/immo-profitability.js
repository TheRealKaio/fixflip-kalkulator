/* Portfolio rollups for the settlement workspace. Totals are annual cents, except
   for the monthly rate per m². Null denotes an unknown or ambiguous input. */
((root, factory) => {
 const api = factory();
 if (typeof module === 'object' && module.exports) module.exports = api;
 else root.NICProfitability = api;
})(globalThis, () => {
 'use strict';
 const DAY=86400000;
 const rentKeys=['coldRent','operatingAdvance','heatingAdvance','operatingFlatRate'];
 const rentInputs=['coldRent','operatingCosts','heatingCosts','operatingCosts'];
 const costKeys=['allocatable','nonAllocatable','reserves'];
 const costComponents=['allocatable','nonAllocatableBase','reserves'];
 const costBlocks={umlagefaehig:'allocatable',nicht_umlagefaehig:'nonAllocatableBase'};
 const includedRows=record=>(Array.isArray(record.editData?.rows)?record.editData.rows:[])
  .filter(row=>(Object.hasOwn(costBlocks,row?.[0])||row?.[0]==='ruecklage')&&Array.isArray(row[1])&&row[1].slice(2).some(value=>String(value??'').trim()));
 const financeKeys=['rate','interest','principal','depreciation'];
 const sumKeys=[...rentKeys,'shortTermSurplus',...costKeys,'costs','income','expenses','operatingExpenses',...financeKeys,'estimatedAdditionalPrincipal','beforeFinancing','afterFinancing','beforePrincipalAndDepreciation','taxable'];
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const cents=v=>Number.isSafeInteger(v);
 const nonnegative=v=>cents(v)&&v>=0;
 const round=v=>Math.sign(v)*Math.round(Math.abs(v));
 const sum=values=>values.length&&values.every(finite)?values.reduce((a,b)=>a+b,0):null;
 const annual=v=>nonnegative(v)&&nonnegative(v*12)?v*12:null;
 const byId=(a,b)=>String(a)===String(b);
 const canonical=value=>String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
 function day(value) {
  if(typeof value!=='string'||! /^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
  const parsed=Date.parse(value+'T00:00:00Z');
  return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===value?parsed/DAY:NaN;
 }
 function enDecimal(value){
  if(typeof value==='number')return finite(value)?value:null;
  return typeof value==='string'&&/^-?\d+(?:\.\d+)?$/.test(value.trim())?Number(value.trim()):null;
 }
 function deDecimal(value){
  if(typeof value==='number')return finite(value)?value:null;
  if(typeof value!=='string')return null;
  const raw=value.trim().replace(/\s*€$/,'').replace(/^−/,'-');
  return /^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(raw)?Number(raw.replace(/\./g,'').replace(',','.')):null;
 }
 const asCents=v=>v!==null&&cents(round(v*100))?round(v*100):null;
 function areaOf(value) {
  const size=typeof value==='string'&&value.includes(',')?deDecimal(value):enDecimal(value);
  return finite(size)&&size>0?size:null;
 }
 const termsFor=lease=>(Array.isArray(lease.periods)?lease.periods:[])
  .map(period=>({...period,start:day(period.validFrom)})).sort((a,b)=>a.start-b.start);
 const invalidTerms=(periods,start,end)=>periods.some((term,i)=>
  !finite(term.start)||term.start<start||term.start>end||i>0&&term.start===periods[i-1].start);
 // The short-term amount is a rent figure (not a second tenancy or an advance).
 // Dates are inclusive; monthly amounts are prorated by actual calendar days.
 const daysInMonth=current=>{
  const date=new Date(current*DAY);
  return new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
 };
 function ancillaryCents(lease,term){
  const operating=asCents(enDecimal(term?.operatingCosts));
  const heating=lease.costMode==='flat'?0:asCents(enDecimal(term?.heatingCosts));
  return nonnegative(operating)&&nonnegative(heating)&&nonnegative(operating+heating)?operating+heating:null;
 }
 function regularRentFor(lease,from,to,amountFor){
  from=typeof from==='string'?day(from):from;to=typeof to==='string'?day(to):to;
  const start=day(lease?.start),end=lease?.end?day(lease.end):Infinity;
  if(!finite(start)||!finite(from)||!finite(to)||to<from||from<start||to>end||to-from>3660)return null;
  const periods=termsFor(lease);
  if(invalidTerms(periods,start,end))return null;
  let index=-1,value=0;
  for(let current=from;current<=to;current++){
   while(index+1<periods.length&&periods[index+1].start<=current)index++;
   const amount=amountFor(lease,periods[index]);
   if(!nonnegative(amount))return null;
   value+=amount/daysInMonth(current);
  }
  return nonnegative(round(value))?round(value):null;
 }
 const regularColdRentFor=(lease,from,to)=>regularRentFor(lease,from,to,(_,term)=>asCents(enDecimal(term?.coldRent)));
 const regularAncillaryFor=(lease,from,to)=>regularRentFor(lease,from,to,ancillaryCents);
 // Calendar-month accounting: evaluate a complete month before allocating the
 // net margin to a reporting slice. This keeps year boundaries and arbitrary
 // adjacent slices consistent, even when a monthly booking remains open.
 const monthStart=current=>{const d=new Date(current*DAY);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/DAY;};
 const monthEnd=current=>monthStart(current)+daysInMonth(current)-1;
 // Expand a resident's initial rent and dated amendments into non-overlapping
 // calculation intervals, without creating any persisted leases or residents.
 // The first term remains the legacy shortTerm object; its date is resident.start.
 function shortTermIntervals(lease){
  const intervals=[];
  for(const record of lease.residents||[]){
   const value=record.shortTerm;
   if(!value)continue;
   const {terms=[],...base}=value;
   if(!Array.isArray(terms)||!finite(day(record.start))||terms.some(term=>!term||typeof term!=='object'||!finite(day(term.validFrom))))return null;
   const entries=[{...base,validFrom:record.start},...terms].sort((a,b)=>a.validFrom.localeCompare(b.validFrom));
   if(entries[0].validFrom!==record.start||entries.some((entry,i)=>!finite(day(entry.validFrom))||i>0&&entry.validFrom<=entries[i-1].validFrom||record.end&&entry.validFrom>record.end||lease.end&&entry.validFrom>lease.end))return null;
   for(let i=0;i<entries.length;i++){
    const {validFrom,id:termId,...config}=entries[i];
    const end=entries[i+1]?new Date((day(entries[i+1].validFrom)-1)*DAY).toISOString().slice(0,10):record.end;
    intervals.push({...record,start:validFrom,end,shortTerm:config});
   }
  }
  return intervals;
 }
 // Protect paid, explicitly included rental conditions only for a saved
 // accounting period of the same unit. An unbounded total has not been
 // allocated yet. Use archived unit dates, including a tenant PDF's wizard
 // period, rather than the presence of any statement for the property.
 function subtenantArchivedIncome(lease,resident,records){
  if(resident.role!=='Untermieter'||!resident.shortTerm)return false;
  const intervals=shortTermIntervals({...lease,residents:[resident]});
  const paid=intervals?.filter(({shortTerm:v,end})=>v.includeSurplus===true&&v.amountCents>0&&(v.basis!=='total'||end))||[];
  if(!paid.length)return false;
  const valid=(a,b)=>Number.isFinite(day(a))&&Number.isFinite(day(b))&&a<=b;
  function matches(record,depth=0){
   if(!record||typeof record!=='object'||depth>32)return false;
   if(record.unitId===lease.unitId||record.leaseId===lease.id){
    let from=record.periodStart,to=record.periodEnd;
    const fields=record.editData?.fields;
    if(record.leaseId&&valid(from,to)&&valid(fields?.wizardFrom,fields?.wizardTo)&&fields.wizardFrom<=from&&to<=fields.wizardTo){
     from=fields.wizardFrom;to=fields.wizardTo;
    }
    if(!valid(from,to)&&/^\d{4}$/.test(String(record.year??''))){from=String(record.year)+'-01-01';to=String(record.year)+'-12-31';}
    if(!valid(from,to)||paid.some(r=>r.start<=to&&(r.end||lease.end||'9999-12-31')>=from))return true;
   }
   return Array.isArray(record.history)&&record.history.some(item=>matches(item,depth+1));
  }
  return (records||[]).some(record=>matches(record));
 }
 function shortTermCalculation(lease,from,to,{ignorePending=false}={}){
  from=typeof from==='string'?day(from):from;to=typeof to==='string'?day(to):to;
  if(!finite(from)||!finite(to)||to<from)return null;
  const leaseStart=day(lease.start),leaseEnd=lease.end?day(lease.end):Infinity;
  const bookings=[];
  const intervals=shortTermIntervals(lease);
  if(!intervals)return null;
  for(const record of intervals){
   const value=record.shortTerm;
   if(value.includeSurplus!==true)continue;
   const start=day(record.start),end=record.end?day(record.end):leaseEnd;
   if(record.role!=='Untermieter'||!finite(start)||Number.isNaN(end)||end<start||
      start<leaseStart||end>leaseEnd||!nonnegative(value.amountCents)||
      value.amountCents>999999999999||!['total','monthly'].includes(value.basis)||value.deductAncillary!==undefined&&typeof value.deductAncillary!=='boolean')return null;
   if(value.amountCents===0)continue;
   if(value.basis==='total'&&!record.end){if(!ignorePending&&start<=to&&end>=from)return null;continue;}
   if(start>monthEnd(to)||end<monthStart(from))continue;
   bookings.push({start,end,...value});
  }
  if(!bookings.length)return {surplus:0,ancillary:0};
  const periods=termsFor(lease);
  if(!finite(leaseStart)||invalidTerms(periods,leaseStart,leaseEnd))return null;
  let surplus=0,ancillary=0,index=-1;
  for(let first=monthStart(from);first<=to;first=monthEnd(first)+1){
   const last=monthEnd(first),days=daysInMonth(first),gross=new Map(),deductAncillary=new Set();
   for(const booking of bookings){
    const begin=Math.max(first,booking.start),finish=Math.min(last,booking.end);
    if(begin>finish)continue;
    const denominator=booking.basis==='monthly'?days:booking.end-booking.start+1;
    const origin=booking.basis==='monthly'?begin:booking.start;
    // Cumulative cent rounding preserves every fixed-period gross amount.
    for(let current=begin;current<=finish;current++){
     const daily=round(booking.amountCents*((current-origin+1)/denominator))-round(booking.amountCents*((current-origin)/denominator));
     gross.set(current,(gross.get(current)||0)+daily);
     if(booking.deductAncillary===true)deductAncillary.add(current);
    }
   }
   let grossTotal=0,baseTotal=0,positiveTotal=0,weightBefore=0,weightThrough=0,ancillaryBefore=0,ancillaryThrough=0;
   for(let current=first;current<=last;current++){
    while(index+1<periods.length&&periods[index+1].start<=current)index++;
    if(!gross.has(current))continue;
    const amount=asCents(enDecimal(periods[index]?.coldRent));
    if(!nonnegative(amount))return null;
    const costs=deductAncillary.has(current)?ancillaryCents(lease,periods[index]):0;
    if(!nonnegative(costs))return null;
    const costShare=costs/days,base=amount/days+costShare,daily=gross.get(current);
    if(current<from)ancillaryBefore+=costShare;
    if(current<=to)ancillaryThrough+=costShare;
    grossTotal+=daily;baseTotal+=base;
    const weight=Math.max(0,daily-base);
    positiveTotal+=weight;
    if(current<from)weightBefore+=weight;
    if(current<=to)weightThrough+=weight;
   }
   if(!nonnegative(grossTotal)||!nonnegative(round(baseTotal)))return null;
   const extra=Math.max(0,grossTotal-round(baseTotal));
   if(extra&&positiveTotal>0)surplus+=round(extra*weightThrough/positiveTotal)-round(extra*weightBefore/positiveTotal);
   ancillary+=round(ancillaryThrough)-round(ancillaryBefore);
  }
  return nonnegative(surplus)&&nonnegative(ancillary)?{surplus,ancillary}:null;
 }
 const shortTermSurplus=(lease,from,to)=>shortTermCalculation(lease,from,to)?.surplus??null;
 function currentRentForObject(units,leases,objectId,asOf,objectWg=false){
  const today=day(asOf);
  const known=[];let total=0;
  if(finite(today))for(const unit of units.filter(unit=>byId(unit.objectId,objectId))){
   const active=[];let ambiguous=false;
   for(const lease of leases.filter(lease=>byId(lease.unitId,unit.id))){
    const start=day(lease.start),end=lease.end?day(lease.end):Infinity;
    if(!finite(start)||Number.isNaN(end)||end<start){ambiguous=true;continue;}
    if(start>today||end<today)continue;
    active.push({lease,start,end});
   }
   if(!ambiguous&&!active.length)continue; // Vacant units have no current contract rate.
   total++;
   if(ambiguous||active.length>1&&!(objectWg||unit.wg===true))continue;
   const area=areaOf(unit.area);
   const rents=active.map(({lease,start,end})=>{
    const periods=termsFor(lease);
    if(invalidTerms(periods,start,end))return null;
    const terms=periods.filter(term=>term.start<=today).at(-1);
    const base=asCents(enDecimal(terms?.coldRent));
    // The contractual monthly base stays a snapshot of today's terms. Only
    // currently active, explicitly approved sublets add their calendar-month
    // surplus, with the same cost offset and proration as period statistics.
    const intervals=shortTermIntervals(lease);if(!intervals)return null;
    const residents=intervals.filter(record=>{
     if(record.shortTerm?.includeSurplus!==true)return false;
     const first=day(record.start),last=record.end?day(record.end):end;
     if(!finite(first)||Number.isNaN(last)||last<first)return true;
     if(record.shortTerm.basis==='total'&&!record.end)return false;
     return first<=today&&last>=today;
    });
    const surplus=shortTermSurplus({...lease,residents},monthStart(today),monthEnd(today));
    return nonnegative(base)&&nonnegative(surplus)&&nonnegative(base+surplus)?base+surplus:null;
   });
   if(area!==null&&rents.every(nonnegative))known.push({rent:sum(rents),area});
  }
  return {currentRentPerSqm:known.length?round(sum(known.map(row=>row.rent))/sum(known.map(row=>row.area))):null,
   coverage:{currentRentPerSqm:{known:known.length,total}}};
 }
 function localDate(now=new Date()){
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 }
 function rentFor(leases,from,to,wg=false){
  const values=Object.fromEntries(rentKeys.map(key=>[key,0]));
  const relevant=[]; let invalid=false, occupied=0, overlap=false, invalidHeatingAdvance=false, knownHeatingAdvance=null;
  for(const lease of leases){
   const start=day(lease.start),end=lease.end?day(lease.end):to;
   if(!Number.isFinite(start)||!Number.isFinite(end)||(lease.end&&end<start)){invalid=true;continue;}
   if(start>to||end<from)continue;
   const periods=termsFor(lease);
   if(invalidTerms(periods,start,lease.end?end:Infinity))invalid=true;
   relevant.push({start,end,periods,flat:lease.costMode==='flat',index:-1});
  }
  for(let current=from;current<=to;current++){
   const active=relevant.filter(lease=>lease.start<=current&&lease.end>=current);
   if(!active.length)continue;
   occupied++;
   if(active.length>1&&!wg){overlap=true;continue;}
   for(const lease of active){
    while(lease.index+1<lease.periods.length&&lease.periods[lease.index+1].start<=current)lease.index++;
    const term=lease.periods[lease.index];
    const date=new Date(current*DAY);
    const days=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
    rentKeys.forEach((key,i)=>{
     const raw=key==='operatingFlatRate'&&!lease.flat||lease.flat&&['operatingAdvance','heatingAdvance'].includes(key)?0:term?.[rentInputs[i]];
     const amount=asCents(enDecimal(raw));
     if(key==='heatingAdvance'){
      if(nonnegative(amount))knownHeatingAdvance=(knownHeatingAdvance??0)+amount/days;
      else if(String(raw??'').trim())invalidHeatingAdvance=true;
     }
     if(!nonnegative(amount))values[key]=null;
     else if(values[key]!==null)values[key]+=amount/days;
    });
   }
  }
  for(const key of rentKeys) values[key]=invalid||overlap||values[key]===null?null:round(values[key]);
  const occupancy=invalid||overlap?'Mietverhältnisse prüfen':occupied===0?'Leerstand':occupied===to-from+1?'Ganzjährig vermietet':'Zeitweise vermietet';
  const issues=[];
  if(overlap)issues.push('Mietverhältnisse überschneiden sich.');
  if(invalid)issues.push('Mietzeiträume oder Gültigkeitsdaten sind nicht eindeutig.');
  if(!invalid&&!overlap&&rentKeys.some(key=>values[key]===null))issues.push('Mietkonditionen oder Vorauszahlungen fehlen für einen Teil der Mietzeit.');
  const pendingTotal=(lease,record)=>record.shortTerm?.includeSurplus===true&&record.shortTerm.amountCents>0&&record.shortTerm.basis==='total'&&!record.end&&day(record.start)<=to&&(!lease.end||day(lease.end)>=from);
  if(leases.some(lease=>shortTermIntervals(lease)?.some(record=>pendingTotal(lease,record))))
   issues.push('Kurzzeitvermietung: Gesamtpauschale ohne Auszugsdatum noch nicht eingerechnet.');
  const shortTerm=invalid||overlap?null:sum(leases.map(lease=>shortTermCalculation(lease,from,to,{ignorePending:true})?.surplus??null))??(leases.length?null:0);
  if(shortTerm===null&&!invalid&&!overlap)issues.push('Kurzzeitvermietung: Mietkonditionen oder Zeitraum für Mehrerlös fehlen.');
  if(finite(values.coldRent)&&finite(shortTerm))values.coldRent+=shortTerm;
  else if(shortTerm===null)values.coldRent=null;
  const missingHeatingAdvanceOnly=values.heatingAdvance===null&&!invalidHeatingAdvance&&values.coldRent!==null&&values.operatingAdvance!==null;
  return {...values,shortTermSurplus:shortTerm,occupancy,issues,missingHeatingAdvanceOnly,knownHeatingAdvance:knownHeatingAdvance===null?null:round(knownHeatingAdvance),occupancyBasis:invalid||overlap?null:{days:to-from+1,vacantDays:to-from+1-occupied}};
 }
 const label=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim();
 // Only contributions, not the reserve balance, movements out of the reserve,
 // amounts already paid, or the WEG-wide total.
 const nonContribution=name=>/\b(entnahme\w*|auflosung|bestand|anfangsbestand|endbestand|ruckfuhrung|verwendung|entwicklung|saldo|ubertrag|vortrag|gutschrift|erstattung|gezahlt|geleistet|ist|soll)\b/.test(name);
 const reserveMovement=name=>/r(?:u|ue)cklage/.test(name)&&nonContribution(name);
 function reserveKind(name,dedicated=false){
  // Immoware24 annual owner payment summary: the importer explicitly assigns
  // the paid annual apartment contribution to the reserve-cost block. Its
  // original label can survive editing/import and saved owner PDFs. Accept
  // this very specific alias only in that dedicated block, never arbitrary
  // Ist/Soll payments, balances, WEG totals or withdrawals.
  const normalized=name.replaceAll('rueck','ruck').replaceAll('zufuehr','zufuhr').replace(/rucklagen? (zufuhrung|einzahlung)\b/g,'rucklagen$1');
  if(dedicated&&/^(?:erhaltungs|instandhaltungs)rucklage ist summe ausgewahlter zeitraum$/.test(normalized))return 'erhaltung';
  if(nonContribution(name))return null;
  if(/^summe (?:der )?(?:zufuhrung(?:en)?|[a-z]*rucklagen?)(?: gesamt)?$/.test(normalized))return 'total';
  const reserve=/^(?:(?:ausserordentliche |jahrliche )?(?:zufuhrung(?:en)?|einzahlung(?:en)?|beitrag|beitrage) (?:(?:zur|zu den|zu|in die) )?|(?:ausserordentliche |jahrliche )?(?=(?:[a-z]*rucklagen?)(?:zufuhrung|einzahlung)\b))([a-z]*rucklagen?)(?:zufuhrung|einzahlung)?(?: (.*))?$/.exec(normalized)||
   (dedicated?/^([a-z]*rucklagen?)(?: (.*))?$/.exec(normalized):null);
  if(!reserve)return null;
  const [,kind,suffix='']=reserve;
  if(suffix==='gesamt'||suffix==='summe'||kind==='rucklagen')return 'total';
  return (/^(rucklage|erhaltungsrucklage|instandhaltungsrucklage)$/.test(kind)?'erhaltung':kind)+(suffix?' '+suffix:'');
 }
 function reserveAmount(entries,reference=null){
  if(entries.some(entry=>entry.amount===null))return null;
  const totals=new Set(entries.filter(entry=>entry.kind==='total').map(entry=>entry.amount));
  const seen=new Map();
  for(const entry of entries.filter(entry=>entry.kind!=='total')){
   const prior=seen.get(entry.kind);
   if(prior){
    if(prior.amount!==entry.amount||prior.origin===entry.origin&&!(prior.source&&prior.source===entry.source))return null;
   }else seen.set(entry.kind,entry);
  }
  if(reference!==null)totals.add(reference);
  const details=[...seen.values()].reduce((total,entry)=>total+entry.amount,0);
  // A subtotal and its itemized lines are two views of the same money.
  if(totals.size>1||totals.size&&seen.size&&!totals.has(details))return null;
  return totals.size?[...totals][0]:details;
 }
 const reportChildren=node=>Array.isArray(node?.[3])?node[3]:[];
 const reportClass=(node,name)=>typeof node?.[1]==='string'&&node[1].split(/\s+/).includes(name);
 const reportText=node=>typeof node==='string'?node:reportChildren(node).map(reportText).join('');
 function reportElement(node,name){
  if(!Array.isArray(node))return null;
  if(reportClass(node,name))return node;
  for(const child of reportChildren(node)){
   const found=reportElement(child,name);if(found)return found;
  }
  return null;
 }
 function ownerReportTable(table){
  const parts=reportChildren(table),head=parts.find(node=>node?.[0]==='thead'),body=parts.find(node=>node?.[0]==='tbody');
  const headers=reportChildren(reportChildren(head).find(node=>node?.[0]==='tr'));
  if(headers.length!==7||label(reportText(headers.at(-1)))!=='ihr betrag')return null;
  const rows=reportChildren(body).filter(node=>node?.[0]==='tr');
  const total=rows.filter(row=>reportClass(row,'total')&&label(reportText(reportChildren(row)[0]))==='zwischensumme');
  if(total.length!==1)return null;
  const subtotal=asCents(deDecimal(reportText(reportChildren(total[0]).at(-1))));
  const entries=rows.filter(row=>!reportClass(row,'total')).map(row=>{
   const cells=reportChildren(row);
   const name=label(reportText(cells[0]));
   return {name,amount:cells.length===7&&name?asCents(deDecimal(reportText(cells[6]))):null};
  });
  return subtotal!==null&&sum(entries.map(entry=>entry.amount))===subtotal?{subtotal,entries}:null;
 }
 // The real report header contains its description inside a nested div.
 // Walk the serialized DOM instead of assuming that p is a direct child.
 function reportHasParagraph(node,expected){
  if(!Array.isArray(node))return false;
  return node[0]==='p'&&canonical(reportText(node))===expected||
   reportChildren(node).some(child=>reportHasParagraph(child,expected));
 }
 const ownerReportCache=new WeakMap();
 function ownerReportCosts(record){
  if(record.leaseId||record.editing||!Array.isArray(record.report))return null;
  if(ownerReportCache.has(record))return ownerReportCache.get(record);
  const header=reportElement(record.report,'a4-head'),content=reportElement(record.report,'tenant-content');
  const from=day(record.periodStart),to=day(record.periodEnd);
  let result=null;
  if(content&&Number.isFinite(from)&&from<=to&&reportHasParagraph(header,'vermieterübersicht · mietverhältnisse und leerstand')){
   const segments=[],owner=[];
   let current=null;
   const items=reportChildren(content);
   items.forEach((node,i)=>{
    if(node?.[0]==='p'){
     const match=reportText(node).match(/^(Mieter\/in|Leerstand|Vermieter\/in):.* · Abrechnungszeitraum: (\d{2}\.\d{2}\.\d{4}) [–-] (\d{2}\.\d{2}\.\d{4}) \/ Anzahl Tage: \d+$/);
     if(!match){current=null;return;}
     const date=s=>day(s.split('.').reverse().join('-'));
     current={start:date(match[2]),end:date(match[3]),tables:[],reserveTables:[]};
     (match[1]==='Vermieter/in'?owner:segments).push(current);
    }
    if(!current||node?.[0]!=='h2'||!reportClass(node,'a4-section'))return;
    const heading=label(reportText(node)),table=items[i+1];
    const expected=owner.includes(current)?'nicht umlagefahige kosten':'umlagefahige kosten';
    const parsed=()=>table?.[0]==='table'&&reportClass(table,'a4-table')?ownerReportTable(table):null;
    if(heading===expected)current.tables.push(parsed());
    if(owner.includes(current)&&reserveKind(heading,true))current.reserveTables.push(parsed());
   });
   const single=tables=>tables.length===1?tables[0]:null;
   const amount=segment=>{
    const table=single(segment.tables);
    // A legacy reserve in a tenant section must not be used as a unit amount.
    return table?.entries.some(entry=>reserveKind(entry.name)||reserveMovement(entry.name))?null:table?.subtotal??null;
   };
   let cursor=from;
   const complete=segments.length>0&&segments.every(part=>{
    if(part.start!==cursor||!(part.start<=part.end&&part.end<=to))return false;
    cursor=part.end+1;return true;
   })&&cursor===to+1;
   const allocatable=complete?sum(segments.map(amount)):null;
   const fullOwner=owner.length===1&&owner[0].start===from&&owner[0].end===to?owner[0]:null;
   const nonAllocTable=fullOwner&&single(fullOwner.tables);
   const embedded=(nonAllocTable?.entries??[]).flatMap(entry=>{
    const kind=reserveKind(entry.name);
    return kind?[{kind,origin:'owner',amount:entry.amount}]:[];
   });
   const nonAllocatableBase=nonAllocTable?nonAllocTable.entries
    .filter(entry=>!reserveKind(entry.name)&&!reserveMovement(entry.name)).reduce((total,entry)=>total+entry.amount,0):null;
   const separate=fullOwner&&single(fullOwner.reserveTables);
   const reserves=embedded.length||fullOwner?.reserveTables.length
    ?fullOwner?.reserveTables.length&&!separate?null:reserveAmount([...embedded,...(separate?.entries??[]).flatMap(entry=>{
      const kind=reserveKind(entry.name,true);
      return kind||!nonContribution(entry.name)?[{kind:kind||entry.name,origin:'reserve',amount:entry.amount}]:[];
     })])
    :undefined;
   if(allocatable!==null||nonAllocatableBase!==null||reserves!==undefined)result={allocatable,nonAllocatableBase,reserves};
  }
  ownerReportCache.set(record,result);
  return result;
 }
 const heatingExpense=name=>/^(?:externe )?(?:heiz(?:ung|kosten| und warmwasser)|warmwasser|fernwarme|brennstoff)/.test(name);
 function snapshotCosts(record,portfolioLatest=false) {
  const finalized=ownerReportCosts(record);
  const costs={allocatable:0,nonAllocatableBase:0};
  const reserveEntries=[], reclassified={allocatable:[],nonAllocatableBase:[]};
  const present=new Set(), uncertain=new Set(), seenHeating=new Map(), heatingNames=new Set();
  const rows=includedRows(record);
  const hasOperatingCosts=finalized?.allocatable!=null||finalized?.nonAllocatableBase!=null||
   Object.keys(costBlocks).some(block=>deDecimal(record.editData?.references?.[block]?.[1])===0)||
   rows.some(([block,values,flags,timing])=>{
    const name=label(values[0]);
    return Object.hasOwn(costBlocks,block)&&name&&!heatingExpense(name)&&!reserveKind(name)&&!reserveMovement(name)&&
     asCents(deDecimal(values[5]))!==null&&!(Array.isArray(flags)&&flags.some(field=>['position','key','money','result'].includes(field)))&&timing?.basis!=='tenant';
   });
  let missingHeatingExpense=false;
  const issues=[];
  for(const [block,values,flags,timing] of rows){
   const key=costBlocks[block];
   const [name,allocation,,, , raw]=values;
   const amount=asCents(deDecimal(raw));
   const normalized=label(name);
   const invalid=!normalized||amount===null||(Array.isArray(flags)&&flags.some(field=>['position','key','money','result'].includes(field)));
   const kind=reserveKind(normalized,block==='ruecklage');
   if(kind){
    if(key){present.add(key);reclassified[key].push(amount);}
    reserveEntries.push({kind,origin:block,source:timing?.ocrValues?.sourceKey,amount:invalid||timing?.basis==='tenant'?null:amount});
    continue;
   }
   if(reserveMovement(normalized)){
    if(key){present.add(key);reclassified[key].push(amount);}
    continue;
   }
   if(!key)continue;
   if(portfolioLatest&&hasOperatingCosts&&key==='allocatable'&&heatingExpense(normalized)&&!String(raw??'').trim()&&
      !(Array.isArray(flags)&&flags.some(field=>['position','key','money'].includes(field)))){
    missingHeatingExpense=true;
    continue;
   }
   present.add(key);
   if(invalid){uncertain.add(key);continue;}
   if(/heiz|warmwasser|fernwarme|brennstoff/.test(normalized)){
    const target=timing?.externalTarget||'';
    const source=timing?.ocrValues?.sourceKey||'';
    const id=JSON.stringify([normalized,target]);
    const old=seenHeating.get(id);
    if(old){
     if(old.source&&old.source===source&&old.amount===amount&&old.key===key)continue;
     uncertain.add(key);uncertain.add(old.key);
     issues.push('Heizkostenpositionen sind nicht eindeutig voneinander abgegrenzt.');
     continue;
    }
    seenHeating.set(id,{source,amount,key});
    if(key==='allocatable')heatingNames.add(normalized);
   }
   if(timing?.basis==='tenant'&&!timing?.externalTarget){
    // A tenant-only amount is not necessarily the cost of the unit for the period.
    uncertain.add(key);
    continue;
   }
   if(allocation==='Externe Abrechnung'&&timing?.externalTarget&&key!=='allocatable'){
    uncertain.add(key);
    continue;
   }
   costs[key]+=amount;
  }
  const combined=[...heatingNames].some(name=>/^(heiz und wasserkosten|heiz und warmwasserkosten|heizkosten|heizung|warmwasserkosten)( gesamt)?$/.test(name));
  const split=[...heatingNames].some(name=>/grundkosten|verbrauchskosten|fernwarme|brennstoff/.test(name));
  if(combined&&split){
   uncertain.add('allocatable');
   issues.push('Heizkostensumme und Einzelpositionen überschneiden sich möglicherweise.');
  }
  const reserveReference=asCents(deDecimal(record.editData?.references?.ruecklage?.[1]));
  const reserves=finalized?.reserves!==undefined?finalized.reserves:reserveAmount(reserveEntries,reserveReference);
  for(const [block,key] of Object.entries(costBlocks)){
   const reference=asCents(deDecimal(record.editData?.references?.[block]?.[1]));
   const expected=[costs[key],sum([costs[key],...reclassified[key]])];
   // Some statements already include the separately listed contribution in the
   // owner's subtotal. Verify either layout without importing its subtotal twice.
   if(key==='nonAllocatableBase'&&reserves!==null)expected.push(costs[key]+reserves);
   if(finalized?.[key]!=null&&!(key==='allocatable'&&reclassified[key].length))costs[key]=finalized[key];
   else if(!present.has(key))costs[key]=reference===0?0:null;
   else if(uncertain.has(key)||reference!==null&&!expected.some(value=>value!==null&&Math.abs(value-reference)<=1))costs[key]=null;
  }
  if(Object.values(costs).some(value=>value===null))
   issues.push('Umlagefähige oder nicht umlagefähige Kosten fehlen oder sind nicht eindeutig.');
  if(reserves===null)issues.push('Die Rücklagenzuführung ist nicht eindeutig. Bitte die Abrechnung prüfen.');
  return {...costs,reserves,issues,hasOperatingCosts,missingHeatingExpense};
 }
 function validDraft(draft,unit,entity){
  const audit=draft?.ocrImportAudit,fields=draft?.fields;
  if(!audit||audit.reviewRequired!==false||!audit.imported||!fields||
     !canonical(fields.reviewUnit)||canonical(fields.reviewUnit)!==canonical(unit.name)||
     !canonical(fields.objectName)||canonical(fields.objectName)!==canonical(entity.fields?.propertyName)||
     audit.masterContext?.approval!==JSON.stringify(['identity-v2',canonical(fields.objectName),canonical(fields.reviewUnit)])||
     !byId(audit.masterContext?.approvedUnit,unit.id)||!byId(audit.masterContext?.approvedObject,unit.objectId)||
     audit.periodFrom!==fields.wizardFrom||audit.periodTo!==fields.wizardTo||!audit.verification?.checked)return null;
  return {periodStart:fields.wizardFrom,periodEnd:fields.wizardTo,editData:draft};
 }
 function compareSnapshots(a,b){
  // The archive stores only the active version in its top-level list. Histories
  // are intentionally ignored. A newer saved snapshot beats a prior draft.
  return String(b.savedAt||'').localeCompare(String(a.savedAt||''))||
   (Number(b.version)||0)-(Number(a.version)||0)||Number(!!a.leaseId)-Number(!!b.leaseId);
 }
 // The owner and tenant PDFs from one calculation all store the same unit
 // rows. The tenant record's outer dates describe its tenancy, not those rows.
 function unitCostPeriod(record){
  if(!record.leaseId)return record;
  const fields=record.editData?.fields;
  const start=day(fields?.wizardFrom),end=day(fields?.wizardTo);
  const tenantStart=day(record.periodStart),tenantEnd=day(record.periodEnd);
  if(!Number.isFinite(tenantStart)||!Number.isFinite(tenantEnd)||tenantStart>tenantEnd||
     !(start<=tenantStart&&tenantEnd<=end)||end-start>3660)return record;
  return {...record,periodStart:fields.wizardFrom,periodEnd:fields.wizardTo};
 }
 function costsFor(unit,entity,records,draft,from,to,latest,portfolioLatest,latestYear){
  const issues=[], windows=new Map();
  const related=records.filter(r=>byId(r.unitId,unit.id)&&(r.objectId==null||byId(r.objectId,unit.objectId))).map(unitCostPeriod);
  const draftRecord=validDraft(draft,unit,entity);
  const scopeYear=r=>Number(/^\d{4}$/.test(String(r.year))?r.year:r.periodEnd?.slice(0,4));
  const usable=r=>Number.isFinite(day(r.periodStart))&&day(r.periodStart)<=day(r.periodEnd)&&
   (includedRows(r).some(([block,values])=>block!=='ruecklage'||reserveKind(label(values[0]),true))||ownerReportCosts(r)!==null||['ruecklage',...Object.keys(costBlocks)].some(block=>deDecimal(r.editData?.references?.[block]?.[1])===0)||asCents(deDecimal(r.editData?.references?.ruecklage?.[1]))!==null);
  const snapshots=new Map();
  const snapshotFor=r=>{
   if(!snapshots.has(r))snapshots.set(r,snapshotCosts(r,portfolioLatest));
   return snapshots.get(r);
  };
  const eligible=r=>usable(r)&&(!latest||(scopeYear(r)<=latestYear&&day(r.periodEnd)<=day(latestYear+'-12-31')))&&(!portfolioLatest||!latest||snapshotFor(r).hasOperatingCosts);
  const importRecord=draftRecord&&eligible(draftRecord)?draftRecord:null;
  let year;
  if(latest){
   const valid=related.filter(r=>!r.editing&&eligible(r)).sort((a,b)=>day(b.periodEnd)-day(a.periodEnd)||compareSnapshots(a,b));
   year=valid.length?scopeYear(valid[0]):importRecord?scopeYear(importRecord):null;
   related.splice(0,related.length,...related.filter(r=>scopeYear(r)===year));
   from=day(String(year)+'-01-01');to=day(String(year)+'-12-31');
   if(!Number.isFinite(from)||!Number.isFinite(to))return {costs:null,periods:[],issues:[related.length?'Gespeicherte Abrechnungen dieser Einheit enthalten keinen auswertbaren Kostendatensatz mit gültigem Zeitraum.':'Keine gespeicherte Kostenabrechnung ist dieser Einheit zugeordnet.']};
  }else year=Number(String(new Date(from*DAY).toISOString()).slice(0,4));
  let editing=false;
  for(const r of related){
   if(!byId(r.unitId,unit.id)||(r.objectId!=null&&!byId(r.objectId,unit.objectId)))continue;
   const start=day(r.periodStart),end=day(r.periodEnd);
   if(!Number.isFinite(start)||!Number.isFinite(end)||start>end||!latest&&(start>to||end<from))continue;
   if(r.editing){editing=true;continue;}
   if(!eligible(r))continue;
   const key=JSON.stringify([start,end]);
   const options=windows.get(key)||[];
   options.push(r);windows.set(key,options);
  }
  const items=[];
  for(const options of windows.values()){
   options.sort(compareSnapshots);
   const newest=options[0];
   const inputKey=r=>Array.isArray(r.editData?.rows)?JSON.stringify([r.editData.rows,r.editData.references]):null;
   const newestInput=inputKey(newest);
   // Owner and tenant copies in the same save carry identical original inputs.
   // Do not revive an older owner report when the newest correction changed them.
   const best=newest.leaseId&&newestInput!==null?options.find(r=>!r.leaseId&&ownerReportCosts(r)!==null&&inputKey(r)===newestInput)||newest:newest;
   const conflicting=options.some(other=>other!==best&&compareSnapshots(best,other)===0&&
    JSON.stringify(snapshotFor(best))!==JSON.stringify(snapshotFor(other)));
   if(conflicting){issues.push('Mehrere gleichrangige Abrechnungsstände widersprechen sich.');continue;}
   items.push(best);
  }
  if(!items.length&&!editing&&!issues.length&&importRecord)items.push(importRecord);
  if(editing)issues.push('Eine Abrechnung wird derzeit korrigiert.');
  const total=Object.fromEntries(costComponents.map(key=>[key,0]));
  const segments=items.map(record=>({record,start:day(record.periodStart),end:day(record.periodEnd)}))
   .filter(({start,end})=>Number.isFinite(start)&&Number.isFinite(end)&&start<=end&&(latest||start<=to&&end>=from)).sort((a,b)=>a.start-b.start);
  let last=-Infinity,overlap=false,hasOperatingCosts=false,missingHeatingExpense=false;
  const periods=[];
  for(const {record,start,end} of segments){
   const partFrom=latest?start:Math.max(start,from),partTo=latest?end:Math.min(end,to);
   const prior=periods.at(-1);
   if(prior&&prior.to+1===partFrom)prior.to=partTo;else periods.push({from:partFrom,to:partTo});
   if(partFrom<=last)overlap=true;
   last=partTo;
   const snapshot=snapshotFor(record);
   hasOperatingCosts||=snapshot.hasOperatingCosts;
   missingHeatingExpense||=snapshot.missingHeatingExpense;
   const portion=(value,dayCount)=>round(value*dayCount/(end-start+1));
   for(const key of costComponents){
    if(snapshot[key]===null){total[key]=null;continue;}
    const amount=portion(snapshot[key],partTo-start+1)-portion(snapshot[key],partFrom-start);
    if(total[key]!==null)total[key]+=amount;
   }
   issues.push(...snapshot.issues);
   if(!latest&&(start<from||end>to))issues.push('Jahresübergreifende Belegwerte wurden nach Kalendertagen abgegrenzt.');
  }
  if(overlap)issues.push('Die gespeicherten Kostenzeiträume überschneiden sich; Kosten können nicht ohne Doppelzählung zusammengeführt werden.');
  if(!segments.length)issues.push('Für das Bezugsjahr liegt keine eindeutig zugeordnete Kostenabrechnung vor.');
  else if(!overlap&&periods.length&&!(periods.length===1&&periods[0].from===from&&periods[0].to===to))
   issues.push(latest?'Die Werte beziehen sich nur auf die angegebenen Abrechnungszeiträume.':'Kostenabrechnungen decken das Bezugsjahr nur teilweise ab.');
  if(overlap||editing||!segments.length||issues.some(issue=>issue.startsWith('Mehrere gleichrangige')))for(const key of costComponents)total[key]=null;
  if(importRecord&&items.includes(importRecord))issues.push('Kosten stammen aus dem geprüften Belegimport, nicht aus einer gespeicherten Mieterabrechnung.');
  const {allocatable,nonAllocatableBase,reserves}=total;
  const nonAllocatableParts=[nonAllocatableBase,reserves||null].filter(finite);
  const nonAllocatable=sum(nonAllocatableParts);
  const costs=sum([allocatable,nonAllocatable].filter(finite));
  const partialCosts=costs!==null&&costComponents.some(key=>total[key]===null);
  return {allocatable,nonAllocatable,reserves,costs,partialCosts,partialNonAllocatable:nonAllocatableBase===null||reserves===null,
   periods:overlap||editing?[]:periods,year,hasOperatingCosts:hasOperatingCosts&&!overlap&&!editing,missingHeatingExpense,issues:[...new Set(issues)]};
 }
 function billingYearStatuses({objects=[],units=[],leases=[],archive=[],draft=null,objectId='',years=[]}={}){
  const entities=new Map(objects.filter(object=>!objectId||byId(object.id,objectId)).map(object=>[String(object.id),object]));
  const scoped=units.filter(unit=>entities.has(String(unit.objectId)));
  const leasesByUnit=new Map();
  for(const lease of leases){
   const key=String(lease.unitId);
   if(!leasesByUnit.has(key))leasesByUnit.set(key,[]);
   leasesByUnit.get(key).push(lease);
  }
  const byUnit=new Map();
  for(const record of archive){
   const key=String(record.unitId);
   if(!byUnit.has(key))byUnit.set(key,[]);
   byUnit.get(key).push(record);
  }
  const fields=draft?.fields;
  const draftTargets=fields&&canonical(fields.objectName)&&canonical(fields.reviewUnit)?units.filter(unit=>
   canonical(unit.name)===canonical(fields.reviewUnit)&&objects.some(object=>
    byId(object.id,unit.objectId)&&canonical(object.fields?.propertyName)===canonical(fields.objectName))):[];
  const draftUnit=draftTargets.length===1?draftTargets[0]:null;
  const intersects=(record,from,to,year)=>{
   const start=day(record.periodStart),end=day(record.periodEnd);
   return finite(start)&&finite(end)&&start<=end?start<=to&&end>=from:
    String(record.year||record.periodEnd?.slice(0,4)||record.periodStart?.slice(0,4))===String(year);
  };
  return Object.fromEntries(years.map(year=>{
   const from=day(year+'-01-01'),to=day(year+'-12-31');
   let started=0,complete=0;
   for(const unit of scoped){
    const records=(byUnit.get(String(unit.id))||[]).filter(record=>
     (record.objectId==null||byId(record.objectId,unit.objectId))&&intersects(unitCostPeriod(record),from,to,year));
    const hasDraft=unit===draftUnit&&intersects({periodStart:fields.wizardFrom,periodEnd:fields.wizardTo,year:fields.wizardYear},from,to,year);
    if(!records.length&&!hasDraft)continue;
    started++;
    const entity=entities.get(String(unit.objectId));
    const cost=costsFor(unit,entity,records,hasDraft?draft:null,from,to,false,false);
    const rent=rentFor(leasesByUnit.get(String(unit.id))||[],from,to,entity.wg===true||unit.wg===true);
    const completeRent=areaOf(entity.fields?.propertyArea)!==null&&areaOf(unit.area)!==null&&
     finite(rent.coldRent)&&finite(rent.operatingAdvance)&&(finite(rent.heatingAdvance)||rent.missingHeatingAdvanceOnly);
    if(completeRent&&cost.costs!==null&&!cost.partialCosts&&!cost.missingHeatingExpense&&cost.periods.length===1&&
     cost.periods[0].from===from&&cost.periods[0].to===to)complete++;
   }
   return [year,!started?'Abrechnung offen':complete===scoped.length?'Abrechnung erledigt':'Abrechnung unvollständig'];
  }));
 }
 function financingProfile(entity){
  if(Object.hasOwn(entity,'financingProfile'))return entity.financingProfile;
  return Object.entries(entity.financing||{}).filter(([year,entry])=>/^[1-9]\d{3}$/.test(year)&&['financed','unfinanced'].includes(entry?.status)).sort((a,b)=>Number(b[0])-Number(a[0]))[0]?.[1];
 }
 function periodMonths(periods){
  let months=0;
  for(const {from,to} of periods)for(let current=from;current<=to;){
   const date=new Date(current*DAY);
   const start=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1)/DAY;
   const end=Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,1)/DAY;
   const days=Math.min(to+1,end)-current;
   months+=days/(end-start);current+=days;
  }
  return months;
 }
 const scaleFinance=(value,months)=>value===null?null:round(value*(months??12)/12);
 const comparable=rows=>rows.length>0&&rows[0].periods.length>0&&rows.every(row=>JSON.stringify(row.periods)===JSON.stringify(rows[0].periods));
 const dateText=value=>new Date(value*DAY).toISOString().slice(0,10);
 function uniquePeriods(rows){return [...new Map(rows.flatMap(row=>row.periods).map(period=>[JSON.stringify(period),period])).values()].sort((a,b)=>a.from.localeCompare(b.from)||a.to.localeCompare(b.to));}
 // Report-only: a constant principal payment is not a bank amortization plan.
 function estimateLoan(record,year){
  if(record?.status!=='financed'||!Number.isInteger(year)||year>9999||
   !Number.isInteger(record.startYear)||record.startYear<1000||year<record.startYear)return null;
  const {startYear,startMonth=1,termMonths,principalCents,monthlyRateCents,monthlyInterestCents}=record;
  const month=startMonth??1;
  if(!Number.isInteger(month)||month<1||month>12||
   (termMonths!=null&&(!Number.isInteger(termMonths)||termMonths<1||termMonths>1200))||
   ![principalCents,monthlyRateCents,monthlyInterestCents].every(nonnegative)||monthlyInterestCents>monthlyRateCents)return null;
  const elapsed=(year-startYear)*12+13-month;
  const months=Math.min(elapsed,termMonths??elapsed);
  const repayment=monthlyRateCents-monthlyInterestCents;
  const balance=repayment>0&&months>=Math.ceil(principalCents/repayment)?0:principalCents-months*repayment;
  const termLimited=months<elapsed&&balance>0;
  const asOf=termLimited?new Date(Date.UTC(startYear,month-1+months,0)).toISOString().slice(0,10):year+'-12-31';
  return {cents:balance,asOf,termLimited};
 }
 function financeFor(record){
  const depreciation=nonnegative(record?.annualDepreciationCents)?record.annualDepreciationCents:null;
  // No profile (including an explicitly removed one) assumes no loan costs.
  // An existing financed profile still needs a valid rate for the surplus.
  if(record==null||record.status==='unfinanced')return {rate:0,interest:0,principal:0,depreciation};
  const financed=record?.status==='financed';
  const rate=financed?annual(record.monthlyRateCents):null;
  const raw=financed?annual(record.monthlyInterestCents):null;
  const interest=rate!==null&&raw!==null&&raw<=rate?raw:null;
  return {rate,interest,principal:rate!==null&&interest!==null?rate-interest:null,depreciation};
 }
 // Loan histories: monthly contractual rates are prorated by actual calendar
 // months. Bank annual values override only the components that were entered.
 // An undated balance correction is never a cash outflow.
 function loanTerms(loan,date){
  return (loan.terms||[]).filter(term=>!term.validFrom||term.validFrom<=date).sort((a,b)=>a.validFrom.localeCompare(b.validFrom)).at(-1);
 }
 function loanActive(loan,date){return (!loan.start||loan.start<=date)&&(!loan.end||loan.end>=date);}
 function baseLoanPeriod(loan,periods){
  let rate=0,interest=0,principal=0,unknownRate=false,unknownInterest=false,unknownPrincipal=false,partialSpecial=false;
  if(!periods.length)return {rate:null,interest:null,principal:null,partialSpecial:false};
  const years=new Map(),termDays=(loan.terms||[]).map(term=>day(term.validFrom)).filter(Number.isFinite).sort((a,b)=>a-b);
  for(const period of periods){
   const start=Math.max(period.from,loan.start?day(loan.start):-Infinity);
   const end=Math.min(period.to,loan.end?day(loan.end):Infinity);
   for(let cursor=start;cursor<=end;){
    const date=new Date(cursor*DAY),year=date.getUTCFullYear(),month=date.getUTCMonth();
    const monthStart=Date.UTC(year,month,1)/DAY,monthEnd=Date.UTC(year,month+1,1)/DAY;
    const change=termDays.find(value=>value>cursor)??Infinity;
    const next=Math.min(end+1,monthEnd,change);
    const span=next-cursor,part=span/(monthEnd-monthStart),term=loanTerms(loan,dateText(cursor));
    const bucket=years.get(year)||{rate:0,interest:0,principal:0,days:0,unknownRate:false,unknownInterest:false,unknownPrincipal:false};
    bucket.days+=span;
    if(!nonnegative(term?.monthlyRateCents))bucket.unknownRate=true;else bucket.rate+=term.monthlyRateCents*part;
    if(!nonnegative(term?.monthlyInterestCents))bucket.unknownInterest=true;else bucket.interest+=term.monthlyInterestCents*part;
    if(!nonnegative(term?.monthlyRateCents)||!nonnegative(term?.monthlyInterestCents)||term.monthlyInterestCents>term.monthlyRateCents)bucket.unknownPrincipal=true;
    else bucket.principal+=(term.monthlyRateCents-term.monthlyInterestCents)*part;
    years.set(year,bucket);cursor=next;
   }
  }
  for(const [year,b] of years){
   const actual=(loan.annualValues||[]).find(entry=>entry.year===year);
   const activeDays=Math.min(day(year+'-12-31'),loan.end?day(loan.end):Infinity)-Math.max(day(year+'-01-01'),loan.start?day(loan.start):-Infinity)+1;
   const fraction=Math.min(1,b.days/activeDays);
   const actualInterest=nonnegative(actual?.interestCents),actualPrincipal=nonnegative(actual?.principalCents);
   const i=actualInterest?round(actual.interestCents*fraction):b.unknownInterest?null:round(b.interest);
   const p=actualPrincipal?round(actual.principalCents*fraction):b.unknownPrincipal?null:!actualInterest&&!b.unknownRate&&i!==null?round(b.rate)-i:round(b.principal);
   const special=loan.kind&&loan.start&&loan.end?0:nonnegative(actual?.specialRepaymentCents)?actual.specialRepaymentCents:0;
   // No payment date is known for an annual special repayment. Never invent
   // one for a partial-year report.
   const extra=fraction===1?special:0;
   if(special&&fraction<1){partialSpecial=true;unknownRate=true;unknownPrincipal=true;}
   if(i===null)unknownInterest=true;else interest+=i;
   if(p===null)unknownPrincipal=true;else principal+=p+extra;
   if(!actualInterest&&!actualPrincipal&&!b.unknownRate)rate+=round(b.rate)+extra;
   else if(i!==null&&p!==null)rate+=i+p+extra;else unknownRate=true;
  }
  return {rate:unknownRate?null:rate,interest:unknownInterest?null:interest,principal:unknownPrincipal?null:principal,partialSpecial};
 }
 // A later actual opening balance reconciles the preceding term. Positive
 // residual principal is spread over calendar months (partial months by days).
 // Confirmed annual principal AND special payments remain untouched; annual
 // special payments in a split year are prorated for reconciliation only.
 function inferredPrincipalSchedule(loan,asOf=localDate()){
  const items=[],unresolved=[];
  let from=day(loan.start),opening=loan.principalCents;
  const terms=(loan.terms||[]).slice().sort((a,b)=>a.validFrom.localeCompare(b.validFrom));
  for(const anchor of terms.slice(1).filter(t=>t.validFrom&&t.validFrom<=asOf&&nonnegative(t.openingBalanceCents))){
   const next=day(anchor.validFrom),to=next-1;
   if(Number.isFinite(from)&&nonnegative(opening)&&to>=from){
    const annual=loan.annualValues||[];
    const regular=baseLoanPeriod({...loan,annualValues:annual.map(row=>({...row,specialRepaymentCents:0}))},[{from,to}]).principal;
    let knownSpecial=0;const eligible=[];
    for(let cursor=from;cursor<=to;){
     const y=new Date(cursor*DAY).getUTCFullYear(),yearEnd=day(y+'-12-31'),end=Math.min(to,yearEnd);
     const startOfYear=Math.max(day(y+'-01-01'),loan.start?day(loan.start):-Infinity);
     const endOfYear=Math.min(yearEnd,loan.end?day(loan.end):Infinity);
     const wholeDays=endOfYear-startOfYear+1;
     const actual=annual.find(row=>row.year===y);
     if(wholeDays>0&&nonnegative(actual?.specialRepaymentCents)){
      const amount=actual.specialRepaymentCents;
      knownSpecial+=round(amount*(end-startOfYear+1)/wholeDays)-round(amount*(cursor-startOfYear)/wholeDays);
     }
     if(!(nonnegative(actual?.principalCents)&&nonnegative(actual?.specialRepaymentCents)))eligible.push({from:cursor,to:end,weight:periodMonths([{from:cursor,to:end}])});
     cursor=end+1;
    }
    const difference=regular===null?null:opening-anchor.openingBalanceCents-regular-knownSpecial;
    if(difference!==null&&difference>0&&eligible.length){
     const allocations=allocate(difference,eligible.map(row=>row.weight));
     eligible.forEach((row,i)=>{if(allocations[i])items.push({...row,cents:allocations[i]});});
    }else if(difference===null||difference<0||difference>0&&!eligible.length)unresolved.push({from,to});
   }else if(Number.isFinite(from)&&to>=from)unresolved.push({from,to});
   from=next;opening=anchor.openingBalanceCents;
  }
  return {items,unresolved};
 }
 function inferredForPeriods(loan,periods){
  const {items,unresolved}=inferredPrincipalSchedule(loan);
  let amount=0;
  for(const item of items)for(const p of periods){
   const from=Math.max(item.from,p.from),to=Math.min(item.to,p.to);if(to<from)continue;
   const until=end=>end<item.from?0:periodMonths([{from:item.from,to:end}]);
   amount+=round(item.cents*until(to)/item.weight)-round(item.cents*until(from-1)/item.weight);
  }
  return {amount,unresolved:unresolved.some(item=>periods.some(p=>p.from<=item.to&&p.to>=item.from))};
 }
 function loanPeriod(loan,periods,inferenceLoan=loan){
  const base=baseLoanPeriod(loan,periods);
  // One independent loan, one entered total. Allocate it according to actual
  // calendar months in this contract, incl. day-weighted boundary months.
  // Cumulative cent rounding means a full sequence always totals exactly.
  let estimated;
  if(inferenceLoan.kind){
   const from=day(inferenceLoan.start),to=day(inferenceLoan.end),total=inferenceLoan.specialRepaymentCents;
   let amount=0;
   if(nonnegative(total)&&Number.isFinite(from)&&Number.isFinite(to)&&to>=from){
    const weight=periodMonths([{from,to}]);
    const cumulative=end=>end<from?0:round(total*periodMonths([{from,to:Math.min(end,to)}])/weight);
    for(const period of periods){const a=Math.max(from,period.from),b=Math.min(to,period.to);if(b>=a)amount+=cumulative(b)-cumulative(a-1);}
   }
   estimated={amount,unresolved:false};
  }else estimated=inferredForPeriods(inferenceLoan,periods);
  return {...base,rate:base.rate===null?null:base.rate+estimated.amount,principal:base.principal===null?null:base.principal+estimated.amount,
   ...(estimated.amount?{estimatedAdditionalPrincipal:estimated.amount}:{}),...(estimated.unresolved?{balanceDifferenceUnresolved:true}:{})};
 }
 // Read-only estimated end balance: use the same period principal and special
 // repayment allocation as the statistics, including historical bank values.
 function loanEndBalanceCheck(loan){
  const from=day(loan?.start),to=day(loan?.end),term=loan?.terms?.[0];
  if(!loan?.kind||!Number.isFinite(from)||!Number.isFinite(to)||to<from||!nonnegative(loan.principalCents)||
   !nonnegative(term?.monthlyRateCents)||!nonnegative(term?.monthlyInterestCents)||term.monthlyInterestCents>term.monthlyRateCents||
   (loan.specialRepaymentCents!=null&&!nonnegative(loan.specialRepaymentCents)))return null;
  const result=loanPeriod(loan,[{from,to}]);
  if(!nonnegative(result.principal))return null;
  const difference=loan.principalCents-result.principal;
  return {balance:Math.max(0,difference),overpayment:Math.max(0,-difference),principal:result.principal};
 }
 function loanEndBalance(loan){
  if(loan?.specialRepaymentCents>loan?.principalCents)return null;
  return loanEndBalanceCheck(loan)?.balance??null;
 }
 function financeForPeriods(profile,periods){
  const months=periodMonths(periods)||12;
  if(!Array.isArray(profile?.loans))return Object.fromEntries(financeKeys.map(key=>[key,scaleFinance(financeFor(profile)[key],months)]));
  const results=profile.loans.map(loan=>loanPeriod(loan,periods));
  const inferred=results.reduce((total,row)=>total+(row.estimatedAdditionalPrincipal||0),0);
  return {...Object.fromEntries(['rate','interest','principal'].map(key=>[key,results.length?sum(results.map(result=>result[key])):0])),
   depreciation:nonnegative(profile.annualDepreciationCents)?scaleFinance(profile.annualDepreciationCents,months):null,partialSpecial:results.some(r=>r.partialSpecial),
   ...(inferred?{estimatedAdditionalPrincipal:inferred}:{}),...(results.some(r=>r.balanceDifferenceUnresolved)?{balanceDifferenceUnresolved:true}:{})};
 }
 function estimatesFor(profile,year){
  if(!Array.isArray(profile?.loans)){const estimate=estimateLoan(profile,year);return estimate?[estimate]:[];}
  if(!Number.isInteger(year)||year<1000||year>9999)return [];
  const target=year+'-12-31';
  return profile.loans.flatMap(loan=>{
   if(loan.start&&loan.start>target||loan.end&&loan.end<target)return [];
   // A bank balance at the start of a renewed term is a dated opening
   // balance, not a transaction itself. The preceding interval can be reconciled separately.
   const ordered=(loan.terms||[]).slice().sort((a,b)=>a.validFrom.localeCompare(b.validFrom));
   const anchor=ordered.slice(1).filter(t=>t.validFrom&&t.validFrom>=loan.start&&t.validFrom<=target&&nonnegative(t.openingBalanceCents)).at(-1);
   const from=day(anchor?.validFrom||loan.start),basis=anchor?.openingBalanceCents??loan.principalCents;
   if(!nonnegative(basis)||!Number.isFinite(from)||!loan.start&&!anchor)return [];
   let to=day(target),termLimited=false;
   if(!loan.kind&&loan.start&&Number.isInteger(loan.termMonths)&&loan.termMonths>0){
    const start=new Date(day(loan.start)*DAY),limit=Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+loan.termMonths,0)/DAY;
    // A follow-on balance in the month the former term expires (or later)
    // supersedes that old projection limit. An actual end date still governs.
    const expiryMonth=new Date(limit*DAY).toISOString().slice(0,7);
    if(limit<to&&(!anchor||anchor.validFrom.slice(0,7)<expiryMonth)){to=limit;termLimited=true;}
   }
   if(to<from)return [];
   // Whole-year bank figures cannot tell us how much was paid after a
   // mid-year balance snapshot. Use the contractual rate for that remainder;
   // full years thereafter use the actual annual figures normally.
   const midYear=anchor&&!anchor.validFrom.endsWith('-01-01');
   const anchorYear=anchor?Number(anchor.validFrom.slice(0,4)):null;
   const estimationLoan=midYear?{...loan,annualValues:(loan.annualValues||[]).filter(row=>row.year!==anchorYear)}:loan;
   const result=loanPeriod(estimationLoan,[{from,to}],loan);
   if(result.principal===null)return [];
   // A cumulative undated correction may already be included in the opening
   // balance. Ignore it with a new reference; use only later annual values.
   const hasReference=ordered.slice(1).some(t=>t.validFrom&&t.validFrom<=localDate()&&nonnegative(t.openingBalanceCents));
   const extra=(!loan.kind||!loan.start||!loan.end)&&!hasReference&&!anchor&&nonnegative(loan.undatedSpecialRepaymentCents)&&loan.undatedSpecialRepaymentYear<=Number(dateText(to).slice(0,4))?loan.undatedSpecialRepaymentCents:0;
   return [{cents:Math.max(0,basis-result.principal-extra),asOf:dateText(to),termLimited,label:loan.name||'Kredit',...(anchor?{basisDate:anchor.validFrom}: {})}];
  });
 }
 function loanOverview(profile,asOf=localDate()){
  const loans=profile?.loans||[],year=Number(asOf.slice(0,4)),active=loans.filter(loan=>loanActive(loan,asOf));
  const current=active.map(loan=>loanTerms(loan,asOf)?.monthlyRateCents);
  const annual=financeForPeriods(profile,[{from:day(year+'-01-01'),to:day(year+'-12-31')}]);
  return {monthly:current.length?sum(current):0,annual:annual.rate,active:active.map(loan=>loan.id)};
 }
 function allocate(amount,areas){
  if(amount===null||!areas)return null;
  // Largest remainders preserve the total to the cent. Unit order is stable.
  const scale=areas.reduce((a,b)=>a+b,0);
  const exact=areas.map(area=>amount*area/scale);
  const values=exact.map(Math.floor);
  const remaining=amount-values.reduce((a,b)=>a+b,0);
  exact.map((value,i)=>({i,rest:value-values[i]})).sort((a,b)=>b.rest-a.rest||a.i-b.i)
   .slice(0,remaining).forEach(({i})=>values[i]++);
  return values;
 }
 function objectAreas(entity,units){
  const values=units.map(unit=>areaOf(unit.area));
  if(!values.length||values.some(value=>value===null))return null;
  const declared=areaOf(entity.fields?.propertyArea),count=Number(entity.fields?.propertyUnits);
  if(Number.isSafeInteger(count)&&count>0&&count!==values.length)return null;
  if(declared!==null&&Math.abs(sum(values)-declared)>0.01)return null;
  return declared!==null||Number.isSafeInteger(count)&&count>0?values:null;
 }
 function results(row){
  const components=rentKeys.filter(key=>key!=='operatingFlatRate'||row[key]!==null&&row[key]!==undefined&&row[key]!==0).map(key=>row[key]);
  const knownIncome=components.filter(finite);
  const income=sum(knownIncome);
  const partialIncome=income!==null&&knownIncome.length!==components.length&&!row.missingHeatingAdvanceOnly;
  const expenses=row.costs;
  const operatingExpenses=expenses;
  const beforeFinancing=income===null||partialIncome||expenses===null||row.partialCosts?null:income-expenses;
  const afterFinancing=beforeFinancing===null||row.rate===null?null:beforeFinancing-row.rate;
  const beforePrincipalAndDepreciation=beforeFinancing===null||row.interest===null?null:beforeFinancing-row.interest;
  const rentPerSqm=row.coldRent===null||!row.area?null:round(row.coldRent/(row.months??12)/row.area);
  // This workspace does not capture verified cold-rent receipts and the tax
  // character of every expense; nominal rent and WEG categories are not proof.
  return {...row,income,partialIncome,expenses,operatingExpenses,rentPerSqm,beforeFinancing,afterFinancing,beforePrincipalAndDepreciation,taxable:null};
 }

 const outcomeKeys=['beforeFinancing','afterFinancing','beforePrincipalAndDepreciation','taxable'];
 // Weight the vacancy rate by available unit-days, not by an average of percentages.
 function combineOccupancy(bases){
  if(!bases.length||bases.some(basis=>!basis))return null;
  return {days:sum(bases.map(basis=>basis.days)),vacantDays:sum(bases.map(basis=>basis.vacantDays))};
 }
 const vacancyPercent=basis=>basis&&basis.days>0?100*basis.vacantDays/basis.days:null;
 function annotate(row){
  const keys=[...sumKeys,'area','rentPerSqm'];
  // Rent is calculated from its own dates and contract data, including the
  // full-calendar-year fallback when no cost statement is available.
  const incomplete=key=>(key==='nonAllocatable'&&row.partialNonAllocatable)||(key==='operatingExpenses'&&(row.allocatable===null||row.nonAllocatable===null||row.partialCosts))||(key==='expenses'&&row.partialCosts)||
   (key==='income'&&(row.partialIncome||row.partialRentYear))||
   ((row.partialYear||row.reportPeriodUnknown)&&['expenses','operatingExpenses','reserves'].includes(key));
  const rentPerSqmBasis=finite(row.rentPerSqm)?{rent:row.coldRent/(row.months??12),area:row.area}:null;
  return {...row,vacancyPercent:vacancyPercent(row.occupancyBasis),rentPerSqmBasis,coverage:Object.fromEntries(keys.map(key=>[key,{known:finite(row[key])&&!incomplete(key)?1:0,total:1}])),
   monthly:Object.fromEntries(sumKeys.map(key=>[key,finite(row[key])?round(row[key]/(row.months??12)):null]))};
 }
 function combineRentPerSqmBasis(rows){
  const eligible=rows.flatMap(row=>row.rentPerSqmBasis?[row.rentPerSqmBasis]:[]);
  return eligible.length?{rent:sum(eligible.map(basis=>basis.rent)),area:sum(eligible.map(basis=>basis.area))}:null;
 }
 function rollup(rows,overrides={}){
  const periods=uniquePeriods(rows),years=[...new Set(rows.flatMap(row=>row.years))].sort();
  const same=comparable(rows);
  const unbilledUnits=rows.reduce((count,row)=>count+(row.unbilledUnits||0),0);
  const partialCurrentUnits=rows.reduce((count,row)=>count+(row.partialCurrentUnits||0),0);
  const months=same?rows[0].months:null;
  const coverage={},monthly={},values={};
  for(const key of [...sumKeys,'area']){
   const known=rows.filter(row=>finite(row[key]));
   coverage[key]={known:rows.reduce((n,row)=>n+(row.coverage[key]?.known||0),0),total:rows.reduce((n,row)=>n+(row.coverage[key]?.total||0),0)};
   const forbidden=outcomeKeys.includes(key)&&coverage[key].known!==coverage[key].total;
   values[key]=!known.length||forbidden?null:sum(known.map(row=>row[key]));
   if(key==='area')continue;
   const monthlyValues=rows.map(row=>row.monthly[key]).filter(finite);
   monthly[key]=forbidden||!monthlyValues.length?null:sum(monthlyValues);
  }
  // Portfolio totals are the difference of the displayed known amounts, not
  // the sum of only fully populated unit outcomes. Coverage remains partial
  // if any unit is incomplete; a wholly unknown cost is never assumed zero.
  // An entered loan with an unknown rate still blocks a financed balance.
  for(const [key,income,cost] of [['beforeFinancing','income','expenses'],['afterFinancing','beforeFinancing','rate'],['beforePrincipalAndDepreciation','beforeFinancing','interest']]){
   // Do not turn missing statements into complete outcomes. The overview
   // tile can show a separately labeled balance from the amounts it has.
   // The underlying outcomes must themselves be complete. Otherwise a
   // partial sum of known income/costs would resurrect an unknown unit result
   // at object or portfolio level. The separate availableBalance reports it.
   const completeFinance=!unbilledUnits&&!partialCurrentUnits&&coverage[key].known===coverage[key].total&&(cost==='expenses'||coverage[cost].known===coverage[cost].total);
   for(const amounts of [values,monthly])
    amounts[key]=completeFinance&&finite(amounts[income])&&finite(amounts[cost])?amounts[income]-amounts[cost]:null;
  }
  const rentPerSqmBasis=combineRentPerSqmBasis(rows);
  const rentPerSqm=rentPerSqmBasis?round(rentPerSqmBasis.rent/rentPerSqmBasis.area):null;
  coverage.rentPerSqm={known:rows.reduce((n,row)=>n+(row.coverage.rentPerSqm?.known||0),0),total:coverage.area.total};
  const occupancyBasis=combineOccupancy(rows.map(row=>row.occupancyBasis));
  const issues=[...new Set(rows.flatMap(row=>row.issues))];
  const coveredRows=rows.filter(row=>row.periods.length);
  const mixedPeriods=rows.some(row=>row.mixedPeriods)||coveredRows.length>1&&!comparable(coveredRows);
  if(mixedPeriods&&!rows.some(row=>row.mixedPeriods))issues.push('Die Summen umfassen unterschiedliche Abrechnungszeiträume.');
  return {...values,...overrides,unbilledUnits,partialCurrentUnits,periods,years,months,mixedPeriods,coverage,monthly,rentPerSqm,rentPerSqmBasis,occupancyBasis,vacancyPercent:vacancyPercent(occupancyBasis),issues,
   partialCosts:rows.some(row=>row.partialCosts),partialIncome:rows.some(row=>row.partialIncome),missingHeating:rows.some(row=>row.missingHeating)};
 }
 // Detail-only figures, independent of the object dropdown and excluded from totals.
 function detailResultsWithoutStatement(children){
  const values={};
  for(const key of outcomeKeys){
   const fallback=children.map(row=>row.resultsWithoutStatement?.[key]);
   if(!fallback.some(Boolean))continue;
   if(children.length===1){values[key]=fallback[0];continue;}
   const annual=children.map((row,i)=>fallback[i]?.cents??row[key]);
   const monthly=children.map((row,i)=>fallback[i]?.monthlyCents??row.monthly[key]);
   if(!annual.every(cents)||!monthly.every(cents))continue;
   values[key]={cents:sum(annual),monthlyCents:sum(monthly),combined:true};
  }
  return Object.keys(values).length?values:undefined;
 }
 function availableBalance(totals){
  const balance=({income,expenses,rate})=>finite(income)
   ?[expenses,rate].filter(finite).reduce((net,deduction)=>net-deduction,income):null;
  return totals.afterFinancing===null
   ?{availableBalance:balance(totals),monthly:{availableBalance:balance(totals.monthly)}}:null;
 }
 function buildRange(input,{from,to}){
  const asOf=input.asOf??localDate(),current=Number(asOf.slice(0,4));
  const valid=Number.isInteger(from)&&Number.isInteger(to)&&from>=1000&&to<=current&&from<=to;
  const months=valid?12*(to-from+1):0;
  const reports=[];
  if(valid)for(let year=from;year<=to;year++){
   reports.push(buildYear({...input,year,asOf,historical:year<current}));
  }
  const average=value=>finite(value)&&months>0?round(value/months):null;
  const group=key=>{
   const rows=new Map();
   for(const report of reports)for(const row of report[key]){
    if(key==='objects'&&!report.units.some(unit=>byId(unit.objectId,row.id)))continue;
    if(!rows.has(row.id))rows.set(row.id,[]);
    rows.get(row.id).push(row);
   }
   return [...rows.values()].map(parts=>{
    const last=parts.at(-1),basis=parts.find(row=>row.rentPerSqmBasis)?.rentPerSqmBasis;
    const occupancy=parts.every(row=>row.occupancy===last.occupancy)?last.occupancy:'Gemischter Vermietungsstatus';
    const row=rollup(parts,{id:last.id,objectId:last.objectId,name:last.name,occupancy,loanEstimates:last.loanEstimates});
    row.area=parts.filter(part=>finite(part.area)).reduce((max,part)=>max===null?part.area:Math.max(max,part.area),null);
    row.months=months;
    row.monthly=Object.fromEntries(sumKeys.map(name=>[name,average(row[name])]));
    row.rentPerSqmBasis=null;row.rentPerSqm=null;
    if(basis&&finite(row.monthly.coldRent)){
     row.rentPerSqmBasis={rent:row.monthly.coldRent,area:basis.area};
     row.rentPerSqm=round(row.monthly.coldRent/basis.area);
    }
    const fallback=detailResultsWithoutStatement(parts);
    if(fallback)row.resultsWithoutStatement=Object.fromEntries(Object.entries(fallback)
     .map(([name,value])=>[name,{...value,monthlyCents:average(value.cents)}]));
    row.wealthPeriods=uniquePeriods(parts.map(part=>({periods:part.wealthPeriods??part.periods})));
    return row;
   });
  };
  const objectRows=group('objects'),unitRows=group('units');
  for(const object of objectRows){
   const children=unitRows.filter(unit=>byId(unit.objectId,object.id));
   const rented=children.filter(unit=>unit.occupancyBasis?.vacantDays<unit.occupancyBasis?.days);
   object.area=children.every(unit=>unit.occupancyBasis)&&rented.every(unit=>finite(unit.area))
    ?sum(rented.map(unit=>unit.area))??0:null;
   object.coverage.area={known:finite(object.area)?1:0,total:1};
   // Use exactly the same eligible unit bases for the object detail and
   // portfolio headline, even when some unit areas/contract values are missing.
   object.rentPerSqmBasis=combineRentPerSqmBasis(children);
   object.rentPerSqm=object.rentPerSqmBasis?round(object.rentPerSqmBasis.rent/object.rentPerSqmBasis.area):null;
   object.coverage.rentPerSqm={known:children.reduce((n,row)=>n+(row.coverage.rentPerSqm?.known||0),0),total:children.reduce((n,row)=>n+(row.coverage.rentPerSqm?.total||0),0)};
  }
  const totals=rollup(objectRows);
  totals.months=months;
  return {objects:objectRows,units:unitRows,totals,availableBalance:availableBalance(totals),rangeReports:reports,
   range:{from,to,months},currentRent:null};
 }
 function build(input={}){return input.range?buildRange(input,input.range):buildYear(input);}
 function buildYear(input){
  const {objects=[],units=[],leases=[],archive=[],draft=null,year='latest',objectId='',asOf=localDate(),historical=false}=input;
  const current=year==='current',latest=year==='latest',portfolioLatest=latest&&!objectId;
  const useLatest=latest, requireOperatingCosts=portfolioLatest||current;
  const currentYear=Number.isFinite(day(asOf))?Number(asOf.slice(0,4)):new Date().getFullYear();
  const calendarYear=current?currentYear:year;
  const from=day(String(calendarYear)+'-01-01'),to=day(String(calendarYear)+'-12-31');
  const unitRows=[],objectRows=[];
  if(useLatest||Number.isFinite(from)&&Number.isFinite(to))for(const entity of objects){
   if(objectId&&!byId(entity.id,objectId))continue;
   const children=units.filter(unit=>byId(unit.objectId,entity.id)).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
   const unitCosts=children.map(unit=>costsFor(unit,entity,archive,historical?null:draft,from,to,useLatest,requireOperatingCosts,currentYear));
   const profile=record=>Array.isArray(record.financingProfile?.loans)?record.financingProfile:historical
    ?record.financing?.[year]??(record.financingProfile||Object.keys(record.financing??{}).length?{status:'unknown'}:null)
    :financingProfile(record);
   if(portfolioLatest&&!unitCosts.some(cost=>cost.hasOperatingCosts))continue;
   const ownRecord=profile(entity),own=financeFor(ownRecord);
   const modernOwn=Array.isArray(ownRecord?.loans);
   const areaValues=objectAreas(entity,children);
   const split=Object.fromEntries(financeKeys.map(key=>[key,allocate(own[key],areaValues)]));
   if(split.interest&&split.principal)split.rate=split.interest.map((v,i)=>v+split.principal[i]);
   const standalone=[];
   const ownEstimates=new Map();
   const childRows=children.flatMap((unit,i)=>{
    const cost=unitCosts[i];
    // Do not mix fallback rent or financing from units without a billing period
    // into the portfolio. Building financing is still allocated over all units.
    if(portfolioLatest&&!cost.hasOperatingCosts)return [];
    const unbilled=current&&(!cost.periods.length||cost.costs===null);
    const partialCurrent=current&&!unbilled&&(cost.partialCosts||cost.missingHeatingExpense||cost.periods.length!==1||cost.periods[0].from!==from||cost.periods[0].to!==to);
    // Current stand is the complete calendar-year scope, even when the cost
    // statement covers less than one year. Never annualize invoiced costs.
    const periods=current?[{from,to}]:cost.periods.length?cost.periods:latest?[]:[{from,to}];
    const months=periodMonths(periods)||null;
    const leaseRows=leases.filter(lease=>byId(lease.unitId,unit.id));
    const rentPeriods=periods.length?periods:[{from:day(currentYear+'-01-01'),to:day(currentYear+'-12-31')}];
    const rents=rentPeriods.map(period=>rentFor(leaseRows,period.from,period.to,entity.wg===true||unit.wg===true));
    const occupancies=new Set(rents.map(rent=>rent.occupancy));
    const occupancy=occupancies.size===1?[...occupancies][0]:occupancies.has('Mietverhältnisse prüfen')?'Mietverhältnisse prüfen':occupancies.size?'Zeitweise vermietet':'Offen';
    const localRecord=profile(unit),local=financeFor(localRecord),modernLocal=Array.isArray(localRecord?.loans);
    const reportYear=current?currentYear:useLatest?cost.year??currentYear:Number(year);
    const estimate=estimatesFor(localRecord,reportYear),buildingEstimates=estimatesFor(ownRecord,reportYear);
    const loanEstimates=[...estimate];
    if(buildingEstimates.length){
     if(!portfolioLatest||unitCosts.every(entry=>entry.hasOperatingCosts))ownEstimates.set(reportYear,buildingEstimates);
     for(const buildingEstimate of buildingEstimates){
      const shares=allocate(buildingEstimate.cents,areaValues);
      if(shares)loanEstimates.push({...buildingEstimate,cents:shares[i],label:'Anteil Objektfinanzierung'+(modernOwn?' · '+buildingEstimate.label:'')});
     }
    }
    const localPeriod=financeForPeriods(localRecord,rentPeriods),ownPeriod=financeForPeriods(ownRecord,rentPeriods);
    const periodShares=Object.fromEntries(financeKeys.map(key=>[key,allocate(ownPeriod[key],areaValues)]));
    if(periodShares.interest&&periodShares.principal)periodShares.rate=periodShares.interest.map((v,i)=>v+periodShares.principal[i]);
    standalone.push({record:localRecord,values:local,periodValues:localPeriod,ownPeriod,modern:modernLocal,estimate,name:unit.name||unit.id});
    const missingHeatingAdvanceOnly=requireOperatingCosts&&!unbilled&&cost.hasOperatingCosts&&rents.some(rent=>rent.missingHeatingAdvanceOnly)&&
     rents.every(rent=>rent.heatingAdvance!==null||rent.missingHeatingAdvanceOnly);
    const issues=[...rents.flatMap(rent=>rent.issues),...cost.issues];
    if(cost.missingHeatingExpense)issues.push('Fehlende Heizkostenbeträge wurden nicht eingerechnet.');
    if(latest&&!periods.length)issues.push('Ohne Abrechnungszeitraum werden Soll-Miete und Finanzierung auf das laufende Jahr bezogen.');
    if(unbilled)issues.push('Ohne auswertbare Abrechnung: Soll-Miete und Finanzierung beziehen sich auf '+currentYear+'. Die Kosten bleiben offen.');
    if(partialCurrent)issues.push('Nur erfasste Kosten des laufenden Kalenderjahres sind enthalten; übrige Kosten bleiben offen.');
    if(ownRecord&&localRecord)issues.push('Zusätzliche Finanzierung der Einheit und anteilige Objektfinanzierung werden getrennt berücksichtigt.');
    if(ownRecord&&!areaValues&&financeKeys.some(key=>(modernOwn?ownPeriod:own)[key]!==null&&(modernOwn?ownPeriod:own)[key]!==0))
     issues.push('Objektfinanzierung oder Objekt-AfA kann mangels vollständiger Bezugsfläche nicht aufgeteilt werden.');
    if(localPeriod.partialSpecial||ownPeriod.partialSpecial)issues.push('Sondertilgung ohne Zahlungsdatum kann einem Teiljahr nicht sicher zugeordnet werden.');
    const estimatedAdditionalPrincipal=(localPeriod.estimatedAdditionalPrincipal||0)+(ownPeriod.estimatedAdditionalPrincipal?allocate(ownPeriod.estimatedAdditionalPrincipal,areaValues)?.[i]||0:0);
    if(estimatedAdditionalPrincipal)issues.push('Sondertilgung ist rechnerisch zeitanteilig verteilt und keine bestätigte Einzelzahlung.');
    if(localPeriod.balanceDifferenceUnresolved||ownPeriod.balanceDifferenceUnresolved)issues.push('Die Restschulddifferenz kann nicht als zusätzliche Tilgung ermittelt werden; bitte Bankwerte und Konditionen prüfen.');
    const finance=Object.fromEntries(financeKeys.map(key=>{
     if(modernOwn||modernLocal){
      if(!ownRecord)return [key,localPeriod[key]];
      const share=ownPeriod[key]===0?0:periodShares[key]?.[i]??null;
      return [key,!localRecord?share:key==='depreciation'&&(localPeriod[key]===null||ownPeriod[key]===null)?localPeriod[key]??share:sum([share,localPeriod[key]])];
     }

     if(!ownRecord)return [key,scaleFinance(local[key],months)];
     const share=own[key]===0?0:split[key]?.[i]??null;
     const annualValue=!localRecord?share:key==='depreciation'&&(local[key]===null||own[key]===null)?local[key]??share:sum([share,local[key]]);
     return [key,scaleFinance(annualValue,months)];
    }));
    if(finance.rate!==null&&finance.interest!==null)finance.principal=finance.rate-finance.interest;
    if(finance.rate===null||finance.interest===null)issues.push('Aktuelle Finanzierungsangaben fehlen oder sind unvollständig.');
    if(finance.depreciation===null)issues.push('AfA fehlt oder kann nicht eindeutig zugeordnet werden.');
    const area=areaOf(unit.area);
    if(area===null)issues.push('Wohnfläche fehlt.');
    const row=results({id:unit.id,objectId:entity.id,name:unit.name||unit.id,area,occupancy,months,loanEstimates,
     missingHeatingAdvanceOnly,missingHeating:missingHeatingAdvanceOnly||cost.missingHeatingExpense,occupancyBasis:combineOccupancy(rents.map(rent=>rent.occupancyBasis)),
     unbilledUnits:unbilled?1:0,partialCurrentUnits:partialCurrent?1:0,years:current?[currentYear]:cost.year==null?[]:[cost.year],periods:periods.map(period=>({from:dateText(period.from),to:dateText(period.to)})),
     ...Object.fromEntries([...rentKeys,'shortTermSurplus'].map(key=>[key,sum(rents.map(rent=>rent[key]))])),
     ...(missingHeatingAdvanceOnly?{heatingAdvance:sum(rents.map(rent=>rent.heatingAdvance??rent.knownHeatingAdvance).filter(finite))}:{}),
     ...Object.fromEntries([...costKeys,'costs'].map(key=>[key,unbilled?null:cost[key]??null])),
     wealthPeriods:rentPeriods.map(period=>({from:dateText(period.from),to:dateText(period.to)})),
     ...finance,estimatedAdditionalPrincipal,partialCosts:cost.partialCosts||partialCurrent,partialNonAllocatable:cost.partialNonAllocatable||partialCurrent,
     partialRentYear:periodMonths(rentPeriods)<12-1e-8,reportPeriodUnknown:latest&&!periods.length,
     partialYear:!useLatest&&months!==null&&months<12-1e-8,issues:[...new Set(issues)]});
    // Unit-only figures from available data; never enter settlement totals.
    // Tenant advances are not a substitute for costs that have not been billed.
    if(!historical&&(unbilled||!cost.periods.length&&cost.costs===null)&&cents(row.coldRent)){
     const known={beforeFinancing:row.coldRent,
      beforePrincipalAndDepreciation:cents(row.interest)?row.coldRent-row.interest:null,
      afterFinancing:cents(row.rate)?row.coldRent-row.rate:null};
     row.resultsWithoutStatement=Object.fromEntries(Object.entries(known).filter(([,amount])=>cents(amount))
      .map(([key,amount])=>[key,{cents:amount,monthlyCents:round(amount/12),year:unbilled||latest?currentYear:Number(year)}]));
    }
    return annotate(row);
   });
   const statuses=new Set(childRows.map(row=>row.occupancy));
   const occupancy=statuses.size===1?[...statuses][0]:statuses.size?'Gemischter Vermietungsstatus':'Keine Einheiten';
   if(!latest&&!childRows.length){
    const estimate=estimatesFor(ownRecord,Number(calendarYear));if(estimate.length)ownEstimates.set(Number(calendarYear),estimate);
   }
   const loanEstimates=[...ownEstimates.values()].flat();
   for(const {estimate,name,modern} of standalone)for(const item of estimate)loanEstimates.push({...item,label:name+(modern?' · '+item.label:'')});
   const row=rollup(childRows,{id:entity.id,objectId:entity.id,name:entity.fields?.propertyName||entity.id,occupancy,loanEstimates});
   const details=detailResultsWithoutStatement(childRows);
   if(details)row.resultsWithoutStatement=details;
   // Show the area from the unit records, not the WEG's declared total.
   // Count each unit once if it was rented at any time in its evaluated period.
   const rented=childRows.filter(unit=>unit.occupancyBasis&&unit.occupancyBasis.vacantDays<unit.occupancyBasis.days);
   const areaKnown=childRows.length>0&&childRows.every(unit=>unit.occupancyBasis)&&rented.every(unit=>finite(unit.area));
   row.area=areaKnown?sum(rented.map(unit=>unit.area))??0:null;
   row.coverage.area={known:areaKnown?1:0,total:1};
   if(!childRows.length)row.issues.push('Keine Einheiten für dieses Objekt erfasst.');
   if(ownRecord&&childRows.length===children.length&&(comparable(childRows)||childRows.every(unit=>!unit.periods.length))){
    const inferred=(standalone[0]?.ownPeriod.estimatedAdditionalPrincipal||0)+standalone.reduce((n,item)=>n+(item.periodValues.estimatedAdditionalPrincipal||0),0);
    row.estimatedAdditionalPrincipal=inferred;row.monthly.estimatedAdditionalPrincipal=round(inferred/(row.months??12));
    row.coverage.estimatedAdditionalPrincipal={known:Math.max(1,childRows.length),total:Math.max(1,childRows.length)};
    if(inferred&&!row.issues.some(x=>x.startsWith('Zusätzliche Tilgung ist')))row.issues.push('Zusätzliche Tilgung ist aus der bekannten Restschuld rechnerisch auf frühere Zeiträume verteilt und keine bestätigte Einzelzahlung.');
    for(const key of financeKeys){
     if((modernOwn||standalone.some(item=>item.modern))&&standalone.length){
      const main=standalone[0].ownPeriod[key],extra=standalone.filter(item=>item.record&&!(key==='depreciation'&&item.periodValues[key]===null&&main!==null)).map(item=>item.periodValues[key]);
      const vals=[main,...extra],known=vals.filter(finite);
      row[key]=known.length?sum(known):null;
      row.monthly[key]=row[key]===null?null:round(row[key]/(row.months??12));
      row.coverage[key]=vals.every(finite)?{known:Math.max(1,childRows.length),total:Math.max(1,childRows.length)}:{known:0,total:Math.max(1,childRows.length)};
      continue;
     }
     if(modernOwn&&!standalone.length){
      const v=financeForPeriods(ownRecord,[{from,to}])[key];
      row[key]=v;row.monthly[key]=v===null?null:round(v/12);row.coverage[key]={known:v===null?0:1,total:1};continue;
     }
     const additions=standalone.filter(item=>item.record&&!(key==='depreciation'&&item.values[key]===null&&own[key]!==null));
     const known=[own[key],...additions.map(item=>item.values[key])].filter(finite);
     const annualValue=known.length?sum(known):null;
     row[key]=scaleFinance(annualValue,row.months);
     row.monthly[key]=annualValue===null?null:round(annualValue/12);
     row.coverage[key]=own[key]===null||additions.some(item=>item.values[key]===null)
      ?{known:known.length?Math.min(row.coverage[key].known,Math.max(0,childRows.length-1)):0,total:Math.max(1,row.coverage[key].total)}
      :{known:Math.max(1,childRows.length),total:Math.max(1,childRows.length)};
    }
    for(const [key,financeKey] of [['afterFinancing','rate'],['beforePrincipalAndDepreciation','interest']]){
     const coverage=row.coverage[financeKey];
     row[key]=finite(row.beforeFinancing)&&finite(row[financeKey])&&coverage.known===coverage.total?row.beforeFinancing-row[financeKey]:null;
     row.monthly[key]=finite(row[key])&&finite(row.monthly.beforeFinancing)&&finite(row.monthly[financeKey])?row.monthly.beforeFinancing-row.monthly[financeKey]:null;
     row.coverage[key]=row[key]===null?{...row.coverage[key],known:0}:{...row.coverage.beforeFinancing};
    }
   }
   objectRows.push(row);unitRows.push(...childRows);
  }
  const totals=rollup(objectRows);
  // Only for the summary tile; never change statement totals or unit results.
  return {totals,objects:objectRows,units:unitRows,availableBalance:availableBalance(totals),...(current?{currentYear}:{}),
   currentRent:(latest||current)&&objectId?currentRentForObject(units,leases,objectId,asOf,objects.find(object=>byId(object.id,objectId))?.wg===true):null};
 }
 // The headline and wealth card must use the exact same filtered balance, including partial amounts.
 function portfolioWealth(report,useAvailable){
  const summary=report.totals;
  const balance=useAvailable?report.availableBalance:summary;
  const key=useAvailable?'availableBalance':'afterFinancing';
  const amount=(principal,surplus)=>finite(principal)&&finite(surplus)?principal+surplus:null;
  const principal=summary.principal,surplus=balance[key];
  const monthlyPrincipal=summary.monthly.principal,monthlySurplus=balance.monthly[key];
  return {principal,surplus,monthlyPrincipal,monthlySurplus,total:amount(principal,surplus),
   monthly:amount(monthlyPrincipal,monthlySurplus),partial:useAvailable||!finite(principal)||!finite(surplus)||
    ['principal','afterFinancing','income','expenses'].some(key=>summary.coverage[key]?.known<summary.coverage[key]?.total)||
    report.units.some(row=>row.partialCosts||row.partialIncome||row.missingHeating)};
 }
 return Object.freeze({build,estimateLoan,estimatesFor,loanOverview,loanEndBalance,loanEndBalanceCheck,loanTerms,financeForPeriods,inferredPrincipalSchedule,billingYearStatuses,portfolioWealth,shortTermSurplus,shortTermCalculation,shortTermIntervals,subtenantArchivedIncome,regularColdRentFor,regularAncillaryFor});
});
