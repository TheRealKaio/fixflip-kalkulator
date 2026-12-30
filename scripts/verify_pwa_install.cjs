const {chromium,webkit,devices}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');

async function verifyBoxWidth(box,content,engine){
  const outer=await box.boundingBox(), reference=await content.boundingBox();
  assert(outer&&reference&&Math.abs(outer.x-reference.x)<=1&&Math.abs(outer.width-reference.width)<=1,engine+': install box must match content-card width '+JSON.stringify({outer,reference}));
  const dimensions=await box.evaluate(el=>{
    const rect=el.getBoundingClientRect(),actions=el.querySelector('.nic-pwa-install-actions').getBoundingClientRect();
    const [a,b]=el.querySelectorAll('button'),x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
    return {box:rect.width,actions:actions.width,buttons:x.width+y.width+(y.left-x.right),height:a.offsetHeight,radius:getComputedStyle(el).borderRadius,cardRadius:getComputedStyle(document.querySelector('#nicContentView:not([hidden])')||document.querySelector('#nic-home-intro .nic-home-copy')).borderRadius};
  });
  assert(Math.abs(dimensions.actions-dimensions.buttons)<=1&&dimensions.actions>dimensions.box*.7&&dimensions.radius===dimensions.cardRadius,engine+': full-width shared-style button grid '+JSON.stringify(dimensions));
  assert(dimensions.height>=48,engine+': button tap size');
}
async function open(browser,device,route='/'){
  const context=await browser.newContext({...device,serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>{
    // Test the application's handling of the install event independently of
    // OS installation state/eligibility; keep genuine prompts out of this test.
    window.addEventListener('beforeinstallprompt',event=>{
      if(event.isTrusted){event.preventDefault();event.stopImmediatePropagation();}
    },true);
    window.testInstallCalls=0;
    window.testOfferInstall=(outcome='dismissed')=>{
      const event=new Event('beforeinstallprompt',{cancelable:true});
      event.prompt=()=>{
        window.testInstallCalls++;
        window.testInstallActivation=navigator.userActivation?.isActive;
        if(outcome==='error')return Promise.reject(new Error('Prompt unavailable'));
        return Promise.resolve({outcome});
      };
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
  });
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.hostname!=='localhost')return r.abort();
    if(url.pathname.startsWith('/api/'))return r.fulfill({json:{user:null,settings:require('../assets/site-settings.json'),csrf:'test',authControlsVersion:1}});
    const file=path.join('_site',url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname);
    if(!fs.existsSync(file)||fs.statSync(file).isDirectory())return r.fulfill({status:404,body:''});
    await r.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});
  });
  await page.goto('http://localhost'+route,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.documentElement.dataset.nicLayoutReady&&document.querySelector('footer,.footer,.app > .footer-note'),null,{timeout:10000}).catch(async error=>{throw new Error(JSON.stringify({errors,url:page.url(),state:await page.evaluate(()=>({layout:document.documentElement.dataset.nicLayoutReady,ready:document.readyState,footer:!!document.querySelector('footer,.footer,.app > .footer-note'),settings:!!window.NICSettings}))})+' '+error.message);});
  const consent=page.getByRole('button',{name:'Ablehnen',exact:true});
  if(await consent.isVisible())await consent.click();
  return {context,page};
}

(async()=>{
  for(const [engine,browserType,device] of [
    ['Chromium phone',chromium,devices['Pixel 7']],
    ['Chromium desktop',chromium,{viewport:{width:1440,height:900}}],
    ['WebKit iPhone',webkit,devices['iPhone 13']],
    ['WebKit iPad',webkit,devices['iPad Mini']],
  ]){
    const browser=await browserType.launch({headless:true});
    try{
      const {context,page}=await open(browser,device);
      const box=page.locator('.nic-pwa-install');
      assert.equal(await box.count(),0,engine+': no install event means no instruction box');
      if(engine.startsWith('WebKit')){
        assert.equal(await page.getByText('ImmoCheck als App nutzen',{exact:true}).count(),0);
        console.log('PASS',engine,'no direct-install prompt / no box');
      }else{
        assert(await page.evaluate(()=>window.testOfferInstall()),'native event is retained');
        await box.waitFor({state:'visible'});
        assert.equal(await box.locator('strong').textContent(),'App speichern');
        assert.deepEqual(await box.locator('button').allTextContents(),['Schließen','Speichern']);
        await verifyBoxWidth(box,page.locator('#nic-home-intro .nic-home-copy').first(),engine);

        const geometry=await box.evaluate(el=>{
          const [a,b]=el.querySelectorAll('button'),r=x=>x.getBoundingClientRect();
          return {equalWidth:Math.abs(r(a).width-r(b).width),equalHeight:Math.abs(r(a).height-r(b).height),gap:r(b).left-r(a).right,top:Math.abs(r(a).top-r(b).top),close:getComputedStyle(a).color,save:getComputedStyle(b).backgroundColor,opacity:getComputedStyle(b).opacity,saveText:getComputedStyle(b).color,height:b.offsetHeight};
        });
        assert(geometry.equalWidth<=1&&geometry.equalHeight<=1&&geometry.gap>5&&geometry.top<=1,JSON.stringify(geometry));
        assert.equal(geometry.opacity,'1');assert(geometry.height>=44);
        assert.equal(geometry.close,geometry.save);
        assert.notEqual(geometry.save,geometry.saveText);
        // A route change away and back keeps a usable event but no stale box.
        await page.evaluate(()=>{history.pushState({},'','/budget/');window.dispatchEvent(new Event('nic-route-changed'));});
        assert.equal(await box.count(),0);
        await page.evaluate(()=>{history.pushState({},'','/');window.dispatchEvent(new Event('nic-route-changed'));});
        await box.waitFor({state:'visible'});
        await box.getByRole('button',{name:'Speichern',exact:true}).click();
        assert.equal(await box.count(),0);
        assert.equal(await page.evaluate(()=>window.testInstallCalls),1);
        assert.equal(await page.evaluate(()=>window.testInstallActivation),true);
        assert(await page.evaluate(()=>window.testOfferInstall('error')));
        await box.waitFor({state:'visible'});
        await box.getByRole('button',{name:'Speichern',exact:true}).click();
        assert.equal(await box.count(),0);
        assert.equal(await page.evaluate(()=>window.testInstallCalls),2);
        await page.evaluate(()=>window.testOfferInstall('accepted'));
        await box.waitFor({state:'visible'});
        await box.getByRole('button',{name:'Schließen',exact:true}).click();
        assert.equal(await box.count(),0);
        assert.equal(await page.evaluate(()=>window.testInstallCalls),2);
        await page.evaluate(()=>window.testOfferInstall());
        assert.equal(await box.count(),0,'dismissed stays hidden on this page');
        console.log('PASS',engine,'equal-size controls, real click calls browser prompt once, route and dismissal handling',geometry);
      }
      await context.close();
      const direct=await open(browser,device,'/nebenkostenabrechnung/');
      assert.equal(await direct.page.locator('.nic-pwa-install').count(),0);
      if(engine.startsWith('Chromium')){
        await direct.page.evaluate(()=>window.testOfferInstall('accepted'));
        await direct.page.locator('.nic-pwa-install').waitFor({state:'visible'});
        await verifyBoxWidth(direct.page.locator('.nic-pwa-install'),direct.page.locator('#nicContentView'),engine);

        await direct.page.locator('.nic-pwa-install').getByRole('button',{name:'Speichern',exact:true}).click();
        assert.equal(await direct.page.locator('.nic-pwa-install').count(),0);
        await direct.page.evaluate(()=>window.testOfferInstall());
        assert.equal(await direct.page.locator('.nic-pwa-install').count(),0,'accepted remains hidden');
      }
      await direct.context.close();
    }finally{await browser.close();}
  }
})().catch(error=>{console.error(error);process.exit(1);});
