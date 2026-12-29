'use strict';
// Real public content routes, with synthetic images and isolated settings.
// Check both the sanitizer's media identity and responsive browser geometry.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const media=[
 ['a7aa8ce1-9286-4a3d-95f7-858cb5416f59','34%'],
 ['c4dad5ff-39be-4962-b96f-0e3a714142bf','2%'],
 ['e3e56ccf-dad5-4732-bc82-43e1a61eff69','60%'],
 ['19060f42-dd61-4011-ae0a-91e5084fce82','15%'],
 ['445c11e3-74a4-4f3a-8607-79516e8eb1bb','18%'],
 ['1a856bce-922b-426f-b508-36a01f9db0b6','57%'],
 ['11111111-2222-4333-8444-555555555555','75%'],
 ['22222222-2222-4333-8444-555555555555','50%'],
];
const settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));
settings.mediaLibrary=Object.fromEntries(media.map(([id])=>[id,{id,name:id+'.png',type:'image'}]));
function content(first,last,home){
 return '<div class="ic-landing'+(home?' ic-home-editorial':'')+'">'+media.slice(first,last).map(([id],i)=>'<section class="ic-split"><img class="ic-media'+(id.startsWith('11111111')?' ic-focus-lower':'')+'" src="{{media.'+id+'}}" alt="Synthetisches Testbild"><div><h2>Abschnitt '+i+'</h2><p>Testinhalt.</p></div></section>').join('')+'</div>';
}
Object.assign(settings.content.welcome,{description:content(0,3,true),mobileReadMore:false});
Object.assign(settings.content.settlement,{description:content(3,8,false),mobileReadMore:false});
const fixturePng=fs.readFileSync('_site/apple-touch-icon.png'); // existing square raster fixture, no real customer media
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true});
  try {
   const page=await browser.newPage({viewport:{width:844,height:390},serviceWorkers:'block'});
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.searchParams.get('r')==='media')return r.fulfill({contentType:'image/png',body:fixturePng});
    if(u.pathname.endsWith('/backend-config.json'))return r.fulfill({json:{enabled:true,apiUrl:'https://neustart-immocheck.de/api/index.php'}});
    if(u.hostname!=='localhost'){
     if(u.pathname.startsWith('/api/'))return r.fulfill({json:{settings,revision:1,user:null,csrf:'panorama-test',ok:true,ready:true}});
     return r.abort();
    }
    let file=u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname;file=path.join('_site',file);
    if(!fs.existsSync(file))return r.fulfill({status:404,body:''});
    return r.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});
   });
   for(const [slug,expected,home] of [['',media.slice(0,3),true],['nebenkostenabrechnung/',media.slice(3),false]]){
    await page.goto('http://localhost/'+slug,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady);
    if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Ablehnen',exact:true}).click();
    const images=page.locator('.ic-landing img.ic-media');
    await page.waitForFunction(n=>document.querySelectorAll('.ic-landing img.ic-media').length===n,expected.length);
    assert.deepEqual(await images.evaluateAll(nodes=>nodes.map(el=>el.dataset.nicMediaId)),expected.map(x=>x[0]),'Stable media identity from real content sanitizer');
    // Safari can defer offscreen lazy images even when loading is changed
    // dynamically. Scroll each photograph into view as a visitor would.
    for(let i=0;i<expected.length;i++){
     await images.nth(i).scrollIntoViewIfNeeded();
     await page.waitForFunction(id=>[...document.querySelectorAll('.ic-landing img.ic-media')].some(el=>el.dataset.nicMediaId===id&&el.naturalWidth===180),expected[i][0]);
    }
    for(const [width,height,panorama] of [[667,375,true],[844,390,true],[932,430,true],[390,844,false],[1024,768,false],[1440,900,false]]){
     await page.setViewportSize({width,height});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const measured=await images.evaluateAll(nodes=>nodes.map(e=>{
      const s=getComputedStyle(e),b=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();
      return {id:e.dataset.nicMediaId,ratio:b.width/b.height,width:b.width,parentWidth:p.width,position:s.objectPosition,fit:s.objectFit};
     }));
     for(const [i,m] of measured.entries()){
      assert(m.width>0&&Number.isFinite(m.ratio),'Image has real geometry');
      const ratio=panorama?2.35:home?1:width<761?16/9:4/5;
      assert(Math.abs(m.ratio-ratio)<.035,'Correct aspect ratio: '+JSON.stringify({width,height,m,ratio}));
      if(panorama){
       assert(Math.abs(m.width-m.parentWidth)<=1,'Full available width: '+JSON.stringify(m));
       assert.equal(m.position,'50% '+expected[i][1],'Motif-specific crop');
       assert.equal(m.fit,'cover','No stretching or letterboxing');
      }else assert.equal(m.position,'50% 50%','Existing crop preserved outside mobile panorama');
     }
    }
   }
   console.log(engine.name()+': full-width panorama, per-motif focal points, desktop/tablet/portrait unchanged');
  } finally {await browser.close();}
 }
})().catch(err=>{console.error(err);process.exit(1);});
