'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');

const draftKey = 'nic-settlement-draft-v1';
const archiveKey = 'nic-settlement-archive-v1';
const source = ['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const url = 'http://localhost/nebenkostenabrechnung/?modus=manuell';
const readDraft = page => page.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)),draftKey);

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try {
  const context=await browser.newContext({viewport:{width:1440,height:950}});
  const page=await context.newPage();
  const errors=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',error=>errors.push(error.message));
  const privateCalls=[];
  await page.exposeFunction('accountCall',(kind,owner,value)=>{
   privateCalls.push({kind,owner,value});
   if(kind==='read')return {revision:0,payload:null};
   throw Error('Unerwartete produktive Aktion aus der Demo.');
  });
  // Observe the actual bytes already produced for the on-screen PDF preview.
  // No application download, popup, privileged API or test-only production hook.
  await page.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',route=>
   route.fulfill({body:fs.readFileSync(require.resolve('pdf-lib/dist/pdf-lib.min.js'),'utf8')+
    ';(()=>{const save=PDFLib.PDFDocument.prototype.save;PDFLib.PDFDocument.prototype.save=async function(...args){const result=await save.apply(this,args);window.demoPreviewBytes=Array.from(result);return result;};})();',contentType:'text/javascript'}));
  // Include worker requests in the pinned local PDF.js fixture, not just
  // requests associated with this page. No external CDN timing dependency.
  await context.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/**',route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop();
   return route.fulfill({path:require.resolve('pdfjs-dist/build/'+name),contentType:'text/javascript',
    headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.route('http://localhost/**',route=>{
   const path=new URL(route.request().url()).pathname;
   if(path==='/app.js')return route.fulfill({contentType:'text/javascript',body:source});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'});
  });
  await page.addInitScript(()=>{
   window.NICAccess={
    enabled:true,
    get user(){
     const id=sessionStorage.getItem('fixture-owner');
     return id?{id,role:id==='admin'?'admin':'user'}:null;
    },
    init:async()=>true, refresh:async()=>true,
    login:async(admin,register)=>{window.registrationOpened=register;},
    privateData:(namespace,value)=>window.accountCall(value===undefined?'read':'write',window.NICAccess.user.id,value),
    privateDocuments:()=>window.accountCall('documents',window.NICAccess.user?.id),
    authorizeSettlementPdfDownload:()=>window.accountCall('quota',window.NICAccess.user?.id),
    settlementMail:{status:async()=>({user:{...window.NICAccess.user,email:'demo-admin@example.test',mailReplyTo:'demo-admin@example.test'},csrf:'fixture',settlementMailOAuthProviders:{microsoft:'Microsoft'}}),request:async(route,body)=>{window.mailConfigRequest={route,body};return {ok:true,replyTo:'demo-admin@example.test'};}}
   };
   window.NICSettings={current:{access:{settlement:{download:'hidden',share:'hidden',...(location.search.includes('test-hidden=1')?{contacts:'hidden'}:{})}}}};
  });
  page.on('dialog',dialog=>dialog.accept());
  const indicator=page.getByRole('button',{name:'Demo-Modus',exact:true});
  const authStyles=fs.readFileSync('assets/user-access.js','utf8').match(/const css=element\('style'\);css\.textContent=`([\s\S]*?)`;document\.head\.append\(css\)/)[1];
  const brandStyles=fs.readFileSync('assets/immocheck-brand-theme.css','utf8');
  const assertStaticClose=async close=>{
   const style=await page.addStyleTag({content:authStyles+'\n'+brandStyles});
   const read=()=>close.evaluate(el=>{
    const css=getComputedStyle(el),icon=getComputedStyle(el.querySelector('svg'));
    return {color:css.color,background:css.backgroundColor,border:css.borderTopWidth,filter:css.filter,shadow:css.boxShadow,transform:css.transform,animation:css.animationName,transition:css.transitionDuration,iconTransform:icon.transform};
   });
   const expected={color:'rgb(0, 0, 0)',background:'rgba(0, 0, 0, 0)',border:'0px',filter:'none',shadow:'none',transform:'none',animation:'none',transition:'0s',iconTransform:'none'};
   await page.mouse.move(0,0);
   assert.deepEqual(await read(),expected);
   await close.hover();
   assert.deepEqual(await read(),expected);
   await style.evaluate(el=>el.remove());
  };
  const ready=()=>page.locator('#contactOverview').waitFor({state:'attached'});
  const contactTab=()=>page.locator('.tabs > [data-page="kontakte"]').click();
  const addContact=async name=>{
   await contactTab();
   await page.locator('#addContact').click();
   await page.locator('#settlementContactField0').selectOption({label:'Mieter/in'});
   await page.locator('#settlementContactField1').fill('Nia');
   await page.locator('#settlementContactField2').fill(name);
   await page.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+name)}).waitFor();
  };
  await page.goto(url);
  await ready();
  await indicator.waitFor();
  // Use the actual shared styles on the mounted workspace with a padded white card.
  const layoutStyle=await page.addStyleTag({content:authStyles+'\n'+brandStyles+'\n'+fs.readFileSync('assets/homepage.css','utf8')});
  await page.evaluate(()=>{document.body.classList.add('nic-content-active');document.getElementById('nicContentView').classList.add('nic-content-card');});
  for(const viewport of [{width:1440,height:950},{width:768,height:1024},{width:1024,height:768}]){
   await page.setViewportSize(viewport);
   const geometry=await indicator.evaluate(el=>{
    const host=el.parentElement,root=host.shadowRoot,box=el.getBoundingClientRect();
    const shell=root.querySelector('.shell').getBoundingClientRect(),panel=root.querySelector('.shell > .page.active').getBoundingClientRect(),tabs=[...root.querySelectorAll('.shell > .tabs,.shell > .settlement-page-menu')].find(el=>el.getClientRects().length).getBoundingClientRect();
    const card=host.parentElement.getBoundingClientRect(),css=getComputedStyle(el);
    const swatch=document.createElement('span');swatch.style.backgroundColor='#edf0ef';el.append(swatch);
    const expectedBackground=getComputedStyle(swatch).backgroundColor;swatch.remove();
    return {inline:el.classList.contains('nic-demo-inline'),slot:el.assignedSlot?.name,position:css.position,line:css.borderBottomWidth,radius:css.borderTopLeftRadius,background:css.backgroundColor,expectedBackground,text:css.textAlign,
     x:box.x,right:box.right,y:box.y,bottom:box.bottom,shellLeft:shell.left,shellRight:shell.right,tabsBottom:tabs.bottom,panelTop:panel.top,slotAfterTabs:el.assignedSlot?.previousElementSibling?.classList.contains('settlement-page-menu'),cardLeft:card.left,cardRight:card.right};
   });
   assert.equal(geometry.inline,true);assert.equal(geometry.slot,'nic-demo-indicator');assert.equal(geometry.position,'static');assert.equal(geometry.line,'0px');assert.equal(geometry.radius,'9px');assert.equal(geometry.background,geometry.expectedBackground);assert.equal(geometry.text,'center');
   assert.ok(Math.abs(geometry.x-geometry.shellLeft)<1&&Math.abs(geometry.right-geometry.shellRight)<1,JSON.stringify(geometry));
   assert.ok(geometry.x>geometry.cardLeft&&geometry.right<geometry.cardRight,JSON.stringify(geometry));
   assert.ok(geometry.slotAfterTabs&&geometry.y>=geometry.tabsBottom&&geometry.bottom<=geometry.panelTop,JSON.stringify(geometry));
  }
  await page.setViewportSize({width:1440,height:950});
  await layoutStyle.evaluate(el=>el.remove());
  // Ordinary links open the exact tab; no automatic manual entry when a
  // different main area is requested. The same guest/demo storage is reused.
  for(const [key,mode,id] of [['kontakte','manuell','kontakte'],['immobilien','manuell','objekte'],['abrechnung','upload','abrechnung'],['pruefen','manuell','abrechnungen'],['statistik','manuell','statistik']]){
   await page.goto('http://localhost/nebenkostenabrechnung/?modus='+mode+'&bereich='+key);
   await page.locator('#'+id+'.page.active').waitFor({state:'visible'});
   await indicator.waitFor({state:'visible'});
   if(key==='abrechnung')assert(await page.locator('#abrechnung [data-panel="0"].active').isVisible(),'Direct billing link lands on import/manual selection');
  }
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell&bereich=kontakte&test-hidden=1');
  await page.locator('#abrechnung.page.active').waitFor({state:'visible'});
  assert.equal(await page.locator('#kontakte.page.active').count(),0,'Direct link cannot bypass a hidden section');
  await page.goto(url);await ready();await indicator.waitFor();
  const assertRouteScope=async testPage=>{
   const indicator=testPage.locator('.nic-demo-indicator');
   const visible=async expected=>{
    await testPage.waitForFunction(show=>{
     const button=document.querySelector('.nic-demo-indicator'),root=document.documentElement;
     return button?.hidden===!show && root.classList.contains('nic-demo-active')===show &&
      (show||!root.classList.contains('nic-demo-fixed'));
    },expected);
    assert.equal(await indicator.isVisible(),expected);
    assert.equal(await testPage.evaluate(()=>NICDemo.active),true,'Navigation does not end the demo');
   };
   const navigate=async (path,key)=>testPage.evaluate(({path,key})=>{
    history.pushState({},'',path);document.documentElement.dataset.nicPage=key;
    window.dispatchEvent(new CustomEvent('nic-route-changed',{detail:key}));
   },{path,key});
   const restore=async()=>testPage.evaluate(()=>{
    document.documentElement.dataset.nicPage='settlement';
    window.dispatchEvent(new CustomEvent('nic-route-changed',{detail:'settlement'}));
   });
   await visible(true);
   // No entry choice = no demo footer, even if a cached host is still mounted.
   await navigate('/nebenkostenabrechnung/','settlement');await visible(false);
   await testPage.goBack();await restore();await visible(true);
   for(const [path,key] of [['/','website'],['/budget/','budget'],['/preise/','prices']]){
    await navigate(path,key);await visible(false);
    await testPage.goBack();await restore();await visible(true);
   }
   for(const hash of ['#impressum','#account','#admin-users']){
    await testPage.evaluate(hash=>{location.hash=hash;},hash);await visible(false);
    await testPage.goBack();await visible(true);
   }
   for(const overlay of ['nic-admin-open','nic-legal-open']){
    await testPage.evaluate(overlay=>document.body.classList.add(overlay),overlay);await visible(false);
    await testPage.evaluate(overlay=>document.body.classList.remove(overlay),overlay);await visible(true);
   }
   // The active view is authoritative even when a route transition keeps the
   // settlement pathname temporarily unchanged.
   await testPage.evaluate(()=>document.documentElement.dataset.nicPage='why');await visible(false);
   await restore();await visible(true);
  };
  await assertRouteScope(page);
  const phone=await browser.newPage({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'});
  await phone.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}
   :{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'}));
  await phone.addInitScript(()=>{window.NICAccess={user:null,enabled:false,init:async()=>false};});
  await phone.goto(url);
  await phone.locator('#contactOverview').waitFor({state:'attached'});
  await phone.addStyleTag({content:authStyles});
  await assertRouteScope(phone);
  const mobileDemo=phone.locator('.nic-demo-indicator');
  const label=await mobileDemo.locator('.nic-demo-indicator-label').boundingBox();
  const chevron=await mobileDemo.locator('.nic-demo-indicator-chevron').boundingBox();
  assert(label&&chevron&&chevron.x>=label.x+label.width,'Down chevron is visible to the right of Demo-Modus');
  await mobileDemo.click();
  const mobileDialog=phone.getByRole('dialog',{name:'Demo-Modus'});
  const spacing=await mobileDialog.locator('.nic-demo-registration-hint').evaluate(note=>note.getBoundingClientRect().top-note.previousElementSibling.getBoundingClientRect().bottom);
  assert(spacing>=10,'Registration note is separated from the second button');
  assert.equal(await mobileDemo.getAttribute('aria-expanded'),'true');
  await mobileDialog.getByRole('button',{name:'Schließen',exact:true}).click();
  await mobileDialog.waitFor({state:'hidden'});
  await phone.waitForFunction(()=>document.querySelector('.nic-demo-indicator').getAttribute('aria-expanded')==='false');
  const mobileIndicator=await phone.locator('.nic-demo-indicator').evaluate(el=>{
   const rect=el.getBoundingClientRect(),css=getComputedStyle(el),swatch=document.createElement('span');
   swatch.style.backgroundColor='#edf0ef';el.append(swatch);const expected=getComputedStyle(swatch).backgroundColor;swatch.remove();
   return {position:css.position,bottom:rect.bottom,viewport:innerHeight,left:rect.left,right:rect.right,width:innerWidth,background:css.backgroundColor,expected,radius:css.borderBottomLeftRadius,labelDecoration:getComputedStyle(el.querySelector('.nic-demo-indicator-label')).textDecorationLine};
  });
  assert.equal(mobileIndicator.position,'fixed');assert.equal(mobileIndicator.bottom,mobileIndicator.viewport);
  assert.equal(mobileIndicator.left,0);assert.equal(mobileIndicator.right,mobileIndicator.width);assert.equal(mobileIndicator.background,mobileIndicator.expected);assert.equal(mobileIndicator.radius,'0px');assert.equal(mobileIndicator.labelDecoration,'none');
  await phone.close();
  const initial=await readDraft(page);
  assert.deepEqual(initial.objects.map(object=>object.fields.propertyCity),['Hamburg','Hamburg','Norderstedt']);
  assert.deepEqual(initial.objects.map(object=>object.fields.propertyName),['WEG Beispielhof 1 Hamburg','WEG Beispielhof 2 Hamburg','WEG Beispielhof 3 Norderstedt']);
  assert.ok(!initial.contacts['demo-resident'],'Fresh demo has no retired resident contact');
  assert.ok(initial.contacts['demo-subtenant'],'Supported subtenant remains');
  assert.equal(initial.leases.find(lease=>lease.id==='demo-lease-c').residents[0].contactId,'demo-subtenant');
  // Simulate the previously published seed without discarding unrelated edits.
  const legacyDemo=await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store(),snapshot=JSON.parse(localStorage.getItem(store.key));
   delete snapshot.seedResidentRevision;
   const draft=JSON.parse(snapshot.values[draftKey]),records=JSON.parse(snapshot.values[archiveKey]);
   const contact=['Mitbewohner','Nola','Demoberg'];contact[17]='demo-resident-1';
   const resident={id:'demo-resident-1',contactId:'demo-resident',role:'Mitbewohner',start:'2025-02-01',end:''};
   draft.contacts['demo-resident']=contact;
   draft.leases[0].residents=[resident];
   draft.contacts['demo-a'][5]='Unveränderte eigene Demo-Anschrift';
   for(const record of records){
    record.editData.demoContacts['demo-resident']=contact;
    const master=JSON.parse(record.editData.master);
    const lease=master[2].find(l=>l.id==='demo-lease-a');
    if(lease)lease.residents=[resident];
    record.editData.master=JSON.stringify(master);
   }
   snapshot.values[draftKey]=JSON.stringify(draft);
   snapshot.values[archiveKey]=JSON.stringify(records);
   localStorage.setItem(store.key,JSON.stringify(snapshot));
   return snapshot;
  },{draftKey,archiveKey});
  await page.reload();await ready();
  let cleaned=await readDraft(page);
  assert.ok(!cleaned.contacts['demo-resident']);
  assert.ok(!cleaned.leases[0].residents?.some(r=>r.contactId==='demo-resident'));
  assert.equal(cleaned.contacts['demo-a'][5],'Unveränderte eigene Demo-Anschrift');
  assert.deepEqual(cleaned.leases[2].residents,initial.leases[2].residents);
  const cleanedSnapshot=await page.evaluate(()=>JSON.parse(localStorage.getItem(NICDemo.store().key)));
  assert.equal(cleanedSnapshot.generation,legacyDemo.generation,'No reset of the local demo files');
  assert.equal(JSON.parse(cleanedSnapshot.values[archiveKey]).length,JSON.parse(legacyDemo.values[archiveKey]).length);
  assert.ok(!JSON.stringify(JSON.parse(cleanedSnapshot.values[archiveKey])).includes('Demoberg'));
  await contactTab();
  assert.equal(await page.locator('#contactOverview').getByText(/Nola Demoberg/).count(),0);
  // A deliberately changed sample contract or role must not be deleted.
  await page.evaluate(({snapshot,draftKey})=>{
   const draft=JSON.parse(snapshot.values[draftKey]);
   draft.contacts['demo-resident'][0]='Untermieter';
   draft.leases[0].residents[0].role='Untermieter';
   snapshot.values[draftKey]=JSON.stringify(draft);
   localStorage.setItem(NICDemo.store().key,JSON.stringify(snapshot));
  },{snapshot:legacyDemo,draftKey});
  await page.reload();await ready();
  cleaned=await readDraft(page);
  assert.equal(cleaned.contacts['demo-resident'][0],'Untermieter');
  assert.equal(cleaned.leases[0].residents[0].role,'Untermieter');
  await page.evaluate(()=>NICDemo.store().reset());
  await page.reload();await ready();
  // The numbering change migrates the previously shipped seed revision without
  // resetting user edits or the delivery state of existing demo statements.
  const beforeNumbering=await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store(),snapshot=JSON.parse(localStorage.getItem(store.key));
   snapshot.seedAddressRevision=1;
   const draft=JSON.parse(snapshot.values[draftKey]);
   const oldName='WEG Beispielhof Norderstedt';
   draft.objects[2].fields.propertyName=oldName;
   draft.objects[1].fields.propertyName='Eigener Objektname';
   const archive=JSON.parse(snapshot.values[archiveKey]);
   draft.fields={...archive.find(record=>record.objectId==='demo-object-2').editData.fields,objectName:oldName};
   snapshot.values[draftKey]=JSON.stringify(draft);
   for(const record of archive.filter(record=>record.objectId==='demo-object-2')){
    record.objectName=oldName;
    record.editData.fields.objectName=oldName;
    const master=JSON.parse(record.editData.master);
    master[0].fields.propertyName=oldName;
    record.editData.master=JSON.stringify(master);
   }
   snapshot.values[archiveKey]=JSON.stringify(archive);
   localStorage.setItem(store.key,JSON.stringify(snapshot));
   return {generation:snapshot.generation,archiveCount:archive.length};
  },{draftKey,archiveKey});
  await page.reload();await ready();
  let numbered=await readDraft(page);
  assert.equal(numbered.objects[2].fields.propertyName,'WEG Beispielhof 3 Norderstedt');
  assert.equal(numbered.objects[1].fields.propertyName,'Eigener Objektname');
  assert.equal(numbered.fields.objectName,'WEG Beispielhof 3 Norderstedt');
  const numberedArchive=await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store(),snapshot=JSON.parse(localStorage.getItem(store.key));
   return {generation:snapshot.generation,records:JSON.parse(snapshot.values[archiveKey])};
  },{draftKey,archiveKey});
  assert.equal(numberedArchive.generation,beforeNumbering.generation);
  assert.equal(numberedArchive.records.length,beforeNumbering.archiveCount);
  for(const record of numberedArchive.records.filter(record=>record.objectId==='demo-object-2')){
   assert.equal(record.objectName,'WEG Beispielhof 3 Norderstedt');
   assert.equal(record.editData.fields.objectName,record.objectName);
   assert.equal(JSON.parse(record.editData.master)[0].fields.propertyName,record.objectName);
  }
  // An intentional name edit on the third seed is not changed by migration.
  await page.evaluate(key=>{
   const store=window.NICDemo.store(),snapshot=JSON.parse(localStorage.getItem(store.key));
   snapshot.seedAddressRevision=1;
   const draft=JSON.parse(snapshot.values[key]);
   draft.objects[2].fields.propertyName='Eigener Name Norderstedt';
   snapshot.values[key]=JSON.stringify(draft);
   localStorage.setItem(store.key,JSON.stringify(snapshot));
  },draftKey);
  await page.reload();await ready();
  assert.equal((await readDraft(page)).objects[2].fields.propertyName,'Eigener Name Norderstedt');
  // Return to the fresh seed for the remainder of the original regression.
  await page.evaluate(()=>window.NICDemo.store().reset());
  await page.reload();await ready();
  assert.deepEqual(initial.contacts['demo-owner'].slice(5,8),['Fiktiver Vermieterweg 12','20095','Hamburg']);
  assert.deepEqual(initial.contacts['demo-manager'].slice(5,8),['Fiktive Verwaltungsgasse 8','20095','Hamburg']);
  assert.deepEqual(initial.contacts['demo-a'].slice(5,8),['Mustergasse 13','22559','Hamburg']);
  assert.equal(initial.contacts['demo-a'][17],undefined);
  for(const lease of initial.leases){
   if(lease.tenantId!=='demo-a')assert.equal(initial.contacts[lease.tenantId][17],lease.id);
   for(const resident of lease.residents||[])assert.equal(initial.contacts[resident.contactId][17],resident.id);
  }
  assert.equal(initial.rows.length,10);
  assert.ok(initial.rows.some(row=>row[0]==='ruecklage'));
  assert.ok(initial.rows.some(row=>row[0]==='nicht_umlagefaehig'));
  assert.ok(initial.rows.some(row=>row[1][0]==='Hausmeister'&&row[2].length>0));
  assert.equal(initial.objects.length,3);
  assert.equal(initial.units.length,3);
  assert.equal(initial.leases.filter(lease=>lease.unitId===initial.units[2].id).length,2);
  assert.equal(initial.units[1].meters[0].readings.length,2);
  // The object document editor shares the ordinary document UI; demo files never
  // cross object IDs or reach the authenticated document API.
  await page.locator('.tabs > [data-page="objekte"]').click();
  const openDemoObject=async object=>{
   await page.locator('#objectOverview').getByRole('button',{name:object.fields.propertyName+' bearbeiten',exact:true}).click();
   await page.locator('#objectDocumentList').locator('..').locator(':scope > summary').click();
   await page.locator('#objectDocumentUpload').waitFor({state:'visible'});
  };
  await openDemoObject(initial.objects[0]);
  const objectDocumentGroup=page.locator('#objectDocumentList').locator('..');
  const footerDivider=page.locator('#objectEntryBody .foot-actions:has(.editor-footer-symbols)');
  for(const viewport of [{width:1440,height:950},{width:390,height:700}]){
   await page.setViewportSize(viewport);
   assert.equal(await objectDocumentGroup.evaluate(el=>getComputedStyle(el).borderBottomWidth),'0px','No redundant divider below object documents');
   assert.equal(await footerDivider.evaluate(el=>getComputedStyle(el).borderTopWidth),'1px','Editor footer divider stays visible');
   await objectDocumentGroup.locator(':scope > summary').click();
   assert.equal(await objectDocumentGroup.evaluate(el=>getComputedStyle(el).borderBottomWidth),'0px','Collapsed object documents have no redundant divider');
   await objectDocumentGroup.locator(':scope > summary').click();
  }
  await page.setViewportSize({width:1440,height:950});
  await page.locator('#objectDocumentList').getByText('Hier kannst du beispielsweise Energieausweise, Grundrisse oder andere Gebäudeunterlagen hinterlegen.',{exact:true}).waitFor();
  await page.locator('#objectDocumentFile').setInputFiles({name:'energieausweis.txt',mimeType:'text/plain',buffer:Buffer.from('Testdokument')});
  await page.locator('#objectDocumentList').getByRole('button',{name:/energieausweis.txt ·/}).waitFor();
  await openDemoObject(initial.objects[1]);
  await page.locator('#objectDocumentList').getByText('Hier kannst du beispielsweise Energieausweise, Grundrisse oder andere Gebäudeunterlagen hinterlegen.',{exact:true}).waitFor();
  assert.equal(await page.locator('#objectDocumentList').getByText(/energieausweis.txt/).count(),0);
  await openDemoObject(initial.objects[0]);
  await page.locator('#objectDocumentList').getByRole('button',{name:/energieausweis.txt ·/}).waitFor();
  await page.locator('#objectDocumentList').getByRole('button',{name:'energieausweis.txt löschen',exact:true}).click();
  await page.locator('#objectDocumentList').getByText('Hier kannst du beispielsweise Energieausweise, Grundrisse oder andere Gebäudeunterlagen hinterlegen.',{exact:true}).waitFor();
  assert.equal(privateCalls.length,0);
  const calculations=await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store();
   const draft=JSON.parse(store.getItem(draftKey));
   const archive=JSON.parse(store.getItem(archiveKey));
   const api=window.NICProfitability;
   const statuses=draft.objects.map(object=>api.billingYearStatuses({...draft,archive,draft,objectId:object.id,years:[2025]})[2025]);
   const report=api.build({...draft,archive,draft,year:2025,objectId:draft.objects[0].id,asOf:'2025-12-31'});
   return {statuses,rent:report.totals.coldRent,wealth:api.portfolioWealth(report).total};
  },{draftKey,archiveKey});
  assert.deepEqual(calculations.statuses,['Abrechnung erledigt','Abrechnung unvollständig','Abrechnung erledigt']);
  assert.equal(calculations.rent,1020000);
  assert.equal(typeof calculations.wealth,'number');
  // The archived demo tenant PDF must be generated from the same public
  // report renderer and current Admin letter template, not from a static file.
  const outputAttempts=[];page.on('download',()=>outputAttempts.push('download'));page.on('popup',()=>outputAttempts.push('popup'));
  const publicLetterFile=process.env.IMMO_PUBLISHED_LETTER_FILE;
  const publishedLetter=publicLetterFile?JSON.parse(fs.readFileSync(publicLetterFile,'utf8')):
   '<div>Betriebskostenabrechnung {{Abrechnungsjahr}}</div><div>{{Anrede}},</div><div>Aktuelle Admin-Briefvorlage DEMOPRUEFUNG</div><div>{{Abrechnungsergebnis}}</div>';
  await page.evaluate(template=>{
   window.NICSettings.published={settlementLetterDefault:template};
   window.NICSettings.current.access.settlement.download='all';
   window.NICSettings.current.access.settlement.share='all';
   // An older locally edited demo template must not replace the global
   // template on the seeded example archive.
   window.NICDemo.store().setItems({'nic-settlement-letter-format-v1':'<p>Falsche lokale Altvorlage</p>'});
  },publishedLetter);
  const seedArchive=await page.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)),archiveKey);
  const centsValue=value=>Math.round(Number(value.replaceAll('.','').replace(',','.'))*100);
  for(const record of seedArchive){
   const billable=record.editData.rows.filter(row=>row[0]==='umlagefaehig');
   assert.deepEqual([...new Set(billable.map(row=>row[1][1]))].sort(),['Direktzuordnung','MEA','Verbrauch','Wohnfläche','Wohneinheit'].sort());
   for(const [,values] of billable){
    const [,key,total,base,part,amount]=values;
    if(key!=='Direktzuordnung')assert.equal(Math.round(centsValue(total)*Number(part)/Number(base)),centsValue(amount));
   }
   assert.equal(billable.reduce((sum,row)=>sum+centsValue(row[1][5]),0),record.objectId==='demo-object-2'?276000:252000);
  }

  const marker=publicLetterFile?'hiermit erhalten Sie Ihre Betriebskostenabrechnung für den Nutzungszeitraum':'Aktuelle Admin-Briefvorlage DEMOPRUEFUNG';
  await page.locator('.tabs > [data-page="abrechnungen"]').click();
  const archiveYear=page.locator('#archiveFilterJahr');
  // At this desktop viewport the year filter is already visible. The filter toggle only exists visually on phones.
  await archiveYear.waitFor({state:'visible'});
  const assertOutputLocked=async()=>{
   // The demo fixtures are deliberately historical; the default filter rolls over each year.
   await archiveYear.selectOption('2025',{force:true});
   const archived=page.locator('#settlementArchive .settlement-archive-row');
   await archived.first().waitFor();
   const signedIn=await page.evaluate(()=>NICAccess.user?.role||'');
   // Landlord rows additionally offer the following year when no target exists.
   for(const row of await archived.all()){
    const actions=row.locator('.archive-actions > button');
    const eligible=(await row.innerText()).includes('Vermieter gesamt');
    assert.equal(await actions.count(),eligible?8:7);
    assert.equal(await row.locator('.archive-actions > button:visible').count(),eligible?8:7);
    assert.equal(await row.locator('.archive-actions > button[aria-disabled="true"]').count(),signedIn?0:4);
    if(!signedIn)assert.equal(await row.locator('.archive-actions > button:not([aria-disabled="true"]):enabled').count(),eligible?4:3);
   }
   assert.equal(await page.locator('#printPreviewButton').isHidden(),true);
   assert.equal(await page.getByRole('button',{name:'PDF mit Anlagen herunterladen',exact:true}).count(),0);
   const before=outputAttempts.length;
   const archiveBefore=await page.evaluate(key=>NICDemo.store().getItem(key),archiveKey);
   const demoDialog=page.getByRole('dialog',{name:'Demo-Modus',exact:true});
   const verifyDemoDialog=async()=>{
    await demoDialog.waitFor({state:'visible'});
    assert.equal(await demoDialog.getByRole('button',{name:signedIn==='admin'?'Zum Adminportal':signedIn?'Demo-Modus beenden':'Kostenlos registrieren',exact:true}).isVisible(),true);
    assert.equal(await page.locator('dialog.nic-demo-dialog[open]').count(),1,'One shared demo dialog');
    await demoDialog.getByRole('button',{name:'Schließen',exact:true}).click();
    await demoDialog.waitFor({state:'hidden'});
   };
   const blocked=archived.first().locator('.archive-actions > button[aria-disabled="true"]');
   for(const button of await blocked.all()){
    // Real pointer input, despite aria-disabled describing the unavailable action.
    await button.click({force:true});
    await verifyDemoDialog();
   }
   assert.equal(await page.evaluate(key=>NICDemo.store().getItem(key),archiveKey),archiveBefore,'Guest demo actions cannot change delivery status');
   if(signedIn){
     const row=archived.filter({has:page.getByRole('button',{name:'Als versendet markieren',exact:true})}).first();
     const [download]=await Promise.all([page.waitForEvent('download'),row.getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click()]);
     assert.match(download.suggestedFilename(),/\.pdf$/i);
     assert.deepEqual(outputAttempts.splice(before),['download']);
     const [printPopup]=await Promise.all([page.waitForEvent('popup'),row.getByRole('button',{name:'Abrechnung drucken',exact:true}).click()]);
     await printPopup.getByText('PDF öffnen / drucken',{exact:true}).waitFor();
     await printPopup.close();
     assert.deepEqual(outputAttempts.splice(before),['popup']);
     await row.getByRole('button',{name:'Als versendet markieren',exact:true}).click();
     await page.getByRole('button',{name:'Versandmarkierung zurücknehmen'}).first().waitFor();
     await page.getByRole('button',{name:'Versandmarkierung zurücknehmen'}).first().click();
     await row.getByRole('button',{name:'Abrechnung versenden',exact:true}).click();
     const [notice]=await Promise.all([page.waitForEvent('dialog'),page.getByRole('button',{name:'Testversand simulieren'}).click()]);
     assert.match(notice.message(),/Demo-Testversand erfolgreich simuliert/);
     assert.notEqual(await page.evaluate(key=>NICDemo.store().getItem(key),archiveKey),archiveBefore);
     // Restore the fixture so other archive-state tests use the published examples.
     await page.evaluate(({key,value})=>NICDemo.store().setItems({[key]:value}),{key:archiveKey,value:archiveBefore});
     await page.reload();await ready();await page.locator('.tabs > [data-page="abrechnungen"]').click();
     await page.evaluate(()=>{window.NICSettings.current.access.settlement.download='all';window.NICSettings.current.access.settlement.share='all';window.dispatchEvent(new Event('nic-settings-updated'));});
   }
   await page.getByRole('button',{name:'Einstellungen öffnen'}).click();
   const menu=page.locator('.settings-menu');
   const originalSelection=await menu.locator('summary').textContent();
   for(const id of ['datenexport','mailkonfiguration']){
    await menu.locator('summary').click();
    const option=menu.locator('[data-section-option="'+id+'"]');
    assert.equal(await menu.locator('li:not([hidden]) > button:visible').count(),7,'All seven settings options visible');
    if(signedIn){
     assert.equal(await option.getAttribute('aria-disabled'),null);
     await option.click();
     assert.equal(await page.locator('#'+id).isVisible(),true);
     if(id==='datenexport'){
      for(const kind of ['master','archive']){
       const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="'+kind+'"]').click()]);
       assert.match(download.suggestedFilename(),/^Neustart-ImmoCheck_(?:Kontakte-Objekte|Abrechnungsdaten)_\d{4}-\d{2}-\d{2}\.xlsx$/);
      }
      // ZIP path must also work in the isolated demo without a private store.
      await page.locator('[data-export-pdfs="master"]').check();
      const [zip]=await Promise.all([page.waitForEvent('download'),page.locator('[data-export="master"]').click()]);
      assert.match(zip.suggestedFilename(),/^Neustart-ImmoCheck_(?:Kontakte-Objekte|Abrechnungsdaten)-mit-PDF_\d{4}-\d{2}-\d{2}\.zip$/);
      assert.deepEqual(outputAttempts.splice(before),['download','download','download']);
     }else{
      const central=page.locator('#mailkonfiguration [data-central]');
      await central.locator('[data-current-reply-value]').waitFor();
      await central.locator('[data-default-cc]').uncheck();
      assert.equal(await page.evaluate(()=>NICDemo.store().getItem('nic-settlement-default-cc-v1')),'false');
      await central.locator('.mail-reply-settings summary').click();
      assert.equal(await central.locator('[data-mail-address="test"]').isVisible(),true);
      await central.locator('[data-mail-address="test"]').click();
      assert.match(await central.locator('[data-mail-verification-status]').textContent(),/simuliert/);
      if(signedIn==='admin'){
       await central.locator('[data-mail-address="verify"]').click();
       await page.waitForFunction(()=>window.mailConfigRequest?.body?.action==='verify');
       assert.equal(await page.evaluate(()=>window.mailConfigRequest.route),'settlement-mail-address');
      }
     }
    }else{
     assert.equal(await option.getAttribute('aria-disabled'),'true');
     await option.click({force:true});
     await verifyDemoDialog();
     assert.equal(await page.locator('#'+id).isVisible(),false);
     assert.equal(await menu.locator('summary').textContent(),originalSelection,'Restricted settings do not change selection');
     assert.equal(await page.locator('.settings-dialog').isVisible(),true,'Settings remain open after closing the demo dialog');
    }
   }
   if(!signedIn)for(const kind of ['master','archive'])await page.locator('[data-export="'+kind+'"]').evaluate(el=>el.click());
   await page.getByRole('button',{name:'Einstellungen schließen'}).click();
   await page.emulateMedia({media:'print'});
   assert.equal(await page.locator('[data-settlement]').isVisible(),false,'Demo print media cannot expose the workspace');
   await page.emulateMedia({media:'screen'});
   assert.equal(outputAttempts.length,before);
  };
  await assertOutputLocked();

  // The current demo year immediately offers ready tenant statements in both
  // delivery states. The sent examples are seeded, never transmitted.
  await archiveYear.selectOption('2025');
  const statusFilter=page.locator('#archiveFilterStatus');
  await statusFilter.selectOption('Versendet');
  const sentRows=page.locator('#settlementArchive .settlement-archive-row');
  assert.equal(await sentRows.count(),2);
  assert.match(await sentRows.allTextContents().then(text=>text.join(' ')),/Mika Musterufer.*Versendet.*Rika Beispielbach.*Versendet/);
  await statusFilter.selectOption('Nicht versendet');
  const pendingRows=page.locator('#settlementArchive .settlement-archive-row');
  assert.equal(await pendingRows.count(),3);
  assert.match(await pendingRows.allTextContents().then(text=>text.join(' ')),/Jona Beispielfeld.*Nicht versendet/);
  await statusFilter.selectOption('');
  // Search always remains visible, combines with year/object/status and supports
  // several case-insensitive terms (name, object and unit) in any order.
  const archiveSearch=page.locator('#archiveSearch');
  const archiveRows=page.locator('#settlementArchive .settlement-archive-row');
  await archiveSearch.fill('jOnA');
  assert.equal(await archiveRows.count(),1);
  assert.match(await archiveRows.first().innerText(),/Jona Beispielfeld/);
  await archiveSearch.fill('norderstedt WE 3');
  assert.equal(await archiveRows.count(),3);
  await statusFilter.selectOption('Versendet');
  assert.equal(await archiveRows.count(),2);
  await statusFilter.selectOption('');
  await archiveSearch.fill('rika 3 Norderstedt');
  assert.equal(await archiveRows.count(),1);
  await archiveSearch.fill('nicht-vorhandener-suchbegriff');
  assert.equal(await archiveRows.count(),0);
  assert.equal(await page.getByText('Keine passenden Abrechnungen gefunden.',{exact:true}).isVisible(),true);
  await archiveSearch.fill('');
  assert.equal(await archiveRows.count(),5);
  await page.setViewportSize({width:390,height:844});
  const filterToggle=page.locator('.archive-filter-toggle');
  assert.equal(await archiveSearch.isVisible(),true);
  const searchGeometry=await archiveSearch.evaluate(el=>{
   const input=el.getBoundingClientRect(),content=el.closest('#settlementArchiveContent').getBoundingClientRect();
   return {input:input.width,content:content.width,left:input.left,contentLeft:content.left,arrow:getComputedStyle(el.parentElement,'::after').content};
  });
  assert(Math.abs(searchGeometry.input-searchGeometry.content)<1&&Math.abs(searchGeometry.left-searchGeometry.contentLeft)<1,JSON.stringify(searchGeometry));
  assert.equal(searchGeometry.arrow,'none');
  await filterToggle.click();
  assert.equal(await archiveSearch.isVisible(),true);
  await archiveSearch.fill('WE 1');
  assert.equal(await archiveRows.count(),2);
  await archiveSearch.fill('');
  await filterToggle.click();
  await page.setViewportSize({width:1440,height:950});
  assert.deepEqual(privateCalls,[]);
  for(const year of ['2025','2024','2023']){
   const records=seedArchive.filter(record=>record.year===year);
   assert.deepEqual(records.filter(record=>record.leaseId).map(record=>record.tenantName).sort(),
    ['Jona Beispielfeld','Mika Musterufer','Rika Beispielbach']);
   assert.equal(records.filter(record=>!record.leaseId).length,2);
   await archiveYear.selectOption(year);
   const archiveRows=page.locator('#settlementArchive .settlement-archive-row');
   assert.equal(await archiveRows.count(),records.length);
   for(const record of records){
    const label=[record.year,record.objectName,record.unit,record.tenantName].join(' · ');
    assert.ok(record.pdfId,label+' must have a PDF');
    const archiveRow=archiveRows.filter({hasText:label});
    // Exercise every variant in the actual Prüfen + Senden PDF preview.
    await archiveRow.getByRole('button',{name:'Vorschau öffnen'}).click();
    const reportPreview=page.locator('#abrechnungen .settlement-archive').filter({has:page.getByRole('button',{name:'Schließen',exact:true})});
    try { await reportPreview.getByRole('img',{name:/PDF-Seite 2 von/}).waitFor({timeout:30000}); }
    catch(error) {
     console.error('PDF preview failure:',label,await reportPreview.innerText(), 'page errors:',errors);
     throw error;
    }
    const pages=await page.evaluate(async ()=>{
      const pdfjs=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.mjs';
      const pdf=await pdfjs.getDocument({data:Uint8Array.from(window.demoPreviewBytes),isEvalSupported:false}).promise;
      try {
       const pages=[];
       for(let i=1;i<=pdf.numPages;i++){
        const p=await pdf.getPage(i);
        pages.push((await p.getTextContent()).items.map(item=>item.str).join(' ').replace(/\s+/g,' ').trim());
       }
       return pages;
      }finally{await pdf.destroy();}
     });
     assert.ok(pages.every(text=>text.includes('DEMO - NUR VORSCHAU')),label+' must carry a preview watermark on every page');
     await reportPreview.getByRole('button',{name:'Schließen',exact:true}).click();
     const title='Betriebskostenabrechnung '+year;
     const text=pages.join(' ');
     if(record.leaseId){
      assert.ok(pages[0].includes(marker),label+' must start with the Admin letter');
      assert.ok(pages[0].includes('Guten Tag '+record.tenantName),label+' must start with the actual tenant greeting');
      assert.ok(!text.includes('Falsche lokale Altvorlage'),label+' must use the global template');
      assert.ok(pages[1].includes(title),label+' report must follow the letter');
      assert.ok(!pages[1].includes(marker),label+' letter must be on its own first page');
      assert.ok(text.includes(record.tenantName),label+' tenant is missing');
     }else{
      // The internal Vermieter gesamt report is not a letter to a tenant.
      assert.ok(!text.includes(marker),label+' must not contain a tenant letter');
      assert.ok(pages[0].includes(title),label+' must start with the report');
     }
     assert.ok(text.includes('Verbrauch')&&text.includes('Wohnfläche')&&text.includes('MEA')&&text.includes('2.400,00 €'),label+' shows mixed keys and building totals');
     if(year==='2025'&&record.leaseId==='demo-lease-c'){
      assert.match(text,/Ihre Gesamtkosten 1\.380,00 €/);
      assert.match(text,/Ihre Vorauszahlung 1\.320,00 €/);
      assert.match(text,/Ihre Nachzahlung 60,00 €/);
      assert.match(text,/WG-Anteil: 50 %/);
     }
     if(year==='2025'&&record.leaseId==='demo-lease-a'){
      assert.match(text,/Ihre Gesamtkosten 2\.520,00 €/);
      assert.match(text,/Ihre Vorauszahlung 2\.280,00 €/);
      assert.match(text,/Ihre Nachzahlung 240,00 €/);
     }
   }
  }
  assert.deepEqual(await readDraft(page),initial,'Viewing an archive does not overwrite the current demo draft');
  assert.deepEqual(privateCalls,[]);
  await page.evaluate(()=>window.NICSettings.current.access.settlement.download='hidden');

  assert.equal(await page.locator('#printPreviewButton').isHidden(),true);
  await indicator.click();
  const modal=page.getByRole('dialog',{name:'Demo-Modus'});
  assert.equal(await modal.getByRole('button',{name:'Demo-Modus beenden'}).count(),0);
  assert.equal(await modal.getByText('Beispieldateien').count(),0);
  await modal.getByRole('button',{name:'Kostenlos registrieren'}).click();
  assert.equal(await page.evaluate(()=>window.registrationOpened),true);
  await page.evaluate(()=>window.NICSettings.current.access.settlement.download='all');
  await page.setViewportSize({width:390,height:700});
  await indicator.click();
  assert.equal(await modal.getByText('Beispieldateien').count(),0);
  assert.equal(await modal.getByRole('link').count(),0);
  const close=modal.getByRole('button',{name:'Schließen',exact:true});
  assert.equal(await close.locator('svg path').count(),1);
  await assertStaticClose(close);
  await close.click();
  await page.setViewportSize({width:1440,height:950});
  await addContact('Browserdemo');
  const created=Object.entries((await readDraft(page)).contacts).find(([,contact])=>contact[2]==='Browserdemo');
  assert.match(created[0],/^[a-f0-9-]{36}$/);
  await page.reload();
  await ready();
  assert.deepEqual((await readDraft(page)).contacts[created[0]],created[1]);
  const otherTab=await page.context().newPage();
  await otherTab.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}
   :{contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><main id="nicContentView"></main><script defer src="/app.js"></script>'}));
  await otherTab.addInitScript(()=>{window.NICAccess={user:null,enabled:false,init:async()=>false};});
  await otherTab.goto(url);
  await otherTab.locator('#contactOverview').waitFor({state:'attached'});
  await contactTab();
  await page.locator('#contactOverview').getByRole('button',{name:/Nia Browserdemo/}).click();
  assert.equal(await page.locator('#contactDocumentList').locator('..').evaluate(el=>getComputedStyle(el).borderBottomWidth),'1px','Contact documents retain their usual separator');
  await page.locator('#contactDetailPanel .editor-delete').click();
  await page.locator('#contactOverview').getByRole('button',{name:/Nia Browserdemo/}).waitFor({state:'detached'});
  await otherTab.waitForFunction(({draftKey,id})=>window.NICDemo?.active&&
   !JSON.parse(window.NICDemo.store().getItem(draftKey)).contacts[id],{draftKey,id:created[0]});
  await otherTab.close();
  await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store();
   store.setItems({[draftKey]:JSON.stringify({modelVersion:2,contactVersion:1,objects:[],units:[],leases:[],contacts:{},fields:{},rows:[]}),[archiveKey]:'[]'});
  },{draftKey,archiveKey});
  await page.reload();
  await ready();
  assert.equal((await readDraft(page)).objects.length,0);
  await indicator.click();
  await modal.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
  const reset=page.getByRole('dialog',{name:'Demo-Daten zurücksetzen?'});
  await reset.waitFor({state:'visible'});
  assert.equal(await reset.getByText('Persönliche Daten bleiben unverändert.').count(),1);
  assert.equal(await reset.getByRole('button').count(),2);
  await assertStaticClose(reset.getByRole('button',{name:'Schließen',exact:true}));
  await reset.getByRole('button',{name:'Schließen',exact:true}).click();
  assert.equal((await readDraft(page)).objects.length,0);
  await indicator.click();
  await modal.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
  await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),reset.getByRole('button',{name:'Wiederherstellen',exact:true}).click()]);
  await page.waitForFunction(key=>window.NICDemo?.active&&JSON.parse(window.NICDemo.store().getItem(key)).objects.length===3,draftKey);
  await ready();
  assert.deepEqual((await readDraft(page)).objects,initial.objects);
  assert.equal(await page.evaluate(key=>localStorage.getItem(key),draftKey),null);
  assert.deepEqual(privateCalls,[]);
  for(const owner of ['account','admin']){
   const previousDocument=await page.evaluate(()=>performance.timeOrigin);
   await page.evaluate(owner=>{
    sessionStorage.setItem('fixture-owner',owner);
    window.dispatchEvent(new Event('nic-auth-changed'));
   },owner);
   // Both authentication and workspace listeners may reload. Wait for the
   // replacement document instead of the first navigation (which may abort).
   await page.waitForFunction(previous=>performance.timeOrigin!==previous&&window.NICDemo,previousDocument);
   await ready();
   if(owner==='admin'){
    await indicator.waitFor();
    assert.equal(await page.evaluate(()=>window.NICDemo.active),true,'Administrator enters demo without a toggle');
    assert.deepEqual(privateCalls.filter(call=>call.owner==='admin'),[],'Admin entry must not even load a personal settlement state');
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('nic-settlement-demo-v1:active')),null,'No opt-in flag needed for administrators');
    assert.equal(await page.evaluate(()=>NICDemo.testActive),false);
   }else{
    assert.equal(await indicator.count(),0);
    assert.equal(await page.evaluate(()=>window.NICDemo.active),false);
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),page.evaluate(()=>window.NICDemo.change(true))]);
    await indicator.waitFor();
    await ready();
   }
   const calls=privateCalls.length;
   await page.evaluate(()=>{window.NICSettings.current.access.settlement.download='all';window.NICSettings.current.access.settlement.share='all';});
   await page.locator('.tabs > [data-page="abrechnungen"]').click();
   await assertOutputLocked();
   assert.equal((await readDraft(page)).contacts[created[0]],undefined);
   await addContact(owner);
   if(owner==='admin'){
    const snapshot=await page.evaluate(()=>NICDemo.publicationSnapshot());
    const state=JSON.parse(snapshot.values[draftKey]);
    assert(Object.values(state.contacts).some(contact=>contact[2]==='admin'),'Own admin demo edits are included');
    assert(!Object.values(state.contacts).some(contact=>contact[2]==='account'),'Another account demo is not included');
    await page.locator('.tabs > [data-page="objekte"]').click();
    await openDemoObject(state.objects[0]);
    await page.locator('#objectDocumentFile').setInputFiles({name:'admin-test.txt',mimeType:'text/plain',buffer:Buffer.from('Nur lokale Demodatei')});
    await page.locator('#objectDocumentList').getByRole('button',{name:/admin-test.txt ·/}).waitFor();
    assert.equal(privateCalls.length,calls,'Administrator document upload stays local');

   }else{
    await assert.rejects(page.evaluate(()=>NICDemo.publicationSnapshot()),/Administrator-Anmeldung erforderlich/);
   }
   await contactTab();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+owner)}).click();
   await page.locator('#contactDetailPanel .editor-delete').click();
   await page.locator('#contactOverview').getByRole('button',{name:new RegExp('Nia '+owner)}).waitFor({state:'detached'});
   assert.equal(privateCalls.length,calls);
   await indicator.click();
   if(owner==='admin'){
    assert.equal(await modal.getByRole('button',{name:'Demo-Modus beenden'}).count(),1);
    await Promise.all([page.waitForURL('http://localhost/#admin'),modal.getByRole('button',{name:'Zum Adminportal'}).click()]);
    await indicator.waitFor({state:'hidden'});
    await page.goto(url);await indicator.waitFor();await ready();
    assert.equal(await page.evaluate(()=>NICDemo.active),true);
    assert.equal(privateCalls.length,calls,'Return from admin portal remains isolated');
    const beforeReset=await page.evaluate(key=>{
     const store=NICDemo.store(),draft=JSON.parse(store.getItem(key));
     const original=draft.objects[0].fields.propertyName;
     draft.objects[0].fields.propertyName='Administrator Reset-Test';
     store.setItems({[key]:JSON.stringify(draft)});
     return {database:store.database,original,other:localStorage.getItem('nic-settlement-demo-v1:account:account')};
    },draftKey);
    await page.reload();await ready();await indicator.waitFor();
    assert.equal((await readDraft(page)).objects[0].fields.propertyName,'Administrator Reset-Test');
    await indicator.click();await modal.getByRole('button',{name:/Demo-Daten wiederherstellen/}).click();
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),reset.getByRole('button',{name:'Wiederherstellen',exact:true}).click()]);
    await ready();await indicator.waitFor();
    assert.equal((await readDraft(page)).objects[0].fields.propertyName,beforeReset.original);
    assert.notEqual(await page.evaluate(()=>NICDemo.store().database),beforeReset.database,'Reset replaces the admin demo file store');
    assert.equal(await page.evaluate(()=>localStorage.getItem('nic-settlement-demo-v1:account:account')),beforeReset.other,'Other demo remains unchanged');
    assert.equal(privateCalls.length,calls,'Admin demo restoration uses no personal settlement API');
   }else{
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),modal.getByRole('button',{name:'Demo-Modus beenden'}).click()]);
    await ready();
    assert.equal(await indicator.count(),0);
   }
  }
  await page.evaluate(()=>sessionStorage.removeItem('fixture-owner'));
  await page.reload();
  await indicator.waitFor();
  assert.deepEqual(Object.keys((await readDraft(page)).contacts),Object.keys(initial.contacts));
  await page.evaluate(({draftKey,archiveKey})=>{
   const store=window.NICDemo.store(),snapshot=JSON.parse(localStorage.getItem(store.key));
   delete snapshot.seedAddressRevision;
   delete snapshot.seedArchiveRevision;
   delete snapshot.seedAllocationRevision;
   const draft=JSON.parse(snapshot.values[draftKey]);
   draft.objects[0].fields.propertyName='WEG Beispielhof Hamburg-Eimsbüttel';
   draft.objects[0].fields.propertyCity='Hamburg-Eimsbüttel';
   draft.objects[1].fields.propertyName='Mein geänderter Demo-Objektname';
   draft.objects[1].fields.propertyCity='Hamburg-Schnelsen';
   draft.contacts['demo-owner'].length=3;
   draft.contacts['demo-manager'][5]='Eigene Demonstrationsanschrift 9';
   snapshot.values[draftKey]=JSON.stringify(draft);
   let archive=JSON.parse(snapshot.values[archiveKey]);
   for(const record of archive){
    record.editData.rows=record.editData.rows.map(([block,values,flags,timing])=>{
     const wg=record.objectId==='demo-object-2'&&block==='umlagefaehig';
     const weights=timing.wgWeights||(timing.meter&&Object.fromEntries(Object.keys(timing.meter).map(key=>[key,50])));
     return [block,[values[0],'Direktzuordnung','','','',values[5]],flags,{directImported:true,...(wg?{wgWeights:weights}:{})}];
    });
   }
   const modified=archive.find(record=>record.id==='demo-archive-2-2024-demo-lease-c');
   modified.editData.rows[0][1][5]='999,00';
   // Reproduce the original owner-only demo seed on WE 1 in 2025.
   const legacy=archive.find(record=>record.id==='demo-archive-0-2025');
   delete legacy.editData.demoContacts;
   delete legacy.tenantName;
   legacy.pdfId='demo-file-eimsbuettel';
   archive=archive.filter(record=>!['demo-archive-0-2025-demo-lease-a',
    'demo-archive-0-2024-demo-lease-a'].includes(record.id));
   // In the newer seed, an intentionally deleted tenant or edited delivery
   // state must not be reconstructed on refresh.
   const cleared=archive.find(record=>record.id==='demo-archive-2-2025-demo-lease-c');
   cleared.sentAt=null;cleared.sentBy=null;
   const uninitialized=archive.find(record=>record.id==='demo-archive-2-2025-demo-lease-d');
   delete uninitialized.sentAt;delete uninitialized.sentBy;
   const old=archive.find(record=>record.objectId==='demo-object-0');
   old.objectName='WEG Beispielhof Hamburg-Eimsbüttel';
   old.editData.fields.objectName=old.objectName;
   old.editData.fields.objectCity='Hamburg-Eimsbüttel';
   const master=JSON.parse(old.editData.master);master[0].fields.propertyName=old.objectName;master[0].fields.propertyCity='Hamburg-Eimsbüttel';
   old.editData.master=JSON.stringify(master);
   snapshot.values[archiveKey]=JSON.stringify(archive);
   localStorage.setItem(store.key,JSON.stringify(snapshot));
  },{draftKey,archiveKey});
  await page.reload();await ready();
  const migrated=await readDraft(page);
  assert.equal(migrated.objects[0].fields.propertyName,'WEG Beispielhof 1 Hamburg');
  assert.equal(migrated.objects[0].fields.propertyCity,'Hamburg');
  assert.equal(migrated.objects[1].fields.propertyName,'Mein geänderter Demo-Objektname');
  assert.equal(migrated.objects[1].fields.propertyCity,'Hamburg');
  assert.deepEqual(migrated.contacts['demo-owner'].slice(5,8),initial.contacts['demo-owner'].slice(5,8));
  assert.equal(migrated.contacts['demo-manager'][5],'Eigene Demonstrationsanschrift 9');
  const migratedArchive=await page.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)),archiveKey);
  const old=migratedArchive.find(record=>record.objectId==='demo-object-0');
  assert.equal(old.objectName,'WEG Beispielhof 1 Hamburg');
  assert.equal(old.editData.fields.objectCity,'Hamburg');
  assert.equal(JSON.parse(old.editData.master)[0].fields.propertyCity,'Hamburg');
  const restoredOwner=migratedArchive.find(record=>record.id==='demo-archive-0-2025');
  assert.equal(restoredOwner.pdfId,'demo-file-owner-0-2025');
  assert.equal(restoredOwner.tenantName,'Vermieter gesamt');
  const restoredTenant=migratedArchive.find(record=>record.id==='demo-archive-0-2025-demo-lease-a');
  assert.equal(restoredTenant.tenantName,'Jona Beispielfeld');
  assert.equal(restoredTenant.pdfId,'demo-file-tenant-demo-lease-a-2025');
  assert.ok(!migratedArchive.some(record=>record.id==='demo-archive-0-2024-demo-lease-a'),'New seed deletion survives migration');
  assert.equal(migratedArchive.find(record=>record.id==='demo-archive-2-2025-demo-lease-c').sentAt,null,'Explicit delivery reset is preserved');
  assert.equal(migratedArchive.find(record=>record.id==='demo-archive-2-2025-demo-lease-d').sentBy,'demo');
  assert.equal(migratedArchive.find(record=>record.id==='demo-archive-2-2025-demo-lease-c').editData.rows[1][1][1],'Verbrauch');
  assert.equal(migratedArchive.find(record=>record.id==='demo-archive-2-2024-demo-lease-c').editData.rows[0][1][5],'999,00');
  assert.equal(migratedArchive.find(record=>record.id==='demo-archive-2-2024-demo-lease-c').editData.rows[1][1][1],'Direktzuordnung');

  await page.locator('.tabs > [data-page="abrechnungen"]').click();
  await page.locator('#archiveFilterJahr').selectOption('2025');
  await page.locator('#settlementArchive .settlement-archive-row').filter({hasText:'Jona Beispielfeld'})
   .getByRole('button',{name:'Vorschau öffnen'}).click();
  const recoveredPreview=page.locator('#abrechnungen .settlement-archive').filter({has:page.getByRole('button',{name:'Schließen',exact:true})});
  await recoveredPreview.getByRole('img',{name:/PDF-Seite 2 von/}).waitFor({timeout:30000});
  await recoveredPreview.getByRole('button',{name:'Schließen',exact:true}).click();
  await page.reload();await ready();
  assert.deepEqual(await page.evaluate(key=>JSON.parse(window.NICDemo.store().getItem(key)),archiveKey),migratedArchive,'Archive migration is idempotent');
  await page.goto(url.replace('manuell','upload'));
  await ready();
  await page.locator('#wegUploadInput').setInputFiles('scripts/fixtures/demo-hausgeld-heizkosten.pdf');
  await page.waitForFunction(key=>{
    const draft=JSON.parse(window.NICDemo.store().getItem(key));
    return draft.ocrImportAudit?.rawText?.includes('Heizkostenabrechnung') && draft.ocrImportAudit.imported>=4;
  },draftKey,{timeout:15000});
  const imported=await readDraft(page);
  assert.equal(await page.getByRole('button',{name:'Importprotokoll herunterladen',exact:true}).count(),0);
  assert.deepEqual(outputAttempts,[],'No unauthorized guest, registered or admin demo output');
  assert.deepEqual(privateCalls.filter(call=>call.owner==='admin'),[],'No personal API call for an administrator');

  assert.match(imported.ocrImportAudit.rawText,/1\.020,00/);
  assert.deepEqual(errors,[]);
  console.log('Demo-Start, Kontakte, persistentes Löschen, Reset, Kontowechsel, Admin und Funktionssperren geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
