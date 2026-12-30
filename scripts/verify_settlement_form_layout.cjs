'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium,webkit,devices}=require('playwright');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(name=>fs.readFileSync('assets/'+name,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const css=['immocheck-brand-theme.css','homepage.css','desktop-density.css'].map(name=>fs.readFileSync('assets/'+name,'utf8')).join('\n');
const pageUrl='http://localhost/nebenkostenabrechnung/?modus=manuell';
const viewports=[{width:768,height:1024},{width:820,height:1180},{width:1024,height:768},{width:1180,height:820},{width:1440,height:900},{width:390,height:844},{width:320,height:660}];
const draftKey='nic-settlement-draft-v1';

async function measure(scope,context){
 const result=await scope.evaluate(scope=>{
  const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.getBoundingClientRect().width>0&&!e.closest('details:not([open])');
  const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
  const within=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1;
  const fields=[...scope.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=radio],[type=file],[type=color]),select,textarea')].filter(e=>visible(e)&&!e.hidden);
  const issue=[];
  const controlHeights=[];
  const dialog=scope.closest('dialog');
  for(const field of fields){
   const b=box(field),label=field.closest('.field'),wrapper=field.closest('.input-with-unit,.property-financing-amount,.meter-reading-value');
   const key=field.id||field.name||field.type;
   if(label&&visible(label)&&!within(b,box(label)))issue.push(key+': outside label');
   if(wrapper&&visible(wrapper)&&!within(b,box(wrapper)))issue.push(key+': outside unit wrapper');
   if(!within(b,box(scope)))issue.push(key+': outside form');
   if(dialog&&!within(b,box(dialog)))issue.push(key+': outside dialog');
   if(b.width<40||b.height<28)issue.push(key+': impractically small');
   if(label&&field.tagName!=='TEXTAREA')controlHeights.push({field,key,box:b,label});
   if(label){
    const captions=[...label.children].filter(c=>c.matches('span,label')&&visible(c)&&!c.contains(field));
    for(const caption of captions){
     const c=box(caption);
     if(!within(c,box(label)))issue.push(key+': label extends beyond column');
    }
   }
  }
  for(const [i,a] of fields.entries()){
   const x=box(a);
   for(const b of fields.slice(i+1)){
    const y=box(b);
    if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)
     issue.push((a.id||a.name||a.type)+' overlaps '+(b.id||b.name||b.type));
   }
  }
  if(scope.closest('.lease-editor-dialog')){
   for(const legend of scope.querySelectorAll('fieldset > legend')){
    if(visible(legend)&&!within(box(legend),box(legend.parentElement)))issue.push(legend.textContent+': legend outside fieldset');
   }
   for(const [i,a] of controlHeights.entries())for(const b of controlHeights.slice(i+1)){
    if(a.label.parentElement!==b.label.parentElement)continue;
    const ar=box(a.label),br=box(b.label);
    // Compare controls in columns of the same row, even when one label wraps.
    const sameRow=Math.min(ar.bottom,br.bottom)-Math.max(ar.top,br.top)>1&&Math.min(ar.right,br.right)-Math.max(ar.left,br.left)<=1;
    if(sameRow&&(Math.abs(a.box.top-b.box.top)>1||Math.abs(a.box.height-b.box.height)>1||Math.abs(a.box.width-b.box.width)>1))
     issue.push(a.key+' / '+b.key+': unequal control geometry in one grid row');
   }
  }
  return {count:fields.length,issue,scopeOverflow:dialog?0:scope.scrollWidth-scope.clientWidth,dialogOverflow:dialog?dialog.scrollWidth-dialog.clientWidth:0};
 });
 assert.ok(result.count>0,context+' no visible fields');
 assert.deepEqual(result.issue,[],context+': '+JSON.stringify(result));
 assert.ok(result.scopeOverflow<=1&&result.dialogOverflow<=1,context+' horizontal overflow '+JSON.stringify(result));
}
(async()=>{
 const webkitMode=process.env.TEST_WEBKIT==='1';
 const browser=await (webkitMode?webkit:chromium).launch({headless:true,...(webkitMode?{}:{executablePath:process.env.IMMO_CHROMIUM,args:['--no-sandbox']})});
 try{
 for(const viewport of viewports){
  const context=await browser.newContext({...((viewport.width<1100)?devices[viewport.width<700?'iPhone 13':'iPad (gen 7)']:{}),viewport});
  const page=await context.newPage();page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
   ?{contentType:'text/javascript',body:source}
   :{contentType:'text/html',body:'<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+'</style><body class="nic-content-active"><main id="nicContentView" class="nic-content-card"></main><script src="/app.js"></script></html>'}));
  await page.addInitScript(()=>{
   window.NICAccess={enabled:true,user:null,init:async()=>true,refresh:async()=>true};
   window.NICSettings={current:{access:{settlement:{objectHeating:'all',unitHeating:'all',objectMeters:'all',unitMeters:'all'}}}};
  });
  await page.goto(pageUrl,{waitUntil:'domcontentloaded',timeout:45000});
  await page.locator('#contactOverview').waitFor({state:'attached'});
  assert.equal(await page.evaluate(()=>window.NICDemo.active),true);
  const label=viewport.width+'×'+viewport.height;
  const nav=async id=>page.locator('.tabs > [data-page="'+id+'"]').evaluate(el=>el.click());
  await nav('objekte');
  await page.locator('#objectOverview [data-object-id="demo-object-0"]').click();
  const object=page.locator('#objectEntryBody');
  await measure(object,label+' Objekt');
  const objName=page.locator('#propertyName');const name=await objName.inputValue();await objName.fill(name+' Layout');await objName.fill(name);
  // Actual heating and meter entry points.
  const objectHeader=page.locator('#objectDetailPanel');
  const heating=objectHeader.locator('[data-settlement-feature=objectHeating]');
  await heating.click();
  let dialog=page.locator('dialog[open]');
  await measure(dialog.locator('.meter-form'),label+' Objektheizung');
  await dialog.getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  const meters=objectHeader.locator('[data-settlement-feature=objectMeters]');
  await meters.click();dialog=page.locator('dialog[open]');
  await dialog.getByRole('button',{name:/Zähler hinzufügen/}).click();
  await measure(dialog.locator('.meter-form'),label+' Objektzähler');
  await dialog.getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  // Close the parent meter list if still open.
  if(await page.locator('dialog[open]').count())await page.locator('dialog[open]').getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  await nav('einheiten');
  const unitButton=page.locator('#einheiten').getByRole('button',{name:'WE 1 bearbeiten',exact:true});
  await unitButton.evaluate(button=>{const details=button.closest('details');if(details)details.open=true;});
  await unitButton.click();
  const unit=page.locator('#unitEntryBody');await measure(unit,label+' Einheit');
  const unitHeader=page.locator('#unitEntryCard');
  await unitHeader.locator('[data-settlement-feature=unitHeating]').click();
  dialog=page.locator('dialog[open]');await measure(dialog.locator('.meter-form'),label+' Einheitenheizung');
  await dialog.getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  await unitHeader.locator('[data-settlement-feature=unitMeters]').click();
  dialog=page.locator('dialog[open]');await dialog.getByRole('button',{name:/Zähler hinzufügen/}).click();
  await measure(dialog.locator('.meter-form'),label+' Einheitenzähler');
  await dialog.getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  if(await page.locator('dialog[open]').count())await page.locator('dialog[open]').getByRole('button',{name:'Schließen',exact:true}).evaluate(el=>el.click());
  const lease=page.locator('.unit-lease-editor');await lease.locator('summary').click();await measure(lease,label+' Mieterwechsel');
  const currentTenant=lease.locator('select').first();
  const tenantChoice=await currentTenant.evaluate(el=>({value:el.value,text:el.selectedOptions[0].textContent,overflow:el.closest('label').scrollWidth-el.closest('label').clientWidth}));
  assert.ok(tenantChoice.value&&tenantChoice.text.includes(' · '),label+' complete selected lease retained');
  assert.ok(tenantChoice.overflow<=1,label+' native selected option must not overflow');
  await lease.locator('[data-lease-edit-id]').first().click();
  dialog=page.locator('.lease-editor-dialog[open]');await measure(dialog.locator('form'),label+' Mietverhältnis');
  const costLayout=await dialog.locator('#leaseCostMode').evaluate(select=>{
   const form=select.closest('form');
   const deposit=[...form.querySelectorAll(':scope > label.field')].find(label=>label.textContent.includes('Mietkaution')).querySelector('input');
   const a=deposit.getBoundingClientRect(),b=select.getBoundingClientRect();
   const heading=select.closest('.field').querySelector('.contact-role-heading');
   const info=heading.querySelector('button').getBoundingClientRect(),caption=heading.querySelector('label').getBoundingClientRect();
   return {sameRow:Math.abs(a.top-b.top)<=1,right:b.left>=a.right-1,equalWidth:Math.abs(a.width-b.width)<=1,equalHeight:Math.abs(a.height-b.height)<=1,below:b.top>=a.bottom-1,infoRight:info.left>=caption.right-1};
  });
  assert.equal(costLayout.infoRight,true,label+' operating-cost information to the right of caption');
  if(viewport.width>=701)assert.ok(costLayout.sameRow&&costLayout.right&&costLayout.equalWidth&&costLayout.equalHeight,label+' operating-cost dropdown next to deposit: '+JSON.stringify(costLayout));
  else assert.ok(costLayout.below,label+' operating-cost dropdown below deposit on phone');
  const terms=dialog.locator('form > div.full > fieldset.form-grid').first();
  const columns=await terms.evaluate(el=>new Set([...el.querySelectorAll(':scope > .field:not([hidden])')].map(field=>Math.round(field.getBoundingClientRect().left))).size);
  assert.equal(columns,viewport.width<=700?1:viewport.width<1180?2:4,label+' responsive rent-condition columns');
  assert.equal(await dialog.locator('input[type=date]').first().evaluate(el=>getComputedStyle(el).appearance),'none',label+' native WebKit date intrinsic sizing');
  const dates=dialog.locator('form > label input[type=date]');
  const starts=await dates.first().inputValue();assert.match(starts,/^\d{4}-\d{2}-\d{2}$/);
  const rent=dialog.locator('[name=coldRent]').first();
  await rent.fill(await rent.getAttribute('type')==='number'?'825.42':'825,42');
  const date=dialog.locator('[name=validFrom]').first(),value=await date.inputValue();await date.fill(value);
  // Persist one edited field to confirm wrappers/format do not block editing.
  const id=await lease.locator('[data-lease-edit-id]').first().getAttribute('data-lease-edit-id');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  const stored=await page.evaluate(({key,id})=>JSON.parse(window.NICDemo.store().getItem(key)).leases.find(l=>l.id===id),{key:draftKey,id});
  assert.equal(Number(String(stored.periods[0].coldRent).replace(',','.')),825.42,label+' lease value saved');
  assert.equal(stored.periods[0].validFrom,value);
  assert.deepEqual(errors,[]);
  console.log((webkitMode?'WebKit':'Chromium')+' '+label+': object, unit, lease, heating/meter fields contained; edit persisted.');
  await context.close();
 }
 }finally{await browser.close();}
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
