/* Portfolio rollups for the settlement workspace. Totals are annual cents, except
   for the monthly rate per m². Null denotes an unknown or ambiguous input. */
((root, factory) => {
 const api = factory();
 if (typeof module === 'object' && module.exports) module.exports = api;
 else root.NICProfitability = api;
})(globalThis, () => {
 'use strict';
 const DAY=86400000;
 const rentKeys=['coldRent','operatingAdvance','heatingAdvance'];
 const rentInputs=['coldRent','operatingCosts','heatingCosts'];
 const costKeys=['allocatable','nonAllocatable','reserves'];
 const costComponents=['allocatable','nonAllocatableBase','reserves'];
 const costBlocks={umlagefaehig:'allocatable',nicht_umlagefaehig:'nonAllocatableBase'};
 const includedRows=record=>(Array.isArray(record.editData?.rows)?record.editData.rows:[])
  .filter(row=>(Object.hasOwn(costBlocks,row?.[0])||row?.[0]==='ruecklage')&&Array.isArray(row[1])&&row[1].slice(2).some(value=>String(value??'').trim()));
 const financeKeys=['rate','interest','principal','depreciation'];
 const sumKeys=[...rentKeys,...costKeys,'costs','income','expenses','operatingExpenses',...financeKeys,'beforeFinancing','afterFinancing','beforePrincipalAndDepreciation','taxable'];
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
 function currentRentForObject(units,leases,objectId,asOf){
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
   if(ambiguous||active.length!==1)continue;
   const {lease,start,end}=active[0],periods=termsFor(lease),area=areaOf(unit.area);
   if(area===null||invalidTerms(periods,start,end))continue;
   const terms=periods.filter(term=>term.start<=today).at(-1);
   const rent=asCents(enDecimal(terms?.coldRent));
   if(nonnegative(rent))known.push({rent,area});
  }
  return {currentRentPerSqm:known.length?round(sum(known.map(row=>row.rent))/sum(known.map(row=>row.area))):null,
   coverage:{currentRentPerSqm:{known:known.length,total}}};
 }
 function localDate(now=new Date()){
  return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 }
 function rentFor(leases,from,to){
  const values=Object.fromEntries(rentKeys.map(key=>[key,0]));
  const relevant=[]; let invalid=false, occupied=0, overlap=false, invalidHeatingAdvance=false, knownHeatingAdvance=null;
  for(const lease of leases){
   const start=day(lease.start),end=lease.end?day(lease.end):to;
   if(!Number.isFinite(start)||!Number.isFinite(end)||(lease.end&&end<start)){invalid=true;continue;}
   if(start>to||end<from)continue;
   const periods=termsFor(lease);
   if(invalidTerms(periods,start,lease.end?end:Infinity))invalid=true;
   relevant.push({start,end,periods,index:-1});
  }
  for(let current=from;current<=to;current++){
   const active=relevant.filter(lease=>lease.start<=current&&lease.end>=current);
   if(!active.length)continue;
   occupied++;
   if(active.length>1){overlap=true;continue;}
   const lease=active[0];
   while(lease.index+1<lease.periods.length&&lease.periods[lease.index+1].start<=current)lease.index++;
   const term=lease.periods[lease.index];
   const date=new Date(current*DAY);
   const days=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
   rentKeys.forEach((key,i)=>{
    const raw=term?.[rentInputs[i]];
    const amount=asCents(enDecimal(raw));
    if(key==='heatingAdvance'){
     if(nonnegative(amount))knownHeatingAdvance=(knownHeatingAdvance??0)+amount/days;
     else if(String(raw??'').trim())invalidHeatingAdvance=true;
    }
    if(!nonnegative(amount))values[key]=null;
    else if(values[key]!==null)values[key]+=amount/days;
   });
  }
  for(const key of rentKeys) values[key]=invalid||overlap||values[key]===null?null:round(values[key]);
  const occupancy=invalid||overlap?'Mietverhältnisse prüfen':occupied===0?'Leerstand':occupied===to-from+1?'Ganzjährig vermietet':'Zeitweise vermietet';
  const issues=[];
  if(overlap)issues.push('Mietverhältnisse überschneiden sich.');
  if(invalid)issues.push('Mietzeiträume oder Gültigkeitsdaten sind nicht eindeutig.');
  if(!invalid&&!overlap&&rentKeys.some(key=>values[key]===null))issues.push('Mietkonditionen oder Vorauszahlungen fehlen für einen Teil der Mietzeit.');
  const missingHeatingAdvanceOnly=values.heatingAdvance===null&&!invalidHeatingAdvance&&values.coldRent!==null&&values.operatingAdvance!==null;
  return {...values,occupancy,issues,missingHeatingAdvanceOnly,knownHeatingAdvance:knownHeatingAdvance===null?null:round(knownHeatingAdvance),occupancyBasis:invalid||overlap?null:{days:to-from+1,vacantDays:to-from+1-occupied}};
 }
 const label=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^a-z0-9]+/g,' ').trim();
 // Only contributions, not the reserve balance, movements out of the reserve,
 // amounts already paid, or the WEG-wide total.
 const nonContribution=name=>/\b(entnahme\w*|auflosung|bestand|anfangsbestand|endbestand|ruckfuhrung|verwendung|entwicklung|saldo|ubertrag|vortrag|gutschrift|erstattung|gezahlt|geleistet|ist|soll)\b/.test(name);
 const reserveMovement=name=>/r(?:u|ue)cklage/.test(name)&&nonContribution(name);
 function reserveKind(name,dedicated=false){
  if(nonContribution(name))return null;
  const normalized=name.replaceAll('rueck','ruck').replaceAll('zufuehr','zufuhr').replace(/rucklagen? (zufuhrung|einzahlung)\b/g,'rucklagen$1');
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
    ?fullOwner?.reserveTables.length&&!separate?null:reserveAmount([...embedded,...(separate?.entries??[]).filter(entry=>!nonContribution(entry.name)).map(entry=>({
      kind:reserveKind(entry.name,true)||entry.name,origin:'reserve',amount:entry.amount
     }))])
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
   if(reserveMovement(normalized)){
    if(key){present.add(key);reclassified[key].push(amount);}
    continue;
   }
   const kind=reserveKind(normalized,block==='ruecklage');
   if(kind){
    if(key){present.add(key);reclassified[key].push(amount);}
    reserveEntries.push({kind,origin:block,source:timing?.ocrValues?.sourceKey,amount:invalid||timing?.basis==='tenant'?null:amount});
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
 function costsFor(unit,entity,records,draft,from,to,latest,portfolioLatest){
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
  const eligible=r=>usable(r)&&(!portfolioLatest||snapshotFor(r).hasOperatingCosts);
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
    const rent=rentFor(leasesByUnit.get(String(unit.id))||[],from,to);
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
  const components=rentKeys.map(key=>row[key]);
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
 function rollup(rows,overrides={}){
  const periods=uniquePeriods(rows),years=[...new Set(rows.flatMap(row=>row.years))].sort();
  const same=comparable(rows);
  const unbilledUnits=rows.reduce((count,row)=>count+(row.unbilledUnits||0),0);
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
   const completeFinance=!unbilledUnits&&(cost==='expenses'||coverage[cost].known===coverage[cost].total);
   for(const amounts of [values,monthly])
    amounts[key]=completeFinance&&finite(amounts[income])&&finite(amounts[cost])?amounts[income]-amounts[cost]:null;
  }
  const eligible=rows.flatMap(row=>row.rentPerSqmBasis?[row.rentPerSqmBasis]:[]);
  const rentPerSqmBasis=eligible.length?{rent:sum(eligible.map(basis=>basis.rent)),area:sum(eligible.map(basis=>basis.area))}:null;
  const rentPerSqm=rentPerSqmBasis?round(rentPerSqmBasis.rent/rentPerSqmBasis.area):null;
  coverage.rentPerSqm={known:rows.reduce((n,row)=>n+(row.coverage.rentPerSqm?.known||0),0),total:coverage.area.total};
  const occupancyBasis=combineOccupancy(rows.map(row=>row.occupancyBasis));
  const issues=[...new Set(rows.flatMap(row=>row.issues))];
  const coveredRows=rows.filter(row=>row.periods.length);
  const mixedPeriods=rows.some(row=>row.mixedPeriods)||coveredRows.length>1&&!comparable(coveredRows);
  if(mixedPeriods&&!rows.some(row=>row.mixedPeriods))issues.push('Die Summen umfassen unterschiedliche Abrechnungszeiträume.');
  return {...values,...overrides,unbilledUnits,periods,years,months,mixedPeriods,coverage,monthly,rentPerSqm,rentPerSqmBasis,occupancyBasis,vacancyPercent:vacancyPercent(occupancyBasis),issues,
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
 function buildRange(input,{from,to,since=false}){
  const asOf=input.asOf??localDate(),current=Number(asOf.slice(0,4));
  const objects=(input.objects||[]).filter(object=>!input.objectId||byId(object.id,input.objectId));
  const units=(input.units||[]).filter(unit=>objects.some(object=>byId(object.id,unit.objectId)));
  const acquired=units.map(unit=>unit.wealthBasis?.acquiredOn||objects.find(object=>byId(object.id,unit.objectId))?.wealthBasis?.acquiredOn);
  const known=acquired.filter(date=>finite(day(date))&&date<=asOf).sort();
  if(since){from=Number(known[0]?.slice(0,4));to=current;}
  const valid=Number.isInteger(from)&&Number.isInteger(to)&&from>=1000&&to<=current&&from<=to;
  const months=valid?(since?periodMonths([{from:day(known[0]),to:day(asOf)}]):12*(to-from+1)):0;
  const reports=[];
  if(valid)for(let year=from;year<=to;year++){
   reports.push(buildYear({...input,year,asOf,historical:year<current,rangeSlice:true,since}));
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
  }
  const totals=rollup(objectRows);
  totals.months=months;
  const eligible=unitRows.map(row=>row.rentPerSqmBasis).filter(Boolean);
  totals.rentPerSqm=eligible.length?round(sum(eligible.map(row=>row.rent))/sum(eligible.map(row=>row.area))):null;
  return {objects:objectRows,units:unitRows,totals,availableBalance:availableBalance(totals),rangeReports:reports,
   range:{from,to,since,months,missingAcquisition:since&&known.length!==units.length},currentRent:null};
 }
 function build(input={}){return input.range?buildRange(input,input.range):buildYear(input);}
 function buildYear(input){
  const {objects=[],units=[],leases=[],archive=[],draft=null,year='latest',objectId='',asOf=localDate(),historical=false,rangeSlice=false,since=false}=input;
  const current=year==='current',latest=year==='latest',portfolioLatest=latest&&!objectId;
  const useLatest=latest||current, requireOperatingCosts=portfolioLatest||current;
  const currentYear=current&&Number.isFinite(day(asOf))?Number(asOf.slice(0,4)):new Date().getFullYear();
  const calendarYear=current?currentYear:year;
  const from=day(String(calendarYear)+'-01-01'),to=day(String(calendarYear)+'-12-31');
  const unitRows=[],objectRows=[];
  if(useLatest||Number.isFinite(from)&&Number.isFinite(to))for(const entity of objects){
   if(objectId&&!byId(entity.id,objectId))continue;
   const children=units.filter(unit=>byId(unit.objectId,entity.id)).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
   const bounds=children.map(unit=>{
    const acquisition=day(unit.wealthBasis?.acquiredOn||entity.wealthBasis?.acquiredOn);
    return historical||rangeSlice?{
     from:finite(acquisition)?Math.max(acquisition,from):(!rangeSlice||since?Infinity:from),
     to:!rangeSlice||since?Math.min(day(asOf),to):to
    }:{from,to};
   });
   const unitCosts=children.map((unit,i)=>bounds[i].from<=bounds[i].to||useLatest
    ?costsFor(unit,entity,archive,historical?null:draft,bounds[i].from,bounds[i].to,useLatest,requireOperatingCosts):null);
   const profile=record=>historical
    ?record.financing?.[year]??(record.financingProfile||Object.keys(record.financing??{}).length?{status:'unknown'}:null)
    :financingProfile(record);
   if(portfolioLatest&&!unitCosts.some(cost=>cost.hasOperatingCosts))continue;
   const ownRecord=profile(entity),own=financeFor(ownRecord);
   const areaValues=objectAreas(entity,children);
   const split=Object.fromEntries(financeKeys.map(key=>[key,allocate(own[key],areaValues)]));
   if(split.interest&&split.principal)split.rate=split.interest.map((v,i)=>v+split.principal[i]);
   const standalone=[];
   const ownEstimates=new Map();
   const childRows=children.flatMap((unit,i)=>{
    const cost=unitCosts[i];
    if(!cost)return [];
    const {from,to}=bounds[i];
    // Do not mix fallback rent or financing from units without a billing period
    // into the portfolio. Building financing is still allocated over all units.
    if(portfolioLatest&&!cost.hasOperatingCosts)return [];
    const unbilled=current&&(!cost.periods.length||cost.costs===null);
    const periods=unbilled?[{from,to}]:cost.periods.length?cost.periods:latest?[]:[{from,to}];
    const months=periodMonths(periods)||null;
    const leaseRows=leases.filter(lease=>byId(lease.unitId,unit.id));
    const rentPeriods=periods.length?periods:[{from:day(currentYear+'-01-01'),to:day(currentYear+'-12-31')}];
    const rents=rentPeriods.map(period=>rentFor(leaseRows,period.from,period.to));
    const occupancies=new Set(rents.map(rent=>rent.occupancy));
    const occupancy=occupancies.size===1?[...occupancies][0]:occupancies.has('Mietverhältnisse prüfen')?'Mietverhältnisse prüfen':occupancies.size?'Zeitweise vermietet':'Offen';
    const localRecord=profile(unit),local=financeFor(localRecord);
    const reportYear=unbilled?currentYear:useLatest?cost.year??null:Number(year);
    const estimate=estimateLoan(localRecord,reportYear),buildingEstimate=estimateLoan(ownRecord,reportYear);
    const loanEstimates=estimate?[estimate]:[];
    if(buildingEstimate){
     if(!portfolioLatest||unitCosts.every(entry=>entry.hasOperatingCosts))ownEstimates.set(reportYear,buildingEstimate);
     const shares=allocate(buildingEstimate.cents,areaValues);
     if(shares)loanEstimates.push({...buildingEstimate,cents:shares[i],label:'Anteil Objektfinanzierung'});
    }
    standalone.push({record:localRecord,values:local,estimate,name:unit.name||unit.id});
    const missingHeatingAdvanceOnly=requireOperatingCosts&&!unbilled&&cost.hasOperatingCosts&&rents.some(rent=>rent.missingHeatingAdvanceOnly)&&
     rents.every(rent=>rent.heatingAdvance!==null||rent.missingHeatingAdvanceOnly);
    const issues=[...rents.flatMap(rent=>rent.issues),...cost.issues];
    if(cost.missingHeatingExpense)issues.push('Fehlende Heizkostenbeträge wurden nicht eingerechnet.');
    if(latest&&!periods.length)issues.push('Ohne Abrechnungszeitraum werden Soll-Miete und Finanzierung auf das laufende Jahr bezogen.');
    if(unbilled)issues.push('Ohne auswertbare Abrechnung: Soll-Miete und Finanzierung beziehen sich auf '+currentYear+'. Die Kosten bleiben offen.');
    if(ownRecord&&localRecord)issues.push('Zusätzliche Finanzierung der Einheit und anteilige Objektfinanzierung werden getrennt berücksichtigt.');
    if(ownRecord&&!areaValues&&financeKeys.some(key=>own[key]!==null&&own[key]!==0))
     issues.push('Objektfinanzierung oder Objekt-AfA kann mangels vollständiger Bezugsfläche nicht aufgeteilt werden.');
    const finance=Object.fromEntries(financeKeys.map(key=>{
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
     unbilledUnits:unbilled?1:0,years:unbilled?[currentYear]:cost.year==null?[]:[cost.year],periods:periods.map(period=>({from:dateText(period.from),to:dateText(period.to)})),
     ...Object.fromEntries(rentKeys.map(key=>[key,sum(rents.map(rent=>rent[key]))])),
     ...(missingHeatingAdvanceOnly?{heatingAdvance:sum(rents.map(rent=>rent.heatingAdvance??rent.knownHeatingAdvance).filter(finite))}:{}),
     ...Object.fromEntries([...costKeys,'costs'].map(key=>[key,unbilled?null:cost[key]??null])),
     wealthPeriods:rentPeriods.map(period=>({from:dateText(period.from),to:dateText(period.to)})),
     ...finance,partialCosts:cost.partialCosts,partialNonAllocatable:cost.partialNonAllocatable,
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
    const estimate=estimateLoan(ownRecord,Number(calendarYear));if(estimate)ownEstimates.set(Number(calendarYear),estimate);
   }
   const loanEstimates=[...ownEstimates.values()];
   for(const {estimate,name} of standalone)if(estimate)loanEstimates.push({...estimate,label:name});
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
    for(const key of financeKeys){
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
   currentRent:objectId?currentRentForObject(units,leases,objectId,asOf):null};
 }
 // Statistics preferences share the settlement account's existing revisioned store.
 const statisticDefaults={tax:42,property:2,rent:2};
 function statisticRate(settings,official,year,key){
  const entry=settings?.years?.[year]?.[key];
  if(entry?.source==='off')return {source:'off',rate:null};
  const valid=value=>finite(value)&&value> -100&&value<=100&& (key!=='tax'||value>=0);
  if(entry?.source==='own'&&valid(entry.rate))return {source:'own',rate:entry.rate};
  const index=official?.[key]?.[year];
  if(key!=='tax'&&finite(index?.rate))return {...index,reference:index.source,source:'official'};
  return {source:'model',rate:statisticDefaults[key]};
 }
 function wealthValues(report,group){
  const rows=(report[group]||[]).flatMap(row=>{
   if(group==='units'||finite(row.afterFinancing)||row.resultsWithoutStatement?.afterFinancing)return [row];
   const children=report.units.filter(unit=>byId(unit.objectId,row.id));
   return children.length&&children.every(child=>finite(child.rate))?children:[row];
  });
  const known=(row,key,monthly)=>monthly?row.monthly[key]:row[key];
  const component=(row,monthly)=>{
   const principal=known(row,'principal',monthly);
   const full=known(row,'afterFinancing',monthly);
   const fallback=row.resultsWithoutStatement?.afterFinancing;
   const income=known(row,'income',monthly),expenses=known(row,'expenses',monthly),rate=known(row,'rate',monthly);
   const available=finite(rate)&&finite(income)&&finite(expenses)?income-expenses-rate:null;
   const surplus=full??(monthly?fallback?.monthlyCents:fallback?.cents)??available??null;
   return {principal,surplus,total:finite(principal)&&finite(surplus)?principal+surplus:null,
    partial:!finite(full)||!finite(principal)||row.partialCosts||row.partialIncome||row.missingHeating||
     ['principal','income','expenses'].some(key=>row.coverage[key]?.known<row.coverage[key]?.total)};
  };
  const amounts=rows.map(row=>component(row,false));
  const monthly=rows.map(row=>component(row,true));
  const both=amounts.map((value,i)=>value.total===null?null:monthly[i].total);
  const knownSum=(items,key)=>sum(items.map(item=>item[key]).filter(finite));
  return {total:knownSum(amounts,'total'),monthly:sum(both.filter(finite)),
   principal:knownSum(amounts,'principal'),surplus:knownSum(amounts,'surplus'),
   monthlyPrincipal:knownSum(monthly,'principal'),monthlySurplus:knownSum(monthly,'surplus'),
   partial:!rows.length||amounts.some(row=>row.partial||row.total===null)};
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
 function calendarParts(period){
  const start=day(period.from),end=day(period.to);
  if(!finite(start)||!finite(end)||end<start)return [];
  const parts=[];
  for(let from=start;from<=end;){
   const year=Number(dateText(from).slice(0,4)),boundary=day(year+'-01-01'),next=day((year+1)+'-01-01');
   if(!finite(next))break;
   const to=Math.min(end,next-1);
   parts.push({year,from,to,fraction:(to-from+1)/(next-boundary)});
   from=to+1;
  }
  return parts;
 }
 function valueForPeriods(basis,periods,settings,official,details){
  if(!nonnegative(basis?.valueCents)||basis.valueCents===0||!finite(day(basis.date))||!periods.length)return null;
  let value=basis.valueCents,total=0,cursor=basis.date;
  for(const period of periods){
   if(period.from<cursor)return null;
   const parts=calendarParts({from:cursor,to:period.to});
   if(!parts.length)return null;
   for(const part of parts){
    const rate=statisticRate(settings,official,part.year,'property');
    const before=Math.max(0,Math.min(part.to+1,day(period.from))-part.from);
    const annualDays=(part.to-part.from+1)/part.fraction;
    const effective=rate.rate===null?0:rate.rate/100;
    value*=Math.pow(1+effective,before/annualDays);
    const change=value*(Math.pow(1+effective,part.fraction-before/annualDays)-1);
    if(before<part.to-part.from+1){
     details.add(part.year+' · '+statisticRateText(rate)+' · Immobilienwert '+money(round(value))+' am '+dateText(part.from+before));
     if(rate.reference)details.add(rate.reference+' · Index '+rate.index+' · '+rate.updatedAt?.slice(0,10)+(rate.status==='provisional'?' · vorläufig':''));
     total+=change;
     value+=change;
    }
   }
   cursor=dateText(day(period.to)+1);
  }
  return round(total);
 }
 const money=value=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(value/100);
 function statisticRateText({source,rate}){
  if(source==='off')return 'deaktiviert';
  const label={official:'Destatis',own:'eigene Annahme',model:'Modellannahme'}[source];
  return new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(rate)+' % ('+label+')';
 }
 function estimatedWealth(report,group,objects,units,settings,official){
  if(report.rangeReports){
   const parts=report.rangeReports.filter(item=>item.units.length).map(item=>estimatedWealth(item,group,objects,units,settings,official));
   const totals=Object.fromEntries(['property','tax','total'].map(key=>[key,sum(parts.map(item=>item[key]).filter(finite))]));
   const average=value=>finite(value)&&report.range.months?round(value/report.range.months):null;
   return {...totals,monthlyProperty:average(totals.property),monthlyTax:average(totals.tax),monthly:average(totals.total),
    details:[...new Set(parts.flatMap(item=>item.details))],missing:[...new Set(parts.flatMap(item=>item.missing))]};
  }
  const details=new Set(),missing=new Set(),rows=report.units||[];
  const objectMap=new Map(objects.map(item=>[item.id,item]));
  const unitMap=new Map(units.map(item=>[item.id,item]));
  const property=[],tax=[],monthly=[],monthlyProperty=[],monthlyTax=[];
  const selected=group==='units'?rows:report.objects||[];
  for(const row of selected){
   const children=group==='units'?[row]:rows.filter(unit=>byId(unit.objectId,row.id));
   const object=objectMap.get(row.objectId);
   const objectBasis=object?.wealthBasis;
   const allUnits=units.filter(unit=>byId(unit.objectId,row.objectId)).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
   const shares=nonnegative(objectBasis?.valueCents)?allocate(objectBasis.valueCents,objectAreas(object,allUnits)):null;
   const scopePeriods=child=>child.wealthPeriods??child.periods;
   const collective=group==='objects'&&nonnegative(objectBasis?.valueCents)&&children.length===allUnits.length&&children.length&&
    children.every(child=>JSON.stringify(scopePeriods(child))===JSON.stringify(scopePeriods(children[0])));
   for(const child of children){
    const unit=unitMap.get(child.id),periods=scopePeriods(child);
    const share=shares?.[allUnits.findIndex(item=>byId(item.id,child.id))];
    const basis=nonnegative(objectBasis?.valueCents)?(collective?objectBasis:finite(share)?{...objectBasis,valueCents:share}:null):unit?.wealthBasis;
    const months=periodMonths(periods.map(period=>({from:day(period.from),to:day(period.to)})));
    const parts=periods.flatMap(calendarParts);
    const propertyDisabled=parts.length&&parts.every(part=>statisticRate(settings,official,part.year,'property').source==='off');
    const first=!collective||child===children[0];
    const change=first?(propertyDisabled?0:valueForPeriods(basis,periods,settings,official,details)):null;
    if(finite(change))property.push(change);else if(first)missing.add('Immobilienwert mit Stichtag oder eindeutiger Flächenanteil fehlt für mindestens einen Zeitraum.');
    // Signed impact on wealth. Reserve contributions reduce cash but are not an immediate deduction.
    let benefit=null;
    const base=child.beforePrincipalAndDepreciation;
    if(parts.length&&parts.every(part=>statisticRate(settings,official,part.year,'tax').source==='off')){
     benefit=0;
     details.add('Steuerschätzung deaktiviert.');
    }else if(parts.length&&finite(child.depreciation)&&finite(base)&&finite(child.reserves)&&months){
     const taxable=base+child.reserves-child.depreciation;
     benefit=round(parts.reduce((total,part)=>{
      const rate=statisticRate(settings,official,part.year,'tax');
      const fraction=periodMonths([{from:part.from,to:part.to}])/months;
      details.add(part.year+' · '+statisticRateText(rate)+' · vor Tilgung und AfA '+money(round(base*fraction))+
       ' · Rücklagenzuführung '+money(round(child.reserves*fraction))+' · AfA '+money(round(child.depreciation*fraction))+
       ' · Steuerbasis '+money(round(taxable*fraction)));
      return total-taxable*fraction*(rate.rate??0)/100;
     },0));
    }
    if(finite(benefit))tax.push(benefit);else missing.add('Steuerschätzung unvollständig. Bitte Einnahmen, Kosten, Rücklage, Zinsen, AfA und Zeitraum prüfen.');
    if(months){
     if(finite(change))monthlyProperty.push(round(change/months));
     if(finite(benefit))monthlyTax.push(round(benefit/months));
     if(finite(change)||finite(benefit))monthly.push(round(((change??0)+(benefit??0))/months));
    }
   }
  }
  return {property:sum(property),tax:sum(tax),total:sum([...property,...tax]),monthly:sum(monthly),monthlyProperty:sum(monthlyProperty),monthlyTax:sum(monthlyTax),details:[...details],missing:[...missing]};
 }
 function wealthSinceAcquisition(input,group,settings,official,unitId='',includeEstimate=true){
  const asOf=input.asOf??localDate();
  const objects=input.objects.filter(object=>!input.objectId||byId(object.id,input.objectId));
  const units=input.units.filter(unit=>(!unitId||byId(unit.id,unitId))&&objects.some(object=>byId(object.id,unit.objectId)));
  const dates=units.map(unit=>unit.wealthBasis?.acquiredOn||objects.find(object=>byId(object.id,unit.objectId))?.wealthBasis?.acquiredOn);
  const known=dates.filter(date=>finite(day(date))&&date<=asOf);
  const start=known.length?known.sort()[0]:null;
  const reports=[];
  for(let year=Number(start?.slice(0,4));year<=Number(asOf.slice(0,4));year++)
   {
    const report=build({...input,year,asOf,historical:true});
    if(unitId)report.units=report.units.filter(row=>byId(row.id,unitId));
    reports.push(report);
   }
  const tracked=reports.flatMap(report=>report.units);
  const recorded=reports.filter(report=>report.units.length).map(report=>wealthValues(report,group));
  const cumulative={
   ...Object.fromEntries(['total','principal','surplus'].map(key=>[key,sum(recorded.map(row=>row[key]).filter(finite))])),
   partial:!start||dates.length!==known.length||recorded.some(row=>row.partial)
  };
  const fullPeriod=start?periodMonths([{from:day(start),to:day(asOf)}]):0;
  const average=value=>finite(value)&&fullPeriod?round(value/fullPeriod):null;
  cumulative.monthly=average(cumulative.total);
  cumulative.monthlyPrincipal=average(cumulative.principal);
  cumulative.monthlySurplus=average(cumulative.surplus);
  const estimates=includeEstimate?reports.filter(report=>report.units.length).map(report=>estimatedWealth(report,group,objects,input.units,settings,official)):[];
  const estimated=Object.fromEntries(['total','property','tax'].map(key=>[key,sum(estimates.map(row=>row[key]).filter(finite))]));
  estimated.monthly=average(estimated.total);
  estimated.monthlyProperty=average(estimated.property);
  estimated.monthlyTax=average(estimated.tax);
  estimated.details=[...new Set(estimates.flatMap(row=>row.details))];
  estimated.missing=[...new Set(estimates.flatMap(row=>row.missing))];
  return {recorded:cumulative,estimated,periods:uniquePeriods(tracked),start,asOf};
 }
 return Object.freeze({build,estimateLoan,billingYearStatuses,statisticRate,statisticRateText,portfolioWealth,wealthValues,estimatedWealth,wealthSinceAcquisition});
});
