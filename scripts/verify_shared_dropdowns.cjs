'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium,webkit,devices}=require('playwright');
const source=fs.readFileSync('assets/one-tap-select.js','utf8');
const density=fs.readFileSync('assets/desktop-density.css','utf8');
const fixture=`<!doctype html><html lang="de"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>${density}
body{margin:0;padding:16px;min-height:145vh} .box{transform:translateX(7px);overflow:hidden;width:min(32vw,420px)}
select{width:100%;height:44px;font:18px sans-serif} #gap{height:65vh} dialog{width:min(70vw,440px)} #choice-parent{position:relative}</style>
</head><body><label for="simple">Filter auf der Inhaltsseite</label>
<div class="box"><select id="simple"><option value="first">Aktueller Stand</option>
<option hidden value="hidden">Ausgeblendet</option><optgroup label="Jahre">
<option value="2025">2025: Sehr lange Abrechnung mit vollständigem Status für eine Wohneinheit</option></optgroup>
<optgroup disabled label="Gesperrt"><option>Gesperrtes Jahr</option></optgroup></select></div>
<div id="gap"></div><select id="second" aria-label="Kalkulatorfeld"><option>Euro</option><option>Prozent</option></select>
<dialog><label>Gebäudeart <select id="modal"><option>Wohnung</option><option>Haus</option></select></label></dialog>
<section id="shell"></section><button id="outside">Außerhalb</button><script defer src="/one-tap-select.js"></script></body></html>`;

async function geometry(field,popup){
 await popup.waitFor({state:'visible'});
 const [anchor,menu]=await Promise.all([field.boundingBox(),popup.boundingBox()]);
 assert.ok(Math.abs(anchor.x-menu.x)<=1,`left: ${JSON.stringify({anchor,menu})}`);
 assert.ok(Math.abs(anchor.width-menu.width)<=1,`width: ${JSON.stringify({anchor,menu})}`);
 assert.ok(Math.abs(anchor.y+anchor.height+4-menu.y)<=1,`downward position: ${JSON.stringify({anchor,menu})}`);
 assert.equal(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
}

(async()=>{
 for(const type of process.env.TEST_WEBKIT==='1'?[chromium,webkit]:[chromium]){
  const browser=await type.launch({headless:true,...(type===chromium&&process.env.IMMO_CHROMIUM?{executablePath:process.env.IMMO_CHROMIUM}:{})});
  try{
   for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{...devices['iPhone 13']}:{viewport:{width:1440,height:700}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?
     {contentType:'text/javascript',body:source}:{contentType:'text/html',body:fixture}));
    await page.goto('http://localhost/');
    const activate=el=>mobile?el.tap():el.click();
    const activator=field=>mobile?field.locator('xpath=following-sibling::*[1][@data-nic-dropdown-proxy]'):field;
    assert.equal(await page.evaluate(()=>window.NICOneTapSelect===window.NICDropdowns),true);
    await page.evaluate(()=>{
     window.events=[];
     const control=document.querySelector('#simple');
     for(const name of ['input','change'])control.addEventListener(name,()=>window.events.push(name));
     const root=document.querySelector('#shell').attachShadow({mode:'open'});
     root.innerHTML='<div style="transform:translateX(13px);width:80%;overflow:hidden"><label>Statistik<select id="shadow" style="width:100%;height:44px"><option>A</option><option>B</option></select></label></div>';
     window.NICDropdowns.bind(root);
    });
    assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).zoom),mobile?'1':'0.75');
    const main=page.locator('#simple'),host=page.locator('nic-one-tap-options'),popup=host.getByRole('listbox');
    const mainTrigger=activator(main);
    if(mobile){
     await mainTrigger.waitFor();
     assert.equal(await main.getAttribute('aria-hidden'),'true');
     assert.equal(await main.evaluate(el=>getComputedStyle(el).pointerEvents),'none');
     const [a,b]=await Promise.all([main.boundingBox(),mainTrigger.boundingBox()]);
     assert.ok(Math.abs(a.x-b.x)<=1&&Math.abs(a.y-b.y)<=1&&Math.abs(a.width-b.width)<=1);
    }
    await activate(mainTrigger);
    await geometry(mainTrigger,popup);
    assert.equal(await popup.getByRole('option',{name:'Ausgeblendet'}).count(),0);
    assert.equal(await popup.getByRole('option',{name:'Gesperrtes Jahr'}).isDisabled(),true);
    const longChoice=popup.getByRole('option',{name:/2025:/});
    const layout=await longChoice.evaluate(el=>({whiteSpace:getComputedStyle(el).whiteSpace,overflow:getComputedStyle(el).textOverflow,title:el.title,label:el.textContent,height:el.offsetHeight,clipped:el.scrollWidth>el.clientWidth}));
    assert.equal(layout.whiteSpace,'nowrap');
    assert.equal(layout.overflow,'ellipsis');
    assert.equal(layout.title,layout.label);
    assert.equal(layout.clipped,true);
    assert.equal(layout.height,await popup.getByRole('option',{name:'Aktueller Stand'}).evaluate(el=>el.offsetHeight));
    await activate(longChoice);
    assert.equal(await main.inputValue(),'2025');
    assert.equal(await main.evaluate(el=>getComputedStyle(el).textOverflow),'ellipsis');
    assert.equal(await main.getAttribute('title'),layout.label);
    assert.deepEqual(await page.evaluate(()=>window.events),['input','change']);
    assert.equal(await host.count(),0);
    const second=page.locator('#second');
    await second.evaluate(el=>el.scrollIntoView({block:'end'}));
    await activator(second).press('ArrowDown');
    await geometry(activator(second),popup);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await second.inputValue(),'Prozent');
    const shadow=page.locator('#shadow');
    await activate(activator(shadow));
    await geometry(activator(shadow),popup);
    await page.keyboard.press('Escape');
    assert.equal(await host.count(),0);
    await page.locator('dialog').evaluate(el=>el.showModal());
    const modal=page.locator('#modal');
    await activate(activator(modal));
    await geometry(activator(modal),popup);
    await activate(popup.getByRole('option',{name:'Haus'}));
    assert.equal(await modal.inputValue(),'Haus');
    assert.equal(await host.count(),0);
    assert.deepEqual(errors,[]);
    await page.close();
   }
   console.log(type.name()+': dropdown geometry, mouse/touch, keyboard, shadow and modal passed');
  }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
