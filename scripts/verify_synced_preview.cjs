// Exercise the actual synchronized public preview, including its Admin media
// library, with every network path blocked outside the local project.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('_preview'),prefix='/fixflip-kalkulator/';
const settings=JSON.parse(fs.readFileSync(path.join(root,'site-settings.json'),'utf8'));
const marker=JSON.parse(fs.readFileSync(path.join(root,'preview-content.json'),'utf8'));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.pdf':'application/pdf','.woff2':'font/woff2'};
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM});
 try{
  assert(marker.revision>0);assert.equal(marker.mediaCount,Object.keys(settings.mediaLibrary||{}).length);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,'backend-config.json'))),{enabled:false,apiUrl:''});
  for(const width of [1440,390]){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,serviceWorkers:'block'}),errors=[],api=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.pathname.startsWith('/api/'))api.push(u.href);
    if(u.origin!=='http://localhost'||!u.pathname.startsWith(prefix))return route.abort();
    let name=u.pathname.slice(prefix.length);if(!name||name.endsWith('/'))name+='index.html';
    const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
    return route.fulfill({body:fs.readFileSync(file),contentType:mime[path.extname(file)]||'application/octet-stream'});
   });
   for(const slug of ['', 'nebenkostenabrechnung/','preise/','warum-immocheck/','budget/','vermietung/','fix-flip/','eigennutzung/','finanzierungsrechner/']){
    await page.goto('http://localhost'+prefix+slug,{waitUntil:'domcontentloaded'});
    const deny=page.getByRole('button',{name:'Nur technisch erforderliche Cookies',exact:true});if(await deny.isVisible())await deny.click();
    await page.waitForFunction(()=>window.NICSettings?.ready&&document.documentElement.dataset.nicLayoutReady);
    const observed=await page.evaluate(()=>{
     const s=NICSettings.current,el=document.getElementById('heroTitle');
     return {key:location.pathname.endsWith('/fixflip-kalkulator/')?'welcome':document.documentElement.dataset.nicPage,layout:s.layout,content:s.content,meta:s.meta,media:s.mediaLibrary,heading:el?.textContent?.replace(/\u00ad/g,''),robots:document.querySelector('meta[name=robots]')?.content,body:getComputedStyle(document.body).fontSize};
    });
    for(const [k,v] of Object.entries(settings.layout))assert.deepEqual(observed.layout[k],v,'Layout '+k+' '+slug);
    assert.equal(observed.body,settings.layout.bodySize+'px');assert.equal(observed.robots,'noindex,nofollow');
    assert.deepEqual(observed.media,settings.mediaLibrary||{},'Published media identifiers and original names');
    const expected=await page.evaluate(s=>NICSettings.normalize(s).content,settings);
    assert.deepEqual(observed.content,expected,'Public editorial content used rather than bundled source');
    assert.equal(observed.heading,expected[observed.key].headerTitle,'Actual visible public heading '+slug);
   }
   await page.goto('http://localhost'+prefix+'#admin-content');
   await page.locator('#nicAdminContent[data-ready="true"]').waitFor({timeout:20000});
   await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady&&[...document.querySelectorAll('[id$="saveSettings"]')].some(b=>!b.disabled));
   await page.evaluate(()=>window.NICAdminUI.select('content'));
   const list=page.locator('#nicAdminContent [id$="contentMediaList"]');
   const labels=list.locator('.content-media-filename');
   const names=Object.values(settings.mediaLibrary||{}).map(x=>x.name).sort();
   assert.deepEqual((await labels.allTextContents()).sort(),names,'Admin lists every published medium by its original filename');
   for(const image of await list.locator('img').all()){
    const decoded=await image.evaluate(async el=>{el.loading='eager';await el.decode();return {width:el.naturalWidth,src:el.getAttribute('src')};});
    assert(decoded.width>0&&decoded.src.startsWith('/fixflip-kalkulator/preview-media/'),'Admin thumbnail decoded locally');
   }
   assert.deepEqual(api,[],'No live API requests on test');assert.deepEqual(errors,[],'No browser errors');
   console.log(`Public snapshot revision ${marker.revision}, ${width}px: 9 routes, layout, content, Admin media, API isolation passed`);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
