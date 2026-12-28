'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
async function verifyNoticeLayout(browser){
 const page=await browser.newPage();
 try{
  await page.route('https://notice.test/**',route=>{
   const pathname=new URL(route.request().url()).pathname;
   if(pathname==='/user-access.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+fs.readFileSync('assets/user-access.js','utf8')});
   if(pathname==='/backend-config.json')return route.fulfill({json:{enabled:false}});
   return route.fulfill({contentType:'text/html; charset=utf-8',body:`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{margin:0}header{width:calc(100% - 34px);max-width:530px;height:60px;margin:auto}@media(min-width:1200px){body{zoom:.75}}</style>
    <header id="nicBrandBar">Neustart ImmoCheck</header><button style="position:fixed;bottom:0" onclick="this.textContent='Erfasst'">Eingabe übernehmen</button>
    <section data-settlement></section><script src="/user-access.js"></script>`});
  });
  for(const viewport of [{width:390,height:844},{width:1024,height:600},{width:1440,height:900}]){
   await page.setViewportSize(viewport);
   await page.goto('https://notice.test/');
   await page.evaluate(()=>window.NICNotice('Anlage gespeichert.'));
   const notice=page.locator('.nic-global-notice');
   const short=await notice.boundingBox();
   const header=await page.locator('#nicBrandBar').boundingBox();
   assert(short.x>=header.x-1&&short.x+short.width<=header.x+header.width+1,JSON.stringify({viewport,header,short}));
   await page.evaluate(()=>window.NICNotice('Die Anlage wurde nicht gespeichert. Bitte prüfe die Dateigröße. '.repeat(24),{details:'Anlage_2025_'+ 'lang'.repeat(48)+'.pdf'}));
   const long=await notice.boundingBox();
   assert.equal(long.width,short.width);
   assert(long.y+long.height<=viewport.height);
   const more=notice.getByRole('button',{name:'Weiter',exact:true});
   const index=await notice.locator('[aria-live="polite"]').textContent();
   await more.click();
   assert.notEqual(await notice.locator('[aria-live="polite"]').textContent(),index);
   await page.getByRole('button',{name:'Eingabe übernehmen'}).click();
   await page.getByRole('button',{name:'Erfasst',exact:true}).waitFor();
   await page.keyboard.press('Escape');
   assert.equal(await notice.count(),0);
   await page.evaluate(()=>{
    const root=document.querySelector('[data-settlement]').attachShadow({mode:'open'});
    const dialog=document.createElement('dialog');
    dialog.textContent='PDF-Upload';root.append(dialog);dialog.showModal();
    window.NICNotice('Bitte wähle ein gültiges PDF.',{title:'Datei kann nicht gelesen werden',details:'Heizkostenabrechnung_2025.pdf'});
   });
   // A notice title is now part of the continuous message, which can span
   // multiple two-line pages before the dedicated file details page.
   const messageText=notice.locator('[role="alert"] > div');
   const verifyTwoLines=async()=>assert.ok(await messageText.evaluate(el=>el.offsetHeight<=2*parseFloat(getComputedStyle(el).lineHeight)+1),'Notice message must fit within two lines');
   const detailsButton=notice.getByRole('button',{name:'Dateidetails',exact:true});
   const forward=notice.getByRole('button',{name:'Weiter',exact:true});
   const messagePages=[];
   for(let i=0;i<20;i++){
    await verifyTwoLines();
    messagePages.push(await messageText.textContent());
    if(await detailsButton.count())break;
    assert.equal(await forward.isEnabled(),true,'File details must remain reachable');
    await forward.click();
   }
   assert.match(messagePages.join(' '),/Datei kann nicht gelesen werden\. Bitte wähle ein gültiges PDF\./);
   assert.equal(await detailsButton.isEnabled(),true);
   await detailsButton.click();
   const detailPages=[];
   for(let i=0;i<20;i++){
    await verifyTwoLines();
    detailPages.push(await messageText.textContent());
    if(await forward.isDisabled())break;
    await forward.click();
   }
   assert.match(detailPages.join('').replace(/\s+/g,''),/Heizkostenabrechnung_2025\.pdf/);
   assert.equal(await forward.isDisabled(),true);
   await notice.getByRole('button',{name:'Hinweis schließen'}).click();
   assert.equal(await notice.count(),0);
   assert.equal(await page.locator('dialog[open]').count(),1);
  }
 }finally{await page.close();}
}
async function verifyBackupFileFlow(browser){
 const page=await browser.newPage({acceptDownloads:true});
 const calls=[],dialogs=[];
 const backup={format:'nic-system-backup-v2',salt:'synthetic-salt',partsCount:1,plainBytes:123,plainHash:'synthetic-hash',parts:[]};
 try{
  await page.route('https://backup.test/**',async route=>{
   const url=new URL(route.request().url()),r=url.searchParams.get('r');
   if(url.pathname==='/user-access.js')return route.fulfill({contentType:'application/javascript',body:fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+fs.readFileSync('assets/user-access.js','utf8')});
   if(url.pathname==='/backend-config.json')return route.fulfill({json:{enabled:true,apiUrl:'https://backup.test/api'}});
   if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body class="nic-admin"><section id="panel-users"><div class="configuration-tools"></div></section><script src="/user-access.js"></script></body>'});
   if(r==='me')return route.fulfill({json:{user:{role:'admin',id:'a',first_name:'Test',last_name:'Admin',email:'admin@example.test'},csrf:'fixture',maintenance:false}});
   if(r==='users')return route.fulfill({json:{users:[],more:false}});
   if(r==='maintenance-status')return route.fulfill({json:{maintenance:false}});
   if(r==='totp-status'){calls.push({r});return route.fulfill({json:{enabled:true,remaining:10}});}
   if(r==='system-backup'){
    const body=route.request().postDataJSON();calls.push({r,body});assert.equal(body.passphrase,'synthetic long passphrase');assert.equal(body.secondFactor,'123456');
    if(body.action==='export')return route.fulfill({json:{backup,scope:body.scope}});
    assert.deepEqual(body.backup,backup);
    if(body.action==='check'){
     assert.equal(body.confirm,undefined,'Verify-only must never authorize restore');
     return route.fulfill({json:{ok:true,scope:body.scope,counts:{nic_users:1}}});
    }
    assert.equal(body.action,'restore-confirmed');assert.equal(body.confirm,'RESTORE CURRENT DATABASE');
    assert.equal(body.proof,undefined);assert.equal(body.expires,undefined);
    return route.fulfill({json:{ok:true,scope:body.scope,counts:{nic_users:1},restoredCurrent:true,recovery:'fixture-recovery.json'}});
   }
   return route.fulfill({status:404,json:{error:'Test route not implemented'}});
  });
  page.on('dialog',async dialog=>{dialogs.push(dialog.type());if(dialog.type()==='prompt')await dialog.accept('123456');else await dialog.dismiss();});
  await page.goto('https://backup.test/');
  await page.evaluate(async()=>{await window.NICAccess.init();window.NICAccess.mountUsers();});
  async function submitPassphrase(action){
   const modal=page.getByRole('dialog',{name:'Sicherungspassphrase'});
   await modal.locator('input[name=pass]').fill('synthetic long passphrase');
   if(action==='export')await modal.locator('input[name=repeat]').fill('synthetic long passphrase');
   if(action==='restore')assert.match(await modal.innerText(),/wird ersetzt/);
   await modal.getByRole('button',{name:action==='restore'?'Wiederherstellen':'Fortfahren',exact:true}).click();
  }
  const sample={name:'sicherung.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))};
  for(const [label,scope] of [['Nutzerdaten','users'],['Website-Daten','website'],['Datenbank','full']]){
   const exportButton=page.getByRole('button',{name:label+' herunterladen',exact:true});
   const verifyButton=page.getByRole('button',{name:label+' prüfen',exact:true});
   const restoreButton=page.getByRole('button',{name:label+' wiederherstellen',exact:true});
   for(const button of [exportButton,verifyButton,restoreButton])assert.equal(await button.count(),1);
   const before=calls.length,prompts=dialogs.length;
   await exportButton.click();const downloaded=page.waitForEvent('download');await submitPassphrase('export');const download=await downloaded;
   assert.match(download.suggestedFilename(),/^Neustart-ImmoCheck_.*_\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/);
   if(scope==='full')assert.match(download.suggestedFilename(),/^Neustart-ImmoCheck_Systemsicherung_/);
   assert.deepEqual(JSON.parse(fs.readFileSync(await download.path(),'utf8')),backup);
   await page.getByText('Verschlüsselte '+label+'-Sicherung zum Download bereitgestellt.',{exact:true}).waitFor();
   const afterExport=calls.length;
   const wrongChooser=page.waitForEvent('filechooser');await verifyButton.click();await (await wrongChooser).setFiles({name:'einstellungen.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1}))});
   await page.getByText(/Keine ImmoCheck-Systemsicherung/).waitFor();assert.equal(calls.length,afterExport,'Wrong file must not request 2FA or validation');
   assert.equal(await page.getByRole('dialog',{name:'Sicherungspassphrase'}).count(),0);
   const chooser=page.waitForEvent('filechooser');await verifyButton.click();await (await chooser).setFiles(await download.path());
   await submitPassphrase('check');
   await page.getByText(/Sicherung geprüft:.*Keine Daten wiederhergestellt/).waitFor();
   const afterCheck=calls.length;
   const cancelChooser=page.waitForEvent('filechooser');await restoreButton.click();await (await cancelChooser).setFiles(sample);
   const modal=page.getByRole('dialog',{name:'Sicherungspassphrase'});
   await modal.getByRole('button',{name:'Abbrechen',exact:true}).click();await modal.waitFor({state:'hidden'});
   assert.equal(calls.length,afterCheck,'No confirmation or factor after cancel');
   const restoreChooser=page.waitForEvent('filechooser');await restoreButton.click();await (await restoreChooser).setFiles(await download.path());await submitPassphrase('restore');
   await page.getByText(new RegExp(label+' erfolgreich wiederhergestellt')).waitFor();
   assert.deepEqual(calls.slice(before).filter(x=>x.r==='system-backup').map(x=>[x.body.action,x.body.scope]),[['export',scope],['check',scope],['restore-confirmed',scope]]);
   assert.equal(calls.slice(before).filter(x=>x.r==='totp-status').length,3);
   assert.deepEqual(dialogs.slice(prompts),['prompt','prompt','prompt'],'One authenticator prompt per action; no intermediate questions');
   await download.delete();
  }
  console.log('Backup browser passed: three scopes, direct download, read-only check, confirmed direct restore, exactly one factor per operation, cancel and invalid file before factor.');
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']});
 try {
 await verifyBackupFileFlow(browser);
 if(process.argv.includes('--backup-only'))return;
 await verifyNoticeLayout(browser);
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport});
  let signed=false,active=true;const calls=[];
  let respondToChange,usersBusy=false;
  let releaseChange;
  const delayedChange=new Promise(resolve=>{releaseChange=resolve;});
  await page.route('https://maintenance.test/**',async route=>{
   const url=new URL(route.request().url()),r=url.searchParams.get('r');
   const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
   if(url.pathname==='/controls')return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body class="nic-admin"><section id="panel-users"><div class="configuration-tools"></div></section><script src="/user-access.js"></script></body>'});
   if(url.pathname==='/admin/')return route.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('assets/admin-entry.html','utf8')});
   if(url.pathname==='/'){
    const gate=fs.readFileSync('server/webspace/immocheck-web/content-gate.php','utf8');
    const line=gate.split('\n').map(l=>l.trim()).find(l=>l.startsWith("echo '<!doctype html><html lang=")&&l.includes('Verfügbarkeit prüfen'));
    assert(line);
    return route.fulfill({status:active&&!signed?503:200,contentType:'text/html; charset=utf-8',body:active&&!signed?line.slice(6,-2):'<!doctype html><html lang="de"><head><meta charset="utf-8"></head><body><main><button>Normaler Zugriff</button></main><script src="/user-access.js"></script></body></html>'});
   }
   if(url.pathname==='/user-access.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+fs.readFileSync('assets/user-access.js','utf8')});
   if(url.pathname==='/backend-config.json')return json({enabled:true,apiUrl:'https://maintenance.test/api'});
   if(url.pathname!=='/api')return route.fulfill({status:404,body:''});
   const body=route.request().method()==='POST'?route.request().postDataJSON():null;calls.push({r,body});
   if(r==='me')return json({user:signed?{role:'admin',id:'a'}:null,csrf:signed?'fixture':null,maintenance:active});
   if(r==='maintenance-status')return json({maintenance:active});
   if(r==='users')return usersBusy
    ?json({maintenance:true,error:'Wartungsarbeiten'},503)
    :json({users:[],more:true});
   if(r==='request-code'){assert.equal(body.adminMaintenance,true);assert.equal(body.register,false);return json({challenge:'fixture',message:'Code gesendet'});}
   if(r==='verify-code'){assert.equal(body.adminMaintenance,true);assert.equal(body.code,'12345678');if(!body.secondFactor)return json({secondFactorRequired:true});assert.equal(body.secondFactor,'123456');signed=true;return json({user:{role:'admin',id:'a'},csrf:'fixture'});}
   if(r==='maintenance-control'){
    assert(signed);
    assert.equal(route.request().headers()['x-nic-csrf'],'fixture');
    const {status=200,code,change=false,delay=false}=respondToChange;
    if(delay)await delayedChange;
    if(status===200||change)active=body.active;
    return status===200?json({maintenance:active}):json({code,error:'Interner Testfehler'},status);
   }
   return json({maintenance:true,error:'Wartungsarbeiten'},503);
  });
  await page.goto('https://maintenance.test/');
  assert.equal(await page.getByRole('button',{name:'Administrator-Anmeldung'}).count(),0);
  assert.equal(await page.locator('#nic-maintenance-overlay').count(),0);
  assert.equal(await page.getByRole('button',{name:'Verfügbarkeit prüfen'}).evaluate(el=>el===document.activeElement),false);
  await page.goto('https://maintenance.test/admin/');
  await page.getByRole('button',{name:'Anmelden',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Administrator-Anmeldung'});
  assert.equal(await page.evaluate(()=>document.characterSet),'UTF-8');
  await dialog.getByLabel('E-Mail-Adresse').fill('admin@example.test');
  await dialog.getByRole('button',{name:'Code anfordern'}).click();
  await dialog.getByLabel('Anmeldecode').fill('12345678');
  await dialog.getByRole('button',{name:'Code bestätigen'}).click();
  await dialog.getByLabel('Authenticator- oder Wiederherstellungscode').fill('123456');
  await dialog.getByRole('button',{name:'Code bestätigen'}).click();
  await page.waitForURL('https://maintenance.test/#admin');
  assert.equal(await page.evaluate(()=>window.NICAccess.requireAdmin()),true);
  assert.equal(await page.locator('#nic-maintenance-overlay').count(),0);
  await page.reload();
  await page.getByRole('button',{name:'Normaler Zugriff'}).waitFor();
  assert.equal(await page.evaluate(()=>window.NICAccess.requireAdmin()),true);
  assert.equal(active,true);
  assert(!calls.some(x=>x.r==='maintenance-control'));
  await page.goto('https://maintenance.test/controls');
  await page.evaluate(async()=>{await window.NICAccess.init();window.NICAccess.mountUsers();});
  const on=page.getByRole('button',{name:'Wartungsmodus aktivieren'});
  const off=page.getByRole('button',{name:'Wartungsmodus beenden'});
  const changes=()=>calls.filter(x=>x.r==='maintenance-control').map(x=>x.body);
  await page.getByText('Keine passenden Benutzer gefunden.',{exact:true}).waitFor();
  usersBusy=true;
  await page.getByRole('button',{name:'Weitere Benutzer laden'}).click();
  await page.getByText('Wartungsarbeiten',{exact:true}).waitFor();
  assert.equal(await page.locator('#nic-maintenance-overlay').count(),0);
  usersBusy=false;
  let input;
  page.on('dialog',dialog=>dialog.type()==='confirm'?dialog.accept():dialog.accept(input));

  input='12345';
  await off.click();
  await page.getByText('Bitte einen sechsstelligen Authenticator-Code eingeben.',{exact:true}).waitFor();
  assert.equal(changes().length,0);

  respondToChange={status:403,code:'fresh_totp_required'};
  input='111111';
  await off.click();
  await page.getByText(/Bitte warte auf einen neuen Code/).waitFor();
  assert(active);

  respondToChange={delay:true};
  input=' 012345 ';
  await off.click();
  assert(await off.isDisabled());
  assert(await on.isDisabled());
  // Dispatch directly to exercise the handler guard as well as native disabled buttons.
  await off.dispatchEvent('click');
  await on.dispatchEvent('click');
  releaseChange();
  await page.getByText('Wartungsmodus beendet.',{exact:true}).waitFor();
  assert.deepEqual(changes(),[{active:false,secondFactor:'111111'},{active:false,secondFactor:'012345'}]);

  respondToChange={status:403,code:'fresh_totp_required'};
  await on.click();
  await page.getByText(/Bitte warte auf einen neuen Code/).waitFor();
  assert.deepEqual(changes().at(-1),{active:true,secondFactor:'012345'});
  assert(!active);

  respondToChange={status:500,code:'maintenance_action_failed',change:true};
  input=' 023456 ';
  await on.click();
  await page.getByText(/Wartungsaktion konnte nicht bestätigt werden. Der Wartungsmodus ist aktiv. Verwende/).waitFor();
  assert.deepEqual(changes().at(-1),{active:true,secondFactor:'023456'});
  assert.equal(await page.getByText('Interner Testfehler').count(),0);
  assert(await on.isDisabled());

  respondToChange={};
  input='345678';
  await off.click();
  await page.getByText('Wartungsmodus beendet.',{exact:true}).waitFor();
  input='456789';
  await on.click();
  await page.getByText('Wartungsmodus aktiv.',{exact:true}).waitFor();
  assert(active);

  respondToChange={status:403};
  await off.click();
  await page.getByText(/Admin-Sitzung konnte nicht bestätigt werden/).waitFor();
  assert(await off.isDisabled());
  await page.reload();
  await page.evaluate(async()=>{await window.NICAccess.init();window.NICAccess.mountUsers();});
  respondToChange={status:401};
  await off.click();
  await page.getByText(/Admin-Sitzung konnte nicht bestätigt werden/).waitFor();
  assert.equal(await page.evaluate(()=>window.NICAccess.user),null);
  await page.close();
 }
 console.log('Maintenance browser passed: desktop/mobile admin login, email + 2FA, separate admin entry, reload, activation/deactivation, leading zeros, duplicate clicks, code retries, session and action errors.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
