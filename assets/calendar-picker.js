(() => {
 'use strict';
 if(window.NICDates)return;
 const roots=new WeakSet(),records=new WeakMap();
 const months=['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
 const pad=n=>String(n).padStart(2,'0');
 const iso=(y,m,d)=>String(y).padStart(4,'0')+'-'+pad(m)+'-'+pad(d);
 const days=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
 const parse=value=>{
  const raw=String(value||'').trim();
  let m=raw.match(/^(\d{4})-(\d{2})-(\d{2})$/),y,mo,d;
  if(m){y=+m[1];mo=+m[2];d=+m[3];}
  else if((m=raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))||(m=raw.match(/^(\d{2})(\d{2})(\d{4})$/))){d=+m[1];mo=+m[2];y=+m[3];}
  else return '';
  return y>=1000&&y<=9999&&mo>=1&&mo<=12&&d>=1&&d<=days(y,mo)?iso(y,mo,d):'';
 };
 const display=v=>parse(v)?v.slice(8,10)+'.'+v.slice(5,7)+'.'+v.slice(0,4):'';
 const today=()=>{const d=new Date();return iso(d.getFullYear(),d.getMonth()+1,d.getDate());};
 const inputValue=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
 const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const button=(txt,label,callback)=>{const b=el('button','',txt);b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',callback);return b;};
 const eligible=n=>n instanceof HTMLInputElement&&n.type==='date'&&!n.matches('[data-native-date],[data-nic-date-disabled]');
 const fieldStyle=`
 :host{position:absolute!important;z-index:1!important;display:block!important;box-sizing:border-box!important;margin:0!important;padding:0!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;overflow:visible!important}
 :host([hidden]){display:none!important}
 :host([data-nic-date-icon-only]){inset:0 0 0 auto!important;width:38px!important;height:100%!important}
 .field{display:flex;align-items:center;width:100%;height:100%;border:1px solid var(--nic-border,#d7e0de);border-radius:var(--date-radius,10px);box-sizing:border-box;background:var(--nic-input-bg,#fff);color:var(--nic-ink,#172033);overflow:hidden}
 .field:focus-within{border-color:var(--nic-accent,#12665b);outline:1px solid var(--nic-accent,#12665b)}
 .field.invalid{border-color:#b12d35}
 .field.archive-changed{background:var(--nic-settlement-signal,#f7c948);border:2px solid var(--nic-ink,#172033)}
 .field.disabled{opacity:.55}
 input{box-sizing:border-box;min-width:0;flex:1;height:100%;border:0;background:transparent;color:inherit;padding:0 6px 0 10px;text-align:right;font:inherit;outline:none;font-variant-numeric:tabular-nums}
 input::placeholder{color:inherit;opacity:.5}
 button{flex:none;display:grid;place-items:center;min-height:0;width:38px;height:100%;padding:0;border:0;border-radius:0;background:transparent;color:var(--nic-accent,#12665b);cursor:pointer}
 button:focus-visible{outline:2px solid currentColor;outline-offset:-3px}
 button svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
 .error{position:absolute;inset:auto 0 auto 0;z-index:2;background:#fff0f0;color:#9d1727;border:1px solid #d88a90;border-radius:6px;padding:5px 8px;font-size:.8em;line-height:1.3}
 .error[hidden]{display:none}
 `;
 const popupStyle=`
 :host{position:fixed;inset:auto;margin:0;padding:0;border:0;z-index:2147483647;display:block;box-sizing:border-box;background:transparent;color:var(--nic-ink,#24302e)}
 .panel{background:var(--nic-input-bg,#fff);border:1px solid var(--nic-border,#d7e0de);border-radius:12px;padding:10px;box-shadow:0 6px 24px #17203326;box-sizing:border-box;max-height:var(--date-available,480px);overflow:auto;overscroll-behavior:contain}
 .header{display:grid;grid-template-columns:32px minmax(0,1.3fr) minmax(0,1fr) 32px;gap:6px;align-items:stretch}
 button,select,input{font:inherit;color:inherit;box-sizing:border-box;min-width:0}
 button{background:transparent;cursor:pointer;border:0;border-radius:7px;min-height:38px;padding:4px 5px}
 button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--nic-accent,#12665b);outline-offset:-2px}
 button:disabled{opacity:.38;cursor:default}
 .nav{display:grid;place-items:center;border:1px solid var(--nic-border,#d7e0de);color:var(--nic-accent,#12665b);background:#f8fafa}
 .calendar-direction-icon{display:block;margin:auto;flex:none}
 button[aria-expanded=true] .calendar-direction-icon{transform:rotate(180deg)}
 select,.year{min-width:0;width:100%;border:1px solid var(--nic-border,#d7e0de);border-radius:8px;background:transparent;font-weight:650}
 select{padding:4px 4px 4px 8px}
 .year{display:flex;align-items:center}
 .year input{width:0;flex:1;border:0;outline:none;border-radius:7px;padding:4px 3px 4px 7px;background:transparent}
 .year button{width:25px;min-height:38px;color:var(--nic-accent,#12665b);padding:0}
 .years{margin:7px 0;max-height:150px;overflow:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
 .years[hidden]{display:none}
 .years button,.days button{font-variant-numeric:tabular-nums}
 .days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin-top:8px;text-align:center}
 .days .weekday{font-size:.82em;font-weight:650;color:#5d6a69;padding:5px 0}
 .days button{min-height:38px;min-width:0;padding:0}
 .days button[aria-pressed=true],.years button[aria-pressed=true]{background:var(--nic-accent,#12665b);color:white;font-weight:650}
 .days button[data-today]:not([aria-pressed=true]){box-shadow:inset 0 0 0 1px var(--nic-accent,#12665b)}
 .days button:hover:not(:disabled):not([aria-pressed=true]),.years button:hover:not(:disabled):not([aria-pressed=true]){background:var(--nic-settlement-surface,#e6f2ee)}
 .footer{display:flex;justify-content:space-between;border-top:1px solid var(--nic-border,#d7e0de);margin-top:7px;padding-top:4px}
 .footer button{font-weight:650;color:var(--nic-accent,#12665b)}
 `;
 function label(input){
  const root=input.getRootNode();
  return input.getAttribute('aria-label')||input.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>root.getElementById?.(id)?.textContent||'').join(' ').trim()||
   [...(input.labels||[])].map(node=>{const clone=node.cloneNode(true);clone.querySelectorAll('input,nic-date-field,button').forEach(child=>child.remove());return clone.textContent.trim();}).join(' ')||'Datum';
 }
 let active=null,serial=0;
 function dismiss(restore=false){
  if(!active)return;
  const {record,popup}=active;active=null;popup.remove();
  record.trigger.setAttribute('aria-expanded','false');record.trigger.removeAttribute('aria-controls');
  if(restore&&record.host.isConnected&&!record.trigger.disabled)record.trigger.focus({preventScroll:true});
 }
 function positionPopup(){
  if(!active)return;
  const {record,popup,panel}=active,r=record.anchor.getBoundingClientRect(),v=window.visualViewport;
  const left=v?.offsetLeft||0,top=v?.offsetTop||0,right=left+(v?.width||innerWidth),bottom=top+(v?.height||innerHeight);
  if(!record.input.isConnected||record.input.matches(':disabled')||record.host.hidden||!r.width){dismiss();return;}
  Object.assign(popup.style,{left:'0px',top:'0px',width:'100px'});
  const origin=popup.getBoundingClientRect(),scale=origin.width/100||1,gap=5;
  const w=Math.min(right-left-16,Math.max(300*scale,Math.min(r.width,380*scale)));
  popup.style.width=w/scale+'px';
  const x=Math.min(Math.max(r.left,left+8),right-w-8);
  panel.style.setProperty('--date-available',Math.max(120,(bottom-top-16)/scale)+'px');
  const h=panel.getBoundingClientRect().height,below=bottom-r.bottom-gap-8,above=r.top-top-gap-8;
  const useAbove=below<h&&above>below;
  const available=Math.max(0,useAbove?above:below);
  const height=Math.min(h,available||bottom-top-16);
  panel.style.setProperty('--date-available',Math.max(100,height/scale)+'px');
  const y=Math.min(Math.max(useAbove?r.top-gap-panel.getBoundingClientRect().height:r.bottom+gap,top+8),Math.max(top+8,bottom-panel.getBoundingClientRect().height-8));
  popup.style.left=(x-origin.left)/scale+'px';popup.style.top=(y-origin.top)/scale+'px';
 }
 function allowed(input,value){
  if(!value)return !input.required&&input.dataset.nicDateClearable!=='false';
  const min=parse(input.min),max=parse(input.max);
  if(min&&value<min||max&&value>max)return false;
  const probe=input.cloneNode();probe.removeAttribute('id');probe.value=value;
  return probe.validity.valid;
 }
 function notify(input,name){input.dispatchEvent(new Event(name,{bubbles:true,composed:name==='input'}));}
 function commit(record,value){
  const {input,edit}=record;if(input.matches(':disabled')||input.readOnly||!allowed(input,value))return;
  record.typing=false;input.setCustomValidity('');if(record.legacy)edit.setCustomValidity('');const changed=input.value!==value;
  input.value=value;edit.value=display(value);record.sync();dismiss(true);
  if(changed){notify(input,'input');notify(input,'change');}
 }
 function show(record){
  if(record.input.matches(':disabled')||record.input.readOnly)return;
  if(active?.record===record){dismiss(true);return;}dismiss();
  const {input,trigger}=record,value=parse(input.value),now=today(),initial=value||now;
  let y=+initial.slice(0,4),m=+initial.slice(5,7);
  const low=Math.max(1000,+(parse(input.min)||'1000-01-01').slice(0,4)),high=Math.min(9999,+(parse(input.max)||'9999-12-31').slice(0,4));
  y=Math.min(high,Math.max(low,y));
  const popup=el('nic-date-popup');popup.id='nic-date-popup-'+(++serial);popup.setAttribute('popover','manual');
  const shadow=popup.attachShadow({mode:'open'}),style=el('style');style.textContent=popupStyle;
  const panel=el('div','panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-label',record.caption()+' – Kalender');
  const header=el('div','header'),navPrev=button('','Vorheriger Monat',()=>move(-1)),navNext=button('','Nächster Monat',()=>move(1));
  navPrev.innerHTML='<svg class="calendar-direction-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m15 6-6 6 6 6"/></svg>';navNext.innerHTML='<svg class="calendar-direction-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
  navPrev.className=navNext.className='nav';
  const month=el('select');month.setAttribute('aria-label','Monat auswählen');month.dataset.nativeSelect='';
  months.forEach((v,i)=>month.add(new Option(v,String(i+1))));
  const yearWrap=el('div','year'),year=el('input');year.type='text';year.inputMode='numeric';year.maxLength=4;year.setAttribute('aria-label','Jahr eingeben');
  const yearList=el('div','years');yearList.hidden=true;yearList.setAttribute('aria-label','Jahr auswählen');
  const toggleYears=button('','Jahresliste öffnen',()=>{
   yearList.hidden=!yearList.hidden;toggleYears.setAttribute('aria-expanded',String(!yearList.hidden));if(!yearList.hidden){renderYears();yearList.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});}positionPopup();
  });toggleYears.innerHTML='<svg class="calendar-direction-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>';toggleYears.setAttribute('aria-expanded','false');
  yearWrap.append(year,toggleYears);header.append(navPrev,month,yearWrap,navNext);
  const grid=el('div','days');grid.setAttribute('role','group');grid.setAttribute('aria-label','Tag auswählen');
  const foot=el('div','footer'),clear=button('Leeren','Datum leeren',()=>commit(record,'')),goToday=button('Heute','Heutiges Datum auswählen',()=>commit(record,now));
  clear.hidden=input.required||input.dataset.nicDateClearable==='false';goToday.disabled=!allowed(input,now);foot.append(clear,goToday);
  panel.append(header,yearList,grid,foot);shadow.append(style,panel);
  (input.closest('dialog[open]')||(!record.legacy&&input.getRootNode() instanceof ShadowRoot?input.getRootNode():document.body)).append(popup);
  if(typeof popup.showPopover==='function'){try{popup.showPopover();}catch{popup.removeAttribute('popover');}}else popup.removeAttribute('popover');
  active={record,popup,panel};trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',popup.id);
  function renderYears(){
   yearList.replaceChildren();
   const lo=Math.max(low,Math.min(1900,y-50)),hi=Math.min(high,Math.max(2100,y+50));
   for(let n=lo;n<=hi;n++){const b=button(String(n),'Jahr '+n,()=>{y=n;yearList.hidden=true;toggleYears.setAttribute('aria-expanded','false');render();month.focus({preventScroll:true});});b.setAttribute('aria-pressed',String(n===y));yearList.append(b);}
  }
  function inMonthRange(n,k){const min=parse(input.min),max=parse(input.max);return !(min&&iso(n,k,days(n,k))<min||max&&iso(n,k,1)>max);}
  function render(){
   const candidates=months.map((_,i)=>i+1).filter(k=>inMonthRange(y,k));if(candidates.length&&!candidates.includes(m))m=candidates.reduce((a,b)=>Math.abs(a-m)<Math.abs(b-m)?a:b);
   month.value=String(m);for(const opt of month.options)opt.disabled=!inMonthRange(y,+opt.value);
   year.value=String(y);year.setCustomValidity('');grid.replaceChildren();
   for(const name of ['Mo','Di','Mi','Do','Fr','Sa','So'])grid.append(el('span','weekday',name));
   const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
   for(let n=0;n<offset;n++)grid.append(el('span'));
   for(let d=1;d<=days(y,m);d++){
    const date=iso(y,m,d),b=button(String(d),display(date),()=>commit(record,date));b.setAttribute('aria-pressed',String(date===input.value));b.disabled=!allowed(input,date);if(date===now)b.dataset.today='';grid.append(b);
   }
   const next=m===12?[y+1,1]:[y,m+1],prev=m===1?[y-1,12]:[y,m-1];
   navPrev.disabled=prev[0]<low||!inMonthRange(...prev);navNext.disabled=next[0]>high||!inMonthRange(...next);
   positionPopup();
  }
  function move(delta){m+=delta;if(m<1){m=12;y--;}else if(m>12){m=1;y++;}render();}
  // The change event on blur follows the live input event. Do not rebuild
  // the day grid when the year is already selected: the next day click
  // would otherwise lose its target between pointerdown and click.
  const applyYear=()=>{const n=Number(year.value);if(!/^\d{4}$/.test(year.value)||n<low||n>high){year.setCustomValidity('Bitte ein gültiges Jahr eingeben.');year.reportValidity();return false;}if(y!==n){y=n;render();}return true;};
  year.addEventListener('input',()=>{year.setCustomValidity('');const n=Number(year.value);if(/^\d{4}$/.test(year.value)&&n>=low&&n<=high&&y!==n){y=n;render();}});
  year.addEventListener('change',applyYear);
  year.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(applyYear())month.focus({preventScroll:true});}});
  month.addEventListener('change',()=>{m=Number(month.value);render();});
  grid.addEventListener('keydown',e=>{
   const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(!delta)return;
   const buttons=[...grid.querySelectorAll('button')],index=buttons.indexOf(e.target);if(index<0)return;
   const next=buttons[index+delta];if(next&&!next.disabled){e.preventDefault();next.focus({preventScroll:true});}
  });
  panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss(true);return;}if(e.key==='Tab'&&!e.shiftKey&&e.target===goToday){e.preventDefault();dismiss(true);}});
  render();(grid.querySelector('[aria-pressed=true]:not(:disabled)')||grid.querySelector('[type=button]:not(:disabled)')||month).focus({preventScroll:true});
 }
 function enhance(input,root,schedule){
  const visible=input.dataset.nicDateDisplay?root.getElementById?.(input.dataset.nicDateDisplay):null;
  const legacy=visible instanceof HTMLInputElement,anchor=legacy?visible:input,wrap=el('div','field'),edit=legacy?visible:el('input');
  if(!legacy){edit.type='text';edit.inputMode='text';edit.autocomplete='off';edit.spellcheck=false;edit.placeholder='TT.MM.JJJJ';}
  const trigger=button('','Kalender öffnen',()=>show(record));trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
  trigger.addEventListener('click',event=>event.preventDefault());
  trigger.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></svg>';
  // Legacy visible fields already live within the settlement shadow root.
  // Avoid a second nested shadow button for these four fields on WebKit.
  const host=legacy?trigger:el('nic-date-field');host.hidden=true;host.dataset.nicDateProxy='';
  const error=el('span','error');error.hidden=true;error.setAttribute('role','alert');
  if(legacy){host.dataset.nicDateLegacyTrigger='';trigger.addEventListener('mousedown',event=>event.preventDefault());}
  else{
   const shadow=host.attachShadow({mode:'open'}),style=el('style');style.textContent=fieldStyle;
   wrap.append(edit,trigger);shadow.append(style,wrap,error);
  }
  const initialTab=input.getAttribute('tabindex'),initialAria=input.getAttribute('aria-hidden');
  const record={input,anchor,legacy,host,edit,trigger,typing:false,ownError:false,reported:false,originalValue:Object.getOwnPropertyDescriptor(input,'value'),initialTab,initialAria,sync,caption:()=>label(anchor)};
  records.set(input,record);
  // Existing wizard date input has a real, accessible text editor. Anchor its
  // calendar button to a local wrapper instead of moving a floating overlay
  // during focus/scroll changes (particularly important in Safari/WebKit).
  let legacyWrap=null;
  if(legacy){
   legacyWrap=el('span');legacyWrap.dataset.nicDateLegacyWrap='';anchor.before(legacyWrap);
   legacyWrap.append(anchor,host);anchor.dataset.nicDateText='';
  }else anchor.after(host);
  function sync(){
   const caption=record.caption(),disabled=input.matches(':disabled')||(legacy&&edit.matches(':disabled')),readonly=input.readOnly||(legacy&&edit.readOnly);
   if(!legacy){
    if(!record.typing)edit.value=display(input.value);
    edit.setAttribute('aria-label',caption);edit.setAttribute('aria-required',String(input.required));edit.disabled=input.matches(':disabled');edit.readOnly=input.readOnly;
    const invalid=!input.validity.valid&&(record.reported||!input.validity.valueMissing||record.ownError);if(input.validity.valid)record.reported=false;
    wrap.classList.toggle('disabled',disabled);wrap.classList.toggle('invalid',invalid||input.getAttribute('aria-invalid')==='true');wrap.classList.toggle('archive-changed',input.classList.contains('archive-changed'));edit.setAttribute('aria-invalid',String(invalid||input.getAttribute('aria-invalid')==='true'));
    if(!invalid)error.hidden=true;
   }
   trigger.disabled=disabled||readonly;trigger.setAttribute('aria-label','Kalender öffnen: '+caption);
  }
  // Existing application references retain the original date input, ISO value,
  // name, constraints, labels, events and form participation.
  if(!legacy&&!record.originalValue)Object.defineProperty(input,'value',{configurable:true,get(){return inputValue.get.call(this);},set(v){inputValue.set.call(this,v);if(!record.typing){if(record.ownError){record.ownError=false;this.setCustomValidity('');}record.reported=false;sync();}}});
  function typed(final=false){
   const raw=edit.value.trim(),v=parse(raw),previous=input.value;
   record.typing=true;
   if(raw&&!v){record.ownError=true;inputValue.set.call(input,'');input.setCustomValidity('Bitte ein gültiges Datum im Format TT.MM.JJJJ eingeben.');}
   else{record.ownError=false;input.setCustomValidity('');inputValue.set.call(input,v);}
   if(previous!==input.value)notify(input,'input');
   if(final){record.typing=false;if(raw&&!v){record.typing=true;error.textContent=input.validationMessage;error.hidden=false;}else{edit.value=display(input.value);notify(input,'change');}}
   sync();
  }
  if(!legacy){
   edit.addEventListener('input',e=>{e.stopPropagation();typed();});
   edit.addEventListener('change',e=>e.stopPropagation());
   edit.addEventListener('blur',()=>{if(record.typing)typed(true);});
  }
  const keydown=e=>{if(!legacy&&e.key==='Enter'){if(record.typing)typed(true);if(!input.validity.valid){e.preventDefault();error.textContent=input.validationMessage;error.hidden=false;}}if(e.key==='ArrowDown'&&e.altKey){e.preventDefault();show(record);}};
  edit.addEventListener('keydown',keydown);
  const refresh=()=>{sync();schedule();};
  const focus=()=>{if(!host.hidden&&!edit.disabled)edit.focus({preventScroll:true});};
  const invalid=e=>{if(host.hidden)return;e.preventDefault();record.reported=true;error.textContent=input.validationMessage;error.hidden=false;wrap.classList.add('invalid');edit.setAttribute('aria-invalid','true');focus();};
  input.addEventListener('input',refresh);input.addEventListener('change',refresh);input.addEventListener('focus',focus);input.addEventListener('invalid',invalid);
  record.remove=()=>{input.removeEventListener('input',refresh);input.removeEventListener('change',refresh);input.removeEventListener('focus',focus);input.removeEventListener('invalid',invalid);host.remove();input.removeAttribute('data-nic-date-covered');if(initialTab===null)input.removeAttribute('tabindex');else input.setAttribute('tabindex',initialTab);if(initialAria===null)input.removeAttribute('aria-hidden');else input.setAttribute('aria-hidden',initialAria);if(!legacy&&!record.originalValue)delete input.value;if(legacy){delete anchor.dataset.nicDateText;if(legacyWrap?.isConnected){legacyWrap.before(anchor);legacyWrap.remove();}}edit.removeEventListener('keydown',keydown);records.delete(input);};
  sync();return record;
 }
 function bind(root){
  if(roots.has(root))return;roots.add(root);
  const style=el('style');style.textContent='input[data-nic-date-covered]{pointer-events:none!important;opacity:0!important} input[data-nic-date-text]{padding-inline-end:40px!important;text-align:end!important;width:100%!important;display:block!important;box-sizing:border-box!important} [data-nic-date-legacy-wrap]{position:relative;display:block;min-width:0;width:100%} button[data-nic-date-legacy-trigger]{position:absolute!important;right:0!important;top:0!important;width:38px!important;height:100%!important;min-height:0!important;min-width:0!important;padding:0!important;margin:0!important;display:grid;place-items:center;border:0!important;background:transparent!important;color:var(--nic-accent,#12665b)!important;border-radius:0!important;cursor:pointer;z-index:2} button[data-nic-date-legacy-trigger][hidden]{display:none!important} button[data-nic-date-legacy-trigger] svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}';
  (root===document?document.head:root).append(style);
  const fields=new Map();let queued=false;const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(refresh);}};
  const observer=new ResizeObserver(schedule);
  function refresh(){
   queued=false;
   for(const [input,record] of fields)if(input.getRootNode()!==root||!input.isConnected||!eligible(input)){if(active?.record===record)dismiss();observer.unobserve(record.anchor);record.remove();fields.delete(input);}
   for(const input of root.querySelectorAll('input[type=date]'))if(eligible(input)&&!fields.has(input)){const record=enhance(input,root,schedule);fields.set(input,record);observer.observe(record.anchor);}
   for(const [input,record] of fields){
    const {host,anchor,legacy}=record,r=anchor.getBoundingClientRect(),css=getComputedStyle(anchor),visible=!!(r.width&&r.height&&css.visibility==='visible'&&!anchor.hidden);
    if(host.hidden===visible)host.hidden=!visible;
    if(!legacy){
     input.toggleAttribute('data-nic-date-covered',visible);
     if(visible){if(input.tabIndex!==-1)input.tabIndex=-1;if(input.getAttribute('aria-hidden')!=='true')input.setAttribute('aria-hidden','true');}else{if(input.hasAttribute('aria-hidden'))input.removeAttribute('aria-hidden');if(record.initialTab===null)input.removeAttribute('tabindex');else input.setAttribute('tabindex',record.initialTab);}
    }
    if(!visible)continue;
    record.sync();if(legacy){host.style.fontSize=css.fontSize;host.style.fontFamily=css.fontFamily;continue;}Object.assign(host.style,{left:'0px',top:'0px',width:'100px',height:'100px',fontSize:css.fontSize,fontFamily:css.fontFamily});
    host.style.setProperty('--date-radius',css.borderRadius);
    const origin=host.getBoundingClientRect(),scale=origin.width/100||1;
    const width=legacy?Math.min(r.width,38*scale):r.width,hostLeft=legacy?r.right-width:r.left;
    Object.assign(host.style,{left:(hostLeft-origin.left)/scale+'px',top:(r.top-origin.top)/scale+'px',width:width/scale+'px',height:r.height/scale+'px'});
    let top=r.top,right=r.right,bottom=r.bottom,left=hostLeft;
    for(let node=anchor.parentElement;node;node=node.parentElement){const s=getComputedStyle(node),b=node.getBoundingClientRect();if(/auto|scroll|hidden|clip/.test(s.overflowX)){left=Math.max(left,b.left);right=Math.min(right,b.right);}if(/auto|scroll|hidden|clip/.test(s.overflowY)){top=Math.max(top,b.top);bottom=Math.min(bottom,b.bottom);}}
    host.style.clipPath='inset('+[top-r.top,r.right-right,r.bottom-bottom,left-hostLeft].map(n=>Math.max(0,n/scale)+'px').join(' ')+')';
   }
   positionPopup();
  }
  new MutationObserver(list=>{if(list.some(r=>!r.target.closest?.('[data-nic-date-proxy],nic-date-popup')&&(r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>!n.matches?.('[data-nic-date-proxy],nic-date-popup')))))schedule();}).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','disabled','readonly','required','min','max','step','type','value','aria-label','aria-labelledby','aria-invalid','style']});
  root.addEventListener('click',e=>{const path=e.composedPath(),label=path.find(n=>n instanceof HTMLLabelElement),record=records.get(label?.control);if(record&&!record.host.hidden&&!path.includes(record.host)&&!path.some(n=>n instanceof HTMLButtonElement||n instanceof HTMLInputElement)){e.preventDefault();record.edit.focus();}},true);
  root.addEventListener('pointerdown',e=>{if(active&&!e.composedPath().includes(active.popup)&&!e.composedPath().includes(active.record.host))dismiss();},true);
  root.addEventListener('close',e=>{if(active&&e.target.contains(active.popup))dismiss();},true);
  root.addEventListener('reset',()=>{setTimeout(()=>{for(const r of fields.values()){r.typing=false;if(r.ownError){r.ownError=false;r.input.setCustomValidity('');}r.sync();}schedule();},0);},true);
  root.addEventListener('input',schedule,true);root.addEventListener('change',schedule,true);root.addEventListener('scroll',schedule,true);
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
  schedule();
 }
 window.NICDates={bind,parse,display,close:dismiss};bind(document);
 window.addEventListener('nic-route-changed',()=>dismiss());
})();
