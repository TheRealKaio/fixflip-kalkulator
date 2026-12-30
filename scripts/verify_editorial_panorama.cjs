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
 return '<div class="ic-landing'+(home?' ic-home-editorial':'')+'">'+media.slice(first,last).map(([id],i)=>'<section class="ic-split'+(!home&&i<3?' ic-panel':'')+(home?' ic-editorial-line':'')+'"><img class="ic-media'+(id.startsWith('11111111')?' ic-focus-lower':'')+'" src="{{media.'+id+'}}" alt="Synthetisches Testbild"><div><h2>Abschnitt '+i+'</h2><p>Testinhalt mit Betriebskostenabrechnung.</p><a class="ic-cta" href="/budget/">Budget berechnen</a></div></section>').join('')+'</div>';
}
Object.assign(settings.content.welcome,{description:content(0,3,true),mobileReadMore:false});
Object.assign(settings.content.settlement,{description:content(3,8,false),mobileReadMore:false});
for(const key of ['why','about','contact','prices','budget','own','rent','flip','finance']){
 Object.assign(settings.content[key],{description:'<p>Eine verständliche Betriebskostenabrechnung mit unterschiedlichen Finanzierungsvarianten.</p>',mobileReadMore:false});
}
Object.assign(settings.content.why,{description:'<div class="ic-landing" lang="de"><section class="ic-panel"><div class="ic-center"><h2>Nur so viel Software, wie du brauchst.</h2><p>Keine Pflicht, ein Abonnement abzuschließen.</p></div><div class="ic-links"><a class="ic-cta" href="/budget/">Immobilienbudget berechnen <span>→</span></a><a class="ic-cta" href="/nebenkostenabrechnung/?modus=upload&amp;bereich=abrechnung">Nebenkostenabrechnung ausprobieren <span>→</span></a></div></section></div>',mobileReadMore:false});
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
    if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Nur technisch erforderliche Cookies',exact:true}).click();
    const images=page.locator('.ic-landing img.ic-media');
    await page.waitForFunction(n=>document.querySelectorAll('.ic-landing img.ic-media').length===n,expected.length);
    assert.deepEqual(await images.evaluateAll(nodes=>nodes.map(el=>el.dataset.nicMediaId)),expected.map(x=>x[0]),'Stable media identity from real content sanitizer');
    // Safari can defer offscreen lazy images even when loading is changed
    // dynamically. Scroll each photograph into view as a visitor would.
    for(let i=0;i<expected.length;i++){
     await images.nth(i).scrollIntoViewIfNeeded();
     await page.waitForFunction(id=>[...document.querySelectorAll('.ic-landing img.ic-media')].some(el=>el.dataset.nicMediaId===id&&el.naturalWidth===180),expected[i][0]);
    }
    for(const [width,height,panorama] of [[667,375,true],[844,390,true],[932,430,true],[320,844,false],[390,844,false],[768,1024,false],[1024,768,false],[1440,900,false]]){
     await page.setViewportSize({width,height});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     const measured=await images.evaluateAll(nodes=>nodes.map(e=>{
      const s=getComputedStyle(e),b=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();
      const panel=e.parentElement,css=getComputedStyle(panel),scale=p.width/panel.offsetWidth,t=panel.querySelector('div').getBoundingClientRect(),a=panel.querySelector('a.ic-cta').getBoundingClientRect(),text=panel.querySelector('p'),ts=getComputedStyle(text);
      return {id:e.dataset.nicMediaId,ratio:b.width/b.height,width:b.width,parentWidth:p.width,position:s.objectPosition,fit:s.objectFit,
       scale,pad:parseFloat(css.paddingLeft),bg:css.backgroundColor,radius:parseFloat(s.borderRadius),panelRadius:parseFloat(css.borderRadius),
       left:b.left-p.left,right:p.right-b.right,top:b.top-p.top,textWidth:t.width,textLeft:t.left-p.left,ctaWidth:a.width,ctaLeft:a.left-p.left,
       hyphens:ts.hyphens,lang:text.closest('[lang]')?.lang};
     }));
     for(const [i,m] of measured.entries()){
      assert(m.width>0&&Number.isFinite(m.ratio),'Image has real geometry');
      const single=panorama||width<=760||(width<=1024&&height>width), panel=home||i<3, ratio=panorama?2.35:single?16/9:panel?1:4/5;
      const close=(a,b)=>Math.abs(a-b)<=1.5;
      assert(Math.abs(m.ratio-ratio)<.035,'Correct aspect ratio: '+JSON.stringify({width,height,m,ratio}));
      assert.equal(m.position,'50% '+expected[i][1],'Motif-specific crop');
      assert.equal(m.fit,'cover','No stretching or letterboxing');
      assert.equal(m.hyphens,'auto','German prose uses automatic hyphenation');assert.equal(m.lang,'de');
      assert(close(m.ctaWidth,m.textWidth)&&close(m.ctaLeft,m.textLeft),'CTA stays flush with copy');
      if(single&&panel){
       assert(m.bg==='rgb(246, 241, 233)'&&m.radius>0&&m.panelRadius>0,'Shared cream panel and rounded photo: '+JSON.stringify(m));
       assert([m.left,m.right,m.top].every(n=>close(n,6*m.scale)),'Exactly six-pixel photo inset: '+JSON.stringify(m));
       assert(close(m.textLeft,m.pad*m.scale)&&close(m.textWidth,m.parentWidth-2*m.pad*m.scale),'Normal text and button padding: '+JSON.stringify(m));
       assert(m.width>m.textWidth,'Photo wider than copy');
      }else if(single){
       assert(close(m.width,m.parentWidth),'Unframed photos still fill the available width: '+JSON.stringify(m));
      }else assert(m.width<m.parentWidth&&close(m.width,m.textWidth),'Desktop preserves two proportional columns');
     }
    }
   }
   await page.goto('http://localhost/warum-immocheck/',{waitUntil:'networkidle'});
   await page.locator('.ic-panel > .ic-links > a.ic-cta').last().waitFor({state:'visible'});
   for(const [width,height] of [[320,844],[390,844],[844,390],[701,1024],[768,1024],[1024,768],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const m=await page.locator('.ic-panel > .ic-links').evaluate(e=>{
     const g=e.getBoundingClientRect(),p=e.previousElementSibling.querySelector('p').getBoundingClientRect(),a=[...e.querySelectorAll('a.ic-cta')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom,href:e.getAttribute('href')};});
     return {w:g.width,left:g.left,right:g.right,scale:g.width/e.offsetWidth,paragraphBottom:p.bottom,a};
    });
    const [a,b]=m.a,stacked=width<=700||(width<=1023&&height<=500&&width>height),close=(x,y)=>Math.abs(x-y)<=1.5;
    assert(a.y-m.paragraphBottom>=16*m.scale-1.5,'Visible spacing after prose '+JSON.stringify(m));
    assert(close(a.w,b.w)&&a.right<=m.right+1&&b.right<=m.right+1,'Equal widths within content area '+JSON.stringify(m));
    if(stacked){assert(close(a.w,m.w)&&close(a.x,b.x)&&close(b.y-a.bottom,12*m.scale),'Full-width mobile stack '+JSON.stringify(m));}
    else {assert(close(a.y,b.y)&&close(a.h,b.h)&&close(b.x-a.right,12*m.scale)&&close(a.w,(m.w-12*m.scale)/2),'Two evenly spaced half-width tablet and desktop buttons '+JSON.stringify(m));}
   }
   await page.setViewportSize({width:390,height:844});
   // Verify the real public entry points, including older unwrapped content
   // and the legal/company view, rather than only testing the landing class.
   const prose='.nic-home-description p,.nic-explanation-card p,.nic-content-card:not(:has([data-settlement])) p,.nic-legal-card p,#companyContent p';
   for(const slug of ['warum-immocheck/','ueber-uns/','kontakt/','preise/','immobilien-abc/','impressum/','unternehmen/','budget/','eigennutzung/','vermietung/','fix-flip/','finanzierungsrechner/']){
    console.log(engine.name()+': checking public prose '+slug);
    // Some legal entry points redirect to the unified view after initial HTML.
    // Wait for that navigation and collect computed styles in one stable context.
    await page.goto('http://localhost/'+slug,{waitUntil:'networkidle'});
    let observed;
    for(let attempt=0;attempt<3;attempt++){
     try{
      await page.waitForLoadState('networkidle');
      const handle=await page.waitForFunction(sel=>{
       if(document.readyState!=='complete'||(!document.documentElement.dataset.nicLayoutReady&&!document.querySelector('#companyContent')))return false;
       const nodes=[...document.querySelectorAll(sel)].filter(e=>e.getBoundingClientRect().width>0&&e.textContent.trim());
       return nodes.length?nodes.map(e=>{const c=getComputedStyle(e);return {lang:e.closest('[lang]')?.lang,hyphens:c.hyphens||c.webkitHyphens,wordBreak:c.wordBreak,wrap:c.overflowWrap}}):false;
      },prose);
      observed=await handle.jsonValue();await handle.dispose();break;
     }catch(error){if(attempt===2||!String(error).includes('Execution context was destroyed'))throw error;}
    }
    assert(observed.length&&observed.every(x=>x.lang==='de'&&x.hyphens==='auto'&&x.wordBreak==='normal'&&x.wrap==='break-word'),'German prose wrapping on '+slug+': '+JSON.stringify(observed.slice(0,4)));
   }
   console.log(engine.name()+': shared landing panels, 6px photo inset, responsive aspect ratios, motif focus, CTA widths and German hyphenation verified');
  } finally {await browser.close();}
 }
})().catch(err=>{console.error(err);process.exit(1);});
