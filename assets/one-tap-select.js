(() => {
 'use strict';
 // The platform picker on iOS may stay open after selection, especially inside
 // modal dialogs. Keep the actual select (labels, validity, value and events).
 const appleTouch=/iPad|iPhone|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(!appleTouch||window.NICOneTapSelect)return;
 const handled=new WeakSet(),roots=new WeakSet();
 let active=null,touch=null,ignoreClick=null;
 const css=`
  :host{position:fixed;z-index:2147483647;display:block;margin:0;padding:0;box-sizing:border-box}
  .list{box-sizing:border-box;overflow:auto;overscroll-behavior:contain;max-height:var(--available);padding:4px;
   border:1px solid var(--nic-border,#dce6e1);border-radius:10px;background:var(--nic-input-bg,#fff);
   color:var(--nic-ink,#172033);box-shadow:0 6px 20px #17203326;font-family:inherit}
  button{font:inherit;color:inherit;display:block;text-align:start;box-sizing:border-box;width:100%;border:0;
   border-radius:6px;background:transparent;min-height:44px;padding:8px 10px;overflow-wrap:anywhere;cursor:pointer}
  button[aria-selected="true"]{font-weight:650;background:var(--nic-settlement-surface,#edf4fc)}
  button:focus-visible{outline:2px solid var(--nic-accent,#075c55);outline-offset:-2px}
  button:disabled{opacity:.55;cursor:default}
  .group{font-size:.875em;font-weight:650;padding:7px 10px 0}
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
  const {anchor,overlay,oldExpanded}=active;
  active=null;overlay.remove();
  if(oldExpanded===null)anchor.removeAttribute('aria-expanded');else anchor.setAttribute('aria-expanded',oldExpanded);
  if(restore&&anchor.isConnected&&anchor.getClientRects().length)anchor.focus({preventScroll:true});
 }
 function position(){
  if(!active)return;
  const {anchor,overlay}=active;
  const rect=anchor.getBoundingClientRect();
  const view=window.visualViewport;
  const left=view?.offsetLeft||0,top=view?.offsetTop||0;
  const width=view?.width||window.innerWidth,height=view?.height||window.innerHeight;
  const bottom=top+height,right=left+width;
  if(!rect.width||rect.bottom<top||rect.top>bottom){dismiss();return;}
  const spaceBelow=bottom-rect.bottom-8,spaceAbove=rect.top-top-8;
  const below=spaceBelow>=Math.min(144,spaceAbove)||spaceBelow>=spaceAbove;
  const maxHeight=Math.min(300,Math.max(58,below?spaceBelow:spaceAbove));
  const size=Math.max(60,Math.min(right-left-16,rect.width));
  overlay.style.width=size+'px';
  overlay.style.left=Math.max(left+8,Math.min(rect.left,right-size-8))+'px';
  overlay.style.setProperty('--available',maxHeight+'px');
  overlay.style.top=Math.max(top+4,Math.min(below?rect.bottom+4:rect.top-overlay.offsetHeight-4,bottom-overlay.offsetHeight-4))+'px';
 }
 function show(select,anchor=select){
  if(active?.select===select){dismiss(true);return;}
  dismiss();
  const root=select.getRootNode();
  const overlay=document.createElement('nic-one-tap-options');
  overlay.dataset.nicOneTapOptions='';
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
    const caption=document.createElement('div');caption.className='group';caption.textContent=group.label;list.append(caption);
   }
   const choice=document.createElement('button');choice.type='button';choice.setAttribute('role','option');
   choice.setAttribute('aria-selected',String(option.selected));choice.textContent=option.label;
   choice.disabled=option.disabled||Boolean(option.closest('optgroup')?.disabled);
   choice.addEventListener('click',event=>{
    if(!option.isConnected||option.disabled||select.matches(':disabled')){dismiss();return;}
    const changed=select.selectedIndex!==option.index;
    select.selectedIndex=option.index;
    dismiss(anchor!==select||event.detail===0);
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
  active={select,anchor,overlay,oldExpanded:anchor.getAttribute('aria-expanded')};
  anchor.setAttribute('aria-expanded','true');
  position();
  const enabled=choices.filter(choice=>!choice.disabled);
  (enabled.find(choice=>choice.getAttribute('aria-selected')==='true')||enabled[0]).focus({preventScroll:true});
  enc.activeElement?.scrollIntoView({block:'nearest',inline:'nearest'});
  list.addEventListener('keydown',event=>{
   if(event.key==='Escape'){event.preventDefault();event.stopPropagation();dismiss(true);return;}
   if(event.key==='Tab'){dismiss(true);return;}
   const i=enabled.indexOf(enc.activeElement);
   const next=event.key==='ArrowDown'?(i+1)%enabled.length:event.key==='ArrowUp'?(i-1+enabled.length)%enabled.length:
    event.key==='Home'?0:event.key==='End'?enabled.length-1:-1;
   if(next>=0){event.preventDefault();enabled[next].focus({preventScroll:true});enabled[next].scrollIntoView({block:'nearest',inline:'nearest'});}
  });
 }
 function bind(root){
  if(roots.has(root))return;
  roots.add(root);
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
  root.addEventListener('mousedown',event=>{
   if(event.button===0&&target(event))event.preventDefault();
  },true);
  root.addEventListener('click',event=>{
   const select=target(event);
   if(!select||!once(event))return;
   event.preventDefault();event.stopPropagation();
   if(ignoreClick?.select===select&&Date.now()-ignoreClick.time<600){ignoreClick=null;return;}
   show(select);
  },true);
  root.addEventListener('keydown',event=>{
   const select=target(event);
   if(!select||!['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)||!once(event))return;
   event.preventDefault();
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
  const sync=()=>{anchor.textContent=select.selectedOptions[0]?.label||'';anchor.disabled=select.disabled;};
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
 window.NICOneTapSelect={bind,enhance};
 window.NICDropdowns?.close();
 bind(document);
 window.addEventListener('resize',position);
 window.visualViewport?.addEventListener('resize',position);
 window.visualViewport?.addEventListener('scroll',position);
 window.addEventListener('nic-route-changed',()=>dismiss());
})();
