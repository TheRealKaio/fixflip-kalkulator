(function(){
'use strict';
const S=window.NICSettings;if(!S)return;
const labels=S.legalLabels||{impressum:'Impressum',datenschutz:'Datenschutz',agbs:'AGBs',haftungsausschluss:'Haftungsausschluss'};
const hero=document.querySelector('.app > .hero'),title=document.getElementById('heroTitle'),text=document.getElementById('heroText');
if(!hero||!title){if(/\/impressum\/?$/.test(location.pathname))location.replace(new URL('#impressum',S.ROOT).href);return;}
let active=null,panel=null,article=null,snapshot=null,opener=null,returnPoint=null;
const pageUrl=()=>location.pathname+location.search+location.hash;
function returnToOrigin(){
 if(history.state?.nicLegalReturn){history.back();return;}
 // A directly opened legal link has no previous in-app page to restore.
 window.location.assign(S.ROOT.href);
}
const key=()=>{const k=location.hash.slice(1);return Object.hasOwn(labels,k)&&(!['widerruf','avv'].includes(k)||!!S.current?.legal?.[k])?k:null;};
function node(tag,value,parent){const el=document.createElement(tag);if(value!==undefined)el.textContent=value;if(parent)parent.append(el);return el;}
function operator(){const s=S.current;if(!s)return;const box=node('section',undefined,article);box.className='nic-legal-operator';node('h2',active==='datenschutz'?'Verantwortlicher':'Anbieter',box);const wanted=['Anbieter','Vertreten durch','Anschrift','Kontakt'];const parts=S.imprint(s).filter(x=>wanted.includes(x.label));if(!parts.length){node('p','Die Betreiberangaben wurden noch nicht veröffentlicht.',box);return;}for(const item of parts){const p=node('p',item.value,box);p.dataset.companyGroup=item.label;}}
function render(){
 if(!article||!active)return;article.replaceChildren();
 if(S.current?.legal?.[active]){article.append(S.legalFragment(S.current.legal[active],S.current));}
 else if(active==='cookie-hinweis'){article.append(S.legalFragment(S.legalSource(S.current,active),S.current));}
 else if(active==='impressum'){
  const parts=S.current?S.imprint(S.current):[];
  if(!parts.length)node('p','Die Betreiberangaben wurden noch nicht veröffentlicht.',article);
  for(const {label,value} of parts){node('h2',label,article);node('p',value,article);}
 }else if(active==='haftungsausschluss'){
  const source=document.querySelector('#legalDisclaimerPage .legal-page-card');
  if(source)for(const child of source.children){if(child.tagName==='H1')continue;article.append(child.cloneNode(true));}
  else {const defaults=JSON.parse(document.getElementById('nic-pdf-defaults')?.textContent||'{}');if(defaults.disclaimer)article.append(S.legalFragment(defaults.disclaimer,S.current));}
 }else{
  operator();
  node('h2','Inhalt noch nicht hinterlegt',article);
  node('p',active==='datenschutz'?'Die vollständige Datenschutzerklärung wird noch erstellt. Die hier angezeigten Betreiberangaben ersetzen keine vollständige Datenschutzerklärung.':'Ein vollständiger AGB-Text wurde noch nicht hinterlegt. Die hier angezeigten Anbieterangaben stellen keine Allgemeinen Geschäftsbedingungen dar.',article);
 }
 if(['datenschutz','cookie-hinweis'].includes(active)&&S.budgetStatisticsNotice){node('h2','Interne Budgetrechner-Statistik',article);node('p',S.budgetStatisticsNotice,article);}
 if(active==='cookie-hinweis'){const button=node('button','Cookie-Einstellungen ändern',article);button.type='button';button.addEventListener('click',()=>window.NICAnalytics?.openConsent());}
}
function close(){
 if(!active)return;active=null;
 const robots=document.head?.querySelector?.('meta[name="robots"]');if(robots&&snapshot?.robotsContent!==undefined)robots.content=snapshot.robotsContent;document.body.classList.remove('nic-legal-open');panel.hidden=true;title.innerHTML=snapshot.title;text.textContent=snapshot.text;document.title=snapshot.documentTitle;
 const origin=returnPoint;
 if(origin&&pageUrl()===origin.url){
  // Wait for the shared router/header to finish restoring the original view.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
   if(!active&&pageUrl()===origin.url){opener?.focus({preventScroll:true});window.scrollTo(origin.x,origin.y);}
  }));
 }
}
function open(next){
 if(!next){const was=active;close();if(was)opener?.focus({preventScroll:true});return;}
 if(!active){snapshot={title:title.innerHTML,text:text.textContent,documentTitle:document.title,robotsContent:document.head?.querySelector?.('meta[name="robots"]')?.content||'index,follow'};returnPoint=history.state?.nicLegalReturn||null;}
 if(!panel){panel=node('section');panel.id='nicLegalPanel';const back=node('button','ZURÜCK',panel);const arrow=document.createElement('span');arrow.setAttribute('aria-hidden','true');arrow.innerHTML='<svg class="nic-direction-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';back.prepend(arrow);back.type='button';back.className='nic-admin-back';back.setAttribute('aria-label','Zurück zur vorherigen Seite');back.addEventListener('click',returnToOrigin);article=node('article',undefined,panel);article.className='nic-legal-card';hero.after(panel);}
 const metaRobots=document.head?.querySelector?.('meta[name="robots"]')||document.head?.appendChild?.(Object.assign(document.createElement('meta'),{name:'robots'}));
 if(metaRobots&&metaRobots.content!=='noindex,nofollow')metaRobots.content=S.current?.seoIndexing?.[next]===true?'index,follow':'noindex,follow';
 active=next;panel.hidden=false;document.body.classList.add('nic-legal-open');panel.setAttribute('aria-label',labels[next]);title.textContent=labels[next];text.textContent='Rechtliche Informationen zu Neustart ImmoCheck';document.title=labels[next]+' | Neustart ImmoCheck';
 render();
 document.getElementById('sheetBackdrop')?.classList.remove('show');document.getElementById('legalDisclaimerPage')?.classList.remove('show');
 // Legal routes always begin at the top of the shared header, including the disclaimer sheet route.
 if(typeof window.scrollTo==='function')window.scrollTo(0,0);
}
function route(){if(S.current)open(key());}
// Close before the admin takes its header snapshot; open after it restores the calculator header.
for(const event of ['popstate','hashchange']){window.addEventListener(event,()=>{if(active&&key()!==active)close();},true);window.addEventListener(event,route);}
document.querySelectorAll('[data-legal-placeholder]').forEach(a=>{const k=a.dataset.legalPlaceholder;if(Object.hasOwn(labels,k)){a.href='#'+k;a.removeAttribute('target');}});
window.addEventListener('click',e=>{
 const el=e.target.closest?.('[data-legal-placeholder],[data-nic-legal],#legalDisclaimerSheetCta,#nicAccountLink');if(!el||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 if(el.id==='nicAccountLink'){close();return;}
 const next=el.dataset.legalPlaceholder||el.dataset.nicLegal||(el.id==='legalDisclaimerSheetCta'?'haftungsausschluss':null);if(!Object.hasOwn(labels,next))return;
 e.preventDefault();e.stopImmediatePropagation();opener=el;
 if(location.hash!=='#'+next){
  const origin=active?returnPoint:!key()?{url:pageUrl(),x:window.scrollX||0,y:window.scrollY||0}:null;
  const state={...history.state,nicLegalReturn:origin};
  // Switching between legal notices keeps the same original return destination.
  if(active)history.replaceState(state,'',location.pathname+location.search+'#'+next);
  else history.pushState(state,'',location.pathname+location.search+'#'+next);
 }
 // Notify the existing admin router before displaying the legal content.
 window.dispatchEvent(new Event('hashchange'));title.setAttribute('tabindex','-1');title.focus({preventScroll:true});
},true);
window.NICLegal={refresh(){if(active){title.textContent=labels[active];text.textContent='Rechtliche Informationen zu Neustart ImmoCheck';document.title=labels[active]+' | Neustart ImmoCheck';render();}else if(key())open(key());}};
route();
})();
