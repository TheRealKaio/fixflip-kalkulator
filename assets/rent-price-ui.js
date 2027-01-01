/* Rental-market orientation pre-fills an editable, clearly labelled estimate.
   An entered user value always takes precedence; no additional data collection. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const state=$('rentState'),plz=$('rentPostalCode');
 const area=$('rentArea'),year=$('rentBuildYear'),rent=$('rentColdRent'),note=$('rentPriceSuggestionNote'),noteText=$('rentPriceSuggestionText'),reference=$('rentMarketReference');
  const places={
 'Baden-Württemberg':['DE-BW','70173'],Bayern:['DE-BY','80331'],Berlin:['DE-BE','10178'],Brandenburg:['DE-BB','14467'],Bremen:['DE-HB','28195'],Hamburg:['DE-HH','20095'],Hessen:['DE-HE','65183'],'Mecklenburg-Vorpommern':['DE-MV','19053'],Niedersachsen:['DE-NI','30159'],'Nordrhein-Westfalen':['DE-NW','40213'],'Rheinland-Pfalz':['DE-RP','55116'],Saarland:['DE-SL','66111'],Sachsen:['DE-SN','01067'],'Sachsen-Anhalt':['DE-ST','39104'],'Schleswig-Holstein':['DE-SH','24103'],Thüringen:['DE-TH','99084']};
 // One shared Standort input for the three property calculators. The selected
 // state continues to determine acquisition tax; PLZ is optional, local only,
 // and a capital-city placeholder is never a stored or requested value.
 const groups=[...document.querySelectorAll('[data-nic-location]')].map(group=>({
  state:group.querySelector('select'),postal:group.querySelector('input[autocomplete="postal-code"]'),clear:group.querySelector('.nic-location-remove')
 })).filter(g=>g.state&&g.postal&&g.clear);
 function paintLocation(g){
  g.postal.placeholder=places[g.state.value]?.[1]||'PLZ';
  g.clear.disabled=!g.postal.value;g.clear.style.visibility=g.postal.value?'visible':'hidden';
 }
 function refreshLocations(){groups.forEach(paintLocation);}
 for(const g of groups){
  g.postal.addEventListener('input',()=>{
   g.postal.value=g.postal.value.replace(/\D/g,'').slice(0,5);
   paintLocation(g);
  },true);
  g.state.addEventListener('change',()=>paintLocation(g));
  g.state.addEventListener('input',()=>paintLocation(g));
  g.clear.addEventListener('click',()=>{g.postal.value='';g.postal.dispatchEvent(new Event('input',{bubbles:true}));g.postal.dispatchEvent(new Event('change',{bubbles:true}));g.postal.focus();});
 }
 window.NICPropertyLocation={refresh:refreshLocations};
 window.addEventListener('nic-route-changed',()=>setTimeout(refreshLocations,0));
 window.addEventListener('nic-rent-reset',refreshLocations);
 refreshLocations();
 if(!state||!plz||!area||!year||!rent||!note||!noteText||!reference)return;
 const script=document.currentScript;
 const base=script?.src?new URL('rent-data/',script.src):null;
 const snapshots=new Map(),ACCEPTED='ff_rent_price_reference',MODE='ff_rent_price_mode';let manifestPromise=null,serial=0,timer=null,quote=null,applying=false,postalDownload=null,postalAttributionUrl=null,lastKey=null;
 const moneyFormat=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
 const asOf=()=>new Date().toISOString().slice(0,10);
 const isRentRoute=()=>window.NICCalculators?.active==='rent'||document.documentElement.dataset.nicPage==='rent';
 const number=value=>{let s=String(value??'').trim().replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else s=s.replace(',','.');const n=Number(s);return Number.isFinite(n)&&n>0?n:null;};
 const decimal=n=>moneyFormat.format(n);
 // Old explicitly adopted or manually entered values are migrated as personal
 // inputs, never overwritten. Only newly automatic values keep auto mode.
 function readReference(){try{return JSON.parse(localStorage.getItem(ACCEPTED)||'null');}catch(_){return null;}}
 let autoMode=true;
 try{const savedMode=localStorage.getItem(MODE),previous=readReference();autoMode=savedMode==='auto'&&(!number(rent.value)||(previous?.mode==='auto'&&previous.amount===number(rent.value)))||!savedMode&&!number(rent.value);}catch(_){autoMode=!number(rent.value);}
 function setMode(auto){autoMode=auto;try{localStorage.setItem(MODE,auto?'auto':'manual');}catch(_){}}
 setMode(autoMode);
 function writeAutomatic(amount,detail){
  if(!autoMode)return;
  applying=true;
  try{
   const next=amount>0?String(amount):'';
   try{if(amount>0&&detail)localStorage.setItem(ACCEPTED,JSON.stringify({amount,detail,mode:'auto'}));else localStorage.removeItem(ACCEPTED);}catch(_){}
   rent.toggleAttribute('data-nic-estimate',amount>0);
   if(String(rent.value)!==next){rent.value=next;rent.dispatchEvent(new Event('input',{bubbles:true}));rent.dispatchEvent(new Event('change',{bubbles:true}));}
  }finally{applying=false;}
 }
 function paintAmount(q){
  const sqm=number(area.value);const actual=number(rent.value);
  if(autoMode&&q&&sqm){const amount=Math.round(q.value*sqm);if(amount>0){writeAutomatic(amount,quoteDetail(q));noteText.textContent='(Regionaler Mietrichtwert)';note.hidden=false;return;}}
  if(autoMode)writeAutomatic(0,'');
  if(!autoMode&&actual&&q&&sqm){const diff=actual/sqm-q.value;noteText.textContent=Math.abs(diff)<0.005?'(Entspricht dem Richtwert)':'('+decimal(Math.abs(diff))+' €/m² '+(diff<0?'unter':'über')+' Richtwert)';note.hidden=false;}
  else{note.hidden=true;noteText.textContent='';}
 }
 const validFile=(name,pattern)=>typeof name==='string'&&pattern.test(name);
 async function fetchJson(name,digest){
  if(!base||base.origin!==location.origin)throw Error('Mietdaten-Ursprung');
  const path=new URL(name,base);if(path.origin!==base.origin||!path.pathname.startsWith(base.pathname))throw Error('Mietdaten-Pfad');
  const response=await fetch(path,{credentials:'omit',cache:digest?'force-cache':'no-cache',redirect:'error'});if(!response.ok)throw Error('Keine Mietdaten');
  const bytes=await response.arrayBuffer();if(bytes.byteLength>10000000)throw Error('Mietdaten-Datei zu groß');
  if(digest){const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');if(actual!==digest)throw Error('Mietdaten-Prüfsumme');}
  return JSON.parse(new TextDecoder().decode(bytes));
 }
 const hex='[0-9a-f]{64}';
 async function manifest(){
  if(!manifestPromise)manifestPromise=(async()=>{const m=await fetchJson('manifest.json');if(m?.schemaVersion!==1||!m.states||typeof m.states!=='object')throw Error('Mietdaten-Manifest');
   if(!Object.keys(m.states).length&&m.policy===null&&m.policySha256===null)return {m,policy:null};
   if(validFile(m.postalDownloadSha256,new RegExp('^'+hex+'$'))&&m.postalDownload==='postal-crosswalk.'+m.postalDownloadSha256+'.json')postalDownload=new URL(m.postalDownload,base).href;
   if(validFile(m.postalAttributionSha256,new RegExp('^'+hex+'$'))&&m.postalAttribution==='postal-attribution.'+m.postalAttributionSha256+'.json')postalAttributionUrl=new URL(m.postalAttribution,base).href;
   if(!validFile(m.policySha256,new RegExp('^'+hex+'$'))||m.policy!=='approved-sources.'+m.policySha256+'.json')throw Error('Mietdaten-Freigabe');
   return {m,policy:await fetchJson(m.policy,m.policySha256)};
  })().catch(error=>{manifestPromise=null;throw error;});return manifestPromise;
 }
 async function lookup(stateCode,withPostal){
  if(!/^DE-[A-Z]{2}$/.test(stateCode)||!window.NICRentData?.createLookup)throw Error('Mietdaten-Modul');
  const cacheKey=stateCode+'|'+Boolean(withPostal);
  if(!snapshots.has(cacheKey))snapshots.set(cacheKey,(async()=>{const {m,policy}=await manifest();const item=m.states[stateCode];if(!item)return null;
    if(!validFile(item.sha256,new RegExp('^'+hex+'$'))||item.snapshot!==stateCode+'.'+item.sha256+'.json')throw Error('Mietdaten-Dateiname');
    const snapshot=await fetchJson(item.snapshot,item.sha256);
    // Geographic data are an independent licensed crosswalk. Join in memory,
    // not in a redistributed combination of different datasets.
    if(!validFile(item.geographySha256,new RegExp('^'+hex+'$'))||item.geography!==stateCode+'.geo.'+item.geographySha256+'.json')throw Error('PLZ-Dateiname');
    let geography=await fetchJson(item.geography,item.geographySha256);
    if(withPostal&&item.postal){if(!validFile(item.postalSha256,new RegExp('^'+hex+'$'))||item.postal!==stateCode+'.postal.'+item.postalSha256+'.json')throw Error('PLZ-Dateiname');const postal=await fetchJson(item.postal,item.postalSha256);geography={...geography,postalSourceId:postal.sourceId,postalAsOf:postal.asOf,postalCodes:postal.postalCodes};}
    return window.NICRentData.createLookup({...snapshot,geography},policy,{asOf:asOf()});
   })().catch(error=>{snapshots.delete(cacheKey);throw error;}));
  return snapshots.get(cacheKey);
 }
 // Shared, read-only regional reference for the settlement statistics. The
 // address never becomes a request parameter: only public, verified dataset
 // files are downloaded, and the postal lookup runs entirely in the browser.
 const stateByAgsPrefix={'01':'DE-SH','02':'DE-HH','03':'DE-NI','04':'DE-HB','05':'DE-NW','06':'DE-HE','07':'DE-RP','08':'DE-BW','09':'DE-BY','10':'DE-SL','11':'DE-BE','12':'DE-BB','13':'DE-MV','14':'DE-SN','15':'DE-ST','16':'DE-TH'};
 let postalIndexPromise=null;
 async function postalIndex(){
  if(!postalIndexPromise)postalIndexPromise=(async()=>{
   const {m}=await manifest();
   if(!validFile(m.postalDownloadSha256,new RegExp('^'+hex+'$'))||m.postalDownload!=='postal-crosswalk.'+m.postalDownloadSha256+'.json')return new Map();
   const data=await fetchJson(m.postalDownload,m.postalDownloadSha256);
   if(!Array.isArray(data?.postalCodes))throw Error('Mietdaten-PLZ-Zuordnung');
   return new Map(data.postalCodes.filter(row=>/^\d{5}$/.test(row.id)&&Array.isArray(row.municipalities)).map(row=>[row.id,[...new Set(row.municipalities.map(ags=>stateByAgsPrefix[String(ags).slice(0,2)]).filter(Boolean))]]));
  })().catch(error=>{postalIndexPromise=null;throw error;});
  return postalIndexPromise;
 }
 window.NICRegionalRentLookup=Object.freeze({
  async getQuote(postal,area,constructionYear){
   const code=String(postal??'').trim();
   if(!/^\d{5}$/.test(code))return {status:'missing_postal'};
   try{
    const index=await postalIndex(),states=index.get(code)||[];
    if(states.length!==1)return {status:states.length?'ambiguous_postal':'no_data'};
    const local=await lookup(states[0],true);
    if(!local)return {status:'no_data'};
    const request={metric:'asking',state:states[0],plz:code,stock:'existing_stock'};
    if(Number.isFinite(area)&&area>0)request.area=area;
    if(Number.isInteger(constructionYear)&&constructionYear>=1600&&constructionYear<=Number(asOf().slice(0,4)))request.constructionYear=constructionYear;
    const q=local.getQuote(request);
    if(q?.status!=='ok'||!Number.isFinite(q.value)||q.value<=0)return {status:'no_data'};
    return {status:'ok',quote:q,description:quoteDescription(q),postalDownload,postalAttributionUrl};
   }catch(_){return {status:'unavailable'};}
  }
 });
 const resultAmount=$('rentMarketRentResult'),resultRate=$('rentMarketRentSqm'),resultDetails=$('rentMarketResultDetails'),resultSummary=$('rentComparisonSummary');
 const eur=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
 function clearInputReference(){reference.hidden=true;reference.removeAttribute('aria-busy');reference.textContent='';}
 function clearQuote(){quote=null;note.hidden=true;clearInputReference();}
 function showReference(text){if(!autoMode){clearInputReference();return;}reference.textContent=text;reference.hidden=false;}
 function resetRegional(text){
  if(resultAmount)resultAmount.textContent='–';if(resultRate)resultRate.textContent='–';
  if(resultDetails)resultDetails.textContent=text;
  if(resultSummary){resultSummary.hidden=true;resultSummary.textContent='';}
 }
 function currentMarket(){
  const q=quote?.q;if(!q||!Number.isFinite(q.value)||q.value<=0)return null;
  const sqm=number(area.value);return {perSqm:q.value,monthly:sqm?Math.round(q.value*sqm):null};
 }
 function updateSummary(m){
  if(!resultSummary)return;
  const market=currentMarket(),own=Number(m?.coldRent),required=m?.breakEvenRent;
  if(!m?.purchase||!Number.isFinite(own)||own<=0||!Number.isFinite(required)){resultSummary.hidden=true;resultSummary.textContent='';return;}
  const pieces=[];
  if(market?.monthly!=null){
   const diff=Math.round(own-market.monthly);
   pieces.push(diff===0?'Deine Miete entspricht dem regionalen Richtwert.':'Deine Miete liegt '+eur(Math.abs(diff))+' '+(diff>0?'über':'unter')+' dem regionalen Richtwert.');
  }
  const shortfall=Math.round(required-own);
  pieces.push(shortfall>0?'Bis zum risikoangepassten Break-even fehlen '+eur(shortfall)+' pro Monat.':'Der risikoangepasste Break-even ist erreicht.');
  resultSummary.textContent=pieces.join(' ');resultSummary.hidden=false;
 }
 window.NICRentMarketResults={current:currentMarket,updateSummary};
 function quoteDescription(q){
  const level={state:'Bundesland',kreis:'Kreis',municipality:'Gemeinde',plz:'PLZ'}[q.geography?.level]||'Region';
  const name=q.geography?.name||state.value;
  const start=q.period?.start||q.period?.from||'';const end=q.period?.end||q.period?.to||'';const yr=typeof end==='string'&&end?end.slice(0,4):typeof start==='string'&&start?start.slice(0,4):'';
  const source=q.provenance?.sourceName||'Quelle nicht ausgewiesen';
  const type=q.metric==='asking'?'Angebotsmiete':q.metric==='contract'?'Neuvertragsmiete':'Bestandsmiete';
  const basis=q.statistic==='housing_stock_weighted_district_means'?'bestandsgewichteter Kreisrichtwert':q.statistic==='median_of_district_means'?'Median der Kreismittelwerte':q.statistic==='mean'?'Mittelwert':'Median';
  if(q.localMarket){
   const l=q.localMarket,dominant=l.components[0],localName=l.components.length===1?dominant.name:'gewichtete Teilmärkte';
   const range=l.min!==l.max?' · Teilmarktwerte: '+decimal(l.min)+'–'+decimal(l.max)+' €/m²':'';
   const stock=q.scope?.stock==='all'?' · Bestand/Neubau nicht getrennt':'';
   const named=l.components.slice(0,3).map(c=>c.name+' '+decimal(c.value)+' €/m²').join('; ')+(l.components.length>3?'; weitere Teilmärkte':'');
   const regionText='PLZ '+name+': '+decimal(q.value)+' €/m² (abgeleiteter Richtwert)';
   const geo=q.provenance?.geographySourceName||'amtliche Geodaten';
   const detail=regionText+range+' · '+type+' '+yr+stock+' · Teilmärkte: '+named+' · Quelle: '+source+' · Zuordnung: '+geo+' · '+l.weightMethod+' · '+(q.accuracy?.method||'')+' · Keine direkt erhobene PLZ-Miete.';
   const resultNote=type+' '+yr+' · '+localName+range+stock;
   return {detail,short:regionText+range+' · '+type+' '+yr,regionLabel:'PLZ '+name,period:yr,resultNote,source:source.includes('Investitionsbank Berlin')?'IBB Berlin':source.includes('Hamburger Mietwohnungsteilmärkte')?'Hamburger Teilmärkte':source};
  }
  const regionText=`${level} ${name}: ${decimal(q.value)} €/m² (${basis})`;
  let range='';const lo=q.quantiles?.p25,hi=q.quantiles?.p75;if(Number.isFinite(lo)&&Number.isFinite(hi))range=` · mittlere 50 %: ${decimal(lo)}–${decimal(hi)} €/m²`;
  const e=q.regionalExtent;const min=e?.min??e?.low,max=e?.max??e?.high;if(!range&&Number.isFinite(min)&&Number.isFinite(max)&&min!==max)range=` · Kreismittel: ${decimal(min)}–${decimal(max)} €/m²`;
  const postalAttribution=q.provenance?.postalSourceName?' · PLZ-Zuordnung: '+q.provenance.postalSourceName+' (ODbL 1.0, Stand '+(q.provenance.postalAsOf||'unbekannt')+')':'';
  const weightAttribution=q.provenance?.weightSourceName?' · Gewichtung: '+q.provenance.weightSourceName:'';
  const scopeText=!q.scope?.area&&!q.scope?.constructionYear?' · ohne Objektbewertung':'';
  const fallbackText=q.fallbackReason==='postal_geography_not_mapped'?' · PLZ nicht sicher zuordenbar':q.fallbackReason==='postal_geography_ambiguous'?' · PLZ mehreren Gebieten zugeordnet':'';
  const detail=`${regionText}${range} · ${type}${yr?' '+yr:''}${scopeText} · ${q.stale?'älterer Datenstand · ':''}Quelle: ${source}${weightAttribution}${postalAttribution}${fallbackText}`+(q.locationNotice?' · '+q.locationNotice:'');
  const short=regionText+range+' · '+type+(yr?' '+yr:'')+scopeText+fallbackText+(q.stale?' · älterer Datenstand':'')+(q.locationNotice?' · '+q.locationNotice:'');
  const resultNote=type+(yr?' '+yr:'')+range+scopeText+fallbackText+(q.stale?' · älterer Datenstand':'')+(q.locationNotice?' · '+q.locationNotice:'');
  return {detail,short,regionLabel:level+' '+name,period:yr,resultNote,source:source.includes('Deutschlandatlas HA26')?'Deutschlandatlas / BBSR':source};
 }
 function quoteDetail(q){return quoteDescription(q).detail;}
 function renderQuote(q,request){
  clearQuote();
  if(!q||q.status!=='ok'||!Number.isFinite(q.value)||q.value<=0){paintAmount(null);resetRegional('Für diesen Standort liegen keine belastbaren Mietdaten vor.');showReference('Für diesen Standort liegen keine belastbaren Mietdaten vor.');return;}
  quote={q,request};const info=quoteDescription(q);
  const market=currentMarket();
  if(resultAmount)resultAmount.textContent=market.monthly===null?'–':eur(market.monthly);
  if(resultRate)resultRate.textContent=decimal(q.value)+' €/m² · '+info.regionLabel;
  if(resultDetails)resultDetails.textContent=info.resultNote;
  // Source attribution remains available in the comparison and PDF also when
  // a manually entered rent takes over. The input field only shows the source
  // for the automatically prefilled rental orientation.
  if(autoMode&&market.monthly!==null)showReference('Quelle: '+info.source+(info.period?' · '+info.period:''));
  const details=document.createElement('details');details.className='rent-price-provenance';
  const summary=document.createElement('summary');summary.textContent='Quelle: '+info.source+' · Details';
  const attribution=document.createElement('div');attribution.className='rent-price-attribution';attribution.textContent=info.detail;
  details.append(summary,attribution);resultDetails?.append(details);
  if(q.localMarket){for(const [title,href] of [['Mietdatenquelle',q.provenance?.sourceUrl],['Mietdaten-Lizenz',q.provenance?.licenseUrl],['Geodaten-Lizenz',q.provenance?.geographyLicenseUrl],['Gebietszuordnung',q.localMarket.geometryUrl],['PLZ-Geometrien',q.localMarket.postalUrl],['Gewichte',q.localMarket.weightUrl]]){if(href){const a=document.createElement('a');a.textContent=title;a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.className='rent-price-data-link';attribution.append(' · ',a);}}}
  if(q.provenance?.postalSourceName&&postalDownload){const link=document.createElement('a');link.href=postalDownload;link.download='';link.textContent='PLZ-Datendownload';link.className='rent-price-data-link';const osm=document.createElement('a');osm.href='https://www.openstreetmap.org/copyright';osm.target='_blank';osm.rel='noopener noreferrer';osm.textContent='© OpenStreetMap / ODbL';osm.className='rent-price-data-link';attribution.append(' · ',link,' · ',osm);if(postalAttributionUrl){const license=document.createElement('a');license.href=postalAttributionUrl;license.textContent='PLZ-Lizenz & Quellen';license.target='_blank';license.rel='noopener noreferrer';license.className='rent-price-data-link';attribution.append(' · ',license);}}
  paintAmount(q);updateSummary(window.rentalCalculation?.());
 }
 async function refresh(){
  if(!isRentRoute())return;
  const seq=++serial;const code=places[state.value]?.[0];if(!code){clearQuote();paintAmount(null);resetRegional('Bundesland wählen');return;}
  const postal=String(plz.value||'').trim(),completePostal=/^\d{5}$/.test(postal);
  const request={metric:'asking',state:code,stock:'existing_stock'};if(completePostal)request.plz=postal;
  const sqm=number(area.value),y=number(year.value);if(sqm)request.area=sqm;if(y&&Number.isInteger(y)&&y>=1600&&y<=Number(asOf().slice(0,4))+5)request.constructionYear=y;
  try{const local=await lookup(code,completePostal);if(seq!==serial||!isRentRoute())return;let q=local?.getQuote(request);
   // Invalid, cross-state or unmapped PLZ: retain the selected state's estimate
   // without relabeling it as a PLZ estimate. Never change the tax state.
   if(completePostal&&q?.status!=='ok'){const stateRequest={...request};delete stateRequest.plz;const fallback=local?.getQuote(stateRequest);if(fallback?.status==='ok')q={...fallback,locationNotice:'PLZ hier nicht eindeutig zuordenbar – Bundesland-Richtwert'};}
   else if(postal&&!completePostal&&q?.status==='ok')q={...q,locationNotice:'PLZ noch unvollständig – Bundesland-Richtwert'};
   renderQuote(q,request);}catch(_){if(seq===serial&&isRentRoute()){clearQuote();paintAmount(null);resetRegional('Mietdaten derzeit nicht verfügbar.');showReference('Mietdaten derzeit nicht verfügbar. Eigene Miete eingeben.');}}
 }
 function schedule(){
  if(!isRentRoute())return;
  const key=JSON.stringify([state.value,String(plz.value||'').trim(),number(area.value),number(year.value)]);
  if(key===lastKey)return;lastKey=key;clearTimeout(timer);serial++;
  quote=null;clearInputReference();resetRegional('Mietdaten werden aktualisiert …');
  // Never leave an automatic rent calculated for a different property in use
  // while a new state/postcode/area is being resolved.
  if(autoMode){writeAutomatic(0,'');noteText.textContent='(Regionaler Mietrichtwert wird aktualisiert)';note.hidden=false;}
  // Don't collapse a currently displayed hint during input blur; collapsing
  // moved the location field underneath the actual pointer click.
  timer=setTimeout(refresh,100);
 }
 plz.addEventListener('input',schedule);
 state.addEventListener('change',schedule);
 [area,year].forEach(el=>{el.addEventListener('input',schedule);el.addEventListener('change',schedule);});
 rent.addEventListener('input',()=>{if(applying)return;setMode(false);rent.removeAttribute('data-nic-estimate');try{localStorage.removeItem(ACCEPTED);}catch(_){}clearInputReference();paintAmount(quote?.q||null);updateSummary(window.rentalCalculation?.());});
 window.NICRentPriceReference=()=>{try{const accepted=readReference();if(accepted&&accepted.amount===number(rent.value)&&typeof accepted.detail==='string'&&accepted.detail.length<1500)return (accepted.mode==='auto'?'Automatisch angesetzter regionaler Mietrichtwert (keine bestätigte Vertragsmiete): ':'Übernommener regionaler Mietvorschlag (keine bestätigte Vertragsmiete): ')+accepted.detail; if(quote)return 'Regionale Marktorientierung, keine individuelle Bewertung oder bestätigte Vertragsmiete: '+quoteDetail(quote.q);}catch(_){}return '';};
 window.addEventListener('nic-route-changed',()=>{if(isRentRoute())schedule();else{serial++;lastKey=null;clearTimeout(timer);}});
 window.addEventListener('nic-rent-reset',()=>{setMode(true);rent.removeAttribute('data-nic-estimate');lastKey=null;schedule();});
 if(isRentRoute())schedule();
})();

(() => {
 'use strict';
 const house=document.getElementById('rentHousegeld'),nonAlloc=document.getElementById('rentNonAlloc'),status=document.getElementById('rentNonAllocStatus');if(!house||!nonAlloc||!status)return;
 const key='ff_rent_nonalloc_source';let autoWrite=false,mode=null;
 function number(value){let s=String(value??'').trim().replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else s=s.replace(',','.');const n=Number(s);return Number.isFinite(n)&&n>=0?n:0;}
 try{mode=localStorage.getItem(key);if(!mode&&number(house.value)>0&&localStorage.getItem('ff_rent_rentNonAlloc')!==null)mode='manual';}catch(_){}
 function setMode(value){mode=value;try{localStorage.setItem(key,value);}catch(_){}paint();}
 function paint(){const marked=mode==='auto'&&number(house.value)>0;nonAlloc.toggleAttribute('data-nic-estimate',marked);status.hidden=!marked;status.textContent=marked?'Kalkulatorischer Vorschlag: 40 % inkl. Rücklage. Nicht doppelt ansetzen.':'';}
 house.addEventListener('input',()=>{if(mode==='manual')return;const total=number(house.value);const suggested=Math.round(total*40)/100;autoWrite=true;try{nonAlloc.value=suggested>0?String(suggested):'';setMode('auto');nonAlloc.dispatchEvent(new Event('input',{bubbles:true}));nonAlloc.dispatchEvent(new Event('change',{bubbles:true}));}finally{autoWrite=false;}});
 nonAlloc.addEventListener('input',()=>{if(!autoWrite)setMode('manual');});
 window.addEventListener('nic-rent-reset',()=>{mode=null;paint();});
 window.NICRentHousegeldReference=()=>mode==='auto'&&number(house.value)>0&&Math.abs(number(nonAlloc.value)-Math.round(number(house.value)*40)/100)<0.005;
 paint();
})();
