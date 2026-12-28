'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium,webkit}=require('playwright');
// Production serves the website from www, but the __Host session is scoped
// to the configured apex API. Exercise the actual admin uploader and both
// previews with that exact separation and a real binary WebP image.
const WWW='https://www.nic-media.test', API='https://nic-media.test';
const bytes=process.env.IMMO_WEBP_FIXTURE?fs.readFileSync(process.env.IMMO_WEBP_FIXTURE):Buffer.from('UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoQABAAAUAmJaACdAF1AAD+7/24Hxcv/5Bj/Q1/gruwAAAA','base64');
const imageName='fixture.webp', token='a'.repeat(64),csrf='fixture-csrf';
(async()=>{
 for(const [name,type] of [['chromium',chromium],...(!process.env.IMMO_CHROMIUM_ONLY?[['webkit',webkit]]:[])]){
 const browser=await type.launch({headless:true,...(name==='chromium'&&process.env.IMMO_CHROMIUM?{executablePath:process.env.IMMO_CHROMIUM}:{})});
 try{
  const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block'});
  await context.addCookies([{name:'__Host-nic_session',value:token,url:API+'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
  const page=await context.newPage();let media=null,published=false,apexGets=0,wwwGets=0;const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));settings.mediaLibrary={};
  const admin={id:'fixture-admin',role:'admin',email:'admin@example.test',first_name:'Test',last_name:'Admin',status:'active'};
  const cors={'access-control-allow-origin':WWW,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'Content-Type,X-NIC-Request,X-NIC-CSRF'};
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url()),r=u.searchParams.get('r');
   if(u.origin!==WWW&&u.origin!==API)return route.abort();
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers:cors});
   if(u.pathname==='/api/index.php'){
    const authenticated=u.origin===API&&(await req.allHeaders()).cookie?.includes('__Host-nic_session='+token);
    if(r==='media'){
     if(u.origin===API)apexGets++;else wwwGets++;
     if(!media||u.searchParams.get('id')!==media.id||(!published&&!authenticated))return route.fulfill({status:404,json:{error:'Datei nicht gefunden.'},headers:cors});
     return route.fulfill({body:bytes,contentType:'image/webp',headers:{...cors,'cache-control':published?'public, max-age=3600':'private, no-store'}});
    }
    if(r==='me')return route.fulfill({json:{user:authenticated?admin:null,csrf},headers:cors});
    if(r==='settings')return route.fulfill({json:{settings,revision:1,authControlsVersion:1,contentSectionsVersion:1,totpRequiredReady:true},headers:cors});
    if(r==='media-upload'){
     assert(authenticated,'Upload is scoped to the real API cookie');
     assert.equal((await req.allHeaders())['x-nic-csrf'],csrf);
     const body=req.postDataBuffer();assert(body.includes(bytes),'Exact WebP bytes must arrive in multipart');
     const id=body.toString('latin1').match(/name="id"\r\n\r\n([a-f0-9-]{36})/i)?.[1];assert(id);media={id,name:imageName,type:'image',size:bytes.length};
     return route.fulfill({json:{media},headers:cors});
    }
    return route.fulfill({json:{ok:true,users:[],events:{},reports:[]},headers:cors});
   }
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><iframe style="width:100%;height:1000px" src="/admin.html#content"></iframe>'});
   if(u.pathname==='/backend-config.json')return route.fulfill({json:{enabled:true,apiUrl:API+'/api/index.php'}});
   if(u.pathname==='/content-sections.json')return route.fulfill({json:[]});
   const f=path.join('assets',u.pathname.slice(1));
   if(!fs.existsSync(f)||!fs.statSync(f).isFile())return route.fulfill({status:404,body:''});
   let body=fs.readFileSync(f);if(u.pathname==='/admin.html')body=body.toString().replace('<script src="admin.js" defer>','<script src="user-access.js" defer></script><script src="admin.js" defer>');
   const type=({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream';
   return route.fulfill({body,contentType:type});
  });
  await page.goto(WWW+'/',{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('iframe');
  await frame.locator('#contentMediaFiles').waitFor({state:'visible',timeout:15000}).catch(async e=>{throw Error('Admin not ready: '+JSON.stringify({errors,status:await frame.locator('#saveStatus').textContent()})+' '+e.message);});
  await frame.locator('#contentMediaFiles').setInputFiles({name:imageName,mimeType:'image/webp',buffer:bytes});
  const thumbnail=frame.locator('#contentMediaList img');await thumbnail.waitFor({state:'visible'});
  assert.equal(await thumbnail.evaluate(img=>img.src),API+'/api/index.php?r=media&id='+media.id);
  await thumbnail.evaluate(img=>img.decode());assert(await thumbnail.evaluate(img=>img.naturalWidth>0));assert(apexGets>0&&wwwGets===0);
  const why=frame.locator('[data-admin-page="why"]');await why.locator(':scope > summary').click();
  const editor=why.locator('textarea[id$="description"]');await editor.fill('<p>Medium:</p>');await editor.evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
  await why.locator('[data-content-media-select]').selectOption(media.id);await why.getByRole('button',{name:'Medium einfügen',exact:true}).click();
  const image=frame.locator('#content-why-body-preview img');await image.scrollIntoViewIfNeeded();assert.equal(await image.evaluate(img=>img.src),API+'/api/index.php?r=media&id='+media.id);await image.evaluate(img=>img.decode());
  assert.equal(wwwGets,0,'Unpublished admin content must never request the website origin');
  const iframe=page.frames().find(f=>f.url().includes('admin.html'));
  const publicUrl=await iframe.evaluate(item=>{const box=document.createElement('div');box.append(NICSettings.contentFragment(`<img src="{{media.${item.id}}}">`,{...NICSettings.current,mediaLibrary:{[item.id]:item}}));return box.querySelector('img').getAttribute('src');},media);
  assert.equal(publicUrl,'/api/index.php?r=media&id='+media.id);
  assert.equal(await page.evaluate(async url=>(await fetch(url)).status,publicUrl),404,'Published whitelist still protects private media');
  published=true;const response=await page.evaluate(async url=>{const r=await fetch(url,{cache:'no-store'});return {status:r.status,bytes:Array.from(new Uint8Array(await r.arrayBuffer()))};},publicUrl);assert.equal(response.status,200);assert.deepEqual(Buffer.from(response.bytes),bytes);
  await context.close();console.log('PASS '+name+': actual Admin WebP upload, host-only session, decoded thumbnail and content preview, private/public URL isolation.');
 }finally{await browser.close();}
 }
})().catch(err=>{console.error(err);process.exit(1);});
