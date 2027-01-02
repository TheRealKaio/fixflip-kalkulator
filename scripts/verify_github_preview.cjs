// Exercise the real project subpath, without allowing production backend calls.
const {chromium,devices}=require('playwright');
const {verifyImportSamples}=require('./verify_import_samples.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
// Only explicit editorial links start the workspace. Exercise the real
// sanitizer and entry enhancement, while asserting the unconfigured landing
// has no automatic buttons after every return or reload.
async function addEditorialEntries(page){
 await page.waitForFunction(()=>window.NICSettlementEntry&&window.NICSettings?.current&&document.documentElement.dataset.nicLayoutReady&&!document.querySelector('#nicContentView > [data-settlement]'));
 const host=page.locator('#nicContentView');
 assert.equal(await host.locator('.nic-settlement-actions,[data-nic-settlement-action]').count(),0,'No automatic entry tiles on the preview landing');
 await page.evaluate(()=>{
  const base=location.pathname;
  const markup='<div class="nic-copy-tile-grid"><a class="nic-copy-tile" href="'+base+'?modus=manuell"><strong class="nic-copy-tile__title">Manuelle Erfassung</strong></a><a class="nic-copy-tile" href="'+base+'?modus=upload"><strong class="nic-copy-tile__title">WEG-Abrechnung hochladen</strong></a></div>';
  document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));
 });
 await host.locator('[data-nic-settlement-action="manual"]').waitFor({state:'visible'});
 await host.locator('[data-nic-settlement-action="upload"]').waitFor({state:'visible'});
}

(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM});
 try{
  for(const width of [1440,390]){
   const layout=JSON.parse(fs.readFileSync('_preview/site-settings.json','utf8')).layout;
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,serviceWorkers:'block'}),errors=[],missing=[],backend=[];
   const legacySettings=JSON.parse(fs.readFileSync('_preview/site-settings.json','utf8'));
   legacySettings.layout.bodySize=32;legacySettings.layout.h1=60;
   const legacyJSON=JSON.stringify(legacySettings);
   await page.addInitScript(({legacyJSON})=>{
    localStorage.setItem('nic_site_settings_v1',legacyJSON);
    localStorage.setItem('nic_preview_input_preservation_test','keep-inputs');
   },{legacyJSON});
   page.on('pageerror',e=>errors.push(e.message));
   const servePreview=async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='neustart-immocheck.de'&&u.pathname.startsWith('/api/')){backend.push(u.href);return route.abort();}
    if(u.hostname!=='localhost')return route.abort();
    if(!u.pathname.startsWith('/fixflip-kalkulator/')){missing.push(u.pathname);return route.fulfill({status:404,body:''});}
    let name=u.pathname.slice('/fixflip-kalkulator/'.length);if(!name||name.endsWith('/'))name+='index.html';
    const file=path.join(process.cwd(),'_preview',name);
    if(!fs.existsSync(file)){missing.push(u.pathname);return route.fulfill({status:404,body:''});}
    await route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});
   };
   await page.route('**/*',servePreview);
   const gotoPublic=async url=>{
    await page.goto(url,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
   };
   await page.goto('http://localhost/fixflip-kalkulator/admin-benutzerverwaltung/');
   const demo=page.locator('#panel-users');
   await demo.getByText('Max Mustermann',{exact:true}).waitFor();
   assert.equal(await demo.locator('.nic-user-row summary').count(),0);
   const loadMore=demo.getByRole('button',{name:'Weitere Benutzer laden'});
   assert.equal(await loadMore.evaluate(button=>getComputedStyle(button).marginBlockStart),'16px');
   await loadMore.click();
   await demo.getByText('Lea Beispiel',{exact:true}).waitFor();
   await demo.getByRole('button',{name:'Bearbeiten · Max Mustermann',exact:true}).click();
   const editDemo=page.getByRole('dialog',{name:'Benutzer bearbeiten'});
   await editDemo.getByText(/^Registriert am/).waitFor();
   await editDemo.getByRole('button',{name:'Abbrechen'}).click();
   async function verifyFieldLayout(){
    const fields=demo.locator('.nic-user-admin-card label > :is(input:not([type=checkbox],[type=radio]),select,textarea):visible');
    assert.ok(await fields.count());
    for(const field of await fields.all()){
     const layout=await field.evaluate(input=>{
      const label=input.parentElement,style=getComputedStyle(label);
      const rect=input.getBoundingClientRect(),box=label.getBoundingClientRect();
      return [style.fontWeight,style.textAlign,getComputedStyle(input).fontWeight,
       rect.top-box.top>15,Math.abs(rect.width-box.width)<1,rect.right<=innerWidth];
     });
     assert.deepEqual(layout,['400','left','400',true,true,true]);
    }
   }
   const demoTabs=demo.getByRole('navigation',{name:'Benutzerverwaltung'});
   await demoTabs.getByRole('button',{name:'Rollen & Rechte',exact:true}).click();
   const right=demo.getByRole('checkbox',{name:'Benutzer einsehen'});
   await right.waitFor();
   await verifyFieldLayout();
   assert.equal(await right.evaluate(box=>getComputedStyle(box).backgroundColor),'rgb(255, 255, 255)');
   await demo.getByRole('combobox',{name:'Mitarbeiter auswählen'}).selectOption('demo-employee');
   await demo.getByText('Grenzwerte für Freischaltungen und Gutscheine',{exact:true}).waitFor();
   await demoTabs.getByRole('button',{name:'Freischaltungen',exact:true}).click();
   await demo.getByText(/max@example.test · Nebenkostenabrechnung/).waitFor();
   await verifyFieldLayout();
   const picker=demo.locator('.nic-grant-picker');
   const summary=picker.locator('summary');
   await summary.click();
   const allProducts=picker.getByRole('checkbox',{name:'Alle verfügbaren Leistungen'});
   const singleProduct=picker.getByRole('checkbox',{name:'Nebenkostenabrechnung',exact:true});
   await allProducts.check();
   assert.equal(await picker.locator('input:checked').count(),7);
   await singleProduct.uncheck();
   assert.equal(await summary.textContent(),'5 Leistungen ausgewählt');
   assert.ok(await allProducts.evaluate(box=>box.indeterminate));
   await allProducts.check();
   await allProducts.uncheck();
   await singleProduct.check();
   assert.equal(await summary.textContent(),'Nebenkostenabrechnung');
   await picker.getByRole('checkbox',{name:'Eigenheim-Bericht',exact:true}).check();
   assert.equal(await summary.textContent(),'2 Leistungen ausgewählt');
   assert.ok(await picker.evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
   await demoTabs.getByRole('button',{name:'Gutscheine',exact:true}).click();
   await demo.getByText(/BEISPIEL2026/).waitFor();
   await verifyFieldLayout();
   assert.equal(await demo.locator('.nic-user-sections button').count(),4);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   for(const slug of ['','budget/','eigennutzung/','vermietung/','fix-flip/','finanzierungsrechner/','nebenkostenabrechnung/','preise/','warum-immocheck/','immobilien-abc/','ueber-uns/','kontakt/','anmelden/']){
    await page.goto('http://localhost/fixflip-kalkulator/'+slug,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
    if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,nofollow');
    assert(new URL(page.url()).pathname.startsWith('/fixflip-kalkulator/'),'Direct route remains in project');
    assert(await page.locator('.app > main.section').isVisible(),'Shared app visible: '+slug);
    assert.equal(await page.locator('body').evaluate(e=>parseFloat(getComputedStyle(e).zoom)||1),width>=1024?.75:1,'Preview desktop density');
    assert.equal(await page.locator('body').evaluate(e=>getComputedStyle(e).fontSize),layout.bodySize+'px','Public body size');
    const heading=await page.locator('#heroTitle').evaluate(e=>({configured:getComputedStyle(document.documentElement).getPropertyValue('--nic-h1-font-size').trim(),actual:parseFloat(getComputedStyle(e).fontSize)}));
    assert.equal(heading.configured,layout.h1+'px','Public heading setting: '+width+' '+slug);
    assert(heading.actual>0&&heading.actual<=layout.h1,'Shared responsive heading limit: '+width+' '+slug);
    const pageKey=await page.locator('html').getAttribute('data-nic-page');
    const contentKey=slug===''?'welcome':pageKey;
    const header=legacySettings.content[contentKey];
    assert(header,'Admin content configuration exists for '+slug);
    assert.equal((await page.locator('#heroTitle').textContent()).replace(/\u00ad/g,''),header.headerTitle,'Configured header title: '+slug);
    assert.equal((await page.locator('#heroText').textContent()).replace(/\u00ad/g,''),header.headerDescription,'Configured header description: '+slug);
    await page.evaluate(()=>window.NICDemo?.init());
    const demoHint=page.getByRole('button',{name:'Demo-Modus',exact:true});
    await demoHint.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('nic-demo-fixed')),false,'No demo footer spacing on public landing pages: '+slug);
    const currentId=(await page.locator('html').getAttribute('data-calculator'));
    const portrait=width===390;
    const calculatorIds=['budget','own','rent','flip','finance'];
    const isHomepage=slug==='';
    if(isHomepage)assert.equal(await page.locator('#nic-home-intro .nic-home-group').count(),0,'Homepage tiles removed');
    assert.equal(await page.locator('.deal-type-card:visible').count(),0,'No visible calculator tiles: '+slug);
    const globalShell=page.locator('.app>.hero>.nic-global-dropdown-shell');
    assert(await globalShell.isVisible(),'Dropdown remains in header: '+slug);
    assert(await globalShell.locator('#nicMobileCalculatorTrigger').isVisible(),'Dropdown trigger visible: '+slug);
    const chevron=globalShell.locator('#nicMobileCalculatorTrigger svg.nic-mobile-calculator-chevron');assert.equal(await chevron.locator('path').getAttribute('d'),'m6 9 6 6 6-6');assert.equal(await chevron.evaluate(el=>getComputedStyle(el).width),'20px');
    assert.equal(await page.locator('.app>.hero>.deal-type-card').count(),0,'Calculator tiles never inside hero: '+slug);
    assert.equal(await page.locator('.app>main.section>.deal-type-card').count(),1,'Single calculator tile bar stays in content: '+slug);
    if(portrait&&!isHomepage){
     if(calculatorIds.includes(currentId)||currentId==='settlement')assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),currentId,'Current calculator selected: '+slug);
    }
    const positioning=await page.evaluate(()=>{
     const shell=document.querySelector('.app>.hero>.nic-global-dropdown-shell').getBoundingClientRect();
     const title=document.getElementById('heroTitle').getBoundingClientRect();
     return {center:shell.left+shell.width/2,heroCenter:(document.querySelector('.app>.hero').getBoundingClientRect().left+document.querySelector('.app>.hero').getBoundingClientRect().right)/2,bottom:shell.bottom,top:title.top,titleVisible:title.height>0};
    });
    assert(Math.abs(positioning.center-positioning.heroCenter)<2,'Dropdown centered: '+slug);
    if(positioning.titleVisible)assert(positioning.bottom<=positioning.top+2,'Dropdown above heading: '+slug);
    assert.equal(await page.locator('.deal-type-card').count(),1,'Exactly one calculator tile menu: '+slug);
    if(currentId==='finance'){
     const labels=page.locator('#nicFinanceModule .field label');
     assert(await labels.count()>0,'Finance labels present');
     const loan=page.locator('#nicFinanceModule [data-finance-id="loan"]');
     const loanField=loan.locator('..').locator('..');
     assert(!((await loanField.locator('label').textContent()).includes('(€)')),'Currency removed from caption');
     assert.equal((await loan.locator('..').locator('.unit').textContent()).trim(),'€','Currency inside input wrapper');
     const unitSize=await loan.locator('..').locator('.unit').evaluate(el=>({actual:getComputedStyle(el).fontSize,expected:getComputedStyle(document.documentElement).getPropertyValue('--nic-hint-font-size').trim()}));
     assert.equal(unitSize.actual,unitSize.expected,'Currency uses hint typography');
     assert.equal(await loanField.locator('label').evaluate(el=>getComputedStyle(el).fontSize),layout.bodySize+'px','Loan caption uses shared body typography');

     for(const label of await labels.all()){
      assert(['flex-start','flow-start','start'].includes(await label.evaluate(el=>getComputedStyle(el).justifyContent)),'Finance caption and unit align left');
     }
    }
    if(['own','flip'].includes(currentId)){
     const alignment=await page.locator('.nic-property-aligned-field').evaluateAll(fields=>fields.filter(el=>el.getBoundingClientRect().height).map(el=>{
      const label=el.querySelector(':scope > label'),control=el.querySelector(':scope > .input-wrap,:scope > .metric-box');
      return {label:label?.textContent.trim(),row:el.getBoundingClientRect().top,top:control?.getBoundingClientRect().top};
     }));
     assert(alignment.length>=4,'All four property fields found: '+JSON.stringify(alignment));
     for(let i=0;i<alignment.length;i++)for(let j=i+1;j<alignment.length;j++)if(Math.abs(alignment[i].row-alignment[j].row)<1){
      assert(Math.abs(alignment[i].top-alignment[j].top)<1,'Property inputs align: '+JSON.stringify([alignment[i],alignment[j]]));
     }
    }
    assert.equal(await page.locator('.nic-logo-link').getAttribute('href'),'http://localhost/fixflip-kalkulator/','Logo stays in preview');
    const localLinks=await page.locator('a[href]').evaluateAll(links=>links.map(a=>a.href).filter(u=>u.startsWith(location.origin)));
    assert(localLinks.every(u=>new URL(u).pathname.startsWith('/fixflip-kalkulator/')&&!new URL(u).pathname.startsWith('/fixflip-kalkulator/fixflip-kalkulator/')),'Links remain inside preview: '+slug);
   }
   // Header image, dropdown and app/content pages are independent for each device.
   const screen=width===390?'mobile':'desktop';
   await gotoPublic('http://localhost/fixflip-kalkulator/budget/');
   const beforeControls=await page.locator('.deal-type-card input').count();
   await page.evaluate(screen=>{
    const settings=JSON.parse(JSON.stringify(window.NICSettings.current));
    settings.navigationVisibility.header[screen].budget=false;
    settings.navigationVisibility.dropdown[screen].budget=true;
    settings.navigationVisibility.header[screen].own=true;
    settings.navigationVisibility.dropdown[screen].own=false;
    window.NICSettings.apply(settings);
   },screen);
   assert.equal(await page.locator('#heroTitle').isVisible(),false,'Header title hidden: '+screen);
   assert.equal(await page.locator('#heroText').isVisible(),false,'Header description hidden: '+screen);
   assert.equal(await page.locator('.app>.hero').evaluate(el=>getComputedStyle(el).backgroundImage),'none','Header image hidden: '+screen);
   assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Dropdown remains active independent of header');
   assert(await page.locator('.nic-brand-bar').isVisible(),'Main navigation remains visible');
   await page.locator('#nicMobileCalculatorTrigger').click();
   await page.locator('#nicMobileCalculatorOptions [data-value="own"]').click();
   await page.waitForFunction(()=>window.NICCalculators?.active==='own');
   assert.equal(await page.locator('.deal-type-card input').count(),beforeControls,'Underlying calculator controls remain intact');
   assert(await page.locator('#heroTitle').isVisible(),'Own header is independently enabled');
   assert.equal(await page.locator('#nicMobileCalculatorTrigger').isVisible(),false,'Own dropdown independently disabled');
   assert(await page.locator('.app>main.section').isVisible(),'Calculator stays available');
   await page.evaluate(settings=>NICSettings.apply(settings),legacySettings);
   // A homepage tile navigates inside the same document. It must not carry
   // an oversized homepage hero into a mobile portrait calculator header.
   if(width===390){
    for(const [key,slug] of [['budget','budget'],['own','eigennutzung'],['rent','vermietung'],['flip','fix-flip'],['finance','finanzierungsrechner']]){
     await gotoPublic('http://localhost/fixflip-kalkulator/');
     await page.locator('#nicMobileCalculatorTrigger').click();await page.locator('#nicMobileCalculatorOptions [data-value="'+key+'"]').click();
     await page.waitForURL('**/fixflip-kalkulator/'+slug+'/');
     await page.waitForFunction(k=>document.documentElement.dataset.calculator===k,key);
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const fromHome=await page.locator('.app>.hero').evaluate(el=>el.getBoundingClientRect().height);
     await gotoPublic('http://localhost/fixflip-kalkulator/'+slug+'/');
     await page.waitForFunction(k=>document.documentElement.dataset.calculator===k,key);
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const direct=await page.locator('.app>.hero').evaluate(el=>el.getBoundingClientRect().height);
     assert(Math.abs(fromHome-direct)<=3,'Hero height changed after homepage button: '+key+' '+JSON.stringify({fromHome,direct}));
     assert(fromHome<400,'Mobile portrait header enlarged into image panel after homepage button: '+key+' '+fromHome);
     const afterScroll=await page.evaluate(async()=>{
      const hero=document.querySelector('.app>.hero');
      scrollTo(0,500);
      window.NICHeader.refresh();
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return hero.getBoundingClientRect().height;
     });
     assert(Math.abs(afterScroll-direct)<=1,'Scrolling must not enlarge the mobile header: '+key);
    }
   }
   // A direct admin URL must remain in the same application with the shared hero.
   await page.goto('http://localhost/fixflip-kalkulator/admin.html',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>location.pathname==='/fixflip-kalkulator/'&&location.hash.startsWith('#admin'),null,{timeout:10000}).catch(async error=>{
    throw new Error('Direct admin redirect failed: '+JSON.stringify({url:page.url(),errors})+'; '+error.message);
   });
   await page.locator('#nicAdminContent[data-ready="true"]').waitFor({timeout:20000});
   assert(await page.locator('.app > .hero').isVisible(),'Admin shares the main website header');
   assert.equal(await page.locator('iframe').count(),0,'Admin is native, not a separate iframe');
   assert.equal((await page.locator('.nic-admin-back').textContent()).trim(),'Zurück','Admin back button retains its configured label despite CSS uppercase');
   // Only the Fix & Flip scenario belongs to the content-access catalog.
   await page.locator('.admin-menu-toggle').click();
   await page.locator('#tab-users').click();
   assert.equal(await page.locator('[id="content-visible-own.szenario-was-ware-wenn"]').count(),0,'No obsolete Eigennutzung scenario in the real Admin');
   assert.equal(await page.locator('[id="content-visible-flip.szenario-was-ware-wenn"]').count(),1,'One real Fix & Flip scenario access switch');
   assert(await page.locator('[id="content-visible-flip.szenario-was-ware-wenn"]').isVisible(),'Fix & Flip switch is available');
   const settingsVisible=page.locator('#access-settlement-visible-settings');
   const settingsUsers=page.locator('#access-settlement-users-settings');
   assert(await settingsVisible.isVisible()&&await settingsUsers.isVisible(),'App settings has its own matrix entry');
   const originalSettings=await page.evaluate(()=>NICSettings.current.access.settlement.settings);
   await settingsVisible.check();await settingsUsers.check();
   await page.locator('#saveSettings').click();
   await page.waitForFunction(()=>NICSettings.current.access.settlement.settings==='users');
   await settingsVisible.uncheck();await page.locator('#saveSettings').click();
   await page.waitForFunction(()=>NICSettings.current.access.settlement.settings==='hidden');
   if(originalSettings!=='hidden')await settingsVisible.check();
   if(originalSettings==='users')await settingsUsers.check();
   await page.locator('#saveSettings').click();
   await page.waitForFunction(value=>NICSettings.current.access.settlement.settings===value,originalSettings);
   for(const calc of ['budget','own','rent','flip','finance'])for(const action of ['pdf-download','pdf-share']){
     for(const kind of ['visible','guest'])assert(await page.locator('[id="content-'+kind+'-'+calc+'.'+action+'"]').isVisible(),'Dedicated '+calc+' '+action+' rule');
   }
   for(const old of ['pdfDownload','pdfShare'])assert.equal(await page.locator('#access-'+old).count(),0);
   const reportRules=await page.evaluate(()=>JSON.parse(JSON.stringify(NICSettings.current.contentSections)));
   const budgetDownload=page.locator('[id="content-visible-budget.pdf-download"]'),ownShare=page.locator('[id="content-guest-own.pdf-share"]');
   await budgetDownload.uncheck();
   await page.waitForFunction(()=>NICSettings.current.contentSections['budget.pdf-download'].visible===false);
   await ownShare.check();
   await page.waitForFunction(()=>NICSettings.current.contentSections['own.pdf-share'].guestAllowed===false);
   assert.equal(await page.evaluate(()=>NICSettings.current.contentSections['budget.pdf-download'].visible),false);
   await budgetDownload.setChecked(reportRules['budget.pdf-download'].visible);
   await page.waitForFunction(value=>NICSettings.current.contentSections['budget.pdf-download'].visible===value,reportRules['budget.pdf-download'].visible);
   await ownShare.setChecked(!reportRules['own.pdf-share'].guestAllowed);
   await page.waitForFunction(value=>NICSettings.current.contentSections['own.pdf-share'].guestAllowed===value,reportRules['own.pdf-share'].guestAllowed);
   const paidReport=page.locator('[id="content-paid-budget.pdf-download"]'),paidSettings=page.locator('[id="content-paid-settlement.settings"]');
   assert(await paidReport.isVisible()&&await paidSettings.isVisible());
   await paidReport.check();
   await page.waitForFunction(()=>NICSettings.current.access.paidFeatures['budget.pdf-download']===true);
   await paidSettings.check();
   await page.waitForFunction(()=>NICSettings.current.access.paidFeatures['settlement.settings']===true);
   assert.equal(await page.evaluate(()=>NICSettings.current.contentSections['budget.pdf-download'].visible),reportRules['budget.pdf-download'].visible);
   await paidReport.uncheck();await paidSettings.uncheck();
   await page.waitForFunction(()=>!NICSettings.current.access.paidFeatures['budget.pdf-download']&&!NICSettings.current.access.paidFeatures['settlement.settings']);
   const scenarioRules=await page.evaluate(()=>{const raw=JSON.parse(JSON.stringify(NICSettings.current));raw.contentSections['own.szenario-was-ware-wenn']={visible:false,guestAllowed:false};raw.contentSections['flip.szenario-was-ware-wenn']={visible:true,guestAllowed:true};raw.access.budgetInsightsLoginRequired=false;return NICSettings.normalize(raw).contentSections;});
   assert(!Object.hasOwn(scenarioRules,'own.szenario-was-ware-wenn'),'Obsolete rule removed from normalized settings');
   assert.deepEqual(scenarioRules['flip.szenario-was-ware-wenn'],{visible:true,guestAllowed:true},'Independent Flip rule stays intact');
   // The former hardcoded budget notice belongs to the actual legal editor.
   // Legacy settings gain it once; later edits must never get an extra copy.
   const migration=await page.evaluate(()=>{
    const raw=JSON.parse(JSON.stringify(NICSettings.current));delete raw.legal.budgetStatisticsIntegrated;
    raw.legal['cookie-hinweis']='<p>Vorhandener Cookie-Text</p>';raw.legal.datenschutz='<p>Vorhandener Datenschutztext</p>';
    const first=NICSettings.normalize(raw),second=NICSettings.normalize(first);
    const changed=JSON.parse(JSON.stringify(first));changed.legal['cookie-hinweis']='<p>Eigenständig bearbeiteter Hinweis</p>';
    return {cookie:first.legal['cookie-hinweis'],privacy:first.legal.datenschutz,stable:JSON.stringify(first.legal)===JSON.stringify(second.legal),edited:NICSettings.normalize(changed).legal['cookie-hinweis']};
   });
   assert(migration.cookie.includes('Vorhandener Cookie-Text')&&migration.cookie.includes('Mit deiner Zustimmung erfassen wir zusätzlich')&&migration.privacy.includes('Vorhandener Datenschutztext')&&migration.privacy.includes('Mit deiner Zustimmung erfassen wir zusätzlich')&&migration.stable);
   assert.equal(migration.edited,'<p>Eigenständig bearbeiteter Hinweis</p>');
   await page.locator('.admin-menu-toggle').click();
   await page.locator('#tab-legal').click();
   await page.locator('[data-legal-section="cookie-hinweis"]').click();
   assert.equal(await page.getByRole('button',{name:'Rechtstext-Entwurf in den Editor übernehmen'}).count(),0,'No draft-overwrite button in any legal editor');
   const cookieEditor=page.locator('#legal-cookie-hinweis');
   await cookieEditor.waitFor({state:'visible'});
   const originalCookie=await cookieEditor.inputValue();
   assert.match(originalCookie,/Mit deiner Zustimmung erfassen wir zusätzlich/);
   const customCookie=originalCookie.replace('Mit deiner Zustimmung erfassen wir zusätzlich','TEST: Mit deiner Einwilligung erfassen wir zusätzlich');
   const savedCookieBeforeEdit=await page.evaluate(()=>NICSettings.current.legal['cookie-hinweis']);
   await cookieEditor.fill(customCookie);
   assert.equal(await page.evaluate(()=>NICSettings.current.legal['cookie-hinweis']),savedCookieBeforeEdit,'HTML edits are not published before explicit save');
   await page.locator('#saveSettings').click();
   await page.waitForFunction(value=>NICSettings.current.legal['cookie-hinweis']===value,customCookie,{timeout:20000});
   await page.evaluate(()=>NICAnalytics.openConsent());
   const consentDialog=page.locator('#nicConsentDialog[open]');
   await consentDialog.waitFor({state:'visible'});
   assert.match(await consentDialog.locator('.nic-cookie-custom').textContent(),/TEST: Mit deiner Einwilligung/);
   assert.doesNotMatch(await consentDialog.locator('.nic-cookie-custom').textContent(),/Mit deiner Zustimmung erfassen wir zusätzlich/);
   await page.evaluate(()=>document.getElementById('nicConsentDialog').close());
   await cookieEditor.fill(originalCookie);
   await page.locator('#saveSettings').click();
   await page.waitForFunction(value=>NICSettings.current.legal['cookie-hinweis']===value,originalCookie,{timeout:20000});
   // End-to-end: change the REAL admin checkbox, let its save finish, then
   // reload another calculator URL. Previous tests changed settings directly in JS
   // and missed the admin event/save path altogether.
   await page.locator('.admin-menu-toggle').click();
   await page.locator('#tab-layout').click();
   const checkboxSizes=await page.locator('#nicNavigationVisibilityFields input[type="checkbox"]').evaluateAll(nodes=>nodes.map(el=>{
    const box=el.getBoundingClientRect(),style=getComputedStyle(el);
    return {id:el.id,w:box.width,h:box.height,cssW:parseFloat(style.width),cssH:parseFloat(style.height),background:style.backgroundColor,tick:style.backgroundImage};
   }));
   const navPages=await page.evaluate(()=>window.NICSettings.navigationPages);
    assert.equal(new Set(navPages).size,23,'Every configured page has a separate dropdown setting');
    assert.equal(checkboxSizes.length,14+2*navPages.length+2,'Two device settings per tile/page plus two bulk switches: '+screen);
    for(const device of ['mobile','desktop'])for(const key of navPages)
     assert.equal(checkboxSizes.filter(box=>box.id==='nic-navigation-dropdown-'+device+'-'+key).length,1,'Unique dropdown checkbox for '+key+' / '+device);
    const dropdownGroup=page.locator('#nicNavigationVisibilityFields details');
    assert.equal(await dropdownGroup.count(),1,'One dropdown accordion');
    assert.equal(await dropdownGroup.evaluate(el=>el.open),false,'Dropdown accordion initially collapsed');
    const titleSpacing=await dropdownGroup.evaluate(el=>{const a=getComputedStyle(el.parentElement.querySelectorAll(':scope > h4.nic-navigation-admin-group')[0]),b=getComputedStyle(el.querySelector('summary'));return {previous:a.marginTop,next:b.marginTop,previousBottom:a.marginBottom,nextBottom:b.marginBottom};});
    assert.equal(parseFloat(titleSpacing.previous),0,'First section title has no upper margin');
    assert.equal(titleSpacing.nextBottom,titleSpacing.previousBottom,'All section titles have matching bottom spacing');
    assert(parseFloat(titleSpacing.next)>0,'Dropdown title has space above it');
    await dropdownGroup.locator('summary').click();
    assert.equal(await dropdownGroup.evaluate(el=>el.open),true,'Dropdown accordion opens');
    const tableLayout=await dropdownGroup.evaluate(el=>{
     const root=el.parentElement,header=root.querySelector(':scope > .nic-navigation-admin-row'),row=el.querySelector('.nic-navigation-admin-row');
     const a=header.getBoundingClientRect(),b=row.getBoundingClientRect(),style=getComputedStyle(el);
     return {left:a.left-b.left,width:a.width-b.width,border:parseFloat(style.borderTopWidth),radius:parseFloat(style.borderTopLeftRadius),columns:getComputedStyle(header).gridTemplateColumns===getComputedStyle(row).gridTemplateColumns};
    });
    assert.ok(Math.abs(tableLayout.left)<=1&&Math.abs(tableLayout.width)<=1&&tableLayout.border===0&&tableLayout.radius===0&&tableLayout.columns,'Dropdown is a flat aligned table: '+JSON.stringify(tableLayout));
    // Check text geometry, not only the shared grid track widths.
    const headings=await page.locator('#nicNavigationVisibilityFields').evaluate(root=>{
     const center=rect=>(rect.left+rect.right)/2;
     const groupRows=[...root.querySelectorAll(':scope > .nic-navigation-admin-row'),...root.querySelectorAll('.nic-navigation-admin-table > .nic-navigation-admin-row')];
     let labels=[];
     const offsets=[];
     for(const row of groupRows){
      if(row.classList.contains('nic-navigation-admin-head')){
       labels=[...row.querySelectorAll('strong')].slice(1).map(label=>{
        const range=document.createRange();range.selectNodeContents(label);
        return center(range.getBoundingClientRect());
       });
      }else{
       [...row.querySelectorAll('input[type=checkbox]')].forEach((box,i)=>offsets.push({id:box.id||box.getAttribute('aria-label'),offset:Math.abs(labels[i]-center(box.getBoundingClientRect()))}));
      }
     }
     return offsets;
    });
    assert(headings.length>0&&headings.every(item=>item.offset<=1.5),'Checkbox column headings must be centered above all switches: '+JSON.stringify(headings.filter(item=>item.offset>1.5)));
    const bulk=dropdownGroup.getByRole('checkbox',{name:'Alle Seiten · '+screen,exact:true});
    assert.equal(await bulk.count(),1,'One bulk switch per device');
    await dropdownGroup.locator('summary').click();
   assert(checkboxSizes.every(box=>box.cssW===22.5&&box.cssH===22.5),'Admin checkbox CSS follows the 22.5x22.5 standard: '+screen+' '+JSON.stringify(checkboxSizes));
   const checkboxSize=22.5*(width>=1024?.75:1);
   assert(checkboxSizes.filter(box=>box.w>0).every(box=>Math.abs(box.w-checkboxSize)<.5&&Math.abs(box.h-checkboxSize)<.5),'Visible admin checkbox follows desktop density');
   assert(checkboxSizes.every(box=>box.background==='rgb(255, 255, 255)'),'All admin checkbox backgrounds are white');
   assert(checkboxSizes.some(box=>box.tick.includes('172033')),'Checked admin inputs render the shared dark checkmark');
   const visibilityBox=page.locator('#nic-navigation-header-'+screen+'-flip');
   assert.equal(await visibilityBox.isChecked(),true,'Flip hero initially enabled in Admin: '+screen);
   await visibilityBox.uncheck();
   await page.waitForFunction(s=>window.NICSettings.current.navigationVisibility.header[s].flip===false,screen);
   await page.locator('#saveState').getByText('Lokal gespeichert').waitFor({timeout:20000});
   await gotoPublic('http://localhost/fixflip-kalkulator/fix-flip/');
   await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
   assert.equal(await page.locator('#heroTitle').isVisible(),false,'Admin disabled Flip header after reload: '+screen);
   assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Dropdown independent of the hidden header: '+screen);
   await page.goto('http://localhost/fixflip-kalkulator/admin.html',{waitUntil:'networkidle'});
   await page.locator('#nicAdminContent[data-ready="true"]').waitFor({timeout:20000});
   await page.locator('.admin-menu-toggle').click();
   await page.locator('#tab-layout').click();
   assert.equal(await page.locator('#nic-navigation-header-'+screen+'-flip').isChecked(),false,'Checkbox remains disabled after reload: '+screen);
   await page.locator('#nic-navigation-header-'+screen+'-flip').check();
   await page.waitForFunction(s=>window.NICSettings.current.navigationVisibility.header[s].flip===true,screen);
   await page.locator('#saveState').getByText('Lokal gespeichert').waitFor({timeout:20000});
   // Use the real button handler without Playwright's moving-element stability wait.
   await page.locator('.nic-admin-back').evaluate(button=>button.click());
   await page.waitForURL('http://localhost/fixflip-kalkulator/');
   await page.locator('.app > main.section').waitFor({state:'visible',timeout:15000});
   await page.waitForFunction(()=>document.documentElement.dataset.nicPage==='website',null,{timeout:15000});
   assert.equal(page.url(),'http://localhost/fixflip-kalkulator/','Admin back returns to the exact preview homepage');
   if(width===390){
    await gotoPublic('http://localhost/fixflip-kalkulator/budget/');
    await page.locator('#nicMobileCalculatorTrigger').tap();
     await page.locator('#nicMobileCalculatorOptions [data-value="finance"]').tap();
    await page.waitForURL('**/fixflip-kalkulator/finanzierungsrechner/');
    assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),'finance','Dropdown switches to finance');
    assert.equal(await page.locator('#heroTitle').innerText(),legacySettings.content.finance.headerTitle);
    await page.goBack({waitUntil:'networkidle'});
    assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),'budget','Browser back restores budget');
    const options=await page.locator('#nicMobileCalculatorSelect option:not([disabled])').evaluateAll(nodes=>nodes.map(node=>({key:node.value,label:node.textContent.trim()})));
    assert.deepEqual(options.map(o=>o.key),['budget','own','rent','flip','finance','settlement'],'Exactly five calculators followed by settlement');
    assert.equal(options[5].label,'Nebenkosten abrechnen','Final option has the agreed wording');
    await page.locator('#nicMobileCalculatorTrigger').tap();
     await page.locator('#nicMobileCalculatorOptions [data-value="settlement"]').tap();
    await page.waitForURL('**/fixflip-kalkulator/nebenkostenabrechnung/');
    assert.equal(await page.locator('html').getAttribute('data-calculator'),'settlement','Settlement content route activated');
    assert.equal((await page.locator('.nic-mobile-calculator-current-text').textContent()).trim(),'Nebenkosten abrechnen','Dropdown follows internal navigation');
    await page.goBack({waitUntil:'networkidle'});
    assert.equal(await page.locator('#nicMobileCalculatorSelect').inputValue(),'budget','Back from settlement restores calculator');
    assert.equal((await page.locator('.nic-mobile-calculator-current-text').textContent()).trim(),'Dein Budget berechnen','Dropdown follows browser back');
    // Standalone information pages do not contain calculator forms; their
    // selector must open the complete target document, not switch an empty shell.
    await gotoPublic('http://localhost/fixflip-kalkulator/ueber-uns/');
    assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Standalone about page has a visible picker');
    await page.locator('#nicMobileCalculatorTrigger').tap();
     await page.locator('#nicMobileCalculatorOptions [data-value="finance"]').tap();
    await page.waitForURL('**/fixflip-kalkulator/finanzierungsrechner/');
    try{
     await page.locator('#nicFinanceModule [data-finance-id="loan"]').waitFor({state:'visible',timeout:15000});
     await page.waitForFunction(()=>window.NICCalculators?.active==='finance',null,{timeout:15000});
    }catch(error){
     const diagnostic=await page.evaluate(()=>({
      route:location.pathname,page:document.documentElement.dataset.nicPage,
      active:window.NICCalculators?.active,body:document.body.className,
      financeHost:!!document.getElementById('nicFinanceModule'),
      loanField:!!document.querySelector('#nicFinanceModule [data-finance-id="loan"]')
     }));
     throw new Error('Standalone picker must load the complete finance calculator: '+JSON.stringify(diagnostic)+'; '+error.message);
    }
    await gotoPublic('http://localhost/fixflip-kalkulator/budget/');
    const originalMenu=await page.locator('.deal-type-card').elementHandle();
    await page.setViewportSize({width:844,height:390});
    await page.locator('.app>main.section>.deal-type-card').waitFor({state:'attached'});
    assert(await page.locator('.app>.hero>.nic-global-dropdown-shell #nicMobileCalculatorTrigger').isVisible(),'Landscape retains the shared header dropdown');
    assert.equal(await page.locator('.app>.hero>.deal-type-card').count(),0,'Landscape calculator tiles stay outside the header');
    assert.equal(await page.locator('.app>main.section>.deal-type-card').count(),1,'Same calculator menu restored to main in landscape');
    assert(await originalMenu.evaluate(el=>el===document.querySelector('.app>main.section>.deal-type-card')),'Menu node is reused rather than replaced');
    assert.equal(await page.locator('#heroTitle').innerText(),legacySettings.content.budget.headerTitle,'Rotation retains the published budget heading');
    await page.setViewportSize({width:390,height:900});
    await page.locator('.app>.hero>.nic-global-dropdown-shell #nicMobileCalculatorTrigger').waitFor({state:'visible',timeout:10000});
    assert(await originalMenu.evaluate(el=>el===document.querySelector('.app>main.section>.deal-type-card')),'Menu stays in content area in portrait');
    for(const narrowWidth of [320,375,390,430]){
     await page.setViewportSize({width:narrowWidth,height:900});
     const dimensions=await page.locator('.app>.hero>.nic-global-dropdown-shell').evaluate(el=>{
       const green=el.querySelector('#nicMobileCalculatorTrigger').getBoundingClientRect();
       const shell=el.getBoundingClientRect(),header=el.closest('.hero').getBoundingClientRect();
       const menu=document.querySelector('.app>main.section>.deal-type-card');
       return {greenRight:green.right,limit:shell.right,headerHeight:header.height,
        menuBelowHero:getComputedStyle(menu).display==='none',
        scrollWidth:document.documentElement.scrollWidth,screenWidth:document.documentElement.clientWidth};
      });
      assert(dimensions.greenRight<=dimensions.limit+1,'Dropdown fits header at '+narrowWidth+'px');
      assert(dimensions.menuBelowHero,'Retired navigation remains hidden at '+narrowWidth+'px');
      assert(dimensions.scrollWidth<=dimensions.screenWidth+1,'No horizontal overflow at '+narrowWidth+'px');
      assert(dimensions.headerHeight>0,'Header height retained at '+narrowWidth+'px');
    }
   }
   await gotoPublic('http://localhost/fixflip-kalkulator/nebenkostenabrechnung/');
   const content = page.locator('#nicContentView');
   const settlement = content.locator(':scope > [data-settlement]');
   const manual = content.locator('[data-nic-settlement-action="manual"]');
   const upload = content.locator('[data-nic-settlement-action="upload"]');
   const exit = settlement.getByRole('button',{name:'Beenden',exact:true});
   const openContacts = async () => {
    if (width === 390) {
     const menu = settlement.locator('.settlement-page-menu');
     await menu.locator('summary').click();
     await menu.getByRole('button',{name:'Kontakte',exact:true}).click();
     assert.equal(await menu.getAttribute('open'),null,'Mobile area menu closes after selection');
    } else {
     await settlement.locator('.tabs').getByRole('button',{name:'Kontakte',exact:true}).click();
    }
    await settlement.locator('#kontakte').waitFor({state:'visible'});
   };
   await addEditorialEntries(page);
   await manual.waitFor({state:'visible'});
   assert.equal(await settlement.count(),0,'Settlement starts on its information page');
   const demoIndicator=page.getByRole('button',{name:'Demo-Modus',exact:true});
   await demoIndicator.waitFor({state:'hidden'});
   assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('nic-demo-fixed')),false);
   // These two viewport tests retain the desktop user agent, including
   // the narrow tablet layout. The phone-only footer is exercised separately.
   const assertInlineIndicator=async mounted=>{
    const geometry=await demoIndicator.evaluate((button,mounted)=>{
     const card=document.getElementById('nicContentView'),cardBox=card.getBoundingClientRect();
     const rect=button.getBoundingClientRect(),css=getComputedStyle(button),workspace=card.querySelector('[data-settlement]');
     const cardStyle=getComputedStyle(card),scale=cardBox.width/card.offsetWidth;
     const innerLeft=cardBox.left+(parseFloat(cardStyle.borderLeftWidth)+parseFloat(cardStyle.paddingLeft))*scale;
     const innerRight=cardBox.right-(parseFloat(cardStyle.borderRightWidth)+parseFloat(cardStyle.paddingRight))*scale;
     const shell=mounted?workspace.shadowRoot.querySelector('.shell').getBoundingClientRect():null;
     const panel=mounted?workspace.shadowRoot.querySelector('.shell > .page.active').getBoundingClientRect():null;
     const nav=mounted?[...workspace.shadowRoot.querySelectorAll('.shell > .tabs,.shell > .settlement-page-menu')].find(el=>el.getClientRects().length):null;
     const tabs=nav?.getBoundingClientRect()??null;
     const swatch=document.createElement('span');swatch.style.backgroundColor='#edf0ef';button.append(swatch);
     const expectedBackground=getComputedStyle(swatch).backgroundColor;swatch.remove();
     return {inline:button.classList.contains('nic-demo-inline'),slot:button.assignedSlot?.name||'',position:css.position,line:parseFloat(css.borderBottomWidth),radius:css.borderTopLeftRadius,background:css.backgroundColor,expectedBackground,scale,center:css.textAlign,
      parent:mounted?button.parentElement===workspace:button.parentElement===card,
      left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,cardLeft:cardBox.left,cardRight:cardBox.right,cardBottom:cardBox.bottom,
      expectedLeft:shell?.left??innerLeft,expectedRight:shell?.right??innerRight,panelTop:panel?.top??null,tabsBottom:tabs?.bottom??null,slotAfterTabs:button.assignedSlot?.previousElementSibling?.classList.contains('settlement-page-menu')};
    },mounted);
    assert.equal(geometry.inline,true);assert.equal(geometry.parent,true);assert.equal(geometry.position,'static');
    assert.equal(geometry.slot,mounted?'nic-demo-indicator':'');assert.equal(geometry.line,0);assert.equal(geometry.radius,'9px');
    assert.equal(geometry.background,geometry.expectedBackground);assert.equal(geometry.center,'center');
    assert(Math.abs(geometry.left-geometry.expectedLeft)<2&&Math.abs(geometry.right-geometry.expectedRight)<2,JSON.stringify(geometry));
    assert(geometry.left>geometry.cardLeft&&geometry.right<geometry.cardRight&&geometry.bottom<=geometry.cardBottom,JSON.stringify(geometry));
    if(mounted)assert(geometry.slotAfterTabs&&geometry.top>=geometry.tabsBottom&&geometry.bottom<=geometry.panelTop,JSON.stringify(geometry));
   };
   await page.evaluate(()=>{
    const store=window.NICDemo.store();
    store.setItems({'nic-settlement-draft-v1':null,'nic-settlement-archive-v1':'[]'});
   });
   await page.evaluate(screen=>{
    const config=JSON.parse(JSON.stringify(NICSettings.current));
    config.navigationVisibility.header[screen].settlement=true;
    config.navigationVisibility.header[screen].settlementApp=false;
    config.navigationVisibility.dropdown[screen].settlement=true;
    config.navigationVisibility.dropdown[screen].settlementApp=false;
    NICSettings.apply(config);
   },screen);
   assert(await page.locator('#heroTitle').isVisible(),'Public Mieterabrechnung retains header independently of app');
   assert(await page.locator('#nicMobileCalculatorTrigger').isVisible(),'Public Mieterabrechnung retains dropdown');
   await manual.click();
   await page.waitForFunction(()=>document.querySelector('.hero')?.classList.contains('nic-hero-image-hidden'));
   assert.equal(await page.locator('#heroTitle').isVisible(),false,'Mieter-App header independently hidden');
   assert.equal(await page.locator('#nicMobileCalculatorTrigger').isVisible(),false,'Mieter-App dropdown independently hidden');
   assert(await page.locator('.nic-brand-bar').isVisible(),'Brand bar retained when both app header settings disabled');
   await page.evaluate(screen=>{
    const config=JSON.parse(JSON.stringify(NICSettings.current));
    config.navigationVisibility.header[screen].settlementApp=true;
    config.navigationVisibility.dropdown[screen].settlementApp=true;
    NICSettings.apply(config);
   },screen);

   await page.waitForURL('**/nebenkostenabrechnung/?modus=manuell');
   const objectSummary=settlement.locator('summary').filter({hasText:'2. Objekt'});
   await objectSummary.waitFor({state:'visible'});
   assert.equal(await exit.locator('svg path').getAttribute('d'),'M19 12H5m7-7-7 7 7 7');
   assert.equal(await exit.locator('svg').getAttribute('width'),'22');
   await demoIndicator.waitFor({state:'visible'});
   await assertInlineIndicator(true);
   assert(await demoIndicator.locator('.nic-demo-indicator-chevron').isVisible());
   await demoIndicator.click();
   assert.equal(await page.getByRole('button',{name:'Demo-Modus beenden'}).count(),0);
   await page.keyboard.press('Escape');
   assert.equal(await settlement.locator('.billing-master-group').first().getAttribute('open'),'','Manual entry opens the landlord section');
   await objectSummary.click();
   await settlement.locator('#wizardYear').waitFor({state:'visible'});
   for(const id of ['wizardFromDisplay','wizardToDisplay','tenantFromDisplay','tenantToDisplay']){
    assert.equal(await settlement.locator('#'+id).getAttribute('placeholder'),'TT.MM.JJJJ',
     'The built preview retains the date format hint for '+id);
   }
   assert.equal(await settlement.locator('#entryModeState').isVisible(),false,'Manual entry omits the upload hint');
   assert.equal(await settlement.locator('iframe:not(.letter-live-preview iframe), header, .footer').count(),0,'Settlement uses the shared calculator shell');
   await settlement.locator('#wizardYear').fill('2025');
   assert.equal(await settlement.getByRole('button',{name:'Entwurf lokal speichern'}).count(),0);
   const openArea=async(id,label)=>{
    if(width===390){
     const menu=settlement.locator('.settlement-page-menu');
     await menu.locator('summary').click();
     const option=menu.locator('[data-section-option="'+id+'"]');
     assert.equal((await option.textContent()).trim(),label);
     await option.click();
     assert.equal(await menu.getAttribute('open'),null);
    }else{
     await settlement.locator('.tabs').locator('[data-page="'+id+'"]').click();
    }
    await settlement.locator('#'+id).waitFor({state:'visible'});
   };
   assert.equal(await settlement.locator('.wizard-step').count(),5,'Exactly five billing steps');
   await openArea('abrechnungen','Prüfen + Senden');
   assert(await settlement.locator('#settlementArchive').isVisible(),'Saved settlements visible in independent main menu');
   await openArea('abrechnung','Abrechnung erstellen');
   assert.equal(await settlement.locator('#wizardYear').inputValue(),'2025','Archive navigation preserves draft input');
   // Exercise final creation validation even when earlier step navigation rejects incomplete master data.
   assert.equal(await settlement.locator('#showPreview').textContent(),'Weiter');
   await settlement.locator('#showPreview').evaluate(button=>button.click());
   await settlement.locator('.wizard-panel[data-panel="1"]').waitFor({state:'visible'});
   assert.equal(await settlement.locator('#printPreview').isVisible(),false,'Incomplete master data returns to the details step');
   assert.equal(await settlement.locator('#abrechnungen').isVisible(),false,'Invalid creation must not navigate to archive');
   assert.equal(await settlement.locator('#wizardYear').inputValue(),'2025','Validation preserves inputs in the open form');
   assert.equal(await page.evaluate(()=>JSON.parse(window.NICDemo.store().getItem('nic-settlement-draft-v1'))?.fields.wizardYear ?? ''),'','Incomplete master data is not saved');
   await exit.click();
   await page.waitForURL('**/nebenkostenabrechnung/');
   await addEditorialEntries(page);
   await manual.waitFor({state:'visible'});
   assert.equal(await settlement.count(),0,'Leaving manual entry returns to the start page');
   await demoIndicator.waitFor({state:'hidden'});
   await page.goto('http://localhost/fixflip-kalkulator/nebenkostenabrechnung/?modus=upload');
   await verifyImportSamples(page,width);
   await exit.click();
   await page.waitForURL('**/nebenkostenabrechnung/');
   await addEditorialEntries(page);
   await upload.waitFor({state:'visible'});
   // Use the ordinary landing picker, then cancel before choosing a file.
   // The demo browser test covers the same import handler with the combined PDF.
   const chooserPromise=page.waitForEvent('filechooser',{timeout:10000});
   await upload.click();
   const chooser=await chooserPromise;
   assert.equal(new URL(page.url()).searchParams.has('modus'),false,'Opening the picker must not navigate away before file selection');
   await chooser.setFiles([]);
   await upload.waitFor({state:'visible'});
   assert.equal(await settlement.count(),0,'Leaving upload returns to the start page');
   await demoIndicator.waitFor({state:'hidden'});
   await page.evaluate(()=>{window.NICDemo.store().setItems({'nic-settlement-draft-v1':null});});
   await page.reload({waitUntil:'networkidle'});
   await addEditorialEntries(page);
   await manual.click();
   await page.waitForURL('**/nebenkostenabrechnung/?modus=manuell');
   const reopenedObjectSummary=settlement.locator('summary').filter({hasText:'2. Objekt'});
   await reopenedObjectSummary.waitFor({state:'visible'});
   assert.equal(await settlement.locator('.billing-master-group').first().getAttribute('open'),'','Reopened manual entry opens the landlord section');
   await reopenedObjectSummary.click();
   await settlement.locator('#wizardYear').waitFor({state:'visible'});
   assert.equal(await settlement.locator('#wizardYear').inputValue(),'','Reopening after leaving an unvalidated form starts without those values');
   await openContacts();
   const contacts = settlement.locator('#kontakte');
   assert.equal(await contacts.getByRole('combobox',{name:'Kontaktrolle',exact:true}).isVisible(),false,'Contact entry starts collapsed');
   await contacts.getByRole('button',{name:'Kontakterfassung öffnen'}).click();
   assert(await contacts.getByRole('combobox',{name:'Kontaktrolle',exact:true}).isVisible(),'Contact entry opens');
   await contacts.getByRole('button',{name:'Kontakterfassung schließen'}).click();
   assert.equal(await contacts.getByRole('combobox',{name:'Kontaktrolle',exact:true}).isVisible(),false,'Contact entry closes');
   await contacts.getByRole('button',{name:'Kontakterfassung öffnen'}).click();
   await contacts.getByRole('combobox',{name:'Kontaktrolle',exact:true}).selectOption('Mieter/in');
   await contacts.locator('#settlementContactField1').fill('Mara');
   await contacts.getByLabel('Name',{exact:true}).fill('Test');
   const historyGroup=contacts.locator('details:has(> #tenantSettlementHistory)');
   assert.equal(await contacts.getByLabel('Mietbeginn',{exact:true}).count(),0);
   assert.equal(await contacts.getByLabel('Mietkaution (€)',{exact:true}).count(),0);
   if (width === 390) {
    const sizes = await contacts.locator('#contactEntryBody input:not([type=hidden],[type=checkbox],[type=radio]):visible, #contactEntryBody select:visible').evaluateAll(fields =>
     fields.map(field => ({
      height: field.getBoundingClientRect().height,
      width: field.getBoundingClientRect().width,
      available: field.closest('.field').clientWidth
     })));
    assert.ok(sizes.length > 3 && sizes.every(field => field.height === sizes[0].height && Math.abs(field.width - field.available) <= 1),
     'Mobile tenant form uses equal-height, full-width controls: ' + JSON.stringify(sizes));
   }
   await contacts.getByRole('button',{name:'Kontakt übernehmen'}).click();
   assert.equal(await contacts.getByRole('button',{name:'+ Hauptmietverhältnis hinzufügen',exact:true}).isVisible(),true);
   await page.reload();
   await openContacts();
   const edit = contacts.locator('#contactOverview').getByRole('button',{name:'Mara Test · Mieter/in bearbeiten',exact:true});
   const contactPicker=contacts.getByRole('combobox',{name:'Kontakt auswählen',exact:true});
   await contactPicker.fill('Mara Test');
   await contacts.getByRole('option',{name:'Mara Test · Mieter/in',exact:true}).click();
   assert.equal(await contacts.locator('#tenantDetails').count(),0);
   await historyGroup.locator('summary').click();
   await historyGroup.getByText('Hier findest du deine gespeicherten Betriebs- und Heizkostenabrechnungen. Bisher sind keine vorhanden.',{exact:true}).waitFor({state:'visible'});
   await historyGroup.locator('summary').click();
   await contacts.locator('#settlementContactField1').fill('Maria');
   await contacts.getByRole('button',{name:'Änderungen speichern'}).click();
   assert.equal(await edit.count(),0);
   assert.equal(await contacts.getByRole('button',{name:'Maria Test · Mieter/in bearbeiten'}).count(),1);
   assert.equal(await contacts.getByText('Kontakt gespeichert.').count(),0);
   await contacts.getByRole('button',{name:'Kontakt hinzufügen'}).click();
   await contacts.getByRole('combobox',{name:'Kontaktrolle',exact:true}).selectOption('Vermieter/in');
   await contacts.locator('#settlementContactField1').fill('Zweiter Kontakt');
   await contacts.getByRole('button',{name:'Kontakt übernehmen'}).click();
   const mariaEdit = contacts.locator('#contactOverview').getByRole('button',{name:'Maria Test · Mieter/in bearbeiten',exact:true});
   assert.equal(await contacts.locator('#contactOverview .contact-delete').count(),0,'Overview has no delete buttons');
   await mariaEdit.click();
   const removeContact = contacts.locator('#contactEntryBody').getByRole('button',{name:'Maria Test löschen',exact:true});
   const contactConfirmation=page.locator('.nic-confirm-sheet');
   await removeContact.click();
   await contactConfirmation.waitFor();
   await contactConfirmation.getByRole('button',{name:'Abbrechen',exact:true}).click();
   await contactConfirmation.waitFor({state:'detached'});
   assert.equal(await mariaEdit.count(),1,'Cancel leaves the contact intact');
   assert.equal(await removeContact.isVisible(),true);
   await removeContact.click();
   await contactConfirmation.waitFor();
   await contactConfirmation.getByRole('button',{name:'Löschen',exact:true}).click();
   await mariaEdit.waitFor({state:'detached'});
   await page.reload();
   await openContacts();
   assert.equal(await mariaEdit.count(),0,'Deleted contact stays deleted after reload');
   assert.equal(await contacts.getByRole('button',{name:'Zweiter Kontakt · Vermieter/in bearbeiten'}).count(),1,'Other contacts stay available');
   await exit.click();
   await page.waitForURL('**/nebenkostenabrechnung/');
   await gotoPublic('http://localhost/fixflip-kalkulator/');
   await page.locator('#nicMobileCalculatorTrigger').click();
   await page.locator('#nicMobileCalculatorOptions [data-value="budget"]').click();
   await page.waitForURL('**/fixflip-kalkulator/budget/');
   assert.equal(await page.locator('html').getAttribute('data-nic-page'),'budget');
   await page.locator('.nic-logo-link').click();await page.waitForURL('http://localhost/fixflip-kalkulator/');
   assert.equal(await page.locator('html').getAttribute('data-nic-page'),'website');
   assert.equal(await page.evaluate(()=>localStorage.getItem('nic_site_settings_v1')),legacyJSON,'Old settings are preserved');
   assert.equal(await page.evaluate(()=>localStorage.getItem('nic_preview_input_preservation_test')),'keep-inputs','Other browser data preserved');
   if(width===390){
    const phone=await browser.newPage({...devices['iPhone 13'],serviceWorkers:'block'});
    phone.on('pageerror',e=>errors.push(e.message));
    await phone.route('**/*',servePreview);
    await phone.goto('http://localhost/fixflip-kalkulator/nebenkostenabrechnung/',{waitUntil:'networkidle'});
    const consent=phone.getByRole('button',{name:'Ablehnen',exact:true});
    await consent.waitFor({state:'visible'});await consent.tap();
    const indicator=phone.getByRole('button',{name:'Demo-Modus',exact:true});
    const assertFixed=async mounted=>{
     await indicator.waitFor();
     const bounds=await indicator.evaluate((button,mounted)=>{
      const rect=button.getBoundingClientRect(),root=document.querySelector('[data-settlement]')?.shadowRoot;
      const nav=mounted?root?.querySelector('.tabs').getBoundingClientRect():null;
      const css=getComputedStyle(button),swatch=document.createElement('span');swatch.style.backgroundColor='#edf0ef';button.append(swatch);const expectedBackground=getComputedStyle(swatch).backgroundColor;swatch.remove();
      return {fixed:css.position,inline:button.classList.contains('nic-demo-inline'),bottom:rect.bottom,top:rect.top,viewport:innerHeight,navBottom:nav?.bottom,left:rect.left,right:rect.right,width:innerWidth,radius:css.borderBottomLeftRadius,background:css.backgroundColor,expectedBackground};
     },mounted);
     assert.equal(bounds.fixed,'fixed');assert.equal(bounds.inline,false);assert(Math.abs(bounds.bottom-bounds.viewport)<1,JSON.stringify(bounds));
     assert(Math.abs(bounds.left)<1&&Math.abs(bounds.right-bounds.width)<1,JSON.stringify(bounds));assert.equal(bounds.radius,'0px');assert.equal(bounds.background,bounds.expectedBackground);
     if(mounted)assert(Math.abs(bounds.navBottom-bounds.top)<2,JSON.stringify(bounds));
    };
    await indicator.waitFor({state:'hidden'});
    assert.equal(await phone.evaluate(()=>document.documentElement.classList.contains('nic-demo-fixed')),false,'Phone landing does not reserve a demo footer');
    await addEditorialEntries(phone);
    await phone.locator('[data-nic-settlement-action="manual"]').tap();
    await phone.locator('[data-settlement] .shell').waitFor();
    await assertFixed(true);
    await phone.locator('[data-settlement] .tabs > [data-page="abrechnungen"]').tap();
    await phone.getByRole('button',{name:'Abrechnungen filtern'}).tap();
    for(const caption of ['Objekt','Jahr','Status']){
     const source=phone.locator('#archiveFilter'+caption),trigger=source.locator('xpath=following-sibling::*[1][@data-nic-dropdown-proxy]');
     await trigger.tap();
     const list=phone.locator('nic-one-tap-options').getByRole('listbox',{name:caption});
     const [a,b]=await Promise.all([source.boundingBox(),list.boundingBox()]);
     assert(Math.abs(a.x-b.x)<=1&&Math.abs(a.width-b.width)<=1,'Preview phone dropdown full field width: '+caption);
     await list.getByRole('option').first().tap();
     assert.equal(await list.count(),0);
    }
    await phone.goto('http://localhost/fixflip-kalkulator/budget/',{waitUntil:'networkidle'});
    await indicator.waitFor({state:'hidden'});
    assert.equal(await phone.evaluate(()=>document.documentElement.classList.contains('nic-demo-fixed')),false);
    await phone.close();
   }
   assert.deepEqual(errors,[],'No browser errors');
   assert.deepEqual(missing,[],'No missing or origin-root assets');
   assert.deepEqual(backend,[],'No production backend access');
   await page.close();
  }
  console.log('GitHub preview passed: project routes, assets, desktop/mobile, navigation/back and backend isolation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
