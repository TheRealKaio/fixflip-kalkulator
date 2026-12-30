const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const routes={budget:'budget',own:'eigennutzung',rent:'vermietung',flip:'fix-flip',finance:'finanzierungsrechner',settlement:'nebenkostenabrechnung'};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM});
 try{
  for(const viewport of [{width:1440,height:900},{width:390,height:844},{width:844,height:390}]){
   const {width}=viewport,mobile=width<1000;
   const page=await browser.newPage({viewport,serviceWorkers:'block'}),errors=[];
   let admin=false,saves=0;
   let settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));
   Object.assign(settings.layout,{font:'verdana',bodySize:20,subtextSize:18,h1:32,h2:24,h3:22,h4:19});
   settings.content.about.description+='<h1>Typografie H1</h1><h4>Typografie H4</h4>';
   settings.content.about.mobileReadMore=false;settings.content.why.mobileReadMore=true;
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
    if(u.hostname!=='localhost'){
     if(u.searchParams.get('r')==='user-data'){
      assert(admin,'Private storage requires authentication');
      assert.equal(u.searchParams.get('owner'),'admin','Private storage is bound to the authenticated account');
      assert.equal(u.searchParams.get('namespace'),'settlement-state');
      if(route.request().method()==='GET')return route.fulfill({json:{payload:null,revision:0}});
      const body=route.request().postDataJSON();
      assert.equal(typeof body.revision,'number');
      return route.fulfill({json:{ok:true,revision:body.revision+1}});
     }
     if(u.searchParams.get('r')==='settings'&&route.request().method()==='POST'){
      settings=route.request().postDataJSON().settings;delete settings.content;saves++;
     }
     return route.fulfill(route.request().resourceType()==='script'?{contentType:'application/javascript',body:''}:{json:{user:admin?{id:'admin',role:'admin',email:'admin@example.test'}:null,settings,revision:saves+1,authControlsVersion:1,csrf:'explanation-test',ok:true,ready:true,users:[],rows:[]}});
    }
    let name=u.pathname;if(name.endsWith('/'))name+='index.html';
    const file=path.join(process.cwd(),'_site',name);
    if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});
   });
   const heights=[],mobileIntros=[];
   async function measureMobileIntro(card){
    const intro=card.locator(':scope > .nic-mobile-intro');
    await intro.waitFor({state:'visible'});
    return intro.evaluate(el=>{
     const card=el.parentElement,style=getComputedStyle(el);
     const lines=Number(style.webkitLineClamp),lineHeight=parseFloat(style.lineHeight);
     const clippedHeight=el.getBoundingClientRect().height,cardHeight=card.getBoundingClientRect().height;
     el.classList.add('nic-mobile-intro-probe');
     const fullLines=Math.round(el.getBoundingClientRect().height/lineHeight);
     el.classList.remove('nic-mobile-intro-probe');
     return {lines,lineHeight,clippedHeight,cardHeight,fullLines};
    });
   }
   await page.goto('http://localhost/',{waitUntil:'networkidle'});
   if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
   const home=page.locator('#nic-home-intro .nic-home-copy');
   const titleStyle=el=>{const s=getComputedStyle(el);return {font:s.fontSize,color:s.color,weight:s.fontWeight,align:s.textAlign,line:s.lineHeight}};
   const headingSizes={H1:"32px",H2:"24px",H3:"22px",H4:"19px"};
   const expectEditorialHeading=async(heading,align="center")=>{
    const tag=await heading.evaluate(el=>el.tagName);
    const expected={...homeTitle,font:headingSizes[tag],line:String(Number.parseFloat(headingSizes[tag])*1.3)+"px",align};
    const actual=await heading.evaluate(titleStyle);
    assert(Math.abs(parseFloat(actual.line)-parseFloat(expected.line))<.05,"Heading line-height matches 1.3 for "+tag);
    delete expected.line;delete actual.line;
    assert.deepEqual(actual,expected,"Admin size for "+tag);
   };
   const homeTitle=await home.locator('[data-home-title]').evaluate(titleStyle);
   assert.equal(homeTitle.align,'center','Admin-managed home title is centered');
   assert.equal(homeTitle.font,'24px','Home title uses the configured heading size');
   const homeSummary=home.locator(':scope > details > summary'),homeText=home.locator('[data-home-description]');
   if(mobile){
    mobileIntros.push(await measureMobileIntro(home));
    assert.equal(await homeText.isVisible(),false,'Home starts with the first paragraph preview');
    await homeSummary.click();
    assert(await homeText.isVisible(),'Home opens its full introduction');
    await homeSummary.click();
    assert.equal(await homeText.isVisible(),false,'Home can collapse again');
   }else{
    assert(await homeText.isVisible(),'Desktop home shows its full introduction');
    assert.equal(await homeSummary.isVisible(),false,'Desktop home does not show the disclosure');
   }
   for(const [key,slug]of Object.entries(routes)){
    const source=fs.readFileSync('_site/'+slug+'/index.html','utf8');
    if(key!=='settlement')assert(source.includes('data-nic-explanation="'+key+'"'),'Direct HTML contains complete route explanation');
    await page.goto('http://localhost/'+slug+'/',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
    if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
    if(key==='settlement'){
     const content=page.locator('#nicContentView');
     assert(await content.isVisible(),'Settlement content page is visible');
     assert.deepEqual(await content.locator(':scope > h2').evaluate(titleStyle),homeTitle,'Settlement page title matches the home page');
     assert.equal(await page.locator('#heroTitle').evaluate(el=>getComputedStyle(el).textAlign),'left','Editable header title stays left aligned');
     assert.equal(await page.locator('[data-nic-explanation]').count(),0,'Settlement has no separate explanation accordion');
     assert.equal(await content.locator('summary').filter({hasText:'Weiterlesen'}).count(),0,'Settlement is never folded under read more');
     assert.equal(await content.locator('.nic-settlement-actions,[data-nic-settlement-action]').count(),0,'Unconfigured landing has no automatic buttons');
     continue;
    }
    const card=page.locator('[data-nic-explanation]');
    assert.equal(await card.count(),1,'Only the current explanation exists');
    assert.deepEqual(await card.locator(':scope > h2').evaluate(titleStyle),homeTitle,'All admin-managed content titles use the same style');
    for(const heading of await card.locator('h1,h2,h3,h4').all())await expectEditorialHeading(heading);

    assert.equal(await page.locator('#heroTitle').evaluate(el=>getComputedStyle(el).textAlign),'left','Editable header title stays left aligned');
    assert.equal(await card.getAttribute('data-nic-explanation'),key);
    assert(await card.isVisible(),'Explanation visible: '+key+' at '+width);
    assert(await card.evaluate(e=>e.parentElement.firstElementChild===e),'Explanation comes first: '+key);
    if(key==='settlement')assert(await page.locator('#nicContentView').isVisible(),'Settlement content panel visible');
    const geometry=await card.evaluate(e=>({height:e.getBoundingClientRect().height,font:getComputedStyle(e).fontFamily,body:getComputedStyle(e.querySelector('p')).fontSize,h2:getComputedStyle(e.querySelector('h2')).fontSize,h3:getComputedStyle(e.querySelector('h3')).fontSize}));
    if(key!=='settlement')heights.push(geometry.height);
    assert(/verdana/i.test(geometry.font));assert.equal(geometry.body,'20px');assert.equal(geometry.h2,'24px');assert.equal(geometry.h3,'22px','Editorial H3 follows its own Admin size');
    const title=await card.locator('h2').innerText(),intro=await card.locator('.nic-explanation-intro').innerText();
    assert.notEqual(title,await page.locator('#heroTitle').innerText(),'No duplicated hero title');
    assert.notEqual(intro,await page.locator('#heroText').innerText(),'No duplicated hero description');
    const details=card.locator('details'),summary=card.locator('summary'),rest=card.locator('.nic-explanation-rest');
    assert.equal(await card.locator('.nic-explanation-intro').count(),1,'First paragraph exists');
    assert.equal(await card.locator('.nic-explanation-teaser p').count(),1,'Second paragraph visible before disclosure');
    if(mobile){
     mobileIntros.push(await measureMobileIntro(card));
     assert.equal(await card.locator('.nic-explanation-intro').isVisible(),false,'Full first paragraph is reserved for expansion');
     assert.equal(await card.locator('.nic-explanation-teaser p').isVisible(),false,'Second paragraph starts hidden');
     assert.equal(await details.evaluate(e=>e.open),false,'Mobile starts collapsed');
     assert.equal(await summary.innerText(),'weiterlesen');assert.equal(await rest.isVisible(),false);
     if(key!=='settlement'){
      const teaser=await card.evaluate(e=>{const h=e.querySelector('h2'),style=getComputedStyle(h);const siblings=[...e.parentElement.children].filter(x=>x!==e&&x.getBoundingClientRect().height&&getComputedStyle(x).display!=='none');return {height:h.getBoundingClientRect().height,line:parseFloat(style.lineHeight),clamp:style.webkitLineClamp,first:siblings.every(x=>e.getBoundingClientRect().top<=x.getBoundingClientRect().top)};});
      assert.equal(teaser.clamp,'2');assert(teaser.height<=teaser.line*2+1,'Only two title lines');assert(teaser.first,'Teaser is visually before calculator inputs');
     }
     const corner=await card.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.querySelector('summary').getBoundingClientRect();return {right:a.right-b.right,bottom:a.bottom-b.bottom};});
     assert(corner.right>=0&&corner.right<30&&corner.bottom>=0&&corner.bottom<30,'Read more at bottom right');
     await summary.click();assert.equal(await details.evaluate(e=>e.open),true);assert(await rest.isVisible());
     assert(await card.locator('.nic-explanation-intro').isVisible(),'Opening shows the full first paragraph');
     assert(await card.locator('.nic-explanation-teaser p').isVisible(),'Opening shows the full second paragraph');
     assert(await card.evaluate(e=>e.getBoundingClientRect().height)>geometry.height,'Open box grows naturally');
     await summary.click();assert.equal(await details.evaluate(e=>e.open),false);
     await summary.focus();await page.keyboard.press('Enter');assert.equal(await details.evaluate(e=>e.open),true,'Keyboard opens explanation');
     await page.keyboard.press('Enter');assert.equal(await details.evaluate(e=>e.open),false);
    }else{
     assert(await card.locator('.nic-explanation-intro').isVisible(),'First paragraph visible on desktop');
     assert(await card.locator('.nic-explanation-teaser p').isVisible(),'Second paragraph visible on desktop');
     assert.equal(await details.evaluate(e=>e.open),false,'Desktop also starts collapsed');
     assert.equal(await summary.isVisible(),true,'Desktop read-more link is visible');
     assert.equal(await rest.isVisible(),false,'Desktop hides the remaining text');
     await summary.click();
     assert.equal(await details.evaluate(e=>e.open),true,'Desktop read-more expands the content');
     assert(await rest.isVisible());
     await summary.click();
     assert.equal(await details.evaluate(e=>e.open),false,'Desktop read-more collapses again');
    }
   }
   if(mobile){
    const shortest=Math.min(...mobileIntros.map(intro=>intro.fullLines));
    for(const intro of mobileIntros){
     assert.equal(intro.lines,shortest,'Shortest first paragraph determines the common preview line count');
     assert(Math.abs(intro.clippedHeight-shortest*intro.lineHeight)<=1,'Preview occupies exactly the shared number of lines');
     assert(Math.abs(intro.cardHeight-mobileIntros[0].cardHeight)<=1,'Preview cards have equal height: '+JSON.stringify(mobileIntros));
    }
    await page.evaluate(()=>NICCalculatorNavigation.select('home'));
    await homeSummary.click();
    await page.evaluate(()=>{NICCalculatorNavigation.select('budget');NICCalculatorNavigation.select('home');});
    assert.equal(await homeText.isVisible(),false,'Home collapses again when returning from a calculator');
    await homeSummary.click();
    await page.setViewportSize({width:viewport.height,height:viewport.width});
    assert(await homeText.isVisible(),'Rotation preserves the open mobile introduction');
    await homeSummary.click();
    await measureMobileIntro(home);
    await page.setViewportSize(viewport);
   }else assert(Math.max(...heights)-Math.min(...heights)<=1,'Equal desktop card heights at '+width+': '+heights.join(','));
   for(const key of [...Object.keys(routes),'home','why','own','budget']){
    await page.evaluate(k=>NICCalculatorNavigation.select(k),key);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await page.locator('[data-nic-explanation]').count(),routes[key]&&key!=='settlement'?1:0,'Route cleanup: '+key);
    if(routes[key]&&key!=='settlement'){
     assert.equal(await page.locator('[data-nic-explanation]').getAttribute('data-nic-explanation'),key);
     assert(await page.locator('[data-nic-explanation]').evaluate(e=>e.parentElement.firstElementChild===e),'Explanation comes first after navigation: '+key);
     assert.equal(await page.locator('[data-nic-explanation] details').evaluate(e=>e.open),false,'New route starts collapsed on every device');
    }
   }
   // Rental billing is one uninterrupted content page at every viewport.
   for(const viewport of [{width:320,height:900},{width:390,height:1200},{width:768,height:1400},{width:844,height:900},{width:1440,height:1600},{width:1920,height:1800}]){
    await page.setViewportSize(viewport);
    await page.goto('http://localhost/nebenkostenabrechnung/',{waitUntil:'networkidle'});
    await page.locator('#nicContentView').waitFor({state:'visible'});
    assert.equal(await page.locator('[data-nic-explanation]').count(),0,'Settlement has one content card');
    assert.equal(await page.locator('#nicContentView summary').filter({hasText:'Weiterlesen'}).count(),0,'No forced read-more disclosure');
    assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),'Settlement has no horizontal overflow at '+viewport.width+'px');
   }
   await page.setViewportSize(viewport);
   // All public informational routes use the same Admin section-heading standard.
   for(const slug of ['kontakt','warum-immocheck','immobilien-abc','ueber-uns','preise']){
    await page.goto('http://localhost/'+slug+'/',{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
    assert.equal(await page.locator('#heroTitle').evaluate(el=>getComputedStyle(el).textAlign),'left','Public header title stays left aligned on '+slug);
    const headings=page.locator('.nic-content-card h1,.nic-content-card h2,.nic-content-card h3,.nic-content-card h4');
    for(const heading of await headings.all())await expectEditorialHeading(heading);
    if(slug==='ueber-uns'){
     assert.equal(await page.getByRole('heading',{name:'Typografie H1',exact:true}).count(),1,'Rendered admin-authored H1');
     assert.equal(await page.getByRole('heading',{name:'Typografie H4',exact:true}).count(),1,'Rendered admin-authored H4');
    }
    if(slug==='immobilien-abc'){
     const row=page.locator('.nic-abc-heading-row');
     await row.waitFor({state:'visible'});
     const bounds=await row.evaluate(el=>({width:el.getBoundingClientRect().width,title:el.querySelector('h2').getBoundingClientRect().width}));
     assert(Math.abs(bounds.width-bounds.title)<=1,'ABC title centered across the row, not only left of the count');
     const count=row.locator('.nic-abc-count');
     await page.waitForFunction(()=>/\d+ Begriffe von \d+ Begriffen/.test(document.querySelector('.nic-abc-count')?.textContent||''));
     const checkCount=async()=>{
      const style=await row.evaluate(el=>{
       const title=el.querySelector('h2'),count=el.querySelector('.nic-abc-count'),r=el.getBoundingClientRect(),t=title.getBoundingClientRect(),c=count.getBoundingClientRect(),s=getComputedStyle(count);
       return {align:s.textAlign,font:s.fontSize,body:getComputedStyle(el).fontSize,center:(c.left+c.right-r.left-r.right)/2,below:c.top>=t.bottom-1,overflow:c.width>r.width+1};
      });
      assert.equal(style.align,'center','ABC count text is centered');
      assert.equal(style.font,'18px','ABC count uses the configured subtext size rather than paragraph size');
      assert(parseFloat(style.font)<parseFloat(style.body),'ABC count is smaller than the main text');
      assert(Math.abs(style.center)<=1&&style.below&&!style.overflow,'ABC count is aligned immediately below the title: '+JSON.stringify(style));
     };
     await checkCount();
     if(width===1440){
      for(const size of [{width:768,height:1024},{width:320,height:900}]){
       await page.setViewportSize(size);
       await checkCount();
      }
      await page.setViewportSize(viewport);
     }
     await page.locator('.nic-abc-search').fill('zzzz-kein-begriff-zzzz');
     assert.match(await count.innerText(),/^0 Begriffe von \d+ Begriffen$/,'Search updates the centered result count');
     await checkCount();
     await page.locator('.nic-abc-search').clear();
    }
   }
   await page.goto('http://localhost/#agbs',{waitUntil:'networkidle'});
   await page.locator('.nic-legal-card').waitFor({state:'visible'});
   assert.equal(await page.locator('#heroTitle').evaluate(el=>getComputedStyle(el).textAlign),'left','Legal header stays left aligned');
   assert(await page.locator('.nic-legal-card h2').count()>0,'Legal sections present');
   for(const heading of await page.locator('.nic-legal-card :is(h1,h2,h3,h4)').all())await expectEditorialHeading(heading,'left');
   await page.goto('http://localhost/#impressum',{waitUntil:'networkidle'});
   await page.locator('.nic-legal-card').waitFor({state:'visible'});
   const imprintSections=await page.locator('.nic-legal-card h2').evaluateAll(headings=>headings.map(h=>{
    const p=h.nextElementSibling;
    if(!p||p.tagName!=='P')return null;
    const rect=el=>{const range=document.createRange();range.selectNodeContents(el);return range.getBoundingClientRect();};
    return {heading:h.textContent,align:getComputedStyle(h).textAlign,offset:Math.abs(rect(h).left-rect(p).left),above:h.getBoundingClientRect().bottom<=p.getBoundingClientRect().top+1};
   }).filter(Boolean));
   assert(imprintSections.length>0&&imprintSections.every(s=>s.align==='left'&&s.offset<=1.5&&s.above),'Imprint headings sit immediately above their content: '+JSON.stringify(imprintSections));
   await page.goto('http://localhost/nebenkostenabrechnung/',{waitUntil:'networkidle'});
   admin=true;
   await page.goto('http://localhost/#admin-content',{waitUntil:'networkidle'});
   await page.locator('#settingsForm').waitFor({state:'visible'});
   for(const key of Object.keys(routes))assert.equal(await page.locator('#content-'+key+'-description').count(),1,'Admin editor for '+key);
   const supported=['welcome','budget','own','rent','flip','finance'];
   const supportedFields=await page.locator('input[id$="-mobileReadMore"]').evaluateAll(es=>es.map(e=>e.id.replace(/^content-/,'').replace(/-mobileReadMore$/,'')).sort());
   assert.deepEqual(supportedFields,supported.slice().sort(),'Only real automatic read-more routes have admin checkboxes');
   for(const key of ['settlement','hausgeld','prices','why','immobilien-abc','about','contact','login']){
    assert.equal(await page.locator('#content-'+key+'-mobileReadMore').count(),0,'No inactive checkbox on '+key);
    assert.equal(await page.locator('#content-'+key+'-description').count(),1,'Content remains editable on '+key);
   }
   await page.locator('[data-admin-page="settlement"] > summary').click();
   await page.locator('#content-settlement-boxTitle').fill('Meine Mieterabrechnung');
   await page.locator('#content-settlement-description').fill('<p>Meine eigene Einleitung</p><div class="nic-copy-tile-grid"><a class="nic-copy-tile" href="/nebenkostenabrechnung/"><strong class="nic-copy-tile__title">WEG-Abrechnung hochladen</strong></a><a class="nic-copy-tile" href="/nebenkostenabrechnung/"><strong class="nic-copy-tile__title">Manuelle Erfassung</strong></a></div><details><summary>Weiterlesen …</summary><h3>Meine Details</h3><p>Weitere Informationen <a href="/vermietung/">Vermietung</a></p></details><script>window.explanationInjected=true</script>');
   await page.locator('[data-admin-page="budget"] > summary').click();
   await page.locator('#content-budget-title').fill('Mein Budgettext');
   if(mobile){
    for(const key of supported){
     const summary=page.locator('[data-admin-page="'+(key==='welcome'?'website':key)+'"] > summary');
     if(!await summary.evaluate(e=>e.parentElement.open))await summary.click();
     await page.locator('#content-'+key+'-mobileReadMore').uncheck();
    }
   }
   await page.locator('#saveSettings').click();
   await page.waitForFunction(()=>NICSettings.current.content.settlement.boxTitle==='Meine Mieterabrechnung');
   assert.equal(saves,1,'Admin saves through existing settings API');
   assert(!settings.content&&settings.meta.content.settlement.boxTitle==='Meine Mieterabrechnung','Legacy API retains the content transport');
   assert.equal(settings.meta.content.about.mobileReadMore,false,'Unsupported stored false is preserved');
   assert.equal(settings.meta.content.why.mobileReadMore,true,'Unsupported stored true is preserved');
   if(mobile)for(const key of supported)assert.equal(settings.meta.content[key].mobileReadMore,false,'Checkbox saved for '+key);
   await page.goto('http://localhost/nebenkostenabrechnung/',{waitUntil:'networkidle'});
   const edited=page.locator('#nicContentView');
   assert.equal(await edited.locator(':scope > h2').innerText(),'Meine Mieterabrechnung','Information page uses the edited title');
   assert((await edited.innerText()).includes('Meine eigene Einleitung'),'Information page uses the edited introduction');
   assert.equal(await edited.locator('a.nic-copy-tile').count(),2,'Saved editorial tiles are reused');
   const pickerPromise=page.waitForEvent('filechooser',{timeout:10000});
   await edited.locator('[data-nic-settlement-action="upload"]').click();
   const picker=await pickerPromise;
   assert.equal(await edited.locator('[data-settlement]').count(),0,'The native file picker opens before the workspace');
   await picker.setFiles({name:'unsupported-fixture.txt',mimeType:'text/plain',buffer:Buffer.from('test')});
   await edited.locator('[data-settlement]').getByRole('button',{name:'Daten importieren',exact:true}).waitFor({state:'visible'});
   assert.equal(await edited.locator(':scope > h2').count(),0,'The editorial title is replaced when the settlement workspace opens');
   assert(await edited.locator('[data-settlement]').getByRole('button',{name:'Daten importieren',exact:true}).isVisible(),'Customized introduction retains the working settlement wizard');
   assert(!(await edited.innerText()).includes('Meine eigene Einleitung'),'Editorial content stays out of the open settlement workspace');
   assert.equal(await page.evaluate(()=>window.explanationInjected),undefined,'Active HTML is removed');
   assert.equal(await page.locator('#nicContentView summary').filter({hasText:'Weiterlesen'}).count(),0);
   assert.equal(await page.getByRole('heading',{name:'Meine Details'}).count(),0,'Editorial details are not shown in the open workspace');
   await page.goto('http://localhost/budget/',{waitUntil:'networkidle'});
   assert.equal(await page.locator('[data-nic-explanation] h2').innerText(),'Mein Budgettext','Another box survives save and full reload');
   if(mobile){
    for(const [key,slug] of Object.entries(routes).filter(([k])=>k!=='settlement')){
     await page.goto('http://localhost/'+slug+'/',{waitUntil:'networkidle'});
     const intro=page.locator('[data-nic-explanation="'+key+'"]');
     await intro.locator('.nic-explanation-rest').waitFor({state:'visible'});
     assert.equal(await intro.locator('summary').isVisible(),false,'Disabled mobile checkbox opens all content on '+key);
    }
    await page.goto('http://localhost/',{waitUntil:'networkidle'});
    await homeText.waitFor({state:'visible'});
    assert.equal(await homeSummary.isVisible(),false,'Disabled mobile checkbox opens home content');
   }
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Six explanations passed: static HTML, heading-level sizes, admin typography, equal mobile previews on home and calculators, read-more/keyboard and route cleanup.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
