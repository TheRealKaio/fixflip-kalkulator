'use strict';

const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium,webkit,devices}=require('playwright');
const source=fs.readFileSync('assets/immo-profitability.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/workspace.js"></script></html>';

async function fixture(browser,options={},settings=null,limited=false,withPicker=false,shortTerm=false,mixedCurrent=false,futureYears=false,regionalRent=false){
 const page=await browser.newPage(options);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(4500);
 await page.route('http://localhost/**',route=>{
  if(route.request().url().endsWith('/checkbox.css'))return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
  return route.fulfill(route.request().url().endsWith('.js')
  ?{contentType:'text/javascript; charset=utf-8',body:withPicker?fs.readFileSync('assets/one-tap-select.js','utf8')+'\n'+source:source}:{contentType:'text/html; charset=utf-8',body:withPicker?html.replace('<main', '<style>'+fs.readFileSync('assets/desktop-density.css','utf8')+'</style><main'):html});
 });
 if(futureYears)await page.clock.setFixedTime(new Date(2026,11,31,12));
 await page.addInitScript(({settings,limited,shortTerm,mixedCurrent,futureYears,regionalRent})=>{
  if(regionalRent){
   window.regionalRentCalls=[];
   window.NICRegionalRentLookup={async getQuote(postal,area,year){
    window.regionalRentCalls.push({postal,area,year});
    if(!['20095','22846'].includes(postal))return {status:'no_data'};
    const value=postal==='20095'?(regionalRent==='multi'&&area===40?18.08:20.58):12.12;
    return {status:'ok',quote:{value,provenance:{}},description:{source:'Demo-Quelle',period:'2025',regionLabel:postal==='20095'?'PLZ 20095':'Kreis Segeberg',resultNote:'Angebotsmiete 2025',detail:'Geprüfter Vergleichswert'}};
   }};
  }
  if(settings)window.NICSettings={current:{access:{settlement:settings}}};
  const fallbackStart=new Date().getFullYear()+'-01-01';
  const sublet=(id,start,end,amountCents,deductAncillary=false)=>shortTerm?{residents:[{
   id,contactId:'1',role:'Untermieter',start,end,shortTerm:{amountCents,basis:'monthly',includeSurplus:true,deductAncillary}
  }]}:{};
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({modelVersion:2,
   objects:[{id:'one',fields:{propertyName:'Musterweg',propertyArea:'60',propertyUnits:'1',...(regionalRent?{propertyPostal:'20095',propertyBuildYear:'1995'}:{})},heating:{enabled:true},heatingPeriods:{2025:{}},wealthBasis:{valueCents:16000000,date:'2025-01-01',acquiredOn:'2025-01-01'}},
    {id:'two',fields:{propertyName:'Parkweg',propertyArea:'75,25',propertyUnits:'1',...(regionalRent?{propertyPostal:'22846'}:{})}}],
   units:[{id:'u1',objectId:'one',name:'Wohnung 1',area:'60',tenant:'0',wealthBasis:{valueCents:null,date:'',acquiredOn:'2025-01-01'},financingProfile:{startYear:2026,status:'financed',principalCents:12500000,monthlyRateCents:15000,monthlyInterestCents:10000,annualDepreciationCents:30000}},
    {id:'u2',objectId:'two',name:'Wohnung 2',area:'70',...(limited?{financingProfile:{status:'financed',monthlyRateCents:60402,monthlyInterestCents:41888,annualDepreciationCents:214600}}:{})}],
   leases:[{id:'l1',unitId:'u1',tenantId:'0',start:'2024-01-01',end:'2024-12-31',
    periods:[{validFrom:'2024-01-01',coldRent:'500',operatingCosts:'100',heatingCosts:''}]},
    {id:'l2',unitId:'u1',tenantId:'0',start:'2025-01-01',end:'2025-12-31',...sublet('sub-2025','2025-01-01','2025-12-31',152500),
     periods:[{validFrom:'2025-01-01',coldRent:'1000',operatingCosts:'100',heatingCosts:limited?'':'10'}]},
    {id:'l3',unitId:'u2',tenantId:'0',start:'2025-01-01',end:'2025-12-31',
     periods:[{validFrom:'2025-01-01',coldRent:'500',operatingCosts:'50',heatingCosts:'10'}]},
    ...(!limited&&fallbackStart>'2025-01-01'?[{id:'current',unitId:'u1',tenantId:'0',start:fallbackStart,end:'',...sublet('sub-current',fallbackStart,'',155000,true),
     periods:[{validFrom:fallbackStart,coldRent:'750',operatingCosts:'100',heatingCosts:'10'}]}]:[]),
    ...(limited&&fallbackStart!=='2025-01-01'?[{id:'l4',unitId:'u2',tenantId:'0',start:fallbackStart,end:'',
     periods:[{validFrom:fallbackStart,coldRent:'500',operatingCosts:'50',heatingCosts:'10'}]}]:[])],
   contacts:[['Mieter/in','Julia','Beispiel'],...(shortTerm?[['Untermieter','Mia','Beispiel']]:[])]
  }));
  if(regionalRent==='multi'){
   const draft=JSON.parse(localStorage.getItem('nic-settlement-draft-v1'));
   Object.assign(draft.objects[0].fields,{propertyArea:'100',propertyUnits:'2'});
   draft.units.push({id:'u3',objectId:'one',name:'Wohnung 3',type:'Wohnung',area:'40'});
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(draft));
  }
  const archive=(objectId,unitId,amount)=>({id:unitId+'-2025',objectId,unitId,year:'2025',
   periodStart:'2025-01-01',periodEnd:'2025-12-31',savedAt:'2026-03-19T12:15:00Z',
   editData:{rows:[
    ['umlagefaehig',['Wasser','Direktzuordnung','','','',amount],[],{}],
    ['nicht_umlagefaehig',['Verwalter','Direktzuordnung','','','','100,00'],[],{}]
   ],references:{ruecklage:['','0,00'],einnahmen:['','0,00']}}});
  const owner=archive('one','u1','900,00');
  owner.editData.rows.push(['ruecklage',['Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)','Direktzuordnung','','','','240,00'],[],{ocrValues:{name:'Zuführung zur Erhaltungsrücklage',originalName:'Erhaltungsrücklage (Ist, Summe ausgewählter Zeitraum)',unitOnly:true,sourceKey:'Wohnungsbezogener Jahresbetrag',total:'',share:'240,00'}}]);
  owner.editData.references.ruecklage=['','240,00'];
  owner.editData.fields={wizardFrom:owner.periodStart,wizardTo:owner.periodEnd};
  const renter={...owner,id:'u1-tenant-2025',leaseId:'previous-tenant',periodEnd:'2025-05-31'};
  if(limited)owner.editData.rows.push(['umlagefaehig',['Heizkosten','Direktzuordnung','500,00','','',''],[],{}]);
  const statements=limited?[owner]:[owner,renter,archive('two','u2','1.200,00')];
  if(mixedCurrent&&fallbackStart>'2025-01-01'){
   const year=fallbackStart.slice(0,4);
   statements.push({...archive('one','u1','900,00'),id:'current-partial',year,periodStart:year+'-01-01',periodEnd:year+'-06-30'});
  }
  if(futureYears){
   const draft=JSON.parse(localStorage.getItem('nic-settlement-draft-v1'));
   draft.units[0].financingProfile={status:'financed',annualDepreciationCents:null,loans:[{id:'year-test-loan',name:'Testdarlehen',kind:'mortgage',start:'2025-01-01',end:'2035-12-31',termMonths:132,principalCents:20000000,specialRepaymentCents:0,undatedSpecialRepaymentCents:0,undatedSpecialRepaymentYear:null,terms:[{id:'year-test-term',validFrom:'2025-01-01',monthlyRateCents:65000,monthlyInterestCents:35000}],annualValues:[]}]};
   draft.leases.find(l=>l.id==='current').end='2032-12-31';
   draft.leases.push({id:'future-only',unitId:'u2',tenantId:'0',start:'2037-01-01',end:'2042-12-31',periods:[{validFrom:'2037-01-01',coldRent:'500',operatingCosts:'50',heatingCosts:'10'}]});
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(draft));
   statements.push({...archive('one','u1','900,00'),id:'future-archive',year:'2034',periodStart:'2034-01-01',periodEnd:'2034-12-31'});
  }
  localStorage.setItem('nic-settlement-archive-v1',JSON.stringify(statements));
 },{settings,limited,shortTerm,mixedCurrent,futureYears,regionalRent});
 await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await page.locator('#objectDetailPanel').waitFor({state:'attached'});
 return {page,errors};
}

async function assertRegionalRentComparison(browser){
 const {page,errors}=await fixture(browser,{viewport:{width:1440,height:900}},null,false,false,false,false,false,true);
 try{
  await page.getByRole('button',{name:'Statistik',exact:true}).click();
  const stats=page.locator('#statistik'),overview=stats.locator('[data-portfolio-rent-overview]');
  await page.locator('#portfolioYear').selectOption('2025');
  assert.equal(await overview.getAttribute('open'),null,'Regional comparison starts collapsed');
  assert.deepEqual(await page.evaluate(()=>window.regionalRentCalls),[],'No lookup on closed comparison');
  await stats.locator('.portfolio-rent-shortcut').click();
  await overview.locator('[data-rent-unit-id="u1"] .portfolio-rent-delta').waitFor();
  await overview.locator('[data-rent-unit-id="u2"] .portfolio-rent-delta').waitFor();
  assert.equal(await overview.locator('.portfolio-rent-object').count(),2);
  assert.match(await overview.innerText(),/Musterweg/);assert.match(await overview.innerText(),/Parkweg/);
  assert.match(await overview.locator('[data-rent-unit-id="u1"]').innerText(),/20,58/);
  assert.match(await overview.locator('[data-rent-unit-id="u2"]').innerText(),/12,12/);
  assert.match(await overview.innerText(),/kein amtlicher Mietspiegel/);
  assert.deepEqual((await page.evaluate(()=>window.regionalRentCalls)).map(x=>x.postal).sort(),['20095','22846']);
  await page.locator('#portfolioObject').selectOption('one');
  await overview.locator('[data-rent-unit-id="u1"] .portfolio-rent-delta').waitFor();
  assert.equal(await overview.locator('.portfolio-rent-unit').count(),1);
  assert.equal(await overview.locator('[data-rent-unit-id="u2"]').count(),0);
  await page.locator('#portfolioPeriod').selectOption('month');
  assert.equal(await overview.locator('.portfolio-rent-unit').count(),1);
  await overview.locator('summary').first().click();
  const object=stats.locator('.portfolio-record').first();await object.locator('summary').first().click();
  const local=object.locator('[data-metric="regionalRentPerSqm"]');
  await local.getByText('20,58 €/m²',{exact:true}).waitFor();
  assert.equal(await local.locator('dt').innerText(),'Ø Regionale Kaltmiete');
  assert.equal(await local.evaluate(el=>el.previousElementSibling.querySelector('dt').textContent),'Ø Kaltmiete');
  assert.equal(await object.locator('details').count(),0,'No duplicate comparison disclosure in object details');
  assert.equal(await overview.getAttribute('open'),null,'Central comparison remains collapsed when opening object');
  for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:320,height:680}]){
   await page.setViewportSize(viewport);
   assert.equal(await local.evaluate(el=>{
    const dt=el.querySelector('dt'),dd=el.querySelector('dd');
    const before=el.previousElementSibling.getBoundingClientRect();
    const current=el.getBoundingClientRect();
    return dt.scrollWidth<=dt.clientWidth+1&&dd.scrollWidth<=dd.clientWidth+1&&el.scrollWidth<=el.clientWidth+1&&
     getComputedStyle(dt).whiteSpace==='nowrap'&&getComputedStyle(dd).whiteSpace==='nowrap'&&
     dt.getBoundingClientRect().right<=dd.getBoundingClientRect().left&&before.bottom<=current.top+1;
   }),true,'Regional line is complete, below own rent and fits '+viewport.width+'px');
  }
  await page.setViewportSize({width:1440,height:900});
  await page.locator('#portfolioGrouping').selectOption('units');
  const unit=stats.locator('.portfolio-record').first();await unit.locator('summary').first().click();
  await unit.locator('[data-metric="regionalRentPerSqm"]').getByText('20,58 €/m²',{exact:true}).waitFor();
  assert.equal(await unit.locator('details').count(),0);
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
 const multi=await fixture(browser,{viewport:{width:1440,height:900}},null,false,false,false,false,false,'multi');
 try{
  await multi.page.getByRole('button',{name:'Statistik',exact:true}).click();
  await multi.page.locator('#portfolioObject').selectOption('one');
  const obj=multi.page.locator('#statistik .portfolio-record').first();
  await obj.locator('summary').first().click();
  // (60 × 20.58 + 40 × 18.08) / 100 = 19.58 €/m²
  await obj.locator('[data-metric="regionalRentPerSqm"]').getByText('19,58 €/m²',{exact:true}).waitFor();
  assert.equal(await obj.locator('[data-metric="regionalRentPerSqm"]').count(),1);
  assert.deepEqual(multi.errors,[]);
 }finally{await multi.page.close();}
 console.log('PASS: regional rental comparison, lazy lookup, object filter, unit separation, compact detail line, weighted object rate and mobile layout');
}

async function assertWealthLayout(wealth){
 const layout=await wealth.evaluate(element=>{
  const grid=element.parentElement.getBoundingClientRect();
  const tile=element.getBoundingClientRect();
  const style=getComputedStyle(element);
  const border=parseFloat(style.borderLeftWidth);
  const previous=element.previousElementSibling.getBoundingClientRect();
  const header=element.querySelector('.portfolio-wealth-heading');
  const box=element.querySelector('.portfolio-wealth-panels');
  const headRect=header.getBoundingClientRect();
  const boxRect=box.getBoundingClientRect();
  const close=(a,b)=>Math.abs(a-b)<1;
  return {gridAligned:close(tile.left,grid.left)&&close(tile.right,grid.right),
   separated:close(tile.top-previous.bottom,24),
   singleFrame:border>0&&getComputedStyle(box).borderLeftWidth==='0px',
   continuous:close(headRect.left,boxRect.left)&&close(headRect.right,boxRect.right)&&close(headRect.bottom,boxRect.top),
   whiteHeader:getComputedStyle(header).backgroundColor==='rgb(255, 255, 255)'&&getComputedStyle(header).borderBottomWidth==='0px'};
 });
 assert.deepEqual(layout,{gridAligned:true,separated:true,singleFrame:true,continuous:true,whiteHeader:true});
}

async function assertPortfolioInfoDialogs(browser){
 const {page,errors}=await fixture(browser,{viewport:{width:1440,height:900}});
 const stats=page.locator('#statistik');
 await page.getByRole('button',{name:'Statistik',exact:true}).click();
 const triggers=stats.locator('.portfolio-info-button:visible');
 const count=await triggers.count();
 assert.ok(count>=9,'metric and wealth information buttons exist');
 const dialog=page.locator('dialog.portfolio-info-dialog');
 for(const viewport of [{width:1440,height:900},{width:820,height:1180},{width:390,height:844},{width:320,height:550},{width:844,height:390},{width:360,height:210}]){
  await page.setViewportSize(viewport);
  let first,scrollable=false;
  for(let i=0;i<count;i++){
   const trigger=triggers.nth(i);
   await trigger.click();
   const layout=await dialog.evaluate(el=>{
    const rect=n=>n.getBoundingClientRect();
    const box=rect(el),close=el.querySelector('.portfolio-info-close'),before=rect(close);
    const body=el.querySelector('.portfolio-info-content');
    body.scrollTop=body.scrollHeight;
    const after=rect(close);
    return {x:box.x,y:box.y,w:box.width,h:box.height,vw:innerWidth,vh:innerHeight,
     closeVisible:after.top>=box.top&&after.bottom<=box.bottom&&after.left>=box.left&&after.right<=box.right,
     closeStationary:before.top===after.top&&before.left===after.left,scrollable:body.scrollTop>0};
   });
   const {x,y,w,h,vw,vh}=layout;
   const mobile=vw<=700||(vw<=1023&&vh<=500&&vw>vh);
   if(!first)first=[x,y,w,h];
   assert(Math.abs(x+w/2-vw/2)<1&&y>=0&&y+h<=vh+1&&layout.closeVisible&&layout.closeStationary,JSON.stringify(layout));
   if(mobile){
    // Unlike the desktop's fixed size, a short mobile explanation takes
    // only its own height; long explanations scroll up to the sheet cap.
    assert(Math.abs(y+h-vh)<2&&h<=vh*.9+2&&Math.abs(w-vw)<2,JSON.stringify(layout));
   }else{
    assert([x,y,w,h].every((value,j)=>Math.abs(value-first[j])<1),JSON.stringify({viewport,i,layout}));
    assert(Math.abs(y+h/2-vh/2)<1,JSON.stringify(layout));
   }
   scrollable ||= layout.scrollable;
   await dialog.getByRole('button',{name:'Schließen',exact:true}).click();
   await dialog.waitFor({state:'detached'});
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
  }
  if(viewport.width===360)assert(scrollable,'Text must scroll independently in a short window');
 }
 assert.deepEqual(errors,[]);
 await page.close();
}

async function assertCompactPortfolioTiles(browser){
 const chosen=['income','expenses','allocatable','nonAllocatable','rate','afterFinancing'];
 for(const [width,height,phone] of [[1440,900,false],[820,1180,false],[844,390,true],[390,844,true],[320,680,true]]){
  const {page,errors}=await fixture(browser,{...(phone?devices['iPhone 13']:{}),viewport:{width,height}});
  try{
   await page.evaluate(tiles=>localStorage.setItem('nic-settlement-statistics-v1',JSON.stringify({tiles,showEstimate:false})),chosen);
   await page.reload();await page.getByRole('button',{name:'Statistik',exact:true}).click();
   await page.locator('#portfolioYear').selectOption('2025');
   const metrics=page.locator('#statistik .portfolio-metrics');
   const tiles=metrics.locator(':scope > [data-tile-key]');
   assert.equal(await tiles.count(),6);
   const layout=await tiles.evaluateAll(nodes=>nodes.map(tile=>{
    const rect=node=>node.getBoundingClientRect();
    const card=rect(tile),title=rect(tile.querySelector('.portfolio-tile-label')),value=rect(tile.querySelector('.portfolio-tile-value')),
     avg=rect(tile.querySelector('.portfolio-tile-average')),grip=rect(tile.querySelector('.portfolio-tile-grip')),info=rect(tile.querySelector('.portfolio-info-button'));
    const subtitle=tile.querySelector('.portfolio-tile-subtitle');
    return {key:tile.dataset.tileKey,height:card.height,top:card.top,valueTop:value.top-card.top,avgTop:avg.top-card.top,
     order:grip.bottom<=title.top+1&&info.bottom<=title.top+1&&title.bottom<=value.top+1&&value.bottom<=avg.top+1,
     subtitle:!subtitle||rect(subtitle).top>=title.bottom-1&&rect(subtitle).bottom<=value.top+1,
     fits:tile.scrollWidth<=tile.clientWidth+1&&value.right<=card.right+1&&avg.bottom<=card.bottom+1,overflow:tile.scrollWidth-tile.clientWidth,
     positive:tile.querySelector('.portfolio-tile-value').classList.contains('portfolio-positive-cashflow'),text:tile.innerText};
   }));
   const near=(a,b)=>Math.abs(a-b)<=1.1;
   assert(layout.every(tile=>tile.order&&tile.subtitle&&tile.fits&&near(tile.height,layout[0].height)),JSON.stringify({width,layout}));
   for(const tile of layout)for(const peer of layout.filter(t=>near(t.top,tile.top))){
    assert(near(tile.valueTop,peer.valueTop)&&near(tile.avgTop,peer.avgTop),JSON.stringify({width,tile,peer}));
   }
   assert(layout.find(t=>t.key==='afterFinancing').positive,'positive cashflow in green');
   assert.equal(await metrics.locator('[data-tile-key="afterFinancing"] .portfolio-tile-label').innerText(),'Cashflow');
   assert.match(layout.find(t=>t.key==='expenses').text,/Ausgaben gesamt\s+Ohne Finanzierung/);
   assert.doesNotMatch(layout.find(t=>t.key==='nonAllocatable').text,/Rücklage/);
   assert(layout.every(t=>/Ø .+ \/ Monat/.test(t.text.replace(/\n/g,' '))));
   await page.locator('#portfolioPeriod').selectOption('month');
   assert.equal(await tiles.locator('.portfolio-tile-average').count(),0);
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 console.log('PASS: compact tile layout, aligned values, no reserves line, cashflow highlight, monthly mode; 5 viewports');
}

async function assertTileDragPreview(browser){
 const {page,errors}=await fixture(browser,{viewport:{width:1440,height:1000}});
 try{
  await page.getByRole('button',{name:'Statistik',exact:true}).click();
  const tiles=page.locator('#statistik .portfolio-metrics > [data-tile-key]');
  const source=tiles.nth(0),target=tiles.nth(1),grip=source.locator('.portfolio-tile-grip');
  const order=()=>tiles.evaluateAll(nodes=>nodes.map(node=>node.dataset.tileKey));
  const before=await order();
  await grip.scrollIntoViewIfNeeded();
  const start=await grip.boundingBox(),initial=await source.boundingBox(),destination=await target.boundingBox();
  const sx=start.x+start.width/2,sy=start.y+start.height/2;
  const normalShadow=await source.evaluate(el=>getComputedStyle(el).boxShadow);
  await page.mouse.move(sx,sy);await page.mouse.down();
  await page.mouse.move(sx+25,sy+15,{steps:4});
  const moved=await source.boundingBox();
  assert.ok(Math.abs(moved.x-initial.x-25)<2&&Math.abs(moved.y-initial.y-15)<2,'Tile follows the pointer at original grip offset');
  assert.equal(await source.evaluate(el=>el.classList.contains('portfolio-tile-dragging')),true);
  assert.notEqual(await source.evaluate(el=>getComputedStyle(el).boxShadow),normalShadow,'Lifted card has a moving shadow');
  await page.mouse.move(destination.x+destination.width/2,destination.y+destination.height/2,{steps:6});
  assert.equal(await target.evaluate(el=>el.classList.contains('portfolio-tile-target')),true,'Target highlighted while dragging');
  assert.deepEqual(await order(),before,'No reorder before drop');
  assert.equal(await target.boundingBox().then(r=>Math.abs(r.x-destination.x)<1&&Math.abs(r.y-destination.y)<1),true,'Other tile stays in place');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.deepEqual(await order(),before,'Escape cancels without changing order');
  assert.equal(await page.locator('.portfolio-tile-dragging,.portfolio-tile-target').count(),0);
  assert.equal(await source.evaluate(el=>getComputedStyle(el).boxShadow),normalShadow);
  assert.equal(await source.boundingBox().then(r=>Math.abs(r.x-initial.x)<1&&Math.abs(r.y-initial.y)<1),true,'Cancelled card returns to its slot');
  assert.deepEqual(errors,[]);
 }finally{await page.close();}
 console.log('PASS: pointer-following tile, moving shadow, target and cancel cleanup');
}

async function assertPortfolioTileCustomization(browser){
 const standard=['income','expenses','coldRent','rate','afterFinancing','rentPerSqm'];
 const {page,errors}=await fixture(browser,{viewport:{width:1440,height:1000}});
 const stats=page.locator('#statistik'),metrics=stats.locator('.portfolio-metrics'),picker=stats.getByRole('button',{name:/Kacheln auswählen/});
 const order=()=>metrics.locator(':scope > [data-tile-key]').evaluateAll(nodes=>nodes.map(node=>node.dataset.tileKey));
 const dialog=page.locator('dialog.portfolio-tile-dialog');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-statistics-v1')||'{}'));
 const check=id=>dialog.locator('input[value="'+id+'"]');
 const apply=()=>dialog.getByRole('button',{name:'Übernehmen',exact:true});
 const open=async()=>{await picker.click();await dialog.waitFor({state:'visible'});};
 const selectNine=async()=>{
  await check('rentPerSqm').uncheck();assert.equal(await apply().isDisabled(),true,'Five is only a temporary draft');
  await check('operatingAdvance').check();assert.equal(await apply().isEnabled(),true,'Exactly six can be saved');
  await check('heatingAdvance').check();assert.equal(await apply().isDisabled(),true,'Seven is only a temporary draft');
  await check('allocatable').check();assert.equal(await apply().isDisabled(),true,'Eight is only a temporary draft');
  await check('nonAllocatable').check();assert.equal(await apply().isEnabled(),true,'Exactly nine can be saved');
 };
 try{
  await page.getByRole('button',{name:'Statistik',exact:true}).click();
  await stats.locator('#portfolioYear').selectOption('2025');
  assert.deepEqual(await order(),standard);
  assert.equal(await picker.getAttribute('aria-label'),'Kacheln auswählen');
  assert.equal(await picker.getAttribute('data-selected-count'),'6');
  const iconLayout=await picker.evaluate(button=>{const box=button.getBoundingClientRect(),field=button.parentElement.querySelector('select').getBoundingClientRect(),css=getComputedStyle(button);return {width:box.width,height:box.height,next:box.left>=field.right-1&&Math.abs((box.top+box.bottom)/2-(field.top+field.bottom)/2)<2,background:css.backgroundColor,border:css.borderTopWidth,cells:button.querySelectorAll('svg rect').length};});
  assert(iconLayout.width>=44&&iconLayout.height>=44&&iconLayout.next&&iconLayout.background==='rgba(0, 0, 0, 0)'&&iconLayout.border==='0px'&&iconLayout.cells===9,JSON.stringify(iconLayout));
  await open();
  assert.equal(await dialog.getByRole('checkbox').count(),10);
  assert.equal(await dialog.locator('input:checked').count(),6);
  assert.equal(await dialog.locator('input:disabled').count(),0);
  await selectNine();
  assert.equal(await dialog.locator('input:checked').count(),9);
  assert.equal(await check('rentPerSqm').isDisabled(),true);
  assert.equal(await check('income').isDisabled(),false);
  assert.match(await dialog.locator('.portfolio-tile-count').innerText(),/9 von 9 ausgewählt.*Maximum erreicht/s);
  assert.match(await dialog.locator('.portfolio-tile-limit-hint').innerText(),/zuerst eine abwählen/);
  // Closing the window or pressing Escape leaves both settings and grid intact.
  await dialog.getByRole('button',{name:'Schließen',exact:true}).click();await dialog.waitFor({state:'detached'});
  assert.deepEqual(await order(),standard);assert.deepEqual(await saved(),{});
  await open();await selectNine();await page.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  assert.deepEqual(await order(),standard);
  await open();await selectNine();await apply().click();await dialog.waitFor({state:'detached'});
  const expected=[...standard.slice(0,5),'operatingAdvance','heatingAdvance','allocatable','nonAllocatable'];
  assert.deepEqual(await order(),expected);assert.deepEqual((await saved()).tiles,expected);
  assert.equal(await picker.getAttribute('data-selected-count'),'9');
  const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n).replace(/\s/g,'');
  const tile=key=>metrics.locator('[data-tile-key="'+key+'"]');
  for(const [key,value] of [['operatingAdvance',1800],['heatingAdvance',240],['allocatable',2100],['nonAllocatable',440]]){
   assert.equal((await tile(key).locator('b').innerText()).replace(/\s/g,''),money(value));
   assert.match(await tile(key).locator('.portfolio-tile-average.mini').innerText(),/Ø .+ \/ Monat/);
   await tile(key).locator('.portfolio-info-button').click();
   const info=page.locator('dialog.portfolio-info-dialog');await info.waitFor();
   assert.match(await info.innerText(),/Herkunft:.*Formel:.*Angezeigter Wert:/s);
   await info.getByRole('button',{name:'Schließen',exact:true}).click();await info.waitFor({state:'detached'});
  }
  assert.doesNotMatch(await tile('nonAllocatable').innerText(),/Rücklagenzuführung/);
  assert.doesNotMatch(await tile('expenses').innerText(),/Rücklagenzuführung/);
  await stats.locator('#portfolioPeriod').selectOption('month');
  assert.equal((await tile('operatingAdvance').locator('b').innerText()).replace(/\s/g,''),money(150));
  assert.equal((await tile('heatingAdvance').locator('b').innerText()).replace(/\s/g,''),money(20));
  assert.doesNotMatch(await tile('nonAllocatable').innerText(),/Rücklagenzuführung/);
  await stats.locator('#portfolioPeriod').selectOption('year');
  const grid=await metrics.locator(':scope > [data-tile-key]').evaluateAll(nodes=>nodes.map(n=>({x:n.offsetLeft,y:n.offsetTop})));
  assert.equal(new Set(grid.map(n=>n.y)).size,3);assert.equal(new Set(grid.slice(0,3).map(n=>n.x)).size,3);
  // Keyboard arrow and real desktop pointer gestures move cards, not values.
  const grip=key=>tile(key).locator('.portfolio-tile-grip');
  await grip('income').press('ArrowRight');
  const moved=[expected[1],expected[0],...expected.slice(2)];
  assert.deepEqual(await order(),moved);assert.deepEqual((await saved()).tiles,moved);
  assert(await grip('income').evaluate(el=>el.getRootNode().activeElement===el));
  await grip('income').scrollIntoViewIfNeeded();
  const start=await grip('income').boundingBox(),target=await tile('coldRent').boundingBox();
  await page.mouse.move(start.x+start.width/2,start.y+start.height/2);await page.mouse.down();
  await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:10});await page.mouse.up();
  const pointerMoved=[moved[0],moved[2],moved[1],...moved.slice(3)];
  assert.deepEqual(await order(),pointerMoved);assert.deepEqual((await saved()).tiles,pointerMoved);
  await page.reload();await page.getByRole('button',{name:'Statistik',exact:true}).click();
  assert.deepEqual(await order(),pointerMoved);
  // Test two-column tablet and narrow scroll-safe modal. No placeholder DOM.
  await page.setViewportSize({width:768,height:1024});
  assert.equal((await order()).length,9);assert.equal(await metrics.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await open();
  await page.setViewportSize({width:320,height:550});
  const geometry=await dialog.evaluate(el=>{
   const box=el.getBoundingClientRect(),button=el.querySelector('.portfolio-tile-close').getBoundingClientRect(),footer=el.querySelector('.portfolio-tile-dialog-footer').getBoundingClientRect(),body=el.querySelector('.portfolio-tile-dialog-body');
   return {inside:box.left>=0&&box.right<=innerWidth+1&&box.top>=0&&box.bottom<=innerHeight+1,close:button.top>=box.top&&button.bottom<=box.bottom,
    bottomSheet:Math.abs(box.bottom-innerHeight)<2&&box.height<=innerHeight*.9+2,footer:footer.top>=box.top&&footer.bottom<=box.bottom,scrollable:body.scrollHeight>body.clientHeight,overflow:el.scrollWidth-el.clientWidth};
  });
  assert(geometry.inside&&geometry.close&&geometry.bottomSheet&&geometry.footer&&geometry.scrollable&&geometry.overflow<=1,JSON.stringify(geometry));
  await dialog.getByRole('button',{name:'Standard wiederherstellen',exact:true}).click();
  assert.equal(await dialog.locator('input:checked').count(),6);
  await apply().click();await dialog.waitFor({state:'detached'});
  await page.setViewportSize({width:1440,height:1000});
  assert.deepEqual(await order(),standard);await assertWealthLayout(stats.locator('.portfolio-wealth'));
  assert.equal(new Set(await metrics.locator(':scope > [data-tile-key]').evaluateAll(nodes=>nodes.map(n=>n.offsetTop))).size,2);
  await page.evaluate(()=>localStorage.setItem('nic-settlement-statistics-v1',JSON.stringify({tiles:['income'],showEstimate:false})));
  await page.reload();await page.getByRole('button',{name:'Statistik',exact:true}).click();
  assert.deepEqual(await order(),standard,'Invalid browser list falls back to original six');
  await open();await apply().click();await dialog.waitFor({state:'detached'});
  assert.equal((await saved()).showEstimate,false,'Legacy preference retained when replacing malformed layout');
  assert.deepEqual((await saved()).tiles,standard);
  assert.deepEqual(errors,[]);
  // A phone keeps only six actual nodes, without forgetting the saved tail.
  const mobileFixture=await fixture(browser,{...devices['iPhone 13'],viewport:{width:390,height:844}});
  const mobile=mobileFixture.page,ms=mobile.locator('#statistik');
  try{
   await mobile.evaluate(order=>localStorage.setItem('nic-settlement-statistics-v1',JSON.stringify({tiles:order,showEstimate:false})),pointerMoved);
   await mobile.reload();await mobile.getByRole('button',{name:'Statistik',exact:true}).tap();
   const mobileOrder=()=>ms.locator('.portfolio-metrics > [data-tile-key]').evaluateAll(nodes=>nodes.map(n=>n.dataset.tileKey));
   assert.deepEqual(await mobileOrder(),pointerMoved.slice(0,6));
   const mobileRows=await ms.locator('.portfolio-metrics > [data-tile-key]').evaluateAll(nodes=>nodes.map(n=>n.offsetTop));
   assert.equal(new Set(mobileRows).size,3,'Six phone tiles form two columns and three rows');
   const mobileIcon=ms.getByRole('button',{name:'Kacheln auswählen',exact:true});
   assert(await mobileIcon.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.parentElement.querySelector('select').getBoundingClientRect();return a.left>=b.right-1&&Math.abs((a.top+a.bottom)/2-(b.top+b.bottom)/2)<2&&a.width>=44&&a.height>=44;}),'Icon remains next to grouping selector on phone');
   assert.equal(await ms.getByRole('button',{name:'Kacheln auswählen',exact:true}).getAttribute('data-selected-count'),'9');
   const mobileGrip=ms.locator('[data-tile-key="'+pointerMoved[0]+'"] .portfolio-tile-grip');
   await mobileGrip.scrollIntoViewIfNeeded();
   const a=await mobileGrip.boundingBox(),b=await ms.locator('[data-tile-key="'+pointerMoved[1]+'"]').boundingBox();
   const beforeScroll=await mobile.evaluate(()=>scrollY);
   const cdp=await mobile.context().newCDPSession(mobile);
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a.x+a.width/2,y:a.y+a.height/2,id:1}]});
   for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+a.width/2+(b.x+b.width/2-a.x-a.width/2)*i/5,y:a.y+a.height/2+(b.y+b.height/2-a.y-a.height/2)*i/5,id:1}]});
   const lifted=ms.locator('.portfolio-tile-dragging');
   assert.equal(await lifted.count(),1,'Touch also lifts the card');
   assert.notEqual(await lifted.evaluate(el=>getComputedStyle(el).boxShadow),'none','Touch shadow is visible');
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.equal(await ms.locator('.portfolio-tile-dragging,.portfolio-tile-target').count(),0,'Touch drop removes drag styling');
   const phoneMoved=[pointerMoved[1],pointerMoved[0],...pointerMoved.slice(2)];
   assert.deepEqual(await mobileOrder(),phoneMoved.slice(0,6));
   assert.deepEqual(await mobile.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-statistics-v1')).tiles),phoneMoved);
   assert.equal(await mobile.evaluate(()=>scrollY),beforeScroll,'Touch grip cannot scroll the page');
   await mobile.setViewportSize({width:844,height:390});
   assert.deepEqual(await mobileOrder(),phoneMoved.slice(0,6));
   assert.deepEqual(mobileFixture.errors,[]);
  }finally{await mobileFixture.page.close();}
 }finally{await page.close();}
 console.log('PASS: tile selector limit, cancel/reset, exact new metrics, no placeholders, persisted order, keyboard/mouse/touch reordering and phone six-card view');
}

async function assertNoFuturePortfolioYears(browser){
 for(const [width,height,phone] of [[1440,900,false],[820,1180,false],[390,844,true],[844,390,true]]){
  const {page,errors}=await fixture(browser,{...(phone?devices['iPhone 13']:{}),viewport:{width,height}},null,false,true,false,false,true);
  try{
   const tab=page.getByRole('button',{name:'Statistik',exact:true});
   await tab.click();
   const check=async expected=>{
    const years=await page.locator('#portfolioYear option').evaluateAll(nodes=>nodes.map(o=>o.value).filter(v=>/^\d{4}$/.test(v)));
    assert.deepEqual(years,expected);
    for(const key of ['From','To'])assert.deepEqual(await page.locator('#portfolioRange'+key+' option').evaluateAll(nodes=>nodes.map(o=>o.value).filter(Boolean)),expected);
   };
   await check(['2026','2025','2024']);
   await page.locator('#portfolioYear').selectOption('latest',{force:true});
   assert.match(await page.locator('.portfolio-status').innerText(),/Letzte gültige Abrechnung je Einheit: 2025/);
   await page.clock.setFixedTime(new Date(2027,0,1,12));
   await page.locator('#portfolioObject').selectOption('one',{force:true});
   await check(['2027','2026','2025','2024']);
   assert.deepEqual(errors,[]);
  }finally{await page.close();}
 }
 console.log('PASS: no future statistic years despite future credit, leases and archive; New Year rollover on all viewports');
}

async function assertPortfolioDropdowns(browser){
  // The actual desktop statistic opens downward at the field, not at a
  // viewport or Shadow-DOM offset (the original report).
  const desktopPicker=await fixture(browser,{viewport:{width:1440,height:900}},null,false,true);
  await desktopPicker.page.getByRole('button',{name:'Statistik',exact:true}).click();
  const yearField=desktopPicker.page.locator('#portfolioYear');
  const desktopPopup=desktopPicker.page.locator('nic-one-tap-options').getByRole('listbox');
  await yearField.click();
  const [df,dm]=await Promise.all([yearField.boundingBox(),desktopPopup.boundingBox()]);
  assert.ok(Math.abs(df.x-dm.x)<=1&&Math.abs(df.width-dm.width)<=1&&Math.abs(df.y+df.height+4-dm.y)<=1);
  await desktopPopup.getByRole('option',{name:'Letzte gültige Abrechnungen',exact:true}).click();
  assert.equal(await yearField.inputValue(),'latest');
  assert.equal(await desktopPopup.count(),0);
  assert.deepEqual(desktopPicker.errors,[]);
  await desktopPicker.page.locator('.tab[data-page="abrechnungen"]').click();
  const desktopArchive=desktopPicker.page.locator('#archiveFilterJahr');
  await desktopArchive.click();
  const desktopArchivePopup=desktopPicker.page.locator('nic-one-tap-options').getByRole('listbox',{name:'Jahr'});
  const [af,am]=await Promise.all([desktopArchive.boundingBox(),desktopArchivePopup.boundingBox()]);
  assert.ok(Math.abs(af.x-am.x)<=1&&Math.abs(af.width-am.width)<=1);
  await desktopArchivePopup.getByRole('option',{name:'2024',exact:true}).click();
  assert.equal(await desktopArchive.inputValue(),'2024');
  await desktopPicker.page.close();

  // Real touch and keyboard interactions still use the same filter value,
  // but no tap is sent to the hidden native select on iOS.
  for(const width of [320,390]){
   const touch=await fixture(browser,{...devices['iPhone 13'],viewport:{width,height:844}},null,true,true);
   const tp=touch.page, stats=tp.locator('#statistik'), year=stats.locator('#portfolioYear');
   await tp.getByRole('button',{name:'Statistik',exact:true}).tap();
   const trigger=stats.getByRole('button',{name:/Betrachtungszeitraum/});
   assert.equal(await year.isVisible(),false);
   assert.match(await trigger.innerText(),/Aktueller Stand/);
   await trigger.tap();
   const menus=tp.locator('nic-one-tap-options');
   const popup=menus.getByRole('listbox',{name:'Betrachtungszeitraum'});
   assert.equal(await popup.count(),1);
   const selected=popup.getByRole('option',{name:'Aktueller Stand'});
   assert.equal(await selected.getAttribute('aria-selected'),'true');
   const [field,menu]=await Promise.all([trigger.boundingBox(),popup.boundingBox()]);
   assert.ok(Math.abs(field.x-menu.x)<=1&&Math.abs(field.width-menu.width)<=1&&Math.abs(field.y+field.height+4-menu.y)<=1,
    'iOS year popup must be as wide as its field');
   await popup.getByRole('option',{name:'Zeitraum wählen',exact:true}).tap();
   const rangeGroup=stats.getByRole('group',{name:'Zeitraum wählen'});
   await rangeGroup.waitFor();
   const [fromBox,toBox,scopeBox,displayBox]=await Promise.all([
    stats.locator('#portfolioRangeFromTrigger').boundingBox(),stats.locator('#portfolioRangeToTrigger').boundingBox(),
    trigger.boundingBox(),stats.locator('#portfolioPeriod').boundingBox()]);
   assert.ok(Math.abs(fromBox.y-toBox.y)<=1&&fromBox.y>=scopeBox.y+scopeBox.height&&fromBox.y+fromBox.height<displayBox.y);
   assert.ok(Math.abs(fromBox.x-scopeBox.x)<=1&&Math.abs(toBox.x+toBox.width-scopeBox.x-scopeBox.width)<=1);
   assert.ok(Math.abs(fromBox.height-scopeBox.height)<=1&&Math.abs(toBox.height-displayBox.height)<=1);
   assert.equal(await stats.getByText('Seit Erwerb',{exact:true}).count(),0);
   for(const [suffix,caption] of [['From','Von Jahr'],['To','Bis Jahr']]){
    const rangeField=stats.locator('#portfolioRange'+suffix);
    const rangeTrigger=stats.getByRole('button',{name:new RegExp(caption)});
    assert.equal(await rangeField.isVisible(),false,'iOS range selects must not open the native system dialog');
    assert.equal(await rangeTrigger.innerText(),caption);
    await rangeTrigger.tap();
    const rangeList=menus.getByRole('listbox',{name:caption});
    const [rangeAnchor,rangeBox]=await Promise.all([rangeTrigger.boundingBox(),rangeList.boundingBox()]);
    assert.ok(Math.abs(rangeAnchor.x-rangeBox.x)<=1&&Math.abs(rangeAnchor.width-rangeBox.width)<=1
      &&Math.abs(rangeAnchor.y+rangeAnchor.height+4-rangeBox.y)<=1);
    const options=await rangeList.getByRole('option').allTextContents();
    assert.ok(options.length>=2&&options.every(value=>/^\d{4}$/.test(value)));
    const value=suffix==='From'?'2024':'2025';
    await rangeList.getByRole('option',{name:value,exact:true}).tap();
    assert.equal(await rangeField.inputValue(),value);
    assert.equal(await rangeTrigger.innerText(),value);
   }
   await trigger.tap();
   const target=popup.getByRole('option',{name:/2025 - Abrechnung unvollständig/});
   assert.equal(await target.locator('.choice-label').textContent(),'2025');
   assert.equal(await target.locator('.billing-status').textContent(),'unvollständig');
   assert.equal(await target.locator('.billing-status').getAttribute('data-status'),'unvollständig');
   await target.tap();
   assert.equal(await year.inputValue(),'2025');
   assert.match(await trigger.innerText(),/2025 - Abrechnung unvollständig/);
   assert.equal(await menus.count(),0);
   await trigger.press('ArrowDown');
   assert.equal(await popup.getByRole('option',{name:/2025 - Abrechnung unvollständig/}).getAttribute('aria-selected'),'true');
   await tp.keyboard.press('Escape');
   assert.equal(await menus.count(),0);
   // The archived settlement filters are dynamic selects without dedicated
   // Statistik triggers. They must automatically use the very same picker.
   const archiveTab=tp.locator('.tab[data-page="abrechnungen"]');
   // Fixed mobile navigation is already inside the visual viewport. The
   // locator tap scrolls again after popover focus restoration, which can
   // calculate an outdated point on the moving document in headless CI.
   // Verify the visible control is the actual hit target, then send a real
   // touchscreen tap at that point (no forced or synthetic DOM click).
   const footerPoint=await archiveTab.evaluate(async button=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const rect=button.getBoundingClientRect();
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const hit=button.getRootNode().elementFromPoint(x,y);
    return {x,y,hit:hit===button||button.contains(hit),inside:y>=0&&y<innerHeight};
   });
   assert.ok(footerPoint.hit&&footerPoint.inside,'Fixed archive tab must be the visible touch target at '+width+'px');
   await tp.touchscreen.tap(footerPoint.x,footerPoint.y);
   await tp.locator('#abrechnungen.active').waitFor();
   await tp.getByRole('button',{name:'Abrechnungen filtern'}).tap();
   for(const [caption,choice,value] of [['Objekt','Musterweg','one'],['Jahr','2024','2024'],['Status','Entwurf','Nicht versendet']]){
    const source=tp.locator('#archiveFilter'+caption);
    const anchor=source.locator('xpath=following-sibling::*[1][@data-nic-dropdown-proxy]');
    await anchor.waitFor();
    assert.equal(await source.getAttribute('aria-hidden'),'true');
    assert.equal(await source.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await source.evaluate(el=>{window.archiveFilterChanges=[];for(const type of ['input','change'])el.addEventListener(type,()=>window.archiveFilterChanges.push(type));});
    await anchor.tap();
    const options=tp.locator('nic-one-tap-options').getByRole('listbox',{name:caption});
    const [field,menu]=await Promise.all([source.boundingBox(),options.boundingBox()]);
    assert.ok(Math.abs(field.x-menu.x)<=1&&Math.abs(field.width-menu.width)<=1,'Archive '+caption+' at '+width);
    const selectedOption=options.getByRole('option',{name:choice,exact:true});
    assert.equal(await selectedOption.evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap');
    await selectedOption.tap();
    assert.equal(await source.inputValue(),value);
    assert.deepEqual(await tp.evaluate(()=>window.archiveFilterChanges),['input','change']);
   }
   await tp.getByRole('button',{name:'Abrechnungen filtern'}).tap();
   await tp.locator('.archive-filter-chip').filter({hasText:'2024'}).tap();
   const yearSource=tp.locator('#archiveFilterJahr');
   await tp.waitForFunction(()=>{const root=document.querySelector('[data-settlement]').shadowRoot;return root.activeElement===root.querySelector('#archiveFilterJahr + [data-nic-dropdown-proxy]');});
   assert.equal(await yearSource.inputValue(),'2024');
   assert.deepEqual(touch.errors,[]);
   await tp.close();
  }

}

(async()=>{
 const browser=await (process.env.TEST_WEBKIT==='1'?webkit:chromium).launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:process.env.TEST_WEBKIT==='1'?[]:['--no-sandbox']});
 try{
  await assertNoFuturePortfolioYears(browser);
  await assertCompactPortfolioTiles(browser);
  await assertTileDragPreview(browser);
  if(process.env.COMPACT_TILES_ONLY==='1')return;
  const retired=await fixture(browser,{viewport:{width:1440,height:900}});
  try{
   const p=retired.page;
   await p.locator('.tabs > [data-page="objekte"]').click();
   await p.locator('#objectOverview').getByRole('button',{name:'Musterweg bearbeiten'}).click();
   assert.equal(await p.locator('#objectDetailPanel').isVisible(),true);
   assert.equal(await p.getByRole('button',{name:'Immobilienwert und Erwerb',exact:true}).count(),0);
   assert.equal(await p.locator('#objectDetailPanel .editor-preparation-actions').isVisible(),true);
   await p.locator('#saveProperty').click();
   const draft=await p.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
   assert.equal(draft.objects.length,2);
   assert.equal(draft.units.length,2);
   assert.ok([...draft.objects,...draft.units].every(record=>['wealthBasis','heating','heatingPeriods'].every(key=>!Object.hasOwn(record,key))));
   assert.ok(!Object.hasOwn(draft.units.find(u=>u.id==='u1'),'tenant'));
   assert.ok(draft.leases.some(lease=>lease.unitId==='u1'&&lease.tenantId==='0'));
   assert.ok(draft.units.find(u=>u.id==='u1').financingProfile);
   await p.locator('#objekte .immobilien-view-switch').getByRole('button',{name:'Einheiten',exact:true}).click();
   await p.getByRole('button',{name:'Wohnung 1 bearbeiten',exact:true}).click();
   assert.equal(await p.locator('#unitEntryCard').isVisible(),true);
   assert.equal(await p.getByRole('button',{name:'Immobilienwert und Erwerb',exact:true}).count(),0);
   assert.equal(await p.locator('#unitEntryCard .editor-preparation-actions').isVisible(),true);
   assert.equal(await p.locator('[data-wealth-basis-editor]').count(),0);
   assert.deepEqual(retired.errors,[]);
  }finally{await retired.page.close();}
  await assertRegionalRentComparison(browser);
  await assertPortfolioInfoDialogs(browser);
  if(process.env.TEST_WEBKIT==='1'){
   await assertPortfolioDropdowns(browser);
   console.log('WebKit: desktop statistics and mobile from/to year menus passed.');
   return;
  }
  const {page,errors}=await fixture(browser,{viewport:{width:1440,height:900}});
  const tab=page.getByRole('button',{name:'Statistik',exact:true});
  const stats=page.locator('#statistik');
  await tab.click();
  await stats.waitFor({state:'visible'});
  assert.match(await stats.locator('.page-head p').innerText(),/Die Statistik basiert auf den vereinbarten Mieten und Vorauszahlungen, nicht auf tatsächlichen Zahlungseingängen/);
  assert.equal(await page.locator('.tabs > .tab:visible').count(),5);
  const captions=stats.locator('.portfolio-filters .field > :is(span,label)');
  assert.deepEqual(await captions.allTextContents(),['Objekt','Betrachtungszeitraum','Darstellung','Ansicht']);
  assert.deepEqual(await captions.evaluateAll(labels=>labels.map(label=>getComputedStyle(label).fontWeight)),['700','700','700','700']);
  assert.equal(await page.locator('#portfolioPeriod option[value="month"]').textContent(),'Monatsdurchschnitt');
  assert.equal(await page.locator('#portfolioYear').inputValue(),'current');
  assert.equal(await page.locator('#portfolioYear option[value="2025"]').textContent(),'2025 - Abrechnung erledigt');
  assert.equal(await page.locator('#portfolioYear option[value="2024"]').textContent(),'2024 - Abrechnung offen');
  await page.locator('#portfolioYear').selectOption('latest');
  assert.match(await stats.locator('.portfolio-status').textContent(),/Letzte gültige Abrechnung je Einheit: 2025/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/2\.540,00/);
  const metrics=stats.locator('.portfolio-metrics');
  assert.doesNotMatch(await metrics.innerText(),/Davon Zuführung zur Rücklage/);
  assert.match(await metrics.textContent(),/Einnahmen gesamt/);
  assert.match(await metrics.textContent(),/Ausgaben gesamt/);
  assert.match(await metrics.textContent(),/20\.040,00/);
  assert.match(await metrics.textContent(),/Ø 1\.670,00/);
  const average=(index)=>metrics.locator('.metric').nth(index).locator('.portfolio-tile-average.mini');
  assert.match(await average(0).innerText(),/^Ø 1\.670,00/);
  assert.match(await average(1).innerText(),/^Ø 211,66/);
  assert.match(await average(2).innerText(),/^Ø 1\.500,00/);
  assert.match(await average(3).innerText(),/^Ø 150,00/);
  assert.match(await average(4).innerText(),/^Ø 1\.308,34/);
  assert.equal(await average(5).count(),0,'no duplicate average for rent per m²');
  assert.match(await metrics.textContent(),/11,54\s*€\/m²/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/1\.800,00/);
  assert.match(await metrics.locator('.metric').nth(4).locator('b').innerText(),/^15\.700,00/);
  assert.doesNotMatch(await metrics.locator('.metric').nth(3).innerText(),/Teilbetrag/);
  const infoButtons=metrics.locator('.metric .portfolio-info-button');
  assert.equal(await infoButtons.count(),6);
  for(let i=0;i<6;i++){
   const trigger=infoButtons.nth(i);
   await trigger.click();
   const help=page.locator('dialog.portfolio-info-dialog');
   await help.waitFor();
   assert.match(await help.innerText(),/Herkunft:/);
   assert.match(await help.innerText(),/Formel:/);
   assert.match(await help.innerText(),/Angezeigter Wert:/);
   assert.equal(await trigger.getAttribute('aria-expanded'),'true');
   await help.getByRole('button',{name:'Schließen',exact:true}).click();
   await help.waitFor({state:'detached'});
   assert.equal(await trigger.getAttribute('aria-expanded'),'false');
  }
  const wealth=stats.locator('.portfolio-wealth');
  await assertWealthLayout(wealth);
  assert.equal(await wealth.locator('.portfolio-wealth-heading p').innerText(),'Gesamtzeitraum · 2025');
  const sameBalance=async()=>assert.equal(await wealth.locator('[data-key="wealthSurplus"] dd').innerText(),
   await metrics.locator('.metric').nth(4).locator('b').innerText());
  await sameBalance();
  assert.equal(await wealth.locator('select,input').count(),0);
  assert.equal(await wealth.getByRole('button',{name:/Schätzung|Erweiterte Vermögensentwicklung/}).count(),0);
  const oldTiles=await metrics.locator('.metric').evaluateAll(nodes=>nodes.map(node=>({
   x:node.offsetLeft,y:node.offsetTop,w:node.offsetWidth
  })));
  assert.equal(new Set(oldTiles.slice(0,3).map(tile=>tile.y)).size,1);
  assert.equal(new Set(oldTiles.slice(3).map(tile=>tile.y)).size,1);
  assert.ok(oldTiles[3].y>oldTiles[0].y);
  await wealth.getByRole('button',{name:'Information: Darlehenstilgung',exact:true}).click();
  const wealthHelp=page.locator('dialog.portfolio-info-dialog');
  assert.match(await wealthHelp.innerText(),/Zeitraum:.*2025/s);
  await wealthHelp.getByRole('button',{name:'Schließen',exact:true}).click();
  const filters=page.locator('#portfolioYear');
  const range=stats.getByRole('group',{name:'Zeitraum wählen'});
  assert.equal(await range.isVisible(),false);
  const displayedBeforeRange=await metrics.locator('.metric b').allTextContents();
  const detailCountBeforeRange=await stats.locator('.portfolio-record > summary').count();
  await filters.selectOption('range');
  assert.deepEqual(await metrics.locator('.metric b').allTextContents(),displayedBeforeRange);
  assert.equal(await stats.locator('.portfolio-record > summary').count(),detailCountBeforeRange);
  assert.match(await stats.locator('.portfolio-status').innerText(),/Wähle ein Startjahr und ein Endjahr/);
  assert.equal(await range.getByRole('combobox',{name:'Von Jahr',exact:true}).inputValue(),'');
  assert.equal(await range.getByRole('combobox',{name:'Bis Jahr',exact:true}).inputValue(),'');
  await range.getByRole('combobox',{name:'Von Jahr',exact:true}).selectOption('2024');
  assert.deepEqual(await metrics.locator('.metric b').allTextContents(),displayedBeforeRange);
  assert.equal(await stats.locator('.portfolio-record > summary').count(),detailCountBeforeRange);
  await range.getByRole('combobox',{name:'Bis Jahr',exact:true}).selectOption('2025');
  assert.match(await stats.locator('.portfolio-status').innerText(),/2024 bis 2025/);
  assert.match(await stats.locator('.portfolio-status').innerText(),/Für frühere Jahre werden nur die Finanzierungsdaten des jeweiligen Jahres berücksichtigt/);
  assert.equal(await wealth.locator('.portfolio-wealth-heading p').innerText(),'Gesamtzeitraum · 2024 bis 2025');
  for(const grouping of ['objects','units']){
   await stats.locator('#portfolioGrouping').selectOption(grouping);
   const detailRows=stats.locator('.portfolio-record');
   const displayedPeriods=[];
   for(const detail of await detailRows.all()){
    await detail.locator(':scope > summary').click();
    const period=await detail.locator(':scope > p').innerText();
    assert.match(period,/^Ausgewerteter Zeitraum: (2024 bis 2025|2025)$/);
    displayedPeriods.push(period);
    await detail.locator(':scope > summary').click();
   }
   assert.ok(displayedPeriods.includes('Ausgewerteter Zeitraum: 2024 bis 2025'));
  }
  await stats.locator('#portfolioGrouping').selectOption('objects');
  // Only an incomplete but calculable cashflow may show the short coverage label.
  // Complete and unavailable values remain unchanged, across every filter and presentation.
  let partialCases=0,completeCases=0;
  for(const mode of ['current','latest','2024','2025','range']){
   await filters.selectOption(mode);
   for(const object of ['','one','two']){
    await stats.locator('#portfolioObject').selectOption(object);
    for(const grouping of ['objects','units']){
     await stats.locator('#portfolioGrouping').selectOption(grouping);
     for(const period of ['year','month']){
      await stats.locator('#portfolioPeriod').selectOption(period);
      const cashflow=metrics.locator('[data-tile-key="afterFinancing"]');
      assert.equal(await cashflow.locator('.portfolio-tile-label').innerText(),'Cashflow');
      const partial=await cashflow.getAttribute('data-metric')==='availableBalance';
      const labels=metrics.locator('.portfolio-cashflow-partial:not([aria-hidden])');
      assert.equal(await labels.count(),partial?1:0,JSON.stringify({mode,object,grouping,period}));
      if(partial){
       partialCases++;
       assert.equal(await cashflow.locator('.portfolio-cashflow-partial').innerText(),'Teilbetrag');
       assert.notEqual(await cashflow.locator('b').innerText(),'n.a.');
       assert.equal(await cashflow.locator('b').evaluate(el=>el.classList.contains('portfolio-positive-cashflow')),false);
       assert.match(await stats.locator('.portfolio-status').innerText(),/Teilbetrag, kein vollständiger Cashflow/);
      }else{
       if(await cashflow.locator('b').innerText()!=='n.a.')completeCases++;
       assert.doesNotMatch((await metrics.allTextContents()).join(' '),/Teilbetr(?:ag|äge)/);
      }
      if(mode==='2025'||mode==='latest')assert.equal(partial,false,'fully covered 2025 fixture');
      if(mode==='current'&&new Date().getFullYear()>2025&&object==='one')assert.equal(partial,true,'current income but no current cost statement');
      assert.doesNotMatch((await stats.locator('.portfolio-record dl').allTextContents()).join(' '),/Teilbetr(?:ag|äge)/);
     }
    }
   }
  }
  assert.ok(partialCases>0&&completeCases>0,'both partial and complete cashflows tested');
  await stats.locator('#portfolioObject').selectOption('');
  await stats.locator('#portfolioGrouping').selectOption('objects');
  await stats.locator('#portfolioPeriod').selectOption('year');
  await filters.selectOption('range');
  await wealth.getByRole('button',{name:'Information: Darlehenstilgung',exact:true}).click();
  assert.match(await wealthHelp.innerText(),/Zeitraum: 2024 bis 2025/);
  await wealthHelp.getByRole('button',{name:'Schließen',exact:true}).click();
  await stats.locator('#portfolioPeriod').selectOption('month');
  assert.equal(await wealth.locator('.portfolio-wealth-heading p').innerText(),'Monatsdurchschnitt · 2024 bis 2025');
  await stats.locator('#portfolioPeriod').selectOption('year');
  assert.equal(await stats.locator('.portfolio-record > summary').count(),2);
  assert.match(await metrics.locator('.metric').nth(2).locator('b').innerText(),/^24\.000,00/);
  assert.match(await average(2).innerText(),/^Ø 1.000,00/);
  await sameBalance();
  assert.equal(await stats.getByText('Seit Erwerb',{exact:true}).count(),0);
  await filters.selectOption('latest');
  assert.equal(await range.isVisible(),false);
  if(process.env.NIC_SCREENSHOT_DIR){
   fs.mkdirSync(process.env.NIC_SCREENSHOT_DIR,{recursive:true});
   await stats.screenshot({path:path.join(process.env.NIC_SCREENSHOT_DIR,'Vermoegensaufbau-Desktop.png')});
  }
  await page.getByRole('button',{name:'Einstellungen öffnen',exact:true}).click();
  const menu=page.locator('.settings-menu');
  await menu.locator('summary').click();
  assert.deepEqual(await menu.locator('[data-section-option]').evaluateAll(nodes=>nodes.map(node=>node.textContent.trim())),['1. Verteilerschlüssel','2. Verteilerschlüssel-Zuordnung','3. Heizen und Warmwasser','4. Vorlagen','5. Logo','6. Datenexport','7. E-Mail-Konfiguration']);
  await menu.getByRole('button',{name:'5. Logo',exact:true}).click();
  await page.getByRole('heading',{name:'5. Logo',exact:true}).waitFor();
  await page.getByRole('button',{name:'Einstellungen schließen',exact:true}).click();
  await page.locator('#portfolioYear').selectOption('latest');
  await sameBalance();
  await page.locator('#portfolioObject').selectOption('one');
  await sameBalance();
  if(await page.locator('#portfolioYear option[value="2026"]').count()){
   await page.locator('#portfolioYear').selectOption('2026');
   const summary=stats.locator('.portfolio-record > summary').filter({hasText:'Musterweg'});
   await summary.click();
   const rest=stats.locator('.portfolio-record[open] .portfolio-detail-list > div').filter({has:page.getByText('Restschuld (geschätzt)',{exact:true})});
   assert.equal(await rest.locator('dt').innerText(),'Restschuld (geschätzt)');
   assert.match(await rest.locator('dd').innerText(),/124\.400,00\s*€\s+Zum 31\.12\.2026/);
   assert.doesNotMatch(await rest.innerText(),/Wohnung 1/);
   await summary.click();
  }
  await page.locator('#portfolioYear').selectOption('2024');
  await sameBalance();
  const historicalTile=metrics.locator('.metric[data-metric="rentPerSqm"]');
  assert.match(await historicalTile.innerText(),/Ø Kaltmiete/);
  assert.match(await historicalTile.locator('b').innerText(),/^8,33\s*€\/m²$/);
  for(const mode of ['latest','current']){
   await page.locator('#portfolioYear').selectOption(mode);
   assert.match(await historicalTile.locator('b').innerText(),mode==='current'&&new Date().getFullYear()>2025?/^12,50\s*€\/m²$/:/^16,67\s*€\/m²$/);
   const detail=stats.locator('.portfolio-record > summary').filter({hasText:'Musterweg'}).locator('xpath=..');
   if(!await detail.evaluate(el=>el.open))await detail.locator(':scope > summary').click();
   const detailRent=detail.locator('.portfolio-detail-list > div').filter({has:page.getByText('Ø Kaltmiete',{exact:true})}).locator('dd');
   assert.equal(await detailRent.innerText(),await historicalTile.locator('b').innerText());
   await detail.locator(':scope > summary').click();
   await historicalTile.locator('.portfolio-info-button').click();
   const rentHelp=page.locator('dialog.portfolio-info-dialog');
   if(mode==='current'&&new Date().getFullYear()>2025)assert.match(await rentHelp.innerText(),/Heute gültige Kaltmiete je m² \(informativ\): 12,50\s*€\/m²/);
   else if(mode==='latest')assert.doesNotMatch(await rentHelp.innerText(),/Heute gültige Kaltmiete/);
   await rentHelp.getByRole('button',{name:'Schließen',exact:true}).click();
  }
  await page.locator('#portfolioYear').selectOption('2024');
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/6\.000,00/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/1\.800,00/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/n\.a\./);
  assert.match(await average(4).innerText(),/^Ø 450,00/);
  assert.match(await stats.textContent(),/Soll-Mieten und erfasste Kosten/);
  assert.doesNotMatch(await stats.textContent(),/keine bestätigten Zahlungseingänge/);
  await page.locator('#portfolioPeriod').selectOption('month');
  await sameBalance();
  assert.match(await historicalTile.locator('b').innerText(),/^8,33\s*€\/m²$/);
  assert.doesNotMatch(await metrics.innerText(),/Ø .+ \/ Monat/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/500,00/);
  assert.match(await stats.locator('.portfolio-metrics').textContent(),/150,00/);
  await page.locator('#portfolioGrouping').selectOption('units');
  await sameBalance();
  await stats.locator('summary').getByText('Musterweg · Wohnung 1',{exact:true}).click();
  assert.equal(await stats.locator('.portfolio-record[open]').count(),1);
  const openRow=stats.locator('.portfolio-record[open]');
  const detailValue=label=>openRow.locator('.portfolio-detail-list > div').filter({has:page.getByText(label,{exact:true})}).locator('dd');
  assert.equal(await detailValue('Heizkostenvorauszahlungen').innerText(),'n.a.');
  assert.match(await detailValue('Einnahmen gesamt').innerText(),/^600,00\s*€$/);
  assert.doesNotMatch(await stats.innerText(),/Einnahmen unvollständig/);
  assert.deepEqual(await openRow.getByRole('heading',{level:3}).allTextContents(),['Vermietung','Abrechnung','Finanzierung','Ergebnis']);
  assert.equal(await openRow.locator('details').count(),0,'metric groups are not nested accordions');
  assert.equal(await openRow.locator('[data-metric="regionalRentPerSqm"] dd').innerText(),'n.a.','Missing postcode never invents a regional rate');
  assert.equal(await openRow.locator('.portfolio-detail-highlight dt').innerText(),'Cashflow bei Vermietung');
  assert.match(await openRow.locator('.portfolio-detail-highlight dd').innerText(),/^350,00\s*€$/);
  assert.match(await openRow.locator('.portfolio-detail-highlight dd').getAttribute('title'),/minus hinterlegte Kreditraten/);
  assert.match(await detailValue('Überschuss vor Finanzierung').innerText(),/^500,00\s*€$/);
  assert.match(await detailValue('Ergebnis vor Tilgung und AfA').innerText(),/^400,00\s*€$/);
  const alignment=await openRow.locator('.portfolio-detail-highlight dd').evaluate(node=>getComputedStyle(node).textAlign);
  assert.match(alignment,/^(end|right)$/);

  assert.equal(await stats.locator('.portfolio-record[open]').getByText('Ganzjährig',{exact:true}).count(),1);
  assert.match(await stats.locator('.portfolio-record[open]').textContent(),/Tilgung.*50,00/);
  await page.setViewportSize({width:820,height:1180});
  assert.equal(await page.locator('.tabs > .tab:visible').count(),5);
  assert.equal(await stats.locator('.portfolio-record[open]').count(),1);
  for (const id of ['kontakte','objekte','einheiten','abrechnung','abrechnungen']){
   if(id==='einheiten')await page.locator('#objekte .immobilien-view-switch').getByRole('button',{name:'Einheiten',exact:true}).click();else await page.locator('.tabs > [data-page="'+id+'"]').click();
   assert.equal(await page.locator('.shell > .page.active').getAttribute('id'),id);
  }
  assert.deepEqual(errors,[]);
  await page.close();

  const limited=await fixture(browser,{...devices['iPhone 13'],viewport:{width:390,height:844}},null,true);
  await limited.page.getByRole('button',{name:'Statistik',exact:true}).click();
  const limitedStats=limited.page.locator('#statistik');
  const yearSelect=limited.page.locator('#portfolioYear');
  await limitedStats.waitFor();
  assert.equal(await limited.page.locator('#portfolioYear').inputValue(),'current');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Musterweg','Parkweg']);
  assert.equal(await yearSelect.locator('option[value="2025"]').textContent(),'2025 - Abrechnung unvollständig');
  await limited.page.locator('#portfolioObject').selectOption('two');
  assert.equal(await yearSelect.locator('option[value="2025"]').textContent(),'2025 - Abrechnung offen');
  await limited.page.locator('#portfolioObject').selectOption('');
  await limitedStats.locator('summary').filter({hasText:'Parkweg'}).tap();
  const rentedArea=limitedStats.locator('.portfolio-record[open] .portfolio-detail-list > div').filter({
   has:limited.page.getByText('Wohnfläche',{exact:true})}).locator('dd');
  assert.match(await rentedArea.innerText(),/^70,00\s*m²$/);
  await limited.page.locator('#portfolioPeriod').selectOption('month');
  assert.match(await rentedArea.innerText(),/^70,00\s*m²$/);
  await limited.page.locator('#portfolioPeriod').selectOption('year');
  await limitedStats.locator('summary').filter({hasText:'Parkweg'}).tap();
  assert.match(await limitedStats.locator('.portfolio-status').innerText(),new Date().getFullYear()>2025?/Einheiten ohne Abrechnung: 2/:/1 Einheit ohne Abrechnung/);
  await limited.page.locator('#portfolioYear').selectOption('latest');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Musterweg']);
  assert.match(await limitedStats.locator('.portfolio-status').innerText(),/Fehlende Heizkosten/);
  const limitedMetrics=limitedStats.locator('.portfolio-metrics');
  assert.match(await limitedMetrics.locator('.metric').nth(0).locator('b').innerText(),/^13\.200,00/);
  assert.match(await limitedMetrics.locator('.metric').nth(1).locator('b').innerText(),/^1\.240,00/);
  assert.doesNotMatch(await limitedMetrics.innerText(),/Teilbetrag/);
  await limited.page.locator('#portfolioObject').selectOption('two');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Parkweg']);
  await limitedStats.locator('.portfolio-record > summary').click();
  const single=limitedStats.locator('.portfolio-record[open]');
  const singleValue=label=>single.locator('.portfolio-detail-list > div').filter({has:limited.page.getByText(label,{exact:true})}).locator('dd');
  assert.match(await singleValue('Einnahmen gesamt').innerText(),/^6\.720,00\s*€$/);
  assert.match(await singleValue('Ø Kaltmiete').innerText(),/^7,14\s*€\/m²$/);
  assert.equal(await singleValue('Ausgaben gesamt').innerText(),'n.a.');
  const supplemental=limitedStats.locator('[data-metric$="-without-statement"]');
  assert.equal(await limited.page.locator('#portfolioGrouping').inputValue(),'objects');
  assert.equal(await supplemental.count(),3);
  assert.match(await singleValue('Überschuss vor Finanzierung').innerText(),/^6\.000,00\s*€$/);
  assert.match(await singleValue('Ergebnis vor Tilgung und AfA').innerText(),/^973,44\s*€$/);
  assert.match(await singleValue('Cashflow bei Vermietung').innerText(),/^-1\.248,24\s*€$/);
  await limited.page.locator('#portfolioGrouping').selectOption('units');
  await limitedStats.locator('summary').getByText('Parkweg · Wohnung 2',{exact:true}).tap();
  assert.equal(await supplemental.count(),3);
  assert.match(await singleValue('Überschuss vor Finanzierung').innerText(),/^6\.000,00\s*€$/);
  assert.match(await singleValue('Ergebnis vor Tilgung und AfA').innerText(),/^973,44\s*€$/);
  assert.match(await singleValue('Cashflow bei Vermietung').innerText(),/^-1\.248,24\s*€$/);
  assert.match(await supplemental.first().locator('dd').getAttribute('title'),/ohne noch nicht abgerechnete Kosten/);
  const latestBalance=limitedMetrics.locator('.metric').nth(4);
  assert.match(await latestBalance.locator('b').innerText(),/^-528,24\s*€$/);
  assert.equal(await latestBalance.locator('.portfolio-tile-label').innerText(),'Cashflow');
  await limited.page.locator('#portfolioPeriod').selectOption('month');
  assert.match(await singleValue('Ergebnis vor Tilgung und AfA').innerText(),/^81,12\s*€$/);
  await limited.page.locator('#portfolioObject').selectOption('');
  assert.equal(await supplemental.count(),0);
  assert.doesNotMatch(await limitedStats.locator('.portfolio-status').innerText(),/Teilbeträge/);
  assert.deepEqual(await yearSelect.locator('option').evaluateAll(options=>options.slice(0,3).map(o=>o.textContent)),
   ['Aktueller Stand','Letzte gültige Abrechnungen','Zeitraum wählen']);
  await limited.page.locator('#portfolioPeriod').selectOption('year');
  await yearSelect.selectOption('2024');
  assert.equal(await limitedMetrics.locator('.metric').nth(1).locator('b').innerText(),'n.a.');
  assert.match(await limitedMetrics.locator('.metric').nth(4).locator('b').innerText(),/^-1\.848,24\s*€$/);
  assert.match(await limitedStats.locator('.portfolio-status').innerText(),/Die angezeigten Summen und der Cashflow bei Vermietung basieren (?:daher )?auf den verfügbaren Angaben/);
  await yearSelect.selectOption('current');
  await limited.page.locator('#portfolioGrouping').selectOption('objects');
  await limited.page.locator('#portfolioPeriod').selectOption('year');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Musterweg','Parkweg']);
  assert.match(await limitedStats.locator('.portfolio-status').innerText(),new Date().getFullYear()>2025?/Einheiten ohne Abrechnung: 2/:/1 Einheit ohne Abrechnung/);
  assert.match(await limitedMetrics.locator('.metric').nth(0).locator('b').innerText(),new Date().getFullYear()>2025?/^6\.720,00/:/^19\.920,00/);
  assert.equal(await limitedMetrics.locator('[data-metric="availableBalance"] .portfolio-cashflow-partial').innerText(),'Teilbetrag');
  const currentStatus=await limitedStats.locator('.portfolio-status').innerText();
  assert.match(currentStatus,/Daten (?:können )?teilweise unvollständig sein/);
  assert.match(currentStatus,new RegExp("Aktueller Stand: "+new Date().getFullYear()));
  assert.match(currentStatus,/nicht abgerechnete Kosten fehlen im Saldo/);
  assert.match(currentStatus,/Soll-Prognose für das gesamte Kalenderjahr/);
  assert.match(currentStatus,/Teilbetrag, kein vollständiger Cashflow/);
  assert.match(currentStatus,/Die angezeigten Summen und der Cashflow bei Vermietung basieren (?:daher )?auf den verfügbaren Angaben/);
  assert.doesNotMatch(currentStatus,/nicht als 0/);
  await limited.page.locator('#portfolioPeriod').selectOption('month');
  assert.equal(await limitedMetrics.locator('[data-metric="availableBalance"] .portfolio-cashflow-partial').innerText(),'Teilbetrag');
  const balanceTile=limitedMetrics.locator('.metric').nth(4);
  assert.match(await balanceTile.innerText(),new Date().getFullYear()>2025?/Cashflow\s*-194,02\s*€/:/Cashflow\s*802,65\s*€/);
  await balanceTile.locator('.portfolio-info-button').tap();
  const balanceHelp=limited.page.locator('dialog.portfolio-info-dialog');
  assert.match(await balanceHelp.innerText(),/Fehlende Beträge sind nicht enthalten/);
  assert.match(await balanceHelp.innerText(),/keine bestätigten Zahlungseingänge/);
  assert.equal(await balanceTile.locator('b').evaluate(el=>el.classList.contains('portfolio-positive-cashflow')),false);
  await balanceHelp.getByRole('button',{name:'Schließen',exact:true}).tap();
  await limited.page.locator('#portfolioPeriod').selectOption('year');
  assert.match(await limitedMetrics.locator('.metric').nth(3).locator('b').innerText(),/^9\.048,24/);
  assert.match(await balanceTile.locator('b').innerText(),new Date().getFullYear()>2025?/^-2\.328,24\s*€$/:/^9\.631,76\s*€$/);
  assert.match(await balanceTile.innerText(),new Date().getFullYear()>2025?/Ø -194,02/:/Ø 802,65/);
  await limitedStats.locator('.portfolio-record > summary').filter({hasText:'Parkweg'}).tap();
  assert.equal(await singleValue('Ausgaben gesamt').innerText(),'n.a.');
  assert.match(await singleValue('Überschuss vor Finanzierung').innerText(),/^6\.000,00\s*€$/);
  assert.match(await singleValue('Ergebnis vor Tilgung und AfA').innerText(),/^973,44\s*€$/);
  assert.match(await singleValue('Cashflow bei Vermietung').innerText(),/^-1\.248,24\s*€$/);
  await limited.page.locator('#portfolioGrouping').selectOption('units');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Musterweg · Wohnung 1','Parkweg · Wohnung 2']);
  await yearSelect.selectOption('latest');
  assert.deepEqual(await limitedStats.locator('.portfolio-record > summary').allTextContents(),['Musterweg · Wohnung 1']);
  assert.deepEqual(limited.errors,[]);
  await limited.page.close();

  if(new Date().getFullYear()>2025){
   const year=String(new Date().getFullYear());
   const mixedFixture=await fixture(browser,{viewport:{width:1440,height:900}},null,false,false,false,true);
   const mp=mixedFixture.page,ms=mp.locator('#statistik');
   await mp.getByRole('button',{name:'Statistik',exact:true}).click();
   assert.match(await ms.locator('.portfolio-status').innerText(),new RegExp('Aktueller Stand: '+year));
   assert.match(await ms.locator('.portfolio-status').innerText(),/1 Einheit ohne Abrechnung/);
   assert.match(await ms.locator('.portfolio-status').innerText(),/1 Einheit teilweise abgerechnet/);
   assert.deepEqual(await ms.locator('.portfolio-record > summary').allTextContents(),['Musterweg','Parkweg']);
   for(const detail of await ms.locator('.portfolio-record').all()){
    await detail.locator(':scope > summary').click();
    assert.equal(await detail.locator(':scope > p').innerText(),'Ausgewerteter Zeitraum: '+year);
   }
   assert.match(await ms.locator('.metric[data-metric="income"] b').innerText(),/^10\.320,00/);
   assert.match(await ms.locator('.metric[data-metric="expenses"] b').innerText(),/^1\.000,00/);
   assert.equal(await ms.locator('.portfolio-wealth-heading p').innerText(),'Gesamtzeitraum · '+year);
   await ms.locator('#portfolioYear').selectOption('latest');
   assert.match(await ms.locator('.portfolio-status').innerText(),new RegExp('Letzte gültige Abrechnung je Einheit: 2025.*'+year));
   assert.deepEqual(await ms.locator('.portfolio-record > summary').allTextContents(),['Musterweg','Parkweg']);
   assert.deepEqual(mixedFixture.errors,[]);
   await mp.close();
  }
  await assertPortfolioDropdowns(browser);
  await assertPortfolioTileCustomization(browser);

  const phone=await fixture(browser,{...devices['iPhone 13'],viewport:{width:390,height:844}});
  const mobile=phone.page,foot=mobile.locator('.tabs'),mobileStats=mobile.locator('#statistik'),mobileTab=mobile.getByRole('button',{name:'Statistik',exact:true});
  await mobileTab.waitFor();
  assert.equal(await foot.locator('> button:visible').count(),4);
  assert.equal(await mobile.locator('.settlement-exit > .portfolio-tab + .settings-gear').count(),1);
  assert.equal(await mobileTab.locator('.settlement-menu-label').isVisible(),false);
  await mobileTab.tap();
  await mobileStats.waitFor();
  assert.equal(await mobile.locator('#portfolioYear').inputValue(),'current');
  await mobile.locator('#portfolioYear').selectOption('2025');
  assert.equal(await mobileStats.locator('.portfolio-filters .field > :is(span,label)').first().evaluate(label=>getComputedStyle(label).fontWeight),'700');
  await mobile.locator('#portfolioObject').selectOption('one');
  await mobile.locator('#portfolioGrouping').selectOption('units');
  await mobileStats.locator('summary').getByText('Musterweg · Wohnung 1',{exact:true}).tap();
  const reserveLine=mobileStats.locator('.portfolio-detail-list > div').filter({has:mobile.getByText('Davon Zuführung zur Rücklage',{exact:true})});
  assert.match(await reserveLine.locator('dd').innerText(),/240,00/);
  await mobile.locator('#portfolioPeriod').selectOption('month');
  assert.match(await reserveLine.locator('dd').innerText(),/20,00/);
  await mobile.locator('#portfolioPeriod').selectOption('year');
  await mobile.locator('#portfolioObject').selectOption('');
  await mobile.locator('#portfolioGrouping').selectOption('objects');
  assert.equal(await mobileTab.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  assert.equal(await mobileTab.evaluate(el=>getComputedStyle(el).webkitTapHighlightColor),'rgba(0, 0, 0, 0)');
  const mobileInfo=mobileStats.locator('.portfolio-info-button').first();
  await mobileInfo.tap();
  const mobileHelp=mobile.locator('dialog.portfolio-info-dialog');
  await mobileHelp.waitFor();
  assert(await mobileHelp.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;}),'info dialog fits portrait viewport');
  await mobile.keyboard.press('Escape');
  await mobileHelp.waitFor({state:'detached'});
  await mobile.locator('#portfolioYear').selectOption('2024');
  await mobile.keyboard.press('Tab');
  await mobileTab.focus();
  assert.equal(await mobileTab.evaluate(el=>el.matches(':focus-visible')),true);
  await mobile.setViewportSize({width:844,height:390});
  await foot.locator('> [data-page="statistik"]:visible').waitFor();
  assert.equal(await foot.locator('> button:visible').count(),5);
  assert.equal(await mobileTab.getAttribute('aria-current'),'page');
  assert.equal(await mobileTab.evaluate(el=>el.getRootNode().activeElement===el),true);
  assert.equal(await mobile.locator('#portfolioYear').inputValue(),'2024');
  await mobile.setViewportSize({width:590,height:360});
  await mobile.locator('.settlement-exit > .portfolio-tab:visible').waitFor();
  assert.equal(await foot.locator('> button:visible').count(),4);
  await mobile.setViewportSize({width:320,height:680});
  assert.equal(await mobileStats.isVisible(),true);
  await mobileTab.waitFor();
  assert.equal(await foot.locator('> button:visible').count(),4);
  // Exercise different system font metrics too, without changing production font sizes.
  await foot.evaluate(nav=>{
   for(const label of nav.querySelectorAll('.settlement-menu-label,.settlement-phone-label'))
    label.style.letterSpacing='.35px';
  });
  const overflowing=await foot.evaluate(nav=>[...nav.children]
   .filter(button=>button.scrollWidth>button.clientWidth+1)
   .map(button=>[button.dataset.page,button.scrollWidth,button.clientWidth]));
  assert.deepEqual(overflowing,[],'Fußnavigation muss im 320-px-Hochformat ohne Textüberlauf passen');
  assert.deepEqual(phone.errors,[]);
  await mobile.close();

  const blocked=await fixture(browser,{viewport:{width:1440,height:900}},{statistics:'hidden'});
  const blockedTab=blocked.page.locator('.portfolio-tab');
  assert.equal(await blockedTab.isVisible(),true,'Deactivated App features stay visible');
  assert.equal(await blockedTab.getAttribute('aria-disabled'),'true','Deactivated statistics is not actionable');
  assert.equal(await blockedTab.getAttribute('data-access-blocked'),'true');
  assert.equal(await blockedTab.evaluate(button=>getComputedStyle(button).opacity),'0.5','Deactivated statistics is greyed out');
  await blockedTab.evaluate(button=>button.click());
  assert.equal(await blocked.page.locator('#statistik').isVisible(),false);
  await blocked.page.close();
  const archiveFixture=await fixture(browser,{...devices['iPhone 13'],viewport:{width:390,height:844}});
  const archivePage=archiveFixture.page;
  const archive=archivePage.locator('#settlementArchive');
  const heading=archive.getByRole('heading',{name:'Gespeicherte Abrechnungen',exact:true});
  const toggle=archive.getByRole('button',{name:'Abrechnungen filtern',exact:true});
  const filterYear=archive.getByLabel('Jahr',{exact:true});
  const topPosition=element=>{
   const rect=element.getBoundingClientRect(), page=element.closest('.page').getBoundingClientRect();
   const style=getComputedStyle(element);
   return [style.fontSize,style.lineHeight,rect.x-page.x,rect.y-page.y];
  };
  for(const [width,height,compact] of [[320,680,true],[390,844,true],[844,390,false],[820,1180,false],[1440,900,false]]){
   await archivePage.setViewportSize({width,height});
   await archivePage.locator('.tab[data-page="kontakte"]').click();
   const contacts=archivePage.locator('#kontakte > .page-head h2');
   await contacts.waitFor();
   const contactPosition=await contacts.evaluate(topPosition);
   await archivePage.locator('.tab[data-page="abrechnungen"]').click();
   await heading.waitFor();
   assert.deepEqual(await heading.evaluate(topPosition),contactPosition,'Archive heading matches Contacts at '+width+'px');
   assert.equal(await toggle.isVisible(),compact);
   assert.equal(await filterYear.isVisible(),!compact);
   if(!compact)continue;
   const checkFilterGeometry=()=>archive.locator('.archive-filter-toolbar').evaluate(bar=>{
    const rect=bar.getBoundingClientRect(), button=bar.querySelector('.archive-filter-toggle').getBoundingClientRect();
    const chips=[...bar.querySelectorAll('.archive-filter-chip')].map(e=>e.getBoundingClientRect());
    return chips.length===3&&chips.every(chip=>chip.width>0&&chip.left>=rect.left-1&&chip.right<=button.left+1&&Math.abs((chip.top+chip.bottom-button.top-button.bottom)/2)<=1)&&
     Math.abs(button.right-rect.right)<=1&&bar.scrollWidth<=bar.clientWidth+1;
   });
   assert.equal(await checkFilterGeometry(),true,'Filter button and chips share a single row at '+width+'px');
   await toggle.click();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert.equal(await filterYear.isVisible(),true);
   assert.equal(await checkFilterGeometry(),true);
   await filterYear.selectOption('2024');
   await toggle.click();
   assert.equal(await filterYear.isVisible(),false);
   const yearChip=archive.locator('.archive-filter-summary').getByRole('button',{name:'2024',exact:true});
   await yearChip.click();
   assert.equal(await toggle.getAttribute('aria-expanded'),'true');
   assert.equal(await filterYear.inputValue(),'2024');
   assert.equal(await filterYear.evaluate(el=>el.getRootNode().activeElement===el),true);
   await toggle.click();
  }
  for(const [width,height] of [[320,740],[390,844],[844,390],[768,1024],[900,1080]]){
   const responsive=await fixture(browser,{...(width<900?devices['iPhone 13']:{}),viewport:{width,height}});
   const view=responsive.page.locator('#statistik');
   const statsButton=responsive.page.getByRole('button',{name:'Statistik',exact:true});
   if(!await statsButton.isVisible())await responsive.page.locator('.settlement-page-menu summary').click();
   await statsButton.click();
   await view.locator('#portfolioYear').selectOption('2025');
   await assertWealthLayout(view.locator('.portfolio-wealth'));
   assert.equal(await view.getByRole('button',{name:/Schätzung|Erweiterte Vermögensentwicklung/}).count(),0);
   assert.equal(await view.locator('.portfolio-wealth-panels').evaluate(element=>element.scrollWidth<=element.clientWidth+1),true);
   if(width===390&&process.env.NIC_SCREENSHOT_DIR)
    await view.screenshot({path:path.join(process.env.NIC_SCREENSHOT_DIR,'Vermoegensaufbau-Mobil.png')});
   if(width===390){
    await responsive.page.getByRole('button',{name:'Einstellungen öffnen',exact:true}).click();
    await responsive.page.locator('.settings-menu summary').click();
    await responsive.page.getByRole('button',{name:'5. Logo',exact:true}).click();
    await responsive.page.getByRole('heading',{name:'5. Logo',exact:true}).waitFor();
    if(process.env.NIC_SCREENSHOT_DIR)
     await responsive.page.locator('.settings-dialog').screenshot({path:path.join(process.env.NIC_SCREENSHOT_DIR,'Einstellungen-Mobil.png')});
   }
   assert.deepEqual(responsive.errors,[]);await responsive.page.close();
  }
  assert.deepEqual(archiveFixture.errors,[]);
  await archivePage.close();
  const subletFixture=await fixture(browser,{viewport:{width:1440,height:900}},null,false,false,true);
  const sp=subletFixture.page,ss=sp.locator('#statistik');
  await sp.getByRole('button',{name:'Statistik',exact:true}).click();
  await ss.locator('#portfolioObject').selectOption('one');
  const metric=key=>ss.locator('.metric[data-metric="'+key+'"] b');
  const money=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(n);
  const value=async(key,expected)=>assert.equal((await metric(key).innerText()).replace(/\s/g,''),expected.replace(/\s/g,''));
  await ss.locator('#portfolioYear').selectOption('2025');
  await value('rentPerSqm',money(25.42)+'/m²');
  await value('coldRent',money(18300));
  await value('income',money(19620));
  const balance=ss.locator('.metric[data-metric="afterFinancing"] b,.metric[data-metric="availableBalance"] b');
  assert.equal((await balance.innerText()).replace(/\s/g,''),money(16580).replace(/\s/g,''));
  assert.equal((await ss.locator('.wealth-hero b').innerText()).replace(/\s/g,''),money(17180).replace(/\s/g,''));
  await ss.locator('#portfolioPeriod').selectOption('month');
  await value('rentPerSqm',money(25.42)+'/m²');
  await value('coldRent',money(1525));
  if(new Date().getFullYear()>2025){
   await ss.locator('#portfolioYear').selectOption(String(new Date().getFullYear()));
   await value('rentPerSqm',money(24)+'/m²');
   await value('coldRent',money(1440));
   await value('income',money(1550));
  }
  for(const mode of ['latest','current']){
   await ss.locator('#portfolioYear').selectOption(mode);
   await value('rentPerSqm',money(mode==='current'&&new Date().getFullYear()>2025?24:25.42)+'/m²');
   const summary=ss.locator('.portfolio-record > summary').filter({hasText:'Musterweg'});
   await summary.click();
   const detail=ss.locator('.portfolio-record[open] .portfolio-detail-list > div').filter({has:sp.getByText('Ø Kaltmiete',{exact:true})}).locator('dd');
   assert.equal(await detail.innerText(),await metric('rentPerSqm').innerText());
   await summary.click();
  }
  await ss.locator('#portfolioObject').selectOption('');
  await ss.locator('#portfolioYear').selectOption('latest');
  await value('rentPerSqm',money(15.58)+'/m²');
  assert.deepEqual(subletFixture.errors,[]);
  await sp.close();
  console.log('PASS: selected year and current rent per m², cashflow and wealth contain short-term surplus exactly once.');
  console.log('Settlement statistics and archive header/filters verified across desktop, tablet and phone layouts.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
