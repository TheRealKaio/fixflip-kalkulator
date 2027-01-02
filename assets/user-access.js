(function(){
'use strict';
const ROOT=new URL('.',document.currentScript.src);
let config=null,boot=null,user=null,csrf=null,revision=null,authPending=null,requestPending=false,authControlsVersion=0,totpRequiredReady=false,maintenanceActive=false;
let demoTemplateVersion=0;
const demoTemplatePreviewKey='nic-preview-demo-template-v1';
// The shared top sheet is nonmodal. A confirmation belongs to a separate
// native modal sheet, so informational notices never block the current task.
let dismissNotice,dismissConfirm,noticeSequence=0;
function noticeHost(){
 const workspace=document.querySelector?.('[data-settlement]')?.shadowRoot;
 const opened=root=>{
  try{return [...(root?.querySelectorAll('dialog:modal')||[])];}
  catch{return [...(root?.querySelectorAll('dialog[open]')||[])];}
 };
 return [...opened(document),...opened(workspace)].at(-1)||document.body;
}
function noticeActiveElement(root=document){
 let active=root?.activeElement;
 while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;
 return active;
}
function noticeCloseButton(label){
 const close=element('button',null,{type:'button','aria-label':label,'data-nic-plain-close':''});
 const closeIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
 closeIcon.setAttribute('viewBox','0 0 24 24');closeIcon.setAttribute('aria-hidden','true');
 const cross=document.createElementNS('http://www.w3.org/2000/svg','path');
 cross.setAttribute('d','M6 6l12 12M18 6L6 18');cross.setAttribute('fill','none');cross.setAttribute('stroke','currentColor');cross.setAttribute('stroke-width','1.5');cross.setAttribute('stroke-linecap','round');closeIcon.append(cross);close.append(closeIcon);
 closeIcon.style.cssText='display:block;width:24px;height:24px;flex:none;pointer-events:none';
 close.style.cssText='all:unset;box-sizing:border-box;display:grid;place-items:center;width:44px;height:44px;min-width:44px;min-height:44px;color:#172033;cursor:pointer;grid-area:close;align-self:start;justify-self:end';
 for(const [property,value] of Object.entries({background:'transparent',border:'0',boxShadow:'none',filter:'none',transform:'none',padding:'0',margin:'0'}))close.style.setProperty(property.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),value,'important');
 close.style.setProperty('color','#172033','important');
 close.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')closeIcon.style.transform='scale(1.0208333333)';});
 close.addEventListener('pointerleave',()=>{closeIcon.style.transform='none';});
 return close;
}
function noticeText(value){return String(value??'').trim();}
function noticeType(message,title,kind,persistent,legacyClass,retry){
 if(['success','warning','info','progress'].includes(kind))return kind;
 if(retry||/fehler|fehlgeschlagen|ungültig|konnte[n]? nicht|kann nicht|nicht (?:vollständig |sicher |mehr |erneut )?(?:eingelesen|gespeichert|bestätigt|abgeschlossen|übernommen|geladen|gelesen|möglich|verfügbar)|nicht erreichbar|benutzerkonto gewechselt|bitte .*prüf/iu.test(title+' '+message))return 'warning';
 if(legacyClass==='import-progress-dialog')return 'progress';
 if(!persistent&&/erfolgreich|gespeichert|übernommen|gelöscht|abgemeldet|gemeldet|geändert/iu.test(title+' '+message))return 'success';
 return 'info';
}
function noticeActionButton(label,primary=false,signalColor=''){
 const button=element('button',label,{type:'button'});
 button.style.cssText=primary
  ?'box-sizing:border-box;min-height:44px;max-width:100%;min-width:0;padding:8px 16px;border:0;border-radius:var(--nic-corner-radius,12px);background:var(--nic-highlight-bg,#f7ca43);color:#172033;font:inherit;font-weight:700;cursor:pointer;white-space:normal;overflow-wrap:anywhere'
  :'all:unset;box-sizing:border-box;display:inline-flex;justify-content:center;align-items:center;min-height:44px;max-width:100%;min-width:0;padding:8px 12px;color:var(--nic-green,#14624a);font:inherit;font-weight:650;text-decoration:underline;text-underline-offset:3px;cursor:pointer;white-space:normal;text-align:center;overflow-wrap:anywhere';
 if(primary){button.style.setProperty('background',signalColor||'var(--nic-highlight-bg,#f7ca43)','important');button.style.setProperty('border','0','important');button.style.setProperty('color','#172033','important');}
 else button.style.setProperty('color','var(--nic-green,#14624a)','important');
 if(!primary){
  for(const [property,value] of Object.entries({background:'transparent',border:'0','box-shadow':'none',filter:'none',transform:'none'}))button.style.setProperty(property,value,'important');
 }
 button.addEventListener('focus',()=>{
  if(button.matches(':focus-visible')){
   if(primary){button.style.outline='2px solid currentColor';button.style.outlineOffset='2px';}
   else button.style.textDecorationThickness='3px';
  }
 });
 button.addEventListener('blur',()=>{button.style.outline='';button.style.outlineOffset='';button.style.textDecorationThickness='';});
 return button;
}
function showNotice(message,{persistent=true,legacyClass='',title='',details='',summary='',kind='',retry=null,signalColor='',confirmation=null}={}){
 if(confirmation)return showConfirmation(message,{title,action:confirmation.label,signalColor}).then(confirmation.resolve);
 dismissNotice?.();
 message=noticeText(message);title=noticeText(title);details=noticeText(details);summary=noticeText(summary);
 const type=noticeType(message,title,kind,persistent,legacyClass,retry);
 const host=noticeHost(),modal=host!==document.body?host:null;
 const focusBefore=noticeActiveElement(host.getRootNode()),viewport=window.visualViewport;
 const id=++noticeSequence;
 const box=element('div',null,{class:'nic-global-notice'+(legacyClass?' '+legacyClass:''),lang:'de','data-nic-notice-kind':type});
 const announcement=element('div',null,{role:type==='warning'?'alert':'status'});
 const accent=element('span',null,{'aria-hidden':'true'});
 const icon=element('span',type==='success'?'✓':type==='warning'?'!':'i',{'aria-hidden':'true'});
 const text=element('div',null,{class:'nic-notice-summary'});
 const heading=element('strong',null,{class:'nic-notice-heading'});
 const body=element('div',null,{class:'nic-notice-subtext'});
 const close=noticeCloseButton('Hinweis schließen');
 const panel=element('div',null,{id:'nic-notice-details-'+id,class:'nic-notice-details',role:'region','aria-label':'Vollständiger Hinweis',tabindex:'0'});
 const detailsButton=noticeActionButton('Details');detailsButton.setAttribute('aria-controls',panel.id);detailsButton.setAttribute('aria-expanded','false');
 const actions=element('div',null,{class:'nic-notice-actions'});
 const retrySpec=typeof retry==='function'?{run:retry}:retry;
 const retryButton=typeof retrySpec?.run==='function'?noticeActionButton(retrySpec.label||'Erneut versuchen',true,signalColor):null;
 const retryStatus=element('p',null,{role:'status',class:'nic-notice-retry-status'});
 const retryError=element('div',null,{class:'nic-notice-retry-error'});
 const listeners=new AbortController();const {signal}=listeners;
 let opened=false,hasMore=false,busy=false,closed=false,retryFailure='',frame,timer;
 const accentColor=signalColor||'var(--nic-highlight-bg,#f7ca43)';
 box.style.cssText='position:fixed;inset:auto;top:12px;left:50%;transform:translateX(-50%);box-sizing:border-box;z-index:2147483646;margin:0;padding:12px 12px 12px 16px;display:grid;grid-template-columns:minmax(0,1fr) 44px;grid-template-areas:"message close" "details details" "retryStatus retryStatus" "actions actions";align-items:start;gap:4px 8px;border:1px solid #d9e3de;border-radius:12px;background:#fff;color:#172033;box-shadow:0 6px 16px rgba(32,53,45,.12);font:400 var(--nic-body-font-size,16px)/1.35 var(--nic-body-font-family,system-ui,sans-serif);text-align:left;overflow:auto;overscroll-behavior:contain';
 box.style.setProperty('background','#fff','important');
 accent.style.cssText='position:absolute;inset:10px auto 10px 2px;width:4px;border-radius:4px;pointer-events:none';
 accent.style.background=accentColor;
 announcement.style.cssText='grid-area:message;min-width:0;align-self:center;display:grid;grid-template-columns:24px minmax(0,1fr);align-items:start;gap:8px';
 icon.style.cssText='display:grid;place-items:center;width:24px;height:24px;border-radius:50%;font:700 16px/1 system-ui,sans-serif;color:#075c55;background:#e6f4ed';
 if(type==='warning'){icon.style.background='#fff1c6';icon.style.color='#172033';}
 if(type==='progress'){icon.textContent='…';}
 text.style.cssText='min-width:0;white-space:normal;overflow-wrap:break-word;word-break:normal;hyphens:auto;-webkit-hyphens:auto';
 heading.style.cssText='display:block;font:inherit;font-weight:700;overflow-wrap:break-word;color:'+(type==='success'?'var(--nic-green,#075c55)':'inherit');
 body.style.cssText='display:block;font:inherit;color:#526174;overflow-wrap:break-word';
 text.append(heading,body);
 announcement.append(icon,text);
 for(const node of [box,announcement,text]){node.style.setProperty('font-size','var(--nic-body-font-size,16px)','important');node.style.setProperty('font-weight','400','important');node.style.setProperty('filter','none','important');}
 panel.style.cssText='grid-area:details;display:none;min-width:0;max-height:300px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;padding:10px 4px 6px;border-top:1px solid #d9e3de;white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal;hyphens:auto;-webkit-hyphens:auto;font:inherit;color:inherit';
 const detailTitle=element('strong',title||'Hinweis');detailTitle.style.display='block';
 const detailBody=element('div',message);
 if(title)panel.append(detailTitle);
 panel.append(detailBody);
 if(details){const fileLabel=element('strong','Dateidetails');fileLabel.style.cssText='display:block;margin-top:8px';panel.append(fileLabel,element('div',details));}
 retryError.style.cssText='display:none;margin-top:8px';panel.append(retryError);
 actions.style.cssText='grid-area:actions;display:none;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap';
 if(retryButton)actions.append(retryButton);
 actions.append(detailsButton);
 retryStatus.style.cssText='grid-area:retryStatus;display:none;margin:0;color:#526174;font:inherit';
 box.append(accent,announcement,close,panel,retryStatus,actions);
 const firstSentence=message.match(/^.*?(?:[.!?](?=\s|$)|\n)/u)?.[0]?.trim()||message;
 let previewHead=summary||title||firstSentence,previewBody=summary?'':title?message:message.slice(firstSentence.length).trim();
 if(!previewHead&&previewBody){previewHead=previewBody;previewBody='';}
 const restore=()=>{
  if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
 };
 const dismiss=()=>{
  if(closed)return;
  closed=true;
  const focused=box.contains(noticeActiveElement(host.getRootNode()));
  listeners.abort();clearTimeout(timer);cancelAnimationFrame(frame);box.remove();
  if(dismissNotice===dismiss)dismissNotice=null;
  if(focused)restore();
 };
 dismissNotice=dismiss;
 const setCompact=(head,content)=>{
  heading.textContent=head;body.textContent=content;
  heading.style.display=head?'block':'none';body.style.display=content?'block':'none';
 };
 // Keep whole words in the two-line overview. Every omitted part remains
 // available as the original full message, not as artificial notice pages.
 function fitWords(value,render,fits){
  const words=value.match(/\S+(?:\s+|$)/gu)||[];
  let low=0,high=words.length;
  while(low<high){
   const mid=Math.ceil((low+high)/2);
   render(words.slice(0,mid).join('').trimEnd()+' …');
   if(fits())low=mid;else high=mid-1;
  }
  return low?words.slice(0,low).join('').trimEnd()+' …':'';
 }
 function renderCompact(){
  let clipped=false;
  const fits=()=>text.offsetHeight<=2*parseFloat(getComputedStyle(text).lineHeight)+1;
  setCompact(previewHead,'');
  if(!fits()){
   const shortened=fitWords(previewHead,head=>setCompact(head,''),fits);
   setCompact(shortened||(type==='warning'?'Bitte prüfen':'Hinweis'),'');clipped=true;
  }else if(previewBody){
   setCompact(previewHead,previewBody);
   if(!fits()){
    const shortened=fitWords(previewBody,content=>setCompact(previewHead,content),fits);
    setCompact(previewHead,shortened);clipped=true;
   }
  }
  hasMore=Boolean(clipped||details||retryFailure||(summary&&(summary!==message||title)));
  if(hasMore)clearTimeout(timer);
  if(!hasMore)opened=false;
  detailsButton.style.display=hasMore?'inline-flex':'none';
  detailsButton.setAttribute('aria-expanded',String(opened));
  detailsButton.textContent=opened?'Details schließen':'Details';
  panel.style.display=opened?'block':'none';
  actions.style.display=hasMore||retryButton?'flex':'none';
  retryError.textContent=retryFailure?'Erneuter Versuch: '+retryFailure:'';
  retryError.style.display=retryFailure?'block':'none';
 }
 function layout(){
  if(closed||!box.isConnected)return;
  const viewWidth=viewport?.width??document.documentElement.clientWidth;
  const viewHeight=viewport?.height??window.innerHeight;
  const viewLeft=viewport?.offsetLeft??0,viewTop=viewport?.offsetTop??0;
  const header=document.querySelector('#nicBrandBar,.nic-brand-bar')||document.querySelector('.app > .hero,body > header');
  const bounds=header?.getBoundingClientRect();
  const fallback=document.querySelector('.app')?.getBoundingClientRect();
  const widthBounds=bounds?.width?bounds:fallback?.width?fallback:null;
  const left=Math.max(viewLeft+12,widthBounds?.left??0),right=Math.min(viewLeft+viewWidth-12,widthBounds?.right??Infinity);
  const zoom=box.currentCSSZoom||1,available=right>left?right-left:viewWidth-24;
  const center=right>left?(left+right)/2:viewLeft+viewWidth/2;
  const below=bounds?.height&&bounds.bottom>viewTop?bounds.bottom+8:viewTop+12;
  const top=viewTop+viewHeight-below>=200?below:viewTop+12;
  box.style.left=center/zoom+'px';box.style.top='max('+top/zoom+'px,calc(env(safe-area-inset-top,0px) + 8px))';
  box.style.width=Math.max(0,Math.min(600*zoom,available))/zoom+'px';
  const actualTop=Math.max(top,box.getBoundingClientRect().top);
  const maxHeight=Math.max(44,(viewTop+viewHeight-actualTop-12)/zoom);
  box.style.maxHeight=maxHeight+'px';
  renderCompact();
  const reserve=Math.max(44,announcement.offsetHeight)+actions.offsetHeight+retryStatus.offsetHeight+38;
  panel.style.maxHeight=Math.max(60,Math.min(320,maxHeight-reserve))+'px';
 }
 const scheduleLayout=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(layout);};
 const scheduleDismiss=()=>{
  clearTimeout(timer);
  if(!closed&&!persistent&&type!=='warning'&&type!=='progress'&&!hasMore&&!retryButton&&!box.matches(':hover')&&!box.contains(noticeActiveElement(host.getRootNode())))timer=setTimeout(dismiss,6000);
 };
 close.addEventListener('click',dismiss);
 detailsButton.addEventListener('click',()=>{if(hasMore){opened=!opened;layout();if(opened)panel.scrollTop=0;}});
 retryButton?.addEventListener('click',async()=>{
  if(busy||closed)return;
  busy=true;retryButton.disabled=true;retryButton.style.opacity='.65';
  retryStatus.style.display='block';retryStatus.textContent='Wird erneut versucht …';
  layout();
  try{
   const result=await retrySpec.run();
   if(closed)return;
   // A retry only clears the error after explicit confirmation by its
   // caller; an undefined return does not imply a successful save.
   if(result===true||result?.ok===true){dismiss();return;}
   retryFailure=noticeText(result?.message)||'Der erneute Versuch wurde nicht bestätigt.';
   retryStatus.textContent='Erneuter Versuch nicht bestätigt.';
  }catch(error){if(!closed){retryFailure=noticeText(error?.message||error);retryStatus.textContent='Erneuter Versuch fehlgeschlagen.';}}
  finally{if(!closed){busy=false;retryButton.disabled=false;retryButton.style.opacity='';layout();}}
 });
 box.addEventListener('pointerenter',()=>clearTimeout(timer),{signal});
 box.addEventListener('pointerleave',scheduleDismiss,{signal});
 box.addEventListener('focusin',()=>clearTimeout(timer),{signal});
 box.addEventListener('focusout',()=>queueMicrotask(scheduleDismiss),{signal});
 window.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&box.isConnected){event.preventDefault();event.stopPropagation();dismiss();}
 },{capture:true,signal});
 modal?.addEventListener('close',dismiss,{once:true,signal});
 window.addEventListener('resize',scheduleLayout,{signal});
 viewport?.addEventListener('resize',scheduleLayout,{signal});
 viewport?.addEventListener('scroll',scheduleLayout,{signal});
 if(typeof box.showPopover==='function')box.setAttribute('popover','manual');
 host.append(box);
 if(box.hasAttribute('popover')){try{box.showPopover();}catch{box.removeAttribute('popover');}}
 layout();scheduleDismiss();
 box.dismiss=dismiss;
 return box;
}
function showConfirmation(message,{title='',action='Bestätigen',signalColor=''}={}){
 dismissNotice?.();dismissConfirm?.();
 title=noticeText(title)||'Bitte bestätigen';message=noticeText(message);
 // Keep lightweight/legacy runtime fixtures and older browsers safe without
 // requiring any modal DOM APIs or accidentally granting a confirmation.
 if(typeof document.createElement?.('dialog')?.showModal!=='function')return Promise.resolve(typeof window.confirm==='function'&&window.confirm(title+'\n\n'+message)===true);
 return new Promise(resolve=>{
  const host=noticeHost(),parentModal=host!==document.body?host:null,viewport=window.visualViewport;
  const id=++noticeSequence,focusBefore=noticeActiveElement(host.getRootNode());
  const dialog=element('dialog',null,{class:'nic-confirm-sheet',lang:'de','aria-labelledby':'nic-confirm-title-'+id,'aria-describedby':'nic-confirm-text-'+id});
  const style=element('style',`.nic-confirm-sheet::backdrop{background:rgba(24,36,45,.42)}
   .nic-confirm-sheet{transition:none!important;animation:none}
   .nic-confirm-sheet [data-nic-plain-close]{outline:none!important}
   @keyframes nic-confirm-sheet-enter{from{transform:translate(-50%,100%);opacity:.92}to{transform:translate(-50%,0);opacity:1}}
   @media(max-width:700px),(orientation:landscape) and (max-width:1023px) and (max-height:500px){.nic-confirm-sheet[open]{animation:nic-confirm-sheet-enter .2s ease-out both}}
   @media(prefers-reduced-motion:reduce){.nic-confirm-sheet[open]{animation:none!important}}
  `);
  const handle=element('span',null,{'aria-hidden':'true'});
  const header=element('header');
  const heading=element('h2',title,{id:'nic-confirm-title-'+id});
  const close=noticeCloseButton('Schließen');
  const content=element('div',message,{id:'nic-confirm-text-'+id,tabindex:'0'});
  // The settlement workspace hides public site <footer> elements globally.
  // This action group is part of the decision sheet, not a site footer.
  const footer=element('div',null,{class:'nic-confirm-actions',role:'group','aria-label':'Entscheidung'});
  const cancel=element('button','Abbrechen',{type:'button',autofocus:''});
  const accept=noticeActionButton(noticeText(action)||'Bestätigen',true,signalColor);
  const listeners=new AbortController();const {signal}=listeners;
  let closed=false,frame,observer;
  dialog.style.cssText='position:fixed;inset:auto;box-sizing:border-box;display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:12px;margin:0;padding:18px;border:1px solid #d9e3de;border-radius:16px;background:#fff;color:#172033;width:min(560px,calc(100% - 24px));max-width:none;overflow:auto;overscroll-behavior:contain;text-align:left;font:400 var(--nic-body-font-size,16px)/1.45 var(--nic-body-font-family,system-ui,sans-serif);box-shadow:0 16px 40px rgba(20,37,42,.18)';
  handle.style.cssText='display:none;width:40px;height:4px;background:#c4ceca;border-radius:4px;justify-self:center';
  header.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:center;gap:8px';
  heading.style.cssText='margin:0;min-width:0;font:700 var(--nic-h2-font-size,20px)/1.25 var(--nic-body-font-family,system-ui,sans-serif);color:inherit;overflow-wrap:anywhere;outline:none';
  close.style.gridArea='auto';header.append(heading,close);
  content.style.cssText='min-width:0;min-height:48px;overflow:auto;scrollbar-width:thin;overscroll-behavior:contain;white-space:pre-wrap;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto';
  footer.style.cssText='display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;align-items:center';
  cancel.style.cssText='box-sizing:border-box;min-height:44px;max-width:100%;padding:8px 16px;border:1px solid var(--nic-green,#075c55);border-radius:var(--nic-corner-radius,12px);background:#fff;color:var(--nic-green,#075c55);font:inherit;font-weight:650;cursor:pointer;white-space:normal';
  cancel.style.setProperty('background','#fff','important');cancel.style.setProperty('border','1px solid var(--nic-green,#075c55)','important');cancel.style.setProperty('color','var(--nic-green,#075c55)','important');
  footer.append(cancel,accept);dialog.append(style,handle,header,content,footer);
  const finish=value=>{
   if(closed)return;
   closed=true;listeners.abort();cancelAnimationFrame(frame);observer?.disconnect();
   if(dialog.open)dialog.close();dialog.remove();
   if(focusBefore?.isConnected)focusBefore.focus({preventScroll:true});
   if(dismissConfirm===abort)dismissConfirm=null;
   resolve(value===true);
  };
  const abort=()=>finish(false);
  dismissConfirm=abort;
  function layout(){
   if(closed||!dialog.isConnected)return;
   const vw=viewport?.width??document.documentElement.clientWidth,vh=viewport?.height??window.innerHeight;
   const vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0,zoom=dialog.currentCSSZoom||1;
   const landscape=window.matchMedia('(orientation:landscape) and (max-width:1023px) and (max-height:500px)').matches;
   const mobile=window.matchMedia('(max-width:700px), (orientation:landscape) and (max-width:1023px) and (max-height:500px)').matches;
   const stacked=mobile&&!landscape;
   dialog.style.width=(mobile?Math.max(0,vw-16):Math.min(Math.max(0,vw-24),560*zoom))/zoom+'px';
   dialog.style.maxHeight=Math.max(44,Math.min(vh-16,vh*.92)/zoom)+'px';
   dialog.style.left=(vx+vw/2)/zoom+'px';
   dialog.style.top=mobile?'auto':(vy+vh/2)/zoom+'px';
   dialog.style.bottom=mobile?Math.max(0,(document.documentElement.clientHeight-(vy+vh))/zoom)+'px':'auto';
   dialog.style.transform=mobile?'translateX(-50%)':'translate(-50%,-50%)';
   dialog.style.gridTemplateRows=mobile?'auto auto minmax(0,1fr) auto':'auto minmax(0,1fr) auto';
   dialog.style.paddingBottom=mobile?'max(18px,env(safe-area-inset-bottom,0px))':'18px';dialog.style.borderRadius=mobile?'16px 16px 0 0':'16px';
   handle.style.display=mobile?'block':'none';footer.style.flexDirection=stacked?'column':'row';
   cancel.style.width=accept.style.width=stacked?'100%':'auto';
  }
  const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(layout);};
  cancel.addEventListener('click',abort);close.addEventListener('click',abort);accept.addEventListener('click',()=>finish(true));
  dialog.addEventListener('cancel',e=>{e.preventDefault();abort();},{signal});
  dialog.addEventListener('close',abort,{once:true,signal});
  parentModal?.addEventListener('close',abort,{once:true,signal});
  window.addEventListener('resize',schedule,{signal});viewport?.addEventListener('resize',schedule,{signal});viewport?.addEventListener('scroll',schedule,{signal});
  host.append(dialog);
  if(typeof dialog.showModal!=='function'){
   const answer=window.confirm(title+'\n\n'+message);finish(answer);return;
  }
  try{
   dialog.showModal();layout();cancel.focus({preventScroll:true});
   if(typeof MutationObserver!=='undefined'){
    observer=new MutationObserver(()=>{if(!dialog.isConnected)abort();});
    for(let node=dialog;node;node=node.parentNode||node.host)observer.observe(node,{childList:true});
   }
  }catch{abort();}
 });
}
window.NICNotice=showNotice;
window.NICConfirm=showConfirmation;
function showMaintenance(){
 maintenanceActive=true;
 if(document.getElementById('nic-maintenance-overlay'))return;
 // Close ordinary dialogs before locking the page; the maintenance login has its own modal.
 for(const dialog of document.querySelectorAll('dialog[open]')){dialog.dispatchEvent(new Event('cancel',{cancelable:true}));if(dialog.open)dialog.close();}
 const overlay=document.createElement('div');overlay.id='nic-maintenance-overlay';overlay.setAttribute('role','alertdialog');overlay.setAttribute('aria-modal','true');
 overlay.className='nic-maintenance';
 overlay.style.cssText='position:fixed;inset:0;z-index:2147483647';
 const maintenanceStyle=document.createElement('style');maintenanceStyle.textContent=".nic-maintenance{--nic-maintenance-green:var(--nic-green-bg,#075c55);position:relative;isolation:isolate;min-height:100vh;min-height:100dvh;display:grid;grid-template-rows:auto 1fr;overflow:auto;background:#eff8f6;color:var(--nic-maintenance-green);font:16px/1.5 system-ui,sans-serif;text-align:center;box-sizing:border-box}.nic-maintenance *{box-sizing:border-box}.nic-maintenance .nic-maintenance-header{position:relative;background:var(--nic-maintenance-green);padding:24px 7% 55px;text-align:left}.nic-maintenance .nic-maintenance-header img{width:230px;max-width:70vw;height:auto;background:white;border-radius:6px;padding:8px;display:inline-block}.nic-maintenance .nic-maintenance-wave{position:absolute;bottom:-1px;left:0;width:100%;height:44px;color:#eff8f6}.nic-maintenance .nic-maintenance-main{position:relative;z-index:1;align-self:center;justify-self:center;width:min(100%,760px);padding:36px 20px 100px}.nic-maintenance .nic-maintenance-icon{width:88px;height:88px;margin:0 auto 15px;display:block}.nic-maintenance h1{font-size:clamp(28px,4vw,48px);line-height:1.15;margin:0 0 24px;color:var(--nic-maintenance-green)}.nic-maintenance p{font-size:clamp(16px,2vw,21px);margin:0 0 16px;color:#123e3a}.nic-maintenance button{display:inline-flex!important;justify-content:center;align-items:center;min-height:48px;max-width:100%;white-space:normal;padding:12px 24px!important;border:1px solid var(--nic-maintenance-green)!important;border-radius:8px!important;background:var(--nic-maintenance-green)!important;color:#fff!important;font:600 17px/1.4 system-ui,sans-serif!important;box-shadow:none!important;cursor:pointer;margin:12px 5px 0}.nic-maintenance button:focus-visible{outline:2px solid currentColor!important;outline-offset:-4px}.nic-maintenance button:disabled{opacity:.65;cursor:wait}.nic-maintenance .nic-maintenance-landscape{position:absolute;pointer-events:none;bottom:0;left:0;width:100%;height:clamp(85px,17vw,190px);color:var(--nic-maintenance-green);opacity:.15;z-index:-1}@media(max-width:700px){.nic-maintenance .nic-maintenance-header{text-align:center;padding:24px 16px 48px}.nic-maintenance .nic-maintenance-header img{width:190px}.nic-maintenance .nic-maintenance-main{padding:24px 16px 85px}.nic-maintenance .nic-maintenance-icon{width:65px;height:65px}.nic-maintenance button{width:min(100%,340px);margin:10px 0 0}}";overlay.append(maintenanceStyle);
 const maintenanceHeader=document.createElement('div');maintenanceHeader.innerHTML="<div class=\"nic-maintenance-header\"><img src=\"\" alt=\"Neustart ImmoCheck\"><svg class=\"nic-maintenance-wave\" viewBox=\"0 0 1440 60\" preserveAspectRatio=\"none\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M0 25 Q240 65 480 30 T960 25 T1440 20 V60 H0Z\"/></svg></div>";maintenanceHeader.querySelector('img').src=new URL('header-logo.png',ROOT).href;overlay.append(maintenanceHeader.firstElementChild);
 const maintenanceArt=document.createElement('div');maintenanceArt.innerHTML="<svg class=\"nic-maintenance-landscape\" viewBox=\"0 0 1440 160\" preserveAspectRatio=\"xMidYMax slice\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M0 120Q180 40 400 115T850 105T1440 95V160H0Z\"/><g fill=\"currentColor\"><path d=\"M1010 100V53l55-46 55 46v47z M1150 105V65l45-37 45 37v40z\"/><rect x=\"1083\" y=\"12\" width=\"12\" height=\"27\"/><circle cx=\"967\" cy=\"72\" r=\"25\"/><rect x=\"963\" y=\"75\" width=\"8\" height=\"45\"/></g></svg>";overlay.append(maintenanceArt.firstElementChild);
 const panel=document.createElement('div');panel.className='nic-maintenance-main';panel.innerHTML='<svg class="nic-maintenance-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M10 2h4l.7 3 2 .9 2.7-1.6 2.8 2.8-1.6 2.7.9 2 3 .7v3l-3 .7-.9 2 1.6 2.7-2.8 2.8-2.7-1.6-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.6-2.8-2.8 1.6-2.7-.9-2-3-.7v-3l3-.7.9-2-1.6-2.7 2.8-2.8 2.7 1.6 2-.9z" transform="translate(2 1) scale(.8)"/><circle cx="12" cy="12" r="3.5"/></svg><h1>Wartungsarbeiten</h1><p>Neustart ImmoCheck wird momentan gewartet.</p><p>Die Anwendung steht nach Abschluss wieder zur Verfügung.</p><button type="button">Verfügbarkeit prüfen</button>';
 panel.querySelector('button').onclick=()=>location.reload();
 overlay.append(panel);
 for(const child of document.body.children)child.inert=true;
 document.body.append(overlay);
}
setInterval(async()=>{if(!config?.apiUrl||document.getElementById('nic-maintenance-overlay'))return;try{const state=await api('maintenance-status');if(state.maintenance){const me=await api('me');user=me.user;csrf=me.csrf;if(user?.role!=='admin')showMaintenance();}}catch(_){}},5000);
async function api(route,body,query='',csrfToken=csrf){
 const url=new URL(config.apiUrl);url.searchParams.set('r',route);if(query)for(const [k,v]of new URLSearchParams(query))url.searchParams.set(k,v);
 const anonymousStatistics=route==='statistics-event';const headers={'X-NIC-Request':'1'};if(body!==undefined){headers['Content-Type']='application/json';if(csrfToken&&!anonymousStatistics)headers['X-NIC-CSRF']=csrfToken;}
 const signal=AbortSignal.timeout(['email-change-start','email-change-approve','email-change-resend','request-code','system-backup','account-backup','settlement-send','settlement-mail-address','settlement-mail-oauth'].includes(route)?60000:15000);
 const response=await fetch(url,{method:body===undefined?'GET':'POST',credentials:anonymousStatistics?'omit':'include',headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal});
 let data;try{data=await response.json();}catch(_){throw Error('Die Schnittstelle liefert keine gültige Antwort.');}
 if(!response.ok){if(data.maintenance&&user?.role!=='admin'&&!document.body.hasAttribute('data-nic-admin-entry'))showMaintenance();const error=Error(data.error||'Anfrage fehlgeschlagen.');error.status=response.status;error.code=data.code;if(response.status===401){user=null;csrf=null;window.dispatchEvent(new Event('nic-auth-changed'));}throw error;}
 return data;
}
async function uploadMedia(file,id){
 if(!await init())throw Error('Medienuploads sind in dieser Vorschau deaktiviert. Die Datei wurde nicht übertragen.');
 if(!await requireAdmin())throw Error('Admin-Anmeldung erforderlich.');
 if(!(file instanceof File)||file.size>5*1024*1024)throw Error('Dateien dürfen höchstens 5 MB groß sein.');
 const url=new URL(config.apiUrl);url.searchParams.set('r','media-upload');
 const form=new FormData();form.append('file',file,file.name);form.append('id',id||crypto.randomUUID());
 const response=await fetch(url,{method:'POST',credentials:'include',headers:{'X-NIC-Request':'1','X-NIC-CSRF':csrf},body:form,cache:'no-store',signal:AbortSignal.timeout(60000)});
 let data;try{data=await response.json();}catch(_){throw Error('Die Schnittstelle liefert keine gültige Antwort.');}
 if(!response.ok){const detail=data.error||'Upload fehlgeschlagen.';if([404,405].includes(response.status)||(/(unbekannte|nicht unterstützte|not found).*(route|funktion|endpoint)/i.test(detail)))throw Error('Der STRATO-Server unterstützt den Medienupload noch nicht. Die Upload-API und Medienspeicherung müssen zuerst bereitgestellt werden.');throw Error(detail);}
 if(!data.media?.id)throw Error('Der Server hat den Upload nicht als gespeichert bestätigt.');
 return data.media;
}
function init(){
 if(!boot)boot=(async()=>{const r=await fetch(new URL('backend-config.json',ROOT),{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Verbindungseinstellungen fehlen.');config=await r.json();if(config.enabled!==true)return false;
 const url=new URL(config.apiUrl);if(url.protocol!=='https:')throw Error('Die Schnittstelle benötigt HTTPS.');
 const me=await api('me');user=me.user;csrf=me.csrf;demoTemplateVersion=me.demoTemplateVersion||0;if(me.maintenance&&user?.role!=='admin'&&!document.body.hasAttribute('data-nic-admin-entry'))showMaintenance();return true;})();
 return boot;
}
function element(tag,text,attrs={}){const el=document.createElement(tag);if(text)el.textContent=text;for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);return el;}
function message(text){const el=document.getElementById('nicAccessStatus');if(el)el.textContent=text;}
let qrModule=null;
async function authenticatorSetup(secret){
 const panel=element('div',null,{class:'nic-authenticator-setup'}),manual=element('p','Einrichtungsschlüssel: '+secret);
 panel.append(manual);
 try{
  if(!window.NICTotpQR){if(!qrModule)qrModule=new Promise((resolve,reject)=>{const script=element('script',null,{src:new URL('nic-totp-qr.js',ROOT).href});script.onload=resolve;script.onerror=()=>reject(Error('QR-Modul nicht verfügbar'));document.head.append(script);}).catch(error=>{qrModule=null;throw error;});await qrModule;}
  const qr=window.NICTotpQR,matrix=qr.matrix(qr.uri(secret)),size=matrix.length+8,ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 '+size+' '+size);svg.setAttribute('role','img');svg.setAttribute('aria-label','QR-Code für Authenticator-App');svg.setAttribute('shape-rendering','crispEdges');svg.style.cssText='display:block;width:min(100%,240px);height:auto;margin:12px auto;background:#fff';
  const bg=document.createElementNS(ns,'rect');bg.setAttribute('width',size);bg.setAttribute('height',size);bg.setAttribute('fill','#fff');svg.append(bg);
  let d='';matrix.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';}));const path=document.createElementNS(ns,'path');path.setAttribute('d',d);path.setAttribute('fill','#000');svg.append(path);panel.prepend(svg);
 }catch(error){panel.prepend(element('p','QR-Code nicht verfügbar. Verwende den manuellen Schlüssel.'));}
 return panel;
}
function login(adminMaintenance=false, startRegistration=false){
 if(maintenanceActive&&!adminMaintenance)return Promise.resolve(false);
 if(authPending)return authPending;
 authPending=new Promise(resolve=>{
 const modal=element('dialog',null,{'aria-labelledby':'nicLoginTitle'});modal.className='nic-auth-dialog';
 const form=element('form');form.innerHTML='<h2 id="nicLoginTitle">Anmelden oder registrieren</h2><p>Du erhältst einen einmaligen Code per E-Mail.</p><label>E-Mail-Adresse<input type="email" name="email" autocomplete="email" maxlength="254" required></label><label class="nic-register-choice"><input type="checkbox" name="register"><span>Neues Benutzerkonto anlegen</span></label><div data-names hidden><label>Vorname<input name="first_name" autocomplete="given-name" maxlength="100"></label><label>Nachname<input name="last_name" autocomplete="family-name" maxlength="100"></label></div><div data-code hidden><label>Anmeldecode<input name="code" inputmode="numeric" pattern="[0-9]{8}" autocomplete="one-time-code" maxlength="8"></label></div><p role="status" aria-live="polite"></p><div class="nic-auth-actions"><button type="submit">Code anfordern</button><button type="button" data-close>Abbrechen</button></div>';
 let challenge=null,enroll=null;const status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),register=form.elements.register;
 if(adminMaintenance){form.querySelector('h2').textContent='Administrator-Anmeldung';register.closest('label').hidden=true;register.disabled=true;}
 const updateRegistration=()=>{form.querySelector('[data-names]').hidden=!register.checked;for(const key of ['first_name','last_name'])form.elements[key].required=register.checked;};
 register.addEventListener('change',updateRegistration);
 if(startRegistration&&!adminMaintenance){register.checked=true;updateRegistration();}
 const finish=ok=>{modal.close();modal.remove();authPending=null;resolve(ok);};
 form.querySelector('[data-close]').addEventListener('click',()=>finish(false));modal.addEventListener('cancel',event=>{event.preventDefault();finish(false);});
 form.addEventListener('submit',async event=>{event.preventDefault();if(requestPending)return;requestPending=true;submit.disabled=true;status.textContent='Bitte warten …';try{
 if(!challenge){const r=await api('request-code',{email:form.elements.email.value,register:!adminMaintenance&&register.checked,first_name:form.elements.first_name.value,last_name:form.elements.last_name.value,adminMaintenance:adminMaintenance===true});challenge=r.challenge;status.textContent=r.message;form.querySelector('[data-code]').hidden=false;form.elements.code.required=true;form.elements.email.readOnly=true;register.disabled=true;submit.textContent='Code bestätigen';form.elements.code.focus();}
 else{const r=await api('verify-code',{challenge,code:form.elements.code.value,secondFactor:form.elements.secondFactor?.value||'',enroll,adminMaintenance:adminMaintenance===true});if(r.enrollmentRequired){if(!r.secret){enroll='start';submit.textContent='Neue 2FA einrichten';status.textContent='Nach dem Sicherheitsreset muss die Authenticator-App neu eingerichtet werden.';return;}enroll='confirm';if(!form.elements.secondFactor){const label=element('label','Neuer Authenticator-Code');const field=element('input',null,{name:'secondFactor',inputmode:'numeric',pattern:'[0-9]{6}',maxlength:'6',required:''});label.append(field);status.before(await authenticatorSetup(r.secret),label);}status.textContent='Scanne den QR-Code mit deiner Authenticator-App oder gib den Schlüssel manuell ein und bestätige den sechsstelligen Code.';submit.textContent='Neue 2FA bestätigen';form.elements.secondFactor.focus();return;}if(r.secondFactorRequired){if(!form.elements.secondFactor){const label=element('label','Authenticator- oder Wiederherstellungscode');const field=element('input',null,{name:'secondFactor',autocomplete:'one-time-code',maxlength:'32',required:''});label.append(field);status.before(label);}status.textContent='Bitte zweiten Faktor eingeben.';form.elements.secondFactor.focus();return;}if(!r.user||!r.csrf)throw Error('Anmeldung nicht bestätigt.');user=r.user;csrf=r.csrf;if(Array.isArray(r.recoveryCodes)){const codes=r.recoveryCodes.join('\n');form.replaceChildren(element('h2','Neue Wiederherstellungscodes'),element('p','Sichere die einmalig angezeigten Codes. Jeder ist nur einmal verwendbar.'),element('pre',codes));const save=element('button','Codes speichern',{type:'button'});save.addEventListener('click',()=>saveRecoveryCodes(r.recoveryCodes));const done=element('button','Weiter zum Konto',{type:'button'});done.addEventListener('click',()=>{window.dispatchEvent(new Event('nic-auth-changed'));if(window!==window.top)window.parent.postMessage({type:'nic-auth-changed'},location.origin);finish(true);});form.append(save,done);return;}window.dispatchEvent(new Event('nic-auth-changed'));if(window!==window.top)window.parent.postMessage({type:'nic-auth-changed'},location.origin);finish(true);}
 }catch(error){status.textContent=error.message;}finally{requestPending=false;submit.disabled=false;}});
 modal.append(form);const host=adminMaintenance?document.getElementById('nic-maintenance-overlay'):null;(host||document.body).append(modal);modal.inert=false;modal.showModal();form.elements.email.focus();
 });return authPending;
}
async function authorize(action,calculator){
 const payload=calculator?{action,calculator}:{action};
 const localMode=calculator?window.NICSettings?.calculatorReportMode?.(window.NICSettings.current,calculator,action):null;
 if(localMode==='hidden')return false;
 if(!await init())return localMode!=='users';
 if(localMode==='users'&&!user&&!await login())return false;
 try{await api('authorize',payload);return true;}catch(error){if(error.status===403){message('Diese Funktion ist deaktiviert.');return false;}if(error.status!==401)throw error;}
 if(!await login())return false;
 await api('authorize',payload);return true;
}
async function requireAdmin(){
 if(!await init())return true;
 const me=await api('me');user=me.user;csrf=me.csrf;demoTemplateVersion=me.demoTemplateVersion||0;
 if((me.maintenance||maintenanceActive)&&user?.role!=='admin'){showMaintenance();return false;}
 if(!user&&!await login())return false;
 if(user?.role!=='admin'){message('Dieser Bereich ist nur für Administratoren verfügbar.');return false;}
 return true;
}
async function loadSettings(){if(!await init())return null;if(maintenanceActive&&user?.role!=='admin')throw Error('Wartungsmodus aktiv.');const data=await api('settings');revision=data.revision;authControlsVersion=data.authControlsVersion||0;totpRequiredReady=data.totpRequiredReady===true;for(const role of ['admin','user']){const field=document.getElementById('access-totp-'+role);const option=field?.querySelector('option[value="required"]');if(option)option.disabled=!totpRequiredReady;}return data.settings;}
let settlementContactMigrationReady=false;
async function refresh(){if(!await init())return null;try{const previous=user;const me=await api('me');user=me.user;csrf=me.csrf;if(previous?.id&&previous.id===user?.id&&previous.role!==user.role)window.dispatchEvent(new Event('nic-auth-changed'));demoTemplateVersion=me.demoTemplateVersion||0;settlementContactMigrationReady=me.settlementContactMigrationReady===true;if(me.maintenance&&user?.role!=='admin'&&!document.body.hasAttribute('data-nic-admin-entry'))showMaintenance();return user;}catch(error){if(error.status===401)return null;throw error;}}
async function saveSettings(settings){
 if(Object.values(settings.access?.totp||{}).includes('required')&&!totpRequiredReady)throw Error('Pflicht-2FA ist auf dem Server noch nicht freigegeben.');
 if((settings.access?.registrationBlocked||settings.access?.loginBlocked)&&authControlsVersion<1)throw Error('Bitte zuerst die aktualisierte app.php auf STRATO hochladen. Die Sperren wurden nicht gespeichert.');
 if(!await requireAdmin())throw Error('Admin-Anmeldung erforderlich.');
 // The installed API retains editable page content under meta.
 const {content,...wireSettings}=settings;
 wireSettings.meta={...wireSettings.meta,content};
 const data=await api('settings',{settings:wireSettings,revision});
 revision=data.revision;
 return data.settings;
}
async function logout(){await api('logout',{});user=null;csrf=null;window.dispatchEvent(new Event('nic-auth-changed'));const destination=new URL('.',ROOT);destination.searchParams.set('logged-out','1');window.top.location.replace(destination.href);}
async function profile(){
 if(!await init())return;
 if(!user&&!await login())return;
 return openAccountMenu();
}
function accountTool(menu,actions,label,open){
 const button=element('button',label,{type:'button'});
 button.onclick=()=>{menu.close();open().catch(error=>showNotice(error.message));};
 actions.append(button);
}
function accountWorkspace(title){
 const dialog=element('dialog',null,{class:'nic-auth-dialog','aria-label':title});
 const content=element('div');
 const status=element('p',null,{role:'status'});
 const close=element('button','Schließen',{type:'button'});
 close.onclick=()=>dialog.close();
 dialog.append(element('h2',title),content,status,close);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.showModal();
 return {content,status};
}
function workspaceField(form,title,type,options={}){
 const label=element('label',title);
 const input=element(type==='select'?'select':'input',null,type==='select'?options:{type,...options});
 label.append(input);
 form.append(label);
 return input;
}
function workspaceSubmit(form,status,action,after){
 const save=form.querySelector('button[type=submit]');
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  save.disabled=true;
  try{await action();if(after)await after();}
  catch(error){status.textContent=error.message;}
  finally{save.disabled=false;}
 });
}
async function openEmployeeWorkspace(){
 const {rights}=await api('employee-workspace');
 const {content,status}=accountWorkspace('Benutzerverwaltung');
 for(const [route,title,allowed] of [
  ['product-grants','Freischaltung vergeben',rights['grants.create']&&rights['users.read']],
  ['coupons','Gutscheinentwurf erstellen',rights['coupons.create']],
 ]){
  if(!allowed)continue;
  const section=element('details');
  section.append(element('summary',title));
  const open=()=>{
   if(!section.open)return;
   section.removeEventListener('toggle',open);
   mountProductAdministration(section,route,true);
  };
  section.addEventListener('toggle',open);
  content.append(section);
 }
 if(!rights['users.read']){
  status.textContent='Für dein Konto ist die Benutzerübersicht nicht freigegeben.';
  return;
 }
 const filter=element('form');
 const search=workspaceField(filter,'Name oder E-Mail suchen','search',{maxlength:'250'});
 filter.append(element('button','Suchen',{type:'submit'}));
 const list=element('div');
 const more=element('button','Weitere Benutzer laden',{type:'button',class:'nic-load-more'});
 more.hidden=true;
 content.append(filter,list,more);
 let page=0,query='';
 async function load(reset=false){
  if(reset){page=0;query=search.value.trim();list.replaceChildren();}
  more.disabled=true;
  try{
   const result=await api('users',undefined,new URLSearchParams({q:query,page}));
   for(const row of result.users){
    const entry=element('details');
    entry.append(element('summary',[row.first_name,row.last_name,row.email,row.status==='blocked'?'Gesperrt':''].filter(Boolean).join(' · ')));
    if(rights['users.edit']){
     const form=element('form');
     const first=workspaceField(form,'Vorname','text',{required:'',maxlength:'100'});
     const last=workspaceField(form,'Nachname','text',{required:'',maxlength:'100'});
     first.value=row.first_name;last.value=row.last_name;
     form.append(element('button','Namen speichern',{type:'submit'}));
     workspaceSubmit(form,status,()=>api('user-edit',{id:row.id,first_name:first.value,last_name:last.value}),()=>load(true));
     entry.append(form);
    }
    const action=row.status==='blocked'?'unblock':'block';
    if(rights['users.'+action]){
     const label=action==='block'?'Benutzer sperren':'Benutzer entsperren';
     const button=element('button',label,{type:'button'});
     button.onclick=async()=>{
      if(!confirm(label+'?'))return;
      button.disabled=true;
      try{await api('user-action',{id:row.id,action});await load(true);}
      catch(error){status.textContent=error.message;}
      finally{button.disabled=false;}
     };
     entry.append(button);
    }
    list.append(entry);
   }
   status.textContent=list.childElementCount?'':'Keine passenden Benutzer gefunden.';
   page++;
   more.hidden=!result.more;
  }catch(error){status.textContent=error.message;}
  finally{more.disabled=false;}
 }
 workspaceSubmit(filter,status,()=>load(true));
 more.onclick=()=>load();
 await load(true);
}
async function openProductAccess(){
 const {content,status}=accountWorkspace('Freischaltungen und Gutscheine');
 const form=element('form');
 const code=workspaceField(form,'Gutscheincode','text',{required:'',maxlength:'48',autocomplete:'off'});
 form.append(element('button','Gutschein einlösen',{type:'submit'}));
 const list=element('ul');
 const purchase=element('fieldset',null,{disabled:''});
 purchase.append(element('legend','Kauf und Rabattgutscheine'));
 workspaceField(purchase,'Rabattgutschein','text',{maxlength:'48'});
 purchase.append(element('button','Rabatt anwenden',{type:'button',disabled:''}),
  element('p','Der Kaufablauf ist noch nicht verfügbar.'));
 content.append(form,list,purchase);
 async function load(){
  const {products,grants}=await api('product-access');
  list.replaceChildren(...grants.map(row=>element('li',[products[row.product],row.status,row.ends_at?'bis '+row.ends_at.slice(0,10):'',row.remaining===null?'':row.remaining+' verbleibend'].filter(Boolean).join(' · '))));
 }
 workspaceSubmit(form,status,async()=>{
  await api('coupon-redeem',{code:code.value});
  code.value='';
  status.textContent='Gutschein eingelöst.';
 },load);
 try{await load();}catch(error){status.textContent=error.message;}
}
async function mountProductAdministration(pane,route,createOnly=false){
 const coupons=route==='coupons';
 const form=element('form',null,{class:'admin-field'});
 const status=element('p',null,{role:'status'});
 const list=element('div');
 const type=coupons?workspaceField(form,'Gutscheinart','select'):null;
 if(type)for(const [id,title] of [['access','Leistungsgutschein'],['percent','Prozentualer Rabatt'],['fixed','Fester Rabattbetrag']]){
  type.append(element('option',title,{value:id}));
 }
 const label=workspaceField(form,coupons?'Bezeichnung':'Grund der Freischaltung','text',{required:'',maxlength:'100'});
 const product=coupons?workspaceField(form,'Leistung','select',{required:''}):null;
 const picker=element('details',null,{class:'nic-grant-picker'});
 const summaryField=element('summary','Leistungen auswählen');
 const choices=element('div');
 const selectedProducts=()=>Array.from(choices.querySelectorAll('input:checked'));
 if(!coupons){
  picker.replaceChildren(summaryField,choices);
  form.append(element('span','Leistung'),picker);
 }
 function populateProducts(products){
  if(product){
   const selected=product.value;
   product.replaceChildren(...Object.entries(products).map(([id,title])=>element('option',title,{value:id})));
   if(selected)product.value=selected;
   return;
  }
  const previous=new Set(selectedProducts().map(box=>box.value));
  choices.replaceChildren();
  function choice(parent,title,value){
   const row=element('label',null,{class:'user-access-choice'});
   const box=element('input',null,{type:'checkbox',value});
   row.append(box,element('span',title));
   parent.append(row);
   return box;
  }
  picker.replaceChildren(summaryField);
  const all=choice(picker,'Alle verfügbaren Leistungen','');
  picker.append(choices);
  const boxes=Object.entries(products).map(([id,title])=>{
   const box=choice(choices,title,id);
   box.checked=previous.has(id);
   return box;
  });
  function sync(){
   const selected=selectedProducts();
   all.checked=boxes.length>0&&selected.length===boxes.length;
   all.indeterminate=selected.length>0&&!all.checked;
   summaryField.textContent=all.checked?'Alle Leistungen ('+boxes.length+')':selected.length===1?
    products[selected[0].value]:selected.length?selected.length+' Leistungen ausgewählt':'Leistungen auswählen';
  }
  all.onchange=()=>{for(const box of boxes)box.checked=all.checked;sync();};
  choices.onchange=sync;
  sync();
 }
 const number=(label,max)=>workspaceField(form,label,'number',{min:'1',max:String(max),step:'1'});
 const validity=coupons?number('Einlösbar für Tage ab Erstellung',36500):null;
 const maxUses=coupons?number('Maximale Einlösungen insgesamt',1000000):null;
 if(maxUses){maxUses.required=true;maxUses.value='1';}
 const code=coupons?workspaceField(form,'Gutscheincode · optional','text',{maxlength:'48'}):null;
 const owner=coupons?null:workspaceField(form,'Benutzer','select',{required:''});
 if(owner){
  owner.append(element('option','Benutzer auswählen',{value:''}));
  const search=workspaceField(form,'Benutzer nach Name oder E-Mail suchen','search',{maxlength:'250'});
  const find=element('button','Benutzer suchen',{type:'button',class:'nic-user-admin-action'});
  find.onclick=async()=>{
   find.disabled=true;
   try{
    const response=await api('users',undefined,new URLSearchParams({q:search.value}));
    owner.replaceChildren(element('option','Benutzer auswählen',{value:''}),...response.users.map(row=>
     element('option',row.first_name+' '+row.last_name+' · '+row.email,{value:row.id})));
    status.textContent=response.more?'Bitte grenze die Suche weiter ein.':'';
   }catch(error){status.textContent=error.message;}finally{find.disabled=false;}
  };
  search.parentElement.after(find);
 }
 const days=number(coupons?'Zugangsdauer nach Einlösung in Tagen':'Gültigkeit in Tagen · optional',36500);
 const quantity=number(coupons?'Nutzungskontingent · optional':'Nutzungskontingent je Leistung · optional',1000000);
 const value=coupons?number('Rabatt in Prozent oder Cent',100000000):null;
 function syncType(){
  const discount=type&&type.value!=='access';
  for(const field of [days,quantity]){field.parentElement.hidden=!!discount;field.disabled=!!discount;}
  if(value){value.parentElement.hidden=!discount;value.disabled=!discount;value.required=!!discount;}
 }
 if(type)type.onchange=syncType;
 syncType();
 form.append(element('button',coupons?'Gutschein speichern':'Freischaltung speichern',{type:'submit',class:'nic-user-admin-action'}));
 pane.append(form,status,list);
 async function load(){
  const result=await api(createOnly?'product-catalog':route);
  populateProducts(result.products);
  list.replaceChildren();
  for(const row of result.rows??[]){
   const item=element('div',null,{class:'nic-user-row'});
   const info=coupons?[row.label,row.code,result.products[row.product],row.enabled===1||row.enabled==='1'?'Aktiviert':'Deaktiviert',row.used+' / '+row.max_uses+' Einlösungen']:
    [row.email,result.products[row.product],row.status,row.ends_at?'bis '+row.ends_at.slice(0,10):'unbefristet',row.remaining===null?'':row.remaining+' verbleibend'];
   item.append(element('p',info.filter(Boolean).join(' · ')));
   if(coupons||row.revoked_at===null){
    const action=coupons?(Number(row.enabled)?'disable':'enable'):'revoke';
    const title={disable:'Deaktivieren',enable:'Aktivieren',revoke:'Widerrufen'}[action];
    const button=element('button',title,{type:'button',class:'nic-user-admin-action'});
    if(coupons&&action==='enable'&&['percent','fixed'].includes(row.kind)&&result.checkoutEnabled!==true){
     button.disabled=true;
     item.append(element('p','Aktivierung verfügbar, sobald der Kaufablauf freigegeben ist.'));
    }
    button.onclick=async()=>{
     if(action!=='enable'&&!confirm(title+' bestätigen?'))return;
     button.disabled=true;
     try{await api(route,{id:row.id,action});await load();}
     catch(error){status.textContent=error.message;}
     finally{button.disabled=false;}
    };
    item.append(button);
   }
   list.append(item);
  }
 }
 const amount=field=>field&&!field.disabled&&field.value!==''?field.valueAsNumber:null;
 workspaceSubmit(form,status,async()=>{
  const values={action:'create',days:amount(days),quantity:amount(quantity)};
  if(coupons)Object.assign(values,{product:product.value,kind:type.value,label:label.value,code:code.value,validDays:amount(validity),maxUses:amount(maxUses),value:amount(value)});
  else{
   const selected=selectedProducts();
   if(!selected.length){picker.open=true;summaryField.focus();throw Error('Bitte mindestens eine Leistung auswählen.');}
   const names=selected.map(box=>box.parentElement.textContent);
   const summary=[owner.selectedOptions[0]?.textContent,names.join(', '),days.value?days.value+' Tage':'Unbefristet',quantity.value?quantity.value+' Nutzungen je Leistung':'Ohne Kontingent'].join(' · ');
   if(!confirm(summary))return;
   Object.assign(values,{owner:owner.value,reason:label.value});
   if(selected.length===1)values.product=selected[0].value;
   else values.products=selected.map(box=>box.value);
  }
  await api(route,values);
  form.reset();
  picker.open=false;
  if(!coupons)choices.onchange?.();
  summaryField.textContent='Leistungen auswählen';
  syncType();
  status.textContent=coupons?'Gutschein als Entwurf gespeichert.':'Freischaltung gespeichert.';
 },load);
 try{await load();}catch(error){status.textContent=error.message;}
}
async function openAccountMenu(){
 if(!await init())return;
 if(!user)return profile();
 const trigger=document.querySelector?.('#nicAccountLink');if(document.querySelector?.('.nic-account-menu[open]'))return;const modal=element('dialog',null,{'aria-label':'Mein Kundenkonto'});modal.className='nic-auth-dialog nic-account-menu';const title=element('h2','Mein Kundenkonto');const name=element('p',[user.first_name,user.last_name].filter(Boolean).join(' '));const menuOwner=user.id;readPreferences(menuOwner).then(prefs=>{if(user?.id===menuOwner&&!prefs.showFullName)name.textContent=user.first_name;}).catch(()=>{});const actions=element('div',null,{class:'nic-account-menu-actions'});const go=(label,hash)=>{const button=element('button',label,{type:'button'});button.addEventListener('click',()=>{modal.close();location.hash=hash;});actions.append(button);};go('Persönliche Daten','#account');if(window.NICDemo){
 await window.NICDemo.init?.();
 if(user?.id!==menuOwner)return;
 const active=window.NICDemo.active, administrator=user.role==='admin';
 if(administrator){
  const workspace=element('button','Nebenkostenabrechnung testen',{type:'button'});
  workspace.addEventListener('click',()=>{modal.close();location.assign(new URL('nebenkostenabrechnung/?modus=manuell',ROOT).href);});
  actions.append(workspace);
 }
 const demo=element('button',active?'Demo-Modus beenden':'Demo-Modus aktivieren',{type:'button'});
 demo.addEventListener('click',async()=>{demo.disabled=true;try{
  if(user?.id!==menuOwner)throw Error('Benutzerkonto gewechselt.');
  await window.NICDemo.change(!active);
 }catch(error){demo.disabled=false;notice.textContent=error.message;}});
 actions.append(demo);
 if(administrator&&active){
  const reset=element('button','Demo-Daten wiederherstellen',{type:'button'});
  reset.addEventListener('click',()=>{if(user?.id!==menuOwner)return;modal.close();window.NICDemo.confirmReset();});
  actions.append(reset);
 }
 if(!active)actions.append(element('p',administrator?'Eigene Testdaten bleiben lokal und getrennt von Demodaten.':'Testen, ohne eigene Daten zu verändern.',{class:'nic-account-demo-hint',lang:'de'}));
 }accountTool(modal,actions,'Freischaltungen und Gutscheine',openProductAccess);if(user.role==='employee')accountTool(modal,actions,'Benutzerverwaltung',openEmployeeWorkspace);const security=element('button','Sicherheit & 2FA',{type:'button'});security.addEventListener('click',()=>{modal.close();openSecurity().catch(error=>showNotice(error.message));});actions.append(security);const recovery=element('button','Wiederherstellungscodes',{type:'button'});recovery.addEventListener('click',()=>{modal.close();openRecoveryCodes().catch(error=>showNotice(error.message));});actions.append(recovery);const sessions=element('button','Aktive Anmeldesitzungen',{type:'button'});sessions.addEventListener('click',()=>{modal.close();openSessions().catch(error=>showNotice(error.message));});actions.append(sessions);const prefs=element('button','Persönliche Einstellungen',{type:'button'});prefs.addEventListener('click',()=>{modal.close();openPreferences().catch(error=>showNotice(error.message));});actions.append(prefs);if(user.role!=='admin'){const exportButton=element('button','Datensicherung',{type:'button'});exportButton.addEventListener('click',()=>{modal.close();openPersonalBackup().catch(error=>showNotice(error.message));});actions.append(exportButton);}if(user.role!=='admin'){const remove=element('button','Kundenkonto löschen',{type:'button'});remove.addEventListener('click',()=>{modal.close();openDeleteAccount().catch(error=>showNotice(error.message));});actions.append(remove);}if(user.role==='admin')go('Zum Adminportal','#admin');const out=element('button','Abmelden',{type:'button'});out.addEventListener('click',async()=>{out.disabled=true;try{await logout();}catch(error){out.disabled=false;notice.textContent=error.message;}});const close=element('button','Schließen',{type:'button',class:'nic-account-menu-close-text'});close.addEventListener('click',()=>modal.close());const closeIcon=element('button',null,{type:'button',class:'nic-demo-close nic-account-menu-close-icon','aria-label':'Schließen'});closeIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';closeIcon.addEventListener('click',()=>modal.close());const heading=element('div',null,{class:'nic-account-menu-head'});heading.append(title,closeIcon);const notice=element('p',null,{role:'status'});actions.append(out,close);modal.append(heading,name,actions,notice);const viewport=window.visualViewport;
 // A dialog in the 75%-density desktop body is itself scaled. A raw
 // 100dvh max-height would cap its visible height at only 75% of the screen.
 // Measure rendered-to-layout width instead of assuming desktop or browser zoom.
 function fitAccountMenu(){
  if(typeof modal.getBoundingClientRect!=='function'||!modal.offsetWidth)return;
  const scale=modal.getBoundingClientRect().width/modal.offsetWidth;
  const available=viewport?.height??window.innerHeight;
  if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(available)||available<=24)return;
  modal.style.setProperty('--nic-account-menu-available',((available-24)/scale)+'px');
  modal.style.setProperty('--nic-account-menu-shift','0px');
  modal.classList.remove('nic-account-menu-compact');
  // Compact only if the natural menu would otherwise overflow; keep the
  // regular typography and at least 44px tall controls.
  if(modal.scrollHeight>modal.clientHeight+1)modal.classList.add('nic-account-menu-compact');
  // WebKit can center a top-layer dialog against the zoom-expanded body
  // while reporting an unscaled rect. Center against the visual viewport.
  let shift=0;
  const center=(viewport?.offsetTop??0)+available/2;
  for(let i=0;i<4;i++){
   const rect=modal.getBoundingClientRect(),delta=center-(rect.top+rect.height/2);
   if(Math.abs(delta)<.5)break;
   shift+=delta/scale;
   modal.style.setProperty('--nic-account-menu-shift',shift+'px');
  }
 }
 modal.addEventListener('close',()=>{window.removeEventListener?.('resize',fitAccountMenu);viewport?.removeEventListener('resize',fitAccountMenu);modal.remove();if(trigger){trigger.setAttribute('aria-expanded','false');const label=trigger.querySelector('span');if(label)label.textContent=label.textContent.replace(/ −$/,' +');trigger.focus({preventScroll:true});}},{once:true});document.body.append(modal);modal.showModal();fitAccountMenu();window.addEventListener?.('resize',fitAccountMenu);viewport?.addEventListener('resize',fitAccountMenu);if(trigger){trigger.setAttribute('aria-expanded','true');const label=trigger.querySelector('span');if(label)label.textContent=label.textContent.replace(/ \+$/,' −');}
}
async function readPreferences(owner){const response=await privateData('account-preferences',undefined,undefined,owner);return {confirmDownloads:response.payload?.confirmDownloads!==false,showFullName:response.payload?.showFullName!==false,revision:response.revision};}
async function openPreferences(){
 const owner=user?.id;if(!owner)throw Error('Bitte anmelden.');const prefs=await readPreferences(owner);
 const modal=element('dialog',null,{'aria-label':'Persönliche Einstellungen'});modal.className='nic-auth-dialog';const status=element('p',null,{role:'status'}),save=element('button','Speichern',{type:'button'}),close=element('button','Schließen',{type:'button'});
 const fields={};for(const [key,labelText] of [['confirmDownloads','Vor dem persönlichen Datenexport nachfragen'],['showFullName','Vollständigen Namen im Kundenmenü anzeigen']]){if(user.role==='admin'&&key==='confirmDownloads')continue;const label=element('label',null,{class:'nic-register-choice'}),input=element('input',null,{type:'checkbox'});input.checked=prefs[key];fields[key]=input;label.append(input,element('span',labelText));modal.append(label);}
 modal.prepend(element('h2','Persönliche Einstellungen'));modal.append(status,save,close);
 save.addEventListener('click',async()=>{save.disabled=true;try{const result=await privateData('account-preferences',{confirmDownloads:fields.confirmDownloads?.checked??prefs.confirmDownloads,showFullName:fields.showFullName.checked},prefs.revision,owner);if(result.ok!==true)throw Error('Speicherung nicht bestätigt.');prefs.revision=result.revision;status.textContent='Persönliche Einstellungen gespeichert.';}catch(error){status.textContent=error.message;}finally{save.disabled=false;}});
 close.addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal();
}
async function openPersonalBackup(){
 const owner=user?.id;if(!owner||user.role==='admin')throw Error('Bitte mit einem Kundenkonto anmelden.');
 const prefs=await readPreferences(owner);
 const modal=element('dialog',null,{class:'nic-auth-dialog nic-personal-backup','aria-label':'Datensicherung',lang:'de'});
 const heading=element('div',null,{class:'nic-personal-backup-head'}),title=element('h2','Datensicherung');
 const close=element('button',null,{type:'button',class:'nic-demo-close','aria-label':'Schließen'});
 close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
 heading.append(title,close);
 const body=element('div'),status=element('p',null,{role:'status','aria-live':'polite'});
 let busy=false,cancelled=false;
 const setBusy=value=>{busy=value;close.disabled=value;for(const control of body.querySelectorAll('input,button')){
  if(value){control.dataset.backupPriorDisabled=String(control.disabled);control.disabled=true;}
  else if(Object.hasOwn(control.dataset,'backupPriorDisabled')){control.disabled=control.dataset.backupPriorDisabled==='true';delete control.dataset.backupPriorDisabled;}
 }};
 const request=async(action,values)=>{
  if(cancelled||user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
  await window.NICSettlementEntry?.flushForBackup?.(owner);
  if(cancelled||user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
  const result=await api('account-backup',{action,owner,...values,secondFactor:await sensitiveFactor()});
  if(cancelled||user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
  return result;
 };
 const backupUrls=new Set();
 const releaseBackupUrls=()=>{for(const url of backupUrls)URL.revokeObjectURL(url);backupUrls.clear();};
 const downloadLink=(backup,text,kind='Datensicherung')=>{
  if(backup?.format!=='nic-personal-backup-v1')throw Error('Die Sicherung wurde nicht bestätigt.');
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
  backupUrls.add(url);
  const link=element('a',text,{class:'nic-auth-button'});link.href=url;link.download=window.NICExportNames.name(kind,'json');
  return link;
 };
 const menu=()=>{
  releaseBackupUrls();status.textContent='';
  const actions=element('div',null,{class:'nic-personal-backup-actions'});
  const intro=element('p','Sichere deine Daten regelmäßig, damit du sie bei Bedarf wiederherstellen kannst.');
  const save=element('button','Meine Daten sichern',{type:'button'}),restore=element('button','Daten wiederherstellen',{type:'button'});
  const saveHint=element('p','Speichere deine Kontakte, Immobilien, Abrechnungen, Dokumente und persönlichen Einstellungen. Bewahre die Datei sicher auf.',{class:'nic-subtext'});
  const restoreHint=element('p','Wähle eine zuvor erstellte Sicherung aus. Bevor Daten übernommen werden, kannst du den Inhalt prüfen.',{class:'nic-subtext'});
  const first=element('section'),second=element('section');
  first.append(save,saveHint);second.append(restore,restoreHint);actions.append(first,second);
  save.onclick=()=>editor(false);restore.onclick=()=>editor(true);body.replaceChildren(intro,actions);
 };
 function editor(restore){
  status.textContent='';
  const label=element('label','Sicherungspasswort'),password=element('input',null,{type:'password',minlength:'16',maxlength:'128',autocomplete:restore?'current-password':'new-password',required:'required'});
  label.append(password);
  const description=element('p',restore?'Gib das Passwort ein, das du beim Sichern vergeben hast. Deine Anmeldedaten bleiben unverändert.':'Vergib ein Passwort mit mindestens 16 Zeichen. Damit schützt du deine Sicherung. Merke es dir gut: Ohne dieses Passwort kannst du die Datei nicht wiederherstellen.');
  const form=element('form'),buttons=element('div',null,{class:'nic-auth-actions'}),back=element('button','Zurück',{type:'button'}),submit=element('button',restore?'Sicherung prüfen':'Sicherung erstellen',{type:'submit'});
  let file=null,repeat=null;
  if(restore){
   const fileLabel=element('label','Sicherungsdatei auswählen'),field=element('input',null,{type:'file',accept:'.json,application/json',required:'required'});fileLabel.append(field);file=field;form.append(fileLabel);
  }
  form.append(label);
  if(!restore){
   const confirmationLabel=element('label','Passwort wiederholen');repeat=element('input',null,{type:'password',minlength:'16',maxlength:'128',autocomplete:'new-password',required:'required'});confirmationLabel.append(repeat);form.append(confirmationLabel);
  }
  back.onclick=menu;buttons.append(back,submit);form.append(buttons);body.replaceChildren(description,form);
  form.onsubmit=async event=>{
   event.preventDefault();if(busy)return;
   const passphrase=password.value;
   if(!restore&&repeat.value!==passphrase){status.textContent='Die Passwörter stimmen nicht überein.';return;}
   if(!restore&&prefs.confirmDownloads&&!window.confirm('Deine persönliche Datensicherung jetzt herunterladen?'))return;
   setBusy(true);status.textContent=restore?'Sicherung wird geprüft …':'Sicherung wird erstellt …';
   try{
    if(!restore){
     const result=await request('export',{passphrase});
     const download=downloadLink(result.backup,'Sicherung herunterladen'),back=element('button','Zurück',{type:'button'});
     back.onclick=menu;download.addEventListener('click',()=>{status.textContent='Deine Datensicherung wird heruntergeladen.';});
     body.replaceChildren(element('h3','Sicherung bereit'),element('p','Lade deine verschlüsselte Sicherungsdatei herunter und bewahre sie zusammen mit deinem Sicherungspasswort sicher auf.'),download,element('div',null,{class:'nic-auth-actions'}));
     body.lastElementChild.append(back);status.textContent='';
    }else{
     const chosen=file.files[0];if(!chosen||chosen.size>36000000)throw Error('Bitte eine gültige Sicherungsdatei mit höchstens 36 MB auswählen.');
     let backup;try{backup=JSON.parse(await chosen.text());}catch{throw Error('Diese Datei ist keine gültige Sicherung.');}
     if(backup?.format!=='nic-personal-backup-v1')throw Error('Bitte eine mit „Meine Daten sichern“ erstellte Datei auswählen.');
     const checked=await request('validate',{backup,passphrase});
     if(!checked.ok||!checked.proof||!checked.recovery)throw Error('Sicherung konnte nicht bestätigt werden.');
     status.textContent='';
     preview(backup,passphrase,checked);
    }
   }catch(error){status.textContent=error.message;}finally{setBusy(false);}
  };
 }
 function preview(backup,passphrase,checked){
  const date=new Date(checked.createdAt);
  const summary=element('p','Sicherung vom '+(Number.isFinite(date.getTime())?date.toLocaleString('de-DE',{timeZone:'Europe/Berlin'}):'unbekannten Datum')+'.');
  const counts=element('p',checked.summary?[
   checked.summary.contacts+' Kontakte',checked.summary.objects+' Immobilien',checked.summary.units+' Einheiten',
   checked.summary.leases+' Mietverhältnisse',checked.summary.settlements+' Abrechnungen',checked.summary.documents+' Dokumente'
  ].join(' · '):checked.documentCount+' Dokumente.',{class:'nic-subtext'});
  const info=element('p','Die Sicherung wurde geprüft und gehört zu deinem Konto. Deine vorhandenen Daten werden auf diesen Stand zurückgesetzt. Neu hinzugekommene Datensätze oder gelöschte Inhalte werden nicht unbemerkt überschrieben.');
  const download=downloadLink(checked.recovery,'Aktuellen Datenstand sichern','Datensicherung-vor-Wiederherstellung'),back=element('button','Abbrechen',{type:'button'}),apply=element('button','Daten wiederherstellen',{type:'button',disabled:'disabled'});
  let recoveryDownloaded=false;
  const actions=element('div',null,{class:'nic-auth-actions'});actions.append(back,apply);
  body.replaceChildren(element('h3','Sicherung geprüft'),summary,counts,info,download,element('p','Speichere vor der Wiederherstellung vorsichtshalber deinen aktuellen Datenstand.',{class:'nic-subtext'}),actions);
  back.onclick=menu;
  download.onclick=event=>{if(busy){event.preventDefault();return;}recoveryDownloaded=true;apply.disabled=false;status.textContent='Aktueller Datenstand zum Download bereitgestellt.';};
  apply.onclick=async()=>{
   if(busy||!recoveryDownloaded||!window.confirm('Deine eigenen Daten auf den geprüften Sicherungsstand zurücksetzen?'))return;
   setBusy(true);status.textContent='Daten werden wiederhergestellt …';
   try{
    const result=await request('restore',{backup,passphrase,expires:checked.expires,proof:checked.proof,confirm:'RESTORE OWN DATA'});
    if(result.ok!==true)throw Error('Die Wiederherstellung wurde nicht bestätigt.');
    status.textContent='Deine Daten wurden wiederhergestellt. Die Anwendung wird neu geladen.';
    window.top.location.reload();
   }catch(error){status.textContent=error.message;setBusy(false);}
  };
 }
 close.onclick=()=>{if(!busy)modal.close();};
 modal.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 modal.addEventListener('close',()=>{cancelled=true;releaseBackupUrls();modal.remove();},{once:true});
 modal.append(heading,body,status);document.body.append(modal);menu();modal.showModal();
}

async function openAccountExport(){
 const owner=user?.id;if(!owner)throw Error('Bitte anmelden.');const prefs=await readPreferences(owner);
 const modal=element('dialog',null,{'aria-label':'Meine Daten exportieren'});modal.className='nic-auth-dialog';const status=element('p',null,{role:'status','aria-live':'polite'}),start=element('button','Datenexport herunterladen',{type:'button'}),close=element('button','Schließen',{type:'button'});let cancelled=false;
 modal.append(element('h2','Meine Daten exportieren'),element('p','Der JSON-Export enthält dein Profil, gespeicherte Anwendungsdaten und Dokumente in Base64-Kodierung. Bewahre ihn sicher auf. Sicherheitsgeheimnisse und Anmeldetoken werden nicht exportiert.'),status,start,close);
 const request=async(body)=>{if(cancelled||user?.id!==owner)throw Error('Export abgebrochen.');const result=await api('account-export',{...body,owner});if(cancelled||user?.id!==owner)throw Error('Export abgebrochen.');return result;};
 start.addEventListener('click',async()=>{if(prefs.confirmDownloads&&!window.confirm('Deine persönlichen Daten jetzt herunterladen?'))return;start.disabled=true;try{
 const manifest=await request({action:'manifest',secondFactor:await sensitiveFactor()});if(!Array.isArray(manifest.data)||!Array.isArray(manifest.documents)||!manifest.profile)throw Error('Export nicht bestätigt.');
 const total=manifest.documents.reduce((n,d)=>n+Number(d.bytes||0),0);if(total>75000000)throw Error('Der Datenbestand überschreitet das Browser-Exportlimit von 75 MB. Bitte wende dich für einen vollständigen Export an den Betreiber.');
 const access={expires:manifest.expires,proof:manifest.proof},data=[],documents=[];let done=0;const count=manifest.data.length+manifest.documents.length;
 for(const item of manifest.data){const result=await request({...access,action:'data',namespace:item.namespace,revision:Number(item.revision)});if(!result.record)throw Error('Daten fehlen.');data.push(result.record);status.textContent=++done+' von '+count+' Einträgen geladen.';}
 for(const item of manifest.documents){const result=await request({...access,action:'document',kind:item.kind,key:item.document_key,updated_at:item.updated_at});if(!result.record)throw Error('Dokument fehlt.');documents.push(result.record);status.textContent=++done+' von '+count+' Einträgen geladen.';}
 if(cancelled||user?.id!==owner)throw Error('Export abgebrochen.');
 const blob=new Blob([JSON.stringify({format:'neustart-immocheck-account-export-v1',exportedAt:new Date().toISOString(),profile:manifest.profile,data,documents},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=element('a');link.href=url;link.download=window.NICExportNames.name('Nutzerdaten','json');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Datenexport zum Download bereitgestellt.';
 }catch(error){status.textContent=error.message;}finally{start.disabled=false;}});
 close.addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>{cancelled=true;modal.remove();},{once:true});document.body.append(modal);modal.showModal();
}
function saveRecoveryCodes(codes){const url=URL.createObjectURL(new Blob([codes.join('\n')],{type:'text/plain;charset=utf-8'}));const link=element('a');link.href=url;link.download=window.NICExportNames.name('Wiederherstellungscodes','txt');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function openRecoveryCodes(){
 const data=await api('totp-status'),modal=element('dialog',null,{'aria-label':'Wiederherstellungscodes'});modal.className='nic-auth-dialog';
 const info=element('p',data.enabled?data.remaining+' von 10 Wiederherstellungscodes verfügbar. Bereits erzeugte Codes können aus Sicherheitsgründen nicht erneut angezeigt werden.':'Aktiviere zuerst die Zwei-Faktor-Authentifizierung.'),status=element('p',null,{role:'status'}),close=element('button','Schließen',{type:'button'});
 modal.append(element('h2','Wiederherstellungscodes'),info,status);
 if(data.enabled){const renew=element('button','Neue Wiederherstellungscodes erstellen',{type:'button'});modal.append(renew);renew.addEventListener('click',async()=>{if(!window.confirm('Alle bisherigen Wiederherstellungscodes werden ungültig. Neue Codes erstellen?'))return;renew.disabled=true;try{const secondFactor=await sensitiveFactor();if(!secondFactor)throw Error('Aktive 2FA erforderlich.');const result=await api('totp-recovery-renew',{secondFactor});if(!Array.isArray(result.codes)||result.codes.length!==10)throw Error('Neue Codes nicht bestätigt.');const pre=element('pre',result.codes.join('\n'));const save=element('button','Codes speichern',{type:'button'});save.addEventListener('click',()=>saveRecoveryCodes(result.codes));renew.replaceWith(pre,save);info.textContent='Sichere die neuen Codes jetzt. Die bisherigen Codes sind ungültig.';status.textContent='Die Codes werden nur einmal angezeigt.';}catch(error){status.textContent=error.message;renew.disabled=false;}});}else{const setup=element('button','Sicherheit & 2FA',{type:'button'});setup.addEventListener('click',()=>{modal.close();openSecurity().catch(error=>showNotice(error.message));});modal.append(setup);}
 close.addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>modal.remove(),{once:true});modal.append(close);document.body.append(modal);modal.showModal();
}
async function openDeleteAccount(){
 if(!user||user.role==='admin')throw Error('Administratorkonten werden über die Benutzerverwaltung verwaltet.');
 const modal=element('dialog',null,{'aria-label':'Kundenkonto löschen'});modal.className='nic-auth-dialog';const status=element('p',null,{role:'status'}),yes=element('button','Konto endgültig löschen',{type:'button'}),no=element('button','Abbrechen',{type:'button'}),actions=element('div',null,{class:'nic-auth-actions'});
 modal.append(element('h2','Kundenkonto löschen'),element('p','Dein Kundenkonto und die zugehörigen gespeicherten Daten werden unwiderruflich gelöscht. Sichern benötigter Unterlagen vorab wird empfohlen.'),status,actions);actions.append(yes,no);no.addEventListener('click',()=>modal.close());
 yes.addEventListener('click',async()=>{yes.disabled=no.disabled=true;try{await window.NICAccess.deleteOwn();window.top.location.replace(new URL('./?account-deleted=1',ROOT).href);}catch(error){status.textContent=error.message;yes.disabled=no.disabled=false;}});
 modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal();no.focus();
}
async function openSessions(){
 const data=await api('sessions');const modal=element('dialog',null,{'aria-label':'Aktive Anmeldesitzungen'});modal.className='nic-auth-dialog';modal.append(element('h2','Aktive Anmeldesitzungen'));
 for(const session of data.sessions){const item=element('div',null,{class:'nic-session-row'});item.append(element('p',(session.current?'Diese Sitzung · ':'Weitere Sitzung · ')+session.created_at+' UTC · gültig bis '+session.expires_at+' UTC'));if(!session.current&&session.id){const revoke=element('button','Sitzung beenden',{type:'button'});revoke.addEventListener('click',async()=>{if(!window.confirm('Diese Sitzung beenden?'))return;revoke.disabled=true;try{await api('sessions-end-one',{id:session.id});modal.close();await openSessions();}catch(error){status.textContent=error.message;revoke.disabled=false;}});item.append(revoke);}modal.append(item);}
 const status=element('p',null,{role:'status'}),end=element('button','Alle anderen Sitzungen beenden',{type:'button'}),close=element('button','Schließen',{type:'button'});
 end.addEventListener('click',async()=>{if(!confirm('Alle anderen Anmeldesitzungen beenden?'))return;end.disabled=true;try{await api('sessions-end-others',{});modal.close();await openSessions();}catch(error){status.textContent=error.message;end.disabled=false;}});
 close.addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>modal.remove(),{once:true});modal.append(status,end,close);document.body.append(modal);modal.showModal();
}
async function sensitiveFactor(){
 const data=await api('totp-status');if(!data.enabled)return undefined;
 const code=window.prompt('Bitte einen neuen sechsstelligen Authenticator-Code eingeben.');if(code===null)throw Error('Aktion abgebrochen.');if(!/^[0-9]{6}$/.test(code))throw Error('Bitte einen sechsstelligen Code eingeben.');return code;
}
async function openSecurity(){
 const data=await api('totp-status');const modal=element('dialog',null,{'aria-label':'Sicherheit & 2FA'});modal.className='nic-auth-dialog';const title=element('h2','Sicherheit & 2FA'),info=element('p',data.enabled?'Zwei-Faktor-Authentifizierung aktiv · '+data.remaining+' Wiederherstellungscodes verfügbar.':'Schütze dein Konto zusätzlich mit einer Authenticator-App.'),status=element('p',null,{role:'status'}),close=element('button','Schließen',{type:'button'});close.addEventListener('click',()=>modal.close());modal.addEventListener('close',()=>modal.remove(),{once:true});modal.append(title,info,status);
 if(!data.enabled&&data.policy==='disabled')info.textContent='Neue Einrichtung ist derzeit deaktiviert.';
 if(!data.enabled&&data.policy!=='disabled'){const start=element('button','Authenticator einrichten',{type:'button'});modal.append(start);start.addEventListener('click',async()=>{start.disabled=true;try{const result=await api('totp-start',{});const secret=await authenticatorSetup(result.secret);const label=element('label','6-stelliger Authenticator-Code'),field=element('input',null,{inputmode:'numeric',maxlength:'6',autocomplete:'one-time-code'}),confirm=element('button','Aktivieren',{type:'button'});label.append(field);start.replaceWith(element('p','Scanne den QR-Code mit deiner Authenticator-App oder füge ein zeitbasiertes Konto mit dem manuellen Schlüssel hinzu.'),secret,label,confirm);confirm.addEventListener('click',async()=>{confirm.disabled=true;try{const result=await api('totp-confirm',{code:field.value});if(!result.enabled||!Array.isArray(result.codes))throw Error('Einrichtung nicht bestätigt.');secret.remove();label.remove();confirm.remove();info.textContent='Zwei-Faktor-Authentifizierung aktiv. Sichere diese einmalig angezeigten Codes.';const codes=element('pre',result.codes.join('\n'));const save=element('button','Wiederherstellungscodes speichern',{type:'button'});save.addEventListener('click',()=>saveRecoveryCodes(result.codes));status.before(codes,save);status.textContent='Jeder Code ist einmal verwendbar.';}catch(error){status.textContent=error.message;confirm.disabled=false;}});}catch(error){status.textContent=error.message;start.disabled=false;}});}
 modal.append(close);document.body.append(modal);modal.showModal();
}
// Preview mode uses a browser-local publication only. The real endpoint
// is never called from GitHub Pages; authenticated live publishing uses CSRF
// and the server's administrator role check.
async function demoTemplate(body){
 const enabled=await init();
 if(!enabled){
  const current=JSON.parse(localStorage.getItem(demoTemplatePreviewKey)||'null')||{revision:0,values:null,updatedAt:null};
  if(body===undefined)return current;
  if(body.confirmPublic!==true||body.revision!==current.revision)throw Error('Demodaten wurden inzwischen geändert. Bitte erneut prüfen.');
  const saved={revision:current.revision+1,values:body.values,updatedAt:new Date().toISOString()};
  localStorage.setItem(demoTemplatePreviewKey,JSON.stringify(saved));
  return {ok:true,revision:saved.revision,updatedAt:saved.updatedAt,preview:true};
 }
 if(body===undefined){
  if(demoTemplateVersion!==1)return {revision:0,values:null,updatedAt:null,unsupported:true};
  return api('demo-template');
 }
 const owner=user?.id;
 if(!await requireAdmin())throw Error('Administrator-Anmeldung erforderlich.');
 if(!owner||user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
 if(demoTemplateVersion!==1)throw Error('Der Server unterstützt die Demo-Veröffentlichung noch nicht.');
 return api('demo-template',{...body,owner});
}
function mountDemoPublication(){
 const panel=document.getElementById('panel-users');
 if(!panel||panel.querySelector('.nic-demo-publish-card')||(config?.enabled&&user?.role!=='admin'))return;
 const preview=config?.enabled!==true;
 const card=element('section',null,{class:'form-card nic-demo-publish-card'});
 card.append(element('h3','Demodaten'),element('p','Speichere deinen aktuellen Demo-Datenstand als Beispiel für neue Besucher und für „Demo-Daten wiederherstellen“. Persönliche Daten und laufende Demo-Sitzungen bleiben unverändert.'));
 card.append(element('p','Veröffentlicht werden die erfassten Demo-Stammdaten, der Entwurf und gespeicherte Abrechnungsvorschauen. Hochgeladene Originaldateien, Rohtexte, Importprotokolle und Versandnachweise werden nicht übernommen.'));
 if(preview)card.append(element('p','Testsystem: Die Veröffentlichung gilt nur in diesem Browser; Live-Demodaten bleiben unverändert.',{class:'helper'}));
 const state=element('p','Demodaten werden geprüft …',{role:'status','aria-live':'polite'});
 const button=element('button','Aktuellen Stand als Demo speichern',{type:'button',class:'nic-user-admin-action'});
 card.append(button,state);panel.append(card);
 const describe=result=>result.revision?'Veröffentlichte Demodaten: Version '+result.revision+(result.updatedAt?' · '+new Date(result.updatedAt).toLocaleString('de-DE'):''):'Standard-Beispieldaten sind aktiv.';
 demoTemplate().then(result=>{
  if(result.unsupported){button.disabled=true;state.textContent='Die Serverfunktion muss zuerst aktualisiert werden.';return;}
  state.textContent=describe(result);
 }).catch(error=>{state.textContent=error.message;});
 button.onclick=async()=>{
  if(button.disabled)return;
  button.disabled=true;
  const owner=user?.id;
  try{
   const snapshot=window.NICDemo?.publicationSnapshot?.();
   if(!snapshot)throw Error('Öffne zuerst die Demo-Nebenkostenabrechnung.');
   const current=await demoTemplate();
   if(current.unsupported)throw Error('Die Serverfunktion muss zuerst aktualisiert werden.');
   const {contacts,objects,units,archive}=snapshot.counts;
   const details=contacts+' Kontakte, '+objects+' Objekte, '+units+' Einheiten, '+archive+' gespeicherte Berichte.';
   if(!window.confirm((preview?'Demo-Vorlage in diesem Testbrowser speichern?':'Aktuellen Demo-Stand öffentlich für alle Besucher bereitstellen?')+'\n'+details+'\nBitte prüfe, dass alle Angaben ausschließlich fiktive Beispieldaten sind. Laufende Demo-Sitzungen und persönliche Daten bleiben unverändert.'))return;
   if(!preview&&user?.id!==owner)throw Error('Benutzerkonto gewechselt.');
   const result=await demoTemplate({confirmPublic:true,revision:current.revision,values:snapshot.values});
   if(result.ok!==true||result.revision!==current.revision+1)throw Error('Veröffentlichung konnte nicht bestätigt werden.');
   state.textContent=describe(result)+' · '+(preview?'Im Testbrowser gespeichert.':'Für neue Demo-Sitzungen veröffentlicht.');
  }catch(error){state.textContent=error.message||'Die Demodaten konnten nicht gespeichert werden.';}
  finally{button.disabled=false;}
 };
}
// Check the selected file locally before asking for a passphrase or a fresh 2FA code. Only the server verifies its cryptographic integrity.
async function readSystemBackupFile(file){
 if(!file)throw Error('Bitte eine JSON-Systemsicherung auswählen.');
 if(file.size>36000000)throw Error('Sicherung überschreitet die aktuelle Dateigrenze von 36 MB.');
 let value;try{value=JSON.parse(await file.text());}catch(_){throw Error('Die ausgewählte Datei enthält kein gültiges JSON.');}
 if(!value||typeof value!=='object'||Array.isArray(value)||!['nic-system-backup-v1','nic-system-backup-v2'].includes(value.format))throw Error('Keine ImmoCheck-Systemsicherung. Bitte eine verschlüsselte JSON-Datei aus einem der Sicherungsbereiche auswählen. Andere JSON-Exporte sind hier nicht importierbar.');
 return value;
}
function mountUsers(){
 const panel=document.getElementById('panel-users');if(!panel||!config?.enabled||user?.role!=='admin'||panel.querySelector('.nic-user-admin-card'))return;
 const old=panel.querySelector('[data-access-pending]');if(old)old.textContent='Zentrale Nutzerverwaltung aktiv. Gespeicherte Regeln gelten für alle Besucher.';
 const backup=element('section',null,{class:'configuration-tools nic-user-backup-tools'});backup.id='nicUserBackupTools';
 backup.append(element('h2','Nutzerdaten sichern'),element('p','Verschlüsselte Sicherung aller dauerhaft gespeicherten Nutzerkonten, persönlichen Einstellungen, Mieter, Vermieter, Immobilien, Mietverträge, Abrechnungen, Dokumente, Berechtigungen und zugehörigen Gutscheine. Website-Daten bleiben bei der Wiederherstellung unverändert.'));
 const backupRow=element('div',null,{class:'tool-row'}),backupButton=element('button','Nutzerliste als CSV exportieren',{type:'button'}),importButton=element('button','Nutzerliste importieren',{type:'button'}),importFile=element('input',null,{type:'file',accept:'.csv,text/csv',hidden:true}),backupStatus=element('p',null,{role:'status','aria-live':'polite'});
 const settingsTools=document.querySelector('.configuration-tools');if(settingsTools)settingsTools.before(backup);
 const systemBackup=element('section',null,{class:'configuration-tools nic-user-backup-tools'});
 systemBackup.append(element('h2','Website-Daten sichern'),element('p','Verschlüsselte Sicherung aller global gespeicherten Einstellungen, Texte, Metadaten, Inhalte, Medien und Website-Statistiken. Nutzerkonten und ihre Daten bleiben bei der Wiederherstellung unverändert.'));
 const systemStatus=element('p',null,{role:'status','aria-live':'polite'});
 const systemRow=element('div',null,{class:'tool-row'});
 const scopeLabels={users:'Nutzerdaten',website:'Website-Daten',full:'Datenbank'};
 const scopes={};
 function addBackupControls(section,scope){
  const label=scopeLabels[scope],row=element('div',null,{class:'tool-row'});
  const exportButton=element('button',label+' herunterladen',{type:'button'}),checkButton=element('button',label+' prüfen',{type:'button'}),restoreButton=element('button',label+' wiederherstellen',{type:'button'}),file=element('input',null,{type:'file',accept:'.json,application/json',hidden:true}),status=element('p',null,{role:'status','aria-live':'polite'});
  scopes[scope]={exportButton,checkButton,restoreButton,file,status};
  row.append(exportButton,checkButton,restoreButton,file);section.append(row,status);
 }
 addBackupControls(backup,'users');
 backupRow.append(backupButton,importButton,importFile);backup.append(element('p','Optional: CSV-Nutzerliste für Stammdatenübertragung (keine Datensicherung).'),backupRow,backupStatus);
 addBackupControls(systemBackup,'website');
 systemBackup.append(element('h3','Vollständige Notfallsicherung'),element('p','Die Datenbank-Sicherung enthält beide Bereiche aus demselben Zeitpunkt sowie das Audit-Protokoll. Alle JSON-Sicherungen benötigen aktive 2FA und eine eigene Passphrase. Außerhalb des Servers aufbewahren. Programmcode, Server-Konfiguration und Zugangsdaten separat sichern. Mit „Prüfen“ kontrollierst du eine Sicherung, ohne Daten zu verändern. Bei der Wiederherstellung wird die Datei automatisch geprüft und der bisherige Datenstand gesichert.'));
 addBackupControls(systemBackup,'full');
 const maintenanceOn=element('button','Wartungsmodus aktivieren',{type:'button'});
 const maintenanceOff=element('button','Wartungsmodus beenden',{type:'button'});
 let currentMaintenance=null,maintenancePending=false;
 function updateMaintenanceButtons(){
  maintenanceOn.disabled=maintenancePending||currentMaintenance!==false;
  maintenanceOff.disabled=maintenancePending||currentMaintenance!==true;
 }
 async function refreshMaintenance(){
  const state=await api('maintenance-status');
  if(typeof state.maintenance!=='boolean')throw Error('Wartungsstatus nicht bestätigt.');
  currentMaintenance=state.maintenance;
 }
 async function changeMaintenance(active){
  if(maintenancePending||currentMaintenance!==!active)return;
  maintenancePending=true;
  updateMaintenanceButtons();
  try{
   if(active&&!window.confirm('Wartungsmodus aktivieren? Nutzerzugriffe werden gesperrt.'))return;
   const entered=window.prompt('Bitte einen neuen sechsstelligen Authenticator-Code eingeben.');
   if(entered===null)return;
   const secondFactor=entered.trim();
   if(!/^[0-9]{6}$/.test(secondFactor)){
    systemStatus.textContent='Bitte einen sechsstelligen Authenticator-Code eingeben.';
    return;
   }
   systemStatus.textContent='Wartungsstatus wird geändert …';
   const result=await api('maintenance-control',{active,secondFactor});
   if(result.maintenance!==active)throw Error('Wartungsstatus nicht bestätigt.');
   currentMaintenance=active;
   systemStatus.textContent=active?'Wartungsmodus aktiv.':'Wartungsmodus beendet.';
  }catch(error){
   if(error.code==='fresh_totp_required'){
    systemStatus.textContent='Bitte warte auf einen neuen Code in deiner Authenticator-App und versuche es erneut.';
   }else if(error.code==='totp_required'){
    systemStatus.textContent='Für die Wartungssteuerung muss deine Zwei-Faktor-Authentifizierung aktiv sein.';
   }else if(error.status===401||error.status===403){
    currentMaintenance=null;
    systemStatus.textContent='Admin-Sitzung konnte nicht bestätigt werden. Bitte lade die Seite neu und melde dich bei Bedarf erneut an.';
   }else if(error.status===429){
    systemStatus.textContent='Zu viele Versuche. Bitte warte einige Minuten und versuche es erneut.';
   }else{
    currentMaintenance=null;
    try{await refreshMaintenance();}catch(_){}
    const state=currentMaintenance===null?'Der aktuelle Wartungsstatus ist unbekannt. Bitte lade die Seite neu.':(currentMaintenance?'Der Wartungsmodus ist aktiv.':'Der Wartungsmodus ist beendet.');
    const begin=error.code==='maintenance_unchanged'?'Der Wartungsstatus wurde bereits geändert.':'Die Wartungsaktion konnte nicht bestätigt werden.';
    systemStatus.textContent=begin+' '+state+(error.code==='maintenance_action_failed'?' Verwende für eine weitere Aktion einen neuen Authenticator-Code.':'');
   }
  }finally{
   maintenancePending=false;
   updateMaintenanceButtons();
  }
 }
 maintenanceOn.onclick=()=>changeMaintenance(true);
 maintenanceOff.onclick=()=>changeMaintenance(false);
 updateMaintenanceButtons();
 refreshMaintenance().catch(()=>{
  systemStatus.textContent='Wartungsstatus konnte nicht geladen werden. Bitte lade die Seite neu.';
 }).finally(updateMaintenanceButtons);
 systemRow.append(maintenanceOn,maintenanceOff);systemBackup.append(systemRow,systemStatus);backup.after(systemBackup);
 let backupPending=false;
 function setBackupBusy(busy){
  backupPending=busy;
  for(const controls of Object.values(scopes))controls.exportButton.disabled=controls.checkButton.disabled=controls.restoreButton.disabled=busy;
 }
 const runSystemBackup=async(scope,action,file)=>{
  if(backupPending)return;
  const {status:systemStatus,file:systemFile}=scopes[scope];
  setBackupBusy(true);
  let selectedBackup;
  try{if(action!=='export')selectedBackup=await readSystemBackupFile(file);}
  catch(error){systemStatus.textContent=error.message;setBackupBusy(false);systemFile.value='';return;}
 const dialog=element('dialog',null,{'aria-label':'Sicherungspassphrase'});dialog.className='nic-auth-dialog';
  const form=element('form');form.innerHTML='<h2>Sicherungspassphrase</h2><p></p><label>Passphrase<input type="password" name="pass" autocomplete="new-password" minlength="16" maxlength="512" required></label><div class="nic-auth-actions"><button type="submit">Fortfahren</button><button type="button" data-cancel>Abbrechen</button></div>';
  const explanation=form.querySelector('p');
  if(action==='export'){
   explanation.textContent='Mindestens 16 Zeichen. Bewahre die Passphrase getrennt von der Sicherung auf.';
   const label=element('label','Passphrase wiederholen');label.append(element('input',null,{type:'password',name:'repeat',autocomplete:'new-password',required:''}));form.querySelector('.nic-auth-actions').before(label);
  }else if(action==='check'){
   explanation.textContent='Die Sicherungsdatei wird auf Integrität und Kompatibilität geprüft. Es werden keine Daten wiederhergestellt.';
   form.elements.pass.autocomplete='current-password';
  }else{
   explanation.textContent=scopeLabels[scope]+' wiederherstellen? '+(scope==='full'?'Der gesamte Datenbestand wird ersetzt.':'Nur der gewählte Datenbereich wird ersetzt.')+' Die Datei wird automatisch geprüft, der bisherige Datenstand gesichert und Nutzerzugriffe werden vorübergehend gesperrt.';
   form.querySelector('button[type=submit]').textContent='Wiederherstellen';
   form.elements.pass.autocomplete='current-password';
  }
  dialog.append(form);document.body.append(dialog);
  try{
   const passphrase=await new Promise(resolve=>{let value=null;form.addEventListener('submit',e=>{e.preventDefault();if(action==='export'&&form.elements.pass.value!==form.elements.repeat.value){form.elements.repeat.setCustomValidity('Passphrasen stimmen nicht überein.');form.elements.repeat.reportValidity();return;}value=form.elements.pass.value;dialog.close();});form.elements.repeat?.addEventListener('input',()=>form.elements.repeat.setCustomValidity(''));form.querySelector('[data-cancel]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{dialog.remove();resolve(value);},{once:true});dialog.showModal();});
   if(passphrase===null)return;
   const secondFactor=await sensitiveFactor();if(!secondFactor)throw Error('Aktive Zwei-Faktor-Authentifizierung erforderlich.');
   // In restore mode the clearly labeled submit button above is the
   // explicit confirmation. No second factor or extra confirmation follows.
   const body={action:action==='restore'?'restore-confirmed':action,scope,passphrase,secondFactor};
   if(selectedBackup)body.backup=selectedBackup;
   if(action==='restore')body.confirm='RESTORE CURRENT DATABASE';
   systemStatus.textContent=action==='export'?'Sicherung wird erstellt …':action==='check'?'Sicherung wird geprüft …':'Sicherung wird geprüft und wiederhergestellt …';
   const result=await api('system-backup',body);
   if(action==='export'){
    if(result.scope!==scope||!['nic-system-backup-v1','nic-system-backup-v2'].includes(result.backup?.format))throw Error('Sicherung nicht bestätigt.');
    const blob=new Blob([JSON.stringify(result.backup)],{type:'application/json'}),url=URL.createObjectURL(blob);const link=element('a');link.href=url;link.download=window.NICExportNames.name(scope==='full'?'Systemsicherung':scopeLabels[scope]+'-Sicherung','json',{time:'seconds'});link.hidden=true;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);systemStatus.textContent='Verschlüsselte '+scopeLabels[scope]+'-Sicherung zum Download bereitgestellt.'+(blob.size>36000000?' Datei über 36 MB: Wiederherstellung nur über einen geprüften Server-Weg, nicht über den Browser.':'');
   }else if(action==='check'){
    if(result.ok!==true||result.scope!==scope)throw Error('Prüfung nicht bestätigt.');
    systemStatus.textContent='Sicherung geprüft: gültig und kompatibel. Keine Daten wiederhergestellt.'+(result.migration?' Kompatible Anpassung wird bei Wiederherstellung automatisch vorgenommen.':'');
   }else{
    if(result.ok!==true||result.restoredCurrent!==true||result.scope!==scope)throw Error('Wiederherstellung nicht bestätigt.');
    systemStatus.textContent=scopeLabels[scope]+' erfolgreich wiederhergestellt. '+(scope==='website'?'':'Bitte erneut anmelden. ')+'Der vorherige Datenstand wurde gesichert.';
   }
  }catch(error){systemStatus.textContent=error.message;}finally{dialog.remove();setBackupBusy(false);systemFile.value='';}
 };
 for(const [scope,controls] of Object.entries(scopes)){
  let action='check';
  controls.exportButton.addEventListener('click',()=>runSystemBackup(scope,'export'));
  controls.checkButton.addEventListener('click',()=>{action='check';controls.file.click();});
  controls.restoreButton.addEventListener('click',()=>{action='restore';controls.file.click();});
  controls.file.addEventListener('change',()=>{if(controls.file.files?.[0])runSystemBackup(scope,action,controls.file.files[0]);});
 }
 backupButton.addEventListener('click',async()=>{backupButton.disabled=importButton.disabled=true;backupStatus.textContent='Nutzerdaten werden geladen …';try{const all=[];for(let pageNumber=0;pageNumber<=100000;pageNumber++){const data=await api('users',undefined,'page='+pageNumber);if(!Array.isArray(data.users)||typeof data.more!=='boolean')throw Error('Die Nutzerliste konnte nicht vollständig gelesen werden.');all.push(...data.users);if(!data.more)break;if(pageNumber===100000)throw Error('Der Export hat die maximale Seitenzahl überschritten.');}const csvCell=value=>{const raw=String(value??'');const safe=/^[\t\r ]*[-=+@]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"';};const rows=[['Vorname','Nachname','E-Mail'],...all.map(row=>[row.first_name,row.last_name,row.email])];const csv=rows.map(row=>row.map(csvCell).join(';')).join('\r\n');const blob=new Blob([String.fromCharCode(0xfeff),csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=window.NICExportNames.name('Nutzerliste','csv');link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);backupStatus.textContent=all.length+' Nutzerkonten wurden als CSV exportiert.';}catch(error){backupStatus.textContent='Nutzerdaten konnten nicht gesichert werden: '+error.message;}finally{backupButton.disabled=importButton.disabled=false;}});
 function parseUserCsv(text){
  const source=text.replace(/^\uFEFF/,'');const records=[];let row=[],cell='',quoted=false;
  for(let i=0;i<source.length;i++){const ch=source[i];if(quoted){if(ch==='"'&&source[i+1]==='"'){cell+='"';i++;}else if(ch==='"')quoted=false;else cell+=ch;}else if(ch==='"'){if(cell)throw Error('Die CSV-Datei enthält ein ungültiges Anführungszeichen.');quoted=true;}else if(ch===';'){row.push(cell);cell='';}else if(ch==='\r'||ch==='\n'){row.push(cell);if(row.some(value=>value.trim()))records.push(row);row=[];cell='';if(ch==='\r'&&source[i+1]==='\n')i++;}else cell+=ch;}
  if(quoted)throw Error('Die CSV-Datei enthält ein nicht geschlossenes Anführungszeichen.');row.push(cell);if(row.some(value=>value.trim()))records.push(row);
  if(!records.length||records[0].length!==3||records[0][0].trim()!=='Vorname'||records[0][1].trim()!=='Nachname'||records[0][2].trim()!=='E-Mail')throw Error('Bitte die unveränderte CSV-Datei aus „Nutzerliste exportieren“ auswählen.');
  const data=records.slice(1);if(!data.length)throw Error('Die CSV-Datei enthält keine Nutzerdaten.');if(data.length>2000)throw Error('Pro Import können höchstens 2.000 Nutzerkonten verarbeitet werden.');
  const restoreCell=value=>{const raw=value.trim();return raw.startsWith("'")&&/^[\\t\\r ]*[-=+@]/.test(raw.slice(1))?raw.slice(1):raw;};const emails=new Set();return data.map((values,index)=>{if(values.length!==3)throw Error('Zeile '+(index+2)+' enthält nicht genau drei Spalten.');const [first_name,last_name]=values.slice(0,2).map(restoreCell),email=restoreCell(values[2]).toLowerCase();if(!first_name||!last_name||!email||first_name.length>100||last_name.length>100||email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Bitte Vorname, Nachname und eine gültige E-Mail-Adresse in Zeile '+(index+2)+' prüfen.');if(emails.has(email))throw Error('Die E-Mail-Adresse '+email+' kommt mehrfach in der CSV-Datei vor.');emails.add(email);return{first_name,last_name,email};});
 }
 importButton.addEventListener('click',()=>importFile.click());
 importFile.addEventListener('change',async()=>{const file=importFile.files?.[0];if(!file)return;try{if(file.size>2000000)throw Error('Die CSV-Datei darf höchstens 2 MB groß sein.');const users=parseUserCsv(await file.text());if(!confirm(users.length+' Nutzerkonten importieren? Fehlende Konten werden als unbestätigte Benutzer angelegt. Bei vorhandenen E-Mail-Adressen werden nur Vor- und Nachname aktualisiert.'))return;backupButton.disabled=importButton.disabled=true;backupStatus.textContent='Nutzerdaten werden importiert …';const result=await api('users-import',{users});if(!Number.isInteger(result.created)||!Number.isInteger(result.updated))throw Error('Die Schnittstelle hat kein gültiges Importergebnis geliefert.');backupStatus.textContent='Import abgeschlossen: '+result.created+' neu angelegt, '+result.updated+' aktualisiert. Neue Konten müssen ihre E-Mail-Adresse bestätigen.';}catch(error){backupStatus.textContent='Nutzerdaten konnten nicht importiert werden: '+error.message;}finally{backupButton.disabled=importButton.disabled=false;importFile.value='';}});
 const card=element('div',null,{class:'form-card nic-user-admin-card'});card.append(element('h3','Benutzerverwaltung'));
 const who=element('p','Angemeldet als '+user.first_name+' '+user.last_name+' ('+user.email+')');card.append(who);
 const out=element('button','Abmelden',{type:'button',class:'nic-user-admin-action'});out.addEventListener('click',async()=>{try{await logout();}catch(e){message(e.message);}});
 const search=element('input',null,{type:'search',placeholder:'Name oder E-Mail filtern','aria-label':'Benutzer filtern'}),list=element('div'),status=element('p',null,{role:'status'}),more=element('button','Weitere Benutzer laden',{type:'button',class:'nic-user-admin-action nic-load-more'});const userTools=element('div',null,{class:'nic-user-admin-tools'});userTools.append(out);card.append(userTools);card.append(search,status,list,more);panel.append(card);
 const roles={admin:'Administrator',employee:'Mitarbeiter',user:'Benutzer'};
 const sections=[
  ['Benutzer','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-4m-3-11a4 4 0 0 1 0 8M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  ['Rollen & Rechte','m12 2 8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6'],
  ['Freischaltungen','M21 7a6 6 0 0 1-7 6l-7 7H3v-4l7-7A6 6 0 0 1 21 7ZM17 7h1'],
  ['Gutscheine','M3 6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6ZM13 7v2m0 2v2m0 2v2'],
 ];
 const navigation=element('nav',null,{class:'nic-user-sections','aria-label':'Benutzerverwaltung'});
 const usersPane=element('section',null,{'aria-label':'Benutzerübersicht'});
 const rolesPane=element('section',null,{'aria-label':'Rollen & Rechte'});
 const policyScope=element('select',null,{'aria-label':'Mitarbeiter auswählen'});
 const policyForm=element('form',null,{class:'admin-field nic-employee-policy'});
 const policyStatus=element('p',null,{role:'status'});
 const policyLabel=element('label','Mitarbeiter auswählen',{class:'admin-field nic-employee-policy-scope'});
 policyScope.append(element('option','Standardrechte für alle Mitarbeiter',{value:''}));
 policyLabel.append(policyScope);
 rolesPane.append(element('h4','Rollen & Rechte'),policyLabel,policyForm,policyStatus);
 let policyMounted=false, policyRequest=0;
 async function openPolicies(){
  if(policyMounted)return;
  policyMounted=true;
  try{
   for(let pageNumber=0;;pageNumber++){
    const response=await api('users',undefined,new URLSearchParams({role:'employee',page:pageNumber}));
    for(const employee of response.users){
     policyScope.append(element('option',employee.first_name+' '+employee.last_name+' · '+employee.email,{value:employee.id}));
    }
    if(!response.more)break;
   }
   await loadPolicy();
  }catch(error){policyMounted=false;policyStatus.textContent=error.message;}
 }
 async function loadPolicy(){
  const request=++policyRequest;
  const owner=policyScope.value;
  policyForm.replaceChildren();
  policyStatus.textContent='Mitarbeiterrechte werden geladen …';
  try{
   const result=await api('employee-policy',undefined,owner?new URLSearchParams({id:owner}):'');
   if(request!==policyRequest)return;
   const group=element('details',null,{open:''});
   const rightGrid=element('div',null,{class:'field-grid'});
   group.append(element('summary','Benutzerverwaltung'),rightGrid);
   const fields=Object.entries(result.rights).map(([key,title])=>{
    const label=element('label',title);
    const field=owner?element('select'):element('input',null,{type:'checkbox'});
    if(owner){
     for(const [value,name] of [['inherit','Standard übernehmen'],['allow','Erlauben'],['deny','Verweigern']]){
      field.append(element('option',name,{value}));
     }
     field.value=result.policy.rights[key]??'inherit';
     label.append(field);
    }else{
     field.checked=result.policy.rights[key]==='allow';
     label.classList.add('user-access-choice');
     label.replaceChildren(field,element('span',title));
    }
    rightGrid.append(label);
    return [key,field];
   });
   policyForm.append(group);
   const limits=owner?Object.entries(result.limits).map(([key,[title,max]])=>{
    const label=element('label',title);
    const field=element('input',null,{type:'number',min:'0',max:String(max),step:'1'});
    field.value=result.policy.limits[key]??'';
    label.append(field);
    return [key,label,field];
   }):[];
   if(owner){
    const limitGroup=element('details');
    limitGroup.append(element('summary','Grenzwerte für Freischaltungen und Gutscheine'),
     element('p','Für die jeweilige Mitarbeiteraktion muss ein passender Grenzwert gesetzt sein. Gutscheinentwürfe werden durch Administratoren aktiviert.'));
    const limitGrid=element('div',null,{class:'field-grid'});
    for(const [,label] of limits)limitGrid.append(label);
    limitGroup.append(limitGrid);
    policyForm.append(limitGroup);
   }
   const save=element('button','Rechte speichern',{type:'submit',class:'nic-user-admin-action'});
   policyForm.append(save);
   policyStatus.textContent='';
   policyForm.onsubmit=async event=>{
    event.preventDefault();
    save.disabled=true;
    policyScope.disabled=true;
    try{
     const rights=Object.fromEntries(fields.map(([key,field])=>[key,owner?field.value:field.checked?'allow':'inherit']));
     const values=Object.fromEntries(limits.filter(([, ,field])=>field.value!=='').map(([key,,field])=>[key,field.valueAsNumber]));
     const secondFactor=await sensitiveFactor();
     if(!secondFactor)throw Error('Eigene 2FA erforderlich.');
     await api('employee-policy',{id:owner||null,rights,limits:values,secondFactor});
     policyStatus.textContent='Mitarbeiterrechte gespeichert.';
    }catch(error){policyStatus.textContent=error.message;}
    finally{save.disabled=false;policyScope.disabled=false;}
   };
  }catch(error){if(request===policyRequest)policyStatus.textContent=error.message;}
 }
 policyScope.onchange=loadPolicy;
 usersPane.append(element('h4','Benutzerübersicht'),search,status,list,more);
 const panes=[usersPane,rolesPane,...sections.slice(2).map(([label])=>{
  const pane=element('section',null,{'aria-label':label});
  pane.append(element('h4',label));
  return pane;
 })];
 const productPanes=new Set();
 const navigationButtons=sections.map(([label,shape],index)=>{
  const button=element('button',null,{type:'button','aria-label':label,'aria-pressed':String(index===0),title:label});
  button.append(userIcon(shape),element('span',label));
  button.onclick=()=>{
   panes.forEach((pane,i)=>{pane.hidden=i!==index;});
   navigationButtons.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
   if(index===1)openPolicies();
   if(index>=2&&!productPanes.has(index)){
    productPanes.add(index);
    mountProductAdministration(panes[index],index===2?'product-grants':'coupons');
   }
  };
  return button;
 });
 navigation.append(...navigationButtons);
 panes.slice(1).forEach(pane=>{pane.hidden=true;});
 card.append(navigation,...panes);
 const filters=element('div',null,{class:'nic-user-admin-tools admin-field'});
 const filterFields=[
  ['role','Benutzerrolle',[['','Alle Rollen'],['admin','Administrator'],['employee','Mitarbeiter'],['user','Benutzer']]],
  ['status','Kontostatus',[['','Alle Kontostatus'],['active','Aktiv'],['unverified','E-Mail unbestätigt'],['blocked','Gesperrt']]],
  ['totp','2FA-Status',[['','Alle 2FA-Status'],['1','2FA aktiv'],['0','2FA nicht aktiv']]],
 ].map(([name,label,options])=>{
  const field=element('select',null,{name,'aria-label':label});
  for(const [value,title] of options)field.append(element('option',title,{value}));
  filters.append(field);
  return field;
 });
 search.after(filters);
 search.maxLength=250;
 let page=0,rows=[],generation=0,searchTimer;
 const userIcons={
  edit:'m16 3 5 5M4 20l4-1 13-13a2 2 0 0 0-4-4L4 15z',
  block:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
  unblock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0M12 15v2',
  delete:'M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6',
 };
 function iconAction(action,label,row){
  const title=label+' · '+row.first_name+' '+row.last_name;
  const button=element('button',null,{type:'button',class:'nic-user-icon','data-action':action,'aria-label':title,title});
  button.append(userIcon(userIcons[action]));
  return button;
 }
 function userIcon(shape){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',shape);
  svg.append(path);
  return svg;
 }
 function editUser(row){
  const dialog=element('dialog',null,{class:'nic-auth-dialog','aria-label':'Benutzer bearbeiten'});
  const form=element('form');
  const fields=[['first_name','Vorname'],['last_name','Nachname']].map(([key,title])=>{
   const label=element('label',title);
   const input=element('input',null,{name:key,required:'',maxlength:'100'});
   input.value=row[key];
   label.append(input);
   return label;
  });
  const roleField=element('select',null,{name:'role'});
  for(const [role,title] of Object.entries(roles))roleField.append(element('option',title,{value:role}));
  roleField.value=row.role;
  roleField.disabled=row.id===user.id;
  const roleLabel=element('label','Benutzerrolle',{class:'admin-field'});
  roleLabel.append(roleField);
  const result=element('p',null,{role:'status'});
  const cancel=element('button','Abbrechen',{type:'button'});
  const save=element('button','Speichern',{type:'submit'});
  const actions=element('div',null,{class:'nic-auth-actions'});
  actions.append(cancel,save);
  form.append(element('h2','Benutzer bearbeiten'),element('p',row.email));
  if(row.created_at){
   const registered=new Date(row.created_at.replace(' ','T')+'Z');
   if(Number.isFinite(registered.getTime()))form.append(element('p','Registriert am '+new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeZone:'Europe/Berlin'}).format(registered)));
  }
  if(row.totpEnabled)form.append(element('p',row.recoveryRemaining+' Wiederherstellungscodes'));
  if(row.totpEnabled&&row.role!=='admin'&&row.id!==user.id){
    const reset=element('button','2FA zurücksetzen',{type:'button',class:'nic-user-admin-action nic-user-admin-action--danger'});
    reset.addEventListener('click',async()=>{
     if(!confirm('Identität unabhängig von der E-Mail-Adresse geprüft? Alle Sitzungen und Wiederherstellungscodes werden ungültig. Kontodaten bleiben erhalten.'))return;
     reset.disabled=true;
     try{
      const secondFactor=await sensitiveFactor();
      if(!secondFactor)throw Error('Eigene 2FA erforderlich.');
      await api('totp-admin-reset',{id:row.id,identityVerified:true,secondFactor});
      dialog.close();
      await resetList();
     }catch(error){status.textContent=error.message;reset.disabled=false;}
    });
    form.append(reset);
   }
  form.append(...fields,roleLabel,result,actions);
  cancel.onclick=()=>dialog.close();
  form.addEventListener('submit',async event=>{
   event.preventDefault();
   save.disabled=true;
   try{
    const names=Object.fromEntries(new FormData(form));
    if(!roleField.disabled&&roleField.value!==row.role){
     if(!confirm('Rolle zu „'+roles[roleField.value]+'“ ändern? Die bestehenden Sitzungen des Kontos werden beendet.'))return;
     const secondFactor=await sensitiveFactor();
     if(!secondFactor)throw Error('Eigene 2FA erforderlich.');
     await api('user-role',{id:row.id,role:roleField.value,secondFactor});
     row.role=roleField.value;
    }
    await api('user-edit',{id:row.id,first_name:names.first_name,last_name:names.last_name});
    dialog.close();
    await resetList();
   }catch(error){result.textContent=error.message;}finally{save.disabled=false;}
  });
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.showModal();
 }
 function render(){
  list.replaceChildren();
  for(const row of rows){
   const item=element('div',null,{class:'nic-user-row'});
   const summary=element('div',null,{class:'nic-user-summary'});
   const accountStatus=row.status==='blocked'?'Gesperrt':row.verified_at?'Aktiv':'E-Mail noch nicht bestätigt';
   summary.append(element('strong',row.first_name+' '+row.last_name),element('span',row.email),
    element('small',[roles[row.role]??row.role,accountStatus,row.totpEnabled?'2FA aktiv':'2FA nicht aktiv'].join(' · ')));
   const actions=element('div',null,{class:'nic-user-actions',role:'group','aria-label':'Benutzeraktionen'});
   const edit=iconAction('edit','Bearbeiten',row);
   edit.onclick=()=>editUser(row);
   actions.append(edit);
   const blocked=row.status==='blocked';
   for(const [action,title] of [[blocked?'unblock':'block',blocked?'Entsperren':'Sperren'],['delete','Löschen']]){
    const button=iconAction(action,title,row);
    button.disabled=row.id===user.id;
    button.addEventListener('click',async()=>{
     if(!confirm(row.email+' wirklich '+title.toLowerCase()+'?'+(action==='delete'?' Das Konto und seine Sitzungen werden endgültig gelöscht.':'')))return;
     button.disabled=true;
     try{await api('user-action',{id:row.id,action});await resetList();}
     catch(error){status.textContent=error.message;button.disabled=false;}
    });
    actions.append(button);
   }
   item.append(summary,actions);
   list.append(item);
  }
 }
 async function load(){
  const request=generation;
  const query=new URLSearchParams({page,q:search.value.trim()});
  for(const field of filterFields)query.set(field.name,field.value);
  more.disabled=true;
  try{
   const data=await api('users',undefined,query.toString());
   if(request!==generation)return;
   rows.push(...data.users);
   page++;
   more.hidden=!data.more;
   status.textContent=rows.length?rows.length+' Benutzer geladen.':'Keine passenden Benutzer gefunden.';
   render();
  }catch(error){if(request===generation)status.textContent=error.message;}
  finally{if(request===generation)more.disabled=false;}
 }
 function resetList(){
  clearTimeout(searchTimer);
  generation++;
  page=0;
  rows=[];
  list.replaceChildren();
  more.hidden=true;
  status.textContent='Benutzer werden geladen …';
  return load();
 }
 search.addEventListener('input',()=>{
  clearTimeout(searchTimer);
  generation++;
  more.disabled=true;
  searchTimer=setTimeout(resetList,250);
 });
 for(const field of filterFields)field.addEventListener('change',resetList);
 more.addEventListener('click',load);
 resetList();
}
// The page's initial /me response already establishes the active account.
// Rechecking on each click can turn a valid in-memory login into a false login prompt.
document.addEventListener('click',event=>{
 const target=event.target.closest?.('#nicAccountLink,.nic-account-link');if(!target||!config?.enabled)return;
 if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();event.stopImmediatePropagation();
 (event.target.closest?.('[data-nic-account-menu]') ? openAccountMenu() : profile()).catch(error=>showNotice(error.message));
},true);
// The workspace and transport both enforce demo isolation.
function requirePersonalWorkspace(){
 if(user?.role==='admin'||window.NICDemo?.active)throw Error('Diese Aktion ist im Demo-Modus nicht verfügbar.');
}
// Private state transport: never send application payloads without a verified session.
async function privateData(namespace,payload,revision,expectedOwner){
 if(namespace==='settlement-state')requirePersonalWorkspace();
 if(!await init())throw Error('Zentraler Datenspeicher ist nicht verfügbar.');
 const active=await refresh();
 if(!active?.id||!csrf||active.id!==expectedOwner)throw Error('Anmeldung oder Benutzerkonto hat sich geändert.');
 if(namespace==='settlement-state')requirePersonalWorkspace();
 const query=new URLSearchParams({namespace,owner:expectedOwner}).toString();
 return api('user-data',payload===undefined?undefined:{payload,revision},query);
}
async function privateDocuments(kind,action,body,expectedOwner){
 requirePersonalWorkspace();
 if(!await init())throw Error('Persönlicher Dokumentenspeicher ist nicht verfügbar.');
 const active=await refresh();if(!active?.id||!csrf||active.id!==expectedOwner)throw Error('Benutzerkonto gewechselt.');
 requirePersonalWorkspace();
 return api('user-documents',{kind,action,...body,owner:expectedOwner});
}
async function migrateSettlementContacts(revision,expectedOwner){
 requirePersonalWorkspace();
 const active=await refresh();
 if(!active?.id||active.id!==expectedOwner||!csrf||!settlementContactMigrationReady)throw Error('Kontaktmigration ist für diese Sitzung nicht verfügbar.');
 requirePersonalWorkspace();
 return api('settlement-contact-migration',{action:'apply',owner:expectedOwner,revision});
}
const settlementMail={
 async status(){
  if(!await init())throw Error('E-Mail-Versand ist in dieser Vorschau deaktiviert.');
  return api('me');
 },
 async request(route,body,session){
  if(!session.user?.id||user?.id!==session.user.id||!session.csrf)throw Error('Benutzerkonto gewechselt.');
  if(!['settlement-mail-address','settlement-mail-oauth','settlement-send'].includes(route))throw Error('Unbekannte Versandfunktion.');
  // Configuration-only exception; actual test/settlement sends still use the
  // normal personal-workspace gate. The backend checks the same admin owner.
  const adminSettings=user?.role==='admin'&&session.user.role==='admin'&&window.NICDemo?.active===true&&
    (route==='settlement-mail-oauth'||route==='settlement-mail-address'&&['request','verify'].includes(body?.action));
  if(!adminSettings)requirePersonalWorkspace();
  return api(route,adminSettings?{...body,adminSettingsOwner:user.id}:body,'',session.csrf);
 }
};
async function authorizeSettlementPdfDownload(pdfId){
 requirePersonalWorkspace();
 if(config?.pdfQuotaEnabled!==true)return;
 const download=await api('settlement-pdf-download',{pdfId});
 if(download.ok!==true)throw Error('Der PDF-Download konnte nicht freigegeben werden.');
}
async function importFeedback(input){if(!await init())throw Error('Meldungen sind in dieser lokalen Vorschau nicht verfügbar.');return input===undefined?api('import-feedback'):api('import-feedback',input);}
window.NICAccess={importFeedback,demoTemplate,mountDemoPublication,authorizeSettlementPdfDownload,privateDocuments,privateData,migrateSettlementContacts,get settlementContactMigrationReady(){return Boolean(user&&settlementContactMigrationReady);},get settlementGuestSessionReady(){return settlementContactMigrationReady;},settlementMail,init,authorize,requireAdmin,loadSettings,refresh,saveSettings,mountUsers,logout,login,saveOwn:async values=>{const r=await api('profile',values);user=r.user;return user;},deleteOwn:async()=>{if(!user||user.role==='admin')throw Error('Administratorkonten werden über die Benutzerverwaltung verwaltet.');const result=await api('delete-own-account',{confirm:true,secondFactor:await sensitiveFactor()});user=null;csrf=null;window.dispatchEvent(new Event('nic-auth-changed'));return result;},resendEmailChange:()=>api('email-change-resend',{}),emailChangeStatus:()=>api('email-change-status'),startEmailChange:async email=>api('email-change-start',{email,secondFactor:await sensitiveFactor()}),approveEmailChange:token=>api('email-change-approve',{token}),finishEmailChange:async code=>{const result=await api('email-change-finish',{code});if(result.loggedOut!==true||typeof result.email!=='string')throw Error('Bitte die aktuelle app.php auf STRATO hochladen und die Seite neu laden.');user=null;csrf=null;window.dispatchEvent(new Event('nic-auth-changed'));return result;},uploadMedia,mediaUrl:id=>{const u=new URL(config.apiUrl);u.searchParams.set('r','media');u.searchParams.set('id',id);return u.href;},get enabled(){return config?.enabled===true;},get user(){return user;}};
// Pointer modality is shared by the account trigger and every auth dialog; keyboard focus remains visible.
let pointerFocus=false;
const setFocusModality=pointer=>{pointerFocus=pointer;document.documentElement?.classList.toggle('nic-pointer-focus',pointer);};
document.addEventListener('pointerdown',()=>setFocusModality(true),true);
document.addEventListener('keydown',event=>{if(!event.altKey&&!event.ctrlKey&&!event.metaKey)setFocusModality(false);},true);
const css=element('style');css.textContent=`
.nic-auth-dialog{box-sizing:border-box;border:1px solid var(--line,#e2e8f0);border-radius:18px;padding:24px;max-width:580px;width:calc(100% - 32px);color:var(--ink,#172033);background:var(--bg,#f5f7fb);font:inherit;line-height:1.5;box-shadow:0 20px 80px #0f172a45;color-scheme:light}
.nic-auth-dialog [hidden]{display:none!important}
.nic-session-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid var(--line,#e2e8f0)}.nic-session-row p{margin:0;flex:1;min-width:0}.nic-session-row button{flex:none}@media(max-width:600px){.nic-session-row{align-items:stretch;flex-direction:column}}
.nic-demo-fixed{--nic-demo-footer-height:calc(44px + env(safe-area-inset-bottom,0px));--nic-phone-safe-bottom:0px;scroll-padding-bottom:var(--nic-demo-footer-height)}
.nic-demo-fixed body{padding-bottom:var(--nic-demo-footer-height)}
.nic-demo-indicator{position:fixed;inset:auto 0 0;z-index:31;width:100%;height:var(--nic-demo-footer-height);padding:0 12px env(safe-area-inset-bottom,0px);border:0!important;border-radius:0!important;background:#edf0ef!important;color:var(--nic-green-bg,#075c55)!important;font:inherit;font-weight:600;text-align:center;text-decoration:none!important;box-shadow:none!important}
.nic-demo-indicator-label{text-decoration:none}
.nic-demo-indicator-chevron{display:inline-block;width:20px;height:20px;flex:none;margin-inline-start:.35em;vertical-align:-.1em;pointer-events:none}
.nic-demo-indicator.nic-demo-inline .nic-demo-indicator-label{text-decoration:none}
.nic-demo-dialog .nic-demo-registration-hint{margin-block-start:16px}
/* Desktop/tablet: a filled neutral-gray control with rounded corners inside the card. The phone footer remains edge-to-edge, including the safe area. */
.nic-demo-indicator.nic-demo-inline{position:static!important;inset:auto!important;display:block;box-sizing:border-box;width:100%!important;max-width:none!important;min-height:44px;height:auto!important;margin:4px 0 12px!important;padding:8px 0!important;border:0!important;border-radius:9px!important;background:#edf0ef!important;box-shadow:none!important;text-align:center;text-decoration:none!important;color:var(--nic-green-bg,#075c55)!important;line-height:1.5!important;flex:0 0 auto}
.nic-demo-indicator.nic-demo-inline:focus-visible{outline:2px solid var(--nic-green-bg,#075c55);outline-offset:3px}
.nic-demo-indicator[hidden]{display:none!important}
.nic-demo-dialog-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.nic-demo-dialog-head h2{flex:1;min-width:0;margin:0;overflow-wrap:anywhere}
.nic-auth-dialog button.nic-demo-close{flex:none;box-sizing:border-box;display:grid;place-items:center;width:44px;min-width:44px;min-height:44px;height:44px;padding:0!important;margin:0!important;background:transparent!important;border:0!important;box-shadow:none!important;filter:none!important;transform:none!important;color:#000!important;animation:none!important;transition:none!important}
.nic-demo-close svg{width:24px;height:24px;pointer-events:none;animation:none!important;transition:none!important;transform:none!important}
.nic-demo-dialog.nic-demo-reset .nic-auth-actions{display:flex;justify-content:center}
.nic-demo-dialog.nic-demo-reset .nic-auth-actions > button{flex:none;width:auto}
.nic-demo-dialog button.nic-demo-primary{background:var(--nic-highlight-bg,#f3cf54)!important}
@media print{.nic-demo-indicator{display:none}.nic-demo-active body{padding-bottom:0}}
.nic-auth-dialog::backdrop{background:#0f172a88}
.nic-auth-dialog h2{color:inherit;margin:0 0 16px;line-height:1.25}
.nic-auth-dialog p{color:inherit;margin:0 0 16px;overflow-wrap:anywhere}
.nic-auth-dialog label{display:block;color:inherit;margin:14px 0}
.nic-auth-dialog label > :is(input:not([type=checkbox]),select,textarea){margin-top:8px}
.nic-auth-dialog input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:1px solid var(--line,#cbd5e1);border-radius:10px;background:#fff!important;color:var(--ink,#172033)}
.nic-auth-dialog input[autocomplete=one-time-code],.nic-auth-dialog input[name=secondFactor]{background:#fff!important;color:#172033!important;border-color:#94a3b8}
.nic-auth-dialog .nic-register-choice{display:flex;align-items:center;gap:10px;cursor:pointer}.nic-auth-dialog .nic-register-choice input[type=checkbox]{appearance:auto;-webkit-appearance:checkbox;flex:0 0 10px;width:10px;height:10px;min-width:10px;min-height:10px;padding:0;margin:0}.nic-auth-dialog .nic-register-choice span{flex:1;text-align:left}

.nic-auth-dialog input:not([type=checkbox]):focus,.nic-auth-dialog input:not([type=checkbox]):focus-visible{outline:none;box-shadow:none;border-color:#4b5563}
.nic-auth-dialog .nic-auth-actions{display:grid;grid-auto-columns:minmax(0,1fr);grid-auto-flow:column;gap:12px;margin-top:24px;align-items:stretch}
.nic-auth-dialog button,.nic-auth-dialog a.nic-auth-button,.nic-auth-dialog a.nic-auth-button:visited{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:0;min-height:46px;font:inherit;font-weight:700;line-height:1.35;text-align:center;text-decoration:none;text-shadow:none;padding:12px 14px;margin:0;border:1px solid var(--nic-button-bg,#0f172a);border-radius:11px;background:var(--nic-button-bg,#0f172a);color:var(--nic-button-text,#fff);cursor:pointer;white-space:normal;overflow-wrap:anywhere}
.nic-auth-dialog a.nic-admin-action{border:0}

.nic-auth-dialog :is(button,a.nic-auth-button):focus-visible{outline:2px solid currentColor;outline-offset:-5px}
.nic-auth-dialog button:disabled{opacity:.65;cursor:wait}
.nic-user-sections{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 20px;padding-bottom:16px;border-bottom:1px solid #e2e8f0;container-type:inline-size}
.nic-user-sections button{display:grid;justify-items:center;align-content:center;gap:6px;min-height:70px;min-width:0;padding:6px 2px;border:1px solid #dfe8e4;border-radius:var(--nic-control-radius,10px);background:#e8efeb;color:var(--nic-green-bg,#075c55);font:inherit;white-space:nowrap;cursor:pointer}
.nic-user-sections button[aria-pressed=true]{background:var(--nic-green-bg,#075c55);color:var(--nic-green-text,#fff)}
.nic-user-sections svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
@container(max-width:620px){.nic-user-sections button{min-height:48px}.nic-user-sections button span{display:none}}
.nic-grant-picker{width:100%;min-width:0}
.nic-grant-picker>summary{cursor:pointer;box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid #cfd8e3;border-radius:var(--nic-control-radius,10px);background:#fbfcfe;font-weight:400;text-align:left;overflow-wrap:anywhere}
.nic-grant-picker label.user-access-choice{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;margin:0;font-weight:400!important;cursor:pointer}
.nic-grant-picker .user-access-choice input[type=checkbox]{width:auto;min-height:0;flex:none}
.nic-user-admin-card section>h4{margin:0 0 12px}.nic-user-admin-card input[type=search]{width:100%;margin-bottom:10px}
.nic-user-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:start;padding:14px 0;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere}.nic-user-admin-tools{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}:is(.nic-user-admin-card,.nic-demo-publish-card) .nic-user-admin-action{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:46px;padding:11px 18px;border:1px solid var(--nic-green-bg,#075c55);border-radius:var(--nic-control-radius,10px);background:var(--nic-green-bg,#075c55);color:var(--nic-green-text,#fff);font:700 var(--nic-body-font-size,16px)/1.35 var(--nic-body-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif);text-align:center;text-shadow:none;cursor:pointer;white-space:normal;overflow-wrap:anywhere}.nic-user-admin-card .nic-user-admin-action--danger{border-color:var(--nic-red-bg,#b42318);background:var(--nic-red-bg,#b42318);color:var(--nic-red-text,#fff)}:is(.nic-user-admin-card,.nic-demo-publish-card) .nic-user-admin-action:focus-visible{outline:3px solid var(--nic-green-bg,#075c55);outline-offset:3px}.nic-user-admin-card .nic-user-admin-action--danger:focus-visible{outline-color:var(--nic-red-bg,#b42318)}:is(.nic-user-admin-card,.nic-demo-publish-card) .nic-user-admin-action:disabled{opacity:.55;cursor:not-allowed}.nic-user-admin-card .nic-load-more,.nic-auth-dialog .nic-load-more{margin-block-start:16px}.nic-employee-policy-scope{display:grid;gap:8px}.nic-employee-policy{display:grid;justify-items:start;gap:20px;margin-block-start:20px}.nic-employee-policy details{width:100%;min-width:0}.nic-employee-policy .field-grid{grid-template-columns:minmax(0,1fr);margin-block:16px 0}.nic-employee-policy .field-grid>label{display:grid;gap:8px;min-width:0}.nic-user-summary>*{display:block}.nic-user-actions{display:flex;flex-wrap:nowrap;gap:4px;align-self:start;margin-top:8px}.nic-user-admin-card .nic-user-icon{display:grid;place-items:center;width:40px;height:44px;padding:0;border:0;border-radius:var(--nic-control-radius,10px);background:transparent;color:var(--nic-green-bg,#075c55)}.nic-user-icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nic-user-admin-card .nic-user-icon[data-action=delete]{color:var(--nic-red-bg,#b42318)}.nic-user-admin-card .nic-user-icon:disabled{opacity:.42;cursor:not-allowed}.nic-user-admin-card>p:first-of-type{overflow-wrap:anywhere;margin:0 0 12px}
.nic-demo-publish-card [role=status]{display:block!important;margin:16px 0 0!important;font-size:var(--nic-hint-font-size,.9em);overflow-wrap:anywhere}
.nic-demo-publish-card .nic-user-admin-action{max-width:100%}
@media(max-width:600px){:is(.nic-user-admin-card,.nic-demo-publish-card)>.nic-user-admin-action{width:100%}.nic-user-admin-tools{display:grid;grid-template-columns:1fr}.nic-user-admin-tools>.nic-user-admin-action{width:100%}}@media(max-width:480px){.nic-auth-dialog{padding:20px}.nic-auth-dialog .nic-auth-actions{grid-auto-flow:row;grid-template-columns:1fr}}

 .nic-account-menu-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
 /* Account and authentication surfaces follow central Admin > Layout tokens. */
.nic-auth-dialog{font-family:var(--nic-body-font-family,inherit);font-size:var(--nic-body-font-size,1rem);border-radius:var(--nic-brand-radius,18px);max-height:calc(100dvh - 32px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto;overscroll-behavior:contain}
.nic-auth-dialog h2{font-size:var(--nic-h2-font-size,1.25em)}
.nic-auth-dialog h3{font-size:var(--nic-h3-font-size,1.1em)}
.nic-auth-dialog h4{font-size:var(--nic-h4-font-size,1em)}
.nic-auth-dialog p{font-size:var(--nic-body-font-size,1rem)}
.nic-auth-dialog :is(small,.nic-subtext){font-size:var(--nic-subtext-font-size,.9em)}
.nic-auth-dialog :is([role=status],[role=alert],.nic-hint),.nic-user-admin-card [role=status],.nic-user-backup-tools [role=status]{font-size:var(--nic-hint-font-size,.9em);overflow-wrap:anywhere}
.nic-auth-dialog :is(input:not([type=checkbox]),select,textarea,button,a.nic-auth-button){font-family:var(--nic-body-font-family,inherit);font-size:var(--nic-body-font-size,1rem);border-radius:var(--nic-control-radius,10px)}
.nic-auth-dialog :is(input:not([type=checkbox]),select,textarea):focus-visible{outline:2px solid currentColor;outline-offset:2px}

.nic-auth-dialog .nic-register-choice{min-height:44px}
.nic-user-admin-card,.nic-user-backup-tools{font-family:var(--nic-body-font-family,inherit);font-size:var(--nic-body-font-size,1rem)}
.nic-user-admin-card h3{font-size:var(--nic-h3-font-size,1.1em)}
.nic-user-backup-tools h2{font-size:var(--nic-h2-font-size,1.25em)}
@media(max-width:700px){.nic-auth-dialog{width:calc(100% - 24px);padding:16px;max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))}.nic-auth-dialog .nic-auth-actions{grid-auto-flow:row;grid-template-columns:minmax(0,1fr)}}
/* Shared dialog actions: direct children are used by several account flows,
   while form dialogs use nic-auth-actions. Both paths share the same spacing. */
.nic-auth-dialog > :is(button,a.nic-auth-button){max-width:100%;margin-block:6px; margin-inline-end:12px;vertical-align:top}
.nic-auth-dialog .nic-auth-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:16px}
.nic-auth-dialog .nic-auth-actions > :is(button,a.nic-auth-button){flex:1 1 140px;max-width:100%;min-width:0}
.nic-auth-dialog .nic-account-menu-actions{gap:12px}
.nic-auth-dialog .nic-account-menu-actions>.nic-account-demo-hint{margin:-8px 0 0;width:100%;min-width:0;font-size:var(--nic-subtext-font-size,.9em);line-height:1.35;text-align:center;white-space:normal;-webkit-hyphens:auto;hyphens:auto;overflow-wrap:break-word}
.nic-personal-backup-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.nic-personal-backup-head h2{margin:0;min-width:0}
.nic-personal-backup-actions{display:grid;gap:16px}
.nic-personal-backup-actions>section{display:grid;gap:4px;min-width:0}
.nic-personal-backup-actions>section+section{padding-top:16px;border-top:1px solid var(--line,#e2e8f0)}
.nic-personal-backup-actions>section>button{width:100%;min-height:46px}
.nic-personal-backup a.nic-auth-button{width:100%;max-width:100%;min-height:46px}
.nic-auth-dialog.nic-personal-backup p{hyphens:auto;-webkit-hyphens:auto;overflow-wrap:break-word}
.nic-personal-backup-actions>section>p{margin:0}
.nic-personal-backup form{display:grid;gap:12px}
.nic-personal-backup form>label{display:grid;min-width:0;gap:4px}
.nic-personal-backup form input{max-width:100%;min-width:0}

.nic-auth-dialog :is(button,a.nic-auth-button)[hidden]{display:none!important}
.nic-pointer-focus #nicAccountLink:focus,.nic-pointer-focus .nic-account-link:focus,.nic-pointer-focus .nic-auth-dialog :is(button,a.nic-auth-button):focus{outline:none!important;box-shadow:none!important}
.nic-auth-dialog [role=status]:empty{display:none}
.nic-auth-dialog.nic-account-menu{height:max-content;min-height:0;max-height:calc(var(--nic-account-menu-available,100dvh - 24px) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto;transform:translateY(var(--nic-account-menu-shift,0px))}
.nic-auth-dialog.nic-account-menu.nic-account-menu-compact{padding:16px}
.nic-auth-dialog.nic-account-menu.nic-account-menu-compact .nic-account-menu-actions{gap:6px}
.nic-auth-dialog.nic-account-menu.nic-account-menu-compact .nic-account-menu-actions>button{min-height:44px;padding-block:8px}
.nic-auth-dialog.nic-account-menu.nic-account-menu-compact .nic-account-menu-actions>.nic-account-demo-hint{margin:-2px 0 0}
.nic-auth-dialog.nic-account-menu.nic-account-menu-compact h2,.nic-auth-dialog.nic-account-menu.nic-account-menu-compact>p{margin:0 0 8px}

.nic-account-menu-head{display:contents}
.nic-auth-dialog.nic-account-menu button.nic-account-menu-close-icon{display:none!important}
@media(max-width:700px) and (orientation:portrait){
 .nic-auth-dialog.nic-account-menu .nic-account-menu-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
 .nic-auth-dialog.nic-account-menu .nic-account-menu-head h2{flex:1;min-width:0;margin:0;overflow-wrap:anywhere}
 .nic-auth-dialog.nic-account-menu button.nic-account-menu-close-icon{display:grid!important;outline:none!important;box-shadow:none!important;border-radius:0!important}
 .nic-auth-dialog.nic-account-menu button.nic-account-menu-close-icon:focus-visible svg{stroke-width:3}
 .nic-auth-dialog.nic-account-menu button.nic-account-menu-close-text{display:none!important}
 .nic-auth-dialog > :is(button,a.nic-auth-button){display:flex;width:100%;margin:12px 0 0}
 .nic-auth-dialog .nic-auth-actions{display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
 .nic-auth-dialog .nic-auth-actions > :is(button,a.nic-auth-button),.nic-auth-dialog .nic-account-menu-actions > button{width:100%;max-width:100%}
}
/* Compact icon tiles are specific to the Demo-/Test-mode menu, never to the reset confirmation. */
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tile-actions{
 display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);grid-template-columns:none;gap:8px;align-items:stretch
}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tile-actions>.nic-demo-tile{
 display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;
 min-width:0;width:100%;min-height:78px;padding:8px 4px;box-sizing:border-box;
 border-radius:9px;font-weight:700;font-size:clamp(12px,2.4vw,16px);line-height:1.2;
 white-space:normal;overflow-wrap:normal;word-break:normal;hyphens:none;box-shadow:none;
 background:var(--nic-green-bg,#075c55)!important;border-color:var(--nic-green-bg,#075c55)!important;color:var(--nic-green-text,#fff)!important
}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tile-actions>.nic-demo-tile-restore{
 background:#fff!important;border-color:var(--nic-green-bg,#075c55)!important;color:var(--nic-green-bg,#075c55)!important
}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tile-actions>.nic-demo-tile-admin{
 background:#edf0ef!important;border-color:#cdd8d3!important;color:var(--nic-ink,#172033)!important
}
.nic-demo-tile>svg{width:26px;height:26px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;pointer-events:none}
.nic-demo-tile-label{display:block;max-width:100%;text-align:center;white-space:normal}
.nic-demo-tile-compact{display:none;max-width:100%;text-align:center}
.nic-demo-tile-compact>span{display:block;white-space:nowrap}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tiles-compact>.nic-demo-tile{font-size:clamp(11px,3vw,13px);padding:8px 2px;min-height:74px}
.nic-demo-tiles-compact .nic-demo-tile-label{display:none}
.nic-demo-tiles-compact .nic-demo-tile-compact{display:block}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tiles-stack{grid-auto-flow:row;grid-template-columns:minmax(0,1fr)}
body .nic-auth-dialog.nic-demo-dialog .nic-auth-actions.nic-demo-tiles-stack>.nic-demo-tile{font-size:13px;padding:8px 4px;min-height:56px;flex-direction:row;gap:10px}

`;document.head.append(css);
// Logout confirmation is a nonmodal notice on the calculator page.
if(typeof location!=='undefined'){
 const currentURL=new URL(location.href);
 if(currentURL.searchParams.get('logged-out')==='1'||currentURL.searchParams.get('email-changed')==='1'||currentURL.searchParams.get('account-deleted')==='1'){
  const accountDeleted=currentURL.searchParams.get('account-deleted')==='1';currentURL.searchParams.delete('account-deleted');const emailChanged=currentURL.searchParams.get('email-changed')==='1';currentURL.searchParams.delete('email-changed');currentURL.searchParams.delete('logged-out');history.replaceState(null,'',currentURL.href);
  showNotice(accountDeleted?'Nutzerdaten erfolgreich gelöscht!':emailChanged?'Deine E-Mail-Adresse wurde geändert. Bitte melde dich mit der neuen Adresse an.':'Du wurdest erfolgreich abgemeldet!',{persistent:false,legacyClass:'nic-logout-notice'});
 }
}
// Public-page gate. This controls application use, not distribution of its public source.
let gate=null,checking=false;
async function checkCalculator(){
 if(checking||maintenanceActive||!config?.enabled||document.body.classList.contains('nic-admin'))return;
 const isCalculator=!!document.querySelector('#loan,#dealTypeBudget,.deal-type-row');if(!isCalculator)return;
 checking=true;
 try{
 const data=await api('settings');
 if(data.settings.access?.calculators!==false){if(gate){gate.close();gate.remove();gate=null;}return;}
 if(user){try{await api('authorize',{action:'calculators'});if(gate){gate.close();gate.remove();gate=null;}return;}catch(error){if(error.status!==401)throw error;}}
 if(gate)return;
 gate=element('dialog',null,{'aria-label':'Anmeldung erforderlich'});gate.className='nic-auth-dialog';gate.append(element('h2','Anmeldung erforderlich'),element('p','Bitte melde dich an, um die Kalkulatoren zu nutzen.'));const button=element('button','Anmelden oder registrieren'),notice=element('p',null,{role:'status'});gate.append(button,notice);gate.addEventListener('cancel',e=>e.preventDefault());document.body.append(gate);gate.showModal();
 button.addEventListener('click',async()=>{gate.close();try{if(await authorize('calculators')){gate.remove();gate=null;return;}}catch(error){notice.textContent=error.message;}gate.showModal();});
 }finally{checking=false;}
}
init().then(async enabled=>{if(!enabled)return;
 if(document.body.hasAttribute('data-nic-admin-entry')){
  const button=document.getElementById('nicAdminEntry'),status=document.getElementById('nicAdminEntryStatus');
  const enter=()=>location.replace(new URL('./#admin',ROOT).href);
  if(user?.role==='admin'){enter();return;}
  button.disabled=false;button.onclick=async()=>{try{if(await login(true)){if(user?.role!=='admin')throw Error('Administrator-Anmeldung erforderlich.');await refresh();enter();}}catch(e){status.textContent=e.message;}};
  return;
 }
 checkCalculator().catch(e=>console.warn('Zugangsprüfung:',e.message));if(!document.body.classList.contains('nic-admin'))setInterval(async()=>{if(document.visibilityState==='hidden')return;try{const S=window.NICSettings;if(S){const s=await S.init();S.apply(s);window.dispatchEvent(new Event('nic-settings-updated'));}await checkCalculator();}catch(error){console.warn('Zentrale Einstellungen:',error.message);}},30000);}).catch(error=>{const status=document.getElementById('nicAdminEntryStatus');if(status)status.textContent=error.message;console.warn('Nutzerverwaltung:',error.message);});
})();
