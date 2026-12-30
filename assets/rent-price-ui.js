/* Rental-price hints are optional; a grey suggestion is never a calculation
   input until the user expressly accepts it or enters a value. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const state=$('rentState'),plz=$('rentPostalCode');
 const area=$('rentArea'),year=$('rentBuildYear'),rent=$('rentColdRent'),note=$('rentPriceSuggestionNote'),noteText=$('rentPriceSuggestionText'),use=$('rentPriceUse'),reference=$('rentMarketReference');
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
 if(!state||!plz||!area||!year||!rent||!note||!noteText||!use||!reference)return;
 const script=document.currentScript;
 const base=script?.src?new URL('rent-data/',script.src):null;
 const snapshots=new Map(),ACCEPTED='ff_rent_price_reference';let manifestPromise=null,serial=0,timer=null,quote=null,applying=false,postalDownload=null,postalAttributionUrl=null,lastKey=null;
 const moneyFormat=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
 const monthlyFormat=new Intl.NumberFormat('de-DE',{maximumFractionDigits:0});
 const asOf=()=>new Date().toISOString().slice(0,10);
 const isRentRoute=()=>window.NICCalculators?.active==='rent'||document.documentElement.dataset.nicPage==='rent';
 const number=value=>{let s=String(value??'').trim().replace(/\s/g,'');if(s.includes(',')&&s.includes('.'))s=s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else s=s.replace(',','.');const n=Number(s);return Number.isFinite(n)&&n>0?n:null;};
 const decimal=n=>moneyFormat.format(n);
 const monthly=n=>monthlyFormat.format(Math.round(n));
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
 function clearQuote(){quote=null;rent.placeholder='';note.hidden=true;use.hidden=true;use.disabled=false;reference.hidden=true;reference.removeAttribute('aria-busy');reference.textContent='';}
 function showReference(text){reference.textContent=text;reference.hidden=false;}
 function quoteDescription(q){
  const level={state:'Bundesland',kreis:'Kreis',municipality:'Gemeinde',plz:'PLZ'}[q.geography?.level]||'Region';
  const name=q.geography?.name||state.value;
  const start=q.period?.start||q.period?.from||'';const end=q.period?.end||q.period?.to||'';const yr=typeof end==='string'&&end?end.slice(0,4):typeof start==='string'&&start?start.slice(0,4):'';
  const source=q.provenance?.sourceName||'Quelle nicht ausgewiesen';
  const type=q.metric==='asking'?'Angebotsmiete':q.metric==='contract'?'Neuvertragsmiete':'Bestandsmiete';
  const basis=q.statistic==='housing_stock_weighted_district_means'?'bestandsgewichteter Kreisrichtwert':q.statistic==='median_of_district_means'?'Median der Kreismittelwerte':q.statistic==='mean'?'Mittelwert':'Median';
  const regionText=`${level} ${name}: ${decimal(q.value)} €/m² (${basis})`;
  let range='';const lo=q.quantiles?.p25,hi=q.quantiles?.p75;if(Number.isFinite(lo)&&Number.isFinite(hi))range=` · mittlere 50 %: ${decimal(lo)}–${decimal(hi)} €/m²`;
  const e=q.regionalExtent;const min=e?.min??e?.low,max=e?.max??e?.high;if(!range&&Number.isFinite(min)&&Number.isFinite(max)&&min!==max)range=` · Kreismittel: ${decimal(min)}–${decimal(max)} €/m²`;
  const postalAttribution=q.provenance?.postalSourceName?' · PLZ-Zuordnung: '+q.provenance.postalSourceName+' (ODbL 1.0, Stand '+(q.provenance.postalAsOf||'unbekannt')+')':'';
  const weightAttribution=q.provenance?.weightSourceName?' · Gewichtung: '+q.provenance.weightSourceName:'';
  const scopeText=!q.scope?.area&&!q.scope?.constructionYear?' · ohne Objektbewertung':'';
  const fallbackText=q.fallbackReason==='postal_geography_not_mapped'?' · PLZ nicht sicher zuordenbar':q.fallbackReason==='postal_geography_ambiguous'?' · PLZ mehreren Gebieten zugeordnet':'';
  const detail=`${regionText}${range} · ${type}${yr?' '+yr:''}${scopeText} · ${q.stale?'älterer Datenstand · ':''}Quelle: ${source}${weightAttribution}${postalAttribution}${fallbackText}`+(q.locationNotice?' · '+q.locationNotice:'');
  const short=regionText+range+' · '+type+(yr?' '+yr:'')+scopeText+fallbackText+(q.stale?' · älterer Datenstand':'')+(q.locationNotice?' · '+q.locationNotice:'');
  return {detail,short,source:source.includes('Deutschlandatlas HA26')?'Deutschlandatlas / BBSR':source};
 }
 function quoteDetail(q){return quoteDescription(q).detail;}
 function renderQuote(q,request){
  clearQuote();
  if(!q||q.status!=='ok'||!Number.isFinite(q.value)||q.value<=0){showReference('Für diesen Standort liegen keine belastbaren Mietdaten vor.');return;}
  quote={q,request};const info=quoteDescription(q);showReference(info.short);
  // A concise reference fits the existing field; complete provenance and
  // license information remain available on demand, and the PDF retains them.
  const details=document.createElement('details');details.className='rent-price-provenance';
  const summary=document.createElement('summary');summary.textContent='Quelle: '+info.source+' · Details';
  const attribution=document.createElement('div');attribution.className='rent-price-attribution';attribution.textContent=info.detail;
  details.append(summary,attribution);reference.append(details);
  if(q.provenance?.postalSourceName&&postalDownload){const link=document.createElement('a');link.href=postalDownload;link.download='';link.textContent='PLZ-Datendownload';link.className='rent-price-data-link';const osm=document.createElement('a');osm.href='https://www.openstreetmap.org/copyright';osm.target='_blank';osm.rel='noopener noreferrer';osm.textContent='© OpenStreetMap / ODbL';osm.className='rent-price-data-link';attribution.append(' · ',link,' · ',osm);if(postalAttributionUrl){const license=document.createElement('a');license.href=postalAttributionUrl;license.textContent='PLZ-Lizenz & Quellen';license.target='_blank';license.rel='noopener noreferrer';license.className='rent-price-data-link';attribution.append(' · ',license);}}
  const sqm=number(area.value);if(!sqm)return;
  const proposal=Math.round(q.value*sqm);if(proposal<=0)return;
  const manual=number(rent.value);
  // Placeholder remains visually grey and has no calculation effect. Existing
  // manually entered rent is never replaced by a lookup or changed area.
  if(!String(rent.value||'').trim()||String(rent.value).trim()==='0'){
   rent.placeholder=monthly(proposal);noteText.textContent='Kalkulatorischer Vorschlag';note.hidden=false;use.hidden=false;
  }else if(manual){const diff=manual/sqm-q.value;noteText.textContent=Math.abs(diff)<0.005?'Entspricht dem Richtwert':decimal(Math.abs(diff))+' €/m² '+(diff<0?'unter':'über')+' dem Richtwert';note.hidden=false;}
 }
 async function refresh(){
  if(!isRentRoute())return;
  const seq=++serial;const code=places[state.value]?.[0];if(!code){clearQuote();return;}
  const postal=String(plz.value||'').trim(),completePostal=/^\d{5}$/.test(postal);
  const request={metric:'asking',state:code,stock:'existing_stock'};if(completePostal)request.plz=postal;
  const sqm=number(area.value),y=number(year.value);if(sqm)request.area=sqm;if(y&&Number.isInteger(y)&&y>=1600&&y<=Number(asOf().slice(0,4))+5)request.constructionYear=y;
  try{const local=await lookup(code,completePostal);if(seq!==serial||!isRentRoute())return;let q=local?.getQuote(request);
   // Invalid, cross-state or unmapped PLZ: retain the selected state's estimate
   // without relabeling it as a PLZ estimate. Never change the tax state.
   if(completePostal&&q?.status!=='ok'){const stateRequest={...request};delete stateRequest.plz;const fallback=local?.getQuote(stateRequest);if(fallback?.status==='ok')q={...fallback,locationNotice:'PLZ hier nicht eindeutig zuordenbar – Bundesland-Richtwert'};}
   else if(postal&&!completePostal&&q?.status==='ok')q={...q,locationNotice:'PLZ noch unvollständig – Bundesland-Richtwert'};
   renderQuote(q,request);}catch(_){if(seq===serial&&isRentRoute()){clearQuote();showReference('Mietdaten derzeit nicht verfügbar. Eigene Miete eingeben.');}}
 }
 function schedule(){
  const key=JSON.stringify([state.value,String(plz.value||'').trim(),number(area.value),number(year.value)]);
  if(key===lastKey)return;lastKey=key;clearTimeout(timer);serial++;
  quote=null;rent.placeholder='';use.disabled=true;reference.setAttribute('aria-busy','true');
  // Don't collapse a currently displayed hint during input blur; collapsing
  // moved the location field underneath the actual pointer click.
  timer=setTimeout(refresh,100);
 }
 plz.addEventListener('input',schedule);
 state.addEventListener('change',schedule);
 [area,year].forEach(el=>{el.addEventListener('input',schedule);el.addEventListener('change',schedule);});
 rent.addEventListener('input',()=>{if(!applying){try{localStorage.removeItem(ACCEPTED);}catch(_){}}if(quote)renderQuote(quote.q,quote.request);});
 use.addEventListener('click',()=>{const sqm=number(area.value);if(!quote||!sqm||number(rent.value))return;const detail=quoteDetail(quote.q);const amount=Math.round(quote.q.value*sqm);applying=true;try{rent.value=String(amount);try{localStorage.setItem(ACCEPTED,JSON.stringify({amount,detail}));}catch(_){}rent.dispatchEvent(new Event('input',{bubbles:true}));rent.dispatchEvent(new Event('change',{bubbles:true}));}finally{applying=false;}});
 window.NICRentPriceReference=()=>{try{const accepted=JSON.parse(localStorage.getItem(ACCEPTED)||'null');if(accepted&&accepted.amount===number(rent.value)&&typeof accepted.detail==='string'&&accepted.detail.length<1500)return 'Übernommener regionaler Mietvorschlag (keine bestätigte Vertragsmiete): '+accepted.detail; if(quote)return 'Regionale Marktorientierung, keine individuelle Bewertung oder bestätigte Vertragsmiete: '+quoteDetail(quote.q);}catch(_){}return '';};
 window.addEventListener('nic-route-changed',()=>{if(isRentRoute())schedule();else{serial++;lastKey=null;clearTimeout(timer);}});
 window.addEventListener('nic-rent-reset',()=>{lastKey=null;schedule();});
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
