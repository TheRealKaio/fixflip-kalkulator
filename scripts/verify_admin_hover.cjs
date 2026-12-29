'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://www.neustart-immocheck.de';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const profiles=[
 {name:'desktop',viewport:{width:1440,height:950},hasTouch:false},
 {name:'tablet',viewport:{width:810,height:1080},hasTouch:true},
 {name:'phone portrait',viewport:{width:390,height:844},hasTouch:true},
 {name:'phone landscape',viewport:{width:844,height:390},hasTouch:true}
];
async function verify(browser,engine,profile){
 const {name,...options}=profile,page=await browser.newPage({...options,serviceWorkers:'block'}),errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin||url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:''});
   if(url.pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
   let file=decodeURIComponent(url.pathname);if(file.endsWith('/'))file+='index.html';
   const source=path.join(process.cwd(),'_site',file);
   return fs.existsSync(source)?route.fulfill({path:source,contentType:mime[path.extname(source)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
  });
  // This is the actual admin route in the original site, not a copied menu.
  // All requests are intercepted; no authenticated server or live records.
  await page.goto(origin+'/#admin-content');
  const admin=page.locator('#nicAdminContent[data-ready="true"]');
  await admin.locator('#settingsForm').waitFor({state:'visible'});
  const consent=page.locator('#nicConsentDialog[open]');
  if(await consent.isVisible())await consent.getByRole('button',{name:'Ablehnen',exact:true}).click();
  const menu=admin.locator('.admin-tabs'),toggle=admin.locator('.admin-menu-toggle'),rows=menu.locator('button[role=tab]');
  const selected=()=>menu.locator('[aria-selected=true]').getAttribute('id');
  const highlight=()=>rows.evaluateAll(items=>{
   const probe=document.createElement('span');probe.style.color='var(--nic-green-bg,#075c55)';items[0].parentNode.append(probe);
   const green=getComputedStyle(probe).color;probe.remove();
   return items.filter(e=>getComputedStyle(e).backgroundColor===green).map(e=>e.id);
  });
  const geometry=()=>menu.evaluate(nav=>{const base=nav.getBoundingClientRect();return [...nav.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x-base.x,y:r.y-base.y,width:r.width,height:r.height};});});
  const assertGeometry=async before=>{const after=await geometry();assert.equal(after.length,before.length);for(let i=0;i<before.length;i++)for(const key of ['x','y','width','height'])assert.ok(Math.abs(after[i][key]-before[i][key])<=.5,JSON.stringify({name,key,before:before[i],after:after[i]}));};
  const expectHighlight=async id=>assert.deepEqual(await highlight(),[id],'Exactly one green row: '+id);
  await toggle.click();assert.equal(await selected(),'tab-content');await expectHighlight('tab-content');
  const before=await geometry();
  // A real mouse may be present even on touch-capable tablets/laptops.
  for(const id of ['tab-company','tab-layout','tab-social','tab-import-feedback']){
   await menu.locator('#'+id).hover();
   await expectHighlight(id);
   assert.equal(await selected(),'tab-content','Hover does not change the selected section');
   assert(await admin.locator('#panel-content').isVisible());
   await assertGeometry(before);
  }
  await toggle.hover();await expectHighlight('tab-content');await assertGeometry(before);
  if(options.hasTouch){
   // Touch open/selection must not inherit hover from mouse or touch emulation.
   await rows.filter({hasText:'Layout'}).hover();await expectHighlight('tab-layout');
   await rows.filter({hasText:'Social'}).tap();assert(!(await menu.isVisible()));
   await toggle.tap();await expectHighlight('tab-social');assert.equal(await menu.locator('[data-admin-hover]').count(),0);
   assert.equal(await selected(),'tab-social');await assertGeometry(before);
  }else{
   await menu.locator('#tab-layout').click();assert(!(await menu.isVisible()));
   await toggle.click();await expectHighlight('tab-layout');assert.equal(await selected(),'tab-layout');
  }
  // Focus navigation previews without changing the saved selection or closing.
  await page.keyboard.press('Escape');assert(!(await menu.isVisible()));
  assert(await page.evaluate(()=>document.activeElement?.classList.contains('admin-menu-toggle')),'Escape restores focus to the trigger');
  await page.keyboard.press('ArrowDown');assert(await menu.isVisible());
  const starting=await selected();assert.equal(await page.evaluate(()=>document.activeElement?.id),starting);
  await page.keyboard.press('ArrowDown');
  const focused=await page.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return {id:e?.id,focus:e?.matches(':focus'),outline:s.outlineStyle,width:s.outlineWidth};});
  assert.notEqual(focused.id,starting);assert(focused.focus&&focused.outline!=='none'&&parseFloat(focused.width)>0,'Keyboard focus is visible: '+JSON.stringify(focused));
  assert.equal(await selected(),starting);assert(await menu.isVisible());await expectHighlight(starting);
  await page.keyboard.press('Enter');assert(!(await menu.isVisible()));assert.equal(await selected(),focused.id);
  assert((await toggle.innerText()).includes(await menu.locator('#'+focused.id).innerText()));
  assert.deepEqual(errors,[]);
  console.log(engine+' '+name+': selected/hover/focus/touch highlight, unchanged geometry, real admin route');
 }finally{await page.close();}
}
(async()=>{for(const [engine,browserType] of [['Chromium',chromium],['WebKit',webkit]]){const browser=await browserType.launch({headless:true});try{for(const profile of profiles)await verify(browser,engine,profile);}finally{await browser.close();}}})().catch(err=>{console.error(err);process.exit(1);});
