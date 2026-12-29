'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const source=fs.readFileSync('assets/user-access.js','utf8');
const names=fs.readFileSync('assets/export-filenames.js','utf8');
const density=fs.readFileSync('assets/desktop-density.css','utf8');
const backup={format:'nic-personal-backup-v1',encrypted:{fixture:true}};
const password='synthetic backup password';
(async()=>{
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch({headless:true,args:engine===chromium?['--no-sandbox']:[]});
  try{
   for(const role of ['user','admin'])for(const active of [false,true])for(const viewport of [{width:390,height:844},{width:667,height:375},{width:820,height:1180},{width:1280,height:720},{width:1440,height:768},{width:1440,height:950}]){
    const page=await browser.newPage({viewport,acceptDownloads:true});
    const requests=[];let restored=false;
    page.on('dialog',dialog=>dialog.accept());
    await page.route('https://backup.test/**',async route=>{
     const url=new URL(route.request().url()),json=data=>route.fulfill({json:data});
     if(url.pathname==='/backend-config.json')return json({enabled:true,apiUrl:'https://backup.test/api'});
     if(url.pathname==='/user-access.js')return route.fulfill({body:source,contentType:'application/javascript; charset=utf-8'});
     if(url.pathname==='/export-filenames.js')return route.fulfill({body:names,contentType:'application/javascript; charset=utf-8'});
     if(url.pathname==='/api'){
      const name=url.searchParams.get('r');
      if(name==='me')return json({user:{id:'fixture-account',role,first_name:'Test',last_name:role==='admin'?'Admin':'Kunde'},csrf:'fixture'});
      if(name==='user-data')return json({payload:{confirmDownloads:false,showFullName:true},revision:1});
      if(name==='totp-status')return json({enabled:false});
      if(name==='maintenance-status')return json({maintenance:false});
      if(name==='account-backup'){
       const body=route.request().postDataJSON();requests.push(body);
       assert.equal(body.owner,'fixture-account');assert.equal(body.passphrase,password);
       if(body.action==='export')return json({backup});
       if(body.action==='validate'){assert.deepEqual(body.backup,backup);return json({ok:true,createdAt:'2026-12-27T12:00:00Z',documentCount:2,dataCount:1,proof:'checked',expires:123,recovery:backup});}
       assert.equal(body.action,'restore');assert.equal(body.confirm,'RESTORE OWN DATA');assert.equal(body.proof,'checked');restored=true;return json({ok:true});
      }
      throw Error('Unexpected API route '+name);
     }
     return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>:root{--nic-button-bg:#075c55;--nic-button-text:#fff;--bg:#f4f0e9}body{font-family:Arial,sans-serif}'+density+'</style><script>window.demoChanges=[];window.demoResets=0;window.NICDemo={active:'+JSON.stringify(active)+',async change(value){window.demoChanges.push(value)},confirmReset(){window.demoResets++}}</script><button id="nicAccountLink" data-nic-account-menu>Mein Kundenkonto</button><script src="/export-filenames.js"></script><script src="/user-access.js"></script></html>'});
    });
    await page.goto('https://backup.test/');
    await page.waitForFunction(()=>window.NICAccess?.user?.id==='fixture-account'&&typeof window.NICExportNames?.name==='function');
    await page.locator('#nicAccountLink').click();
    const account=page.getByRole('dialog',{name:'Mein Kundenkonto',exact:true});
    const icon=account.locator('.nic-account-menu-close-icon'),textClose=account.locator('.nic-account-menu-close-text');
    const portrait=viewport.width<=700&&viewport.height>viewport.width;
    assert.equal(await icon.isVisible(),portrait);assert.equal(await textClose.isVisible(),!portrait);
    const layout=await account.evaluate(el=>{
     const hint=el.querySelector('.nic-account-demo-hint'),button=hint?.previousElementSibling,bounds=el.getBoundingClientRect(),hr=hint?.getBoundingClientRect(),br=button?.getBoundingClientRect();
     const buttons=[...el.querySelectorAll('.nic-account-menu-actions>button')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
     const last=buttons.at(-1),lastRect=last.getBoundingClientRect(),style=getComputedStyle(el),scale=bounds.width/el.offsetWidth;
     return {scroll:el.scrollHeight-el.clientHeight,top:bounds.top,bottom:bounds.bottom,view:window.visualViewport?.height??window.innerHeight,align:hint?getComputedStyle(hint).textAlign:null,center:hr&&br?Math.abs(hr.x+hr.width/2-br.x-br.width/2):null,gap:hr&&br?hr.y-br.bottom:null,last:last.textContent,bottomGap:bounds.bottom-lastRect.bottom,expectedPadding:(parseFloat(style.paddingBottom)+parseFloat(style.borderBottomWidth))*scale};
    });
    const toggle=account.getByRole('button',{name:active?'Demo-Modus beenden':'Demo-Modus aktivieren',exact:true});
    const resetDemo=account.getByRole('button',{name:'Demo-Daten wiederherstellen',exact:true});
    const hint=account.locator('.nic-account-demo-hint');
    assert.equal(await toggle.count(),1);
    assert.equal(await resetDemo.count(),Number(role==='admin'&&active));
    assert.equal(await account.getByRole('button',{name:'Nebenkostenabrechnung testen',exact:true}).count(),Number(role==='admin'));
    assert.equal(await account.getByRole('button',{name:'Zum Adminportal',exact:true}).count(),Number(role==='admin'));
    assert.equal(await account.getByRole('button',{name:'Datensicherung',exact:true}).count(),Number(role==='user'));
    assert.equal(await account.getByRole('button',{name:'Kundenkonto löschen',exact:true}).count(),Number(role==='user'));
    if(!active){
     assert.equal(await hint.textContent(),role==='admin'?'Eigene Testdaten bleiben lokal und getrennt von Demodaten.':'Testen, ohne eigene Daten zu verändern.');
     assert.equal(layout.align,'center');assert(layout.center<1&&layout.gap>=0&&layout.gap<8,JSON.stringify(layout));
     assert.equal(await hint.evaluate(el=>el.previousElementSibling.textContent),'Demo-Modus aktivieren');
    }else{
     assert.equal(await hint.count(),0);assert.equal(layout.align,null);
    }
    const actionGeometry=await account.evaluate(el=>{
     const root=el.querySelector('.nic-account-menu-actions'),outer=root.getBoundingClientRect();
     const children=[...root.children].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden');
     return children.map((item,i)=>{const r=item.getBoundingClientRect(),prev=children[i-1]?.getBoundingClientRect();return {text:item.textContent,contained:r.left>=outer.left-1&&r.right<=outer.right+1,notOverlapped:!prev||r.top>=prev.bottom-1,height:r.height,layoutHeight:item.offsetHeight,button:item.tagName==='BUTTON'};});
    });
    assert(actionGeometry.every(r=>r.contained&&r.notOverlapped&&(!r.button||r.layoutHeight>=44)),JSON.stringify({engine:engine.name(),role,active,viewport,actionGeometry}));
    assert(layout.top>=-1&&layout.bottom<=layout.view+1,JSON.stringify({engine:engine.name(),role,active,viewport,layout}));
    if(viewport.height>=720){
     assert(layout.scroll<=1,'Account menu must fit without scrollbar: '+JSON.stringify({engine:engine.name(),role,active,viewport,layout}));
     assert(Math.abs(layout.bottomGap-layout.expectedPadding)<=3,'Account menu must end just after its last visible button: '+JSON.stringify({engine:engine.name(),role,active,viewport,layout}));
    }
    console.log('Account menu layout:',engine.name(),role,active?'Demo':'Eigene Daten',viewport.width+'×'+viewport.height,JSON.stringify(layout));

    if(portrait){const [x,h,b]=await Promise.all([icon.boundingBox(),account.getByRole('heading',{name:'Mein Kundenkonto'}).boundingBox(),account.boundingBox()]);assert(x&&h&&b&&x.width>=44&&x.height>=44&&x.x>=h.x+h.width-1&&x.x+x.width<=b.x+b.width&&Math.abs((h.y+h.height/2)-(x.y+x.height/2))<2);}
    await (portrait?icon:textClose).click();await account.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.querySelector('#nicAccountLink')===document.activeElement);
    // Real menu actions call the shared demo API. The actual workspace and
    // mode switching/reset are exercised in verify_admin_test_workspace.cjs.
    await page.locator('#nicAccountLink').click();await toggle.click();
    assert.deepEqual(await page.evaluate(()=>window.demoChanges),[!active]);
    await (portrait?icon:textClose).click();await account.waitFor({state:'hidden'});
    if(role==='admin'&&active){
     await page.locator('#nicAccountLink').click();await resetDemo.click();await account.waitFor({state:'hidden'});
     assert.equal(await page.evaluate(()=>window.demoResets),1);
    }
    assert.deepEqual(requests,[],'No account backup API call from demo mode controls');
    if(role==='admin'||active||viewport.width===667||viewport.height===720||viewport.height===768){await page.close();continue;}
    await page.locator('#nicAccountLink').click();
    await page.getByRole('button',{name:'Datensicherung',exact:true}).click();
    const modal=page.getByRole('dialog',{name:'Datensicherung',exact:true});
    await modal.waitFor();
    const save=modal.getByRole('button',{name:'Meine Daten sichern',exact:true});
    const restore=modal.getByRole('button',{name:'Daten wiederherstellen',exact:true});
    const a=await save.boundingBox(),b=await restore.boundingBox(),bounds=await modal.boundingBox();
    assert(a&&b&&bounds&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1);
    assert(b.y>a.y&&bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1);
    await save.click();
    await modal.getByLabel('Sicherungspasswort',{exact:true}).fill(password);
    await modal.getByLabel('Passwort wiederholen',{exact:true}).fill(password);
    await modal.getByRole('button',{name:'Sicherung erstellen'}).click();
    const downloadLink=modal.getByRole('link',{name:'Sicherung herunterladen',exact:true});
    await downloadLink.waitFor({timeout:15000}).catch(async error=>{throw Error('Export phase: '+await modal.innerText()+'; requests='+requests.map(r=>r.action).join(',')+'; '+error.message);});
    const [download]=await Promise.all([page.waitForEvent('download'),downloadLink.click()]);
    assert(download.suggestedFilename().includes('Datensicherung'));
    assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(),'utf8')),backup);
    await modal.getByRole('button',{name:'Zurück',exact:true}).click();
    await restore.click();
    await modal.locator('input[type=file]').setInputFiles({name:'Backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await modal.getByLabel('Sicherungspasswort',{exact:true}).fill(password);
    await modal.getByRole('button',{name:'Sicherung prüfen'}).click();
    await modal.getByRole('heading',{name:'Sicherung geprüft'}).waitFor();
    assert.equal(await modal.getByRole('button',{name:'Daten wiederherstellen',exact:true}).isEnabled(),false);
    assert.deepEqual(requests.map(r=>r.action),['export','validate']);
    const [recovery]=await Promise.all([page.waitForEvent('download'),modal.getByRole('link',{name:'Aktuellen Datenstand sichern'}).click()]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await recovery.path(),'utf8')),backup);
    assert.equal(await modal.getByRole('button',{name:'Daten wiederherstellen',exact:true}).isEnabled(),true);
    await modal.getByRole('button',{name:'Daten wiederherstellen',exact:true}).click();
    await page.waitForURL('https://backup.test/');
    for(let i=0;i<30&&!restored;i++)await new Promise(r=>setTimeout(r,50));
    assert(restored);assert.deepEqual(requests.map(r=>r.action),['export','validate','restore']);
    await page.close();
   }
   console.log('PASS: personal backup menu, responsive equal buttons, download, preview, recovery and explicit restore; '+engine.name());
  }finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
