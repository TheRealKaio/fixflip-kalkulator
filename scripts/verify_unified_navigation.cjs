const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
async function checkAbcClose(popup){
 const close=popup.locator('.nic-abc-context-close');
 const style=()=>close.evaluate(el=>{
  const c=getComputedStyle(el),before=getComputedStyle(el,'::before'),after=getComputedStyle(el,'::after');
  return {background:c.backgroundColor,border:c.borderTopWidth,shadow:c.boxShadow,outline:c.outlineStyle,decoration:c.textDecorationLine,color:c.color,pseudo:[before.content,after.content]};
 });
 const expected={background:'rgba(0, 0, 0, 0)',border:'0px',shadow:'none',outline:'none',decoration:'none',color:'rgb(0, 0, 0)',pseudo:['none','none']};
 assert.deepEqual(await style(),expected,'Automatically focused ABC close is plain');
 await close.hover();assert.deepEqual(await style(),expected,'Hovered ABC close is plain');
 await close.focus();assert.deepEqual(await style(),expected,'Focused ABC close is plain');
 const r=await close.boundingBox();assert(r&&r.width>=44&&r.height>=44,'ABC close has a 44px touch target: '+JSON.stringify(r));
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM});
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=700}),errors=[];
  page.on('pageerror',e=>{const details=e.stack||e.message;errors.push(details);console.error('BROWSER PAGE ERROR '+width+' '+page.url()+'\\n'+details);});
  let releaseInitialSettings,settingsRequestCount=0,resolveSettingsRequested;
  const settingsArrival=new Promise(resolve=>{releaseInitialSettings=resolve;});
  const settingsRequested=new Promise(resolve=>{resolveSettingsRequested=resolve;});
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
   // The STRATO API is cross-origin in this local browser test. Simulate its
   // credentialed CORS response and preflight, otherwise the browser silently
   // rejects the response and the application falls back to bundled 16px settings.
   const cors={'access-control-allow-origin':'http://localhost','access-control-allow-credentials':'true','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'X-NIC-Request, X-NIC-CSRF, Content-Type'};
   if(u.hostname!=='localhost'&&route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   if(u.href==='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'){
    return route.fulfill({path:require.resolve('pdf-lib/dist/pdf-lib.min.js'),contentType:'application/javascript'});
   }
   if(u.href.startsWith('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/')){
    const dir=path.join(path.dirname(require.resolve('pdfjs-dist/package.json')),'build');
    return route.fulfill({path:path.join(dir,path.basename(u.pathname)),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
   }
   if(u.hostname!=='localhost'&&route.request().resourceType()==='script')return route.fulfill({contentType:'application/javascript',body:'',headers:cors});
   if(u.hostname!=='localhost'&&u.searchParams.get('r')==='settings'){
    settingsRequestCount++;
    resolveSettingsRequested();
    await settingsArrival;
    const settings=JSON.parse(JSON.stringify(require('../assets/site-settings.json')));
    settings.layout.bodySize=20;settings.layout.h1=30;
    settings.company.email='layout-test@example.com';
    return route.fulfill({status:200,json:{user:null,settings,csrf:'test'},headers:cors});
   }
   if(u.hostname!=='localhost')return route.fulfill({status:200,json:{user:null,settings:require('../assets/site-settings.json'),csrf:'test'},headers:cors});
   let name=u.pathname;if(name.endsWith('/'))name+='index.html';
   const file=path.join(process.cwd(),'_site',name);
   if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
   await route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'})[path.extname(file)]||'text/plain'});
  });
  await page.addInitScript(()=>{
   if(!['/','/preise/','/warum-immocheck/','/nebenkostenabrechnung/'].includes(location.pathname))return;
   localStorage.setItem('ff_dealType','own');
   window.homeHeaderWrites=[];
   new MutationObserver(records=>{
    for(const record of records)if(record.target.id==='heroTitle'){
     for(const node of record.addedNodes)if(node.textContent.trim())window.homeHeaderWrites.push(node.textContent.trim());
    }
   }).observe(document,{childList:true,subtree:true});
  });
  await page.goto('http://localhost/',{waitUntil:'domcontentloaded'});
  await Promise.race([settingsRequested,new Promise((_,reject)=>setTimeout(()=>reject(new Error('The browser did not request cloud settings before the first reveal')),10000))]);
  assert.equal(await page.locator('.app').evaluate(el=>getComputedStyle(el).visibility),'hidden','App must not display the bundled intermediate layout while published settings are pending');
  releaseInitialSettings();
  await page.locator('.app').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady==='ready');
  const initialState=await page.evaluate(()=>({bodySize:NICSettings.current?.layout.bodySize,ready:NICSettings.ready,published:NICSettings.published?.layout.bodySize,remoteEnabled:NICAccess?.enabled,bootstrap:!!document.getElementById('nic-published-settings'),state:document.documentElement.dataset.nicLayoutReady}));
  assert.equal(initialState.bodySize,20,'Published typography must be applied before reveal: '+JSON.stringify({initialState,settingsRequestCount}));
  assert.equal(await page.locator('#nicFooterEmail').textContent(),'layout-test@example.com','Footer must be populated before reveal');
  const firstVisible=await page.locator('.app').evaluate(app=>['.nic-brand-bar','.hero','.footer-note'].map(selector=>{const r=app.querySelector(selector).getBoundingClientRect();return {height:r.height,top:r.top};}));
  await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
  await page.waitForFunction(()=>document.body.dataset.calculator==='home');
  assert.deepEqual(await page.locator('.app').evaluate(app=>['.nic-brand-bar','.hero','.footer-note'].map(selector=>{const r=app.querySelector(selector).getBoundingClientRect();return {height:r.height,top:r.top};})),firstVisible,'Header/footer areas must remain stable after the first visible layout');
  const homeHeading=await page.locator('#heroTitle').innerText();
  assert((await page.evaluate(()=>window.homeHeaderWrites)).every(title=>title===homeHeading),'Calculator startup must never overwrite the homepage heading');
  assert.equal(await page.evaluate(()=>NICCalculators.active),'home','Homepage uses the shared route controller');
  const demoNotice=page.getByRole('button',{name:'Demo-Modus',exact:true});
  const noDemoNotice=async()=>{
   await demoNotice.waitFor({state:'hidden'});
   assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('nic-demo-fixed')),false,'No demo footer spacing outside settlement');
  };
  await page.waitForFunction(()=>window.NICDemo?.active);
  await noDemoNotice();
  assert.equal(await page.locator('script:not([src])').evaluateAll(nodes=>nodes.some(node=>node.textContent.includes('Explicit calculator URLs keep their'))),false,'Superseded calculator startup is removed from the final page');
  assert.equal(await page.locator('#nic-home-intro').evaluate(el=>el.parentElement.matches('.app>main.section')),true,'Homepage uses the shared content container');
  assert.equal(new URL(page.url()).pathname,'/','Bare domain must stay on the homepage');
  assert.equal(await page.locator('#nic-home-intro .nic-home-group').count(),0,'Retired homepage navigation is absent');
  assert(await page.locator('#nic-home-intro .nic-home-copy').isVisible());
  assert.equal(await page.locator('[data-home-title]').innerText(),require('../assets/site-settings.json').content.welcome.title);
  assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Shared dropdown is the homepage navigation');
  assert.equal(homeHeading,require('../assets/site-settings.json').meta.website.homeTitle);
  if(width<=700){
   // Real touchscreen input through the one shared touch adapter; test both
   // regular light-DOM buttons and the composed event from a shadow root.
   const checkTouch=async(shadow)=>{
    await page.evaluate(shadow=>{
     const host=document.createElement('div');host.id='nicFeedbackProbe';
     Object.assign(host.style,{position:'fixed',bottom:'100px',left:'20px',zIndex:'2147483600'});
     document.body.append(host);const root=shadow?host.attachShadow({mode:'open'}):host;
     if(shadow){const style=document.createElement('style');style.textContent=window.NICSettings.buttonInteractionCss;root.append(style);}
     const button=document.createElement('button');button.textContent='Feedback-Prüfung';button.style.cssText='width:180px;height:44px;background:white;color:black';root.append(button);
    },shadow);
    const probe=page.locator('#nicFeedbackProbe button');
    const normal=await probe.boundingBox();const normalFilter=await probe.evaluate(el=>getComputedStyle(el).filter);
    await page.touchscreen.tap(normal.x+normal.width/2,normal.y+normal.height/2);
    await page.waitForFunction(shadow=>{const host=document.querySelector('#nicFeedbackProbe');const el=(shadow?host.shadowRoot:host).querySelector('button');return el.classList.contains('nic-touch-feedback')&&getComputedStyle(el).filter.startsWith('brightness(');},shadow,{timeout:1500});
    assert.deepEqual(await probe.boundingBox(),normal,'Touch feedback does not move or resize the button');
    await page.waitForFunction(shadow=>{const host=document.querySelector('#nicFeedbackProbe');return !(shadow?host.shadowRoot:host).querySelector('button').classList.contains('nic-touch-feedback');},shadow);
    await page.waitForTimeout(170);assert.equal(await probe.evaluate(el=>getComputedStyle(el).filter),normalFilter,'Touch feedback clears completely');
    await page.locator('#nicFeedbackProbe').evaluate(el=>el.remove());
   };
   await checkTouch(false);await checkTouch(true);
  }
  for(const key of ['budget','finance','own','rent','flip']){
   await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
   await page.waitForFunction(k=>document.body.dataset.calculator===k,key);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   if(['budget','own','flip'].includes(key))assert.equal(await page.evaluate(()=>currentDealType()),key,'Homepage selection retains actual calculation mode after header measurement');
   assert.equal(await page.locator('#nic-home-intro').isVisible(),false);
   await noDemoNotice();
   await page.goBack();
   await page.waitForFunction(()=>document.body.dataset.calculator==='home');
   assert(await page.locator('#nic-home-intro').isVisible());
   assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Dropdown survives return to homepage');
   assert.equal(await page.locator('#heroTitle').innerText(),homeHeading);
  }
  await page.reload();
  await page.waitForFunction(()=>document.body.dataset.calculator==='home');
  assert.equal(new URL(page.url()).pathname,'/','Remembered calculator must not redirect home');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Homepage overflows horizontally');
  await page.goto('http://localhost/budget/');
  await page.waitForFunction(()=>window.NICCalculatorNavigation&&window.NICSettings.current);
  await page.waitForFunction(()=>window.NICCalculators?.active==='budget'&&document.body.dataset.calculator==='budget');
  assert.equal(await page.locator('.deal-type-card .nic-abc-term').count(),0,'Immobilien ABC must not turn navigation terms into help buttons');
  await page.waitForFunction(()=>window.NICReferenceInterest?.rate===4.09);
  if(width<=700){
   try{await page.locator('#nicMobileCalculatorTrigger').waitFor({state:'visible',timeout:10000});}
   catch(error){
    const diagnostic=await page.evaluate(()=>{
     const menu=document.querySelector('.deal-type-card'),picker=document.getElementById('nicMobileCalculatorSelect');
     return {route:location.pathname,active:window.NICCalculators?.active,htmlCalculator:document.documentElement.dataset.calculator,
      bodyCalculator:document.body.dataset.calculator,bodyClasses:document.body.className,
      menuParent:menu?.parentElement?.className,menuClass:menu?.className,menuHidden:menu?.hidden,
      menuDisplay:menu?getComputedStyle(menu).display:null,pickerFound:!!picker,pickerDisplay:picker?getComputedStyle(picker).display:null,
      compactDisplay:picker?.parentElement?getComputedStyle(picker.parentElement).display:null,media:matchMedia('(max-width:700px) and (orientation:portrait)').matches};
    });
    throw new Error('Portrait menu not visible after route initialization: '+JSON.stringify(diagnostic)+'; '+error.message);
   }
  }
  assert.equal(await page.locator('.deal-type-card').count(),1,'Exactly one shared calculator menu exists on the calculator route');
  if(width<=700){
   const picker=page.locator('#nicMobileCalculatorSelect');
   assert.deepEqual(await picker.locator('option:not([disabled])').evaluateAll(nodes=>nodes.map(node=>node.value)),['budget','own','rent','flip','finance','settlement'],'Mieter-Abrechnung is the final selectable mobile option');
   const corners=await picker.evaluate(el=>{const style=getComputedStyle(el);return [style.borderTopLeftRadius,style.borderTopRightRadius,style.borderBottomRightRadius,style.borderBottomLeftRadius].map(parseFloat);});
   assert(corners.every(value=>value>0),'All four dropdown corners inherit a positive layout radius');
  }
  assert.deepEqual(errors,[], 'Page initialization must complete without JavaScript errors');
  const origin=await page.evaluate(()=>performance.timeOrigin);
  assert.equal(await page.locator('script[src*="calculator-finance"]').count(),0,'Finance must use the shared controller bundle');
  assert.equal(await page.evaluate(()=>typeof window.NICFinanceModule),'undefined','No second finance bootstrap');
  for(const key of ['finance','own','rent','flip','budget','finance']){
   await page.locator('#nicMobileCalculatorTrigger').click();
   await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
   await page.waitForFunction(k=>window.NICCalculators?.active===k,key);
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   if(['budget','own','flip'].includes(key))assert.equal(await page.evaluate(()=>currentDealType()),key,'Menu selection retains actual calculation mode after header measurement');
   if(width<=700)assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),key,'Portrait dropdown reflects active calculator');
   const stickyGap=await page.locator('.nic-actions-above-footer').evaluate(el=>({position:getComputedStyle(el).position,bottom:getComputedStyle(el).bottom}));
   assert.equal(stickyGap.position,width<=700?'fixed':'sticky','Calculator action row uses the expected viewport positioning');
   assert.equal(stickyGap.bottom,'5px','Sticky calculator action row stays five pixels above the viewport edge');
   assert.equal(await page.evaluate(()=>performance.timeOrigin),origin,'calculator changes must keep same document');
   assert.equal(await page.locator('.deal-type-card:visible').count(),0,'Legacy calculator state carrier is not displayed');
   await page.waitForFunction(()=>[...document.querySelectorAll('.app>main input[placeholder],.app>main textarea[placeholder]')].every(field=>field.closest('#ownBudgetTransferCard')||field.matches('[data-nic-location] input[autocomplete="postal-code"]')));
   if(key==='finance')await page.waitForFunction(()=>{const host=document.getElementById('nicFinanceModule');return !host.shadowRoot&&!host.querySelector('input[placeholder],textarea[placeholder]')});

   const {headerTitle,headerDescription}=await page.evaluate(k=>NICSettings.current.content[k],key);
   assert.equal((await page.locator('#heroTitle').innerText()).replace(/\u00ad/g,''),headerTitle,'Calculator uses the published heading: '+key);
   assert.equal((await page.locator('#heroText').innerText()).replace(/\u00ad/g,''),headerDescription,'Calculator uses the published description: '+key);
   // Generic invariant on all five calculators: the icon only exists for a
   // currently linked ABC heading and is connected to that very record.
   const kpiCards=page.locator('.app>main :is(.kpi,.budget-result-card):visible');
   await page.waitForFunction(()=>[...document.querySelectorAll('.app>main :is(.kpi,.budget-result-card)')].some(c=>c.getClientRects().length&&c.querySelector(':scope > .nic-abc-kpi-info')));
   for(const card of await kpiCards.all()){
    const term=card.locator(':scope > .name .nic-abc-term,:scope > span:first-child .nic-abc-term'),icon=card.locator(':scope > .nic-abc-kpi-info');
    assert.equal(await icon.count(),(await term.count())?1:0,key+' icon iff ABC title link');
    if(await term.count())assert.equal(await term.first().getAttribute('data-nic-abc-id'),await icon.getAttribute('data-nic-abc-id'),key+' matching ABC IDs');
   }
   const firstKpi=kpiCards.filter({has:page.locator('.nic-abc-kpi-info')}).first();
   const firstTitle=firstKpi.locator(':scope > .name .nic-abc-term,:scope > span:first-child .nic-abc-term').first();
   const firstIcon=firstKpi.locator(':scope > .nic-abc-kpi-info');
   const abcDialog=page.locator('.nic-abc-context-dialog');
   await firstTitle.click();await abcDialog.waitFor({state:'visible'});
   await abcDialog.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));});
   const helpGeometry=await abcDialog.evaluate(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,innerHeight:innerHeight,width:r.width,scrollWidth:el.scrollWidth,clientWidth:el.clientWidth};});
   if(width===390)assert(Math.abs(helpGeometry.bottom-helpGeometry.innerHeight)<2,'Mobile ABC help is anchored at the bottom: '+JSON.stringify(helpGeometry));
   else assert(helpGeometry.top>0&&helpGeometry.bottom<helpGeometry.innerHeight,'Desktop ABC help remains centered');
   assert(helpGeometry.scrollWidth<=helpGeometry.clientWidth+1,'ABC help does not require horizontal scrolling');
   const titleExplanation=await abcDialog.innerText();await abcDialog.locator('.nic-abc-context-close').click();
   await firstIcon.click();await abcDialog.waitFor({state:'visible'});assert.equal(await abcDialog.innerText(),titleExplanation,key+' title and info icon open identical current ABC explanation');await abcDialog.locator('.nic-abc-context-close').click();
   if(key==='own'){
    assert(await page.locator('#nicOwnIntro').isVisible(),'Eigenheim explanation must appear on internal navigation');
    assert((await page.locator('#nicOwnIntro').textContent()).includes('Hausgeld'),'House and apartment running costs explained');
    assert.equal(await page.locator('#result #kpiEquity').isVisible(),false,'Project-specific KPI is hidden in Eigenheim');
    assert.equal(await page.locator('#result #kpiMaxBuy').isVisible(),false,'Project purchase-price KPI is hidden in Eigenheim');
   }else assert.equal(await page.locator('#nicOwnIntro').count(),0,'Eigenheim explanation must leave other routes clean');
   if(key==='flip'){
    const kpiTerm=page.locator('#kpiProfit .name .nic-abc-term');
    await kpiTerm.waitFor({state:'visible',timeout:10000});
    assert.equal(await page.locator('#kpiProfit > .info-btn').isVisible(),false,'Old KPI info icon is hidden after rich content migration');
    const oldLocation=await page.evaluate(()=>({path:location.pathname,time:performance.timeOrigin}));
    await kpiTerm.click();
    const popup=page.locator('.nic-abc-context-dialog');
    await popup.waitFor({state:'visible'});
    const content=await popup.innerText();
    assert(content.includes('Einfach gesagt')&&content.includes('Gut zu wissen'),'Original Fix & Flip explanation paragraphs must be preserved');
    await popup.locator('.nic-abc-context-close').click();
    assert.deepEqual(await page.evaluate(()=>({path:location.pathname,time:performance.timeOrigin})),oldLocation,'KPI contextual help never changes page');
    assert.equal(await page.locator('#ownUseKpis').isVisible(),false,'Eigenheim-only result KPIs are hidden in Fix & Flip');
    assert.equal(await page.locator('#ownBudgetTransferCard').isVisible(),false,'Household budget transfer is hidden in Fix & Flip');
   }
   if(width>700){
    const grids=await page.evaluate(()=>[...document.querySelectorAll('.app>main .kpis,.app>main .budget-result-grid,#nicFinanceModule .grid:has(> .kpi)')].filter(grid=>{const r=grid.getBoundingClientRect();return r.width>0&&r.height>0}).map(grid=>{
     const cells=[...grid.children].flatMap(child=>child.classList.contains('kpi-triple')?[...child.children]:[child]).filter(cell=>!cell.classList.contains('own-budget-transfer')&&!cell.matches('#ownBudgetTransferCard')).filter(cell=>{const r=cell.getBoundingClientRect();return r.width>0&&r.height>0});
     const rows=new Map();for(const cell of cells){const top=Math.round(cell.getBoundingClientRect().top);rows.set(top,(rows.get(top)||0)+1);}
     return {id:grid.id,className:grid.className,width:grid.getBoundingClientRect().width,columns:getComputedStyle(grid).gridTemplateColumns,cells:cells.map(cell=>({text:cell.innerText.trim().slice(0,55),column:getComputedStyle(cell).gridColumn,row:getComputedStyle(cell).gridRow,style:cell.getAttribute('style'),width:cell.getBoundingClientRect().width})),rows:[...rows.values()],
      rentComparison:grid.querySelector('.rent-comparison-grid')?[...grid.querySelector('.rent-comparison-grid').children].map(cell=>({top:Math.round(cell.getBoundingClientRect().top),width:cell.getBoundingClientRect().width})):null};
    }));
    for(const grid of grids){
     assert(grid.rows.every(count=>count<=4),'Desktop KPI rows contain no more than four cards: '+JSON.stringify({key,grid}));
     // The explicitly approved rental result intentionally begins with a
     // full-width comparison group and ends with a full-width principal tile.
     // Verify that exact layout rather than treating those entire rows as
     // orphaned tiles. The general orphan rule stays unchanged everywhere else.
     if(key==='rent'&&grid.className.split(/\s+/).includes('rent-ordered')){
      assert.deepEqual(grid.rows,[1,2,3,1],'Rental result must follow approved 3/2/3/1 visual order');
      assert(grid.rentComparison?.length===3&&grid.rentComparison.every(c=>c.top===grid.rentComparison[0].top&&Math.abs(c.width-grid.rentComparison[0].width)<2),'Three equal rental comparison cards occupy the first row');
      assert(Math.abs(grid.cells[0].width-grid.width)<2&&Math.abs(grid.cells.at(-1).width-grid.width)<2,'Comparison and principal rows must span the entire grid');
     }else if(grid.rows.length>1)assert(grid.rows.every(count=>count>1),'Desktop KPI layout avoids a lonely final card: '+JSON.stringify({key,grid}));
    }
   }

   if(key==='finance')assert(await page.locator('#nicFinanceModule [data-finance-id="loan"]').isVisible());
   if(key==='rent'){
    const term=page.locator('#rentColdRent').locator('xpath=../../label').locator('.nic-abc-term').first();
    await term.waitFor({state:'visible',timeout:10000});
    const before=await page.evaluate(()=>({url:location.pathname,origin:performance.timeOrigin,inputs:document.querySelector('#rentInterest')?.value}));
    await term.click();
    const popup=page.locator('.nic-abc-context-dialog');
    await popup.waitFor({state:'visible'});
    const popupText=await popup.innerText();
    assert(popupText.includes('Einfach gesagt')&&popupText.includes('Gut zu wissen'),'Original rental explanation sections survive ABC integration');
    assert(popupText.includes('Nettokaltmiete'),'Context displays relevant ABC definition');
    await checkAbcClose(popup);
    await popup.locator('.nic-abc-context-close').click();
    assert.equal(await page.locator('.nic-abc-context-dialog').count(),0,'Info closes without navigation');
    assert.deepEqual(await page.evaluate(()=>({url:location.pathname,origin:performance.timeOrigin,inputs:document.querySelector('#rentInterest')?.value})),before,'ABC info preserves route, document and calculator values');
    const infoButtons=page.locator('#rentSection .rent-ordered .kpi > button.nic-abc-kpi-info');
    assert.equal(await infoButtons.count(),9,'One explicit information icon for each rental KPI');
    for(const button of await infoButtons.all()){
     assert(await button.isVisible(),'KPI information icon visible');
     const bounds=await button.evaluate(el=>{const b=el.getBoundingClientRect(),c=el.closest('.kpi').getBoundingClientRect(),name=el.closest('.kpi').querySelector('.name').getBoundingClientRect();return {b:{x:b.x,y:b.y,right:b.right,bottom:b.bottom},c:{x:c.x,y:c.y,right:c.right},nameRight:name.right};});
     assert(bounds.b.x>bounds.c.x&&bounds.c.right-bounds.b.right<=12&&bounds.b.y>=bounds.c.y&&bounds.b.y-bounds.c.y<=12,'Info icon top right '+JSON.stringify(bounds));
     const formula=await button.evaluate(el=>el.closest('.kpi').dataset.nicAbcFormula);
     const title=button.locator('xpath=..').locator(':scope > .name .nic-abc-term');
     assert.equal(await title.getAttribute('data-nic-abc-id'),await button.getAttribute('data-nic-abc-id'));
     await title.click();await popup.waitFor({state:'visible'});const fromTitle=await popup.innerText();
     await popup.locator('.nic-abc-context-close').click();
     await button.click();await popup.waitFor({state:'visible'});
     assert.equal(await popup.innerText(),fromTitle,'Both open identical ABC record and calculator context');
     assert(fromTitle.replace(/\s+/g,' ').includes(formula.replace(/\s+/g,' ')),'Exact KPI formula in shared information dialog');
     await popup.locator('.nic-abc-context-close').click();assert.equal(await popup.count(),0);
    }
    const beTitle=page.locator('#rentRequiredRentKpi .name .nic-abc-term'),beIcon=page.locator('#rentRequiredRentKpi .nic-abc-kpi-info');
    assert.equal(await beTitle.getAttribute('data-nic-abc-id'),'break-even-miete');assert.equal(await beIcon.getAttribute('data-nic-abc-id'),'break-even-miete');
    const beforeMigration=await page.evaluate(async()=>{
     const before={...NICSettings.current.meta};
     const rows=(await (await fetch('/immobilien-abc.json')).json()).filter(r=>r.id!=='break-even-miete');
     rows.find(r=>r.id==='cashflow').explanation='Eigene Cashflow-Erklärung bleibt erhalten.';
     NICSettings.current.meta.immobilienABC=JSON.stringify(rows);
     NICSettings.current.meta.immobilienABCVersion=1;NICABC.showHints();return before;
    });
    for(const trigger of [beTitle,beIcon]){
     await trigger.click();await popup.waitFor();assert.equal(await popup.locator('h2').innerText(),'Break-even-Miete');
     assert.match(await popup.innerText(),/3 % Mietausfallrisiko/);assert.doesNotMatch(await popup.innerText(),/Eigene Cashflow-Erklärung bleibt erhalten/);
     await popup.locator('.nic-abc-context-close').click();
    }
    await page.evaluate(()=>{
     const rows=JSON.parse(NICSettings.current.meta.immobilienABC);
     rows.push({id:'break-even-miete',term:'Break-even-Miete',category:'Rechner & Kennzahlen',explanation:'Meine eigene Break-even-Erklärung.',example:''});
     NICSettings.current.meta.immobilienABC=JSON.stringify(rows);NICABC.showHints();
    });
    await beIcon.click();await popup.waitFor();assert.match(await popup.innerText(),/Meine eigene Break-even-Erklärung/);await popup.locator('.nic-abc-context-close').click();
    await page.evaluate(()=>{
     NICSettings.current.meta.immobilienABCVersion=2;
     NICSettings.current.meta.immobilienABC=JSON.stringify(JSON.parse(NICSettings.current.meta.immobilienABC).filter(r=>r.id!=='break-even-miete'));NICABC.showHints();
    });
    await beIcon.waitFor({state:'detached'});assert.equal(await beTitle.count(),0,'Explicitly deleted new term must not reopen Cashflow or reappear');
    await page.evaluate(before=>{Object.assign(NICSettings.current.meta,before);NICABC.showHints();},beforeMigration);
    await beIcon.waitFor({state:'visible'});
    const savedABC=await page.evaluate(async()=>{
     const before=NICSettings.current.meta.immobilienABC;
     const data=before?JSON.parse(before):await (await fetch('/immobilien-abc.json')).json();
     const entry=data.find(row=>row.id==='cashflow');if(!entry)throw Error('Cashflow ABC missing');
     entry.explanation='Individuell im ABC gespeicherte Cashflow-Erklärung für den Test.';
     NICSettings.current.meta.immobilienABC=JSON.stringify(data);return before||'';
    });
    const cfTitle=page.locator('#rentCashflowKpi .name .nic-abc-term'),cfIcon=page.locator('#rentCashflowKpi .nic-abc-kpi-info');
    for(const trigger of [cfTitle,cfIcon]){await trigger.click();await popup.waitFor();assert((await popup.innerText()).includes('Individuell im ABC gespeicherte Cashflow-Erklärung für den Test.'));await popup.locator('.nic-abc-context-close').click();}
    await page.evaluate(()=>{NICSettings.current.meta.immobilienABC=JSON.stringify(JSON.parse(NICSettings.current.meta.immobilienABC).filter(row=>row.id!=='cashflow'));NICABC.showHints();});
    await cfIcon.waitFor({state:'detached'});assert.equal(await cfTitle.count(),0,'No ghost link or icon after removal of ABC term');
    await page.evaluate(saved=>{NICSettings.current.meta.immobilienABC=saved;NICABC.showHints();},savedABC);
    await cfIcon.waitFor({state:'visible'});
    const remainingIcons=await page.locator('.app>main .info-btn[data-info]:visible, .app>main .rent-info-dot[data-info]:visible').count();
    assert.equal(remainingIcons,0,'Other migrated calculator information icons stay hidden');
   }
   if(key==='finance'){
    const geometry=await page.locator('#nicFinanceModule').evaluate(host=>{
     const cards=[...host.querySelectorAll(':scope > .card')].map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};});
     const menu=host.parentElement.getBoundingClientRect();
     const grids=[...host.querySelectorAll('.grid:has(> .kpi)')].map(grid=>[...grid.children].map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));
     return {inMain:host.parentElement.matches('.app>main.section'),menu:{left:menu.left,right:menu.right},cards,grids,hasShadow:!!host.shadowRoot};
    });
    assert(geometry.inMain&&!geometry.hasShadow,'Finance must use the shared main DOM and frame');
    assert(geometry.cards.length>=2,'Financing content must include separate cards');
    if(width>700)assert(geometry.cards.every(card=>card.left>=geometry.menu.left-1&&card.right<=geometry.menu.right+1&&Math.abs(card.left-geometry.cards[0].left)<2&&Math.abs(card.right-geometry.cards[0].right)<2),'Finance cards must align within the shared calculator frame: '+JSON.stringify(geometry));
    else assert(geometry.cards.every(card=>card.right>card.left&&card.left>=0&&card.right<=width+1),'Financing cards must stay within the portrait viewport');
    for(let i=1;i<geometry.cards.length;i++)assert(geometry.cards[i].top>=geometry.cards[i-1].bottom-1,'Finance content cards must not overlap');
    for(const grid of geometry.grids){for(let i=0;i<grid.length;i++)for(let j=i+1;j<grid.length;j++){const a=grid[i],b=grid[j];const overlap=a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;assert(!overlap,'Finance result boxes must not overlap');}}
   }
  }
  await page.evaluate(async()=>{
   const root=document.getElementById('nicFinanceModule'),input=root.querySelector('[data-finance-id="interest"]');if(root.shadowRoot)throw Error('Finance must use the shared document DOM');
   for(const id of ['interest','budgetInterest','rentInterest'])if(Number(document.getElementById(id).value)!==4.09)throw Error('Shared reference missing: '+id);
   if(Number(input.value)!==4.09)throw Error('Finance must share the reference rate');
   input.value='5.25';input.dispatchEvent(new Event('input',{bubbles:true}));
   await initializeReferenceInterest();
   if(Number(input.value)!==5.25)throw Error('Manual finance rate overwritten');
  });
  await page.goBack();await page.waitForFunction(()=>!document.body.classList.contains('nic-finance-active'));
  await page.goForward();await page.waitForFunction(()=>document.body.classList.contains('nic-finance-active'));
  await page.reload();await page.waitForSelector('#nicFinanceModule [data-finance-id="loan"]');
  assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),'finance');
  await page.evaluate(()=>{const root=document.getElementById('nicFinanceModule');root.querySelector('[data-finance-id="newCalc"]').click();if(Number(root.querySelector('[data-finance-id="interest"]').value)!==4.09)throw Error('Finance reset must use shared reference');});
  await page.evaluate(()=>{
   const root=document.getElementById('nicFinanceModule');
   if(root.shadowRoot)throw Error('Finance must not create a shadow root');
   const box=root.querySelector('[data-nic-content-key]');
   if(!box)throw Error('Finance access rules missing');
   const settings=NICSettings.current;
   settings.contentSections[box.dataset.nicContentKey]={visible:false,guestAllowed:false};
   NICContentSections.apply(settings);
   if(!box.hidden||!box.inert)throw Error('Hidden finance content must stay inaccessible');
  });
  await page.route('**/backend-config.json',route=>route.fulfill({json:{enabled:false}}));
  await page.goto('http://localhost/#admin-company');
  await page.locator('#nicAdminContent #settingsForm').waitFor({state:'visible'});
  // Admin startup selects its initial tab asynchronously and closes the
  // navigation menu. Wait for that real initialization before interacting.
  await page.waitForFunction(()=>!!window.NICAdminUI?.ready);
  await page.evaluate(()=>window.NICAdminUI.ready);
  for(const viewport of width===390?[{width:390,height:844},{width:844,height:390}]:[{width:1440,height:900}]){
   await page.setViewportSize(viewport);await page.evaluate(()=>window.scrollTo(0,0));
   const toggle=page.locator('.nic-brand-bar .nic-menu-toggle');
   if(await toggle.isVisible()){
    await toggle.click();
    const geometry=await page.locator('[data-nic-site-nav]').evaluate(nav=>{
     const n=nav.getBoundingClientRect(),h=nav.closest('.nic-brand-bar').getBoundingClientRect(),a=nav.querySelector('a'),r=a.getBoundingClientRect();
     return {top:n.top,bottom:h.bottom,hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('[data-nic-site-nav]')===nav};
    });
    assert(Math.abs(geometry.top-geometry.bottom)<3&&geometry.hit,'Admin header dropdown is anchored below the header and clickable: '+JSON.stringify(geometry));
    await toggle.click();
   }
   const sectionToggle=page.locator('#nicAdminContent .admin-menu-toggle');
   if(await sectionToggle.isVisible()){await sectionToggle.click();await page.locator('#nicAdminContent #tab-layout').click();assert(await page.locator('#nicAdminContent #panel-layout').isVisible());}
  }
  await page.waitForFunction(()=>!!window.NICAdminUI,null,{timeout:15000});
  await page.goto('http://localhost/#admin-users');
  await page.locator('#nicAdminContent[data-ready=true] #panel-users').waitFor({state:'visible'});
  const consent=page.locator('#nicConsentDialog[open]');
  if(await consent.isVisible())await consent.getByRole('button',{name:'Ablehnen',exact:true}).click();
  const mailSettings=page.locator('#nicAdminContent #mailAccessControls');
  const accountVisible=mailSettings.locator('#mail-visible-account');
  await accountVisible.uncheck();
  await page.waitForFunction(()=>NICSettings.current.access.mail.account==='hidden');
  assert.equal(await mailSettings.locator('#mail-users-account').isDisabled(),true);
  assert.equal(await mailSettings.locator('#mail-visible-central').isChecked(),true);
  await accountVisible.check();
  await page.waitForFunction(()=>NICSettings.current.access.mail.account==='users');
  assert.equal(await mailSettings.locator('#mail-visible-local').count(),0);
  // Real native-admin cascade: headings must fit inside their own grid cells.
  for(const viewport of [{width:320,height:740},{width:390,height:844},{width:844,height:390},{width:768,height:1024},{width:1440,height:900}]){
   await page.setViewportSize(viewport);
   await page.evaluate(()=>{NICAdminUI.select('users');document.documentElement.style.setProperty('--nic-body-font-size','20px');document.documentElement.style.setProperty('--nic-subtext-font-size','18px');document.documentElement.style.setProperty('--nic-hint-font-size','18px');});
   const copyLayout=await page.locator('#nicAdminContent #mailLimitFields').evaluate(root=>{
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};
    return {size:rect(root.querySelector('#mail-sizeLimit')),choice:rect(root.querySelector('.mail-copy-choice')),checkbox:rect(root.querySelector('#mail-allowCopies')),label:rect(root.querySelector('.mail-copy-choice span'))};
   });
   const desktopDensity=await page.evaluate(()=>matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)').matches);
   const scale=desktopDensity?.75:1;
   assert(Math.abs(copyLayout.checkbox.width-22.5*scale)<.5,'Standard checkbox size at shared desktop density');
   assert(copyLayout.label.x-copyLayout.checkbox.right>=11*scale,'CC/BCC checkbox precedes label');
   if(viewport.width<=700&&viewport.height>viewport.width){
    assert(copyLayout.choice.y>=copyLayout.size.bottom,'CC/BCC own portrait row');
   }else{
    assert(copyLayout.choice.x>=copyLayout.size.right,'CC/BCC beside size field');
    assert(Math.abs(copyLayout.choice.bottom-copyLayout.size.bottom)<=2,'CC/BCC aligned with size field');
   }
   let layoutAxes=null;
   if(viewport.width>=701){
    await page.evaluate(()=>NICAdminUI.select('layout'));
    await page.locator('#nicNavigationVisibilityFields .nic-navigation-admin-head').first().waitFor({state:'visible'});
    layoutAxes=await page.locator('#nicNavigationVisibilityFields .nic-navigation-admin-head').first().evaluate(h=>[...h.children].slice(1).map(el=>{const r=el.getBoundingClientRect();return (r.left+r.right)/2;}));
    await page.evaluate(()=>NICAdminUI.select('users'));
    await page.locator('#contentSectionControls').waitFor({state:'visible'});
   }
   for(const id of ['contentSectionControls','mailAccessControls']){
    const matrix=await page.locator('#nicAdminContent #'+id).evaluate(root=>{
     const header=root.querySelector('.content-section-header');const bounds=header.getBoundingClientRect();
     return {headers:[...header.children].map(el=>{const r=el.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(el);return {left:r.left,right:r.right,lines:[...range.getClientRects()].map(x=>({left:x.left,right:x.right}))}}),left:bounds.left,right:bounds.right,
      labels:[...root.querySelectorAll('.content-section-row>span')].map(el=>({hyphens:getComputedStyle(el).hyphens,wordBreak:getComputedStyle(el).wordBreak})),checkboxes:[...root.querySelectorAll('input')].map(el=>el.getBoundingClientRect().width),
      axes:[...root.querySelectorAll('.content-section-row')].map(row=>[...row.querySelectorAll('input[type=checkbox]')].map(el=>{const r=el.getBoundingClientRect();return (r.left+r.right)/2;}))};
    });
    for(const cell of matrix.headers)assert(cell.lines.every(r=>r.left>=cell.left-.5&&r.right<=cell.right+.5),'Admin heading overlaps another column at '+viewport.width+': '+JSON.stringify(matrix));
    assert(matrix.labels.every(el=>el.hyphens==='auto'&&el.wordBreak==='normal'),'German content labels use word/syllable wrapping');
    assert(matrix.checkboxes.every(w=>Math.abs(w-22.5*scale)<.5),'Content-access checkboxes use the shared size');
    if(id==='contentSectionControls'){
     const headerAxes=matrix.headers.slice(1).map(cell=>(cell.left+cell.right)/2);
     assert.equal(headerAxes.length,3,'Three policy columns');
     assert(matrix.axes.every(row=>row.length===3&&row.every((x,i)=>Math.abs(x-headerAxes[i])<=1.5)),'Payment/visibility/login headings align at '+viewport.width);
    }
    if(layoutAxes){
     assert(matrix.headers.slice(1).every(cell=>cell.lines.length===1),'Single-line checkbox headings on desktop/tablet: '+viewport.width);
     if(id==='mailAccessControls')assert(matrix.axes.every(row=>row.length===2&&row.every((x,i)=>Math.abs(x-layoutAxes[i])<=1.5)),'Mail and Layout checkboxes share the same column axes: '+viewport.width);
    }
   }
  }
  await page.setViewportSize({width,height:900});
  const toggle=page.locator('.nic-brand-bar .nic-menu-toggle');if(await toggle.isVisible())await toggle.click();
  // Check every standard legal view on desktop and mobile, not just the imprint.
  for(const legalKey of ['impressum','agbs','datenschutz','haftungsausschluss','cookie-hinweis']){
   await page.goto('http://localhost/#'+legalKey);
   await page.locator('#nicLegalPanel .nic-legal-card').waitFor({state:'visible'});
   assert.equal(await page.locator('#nicLegalPanel nav[aria-label="Rechtliche Bereiche"]').count(),0,'Duplicated legal navigation on '+legalKey);
   assert.equal(await page.locator('#nicLegalPanel').isVisible(),true,'Legal panel missing on '+legalKey);
   assert(await page.locator('.footer-legal-links a').count()>0,'Footer legal links missing on '+legalKey);
   assert.deepEqual(errors,[],'Browser errors on legal page '+legalKey);
  }
  await page.goto('http://localhost/#admin-company');
  await page.locator('#nicAdminContent #settingsForm').waitFor({state:'visible'});
  await page.locator('[data-nic-site-nav] a[href="/preise/"]').click();
  await page.waitForURL('http://localhost/preise/');
  assert(!(await page.locator('body').evaluate(el=>el.classList.contains('nic-admin-open'))),'Admin header menu navigates to the selected content page');
  // Regression-check informational routes and their real responsive header.
  await page.goto('http://localhost/');
  await page.waitForFunction(()=>NICSettings.ready&&document.querySelector('.hero.nic-fixed-header'));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const standardHeader=await page.locator('.app>.hero').evaluate(el=>({height:el.getBoundingClientRect().height,background:getComputedStyle(el).backgroundImage,font:getComputedStyle(el.querySelector('h1')).fontFamily,size:getComputedStyle(el.querySelector('h1')).fontSize,logo:document.querySelector('.brand-logo').getBoundingClientRect().width}));
  // Menu/content links use the same loaded application as calculator tiles.
  const sharedOrigin=await page.evaluate(()=>performance.timeOrigin);
  const headerNode=await page.locator('.app>.hero').elementHandle();
  let subpageHeaderHeight=null;
  for(const slug of ['immobilien-abc','preise','warum-immocheck']){
   const menu=page.locator('.nic-brand-bar .nic-menu-toggle');
   if(await menu.isVisible())await menu.click();
   await page.locator('[data-nic-site-nav] a[href="/'+slug+'/"]').click();
   await page.waitForURL('http://localhost/'+slug+'/');
   await page.locator(slug==='nebenkostenabrechnung'?'#nicContentView':'#nicContentView').waitFor({state:'visible'});
   if(slug==='immobilien-abc'){
    await page.locator('#nicContentView .nic-abc-search').waitFor({state:'visible'});
    await page.locator('#nicContentView .nic-abc-entry').first().waitFor({state:'visible'});
    const measure=await page.locator('#nicContentView').evaluate(card=>{
     const search=card.querySelector('.nic-abc-search'),area=card.querySelector('.nic-abc-toolbar'),rows=card.querySelector('.nic-abc-list');
     const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};};
     return {search:rect(search),toolbar:rect(area),list:rect(rows),placeholder:search.placeholder,html:search.outerHTML,style:search.getAttribute('style'),computedWidth:getComputedStyle(search).width,abcReady:!!window.NICABC,stylesheets:[...document.styleSheets].map(x=>x.href).filter(Boolean).filter(h=>h.includes('immobilien'))};
    });
    assert.equal(measure.placeholder,'Begriff suchen, z. B. Grundschuld …');
    assert(Math.abs(measure.search.left-measure.list.left)<4&&Math.abs(measure.search.right-measure.list.right)<4,
      'ABC search must span available list/content width: '+JSON.stringify(measure));
   }
   assert.equal(await page.evaluate(()=>performance.timeOrigin),sharedOrigin,'Information menu must retain the document');
   assert(await headerNode.evaluate(el=>el===document.querySelector('.app>.hero')),'Header DOM must be retained');
   assert(await page.locator(slug==='nebenkostenabrechnung'?'#nicContentView':'#nicContentView').evaluate(el=>el.parentElement.matches('.app>main.section')),'Information uses the calculator main container');
   const h=await page.locator('.app>.hero').evaluate(el=>el.getBoundingClientRect().height);
   if(width<=700){
    assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Shared portrait selector on '+slug);
    assert(h>0&&await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Subpage retains usable mobile dropdown: '+slug);
    if(subpageHeaderHeight===null)subpageHeaderHeight=h;
    else assert(Math.abs(h-subpageHeaderHeight)<=1,'Information subpages retain equal header height: '+slug);
   }else assert(h>0&&await page.locator('.nic-global-dropdown-shell').isVisible(),'Desktop content retains centered dropdown: '+slug);
  }
  await page.goBack();await page.waitForURL('http://localhost/preise/');
  assert.equal(await page.locator('#heroTitle').innerText(),require('../assets/site-settings.json').content.prices.headerTitle);
  await page.goForward();await page.waitForURL('http://localhost/warum-immocheck/');
  assert.equal(await page.locator('#heroTitle').innerText(),require('../assets/site-settings.json').content.why.headerTitle);
  await page.goBack();await page.goBack();await page.goBack();await page.waitForURL('http://localhost/');
  assert.equal(await page.evaluate(()=>performance.timeOrigin),sharedOrigin,'Browser history returns home within the shared application');
  await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="settlement"]').click();
  await page.waitForURL('http://localhost/nebenkostenabrechnung/');
  const settlementStart=page.locator('#nicContentView');
  await page.waitForFunction(()=>window.NICSettlementEntry&&window.NICCalculators?.active==='settlement');
  assert.equal(await settlementStart.locator('.nic-settlement-actions,[data-nic-settlement-action]').count(),0,'No automatic settlement entry tiles on the landing');
  assert.equal(await settlementStart.locator('[data-settlement]').count(),0,'The settlement landing page waits for an entry choice');
  assert.equal(await page.evaluate(()=>performance.timeOrigin),sharedOrigin,'Settlement opens in the shared application');
  await noDemoNotice();
  // The landing page and legal route must both remain free of the demo control.
  await page.evaluate(()=>location.hash='impressum');
  await page.locator('#nicLegalPanel').waitFor({state:'visible'});
  await noDemoNotice();
  await page.goBack();await noDemoNotice();
  await page.goBack();
  await page.waitForURL('http://localhost/');
  await noDemoNotice();
  for(const routeName of ['preise','warum-immocheck','nebenkostenabrechnung','ueber-uns','kontakt']){
   await page.goto('http://localhost/'+routeName+'/');
   await page.locator(routeName==='nebenkostenabrechnung'?'#nicContentView':'.nic-content-card').waitFor({state:'visible'});
   await noDemoNotice();
   if(['preise','warum-immocheck','nebenkostenabrechnung'].includes(routeName)){
    const key=({'preise':'prices','warum-immocheck':'why','nebenkostenabrechnung':'settlement'})[routeName];
    await page.waitForFunction(k=>window.NICCalculators?.active===k,key);
    assert((await page.evaluate(()=>window.homeHeaderWrites)).every(title=>title===require('../assets/site-settings.json').content[key].headerTitle),'Legacy initialization must not overwrite the information header');
    assert.equal(await page.locator('#heroTitle').innerText(),require('../assets/site-settings.json').content[key].headerTitle,'Direct content startup must preserve its heading');
    assert.equal(await page.evaluate(()=>NICCalculators.active),key,'Direct content URL must use the shared controller');
    assert(await page.locator('.deal-type-card').count(),'Direct content route retains calculator controls for shared navigation');
    assert(await page.locator('.app>.hero').isVisible(),'Standard image header missing on '+routeName);
    assert(await page.locator('.app>.hero h1').isVisible(),'Standard heading missing on '+routeName);
    assert.equal(await page.locator('.nic-content-card h1').count(),0,'Content title must not be duplicated');
    if(key==='settlement'){
     const module=page.locator('#nicContentView > [data-settlement]');
     // Verify manual entry from an empty workspace after the guest demo has loaded.
     await page.waitForFunction(()=>window.NICDemo?.active);
     await page.evaluate(()=>window.NICDemo.store().setItems({
      'nic-settlement-draft-v1':null,'nic-settlement-archive-v1':'[]'
     }));
     // A copied Button-Generator tile may have an editorial title rather
     // than the built-in "Manuelle Erfassung" label. Sanitize its markup
     // through the real content renderer and verify its href is the route
     // that actually opens the manual wizard, not the information page.
     await page.evaluate(()=>{
      const markup='<div class="nic-generator-group nic-gap-16"><div class="nic-copy-tile-grid nic-generator-grid nic-row-1 nic-gap-16"><a class="nic-copy-tile" href="/nebenkostenabrechnung/?modus=manuell" aria-label="WEG-Abrechnung erstellen: Fertige Jahresabrechnung einlesen oder manuell erfassen"><strong class="nic-copy-tile__title">WEG-Abrechnung erstellen</strong><small class="nic-copy-tile__description">Fertige Jahresabrechnung einlesen oder manuell erfassen</small></a></div></div>';
      document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));
     });
     const generatedManual=page.getByRole('link',{name:'WEG-Abrechnung erstellen: Fertige Jahresabrechnung einlesen oder manuell erfassen',exact:true});
     assert.equal(await generatedManual.getAttribute('href'),'http://localhost/nebenkostenabrechnung/?modus=manuell');
     assert.equal(await generatedManual.getAttribute('data-nic-settlement-action'),null,'Custom title follows the ordinary generated-link path');
     const entryOrigin=await page.evaluate(()=>performance.timeOrigin);
     await generatedManual.click();
     await page.waitForURL('http://localhost/nebenkostenabrechnung/?modus=manuell');
     const objectSummary=module.locator('summary').filter({hasText:'2. Objekt'});
     await objectSummary.waitFor({state:'visible'});
     assert.equal(await page.evaluate(()=>performance.timeOrigin),entryOrigin,'Generated manual entry does not reload the document');
     assert(await module.locator('[data-panel="1"] h3').evaluate(el=>el.getRootNode().activeElement===el),'Manual entry focuses the next step');
     await page.evaluate(()=>{
      const root=document.querySelector('[data-settlement]').shadowRoot;
      const d=document.createElement('dialog');d.id='abc-close-regression';
      d.innerHTML='<label>Mietkaution<input></label>';root.append(d);d.showModal();window.NICABC.showHints();
     });
     const parentModal=module.locator('#abc-close-regression');
     await parentModal.locator('.nic-abc-term').click();
     const nativePopup=page.locator('.nic-abc-context-native .nic-abc-context-dialog');
     await nativePopup.waitFor({state:'visible'});
     await checkAbcClose(nativePopup);
     await nativePopup.locator('.nic-abc-context-close').click();
     assert(await parentModal.isVisible(),'ABC close leaves parent tenancy modal open');
     await parentModal.evaluate(el=>{el.close();el.remove();});

     await demoNotice.waitFor({state:'visible'});
     assert.equal(await demoNotice.getAttribute('aria-haspopup'),'dialog');
     assert(await demoNotice.locator('.nic-demo-indicator-chevron').isVisible());
     await demoNotice.click();
     const introDemoDialog=page.getByRole('dialog',{name:'Demo-Modus'});
     await introDemoDialog.waitFor({state:'visible'});
     const noteSpacing=await introDemoDialog.locator('.nic-demo-registration-hint').evaluate(note=>{
      const buttons=note.previousElementSibling.getBoundingClientRect();
      return note.getBoundingClientRect().top-buttons.bottom;
     });
     assert(noteSpacing>=10,'Demo registration note needs separation from actions: '+noteSpacing);
     assert.equal(await demoNotice.getAttribute('aria-expanded'),'true');
     await introDemoDialog.getByRole('button',{name:'Schließen',exact:true}).click();
     await introDemoDialog.waitFor({state:'hidden'});
     await page.waitForFunction(()=>document.querySelector('.nic-demo-indicator').getAttribute('aria-expanded')==='false');
     assert.equal(await module.locator('iframe:not(.letter-live-preview iframe), header, .footer').count(),0,'Settlement uses the outer header and footer');
     // Manual entry opens the first incomplete master-data section automatically.
     assert.equal(await module.locator('.billing-master-group').first().getAttribute('open'),'','Manual entry opens Vermieter first');
     await objectSummary.click();
     await module.locator('#wizardYear').waitFor({state:'visible'});
     await module.locator('#wizardYear').fill('2025');
     await module.locator('#objectName').fill('Testobjekt');
     await module.locator('#billingObjectUnits').fill('2');
     const unitSummary=module.locator('summary').filter({hasText:'4. Wohnung'});
     await unitSummary.click();
     await module.locator('#reviewUnit').fill('Wohnung 2');
     assert.equal(await objectSummary.locator('..').getAttribute('open'),null,'Opening Wohnung closes Objekt');
     assert.equal(await module.locator('#billingObjectUnits').inputValue(),'2','Closing Objekt preserves its values');
     const groups=module.locator('.billing-master-group');
     const openGroup=async index=>{
      const group=groups.nth(index);
      if(!await group.evaluate(el=>el.open))await group.locator(':scope > summary').click();
      assert(await group.evaluate(el=>el.open),'Master data group opened: '+index);
     };
     const takeGroup=index=>groups.nth(index).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
     await openGroup(2);
     await module.locator('#tenantContactField1').fill('Testmieter');
     await module.locator('#tenantContactField2').fill('Navigation');
     await takeGroup(2);
     assert.notEqual(await module.locator('#tenantContact').inputValue(),'','Tenant saved independently of landlord and unit');
     assert.equal(await module.locator('#kontakte').isVisible(),false,'Tenant entry stays in the assistant');
     await openGroup(0);
     await module.locator('#billingLandlordField1').fill('Testvermieter');
     await module.locator('#billingLandlordField2').fill('Navigation');
     await takeGroup(0);
     assert.notEqual(await module.locator('#billingLandlord').inputValue(),'','Landlord linked after take over');
     await openGroup(1);
     await takeGroup(1);
     await openGroup(3);
     await module.locator('#tenantFromDisplay').fill('01.01.2025');
     await takeGroup(3);
     assert.match(await module.locator('#billingTenancySummary').textContent(),/Testmieter/,'Created tenancy is displayed');
     await module.locator('[data-panel="1"] [data-next]').click();
     assert(await module.locator('[data-panel="2"]').isVisible(),'Confirmed master data permits next step');
     assert(await module.locator('.position-table-wrap').evaluate(el=>getComputedStyle(el).maxHeight==='none'&&el.scrollHeight<=el.clientHeight+1),'Positions grow in the page flow');
     const sectionIds=['umlagefaehig','nicht_umlagefaehig','ruecklage','einnahmen'];
     const grand=module.locator('.grand-total-row');
     for(const id of sectionIds){
      const toggle=module.locator('[data-toggle-position-section="'+id+'"]');
      const rows=module.locator('.review-position-row[data-category="'+id+'"]');
      const initiallyExpanded=id==='umlagefaehig';
      assert.equal(await toggle.getAttribute('aria-expanded'),String(initiallyExpanded),'Initial cost group state: '+id);
      const originalCount=await rows.count();
      assert(originalCount>0,'Standard positions are populated: '+id);
      if(initiallyExpanded)await toggle.click();
      assert.equal(await rows.first().isVisible(),false,'Collapsed cost rows are hidden: '+id);
      assert(await grand.isVisible(),'Grand total remains visible');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await module.locator('[data-add-position="'+id+'"]').click();
      assert.equal(await rows.count(),originalCount+1);
      const added=rows.last();
      assert(await added.isVisible(),'Added cost row visible: '+id);
      await added.locator('.review-position').fill('Testposition');
      await added.locator('.remove-position').click();
      const confirmation=page.locator('.nic-confirm-sheet');
      await confirmation.waitFor();
      await confirmation.getByRole('button',{name:'Löschen',exact:true}).click();
      await confirmation.waitFor({state:'detached'});
      assert.equal(await rows.count(),originalCount);
      await toggle.click();
      assert.equal(await rows.first().isVisible(),false,'Cost rows collapse: '+id);
     }
     const firstToggle=module.locator('[data-toggle-position-section="umlagefaehig"]');
     await firstToggle.click();
     await module.locator('[data-add-position="umlagefaehig"]').click();
     const row=module.locator('.review-position-row[data-category="umlagefaehig"]').last();
     await row.locator('.review-position').fill('Hausmeister');
     await row.locator('.review-money').fill('125,50');
     await row.locator('.review-base').fill('100,00');
     await row.locator('.review-share').fill('20,00');
     assert.equal(await row.locator('.review-result').inputValue(),'25,10');
     const totalBefore=await grand.innerText();
     const secondToggle=module.locator('[data-toggle-position-section="nicht_umlagefaehig"]');
     await secondToggle.click();
     assert.equal(await firstToggle.getAttribute('aria-expanded'),'false','Opening a second group closes the first');
     assert.equal(await row.isVisible(),false,'Previous rows are hidden');
     assert.equal(await row.locator('.review-money').inputValue(),'125,50','Closing preserves entered amount');
     await firstToggle.click();
     assert.equal(await secondToggle.getAttribute('aria-expanded'),'false','Reopening first group closes second');
     await firstToggle.click();
     assert(await grand.isVisible(),'Grand total stays visible after collapse');
     assert.equal(await grand.innerText(),totalBefore,'Collapsing must not change totals');
     assert.equal(await module.locator('#addReviewPosition').count(),0,'Redundant global add button must not exist');
     assert.equal(await module.locator('[data-add-position]').count(),4,'Each cost category retains one add button');
     assert.equal(await module.locator('[data-add-position="umlagefaehig"]').isVisible(),false,'Collapsed category hides its add button');
     await firstToggle.click();
     assert(await module.locator('[data-add-position="umlagefaehig"]').isVisible(),'Expanded category offers its add button');
     assert.equal(await row.locator('.review-money').inputValue(),'125,50','Collapsing preserves entered amount');
     assert.equal(await row.locator('.review-result').inputValue(),'25,10');
     await module.locator('[data-panel="2"] [data-next]').click();
     assert(await module.locator('[data-panel="3"]').isVisible(),'Valid positions permit distribution');
     const draft=await page.evaluate(()=>JSON.parse(window.NICDemo.store().getItem('nic-settlement-draft-v1')));
     const unit=draft.units.find(u=>u.name==='Wohnung 2');
     const tenantId=draft.fields.tenantContact;
     assert(unit&&tenantId!=='','Billing master data saved');
     const leases=draft.leases.filter(l=>l.unitId===unit.id);
     assert.equal(leases.length,1,'Exactly one lease created through the contact UI');
     assert.equal(String(leases[0].tenantId),String(tenantId));
     assert.equal(leases[0].start,'2025-01-01');
     assert(draft.rows.some(row=>row[1][0]==='Hausmeister'&&row[1][2]==='125,50'),'Edited positions persisted by application');
     await page.reload();
     const distributionStep=module.locator('.wizard-step[data-step="3"]');
     // Wait for the workspace to remount before testing the collapsed mobile stepper.
     await module.locator('#abrechnung.page.active').waitFor({state:'visible'});
     await distributionStep.waitFor({state:'attached'});
     const progress=module.locator('#abrechnung .wizard-progress');
     const summary=progress.locator(':scope > summary');
     // Wait for the responsive stepper to finish mounting before using its real controls.
     await page.waitForFunction(()=>{const root=document.querySelector('#nicContentView > [data-settlement]')?.shadowRoot;const p=root?.querySelector('#abrechnung .wizard-progress');return !!p&&(p.open||p.querySelector('summary').getClientRects().length>0);});
     if(!await progress.evaluate(el=>el.open))await summary.click();
     await distributionStep.waitFor({state:'visible'});
     await distributionStep.click();
     assert(await module.locator('.review-money').evaluateAll(inputs=>inputs.some(input=>input.value==='125,50')),'Edited cost survived fixture reload');
     const errorsDuringCreation=[];
     const handleCreationDialog=async dialog=>{errorsDuringCreation.push(dialog.message());await dialog.dismiss();};
     page.on('dialog',handleCreationDialog);
     const createPreview=module.locator('#showPreview');
     try {
      await createPreview.click();
      await module.locator('#showPreview:enabled').waitFor({state:'attached'});
     } finally {
      page.off('dialog',handleCreationDialog);
     }
     assert.deepEqual(errorsDuringCreation,[],'Settlement creation blocked: '+errorsDuringCreation.join('; '));
     // The flow deliberately creates a 2025 statement. The default archive filter
     // follows the previous calendar year, so select the tested historical year explicitly.
     await module.locator('#abrechnungen.page.active').waitFor({state:'visible'});
     await module.locator('#archiveFilterJahr').selectOption('2025',{force:true});
     const archived=module.locator('.settlement-archive-row');
     await archived.filter({hasText:'Testmieter'}).waitFor({state:'visible'});
     assert.equal(await archived.count(),2,'Owner and tenant archived together');
     assert.equal(await module.locator('#printPreview').isVisible(),false,'No separate transient preview');
     const tenantRow=archived.filter({hasText:'Testmieter'});
     await tenantRow.getByRole('button',{name:'Vorschau öffnen'}).click();
     const detail=module.locator('.settlement-archive').filter({has:page.getByRole('button',{name:'Schließen',exact:true})});
     await detail.waitFor({state:'visible'});
     const pdfPages=detail.locator('canvas[aria-label^="PDF-Seite "]');
      await pdfPages.first().waitFor({state:'visible',timeout:30000});
      const pageCount=Number((await pdfPages.first().getAttribute('aria-label')).split(' von ')[1]);
      assert.ok(pageCount>=2,'Stored settlement must contain separate letter and statement pages');
      await pdfPages.nth(pageCount-1).waitFor({state:'visible',timeout:30000});
      assert.equal(await pdfPages.count(),pageCount);
      assert.ok(await pdfPages.evaluateAll(nodes=>nodes.every(n=>n.width>0&&n.height>0&&Math.abs(n.getBoundingClientRect().width/n.getBoundingClientRect().height-n.width/n.height)<.01)),'Stored PDF is visible and proportionally scaled');
     assert(await detail.evaluate(el=>getComputedStyle(el).position==='static'&&getComputedStyle(el).overflowY==='visible'),'Screen preview grows in the page flow');
     const saved=await page.evaluate(()=>JSON.parse(NICDemo.store().getItem('nic-settlement-archive-v1')));
     assert(saved.every(record=>record.demoPreview===true),'Local demo snapshots carry the preview-only marker');
     await detail.getByRole('button',{name:'Schließen',exact:true}).click();
     await detail.waitFor({state:'hidden'});
     assert.equal(await tenantRow.locator('.archive-actions > button:visible').count(),7,'All seven demo actions are visible');
     for(const name of ['Abrechnung drucken','Gespeichertes PDF mit Anlagen herunterladen','Abrechnung versenden','Als versendet markieren']){
      const blocked=tenantRow.getByRole('button',{name,exact:true});
      assert(await blocked.isVisible());
      assert.equal(await blocked.getAttribute('aria-disabled'),'true','Newly created demo settlement is preview-only: '+name);
     }
     await tenantRow.getByRole('button',{name:'Abrechnung versenden',exact:true}).click({force:true});
     const lockedDemo=page.getByRole('dialog',{name:'Demo-Modus',exact:true});
     await lockedDemo.getByRole('button',{name:'Kostenlos registrieren',exact:true}).waitFor();
     await lockedDemo.getByRole('button',{name:'Schließen',exact:true}).click();
     await lockedDemo.waitFor({state:'hidden'});
     await module.getByRole('button',{name:'Einstellungen öffnen'}).click();
     const lockedSettings=module.locator('.settings-dialog');
     const lockedMenu=lockedSettings.locator('.settings-menu');
     for(const id of ['datenexport','mailkonfiguration']){
      await lockedMenu.locator('summary').click();
      assert.equal(await lockedMenu.locator('li:not([hidden]) > button:visible').count(),7);
      const option=lockedMenu.locator('[data-section-option="'+id+'"]');
      assert.equal(await option.getAttribute('aria-disabled'),'true');
      await option.click({force:true});
      await lockedDemo.getByRole('button',{name:'Kostenlos registrieren',exact:true}).waitFor();
      await lockedDemo.getByRole('button',{name:'Schließen',exact:true}).click();
      await lockedDemo.waitFor({state:'hidden'});
      assert(await lockedSettings.isVisible());
      assert.equal(await module.locator('#'+id).isVisible(),false);
     }
     await lockedSettings.getByRole('button',{name:'Einstellungen schließen'}).click();
     // The actual admin card in the isolated Pages preview publishes the
     // current demo work in this browser, not the personal-data namespace.
     const demoBefore=await page.evaluate(()=>{
      const store=NICDemo.store();
      store.setItems({'nic-settlement-import-logs-v1':JSON.stringify([{rawText:'NIC_PRIVATE_TEST'}])});
      return {key:store.key,draft:store.getItem('nic-settlement-draft-v1'),archive:store.getItem('nic-settlement-archive-v1'),database:store.database};
     });
     const previousUrl=page.url();
     await page.goto('http://localhost/#admin-users');
     const publication=page.locator('#panel-users .nic-demo-publish-card');
     await publication.getByRole('button',{name:'Aktuellen Stand als Demo speichern'}).waitFor({state:'visible'});
     assert.match(await publication.innerText(),/Testsystem: Die Veröffentlichung gilt nur in diesem Browser/);
     await publication.locator('[role=status]').waitFor({state:'visible'});
     await page.waitForFunction(()=>!!document.querySelector('#panel-users .nic-demo-publish-card [role=status]')?.textContent?.trim());
     const publishGeometry=await publication.getByRole('button',{name:'Aktuellen Stand als Demo speichern'}).evaluate(button=>{
      const css=getComputedStyle(button),card=button.parentElement,note=card.querySelector('[role=status]');
      const ref=document.createElement('span');ref.style.backgroundColor='var(--nic-green-bg,#075c55)';ref.style.color='var(--nic-green-text,#fff)';card.append(ref);
      const refStyle=getComputedStyle(ref),bounds=button.getBoundingClientRect(),result={background:css.backgroundColor,text:css.color,green:refStyle.backgroundColor,white:refStyle.color,height:bounds.height,minHeight:parseFloat(css.minHeight),noteGap:note.getBoundingClientRect().top-bounds.bottom,cardWidth:card.clientWidth,width:bounds.width};
      ref.remove();return result;
     });
     assert.equal(publishGeometry.background,publishGeometry.green,'Demo publication uses configured green button palette');
     assert.equal(publishGeometry.text,publishGeometry.white);
     assert(publishGeometry.minHeight>=46&&publishGeometry.height>0&&publishGeometry.width<=publishGeometry.cardWidth,JSON.stringify(publishGeometry));
     assert(publishGeometry.noteGap>=10, 'Demo publication status has adequate space: '+publishGeometry.noteGap);

     let confirmation='';
     page.once('dialog',async dialog=>{confirmation=dialog.message();await dialog.accept();});
     await publication.getByRole('button',{name:'Aktuellen Stand als Demo speichern'}).click();
     await publication.getByText(/Im Testbrowser gespeichert/).waitFor();
     assert.match(confirmation,/ausschließlich fiktive Beispieldaten/);
     const published=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-preview-demo-template-v1')));
     const publishedDraft=JSON.parse(published.values['nic-settlement-draft-v1']);
     const publishedArchive=JSON.parse(published.values['nic-settlement-archive-v1']);
     assert.equal(published.revision,1);
     assert.equal(publishedDraft.ocrImportAudit,null);
     assert(!JSON.stringify(published).includes('NIC_PRIVATE_TEST'),'Raw import logs are not published');
     assert.equal(publishedArchive.length,2);
     assert(publishedArchive.every(r=>r.pdfId==='demo-file-published-'+r.id&&r.demoPreview===true));
     const unchanged=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).values,demoBefore.key);
     assert.equal(unchanged['nic-settlement-draft-v1'],demoBefore.draft);
     assert.equal(unchanged['nic-settlement-archive-v1'],demoBefore.archive);
     // A reset uses the new template and a different file database. The new
     // PDF preview is built from the serialized report, not a local PDF blob.
     await page.goto(previousUrl);
     await page.locator('#nicContentView > [data-settlement] .shell').waitFor();
     await demoNotice.click();
     await page.getByRole('dialog',{name:'Demo-Modus'}).getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
     await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.getByRole('dialog',{name:'Demo-Daten zurücksetzen?'}).getByRole('button',{name:'Wiederherstellen',exact:true}).click()]);
     await page.locator('#nicContentView > [data-settlement] .shell').waitFor();
     const restored=await page.evaluate(()=>{const store=NICDemo.store();return {draft:store.getItem('nic-settlement-draft-v1'),archive:store.getItem('nic-settlement-archive-v1'),database:store.database};});
     assert.equal(restored.draft,published.values['nic-settlement-draft-v1']);
     assert.equal(restored.archive,published.values['nic-settlement-archive-v1']);
     assert.notEqual(restored.database,demoBefore.database);
     const archiveTab=module.locator('.tabs > [data-page="abrechnungen"]');
     if(await archiveTab.isVisible())await archiveTab.click();
     else{
      const selector=module.locator('.settlement-page-menu');
      await selector.locator(':scope > summary').click();
      await selector.locator('[data-section-option="abrechnungen"]').click();
     }
     await module.locator('#archiveFilterJahr').selectOption('2025',{force:true});
     const restoredTenant=module.locator('.settlement-archive-row').filter({hasText:'Testmieter'});
     await restoredTenant.getByRole('button',{name:'Vorschau öffnen'}).click();
     const restoredPreview=module.locator('.settlement-archive').filter({has:page.getByRole('button',{name:'Schließen',exact:true})});
     await restoredPreview.getByRole('img',{name:/PDF-Seite 2 von/}).waitFor({timeout:30000});
     await restoredPreview.getByRole('button',{name:'Schließen',exact:true}).click();
     // A fresh visitor in the preview receives the same published default.
     await page.evaluate(key=>localStorage.removeItem(key),demoBefore.key);
     await page.reload();
     await module.locator('.shell').waitFor();
     assert.equal(await page.evaluate(()=>NICDemo.store().getItem('nic-settlement-archive-v1')),published.values['nic-settlement-archive-v1']);

    }
    assert.equal(await page.locator('link[href*="calculator-typography"]').count(),1,'Shared typography missing on '+routeName);
    await page.waitForFunction(()=>NICSettings.ready&&document.querySelector('.hero.nic-fixed-header'));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const header=await page.locator('.app>.hero').evaluate(el=>({height:el.getBoundingClientRect().height,background:getComputedStyle(el).backgroundImage,font:getComputedStyle(el.querySelector('h1')).fontFamily,size:getComputedStyle(el.querySelector('h1')).fontSize,logo:document.querySelector('.brand-logo').getBoundingClientRect().width}));
    for(const key of ['background','font','size','logo'])assert.equal(header[key],standardHeader[key],'Standard header '+key+' differs on '+routeName);
    if(width<=700){
     assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Shared portrait selector on direct '+routeName);
     assert(header.height>0&&await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Direct content route retains mobile dropdown: '+routeName);
     assert.equal(await page.locator('.app>.hero>.nic-global-dropdown-shell').count(),1,'Direct information page uses the shared header dropdown: '+routeName);
     assert.equal(await page.locator('.app>.hero>.deal-type-card').count(),0,'Calculator tiles stay outside the header: '+routeName);
    }else assert(header.height>0&&await page.locator('.nic-global-dropdown-shell').isVisible(),'Direct content retains centered desktop dropdown: '+routeName);

   }else {
    const key=({'ueber-uns':'about','kontakt':'contact'})[routeName];
    const heroDiagnostic=await page.evaluate(()=>{const el=document.querySelector('.app>.hero');if(!el)return {exists:false,body:document.body.className,app:!!document.querySelector('.app')};const css=getComputedStyle(el),rect=el.getBoundingClientRect();return {exists:true,display:css.display,visibility:css.visibility,opacity:css.opacity,width:rect.width,height:rect.height,html:document.documentElement.outerHTML.slice(0,400),body:document.body.className,inline:el.getAttribute('style'),hidden:el.hidden};});
    assert(await page.locator('.app>.hero').isVisible(),'Shared image header missing on '+routeName+' '+JSON.stringify(heroDiagnostic));
    assert.equal(await page.locator('#heroTitle').innerText(),require('../assets/site-settings.json').content[key].headerTitle,'Content header title differs on '+routeName);
    assert.equal(await page.locator('.nic-content-card h1').count(),0,'Content page must not duplicate header title');
   }
   assert(await page.locator('.footer-legal-links a').count()>0,'Footer links missing on '+routeName);
   assert.deepEqual(errors,[],'JavaScript errors on /'+routeName+'/');
   const menuToggle=page.locator('.nic-brand-bar .nic-menu-toggle');
   if(await menuToggle.isVisible()){
    await menuToggle.click();
    assert.equal(await menuToggle.getAttribute('aria-expanded'),'true','Mobile menu did not open on '+routeName);
    assert(await page.locator('[data-nic-site-nav] a[href="/preise/"]').isVisible(),'Mobile navigation links hidden on '+routeName);
    await menuToggle.click();
    assert.equal(await menuToggle.getAttribute('aria-expanded'),'false','Mobile menu did not close on '+routeName);
   }else{
    assert(await page.locator('[data-nic-site-nav] a[href="/preise/"]').isVisible(),'Desktop navigation missing on '+routeName);
   }
   if(routeName==='nebenkostenabrechnung'){
    const footer=page.locator('.app > .footer-note');
    assert.equal(await footer.count(),1);
    assert(await footer.isHidden(),'Active settlement hides the shared footer');
    await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="budget"]').click();

    await page.waitForFunction(()=>window.NICCalculators?.active==='budget');
    await footer.waitFor({state:'visible'});
   }
  }
  await page.unroute('**/backend-config.json');
  await page.route('**/api/index.php?r=settings',route=>route.fulfill({status:503,json:{error:'offline fixture'}}));
  await page.goto('http://localhost/finanzierungsrechner/');
  await page.locator('.app').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady==='fallback');
  await page.waitForFunction(()=>window.NICCalculators?.active==='finance');
  const financeModule=page.locator('#nicFinanceModule');
  await financeModule.waitFor({state:'visible'});
  assert.equal(await page.locator('body').getAttribute('data-calculator'),'finance','Direct finance route must be selected when published settings are unavailable');
  assert(await financeModule.locator('h2').count()>0,'Direct finance module content must be present when published settings are unavailable');
  assert.equal(await financeModule.locator('[data-finance-id="loan"]').inputValue(),'300000','Direct finance keeps the default loan input when published settings are unavailable');
  await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="budget"]').click();
  await page.waitForFunction(()=>window.NICCalculators?.active==='budget'&&document.body.dataset.calculator==='budget'&&window.NICSettings.ready);
  await page.locator('#budgetNetIncome').waitFor({state:'visible'});
  await page.locator('#budgetNetIncome').fill('4000');
  const assumptionsToggle=page.locator('#budgetAssumptionsToggle');
  if(await assumptionsToggle.getAttribute('aria-expanded')!=='true')await assumptionsToggle.click();
  await page.locator('#budgetInterest').fill('6.25');
  const budgetValues=await page.evaluate(()=>{
   const amount=id=>Number((document.getElementById(id).innerText||'').replace(/[^\d]/g,''));
   const hint=document.getElementById('budgetFinanceTransferHint');
   return {loan:amount('budgetLoan'),monthlyRate:amount('budgetRate'),hintSize:getComputedStyle(hint).fontSize,hintSetting:getComputedStyle(document.documentElement).getPropertyValue('--nic-hint-font-size').trim()};
  });
  assert(budgetValues.loan>0&&budgetValues.monthlyRate>0,'Budget example must produce a rate and loan amount');
  assert.equal(budgetValues.hintSize,budgetValues.hintSetting,'Budget transfer subtitle follows central hint text (px) setting');
  const transferButton=page.locator('#budgetFinanceTransfer');
  if(width>700){
   await transferButton.scrollIntoViewIfNeeded();
   const stable=await transferButton.boundingBox();
   await transferButton.hover();
   await page.waitForTimeout(180);
   const feedback=await transferButton.evaluate(el=>({filter:getComputedStyle(el).filter,shadow:getComputedStyle(el).boxShadow}));
   assert(feedback.filter.includes('brightness(0.95)')&&feedback.shadow==='none','Budget transfer: stationary hover feedback: '+JSON.stringify(feedback));
   assert.deepEqual(await transferButton.boundingBox(),stable,'Hover must not change button geometry');
   await page.mouse.down();
   await page.waitForTimeout(160);
   assert.equal(await transferButton.evaluate(el=>getComputedStyle(el).filter),'brightness(0.85)','Pointer press must show clear feedback');
   assert.deepEqual(await transferButton.boundingBox(),stable,'Press must not change button geometry');
   await page.mouse.move(0,0);
   await page.mouse.up();
   await transferButton.click();
  }else{
   await transferButton.scrollIntoViewIfNeeded();
   const box=await transferButton.boundingBox();
   await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  }
  await page.waitForFunction(()=>window.NICCalculators?.active==='finance'&&document.body.dataset.calculator==='finance');
  await page.locator('#nicFinanceModule [data-finance-id="loan"]').waitFor({state:'visible'});
  await page.waitForFunction(()=>{const card=document.querySelector('#nicFinanceModule .card'),bar=document.querySelector('#nicBrandBar');return card&&Math.abs(card.getBoundingClientRect().top-(bar?.getBoundingClientRect().height||0)-8)<4;},null,{timeout:5000});
  const transferred=await page.evaluate(()=>{
   const root=document.getElementById('nicFinanceModule'),value=id=>root.querySelector('[data-finance-id="'+id+'"]').value,notice=root.querySelector('[data-finance-id="budgetTransferNotice"]');
   return {loan:Number(value('loan')),interest:Number(value('interest')),repay:Number(value('repay')),extra:Number(value('extra')),years:Number(value('years')),monthlyRate:Number(root.querySelector('[data-finance-id="rate"]').textContent.replace(/[^\d]/g,'')),noticeVisible:!!notice&&!notice.hidden&&getComputedStyle(notice).display!=='none',noticePosition:notice?getComputedStyle(notice).position:null,noticeTop:notice?.getBoundingClientRect().top,scrollY:window.scrollY};
  });
  assert.equal(transferred.loan,budgetValues.loan,'Transferred loan equals the displayed rounded budget amount: '+JSON.stringify({budgetValues,transferred}));
  assert.equal(transferred.interest,6.25,'Budget interest transfers on first activation');
  assert.equal(transferred.repay,1.5,'Budget repayment transfers on first activation');
  assert.equal(transferred.extra,0,'Transferred special repayment starts at zero');
  assert.equal(transferred.years,10,'Transferred observation period starts at ten years');
  assert.equal(transferred.monthlyRate,budgetValues.monthlyRate,'Transferred monthly rate remains fixed');
  assert(transferred.noticeVisible&&transferred.noticePosition==='fixed'&&transferred.noticeTop>=0,'Transfer confirmation remains visible at the top of financing: '+JSON.stringify(transferred));
  assert(transferred.scrollY>0,'Financing opens at the first input card below the sticky header');
  assert.deepEqual(errors,[]);
  console.log('Unified navigation and budget transfer passed',width,'same document, first activation, fixed rate, visible confirmation');
  await page.close();
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
