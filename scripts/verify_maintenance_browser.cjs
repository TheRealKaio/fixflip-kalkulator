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
  await page.route('https://maintenance.test/**',async route=>{
   const url=new URL(route.request().url()),r=url.searchParams.get('r');
   const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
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
   if(r==='request-code'){assert.equal(body.adminMaintenance,true);assert.equal(body.register,false);return json({challenge:'fixture',message:'Code gesendet'});}
   if(r==='verify-code'){assert.equal(body.adminMaintenance,true);assert.equal(body.code,'12345678');if(!body.secondFactor)return json({secondFactorRequired:true});assert.equal(body.secondFactor,'123456');signed=true;return json({user:{role:'admin',id:'a'},csrf:'fixture'});}
   if(r==='maintenance-control'){assert(signed);assert.equal(body.active,false);assert.equal(body.secondFactor,'654321');assert.equal(route.request().headers()['x-nic-csrf'],'fixture');active=false;return json({maintenance:false});}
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
  await page.close();
 }
 console.log('Maintenance browser passed: desktop/mobile admin login, email + 2FA, separate admin entry, reload and uninterrupted admin navigation.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
