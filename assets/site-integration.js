(function(){
'use strict';
const S=window.NICSettings;if(!S)return;
const page=document.documentElement.dataset.nicPage||'website';
let activePage=page;
const isContentPage=()=>['settlement','prices','why','immobilien-abc','about','contact','login'].includes(document.documentElement.dataset.nicPage);
function company(s){if(/\/impressum\/?$/.test(location.pathname)&&!document.getElementById('heroTitle')){location.replace(new URL('#impressum',S.ROOT).href);return;}const root=document.getElementById('companyContent');if(!root)return;root.replaceChildren();const parts=S.imprint(s);if(!parts.length){const p=document.createElement('p');p.textContent='Die Anbieterangaben wurden noch nicht hinterlegt.';root.append(p);return;}for(const {label,value} of parts){const h=document.createElement('h2');h.textContent=label;const p=document.createElement('p');p.textContent=value;root.append(h,p);}}
// Informational pages are prerendered from bundled settings. Keep About Us in sync
// with the latest published/admin content after the asynchronous settings load.
let renderedAboutDescription=null;
function syncAboutContent(s){
 if(document.documentElement.dataset.nicPage!=='about')return;
 const container=document.querySelector('main.nic-content-main > article.nic-content-card > div');
 if(!container)return;
 const description=String(s.content?.about?.description||'');
 if(description===renderedAboutDescription)return;
 container.replaceChildren(S.contentFragment(description,s));
 renderedAboutDescription=description;
}

function syncSettlementContent(s){
 if(document.documentElement.dataset.nicPage!=='settlement')return;
 const article=document.querySelector('main.nic-content-main > article.nic-content-card')||document.getElementById('nicContentView');
 if(!article)return;
 const data=s.content?.settlement||{},signature=JSON.stringify([data.boxTitle,data.description]);
 if(article.dataset.nicSettlementSignature===signature)return;
 const title=document.createElement('h2');title.textContent=data.boxTitle||data.title||'Mieterabrechnung';
 article.replaceChildren(title,S.contentFragment(String(data.description||''),s));
 article.dataset.nicSettlementSignature=signature;
}

function apply(){if(!S.current)return;S.apply(S.current,activePage);syncAboutContent(S.current);syncSettlementContent(S.current);syncCalculatorMenu();window.NICShell?.refresh(S.current);company(S.current);if(adminOpen)document.title=(location.hash==='#account'?'Deine Nutzerdaten':'Admin-Bereich')+' | Neustart ImmoCheck';window.NICLegal?.refresh();}
// A single route-based selection for every navigation card, including financing.
function syncCalculatorMenu(){
 S.syncCalculatorMenu(activePage);
}

function modePage(){if(document.getElementById('dealTypeRent')?.getAttribute('aria-pressed')==='true')return 'rent';return document.querySelector('input[name="dealType"]:checked')?.value||'budget';}
function updateMode(){if(document.body.classList.contains('nic-home-active')||document.body.classList.contains('nic-content-active'))return;activePage=modePage();try{localStorage.setItem('nic_last_calculator_v1',activePage);}catch(_){}const path=S.pages.find(p=>p[0]===activePage)?.[2],accountRoute=/^#(?:admin(?:-|$)|account$)/.test(location.hash);if(path!==undefined&&!isContentPage()&&!accountRoute)history.replaceState(null,'',new URL(path,S.ROOT).pathname+location.search+(/^#(?:impressum$|datenschutz$|agbs$|haftungsausschluss$|cookie-hinweis$)/.test(location.hash)?location.hash:''));apply();window.NICAnalytics?.changeSection(activePage);}
function activate(key){if(key==='rent')document.getElementById('dealTypeRent')?.click();else{const id={budget:'dealTypeBudget',own:'dealTypeOwn',flip:'dealTypeFlip'}[key],el=document.getElementById(id);if(el){el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));}}}
window.addEventListener('nic-route-changed',event=>{if(!/^#(?:admin(?:-|$)|account$)/.test(location.hash))setAdmin(false);activePage=event.detail;apply();window.NICAnalytics?.changeSection(activePage);});
window.addEventListener('nic-select-calculator',event=>{
 const key=event.detail;
 if(key==='finance'){activePage=key;apply();window.NICAnalytics?.changeSection(key);return;}
 activate(key);
 activePage=key;apply();
});
document.querySelectorAll('[data-legal-placeholder="impressum"]').forEach(a=>a.href=new URL('impressum/',S.ROOT).href);
document.querySelectorAll('input[name="dealType"]').forEach(el=>el.addEventListener('change',()=>{if(el.checked)updateMode();}));
document.getElementById('dealTypeRent')?.addEventListener('click',updateMode);
window.addEventListener('storage',e=>{if(e.key===S.KEY)S.init().then(apply).catch(()=>{});});
window.addEventListener('nic-settings-updated',apply);
window.addEventListener('pageshow',()=>{if(S.current)S.init().then(apply).catch(()=>{});});
// Keep the calculator header and state while opening administration below it.
const account=document.getElementById('nicAccountLink'),hero=document.querySelector('.app > .hero');
let adminPanel=null,adminLogout=null,headerSnapshot=null,adminOpen=false,accountReturnUrl=null;
const nativeViews=new Map(),nativeScripts=new Map();
function syncAccountLink(){
 if(!account)return;
 const access=window.NICAccess,authenticated=!!(access?.enabled&&access.user),admin=authenticated&&access.user.role==='admin';
 const label=account.querySelector?.('span');
 const destination=admin?'#admin':authenticated?'#account':'#anmelden';
 const accountLabel=authenticated?([access.user.first_name,access.user.last_name].filter(Boolean).join(' ')||'Mein Kundenkonto'):'Jetzt anmelden';
 if(label)label.textContent=accountLabel+(authenticated?' +':'');
 if(authenticated){account.setAttribute('data-nic-account-menu','');account.setAttribute('aria-haspopup','dialog');}else{account.removeAttribute('data-nic-account-menu');account.removeAttribute('aria-haspopup');}
 account.href=new URL(destination,S.ROOT).href;
 account.setAttribute('aria-label',accountLabel);
 if(authenticated)account.setAttribute('data-nic-destination',admin?'admin':'portal');else account.removeAttribute?.('data-nic-destination');
 if(adminLogout)adminLogout.hidden=!(adminOpen&&authenticated&&access.user.role==='admin');
}
window.addEventListener('nic-auth-changed',syncAccountLink);
function adminPanelRoute(){
 const profile=location.hash==='#account';
 const section=location.hash.startsWith('#admin-')?location.hash.slice(7):'';
 const allowed=['company','content','immobilien-abc','layout','social','meta','legal','users','stats'];
 const selected=allowed.includes(section)?section:'';
 return {profile,section:selected,key:profile?'account':'admin'+(selected?'-'+selected:'')};
}
function syncAdminHeading(){
 if(!adminOpen)return;
 const profile=location.hash==='#account';
 const title=profile?'Deine Nutzerdaten':'Admin-Bereich';
 const description=profile?'Hier kannst du deine Daten ändern oder dein Benutzerkonto unwiderruflich löschen.':'Verwalte Unternehmensdaten, Layout, Logos, Social Media, Meta-Daten, Nutzereinstellungen und Statistik.';
 const h=document.getElementById('heroTitle'),p=document.getElementById('heroText');
 if(h&&h.textContent!==title)h.textContent=title;
 if(p&&p.textContent!==description)p.textContent=description;
}
if(hero&&typeof MutationObserver==='function'){
 const observer=new MutationObserver(syncAdminHeading);
 for(const el of [document.getElementById('heroTitle'),document.getElementById('heroText')])if(el)observer.observe(el,{childList:true,characterData:true,subtree:true});
}
window.addEventListener('nic-calculator-changed',syncAdminHeading);
function scopedAdminCss(source,scope){
 const parser=document.createElement('style');parser.media='not all';parser.textContent=source;document.head.append(parser);
 const selectors=text=>{
  const result=[];let depth=0,start=0;
  for(let i=0;i<text.length;i++){if(text[i]==='('||text[i]==='[')depth++;else if(text[i]===')'||text[i]===']')depth--;else if(text[i]===','&&!depth){result.push(text.slice(start,i));start=i+1;}}
  result.push(text.slice(start));return result;
 };
 const walk=rules=>Array.from(rules).map(rule=>{
  if(rule.type===1){
   const names=selectors(rule.selectorText).map(value=>{
    value=value.trim().replace(/:root/g,scope).replace(/\b(?:html|body)(?:\.nic-admin(?:-embedded)?)?(?![\w-])/g,scope);
    return value.startsWith(scope)?value:scope+' '+value;
   });
   return names.join(',')+'{'+rule.style.cssText+'}';
  }
  if(rule.cssRules)return rule.cssText.slice(0,rule.cssText.indexOf('{')+1)+walk(rule.cssRules)+'}';
  return rule.cssText;
 }).join('\n');
 try{return walk(parser.sheet.cssRules);}finally{parser.remove();}
}
function loadNativeScript(url){
 if(!nativeScripts.has(url))nativeScripts.set(url,new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src=url;script.onload=resolve;script.onerror=()=>reject(new Error('Admin-Funktionen konnten nicht geladen werden.'));document.head.append(script);
 }));
 return nativeScripts.get(url);
}
function ensureNativeView(profile){
 const key=profile?'account':'admin';
 if(nativeViews.has(key))return nativeViews.get(key);
 const root=document.createElement('div');root.id=profile?'nicAccountContent':'nicAdminContent';root.className='nic-admin nic-native-admin';root.hidden=true;
 root.setAttribute('aria-busy','true');if(profile){root.style.borderRadius='var(--nic-brand-radius,16px)';root.style.overflow='hidden';}adminPanel.append(root);
 const record={root,ready:null};nativeViews.set(key,record);
 record.ready=(async()=>{
  const url=new URL(profile?'user-data.html':'admin.html',S.ROOT);
  const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error('Admin-Inhalt konnte nicht geladen werden.');
  const doc=new DOMParser().parseFromString(await response.text(),'text/html');
  const shell=doc.querySelector('.admin-shell');if(!shell)throw new Error('Admin-Inhalt fehlt.');
  shell.querySelector('.admin-header')?.remove();shell.querySelector('.admin-heading')?.remove();
  const note=shell.querySelector('.storage-note');if(note)note.hidden=true;
  root.replaceChildren(document.importNode(shell,true));
  const sources=await Promise.all(Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).map(async link=>{
   const css=await fetch(new URL(link.getAttribute('href'),url),{cache:'no-store'});if(!css.ok)throw new Error('Admin-Gestaltung konnte nicht geladen werden.');return css.text();
  }));
  sources.push(...Array.from(doc.querySelectorAll('style'),style=>style.textContent));
  const style=document.createElement('style');style.dataset.nicNativeStyle=key;
  style.textContent=scopedAdminCss(sources.join('\n'),'#'+root.id)+'\n#'+root.id+'{--ink:inherit;--bg:var(--nic-outer-bg,#F6F1E9);background:transparent;color:inherit}#'+root.id+'[hidden],#'+root.id+' [hidden]{display:none!important}';
  document.head.append(style);
  for(const script of doc.querySelectorAll('script[src]')){
   const src=new URL(script.getAttribute('src'),url),name=src.pathname.split('/').pop().replace(/\.[a-f0-9]{16}(?=\.js$)/,'');
   if(!['statistics-core.js','statistics-admin.js','legal-drafts.js','admin-immobilien-abc.js','admin.js','user-data.js'].includes(name))continue;
   if(name==='statistics-core.js'&&window.NICStatsCore)continue;
   await loadNativeScript(src.href);
  }
  if(!profile)await window.NICAdminUI?.ready;
  root.removeAttribute('aria-busy');
  root.dataset.ready='true';
 })();
 return record;
}
async function showNativeView(route){
 const view=ensureNativeView(route.profile);
 for(const [key,record]of nativeViews)record.root.hidden=key!==(route.profile?'account':'admin');
 try{
  await view.ready;
  if(adminOpen&&adminPanelRoute().profile===route.profile){
   view.root.hidden=false;
   if(!route.profile)window.NICAdminUI?.select(route.section||'company');
   syncAdminHeading();
  }
 }catch(error){view.root.textContent=error.message;view.root.removeAttribute('aria-busy');view.root.dataset.ready='error';}
}
function setAdmin(open){
 if(!hero||!account)return;
 if(open&&location.hash==='#account'&&location.pathname!==new URL('/',S.ROOT).pathname){accountReturnUrl=location.pathname+location.search;history.replaceState(null,'',new URL('#account',S.ROOT).href);}
 if(!open&&adminOpen){
  adminOpen=false;document.body.classList.remove('nic-admin-open');document.documentElement.classList.remove('nic-admin-open');adminPanel.hidden=true;syncAccountLink();
  document.getElementById('heroTitle').innerHTML=headerSnapshot.title;document.getElementById('heroText').textContent=headerSnapshot.text;document.title=headerSnapshot.titleAttr;
  account.setAttribute('aria-expanded','false');if(S.current)S.applyLogo(S.current.websiteLogo);account.focus();
  return;
 }
 if(!open)return;
 if(!adminOpen)headerSnapshot={title:document.getElementById('heroTitle').innerHTML,text:document.getElementById('heroText').textContent,titleAttr:document.title};
 if(!adminPanel){
  adminPanel=document.createElement('section');adminPanel.id='nicAdminPanel';adminPanel.setAttribute('aria-label','Admin-Bereich');
  const toolbar=document.createElement('div');toolbar.className='nic-admin-toolbar';
  const close=document.createElement('button');close.type='button';close.className='nic-admin-back';close.textContent='← Zurück';close.addEventListener('click',()=>{window.location.assign(S.ROOT.href);});
  adminLogout=document.createElement('button');adminLogout.type='button';adminLogout.className='nic-admin-logout';adminLogout.textContent='ABMELDEN';adminLogout.hidden=true;adminLogout.addEventListener('click',async()=>{if(!window.NICAccess?.logout)return;adminLogout.disabled=true;try{await window.NICAccess.logout();}catch(error){adminLogout.disabled=false;(window.NICNotice||window.alert.bind(window))(error.message||'Abmelden fehlgeschlagen.');}});
  toolbar.append(close,adminLogout);
  adminPanel.append(toolbar);hero.after(adminPanel);
 }
 adminOpen=true;document.body.classList.add('nic-admin-open');document.documentElement.classList.add('nic-admin-open');adminPanel.hidden=false;syncAccountLink();
 const route=adminPanelRoute();
 showNativeView(route);
 adminPanel.setAttribute('aria-label',route.profile?'Deine Nutzerdaten':'Admin-Bereich');
 document.getElementById('heroTitle').textContent=route.profile?'Deine Nutzerdaten':'Admin-Bereich';document.getElementById('heroText').textContent=route.profile?'Hier kannst du deine Daten ändern oder dein Benutzerkonto unwiderruflich löschen.':'Verwalte Unternehmensdaten, Layout, Logos, Social Media, Meta-Daten, Nutzereinstellungen und Statistik.';
 document.title=(route.profile?'Deine Nutzerdaten':'Admin-Bereich')+' | Neustart ImmoCheck';account.setAttribute('aria-expanded','true');account.setAttribute('aria-controls','nicAdminPanel');

}
if(account&&hero){
 account.addEventListener('click',e=>{
  if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  if(window.NICAccess?.enabled&&window.NICAccess.user){
   e.preventDefault();
   if(!adminOpen)accountReturnUrl=location.pathname+location.search;
   const target=new URL(window.NICAccess.user.role==='admin'?'#admin':'#account',S.ROOT);
   if(location.pathname!==target.pathname||location.hash!==target.hash)history.pushState(null,'',target.href);
   setAdmin(true);
   return;
  }
  e.preventDefault();if(!adminOpen)history.pushState(null,'',location.pathname+location.search+'#admin');setAdmin(true);
 });
 const syncAdminRoute=()=>{const open=/^#(?:admin(?:-|$)|account$)/.test(location.hash);if(!open)accountReturnUrl=null;setAdmin(open);};
 window.addEventListener('popstate',syncAdminRoute);
 window.addEventListener('hashchange',syncAdminRoute);

}
window.NICAccess?.init?.().then(syncAccountLink).catch(()=>syncAccountLink());
if(S.current){if(['budget','own','rent','flip'].includes(page))activate(page);activePage=page;apply();setAdmin(/^#(?:admin(?:-|$)|account$)/.test(location.hash));}
S.init().then(()=>{const page=document.documentElement.dataset.nicPage||'website';if(['budget','own','rent','flip'].includes(page))activate(page);activePage=page;apply();setAdmin(/^#(?:admin(?:-|$)|account$)/.test(location.hash));window.NICAnalytics?.start({section:page,calculator:document.getElementById('heroTitle')?modePage():null});}).catch(err=>console.warn('Einstellungen:',err.message));

/* Scoped renovation controls; keep calculation handlers intact. */
(function renovationControls(){
  function enhance(){
    if(typeof document.querySelectorAll!=='function')return;
    document.querySelectorAll('#applyTradeSuggestions').forEach(button=>{
      if(button.dataset.nicEnhanced==='1')return;
      const panel=button.closest('.reno-inline-panel, .reno-sheet, .card');
      if(!panel)return;
      button.dataset.nicEnhanced='1';
      button.textContent='Vorschläge übernehmen';
      const row=document.createElement('div');
      row.className='nic-reno-action-row';
      button.before(row);
      row.append(button);
      const clear=document.createElement('button');
      clear.type='button';
      clear.className='nic-clear-reno';
      clear.textContent='X';
      clear.setAttribute('aria-label','Sanierungseingaben dieser Maske löschen');
      clear.addEventListener('click',()=>{
        if(!window.confirm('Möchtest du die Eingaben dieser Maske wirklich löschen?'))return;
        panel.querySelectorAll('#tradeList input.trade-amount, #tradeList input.trade-area').forEach(input=>{
          if(input.disabled)return;
          input.value='0';
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
      });
      row.append(clear);
    });
  }
  function enhanceBudget(){
    if(typeof document.querySelectorAll!=='function')return;
    document.querySelectorAll('#budgetApplySuggestions').forEach(button=>{
      if(button.dataset.nicEnhanced==='1')return;
      const panel=document.getElementById('budgetExpensesSection');
      if(!panel)return;
      button.dataset.nicEnhanced='1';
      const row=document.createElement('div');
      row.className='nic-reno-action-row';
      button.before(row);
      row.append(button);
      const clear=document.createElement('button');
      clear.type='button';
      clear.className='nic-clear-reno';
      clear.textContent='X';
      clear.setAttribute('aria-label','Feste monatliche Ausgaben auf null setzen');
      clear.addEventListener('click',()=>{
        if(!window.confirm('Möchtest du die Eingaben dieser Maske wirklich löschen?'))return;
        panel.querySelectorAll('#budgetExpensesBody input:not([type="hidden"]):not([type="range"])').forEach(input=>{
          if(input.disabled||input.readOnly)return;
          if(input.type==='checkbox'||input.type==='radio')return;
          input.value='0';
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
      });
      row.append(clear);
      panel.querySelectorAll('*').forEach(el=>{
        if(!el.children.length && /^Vorschlag gesamt\s*:/i.test(el.textContent?.trim()||'')){
          el.classList.add('nic-budget-proposal-total');
        }
      });
    });
  }
  function enhanceRent(){
    if(typeof document.querySelectorAll!=='function')return;
    document.querySelectorAll('#rentApplyTradeSuggestions').forEach(button=>{
      if(button.dataset.nicEnhanced==='1')return;
      const panel=document.getElementById('rentRenoPanel')||button.closest('.card,section');
      if(!panel)return;
      button.dataset.nicEnhanced='1';
      button.textContent='Vorschläge übernehmen';
      const row=document.createElement('div');
      row.className='nic-reno-action-row';
      button.before(row);
      row.append(button);
      const clear=document.createElement('button');
      clear.type='button';
      clear.className='nic-clear-reno';
      clear.textContent='X';
      clear.setAttribute('aria-label','Modernisierungseingaben der Vermietung auf null setzen');
      clear.addEventListener('click',()=>{
        if(!window.confirm('Möchtest du die Eingaben dieser Maske wirklich löschen?'))return;
        panel.querySelectorAll('input.rent-trade-amount,input.rent-trade-area').forEach(input=>{
          if(input.disabled)return;
          input.value='0';
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
      });
      row.append(clear);
    });
  }
  function tidyTotals(){
    if(typeof document.querySelectorAll!=='function')return;
    const renovation=document.getElementById('renoBackdrop');
    if(renovation){
      const totals=[...renovation.querySelectorAll('*')].filter(el=>!el.children.length && /^Vorschlag gesamt\s*:/i.test((el.textContent||'').trim()));
      if(totals.length>1)totals.slice(1).forEach(el=>{el.hidden=true;el.style.display='none'});
    }
    const rent=document.getElementById('rentRenoPanel');
    const total=document.getElementById('rentRenoSheetTotal');
    if(rent&&total){
      const fields=[...rent.querySelectorAll('input.rent-trade-amount')];
      const values=fields.map(el=>Number((el.placeholder||'0').replace(/\./g,'').replace(',','.'))||0);
      const amount=values.reduce((a,b)=>a+b,0);
      total.textContent='Vorschlag gesamt: '+amount.toLocaleString('de-DE')+' € · ohne Puffer';
      total.classList.add('nic-rental-proposal-total');
    }
  }
  function markBudgetTransferButtons(){
    document.querySelectorAll('button,input[type="button"],input[type="submit"]').forEach(button=>{
      const label=(button.tagName==='INPUT'?button.value:button.textContent||'').trim().replace(/\s+/g,' ');
      if(/^Budgetwerte übernehmen$/i.test(label))button.classList.add('nic-green-budget-transfer');
    });
  }
  markBudgetTransferButtons();
  enhance();
  enhanceBudget();
  enhanceRent();
  tidyTotals();
  if(typeof document.addEventListener==='function')document.addEventListener('click',()=>queueMicrotask(()=>{enhance();enhanceBudget();enhanceRent();tidyTotals();markBudgetTransferButtons();}));
})();
})();


/* Shared dropdown interaction. The original select remains the form control:
   native value, validation, labels, disabled state and calculation events are retained. */
(function(){
'use strict';
if(window.NICDropdowns||typeof document.addEventListener!=='function'||typeof MutationObserver!=='function'||typeof HTMLSelectElement==='undefined')return;
let active=null,serial=0;
const roots=new WeakSet();
function close(restore=false){
 if(!active)return;
 const {select,popup,expanded,controls}=active;active=null;
 if(popup.matches(':popover-open'))popup.hidePopover();
 popup.remove();
 if(expanded===null)select.removeAttribute('aria-expanded');else select.setAttribute('aria-expanded',expanded);
 if(controls===null)select.removeAttribute('aria-controls');else select.setAttribute('aria-controls',controls);
 if(restore&&select.isConnected&&!select.disabled)select.focus({preventScroll:true});
}
function target(event){
 // The iOS touch handler shares these controls but cancels the later touch
 // default. Only one picker may own the event, even when both assets load.
 if(window.NICOneTapSelect)return null;
 const select=event.composedPath().find(node=>node instanceof HTMLSelectElement);
 return select&&!select.multiple&&select.size<=1&&!select.matches(':disabled,[hidden],[data-native-dropdown]')?select:null;
}
function position(){
 if(!active)return;
 const {select,popup}=active;
 if(!select.isConnected||select.matches(':disabled')||!select.getClientRects().length){close();return;}
 const rect=select.getBoundingClientRect(),v=window.visualViewport;
 const top=v?.offsetTop||0,bottom=top+(v?.height||innerHeight);
 const below=bottom-rect.bottom-8,above=rect.top-top-8;
 const upward=below<160&&above>below;
 const height=Math.min(320,Math.max(60,upward?above:below));
 Object.assign(popup.style,{left:rect.left+'px',width:rect.width+'px',maxHeight:height+'px',top:upward?'auto':rect.bottom+4+'px',bottom:upward?(innerHeight-rect.top+4)+'px':'auto'});
}
function open(select){
 if(active?.select===select){close(true);return;}
 close();
 if(!select.options.length)return;
 const popup=document.createElement('div');popup.id='nic-dropdown-'+(++serial);popup.className='nic-shared-dropdown';popup.setAttribute('role','listbox');popup.setAttribute('aria-label',select.getAttribute('aria-label')||select.labels?.[0]?.textContent.trim()||'Auswahl');
 popup.setAttribute('popover','manual');
 popup.style.cssText='position:fixed;inset:auto;margin:0;padding:4px 0;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;background:#fff;color:var(--nic-ink,#172033);border:1px solid var(--nic-border,#e2e9e5);border-radius:8px;box-shadow:0 6px 24px #17203324;z-index:2147482000;font:inherit;text-align:left;';
 const items=[];
 function choose(index){
  if(!active||active.select!==select||select.matches(':disabled')){close();return;}
  const option=select.options[index];if(!option||option.disabled||option.parentElement?.matches('optgroup:disabled'))return;
  const changed=select.selectedIndex!==index;
  select.selectedIndex=index;close(true);
  if(changed){select.dispatchEvent(new Event('input',{bubbles:true,composed:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
 }
 for(const [index,option] of [...select.options].entries()){
  if(option.hidden||option.parentElement?.hidden)continue;
  const item=document.createElement('div');item.setAttribute('role','option');item.setAttribute('aria-selected',String(index===select.selectedIndex));item.tabIndex=-1;item.textContent=option.label;
  const disabled=option.disabled||option.parentElement?.matches('optgroup:disabled');
  if(disabled)item.setAttribute('aria-disabled','true');
  item.style.cssText='display:block;width:100%;box-sizing:border-box;padding:10px 12px;min-height:44px;white-space:normal;overflow-wrap:anywhere;line-height:1.35;outline:none;border:0;text-align:left;cursor:'+(disabled?'default':'pointer')+';opacity:'+(disabled?'.45':'1')+';background:'+(index===select.selectedIndex?'#edf4f2':'transparent')+';';
  item.addEventListener('pointerdown',e=>e.preventDefault());
  item.addEventListener('click',()=>{if(!disabled)choose(index);});
  item.addEventListener('focus',()=>{item.style.background='#edf4f2';});
  item.addEventListener('blur',()=>{item.style.background=index===select.selectedIndex?'#edf4f2':'transparent';});
  popup.append(item);if(!disabled)items.push({item,index});
 }
 if(!items.length)return;
 const container=select.closest('dialog[open]')||select.getRootNode();
 (container instanceof Document?container.body:container).append(popup);
 active={select,popup,expanded:select.getAttribute('aria-expanded'),controls:select.getAttribute('aria-controls'),items};
 select.setAttribute('aria-expanded','true');select.setAttribute('aria-controls',popup.id);
 try{popup.showPopover();}catch{popup.removeAttribute('popover');}
 position();
 const first=items.find(entry=>entry.index===select.selectedIndex)||items[0];
 first.item.focus({preventScroll:true});first.item.scrollIntoView({block:'nearest'});
 popup.addEventListener('keydown',event=>{
  const index=items.findIndex(entry=>entry.item===event.target);
  let next=-1;
  if(event.key==='ArrowDown')next=(index+1)%items.length;
  else if(event.key==='ArrowUp')next=(index+items.length-1)%items.length;
  else if(event.key==='Home')next=0;
  else if(event.key==='End')next=items.length-1;
  else if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();if(index>=0)choose(items[index].index);return;}
  else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);return;}
  else if(event.key==='Tab'){close(true);return;}
  else if(event.key.length===1){const char=event.key.toLocaleLowerCase('de');next=items.findIndex((entry,i)=>i>index&&entry.item.textContent.toLocaleLowerCase('de').startsWith(char));if(next<0)next=items.findIndex(entry=>entry.item.textContent.toLocaleLowerCase('de').startsWith(char));}
  if(next>=0){event.preventDefault();event.stopPropagation();items[next].item.focus({preventScroll:true});items[next].item.scrollIntoView({block:'nearest'});}
 });
}
function install(root){
 if(roots.has(root))return;roots.add(root);
 // The capture phase suppresses the OS picker, including iOS's selection checkmark.
 root.addEventListener('pointerdown',event=>{
  const select=target(event);
  if(!select||event.button!==0||event.defaultPrevented)return;
  event.preventDefault();select.focus({preventScroll:true});open(select);
 },true);
 root.addEventListener('mousedown',event=>{if(target(event))event.preventDefault();},true);
 root.addEventListener('click',event=>{
  const select=target(event);if(!select)return;
  event.preventDefault();
  // Keyboard/assistive-technology activation has no preceding pointerdown.
  if(event.detail===0&&active?.select!==select)open(select);
 },true);
 root.addEventListener('keydown',event=>{
  const select=target(event);if(!select)return;
  if([' ','Enter','F4','ArrowDown','ArrowUp'].includes(event.key)){
   event.preventDefault();event.stopPropagation();open(select);
  }
 },true);
}
function discover(){
 install(document);
 for(const host of document.querySelectorAll('[data-settlement]'))if(host.shadowRoot)install(host.shadowRoot);
}
document.addEventListener('pointerdown',event=>{
 if(active&&!event.composedPath().includes(active.popup)&&!event.composedPath().includes(active.select))close();
},true);
window.addEventListener('resize',position);
window.addEventListener('scroll',event=>{if(active&&!event.composedPath().includes(active.popup))position();},true);
window.visualViewport?.addEventListener('resize',position);
window.addEventListener('nic-route-changed',()=>{close();discover();});
new MutationObserver(discover).observe(document.documentElement,{childList:true,subtree:true});
discover();window.NICDropdowns={close};
})();
