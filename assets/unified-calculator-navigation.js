/* One controller and shared document layout for all five calculator tiles. */
(()=>{
'use strict';
/* FINANCE_MODULE */
/* CALCULATOR_REGISTRY */
/* EXPLANATION_MODULE */
const routes=Object.fromEntries(calculators.map(item=>[item.path,item.id]));
routes['/']='home';routes['/index.html']='home';
const contentRoutes={settlement:'/nebenkostenabrechnung/',prices:'/preise/',why:'/warum-immocheck/'};
for(const [key,path] of Object.entries(contentRoutes)){routes[path]=key;routes[path+'index.html']=key;}
// GitHub Pages hosts the preview below /fixflip-kalkulator/, unlike STRATO at /.
const previewPrefix=location.hostname.endsWith('.github.io')?'/fixflip-kalkulator':'';
function routeKey(pathname){const path=pathname.toLowerCase();return routes[previewPrefix&&path.startsWith(previewPrefix+'/')?path.slice(previewPrefix.length):path];}
function routeHref(path){
 const value=String(path||'').trim();
 if(!value)return routeHref('/');
 // Admin settings may contain a full URL, a relative route, or an already-prefixed preview route.
 if(/^(?:https?:)?\/\//i.test(value)){
  try{
   const url=new URL(value,location.href);
   // Preserve editable admin destinations, but keep our own settlement page
   // on the deployment currently being viewed.
   if((url.hostname===location.hostname||/^(?:www\.)?neustart-immocheck\.de$/i.test(url.hostname))&&
      /\/nebenkostenabrechnung\/(?:index\.html)?$/i.test(url.pathname))
    return previewPrefix+'/nebenkostenabrechnung/'+url.search+url.hash;
  }catch(_){}
  return value;
 }
 const absolute=value.startsWith('/')?value:'/'+value;
 if(previewPrefix&&(absolute===previewPrefix||absolute.startsWith(previewPrefix+'/')))return absolute;
 return previewPrefix+absolute;
}
function setPage(key){
 document.documentElement.dataset.nicPage=key==='home'?'website':key;
 window.dispatchEvent(new CustomEvent('nic-route-changed',{detail:document.documentElement.dataset.nicPage}));
}
const navigationMobileQuery=window.matchMedia('(max-width:700px)');
const calculatorTileTitles={
 budget:['Dein Budget','berechnen'],
 own:['Eigenheim','berechnen'],
 rent:['Vermietung als','Kapitalanlage'],
 flip:['Fix und Flip','Projekt'],
 finance:['Finanzierung &','Restschuld'],
 settlement:['Nebenkosten','abrechnen']
};
function calculatorTitle(key){return calculatorTileTitles[key].join(' ');}
function navigationAllowed(key,screen,section){
 const v=window.NICSettings?.current?.navigationVisibility;
 return v?.[section]?.[screen]?.[key]!==false;
}
function displayPage(){
 const key=document.documentElement.dataset.nicPage||routeKey(location.pathname)||'website';
 return key==='settlement'&&new URLSearchParams(location.search).has('modus')?'settlementApp':key==='home'?'website':key;
}
function applyHeader(key){window.NICSettings?.applyHeader(key);}
function showContent(key,refresh=false){
 const main=document.querySelector('.app>main.section');if(!main)return;
 document.body.classList.remove('nic-home-active','nic-finance-active');
 document.body.classList.add('nic-content-active','nic-standard-header-page');
 if(key==='settlement'){window.NICExplanations?.clear();main.querySelectorAll('[data-nic-explanation]').forEach(card=>card.remove());}
 let panel=document.getElementById('nicContentView');
 if(!panel){
  panel=document.createElement('article');panel.id='nicContentView';panel.className='nic-content-card';
  const explanation=main.querySelector(':scope > .nic-explanation-card');
  if(explanation)explanation.after(panel);else main.prepend(panel);
 }
 const settings=window.NICSettings.current,c=settings.content[key];
 const signature=JSON.stringify([key,c.description,settings.company,key==='settlement'?c.boxTitle:null]);
 if(panel.dataset.signature!==signature){
  const body=window.NICSettings.contentFragment(c.description,settings);
  if(key==='settlement'){
   // Older saved content can contain a collapsed read-more block.
   for(const disclosure of body.querySelectorAll('details')){
    const summary=disclosure.querySelector(':scope > summary');
    if(!summary || !/^weiter\s*lesen[\s…+.›»]*$/i.test(summary.textContent.trim()))continue;
    summary.remove();
    disclosure.replaceWith(...disclosure.childNodes);
   }
   const title=document.createElement('h2');
   title.textContent=c.boxTitle||c.title;
   panel.replaceChildren(title,body);
  }
  else panel.replaceChildren(body);
  panel.dataset.signature=signature;
 }
 active=key;document.documentElement.dataset.calculator=key;document.body.dataset.calculator=key;
 if(!refresh)setPage(key);applyHeader(key);window.NICHeader?.refresh();
}

function pushRoute(key,previousURL){
 const path=Object.keys(routes).find(p=>routes[p]===key);
 const previous=new URL(previousURL);
 if(routeKey(previous.pathname)==='settlement'&&key!=='settlement')previous.searchParams.delete('modus');
 history.replaceState(history.state,'',previousURL);history.pushState({calculator:key},'',routeHref(path)+previous.search);
 // Close native admin/legal views before rendering the destination header.
 if(new URL(previousURL).hash)window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL:previousURL,newURL:location.href}));
}

window.NICCalculators=Object.freeze({
 list:Object.freeze(calculators.map(item=>Object.freeze(item))),
 get active(){return active;},
 get(id){return calculators.find(item=>item.id===id)||null;}
});
let active=null,financeHost=null,bypass=false;
const scrollTargetKey='nic_route_scroll_target_v2';
let scrollRequest=0;
function calculatorStart(key){
 const selector={budget:'#budgetHouseholdSection',own:'#dealCalculatorContent > .card',flip:'#dealCalculatorContent > .card',rent:'#rentSection > .card',finance:'#nicFinanceModule .card'}[key];
 return selector?Array.from(document.querySelectorAll(selector)).find(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'):null;
}
function scrollDestination(key){
 const request=++scrollRequest;
 const apply=()=>{
  if(request!==scrollRequest)return;
  const target=calculatorStart(key);
  const bar=document.querySelector('.app > #nicBrandBar');
  const sticky=bar&&['sticky','fixed'].includes(getComputedStyle(bar).position);
  const offset=sticky?bar.getBoundingClientRect().height+8:8;
  const top=target?Math.max(0,window.scrollY+target.getBoundingClientRect().top-offset):0;
  window.scrollTo({top,left:0,behavior:'instant'});
 };
 apply();requestAnimationFrame(()=>{if(request===scrollRequest)requestAnimationFrame(apply);});
}
function rememberDestination(key){try{sessionStorage.setItem(scrollTargetKey,JSON.stringify({key,at:Date.now()}));}catch(_){}}
function takeDestination(){try{const value=JSON.parse(sessionStorage.getItem(scrollTargetKey)||'null');sessionStorage.removeItem(scrollTargetKey);return value&&Date.now()-value.at<30000?value.key:null;}catch(_){return null;}}
const incomingDestination=takeDestination();
if('scrollRestoration' in history)history.scrollRestoration='manual';
document.addEventListener('click',event=>{
 if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const link=event.target.closest('a[href]');if(!link||link.download||(link.target&&link.target!=='_self'))return;
 const url=new URL(link.href,location.href),key=routeKey(url.pathname);
 if(url.origin===location.origin&&!url.hash&&calculators.some(item=>item.id===key))rememberDestination(key);
},true);

function select(key,push=false){
 if(key!=='settlement')window.NICExplanations.show(key);

 if(key==='home'||contentRoutes[key]){
  const previousURL=location.href;
  if(push)pushRoute(key,previousURL);
  if(key==='home'){document.body.classList.remove('nic-content-active','nic-standard-header-page');document.documentElement.dataset.nicPage='website';initWelcome();setPage('home');}else showContent(key);
  if(push)scrollDestination(key);
  return;
 }
 if(!calculators.some(item=>item.id===key))throw new Error('Unknown calculator: '+key);
 if(active===key&&!(key==='finance'&&(!financeHost||!financeHost.isConnected))){if(push)scrollDestination(key);return;}
 document.body.classList.remove('nic-home-active','nic-content-active','nic-standard-header-page');
 document.documentElement.dataset.nicPage=key;
 const menu=document.querySelector('.deal-type-card');if(!menu)return;
 const previousURL=location.href;
 if(key==='finance'&&(!financeHost||!financeHost.isConnected)){
  const host=document.createElement('div');host.id='nicFinanceModule';host.hidden=true;(calculatorMenuAnchor||menu).after(host);
  financeHost=createFinance(host);
 }
 document.body.classList.toggle('nic-finance-active',key==='finance');
 const host=document.getElementById('nicFinanceModule');if(host)host.hidden=key!=='finance';
 bypass=true;
 try{
  // The legacy handler recognizes only budget, own, rent and flip.
  // Financing uses its own controls in the shared document; forwarding 'finance' to the
  // legacy four-calculator handler leaves its calculation state undefined.
  if(key!=='finance')window.dispatchEvent(new CustomEvent('nic-select-calculator',{detail:key}));
 }finally{bypass=false;}
 applyHeader(key);
 window.NICHeader?.refresh();
 active=key;
 document.documentElement.dataset.calculator=key;
 document.body.dataset.calculator=key;
 window.dispatchEvent(new CustomEvent('nic-calculator-changed',{detail:{id:key}}));
 if(push)pushRoute(key,previousURL);
 try{localStorage.setItem('nic_last_calculator_v1',key);}catch(_){}
 setPage(key);
 window.NICSettings?.syncCalculatorMenu(key);
 if(push){takeDestination();scrollDestination(key);}
}
document.addEventListener('click',event=>{
 const tile=event.target.closest('[data-home-settlement]');
 if(!tile||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const href=tile.getAttribute('href');if(!href)return;
 const url=new URL(href,location.href);
 if(url.origin!==location.origin||routeKey(url.pathname)!=='settlement'||url.search||url.hash)return;
 event.preventDefault();event.stopImmediatePropagation();
 // Navigate inside the app; Pages does not provide a generic SPA rewrite.
 select('settlement',true);
},true);
document.addEventListener('click',event=>{
 const starter=event.target.closest('[data-nic-settlement-action]');
 if(starter){
  const action=starter.dataset.nicSettlementAction;
  if((action!=='manual'&&action!=='upload')||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  // The upload tile owns the trusted click and its File objects. A hard navigation
  // here (capture phase) destroys the native picker before Safari delivers change.
  if(action==='upload'&&starter.dataset.directUpload==='true')return;
  event.preventDefault();
  const url=new URL(routeHref(contentRoutes.settlement),location.href);
  url.search=location.search;
  url.searchParams.set('modus',action==='manual'?'manuell':'upload');
  if(action==='manual'&&window.NICSettlementEntry?.open(url,starter))return;
  location.assign(url.href);
  return;
 }
 if(bypass||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 const link=event.target.closest('a[href]');
 if(link?.hasAttribute('data-nic-document-navigation'))return;
 if(link&&document.querySelector('.deal-type-card')){
  const url=new URL(link.href,location.href),key=routeKey(url.pathname);
  // Keep the complete generated destination. A same-document manual entry
  // is faster than refetching HTML, layout and scripts; use normal navigation
  // if the settlement module is not mounted on this page or the link targets
  // another window. Native file picking is handled above, unchanged.
  if(key==='settlement'&&url.search){
   if(!event.defaultPrevented&&url.origin===location.origin&&!url.hash&&!link.download&&(!link.target||link.target==='_self')&&window.NICSettlementEntry?.open(url,link))event.preventDefault();
   return;
  }
  if(url.origin===location.origin&&key&&!url.hash&&!link.download&&(!link.target||link.target==='_self')){
   event.preventDefault();select(key,true);return;
  }
 }
 const tile=event.target.closest('.deal-type-row > .deal-type-option');
 if(tile){
  const key=tile.dataset.calculator||routeKey(new URL(tile.dataset.href||tile.href||location.href,location.href).pathname);
  if(!key||tile.hidden)return;
  event.preventDefault();event.stopImmediatePropagation();select(key,true);return;
 }
 if(active==='finance'){
  const button=event.target.closest('.bottom button');if(!button||button.closest('#nicFinanceModule'))return;
  const id=button.classList.contains('bottom-primary')?'newCalc':button.classList.contains('bottom-save')?'download':'share';
  event.preventDefault();event.stopImmediatePropagation();financeHost.querySelector('[data-finance-id="'+id+'"]').click();
 }
},true);
window.addEventListener('popstate',()=>{const key=routeKey(location.pathname);if(key){select(key);scrollDestination(key);}});
function createSiteNavigation(){
 const links=[['/nebenkostenabrechnung/','Mieterabrechnung'],['/preise/','Preise'],['/warum-immocheck/','Warum ImmoCheck?']];
 const header=document.querySelector('.nic-brand-bar')||document.querySelector('.brand-logo-wrap')?.closest('header')||document.querySelector('header');
 if(header&&!header.querySelector('[data-nic-site-nav]')){
  const nav=document.createElement('nav');nav.dataset.nicSiteNav='';nav.setAttribute('aria-label','Hauptnavigation');
  for(const [href,label] of links){const a=document.createElement('a');a.href=href;a.textContent=label;nav.append(a);}
  nav.id='nicSiteNavigation';
  const toggle=document.createElement('button');toggle.type='button';toggle.className='nic-menu-toggle';toggle.setAttribute('aria-label','Menü öffnen');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',nav.id);toggle.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  function setOpen(open){toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Menü schließen':'Menü öffnen');nav.classList.toggle('is-open',open);}
  toggle.addEventListener('click',()=>setOpen(toggle.getAttribute('aria-expanded')!=='true'));
  document.addEventListener('click',event=>{if(!header.contains(event.target))setOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){setOpen(false);toggle.focus();}});
  nav.addEventListener('click',event=>{if(event.target.closest('a'))setOpen(false);});
  header.append(nav,toggle);
 }
}

/* Reuse the existing calculator menu: one menu, two responsive presentations. */
let calculatorMenuAnchor=null;
function initResponsiveCalculatorMenu(){
 const main=document.querySelector('.app>main.section');
 let menu=main?.querySelector(':scope > .deal-type-card');
 const header=document.querySelector('.app>.hero');
 // Standalone content pages omit calculator forms and the original tile menu.
 // Provide the same picker once, without introducing an empty desktop card.
 const path=location.pathname.toLowerCase();
 const isHome=path==='/'||path==='/index.html'||path==='/fixflip-kalkulator/'||path==='/fixflip-kalkulator/index.html';
 if(!menu&&main&&header&&!isHome){
  menu=document.createElement('nav');
  menu.className='deal-type-card nic-standalone-calculator-menu';
  menu.setAttribute('aria-label','Rechner auswählen');
  main.prepend(menu);
 }
 // The built calculator pages do not all use the same branding wrapper.
 // Use the real shared header, with the same fallback as createSiteNavigation.
 const brand=header?.querySelector(':scope > .nic-brand-bar,:scope > .hero-top');
 if(!menu||!header){
  console.error('Calculator menu initialization failed: missing menu or header', {menu:!!menu,header:!!header});
  return;
 }
 // The original controls remain as a hidden state carrier for the calculator engines.
 // Remove obsolete links and decorative navigation markup; never delete calculator inputs.
 for(const tile of menu.querySelectorAll('.deal-type-row > .deal-type-option')){
   if(tile.querySelector('input')||tile.id==='dealTypeRent')continue;
   tile.remove();
 }
 if(document.getElementById('nicMobileCalculatorSelect'))return;
 calculatorMenuAnchor=document.createComment('Original calculator menu position');
 menu.after(calculatorMenuAnchor);
 const label=document.createElement('label');
 label.htmlFor='nicMobileCalculatorSelect';
 label.className='nic-mobile-calculator-label';
 label.append(document.createTextNode('Rechner auswählen '));
 const arrow=document.createElement('span');
 arrow.setAttribute('aria-hidden','true');
 arrow.innerHTML='<svg class="nic-direction-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>';
 label.append(arrow);
 const picker=document.createElement('select');
 picker.id='nicMobileCalculatorSelect';
 picker.className='nic-mobile-calculator-select';
 picker.setAttribute('aria-label','Rechner auswählen');
 picker.tabIndex=-1;
 picker.setAttribute('aria-hidden','true');
 for(const item of calculators){
  const option=document.createElement('option');
  option.value=item.id;
  option.textContent=calculatorTitle(item.id);
  picker.append(option);
 }
 // The Mieter-Abrechnung is an existing content route, not a sixth calculator.
 const settlementOption=document.createElement('option');
 settlementOption.value='settlement';
 settlementOption.textContent=calculatorTitle('settlement');
 picker.append(settlementOption);
 // 'Budget' is the default visible entry on information pages.
 const compact=document.createElement('div');
 compact.className='nic-mobile-calculator-controls';
 compact.append(label,picker);
 menu.append(compact);
 // Custom portrait menu: the underlying select remains the route-state source.
 const trigger=document.createElement('button');
 trigger.type='button';trigger.id='nicMobileCalculatorTrigger';
 trigger.className='nic-mobile-calculator-trigger';
 // Admin layout rules may apply a later !important button font size.
 // Inline important keeps this control bound to the live Untertexte (px) variable.
 trigger.style.setProperty('font-size','var(--nic-subtext-font-size,14px)','important');
 trigger.setAttribute('aria-label','Rechner auswählen');
 trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-controls','nicMobileCalculatorOptions');
 trigger.innerHTML='<span class="nic-mobile-calculator-current"><span class="nic-mobile-calculator-current-text">Bitte Rechner wählen</span><svg class="nic-mobile-calculator-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg></span>';
 const options=document.createElement('div');
 options.id='nicMobileCalculatorOptions';options.className='nic-mobile-calculator-options';
 options.dataset.nicDropdownInline='';
 options.setAttribute('role','listbox');options.setAttribute('aria-label','Rechner auswählen');
 options.hidden=true;
 const icons={
  budget:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M7 7h10M8 11h1m3 0h1m3 0h1M8 15h1m3 0h1m3 0h1M8 19h1m3 0h1m3 0h1"/>',
  own:'<path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>',
  rent:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 4 16 4 16 0V5M4 11v6c0 4 16 4 16 0v-6"/>',
  flip:'<path d="M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/>',
  finance:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 4 16 4 16 0V5M4 11v6c0 4 16 4 16 0v-6"/>',
  settlement:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'
 };
 const rows=[];
 for(const option of picker.options){
  const row=document.createElement('button');row.type='button';
  row.className='nic-mobile-calculator-option';row.dataset.value=option.value;
  row.style.setProperty('font-size','var(--nic-subtext-font-size,14px)','important');
  row.setAttribute('role','option');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');
  svg.setAttribute('stroke-linejoin','round');svg.setAttribute('stroke-linecap','round');
  svg.setAttribute('aria-hidden','true');svg.innerHTML=icons[option.value];
  const name=document.createElement('span');name.textContent=option.textContent;
  name.className='nic-mobile-calculator-option-text';
  const check=document.createElement('span');check.className='nic-mobile-calculator-check';
  check.setAttribute('aria-hidden','true');check.textContent='✓';
  row.append(svg,name,check);options.append(row);rows.push(row);
 }
 compact.append(trigger,options);
 function renderSelection(){
  const hasActive=active==='settlement'||calculators.some(item=>item.id===active);
  trigger.querySelector('.nic-mobile-calculator-current-text').textContent=hasActive
   ? picker.selectedOptions[0]?.textContent||'Bitte Rechner wählen'
   : 'Bitte Rechner wählen';
  for(const row of rows){
   const selected=row.dataset.value===picker.value;
   row.classList.toggle('is-selected',selected);
   row.setAttribute('aria-selected',String(selected));
  }
 }
 function setOpen(open,focus=false){
  const show=!!open&&!compact.hidden&&!compact.closest('.nic-global-dropdown-shell')?.inert&&compact.classList.contains('nic-desktop-calculator-controls');
  options.hidden=!show;trigger.setAttribute('aria-expanded',String(show));
  if(show&&focus)(rows.find(row=>!row.hidden&&row.dataset.value===picker.value)||rows.find(row=>!row.hidden))?.focus();
 }
 trigger.addEventListener('click',()=>setOpen(options.hidden,true));
 trigger.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true,true);}
 });
 options.addEventListener('click',e=>{
  const row=e.target.closest('.nic-mobile-calculator-option');if(!row||row.hidden)return;
  picker.value=row.dataset.value;renderSelection();setOpen(false);trigger.focus();
  picker.dispatchEvent(new Event('change',{bubbles:true}));
 });
 options.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();setOpen(false);trigger.focus();return;}
  if(e.key==='Tab'){setOpen(false);return;}
  const enabled=rows.filter(row=>!row.hidden);
  if(!enabled.length)return;
  const index=enabled.indexOf(document.activeElement);
  const n=e.key==='ArrowDown'?(index+1)%enabled.length:e.key==='ArrowUp'?(index-1+enabled.length)%enabled.length:e.key==='Home'?0:e.key==='End'?enabled.length-1:-1;
  if(n>=0){e.preventDefault();enabled[n].focus();}
 });
 document.addEventListener('pointerdown',e=>{if(!compact.contains(e.target))setOpen(false);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!options.hidden){setOpen(false);trigger.focus();}});
 const dropdownShell=document.createElement('div');
 dropdownShell.className='nic-global-dropdown-shell';
 dropdownShell.setAttribute('aria-label','Rechner-Navigation');
 function positionGlobalDropdown(){
  const title=header.querySelector(':scope > h1,#heroTitle');
  if(title)title.before(dropdownShell);
  else if(brand)brand.after(dropdownShell);
  else header.prepend(dropdownShell);
 }
 positionGlobalDropdown();
 function sync(){
  const pageKey=document.documentElement.dataset.nicPage;
  const key=active&&active!=='home'?active:pageKey&&pageKey!=='website'?pageKey:document.documentElement.dataset.calculator;
  // Keep the six calculator tiles in the content area on every screen.
  // Only the independent dropdown belongs inside the header, including portrait.
  if(key==='settlement'||calculators.some(item=>item.id===key))picker.value=key;
  else picker.value='budget';
  setOpen(false);
  menu.classList.remove('nic-portrait-calculator-menu','nic-portrait-tiles-only');
  menu.hidden=true;
  if(calculatorMenuAnchor?.parentNode&&menu.previousSibling!==calculatorMenuAnchor)calculatorMenuAnchor.after(menu);
  if(compact.parentElement!==dropdownShell)dropdownShell.append(compact);
  compact.classList.add('nic-desktop-calculator-controls');
  dropdownShell.hidden=false;
  if(dropdownShell.parentElement!==header)positionGlobalDropdown();
  refreshNavigationVisibility();
  window.NICHeader?.refresh();
 }
 picker.addEventListener('change',()=>{
  renderSelection();
  setOpen(false);
  if(menu.classList.contains('nic-standalone-calculator-menu')){
   // Standalone information shells do not contain calculator forms.
   // Load the full calculator document rather than switching an empty shell.
   const route=Object.keys(routes).find(path=>routes[path]===picker.value);
   if(route){rememberDestination(picker.value);location.assign(routeHref(route));}
  }else select(picker.value,true);
 });
 function refreshNavigationVisibility(){
  const screen=navigationMobileQuery.matches?'mobile':'desktop';
  const dropdownPage=displayPage();
  const publicView=!document.body.matches('.nic-admin-open,.nic-legal-open');
  const showHeader=!publicView||navigationAllowed(dropdownPage,screen,'header');
  header.classList.toggle('nic-hero-image-hidden',!showHeader);
  // Dropdown destinations are independent from the separately controlled tile bar.
  for(const item of rows)item.hidden=false;
  for(const option of picker.options)option.disabled=false;
  const showDropdown=navigationAllowed(dropdownPage,screen,'dropdown')&&publicView;
  header.classList.toggle('nic-hero-no-dropdown',!showDropdown);
  // Keep the entire dropdown row in normal flow so header height and title
  // position do not change with page-specific visibility settings.
  if(!showDropdown&&dropdownShell.contains(document.activeElement))document.activeElement.blur();
  compact.hidden=false;
  dropdownShell.hidden=false;
  dropdownShell.classList.toggle('nic-dropdown-reserved',!showDropdown);
  dropdownShell.inert=!showDropdown;
  if(showDropdown)dropdownShell.removeAttribute('aria-hidden');
  else dropdownShell.setAttribute('aria-hidden','true');
  menu.hidden=true;
  renderSelection();
  if(!showDropdown)setOpen(false);
 }
 window.NICNavigationVisibility={refresh:sync};
 navigationMobileQuery.addEventListener('change',sync);
 window.addEventListener('nic-calculator-changed',sync);
 window.addEventListener('nic-route-changed',sync);
 window.addEventListener('popstate',sync);
 // Direct and in-document entry into the Mieter-App change the URL and replace the content.
 let lastPage=displayPage();
 new MutationObserver(()=>{const page=displayPage();if(page!==lastPage){lastPage=page;sync();}}).observe(main,{childList:true,subtree:true});
 sync();
}

function initWelcome(){
 if(document.documentElement.dataset.nicPage!=='website')return;
 const main=document.querySelector('main.section')||document.querySelector('main'),menu=document.querySelector('.deal-type-card');
 if(!main)return;
 const settings=window.NICSettings.current,home=settings.meta.website;
 if(!/^#(?:admin(?:-|$)|account$|impressum$|agbs$|datenschutz$|haftungsausschluss$|cookie-hinweis$)/.test(location.hash)){
  applyHeader('welcome');
  window.NICSettings.applyMeta(settings,'website');
 }
 let intro=document.getElementById('nic-home-intro');
 if(!intro){
  const template=document.createElement('template');template.innerHTML=''/* HOME_MARKUP */;
  intro=template.content.firstElementChild;
 }
 if(intro.parentElement!==main)main.prepend(intro);
 const content=window.NICSettings.current.content.welcome;
 const signature=JSON.stringify([content.title,content.description,settings.company]);
 if(intro.dataset.contentSignature!==signature){
  intro.querySelector('[data-home-title]').textContent=content.title;
  intro.querySelector('[data-home-description]').replaceChildren(window.NICSettings.contentFragment(content.description,settings));
  intro.dataset.contentSignature=signature;
 }

 document.body.classList.remove('nic-finance-active');
 document.body.classList.add('nic-home-active');
 active='home';
 window.NICExplanations.showHome(intro.querySelector('.nic-home-copy'));
 document.documentElement.dataset.calculator='home';document.body.dataset.calculator='home';
 if(menu)menu.hidden=true;
}
window.addEventListener('nic-settings-updated',()=>{if(document.body.classList.contains('nic-home-active'))initWelcome();});
window.addEventListener('DOMContentLoaded',()=>{
 const css=document.createElement('style');css.textContent='.nic-finance-active main.section > :not(.deal-type-card):not(#nicFinanceModule):not(#nic-home-intro):not(.nic-explanation-card){display:none!important}#nicFinanceModule[hidden]{display:none!important}.deal-type-card[hidden]{display:none!important}.nic-home-intro{margin:20px 0 24px;padding:26px 30px;border:1px solid #e2e9e5;border-radius:12px;background:#f6f1e9;color:#263b3a}.nic-home-intro h2{margin:0;color:#075c55;font-size:26px}.nic-home-description{margin-top:10px;max-width:780px;line-height:1.55}.nic-home-actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:18px}.nic-home-actions a,.nic-home-actions button{display:inline-flex;min-height:44px;align-items:center;padding:10px 18px;border:1px solid #075c55;border-radius:12px;background:linear-gradient(135deg,#16867a,#075c55);color:#fff;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}.nic-home-actions a{background:#fff;color:#075c55}[data-nic-site-nav]{display:flex;align-items:center;justify-content:flex-end;gap:clamp(10px,1.4vw,20px);margin-left:auto}[data-nic-site-nav] a{color:#263b3a;font-size:14px;text-decoration:none;white-space:nowrap}.nic-brand-bar:has([data-nic-site-nav]){grid-template-columns:170px minmax(0,1fr) auto}.nic-brand-bar [data-nic-site-nav]{grid-column:1/-1;grid-row:2;padding-top:9px;border-top:1px solid #e9e1d6}.nic-menu-toggle{display:none;border:1px solid #dce6e1;border-radius:10px;background:#fff;color:#075c55;font-size:22px;padding:5px 10px}@media(max-width:700px),(max-width:1024px) and (max-height:600px) and (orientation:landscape){.nic-brand-bar:has([data-nic-site-nav]){grid-template-columns:minmax(0,1fr) auto auto!important;position:relative}.nic-brand-bar a.nic-login-button{grid-column:2!important;grid-row:1!important}.nic-brand-bar .nic-brand-description{display:none!important}.nic-brand-bar [data-nic-site-nav]{display:none;position:absolute;z-index:100;top:100%;left:0;right:0;grid-column:auto;grid-row:auto;margin:0;padding:16px;background:#fff;border-top:1px solid #e2e9e5;box-shadow:0 10px 20px #263b3a18;flex-direction:column;align-items:flex-start}.nic-brand-bar [data-nic-site-nav].is-open{display:flex}.nic-brand-bar .nic-menu-toggle{display:inline-flex!important;grid-column:3!important;grid-row:1!important;align-items:center;justify-content:center;box-sizing:border-box;width:44px;height:44px;min-width:44px;padding:9px;margin:0;flex:none;cursor:pointer}.nic-brand-bar .nic-menu-toggle:focus-visible{outline:3px solid #b37b00;outline-offset:3px}.nic-home-intro{padding:22px 18px}.nic-home-actions{flex-direction:column}.nic-home-actions>*{justify-content:center}}';css.textContent+='@media(max-width:700px) and (orientation:portrait){.nic-brand-bar a.nic-login-button{box-sizing:border-box!important;width:44px!important;height:44px!important;padding:9px!important;gap:0!important}.nic-brand-bar a.nic-login-button>span{display:none!important}}';document.head.append(css);
 createSiteNavigation();
 // The shared calculator menu may be inserted after DOMContentLoaded by the
 // site build. Initialize only after the direct route has its real menu.
 function isDirectFinanceRoute(){
  return routeKey(location.pathname)==='finance'||document.documentElement.dataset.nicPage==='finance';
 }
 function ensureDirectFinanceRoute(){
  if(!isDirectFinanceRoute())return true;
  try{
   initResponsiveCalculatorMenu();
   if(!document.getElementById('nicFinanceModule'))select('finance');
   return !!document.getElementById('nicFinanceModule');
  }catch(error){console.error(error);return false;}
 }
 function startDirectFinanceWhenMenuExists(){
  if(ensureDirectFinanceRoute())return;
  const observer=new MutationObserver(()=>{
   if(ensureDirectFinanceRoute())observer.disconnect();
  });
  observer.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(()=>observer.disconnect(),15000);
 }
 function startDirectRoute(){
  const key=routeKey(location.pathname)||(
   document.documentElement.dataset.nicPage==='finance'?'finance':null
  );
  if(key==='finance'){startDirectFinanceWhenMenuExists();if(incomingDestination===key)scrollDestination(key);return;}
  initResponsiveCalculatorMenu();
  if(key){
   if(key===active){
    applyHeader(key);
    window.NICHeader?.refresh();
    window.NICSettings?.syncCalculatorMenu(key);
   }else select(key);
   if(incomingDestination===key)scrollDestination(key);
  }
 }
 // Start the finance route immediately when its shared calculator menu appears;
 // settings loading must not leave a direct visit on the default Budget view.
 startDirectFinanceWhenMenuExists();
 window.NICSettings.init().then(startDirectRoute,async error=>{
  console.error(error);
  try{
   const response=await fetch(new URL('site-settings.json',window.NICSettings.ROOT),{cache:'no-store'});
   if(!response.ok)throw new Error('Gebündelte Einstellungen konnten nicht geladen werden.');
   window.NICSettings.useFallback(await response.json());
  }catch(fallbackError){console.error(fallbackError);}
  startDirectRoute();
 });
});
window.NICContent={refresh(){if(document.body.classList.contains('nic-content-active')&&contentRoutes[active])showContent(active,true);}};
window.NICHome={refresh(){if(document.body.classList.contains('nic-home-active'))initWelcome();}};
window.NICCalculatorNavigation={select,scrollDestination,restore(){}};
})();
