'use strict';
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const settings=require('../assets/site-settings.json');
// Test the production same-origin API contract, but intercept every request.
// WebKit's third-party tracking prevention is not part of this click path.
const originURL='https://www.neustart-immocheck.de',hostName=new URL(originURL).hostname;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
const profiles=[{name:'desktop',viewport:{width:1440,height:950},hasTouch:false},{name:'tablet',viewport:{width:810,height:1080},hasTouch:true},{name:'phone',viewport:{width:390,height:844},hasTouch:true,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'}];
async function verify(browser,engine,profile,custom){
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
  if(await consent.isVisible()){await consent.getByRole('button',{name:'Ablehnen',exact:true}).click();await consent.waitFor({state:'hidden'});}
  await page.evaluate(()=>window.NICDemo.store().setItems({'nic-settlement-draft-v1':null,'nic-settlement-archive-v1':'[]'}));
  await page.evaluate(()=>{const host=document.getElementById('nicContentView');host.querySelectorAll('[data-nic-settlement-action],.nic-settlement-actions').forEach(el=>el.remove());});
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#nicContentView .nic-settlement-actions').count(),0,'No automatic fallback action tiles');
  assert.equal(await page.locator('#nicContentView [data-nic-settlement-action]').count(),0,'No automatic entry links');
  if(custom)await page.evaluate(()=>{
   const markup='<div class="nic-generator-group nic-gap-16"><div class="nic-copy-tile-grid nic-generator-grid nic-row-1 nic-gap-16"><a class="nic-copy-tile" href="/nebenkostenabrechnung/?modus=manuell" aria-label="WEG-Abrechnung erstellen"><strong class="nic-copy-tile__title">WEG-Abrechnung erstellen</strong><small class="nic-copy-tile__description">Fertige Jahresabrechnung einlesen oder manuell erfassen</small></a></div></div>';
   document.getElementById('nicContentView').append(NICSettings.contentFragment(markup,NICSettings.current));
  });
  if(!custom)await page.evaluate(()=>{const a=document.createElement('a');a.className='nic-copy-tile';a.href='/nebenkostenabrechnung/?modus=manuell';a.innerHTML='<strong class="nic-copy-tile__title">Manuelle Erfassung</strong><small class="nic-copy-tile__description">Betriebskosten selbst eintragen</small>';document.getElementById('nicContentView').append(a);});
  const tile=custom?page.getByRole('link',{name:'WEG-Abrechnung erstellen',exact:true}):page.locator('[data-nic-settlement-action="manual"]');
  await tile.waitFor({state:'visible'});const origin=await page.evaluate(()=>performance.timeOrigin);
  await tile.evaluate(el=>{
   window.entryEvidence={};window.addEventListener('click',e=>{if(e.composedPath().includes(el))window.entryEvidence.clicked=performance.now();},true);
   document.addEventListener('click',e=>{if(e.composedPath().includes(el)){window.entryEvidence.feedback=performance.now();window.entryEvidence.text=el.querySelector('.nic-copy-tile__description')?.textContent;window.entryEvidence.busy=el.getAttribute('aria-busy');}});
  });
  hold=true;
  if(options.hasTouch)await tile.tap();else await tile.click();
  const proof=await page.evaluate(()=>window.entryEvidence);
  assert.equal(proof.text,'Wird geöffnet …',JSON.stringify(proof));assert.equal(proof.busy,'true');assert.ok(proof.feedback-proof.clicked<150,JSON.stringify(proof));
  // While the deliberately delayed session check is in flight, the landing
  // must remain visible and stable, not jump to a one-line loading screen.
  await page.waitForTimeout(250);
  assert.ok(heldChecks>0,'Session checks begin immediately on click');
  assert.equal(await tile.isVisible(),true,'Landing remains visible while data loads');
  assert.equal(await tile.getAttribute('aria-busy'),'true');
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
  console.log(`${engine} ${name} ${custom?'generated':'standard'}: immediate feedback ${(proof.feedback-proof.clicked).toFixed(1)} ms, usable workspace ${readyTime.toFixed(1)} ms, no document reload or intermediate gate`);
 }catch(error){
  const diagnostic=await page.evaluate(()=>{const host=document.getElementById('nicContentView'),root=host?.querySelector('[data-settlement]')?.shadowRoot;return {url:location.href,timeOrigin:performance.timeOrigin,access:{enabled:window.NICAccess?.enabled,authenticated:!!window.NICAccess?.user},demo:window.NICDemo?.active,layout:document.documentElement.dataset.nicLayoutReady,gate:host?.querySelector('[data-settlement-storage-gate],[data-settlement-access-gate],[data-settlement-start-error]')?.textContent,panel:root?.querySelector('.wizard-panel.active')?.getAttribute('data-panel'),page:root?.querySelector('.shell > .page.active')?.id,feedback:window.entryEvidence};}).catch(e=>({diagnosticError:e.message}));
  console.error(JSON.stringify({engine,name,custom,errors,diagnostic}));throw error;
 }finally{await page.close();}
}
(async()=>{for(const [engine,browserType] of [['Chromium',chromium],['WebKit',webkit]]){const browser=await browserType.launch({headless:true,...(engine==='Chromium'?{executablePath:process.env.IMMO_CHROMIUM}:{})});try{for(const profile of profiles){await verify(browser,engine,profile,true);await verify(browser,engine,profile,false);}}finally{await browser.close();}}})().catch(err=>{console.error(err);process.exit(1);});
