'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const site=process.argv[2]||'_site';
const config=JSON.parse(fs.readFileSync('assets/backend-config.json','utf8'));
assert.equal(config.enabled,true,'Production backend is enabled after confirmed STRATO setup');
assert.equal(new URL(config.apiUrl).protocol,'https:');
assert.equal(config.apiUrl,'https://neustart-immocheck.de/api/index.php');
const source=fs.readFileSync('assets/user-access.js','utf8');
function environment(enabled,role='admin',totp=false){
 const calls=[],store=new Map();let revision=1;
 let settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));
 function el(){return{setAttribute(){},append(){},addEventListener(){},textContent:'',className:''};}
 const document={currentScript:{src:'https://www.neustart-immocheck.de/user-access.js'},createElement:el,head:{append(){}},body:{classList:{contains:()=>true}},addEventListener(){},getElementById:()=>null};
 const ctx={URL,AbortSignal,console,document,prompt:()=> '123456',Event:class{},setInterval(){},dispatchEvent(){},fetch:async(url,options={})=>{
  const u=new URL(url);if(u.pathname.endsWith('backend-config.json'))return{ok:true,json:async()=>({enabled,apiUrl:config.apiUrl})};
  calls.push({url:u.href,route:u.searchParams.get('r'),options});const r=u.searchParams.get('r');
  if(r==='me')return{ok:true,json:async()=>({user:{id:'u',first_name:'Test',last_name:'Person',email:'test@example.com',role},csrf:'test-csrf'})};
  if(r==='settings'&&options.method==='POST'){const body=JSON.parse(options.body);assert.equal(body.revision,revision);assert.equal(options.headers['X-NIC-CSRF'],'test-csrf');const {content,...retained}=body.settings;settings=retained;revision++;return{ok:true,json:async()=>({settings,revision})};}
  if(r==='settings')return{ok:true,json:async()=>({settings,revision})};
  if(r==='totp-status')return{ok:true,json:async()=>({enabled:totp,remaining:totp?10:0})};
  if(r==='delete-own-account'){assert.equal(JSON.parse(options.body).secondFactor,totp?'123456':undefined);return{ok:true,json:async()=>({ok:true})};}
  if(r==='email-change-start'){assert.equal(JSON.parse(options.body).secondFactor,totp?'123456':undefined);return{ok:true,json:async()=>({ok:true})};}
  if(r==='email-change-finish')return{ok:true,json:async()=>({ok:true,email:'new@example.test',loggedOut:true})};
  if(['settlement-mail-oauth','settlement-mail-address','settlement-send'].includes(r))return{ok:true,json:async()=>({ok:true})};
  if(r==='authorize')return{ok:true,json:async()=>({ok:true})};
  throw Error('Unexpected route '+r);
 }};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(source,ctx);return{A:ctx.NICAccess,calls,ctx,settings};
}
(async()=>{
 const changed=environment(true,'user');await changed.A.init();const result=await changed.A.finishEmailChange('12345678');assert.equal(result.email,'new@example.test');assert.equal(changed.A.user,null,'email change must clear client login state');
 const deleted=environment(true,'user');await deleted.A.init();await deleted.A.deleteOwn();assert.equal(deleted.A.user,null,'deletion clears client login state');
 const protectedAccount=environment(true,'user',true);await protectedAccount.A.init();await protectedAccount.A.startEmailChange('new@example.test');await protectedAccount.A.deleteOwn();assert.equal(protectedAccount.A.user,null);assert.equal(protectedAccount.calls.filter(x=>x.route==='totp-status').length,2);
 const cancelled=environment(true,'user',true);await cancelled.A.init();cancelled.ctx.prompt=()=>null;await assert.rejects(cancelled.A.deleteOwn(),/abgebrochen/);assert(!cancelled.calls.some(x=>x.route==='delete-own-account'),'cancelled factor must prevent deletion');
 // Lightweight/non-dialog environments keep the old explicit native-confirm
 // guard. A missing confirmation API must never imply consent.
 const confirmFixture=environment(false);let asked='';
 confirmFixture.ctx.confirm=message=>{asked=message;return true;};
 assert.equal(await confirmFixture.ctx.NICConfirm('Alte Daten bleiben erhalten.',{title:'Übernehmen?',action:'Übernehmen'}),true);
 assert.equal(asked,'Übernehmen?\n\nAlte Daten bleiben erhalten.');
 confirmFixture.ctx.confirm=()=>false;
 assert.equal(await confirmFixture.ctx.NICConfirm('Abbruch prüfen.'),false);
 delete confirmFixture.ctx.confirm;
 assert.equal(await confirmFixture.ctx.NICConfirm('Keine Bestätigung verfügbar.'),false);
 const off=environment(false);assert.equal(await off.A.init(),false);assert.equal(await off.A.authorize('pdfDownload'),true);assert.equal(off.calls.length,0);
 await assert.rejects(off.A.uploadMedia(null,'00000000-0000-4000-8000-000000000000'),/Medienuploads sind in dieser Vorschau deaktiviert/);assert.equal(off.calls.length,0,'disabled preview must never transmit media to the production API');
 const mail=environment(true,'user');await mail.A.init();
 const mailSession=await mail.A.settlementMail.status();
 for(const route of ['settlement-mail-oauth','settlement-mail-address','settlement-send']){
  await mail.A.settlementMail.request(route,{},mailSession);
 }
 const mailCalls=mail.calls.slice(-4);
 assert.deepEqual(mailCalls.map(call=>call.route),['me','settlement-mail-oauth','settlement-mail-address','settlement-send']);
 for(const {url,options,route} of mailCalls){
  assert.equal(new URL(url).origin,'https://neustart-immocheck.de');
  assert.equal(options.credentials,'include');
  if(route!=='me')assert.equal(options.headers['X-NIC-CSRF'],'test-csrf');
 }
 await assert.rejects(mail.A.settlementMail.request('settlement-send',{}, {...mailSession,user:{id:'another'}}),/Benutzerkonto gewechselt/);
 await assert.rejects(off.A.settlementMail.status(),/in dieser Vorschau deaktiviert/);
 assert.equal(off.calls.length,0);
 const normal=environment(true,'user');assert.equal(await normal.A.requireAdmin(),false);assert.equal(normal.calls.filter(x=>x.route==='settings').length,0);
 const admin=environment(true);await admin.A.init();await assert.rejects(admin.A.deleteOwn(),/Administratorkonten/);assert(!admin.calls.some(x=>x.route==='delete-own-account'),'admin self deletion must never reach API');assert.equal(await admin.A.requireAdmin(),true);await admin.A.loadSettings();
 const content=JSON.parse(JSON.stringify(admin.settings.content));
 for(const [key,entry] of Object.entries(content)){
  entry.headerTitle='Titel '+key;
  entry.headerDescription=key==='finance'?'':'Kurzbeschreibung '+key;
 }
 const next={...admin.settings,content,access:{calculators:true,pdfDownload:false,pdfShare:true}};
 assert.equal((await admin.A.saveSettings(next)).access.pdfDownload,false);await admin.A.authorize('pdfShare','rent');assert.equal(JSON.parse(admin.calls.filter(x=>x.route==='authorize').at(-1).options.body).calculator,'rent');
 assert(admin.calls.every(x=>x.options.credentials==='include'));assert(admin.calls.every(x=>x.options.cache==='no-store'));
 // Cloud settings supersede old local drafts; public defaults still work offline mode.
 const settingsSource=fs.readFileSync('assets/site-settings.js','utf8'),local=new Map();
 admin.ctx.document.currentScript.src='https://www.neustart-immocheck.de/site-settings.js';admin.ctx.localStorage={getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)};
 const originalFetch=admin.ctx.fetch;admin.ctx.fetch=async(u,o)=>String(u).endsWith('site-settings.json')?{ok:true,json:async()=>admin.settings}:originalFetch(u,o);
 vm.runInContext(settingsSource,admin.ctx);const S=admin.ctx.NICSettings;
 const stale={...admin.settings,access:{calculators:false,pdfDownload:false,pdfShare:false}};S.save(stale);const loaded=await S.init();assert.equal(loaded.access.calculators,true,'local draft must not override server policy');
 for(const [key,entry] of Object.entries(content)){
  assert.equal(loaded.content[key].headerTitle,entry.headerTitle,'Saved header title: '+key);
  assert.equal(loaded.content[key].headerDescription,entry.headerDescription,'Saved header description: '+key);
 }
 const html=fs.readFileSync(site+'/finanzierungsrechner/index.html','utf8');assert(html.includes('user-access.js'));assert(html.indexOf('user-access.js')<html.indexOf('site-settings.js'));
 const root=fs.readFileSync(site+'/index.html','utf8');for(const action of ['pdfShare','pdfDownload'])assert(root.includes("NICAccess.authorize('"+action+"',reportCalculator)"));assert(root.includes("authorize(kind==='save'?'pdfDownload':'pdfShare','rent')"));
 const finance=fs.readFileSync('assets/pdf-reports.js','utf8');assert(finance.includes("authorize(download?'pdfDownload':'pdfShare','finance')"));assert(finance.includes("authorize('pdfDownload','finance')"));
 const api=fs.readFileSync('server/webspace/immocheck-private/app.php','utf8');const schema=fs.readFileSync('server/webspace/immocheck-private/schema.sql','utf8');assert(schema.includes('email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL UNIQUE'),'email must be unique case-insensitively in the database');assert(api.includes('$email = strtolower(trim($value));'),'email must be normalized before lookup');assert(api.includes("INSERT IGNORE INTO nic_users(id,email,first_name,last_name,created_at)"),'concurrent registrations must reuse the unique email row');assert(api.includes("$admin=nic_admin($db,$c)"));assert(api.includes('FOR UPDATE'));assert(api.includes('revision=?'));assert(api.includes("'httponly'=>true"));assert(!fs.existsSync('server/webspace/immocheck-private/config.php'));
 console.log('User access passed: opt-in mode, admin role, CSRF, credentialed requests, global save revision, local draft isolation, all report gates, no shipped server secrets.');
})().catch(error=>{console.error(error);process.exit(1);});

// Local QR encoder: no third-party service or network calls for secret handling.
{const qrContext={window:{}};vm.runInNewContext(fs.readFileSync('assets/nic-totp-qr.js','utf8'),qrContext);const qr=qrContext.window.NICTotpQR;const uri=qr.uri('JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP');assert(uri.startsWith('otpauth://totp/'));const matrix=qr.matrix(uri);assert(matrix.length>=21&&matrix.every(row=>row.length===matrix.length&&row.every(value=>typeof value==='boolean')));assert.throws(()=>qr.uri('invalid'));assert(fs.existsSync(site+'/nic-totp-qr.js'));}

// Verify role restrictions in the account menu and central portrait layout.
{const profile=fs.readFileSync('assets/user-data.js','utf8'),markup=fs.readFileSync('assets/user-data.html','utf8');assert(!profile.includes('deleteOwn'));assert(!markup.includes('id="deleteAccount"'));assert(source.includes("if(user.role!=='admin'){const remove="));assert(source.includes('.nic-auth-dialog > :is(button,a.nic-auth-button){display:flex;width:100%;margin:12px 0 0}'));assert(source.includes('.nic-pointer-focus #nicAccountLink:focus'));}

// 2FA and recovery-code entry must remain visually distinct from the dialog background.
assert(source.includes(".nic-auth-dialog input[autocomplete=one-time-code],.nic-auth-dialog input[name=secondFactor]{background:#fff!important;color:#172033!important;border-color:#94a3b8}"));

// Keep field labels separate from their controls, including narrow mobile layouts.
assert(source.includes(".nic-auth-dialog label > :is(input:not([type=checkbox]),select,textarea){margin-top:8px}"));

// Global top sheets use German browser hyphenation and preserve full text,
// with an explicit expandable Details region instead of notice pagination.
assert(source.includes("(legacyClass?' '+legacyClass:''),lang:'de'"));
assert(source.includes("white-space:normal;overflow-wrap:break-word;word-break:normal;hyphens:auto;-webkit-hyphens:auto"));
assert(source.includes("function fitWords("));
assert(source.includes("aria-label':'Vollständiger Hinweis'"));
assert(!source.includes("Hinweisseiten"),'No paginated notice controls');
assert(source.includes("parseFloat(getComputedStyle(text).lineHeight)"));
assert(source.includes("window.NICConfirm=showConfirmation;"),'Decisions use a dedicated native dialog');
assert(source.includes("class:'nic-confirm-sheet'"));
assert(source.includes("prefers-reduced-motion:reduce"));

// Global notice typography and geometry are independent of inline PDF import notices.
assert(source.includes('font:400 var(--nic-body-font-size,16px)'));
assert(source.includes('background:#fff'));
assert(source.includes("cross.setAttribute('stroke-width','1.5')"));
assert(source.includes('scale(1.0208333333)'));
