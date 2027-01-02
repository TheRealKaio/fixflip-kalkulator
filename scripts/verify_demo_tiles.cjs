'use strict';
// Exercise the actual Demo-/Test-mode menu with the real app and brand styles;
// auth and the private store are isolated, no network or production data.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const authStyles=fs.readFileSync('assets/user-access.js','utf8').match(/const css=element\('style'\);css\.textContent=`([\s\S]*?)`;document\.head\.append\(css\)/)[1];
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><link rel="stylesheet" href="/theme.css"><style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",sans-serif;font-size:16px;--bg:#f5f7fb;--ink:#172033}'+authStyles+'</style><main id="nicContentView"></main><script src="/one-tap-select.js"></script><script src="/app.js"></script></html>';
const out=process.env.IMMO_DEMO_SCREENSHOTS;
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const key='nic-settlement-draft-v1';
async function run(browserType,options){
 const browser=await browserType.launch(options);
 try{
  for(const person of ['admin','guest','user-demo','user-normal']){
   const initialWidth={admin:280,guest:320,'user-demo':390,'user-normal':1440}[person];
   const page=await browser.newPage({viewport:{width:initialWidth,height:initialWidth>700?950:844}});
   const errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(10000);
   await page.route('http://localhost/**',route=>{
    const f=new URL(route.request().url()).pathname;
    if(f==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
    if(f==='/one-tap-select.js')return route.fulfill({contentType:'text/javascript',path:'assets/one-tap-select.js'});
    if(f==='/theme.css')return route.fulfill({contentType:'text/css',path:'assets/immocheck-brand-theme.css'});
    if(f==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
    return route.fulfill({contentType:'text/html',body:html});
   });
   await page.addInitScript(person=>{
    const user=person==='guest'?null:{id:'fixture-'+person,role:person==='admin'?'admin':'user'};
    if(!sessionStorage.getItem('fixture-initialized')){
     if(person==='user-demo')sessionStorage.setItem('nic-settlement-demo-v1:active',user.id);
     sessionStorage.setItem('fixture-initialized','yes');
    }
    const empty={modelVersion:2,contactVersion:1,contacts:{},objects:[],units:[],leases:[],fields:{},rows:[]};
    window.NICAccess={enabled:true,user,init:async()=>true,refresh:async()=>true,login:async(admin,register)=>{window.fixtureRegistration=register===true;},
     privateData:async(ns,value,revision)=>value===undefined?{revision:1,payload:{values:{'nic-settlement-draft-v1':JSON.stringify(empty)}}}:{revision:revision+1,ok:true},
     privateDocuments:async()=>({records:[],keys:[]})};
    window.NICSettings={current:{access:{settlement:{}}}};
   },person);
   await page.goto(url);await page.locator('[data-settlement]').waitFor();
   if(person==='user-normal'){
    assert.equal(await page.locator('.nic-demo-indicator:visible').count(),0,'normal account has no demo indicator');
    await page.close();continue;
   }
   const indicator=page.getByRole('button',{name:'Demo-Modus',exact:true});
   const modal=page.getByRole('dialog',{name:'Demo-Modus',exact:true});
   await indicator.click();await modal.waitFor();
   const tiles=modal.locator('.nic-demo-tile-actions>.nic-demo-tile');
   assert.equal(await tiles.count(),person==='admin'?3:2,person+' action count');
   assert.equal(await modal.getByRole('button',{name:'Demo-Modus beenden'}).count(),person==='guest'?0:1);
   assert.equal(await modal.getByRole('button',{name:'Zum Adminportal'}).count(),person==='admin'?1:0);
   const desc=await modal.locator(':scope > p').first().textContent();
   assert.match(desc,person==='guest'?/nur angesehen/:person==='admin'?/alle Funktionen testen.*nur simuliert/:/freigegebenen Funktionen testen.*nur simuliert/);
   for(const width of [initialWidth,1440,820,844,540,390,360,320,280,390,1440]){
    await page.setViewportSize({width,height:width===844?390:width>700?950:844});
    // Independently verify the browser's breakpoint, the synchronized local
    // dialog class and rendered label mode. Wait for WebKit's layout commit.
    const compactExpected=width<=540&&width>340;
    await page.waitForFunction(({width,compactExpected})=>{
     if(matchMedia('(max-width:540px)').matches!==(width<=540)||
        matchMedia('(max-width:340px)').matches!==(width<=340))return false;
     const actions=document.querySelector('dialog[open] .nic-demo-tile-actions');
     if(!actions||actions.classList.contains('nic-demo-tiles-compact')!==compactExpected||actions.classList.contains('nic-demo-tiles-stack')!==(width<=340))return false;
     const labels=[...actions.querySelectorAll('.nic-demo-tile-compact')];
     return labels.length>0&&labels.every(label=>(getComputedStyle(label).display!=='none')===compactExpected);
    },{width,compactExpected});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const layout=await tiles.evaluateAll(buttons=>buttons.map(b=>{
     const r=b.getBoundingClientRect(),css=getComputedStyle(b),compact=b.querySelector('.nic-demo-tile-compact'),full=b.querySelector('.nic-demo-tile-label');
     const label=getComputedStyle(compact).display!=='none'?compact:full;
     const spans=label===compact?[...label.children]:[label];
     const within=spans.every(span=>{const s=span.getBoundingClientRect();return s.x>=r.x-1&&s.right<=r.right+1&&span.scrollWidth<=span.clientWidth+1;});
     return {left:r.left,top:r.top,right:r.right,width:r.width,height:r.height,bg:css.backgroundColor,color:css.color,border:css.borderColor,compact:label===compact,within,
      icon:b.querySelector('svg').getBoundingClientRect().width,html:b.className};
    }));
    assert(layout.every(b=>b.height>=44&&b.icon>=22&&b.within),person+' '+width+' containment '+JSON.stringify(layout));
    const box=await modal.boundingBox();assert(box.x>=0&&box.x+box.width<=width+1);
    // Finish the entry animation before asserting mobile anchor and viewport containment.
    await modal.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished.catch(()=>{})));});
    const anchored=await modal.boundingBox(),height=width===844?390:width>700?950:844;
    if(width<=700||width===844){assert(Math.abs(anchored.y+anchored.height-height)<2,person+' '+width+' bottom sheet: '+JSON.stringify(anchored));assert(anchored.y>=0);}
    else assert(anchored.y>0&&anchored.y+anchored.height<height,person+' centered desktop modal');
    assert.equal(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,person+' '+width+' no horizontal overflow');
    for(let i=1;i<layout.length;i++){
     if(width>340){assert(Math.abs(layout[i].top-layout[0].top)<1);assert(Math.abs(layout[i].width-layout[0].width)<1);assert(layout[i].left>=layout[i-1].right);}
     else assert(layout[i].top>layout[i-1].top,'narrow stack');
    }
    assert.equal(layout[0].bg,'rgb(255, 255, 255)','outlined restoration');
    assert.equal(layout[1].bg,'rgb(7, 92, 85)','solid green primary');
    if(person==='admin')assert.equal(layout[2].bg,'rgb(237, 240, 239)','neutral admin tile');
    assert(layout.every(b=>b.compact===compactExpected),person+' '+width+' expected label mode '+JSON.stringify(layout));
    if(out&&person==='admin'&&[1440,390,320].includes(width)){fs.mkdirSync(out,{recursive:true});await modal.screenshot({path:path.join(out,'demo-'+width+'-'+browserType.name()+'.png')});}
   }
   await page.setViewportSize({width:390,height:844});
   // Escape and close-X preserve the original indicator and its expanded state.
   await page.keyboard.press('Escape');
   // A closed native dialog becomes invisible before its asynchronous close
   // event runs. Wait for actual DOM removal and the accessibility state.
   await page.locator('dialog.nic-demo-dialog[aria-label="Demo-Modus"]').waitFor({state:'detached'});
   await page.locator('.nic-demo-indicator[aria-expanded="false"]').waitFor();
   assert.equal(await indicator.getAttribute('aria-expanded'),'false');
   await indicator.focus();await indicator.press('Enter');await modal.waitFor();
   const restore=modal.getByRole('button',{name:/Demo-Daten wiederherstellen/});
   await restore.focus();assert.equal(await restore.evaluate(el=>el.matches(':focus-visible')),true,'tile has keyboard focus');await restore.press('Enter');
   const reset=page.getByRole('dialog',{name:'Demo-Daten zurücksetzen?'});
   await reset.waitFor();assert.equal(await reset.locator('.nic-demo-tile-actions').count(),0,'confirmation unchanged');
   await reset.getByRole('button',{name:'Schließen',exact:true}).click();
   await reset.waitFor({state:'detached'});
   if(person==='guest'){
    await indicator.click();await modal.getByRole('button',{name:'Kostenlos registrieren',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.fixtureRegistration),true);
   }else if(person==='user-demo'){
    await indicator.click();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),modal.getByRole('button',{name:'Demo-Modus beenden',exact:true}).click()]);
    await page.locator('[data-settlement]').waitFor();
    assert.equal(await page.evaluate(()=>NICDemo.active),false,'demo exit restores normal account');
   }else{
    const original=await page.evaluate(key=>JSON.parse(NICDemo.store().getItem(key)).objects[0].fields.propertyName,key);
    await page.evaluate(key=>{const store=NICDemo.store(),draft=JSON.parse(store.getItem(key));draft.objects[0].fields.propertyName='Fixture changed';store.setItems({[key]:JSON.stringify(draft)});},key);
    await indicator.click();await modal.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),reset.getByRole('button',{name:'Wiederherstellen',exact:true}).click()]);
    await indicator.waitFor();await page.locator('[data-settlement]').waitFor();
    assert.equal(await page.evaluate(key=>JSON.parse(NICDemo.store().getItem(key)).objects[0].fields.propertyName,key),original,'restore resets demo only');
    await indicator.click();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),modal.getByRole('button',{name:'Demo-Modus beenden',exact:true}).click()]);
    const test=page.getByRole('button',{name:'Test-Modus',exact:true});
    await test.click();
    const testModal=page.getByRole('dialog',{name:'Test-Modus',exact:true});
    assert.equal(await testModal.locator('.nic-demo-tile').count(),2);
    assert.match(await testModal.locator(':scope > p').first().textContent(),/alle Funktionen testen.*nur simuliert/);
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),testModal.getByRole('button',{name:'Demo-Modus aktivieren',exact:true}).click()]);
    await indicator.click();
    await Promise.all([page.waitForURL('http://localhost/#admin'),modal.getByRole('button',{name:'Zum Adminportal',exact:true}).click()]);
   }
   assert.deepEqual(errors,[]);
   console.log(browserType.name(),person,'actual dialog roles, responsive tile geometry and keyboard/actions verified');
   await page.close();
  }
 }finally{await browser.close();}
}
(async()=>{
 if(process.env.IMMO_WEBKIT_ONLY!=='1')await run(chromium,{headless:true,executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']});
 if(process.env.IMMO_WEBKIT==='1'||process.env.IMMO_WEBKIT_ONLY==='1')await run(webkit,{headless:true});
})().catch(error=>{console.error(error);process.exit(1)});
