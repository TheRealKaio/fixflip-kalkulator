'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=require('./read-settlement-source.cjs')();
const key='nic-settlement-heating-catalog-v1';
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const html='<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script></html>';
const database=new Map();
let failWrite=false;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  async function setup({width=1440,height=1100,owner=null,guestCatalog=null}={}){
   const page=await browser.newPage({viewport:{width,height}});
   page.setDefaultTimeout(10000);
   const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
   page.on('dialog',dialog=>dialog.accept());
   await page.route('http://localhost/**',route=>{
    const url=route.request().url();
    if(url.endsWith('/checkbox.css'))return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
    return route.fulfill(url.endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:html});
   });
   // This suite tests the heat/meter catalog and editors, not access denial.
   // Explicitly enable these tools for both guests and users of the fixture.
   await page.addInitScript(()=>{window.NICSettings={current:{access:{settlement:{objectHeating:'all',unitHeating:'all',objectMeters:'all',unitMeters:'all'}}}};});
   if(guestCatalog){
    await page.addInitScript(({key,catalog})=>localStorage.setItem(key,JSON.stringify(catalog)),{key,catalog:guestCatalog});
   }
   if(owner){
    await page.exposeFunction('fixtureMigrate',async(kind,action,payload,id)=>{
     assert.equal(kind,'migration');assert.equal(action,'migrate');assert.equal(payload.owner,undefined);
     assert(!database.has(id));assert.equal(payload.documents.length,0);
     database.set(id,{payload:{values:payload.values},revision:1});return {ok:true,revision:1};
    });
    await page.exposeFunction('fixtureTransport',async (namespace,payload,revision,id)=>{
     assert.equal(namespace,'settlement-state');
     const current=database.get(id)||{payload:null,revision:0};
     if(payload===undefined||payload===null)return current;
     if(failWrite){failWrite=false;throw Error('Network unavailable');}
     assert.equal(revision,current.revision);
     database.set(id,{payload:JSON.parse(JSON.stringify(payload)),revision:revision+1});
     return {ok:true,revision:revision+1};
    });
    await page.addInitScript(id=>{
     window.NICAccess={enabled:true,user:{id},init:async()=>true,refresh:async()=>true,
      privateData:(...args)=>window.fixtureTransport(...args),
      privateDocuments:(...args)=>window.fixtureMigrate(...args,id)};
    },owner);
   }
   await page.goto(url);await page.locator('.settings-gear').waitFor();
   return {page,errors};
  }
  async function openSettings(page){
   await page.locator('.settings-gear').click();
   const close=page.locator('.settings-close');
   const closeStyle=()=>close.evaluate(el=>{
    const button=getComputedStyle(el),icon=getComputedStyle(el.firstElementChild);
    return {button:button.textDecorationLine,icon:icon.textDecorationLine,color:icon.color,border:button.borderTopWidth,background:button.backgroundColor,outline:icon.outlineStyle,buttonOutline:button.outlineStyle,weight:icon.fontWeight};
   });
   assert.deepEqual(await closeStyle(),{button:'none',icon:'none',color:'rgb(0, 0, 0)',border:'0px',background:'rgba(0, 0, 0, 0)',outline:'none',buttonOutline:'none',weight:'650'},'Plain black close icon immediately after opening the settings');
   await page.keyboard.press('Tab');
   assert.equal(await close.evaluate(el=>el.matches(':focus-visible')),true,'Close action can still be focused by keyboard');
   assert.deepEqual(await closeStyle(),{button:'none',icon:'none',color:'rgb(0, 0, 0)',border:'0px',background:'rgba(0, 0, 0, 0)',outline:'none',buttonOutline:'none',weight:'900'},'Keyboard focus strengthens the glyph without a frame or underline');
   await page.locator('.settings-menu > summary').click();
   await page.locator('[data-section-option="heizen-warmwasser"]').click();
   await page.locator('#heizen-warmwasser').waitFor();
  }
  const screenshot=async(page,name)=>{
   if(!process.env.NIC_SCREENSHOT_DIR)return;
   fs.mkdirSync(process.env.NIC_SCREENSHOT_DIR,{recursive:true});
   await page.screenshot({path:path.join(process.env.NIC_SCREENSHOT_DIR,name),animations:'disabled'});
  };
  const {page,errors}=await setup();
  await openSettings(page);
  assert.deepEqual(await page.locator('.settings-menu [data-section-option]').evaluateAll(nodes=>nodes.map(n=>n.textContent.trim())),
   ['1. Verteilerschlüssel','2. Verteilerschlüssel-Zuordnung','3. Heizen und Warmwasser','4. Vorlagen','5. Logo','6. Datenexport','7. E-Mail-Konfiguration']);
  assert.equal(await page.locator('.heating-row').count(),7);
  await screenshot(page,'Heizen-Desktop.png');
  await page.getByRole('tab',{name:'Warmwasser'}).click();assert.equal(await page.locator('.heating-row').count(),5);
  await page.getByRole('tab',{name:'Zählerarten'}).click();assert.equal(await page.locator('.heating-row').count(),6);
  assert.match(await page.locator('[data-record-id="meter-allocator"]').innerText(),/Einheiten/);
  await page.getByRole('button',{name:'+ Eintrag hinzufügen'}).click();
  await page.locator('.heating-new').getByLabel('Bezeichnung').fill('Solarzähler');
  await page.locator('.heating-new').getByLabel('Maßeinheiten, durch Komma getrennt').fill('kWh, MWh');
  await page.locator('.heating-new').getByRole('button',{name:'Hinzufügen'}).click();
  assert.equal(await page.locator('.heating-row').count(),7);
  await page.locator('[data-record-id="meter-cold-water"] input[type=text]').fill('Kaltwasser im Haus');
  await page.locator('[data-record-id="meter-gas"] input[type=checkbox]').uncheck();
  await page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  let catalog=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  const custom=catalog.meters.at(-1).id;
  assert.equal(catalog.meters[0].label,'Kaltwasser im Haus');assert.equal(catalog.meters[4].active,false);
  await page.reload();await openSettings(page);
  await page.getByRole('tab',{name:'Zählerarten'}).click();
  assert.equal(await page.locator('[data-record-id="meter-cold-water"] input[type=text]').inputValue(),'Kaltwasser im Haus');
  await page.getByRole('button',{name:'Vorlage auf Standard zurücksetzen'}).click();
  await page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  catalog=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(catalog.meters.at(-1).id,custom);assert.equal(catalog.meters.at(-1).active,false);
  await page.locator('.settings-close').click();
  assert.deepEqual(errors,[]);
  await page.close();

  const mobile=await setup({width:390,height:844});
  await openSettings(mobile.page);
  await screenshot(mobile.page,'Heizen-Smartphone.png');
  for(const width of [320,390,768,1024]){
   await mobile.page.setViewportSize({width,height:844});
   for(const name of ['Heizarten','Warmwasser','Zählerarten']){
    await mobile.page.getByRole('tab',{name}).click();
    const tabSize=await mobile.page.locator('.heating-tabs').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,children:[...el.children].map(c=>[c.clientWidth,c.scrollWidth,getComputedStyle(c).fontSize])}));
    assert(tabSize.scroll<=tabSize.width+1,'tab overflow '+width+' '+JSON.stringify(tabSize));
    assert(await mobile.page.locator('.heating-catalog').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'card overflow '+width);
   }
  }
  await mobile.page.setViewportSize({width:390,height:844});
  await mobile.page.locator('.settings-close').click();
  await mobile.page.evaluate(()=>localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({
   modelVersion:2,objects:[{id:'o',fields:{propertyName:'Musterobjekt',propertyUnits:'1'}}],
   units:[{id:'u',objectId:'o',name:'Wohnung 1'}],leases:[],contacts:[]
  })));
  await mobile.page.reload();
async function openPropertyView(page,name){
 const active=page.locator('.shell > .page.active');
 const current=await active.getAttribute('id');
 if(current!=='objekte'&&current!=='einheiten'){
  const menu=page.locator('.settlement-page-menu');
  if(await menu.isVisible()){await menu.locator('summary').click();await menu.locator('[data-section-option="objekte"]').click();}
  else await page.locator('.tabs > [data-page="objekte"]').click();
 }
 if(await active.getAttribute('id')!==name)await active.locator('.immobilien-view-switch').getByRole('button',{name:name==='objekte'?'Objekte':'Einheiten',exact:true}).click();
 assert.equal(await active.getAttribute('id'),name);
}
  await openPropertyView(mobile.page,'objekte');
  await mobile.page.locator('#objectOverview').getByRole('button',{name:'Musterobjekt bearbeiten'}).click();
  const draftBefore=await mobile.page.evaluate(()=>localStorage.getItem('nic-settlement-draft-v1'));
  const footer=mobile.page.locator('#objectDetailPanel .foot-actions');
  assert.equal(await footer.locator('.editor-preparation-button').count(),0);
  assert.equal(await footer.locator('.editor-delete').isVisible(),true);
  const checkFooter=async (el,mobileLayout,label,stacked=false)=>{
   const boxes=await el.evaluate(footer=>{
    const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const card=footer.closest('article'),heading=card.querySelector(':scope > :is(.split,.entry-heading)');
    const actions=heading.querySelector('.editor-preparation-actions'),toggle=heading.querySelector('.entry-toggle');
    const buttons=[...actions.querySelectorAll('button')].map(button=>({
     button:rect(button),icon:rect(button.querySelector('svg')),caption:getComputedStyle(button.querySelector('span')).display
    }));
    const title=heading.firstElementChild;
    return {footer:rect(footer),remove:rect(footer.querySelector('.editor-delete')),actions:rect(actions),
     title:rect(title),titleOverflow:title.scrollWidth-title.clientWidth,
     heading:rect(heading),toggle:rect(toggle),buttons,save:rect(footer.querySelector(':scope > .btn')),
     header:rect(footer.getRootNode().getElementById(card.id==='objectDetailPanel'?'addObject':'addUnit'))};
   });
   const {footer:f,remove:r,actions:a,save:b,heading:h,toggle:t,buttons}=boxes;
   assert.equal(buttons.length,4,label+' action count');
   assert(a.width>0&&a.left>=h.left-1&&a.right<=h.right+1,label+' actions inside header '+JSON.stringify(boxes));
   if(t.top<a.bottom&&t.bottom>a.top){
    assert(t.left-a.right>=(mobileLayout?12:22)-1,label+' Abstand zum Aufklappen '+JSON.stringify(boxes));
   }
   assert(boxes.titleOverflow<=1,label+' title overflow '+JSON.stringify(boxes));
   assert(a.right<=t.left+1||a.top>=t.bottom-1,label+' toggle overlap '+JSON.stringify(boxes));
   for(const [i,item] of buttons.entries()){
    assert(Math.abs(item.icon.width-22)<1&&Math.abs(item.icon.height-22)<1,label+' icon size '+JSON.stringify(item));
    assert(item.button.width>=44&&item.button.height>=44,label+' touch target '+JSON.stringify(item));
    assert.equal(item.caption==='none',mobileLayout,label+' caption visibility');
    if(i)assert(item.button.left>=buttons[i-1].button.right-1,label+' action overlap '+JSON.stringify(boxes));
   }
   assert(Math.abs(r.left-f.left)<2,label+' delete left '+JSON.stringify(boxes));
   if(mobileLayout){
    assert(Math.abs(b.left-f.left)<2&&Math.abs(b.right-f.right)<2,label+' save width '+JSON.stringify(boxes));
    assert(b.top>=r.bottom,label+' save row '+JSON.stringify(boxes));
   }else{
    assert(Math.abs(b.right-f.right)<2,label+' save right '+JSON.stringify(boxes));
    assert(Math.abs(b.width-boxes.header.width)<2,label+' save standard width '+JSON.stringify(boxes));
   }
  };
  const checkWideEditor=async(el,label)=>{
   const state=await el.evaluate(footer=>{
    const card=footer.closest('article'),grid=card.parentElement,form=card.querySelector('.form-grid');
    const bounds=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};};
    return {card:bounds(card),grid:bounds(grid),form:bounds(form),fields:[...form.children].filter(n=>n.matches('.field')).map(bounds)};
   });
   assert(Math.abs(state.card.width-state.grid.width)<2,label+' editor width '+JSON.stringify(state));
   assert(Math.abs(state.form.width-state.fields[0].width)<2,label+' name field width '+JSON.stringify(state));
  };
  await checkFooter(footer,true,'object 390');
  await mobile.page.locator('#objectDetailPanel > .split').scrollIntoViewIfNeeded();await screenshot(mobile.page,'Objekt-Symbole.png');
  await mobile.page.locator('#objectDetailPanel > .split').getByRole('button',{name:/Finanzierung/}).waitFor();
  await mobile.page.locator('.settings-gear').click();
  await mobile.page.locator('.settings-menu > summary').click();
  await mobile.page.locator('[data-section-option="schluessel"]').click();
  await mobile.page.locator('#keyObjectSelect').selectOption('o');
  await mobile.page.locator('.allocation-mapping-group').first().waitFor();
  await mobile.page.locator('.settings-close').click();
  await openPropertyView(mobile.page,'einheiten');
  await mobile.page.locator('.unit-building-group').getByRole('button',{name:'Wohnung 1 bearbeiten',exact:true}).click();
  const unitFooter=mobile.page.locator('#unitEntryCard .foot-actions');
  assert.equal(await mobile.page.locator('#unitEntryCard .entry-heading .editor-preparation-button').count(),4);
  await checkFooter(unitFooter,true,'unit 390');
  await mobile.page.locator('#unitEntryCard > .entry-heading').scrollIntoViewIfNeeded();await screenshot(mobile.page,'Einheit-Symbole.png');
  const meterButton=mobile.page.locator('#unitEntryCard .entry-heading').getByRole('button',{name:'Zählerverwaltung für die Einheit'});
  const meterDialog=mobile.page.getByRole('dialog',{name:'Einheitenzähler erfassen'});
  await mobile.page.evaluate(()=>{NICSettings.current.access.settlement.unitMeters='users';window.dispatchEvent(new Event('nic-settings-updated'));});
  assert.equal(await meterButton.isVisible(),true,'Restricted meter editor remains visible');
  assert.equal(await meterButton.getAttribute('aria-disabled'),'true','Guest cannot use user-only meter editor');
  await meterButton.evaluate(button=>button.click());
  assert.equal(await meterDialog.isVisible(),false,'Restricted guest click cannot open meter editor');
  await mobile.page.evaluate(()=>{NICSettings.current.access.settlement.unitMeters='all';window.dispatchEvent(new Event('nic-settings-updated'));});
  assert.equal(await meterButton.getAttribute('aria-disabled'),null,'Explicit permission re-enables the same control');
  await meterButton.click();
  await meterDialog.waitFor({state:'visible'});
  await meterDialog.getByRole('button',{name:'Schließen',exact:true}).click();
  await meterDialog.waitFor({state:'hidden'});
  await mobile.page.locator('#unitEntryCard .entry-heading').getByRole('button',{name:/Finanzierung/}).waitFor();
  assert.equal(await mobile.page.evaluate(()=>localStorage.getItem('nic-settlement-draft-v1')),draftBefore,'Preparation changed master data');
  async function navigateArea(name){await openPropertyView(mobile.page,name);}
  for(const [width,height,isMobile,stacked=false] of [[320,740,true],[700,900,true],[568,320,false,true],[690,390,false],[701,900,false],[768,1024,false],[1024,768,false],[1440,1000,false],[1920,1080,false]]){
   await mobile.page.setViewportSize({width,height});
   await navigateArea('objekte');
   if(!await footer.isVisible())await mobile.page.locator('#objectOverview').getByRole('button',{name:'Musterobjekt bearbeiten'}).click();
   await checkFooter(footer,isMobile,'object '+width,stacked);
   if(!isMobile)await checkWideEditor(footer,'object '+width);
   if(width===1440){await mobile.page.locator('#objectDetailPanel > .split').scrollIntoViewIfNeeded();await screenshot(mobile.page,'Objekt-Desktop.png');}
   await navigateArea('einheiten');
   await checkFooter(unitFooter,isMobile,'unit '+width,stacked);
   if(!isMobile)await checkWideEditor(unitFooter,'unit '+width);
   if(width===1440){await mobile.page.locator('#unitEntryCard > .entry-heading').scrollIntoViewIfNeeded();await screenshot(mobile.page,'Einheit-Desktop.png');}
  }
  const unitFilter=mobile.page.locator('.unit-master-selectors .master-picker-input');
  assert.equal(await unitFilter.count(),1);
  await mobile.page.locator('#unitEntryToggle').click();
  const unitOverview=mobile.page.locator('.unit-building-group');
  assert.equal(await unitOverview.evaluate(el=>el.open),true);
  assert.equal(await unitOverview.locator('summary').isVisible(),false);
  assert.equal(await unitOverview.locator('.immobilien-unit-context').textContent(),'Musterobjekt');
  assert.equal(await mobile.page.locator('#unitEntryCard').isVisible(),false);
  await unitOverview.getByRole('button',{name:'Wohnung 1 bearbeiten'}).click();
  assert.equal(await unitFooter.isVisible(),true);
  await mobile.page.locator('#unitEntryToggle').click();
  assert.equal(await unitFooter.isVisible(),false);
  await navigateArea('objekte');
  const objectOverview=mobile.page.locator('.object-overview-group');
  assert.equal(await objectOverview.isVisible(),true,'Object overview remains available');
  assert.equal(await objectOverview.locator('summary').count(),0);
  if(await footer.isVisible())await mobile.page.locator('#closeObjectDetail').click();
  assert.equal(await objectOverview.isVisible(),true,'Object overview remains visible when editor closes');
  await objectOverview.getByRole('button',{name:'Musterobjekt bearbeiten'}).click();
  assert.ok(await mobile.page.locator('#objectDetailPanel').evaluate(el=>!!(el.compareDocumentPosition(el.parentElement.querySelector('.object-overview-group'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  assert.ok(await mobile.page.locator('#unitEntryCard').evaluate(el=>!!(el.compareDocumentPosition(el.parentElement.querySelector('.unit-overview-column'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  await mobile.page.locator('#addObject').click();
  assert.equal(await footer.locator('.editor-footer-symbols').isVisible(),false);
  assert.equal(await mobile.page.locator('#objectDetailPanel .editor-preparation-actions').isVisible(),true);
  assert.equal(await footer.locator('#saveProperty').isVisible(),true);
  await navigateArea('einheiten');
  await mobile.page.locator('#addUnit').click();
  assert.equal(await unitFooter.locator('.editor-footer-symbols').isVisible(),false);
  assert.equal(await mobile.page.locator('#unitEntryCard .editor-preparation-actions').isVisible(),true);
  assert.equal(await unitFooter.locator('#saveUnit').isVisible(),true);
  assert.deepEqual(mobile.errors,[]);await mobile.page.close();

  const many=await setup();
  await many.page.evaluate(()=>{
   const objects=Array.from({length:12},(_,i)=>({id:'o'+i,fields:{propertyName:'WEG Haus '+(i+1)}}));
   const units=objects.flatMap(o=>Array.from({length:15},(_,i)=>({id:o.id+'-u'+i,objectId:o.id,name:'Wohnung '+(i+1),floor:'2',area:'56',share:'73'})));
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({modelVersion:2,objects,units,leases:[],contacts:[]}));
  });
  await many.page.reload();await navigateMany('einheiten');
  async function navigateMany(name){await openPropertyView(many.page,name);}
  for(const width of [1440,390]){
   await many.page.setViewportSize({width,height:844});
   const filter=many.page.locator('.unit-master-selectors .master-picker-input');
   assert.equal(await filter.count(),1);
   assert.equal(await filter.inputValue(),'Alle Objekte');
   const groups=many.page.locator('.unit-building-group');
   assert.equal(await groups.count(),12);
   assert.equal(await groups.first().locator('tbody tr').count(),15,'Flat unit list renders directly');
   const group=groups.last();if(!await group.evaluate(el=>el.open))await group.locator('summary').click();
   assert.equal(await group.locator('tbody tr').count(),15);
   assert.equal(await group.locator('h3').count(),0);
   await group.locator('tbody tr').first().scrollIntoViewIfNeeded();
   await screenshot(many.page,'Einheiten-Liste-'+width+'.png');
   await group.getByRole('button',{name:'Wohnung 15 bearbeiten'}).click();
   assert.equal(await many.page.locator('#unitName').inputValue(),'Wohnung 15');
   assert.equal(await many.page.locator('#unitName').evaluate(el=>el.getRootNode().activeElement===el),true);
   assert.ok(Math.abs((await many.page.locator('#unitEntryCard').boundingBox()).y-16)<8,'Editor scrolls into view');
   assert.ok(await many.page.locator('#unitEntryCard').evaluate(el=>!!(el.compareDocumentPosition(el.parentElement.querySelector('.unit-overview-column'))&Node.DOCUMENT_POSITION_FOLLOWING)));
  }
  const objectFilter=many.page.locator('.unit-master-selectors .master-picker-input');
  await objectFilter.fill('WEG Haus 12');await many.page.locator('.unit-object-menu').getByRole('option',{name:'WEG Haus 12',exact:true}).click();
  assert.equal(await many.page.locator('.unit-building-group').count(),1);
  assert.equal(await many.page.locator('.unit-building-group tbody tr').count(),15);
  assert.equal(await many.page.locator('#unitEntryCard').isVisible(),false);
  await navigateMany('objekte');assert.equal(await many.page.locator('#objekte > .master-selection .master-picker-input').inputValue(),'WEG Haus 12');
  await navigateMany('einheiten');assert.equal(await objectFilter.inputValue(),'WEG Haus 12');
  await objectFilter.fill('Alle Objekte');await many.page.getByRole('option',{name:'Alle Objekte',exact:true}).click();
  await many.page.locator('#addUnit').click();
  await many.page.locator('#unitName').fill('Neue Wohnung');
  await many.page.locator('#unitAssignment').selectOption('o1');
  assert.equal(await many.page.locator('#unitObjectSelect').inputValue(),'o1');
  assert.equal(await many.page.locator('#unitName').inputValue(),'Neue Wohnung','Object selection preserves a new entry');
  await navigateMany('objekte');
  await many.page.locator('#objectOverview').getByRole('button',{name:'WEG Haus 12 bearbeiten'}).click();
  assert.equal(await many.page.locator('#propertyName').inputValue(),'WEG Haus 12');
  assert.ok(Math.abs((await many.page.locator('#objectDetailPanel').boundingBox()).y-16)<8,'Object editor scrolls into view');
  assert.deepEqual(many.errors,[]);await many.page.close();

  const auth=await setup({owner:'account-a'});
  await openSettings(auth.page);
  await auth.page.locator('[data-record-id="heat-gas"] input[type=text]').fill('Gas A');
  failWrite=true;
  await auth.page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await auth.page.getByText(/Speicherung nicht bestätigt. Bitte erneut versuchen/).waitFor();
  assert(!database.has('account-a'));
  await auth.page.getByRole('button',{name:'Stammdaten speichern'}).click();
  await auth.page.getByText('Stammdaten gespeichert.',{exact:true}).waitFor();
  assert.equal(JSON.parse(database.get('account-a').payload.values[key]).heating[0].label,'Gas A');
  await auth.page.reload();await openSettings(auth.page);
  assert.equal(await auth.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gas A');
  assert.deepEqual(auth.errors,[]);
  const other=await setup({owner:'account-b'});await openSettings(other.page);
  assert.equal(await other.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gasheizung');
  assert(!database.has('account-b'));
  const guestCatalog=JSON.parse(fs.readFileSync('server/tests/fixtures/heating-catalog-v1.json','utf8'));
  guestCatalog.heating[0].label='Gast Gas';
  const migration=await setup({owner:'account-c',guestCatalog});
  await openSettings(migration.page);
  assert.equal(await migration.page.locator('[data-record-id="heat-gas"] input[type=text]').inputValue(),'Gast Gas');
  assert.equal(JSON.parse(database.get('account-c').payload.values[key]).heating[0].label,'Gast Gas');
  assert.deepEqual(migration.errors,[]);
  await migration.page.close();
  await other.page.close();await auth.page.close();
  console.log('PASS: heating settings, responsive layout, prepared icons, persistence, retry and account isolation');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
