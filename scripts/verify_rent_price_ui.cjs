'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin='http://localhost';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
(async()=>{
 const options={headless:true};if(process.env.IMMO_CHROMIUM){options.executablePath=process.env.IMMO_CHROMIUM;options.args=['--no-sandbox','--disable-dev-shm-usage'];}
 for(const width of [1440,768,390,320]){
  const browser=await chromium.launch(options);
  try{
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=700,serviceWorkers:'block'}),errors=[],requests=[];
   page.on('pageerror',err=>errors.push(err.message));
   page.on('dialog',d=>d.accept());
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.endsWith('/jspdf.umd.min.js'))return route.fulfill({path:'/tmp/nic-pdf-check/node_modules/jspdf/dist/jspdf.umd.min.js',contentType:'application/javascript'});
    if(u.pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
    if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
    if(u.origin!==origin)return route.fulfill({status:200,body:'',contentType:'text/plain'});
    if(u.pathname.startsWith('/rent-data/'))requests.push({path:u.pathname,search:u.search,post:route.request().postData()});
    let name=u.pathname;if(name.endsWith('/'))name+='index.html';const file=path.join(process.cwd(),'_site',name);
    return fs.existsSync(file)?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
   });
   await page.goto(origin+'/budget/',{waitUntil:'domcontentloaded'});const deny=page.getByRole('button',{name:'Ablehnen',exact:true});await deny.waitFor({state:'visible',timeout:15000});await deny.click();
   await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='budget');
   assert.equal(requests.length,0,'No data request from another calculator');
   assert.equal(await page.locator('input[autocomplete="postal-code"]:visible').count(),0,'Budget has no postcode control');
   async function navigate(key){
    await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
    await page.waitForFunction(k=>window.NICCalculators?.active===k,key);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   }
   const sharedPlz=page.locator('#dealPostalCode'),sharedState=page.locator('#state');
   async function checkGroup(id,state,plz){
    assert(await plz.isVisible());assert(await state.isVisible());
    const group=page.locator('#'+id);const [g,s,p]=await Promise.all([group.boundingBox(),state.boundingBox(),plz.boundingBox()]);
    assert(g.x>=0&&g.x+g.width<=width+1);assert(s.x+s.width<=p.x+3);assert(p.x+p.width<=g.x+g.width+1);
    assert.equal(await group.evaluate(el=>getComputedStyle(el).overflow),'hidden');
    const capacity=await plz.evaluate(el=>{const style=getComputedStyle(el),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font=style.font;const textWidth=ctx.measureText('88888').width;const usable=el.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);return {textWidth,usable};});
    assert.equal(await plz.evaluate(el=>getComputedStyle(el).textAlign),'right');
    assert(capacity.usable>=capacity.textWidth+7,'Five PLZ digits have visible extra breathing room: '+JSON.stringify(capacity));

    assert((await page.evaluate(()=>document.documentElement.scrollWidth))<=width+2,'No horizontal overflow');
   }
   await navigate('own');await sharedState.selectOption('Sachsen');await checkGroup('dealLocationGroup',sharedState,sharedPlz);
   assert.equal(await sharedPlz.getAttribute('placeholder'),'01067');assert.equal(await sharedPlz.inputValue(),'');
   await sharedPlz.fill('01067');assert.equal(await sharedPlz.inputValue(),'01067');
   await navigate('flip');await sharedState.selectOption('Hamburg');assert.equal(await sharedPlz.inputValue(),'');
   await checkGroup('dealLocationGroup',sharedState,sharedPlz);await sharedPlz.fill('20095');
   await navigate('own');assert.equal(await sharedState.inputValue(),'Sachsen');assert.equal(await sharedPlz.inputValue(),'01067');
   await navigate('flip');assert.equal(await sharedState.inputValue(),'Hamburg');assert.equal(await sharedPlz.inputValue(),'20095');
   await page.locator('#dealPlzRemove').click();assert.equal(await sharedPlz.inputValue(),'');assert(await sharedPlz.isVisible());
   assert.equal(requests.length,0,'Eigenheim/Fix & Flip never load rental references');
   await navigate('rent');
   const state=page.locator('#rentState'),plz=page.locator('#rentPostalCode'),rent=page.locator('#rentColdRent'),area=page.locator('#rentArea'),ref=page.locator('#rentMarketReference');
   const energyClass=page.locator('#rentEnergyClass'),energyDemand=page.locator('#rentEnergyDemand');
   const originalModel=await page.evaluate(()=>window.rentalCalculation());
   const ownEnergy=await page.evaluate(()=>({c:document.getElementById('energyClass').value,d:document.getElementById('energyDemand').value}));
   await energyClass.selectOption('C');assert.equal(await energyDemand.inputValue(),'88');
   await energyDemand.fill('97.5');await energyDemand.blur();
   assert.deepEqual(await page.evaluate(()=>window.rentalCalculation()),originalModel,'Energy metadata does not change calculation');
   assert.deepEqual(await page.evaluate(()=>({c:document.getElementById('energyClass').value,d:document.getElementById('energyDemand').value})),ownEnergy,'Own-use metadata stays independent');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ff_rent_rentEnergyDemand')),'97.5');
   const extra=page.locator('#rentAdditionalCosts'),plus=page.locator('#rentCostToggle');
   assert(!(await extra.isVisible()),'Only 4 fields initially, optional extras collapsed');
   for(const id of ['rentVacancy','rentManagement','rentMaintenance','rentOtherCosts'])assert.equal(await page.locator('#'+id).count(),0,'Retired control '+id);
   assert.equal(await page.locator('#rentRunningBody input:visible').count(),3,'Three editable fields plus calculated rent per sqm');
   await plus.click();assert(await extra.isVisible());assert.equal(await plus.getAttribute('aria-expanded'),'true');
   await extra.fill('50');assert.match(await page.locator('#rentCostTotal').innerText(),/50,00/);
   await plus.click();assert(!(await extra.isVisible()));assert.equal(await page.evaluate(()=>window.rentalCalculation().additionalCosts),50);
   await plus.click();await extra.fill('');await plus.click();
   const region=page.locator('#rentMarketRentKpi'),regionRate=page.locator('#rentMarketRentSqm'),regionAmount=page.locator('#rentMarketRentResult');
   const expectedOrder=['Deine Miete','Miete in der Region','Erforderliche Break-even-Miete','Kaufpreisfaktor','Cashflow','Bruttomietrendite','Nettomietrendite','Rendite auf dein Eigenkapital','Tilgung / Vermögensaufbau'];
   const cards=page.locator('#rentSection .rent-ordered .kpi');
   assert.equal(await cards.count(),9,'Exactly nine result tiles; no duplicate Break-even');
   assert.deepEqual((await cards.locator('.name').allTextContents()).map(x=>x.replace(/i$/,'').replace(/\u00ad/g,'').trim()),expectedOrder);
   const layout=await cards.evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width};}));
   assert(layout.every(r=>r.x>=0&&r.right<=width+1),'All tiles within viewport');
   for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){let a=layout[i],b=layout[j];assert(!(a.x<b.right-1&&a.right>b.x+1&&a.y<b.bottom-1&&a.bottom>b.y+1),'No tile overlap');}
   if(width>=701){assert(Math.abs(layout[0].y-layout[1].y)<2&&Math.abs(layout[1].y-layout[2].y)<2);assert(Math.abs(layout[3].y-layout[4].y)<2);assert(Math.abs(layout[5].y-layout[6].y)<2&&Math.abs(layout[6].y-layout[7].y)<2);assert(layout[3].y>=layout[2].bottom-1&&layout[5].y>=layout[4].bottom-1&&layout[8].y>=layout[7].bottom-1);}
   assert.equal(await page.locator('#rentBreakEvenRentResult').count(),1);
   await state.selectOption('Schleswig-Holstein');await area.fill('70');
   await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('10,86'),null,{timeout:15000});
   assert.match(await region.innerText(),/9,14–12,43/);assert.match(await region.innerText(),/Kreismittel/);assert.match(await region.innerText(),/2025/);
   assert(await plz.isVisible());assert.equal(await plz.inputValue(),'');assert.equal(await plz.getAttribute('placeholder'),'24103');
   assert(!requests.some(r=>r.path.includes('.postal.')),'No postal data fetched until full PLZ');
   await page.waitForFunction(()=>window.rentalCalculation().coldRent===760);
   assert.equal(await rent.inputValue(),'760');assert(await rent.isEditable());assert(await rent.getAttribute('data-nic-estimate')!==null);
   assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),760,'Marked regional proposal enters calculation');
   assert.match(await page.locator('#rentPriceSuggestionNote').innerText(),/Regionaler Mietrichtwert/);
   await plz.fill('22846');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('12,12')&&document.getElementById('rentMarketRentSqm').textContent.includes('Segeberg'));
   await page.waitForFunction(()=>window.rentalCalculation().coldRent===848);assert.equal(await rent.inputValue(),'848');assert.match(await regionRate.innerText(),/Kreis Segeberg/);assert.match(await regionAmount.innerText(),/848/);
   assert.match(await ref.innerText(),/Quelle: Deutschlandatlas \/ BBSR/);
   // Collapsing the new rental income group must never clear its input or
   // change the independent location-to-rent calculation.
   await page.locator('#rentRunningToggle').click();
   assert(!(await rent.isVisible()));assert.equal(await page.evaluate(()=>window.rentalCalculation().coldRent),848);
   await page.locator('#rentRunningToggle').click();
   assert(await rent.isVisible());assert.equal(await rent.inputValue(),'848');assert(await ref.isVisible());

   // Actual licensed city submarket snapshots and weighted geo joins.
   const lookupBefore=await page.evaluate(()=>({rent:document.getElementById('rentColdRent').value,state:document.getElementById('rentState').value,postal:document.getElementById('rentPostalCode').value}));
   const regionalRef=await page.evaluate(async()=>window.NICRegionalRentLookup.getQuote('20095',78,1990));
   assert.equal(regionalRef.status,'ok');assert.equal(regionalRef.quote.metric,'asking');
   assert.equal(regionalRef.quote.value.toFixed(2),'20.58');assert.match(regionalRef.description.regionLabel,/20095/);
   assert.deepEqual(await page.evaluate(()=>({rent:document.getElementById('rentColdRent').value,state:document.getElementById('rentState').value,postal:document.getElementById('rentPostalCode').value})),lookupBefore,'Read-only statistics lookup cannot mutate calculator form');
   assert.equal((await page.evaluate(async()=>window.NICRegionalRentLookup.getQuote('',78,1990))).status,'missing_postal');
   assert.equal((await page.evaluate(async()=>window.NICRegionalRentLookup.getQuote('00000',78,1990))).status,'no_data');
   await state.selectOption('Hamburg');await plz.fill('22765');
   await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('18,94'));
   assert.equal(await rent.inputValue(),'1326');assert.match(await region.innerText(),/Teilmarkt/);assert.match(await ref.innerText(),/Hamburger Teilmärkte/);
   await rent.blur();await page.waitForFunction(()=>document.querySelector('#rentColdRent').parentElement.querySelector('.nic-decimal-display')?.textContent==='1.326,00');
   assert.equal(await rent.locator('..').locator('.unit').textContent(),'€/Mtl.');
   // Reproduce the user's Hamburg example at 42 m² and verify the suggestion.
   await area.fill('42');await plz.fill('22395');await page.waitForFunction(()=>window.rentalCalculation().coldRent===656);
   await page.waitForFunction(()=>document.querySelector('#rentColdRent').parentElement.querySelector('.nic-decimal-display')?.textContent==='656,00');
   assert.equal(await page.locator('#rentColdRentSqm').textContent(),'15,62');
   await area.fill('70');
   await plz.fill('22457');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('15,04'));
   assert.equal(await rent.inputValue(),'1053');assert.match(await page.evaluate(()=>window.NICRentPriceReference()),/Keine direkt erhobene PLZ-Miete/);
   await state.selectOption('Berlin');await plz.fill('10115');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('22,83'));
   assert.match(await ref.innerText(),/IBB Berlin/);assert.match(await region.innerText(),/Teilmarkt/);
   await plz.fill('12679');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('9,34'));
   await state.selectOption('Schleswig-Holstein');await plz.fill('22846');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('12,12'));
   assert.equal(await rent.inputValue(),'848');
   const disclosure=region.locator('details.rent-price-provenance');assert.equal(await disclosure.getAttribute('open'),null);
   await disclosure.locator('summary').click();assert.match(await disclosure.innerText(),/OpenStreetMap/);assert(await disclosure.getAttribute('open')!==null);await disclosure.locator('summary').click();assert.equal(await rent.inputValue(),'848');
   assert.equal(await page.locator('#rentPriceUse').count(),0,'No extra takeover button');
   assert.match(await page.evaluate(()=>window.NICRentPriceReference()),/Automatisch angesetzter regionaler Mietrichtwert/);
   await area.fill('75');await page.waitForFunction(()=>window.rentalCalculation().coldRent===909);assert.equal(await rent.inputValue(),'909');
   await rent.fill('850');await area.fill('70');await page.waitForTimeout(300);assert.equal(await rent.inputValue(),'850');assert.equal(await rent.getAttribute('data-nic-estimate'),null);assert.doesNotMatch(await page.evaluate(()=>window.NICRentPriceReference()),/^Automatisch angesetzter/);
   assert(!(await ref.isVisible()),'Source below the input is hidden for manual rent');
   assert.match(await regionAmount.innerText(),/848/);assert.match(await region.innerText(),/Quelle: Deutschlandatlas/);assert.match(await page.locator('#rentOwnRentResult').innerText(),/850/);
   // Use actual calculated ratings, including the longer factor badge. The
   // narrow result cards must always place each badge below its number and
   // above its description, not merely wrap when an amount happens to be long.
   await page.locator('#rentPurchase').fill('285600');
   assert.equal(await page.locator('#rentFactorRating').innerText(),'Mäßig');
   assert.equal(await page.locator('#rentCashflowKpi .name').innerText(),'Cashflow');
   assert.equal(await page.locator('#rentCashflowKpi .note').innerText(),'bei Vermietung');
   const checkBadges=async mobile=>{
    const result=await page.locator('#rentFactorKpi,#rentCashflowKpi').evaluateAll(cards=>cards.map(card=>{
     const rect=selector=>{const r=card.querySelector(selector).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};};
     const cell=card.getBoundingClientRect(),pill=card.querySelector('.rent-kpi-rating'),style=getComputedStyle(pill),row=rect('.rent-kpi-value-row'),glyph=document.createRange();glyph.selectNodeContents(pill);const text=glyph.getBoundingClientRect();return {card:{left:cell.left,right:cell.right},row,value:rect('.value'),badge:rect('.rent-kpi-rating'),note:rect('.note'),text:{left:text.left,right:text.right,top:text.top,bottom:text.bottom},radius:style.borderRadius,align:style.textAlign,direction:getComputedStyle(card.querySelector('.rent-kpi-value-row')).flexDirection};
    }));
    const [a,b]=result.map(x=>x.badge);assert(Math.abs((a.right-a.left)-(b.right-b.left))<1&&Math.abs((a.bottom-a.top)-(b.bottom-b.top))<1,'Equal width and height: '+JSON.stringify(result));assert.equal(result[0].radius,result[1].radius);
    for(const {card,row,value,badge,note,text,align,direction} of result){
     assert.equal(align,'center');assert(Math.abs((text.left+text.right)-(badge.left+badge.right))<2,'Text horizontally centered');assert(Math.abs((text.top+text.bottom)-(badge.top+badge.bottom))<3,'Text vertically centered');assert(text.left>=badge.left&&text.right<=badge.right,'Text fits pill');
     assert(badge.left>=card.left-1&&badge.right<=card.right+1,'Rating inside tile '+JSON.stringify(result));
     assert(note.top>=Math.max(value.bottom,badge.bottom)-1,'Explanation follows value and rating');
     if(mobile){assert.equal(direction,'column');assert(badge.top>=value.bottom+3&&Math.abs((badge.left+badge.right)-(row.left+row.right))<2,'Own centered rating line '+JSON.stringify(result));}
     else assert.equal(direction,'row','Desktop and tablet remain inline/wrapping');
    }
   };
   await checkBadges(width<=700);
   // All factor labels retain exactly the same geometry and traffic thresholds.
   for(const [purchase,label] of [['102000','Sehr gut'],['224400','Solide'],['285600','Mäßig'],['326400','Teuer']]){
    await page.locator('#rentPurchase').fill(purchase);assert.equal(await page.locator('#rentFactorRating').innerText(),label);await checkBadges(width<=700);
   }
   await page.locator('#rentPurchase').fill('285600');
   // Verify all five grades against actual rental calculation and exact boundaries.
   const oldCosts=await page.evaluate(()=>({ltv:document.getElementById('rentLtv').value,extra:document.getElementById('rentAdditionalCosts').value}));
   async function cashInputs(ltv,extra){await page.evaluate(({ltv,extra})=>{
    for(const [id,value] of [['rentLtv',ltv],['rentAdditionalCosts',extra]]){const el=document.getElementById(id);el.value=String(value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
   },{ltv,extra});}
   await cashInputs(0,0);
   for(const [monthlyRent,balance,label,color] of [
    [890,-25,'Knapp','yellow'],[1000,100,'Sehr gut','green'],[1000,99.99,'Positiv','lime'],
    [1000,0,'Positiv','lime'],[1000,-50,'Knapp','yellow'],[1000,-50.01,'Zuschuss','orange'],
    [500,-25,'Knapp','yellow'],[500,-25.01,'Zuschuss','orange'],
    [1000,-150,'Zuschuss','orange'],[1000,-150.01,'Kritisch','red'],
    [2000,-151,'Zuschuss','orange'],[2000,-300,'Zuschuss','orange'],[2000,-301,'Kritisch','red'],
    [500,-100,'Zuschuss','orange']
   ]){
    await rent.fill(String(monthlyRent));await cashInputs(0,0);
    const base=await page.evaluate(()=>window.rentalCalculation().monthlyCashflow);
    await cashInputs(0,Math.round((base-balance)*100)/100);
    assert(Math.abs((await page.evaluate(()=>window.rentalCalculation().monthlyCashflow))-balance)<.00001);
    assert.equal(await page.locator('#rentCashflowRating').innerText(),label,JSON.stringify({monthlyRent,balance}));
    assert.equal(await page.locator('#rentCashflowKpi').evaluate(el=>[...el.classList].filter(c=>c.startsWith('rent-grade-')).join(' ')),'rent-grade-'+color);
    await checkBadges(width<=700);
   }
   await rent.fill('850');await cashInputs(oldCosts.ltv,oldCosts.extra);
   if(width===390){await page.setViewportSize({width:844,height:390});await checkBadges(true);await page.setViewportSize({width,height:900});}
   if(width===1440){
    await page.evaluate(()=>{
     const values={rentPurchase:'250000',rentRenovation:'10000',rentHousegeld:'350',rentAdditionalCosts:'105',rentEquity:'100000',rentLtv:'65',rentInterest:'4.00',rentRepayment:'1.50',rentNotary:'2.00',rentBroker:'0'};
     for(const [id,value] of Object.entries(values)){const e=document.getElementById(id);e.value=value;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
    });
    await rent.fill('900');assert.match(await page.locator('#rentOwnRentResult').innerText(),/900/);assert.match(await page.locator('#rentMarketRentResult').innerText(),/848/);
    const near=(a,b)=>assert(Math.abs(a-b)<.000001,JSON.stringify({a,b}));
    const euro=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n);
    const base=await page.evaluate(()=>window.rentalCalculation());
    assert.equal(base.housegeld,350);assert.equal(base.nonAlloc,140);assert.equal(base.additionalCosts,105);assert.equal(base.vacancy,.03);assert.equal(base.coldRent,900);
    const costs=140+105,owed=base.monthlyInterest+base.monthlyPrincipal;
    const occupied=900-costs-owed,vacant=-costs-210-owed,expected=.97*occupied+.03*vacant;
    near(base.recoverableHousegeld,210);near(base.lostCostReimbursement,6.3);near(base.monthlyCashflow,occupied);near(base.riskAdjustedCashflow,expected);near(base.cashflowVacant,vacant);
    near(base.breakEvenRent,(costs+owed+6.3)/.97);
    near(base.noi,(900*.97-costs-6.3)*12);near(base.netYield,base.noi/base.totalInvestment);near(base.cashOnCash,expected*12/base.equityUsed);
    assert((await page.locator('#rentBreakEvenRentResult').innerText()).includes(euro(base.breakEvenRent)));
    assert((await page.locator('#rentCashflowResult').innerText()).includes(euro(occupied)));
    assert.equal(await page.locator('#rentCashflowKpi .note').innerText(),'bei Vermietung');
    assert.equal(await page.locator('#rentCashflowScenarios').count(),0,'Only the classical Cashflow appears in the KPI; two cases are in PDF');
    assert((await page.locator('#rentComparisonSummary').innerText()).includes(euro(Math.round(base.breakEvenRent-900))));
    await page.evaluate(()=>localStorage.setItem('ff_rent_rentVacancy','100'));
    near((await page.evaluate(()=>window.rentalCalculation())).vacancy,.03);
    near((await page.evaluate(()=>window.rentalCalculation())).monthlyCashflow,occupied);
    await page.evaluate(()=>localStorage.removeItem('ff_rent_rentVacancy'));
    // Open the actual generated PDF, extract its text, and verify all three
    // two scenario values and full recorded Hausgeld.
    await page.evaluate(()=>{
     if(window.NICAccess)window.NICAccess.authorize=async()=>true;
     // Observe the actual PDF drawing calls, not the web layout.
     window.__rentPdfLayout=[];
     const createDoc=window.NICPDF.create;
     window.NICPDF.create=(...args)=>{
      const doc=createDoc(...args),rect=doc.roundedRect.bind(doc),text=doc.text.bind(doc);
      const page=()=>doc.internal.getCurrentPageInfo().pageNumber;
      doc.roundedRect=(x,y,w,h,...rest)=>{
       window.__rentPdfLayout.push({kind:'box',page:page(),x,y,w,h});
       return rect(x,y,w,h,...rest);
      };
      doc.text=(value,x,y,...rest)=>{
       window.__rentPdfLayout.push({kind:'text',page:page(),value:Array.isArray(value)?value.join(' '):String(value),x,y});
       return text(value,x,y,...rest);
      };
      return doc;
     };
     const create=URL.createObjectURL.bind(URL);window.__rentPdf=null;
     URL.createObjectURL=blob=>{if(blob?.type==='application/pdf')blob.arrayBuffer().then(buffer=>{
      const bytes=new Uint8Array(buffer);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.slice(i,i+32768));window.__rentPdf=btoa(binary);
     });return create(blob);};window.open=()=>null;
    });
    await page.locator('#savePdf').click({timeout:10000});
    await page.waitForFunction(()=>typeof window.__rentPdf==='string',null,{timeout:15000});
    const geometry=await page.evaluate(()=>window.__rentPdfLayout);
    for(const x of [146,176]){
     const units=geometry.filter(o=>o.kind==='text'&&o.value==='€'&&o.x===x);
     assert(units.length>=12,'Repeated cashflow unit column at '+x);
     for(const unit of units){
      const value=geometry.find(o=>o.kind==='text'&&o.page===unit.page&&o.y===unit.y&&o.x===(x===146?143:172)&&/^[+-]?[\d.,]+$/.test(o.value));
      assert(value,'Separate value aligned before '+JSON.stringify(unit));
     }
    }

    const nearBox=title=>{
     const titleIndex=geometry.findIndex(o=>o.kind==='text'&&o.value===title);
     assert(titleIndex>=0,title);
     const box=geometry.slice(0,titleIndex).findLast(o=>o.kind==='box');
     assert(box&&box.w>=170&&box.y+box.h<=270.01,'Full-width box must fit with trailing margin: '+JSON.stringify(box));
     const before=geometry.slice(0,titleIndex).filter(o=>o.kind==='text'&&o.page===box.page&&o.y<box.y&&o.y>35);
     if(before.length)assert(box.y-Math.max(...before.map(o=>o.y))>=5.0,'Space above '+title);
     const after=geometry.slice(titleIndex+1).find(o=>o.kind==='text'&&o.page===box.page&&o.y>box.y+box.h&&o.y<280);
     if(after)assert(after.y-(box.y+box.h)>=7.9,'Space below '+title+': '+JSON.stringify({box,after}));
     return box;
    };
    nearBox('Lesebeispiel zur Rechnung');
    nearBox('Liquiditätsbedarf ohne Einnahmen');
    nearBox('Zusätzliche Instandhaltungsvorsorge');
    const bytes=Buffer.from(await page.evaluate(()=>window.__rentPdf),'base64');
    fs.mkdirSync('tmp/pdfs',{recursive:true});fs.writeFileSync('tmp/pdfs/rent-cashflow-spacing.pdf',bytes);
    const pdfjs=await import(require('node:url').pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
    const pdf=await pdfjs.getDocument({data:new Uint8Array(bytes),useSystemFonts:true}).promise;
    let reportText='';for(let n=1;n<=pdf.numPages;n++){
     const pg=await pdf.getPage(n);const content=await pg.getTextContent();reportText+=' '+content.items.map(x=>x.str||'').join(' ');
    }
    reportText=reportText.replace(/€/g,'EUR').replace(/\s+/g,' ').replace(/-\s+/g,'-');
    const exact=n=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' EUR';
    for(const text of ['Energieeffizienzklasse','Energiebedarf','97,50','Cashflow bei Vermietung','Cashflow bei vollständigem Mietausfall','Gesamtes erfasstes Hausgeld',exact(occupied),exact(vacant),exact(-350),'3,00 %','Liquiditätsbedarf für 1 Monat Leerstand','Liquiditätsbedarf für 3 Monate Leerstand','Liquiditätsbedarf für 6 Monate Leerstand','Zusätzliche Instandhaltungsvorsorge',exact(-vacant),exact(-3*vacant),exact(-6*vacant)])assert(reportText.includes(text),'PDF missing '+text);
    assert(!reportText.includes('Cashflow inkl. Mietausfallrisiko'),'No third calculated average Cashflow in report');
    await pdf.destroy();await page.evaluate(()=>document.querySelectorAll('a[download]').forEach(a=>a.remove()));

    assert(!(await ref.isVisible()));
    await page.locator('#rentSection > .result-card').screenshot({path:'/tmp/immo-8453-result-desktop.png'});
    await rent.fill('850');
   }
   await state.selectOption('Sachsen');await plz.fill('01067');await page.waitForFunction(()=>/Dresden/.test(document.getElementById('rentMarketRentSqm').textContent));assert.equal(await plz.inputValue(),'01067');assert.equal(await rent.inputValue(),'850');
   await checkGroup('rentLocationGroup',state,plz);
   await page.locator('#rentPlzRemove').click();assert(await plz.isVisible());assert.equal(await plz.inputValue(),'');await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('Sachsen'));
   const running=page.locator('#rentRunningToggle');if(await running.getAttribute('aria-expanded')==='false')await running.click();
   await page.locator('#rentHousegeld').fill('350');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'140');assert(await page.evaluate(()=>window.NICRentHousegeldReference()));
   await page.locator('#rentNonAlloc').fill('200');await page.locator('#rentHousegeld').fill('500');assert.equal(await page.locator('#rentNonAlloc').inputValue(),'200');assert(!(await page.evaluate(()=>window.NICRentHousegeldReference())));
   // Switching modes must never restore the suggested amount over a manual input.
   await navigate('own');await navigate('rent');assert.equal(await rent.inputValue(),'850');assert.equal(await energyClass.inputValue(),'C');assert.equal(await energyDemand.inputValue(),'97.5');
   if(width===1440){
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='rent');
    await page.waitForFunction(()=>document.getElementById('rentMarketRentSqm').textContent.includes('Sachsen'));assert.equal(await rent.inputValue(),'850');assert.equal(await energyClass.inputValue(),'C');assert.equal(await energyDemand.inputValue(),'97.5');
    // A subsequently cleared field is intentional. Only a calculator reset re-arms auto mode.
    await rent.fill('');await area.fill('90');await page.waitForTimeout(300);assert.equal(await rent.inputValue(),'');
    // User-entered old fields are merged once; the automatic reserve is not.
    for(const manual of [false,true]){
     await page.evaluate(manual=>{
      const k='ff_rent_';localStorage.removeItem(k+'rentAdditionalCosts');
      localStorage.setItem(k+'rentManagement','30,50');localStorage.setItem(k+'rentOtherCosts','20');
      localStorage.setItem(k+'rentMaintenance','63');localStorage.setItem(k+'maintenance_manual',manual?'1':'0');
      localStorage.setItem(k+'rentVacancy','75');
     },manual);
     await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.NICSettings?.ready&&window.NICCalculators?.active==='rent');
     const expected=manual?113.5:50.5;
     assert.equal(await page.evaluate(()=>window.rentalCalculation().additionalCosts),expected);
     assert.equal(await page.evaluate(()=>window.rentalCalculation().vacancy),.03);
     assert.equal(await page.evaluate(()=>localStorage.getItem('ff_rent_rentManagement')),null);
     assert.equal(await extra.inputValue(),String(expected));
     assert(!(await extra.isVisible()),'Migrated cost is present without automatically expanding the details');
     assert(await page.locator('#rentCostTotal').isVisible());
    }
    await page.locator('#rentHousegeld').fill('350');await page.locator('#rentNonAlloc').fill('400');
    const excess=await page.evaluate(()=>window.rentalCalculation());
    assert.equal(excess.nonAlloc,350);assert.equal(excess.excessNonAlloc,50);assert.equal(excess.additionalCosts,163.5);
    assert.equal(excess.ownerMonthlyCostsWithoutVacancy,513.5);assert(await page.locator('#rentCostWarning').isVisible());
    await page.locator('#recalc').click();
    const resetConfirm=page.getByRole('dialog',{name:'Rechner zurücksetzen?'});
    await resetConfirm.waitFor({state:'visible'});
    await resetConfirm.getByRole('button',{name:'Zurücksetzen',exact:true}).click();
    await resetConfirm.waitFor({state:'detached'});
    await page.waitForFunction(()=>window.rentalCalculation().additionalCosts===0);
    assert.equal(await page.evaluate(()=>window.rentalCalculation().vacancy),.03);
    assert(!(await extra.isVisible()));assert(!(await page.locator('#rentCostTotal').isVisible()));

   }
   assert(requests.every(r=>!r.search&&!r.post),'No query or property data transmitted');
   assert.deepEqual(errors,[]);await page.screenshot({path:'/tmp/rent-ui-'+width+'.png',fullPage:false});
   console.log('PASS '+width+'px area, PLZ, local/state estimates, user override, leading zero, housegeld and privacy');await page.close();
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
