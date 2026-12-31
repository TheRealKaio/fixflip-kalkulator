const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.NIC_CHROMIUM_BIN?{executablePath:process.env.NIC_CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try {
 const page=await browser.newPage({viewport:{width:1440,height:900},serviceWorkers:"block"});
 await page.route('http://127.0.0.1:8766/**',async route=>{
  const fs=require('node:fs'),path=require('node:path');let name=decodeURIComponent(new URL(route.request().url()).pathname);if(name.endsWith('/'))name+='index.html';
  const file=path.join(process.cwd(),'_site',name),ext=path.extname(file);
  if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
  await route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[ext]||'application/octet-stream'});
 });
 // Freeze the external reference-rate response for this navigation contract.
 // Actual live rate integration and manual-override protection are exercised
 // independently in verify_unified_navigation.cjs.
 await page.route('https://api.statistiken.bundesbank.de/**',route=>route.fulfill({contentType:'text/csv',body:'2026-09;4,09',headers:{'Access-Control-Allow-Origin':'*'}}));
 await page.addInitScript(()=>{try{localStorage.removeItem('ff_reference_interest_source');localStorage.removeItem('ff_reference_interest_updated');}catch(_){}});
 await page.route('**/backend-config.json',route=>route.fulfill({json:{enabled:true,apiUrl:'https://neustart-immocheck.de/api/index.php'}}));
 await page.route('https://neustart-immocheck.de/api/**',route=>route.fulfill({json:{user:null,csrf:'ui-test',settings:require('../assets/site-settings.json'),revision:1}}));
 const geometry=new Map();
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const slug of ['budget','eigennutzung','vermietung','fix-flip','finanzierungsrechner']){
   const errors=[];const listener=e=>errors.push(e.message);page.on('pageerror',listener);
   const response=await page.goto('http://127.0.0.1:8766/'+slug+'/',{waitUntil:'domcontentloaded'});
   assert.equal(response.status(),200);await page.waitForTimeout(800);
   if(slug!=='finanzierungsrechner')await page.waitForFunction(()=>localStorage.getItem('ff_reference_interest_source')==='Bundesbank');
   assert.doesNotMatch(await page.locator('meta[name="viewport"]').getAttribute("content"),/user-scalable\s*=\s*(?:no|0)|maximum-scale\s*=\s*1(?:\D|$)/i,"Native pinch zoom must remain available");
   // Verify the final CSS cascade, including any JavaScript-applied styling.
   const actionStyle=await page.locator('.bottom-actions').evaluate(bar=>{
    const inspect=selector=>{const el=bar.querySelector(selector);if(!el)return null;
     const c=getComputedStyle(el),r=el.getBoundingClientRect();
     return {height:r.height,width:r.width,bg:c.backgroundColor,radius:c.borderTopLeftRadius,display:c.display};
    };
    return {barWidth:bar.getBoundingClientRect().width,primary:inspect('.bottom-primary'),
      pdf:inspect('.bottom-pdf'),download:inspect('.bottom-save')};
   });
   assert(actionStyle.primary&&actionStyle.pdf&&actionStyle.download,'All footer controls present');
   const saveIcon=page.locator('.bottom-save svg.save-arrow');assert.equal(await saveIcon.count(),1);
   assert.equal(await saveIcon.locator('path').getAttribute('d'),'M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4');
   assert.equal(await saveIcon.evaluate(el=>getComputedStyle(el).width),'24px');
   assert.equal(await saveIcon.getAttribute('aria-hidden'),'true');
   for(const key of ['primary','pdf','download']){
    assert.equal(actionStyle[key].height,50,'Unified footer button height: '+key);
    assert.equal(actionStyle[key].radius,'9px','Unified footer button radius: '+key);
    assert(['flex','inline-flex'].includes(actionStyle[key].display),'Unified flex alignment: '+key);
   }
   assert.equal(actionStyle.primary.bg,'rgb(180, 35, 24)','Primary restart control retains theme red');
   assert.equal(actionStyle.pdf.bg,'rgb(15, 23, 42)','PDF share retains navy');
   assert.equal(actionStyle.download.bg,'rgb(15, 23, 42)','PDF download retains navy');
   assert(actionStyle.primary.width>0&&actionStyle.pdf.width>0&&actionStyle.download.width>0);
   const calculator=({budget:'budget',eigennutzung:'own',vermietung:'rent','fix-flip':'flip',finanzierungsrechner:'finance'})[slug];
   const permissions=await page.evaluate(calc=>{
     const original=JSON.parse(JSON.stringify(NICSettings.current));
     const changed=JSON.parse(JSON.stringify(original));
     const visible=selector=>getComputedStyle(document.querySelector(selector)).display!=='none';
     changed.contentSections[calc+'.pdf-download']={visible:false,guestAllowed:false};
     changed.contentSections[calc+'.pdf-share']={visible:true,guestAllowed:false};
     NICSettings.apply(changed,calc);
     const first=[visible('.bottom-save'),visible('.bottom-pdf')];
     changed.contentSections[calc+'.pdf-download']={visible:true,guestAllowed:true};
     changed.contentSections[calc+'.pdf-share']={visible:false,guestAllowed:false};
     NICSettings.apply(changed,calc);
     const second=[visible('.bottom-save'),visible('.bottom-pdf')];
     NICSettings.apply(original,calc);
     return {first,second};
   },calculator);
   assert.deepEqual(permissions,{first:[false,true],second:[true,false]},'Independent report button visibility for '+slug);
   // The shared stylesheet must win over legacy CSS and JS-applied visuals.
   const expandControls=await page.evaluate(()=>{
    const selectors=['.plus-btn','.market-check-toggle','.own-finance-card details.advanced>summary','.flip-section-card details.advanced>summary'];
    return selectors.flatMap(selector=>[...document.querySelectorAll(selector)].map(el=>{
     const pseudo=el.tagName==='SUMMARY';
     const style=getComputedStyle(el,pseudo?'::after':null);
     return {selector,width:style.width,height:style.height,bg:style.backgroundColor,
       color:style.color,border:style.borderTopColor,font:style.fontSize,padding:style.padding,
       boxSizing:style.boxSizing,content:pseudo?style.content:null};
    }));
   });
   if(slug!=='finanzierungsrechner')assert(expandControls.length>0,'Plus controls exist on '+slug);
   for(const item of expandControls){
    assert(Math.abs(parseFloat(item.width)-38.4)<.1,'Expand button width: '+JSON.stringify(item));
    assert(Math.abs(parseFloat(item.height)-38.4)<.1,'Expand button height: '+JSON.stringify(item));
    assert.equal(item.bg,'rgb(253, 230, 138)','Expand button background: '+JSON.stringify(item));
    assert.equal(item.color,'rgb(0, 0, 0)','Expand button color: '+JSON.stringify(item));
    assert.equal(item.font,'19.2px','Expand glyph size: '+JSON.stringify(item));
    assert.equal(item.padding,'0px','Expand glyph padding: '+JSON.stringify(item));
    assert.equal(item.boxSizing,'border-box','Expand control prevents box overflow: '+JSON.stringify(item));
   }
   const customizedExpandControls=await page.evaluate(()=>{
    const original=JSON.parse(JSON.stringify(NICSettings.current));
    const custom=JSON.parse(JSON.stringify(original));
    Object.assign(custom.layout,{expandBackground:'#123456',expandBorder:'#654321',expandGlyphSize:24,expandPadding:6});
    NICSettings.apply(custom);
    const selectors=['.plus-btn','.market-check-toggle','.own-finance-card details.advanced>summary','.flip-section-card details.advanced>summary'];
    const controls=selectors.flatMap(selector=>[...document.querySelectorAll(selector)].map(el=>{
     const pseudo=el.tagName==='SUMMARY',style=getComputedStyle(el,pseudo?'::after':null);
     return {selector,bg:style.backgroundColor,border:style.borderTopColor,font:style.fontSize,padding:style.padding,
       width:style.width,height:style.height,boxSizing:style.boxSizing};
    }));
    NICSettings.apply(original);
    return controls;
   });
   assert(customizedExpandControls.length===expandControls.length,'Every plus symbol is covered by the same layout settings: '+slug);
   for(const item of customizedExpandControls){
    assert.equal(item.bg,'rgb(18, 52, 86)','Admin plus background reaches '+item.selector+': '+JSON.stringify(item));
    assert.equal(item.border,'rgb(101, 67, 33)','Admin plus border reaches '+item.selector+': '+JSON.stringify(item));
    assert.equal(item.font,'24px','Admin plus glyph size reaches '+item.selector+': '+JSON.stringify(item));
    assert.equal(item.padding,'6px','Admin plus margin reaches '+item.selector+': '+JSON.stringify(item));
    assert(Math.abs(parseFloat(item.width)-38.4)<.1&&Math.abs(parseFloat(item.height)-38.4)<.1&&item.boxSizing==='border-box',
      'Maximum glyph and inset remain within the existing button dimensions: '+JSON.stringify(item));
   }
   if(width===390){
    const footerExpand=await page.evaluate(()=>[...document.querySelectorAll('.nic-footer-section>summary')].map(el=>{
     const s=getComputedStyle(el,'::after');return {background:s.backgroundColor,border:s.borderTopColor,color:s.color,
       font:s.fontSize,padding:s.padding,width:s.width,height:s.height,boxSizing:s.boxSizing};
    }));
    assert.equal(footerExpand.length,3,'All three footer plus symbols are present on '+slug);
    for(const item of footerExpand){
     assert.equal(item.background,'rgb(237, 243, 255)','Footer plus background default: '+JSON.stringify(item));
     assert.equal(item.border,'rgb(199, 216, 255)','Footer plus border default: '+JSON.stringify(item));
     assert.equal(item.color,'rgb(37, 99, 235)','Footer plus glyph color default: '+JSON.stringify(item));
     assert.equal(item.font,'16px','Footer plus glyph size default: '+JSON.stringify(item));
     assert.equal(item.padding,'0px','Footer plus inset default: '+JSON.stringify(item));
     assert.equal(item.width,'24px');assert.equal(item.height,'24px');
    }
   }
   if(width===390){
   const customizedFooterExpand=await page.evaluate(()=>{
    const original=JSON.parse(JSON.stringify(NICSettings.current));
    const custom=JSON.parse(JSON.stringify(original));
    Object.assign(custom.layout,{footerExpandBackground:'#111827',footerExpandBorder:'#FDE68A',footerExpandInk:'#FFFFFF',footerExpandGlyphSize:16,footerExpandPadding:3});
    NICSettings.apply(custom);
    const controls=[...document.querySelectorAll('.nic-footer-section>summary')].map(el=>{
     const s=getComputedStyle(el,'::after');return {background:s.backgroundColor,border:s.borderTopColor,color:s.color,
       font:s.fontSize,padding:s.padding,width:s.width,height:s.height,boxSizing:s.boxSizing};
    });
    NICSettings.apply(original);return controls;
   });
   assert.equal(customizedFooterExpand.length,3,'Footer settings reach each of the three plus symbols: '+slug);
   for(const item of customizedFooterExpand){
    assert.equal(item.background,'rgb(17, 24, 39)','Footer background setting reaches pseudo-icon: '+JSON.stringify(item));
    assert.equal(item.border,'rgb(253, 230, 138)','Footer border setting reaches pseudo-icon: '+JSON.stringify(item));
    assert.equal(item.color,'rgb(255, 255, 255)','Footer glyph color setting reaches pseudo-icon: '+JSON.stringify(item));
    assert.equal(item.font,'16px','Footer glyph size setting reaches pseudo-icon: '+JSON.stringify(item));
    assert.equal(item.padding,'3px','Footer inset setting reaches pseudo-icon: '+JSON.stringify(item));
    assert.equal(item.width,'24px');assert.equal(item.height,'24px');assert.equal(item.boxSizing,'border-box');
   }
   }
   if(['eigennutzung','vermietung','fix-flip'].includes(slug)){
    const id=slug==='vermietung'?'rentFinanceAcquisition':'financeAcquisition';
    const box=page.locator('#'+id);
    const summary=page.locator('details').filter({has:box}).locator(':scope > summary');
    const wasOpen=await box.evaluate(el=>el.closest('details')?.open);
    const rentalClosed=slug==='vermietung'&&await page.locator('#rentFinanceToggle').getAttribute('aria-expanded')==='false';
    if(rentalClosed)await page.locator('#rentFinanceToggle').click();
    if(wasOpen===false)await summary.click();
    for(const viewport of [{width,height:900},{width:320,height:740},{width:844,height:390}]){
     await page.setViewportSize(viewport);
     const size=await box.evaluate(el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return {width:r.width,height:r.height,padding:s.padding};});
     assert(Math.abs(size.width-22.5)<.1&&Math.abs(size.height-22.5)<.1,'Finance checkbox stays 22.5px on '+slug+': '+JSON.stringify({viewport,size}));
     assert.equal(size.padding,'0px','Finance checkbox excludes text-input padding');
    }
    await page.setViewportSize({width,height:900});
    if(width===390&&slug==='eigennutzung'){
     const fields=await page.evaluate(()=>{
      const rect=selector=>{const el=document.querySelector(selector);const r=el.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
      return {interest:rect('.field:has(#interest)'),repayment:rect('.field:has(#repayment)'),financed:rect('.field:has(#ltv)'),duration:rect('.finance-duration-swap-v8403'),total:rect('#ownFinanceCard .finance-acq-total'),option:rect('#ownFinanceCard .finance-acq-option'),row:rect('#ownFinanceCard .finance-acq-row')};
     });
     assert(Math.abs(fields.interest.top-fields.repayment.top)<1,'Own-use mobile keeps interest and repayment together: '+JSON.stringify(fields));
     assert(fields.financed.top>fields.interest.top&&fields.financed.width>fields.interest.width,'Own-use mobile gives financed a full-width row: '+JSON.stringify(fields));
     assert(fields.duration.top>fields.financed.top&&fields.total.top>fields.duration.top,'Own-use mobile follows the desktop order through acquisition costs: '+JSON.stringify(fields));
     assert(Math.abs(fields.total.top-fields.option.top)<1&&fields.total.top>fields.duration.top,'Own-use mobile aligns acquisition total and financing toggle on one row: '+JSON.stringify(fields));
    }
    if(width===1440&&slug==='eigennutzung'){
     await page.setViewportSize({width:768,height:1024});
     const fields=await page.evaluate(()=>{
      const rect=id=>{const r=document.querySelector('.field:has(#'+id+')').getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
      return {interest:rect('interest'),repayment:rect('repayment'),financed:rect('ltv')};
     });
     assert(Math.abs(fields.interest.top-fields.repayment.top)<1&&Math.abs(fields.interest.width-fields.repayment.width)<1,
       'Own-use tablet places equal interest and repayment fields on one row: '+JSON.stringify(fields));
     assert(fields.financed.top>fields.repayment.top&&Math.abs(fields.financed.left-fields.interest.left)<1&&
       Math.abs(fields.financed.right-fields.repayment.right)<1,
       'Own-use tablet places financed across the full next row: '+JSON.stringify(fields));
     await page.setViewportSize({width,height:900});
    }
    if(width===1440&&['eigennutzung','vermietung','fix-flip'].includes(slug)){
     const desktopSelectors=slug==='vermietung'
      ?{row:'#rentFinancingControls .finance-acq-row',total:'#rentFinancingControls .finance-acq-total',notary:'#rentFinanceCard .field:has(#rentNotary)'}
      :slug==='eigennutzung'
       ?{row:'#ownFinanceCard .finance-acq-row',total:'#ownFinanceCard .finance-acq-total',notary:'#ownFinanceCard .field:has(#notary)'}
       :{row:'#finance-acq-row-swap-v8403',total:'#finance-acq-row-swap-v8403 .finance-acq-total',notary:'#flipFinanceCard .field:has(#notary)'};
     const desktopWidths=await page.evaluate(selectors=>{
      const row=document.querySelector(selectors.row),total=document.querySelector(selectors.total),notary=document.querySelector(selectors.notary);
      if(!row||!total||!notary)return null;
      const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};};
      const option=row.querySelector('.finance-acq-option');
      return {row:box(row),total:box(total),notary:box(notary),option:option?box(option):null};
     },desktopSelectors);
     assert(desktopWidths&&desktopWidths.option,'Desktop acquisition row exists for '+slug+': '+JSON.stringify(desktopWidths));
     assert(Math.abs(desktopWidths.total.width-desktopWidths.notary.width)<2,
       'Desktop acquisition costs match Notar + Grundbuch width on '+slug+': '+JSON.stringify(desktopWidths));
     assert(Math.abs(desktopWidths.total.left-desktopWidths.notary.left)<2,
       'Desktop acquisition costs align with Notar + Grundbuch on '+slug+': '+JSON.stringify(desktopWidths));
    }
    if(width===1440&&['eigennutzung','vermietung','fix-flip'].includes(slug)){
     await page.setViewportSize({width:768,height:1024});
     const tabletSelectors=slug==='vermietung'
      ?{row:'#rentFinancingControls .finance-acq-row',total:'#rentFinancingControls .finance-acq-total',notary:'#rentFinanceCard .field:has(#rentNotary)'}
      :slug==='eigennutzung'
       ?{row:'#ownFinanceCard .finance-acq-row',total:'#ownFinanceCard .finance-acq-total',notary:'#ownFinanceCard .field:has(#notary)'}
       :{row:'#finance-acq-row-swap-v8403',total:'#finance-acq-row-swap-v8403 .finance-acq-total',notary:'#flipFinanceCard .field:has(#notary)'};
     const tabletWidths=await page.evaluate(selectors=>{
      const row=document.querySelector(selectors.row),total=document.querySelector(selectors.total),notary=document.querySelector(selectors.notary);
      if(!row||!total||!notary)return null;
      const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,top:r.top};};
      const option=row.querySelector('.finance-acq-option');
      return {row:box(row),total:box(total),notary:box(notary),option:option?box(option):null};
     },tabletSelectors);
     assert(tabletWidths&&tabletWidths.option,'Tablet acquisition row exists for '+slug+': '+JSON.stringify(tabletWidths));
     assert(Math.abs(tabletWidths.total.width-tabletWidths.notary.width)<2,
       'Tablet acquisition costs match Notar + Grundbuch width on '+slug+': '+JSON.stringify(tabletWidths));
     assert(Math.abs(tabletWidths.total.left-tabletWidths.notary.left)<2,
       'Tablet acquisition costs align with Notar + Grundbuch on '+slug+': '+JSON.stringify(tabletWidths));
     await page.setViewportSize({width,height:900});
    }
    if(width===390&&['eigennutzung','fix-flip'].includes(slug)){
     const fees=await page.evaluate(slug=>{
      const card=document.querySelector(slug==='eigennutzung'?'#ownFinanceCard':'#flipFinanceCard');
      const notary=card?.querySelector('.field:has(#notary)');
      const broker=card?.querySelector('.field:has(#buyBroker)');
      if(!notary||!broker)return {missing:true,notary:!!notary,broker:!!broker,card:!!card,
       labels:[...(card?.querySelectorAll('.field')||[])].map(el=>({label:el.querySelector('label')?.textContent?.trim(),id:el.querySelector('input,select')?.id})).filter(x=>/Notar|Makler/i.test(x.label||''))};
      const rect=el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,width:r.width};};
      const ancestor=[notary.parentElement,...(function*(){let n=notary.parentElement;while(n&&n!==card){n=n.parentElement;if(n)yield n;}})()]
       .find(el=>el&&getComputedStyle(el).display.includes('grid')&&el.getBoundingClientRect().width>0);
      return {notary:rect(notary),broker:rect(broker),grid:ancestor?rect(ancestor):null,
       fields:[notary,broker].map(el=>getComputedStyle(el).gridColumnEnd)};
     },slug);
     assert(fees&&!fees.missing&&fees.grid&&fees.notary.width>0&&fees.broker.width>0,
      'Purchase fee fields visible: '+slug+' '+JSON.stringify(fees));
     assert(fees.notary.top<fees.broker.top&&fees.notary.bottom<=fees.broker.top+1,
      'Notar then Makler on separate mobile rows: '+slug+' '+JSON.stringify(fees));
     assert(fees.notary.width>=fees.grid.width*.95&&fees.broker.width>=fees.grid.width*.95,
      'Notar and Makler span entire mobile content width: '+slug+' '+JSON.stringify(fees));
    }
    if(width===390&&slug==='vermietung'){
     const fields=await page.evaluate(()=>{
      const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
      return {interest:rect('.field:has(#rentInterest)'),repayment:rect('.field:has(#rentRepayment)'),financed:rect('.field:has(#rentLtv)'),duration:rect('.field:has(#rentMonths)'),notary:rect('.field:has(#rentNotary)'),broker:rect('.field:has(#rentBroker)'),option:rect('#rentFinancingControls .finance-acq-option'),total:rect('#rentFinancingControls .finance-acq-total'),row:rect('#rentFinancingControls .finance-acq-row')};
     });
     assert(Math.abs(fields.interest.top-fields.repayment.top)<1,'Rental interest and repayment share the first mobile row: '+JSON.stringify(fields));
     assert(fields.financed.top>fields.interest.top&&fields.duration.top>fields.financed.top,'Rental financed share and duration follow interest: '+JSON.stringify(fields));
     assert(fields.notary.top>fields.duration.top&&fields.broker.top>fields.notary.top&&Math.abs(fields.notary.width-fields.financed.width)<2&&Math.abs(fields.broker.width-fields.financed.width)<2,'Rental notary and broker follow duration on separate full-width mobile rows: '+JSON.stringify(fields));
     assert(fields.total.top>fields.broker.top&&Math.abs(fields.total.top-fields.option.top)<1,'Rental acquisition total and financing toggle form the final row: '+JSON.stringify(fields));
     assert(Math.abs(fields.total.left-fields.row.left)<1&&Math.abs(fields.option.right-fields.row.right)<1,'Rental acquisition row spans the available width');
    }
    if(width===390&&['eigennutzung','vermietung','fix-flip'].includes(slug)){
     const rowSelector=slug==='vermietung'?'#rentFinancingControls .finance-acq-row':slug==='eigennutzung'?'#ownFinanceCard .finance-acq-row':'#finance-acq-row-swap-v8403';
     const rateSelector=slug==='vermietung'?'.field:has(#rentInterest)':'.field:has(#interest)';
     const geometry=await page.evaluate(({rowSelector,rateSelector})=>{
      const row=document.querySelector(rowSelector),rate=document.querySelector(rateSelector);
      if(!row||!rate)return null;
      const box=el=>{const r=el.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
      return {row:box(row),rate:box(rate),total:box(row.querySelector('.finance-acq-total')),option:box(row.querySelector('.finance-acq-option'))};
     },{rowSelector,rateSelector});
     assert(geometry&&geometry.total&&geometry.option,'Acquisition row and both controls exist on '+slug);
     assert(Math.abs(geometry.total.top-geometry.option.top)<1,'Acquisition total and checkbox share a row on '+slug+': '+JSON.stringify(geometry));
     assert(Math.abs(geometry.total.left-geometry.rate.left)<2&&Math.abs(geometry.total.width-geometry.rate.width)<2,
       'Acquisition total matches mobile interest field width on '+slug+': '+JSON.stringify(geometry));
     assert(Math.abs(geometry.option.right-geometry.row.right)<2,'Financing checkbox occupies right side on '+slug+': '+JSON.stringify(geometry));
    }
    if(wasOpen===false)await summary.click();
    if(rentalClosed)await page.locator('#rentFinanceToggle').click();
   }
   assert.equal(await page.locator('.nic-step-nav').count(),0,'Redesign step navigation must be absent');
   await page.waitForFunction(()=>document.querySelector('.brand-logo')?.complete&&document.querySelector('.brand-logo')?.naturalWidth>0);
   assert(await page.locator('.brand-logo').evaluate(el=>el.tagName==='IMG'&&el.complete&&el.naturalWidth>0));
   assert(await page.locator('.hero').evaluate(el=>getComputedStyle(el).backgroundImage.includes('immocheck-hero.jpg')));
   assert.equal(await page.locator('.nic-brand-bar').count(),1);
   assert.equal(await page.locator('.hero #nicAccountLink').count(),0);
   assert.equal(await page.locator('.nic-menu-icon').count(),5);
   assert.equal(await page.locator('.nic-tile-active').count(),1,'Exactly one active tile on every route');
   if(slug==='fix-flip'){
    const scenario=page.locator('#scenarioSection');
    assert.equal(await scenario.count(),1,'Only one shared scenario card');
    assert.equal(await scenario.getAttribute('data-nic-content-key'),'flip.szenario-was-ware-wenn','Fix & Flip owns the only scenario access rule');
    await page.evaluate(()=>{const settings=NICSettings.current;NICContentSections.apply({...settings,contentSections:{...settings.contentSections,'flip.szenario-was-ware-wenn':{visible:true,guestAllowed:true}}});});
    assert(await scenario.isVisible(),'Stress-test remains available in Flip');
    await scenario.locator('summary').click();
    await scenario.locator('#stressSalePct').fill('7');
    assert.match(await scenario.locator('#stressSaleLabel').textContent(),/7 %/,'Scenario responds to changed sale assumption');
    assert.equal(await scenario.locator('#stressSale').textContent(),'–','An incomplete project must not show a calculated stress gain');
    await scenario.locator('#stressSalePct').fill('5');
    await scenario.locator('summary').click();
    await page.evaluate(()=>NICContentSections.apply(NICSettings.current));
    await page.evaluate(()=>{
     const section=[...document.querySelectorAll('[data-nic-content-key]')].find(box=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(box.querySelector('h2')?.textContent.trim()||''));
     const key=section.dataset.nicContentKey;
     NICContentSections.apply({...NICSettings.current,contentSections:{...NICSettings.current.contentSections,[key]:{visible:true,guestAllowed:false}}});
    });
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-nic-content-key]')].some(box=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(box.querySelector('h2')?.textContent.trim()||'')&&box.querySelector('.cost-row .nic-masked-value')));
    const masked=await page.evaluate(()=>{
     const section=[...document.querySelectorAll('[data-nic-content-key]')].find(box=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(box.querySelector('h2')?.textContent.trim()||''));
     const style=getComputedStyle(section),box=section.getBoundingClientRect();
     const contentRight=box.right-parseFloat(style.borderRightWidth)-parseFloat(style.paddingRight);
     return [...section.querySelectorAll('.cost-row .nic-masked-value')].map(el=>({
      width:el.getBoundingClientRect().width,right:el.getBoundingClientRect().right,
      rowWidth:el.closest('.cost-row').getBoundingClientRect().width,
      rowRight:el.closest('.cost-row').getBoundingClientRect().right,contentRight
     }));
    });
    assert(masked.length>0,'Guest cost values should be masked');
    assert(masked.every(x=>x.width>0&&x.width<x.rowWidth*.5&&Math.abs(x.right-x.rowRight)<=1&&x.right<=x.contentRight+1),`Masked cost values must match their text width, align to the row edge and remain inside the card: ${JSON.stringify(masked)}`);
    await page.evaluate(()=>NICContentSections.apply(NICSettings.current));
    if(width===1440){
     await page.evaluate(()=>{
      const section=[...document.querySelectorAll('[data-nic-content-key]')].find(box=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(box.querySelector('h2')?.textContent.trim()||''));
      const key=section.dataset.nicContentKey;
      NICContentSections.apply({...NICSettings.current,contentSections:{...NICSettings.current.contentSections,[key]:{visible:true,guestAllowed:true}}});
     });
     const renovation=page.locator('.cost-row').filter({hasText:'Modernisierung'});
     const total=page.locator('.cost-total').filter({hasText:'Gesamt'});
     const original=await page.locator('#reno').inputValue();
     await page.locator('#reno').fill('15000');
     await page.locator('#reno').press('Tab');
     const at15000=await total.innerText();
     assert.match(await renovation.innerText(),/15\.000/,'Manual renovation value appears in the cost breakdown');
     await page.locator('#reno').fill('20000');
     await page.locator('#reno').press('Tab');
     const at20000=await total.innerText();
     assert.notEqual(at20000,at15000,'Changing manual renovation value recalculates the overall project cost');
     await page.locator('#reno').fill(original);
     await page.locator('#reno').press('Tab');
     await page.evaluate(()=>NICContentSections.apply(NICSettings.current));
    }
   }
   if(slug==='eigennutzung'){
    const key=await page.locator('#ownMarketCheckSection').getAttribute('data-nic-content-key');
    assert.equal(key,'own.kaufpreis-check','Purchase price check has its own stable access rule');
    const catalog=require('node:fs').readFileSync('_site/content-sections.json','utf8');
    assert(await page.locator('#scenarioSection').isHidden(),'Shared scenario is not offered in Eigennutzung');
    assert(!JSON.parse(catalog).some(item=>item.key==='own.szenario-was-ware-wenn'),'No obsolete Own scenario catalog row');
    assert.equal(JSON.parse(catalog).filter(item=>item.key==='flip.szenario-was-ware-wenn').length,1,'One Fix & Flip scenario catalog row');

    const entry=JSON.parse(catalog).find(item=>item.key===key);
    assert.equal(entry.title,'2. Kaufpreis-Check');
    const financeKey=await page.locator('#ownFinanceCard').getAttribute('data-nic-content-key');
    assert.equal(financeKey,'own.finanzierung-und-nebenkosten');
    assert(JSON.parse(catalog).some(item=>item.key===financeKey&&item.title==='3. Finanzierung und Nebenkosten'),'Own-use finance card appears in admin catalog');
    await page.evaluate(key=>NICContentSections.apply({...NICSettings.current,contentSections:{...NICSettings.current.contentSections,[key]:{visible:false,guestAllowed:false}}}),financeKey);
    assert(await page.locator('#ownFinanceCard').isHidden(),'Admin rule hides runtime finance card');
    await page.evaluate(()=>NICContentSections.apply(NICSettings.current));
    assert.equal(await page.locator('#ownMarketCheckSection h2').evaluate(el=>getComputedStyle(el).fontSize),await page.evaluate(()=>NICSettings.current.layout.h2+'px'),'Purchase price title follows configured H2 size');
    assert(JSON.parse(catalog).some(item=>item.key==='own.noch-prufen'&&item.title==='Ergebnis und Einschätzung'),'Result status has a stable admin label');
   }
   if(width===390&&['eigennutzung','fix-flip'].includes(slug)){
    const originalOpen=await page.locator('#interest').evaluate(el=>{const d=el.closest('details');const open=d.open;d.open=true;return open;});
    const fields=await page.evaluate(()=>{
     const rect=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
     const rectEl=el=>{const r=el.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right,width:r.width};};
     const durationField=document.querySelector('.finance-duration-swap-v8403');
     const financeGrid=durationField.closest('.quick-grid');
     const acqRow=document.getElementById('finance-acq-row-swap-v8403');
     return {interest:rect('.field:has(#interest)'),repayment:rect('.field:has(#repayment)'),financed:rect('.field:has(#ltv)'),duration:rectEl(durationField),notary:rectEl(financeGrid.querySelector('#notary').closest('.field')),buyBroker:rectEl(financeGrid.querySelector('#buyBroker').closest('.field')),option:rectEl(acqRow.querySelector('.finance-acq-option')),total:rectEl(acqRow.querySelector('.finance-acq-total')),row:rectEl(acqRow),rowStyle:{display:getComputedStyle(acqRow).display,gridTemplateColumns:getComputedStyle(acqRow).gridTemplateColumns,gridRow:getComputedStyle(acqRow).gridRow,position:getComputedStyle(acqRow).position},rowHtml:acqRow.outerHTML.slice(0,1600),parentTag:acqRow.parentElement.tagName,parentClass:acqRow.parentElement.className,parentStyle:{display:getComputedStyle(acqRow.parentElement).display,gridAutoFlow:getComputedStyle(acqRow.parentElement).gridAutoFlow,gridTemplateColumns:getComputedStyle(acqRow.parentElement).gridTemplateColumns,gridTemplateRows:getComputedStyle(acqRow.parentElement).gridTemplateRows},parentHtml:acqRow.parentElement.outerHTML.slice(0,2600)};
    });
    assert(Math.abs(fields.interest.top-fields.repayment.top)<1,'Zins and Tilgung share the first mobile row');
    assert(fields.financed.top>fields.interest.top&&fields.duration.top>fields.financed.top,'Finanzierungsdauer folgt den Finanzierungsannahmen');
    assert(fields.notary.top>fields.duration.top&&fields.buyBroker.top>fields.notary.top&&Math.abs(fields.notary.width-fields.financed.width)<2&&Math.abs(fields.buyBroker.width-fields.financed.width)<2,'Notar vor Makler, jeweils volle eigene Zeile nach Laufzeit: '+JSON.stringify(fields));
    assert(Math.abs(fields.total.left-fields.row.left)<1&&Math.abs(fields.option.right-fields.row.right)<1,'Kaufnebenkosten und Mitfinanzieren füllen gemeinsam die vollständige Zeile');
    assert.equal(await page.locator('#buffer').inputValue(),'','Renovation buffer starts blank');
    if(slug==='eigennutzung')assert.equal(await page.locator('#months').inputValue(),'120','Financing duration starts at 120 months');
    if(slug==='fix-flip'){
     for(const viewport of [{width:320,height:740},{width:390,height:900},{width:844,height:390}]){
      await page.setViewportSize(viewport);
      const financing=await page.evaluate(()=>{
       const box=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
       const field=id=>document.getElementById(id).closest('.field');
       const caption=document.querySelector('#flipFinanceCard .finance-check-label span');
       const text=document.createRange();text.selectNodeContents(caption);
       const label=text.getBoundingClientRect(),checkbox=document.getElementById('financeAcquisition').getBoundingClientRect();
       return {rates:['interest','repayment'].map(id=>box(field(id))),row:box(document.getElementById('finance-acq-row-swap-v8403')),
        broker:box(field('buyBroker')),labelCenter:label.x+label.width/2,checkboxCenter:checkbox.x+checkbox.width/2};
      });
      const [interest,repayment]=financing.rates;
      assert(financing.row.top>=financing.broker.bottom,'Acquisition row follows purchase broker at '+viewport.width);
      assert(Math.abs(financing.labelCenter-financing.checkboxCenter)<2,'Checkbox caption is centered at '+viewport.width);
      assert(Math.abs(interest.top-repayment.top)<1&&Math.abs(interest.width-repayment.width)<1,'Rates share one equal-width row at '+viewport.width);
      assert(Math.abs(interest.left-financing.row.left)<2&&Math.abs(repayment.right-financing.row.right)<2,'Rates fill available width at '+viewport.width);
      const sale=await page.evaluate(()=>{
       const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
       const broker=document.getElementById('sellBroker').closest('.field');
       const other=document.getElementById('otherSaleCosts').closest('.field');
       return {broker:rect(broker),other:rect(other),row:rect(broker.closest('.sale-cost-grid')),input:rect(document.getElementById('sellBroker')),viewport:innerWidth};
      });
      for(const field of [sale.broker,sale.other]){
       assert(Math.abs(field.left-sale.row.left)<1&&Math.abs(field.right-sale.row.right)<1,'Both sale fields span the full mobile row: '+JSON.stringify(sale));
      }
      assert(sale.other.top>=sale.broker.bottom,'Sale broker and additional costs have separate mobile rows');
      assert(sale.input.width>0&&sale.input.left>=0&&sale.input.right<=sale.viewport,'Sale broker input stays inside the mobile viewport');
     }
     await page.setViewportSize({width,height:900});
    }
    await page.evaluate(()=>resetDealCalculatorToDefaults());
    assert.equal(await page.locator('#buffer').inputValue(),'','Reset keeps renovation buffer blank');
    if(slug==='eigennutzung')assert.equal(await page.locator('#months').inputValue(),'120','Reset restores financing duration to 120 months');
    await page.locator('#interest').evaluate((el,open)=>{el.closest('details').open=open;},originalOpen);
   }
   if(width===390&&slug==='budget'){
    for(const id of ['budgetIncomeToggle','budgetExpensesToggle']){
     if(await page.locator('#'+id).getAttribute('aria-expanded')==='false')await page.locator('#'+id).click();
    }
    const incomeIds=['budgetIncomeEmployment','budgetIncomePension','budgetIncomeSupport','budgetIncomeSide','budgetIncomeRent','budgetIncomeOther'];
    const expenseIds=['budgetFood','budgetMobility','budgetInsurance','budgetTelecom','budgetLeisure','budgetChildCosts','budgetExistingLoans','budgetOther'];
    const finishEdit=async(id,value)=>{
     await page.locator('#'+id).fill(value);
     await page.locator('#'+id).press('Tab');
    };
    for(const id of [...incomeIds,...expenseIds])await finishEdit(id,'0');
    const state=()=>page.evaluate(()=>({value:Number(document.getElementById('budgetRateSlider').value),label:document.getElementById('budgetRateSliderValue').textContent,available:document.getElementById('budgetAvailableResult').textContent}));
    const assertRate=async expected=>{
     const current=await state();
     assert(Math.abs(current.value-expected)<0.11,'Committed slider targets safe 35 percent: '+JSON.stringify(current)+' expected '+expected);
     assert.equal(current.label,new Intl.NumberFormat('de-DE',{maximumFractionDigits:1}).format(expected)+' %');
    };
    await finishEdit('budgetIncomeEmployment','4000');await assertRate(35);
    const before=await state();
    await page.locator('#budgetFood').fill('2400');
    assert.deepEqual(await state(),before,'Typing must not update the budget or slider before leaving the field');
    await page.locator('#budgetFood').press('Tab');await assertRate(32.5);
    await page.locator('#budgetRateSlider').evaluate(el=>{el.value='10';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await finishEdit('budgetFood','2600');await assertRate(27.5);
    const beforeIncome=await state();
    await page.locator('#budgetIncomeEmployment').fill('5000');
    assert.deepEqual(await state(),beforeIncome,'Income edits remain provisional before blur');
    await page.locator('#budgetIncomeEmployment').press('Tab');await assertRate(35);
    await finishEdit('budgetIncomeEmployment','0');await assertRate(0);
    const surplus=()=>page.locator('#budgetReserveResult').innerText();
    const euro=n=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:0}).format(n);
    assert.equal(await surplus(),euro(-2600),'Monthly deficit remains signed rather than clipped to zero');
    await finishEdit('budgetFood','0');
    assert.equal(await surplus(),euro(0),'Zero monthly surplus shows an exact currency value');
    await finishEdit('budgetIncomeEmployment','4000');
    await finishEdit('budgetFood','1000,25');
    await page.locator('#budgetRateSlider').evaluate(el=>{el.value='0';el.dispatchEvent(new Event('input',{bubbles:true}));});
    assert.equal(await surplus(),euro(2699.75),'Positive surplus rounds to full euros after expenses, credit rate and financing reserve');
   }
   assert(await page.locator('.nic-tile-active').evaluate(el=>getComputedStyle(el).borderWidth==='2px'),'Active border is shared, including finance');
   assert(await page.locator('.deal-type-option').evaluateAll(els=>els.every(el=>Math.abs(el.getBoundingClientRect().height-els[0].getBoundingClientRect().height)<1)),'All five tile heights must be identical');
   assert(await page.locator('.nic-brand-bar').evaluate(bar=>{
    const bounds=bar.getBoundingClientRect();
    const rendered=[...bar.children].filter(element=>element.getClientRects().length);
    return rendered.length>0&&rendered.every(element=>{
     const rect=element.getBoundingClientRect();
     return rect.left>=bounds.left-1&&rect.right<=bounds.right+1;
    });
   }), 'Rendered brand bar content must stay inside its width');
   const shell=await page.evaluate(()=>{
    const box=e=>{const r=e.getBoundingClientRect();return [r.x,r.width,r.height].map(v=>Math.round(v));};
    return {header:box(document.querySelector('.hero')),menu:box(document.querySelector('.deal-type-row')),tiles:[...document.querySelectorAll('.deal-type-option')].map(box)};
   });
   if(!geometry.has(width))geometry.set(width,shell);else assert.deepEqual(shell,geometry.get(width),'Shared header and menu geometry must remain identical across routes');
   assert.equal(await page.locator('#nicAccountLink').getAttribute('aria-label'),'Jetzt anmelden','Icon-only account action keeps its accessible name');
   if(width<=700){
    const action=await page.locator('#nicAccountLink').evaluate(el=>{const s=getComputedStyle(el);return {text:el.innerText.trim(),border:parseFloat(s.borderTopWidth),background:s.backgroundColor,image:s.backgroundImage,icon:!!el.querySelector('svg')};});
    assert.equal(action.text,'','Mobile account action uses only its icon');
    assert.equal(action.border,0,'Mobile account icon has no frame');
    assert.equal(action.background,'rgba(0, 0, 0, 0)','Mobile account icon has no filled button background');
    assert.equal(action.image,'none','Mobile account icon has no gradient');
    assert(action.icon,'Mobile account icon remains present');
   }else assert.equal(await page.locator('#nicAccountLink').innerText(),'Jetzt anmelden');
   if(slug!=='finanzierungsrechner')assert(!(await page.locator('.footer-note').innerText()).includes('Der Deal Check ist eine Kalkulationshilfe'));
   assert.equal(await page.locator('.footer-version').count(),0,'Public footer must not display an app version');
   assert.equal(await page.locator('.hero').evaluate(el=>parseFloat(getComputedStyle(el).borderTopLeftRadius)),0,'Header top-left corner must be square');
   assert.equal(await page.locator('.hero').evaluate(el=>parseFloat(getComputedStyle(el).borderTopRightRadius)),0,'Header top-right corner must be square');
   assert.equal(await page.locator('.nic-brand-bar').evaluate(el=>parseFloat(getComputedStyle(el).borderTopLeftRadius)),0,'White header top-left corner must be square');
   assert.equal(await page.locator('.nic-brand-bar').evaluate(el=>parseFloat(getComputedStyle(el).borderTopRightRadius)),0,'White header top-right corner must be square');
   if(width===390&&slug==='budget'){
    await page.evaluate(()=>window.scrollTo(0,420));
    await page.waitForFunction(()=>window.scrollY>200);
    const sticky=await page.locator('#nicBrandBar').evaluate(el=>{
     const r=el.getBoundingClientRect(),css=getComputedStyle(el);
     const hero=document.querySelector('.app>.hero')?.getBoundingClientRect();
     return {top:r.top,bottom:r.bottom,position:css.position,heroTop:hero?.top};
    });
    assert.equal(sticky.position,'sticky','Brand navigation is sticky on mobile');
    assert(Math.abs(sticky.top)<2,'Brand navigation stays at top when scrolled: '+JSON.stringify(sticky));
    assert(sticky.heroTop<0,'Large hero scrolls normally below sticky brand bar: '+JSON.stringify(sticky));
    await page.evaluate(()=>window.scrollTo(0,0));
   }
   assert.equal(await page.locator('.footer-note').evaluate(el=>parseFloat(getComputedStyle(el).borderBottomLeftRadius)),0,'Footer bottom-left corner must be square');
   assert.equal(await page.locator('.footer-note').evaluate(el=>parseFloat(getComputedStyle(el).borderBottomRightRadius)),0,'Footer bottom-right corner must be square');
   const reject=page.getByRole('button',{name:'Ablehnen',exact:true});if(await reject.isVisible())await reject.click();
   const cookie=page.locator('#nicConsentSettings');if(await cookie.count())assert.equal(await cookie.evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   await page.locator('#nicAccountLink').click();
   await page.locator('#nicLoginTitle').waitFor({state:'visible'});
   await page.getByRole('button',{name:'Abbrechen',exact:true}).click();
   assert.equal(await page.locator('#nicConsentSettings').count(),1,'Cookie settings control must remain available');
   for(const legal of ['impressum','agbs','datenschutz','haftungsausschluss']){
    const footerLegal=page.locator('#nicFooterLegal');if(await footerLegal.count()&&!await footerLegal.evaluate(el=>el.open))await footerLegal.locator('summary').click();
    await page.locator(`[data-legal-placeholder="${legal}"]`).click();
    await page.locator('#nicLegalPanel').waitFor({state:'visible'});
    assert((await page.locator('.nic-legal-card').innerText()).trim().length>0,'Legal content must exist on every route');
    assert.equal(await page.locator('#nicLegalPanel .nic-admin-back').getAttribute('aria-label'),'Zurück zur vorherigen Seite');
    const origin=await page.evaluate(()=>{window.nicLegalDocumentMarker='return-without-reload';return history.state.nicLegalReturn;});
    const inputs=await page.locator('main input').evaluateAll(els=>els.map(el=>[el.id,el.value,el.checked]));
    await page.locator('#nicLegalPanel .nic-admin-back').click();
    await page.locator('#nicLegalPanel').waitFor({state:'hidden'});
    await page.waitForFunction(origin=>location.pathname+location.search+location.hash===origin.url&&Math.abs(window.scrollY-origin.y)<3,origin);
    assert.equal(new URL(page.url()).pathname,'/'+slug+'/','Legal return keeps the original calculator');
    assert.equal(await page.evaluate(()=>window.nicLegalDocumentMarker),'return-without-reload','Legal return must preserve the document');
    assert.deepEqual(await page.locator('main input').evaluateAll(els=>els.map(el=>[el.id,el.value,el.checked])),inputs,'Legal return must preserve calculator inputs');
   }
   if(slug==='finanzierungsrechner'){
    await page.evaluate(()=>{for(const [id,value] of Object.entries({loan:300000,interest:4,repay:2,extra:5,years:10})){const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}});
    let expected=300000;const r=.04/12,f=Math.pow(1+r,12);
    for(let y=0;y<10;y++)expected=Math.max(0,expected*f-1500*(f-1)/r-15000);
    const actual=Number((await page.locator('#balance').innerText()).replace(/[^0-9,-]/g,'').replace(',','.'));
    assert(Math.abs(actual-expected)<1,'Remaining debt differs');
    assert(await page.locator('#repayChart path').count()>0);
   }
   await page.evaluate(()=>{const s=JSON.parse(JSON.stringify(NICSettings.current));s.layout.font='georgia';s.layout.bodySize=20;s.layout.h2=24;s.layout.subtextSize=17;NICSettings.save(s);NICSettings.apply(s);});
   assert(await page.locator('.footer-note').evaluate(el=>getComputedStyle(el).fontSize===NICSettings.current.layout.subtextSize+'px'&&getComputedStyle(el).fontFamily.includes('Georgia')));
   assert(await page.locator('.deal-type-title').evaluate(el=>getComputedStyle(el).fontSize==='24px'));
   if(slug==='finanzierungsrechner'){
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const typography=await page.evaluate(()=>{
     const size=el=>getComputedStyle(el).fontSize;
     const repay=[...document.querySelectorAll('#nicFinanceModule [data-finance-id="repayChart"] text, #repayChart text')];
     const rates=[...document.querySelectorAll('#nicFinanceModule [data-finance-id="rateChart"] text, #rateChart text')];
     const scenario=[...document.querySelectorAll('#nicFinanceModule .refinance-slider .rangehead *, .refinance-slider .rangehead *')];
     const chartSize=el=>{const svg=el.closest('svg');return Number.parseFloat(size(el))*svg.clientWidth/svg.viewBox.baseVal.width;};
     return {repay:repay.map(chartSize),rates:rates.map(chartSize),scenario:scenario.map(size),repayText:repay.map(el=>el.textContent.trim()),rateText:rates.map(el=>el.textContent.trim())};
    });
    assert(typography.repay.length>=2&&typography.repay.every(font=>Math.abs(font-17)<.05),'Start/Jahr 10 follow Untertexte (px): '+JSON.stringify(typography));
    assert(typography.rates.length>=5&&typography.rates.every(font=>Math.abs(font-17)<.05),'Rate chart percentages and year labels follow Untertexte (px): '+JSON.stringify(typography));
    assert(typography.scenario.length>=3&&typography.scenario.every(font=>font==='17px'),'Scenario slider percentages follow Untertexte (px): '+JSON.stringify(typography));
    const sliderLabels=await page.locator('.refinance-slider .rangehead:visible').evaluate(row=>{
     const {left,right,width}=row.getBoundingClientRect();
     const [minimum,output,maximum]=Array.from(row.children,el=>el.getBoundingClientRect());
     const note=row.closest('.card').querySelector('.refinance-note');
     return {left:minimum.left-left,right:right-maximum.right,
      center:output.left+output.width/2-(left+width/2),
      alignment:Array.from(row.children,el=>getComputedStyle(el).textAlign),
      language:note.lang,hyphens:getComputedStyle(note).hyphens};
    });
    assert(Math.abs(sliderLabels.left)<1&&Math.abs(sliderLabels.right)<1&&Math.abs(sliderLabels.center)<1,
     'Scenario slider endpoints and selected rate are aligned across the full width');
    assert.deepEqual(sliderLabels.alignment,['left','center','right']);
    assert.equal(sliderLabels.language,'de');
    assert.equal(sliderLabels.hyphens,'auto');
    assert.deepEqual(typography.repayText,['Start','Jahr 10'],'Repayment chart endpoint labels are present');
    assert.equal(await page.locator('.bottom-primary').first().textContent(),'Neu berechnen');
   }
   // Cost chart labels, amounts and totals must follow the admin 'Untertexte (px)' size.
   if(['eigennutzung','fix-flip'].includes(slug)){
    const costTypography=await page.evaluate(()=>{
     const chart=[...document.querySelectorAll('section,.card')].find(el=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(el.querySelector('h2')?.textContent.trim()||'')&&el.querySelector('.cost-row'));
     if(!chart)return null;
     const rows=[...chart.querySelectorAll('.cost-row')];
     const texts=rows.flatMap(row=>[...row.querySelectorAll('*')].filter(el=>el.children.length===0&&el.textContent.trim()&&getComputedStyle(el).display!=='none'));
     const total=[...chart.querySelectorAll('*')].find(el=>el.children.length===0&&el.textContent.trim()==='Gesamt');
     return {rows:rows.length,labels:rows.map(row=>row.innerText.trim()),fonts:texts.map(el=>getComputedStyle(el).fontSize),total:total?getComputedStyle(total).fontSize:null};
    });
    const expectedCostRows=slug==='eigennutzung'?6:7;
    assert(costTypography&&costTypography.rows>=expectedCostRows,'Cost breakdown rows exist');
    assert(costTypography.fonts.length>=expectedCostRows&&costTypography.fonts.every(font=>font==='17px'),
      'Cost chart captions and amounts use Untertexte 17px: '+JSON.stringify(costTypography));
    assert.equal(costTypography.total,'17px','Cost chart overall total uses Untertexte');
    const hasSaleCostRow=costTypography.labels.some(label=>label.includes('Verkaufskosten'));
    assert.equal(hasSaleCostRow,slug==='fix-flip','Sale-cost chart row is shown only in Fix & Flip');
    if(slug==='eigennutzung'){
     const saleFieldsHidden=await page.evaluate(()=>['sellBroker','otherSaleCosts'].map(id=>{
      const field=document.getElementById(id)?.closest('.field');
      return !field||field.getClientRects().length===0;
     }));
     assert.deepEqual(saleFieldsHidden,[true,true],'Sale-cost inputs are hidden in own-use financing');
    }
   }
   for(const selector of ['.bottom-actions>.bottom-primary','.bottom-actions>.bottom-pdf']){
    assert.equal(await page.locator(selector).first().evaluate(el=>getComputedStyle(el).fontSize),'17px','Action label follows Untertexte (px)');
   }
   // Comprehensive typography coverage: every visible text node must map to
   // one of the seven Admin sizes, and Systemschrift must reach the node.
   const typographyAudit=await page.evaluate(()=>{
    const original=JSON.parse(JSON.stringify(NICSettings.current));
    const preview=JSON.parse(JSON.stringify(original));
    Object.assign(preview.layout,{font:'system',bodySize:21,subtextSize:25,
      hintSize:13,h1:40,h2:29,h3:23,h4:17});
    NICSettings.apply(preview);
    const sizes=new Set(['21px','25px','13px','40px','29px','23px','17px']);
    const failures=[],fontFailures=[];
    let examined=0;
    const bodyMappedTexts=[...document.querySelectorAll('.nic-body-font-text')]
      .filter(el=>el.textContent.trim()==='Weitere Finanzierung berücksichtigen')
      .map(el=>getComputedStyle(el).fontSize);
    const skip=new Set(['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','OPTION','SVG','PATH','TITLE']);
    for(const el of document.querySelectorAll('.app *')){
     if(skip.has(el.tagName)||el.closest('svg')||el.closest('.nic-admin-open'))continue;
     if(!Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()))continue;
     const ownText=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
     if(!ownText||/^[+−×↓↑✓✔→←✕❮❯]$/.test(ownText))continue;
     const cs=getComputedStyle(el),box=el.getBoundingClientRect();
     if(cs.display==='none'||cs.visibility==='hidden'||!box.width||!box.height)continue;
     examined++;
     const info={text:ownText.slice(0,55),tag:el.tagName,id:el.id,
       cls:typeof el.className==='string'?el.className.slice(0,90):'',
       size:cs.fontSize};
     const responsiveHero=el.matches('.hero.nic-responsive-header>h1');
     const reducedReset=el.matches('.nic-clear-reno')&&
       Math.abs(parseFloat(cs.fontSize)-parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nic-body-font-size'))*.8)<.01&&
       Math.abs(box.width-30.4)<.1&&Math.abs(box.height-32)<.1;
     if(!sizes.has(cs.fontSize)&&!responsiveHero&&!reducedReset&&failures.length<35)failures.push(info);
     if(!cs.fontFamily.includes('Segoe UI')&&fontFailures.length<12)
      fontFailures.push({...info,font:cs.fontFamily});
    }
    NICSettings.apply(original);
    return {examined,failures,fontFailures,bodyMappedTexts};
   });
   if(typographyAudit.failures.length||typographyAudit.fontFailures.length)
    console.log('TYPOGRAPHY_AUDIT',width,slug,JSON.stringify(typographyAudit));
   assert(typographyAudit.examined>20,'No visible typography audited');
   assert.deepEqual(typographyAudit.failures,[],'All text must map to an Admin font size');
   assert.deepEqual(typographyAudit.fontFailures,[],'All text must follow Systemschrift');
   if(slug==='eigennutzung'){
    assert(typographyAudit.bodyMappedTexts.length>0,'The additional-financing title is tagged for Grundschriftgröße (px)');
    assert(typographyAudit.bodyMappedTexts.every(size=>size==='21px'),'The additional-financing title follows Grundschriftgröße (px): '+JSON.stringify(typographyAudit.bodyMappedTexts));
   }
   // Verify the real current Admin settings (not repository fallback values)
   // on portrait, small-phone, tablet and landscape viewports.
   const liveSnapshot=await page.evaluate(()=>{
    const saved=JSON.parse(JSON.stringify(NICSettings.current));
    const values=JSON.parse(JSON.stringify(saved));
    Object.assign(values.layout,{font:'system',bodySize:18,subtextSize:15,
      hintSize:14,h1:40,h2:25,h3:20,h4:14});
    NICSettings.apply(values);
    return saved;
   });
   try {
    for(const viewport of [
     {width:320,height:740},{width:390,height:844},
     {width:768,height:1024},{width:844,height:390}
    ]) {
     await page.setViewportSize(viewport);
     const result=await page.evaluate(()=>{
      const root=document.querySelector('.app');
      const targets=['.hero h1','.bottom-actions>.bottom-primary',
        '.bottom-actions>.bottom-pdf','.bottom-actions>.bottom-save'];
      const elements=targets.map(q=>root.querySelector(q)).filter(Boolean);
      const boxes=elements.map(el=>{
       const r=el.getBoundingClientRect();return {name:el.className||el.tagName,
        left:r.left,right:r.right,width:r.width};
      });
      const font=getComputedStyle(document.body).fontFamily;
      const sample=document.querySelector('.app .sub,.app .subtitle,.app .section-subtitle');
      const subSize=sample?getComputedStyle(sample).fontSize:null;
      const overflow=[...document.querySelectorAll('body *')].map(el=>{const r=el.getBoundingClientRect();return {tag:el.tagName,id:el.id,cls:typeof el.className==='string'?el.className.slice(0,80):'',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,position:getComputedStyle(el).position};}).filter(x=>x.right>innerWidth+1||x.left< -1||x.scrollWidth>x.clientWidth+1).sort((a,b)=>b.right-a.right).slice(0,18);
       return {pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,
       bodyFont:font,subSize,boxes,overflow};
     });
     assert(result.bodyFont.includes('Segoe UI'),'Systemschrift active: '+JSON.stringify(result));
     if(result.subSize)assert.equal(result.subSize,'15px','Admin Untertexte stay at 15px');
     assert(result.pageWidth<=viewport.width+1,
       'No horizontal overflow with actual Admin font sizes: '+slug+' '+JSON.stringify({viewport,result}));
     assert(result.boxes.every(x=>x.left>=-1&&x.right<=viewport.width+1),
       'All primary controls stay visible: '+slug+' '+JSON.stringify({viewport,result}));
    }
   } finally {
    await page.evaluate(saved=>NICSettings.apply(saved),liveSnapshot);
    await page.setViewportSize({width,height:900});
   }
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1?[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).map(e=>({tag:e.tagName,id:e.id,c:e.className,w:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right})).slice(0,12):[]);
   assert.deepEqual(overflow,[],'No horizontal page overflow');
   assert.equal(await page.locator('.mini').first().evaluate(e=>getComputedStyle(e).fontSize),'12px');
   const sub=page.locator('.sub,.subtitle,.card>h2+p:not(.mini)').first();if(await sub.count())assert.equal(await sub.evaluate(e=>getComputedStyle(e).fontSize),await page.evaluate(()=>NICSettings.current.layout.subtextSize+'px'));
   // Verify the user's current Admin values as a separate live preview:
   // Systemschrift and Untertexte=25px, without changing stored defaults.
   if(['eigennutzung','fix-flip'].includes(slug)){
    const savedForPreview=await page.evaluate(()=>{
     const original=JSON.parse(JSON.stringify(NICSettings.current));
     const preview=JSON.parse(JSON.stringify(original));
     preview.layout.font='system';preview.layout.subtextSize=25;
     NICSettings.apply(preview);
     return original;
    });
    const actual=await page.evaluate(()=>{
     const card=[...document.querySelectorAll('section,.card')].find(el=>/^(?:5\. )?Wo geht das Geld hin\?$/.test(el.querySelector('h2')?.textContent.trim()||'')&&el.querySelector('.cost-row'));
     const leafText=[...card.querySelectorAll('.cost-row *')].filter(el=>el.children.length===0&&el.textContent.trim()&&getComputedStyle(el).display!=='none');
     const total=[...card.querySelectorAll('*')].find(el=>el.children.length===0&&el.textContent.trim()==='Gesamt');
     return {textSizes:leafText.map(el=>getComputedStyle(el).fontSize),
       fonts:leafText.map(el=>getComputedStyle(el).fontFamily),
       totalSize:total&&getComputedStyle(total).fontSize,
       bodyFont:getComputedStyle(document.body).fontFamily};
    });
    assert(actual.textSizes.length>=7&&actual.textSizes.every(x=>x==='25px'),
      'User Admin Untertexte=25px applies to all cost labels and values: '+JSON.stringify(actual));
    assert.equal(actual.totalSize,'25px','User Admin Untertexte=25px applies to Gesamt');
    assert(actual.bodyFont.includes('Segoe UI')&&actual.fonts.every(x=>x.includes('Segoe UI')),
      'Systemschrift must be inherited by all cost texts: '+JSON.stringify(actual));
    await page.evaluate(original=>NICSettings.apply(original),savedForPreview);
   }
   await page.screenshot({path:`tmp/${width}-${slug}.png`,fullPage:true});
   await page.evaluate(()=>{NICSettings.discard();});
   assert.deepEqual(errors,[]);page.removeListener('pageerror',listener);
   console.log('PASS original',width,slug);
  }
 }
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:8766/budget/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.NICSettings?.ready&&document.querySelector('.nic-tile-active')?.dataset.calculator==='budget');
  for(const [slug,key] of [['fix-flip','flip'],['finanzierungsrechner','finance'],['eigennutzung','own'],['vermietung','rent'],['budget','budget']]){
   const navigationTile=slug==='finanzierungsrechner'
    ? page.locator('#nicFinancingTab')
    : page.locator(`.deal-type-option[data-href="/${slug}/"]`);
   await navigationTile.click();
   await page.waitForURL('http://127.0.0.1:8766/'+slug+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.NICSettings?.ready);
   await page.waitForFunction(k=>document.querySelector('.nic-tile-active')?.dataset.calculator===k,key);
   assert.equal(await page.locator('.nic-tile-active').count(),1);
   assert.equal(await page.locator('.nic-tile-active').evaluate(e=>getComputedStyle(e).borderWidth),'2px');
  }
  console.log('PASS real navigation transitions',width);
 }
 await page.route('**/backend-config.json',r=>r.fulfill({json:{enabled:false}}));
 await page.goto('http://127.0.0.1:8766/#admin-layout',{waitUntil:'domcontentloaded'});
 const admin=page.locator('#nicAdminContent');
 await admin.locator('#settingsForm').waitFor({state:'visible'});
 assert.equal(await page.locator('#nicAdminFrame').count(),0,'Administration is part of the main document');
 await admin.locator('#layout-subtextSize').waitFor({state:'visible'});
 assert.equal(await admin.locator('#layout-subtextSize').inputValue(),'14');
 assert.equal(await admin.locator('#layout-hintSize').inputValue(),'12');
 await admin.locator('#layout-subtextSize').fill('17');await admin.locator('#layout-hintSize').fill('11');
  await admin.locator('#saveSettings').click();
 assert.equal(await page.evaluate(()=>NICSettings.current.layout.subtextSize),17);
 assert.equal(await page.evaluate(()=>NICSettings.current.layout.hintSize),11);
 await page.reload({waitUntil:'domcontentloaded'});
 await admin.locator('#layout-subtextSize').waitFor({state:'visible'});
 assert.equal(await admin.locator('#layout-subtextSize').inputValue(),'17');
 assert.equal(await admin.locator('#layout-hintSize').inputValue(),'11');
 await admin.locator('#layout-expandBackground').fill('#123456');
 await admin.locator('#layout-expandBorder').fill('#654321');
 await admin.locator('#layout-expandGlyphSize').fill('24');
 await admin.locator('#layout-expandPadding').fill('6');
 await admin.locator('#saveSettings').click();
 const savedExpand=await page.evaluate(()=>NICSettings.current.layout);
 assert.equal(savedExpand.expandBackground,'#123456');assert.equal(savedExpand.expandBorder,'#654321');
 assert.equal(savedExpand.expandGlyphSize,24);assert.equal(savedExpand.expandPadding,6);
 await page.reload({waitUntil:'domcontentloaded'});
 await admin.locator('#layout-expandBackground').waitFor({state:'visible'});
 assert.equal(await admin.locator('#layout-expandBackground').inputValue(),'#123456');
 assert.equal(await admin.locator('#layout-expandBorder').inputValue(),'#654321');
 assert.equal(await admin.locator('#layout-expandGlyphSize').inputValue(),'24');
 assert.equal(await admin.locator('#layout-expandPadding').inputValue(),'6');
 await admin.locator('#layout-expandBackground').fill('#FDE68A');
 await admin.locator('#layout-expandBorder').fill('#FDE68A');
 await admin.locator('#layout-expandGlyphSize').fill('19.2');
 await admin.locator('#layout-expandPadding').fill('0');
 await admin.locator('#layout-footerExpandBackground').fill('#111827');
 await admin.locator('#layout-footerExpandBorder').fill('#FDE68A');
 await admin.locator('#layout-footerExpandInk').fill('#FFFFFF');
 await admin.locator('#layout-footerExpandGlyphSize').fill('16');
 await admin.locator('#layout-footerExpandPadding').fill('3');
 await admin.locator('#saveSettings').click();
 const savedFooterExpand=await page.evaluate(()=>NICSettings.current.layout);
 assert.equal(savedFooterExpand.footerExpandBackground,'#111827');
 assert.equal(savedFooterExpand.footerExpandBorder,'#FDE68A');
 assert.equal(savedFooterExpand.footerExpandInk,'#FFFFFF');
 assert.equal(savedFooterExpand.footerExpandGlyphSize,16);assert.equal(savedFooterExpand.footerExpandPadding,3);
 await page.evaluate(()=>{const s=JSON.parse(JSON.stringify(NICSettings.current));s.access.budgetInsightsLoginRequired=true;s.contentSections['legacy.export-check']={visible:false,guestAllowed:false};NICSettings.save(s);NICSettings.apply(s);});
 const exportDownloadPromise=page.waitForEvent('download');await admin.locator('#exportSettings').click();const exportDownload=await exportDownloadPromise;
 const exportPath=await exportDownload.path();const archived=JSON.parse(require('fs').readFileSync(exportPath,'utf8'));
 assert.match(exportDownload.suggestedFilename(),/^Neustart-ImmoCheck_Website-Einstellungen_\d{4}-\d{2}-\d{2}\.json$/);
 assert.equal(archived.layout.subtextSize,17,'Export includes layout controls');
 assert.equal(archived.contentSections['legacy.export-check'].guestAllowed,false,'Export preserves saved rules not currently in the admin catalog');
 assert.equal(archived.access.budgetInsightsLoginRequired,true,'Export preserves access flags without a visible checkbox');
 assert(!Object.keys(archived).some(key=>/user|account/i.test(key)),'Configuration export excludes user accounts');
 await page.evaluate(()=>{const s=JSON.parse(JSON.stringify(NICSettings.current));delete s.contentSections['legacy.export-check'];s.access.budgetInsightsLoginRequired=false;NICSettings.save(s);});
 await admin.locator('#importSettings').setInputFiles(exportPath);
 await page.waitForFunction(()=>document.getElementById('saveState')?.textContent==='Ungespeicherte Änderungen');
 await admin.locator('#saveSettings').click();
 await page.waitForFunction(()=>NICSettings.current.access.budgetInsightsLoginRequired===true&&NICSettings.current.contentSections['legacy.export-check']?.guestAllowed===false);
 await page.reload({waitUntil:'domcontentloaded'});
 await admin.locator('#layout-footerExpandBackground').waitFor({state:'visible'});
 assert.equal(await admin.locator('#layout-footerExpandBackground').inputValue(),'#111827');
 assert.equal(await admin.locator('#layout-footerExpandBorder').inputValue(),'#FDE68A');
 assert.equal(await admin.locator('#layout-footerExpandInk').inputValue(),'#FFFFFF');
 assert.equal(await admin.locator('#layout-footerExpandGlyphSize').inputValue(),'16');
 assert.equal(await admin.locator('#layout-footerExpandPadding').inputValue(),'3');
 await admin.locator('#layout-footerExpandBackground').fill('#EDF3FF');
 await admin.locator('#layout-footerExpandBorder').fill('#C7D8FF');
 await admin.locator('#layout-footerExpandInk').fill('#2563EB');
 await admin.locator('#layout-footerExpandGlyphSize').fill('16');
 await admin.locator('#layout-footerExpandPadding').fill('0');
 await admin.locator('#saveSettings').click();
 // Native administration shares the document and browser scroll on every tab.
 for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:844,height:390}]){
  await page.setViewportSize(viewport);
  await page.locator('#heroTitle').evaluate(el=>el.textContent='Lohnt sich der Kauf dieser Eigentumswohnung?');
  await page.waitForFunction(()=>document.getElementById('heroTitle').textContent==='Admin-Bereich');
  if(viewport.width<=700||viewport.height<=600){
   const widths=await admin.locator('.configuration-tools .tool-row').evaluate(row=>({row:row.getBoundingClientRect().width,items:[...row.children].filter(el=>el.matches('button,.import-label')).map(el=>el.getBoundingClientRect().width)}));
   assert(widths.items.every(width=>Math.abs(width-widths.row)<2),'Mobile configuration actions use the full row width');
  }
  if(viewport.width>1024&&viewport.height>600){
   const actionAlignment=await admin.locator('.configuration-tools .tool-row').evaluate(row=>[...row.children].filter(el=>el.matches('button,.import-label')).map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height};}));
   assert(actionAlignment.length===3&&actionAlignment.every(item=>Math.abs(item.top-actionAlignment[0].top)<1&&Math.abs(item.bottom-actionAlignment[0].bottom)<1),'Configuration actions share one aligned row: '+JSON.stringify(actionAlignment));
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  const nativeGesture=await admin.evaluate(root=>{
   const event=new Event('touchmove',{bubbles:true,cancelable:true});root.dispatchEvent(event);
   return {cancelled:event.defaultPrevented,document:root.ownerDocument===document};
  });
  assert(nativeGesture.document&&!nativeGesture.cancelled,'Admin content uses native document gestures without custom touch interception');
  const toolbarStyle=await page.locator('.nic-admin-toolbar').evaluate(bar=>{
   const inspect=selector=>{const style=getComputedStyle(bar.querySelector(selector));return {font:style.fontFamily,size:style.fontSize,weight:style.fontWeight,color:style.color,background:style.backgroundColor,border:style.borderTopWidth};};
   return {back:inspect('.nic-admin-back'),logout:inspect('.nic-admin-logout')};
  });
  assert.deepEqual(toolbarStyle.back,toolbarStyle.logout,'Admin back link shares the logout action typography and unboxed styling');
  assert.equal(toolbarStyle.back.background,'rgba(0, 0, 0, 0)');
  assert.equal(toolbarStyle.back.border,'0px');
  const headerToggle=page.locator('.nic-brand-bar .nic-menu-toggle');
  if(await headerToggle.isVisible()){
   await page.evaluate(()=>window.scrollTo(0,0));
   await headerToggle.click();
   const dropdown=await page.locator('[data-nic-site-nav]').evaluate(nav=>{
    const n=nav.getBoundingClientRect(),h=nav.closest('.nic-brand-bar').getBoundingClientRect(),link=nav.querySelector('a'),r=link.getBoundingClientRect();
    return {top:n.top,headerBottom:h.bottom,hit:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('[data-nic-site-nav]')===nav};
   });
   assert(Math.abs(dropdown.top-dropdown.headerBottom)<3&&dropdown.hit,'Header burger opens directly below the admin header and remains clickable: '+JSON.stringify(dropdown));
   await headerToggle.click();
  }
  const tabs=admin.locator('.admin-tabs button');
  const toggle=admin.locator('.admin-menu-toggle');
  assert.equal(await toggle.isVisible(),true,'Same admin menu is available on desktop, portrait and landscape');
  {
   assert(!(await admin.locator('.admin-tabs').isVisible()),'Shared section list starts collapsed');
   await toggle.click();
   assert(await admin.locator('.admin-tabs').isVisible(),'Shared section list opens');
   const rows=await tabs.evaluateAll(items=>items.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};}));
   assert(rows.every((row,i)=>i===0||row.top>=rows[i-1].bottom-1),'Shared menu rows never overlap');
   await page.keyboard.press('Escape');
   assert(!(await admin.locator('.admin-tabs').isVisible()),'Escape closes shared section list');
  }
  for(let i=0;i<await tabs.count();i++){
   await toggle.click();
   const label=await tabs.nth(i).innerText();
   await tabs.nth(i).click();
   {
    assert(!(await admin.locator('.admin-tabs').isVisible()),'Selecting a section closes the shared list');
    assert((await toggle.innerText()).includes(label),'Shared trigger shows the active section');
   }
   assert.equal(await admin.locator('.save-bar').evaluate(el=>getComputedStyle(el).position),'static','Save bar stays in normal flow on each admin tab');
   const tab=await tabs.nth(i).getAttribute('aria-controls');
   assert(await admin.locator('#'+tab).isVisible(),'Selected admin content is visible in the shared page');

  }
  await page.evaluate(()=>window.scrollTo(0,0));
  const top=await page.locator('.nic-brand-bar').evaluate(el=>el.getBoundingClientRect().top);
  await page.evaluate(()=>window.scrollTo(0,250));
  await page.waitForFunction(()=>window.scrollY>100);
  const scroll=await page.evaluate(()=>window.scrollY);
  const moved=await page.locator('.nic-brand-bar').evaluate(el=>el.getBoundingClientRect().top);
  assert(Math.abs(moved)<2,'Admin brand bar remains sticky at viewport top: '+JSON.stringify({top,moved,scroll}));
  assert.equal(await page.locator('#nicAdminFrame').count(),0,'No independent admin browsing context exists');
 }
 console.log('PASS admin single-page scrolling: all tabs, nonsticky save bar and sticky brand bar on desktop, portrait and landscape');
 await page.setViewportSize({width:1440,height:900});
 // Use a pre-471 local ABC catalog and the actual Admin editor/save path.
 const previousABCSettings=await page.evaluate(async()=>{
  const before=JSON.parse(JSON.stringify(NICSettings.current));
  const rows=(await (await fetch('/immobilien-abc.json')).json()).filter(r=>r.id!=='break-even-miete');
  rows.find(r=>r.id==='cashflow').explanation='Eigene Cashflow-Definition';
  NICSettings.save({...before,meta:{...before.meta,immobilienABCVersion:1,immobilienABC:JSON.stringify(rows)}});
  return before;
 });
 await page.goto('http://127.0.0.1:8766/#admin-immobilien-abc',{waitUntil:'domcontentloaded'});await page.reload({waitUntil:'domcontentloaded'});
 await admin.locator('#abcAdminSearch').waitFor({state:'visible'});
 await admin.locator('#abcAdminSearch').fill('Break-even-Miete');
 const beRecord=admin.locator('.nic-abc-admin-record').filter({has:page.locator('summary strong',{hasText:/^Break-even-Miete$/})});
 await beRecord.waitFor({state:'visible'});assert.equal(await beRecord.count(),1);
 await beRecord.locator('summary').click();await beRecord.locator('[data-abc-field="explanation"]').fill('Eigene Break-even-Definition');
 await admin.locator('#saveSettings').click();
 await page.waitForFunction(()=>NICSettings.current.meta.immobilienABCVersion===2);
 const storedABC=await page.evaluate(()=>JSON.parse(NICSettings.current.meta.immobilienABC));
 assert.equal(storedABC.find(r=>r.id==='break-even-miete').explanation,'Eigene Break-even-Definition');
 assert.equal(storedABC.find(r=>r.id==='cashflow').explanation,'Eigene Cashflow-Definition');
 await page.reload({waitUntil:'domcontentloaded'});await admin.locator('#abcAdminSearch').waitFor({state:'visible'});
 await admin.locator('#abcAdminSearch').fill('Break-even-Miete');await beRecord.locator('summary').click();
 assert.equal(await beRecord.locator('[data-abc-field="explanation"]').inputValue(),'Eigene Break-even-Definition');
 await page.evaluate(previous=>NICSettings.save(previous),previousABCSettings);
 console.log('PASS migrated ABC entry in actual admin; separate custom terms survive save and reload.');

 await page.goto('http://127.0.0.1:8766/budget/',{waitUntil:'domcontentloaded'});
 await page.locator('.footer-note').waitFor({state:'visible'});
 assert.equal(await page.locator('.footer-note').evaluate(e=>getComputedStyle(e).fontSize),'17px');
 assert.equal(await page.locator('.footer-note a').first().evaluate(e=>getComputedStyle(e).fontSize),'17px');
 console.log('PASS admin: secondary typography fields, save and reload; footer follows subtext size');
 // Native user portal uses the same document and existing profile API.
 await page.route('**/backend-config.json',route=>route.fulfill({json:{enabled:true,apiUrl:'https://neustart-immocheck.de/api/index.php'}}));
 const profileUser={id:17,email:'profile@example.test',role:'user',first_name:'Test',last_name:'Nutzer'};
 await page.route('https://neustart-immocheck.de/api/**',route=>route.fulfill({json:{user:profileUser,csrf:'profile-test',settings:require('../assets/site-settings.json'),revision:1}}));
 await page.goto('http://127.0.0.1:8766/#account',{waitUntil:'domcontentloaded'});
 const profile=page.locator('#nicAccountContent');
 await profile.locator('#profileForm').waitFor({state:'visible'});
 assert.equal(await page.locator('#nicAdminFrame').count(),0,'User portal also has no iframe');
 assert.equal(await profile.locator('#profileEmail').inputValue(),profileUser.email);
 await profile.locator('#firstName').fill('Geändert');
 await profile.locator('[type=submit]').click();
 await profile.locator('#profileStatus').filter({hasText:'Deine Daten wurden gespeichert.'}).waitFor();
 assert.equal(await page.locator('#heroTitle').innerText(),'Deine Nutzerdaten');
 console.log('PASS native account portal: role-specific view, profile display and save through existing API');
 // Returning from legal content preserves the current calculator document and inputs.
 await page.goto('http://127.0.0.1:8766/budget/',{waitUntil:'domcontentloaded'});
 await page.locator('.footer-note').waitFor({state:'visible'});
 const legalDisclosure=page.locator('#nicFooterLegal');
 if(await legalDisclosure.count()&&!await legalDisclosure.evaluate(el=>el.open))await legalDisclosure.locator('summary').click();
 await page.locator('[data-legal-placeholder="impressum"]').first().click();
 await page.locator('#nicLegalPanel').waitFor({state:'visible'});
 await page.getByRole('button',{name:'Zurück zur vorherigen Seite',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/budget/'&&!url.hash);
 assert.equal(new URL(page.url()).pathname,'/budget/','Legal back button restores the original calculator');
 console.log('PASS legal back button: ZURÜCK restores the original calculator');

 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
