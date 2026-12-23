(() => {
 'use strict';
 // One anchored picker on every platform. Keep the actual select for
 // labels, validity, form values and calculation events.
 const appleTouch=/iPad|iPhone|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(window.NICDropdowns)return;
 const handled=new WeakSet(),roots=new WeakSet(),enhanced=new WeakMap(),anchors=new WeakMap(),automatic=new WeakMap();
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
  :is(.billing-choice,.icon-choice){display:flex;align-items:center;gap:8px;min-width:0}
  :is(.billing-choice,.icon-choice) .choice-icon{width:18px;height:18px;flex:none;color:inherit;opacity:.8}
  :is(.billing-choice,.icon-choice) .choice-label{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .billing-choice[data-year] .choice-label{font-weight:700}
  .billing-choice[data-year]{border-top:1px solid var(--nic-border,#e1e6eb);border-radius:0}
  .billing-choice[data-year][aria-selected="true"]{border-radius:6px}
  .billing-status{flex:0 1 auto;min-width:0;max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8em;font-weight:500;line-height:1.35;padding:3px 8px;border-radius:999px}
  .billing-status[data-status="offen"]{background:#fff0d6;color:#89430d}
  .billing-status[data-status="unvollständig"]{background:#e2ebf6;color:#243f60}
  .billing-status[data-status="erledigt"]{background:#dcf4df;color:#205b31}
  @media(max-width:420px){.billing-choice{gap:5px}.billing-status{padding-inline:6px}}
 `;
 const isStandard=select=>select instanceof HTMLSelectElement&&!select.multiple&&select.size<=1&&
  !select.matches('[data-native-select],[data-native-dropdown],[aria-hidden="true"]:not([data-nic-dropdown-covered])');
 function fieldLabel(select){
  const root=select.getRootNode();
  return select.getAttribute('aria-label')||select.getAttribute('aria-labelledby')?.split(/\s+/)
   .map(id=>root.getElementById?.(id)?.textContent||'').join(' ').trim()||
   [...(select.labels||[])].map(node=>node.cloneNode(true)).map(node=>{node.querySelectorAll('select,[data-nic-dropdown-proxy]').forEach(child=>child.remove());return node.textContent.trim();}).join(' ')||'Auswahl';
 }
 function target(event){
  const node=event.composedPath().find(part=>part instanceof HTMLSelectElement);
  if(!isStandard(node)||node.matches(':disabled')||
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
  const label=fieldLabel(select);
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
   if(select.dataset.nicDropdownStyle==='icon-list'){
    const ns='http://www.w3.org/2000/svg',glyph=document.createElementNS(ns,'svg');
    glyph.setAttribute('viewBox','0 0 24 24');glyph.setAttribute('fill','none');glyph.setAttribute('stroke','currentColor');glyph.setAttribute('stroke-width','1.8');glyph.setAttribute('stroke-linecap','round');glyph.setAttribute('stroke-linejoin','round');glyph.setAttribute('aria-hidden','true');glyph.setAttribute('class','choice-icon');
    try{const paths=JSON.parse(option.dataset.nicIconPaths||'[]');if(Array.isArray(paths))for(const data of paths.slice(0,12)){if(typeof data!=='string'||data.length>2000||!/^[MmLlHhVvCcSsQqTtAaZz0-9,.\s+\-]*$/.test(data))continue;const path=document.createElementNS(ns,'path');path.setAttribute('d',data);glyph.append(path);}}catch{}
    const label=document.createElement('span');label.className='choice-label';label.textContent=option.label;
    choice.classList.add('icon-choice');choice.setAttribute('aria-label',option.label);choice.replaceChildren(glyph,label);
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
    enhanced.get(select)?.();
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
  inlineStyle.textContent+=`
   select[data-nic-dropdown-covered]{pointer-events:none!important}
   button[data-nic-dropdown-proxy]{position:absolute!important;box-sizing:border-box!important;margin:0!important;padding:0!important;border:0!important;border-radius:inherit!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;background:transparent!important;color:transparent!important;box-shadow:none!important;filter:none!important;transform:none!important;transition:none!important;z-index:1!important;display:block!important;cursor:pointer;touch-action:manipulation}
   button[data-nic-dropdown-proxy][hidden]{display:none!important}
   button[data-nic-dropdown-proxy]:focus-visible{outline:2px solid var(--nic-accent,#075c55)!important;outline-offset:1px}
  `;
  (root===document?document.head:root).append(inlineStyle);
  if(appleTouch)bindAppleFields(root);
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

 // iOS may open the system select picker before touchend is delivered. A
 // transparent real button is placed directly over each normal select. The
 // select stays rendered (so all existing responsive CSS, form validation,
 // native selected value and external change handlers remain intact).
 function bindAppleFields(root){
  const fields=new Map();
  let queued=false;
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(refresh);}};
  const resize=new ResizeObserver(schedule);
  function remove(select,entry){
   resize.unobserve(select);entry.anchor.remove();select.removeAttribute('data-nic-dropdown-covered');select.removeAttribute('aria-hidden');
   if(entry.tabIndex===null)select.removeAttribute('tabindex');else select.setAttribute('tabindex',entry.tabIndex);
   enhanced.delete(select);anchors.delete(select);automatic.delete(select);fields.delete(select);
  }
  function refresh(){
   queued=false;
   for(const [select,entry] of fields){
    if(select.getRootNode()!==root||!isStandard(select)||select.hidden){
     remove(select,entry);
    }
   }
   for(const select of root.querySelectorAll('select')){
    if(!isStandard(select)||select.hidden||enhanced.has(select))continue;
    const anchor=document.createElement('button');
    anchor.type='button';anchor.dataset.nicDropdownProxy='';anchor.hidden=true;
    anchor.setAttribute('aria-haspopup','listbox');anchor.setAttribute('aria-expanded','false');
    select.after(anchor);
    const entry={anchor,tabIndex:select.getAttribute('tabindex')};
    fields.set(select,entry);anchors.set(select,anchor);automatic.set(select,()=>remove(select,entry));resize.observe(select);
    const sync=()=>{
     const label=select.selectedOptions[0]?.label||'';
     anchor.setAttribute('aria-label',fieldLabel(select)+(label?': '+label:''));
     anchor.title=label;anchor.disabled=select.matches(':disabled');
     if(!select.hasAttribute('title')||select.dataset.nicDropdownTitle==='true'){select.title=label;select.dataset.nicDropdownTitle='true';}
    };
    enhanced.set(select,sync);
    anchor.addEventListener('pointerdown',()=>{
     // Preserve handlers that capture the current rich-text insertion point.
     select.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch'}));
    });
    anchor.addEventListener('focus',sync);
    anchor.addEventListener('click',()=>{sync();if(!anchor.disabled)show(select,anchor);});
    anchor.addEventListener('keydown',event=>{
     if(!['ArrowDown','ArrowUp'].includes(event.key))return;
     event.preventDefault();show(select,anchor);
    });
   }
   for(const [select,{anchor,tabIndex}] of fields){
    const rect=select.getBoundingClientRect();
    const visible=!!rect.width&&!!rect.height&&getComputedStyle(select).visibility==='visible';
    if(anchor.hidden===visible)anchor.hidden=!visible;
    select.toggleAttribute('data-nic-dropdown-covered',visible);
    // Keep programmatic focus and form validity on the real select while
    // taking the native control out of the sequential focus order.
    if(visible){if(select.tabIndex!==-1)select.tabIndex=-1;if(select.getAttribute('aria-hidden')!=='true')select.setAttribute('aria-hidden','true');}
    else {if(select.hasAttribute('aria-hidden'))select.removeAttribute('aria-hidden');if(tabIndex===null)select.removeAttribute('tabindex');else select.setAttribute('tabindex',tabIndex);}
    if(!visible)continue;
    enhanced.get(select)?.();
    anchor.style.setProperty('left','0px','important');
    anchor.style.setProperty('top','0px','important');
    anchor.style.setProperty('width','100px','important');
    anchor.style.setProperty('height','100px','important');
    const origin=anchor.getBoundingClientRect(),scale=origin.width/100||1;
    anchor.style.setProperty('left',(rect.left-origin.left)/scale+'px','important');
    anchor.style.setProperty('top',(rect.top-origin.top)/scale+'px','important');
    anchor.style.setProperty('width',rect.width/scale+'px','important');
    anchor.style.setProperty('height',rect.height/scale+'px','important');
    // Keep an absolute proxy clipped to the same scrolling containers as
    // its source, even if the nearest positioned ancestor is outside them.
    let top=rect.top,right=rect.right,bottom=rect.bottom,left=rect.left;
    for(let node=select.parentElement;node;node=node.parentElement){
     const style=getComputedStyle(node),box=node.getBoundingClientRect();
     if(/auto|scroll|hidden|clip/.test(style.overflowX)){left=Math.max(left,box.left);right=Math.min(right,box.right);}
     if(/auto|scroll|hidden|clip/.test(style.overflowY)){top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom);}
    }
    anchor.style.clipPath='inset('+[top-rect.top,rect.right-right,rect.bottom-bottom,left-rect.left].map(value=>Math.max(0,value/scale)+'px').join(' ')+')';
   }
  }
  new MutationObserver(records=>{
   if(records.some(record=>!record.target.closest?.('[data-nic-dropdown-proxy]')&&
    (record.type==='attributes'||[...record.addedNodes,...record.removedNodes].some(node=>!node.matches?.('[data-nic-dropdown-proxy]')))))schedule();
  }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','disabled','style','multiple','size','aria-hidden','data-native-select','data-native-dropdown']});
  root.addEventListener('click',event=>{
   const label=event.composedPath().find(node=>node instanceof HTMLLabelElement);
   const entry=fields.get(label?.control);
   if(entry&&!entry.anchor.hidden&&!entry.anchor.disabled&&
    !event.composedPath().some(node=>node instanceof HTMLButtonElement||node instanceof HTMLSelectElement||node instanceof HTMLInputElement||node instanceof HTMLAnchorElement)){
    event.preventDefault();entry.anchor.focus({preventScroll:true});show(label.control,entry.anchor);
   }
  },true);
  root.addEventListener('change',schedule,true);
  root.addEventListener('scroll',schedule,true);
  root.addEventListener('click',schedule,true);
  window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);
  window.visualViewport?.addEventListener('resize',schedule);window.visualViewport?.addEventListener('scroll',schedule);
  schedule();
 }
 // A real button keeps iOS from taking over the tap with a native
 // picker, while the select remains the source of options and change events.
 function enhance(select,anchor){
  if(!appleTouch||!select||!anchor)return;
  automatic.get(select)?.();
  if(enhanced.has(select))return;
  const sync=()=>{
   const selected=select.selectedOptions[0],label=selected?.label||'';
   anchor.textContent=label;anchor.title=label;anchor.setAttribute('data-nic-dropdown-anchor','');
   anchor.disabled=select.disabled;
   anchor.toggleAttribute('data-placeholder',selected?.hidden===true);
   const caption=anchor.dataset.nicFieldCaption;
   if(caption)anchor.setAttribute('aria-label',select.value?caption+': '+label:caption);
  };
  enhanced.set(select,sync);anchors.set(select,anchor);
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
 window.NICDropdowns=window.NICOneTapSelect={bind,enhance,sync:select=>enhanced.get(select)?.(),focus:select=>{const anchor=anchors.get(select);(anchor&&!anchor.hidden?anchor:select)?.focus();},close:dismiss};
 bind(document);
 window.addEventListener('resize',position);
 window.addEventListener('scroll',event=>{if(active&&!event.composedPath().includes(active.overlay))position();},true);
 window.visualViewport?.addEventListener('resize',position);
 window.visualViewport?.addEventListener('scroll',position);
 window.addEventListener('nic-route-changed',()=>dismiss());
})();
