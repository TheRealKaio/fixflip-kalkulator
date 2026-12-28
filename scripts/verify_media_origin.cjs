'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const http=require('node:http');
const https=require('node:https');
const net=require('node:net');
const {execFileSync}=require('node:child_process');
const {chromium,webkit}=require('playwright');
// Production serves the website from www, but the __Host session is scoped
// to the configured apex API. Use a real isolated HTTPS server and CONNECT
// proxy so WebKit sends its actual cookies (route interception omits them).
const WWW='https://www.nic-media.test', API='https://nic-media.test';
const bytes=process.env.IMMO_WEBP_FIXTURE?fs.readFileSync(process.env.IMMO_WEBP_FIXTURE):Buffer.from('UklGRjQAAABXRUJQVlA4ICgAAABwAQCdASoQABAAAUAmJaACdAF1AAD+7/24Hxcv/5Bj/Q1/gruwAAAA','base64');
const imageName='fixture.webp', token='a'.repeat(64),csrf='fixture-csrf';
const listen=server=>new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve(server.address().port)));
const close=server=>new Promise(resolve=>server.close(resolve));
(async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nic-media-tls-'));
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=nic-media.test','-addext','subjectAltName=DNS:nic-media.test,DNS:www.nic-media.test','-keyout',path.join(tmp,'key.pem'),'-out',path.join(tmp,'cert.pem')],{stdio:'ignore'});
 try{
 for(const [name,type] of [['chromium',chromium],...(!process.env.IMMO_CHROMIUM_ONLY?[['webkit',webkit]]:[])]){
  let media=null,published=false,apexGets=0,wwwGets=0;const errors=[],serverErrors=[];
  const settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));settings.mediaLibrary={};
  const admin={id:'fixture-admin',role:'admin',email:'admin@example.test',first_name:'Test',last_name:'Admin',status:'active'};
  const cors={'access-control-allow-origin':WWW,'access-control-allow-credentials':'true','access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'Content-Type,X-NIC-Request,X-NIC-CSRF'};
  const server=https.createServer({key:fs.readFileSync(path.join(tmp,'key.pem')),cert:fs.readFileSync(path.join(tmp,'cert.pem'))},async(req,res)=>{
   const send=(status,body,type='application/json',headers={})=>{res.writeHead(status,{'content-type':type,...headers});res.end(type==='application/json'?JSON.stringify(body):body);};
   try{
    const u=new URL(req.url,'https://'+req.headers.host),r=u.searchParams.get('r');
    if(u.origin!==WWW&&u.origin!==API)return send(404,{});
    if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end();}
    if(u.pathname==='/api/index.php'){
     const authenticated=u.origin===API&&req.headers.cookie?.includes('__Host-nic_session='+token);
     if(r==='media'){
      if(u.origin===API)apexGets++;else wwwGets++;
      if(!media||u.searchParams.get('id')!==media.id||(!published&&!authenticated))return send(404,{error:'Datei nicht gefunden.'},'application/json',cors);
      return send(200,bytes,'image/webp',{...cors,'cache-control':published?'public, max-age=3600':'private, no-store'});
     }
     if(r==='me')return send(200,{user:authenticated?admin:null,csrf},'application/json',cors);
     if(r==='settings')return send(200,{settings,revision:1,authControlsVersion:1,contentSectionsVersion:1,totpRequiredReady:true},'application/json',cors);
     if(r==='media-upload'){
      assert(authenticated,'Upload is scoped to the real API cookie');assert.equal(req.headers['x-nic-csrf'],csrf);
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const body=Buffer.concat(chunks);assert(body.includes(bytes),'Exact WebP bytes must arrive in multipart');
      const id=body.toString('latin1').match(/name="id"\r\n\r\n([a-f0-9-]{36})/i)?.[1];assert(id);media={id,name:imageName,type:'image',size:bytes.length};
      return send(200,{media},'application/json',cors);
     }
     return send(200,{ok:true,users:[],events:{},reports:[]},'application/json',cors);
    }
    if(u.pathname==='/')return send(200,'<!doctype html><iframe style="width:100%;height:1000px" src="/admin.html#content"></iframe>','text/html');
    if(u.pathname==='/backend-config.json')return send(200,{enabled:true,apiUrl:API+'/api/index.php'});
    if(u.pathname==='/content-sections.json')return send(200,[]);
    const f=path.join('assets',u.pathname.slice(1));if(!fs.existsSync(f)||!fs.statSync(f).isFile())return send(404,{});
    let body=fs.readFileSync(f);if(u.pathname==='/admin.html')body=body.toString().replace('<script src="admin.js" defer>','<script src="user-access.js" defer></script><script src="admin.js" defer>');
    const mime=({'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'})[path.extname(f)]||'application/octet-stream';
    if(mime==='application/json'){res.writeHead(200,{'content-type':mime});return res.end(body);}return send(200,body,mime);
   }catch(error){serverErrors.push(error.message);if(!res.headersSent)send(500,{error:error.message});else res.end();}
  });
  const port=await listen(server);const sockets=new Set();
  const proxy=http.createServer((req,res)=>{res.writeHead(403);res.end();});
  proxy.on('connect',(req,client,head)=>{
   if(!['www.nic-media.test:443','nic-media.test:443'].includes(req.url)){client.end('HTTP/1.1 403 Forbidden\r\n\r\n');return;}
   const upstream=net.connect(port,'127.0.0.1',()=>{client.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)upstream.write(head);upstream.pipe(client);client.pipe(upstream);});
   sockets.add(client);sockets.add(upstream);client.on('error',()=>upstream.destroy());upstream.on('error',()=>client.destroy());client.on('close',()=>{upstream.destroy();sockets.delete(client);});upstream.on('close',()=>{client.destroy();sockets.delete(upstream);});
  });
  const proxyPort=await listen(proxy);let browser;
  try{
   browser=await type.launch({headless:true,proxy:{server:'http://127.0.0.1:'+proxyPort},...(name==='chromium'&&process.env.IMMO_CHROMIUM?{executablePath:process.env.IMMO_CHROMIUM}:{})});
   const context=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:'block',ignoreHTTPSErrors:true});
   await context.addCookies([{name:'__Host-nic_session',value:token,url:API+'/',secure:true,httpOnly:true,sameSite:'Lax'}]);
   const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
   await page.goto(WWW+'/',{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('iframe');
   await frame.locator('#contentMediaFiles').waitFor({state:'visible',timeout:15000}).catch(async e=>{throw Error('Admin not ready: '+JSON.stringify({errors,serverErrors,status:await frame.locator('#saveStatus').textContent()})+' '+e.message);});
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
   assert.deepEqual(serverErrors,[]);await context.close();console.log('PASS '+name+': actual Admin WebP upload, host-only session, decoded thumbnail and content preview, private/public URL isolation.');
  }finally{if(browser)await browser.close();for(const socket of sockets)socket.destroy();await close(proxy);await close(server);}
 }
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(err=>{console.error(err);process.exit(1);});
