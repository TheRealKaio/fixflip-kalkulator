'use strict';
// Open the real demo workspace, not a stand-in dialog. Only access/network
// transports are isolated; all close buttons and styles are production source.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const authStyles=fs.readFileSync('assets/user-access.js','utf8').match(/const css=element\('style'\);css\.textContent=`([\s\S]*?)`;document\.head\.append\(css\)/)[1];
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><link rel="stylesheet" href="/theme.css"><style>'+authStyles+'</style><main id="nicContentView"></main><script src="/one-tap-select.js"></script><script src="/app.js"></script></html>';
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
async function run(browserType,options){
 const browser=await browserType.launch(options);
 try{
  for(const viewport of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1440,height:950}]){
   const page=await browser.newPage({viewport});
   page.setDefaultTimeout(10000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('http://localhost/**',route=>{
    const f=new URL(route.request().url()).pathname;
    if(f==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
    if(f==='/one-tap-select.js')return route.fulfill({contentType:'text/javascript',path:'assets/one-tap-select.js'});
    if(f==='/theme.css')return route.fulfill({contentType:'text/css',path:'assets/immocheck-brand-theme.css'});
    if(f==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
    return route.fulfill({contentType:'text/html',body:html});
   });
   await page.addInitScript(()=>{
    window.NICAccess={enabled:true,user:null,init:async()=>true,refresh:async()=>true};
    window.NICSettings={current:{access:{settlement:{objectHeating:'all',unitHeating:'all',objectMeters:'all',unitMeters:'all'}}}};
   });
   await page.goto(url);
   await page.locator('#objectOverview').waitFor({state:'attached'});
   await page.getByRole('button',{name:'Demo-Modus',exact:true}).waitFor();
   const active=page.locator('.shell > .page.active');
   const goProperty=async name=>{
    if(!['objekte','einheiten'].includes(await active.getAttribute('id'))){
     const mobileNav=page.locator('.settlement-mobile-nav [data-page="objekte"]:visible');
     const menu=page.locator('.settlement-page-menu');
     if(await mobileNav.count())await mobileNav.click();
     else if(await menu.isVisible()){await menu.locator('summary').click();await menu.locator('[data-section-option="objekte"]').click();}
     else await page.locator('.tabs > [data-page="objekte"]').click();
    }
    if(await active.getAttribute('id')!==name)
     await active.locator('.immobilien-view-switch').getByRole('button',{name:name==='objekte'?'Objekte':'Einheiten',exact:true}).click();
    assert.equal(await active.getAttribute('id'),name);
   };
   const plain=close=>close.evaluate(el=>{
    const button=getComputedStyle(el),icon=getComputedStyle(el.firstElementChild),path=el.querySelector('path');
    return {outline:button.outlineStyle,iconOutline:icon.outlineStyle,border:button.borderTopWidth,background:button.backgroundColor,shadow:button.boxShadow,
     color:icon.color,buttonDecoration:button.textDecorationLine,iconDecoration:icon.textDecorationLine,
     animation:button.animationName,transition:button.transitionDuration,focusVisible:el.matches(':focus-visible'),weight:icon.fontWeight,
     stroke:path?getComputedStyle(path).strokeWidth:null};
   });
   const checkAppearance=async(close,label)=>{
    const state=await plain(close);
    for(const [key,value] of Object.entries({outline:'none',iconOutline:'none',border:'0px',background:'rgba(0, 0, 0, 0)',shadow:'none',color:'rgb(0, 0, 0)',buttonDecoration:'none',iconDecoration:'none',animation:'none',transition:'0s'}))
     assert.equal(state[key],value,label+' '+key+' '+JSON.stringify(state));
    return state;
   };
   const focused=el=>el.evaluate(n=>n.getRootNode().activeElement===n);
   const checkDialog=async(opener,dialog,label,closeName='Schließen')=>{
    // Keyboard activation causes the same real autofocus path as dialog use.
    await opener.focus();await opener.press('Enter');
    await dialog.waitFor({state:'visible'});
    const close=dialog.getByRole('button',{name:closeName,exact:true});
    await checkAppearance(close,label+' autofocus');
    await page.keyboard.press('Tab');await close.focus();
    const style=await checkAppearance(close,label+' keyboard');
    assert.equal(style.focusVisible,true,label+' keyboard focus remains');
    if(style.stroke!==null)assert.equal(style.stroke,'2.5px',label+' SVG focus cue');
    else assert.equal(style.weight,'900',label+' text focus cue');
    await close.press('Enter');await dialog.waitFor({state:'hidden'});
    assert(await focused(opener),label+' focus should return to opening control');
    await opener.click();await dialog.waitFor({state:'visible'});
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
   };
   await goProperty('objekte');
   await page.locator('#objectOverview .record-edit:visible').first().click();
   const heading=page.locator('#objectDetailPanel .editor-preparation-actions');
   await checkDialog(heading.getByRole('button',{name:/Heizen und Warmwasser/}),page.locator('dialog.heating-master'), 'Objekt Heizung');
   await checkDialog(heading.getByRole('button',{name:/Zählerverwaltung/}),page.locator('dialog.meter-editor:not(.heating-master)'), 'Objektzähler');
   await goProperty('einheiten');
   const unitList=page.locator('.unit-building-group .master-list-button:visible');
   if(!(await unitList.count()))await page.locator('.unit-building-group > summary').first().click();
   await unitList.first().click();
   const unit=page.locator('#unitEntryCard .editor-preparation-actions');
   await checkDialog(unit.getByRole('button',{name:/Heizen und Warmwasser/}),page.locator('dialog.heating-master'), 'Einheit Heizung');
   await checkDialog(unit.getByRole('button',{name:/Zählerverwaltung/}),page.locator('dialog.meter-editor:not(.heating-master)'), 'Einheitenzähler');
   const gear=page.locator('.settings-gear:visible');
   await checkDialog(gear,page.locator('.settings-dialog'),'Einstellungen','Einstellungen schließen');
   const demo=page.getByRole('button',{name:'Demo-Modus',exact:true});
   const menu=page.getByRole('dialog',{name:'Demo-Modus',exact:true});
   await checkDialog(demo,menu,'Demo-Menü');
   await demo.click();await menu.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
   const reset=page.getByRole('dialog',{name:'Demo-Daten zurücksetzen?'});
   await reset.waitFor({state:'visible'});
   const resetClose=reset.getByRole('button',{name:'Schließen',exact:true});
   await checkAppearance(resetClose,'Demo Reset autofocus');
   await page.keyboard.press('Tab');await resetClose.focus();
   const style=await checkAppearance(resetClose,'Demo Reset keyboard');assert.equal(style.stroke,'2.5px');
   await resetClose.press('Enter');await reset.waitFor({state:'hidden'});
   await page.locator('.tabs > [data-page="kontakte"]').evaluate(el=>el.click());
   await page.locator('#contactOverview').getByRole('button',{name:/Rika Beispielbach/}).click();
   const related=page.locator('#contactLeasePanel');await related.evaluate(el=>{el.open=true;});
   const editSubtenant=related.getByRole('button',{name:'Untermieter Juri Beispielrain bearbeiten',exact:true});
   await editSubtenant.click();
   const subtenant=page.locator('dialog.subtenant-editor-dialog');await subtenant.waitFor({state:'visible'});
   assert.equal(await subtenant.getByLabel('Kontakt',{exact:true}).isDisabled(),true);
   const subtenantTitle=subtenant.getByRole('heading',{name:'Untermieter bearbeiten',exact:true});
   const checkSubtenantTitle=async()=>{
    assert(await focused(subtenantTitle),'Date picker must not be autofocused on opening');
    assert.deepEqual(await subtenantTitle.evaluate(el=>{const style=getComputedStyle(el);return [style.outlineStyle,style.boxShadow];}),['none','none'],'Static title has no visible focus ring');
   };
   await checkSubtenantTitle();
   const date=subtenant.getByLabel('Einzugsdatum',{exact:true});
   await date.focus();assert(await focused(date),'Date remains keyboard-accessible');
   await subtenant.getByRole('button',{name:'Abbrechen',exact:true}).click();await subtenant.waitFor({state:'detached'});
   await editSubtenant.focus();await editSubtenant.press('Enter');await subtenant.waitFor({state:'visible'});
   await checkSubtenantTitle();
   await page.keyboard.press('Escape');await subtenant.waitFor({state:'detached'});
   assert.deepEqual(errors,[]);
   await page.close();
   console.log('Close focus, actual demo modals and keyboard restoration:',browserType.name(),viewport.width+'×'+viewport.height);
  }
 }finally{await browser.close();}
}
(async()=>{
 if(process.env.IMMO_WEBKIT_ONLY!=='1')await run(chromium,{headless:true,executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']});
 if(process.env.IMMO_WEBKIT==='1'||process.env.IMMO_WEBKIT_ONLY==='1')await run(webkit,{headless:true});
})().catch(error=>{console.error(error);process.exit(1)});
