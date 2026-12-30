'use strict';
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const settings=require('../assets/site-settings.json');
// Test the production same-origin API contract, but intercept every request.
// WebKit's third-party tracking prevention is not part of this click path.
const originURL='https://www.neustart-immocheck.de',hostName=new URL(originURL).hostname;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const profiles=[{name:'desktop',viewport:{width:1440,height:950},hasTouch:false},{name:'tablet',viewport:{width:810,height:1080},hasTouch:true},{name:'phone',viewport:{width:390,height:844},hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'}];
async function verify(browser,engine,profile,variant){
 const custom=variant==='generated';
 const {name,...options}=profile,page=await browser.newPage({...options,serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
 let hold=false,heldChecks=0;
 try{
  await page.route('**/*',async route=>{
   const u=new URL(route.request().url()),cors={'access-control-allow-origin':originURL,'access-control-allow-credentials':'true','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'X-NIC-Request, X-NIC-CSRF, Content-Type'};
   if(u.hostname!==hostName||u.pathname.startsWith('/api/')){
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
    if(route.request().resourceType()==='script')return route.fulfill({contentType:'application/javascript',body:'',headers:cors});
    if(hold&&u.searchParams.get('r')==='me'){heldChecks++;await new Promise(resolve=>setTimeout(resolve,2400));}
    return route.fulfill({status:200,json:{user:null,settings,csrf:'test'},headers:cors});
   }
   if(u.pathname==='/backend-config.json')return route.fulfill({status:200,json:{enabled:true,apiUrl:originURL+'/api/index.php'}});
   let pathname=u.pathname;if(pathname.endsWith('/'))pathname+='index.html';const file=path.join(process.cwd(),'_site',pathname);
   return fs.existsSync(file)?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
  });
  await page.goto(originURL+'/nebenkostenabrechnung/');
  await page.waitForFunction(()=>window.NICSettlementEntry&&window.NICDemo?.active&&document.documentElement.dataset.nicLayoutReady==='ready');
  const consent=page.locator('#nicConsentDialog[open]');
  if(await consent.isVisible()){await consent.getByRole('button',{name:'Nur technisch erforderliche Cookies',exact:true}).click();await consent.waitFor({state:'hidden'});}
  await page.evaluate(()=>window.NICDemo.store().setItems({'nic-settlement-draft-v1':null,'nic-settlement-archive-v1':'[]'}));
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#nicContentView .nic-settlement-actions').count(),0,'No automatic fallback action tiles');
  assert.equal(await page.locator('#nicContentView [data-nic-settlement-action]').count(),0,'No automatic entry links');
  if(custom)await page.evaluate(()=>{
   const markup='<div class="nic-generator-group nic-gap-16"><div class="nic-copy-tile-grid nic-generator-grid nic-row-1 nic-gap-16"><a class="nic-copy-tile" href="/nebenkostenabrechnung/?modus=manuell" aria-label="WEG-Abrechnung erstellen"><strong class="nic-copy-tile__title">WEG-Abrechnung erstellen</strong><small class="nic-copy-tile__description">Fertige Jahresabrechnung einlesen oder manuell erfassen</small></a></div></div>';
   document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));
  });
  if(variant==='standard')await page.evaluate(()=>{const markup='<a class="nic-copy-tile" href="/nebenkostenabrechnung/?modus=manuell"><strong class="nic-copy-tile__title">Manuelle Erfassung</strong><small class="nic-copy-tile__description">Betriebskosten selbst eintragen</small></a>';document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));});
  if(variant==='editorial')await page.evaluate(()=>{
   const markup='<div class="ic-landing"><section class="ic-panel"><div><a class="ic-cta" href="/nebenkostenabrechnung/?modus=manuell">Kostenlos ausprobieren &#8594;</a></div></section></div>';
   document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));
  });
  const tile=variant==='editorial'?page.locator('#nicContentView a.ic-cta'):custom?page.getByRole('link',{name:'WEG-Abrechnung erstellen',exact:true}):page.locator('[data-nic-settlement-action="manual"]');
  await tile.waitFor({state:'visible'});await tile.scrollIntoViewIfNeeded();
  // WebKit's DOM rect may be expressed before CSS zoom, but Playwright's
  // boundingBox is in viewport/pointer coordinates. Compare like with like
  // both at the actual click and during the delayed response.
  const before=await tile.boundingBox(),original=await tile.evaluate(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {html:el.innerHTML,busy:el.getAttribute('aria-busy'),box:{x,y,width,height}};});const origin=await page.evaluate(()=>performance.timeOrigin);
  await tile.evaluate(el=>{
   window.entryEvidence={};window.addEventListener('click',e=>{if(e.composedPath().includes(el))window.entryEvidence.clicked=performance.now();},true);
   document.addEventListener('click',e=>{if(e.composedPath().includes(el)){window.entryEvidence.html=el.innerHTML;const {x,y,width,height}=el.getBoundingClientRect();window.entryEvidence.box={x,y,width,height};window.entryEvidence.busy=el.getAttribute('aria-busy');}});
  });
  hold=true;
  if(options.hasTouch)await tile.tap();else await tile.click();
  const proof=await page.evaluate(()=>window.entryEvidence);
  assert.equal(proof.html,original.html,'Click must not change label or content');for(const key of ['x','y','width','height'])assert.ok(Math.abs(proof.box[key]-original.box[key])<=.5,`Click must not move/resize ${variant} (${key}): ${JSON.stringify({before:original.box,after:proof.box})}`);assert.equal(proof.busy,original.busy);
  // While the deliberately delayed session check is in flight, the landing
  // must remain visible and stable, not jump to a one-line loading screen.
  await page.waitForTimeout(250);
  assert.ok(heldChecks>0,'Session checks begin immediately on click');
  assert.equal(await tile.isVisible(),true,'Landing remains visible while data loads');
  const pending=await tile.evaluate(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {html:el.innerHTML,busy:el.getAttribute('aria-busy'),box:{x,y,width,height}};});assert.equal(pending.html,original.html,'Waiting must not change label or content');assert.equal(pending.busy,original.busy);for(const key of ['x','y','width','height'])assert.ok(Math.abs(pending.box[key]-original.box[key])<=.5,`Waiting must not move/resize ${variant} (${key} DOM rect): ${JSON.stringify({before:original.box,after:pending.box})}`);const busy=await tile.boundingBox();for(const key of ['x','y','width','height'])assert.ok(Math.abs(busy[key]-before[key])<=.5,`Waiting must not move/resize ${variant} (${key}): ${JSON.stringify({before,after:busy})}`);
  assert.equal(page.url(),originURL+'/nebenkostenabrechnung/','Navigation waits for usable data');
  assert.equal(await page.locator('#nicContentView > [data-settlement-storage-gate]').count(),0,'No intermediate storage screen');
  await page.waitForURL(originURL+'/nebenkostenabrechnung/?modus=manuell');
  await page.locator('#nicContentView > [data-settlement] [data-panel="1"].active').waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>performance.timeOrigin),origin,'Manual entry must not reload the document');
  assert.equal(await page.locator('#nicContentView > [data-settlement-storage-gate]').count(),0);
  assert.equal(await tile.isVisible(),false,'The ready workspace replaces the landing');
  const readyTime=await page.evaluate(()=>performance.now()-window.entryEvidence.clicked);
  assert.ok(readyTime>=2000&&readyTime<12000,'Usable workspace follows delayed check: '+readyTime);
  assert.deepEqual(errors,[]);
  console.log(`${engine} ${name} ${variant}: unchanged button, usable workspace ${readyTime.toFixed(1)} ms, no document reload or intermediate gate`);
 }catch(error){
  const diagnostic=await page.evaluate(()=>{const host=document.getElementById('nicContentView'),root=host?.querySelector('[data-settlement]')?.shadowRoot;return {url:location.href,timeOrigin:performance.timeOrigin,access:{enabled:window.NICAccess?.enabled,authenticated:!!window.NICAccess?.user},demo:window.NICDemo?.active,layout:document.documentElement.dataset.nicLayoutReady,gate:host?.querySelector('[data-settlement-storage-gate],[data-settlement-access-gate],[data-settlement-start-error]')?.textContent,panel:root?.querySelector('.wizard-panel.active')?.getAttribute('data-panel'),page:root?.querySelector('.shell > .page.active')?.id,feedback:window.entryEvidence};}).catch(e=>({diagnosticError:e.message}));
  console.error(JSON.stringify({engine,name,custom,errors,diagnostic}));throw error;
 }finally{await page.close();}
}
(async()=>{for(const [engine,browserType] of [['Chromium',chromium],['WebKit',webkit]]){const browser=await browserType.launch({headless:true,...(engine==='Chromium'?{executablePath:process.env.IMMO_CHROMIUM}:{})});try{for(const profile of profiles){for(const variant of ['generated','standard','editorial'])await verify(browser,engine,profile,variant);}}finally{await browser.close();}}})().catch(err=>{console.error(err);process.exit(1);});
