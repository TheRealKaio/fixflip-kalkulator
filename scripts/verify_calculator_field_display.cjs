'use strict';
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const options={headless:true};if(process.env.IMMO_CHROMIUM){options.executablePath=process.env.IMMO_CHROMIUM;options.args=['--no-sandbox','--disable-dev-shm-usage'];}
 const browser=await chromium.launch(options);
 try{for(const [width,height] of [[1440,900],[768,900],[844,390],[430,900],[390,900],[320,900]]){
  const mobile=width<=700||(width<=1024&&height<=600);
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,serviceWorkers:'block'}),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.pathname==='/backend-config.json')return r.fulfill({json:{enabled:false}});
   if(u.hostname==='api.statistiken.bundesbank.de')return r.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
   if(u.origin!=='http://localhost')return r.fulfill({status:200,body:'',contentType:'text/plain'});
   const n=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;const f=path.join(process.cwd(),'_site',n);return fs.existsSync(f)?r.fulfill({path:f,contentType:mime[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await page.goto('http://localhost/budget/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
  await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='budget'&&window.NICCalculatorFieldDisplay);
  const scope={budget:'#budgetSection',own:'#dealCalculatorContent',flip:'#dealCalculatorContent',rent:'#rentSection',finance:'#nicFinanceModule'};
  for(const mode of ['budget','own','rent','flip','finance']){
   await page.evaluate(m=>window.NICCalculatorNavigation.select(m),mode);
   await page.waitForFunction(m=>window.NICCalculators?.active===m,mode);
   if(mode==='rent'){
    const object=await page.evaluate(()=>{
     const card=document.querySelector('#rentSection > section.card'),outer=card.getBoundingClientRect();
     const ids=['rentPurchase','rentArea','rentPurchaseSqm','rentBuildYear','rentPlotArea','rentEnergyClass','rentEnergyDemand','rentRenovation','rentState'];
     const fields=ids.map(id=>{const el=document.getElementById(id),f=el.closest('.field'),r=f.getBoundingClientRect();return {id,inCard:card.contains(f),x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width};});
     return {fields,full:fields[0].width,order: [...card.querySelectorAll('input,select,.metric-value')].filter(e=>ids.includes(e.id)).map(e=>e.id),ids};
    });
    assert.deepEqual(object.order,object.ids,'Identical object field order');
    assert(object.fields.every(f=>f.inCard&&f.width>0&&f.right<=width+2),'Object fields visible without clipping');
    for(const f of object.fields.slice(-2))assert(Math.abs(f.width-object.full)<2,'Modernization and location have own full-width rows: '+JSON.stringify(f));
    assert(object.fields.at(-1).y>=object.fields.at(-2).bottom-1,'Location follows modernization');
    const order=await page.evaluate(()=>{
     const body=document.querySelector('#rentRunningBody'),rent=document.querySelector('#rentColdRent'),sqm=document.querySelector('#rentColdRentSqm'),house=document.querySelector('#rentHousegeld');
     const rect=e=>{const r=e.closest('.field').querySelector('.input-wrap,.metric-box').getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width};};
     return {first:body.firstElementChild.contains(rent)&&body.firstElementChild.contains(sqm),next:body.firstElementChild.nextElementSibling.contains(house),expanded:document.querySelector('#rentRunningToggle').getAttribute('aria-expanded'),rent:rect(rent),sqm:rect(sqm),house:rect(house),source:body.firstElementChild.contains(document.querySelector('#rentMarketReference'))};
    });
    assert(order.first&&order.next&&order.source&&order.expanded==='true','Primary rent fields are together at start of initially open running rental card');
    assert(order.rent.width>0&&order.sqm.width>0&&order.rent.right<=width+2&&order.sqm.right<=width+2,'Rent fields visible without clipping');
    if(mobile)assert(order.sqm.y>=order.rent.bottom&&Math.abs(order.sqm.x-order.rent.x)<2,'Mobile: rent first, sqm below');
    else assert(Math.abs(order.rent.y-order.sqm.y)<2&&order.sqm.x>=order.rent.right,'Tablet/desktop: rent left, sqm right');
    assert(order.house.y>=Math.max(order.rent.bottom,order.sqm.bottom),'Housegeld follows both rent fields');
    const costControls=await page.evaluate(()=>{
     const r=id=>{const el=document.getElementById(id),b=el.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,width:b.width};};
     return {house:r('rentHousegeld'),non:r('rentNonAlloc'),plus:r('rentCostToggle'),extraHidden:document.getElementById('rentCostDetails').hidden};
    });
    assert(costControls.extraHidden,'Optional additional costs initially hidden');
    assert(costControls.non.right<=costControls.plus.x+1&&costControls.plus.right<=width+2,'Cost input and plus do not overlap');
    if(mobile)assert(costControls.non.y>=costControls.house.bottom,'Phone cost fields stacked');
    else assert(Math.abs(costControls.non.y-costControls.house.y)<2&&costControls.non.x>=costControls.house.right,'Tablet/desktop cost fields side by side');
    await page.locator('#rentCostToggle').click();
    assert(await page.locator('#rentAdditionalCosts').isVisible(),'Additional costs visible when expanded');

   }
   await page.evaluate(()=>{for(const d of document.querySelectorAll('main details'))if(d.getClientRects().length)d.open=true;
     for(const id of ['budgetIncomeToggle','budgetExpensesToggle','budgetAssumptionsToggle','openReno','rentOpenReno','rentRunningToggle','rentFinanceToggle']){
      const el=document.getElementById(id);if(el?.getClientRects().length&&el.getAttribute('aria-expanded')==='false')el.click();}
   });
   const sample=mode==='budget'?{budgetNetIncome:'3456.789',budgetEquity:'20000.4'}:mode==='rent'?{rentPurchase:'2700000.4',rentArea:'70',rentColdRent:'900.135',rentNotary:'2.45'}:mode==='finance'?{'nicFinance-loan':'320000.4'}:{purchase:'250000.4',area:'70',notary:'2.45'};
   await page.evaluate(values=>{for(const [id,value] of Object.entries(values)){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}document.activeElement?.blur();},sample);
   await page.waitForFunction(()=>!!document.querySelector('[data-nic-decimal-display]'));
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const result=await page.evaluate(sel=>{
    const root=document.querySelector(sel), visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).opacity!=='0';
    const token=getComputedStyle(document.documentElement).getPropertyValue('--nic-control-radius').trim();
    const rows=[...root.querySelectorAll('.input-wrap,.metric-box')].filter(w=>visible(w)&&!w.classList.contains('nic-finance-percent-native')).map(w=>{
     const input=w.querySelector(':scope>input'),metric=w.querySelector(':scope>.metric-value'),unit=w.querySelector(':scope>.unit'),d=w.querySelector(':scope>.nic-decimal-display');const e=input||w;if(!unit||!visible(e))return null;
     const b=e.getBoundingClientRect(),u=unit.getBoundingClientRect(),s=getComputedStyle(e),scale=e.offsetWidth?b.width/e.offsetWidth:1;
     const label=w.closest('.field')?.querySelector(':scope>label')?.textContent?.trim()||'';
     return {id:input?.id||metric?.id||'(trade)',label,unit:unit.textContent.trim(),h:b.height/scale,r:s.borderTopLeftRadius,right:(b.right-u.right)/scale,raw:input?.value,text:metric?.textContent,formatted:d&&!d.hidden?d.textContent:null,metric:!!metric,unitLeft:u.left,displayRight:d&&!d.hidden?d.getBoundingClientRect().right:null,numberRight:(()=>{const t=metric||d;if(!t||t.hidden||!t.firstChild)return null;const range=document.createRange();range.selectNodeContents(t);return range.getBoundingClientRect().right;})(),controlRight:b.right,align:s.textAlign,scale,unitWidth:u.width,padRight:parseFloat(s.paddingRight)};
    }).filter(Boolean);
    const numeric=[...root.querySelectorAll('input:is([inputmode="decimal"],[inputmode="numeric"],[type="number"]):not([type="range"],[type="hidden"])')].filter(visible).map(e=>({id:e.id,align:getComputedStyle(e).textAlign}));
    return {token,rows,numeric};
   },scope[mode]);
   assert(result.rows.length>=1,mode+' no controls');
   if(mobile)assert(result.numeric.every(f=>f.align==='right'),mode+' mobile numeric alignment: '+JSON.stringify(result.numeric.filter(f=>f.align!=='right')));
   if(!mobile){
    const sampleId=mode==='rent'?'rentPurchase':mode==='own'||mode==='flip'?'purchase':mode==='budget'?'budgetNetIncome':'nicFinance-loan';
    const normal=result.numeric.find(f=>f.id===sampleId);
    assert(normal&&normal.align!=='right',mode+' tablet/desktop normal field preserves left alignment: '+JSON.stringify(normal));
   }
   if(['own','rent','flip'].includes(mode)){
    const ids=mode==='rent'?['rentArea','rentPurchaseSqm','rentBuildYear','rentPlotArea']:['area','purchaseSqm','buildYear','plotArea'];
    const property=await page.evaluate(ids=>ids.map(id=>{
     const el=document.getElementById(id),field=el.closest('.field'),control=el.closest('.input-wrap,.metric-box');
     return {id,aligned:field.classList.contains('nic-property-aligned-field'),row:field.getBoundingClientRect().top,top:control.getBoundingClientRect().top};
    }),ids);
    assert(property.every(f=>f.aligned),mode+' property fields inherit alignment: '+JSON.stringify(property));
    for(let i=0;i<property.length;i++)for(let j=i+1;j<property.length;j++){
     if(Math.abs(property[i].row-property[j].row)<1)assert(Math.abs(property[i].top-property[j].top)<1,mode+' same-row alignment: '+JSON.stringify(property));
    }
   }
   for(const a of result.rows){
    assert(Math.abs(a.h-50)<1,mode+' '+width+' height '+JSON.stringify(a));
    assert.equal(a.r,result.token,mode+' '+width+' radius '+a.id);
    assert(a.right>=9&&a.right<=17,mode+' '+width+' unit right '+JSON.stringify(a));
    assert(!/m²|\(€\)|\(%\)/.test(a.label),mode+' duplicate unit in label '+a.label);
    if(a.metric){assert(!/[€%]|m²/.test(a.text),a.id+' unit duplicated in value');if(a.text!=='–')assert(a.unit==='€'?/^[-\d.]+$/.test(a.text):/,\d{2}$/.test(a.text),a.id+' sensible metric precision '+a.text);}
    if(a.formatted!==null){assert(a.unit==='€'?/^[-\d.]+(?:,\d{2})?$/.test(a.formatted):/,\d{2}$/.test(a.formatted),a.id+' sensible decimals '+a.formatted);assert(a.displayRight<=a.unitLeft+1,a.id+' formatted value overlaps unit');}
    const rightAligned=(a.metric&&(mobile||['purchaseSqm','rentPurchaseSqm','rentColdRentSqm'].includes(a.id)))||(!a.metric&&a.align==='right');
    if(rightAligned&&a.numberRight!==null&&(a.metric||a.formatted!==null)){const gap=(a.unitLeft-a.numberRight)/a.scale;assert(gap>=2&&gap<=8,mode+' compact gap '+gap+' '+JSON.stringify(a));}
   }
   for(const [id,raw] of Object.entries(sample)){
    const row=result.rows.find(x=>x.id===id);assert(row,id+' audited');assert.equal(row.raw,raw,id+' raw value modified');assert(row.formatted,id+' no display formatting');
    if(['purchase','rentPurchase','budgetEquity','nicFinance-loan'].includes(id))assert(/^[-\d.]+$/.test(row.formatted),id+' whole euros '+row.formatted);
    else assert(/,\d{2}$/.test(row.formatted),id+' two decimals '+row.formatted);
   }
   if(['own','flip','rent'].includes(mode)){
    const sqm=result.rows.find(a=>a.id===(mode==='rent'?'rentPurchaseSqm':'purchaseSqm'));
    assert.equal(sqm.text,mode==='rent'?'38.571,43':'3.571,43');
    assert.equal(sqm.unit,'€/m²');
    assert((sqm.unitLeft-sqm.numberRight)/sqm.scale>=2&&(sqm.unitLeft-sqm.numberRight)/sqm.scale<=8,'Square metre price gap '+JSON.stringify(sqm));
   }
   if(mode==='rent'){
    const rentRow=result.rows.find(a=>a.id==='rentColdRent'),sqmRow=result.rows.find(a=>a.id==='rentColdRentSqm');
    assert.equal(rentRow.unit,'€/Mtl.');
    assert(!/pro Monat|€/i.test(rentRow.label),'Monthly unit only in field');
    assert.equal(rentRow.formatted,'900,14');
    assert.equal(rentRow.align,'right');
    for(const row of [rentRow,sqmRow])assert((row.unitLeft-row.numberRight)/row.scale>=2&&(row.unitLeft-row.numberRight)/row.scale<=8,'Rent close to suffix '+JSON.stringify(row));
    assert.equal(result.rows.find(a=>a.id==='rentColdRentSqm').text,'12,86');
    assert.equal(result.rows.find(a=>a.id==='rentColdRentSqm').unit,'€/m²');
    assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),900.135);
    const input=page.locator('#rentColdRent');
    await input.focus();assert.equal(await input.inputValue(),'900.135');
    assert.equal(await input.evaluate(e=>getComputedStyle(e.parentElement.querySelector('.nic-decimal-display')).display),'none');
    await input.blur();
    if(width===390){
     const radii=await page.evaluate(()=>{const original=JSON.parse(JSON.stringify(NICSettings.current));const changed=JSON.parse(JSON.stringify(original));changed.layout.cornerRadius=30;NICSettings.apply(changed,'rent');const read=e=>getComputedStyle(e).borderTopLeftRadius;const r=[read(document.querySelector('#rentColdRent')),read(document.querySelector('#rentColdRentSqm').parentElement),getComputedStyle(document.documentElement).getPropertyValue('--nic-control-radius').trim()];NICSettings.apply(original,'rent');return r;});
     assert.equal(radii[0],radii[2]);assert.equal(radii[1],radii[2]);
    }
   }
   console.log('PASS',width,mode,result.rows.length,'unit-bearing fields incl. '+result.rows.filter(a=>a.metric).length+' derived');
  }
  assert.deepEqual(errors,[]);await page.close();
 }}finally{await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
