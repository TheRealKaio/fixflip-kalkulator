(function(){
'use strict';
const C=window.NICStatsCore,S=window.NICSettings;if(!C||!S)return;
const STORAGE='nic_statistics_v1',CONSENT='nic_statistics_consent_v1';
const BUDGET_WINDOW_DB='nic_budget_statistics_window_v1',BUDGET_WINDOW_MS=86400000;
let started=false,section='website',calculator=null,pageLogged=false,lastCalculator=null,pending=null,debounce=null,googleStarted=false;
const configured=new Set(),snapshots={};
const environment={...C.detectDevice(navigator),source:C.source(document.referrer,location.href)};
function readConsent(){try{const s=JSON.parse(localStorage.getItem(CONSENT));return s&&Date.now()-s.at<180*86400000&&['granted','denied'].includes(s.status)?s.status:null;}catch(_){return null;}}
function hasBudgetConsent(){try{return readConsent()==='granted'&&JSON.parse(localStorage.getItem(CONSENT))?.budgetValues===true;}catch(_){return false;}}
// IndexedDB's read/write transaction serializes allocation across same-origin
// tabs. No account identifier, IP, device fingerprint or financial value is
// used/stored in this short-lived browser token. If storage is unavailable,
// omit the detailed sample rather than create an undeduplicated record.
function budgetWindow(){
 return new Promise(resolve=>{
  let request;try{request=indexedDB.open(BUDGET_WINDOW_DB,1);}catch(_){resolve(null);return;}
  request.onupgradeneeded=()=>request.result.createObjectStore('windows');
  request.onerror=()=>resolve(null);request.onblocked=()=>resolve(null);
  request.onsuccess=()=>{
   const db=request.result;db.onversionchange=()=>db.close();let result=null;
   try{
    const tx=db.transaction('windows','readwrite'),store=tx.objectStore('windows');
    tx.oncomplete=()=>{db.close();resolve(result);};tx.onabort=tx.onerror=()=>{db.close();resolve(null);};
    const get=store.get('budget');
    get.onsuccess=()=>{
     if(!hasBudgetConsent()){store.delete('budget');return;}
     const now=Date.now();let state=get.result;
     if(!state||!Number.isSafeInteger(state.expiresAt)||state.expiresAt<=now||state.expiresAt>now+BUDGET_WINDOW_MS||!(/^[a-f0-9]{32}$/).test(state.token)||!Number.isSafeInteger(state.sequence)||state.sequence<0){
      const token=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      state={token,expiresAt:now+BUDGET_WINDOW_MS,sequence:0};
     }
     state.sequence++;store.put(state,'budget');result={budgetWindow:state.token,budgetSequence:state.sequence};
    };
   }catch(_){db.close();resolve(null);}
  };
 });
}
function clearBudgetWindow(){try{indexedDB.deleteDatabase(BUDGET_WINDOW_DB);}catch(_){}}
function budgetValues(){
 if(!hasBudgetConsent()||typeof window.budgetModel!=='function')return null;
 try{const m=window.budgetModel(),adults=Number(document.getElementById('budgetAdults')?.value),children=Number(document.getElementById('budgetChildren')?.value);
  const values={income:Math.round(m.income/100)*100,expenses:Math.round(m.expenses/100)*100,loan:Math.round(m.loan/1000)*1000,adults,children};
  return m.net>0&&Object.values(values).every(Number.isSafeInteger)&&values.income>=0&&values.income<=1000000&&values.expenses>=0&&values.expenses<=1000000&&values.loan>=0&&values.loan<=100000000&&adults>=1&&adults<=4&&children>=0&&children<=5?values:null;
 }catch(_){return null;}
}
function readData(){try{const s=JSON.parse(localStorage.getItem(STORAGE));return s?.version===1&&s.days?s:C.empty();}catch(_){return C.empty();}}
function tagFor(key){const m=S.current?.meta;return m?.[key]?.googleTag||m?.website?.googleTag||'';}
function campaign(){const params=new URL(location.href).searchParams,result={};for(const [key,target] of [['utm_source','campaign_source'],['utm_medium','campaign_medium']]){const value=params.get(key);if(value&&/^[a-zA-Z0-9_.-]{1,48}$/.test(value))result[target]=value;}return result;}
function googleTag(key){
 const id=tagFor(key);if(!id||readConsent()!=='granted')return null;
 if(!googleStarted){
  googleStarted=true;window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
  window.gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  window.gtag('js',new Date());const script=document.createElement('script');script.id='nic-google-tag';script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);document.head.append(script);
 }
 window['ga-disable-'+id]=false;
 if(!configured.has(id)){const path=S.pages.find(p=>p[0]===key)?.[2]||(key==='settlement'?'nebenkostenabrechnung/':'');window.gtag('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:new URL(path,S.ROOT).href,page_referrer:cleanReferrer(),...campaign()});configured.add(id);}
 return id;
}
function cleanReferrer(){try{return new URL(document.referrer).origin+'/';}catch(_){return '';}}
function track(type,which=calculator,options={}){
 if(!started||readConsent()!=='granted'||!Object.hasOwn(C.EVENTS,type))return false;
 const currentSection=section;
 const demo=window.NICDemo;
 if(demo){
  demo.init().then(()=>{
   if((currentSection!=='settlement'||!demo.active)&&window.NICAccess?.user?.role!=='admin'&&readConsent()==='granted')recordEvent(type,which,options,currentSection);
  }).catch(()=>{});
  return true;
 }
 return recordEvent(type,which,options,currentSection);
}
function recordEvent(type,which,options,section){
 const calc=C.CALCULATORS.includes(which)?which:null,key=calc||section;
 try{const data=C.record(readData(),type,calc,environment);localStorage.setItem(STORAGE,JSON.stringify(data));window.dispatchEvent(new Event('nic:statistics-updated'));}catch(_){/* Statistics must never interrupt a calculation or PDF. */}
 try{const event={event:type,section:C.SECTIONS.includes(section)?section:(calc==='finance'?'flip':key),calculator:calc};if(type==='page_view')Object.assign(event,{device:environment.device,system:environment.os,source:environment.source});
  (async()=>{
   if(type==='calculate'&&calc==='budget'&&options.budget&&hasBudgetConsent()){
    const window=await budgetWindow();
    if(window&&hasBudgetConsent())Object.assign(event,{budget:options.budget,budgetConsent:true,...window});
   }
   if(readConsent()==='granted')await window.NICAccess?.recordStatistics(event);
  })().catch(()=>{});
 }catch(_){/* Global statistics are optional and must not interrupt calculator actions. */}
 try{const id=googleTag(key);if(id){const path=S.pages.find(p=>p[0]===key)?.[2]||(key==='settlement'?'nebenkostenabrechnung/':'');window.gtag('event',C.EVENTS[type],{send_to:id,page_location:new URL(path,S.ROOT).href,page_title:S.pageMeta(S.current,key).title,page_referrer:cleanReferrer(),calculator_id:calc||'none',method:['save','share_fallback','web_share'].includes(options.method)?options.method:undefined});}}catch(_){/* Tag blockers do not affect calculator behavior. */}
 return true;
}
function rootFor(key){return key==='finance'?(document.querySelector('.app main')||document.body):document.getElementById(key==='rent'?'rentSection':key==='budget'?'budgetSection':'dealCalculatorContent');}
function fingerprint(key){const root=rootFor(key);return root?Array.from(root.querySelectorAll('input,select,textarea')).filter(el=>!el.readOnly&&el.type!=='hidden').map(el=>el.id+':'+(el.type==='checkbox'?el.checked:el.value)).join('|'):'';}
function validCalculation(key){const id=key==='budget'?'budgetNetIncome':key==='rent'?'rentPurchase':key==='finance'?'loan':'purchase';const v=document.getElementById(id)?.value||'';return Number(v.replace(/\s/g,'').replace(/\./g,'').replace(',','.'))>0;}
function flush(){
 clearTimeout(debounce);debounce=null;const change=pending;pending=null;if(!change||readConsent()!=='granted')return;
 const {key,value,valid,budget}=change;if(value!==snapshots[key]&&valid){snapshots[key]=value;track('calculate',key,key==='budget'?{budget}:{});}
}
function schedule(key){if(!C.CALCULATORS.includes(key)||readConsent()!=='granted')return;const valid=validCalculation(key);pending={key,value:fingerprint(key),valid,budget:key==='budget'&&valid?budgetValues():null};clearTimeout(debounce);debounce=setTimeout(flush,900);}
function begin(){
 if(!started||readConsent()!=='granted')return;
 if(!pageLogged){pageLogged=true;track('page_view',calculator||(C.CALCULATORS.includes(section)?section:null));}
 if(calculator&&calculator!==lastCalculator){lastCalculator=calculator;snapshots[calculator]=fingerprint(calculator);track('calculator_use',calculator);}
}
function start(info){if(started)return;section=C.SECTIONS.includes(info.section)?info.section:'website';calculator=info.calculator!=='settlement'&&C.CALCULATORS.includes(info.calculator)?info.calculator:null;started=true;begin();addConsentControl();if(!readConsent()||(calculator==='budget'&&readConsent()==='granted'&&!hasBudgetConsent()))openConsent();}
function changeSection(key){if(!started)return;flush();if(!C.SECTIONS.includes(key))return;section=key;calculator=key!=='settlement'&&C.CALCULATORS.includes(key)?key:null;begin();if(calculator==='budget'&&readConsent()==='granted'&&!hasBudgetConsent())openConsent();}
function setConsent(value){
 const next=value==='granted'?'granted':'denied';
 try{localStorage.setItem(CONSENT,JSON.stringify({status:next,at:Date.now(),budgetValues:next==='granted'}));}catch(_){document.getElementById('nicConsentStatus').textContent='Die Auswahl konnte nicht gespeichert werden. Es wird keine Statistik erfasst.';return;}
 const dialog=document.getElementById('nicConsentDialog');dialog?.close();
 if(next==='granted'){begin();}else{clearTimeout(debounce);pending=null;clearBudgetWindow();for(const id of configured)window['ga-disable-'+id]=true;if(googleStarted){window.gtag?.('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});location.reload();}}
}
function openConsent(){let dialog=document.getElementById('nicConsentDialog');if(!dialog){
 dialog=document.createElement('dialog');dialog.id='nicConsentDialog';dialog.className='nic-consent';dialog.setAttribute('aria-labelledby','nicConsentTitle');
 const title=document.createElement('h2');title.id='nicConsentTitle';title.textContent='Cookies zustimmen';
 const body=document.createElement('p');body.textContent='Du hast die Wahl: Unsere Kalkulatoren funktionieren auch ohne optionale Statistik. Mit „Zustimmen“ erlaubst du, Nutzungszahlen in zusammengefasster Form auf unserem Server zu speichern. Erfasst werden Seiten- und Rechneraufrufe, Berechnungen, PDF-Downloads und Teilen-Aktionen sowie bei Seitenaufrufen Geräteart, Betriebssystem und erkennbare Herkunft. Außer den nachfolgend beschriebenen gerundeten Budgetwerten werden keine Finanz- oder Objektdaten erfasst.';
 const googleInfo=document.createElement('p');googleInfo.textContent='Sofern Google Analytics eingerichtet ist, werden diese Nutzungsdaten nach deiner Zustimmung auch von Google verarbeitet. Dabei können Online-Kennungen und Länderinformationen verarbeitet und Daten in die USA übermittelt werden. Deine eingegebenen Finanz- und Objektdaten werden nicht an Google übermittelt.';
 const hint=document.createElement('p');hint.className='nic-consent-hint';hint.textContent='Mit „Ablehnen“ bleiben die optionale Statistik und Google Analytics ausgeschaltet. Deine Auswahl merken wir bis zu 180 Tage. Du kannst deine Einwilligung jederzeit unten über „Cookie-Hinweis“ mit Wirkung für die Zukunft widerrufen oder ändern.';
 const budgetInfo=document.createElement('p');budgetInfo.id='nicBudgetConsentInfo';budgetInfo.textContent=S.budgetStatisticsNotice;
 const actions=document.createElement('div');actions.className='nic-consent-actions';for(const [value,label] of [['granted','Zustimmen'],['denied','Ablehnen']]){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.consentChoice=value;if(value==='granted')b.autofocus=true;b.addEventListener('click',()=>setConsent(value));actions.append(b);}const status=document.createElement('p');status.id='nicConsentStatus';status.setAttribute('role','status');dialog.append(title,body,googleInfo,hint,budgetInfo,actions,status);document.body.append(dialog);
 }if(window.NICSettings?.current?.legal?.['cookie-hinweis']){let custom=dialog.querySelector('.nic-cookie-custom');if(!custom){custom=document.createElement('div');custom.className='nic-cookie-custom';dialog.querySelector('#nicConsentTitle').after(custom);for(const p of dialog.querySelectorAll(':scope > p:not([role]):not(#nicBudgetConsentInfo)'))p.hidden=true;}custom.replaceChildren(window.NICSettings.legalFragment(window.NICSettings.current.legal['cookie-hinweis'],window.NICSettings.current));}if(!dialog.open){dialog.showModal();dialog.querySelector('[data-consent-choice="granted"]')?.focus();}}
function addConsentControl(){const footer=document.querySelector('.app>.footer-note')||document.querySelector('.app>.nic-shared-footer')||document.querySelector('.nic-shared-footer')||document.querySelector('.footer-note')||document.querySelector('.public-footer');if(!footer||document.getElementById('nicConsentSettings'))return;const b=document.createElement('button');b.id='nicConsentSettings';b.type='button';b.className='nic-consent-settings';b.textContent='Cookie-Hinweis';b.addEventListener('click',openConsent);const legal=footer.querySelector('.footer-legal-links');const disclaimer=legal?.querySelector('[data-legal-placeholder="haftungsausschluss"]');if(legal&&disclaimer){const separator=document.createElement('span');separator.className='nic-consent-separator';separator.setAttribute('aria-hidden','true');separator.textContent='·';disclaimer.insertAdjacentElement('afterend',separator);separator.insertAdjacentElement('afterend',b);}else footer.append(b);}
document.addEventListener('input',e=>{if(!e.isTrusted||e.target.matches('[name="dealType"], [readonly]'))return;const root=e.target.closest('#budgetSection,#rentSection,#dealCalculatorContent,.app main');if(root&&(calculator||location.pathname.replace(/\/+$/,'').endsWith('/finanzierungsrechner')))schedule(calculator||'finance');});
document.addEventListener('change',e=>{if(!e.isTrusted||e.target.matches('[name="dealType"], [readonly]'))return;const root=e.target.closest('#budgetSection,#rentSection,#dealCalculatorContent,.app main');if(root&&(calculator||location.pathname.replace(/\/+$/,'').endsWith('/finanzierungsrechner')))schedule(calculator||'finance');});
document.addEventListener('click',e=>{if(!e.isTrusted)return;if(e.target.closest('#savePdf,#sharePdf'))flush();if(e.target.closest('#budgetApplySuggestions,#ownImportBudgetValues,#applyTradeSuggestions,#rentApplyTradeSuggestions,#saveTrades,#rentSaveTrades,[data-vk-source]')){const key=calculator;setTimeout(()=>schedule(key),0);}},true);
// Some calculator currency fields replace native input events with synthetic
// formatting events. Capture the user's actual interaction, not the synthetic
// event: defer until the calculator has committed its value and reuse the same
// fingerprint/debounce, so no additional calculation is counted.
function budgetInteraction(e){if(!e.isTrusted||readConsent()!=='granted'||calculator!=='budget'||!e.target.matches?.('#budgetSection input:not([readonly]):not([type=hidden]),#budgetSection select'))return;if(e.type==='keydown'&&(!(['Backspace','Delete','ArrowUp','ArrowDown'].includes(e.key)||e.key.length===1)||e.ctrlKey||e.metaKey||e.altKey))return;setTimeout(()=>{if(calculator==='budget')schedule('budget');},0);}
const budgetFocusValues=new WeakMap();
document.addEventListener('focusin',e=>{if(e.isTrusted&&readConsent()==='granted'&&calculator==='budget'&&e.target.matches?.('#budgetSection input:not([readonly]):not([type=hidden]),#budgetSection select'))budgetFocusValues.set(e.target,e.target.value);},true);
document.addEventListener('focusout',e=>{if(budgetFocusValues.has(e.target)){const old=budgetFocusValues.get(e.target);budgetFocusValues.delete(e.target);if(old!==e.target.value)budgetInteraction(e);}},true);
for(const type of ['keydown','paste','beforeinput','pointerup'])document.addEventListener(type,e=>{if(type!=='pointerup'||e.target.matches?.('input[type=range]'))budgetInteraction(e);},true);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
window.addEventListener('storage',e=>{if(e.key===CONSENT){if(readConsent()==='granted')begin();else if(googleStarted)location.reload();}});
window.NICAnalytics={start,changeSection,track,flush,readConsent,hasBudgetConsent,openConsent,STORAGE,CONSENT};
})();
