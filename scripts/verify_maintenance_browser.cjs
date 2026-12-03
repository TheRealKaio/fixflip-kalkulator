'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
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
   if(url.pathname==='/user-access.js')return route.fulfill({contentType:'application/javascript; charset=utf-8',body:fs.readFileSync('assets/user-access.js','utf8')});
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
  await page.getByText('0 Benutzer geladen.',{exact:true}).waitFor();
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
