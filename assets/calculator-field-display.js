/* One presentation layer for the five calculators. No input, model, storage or report mutation. */
(()=>{
'use strict';
const selector=['#dealCalculatorContent .input-wrap','#budgetSection .input-wrap','#rentSection .input-wrap','#nicFinanceModule .input-wrap'].join(',');
const units=new Set(['€','€/Mtl.','%','m²','m2','€/m²','€/m2','kWh/(m²·a)','kWh/m²','kWh/m²a']);
// Actual recurring money values can contain cents. Purchase, sale, equity,
 // financing and one-off transaction/renovation amounts use whole euros.
const recurringEuro=new Set(['holding','budgetNetIncome','budgetIncomeEmployment','budgetIncomePension','budgetIncomeSupport','budgetIncomeSide','budgetIncomeRent','budgetIncomeOther','budgetChildBenefit','budgetFood','budgetMobility','budgetInsurance','budgetTelecom','budgetLeisure','budgetChildCosts','budgetExistingLoans','budgetOther','budgetSafetyReserve','rentHousegeld','rentNonAlloc','rentManagement','rentMaintenance','rentOtherCosts']);
const formatters=[0,2].map(d=>({withGroups:new Intl.NumberFormat('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}),noGroups:new Intl.NumberFormat('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false})}));
const unitGap=5;
function measureUnit(wrap,control,unit){
  if(!unit||!control.offsetWidth||!control.getClientRects().length)return;
  const b=control.getBoundingClientRect(),u=unit.getBoundingClientRect(),scale=b.width/control.offsetWidth;
  if(!(scale>0)||!u.width)return;
  const inset=(b.right-u.left)/scale+unitGap;
  wrap.style.setProperty('--nic-field-unit-inset',inset+'px');
  wrap.setAttribute('data-nic-field-unit','');
}
const ctx=document.createElement('canvas').getContext('2d');
let scheduled=false;
function read(input,unit){
  const raw=String(input.value??'').trim().replace(/\s/g,'').replace(/[€%]/g,'');
  if(!/^[+-]?(?:\d+(?:[.,]\d+)*|[.,]\d+)$/.test(raw))return NaN;
  if(input.type==='number')return Number(raw);
  if(input.closest('#budgetSection')&&typeof window.budgetVal==='function'&&input.id)return window.budgetVal(input.id);
  if(input.matches('.trade-amount,.trade-area')&&typeof window.parseLocalizedNumber==='function')return window.parseLocalizedNumber(raw,false);
  if(input.closest('#rentSection')){
    let x=raw;
    if(x.includes(',')&&x.includes('.'))x=x.lastIndexOf(',')>x.lastIndexOf('.')?x.replace(/\./g,'').replace(',','.'):x.replace(/,/g,'');
    else if(x.includes(','))x=x.replace(',','.');
    return Number(x);
  }
  if(input.id&&typeof val==='function')return val(input.id);
  if(typeof window.parseLocalizedNumber==='function')return window.parseLocalizedNumber(raw,unit==='%');
  return Number(raw.replace(',','.'));
}
function update(wrap){
 const input=wrap.querySelector(':scope > input'),unit=wrap.querySelector(':scope > .unit');
 let display=wrap.querySelector(':scope > .nic-decimal-display');
 const kind=unit?.textContent.trim();
 if(!input||input.type==='range'||input.getAttribute('aria-hidden')==='true'||wrap.classList.contains('nic-finance-percent-native'))return;
 if(unit)measureUnit(wrap,input,unit);
 if(!units.has(kind))return;
 const formatter=formatters[kind==='€'&&!recurringEuro.has(input.id)?0:1];
 const value=read(input,kind);
 const active=Number.isFinite(value)&&input.getClientRects().length&&input.offsetWidth>0&&getComputedStyle(input).visibility!=='hidden'&&getComputedStyle(input).opacity!=='0';
 if(!active){input.removeAttribute('data-nic-decimal-display');if(display)display.hidden=true;return;}
 const style=getComputedStyle(input),bounds=input.getBoundingClientRect(),outer=wrap.getBoundingClientRect(),u=unit.getBoundingClientRect();
 const scale=input.offsetWidth?bounds.width/input.offsetWidth:1;
 if(!(scale>0))return;
 const left=(bounds.left-outer.left)/scale+parseFloat(style.paddingLeft||0)+parseFloat(style.borderLeftWidth||0);
 const aligned=style.textAlign==='right'||style.textAlign==='end';
 const right=aligned?(outer.right-u.left)/scale+unitGap:Math.max((outer.right-bounds.right)/scale+parseFloat(style.paddingRight||0),(outer.right-u.left)/scale+unitGap);
 const available=outer.width/scale-left-right;
 if(!display){display=document.createElement('span');display.className='nic-decimal-display';display.setAttribute('aria-hidden','true');wrap.append(display);}
 if(available<10){input.removeAttribute('data-nic-decimal-display');display.hidden=true;return;}
 display.style.left=left+'px';display.style.right=right+'px';display.style.top=((bounds.top-outer.top)/scale)+'px';display.style.bottom=((outer.bottom-bounds.bottom)/scale)+'px';
 display.style.fontFamily=style.fontFamily;display.style.fontSize=style.fontSize;display.style.fontWeight=style.fontWeight;display.style.lineHeight=style.lineHeight;display.style.color=style.color;
 display.style.justifyContent=style.textAlign==='right'||style.textAlign==='end'?'flex-end':style.textAlign==='center'?'center':'flex-start';
 let text=formatter.withGroups.format(value);
 if(ctx){ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;if(ctx.measureText(text).width>available)text=formatter.noGroups.format(value);}
 // In narrow controls or very large values keep the native scrollable input rather than hiding digits.
 if(ctx&&ctx.measureText(text).width>available){input.removeAttribute('data-nic-decimal-display');display.hidden=true;return;}
 if(display.textContent!==text)display.textContent=text;
 input.setAttribute('data-nic-decimal-display','');display.hidden=false;
}
function refresh(){
 scheduled=false;
 document.querySelectorAll(selector).forEach(update);
 document.querySelectorAll('#dealCalculatorContent .metric-box,#rentSection .metric-box').forEach(w=>measureUnit(w,w,w.querySelector(':scope > .unit')));
}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(refresh);}}
window.NICCalculatorFieldDisplay={schedule,refresh};
for(const name of ['input','change','focusin','focusout','toggle','click'])document.addEventListener(name,schedule,true);
for(const name of ['resize','nic-route-changed','nic-settings-updated','nic-rent-reset'])window.addEventListener(name,schedule);
const main=document.querySelector('.app>main.section');
if(main)new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.input-wrap,input,.unit')||n.querySelector?.('.input-wrap')))))schedule();}).observe(main,{childList:true,subtree:true});
document.fonts?.ready.then(schedule);
schedule();
})();
