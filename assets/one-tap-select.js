(() => {
 'use strict';
 // One anchored picker on every platform. Keep the actual select for
 // labels, validity, form values and calculation events.
 const appleTouch=/iPad|iPhone|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(window.NICDropdowns)return;
 const handled=new WeakSet(),roots=new WeakSet(),enhanced=new WeakMap();
 let active=null,touch=null,ignoreClick=null;
 const css=`
  :host{position:fixed;inset:auto;z-index:2147483647;display:block;margin:0;padding:0;border:0;box-sizing:border-box;background:transparent;overflow:visible}
  .list{box-sizing:border-box;overflow:auto;overscroll-behavior:contain;max-height:var(--available);padding:4px;
   border:1px solid var(--nic-border,#dce6e1);border-radius:10px;background:var(--nic-input-bg,#fff);
   color:var(--nic-ink,#172033);box-shadow:0 6px 20px #17203326;font-family:inherit}
  button{font:inherit;color:inherit;display:block;text-align:start;box-sizing:border-box;width:100%;border:0;
   border-radius:6px;background:transparent;min-height:44px;padding:8px 10px;white-space:nowrap;hyphens:none;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
  button[aria-selected="true"]{font-weight:650;background:var(--nic-settlement-surface,#edf4fc)}
  button:focus-visible{outline:2px solid var(--nic-accent,#075c55);outline-offset:-2px}
  button:disabled{opacity:.55;cursor:default}
  .group{font-size:.875em;font-weight:650;padding:7px 10px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .billing-choice{display:flex;align-items:center;gap:8px;min-width:0}
  .billing-choice .choice-icon{width:18px;height:18px;flex:none;color:inherit;opacity:.8}
  .billing-choice .choice-label{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .billing-choice[data-year] .choice-label{font-weight:700}
  .billing-choice[data-year]{border-top:1px solid var(--nic-border,#e1e6eb);border-radius:0}
  .billing-choice[data-year][aria-selected="true"]{border-radius:6px}
  .billing-status{flex:0 1 auto;min-width:0;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8em;font-weight:500;line-height:1.35;padding:3px 8px;border-radius:999px}
  .billing-status[data-status="offen"]{background:#fff0d6;color:#89430d}
  .billing-status[data-status="unvollständig"]{background:#e2ebf6;color:#243f60}
  .billing-status[data-status="erledigt"]{background:#dcf4df;color:#205b31}
  @media(max-width:420px){.billing-choice{gap:5px}.billing-status{padding-inline:6px}}
 `;
 function target(event){
  const node=event.composedPath().find(part=>part instanceof HTMLSelectElement);
  if(!node||node.multiple||node.size>1||node.matches(':disabled,[aria-hidden="true"],[data-native-select],[data-native-dropdown]')||
   !node.options.length||!node.getClientRects().length)return null;
  return node;
 }
 function once(event){
  if(handled.has(event))return false;
  handled.add(event);return true;
 }
 function dismiss(restore=false){
  if(!active)return;
  const {anchor,overlay,oldExpanded,oldControls}=active;
  active=null;overlay.remove();
  if(oldExpanded===null)anchor.removeAttribute('aria-expanded');else anchor.setAttribute('aria-expanded',oldExpanded);
  if(oldControls===null)anchor.removeAttribute('aria-controls');else anchor.setAttribute('aria-controls',oldControls);
  if(restore&&anchor.isConnected&&anchor.getClientRects().length)anchor.focus({preventScroll:true});
 }
 let serial=0;
 const gap=4;
 const visualBottom=()=> (window.visualViewport?.offsetTop||0)+(window.visualViewport?.height||innerHeight);
 function position(){
  if(!active)return;
  const {anchor,overlay,select}=active;
  const rect=anchor.getBoundingClientRect(),top=window.visualViewport?.offsetTop||0;
  const bottom=visualBottom();
  if(!anchor.isConnected||select.matches(':disabled')||!rect.width||rect.bottom<=top||rect.top>=bottom){dismiss();return;}
  // The field's client rect is in viewport pixels, but the popup's
  // fixed offsets still inherit page zoom (including inside dialogs).
  // Measure its coordinate space rather than assuming a scale or origin.
  Object.assign(overlay.style,{left:'0px',top:'0px',width:'100px'});
  const origin=overlay.getBoundingClientRect();
  const scale=origin.width/100||1;
  overlay.style.left=(rect.left-origin.left)/scale+'px';
  overlay.style.top=(rect.bottom+gap-origin.top)/scale+'px';
  overlay.style.width=rect.width/scale+'px';
  overlay.style.setProperty('--available',Math.max(0,Math.min(320*scale,bottom-rect.bottom-gap*2))/scale+'px');
 }
 function keepChoiceVisible(list,choice){
  if(!choice)return;
  const outer=list.getBoundingClientRect(),inner=choice.getBoundingClientRect();
  if(inner.bottom>outer.bottom)list.scrollTop+=inner.bottom-outer.bottom;
  else if(inner.top<outer.top)list.scrollTop-=outer.top-inner.top;
 }
 function show(select,anchor=select){
  if(active?.select===select){dismiss(true);return;}
  dismiss();
  if(visualBottom()-anchor.getBoundingClientRect().bottom<64){
   anchor.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  }
  const root=select.getRootNode();
  const overlay=document.createElement('nic-one-tap-options');
  overlay.dataset.nicOneTapOptions='';
  overlay.id='nic-dropdown-'+(++serial);
  overlay.setAttribute('popover','manual');
  overlay.lang=anchor.closest('[lang]')?.lang||document.documentElement.lang||'de';
  const enc=overlay.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=css;
  const list=document.createElement('div');list.className='list';list.setAttribute('role','listbox');
  const label=select.getAttribute('aria-label')||select.getAttribute('aria-labelledby')?.split(/\s+/)
   .map(id=>root.getElementById?.(id)?.textContent||'').join(' ').trim()||
   [...(select.labels||[])].map(node=>node.cloneNode(true)).map(node=>{node.querySelectorAll('select').forEach(child=>child.remove());return node.textContent.trim();}).join(' ')||'Auswahl';
  list.setAttribute('aria-label',label);
  const number=Number.parseFloat(getComputedStyle(anchor).fontSize)||16;
  overlay.style.fontSize=Math.max(16,number)+'px';
  const choices=[];
  let group=null;
  for(const option of select.options){
   if(option.hidden||option.parentElement.matches('optgroup[hidden]'))continue;
   if(option.parentElement.tagName==='OPTGROUP'&&option.parentElement!==group){
    group=option.parentElement;
    const caption=document.createElement('div');caption.className='group';caption.textContent=group.label;caption.title=group.label;list.append(caption);
   }
   const choice=document.createElement('button');choice.type='button';choice.setAttribute('role','option');
   choice.setAttribute('aria-selected',String(option.selected));choice.textContent=option.label;choice.title=option.label;
   if(select.dataset.nicDropdownStyle==='billing-year'){
    const year=/^\d{4}$/.test(option.value);
    const status=option.dataset.nicStatus;
    const glyphs={
     current:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',
     latest:'<path d="M14 2H5v20h14v-7M14 2v6h6l-6-6zM8 15l3 3 8-8"/>',
     calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 10h18"/>'
    };
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.6');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');icon.setAttribute('class','choice-icon');
    icon.innerHTML=glyphs[option.value]||glyphs.calendar;
    const label=document.createElement('span');label.className='choice-label';label.textContent=year?option.value:option.label;
    choice.classList.add('billing-choice');choice.setAttribute('aria-label',option.label);choice.replaceChildren(icon,label);
    if(year){
     choice.dataset.year='';
     if(['offen','unvollständig','erledigt'].includes(status)){
      const badge=document.createElement('span');badge.className='billing-status';badge.dataset.status=status;badge.textContent=status;choice.append(badge);
     }
    }
   }
   choice.disabled=option.disabled||Boolean(option.closest('optgroup')?.disabled);
   choice.addEventListener('click',()=>{
    if(option.closest('select')!==select||option.disabled||option.closest('optgroup')?.disabled||select.matches(':disabled')){dismiss();return;}
    const changed=select.selectedIndex!==option.index;
    select.selectedIndex=option.index;
    dismiss(true);
    if(changed){
     select.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
     select.dispatchEvent(new Event('change',{bubbles:true}));
    }
   });
   choices.push(choice);list.append(choice);
  }
  if(!choices.some(choice=>!choice.disabled))return;
  enc.append(style,list);
  const modal=select.closest('dialog[open]');
  (modal||(root instanceof ShadowRoot?root:document.body)).append(overlay);
  if(typeof overlay.showPopover==='function'){try{overlay.showPopover();}catch{overlay.removeAttribute('popover');}}
  else overlay.removeAttribute('popover');
  active={select,anchor,overlay,oldExpanded:anchor.getAttribute('aria-expanded'),oldControls:anchor.getAttribute('aria-controls')};
  anchor.setAttribute('aria-controls',overlay.id);
  anchor.setAttribute('aria-expanded','true');
  position();
  const enabled=choices.filter(choice=>!choice.disabled);
  (enabled.find(choice=>choice.getAttribute('aria-selected')==='true')||enabled[0]).focus({preventScroll:true});
  keepChoiceVisible(list,enc.activeElement);
  list.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss(true);return;}
   if(event.key==='Tab'){dismiss(true);return;}
   const i=enabled.indexOf(enc.activeElement);
   let next=event.key==='ArrowDown'?(i+1)%enabled.length:event.key==='ArrowUp'?(i-1+enabled.length)%enabled.length:
    event.key==='Home'?0:event.key==='End'?enabled.length-1:-1;
   if(next<0&&event.key.length===1){
    const char=event.key.toLocaleLowerCase('de');
    for(let n=1;n<=enabled.length;n++){const j=(i+n)%enabled.length;if((enabled[j].getAttribute('aria-label')||enabled[j].textContent).toLocaleLowerCase('de').startsWith(char)){next=j;break;}}
   }
   if(next>=0){event.preventDefault();event.stopPropagation();enabled[next].focus({preventScroll:true});keepChoiceVisible(list,enabled[next]);}
  });
 }
 function bind(root){
  if(roots.has(root))return;
  roots.add(root);
  const inlineStyle=document.createElement('style');
  inlineStyle.textContent='[data-nic-dropdown-inline]{position:absolute;inset-block-start:calc(100% + var(--nic-dropdown-gap,4px));inset-inline:0;width:100%;min-width:0;max-width:none;box-sizing:border-box;overflow-x:hidden} [data-nic-dropdown-inline] [role=option], [data-nic-dropdown-anchor], select:not([multiple]):not([size]), select[size="1"]{white-space:nowrap!important;overflow:hidden;text-overflow:ellipsis;hyphens:none;min-width:0}';
  (root===document?document.head:root).append(inlineStyle);
  // Keep the full selected label available without changing form values.
  const syncTitle=select=>{
   if(select instanceof HTMLSelectElement&&!select.multiple&&select.size<=1&&!select.matches('[data-native-select],[data-native-dropdown]')){
    const label=select.selectedOptions[0]?.label||'';
    if(!select.hasAttribute('title')||select.dataset.nicDropdownTitle==='true'){
     select.title=label;select.dataset.nicDropdownTitle='true';
    }
   }
  };
  root.addEventListener('pointerover',event=>{const select=target(event);if(select)syncTitle(select);},true);
  root.addEventListener('change',event=>syncTitle(event.target),true);
  root.addEventListener('touchstart',event=>{
   const select=target(event);
   if(select&&once(event)&&event.touches.length===1){const p=event.touches[0];touch={select,x:p.clientX,y:p.clientY};}
  },{capture:true,passive:true});
  root.addEventListener('touchend',event=>{
   const select=target(event);
   if(!select||!once(event))return;
   const p=event.changedTouches[0],start=touch;
   touch=null;if(!p||start?.select!==select||Math.hypot(p.clientX-start.x,p.clientY-start.y)>12)return;
   event.preventDefault();
   ignoreClick={select,time:Date.now()};
   show(select);
  },{capture:true,passive:false});
  root.addEventListener('pointerdown',event=>{
   const select=target(event);
   if(event.pointerType==='touch'||event.button!==0||!select||!once(event))return;
   event.preventDefault();
   select.focus({preventScroll:true});
   ignoreClick={select,time:Date.now()};
   show(select);
  },true);
  root.addEventListener('mousedown',event=>{
   if(event.button===0&&target(event))event.preventDefault();
  },true);
  root.addEventListener('click',event=>{
   const select=target(event);
   if(!select||!once(event))return;
   event.preventDefault();event.stopPropagation();
   if(event.detail!==0&&ignoreClick?.select===select&&Date.now()-ignoreClick.time<1000){ignoreClick=null;return;}
   show(select);
  },true);
  root.addEventListener('keydown',event=>{
   const select=target(event);
   if(!select||!['Enter',' ','F4','ArrowDown','ArrowUp'].includes(event.key)||!once(event))return;
   event.preventDefault();event.stopPropagation();
   show(select);
  },true);
  root.addEventListener('pointerdown',event=>{
   if(active&&!event.composedPath().includes(active.overlay)&&!event.composedPath().includes(active.anchor)&&target(event)!==active.select)dismiss();
  },true);
  root.addEventListener('close',event=>{
   if(active&&event.target instanceof HTMLDialogElement&&event.target.contains(active.overlay))dismiss();
  },true);
  root.addEventListener('scroll',event=>{
   if(active&&!event.composedPath().includes(active.overlay))position();
  },true);
 }
 // A real button keeps iOS from taking over the tap with a native
 // picker, while the select remains the source of options and change events.
 function enhance(select,anchor){
  if(!appleTouch||!select||!anchor||enhanced.has(select))return;
  const sync=()=>{
   const selected=select.selectedOptions[0],label=selected?.label||'';
   anchor.textContent=label;anchor.title=label;anchor.setAttribute('data-nic-dropdown-anchor','');
   anchor.disabled=select.disabled;
   anchor.toggleAttribute('data-placeholder',selected?.hidden===true);
   const caption=anchor.dataset.nicFieldCaption;
   if(caption)anchor.setAttribute('aria-label',select.value?caption+': '+label:caption);
  };
  enhanced.set(select,sync);
  select.hidden=true;
  sync();
  select.addEventListener('change',sync);
  new MutationObserver(sync).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','label']});
  anchor.hidden=false;
  anchor.addEventListener('click',()=>show(select,anchor));
  anchor.addEventListener('keydown',event=>{
   if(!['ArrowDown','ArrowUp'].includes(event.key))return;
   event.preventDefault();show(select,anchor);
  });
 }
 window.NICDropdowns=window.NICOneTapSelect={bind,enhance,sync:select=>enhanced.get(select)?.(),close:dismiss};
 bind(document);
 window.addEventListener('resize',position);
 window.addEventListener('scroll',event=>{if(active&&!event.composedPath().includes(active.overlay))position();},true);
 window.visualViewport?.addEventListener('resize',position);
 window.visualViewport?.addEventListener('scroll',position);
 window.addEventListener('nic-route-changed',()=>dismiss());
})();
