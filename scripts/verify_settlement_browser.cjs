const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const fixturePath = name => path.join(__dirname, 'fixtures', 'mieterabrechnung', name);
(async()=>{
const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
try {
const source=fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+require('./read-settlement-source.cjs')();
// The date system is stored in workbook.xml; do not silently shift numerical
// dates in 1904-system files (e.g. historic Excel for Mac workbooks).
{
 const workbookPage=await browser.newPage();
 try{
  await workbookPage.addScriptTag({content:fs.readFileSync('assets/settlement-workbook.js','utf8')});
  const result=await workbookPage.evaluate(async()=>{
   const {xZip,readXlsx}=window.NICSettlementWorkbook;
   const archive=date1904=>xZip({
    'xl/workbook.xml':'<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr date1904="'+date1904+'"/><sheets><sheet name="Daten" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml':'<worksheet><sheetData><row r="1"><c r="A1"><v>44561</v></c></row></sheetData></worksheet>'
   });
   const regular=(await readXlsx(archive('0'))).get('Daten')[0][0];
   const errors=[];for(const value of ['1','true'])try{await readXlsx(archive(value));errors.push('');}catch(error){errors.push(error.message);}
   return {regular,errors};
  });
  assert.equal(result.regular,'44561');
  for(const error of result.errors)assert.match(error,/Datumssystem 1904 wird nicht unterstützt/);
  console.log('PASS: normal Excel date system supported; 1904 dates explicitly rejected.');
 }finally{await workbookPage.close();}
}
// Run independent OCR contexts before creating the main layout test page,
// so tab activation and animation frames cannot leak between test scenarios.
await require('./verify_ocr_batch_browser.cjs')(browser,source);
const page=await browser.newPage();page.setDefaultTimeout(3500);
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

 // Exercise the real status renderer independently of server persistence.
 const storageRenderer=source.slice(source.indexOf('  function renderStorageStatus('),source.indexOf('  async function prepareSettlementStorage('));
 const message={textContent:''},retry={hidden:true};
 const notice={isConnected:true,hidden:false,querySelector:selector=>selector==='[data-storage-retry]'?retry:message};
 const renderStatus=new Function('storageNotice','settlementErrorMessage',storageRenderer+'\nreturn renderStorageStatus;')(notice,error=>String(error));
 for(const state of ['pending','saved']){
   renderStatus(state);
   assert.equal(notice.hidden,true);
   assert.equal(message.textContent,'');
   assert.equal(retry.hidden,true);
 }
 renderStatus('error','Testfehler');
 assert.equal(notice.hidden,false);
 assert.match(message.textContent,/Speicherung nicht bestätigt.*Testfehler/);
 assert.equal(retry.hidden,false);
 renderStatus('saved');
 assert.equal(notice.hidden,true);
 assert.equal(message.textContent,'');
 assert.equal(retry.hidden,true);

// Load the real shared notice with the production button hover rules.
{
 const notices=await browser.newPage({viewport:{width:390,height:844}});
 try{
  await notices.route('http://localhost/**',route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/user-access.js')return route.fulfill({body:fs.readFileSync('assets/export-filenames.js','utf8')+'\n'+fs.readFileSync('assets/user-access.js','utf8'),contentType:'text/javascript; charset=utf-8'});
   if(url.pathname==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
   if(url.pathname==='/theme.css')return route.fulfill({contentType:'text/css',path:'assets/immocheck-brand-theme.css'});
   if(url.pathname!=='/')return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/checkbox.css"><button id="origin">Beleg importieren</button><script src="/user-access.js"></script></html>'});
  });
  await notices.goto('http://localhost/');
  await notices.locator('#origin').focus();
  await notices.evaluate(()=>window.NICNotice('Bitte Dateiformat prüfen.',{title:'Import nicht möglich',signalColor:'#f6c944'}));
  const box=notices.locator('.nic-global-notice');
  const close=box.getByRole('button',{name:'Hinweis schließen'});
  assert.equal(await close.locator('svg path').getAttribute('stroke-width'),'1.5');
  assert.equal(await close.locator('svg').getAttribute('aria-hidden'),'true');
  assert.equal(await box.locator('.nic-notice-heading').textContent(),'Import nicht möglich');
  assert.equal(await box.evaluate(el=>getComputedStyle(el).fontWeight),'400');
  const appearance=()=>close.evaluate(el=>{
   const css=getComputedStyle(el);
   return [css.backgroundColor,css.borderTopWidth,css.boxShadow,css.filter,css.transform,css.width,css.height];
  });
  const plain=['rgba(0, 0, 0, 0)','0px','none','none','none','44px','44px'];
  assert.equal(await box.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
  assert.equal(await box.locator(':scope > span[aria-hidden]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 201, 68)');
  assert.deepEqual(await appearance(),plain);
  await close.hover();
  assert.deepEqual(await appearance(),plain);
  assert.ok(await close.locator('svg').evaluate(el=>Math.abs(el.getBoundingClientRect().width-24.5)<0.2));
  await notices.keyboard.press('Tab');await close.focus();
  assert.deepEqual(await close.evaluate(el=>[getComputedStyle(el).outlineStyle,getComputedStyle(el.querySelector('svg')).outlineStyle,getComputedStyle(el.querySelector('path')).strokeWidth]),['none','none','2.5px']);
  await close.press('Enter');
  await box.waitFor({state:'detached'});
  assert.equal(await notices.locator('#origin').evaluate(el=>document.activeElement===el),true);
  await notices.evaluate(()=>window.NICNotice('Kontrollhinweis'));
  await notices.keyboard.press('Escape');
  await box.waitFor({state:'detached'});
 }finally{await notices.close();}
}

const serveSettlement=route=>{
 const file=new URL(route.request().url()).pathname;
 if(file.endsWith('.js'))return route.fulfill({contentType:'text/javascript; charset=utf-8',body:source});
 if(file==='/checkbox.css')return route.fulfill({contentType:'text/css',path:'assets/checkbox.css'});
 return route.fulfill({contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><link rel="stylesheet" href="/checkbox.css" data-nic-checkboxes><main id="nicContentView"></main><script src="/app.js"></script></html>'});
};
await page.route('http://localhost/**',serveSettlement);
await page.addInitScript(()=>{
 window.nicWegImportEndpoint='/ocr-test';
 localStorage.setItem('nic-settlement-archive-v1',JSON.stringify([{
  id:'archived-a', year:'2024', periodStart:'2024-01-01', periodEnd:'2024-12-31',
  unit:'1', unitId:'u', objectId:'o', leaseId:'a', tenantId:'0', tenantName:'Anna Test',
  blocks:['Archivierte Vorschau Anna Test'],
 }]));
 const contact=(role,name)=>[role,name,'Test','',name.toLowerCase()+'@example.test','','','','','','',''];
 localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({
 modelVersion:2,objects:[{id:'o',fields:{propertyName:'Testobjekt',propertyUnits:'1',propertyStreet:'Musterstraße 12',propertyCity:'Musterstadt'},allocationMapping:{'umlagefaehig|warmwasseraufbereitung':'Wohnfläche'},timeMapping:{'umlagefaehig|warmwasseraufbereitung':'review'}}],
 units:[{id:'u',objectId:'o',name:'1',objectArea:'78,50',share:'125,50'}],
 leases:[{id:'a',unitId:'u',tenantId:'0',start:'2024-01-01',end:'2024-02-29',periods:[{validFrom:'2024-01-01',coldRent:'500',operatingCosts:'10',heatingCosts:'5'}]},{id:'b',unitId:'u',tenantId:'1',start:'2024-04-01',end:'',periods:[{validFrom:'2024-04-01',coldRent:'600',operatingCosts:'20',heatingCosts:'10'}]}],
 fields:{objectName:'Testobjekt',reviewUnit:'1',wizardYear:'2024',wizardFrom:'2024-01-01',wizardTo:'2024-12-31',billingLandlord:'2'},
 rows:[['umlagefaehig',['Testkosten','Direktzuordnung','','','','366,00']],
  ['umlagefaehig',['Warmwasseraufbereitung','Objektvorgabe','','','','0,00'],['position']],
  ['umlagefaehig',['Heizkosten','Wohnfläche','','','','0,00']],
  ['nicht_umlagefaehig',['Nur Vermieter','Direktzuordnung','20,00','','','20,00']]],
 contacts:[contact('Mieter/in','Anna'),contact('Mieter/in','Ben'),Object.assign(contact('Vermieter/in','Eva'),{8:'Eva Test',9:'Fixture Bank',10:'DE00123456789012345678',11:'FIXTDE00'})],
 }));
});
await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
await page.locator('#tenantContact').waitFor({state:'attached'});
// Exercise the real report table builder with precise imported MEA values.
// The source rows stay intact; numeric cells feed the same PDF right-alignment rule.
{
 const reportCode=source.slice(source.indexOf('    function reportSection('),source.indexOf("    root.querySelectorAll('[data-preview-mode]')"));
 const numericCode=source.slice(source.indexOf('    function parseGermanNumber('),source.indexOf('    function validReviewNumber('))+source.match(/    function validReviewNumber\(value\)\{[^\n]+/)[0];
 const result=await page.evaluate(({reportCode,numericCode})=>{
  const root=document.querySelector('[data-settlement]').shadowRoot;
  const rows=[
   {category:'umlagefaehig',values:['MEA ganz','MEA','581,91','100.000,000','509,000','2,96'],note:''},
   {category:'umlagefaehig',values:['MEA präzise','MEA','100,00','1000','509,125','50,91'],note:'Testhinweis'},
   {category:'umlagefaehig',values:['Wohnfläche','Wohnfläche','100,00','8.331,510','42,43','0,51'],note:''}
  ];
  const original=JSON.stringify(rows);
  const render=new Function('byId','germanMoney','allocationKeyLabel',numericCode+'\n'+reportCode+'\nreturn appendPositionTables;')(id=>root.getElementById(id),n=>n.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})+' €',key=>key);
  const target=document.createElement('div');
  render(target,[{id:'umlagefaehig',title:'Test'}],null,rows);
  return {rows:[...target.querySelectorAll('tbody tr:not(.total)')].map(tr=>[...tr.cells].map(td=>[td.textContent,td.className])),unchanged:JSON.stringify(rows)===original};
 },{reportCode,numericCode});
 assert.equal(result.unchanged,true);
 assert.deepEqual(result.rows[0].slice(4,7),[['100.000,00','num'],['509,00','num'],['2,96 €','num']]);
 assert.equal(result.rows[1][5][0],'509,13');
 assert.match(result.rows[1][1][0],/Testhinweis.*MEA gerundet dargestellt/);
 assert.equal(result.rows[2][4][0],'8.331,510','Unrelated allocation keys retain original precision');
}

const receiptIntro=page.locator('#abrechnung [data-panel="0"] .wizard-intro');
assert.match(await receiptIntro.textContent(),/Lies eine Abrechnung ein oder importiere Kunden- und Objektdaten/);
assert.equal(await page.locator('#abrechnung [data-panel="0"] .step-heading h3').textContent(),'1. Welche Belege kann ich importieren?');
const blueSurfaces=await page.locator('.billing-intake-status').evaluate(el=>{
 const root=el.getRootNode();
 return [el,root.querySelector('.billing-template-bar'),root.querySelector('#contactDetailPanel')].map(box=>getComputedStyle(box).backgroundColor);
});
assert.deepEqual(blueSurfaces,['rgb(237, 244, 252)','rgba(0, 0, 0, 0)','rgb(237, 244, 252)']);
assert.equal(await page.getByText('Dateiformate und Importvorlage',{exact:true}).count(),0);
async function openWizard(page){
 const summary=page.locator('.wizard-progress > summary');
 if(await summary.isVisible()&&!await summary.evaluate(el=>el.parentElement.open))await summary.click();
}
async function clickWizard(page,step){await openWizard(page);await step.click();}
await page.evaluate(() => {
 const layout = document.createElement('style');
 layout.id = 'test-admin-layout';
 layout.textContent = ':root{--nic-body-font-family:serif;--nic-body-font-size:19px;--nic-subtext-font-size:17px;--nic-hint-font-size:15px;--nic-h3-font-size:24px}';
 document.head.append(layout);
});
for (const [selector, size] of [['.wizard-intro','19px'], ['.subtle','17px'], ['.wizard-step-title','17px'], ['.step-heading h3','24px']]) {
 const style = await page.locator(selector).first().evaluate(el => {
  const {fontFamily,fontSize} = getComputedStyle(el);
  return {fontFamily,fontSize};
 });
 assert.deepEqual(style, {fontFamily:'serif',fontSize:size});
}
await page.evaluate(() => document.getElementById('test-admin-layout').remove());
assert.equal(await page.locator('#billingUnitObjectArea').inputValue(),'78,50','Existing selected unit restores its property area');
assert.equal(await page.locator('#billingUnitShare').inputValue(),'125,50','Existing selected unit restores its ownership share');
await page.locator('#billingUnit').evaluate(el=>{el.value='u';el.dispatchEvent(new Event('change',{bubbles:true}));});
assert.equal(await page.locator('#billingUnitObjectArea').inputValue(),'78,50','Selecting a saved unit copies its property area');
assert.equal(await page.locator('#billingUnitShare').inputValue(),'125,50','Selecting a saved unit copies its ownership share');
assert.equal(await page.locator('#tenantContact').isDisabled(),true);
const dateViewport=page.viewportSize();
const dateGroup=page.locator('.billing-group').filter({has:page.locator('#tenantFrom')});
const dateGroupWasOpen=await dateGroup.evaluate(el=>el.open);
await dateGroup.evaluate(el=>{el.open=true;});
for(const [width,height] of [[844,390],[932,430],[690,390],[390,844],[820,1180],[1440,900]]){
 await page.setViewportSize({width,height});
 const dateFit=await dateGroup.evaluate(group=>{
  const from=group.querySelector('#tenantFromDisplay'),to=group.querySelector('#tenantToDisplay');
  const a=from.getBoundingClientRect(),b=to.getBoundingClientRect(),g=group.getBoundingClientRect();
  const inside=(input,r)=>{const f=input.closest('.field').getBoundingClientRect();return r.width>0&&r.left>=f.left-1&&r.right<=f.right+1&&r.right<=g.right+1;};
  return inside(from,a)&&inside(to,b)&&(a.right<=b.left-1||a.bottom<=b.top-1);
 });
 assert.equal(dateFit,true,'Tenant dates must not overlap or overflow at '+width+'×'+height);
}
await dateGroup.evaluate((el,open)=>{el.open=open;},dateGroupWasOpen);
await page.setViewportSize(dateViewport);
assert.match(await page.locator('#billingTenancySummary').textContent(),/Anna.*Leerstand.*Ben/);
const sectionOptions = menu => menu.locator('[data-section-option]');
const activeSection = menu => menu.locator('[aria-current="true"]').getAttribute('data-section-option');
const chooseSection = async (menu, id) => {
 const trigger = menu.locator('summary');
 await trigger.click();
 // iOS can blur the summary without moving focus to the tapped option.
 await trigger.focus();
 await trigger.evaluate(element => element.blur());
 assert.notEqual(await menu.getAttribute('open'), null, 'A touch-related blur must leave the options available');
 await menu.locator(`[data-section-option="${id}"]`).click();
 assert.equal(await menu.getAttribute('open'), null);
};
const verifyDropdownWidth = async (menu, ids) => {
 const trigger = menu.locator('summary');
 await trigger.focus();
 await trigger.press('Enter');
 assert.notEqual(await menu.getAttribute('open'), null);
 assert.deepEqual(await sectionOptions(menu).evaluateAll(options => options.map(option => option.dataset.sectionOption)), ids);
 const field = await trigger.boundingBox();
 const list = await menu.locator('ul').boundingBox();
 assert.equal(list.x, field.x);
 assert.equal(list.width, field.width);
 for (const option of await sectionOptions(menu).all()) {
  const box = await option.boundingBox();
  assert.ok(Math.abs(box.width - list.width) <= 2);
  assert.equal(await option.evaluate(button => {
   const text = document.createRange();
   // Measure the label itself, not the decorative SVG or its flex wrapper.
   text.selectNodeContents(button.querySelector('.settlement-menu-label') || button);
   return text.getClientRects().length;
  }), 1);
 }
 await trigger.press('Escape');
 assert.equal(await menu.getAttribute('open'), null);
};
const areaMenu = page.locator('.settlement-page-menu');
const areaTabs = page.locator('.shell > .tabs');
await page.setViewportSize({width:390,height:844});
assert.equal(await areaMenu.isVisible(), true);
assert.equal(await areaTabs.isVisible(), false);
assert.equal(await activeSection(areaMenu), 'abrechnung');
const areas = ['kontakte', 'objekte', 'abrechnung', 'abrechnungen','statistik'];
const expectedAreaLabels = ['Kontakte', 'Immobilien', 'Abrechnung erstellen', 'Prüfen + Senden','Statistik'];
assert.deepEqual(await areaTabs.locator('[data-page]:not(.immobilien-internal-tab) .settlement-menu-label').allTextContents(),expectedAreaLabels);
const tabColors=(tab)=>tab.evaluate(el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).boxShadow]);
const desktopViewport=page.viewportSize();
await page.setViewportSize({width:1280,height:800});
const activeTab=areaTabs.locator('.tab.active');
const otherTab=areaTabs.locator('[data-page="kontakte"]');
await page.mouse.move(0,0);
assert.deepEqual(await tabColors(activeTab),['rgb(255, 255, 255)','none']);
await otherTab.hover();
assert.deepEqual(await tabColors(otherTab),['rgb(255, 255, 255)','none']);
assert.deepEqual(await tabColors(activeTab),['rgb(255, 255, 255)','none']);
await page.mouse.move(0,0);
const underline=await areaTabs.evaluate(nav=>{
 const style=getComputedStyle(nav,'::after');
 return {height:style.height,width:parseFloat(nav.style.getPropertyValue('--nic-tab-indicator-width')),
  activeWidth:(()=>{const parts=[...nav.querySelector('.tab.active').querySelectorAll('.settlement-menu-icon,.settlement-menu-label')].filter(el=>el.getClientRects().length).map(el=>el.getBoundingClientRect());return (Math.max(...parts.map(r=>r.right))-Math.min(...parts.map(r=>r.left)))/(nav.getBoundingClientRect().width/nav.offsetWidth);})()};
});
assert.equal(underline.height,'2px');
assert.ok(underline.width>0&&Math.abs(underline.width-underline.activeWidth)<1);
await page.setViewportSize(desktopViewport);

assert.deepEqual(await areaMenu.locator('[data-section-option] .settlement-menu-label').allTextContents(),expectedAreaLabels);
await verifyDropdownWidth(areaMenu, areas);
await areaMenu.locator('summary').click();
for (const option of await sectionOptions(areaMenu).all()) {
 assert.equal(await option.locator('.settlement-menu-icon svg').count(), 1);
 assert.equal(await option.locator('.settlement-menu-icon').getAttribute('aria-hidden'), 'true');
 assert.ok(await option.locator('.settlement-menu-label').isVisible());
}
assert.equal(await areaMenu.locator('summary .settlement-menu-icon svg').count(), 1);
await areaMenu.locator('summary').press('Escape');
const unitMenu = page.locator('.unit-object-menu');
const nativeUnitSelect = page.locator('#unitObjectSelect');
const verifyRecordPicker = async menu => {
 const input=menu.getByRole('combobox'),list=menu.getByRole('listbox');
 await input.click();
 const [field,options]=await Promise.all([input.boundingBox(),list.boundingBox()]);
 assert.ok(field&&options&&Math.abs(field.x-options.x)<=2&&Math.abs(field.width-options.width)<=2);
 await input.press('Escape');
 assert.equal(await list.isVisible(),false);
};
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
for (const area of [...areas,'einheiten']) {
 if(area==='einheiten')await openPropertyView(page,area);else await chooseSection(areaMenu, area);
 const activePage = page.locator('.shell > .page.active');
 assert.equal(await activePage.getAttribute('id'), area);
 if(area==='objekte'||area==='einheiten'){
  const switcher=activePage.locator('.immobilien-view-switch');
  await page.mouse.move(0,0); // Measure selection without the pointer resting on the clicked control.
  assert.equal((await tabColors(switcher))[0],'rgb(237, 244, 252)');
  assert.deepEqual(await tabColors(switcher.locator('[aria-pressed="true"]')),['rgb(255, 255, 255)','none']);
 }

 const fieldBounds = await areaMenu.locator('summary').boundingBox();
 const contentBounds = await activePage.boundingBox();
 assert.equal(fieldBounds.x, contentBounds.x);
 assert.equal(fieldBounds.width, contentBounds.width);
 if (area !== 'einheiten') continue;
 assert.equal(await nativeUnitSelect.isVisible(), false);
 for (const width of [320,390]) {
  await page.setViewportSize({width,height:844});
  const overview = await page.locator('.unit-overview-column').boundingBox();
  const field = await unitMenu.getByRole('combobox').boundingBox();
  const button = await page.locator('#addUnit').boundingBox();
  assert.ok(field.x >= overview.x);
  assert.ok(field.width <= overview.width);
  assert.ok(field.y + field.height <= overview.y);
  assert.ok(button.y + button.height <= field.y);
  await verifyRecordPicker(unitMenu);
 }
 await unitMenu.getByRole('combobox').fill('Testobjekt');
 await unitMenu.getByRole('option',{name:'Testobjekt',exact:true}).click();
 assert.equal(await nativeUnitSelect.inputValue(), '');
 assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
 assert.equal(await page.locator('.unit-building-group').count(),1);
}
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(0));
const originalSize = {width:1280,height:720};
for (const viewport of [{width:320,height:844},{width:390,height:844},{width:690,height:390},{width:844,height:390},{width:932,height:430},{width:820,height:1180},{width:1180,height:820},{width:1440,height:900}]){
 await page.setViewportSize(viewport);
 const vertical=viewport.width<768||(viewport.width<1024&&viewport.height<=540);
 if(viewport.width===320)await verifyDropdownWidth(areaMenu,areas);
 const summary=page.locator('.wizard-progress > summary');
 assert.equal(await summary.isVisible(),vertical);
 if(vertical){
  assert.match(await summary.textContent(),/Schritt 1 von 5.*Beleg und Datenimport/);
  assert.equal(await page.locator('.wizard-step').first().isVisible(),false);
  await openWizard(page);
 }
 const boxes=await page.locator('.wizard-step').evaluateAll(buttons=>buttons.map(button=>{
  const number=button.querySelector('.wizard-step-number'),title=button.querySelector('.wizard-step-title');
  const box=number.getBoundingClientRect(),pill=title.getBoundingClientRect();
  return {x:box.x,y:box.y,width:box.width,height:box.height,pillWidth:pill.width,pillX:pill.x,pillY:pill.y,overflow:title.scrollWidth>title.clientWidth+1,label:title.textContent};
 }));
 const accents=await page.locator('#abrechnung .wizard-progress').evaluate(el=>{
  const root=el.getRootNode();
  const background=node=>getComputedStyle(node).backgroundColor;
  return [root.querySelector('#abrechnung [data-panel="0"] [data-next]'),
   el.querySelector('.wizard-step.active .wizard-step-number'),
   el.querySelector('.wizard-step.active .wizard-step-title'),
   el.querySelector('summary strong')].map(background);
 });
 // A previously skipped import stays red even when revisiting step 1.
 const activeNoReceipt=await page.locator('.wizard-step.active').evaluate(el=>el.classList.contains('wizard-no-receipt'));
 assert.deepEqual(accents,['rgb(246, 201, 68)',activeNoReceipt?'rgb(183, 64, 64)':'rgb(255, 255, 255)','rgb(237, 244, 252)','rgb(237, 244, 252)']);
 assert.equal(await page.locator('.wizard-step.active .wizard-step-title').evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(154, 199, 160)');
 assert.deepEqual(await page.locator('.wizard-step-title').evaluateAll(elements=>elements.map(el=>getComputedStyle(el).backgroundColor)),Array(5).fill('rgb(237, 244, 252)'));
 assert.ok(await page.locator('.wizard-step:not(.active) .wizard-step-title').evaluateAll(elements=>elements.every(el=>getComputedStyle(el).borderTopColor==='rgba(0, 0, 0, 0)')));
 assert.deepEqual(boxes.map(step=>step.label),['Beleg und Datenimport','Stammdaten zuordnen','Nebenkosten erfassen','Vorauszahlungen abgleichen','Prüfen + Senden']);
 assert.ok(boxes.every(step=>Math.abs(step.width-step.height)<=1&&step.pillWidth>0&&!step.overflow),JSON.stringify(boxes));
 assert.ok(boxes.every(step=>vertical?Math.abs(step.x-boxes[0].x)<=1&&step.pillX>step.x:Math.abs(step.y-boxes[0].y)<=1&&step.pillY>step.y),JSON.stringify({viewport,vertical,boxes}));
 const panels=await page.locator('#abrechnung .wizard-panel').evaluateAll(panels=>{
  const active=panels.find(panel=>panel.classList.contains('active'));
  active.classList.remove('active');
  const result=panels.map(panel=>{
   panel.classList.add('active');
   const nav=panel.querySelector('.billing-wizard-actions'), next=nav.querySelector('[data-next],#showPreview'), back=nav.querySelector('[data-prev]');
   const r=next.getBoundingClientRect(), l=back?.getBoundingClientRect(), n=nav.getBoundingClientRect();
   const layout={sameSize:!l||(l.width===r.width&&l.height===r.height&&l.y===r.y),height:r.height, left:!l||l.left===n.left&&back.firstElementChild.getBoundingClientRect().left===n.left,right:r.right===n.right, atEnd:nav===panel.lastElementChild,after:[...panel.children].slice([...panel.children].indexOf(nav)+1).map(el=>el.tagName+'#'+el.id+'.'+el.className), next:next.textContent, back:back?.textContent,arrow:back?.firstElementChild?.getAttribute('aria-hidden'),align:back&&getComputedStyle(back).justifyContent};
   panel.classList.remove('active');
   return layout;
  });
  active.classList.add('active');
  return result;
 });
 for(const [index,nav] of panels.entries()){
  assert.ok(nav.sameSize&&nav.height===46&&nav.left&&nav.right&&nav.atEnd,JSON.stringify(nav));
  assert.equal(nav.next,'Weiter');
  if(index){assert.equal(nav.back,'Zurück');assert.equal(nav.arrow,'true');assert.equal(nav.align,'flex-start');}
 }
 assert.equal(await page.locator('#startHeatingDistribution').count(),0);
 assert.equal(await page.locator('#wegUploadButton').textContent(),'＋Daten importieren');
 assert.equal(await page.getByRole('button',{name:'Manuell erfassen',exact:true}).getAttribute('id'),'startManual');
 assert.equal(await page.locator('#wegUploadInput').getAttribute('accept'),'.pdf,.xlsx,.csv,.zip,.heic,.heif,image/*,image/heic,image/heif');
 const layout=await page.locator('.wizard-panel[data-panel="0"]').evaluate(el=>['.nic-import-examples','.billing-intake-status','#wegUploadButton','#startManual','.import-log-section','.billing-wizard-actions'].map(selector=>el.querySelector(selector).getBoundingClientRect().top));
 assert.deepEqual(layout,[...layout].sort((a,b)=>a-b));
 assert.equal(await page.locator('.nic-example-tile:visible').count(),vertical?2:3);
 assert.equal(await page.locator('.billing-template-download:visible').count(),2);
 if(vertical)await summary.click();
}
for (const width of [680,690]){
 await page.setViewportSize({width,height:390});
 assert.equal(await areaMenu.isVisible(),true);
 assert.equal(await areaTabs.isVisible(),false);
 const [field,content]=await Promise.all([areaMenu.locator('summary').boundingBox(),page.locator('.shell > .page.active').boundingBox()]);
 assert.equal(field.x,content.x);
 assert.equal(field.width,content.width);
 await verifyDropdownWidth(areaMenu,areas);
}
for (const viewport of [{width:820,height:1180},{width:844,height:390},{width:932,height:390},{width:1180,height:820},{width:1440,height:900}]) {
 await page.setViewportSize(viewport);
 assert.equal(await areaMenu.isVisible(), false);
 assert.equal(await areaTabs.isVisible(), true);
 if (viewport.width === 820) {
  const layout = await areaTabs.evaluate(nav => {
   const css = getComputedStyle(nav);
   return {gap:css.columnGap, padding:css.paddingInlineStart, tabs:[...nav.querySelectorAll('.tab:not(.immobilien-internal-tab)')].map(tab => {
    const style=getComputedStyle(tab);const rect=tab.getBoundingClientRect();const label=tab.querySelector('.settlement-menu-label');
    return {gap:style.columnGap,padding:style.paddingInlineStart,font:style.fontSize,top:rect.top,right:rect.right,overflow:label.scrollWidth>label.clientWidth+1};
   }),right:nav.getBoundingClientRect().right};
  });
  assert.equal(layout.gap,'8px');
  assert.equal(layout.padding,'8px');
  assert.ok(layout.tabs.every(tab=>tab.gap==='5px'&&tab.padding==='6px'&&!tab.overflow&&tab.right<=layout.right+1),JSON.stringify(layout));
 }

 for (const area of areas) {
  const tab=areaTabs.locator('[data-page="'+area+'"]');
  const option=areaMenu.locator('[data-section-option="'+area+'"]');
  assert.equal(await tab.locator('.settlement-menu-icon svg').count(),1);
  assert.equal(await tab.locator('.settlement-menu-icon').getAttribute('aria-hidden'),'true');
  assert.ok(await tab.locator('.settlement-menu-icon svg').isVisible());
  assert.ok(await tab.locator('.settlement-menu-label').isVisible());
  assert.equal(await tab.locator('svg').innerHTML(),await option.locator('svg').innerHTML());
  assert.equal(await tab.locator('.settlement-menu-label').textContent(),await option.locator('.settlement-menu-label').textContent());
 }
}
await page.setViewportSize({width:690,height:390});
await chooseSection(areaMenu,'kontakte');
assert.equal(await activeSection(areaMenu), 'kontakte');
await openPropertyView(page,'einheiten');
assert.equal(await unitMenu.isVisible(), true);
assert.equal(await nativeUnitSelect.isVisible(), false);
assert.equal(await page.locator('#einheiten > .immobilien-summary .metric').count(),4);
assert.equal(await page.locator('#einheiten .unit-master-selectors input').count(),1);
assert.equal(await page.locator('#immobilienObjectCount').textContent(),'1');
assert.equal(Number(await page.locator('#rentedCount').textContent())+Number(await page.locator('#vacantCount').textContent()),Number(await page.locator('#unitCount').textContent()),'Current rented and vacant units cover portfolio');
const workspaceURL=page.url();
await page.evaluate(()=>{
 const url=new URL(location.href);
 url.searchParams.delete('modus');
 history.replaceState(history.state,'',url);
 window.dispatchEvent(new Event('nic-route-changed'));
});
for(const [width,height] of [[320,844],[390,844],[690,390],[820,1180],[1440,900]]){
 await page.setViewportSize({width,height});
 const sizes=[];
 for(const [area,id] of [['kontakte','addContact'],['objekte','addObject'],['einheiten','addUnit']]){
  if(area==='objekte'||area==='einheiten')await openPropertyView(page,area);
  else if(await areaMenu.isVisible())await chooseSection(areaMenu,area);
  else await page.locator('.tabs > [data-page="'+area+'"]').click();
  assert.equal(await page.locator('#nicContentView [data-nic-settlement-action]').count(),0,'Landing actions stay out of '+area+' at '+width+'px');
  if(area==='objekte'&&!await page.locator('#objectEntryBody').isVisible())await page.locator('#addObject').click();
  if(area==='einheiten'&&!await page.locator('#unitEntryBody').isVisible())await page.locator('#addUnit').click();
  const button=page.locator('#'+id);
  sizes.push((await button.boundingBox()).width);
  assert.ok(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 }
 assert.ok(Math.abs(sizes[1]-sizes[2])<=1,'Same editor add-button width at '+width+'px: '+sizes.join(', '));
 if(width>700)assert.ok(Math.abs(sizes[0]-sizes[1])<=1,'Same standard button width at '+width+'px');
 const [field,overview,editor]=await Promise.all([unitMenu.getByRole('combobox').boundingBox(),page.locator('.unit-overview-column').boundingBox(),page.locator('#unitEntryCard').boundingBox()]);
 assert.ok(field.x >= overview.x);
 assert.ok(field.width <= overview.width);
 assert.ok(editor.y + editor.height <= overview.y);
 await verifyRecordPicker(unitMenu);
}
await page.evaluate(url=>history.replaceState(history.state,'',url),workspaceURL);
await page.setViewportSize({width:320,height:844});
await unitMenu.getByRole('combobox').fill('Testobjekt');
const wrapping = await unitMenu.getByRole('option',{name:'Testobjekt',exact:true}).evaluate(button=>{
 const initial=button.textContent;
 const height=button.offsetHeight;
 button.textContent='Wohnungseigentümergemeinschaft Am Alten Wasserwerk und Lindenhof';
 const fits=button.scrollWidth<=button.clientWidth+1&&button.offsetHeight>height;
 button.textContent=initial;
 return fits;
});
assert.equal(wrapping,true,'Full property name wraps inside the mobile dropdown');
await unitMenu.getByRole('combobox').press('Escape');
await page.setViewportSize({width:690,height:390});
await chooseSection(areaMenu,'abrechnung');
await page.setViewportSize(originalSize);
assert.equal(await page.locator('#heaterUpload').count(),0);
await clickWizard(page,page.locator('.wizard-step').nth(3));
const attachmentButtons=page.locator('.distribution-attachment-button');
assert.equal(await attachmentButtons.count(),2,'One attachment action per tenancy, none for vacancy');
for(const width of [1440,1280,1180,820,390]){
 await page.setViewportSize({width,height:844});
 assert.equal(await attachmentButtons.first().isVisible(),true);
 assert.equal(await attachmentButtons.last().isVisible(),true);
 const row=attachmentButtons.first().locator('xpath=ancestor::tr');
 const sizes=await row.evaluate(el=>[...el.querySelectorAll('.distribution-payment-editor button,.distribution-attachment-button')].filter(button=>button.getClientRects().length>0).map(button=>button.getBoundingClientRect().width));
 assert.ok(sizes.length===2&&Math.abs(sizes[0]-sizes[1])<=1,'Equal action widths: '+sizes);
 // The actual desktop entry point must show the shortened amount and apply
 // button on one line, entirely within their own cell, including the suffix.
 if(width>=1180){
  const geometry=await row.evaluate(el=>{
   const cell=el.cells[2],editor=cell.querySelector('.distribution-payment-editor');
   const field=editor.querySelector('.distribution-amount-field'),input=field.querySelector('input');
   const apply=editor.querySelector('.btn:not(.distribution-pano-attachment)');
   const attachment=el.querySelector('.distribution-attachment-button');
   const [c,f,i,a,b]=[cell,field,input,apply,attachment].map(node=>node.getBoundingClientRect());
   const style=getComputedStyle(input),ctx=document.createElement('canvas').getContext('2d');
   ctx.font=[style.fontWeight,style.fontSize,style.fontFamily].join(' ');
   const needed=ctx.measureText('100.000,00').width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight);
   const formerWidth=editor.getBoundingClientRect().width-a.width-8;
   return {sameLine:Math.abs((i.top+i.height/2)-(a.top+a.height/2))<=1,
    equalActions:Math.abs(a.width-b.width)<=1&&Math.abs(a.height-b.height)<=1,
    fitsSixDigits:input.clientWidth>=needed-1,needed,formerWidth,
    gap:a.left-f.right,inside:f.left>=c.left-1&&a.right<=c.right+1,
    fieldWidth:i.width,suffix:getComputedStyle(field,'::after').content,right:style.textAlign,
    dateBefore:el.cells[1].getBoundingClientRect().right<=f.left+1,
    saldoAfter:el.cells[3].getBoundingClientRect().left>=a.right-1};
  });
  assert.ok(geometry.sameLine&&geometry.equalActions&&geometry.fitsSixDigits&&geometry.gap>=4&&geometry.gap<=12&&geometry.inside&&geometry.fieldWidth<=geometry.formerWidth+1&&geometry.fieldWidth<=Math.max(geometry.formerWidth*.69,geometry.needed+30)&&geometry.suffix.includes('€')&&/^(right|end)$/.test(geometry.right)&&geometry.dateBefore&&geometry.saldoAfter,
   'Desktop payment input and apply action aligned: '+JSON.stringify({width,geometry}));
 }
}
await page.setViewportSize({width:932,height:430});
assert.equal(await page.locator('.distribution-pano-attachment:visible').count(),2);
assert.equal(await page.locator('.distribution-attachment-button:visible').count(),0);
for(const button of await page.locator('.distribution-pano-attachment:visible').all()){
 const row=button.locator('xpath=ancestor::tr');
 const [apply,attach]=await Promise.all([row.locator('.distribution-payment-editor button').first().boundingBox(),button.boundingBox()]);
 assert.ok(apply&&attach&&Math.abs(apply.y-attach.y)<=1&&Math.abs(apply.width-attach.width)<=1,'Landscape actions share a line and width');
}
assert.equal(await page.locator('#billingOperatingCosts,#billingHeatingCosts').count(),0);
await page.setViewportSize(originalSize);
await page.getByRole('button',{name:'Anlagen hinzufügen für Anna Test',exact:true}).click();
const attachments = page.getByRole('dialog');
assert.equal(await attachments.getByRole('combobox').inputValue(),'a');
assert.equal(await attachments.getByRole('combobox').isDisabled(),true);
assert.equal(await attachments.getByRole('spinbutton').inputValue(),'2024');
const pdfLibPath = process.env.IMMO_PDF_LIB;
if (pdfLibPath) {
 // Exercise PDF generation even when the optional hyphenation service is unavailable.
 await page.route('https://cdn.jsdelivr.net/npm/hyphen@1.10.6/**', route => route.abort());
  const pdfjsDir=path.join(path.dirname(require.resolve('pdfjs-dist/package.json')),'build');
  await page.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/**', route=>{
   const name=new URL(route.request().url()).pathname.split('/').pop();
   return route.fulfill({path:path.join(pdfjsDir,name),contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
  });
 await page.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', route =>
  route.fulfill({path:pdfLibPath,contentType:'application/javascript'}));
}
await attachments.locator('input[type=file]').setInputFiles(
 ['heizkosten-2024-anna-test.pdf', 'wasser-2024-anna-test.pdf'].map(fixturePath)
);
await attachments.waitFor({state:'hidden'});
assert.equal(await page.locator('.distribution-attachment-status').first().textContent(),'2 PDF-Anlagen gespeichert.');
assert.equal(await page.locator('.distribution-attachment-cell .distribution-attachment-status').count(),0);
assert.equal(await page.locator('.distribution-attachment-status').first().evaluate(el=>el.closest('td').colSpan),5);
await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
const savedSettlements = page.locator('#settlementArchive');
await savedSettlements.waitFor({state:'visible'});
assert.equal(await savedSettlements.getByRole('button',{name:/Abrechnungen (öffnen|schließen)/}).count(), 0);
// The archive year is independent of the draft year and defaults to all years.
const archiveYear=savedSettlements.getByLabel('Jahr',{exact:true});
assert.equal(await archiveYear.inputValue(),'');
assert.deepEqual(await archiveYear.locator('option').evaluateAll(options=>options.map(option=>option.value)),['',...Array.from({length:new Date().getFullYear()-1999},(_,i)=>String(new Date().getFullYear()-i))]);
await page.setViewportSize({width:390,height:844});
const archiveFilterToggle=savedSettlements.getByRole('button',{name:'Abrechnungen filtern',exact:true});
assert.equal(await archiveFilterToggle.isVisible(),true);
assert.equal(await archiveYear.isVisible(),false);
assert.equal(await archiveFilterToggle.getAttribute('aria-expanded'),'false');
await archiveFilterToggle.click();
assert.equal(await archiveYear.isVisible(),true);
const archiveFieldBoxes=await savedSettlements.locator('.archive-filter-fields select').evaluateAll(fields=>fields.map(field=>{const r=field.getBoundingClientRect();return {x:r.x,width:r.width,height:r.height,y:r.y};}));
assert.equal(archiveFieldBoxes.length,3);
assert.ok(archiveFieldBoxes.every(box=>Math.abs(box.width-archiveFieldBoxes[0].width)<=1&&Math.abs(box.height-archiveFieldBoxes[0].height)<=1&&Math.abs(box.x-archiveFieldBoxes[0].x)<=1));
assert.ok(archiveFieldBoxes[0].y<archiveFieldBoxes[1].y&&archiveFieldBoxes[1].y<archiveFieldBoxes[2].y);
await archiveYear.selectOption('');
assert.equal(await savedSettlements.getByRole('button',{name:/Anna Test · Nicht versendet/}).count(),1);
await archiveYear.selectOption('2024');
await archiveFilterToggle.click();
assert.equal(await archiveYear.isVisible(),false);
assert.equal(await savedSettlements.locator('.archive-filter-summary').getByRole('button',{name:'2024',exact:true}).isVisible(),true);
await savedSettlements.locator('.archive-filter-summary').getByRole('button',{name:'2024',exact:true}).click();
assert.equal(await archiveYear.isVisible(),true);
assert.equal(await archiveYear.inputValue(),'2024');
await archiveFilterToggle.click();
await page.setViewportSize(originalSize);
assert.equal(await archiveYear.isVisible(),true);
assert.equal(await archiveFilterToggle.isVisible(),false);
const historicalCheck=savedSettlements.getByRole('button',{name:'Als versendet markieren',exact:true});
await historicalCheck.click();
await savedSettlements.getByRole('button',{name:'Versandmarkierung zurücknehmen'}).click();
await savedSettlements.getByRole('button',{name:/Anna Test · Nicht versendet/}).click();
await page.getByText('Archivierte Vorschau Anna Test',{exact:true}).waitFor({state:'visible'});
await page.getByRole('button',{name:'Schließen',exact:true}).filter({visible:true}).click();
await page.getByText('Archivierte Vorschau Anna Test',{exact:true}).waitFor({state:'hidden'});
await savedSettlements.waitFor({state:'visible'});
const unexpectedDialogs = [];
const dismissUnexpectedDialog = async dialog => {
 unexpectedDialogs.push(dialog.message());
 await dialog.dismiss();
};
page.on('dialog', dismissUnexpectedDialog);
assert.equal(await savedSettlements.getByRole('button',{name:/Ben Test/}).count(),0);
assert.equal(await savedSettlements.getByText('Weitere gespeicherte Vorschauen',{exact:true}).count(),0);
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
const stableHeading=page.locator('#abrechnung .wizard-panel.active .step-heading h3');
const headingGap=(heading,next)=>heading.evaluate((el,selector)=>{
 const next=el.getRootNode().querySelector(selector);
 return next.getBoundingClientRect().top-(el.closest(".step-heading")||el).getBoundingClientRect().bottom;
},next);
const layoutSettled=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const stableStep=async index=>{
 await page.locator('.wizard-step').nth(index).evaluate(button=>button.click());
 await layoutSettled();
 assert.equal(await stableHeading.count(),1);
 assert.equal(await stableHeading.evaluate(el=>Number(el.closest('.wizard-panel').dataset.panel)),index);
};
for(const viewport of [{width:1280,height:720},{width:390,height:844}]){
 await page.setViewportSize(viewport);
 await stableStep(0);
 await stableHeading.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-98,behavior:'instant'}));
 const initialTop=await stableHeading.evaluate(el=>el.getBoundingClientRect().top);
 const initialGap=await headingGap(stableHeading,'#abrechnung .wizard-panel.active .wizard-intro');
 assert.ok(Math.abs(initialGap-6)<=1,JSON.stringify({viewport,initialGap}));
 for(const index of [1,2,3]){
  await stableStep(index);
  const top=await stableHeading.evaluate(el=>el.getBoundingClientRect().top);
  assert.ok(Math.abs(top-initialTop)<=2,JSON.stringify({viewport,index,initialTop,top}));
  const gap=await headingGap(stableHeading,'#abrechnung .wizard-panel.active .wizard-intro');
  assert.ok(Math.abs(gap-initialGap)<=1,JSON.stringify({viewport,index,initialGap,gap}));
 }
}
await page.setViewportSize(originalSize);
await layoutSettled();
await stableHeading.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-98,behavior:'instant'}));
await layoutSettled();
const step4Top=await stableHeading.evaluate(el=>el.getBoundingClientRect().top);
const startBilling=()=>page.locator('#showPreview').evaluate(button=>{
 const root=button.getRootNode();
 const status=root.querySelector('.billing-generation-status');
 const before=button.getBoundingClientRect();const label=button.textContent;
 const headingBefore=root.querySelector('#abrechnung .wizard-panel.active .step-heading h3').getBoundingClientRect().top;
 button.click();
 const after=button.getBoundingClientRect();const statusRect=status.getBoundingClientRect();
 return {headingBefore,beforeY:before.y,afterY:after.y,label,buttonText:button.textContent,disabled:button.disabled,
  backDisabled:button.parentElement.querySelector('[data-prev]').disabled,
  statusText:status.textContent,background:getComputedStyle(status).backgroundColor,bottom:statusRect.bottom};
});
const validateBusy=busy=>{
 assert.equal(busy.buttonText,busy.label);
 assert.equal(busy.disabled,true);
 assert.equal(busy.backDisabled,true);
 assert.match(busy.statusText,/Abrechnung wird erstellt/);
 assert.equal(busy.background,'rgb(237, 244, 252)');
 assert.ok(busy.bottom<=busy.afterY);
 assert.ok(Math.abs(busy.beforeY-busy.afterY)<=1,JSON.stringify(busy));
};
// Inject a PDF storage failure before any guest document is added. No data leaves this test.
await page.evaluate(()=>{
 window.originalPdfAdd=IDBObjectStore.prototype.add;
 IDBObjectStore.prototype.add=function(...args){
  if(this.name==='pdfs')throw Error('Test: Speicher nicht verfügbar.');
  return window.originalPdfAdd.apply(this,args);
 };
});
const archiveBeforeFailure=await page.evaluate(()=>localStorage.getItem('nic-settlement-archive-v1'));
const firstBusy=await startBilling();
validateBusy(firstBusy);
assert.ok(Math.abs(firstBusy.headingBefore-step4Top)<=2,JSON.stringify({step4Top,firstBusy}));
const generationStatus=page.locator('.billing-generation-status');
await generationStatus.getByText('Abrechnung konnte nicht sicher gespeichert werden.',{exact:true}).waitFor({timeout:30000});
assert.equal(await page.locator('#showPreview').isEnabled(),true);
assert.equal(await generationStatus.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 201, 68)');
assert.equal(await page.evaluate(()=>localStorage.getItem('nic-settlement-archive-v1')),archiveBeforeFailure);
assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'3');
await generationStatus.getByRole('button',{name:'Hinweis schließen'}).evaluate(el=>el.click());
assert.equal(await generationStatus.textContent(),'');
await page.evaluate(()=>{
 IDBObjectStore.prototype.add=window.originalPdfAdd;delete window.originalPdfAdd;
});
// Reproduce a browser scroll-anchor adjustment between a storage failure
// and retry. The finish title must retain the original step-four position.
await stableHeading.evaluate(el=>window.scrollBy({top:el.getBoundingClientRect().top-197,behavior:'instant'}));
await layoutSettled();
const retryBusy=await startBilling();
validateBusy(retryBusy);
// Ensure the induced scroll change actually occurred before retry.
assert.ok(Math.abs(retryBusy.headingBefore-firstBusy.headingBefore)>50,JSON.stringify({firstBusy,retryBusy}));
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
await layoutSettled();
const finishTop=await page.locator('.assistant-finish > h3').evaluate(el=>el.getBoundingClientRect().top);
assert.ok(Math.abs(step4Top-finishTop)<=2,JSON.stringify({step4Top,finishTop}));
const finishGap=await headingGap(page.locator('.assistant-finish > h3'),'.assistant-finish > h3 + p');
assert.ok(Math.abs(finishGap-6)<=1,JSON.stringify({finishGap}));
const automaticArchive = await page.evaluate(() => JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
assert.deepEqual(automaticArchive.filter(record => record.report && record.leaseId).map(record => record.leaseId).sort(), ['a','b']);
// Edit a historical snapshot in an isolated browser context with changed master data.
{
 const correction=await browser.newPage({viewport:{width:390,height:844}});
 try{
  correction.setDefaultTimeout(5000);
  await correction.route('http://localhost/**',serveSettlement);
  const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
  draft.leases.find(l=>l.id==='a').periods[0].operatingCosts='75';
  draft.units.find(u=>u.id==='u').area='63,50';
  draft.objects.find(o=>o.id==='o').fields.propertyCity='Teststadt';
  await correction.addInitScript(({draft,archive})=>{
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(draft));
   localStorage.setItem('nic-settlement-archive-v1',JSON.stringify(archive));
   window.NICNotice=message=>{window.lastNotice=message;};
  },{draft,archive:automaticArchive});
  await correction.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await correction.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
  await correction.getByRole('button',{name:'Abrechnungen filtern',exact:true}).click();
  await correction.locator('#settlementArchive').getByLabel('Jahr',{exact:true}).selectOption('2024');
  correction.once('dialog',d=>d.accept());
  await correction.locator('#settlementArchive .settlement-archive-row').filter({hasText:'Anna Test'}).getByRole('button',{name:'Abrechnung korrigieren'}).click();
  const area=correction.locator('#billingUnitArea.archive-changed');
  await area.waitFor({state:"attached"});
  assert.equal(await area.inputValue(),'63,50');
  assert.equal(await area.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 201, 68)');
  assert.equal(await correction.locator('#objectCity.archive-changed').inputValue(),'Teststadt');
  assert.equal(await correction.locator('.billing-master-group .archive-changed').count(),3);
  assert.equal(await correction.locator('#billingTenancySummary.archive-changed').count(),1);
  assert.equal(await correction.locator('.review-share.archive-changed').count(),2);
  assert.equal(await correction.evaluate(()=>window.lastNotice),'Daten haben sich geändert. Bitte prüfe die markierten Angaben.');
  await correction.locator('#objectCity').fill('Neuer Ort');
  await correction.locator('.billing-master-group').filter({has:area}).locator('summary').click();
  await correction.locator('.billing-master-group').filter({has:area}).locator('.archive-check').first().click();
  await correction.locator('#billingTenancySummary + .archive-check').click();
  assert.equal(await area.count(),0);
  assert.equal(await correction.locator('.billing-master-group').locator('.archive-changed,.archive-check').count(),0);
  assert.equal(await correction.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).objects.find(o=>o.id==='o').fields.propertyCity),'Teststadt');
  await clickWizard(correction,correction.locator('.wizard-step').nth(3));
  await correction.locator('.distribution-payment-editor input.archive-changed').waitFor();
  assert.match(await correction.locator('.distribution-payment-editor input.archive-changed').getAttribute('aria-label'),/Anna Test/);
 }finally{await correction.close();}
}
{
 const taxPage=await browser.newPage();
 try{
  taxPage.setDefaultTimeout(5000);
  await taxPage.route('http://localhost/**',serveSettlement);
  const draft=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
  draft.units.find(u=>u.id==='u').annualPropertyTax='170,00';
  const record=structuredClone(automaticArchive.find(r=>r.leaseId==='a'));
  const data=record.editData;
  const snapshot=JSON.parse(data.master);
  snapshot[1].annualPropertyTax='120,00';
  data.master=JSON.stringify(snapshot);
  data.rows.push(['umlagefaehig',['Grundsteuer','Direktzuordnung','120,00','1','1','120,00'],[],{taxSource:'120,00'}]);
  await taxPage.addInitScript(({draft,record})=>{
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(draft));
   localStorage.setItem('nic-settlement-archive-v1',JSON.stringify([record]));
   window.NICNotice=message=>{window.lastNotice=message;};
  },{draft,record});
  await taxPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await taxPage.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
  const list=taxPage.locator('#settlementArchive');
  await list.getByLabel('Jahr',{exact:true}).selectOption('2024');
  taxPage.once('dialog',d=>d.accept());
  await list.getByRole('button',{name:'Abrechnung korrigieren'}).click();
  const amount=taxPage.locator('.review-money.archive-changed');
  await amount.waitFor();
  assert.equal(await amount.inputValue(),'120,00');
  assert.equal(await amount.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 201, 68)');
  assert.equal(await taxPage.evaluate(()=>window.lastNotice),'Daten haben sich geändert. Bitte prüfe die markierten Angaben.');
  await amount.fill('170,00');
  assert.equal(await amount.count(),0);
  assert.equal(await taxPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).units.find(u=>u.id==='u').annualPropertyTax),'170,00');
 }finally{await taxPage.close();}
}
for(const [width,height] of [[1440,900],[820,1180],[1180,820],[390,844],[932,430]]){
 await page.setViewportSize({width,height});
 const wide=width>height?width>=1024:width>=701;
 const finish=page.locator('.assistant-finish');
 const finishProgress=finish.locator('.wizard-progress > summary');
 assert.match(await finishProgress.textContent(),/Schritt 5 von 5 · Prüfen \+ Senden/);
 assert.equal(await finishProgress.isVisible(),width<768||(width<1024&&height<=540));
 assert.equal(await finish.getByRole('button',{name:'Zur Abrechnungsübersicht',exact:true}).isVisible(),!wide);
 if(wide){
  const archive=page.locator('#settlementArchive');
  assert.equal(await archive.evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  const spacing=await archive.evaluate(el=>el.querySelector('.archive-filter-heading').getBoundingClientRect().top-el.querySelector('.assistant-pair').getBoundingClientRect().bottom);
  assert.ok(spacing>=44);
  const title=finish.getByRole('heading',{name:'Abrechnung erstellt und gespeichert'});
  const metrics=el=>{const box=el.getBoundingClientRect();return [getComputedStyle(el).fontSize,box.x,box.y-el.closest('.page').getBoundingClientRect().top];};
  const reference=await title.evaluate(el=>{
   const other=el.getRootNode().getElementById('einheiten');
   const current=el.closest('.page');
   const reference=other.querySelector('.page-head h2');
   current.classList.remove('active');other.classList.add('active');
   const box=reference.getBoundingClientRect();
   const result=[getComputedStyle(reference).fontSize,box.x,box.y-other.getBoundingClientRect().top];
   other.classList.remove('active');current.classList.add('active');
   return result;
  });
  const actual=await title.evaluate(metrics);
  assert.deepEqual(actual.slice(0,2),reference.slice(0,2));
  assert.ok(actual[2]>=reference[2],'The new stepper sits above the unchanged finish content');
 }
}
await page.setViewportSize(originalSize);
const previewPicker=page.getByRole('combobox',{name:'Erstellte Mieterabrechnung auswählen'});
const previewTenant=page.getByRole('button',{name:'Vorschau Mieter',exact:true});
assert.equal(await previewPicker.inputValue(),'');
assert.equal(await previewTenant.isDisabled(),true);
await previewPicker.selectOption(automaticArchive.find(record=>record.leaseId==='a').id);
await previewTenant.click();
const tenantPdf=page.locator('.settlement-direct-preview[open]');
const previewClose=tenantPdf.getByRole('button',{name:'Schließen',exact:true});
assert.equal(await previewClose.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
await previewClose.press('Tab');
await page.keyboard.press('Shift+Tab');
assert.equal(await previewClose.evaluate(el=>getComputedStyle(el).textDecorationLine),'underline');

assert.match(await tenantPdf.getByRole('status').textContent(),/Anna Test · 1 von 2/);
await tenantPdf.getByRole('button',{name:'Nächster Mieter',exact:true}).click();
assert.match(await tenantPdf.getByRole('status').textContent(),/Ben Test · 2 von 2/);
assert.equal(await tenantPdf.getByRole('button',{name:'Nächster Mieter',exact:true}).isDisabled(),true);
await page.evaluate(()=>{window.NICAccess={init:async()=>false};});
await tenantPdf.getByRole('button',{name:'Jetzt senden',exact:true}).click();
const selectedMail=page.getByRole('region',{name:'Abrechnung per E-Mail versenden',exact:true});
assert.equal(await selectedMail.locator('[name=recipient]').inputValue(),'ben@example.test');
for(const [width,height] of [[1440,768],[1024,768],[390,740]]){
 await page.setViewportSize({width,height});
 await selectedMail.locator('[name=recipient]').press('Tab');
 const layout=await selectedMail.evaluate(dialog=>{
  const field=name=>dialog.querySelector('[name="'+name+'"]');
  const message=field('message');
  message.value='Lange Nachricht\n'.repeat(20);message.dispatchEvent(new Event('input',{bubbles:true}));
  const cc=field('cc'),form=cc.form;
  const outline=getComputedStyle(cc),reach=parseFloat(outline.outlineWidth)+parseFloat(outline.outlineOffset);
  const fieldRect=cc.getBoundingClientRect(),formRect=form.getBoundingClientRect();
  const focusFits=cc.matches(':focus-visible') && reach>0 &&
   fieldRect.left-reach>=formRect.left && fieldRect.right+reach<=formRect.left+form.clientWidth;
  const style=getComputedStyle(message);
  const fiveLinesFit=message.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)+1>=5*parseFloat(style.lineHeight);
  return {focusFits,fiveLinesFit,outerScroll:dialog.scrollHeight-dialog.clientHeight,
   cc:field('cc').getBoundingClientRect().bottom,
   messageScroll:message.scrollHeight>message.clientHeight};
 });
 assert.ok(layout.outerScroll<=1 && layout.fiveLinesFit,JSON.stringify({width,height,...layout}));
 assert.ok(!layout.messageScroll && layout.focusFits,JSON.stringify(layout));
}
await page.setViewportSize(originalSize);
await selectedMail.getByRole('button',{name:'Abbrechen',exact:true}).click();
await tenantPdf.getByRole('button',{name:'Vorheriger Mieter',exact:true}).click();
assert.match(await tenantPdf.getByRole('status').textContent(),/Anna Test · 1 von 2/);
await tenantPdf.getByRole('button',{name:'Schließen',exact:true}).click();
const footerTexts=await page.evaluate(records=>{
 const walk=(node)=>typeof node==='string'?node:node[3].map(walk).join(' ');
 const footers=(node)=>typeof node==='string'?[]:(String(node[1]).split(/\s+/).includes('a4-footer')?[walk(node)]:node[3].flatMap(footers));
 return records.filter(record=>record.report).flatMap(record=>footers(record.report));
},automaticArchive);
assert.equal(footerTexts.length,3,'Every new statement has a footer');
for(const footer of footerTexts){assert.match(footer,/Vermieter\/in.*Eva Test/);assert.doesNotMatch(footer,/Bankverbindung|Fixture Bank|DE00123456789012345678|FIXTDE00/);}
const archiveRow=name=>savedSettlements.locator('.settlement-archive-row').filter({hasText:name});
await archiveRow('Ben Test').getByRole('button',{name:'Abrechnung versenden',exact:true}).click();
assert.equal(await selectedMail.locator('[name=recipient]').inputValue(),'ben@example.test');
assert.equal(await selectedMail.locator('button[type=submit]').isDisabled(),true);
await selectedMail.getByRole('button',{name:'Abbrechen',exact:true}).click();
const ownerArchiveRow=archiveRow('Vermieter gesamt');
const ownerSend=ownerArchiveRow.getByRole('button',{name:'Abrechnung versenden',exact:true});
assert.equal(await ownerSend.isEnabled(),true);
await ownerSend.click();
assert.equal(await selectedMail.locator('[name=recipient]').inputValue(),'eva@example.test');
await selectedMail.getByRole('button',{name:'Abbrechen',exact:true}).click();
await ownerArchiveRow.getByRole('button',{name:'Als versendet markieren',exact:true}).click();
await ownerArchiveRow.getByText('Versand selbst bestätigt',{exact:true}).waitFor();
const manual=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1')).find(row=>!row.leaseId));
assert.equal(manual.sentBy,'user');
assert.ok(Number.isFinite(Date.parse(manual.sentAt)));
assert.equal(manual.mailConfirmations.length,0);
await ownerArchiveRow.getByRole('button',{name:'Versandmarkierung zurücknehmen',exact:true}).click();
await ownerArchiveRow.getByText('Nicht versendet',{exact:true}).waitFor();
await page.evaluate(()=>{delete window.NICAccess;});
// Download icon must be font-independent and match the other archive controls.
for(const width of [1440,820,390]){
 await page.setViewportSize({width,height:900});
 const archiveDownload=archiveRow('Anna Test').getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'});
 const archivePrint=archiveRow('Anna Test').getByRole('button',{name:'Abrechnung drucken'});
 assert.equal(await archiveDownload.locator('svg').count(),1);
 assert.equal(await archiveDownload.locator('svg').getAttribute('viewBox'),'0 0 24 24');
 assert.equal(await archiveDownload.locator('svg').getAttribute('aria-hidden'),'true');
 const metrics=button=>button.evaluate(el=>{const svg=el.querySelector('svg'),r=svg.getBoundingClientRect(),style=getComputedStyle(svg),b=el.getBoundingClientRect();return [r.width,r.height,style.strokeWidth,b.width,b.height];});
 assert.deepEqual(await metrics(archiveDownload),await metrics(archivePrint),'Download and print use identical icon and button sizes');
}
await page.setViewportSize(originalSize);
const archiveDetail=page.locator('.settlement-archive').filter({has:page.getByRole('button',{name:'Schließen',exact:true})});
let openedName;
 const openArchived=async name=>{
  openedName=name;
  await archiveRow(name).getByRole('button',{name:'Vorschau öffnen'}).click();
  const canvases=archiveDetail.locator('canvas[aria-label^="PDF-Seite "]');
  await canvases.first().waitFor({state:'visible',timeout:30000});
  const total=Number((await canvases.first().getAttribute('aria-label')).split(' von ')[1]);
  await canvases.nth(total-1).waitFor({state:'visible',timeout:30000});
  const dimensions=await canvases.evaluateAll(nodes=>nodes.map(n=>({width:n.width,height:n.height,ratio:n.getBoundingClientRect().width/n.getBoundingClientRect().height})));
  assert.equal(dimensions.length,total);
  assert.ok(dimensions.every(n=>n.width>0&&n.height>0&&Math.abs(n.ratio-n.width/n.height)<.01));
  assert.ok(total>=(name==='Vermieter gesamt'?4:2),'Separate PDF pages required');
 };
 const snapshotCheck=async()=>page.evaluate(name=>{
  const record=JSON.parse(localStorage.getItem('nic-settlement-archive-v1')).find(r=>r.tenantName===name);
  const restore=node=>{
   if(typeof node==='string')return document.createTextNode(node);
   const [tag,cls,span,children]=node;
   const el=document.createElement(tag);el.className=cls;
   if(span)el.setAttribute('colspan',span);
   el.append(...children.map(restore));return el;
  };
  const report=restore(record.report);
  const body=report.querySelector('.tenant-content');
  return {text:body.textContent,tables:body.querySelectorAll('.a4-table').length,distribution:[...body.querySelectorAll('.billing-contact-fields')[1]?.querySelectorAll('dt')||[]].map(n=>n.textContent),letter:record.letter.map(x=>x[1]).join(' ')};
 },openedName);
const closeArchived=async()=>{await page.getByRole('button',{name:'Schließen',exact:true}).filter({visible:true}).click();};
const body={textContent:async()=>(await snapshotCheck()).text};
assert.deepEqual(unexpectedDialogs, []);
page.off('dialog', dismissUnexpectedDialog);
assert.equal(await page.locator('.preview-overlay').isVisible(),false);
assert.equal(await savedSettlements.locator('.settlement-archive-row').count(),3);
assert.match(await savedSettlements.locator('.settlement-archive-row').first().textContent(),/2024 · Testobjekt · 1 · Vermieter gesamt/);
await openArchived('Ben Test');
assert.match(await body.textContent(),/Ben Test/);
assert.doesNotMatch(await body.textContent(),/Anna Test/);
await closeArchived();
const restoreArchivedDraft=async (name='Anna Test')=>{
 await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 page.once('dialog',dialog=>dialog.accept());
 await archiveRow(name).getByRole('button',{name:'Abrechnung korrigieren'}).click();
};
assert.equal(await page.locator('.wizard-step.completed').count(),0);
await restoreArchivedDraft();
const position = page.locator('.review-position-row').first();
await position.locator('.review-note').evaluate(input => { input.value = 'Hinweis aus der Belegprüfung'; });
await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
await openArchived('Vermieter gesamt');
assert.match(await body.textContent(),/60,00.*31,00.*275,00/);
assert.match(await body.textContent(), /Hinweis aus der Belegprüfung/);
assert.match(await body.textContent(), /Nur Vermieter/);
await closeArchived();
const changePayment=async(name,value)=>{
 await restoreArchivedDraft(name);
 await clickWizard(page,page.locator('.wizard-step').nth(3));
 const table=page.locator('.distribution-summary');
 const input=table.getByRole('textbox',{name:'Geleistete Vorauszahlung für '+name+' in Euro',exact:true});
 await input.waitFor({state:'visible'});
 assert.ok(await input.inputValue(), 'Der vorgeschlagene Betrag soll vorausgefüllt sein');
 await input.fill(value);
 assert.match(await input.getAttribute('class'), /payment-pending/);
 await table.getByRole('button',{name:'Vorauszahlung für '+name+' übernehmen',exact:true}).click();
 assert.equal(await page.locator('.wizard-step').nth(3).getAttribute('aria-selected'),'true');
};
await changePayment('Anna Test','12,50');
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
await openArchived('Anna Test');
assert.doesNotMatch(await body.textContent(),/Ben|Nur Vermieter/);
assert.equal((await snapshotCheck()).tables,1);
assert.deepEqual((await snapshotCheck()).distribution,
 ['Wohnfläche gesamt','Ihre Wohnfläche','Einheiten gesamt','Ihre Einheit','Miteigentumsanteil gesamt','Ihr Miteigentumsanteil']);
assert.match(await body.textContent(),/Nachzahlung47,50/);
await closeArchived();
async function verifyPrint(tenant, otherTenant) {
 if(!pdfLibPath)return;
 const printed=page.waitForEvent('popup');
 await archiveRow(tenant+' Test').getByRole('button',{name:'Abrechnung drucken'}).click();
 const documentPage=await printed;
 try{
  const link=documentPage.getByRole('link',{name:'PDF öffnen / drucken'});
  await link.waitFor();
  assert.equal(await documentPage.title(),'Betriebskostenabrechnung 2024 – 1 – '+tenant+' Test');
  const bytes=Buffer.from(await link.evaluate(async a=>Array.from(new Uint8Array(await (await fetch(a.href)).arrayBuffer()))));
  assert.equal(bytes.subarray(0,5).toString(),'%PDF-');
  const pdf=await require(pdfLibPath).PDFDocument.load(bytes);
  assert.ok(pdf.getPageCount()>=2);
  assert.deepEqual(pdf.getPages()[0].getSize(),{width:595.28,height:841.89});
  assert.equal(await documentPage.locator('.a4-page').count(),0);
  const event=page.waitForEvent('download');
  await archiveRow(tenant+' Test').getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click();
  const saved=await event;
  assert.deepEqual(bytes,fs.readFileSync(await saved.path()),'Print must use exactly the archived PDF including attachments');
 }finally{await documentPage.close();}
 await page.evaluate(()=>{window.nicOriginalOpen=window.open;window.open=()=>null;});
 try{
  const event=page.waitForEvent('download');
  await archiveRow(tenant+' Test').getByRole('button',{name:'Abrechnung drucken'}).click();
  const fallback=await event;
  assert.equal(fs.readFileSync(await fallback.path()).subarray(0,5).toString(),'%PDF-');
 }finally{await page.evaluate(()=>{window.open=window.nicOriginalOpen;delete window.nicOriginalOpen;});}
}
async function verifyDownload(tenant, pages) {
 if (!pdfLibPath) return;
 const event = page.waitForEvent('download');
 await archiveRow(tenant+' Test').getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click();
 const download = await event.catch(async error => {
  throw error;
 });
 assert.match(download.suggestedFilename(),new RegExp('^Neustart-ImmoCheck_Betriebskostenabrechnung_2024_Testobjekt_1_'+tenant+'-Test_\\d{4}-\\d{2}-\\d{2}\\.pdf$'));
 const pdf = await require(pdfLibPath).PDFDocument.load(fs.readFileSync(await download.path()));
 assert.equal(pdf.getPageCount(), pages);
  for(const p of pdf.getPages().slice(0,2))assert.deepEqual(p.getSize(),{width:595.28,height:841.89});
}
await page.evaluate(() => {
 const layout = document.createElement('style');
 layout.textContent = ':root{--nic-body-font-family:serif;--nic-h1-font-size:31px;--nic-h2-font-size:19px;--nic-subtext-font-size:15px;--nic-hint-font-size:16px}';
 document.head.append(layout);
});
await openArchived('Anna Test');
// Archived PDFs retain the typography used when generated.
 await page.setViewportSize({width:390,height:844});
 const mobilePages=await archiveDetail.locator('canvas[aria-label^="PDF-Seite "]').evaluateAll(nodes=>nodes.map(n=>({width:n.getBoundingClientRect().width,ratio:n.getBoundingClientRect().width/n.getBoundingClientRect().height,native:n.width/n.height})));
 assert.ok(mobilePages.length>=2&&mobilePages.every(n=>n.width<=390&&Math.abs(n.ratio-n.native)<.01));
 await page.setViewportSize(originalSize);
 await closeArchived();
// Editing must load the archived positions, not the current transient form.
await restoreArchivedDraft();
await position.locator('.review-note').evaluate(input=>{input.value='Nicht gespeicherte Änderung';});
await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
page.once('dialog',dialog=>dialog.accept());
await archiveRow('Anna Test').getByRole('button',{name:'Abrechnung korrigieren'}).click();
assert.equal(await page.locator('.wizard-step[data-step="2"]').getAttribute('aria-selected'),'true');
assert.equal(await position.locator('.review-note').inputValue(),'Hinweis aus der Belegprüfung');
await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
await verifyPrint('Anna', 'Ben');
await verifyDownload('Anna', 4);
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
const benPayment = page.locator('.distribution-summary').getByRole('textbox', {
 name: 'Geleistete Vorauszahlung für Ben Test in Euro', exact: true
});
await benPayment.fill('280');
await benPayment.blur();
assert.equal(await benPayment.inputValue(), '280,00');
const paymentAlignment = await benPayment.evaluate(input => {
 const row = input.closest('tr');
 const message = row.nextElementSibling;
 const center = element => {
  const box = element.getBoundingClientRect();
  return box.top + box.height / 2;
 };
 return {
  offsets: [row.cells[0], row.cells[1], row.cells[3]].map(cell => Math.abs(center(cell) - center(input))),
  notice: message.textContent,
  yellow: getComputedStyle(row.querySelector('.settlement-highlight')).backgroundColor,
 };
});
assert.ok(paymentAlignment.offsets.every(offset => offset <= 1), JSON.stringify(paymentAlignment));
assert.doesNotMatch(paymentAlignment.notice, /Abweichung vom Vorschlag/);
assert.equal(paymentAlignment.yellow, 'rgb(246, 201, 68)');
assert.equal(await page.locator('.wizard-step').nth(3).getAttribute('aria-selected'), 'true');
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
assert.equal(await benPayment.inputValue(),'280,00','Reopening distribution must not discard an edited advance payment');
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
await openArchived('Ben Test');
assert.match(await body.textContent(), /Ihre Vorauszahlung280,00/);
assert.match(await body.textContent(), /Ihr Guthaben5,00/);
await closeArchived();
await changePayment('Ben Test','250,00');
await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
await verifyPrint('Ben', 'Anna');
await verifyDownload('Ben', 2);
const archived = await page.evaluate(() => JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
assert.equal(archived.filter(record => record.leaseId === 'a').length, 1);
assert.equal(archived.filter(record => record.leaseId === 'b').length, 1);
assert.equal(archived.filter(record => record.tenantName === 'Vermieter gesamt').length, 1);
const savedBen = savedSettlements.locator('.settlement-archive-row').filter({hasText:'Ben Test'});
if (pdfLibPath) {
 const owner = savedSettlements.locator('.settlement-archive-row').filter({hasText:'Vermieter gesamt'});
 const [ownerPdf] = await Promise.all([
  page.waitForEvent('download'),
  owner.getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click()
 ]);
 assert.match(ownerPdf.suggestedFilename(),/^Neustart-ImmoCheck_Betriebskostenabrechnung_2024_Testobjekt_1_Vermieter-gesamt_\d{4}-\d{2}-\d{2}\.pdf$/);
 const ownerDocument=await require(pdfLibPath).PDFDocument.load(fs.readFileSync(await ownerPdf.path()));
  assert.ok(ownerDocument.getPageCount()>=4);
  for(const p of ownerDocument.getPages())assert.deepEqual(p.getSize(),{width:595.28,height:841.89});
 const [savedPdf] = await Promise.all([
  page.waitForEvent('download'),
  savedBen.getByRole('button',{name:'Gespeichertes PDF mit Anlagen herunterladen'}).click()
 ]);
 assert.match(savedPdf.suggestedFilename(),/^Neustart-ImmoCheck_Betriebskostenabrechnung_2024_Testobjekt_1_Ben-Test_\d{4}-\d{2}-\d{2}\.pdf$/);
 assert.equal((await require(pdfLibPath).PDFDocument.load(fs.readFileSync(await savedPdf.path()))).getPageCount(), 2);
 const send=savedBen.getByRole('button',{name:'Abrechnung versenden'});
 let sentRequests=0;
 let centralMailReady=true;
 let verifiedReply='owner@example.test';
 await page.evaluate(()=>{
  window.NICAccess??={};
  window.NICAccess.settlementMail={
   status:async()=> (await fetch('/api/index.php?r=me')).json(),
   async request(route,body,session){
    const response=await fetch('/api/index.php?r='+route,{method:'POST',headers:{'Content-Type':'application/json','X-NIC-CSRF':session.csrf},body:JSON.stringify(body)});
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'Anfrage fehlgeschlagen.');
    return result;
   }
  };
 });
 await page.route('http://localhost/api/index.php?r=me',route=>route.fulfill({json:{settlementMailPersonalReplyReady:centralMailReady,csrf:'test-csrf',user:{id:'test-owner',email:'owner@example.test',mailReplyTo:verifiedReply,first_name:'Test',last_name:'Vermieter'}}}));
 await page.route('http://localhost/api/index.php?r=settlement-send',async route=>{
  sentRequests++;
  assert.equal(route.request().headers()['x-nic-csrf'],'test-csrf');
  const payload=route.request().postDataJSON();
  assert.equal(payload.recipient,'ben@example.test');
  assert.equal(payload.owner,'test-owner');
  assert.equal(payload.cc,'copy@example.test');
  assert.equal(payload.bcc,'','Guest fixture must not automatically copy to an unconfigured address');
  assert.equal(payload.subject,'Betriebskostenabrechnung 2024 – Testobjekt');
  assert.equal(payload.copyToSelf,undefined,'Standard or manual copies travel exclusively in BCC');
  assert.equal(payload.replyTo,undefined);
  assert.equal(payload.expectedReplyTo,'reply@example.test');
  assert.match(payload.pdfId,/^[a-f0-9-]{36}$/);
  assert.ok(Number.isFinite(Date.parse(payload.savedAt)));
  assert.equal(payload.pdf,undefined,'The backend reads the authenticated owner’s archived PDF');
  await route.fulfill({json:{smtpAccepted:true,sentAt:'2025-01-01T00:00:00Z'}});
 });
 await page.route('http://localhost/api/index.php?r=settlement-mail-address',async route=>{
  const request=route.request().postDataJSON();
  if(request.action==='test'){
   assert.deepEqual(request,{action:'test',expectedReplyTo:'reply@example.test'});
   await route.fulfill({json:{ok:true,smtpAccepted:true}});
   return;
  }
  assert.equal(request.email,'reply@example.test');
  if(request.action==='request')await route.fulfill({json:{ok:true}});
  else{
   assert.equal(request.code,'123456');
   verifiedReply='reply@example.test';
   await route.fulfill({json:{ok:true,replyTo:'reply@example.test'}});
  }
 });
 await send.click();
 const mailDialog=page.getByRole('region',{name:'Abrechnung per E-Mail versenden'});
 const mailOriginalViewport=page.viewportSize();
 for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1440,900]]){
  await page.setViewportSize({width,height});
  const layout=await mailDialog.evaluate(el=>{
   const form=el.querySelector('form'),message=form.elements.message;
   message.scrollIntoView({block:'center'});
   const field=message.getBoundingClientRect(),body=form.getBoundingClientRect();
   return {width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,
    overflow:form.scrollWidth-form.clientWidth,messageFits:field.top>=body.top-1&&field.bottom<=body.bottom+1,
    formScroll:form.scrollHeight-form.clientHeight};
  });
  assert.ok(layout.width<=width&&layout.overflow<=1,'Mail page must fit width '+width+'×'+height);
  assert.ok(layout.messageFits&&layout.formScroll<=1,'The page, not the form, scrolls '+width+'×'+height);
 }
 await page.setViewportSize(mailOriginalViewport);
 assert.equal(await mailDialog.locator('[name=method],[name=bcc],[name=replyTo],.mail-verification-fields').count(),0);
 await mailDialog.getByRole('button',{name:'Abbrechen'}).click();
 await page.evaluate(()=>{window.NICAccess.user={id:'test-owner',email:'owner@example.test'};});
 await page.locator('.settings-gear').click();
 await chooseSection(page.locator('.settings-dialog details').filter({has:page.locator('[data-section-option="mailkonfiguration"]')}),'mailkonfiguration');
 const mailConfig=page.locator('#mailkonfiguration');
 await mailConfig.getByText('Antwortadresse ändern',{exact:true}).click();
 for(const [width,height] of [[320,640],[390,844],[844,390],[768,1024],[1440,900]]){
  await page.setViewportSize({width,height});
  const geometry=await mailConfig.evaluate(el=>{
   const rect=node=>node.getBoundingClientRect();
   return {overflow:el.scrollWidth-el.clientWidth,rows:[...el.querySelectorAll('.mail-verification-row')].map(row=>({row:rect(row).width,input:rect(row.querySelector('input')).width,button:rect(row.querySelector('button')).width}))};
  });
  assert.ok(geometry.overflow<=1,'Mail settings must fit viewport '+width);
  for(const row of geometry.rows)assert.ok(row.input>0&&row.button>0&&row.input<=row.row+1&&row.button<=row.row+1);
 }
 await page.setViewportSize(mailOriginalViewport);
 await mailConfig.getByLabel('Persönliche E-Mail-Adresse').fill('reply@example.test');
 await mailConfig.getByRole('button',{name:'Code senden'}).click();
 await mailConfig.getByText('Ein Bestätigungscode wurde an die eingegebene Adresse gesendet.').waitFor();
 await mailConfig.getByLabel('Bestätigungscode').fill('123456');
 await mailConfig.getByRole('button',{name:'Adresse bestätigen'}).click();
 await mailConfig.getByText('Antwortadresse bestätigt.',{exact:true}).waitFor();
 await mailConfig.getByRole('button',{name:'Test-E-Mail an mich senden'}).click();
 await mailConfig.getByText('Der Mailserver hat die Test-E-Mail angenommen.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Einstellungen schließen',exact:true}).click();
 await page.evaluate(()=>{delete window.NICAccess.user;});
 assert.equal(sentRequests,0);
 await send.click();
 assert.equal(await mailDialog.locator('[data-reply-value]').textContent(),'reply@example.test');
 await mailDialog.getByLabel('CC',{exact:true}).fill('copy@example.test');
 assert.equal(await mailDialog.locator('input[name=copyToSelf]').count(),0,'No redundant self-copy checkbox');
 assert.equal(await mailDialog.locator('[name=bcc]').count(),0);
 await mailDialog.getByRole('button',{name:'Versenden',exact:true}).click();
 const mailSuccess=page.locator('.settlement-mail-success');
 await mailSuccess.getByText('Erfolgreich versendet',{exact:true}).waitFor();
 assert.match(await mailSuccess.textContent(),/ben@example.test/);
 await mailSuccess.getByRole('button',{name:'Zur manuellen Erfassung'}).click();
 await page.locator('#abrechnung [data-panel="1"].active').waitFor({state:'visible'});
 await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 await savedBen.getByRole('button',{name:/Ben Test · Versendet/}).waitFor();
 centralMailReady=false;
 await send.click();
 assert.equal(await mailDialog.locator('[name=method]').count(),0);
 await mailDialog.getByText('E-Mail-Versand derzeit nicht verfügbar.',{exact:false}).waitFor();
 assert.equal(await mailDialog.getByRole('button',{name:'Versenden',exact:true}).isDisabled(),true);
 await mailDialog.getByRole('button',{name:'Abbrechen'}).click();
 await mailDialog.waitFor({state:'detached'});
 const savedMailSettings=await page.evaluate(()=>{
  const previous=window.NICSettings?.current?.access?.mail||null;
  window.NICSettings??={};
  window.NICSettings.current??={};
  window.NICSettings.current.access??={};
  window.NICSettings.current.access.mail={...(previous||{}),account:'hidden'};
  return previous;
 });
 await send.click();
 assert.equal(await mailDialog.locator('[name=method]').count(),0);
 assert.equal(await mailDialog.getByRole('button',{name:'Eigenes E-Mail-Konto verbinden'}).count(),0);
 await mailDialog.getByRole('button',{name:'Abbrechen'}).click();
 await page.evaluate(previous=>{window.NICSettings.current.access.mail=previous;},savedMailSettings);
 assert.equal(sentRequests,1);
 // Authenticated account preference persistence and OAuth delivery are covered by the dedicated server fixtures.
 await page.evaluate(()=>{delete window.NICAccess.user;});
 await restoreArchivedDraft('Ben Test');
 await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
 await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
 await savedBen.getByRole('button',{name:/Ben Test · Versendet/}).waitFor();
 await changePayment('Ben Test','251,00');
 page.once('dialog',async dialog=>{
  assert.match(dialog.message(),/Korrektur speichern/);
  await dialog.dismiss();
 });
 await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
 await page.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 await savedBen.getByRole('button',{name:/Ben Test · In Bearbeitung/}).waitFor();
  assert.equal(await savedBen.getByRole('button',{name:'Abrechnung versenden'}).isDisabled(),true);
  const editingArchive=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
  assert.ok(editingArchive.filter(r=>r.unitId==='u'&&String(r.year)==='2024').every(r=>r.editing===true));
  assert.ok(editingArchive.some(r=>r.tenantName==='Ben Test'&&r.sentAt));
 page.once('dialog',async dialog=>{
  assert.match(dialog.message(),/Korrektur speichern/);
  await dialog.accept();
 });
 await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
 await savedBen.getByRole('button',{name:/Ben Test · Korrigiert V1 · Nicht versendet/}).waitFor();
 await changePayment('Ben Test','252,00');
 await page.locator('[data-page="abrechnung"]').evaluate(el=>el.click());
await clickWizard(page,page.locator('.wizard-step').nth(3));
await page.locator('#showPreview').click();
await page.locator('#showPreview:not(:disabled)').waitFor({state:'attached',timeout:30000});
 await savedBen.getByRole('button',{name:/Ben Test · Korrigiert V2 · Nicht versendet/}).waitFor();
}
await openArchived('Ben Test');
 assert.match((await snapshotCheck()).letter,/Ben Test/);
 await page.getByRole('button',{name:'Schließen',exact:true}).filter({visible:true}).click();
assert.equal(await page.locator('#saveSettlementDraft, #previewReady').count(), 0);
assert.equal(await page.getByRole('button',{name:'Abrechnung lokal speichern',exact:true}).count(), 0);
const readDraft = () => page.evaluate(() => JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
assert.equal((await readDraft()).fields.wizardYear, undefined);
await restoreArchivedDraft();
assert.equal((await readDraft()).fields.wizardYear, '2024');
assert.equal((await readDraft()).rows[0][3].note, 'Hinweis aus der Belegprüfung');
await page.locator('#reviewUnit').evaluate(input => { input.value = '2'; });
await page.locator('#showPreview').evaluate(button => button.click());
assert.equal((await readDraft()).fields.reviewUnit, '1');
assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'), '1');
await page.locator('#reviewUnit').evaluate(input => { input.value = '1'; });
await clickWizard(page,page.locator('.wizard-step[data-step="2"]'));
// Verify navigation independently of responsive layout, so a rejected transition is not misdiagnosed as a CSS defect.
assert.equal(await page.locator('.wizard-step[data-step="2"]').getAttribute('aria-selected'),'true', 'Navigation to Positions must succeed for an existing draft');
await page.locator('.wizard-panel[data-panel="2"]').waitFor({state:'visible'});
await page.locator('#unitReviewTable').waitFor({state:'visible'});
assert.equal(await page.locator('#showReceipts').count(),0,'Removed archive shortcut must not return');
for(const width of [1440,768,390]){
 await page.setViewportSize({width,height:900});
 await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
 const table=await page.locator('#unitReviewTable').evaluate(el=>({width:el.getBoundingClientRect().width,page:document.documentElement.scrollWidth}));
 assert.ok(table.width>0 && table.page<=width,JSON.stringify({width,...table}));
}
await clickWizard(page,page.locator('.wizard-step').nth(0));
await page.locator('.table-import-panel').waitFor({state:'hidden'});
page.once('dialog', dialog => dialog.accept());
await page.locator('#wegUploadInput').setInputFiles({
 name:'positionen.csv',mimeType:'text/csv',
 buffer:Buffer.from('Kostenposition;Verteilungsrelevanter Betrag;Ihr Betrag\nGrundsteuer;1.234,56;12,34'),
});
await page.locator('.table-import-panel').getByText('1 Datensätze erkannt', {exact:false}).waitFor();
const positionMapping = page.getByRole('combobox', {name:'Zuordnung Kostenposition', exact:true});
assert.deepEqual(await positionMapping.locator('optgroup').evaluateAll(groups => groups.map(group => group.label)),
 ['Kontakte – Mieterdaten', 'Objekte', 'Einheiten', 'Mieterabrechnung']);
assert.equal(await positionMapping.locator('option:checked').textContent(), 'Mieterabrechnung · Position');
assert.equal(await positionMapping.locator('option[value="objectArea"]').textContent(),
 'Objekte · ' + await page.locator('label[for="propertyArea"]').textContent());
assert.equal(await positionMapping.locator('xpath=../..').locator('td').first().textContent(), 'Kostenposition');
assert.equal(await page.getByText('Sichtbare auswählen').locator('input').isChecked(), true);
await page.getByRole('button',{name:'Import übernehmen',exact:true}).click();
assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'), '1');
assert.equal(await page.locator('.position-balance-panel').getAttribute('open'),null);
await openWizard(page);
assert.equal(await page.locator('.wizard-step').nth(0).locator('.wizard-completion-mark').isVisible(),true);
assert.ok(await page.locator('.review-result').evaluateAll(fields => fields.some(field => field.value === '12,34')));
await page.route('http://localhost/ocr-test', route => route.fulfill({
 json: [{text:'Heizkostenabrechnung\nKeine Einzelabrechnung'}],
}));
page.once('dialog', dialog => dialog.accept());
await page.locator('#wegUploadInput').setInputFiles({
 name:'beleg.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-test'),
});
await page.getByText('Keine Einzelabrechnung erkannt.',{exact:true}).waitFor();
assert.equal(await page.locator('#ocrIntakeLog textarea').inputValue(),'Heizkostenabrechnung\nKeine Einzelabrechnung');
const importLogToggle=page.locator('.import-log-section > summary');
const activeLogDetail=page.locator('#ocrIntakeLog');
assert.equal(await activeLogDetail.isVisible(),false);
await importLogToggle.press('Enter');
assert.equal(await importLogToggle.evaluate(el=>el.parentElement.open),true);
assert.equal(await importLogToggle.evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
await activeLogDetail.locator('..').locator('.contact-row button').filter({hasText:'Import '}).click();
await activeLogDetail.getByRole('button',{name:'Importprotokoll herunterladen'}).waitFor({state:'visible'});
await importLogToggle.click();
assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).ocrImportAudit.rawText),'Heizkostenabrechnung\nKeine Einzelabrechnung');
assert.equal(await page.locator('.review-position-row').count(),0);
assert.equal(await page.locator('.wizard-step.completed').count(),0);
await page.unroute('http://localhost/ocr-test');
await page.route('http://localhost/ocr-test', route => route.fulfill({
 json: {},
}));
await page.locator('#wegUploadInput').setInputFiles({
 name:'fehler.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-test'),
});
const failedImportStatus=page.locator('#uploadSelection');
await failedImportStatus.filter({hasText:'Beleg nicht eingelesen. Bitte erneut versuchen.'}).waitFor();
assert.doesNotMatch(await failedImportStatus.textContent(),/Erkennungsdienst|PaddleOCR|Tesseract|keine Seiten zurückgegeben/i);
await importLogToggle.click();
await page.locator('#ocrIntakeLog').locator('..').locator('.contact-row button').filter({hasText:'Import '}).click();
await page.locator('#ocrIntakeLog').waitFor({state:'visible'});
await importLogToggle.click();
assert.match(await page.locator('#ocrIntakeLog').textContent(),/Fehlgeschlagen/);
const failedOcr=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).ocrImportAudit);
assert.equal(failedOcr.phase,'Fehlgeschlagen');
assert.match(failedOcr.error,/keine Seiten zurückgegeben/);
assert.equal(await page.locator('.review-position-row').count(),0);
assert.equal(await page.locator('.wizard-step.completed').count(),0);
await page.unroute('http://localhost/ocr-test');
await page.route('http://localhost/ocr-test', route => route.fulfill({
 json: [
  {text:['Gesamtabrechnung', 'Umlagefähige Kosten', 'Grundsteuer 999,00 €']},
  {text:[
   'Einzelabrechnung', 'Wohnungsnummer: 1', 'Umlagefähige Kosten',
   'Grundsteuer 350,00 € Direktzuordnung 350,00 €',
   'Müllabfuhr 180,00 € Direktzuordnung 180,00 €',
   'Gebäudeversicherung 240,00 € Direktzuordnung 240,00 €',
   'Zwischensumme 770,00 €', 'Nicht umlagefähige Kosten',
   'Hausverwaltung 300,00 € Direktzuordnung 300,00 €',
   'Erhaltungsrücklage 500,00 € Direktzuordnung 500,00 €',
   'Zwischensumme 800,00 €',
  ]},
 ],
}));
await page.locator('#wegUploadInput').setInputFiles(fixturePath('weg-jahresabrechnung-2024.pdf'));
await page.locator('#uploadSelection').filter({hasText:'5 Positionen'}).waitFor({state:'attached'});
const importedAmounts = await page.locator('.review-money').evaluateAll(fields => fields.map(field => field.value));
for (const amount of ['350,00', '180,00', '240,00', '300,00', '500,00']) {
 assert.ok(importedAmounts.includes(amount), 'Missing imported amount: ' + amount);
}
assert.ok(!importedAmounts.includes('999,00'));
const savedOcr = await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
assert.equal(savedOcr.ocrImportAudit.imported,5);
assert.equal(savedOcr.ocrImportAudit.pagesRead,1);
assert.equal(savedOcr.ocrImportAudit.pagesTotal,2);
assert.match(savedOcr.ocrImportAudit.statusDetail,/1 von 2 Seiten ausgewertet/);
assert.match(savedOcr.ocrImportAudit.statusDetail,/5 Positionen übernommen/);
assert.equal(savedOcr.ocrImportAudit.total,1570);
assert.equal(savedOcr.rows.filter(row=>row[3]?.ocrValues).length,5);
assert.ok(savedOcr.rows.some(row=>row[3]?.ocrValues?.total==='350,00'));
assert.equal(await page.locator('#ocrImportAudit').count(),0);
assert.equal(await page.locator('#settlementImportLogs #ocrIntakeLog').count(),1);
assert.equal(await page.locator('#settlementImportLogs').count(),1);
const unifiedLogs=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-import-logs-v1')));
assert.equal(unifiedLogs.filter(log=>log.type==='ocr').length,3);
assert.ok(unifiedLogs.some(log=>log.type==='table'||Array.isArray(log.accepted)));
assert.equal(unifiedLogs[0].audit.imported,5);
assert.ok(unifiedLogs.some(log=>log.audit?.phase==='Fehlgeschlagen'));
assert.ok(unifiedLogs.some(log=>log.audit?.rawText==='Heizkostenabrechnung\nKeine Einzelabrechnung'));
assert.equal(new Set(unifiedLogs.map(log=>log.id)).size,unifiedLogs.length);
 // Synthetic OCR transcript based on the layout of a photographed WEG statement.
 // No original image, address, account numbers or names of persons are stored.
 const photoPage=await browser.newPage();
 await photoPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await photoPage.addInitScript(()=>{window.nicWegImportEndpoint='/ocr-test';});
 const operating=[
 ['Hausmeister','100,00','10,00'],['Gartenpflege','200,00','20,00'],['Winterdienst','300,00','30,00'],
 ['Gebäudereinigung','400,00','40,00'],['Glasreinigung','500,00','50,00'],['Gebäudeversicherung','600,00','60,00'],
 ['Haftpflichtversicherung','700,00','70,00'],['Beleuchtung','800,00','80,00'],['Breitbandkabelgebühren','900,00','90,00'],
 ['Entwässerung','100,00','10,00'],['Straßenreinigung','200,00','20,00'],['Müllgebühren','300,00','30,00'],
 ['Rauchmelderservice','400,00','40,00'],['Wartung Rauchabzug','500,00','50,00'],['Ungezieferbekämpfung','600,00','60,00']];
 const owner=[
 ['Laufende Erhaltung Haus A','Wohnfläche 1','120,00','1200,00','',''],
 ['Laufende Erhaltung Haus B','Wohnfläche 2','200,00','2000,00','100,00','10,00'],
 ['Laufende Erhaltung Haus C','Wohnfläche 3','300,00','3000,00','',''],
 ['Erhaltung allgemein','Wohnfläche ges.','400,00','1000,00','100,00','40,00'],
 ['Erhaltung aus Rücklage','Wohnfläche ges.','500,00','1000,00','100,00','50,00'],
 ['Rücklagenentnahme','Wohnfläche ges.','-500,00','1000,00','100,00','-50,00'],
 ['Verwaltervergütung','Wohneinheiten','1000,00','10','1','100,00'],
 ['Beiratsaufwandsentschädigung','Wohnfläche ges.','100,00','1000,00','100,00','10,00'],
 ['Kontoführungsgebühren','Wohnfläche ges.','100,00','1000,00','100,00','10,00'],
 ['Mahngebühren','Mahngebühren','7,50','','',''],
 ['Raumkosten ETV','Wohnfläche ges.','100,00','1000,00','100,00','10,00'],
 ['Gerichts- & Anwaltskosten','Wohnfläche ges.','100,00','1000,00','100,00','10,00'],
 ['Honorare Sachverständige','Wohnfläche ges.','100,00','1000,00','100,00','10,00']];
 const transcript=['B. EINZELJAHRESABRECHNUNG 2025','Verteilerschlüssel Gesamtverteiler Ihr Anteil Ihr Betrag','1. umlagefähige Kosten',
 ...operating.map(([name,total,amount],i)=>'801'+String(i).padStart(2,'0')+' 0 '+name+' m² Wohnfläche ges. '+total+' € : 1000,00 m² x 100,00 = '+amount+' €'),
 '80500 0 Heiz- & Wasserkosten Abrechnung Kalo 2000,00 € : € x = 200,00 €','Kosten umlagefähig 8500,00 € 850,00 €',
 '2. nicht umlagefähige Kosten',...owner.map(([name,key,total,base,part,amount],i)=>'806'+String(i).padStart(2,'0')+' 0 '+name+' '+key+' '+total+' € : '+base+' x '+part+' = '+amount+' €'),
 'Kosten nicht umlagefähig 2527,50 € 200,00 €','Zwischensumme Kosten 11027,50 € 1050,00 €',
 'Zuführung zur Erhaltungsrücklage','80691 0 Rücklagenzuführung m² Wohnfläche ges. 1000,00 € : 1000,00 m² x 100,00 = 100,00 €','Beiträge zur Rücklage 1000,00 € 100,00 €',
 'Abrechnungssumme 12027,50 € 1150,00 €','verrechnet mit dem Hausgeld-Soll 13000,00 € 1300,00 €','Abrechnungsspitze 972,50 € 150,00 €'];
 await photoPage.route('http://localhost/ocr-test',route=>route.fulfill({json:[{text:transcript}]}));
 await photoPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await photoPage.locator('#wegUploadInput').waitFor({state:'attached',timeout:10000});
 await photoPage.locator('#wegUploadInput').setInputFiles({name:'synthetischer-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from('synthetic OCR response; no real photo')});
 await photoPage.locator('#uploadSelection').filter({hasText:'30 Positionen'}).waitFor({state:'attached',timeout:15000});
 const photoDraft=await photoPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const photoRows=photoDraft.rows.filter(row=>row[3]?.ocrValues);
 assert.equal(photoRows.length,30);
 for(const [house,base] of [['A','1200,00'],['B','2000,00'],['C','3000,00']]){
  const row=photoRows.find(row=>row[3].ocrValues.name==='Laufende Erhaltung Haus '+house);
  assert.ok(row,'Missing distinct house '+house);
  assert.equal(row[3].ocrValues.base,base);
  if(house!=='B')assert.equal(row[3].ocrValues.share,'');
 }
 assert.ok(photoRows.some(row=>row[3].ocrValues.total==='-500,00'&&row[3].ocrValues.share==='-50,00'));
 assert.ok(photoRows.some(row=>row[3].ocrValues.external&&row[3].ocrValues.share==='200,00'));
 assert.ok(!photoRows.some(row=>/Abrechnungsspitze|Hausgeld-Soll/.test(row[3].ocrValues.name)));
 await photoPage.close();
 const damagedPage=await browser.newPage();
 await damagedPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html; charset=utf-8',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await damagedPage.addInitScript(()=>{window.nicWegImportEndpoint='/ocr-test';});
 const damaged=['Einzeljahresabrechnung 2025','Verteilerschlüssel Gesamtverteiler Ihr Anteil Ihr Betrag','Umlagefähige Kosten',
 'v 00 Winterdienst m² Wohnfläche ges. 400,00 € : 1000,00 m² X 100,00 = 40,00 €',
 '80260 0 Beleuchtung m² Wohnfläche ges. 7.581536 1000,00 m² X 100,00 = 42,18 €',
 'Kosten umlagefähig 821,80 € 82,18 €',
 'Zuführung zur Erhaltungsrücklage','80691 00 _Rücklagezuführung m² Wohnfläche ges. 1000,00 € : 1000,00 m² N 100,00 = 100,00 €',
 'Beiträge zur Rücklage 1000,00 € 100,00 €','Abrechnungssumme 1821,80 € 182,18 €'];
 await damagedPage.route('http://localhost/ocr-test',route=>route.fulfill({json:[{text:damaged}]}));
 await damagedPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await damagedPage.locator('#wegUploadInput').setInputFiles({name:'ocr-fehler-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from('synthetic OCR response')});
 await damagedPage.locator('#uploadSelection').filter({hasText:'3 Positionen'}).waitFor({state:'attached',timeout:15000});
 const damagedDraft=await damagedPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const damagedRows=damagedDraft.rows.filter(row=>row[3]?.ocrValues);
 assert.equal(damagedRows.length,3);
 const winter=damagedRows.find(row=>row[3].ocrValues.name==='Winterdienst');
 assert.equal(winter[3].ocrValues.total,'400,00');assert.equal(winter[3].ocrValues.share,'40,00');
 const light=damagedRows.find(row=>row[3].ocrValues.name==='Beleuchtung');
 assert.equal(light[3].ocrValues.total,'');assert.equal(light[3].ocrValues.share,'42,18');assert.equal(light[3].ocrValues.uncertainTotal,'7.581536');assert.ok(light[2].includes('money'));
 const reserve=damagedRows.find(row=>row[3].ocrValues.name==='Zuführung zur Erhaltungsrücklage');
 assert.equal(reserve[0],'ruecklage');assert.equal(reserve[3].ocrValues.share,'100,00');
 assert.ok(damagedDraft.ocrImportAudit.phase.includes('Prüfung erforderlich'));
 await damagedPage.close();
 const columnPage=await browser.newPage();
 await columnPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript; charset=utf-8',body:source}:{contentType:'text/html; charset=utf-8',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await columnPage.addInitScript(()=>{window.nicWegImportEndpoint='/ocr-test';});
 const columns=['Wohngeldeinzelabrechnung 2025','Objekt: WEG Musterstraße 12, 12345 Musterstadt','Wohnungsnummer: 092','Wohneinheiten gesamt: 8','Gesamtwohnfläche: 1.000,00','Wohnfläche: 50,00','Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag','Einnahmen','Waschgeld -100,00 € Wohnfläche 1.000,0000 50,0000 -5,00 €','Zwischensumme -100,00 € -5,00 €','Üblicherweise umlagefähige Kosten','Hausstrom Haus 1-3 100,00 € Wohnflache Hs. 1-3 500,0000 0,0000 0,00 €','Hausstrom Haus 5-11 200,00 € wohnfäche Hs. 5-11 500,0000 50,0000 20,00 €','Zwischensumme 300,00 € 20,00 €','Nicht umlagefähige Kosten','Reparaturen 1-11 / 32-44 100,00 € Wohnfläche 1.000,0000 50,0000 5,00 €','Zwischensumme 100,00 € 5,00 €','Summe 300,00 € 20,00 €','Ihre Vorauszahlungen betrugen im Abrechnungszeitraum 20,00 €','Instandhaltungsrücklage','Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag','Zuführung Rücklage Haus 5-11 100,00 € Wohnfläche Hs. 5-11 500,0000 50,0000 10,00 €','Entnahme Rücklage Tiefgarage -50,00 € MEA Tiefgarage 165,0000 0,0000 0,00 €','Summe 50,00 € 10,00 €'];
 await columnPage.route('http://localhost/ocr-test',route=>route.fulfill({json:[{text:columns}]}));
 await columnPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await columnPage.locator('#wegUploadInput').setInputFiles({name:'spalten-test.jpg',mimeType:'image/jpeg',buffer:Buffer.from('synthetic OCR response')});
 await columnPage.locator('#uploadSelection').filter({hasText:'6 Positionen'}).waitFor({state:'attached',timeout:15000});
 const columnDraft=await columnPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const columnRows=columnDraft.rows.filter(row=>row[3]?.ocrValues);
 assert.equal(columnRows.length,6);
 assert.equal(columnDraft.fields.objectName,'WEG Musterstraße 12, 12345 Musterstadt');
 assert.equal(columnDraft.fields.reviewUnit,'092');
 assert.equal(columnDraft.fields.billingObjectUnits,'8');
 assert.equal(columnDraft.fields.billingUnitArea,'50,00');
 assert.equal(columnDraft.objects.length,0);
 const newAssignment=columnPage.getByRole('dialog',{name:'Erkannte Stammdaten zuordnen'});
 assert.equal(await newAssignment.count(),0,'No assignment dialog during import');
 await clickWizard(columnPage,columnPage.locator('.wizard-step').nth(2));
 await newAssignment.waitFor({state:'visible'});
 assert.equal(await newAssignment.locator('#ocrMasterObject').inputValue(),'');
 assert.match(await newAssignment.locator('#ocrMasterObject option[value="__new__"]').textContent(),/WEG Musterstraße 12/);
 await newAssignment.locator('#ocrMasterObject').selectOption('__new__');
 await newAssignment.locator('#ocrMasterUnit').selectOption('__new__');
 await newAssignment.getByRole('button',{name:'Auswahl bestätigen'}).click();
 await newAssignment.waitFor({state:'detached'});
 await clickWizard(columnPage,columnPage.locator('.wizard-step').nth(2));
 assert.equal(await newAssignment.count(),0,'New identity is confirmed only once');
 assert.equal(await columnPage.locator('.wizard-panel.active').getAttribute('data-panel'),'1','Missing landlord prevents advancement');
 const approvedNew=await columnPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.equal(approvedNew.ocrImportAudit.masterContext.approvedObject,'__new__');
 assert.equal(approvedNew.ocrImportAudit.masterContext.approvedUnit,'__new__');
 assert.equal(approvedNew.objects.length,0,'Confirmation prepares the master data; creation occurs only when proceeding with valid data');
 assert.equal(approvedNew.units.length,0);
 const scoped=columnRows.find(row=>row[3].ocrValues.name==='Hausstrom Haus 5-11');
 assert.equal(scoped[3].ocrValues.base,'500,0000');assert.equal(scoped[3].ocrValues.part,'50,0000');assert.equal(scoped[3].ocrValues.sourceKey,'wohnfäche Hs. 5-11');
 assert.equal(columnDraft.ocrImportAudit.verification.checked,5);
 assert.equal(columnDraft.ocrImportAudit.verification.references.wohngeld[0],'300,00');
 assert.equal(columnDraft.ocrImportAudit.verification.references.ruecklage[0],'50,00');
 assert.deepEqual(columnDraft.references.wohngeld,['300,00','20,00'],'Wohngeldabschluss becomes a separate independent reference');
 assert.deepEqual(columnDraft.references.ruecklage,['50,00','10,00']);
 assert.deepEqual(columnDraft.references.all,['',''],'Wohngeld without reserves must not populate the grand total');

 await columnPage.close();
 const permutedPage=await browser.newPage();
 await permutedPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript; charset=utf-8',body:source}:{contentType:'text/html; charset=utf-8',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await permutedPage.addInitScript(()=>{window.nicWegImportEndpoint='/ocr-test';});
 const permuted=['Wohngeldeinzelabrechnung 2025','Ihr Betrag Kostenart Anteil Umlageschlüssel Gesamtbetrag Basis','Umlagefähige Kosten','20,00 € Hausstrom Haus 5-11 50,0000 Wohnfläche Hs. 5-11 200,00 € 500,0000','Teilsumme 20,00 € 200,00 €','Gesamtsumme 20,00 € 200,00 €','Instandhaltungsrücklage','Abrechnungsposition Gesamtbetrag Umlageschlüssel Basis Anteil Ihr Betrag','Zuführung Rücklage Haus 5-11 100,00 € Wohnfläche Hs. 5-11 500,0000 50,0000 10,00 €','Endsumme 100,00 € 10,00 €'];
 await permutedPage.route('http://localhost/ocr-test',route=>route.fulfill({json:[{text:permuted}]}));
 await permutedPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await permutedPage.locator('#wegUploadInput').setInputFiles({name:'spalten-reihenfolge.jpg',mimeType:'image/jpeg',buffer:Buffer.from('synthetic OCR response')});
 await permutedPage.locator('#uploadSelection').filter({hasText:'2 Positionen'}).waitFor({state:'attached',timeout:15000});
 const permutedDraft=await permutedPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const permutedRows=permutedDraft.rows.filter(row=>row[3]?.ocrValues);
 assert.equal(permutedRows.length,2);
 const permutedRow=permutedRows.find(row=>row[3].ocrValues.name==='Hausstrom Haus 5-11')[3].ocrValues;
 assert.equal(permutedRow.total,'200,00');assert.equal(permutedRow.share,'20,00');assert.equal(permutedRow.base,'500,0000');assert.equal(permutedRow.part,'50,0000');
 assert.deepEqual(permutedDraft.ocrImportAudit.verification.references.wohngeld,['200,00','20,00']);
 await permutedPage.close();

assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'), '1');
await openWizard(page);
assert.equal(await page.locator('.wizard-step').nth(0).locator('.wizard-completion-mark').isVisible(),true);
const ocrAssignment=page.getByRole('dialog',{name:'Erkannte Stammdaten zuordnen'});
// An unambiguous import is accepted automatically; ambiguous imports require confirmation on advancing.
assert.equal(await ocrAssignment.count(),0,'Import does not open a second confirmation automatically');
await clickWizard(page,page.locator('.wizard-step').nth(2));
if(!await ocrAssignment.count()){
 await clickWizard(page,page.locator('.wizard-step').nth(1));
 const autoAssigned=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.equal(autoAssigned.ocrImportAudit.masterContext.approvedObject,'o');
 assert.equal(autoAssigned.ocrImportAudit.masterContext.approvedUnit,'u');
} else {
const beforeAssignment=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
await ocrAssignment.getByRole('button',{name:'Noch nicht übernehmen'}).click();
await ocrAssignment.waitFor({state:'detached'});
const afterCancel=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
assert.deepEqual(afterCancel.objects,beforeAssignment.objects);
assert.deepEqual(afterCancel.units,beforeAssignment.units);
assert.deepEqual(afterCancel.rows,beforeAssignment.rows);
await clickWizard(page,page.locator('.wizard-step').nth(2));
await ocrAssignment.waitFor({state:'visible'});
assert.ok(await ocrAssignment.locator('#ocrMasterObject option[value="o"]').count(),'Saved object is offered for OCR assignment');
await ocrAssignment.locator('#ocrMasterObject').selectOption('o');
await ocrAssignment.locator('#ocrMasterUnit').selectOption('u');
await ocrAssignment.getByRole('button',{name:'Auswahl bestätigen'}).click();
await ocrAssignment.waitFor({state:'detached'});
const assignedExisting=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
assert.equal(assignedExisting.ocrImportAudit.masterContext.approvedObject,'o');
assert.equal(assignedExisting.ocrImportAudit.masterContext.approvedUnit,'u');
assert.equal(assignedExisting.objects.length,beforeAssignment.objects.length);
assert.equal(assignedExisting.units.length,beforeAssignment.units.length);
}
// Editing a non-identity field must not invalidate the accepted object/unit.
const oldArea=await page.locator('#billingUnitArea').inputValue();
await page.locator('#billingUnitArea').evaluate(el=>{el.value='123,45';el.dispatchEvent(new Event('input',{bubbles:true}));});
await clickWizard(page,page.locator('.wizard-step').nth(2));
assert.equal(await ocrAssignment.count(),0,'No duplicate assignment after editing area');
await clickWizard(page,page.locator('.wizard-step').nth(1));
await page.locator('#billingUnitArea').evaluate((el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));},oldArea);
await page.locator('.settings-gear').click();
const settings=page.locator('.settings-dialog');
await settings.waitFor({state:'visible'}).catch(error=>{throw Error(error.message+'; browser errors: '+JSON.stringify(pageErrors));});
const settingsMenu = settings.locator('.settings-menu');
const checkbox = page.locator('.unit-feature-checks input[type=checkbox]').first();
assert.deepEqual(await checkbox.evaluate(el=>{
 const css=getComputedStyle(el);
 return [css.width,css.height,css.backgroundColor,css.borderTopColor];
}),['22.5px','22.5px','rgb(255, 255, 255)','rgb(107, 117, 135)']);
const settingsIds = ['einstellungen', 'schluessel', 'heizen-warmwasser', 'vorlagen', 'logo', 'datenexport', 'mailkonfiguration'];
for (const [width, height] of [[1440,900], [768,900], [690,390], [320,740], [390,900]]) {
 const mobilePortrait = width <= 700 && height >= width;
 await page.setViewportSize({width,height});
 await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
 const before = await settings.boundingBox();
 assert.equal(await settingsMenu.isVisible(), true);
 await verifyDropdownWidth(settingsMenu, settingsIds);
 for (const id of settingsIds) {
  await chooseSection(settingsMenu, id);
  assert.equal(await activeSection(settingsMenu), id);
  const card = settings.locator(`#${id} .card`).first();
  const bounds = await card.boundingBox();
  const navigation = await settingsMenu.boundingBox();
  assert.equal(bounds.y - navigation.y - navigation.height, 16);
  assert.ok(Math.abs(before.height-(await settings.boundingBox()).height)<1,'Settings height changed at '+width);
  if (id === 'mailkonfiguration') {
   // Measure the actual settings layout without requiring a live OAuth provider.
   const layout=await card.locator('.mail-provider-actions').evaluate(root=>{
    const account=root.closest('[data-account]'),label=root.querySelector('label'),button=root.querySelector('button');
    const states=[account.hidden,label.hidden,button.hidden];
    try{
     account.hidden=false;label.hidden=false;button.hidden=false;
     const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width}};
     return {root:rect(root),select:rect(root.querySelector('select')),button:rect(button)};
    }finally{[account.hidden,label.hidden,button.hidden]=states;}
   });
   if(mobilePortrait){
    assert(layout.button.y-layout.select.bottom>=11,'OAuth button portrait spacing');
    assert(Math.abs(layout.button.width-layout.root.width)<1,'OAuth button portrait full width');
   }else{
    assert(layout.button.x-layout.select.right>=11,'OAuth button horizontal spacing');
    assert(Math.abs(layout.button.bottom-layout.select.bottom)<2,'OAuth button aligned with dropdown');
   }
  }
  if (id === 'schluessel') {
   const objectSelect = settings.locator('#keyObjectSelect');
   const select = await objectSelect.boundingBox();
   assert.equal(await objectSelect.evaluate(el => getComputedStyle(el).fontWeight), '700');
   const summaries = settings.locator('.allocation-mapping-group > summary');
   assert.deepEqual(await summaries.evaluateAll(rows => rows.map(row => getComputedStyle(row).fontWeight)), ['400', '400', '400', '400']);
   const reserveSummary=summaries.filter({hasText:'Zuführung zu Rücklagen'});
   assert.equal(await reserveSummary.count(),1);
   const reserveLabels=await reserveSummary.evaluate(el=>Array.from(el.parentElement.querySelectorAll('label'),label=>label.textContent.trim()));
   for(const name of ["Zuführung zur Erhaltungsrücklage","Zuführung zur Erhaltungsrücklage – Gebäude","Zuführung zur Erhaltungsrücklage – Tiefgarage","Zuführung zur Erhaltungsrücklage – Stellplätze","Zuführung zur Erhaltungsrücklage – Aufzug","Zuführung zur Erhaltungsrücklage – Heizung","Zuführung zur Erhaltungsrücklage – Dach","Zuführung zur Erhaltungsrücklage – Fassade","Zuführung zur Modernisierungsrücklage","Zuführung zur Liquiditätsrücklage","Zuführung zur Sonderrücklage","Außerordentliche Rücklagenzuführung"])assert.ok(reserveLabels.includes(name),'Missing standard reserve position: '+name);
   const costs = await settings.locator('.allocation-mapping-group').first().boundingBox();
   assert.equal(select.x, costs.x);
   assert.equal(select.width, costs.width);
   assert.equal(costs.y - select.y - select.height, 12);
   if (mobilePortrait) {
    assert.equal(await card.evaluate(el => getComputedStyle(el).borderTopWidth), '0px');
    const fontSize = await settingsMenu.evaluate(el => getComputedStyle(el).fontSize);
    assert.ok(await settings.locator('#schluessel select').evaluateAll((fields, size) =>
     fields.every(field => getComputedStyle(field).fontSize === size), fontSize));
    const reserve = summaries.filter({hasText:'Zuführung zu Rücklagen'});
    assert.equal(await reserve.evaluate(el => {
     const label = document.createRange();
     label.selectNodeContents(el.firstChild);
     return label.getClientRects().length;
    }), 1, 'Reserve label wraps at ' + width);
   }
  }
 }
}
await chooseSection(settingsMenu,'datenexport');
const [masterDownload]=await Promise.all([page.waitForEvent('download'),settings.locator('[data-export="master"]').click()]);
const masterWorkbook=fs.readFileSync(await masterDownload.path());
const masterSnapshot=await page.evaluate(()=>{
 const {objects,units,leases,contacts}=JSON.parse(localStorage.getItem('nic-settlement-draft-v1'));
 return {objects,units,leases,contacts};
});
const roundtripPage=await browser.newPage();
try {
 await roundtripPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await roundtripPage.addInitScript(()=>{
  const key='nic-settlement-draft-v1';
  if(localStorage.getItem(key)===null)localStorage.setItem(key,JSON.stringify({
   modelVersion:2,objects:[],units:[],leases:[],contacts:[],fields:{wizardYear:'2030'},rows:[]
  }));
 });
 await roundtripPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const draft=()=>roundtripPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const upload=roundtripPage.locator('#wegUploadInput');
 const file={name:'ImmoCheck_Objekt_und_Kundendaten.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:masterWorkbook};
 await upload.setInputFiles({...file,buffer:Buffer.from('invalid')});
 await roundtripPage.getByText('Keine gültige XLSX-Datei.',{exact:true}).waitFor();
 assert.equal(await roundtripPage.getByText('Keine gültige XLSX-Datei.',{exact:true}).count(),1);
 assert.equal(await roundtripPage.locator('.table-import-panel').getByText('Keine gültige XLSX-Datei.',{exact:true}).isVisible(),true);
 assert.match(await roundtripPage.locator('#uploadSelection').innerText(),/Import nicht möglich · nichts übernommen/);
 assert.match(await roundtripPage.locator('#uploadSelection').getAttribute('title'),/Keine gültige XLSX-Datei\./);
 assert.equal((await draft()).fields.wizardYear,'2030');
 await upload.setInputFiles(file);
 const apply=roundtripPage.getByRole('button',{name:/^Auswahl übernehmen/});
 await apply.waitFor();
 assert.equal((await draft()).objects.length,0);
 await roundtripPage.getByRole('button',{name:'Abbrechen',exact:true}).filter({visible:true}).click();
 assert.equal((await draft()).objects.length,0);
 await upload.setInputFiles(file);
 await apply.click();
 await roundtripPage.getByText(/neue Datensätze · 0 Felder aktualisiert/).waitFor();
 const imported=await draft();
 const {objects,units,leases,contacts,fields}=imported;
 const withoutTermIds=items=>items.map(lease=>({...lease,periods:lease.periods.map(({id,...period})=>period)}));
 // The source is intentionally a legacy guest fixture with short master IDs.
 // Newly imported records must use UUIDs, but all content and the full object
 // → unit → lease relationship must survive the mapping without duplication.
 const uuidV4=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 for(const [type,records] of Object.entries({objects,units,leases})){
  assert.equal(records.length,masterSnapshot[type].length,type+' count');
  assert.ok(records.every(record=>uuidV4.test(record.id)),type+' must have new UUIDv4 identifiers');
 }
 const objectIds=new Map(masterSnapshot.objects.map((item,i)=>[item.id,objects[i].id]));
 const unitIds=new Map(masterSnapshot.units.map((item,i)=>[item.id,units[i].id]));
 const expected={
  objects:masterSnapshot.objects.map(item=>({...item,id:objectIds.get(item.id)})),
  units:masterSnapshot.units.map(item=>({...item,id:unitIds.get(item.id),objectId:objectIds.get(item.objectId)})),
  leases:withoutTermIds(masterSnapshot.leases.map((item,i)=>({...item,id:leases[i].id,unitId:unitIds.get(item.unitId)}))),
  contacts:masterSnapshot.contacts
 };
 assert.deepEqual({objects,units,leases:withoutTermIds(leases),contacts},expected);
 const masterIds=[...objects,...units,...leases].map(record=>record.id);
 assert.equal(new Set(masterIds).size,masterIds.length,'UUIDs must not be reused across record types');
 const termIds=leases.flatMap(lease=>lease.periods.map(period=>period.id));
 assert.ok(termIds.length>0&&termIds.every(id=>uuidV4.test(id)));
 assert.equal(new Set([...masterIds,...termIds]).size,masterIds.length+termIds.length);
 assert.equal(fields.wizardYear,'2030');
 await upload.setInputFiles(file);
 await apply.click();
 await roundtripPage.getByText('Keine Änderungen ausgewählt.').waitFor();
 assert.deepEqual(await draft(),imported);
 // Compare changed local fields with the original workbook, then select only one.
 await roundtripPage.evaluate(()=>{
  const key='nic-settlement-draft-v1',state=JSON.parse(localStorage.getItem(key));
  state.objects[0].fields.propertyCity='Teststadt unverändert';
  state.objects[0].fields.propertyStreet='Teststraße 987';
  localStorage.setItem(key,JSON.stringify(state));
 });
 await roundtripPage.reload();
 const modified=await draft();
 assert.equal(modified.objects[0].fields.propertyStreet,'Teststraße 987','Reload must preserve changed local street for conflict test');
 assert.equal(modified.objects[0].fields.propertyCity,'Teststadt unverändert','Reload must preserve changed local city for conflict test');
 await upload.setInputFiles(file);
 await apply.waitFor();
 const street=roundtripPage.getByRole('checkbox',{name:/Objekt .* Straße übernehmen/});
 const city=roundtripPage.getByRole('checkbox',{name:/Objekt .* Ort übernehmen/});
 await street.waitFor();await city.waitFor();
 assert.equal(await street.isChecked(),false);
 assert.equal(await city.isChecked(),false);
 await street.check();
 assert.equal(await apply.textContent(),'Auswahl übernehmen');
 await apply.click();
 await roundtripPage.getByText(/1 Felder aktualisiert/).waitFor();
 const updated=await draft();
 assert.equal(updated.objects[0].fields.propertyStreet,masterSnapshot.objects[0].fields.propertyStreet);
 assert.equal(updated.objects[0].fields.propertyCity,'Teststadt unverändert');
 assert.equal(updated.objects[0].id,objects[0].id);
 assert.deepEqual(updated.units,units);
 assert.deepEqual(updated.leases,leases);
 await roundtripPage.evaluate(()=>{
  const key='nic-settlement-draft-v1',state=JSON.parse(localStorage.getItem(key));
  const person=state.contacts[0].slice();
  person[5]='Zweite Anschrift 2';
  state.contacts.push(person);
  localStorage.setItem(key,JSON.stringify(state));
 });
 await roundtripPage.reload();
 await upload.setInputFiles(file);
 const conflict=roundtripPage.getByRole('combobox',{name:/Anna Test/});
 await conflict.waitFor();
 const keepLink=conflict.locator('option').filter({hasText:/^Zuordnen · Anna Test · anna@example\.test$/});
 await conflict.selectOption(await keepLink.getAttribute('value'));
 await roundtripPage.getByRole('button',{name:'Zuordnung bestätigen',exact:true}).click();
 await apply.waitFor();
 assert.equal((await draft()).leases[0].tenantId,leases[0].tenantId);
} finally { await roundtripPage.close(); }
const [exportDownload]=await Promise.all([page.waitForEvent('download'),settings.locator('[data-export="archive"]').click()]);
assert.match(exportDownload.suggestedFilename(),/^Neustart-ImmoCheck_Abrechnungsdaten_\d{4}-\d{2}-\d{2}\.xlsx$/);
const exportZip=fs.readFileSync(await exportDownload.path()),exportEntries=new Map();
for(let offset=0;offset+30<=exportZip.length&&exportZip.readUInt32LE(offset)===0x04034b50;){
 const length=exportZip.readUInt32LE(offset+18),nameLength=exportZip.readUInt16LE(offset+26),extraLength=exportZip.readUInt16LE(offset+28);
 const start=offset+30+nameLength+extraLength;
 exportEntries.set(exportZip.toString('utf8',offset+30,offset+30+nameLength),exportZip.toString('utf8',start,start+length));offset=start+length;
}
const workbook=exportEntries.get('xl/workbook.xml');
for(const name of ['Daten','Kostenpositionen','Verteilerschlüssel','Zeitliche Verteilung','Vorauszahlungen','Verbrauchsdaten','Abrechnungsergebnisse','Belegkontrolle','Abrechnungshistorie','Berechnungseingaben'])assert.ok(workbook.includes('name="'+name+'"'),'Missing export sheet '+name);
assert.match(exportEntries.get('xl/worksheets/sheet1.xml'),/Ben Test/);
assert.match(exportEntries.get('xl/worksheets/sheet2.xml'),/Testkosten/);
assert.match(exportEntries.get('xl/worksheets/sheet7.xml'),/Ben Test/);
assert.match(exportEntries.get('xl/worksheets/sheet10.xml'),/Testkosten/);
// Exercise the real ZIP checkbox with separately uploaded PDFs; inspect the
// produced file independently of the app and then restore through its upload.
await settings.locator('[data-export-pdfs="archive"]').check();
const [archiveZipDownload]=await Promise.all([page.waitForEvent('download'),settings.locator('[data-export="archive"]').click()]);
const archivePdfZip=fs.readFileSync(await archiveZipDownload.path());
assert.match(archiveZipDownload.suggestedFilename(),/\.zip$/);
const archiveZipContents=await require('../assets/settlement-workbook.js').readZip(new Blob([archivePdfZip]),true);
const archiveManifest=JSON.parse(await archiveZipContents.read('ImmoCheck-Export.json'));
assert.equal(archiveManifest.format,'immocheck-pdf-export-v2');
assert.equal(archiveManifest.kind,'archive');
assert.equal(archiveManifest.attachments.length,2);
assert.deepEqual(archiveManifest.attachments.map(item=>item.name).sort(),['heizkosten-2024-anna-test.pdf','wasser-2024-anna-test.pdf']);
for(const item of archiveManifest.attachments){
 assert.deepEqual(Buffer.from(archiveZipContents.bytes(item.path)),fs.readFileSync(fixturePath(item.name)));
}
await settings.locator('[data-export-pdfs="archive"]').uncheck();
const archiveInput=await page.evaluate(()=>{
 const state=JSON.parse(localStorage.getItem('nic-settlement-draft-v1'));
 return {modelVersion:2,objects:state.objects,units:state.units,leases:state.leases,contacts:state.contacts,
  fields:{wizardYear:'2030'},rows:[]};
});
const archiveSnapshot=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
const archiveImportPage=await browser.newPage();
try {
 await archiveImportPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await archiveImportPage.addInitScript(state=>{
  if(!localStorage.getItem('nic-settlement-draft-v1'))localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(state));
 },archiveInput);
 await archiveImportPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const upload=archiveImportPage.locator('#wegUploadInput');
 const file={name:'ImmoCheck_Mieterabrechnungsdaten.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:exportZip};
 const storedArchive=()=>archiveImportPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
 await upload.setInputFiles(file);
 assert.equal(await storedArchive(),null);
 await archiveImportPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
 await archiveImportPage.locator('.table-import-panel').getByRole('status').filter({hasText:'archivierte Abrechnungen übernommen'}).waitFor();
 const firstRestoredArchive=await storedArchive();
 const archiveKeyForTest=record=>JSON.stringify([String(record.year),record.unitId,record.leaseId||'',record.periodStart,record.periodEnd]);
 const archiveUuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
 const mappedArchives=new Map(firstRestoredArchive.map(record=>[archiveKeyForTest(record),record]));
 assert.equal(firstRestoredArchive.length,archiveSnapshot.length);
 assert.equal(mappedArchives.size,firstRestoredArchive.length);
 assert.equal(new Set(firstRestoredArchive.map(record=>record.id)).size,firstRestoredArchive.length);
 for(const source of archiveSnapshot){
  const restored=mappedArchives.get(archiveKeyForTest(source));
  assert.ok(restored,'Archive missing after import');
  assert.ok(archiveUuid.test(restored.id),'New archive must use UUIDv4');
  if(archiveUuid.test(source.id))assert.equal(restored.id,source.id,'Canonical archive identity must remain immutable');
  assert.deepEqual(restored,{...source,id:restored.id});
 }
 assert.deepEqual(await archiveImportPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1'))),archiveInput);
 await upload.setInputFiles(file);
 await archiveImportPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
 await archiveImportPage.getByText('Alle Abrechnungen sind bereits vorhanden.').waitFor();
 assert.deepEqual(await storedArchive(),firstRestoredArchive);

 const zipFile={name:archiveZipDownload.suggestedFilename(),mimeType:'application/zip',buffer:archivePdfZip};
 const storedHeating=()=>archiveImportPage.evaluate(async()=>{
  const scope=sessionStorage.getItem('nic-settlement-guest-file-session-v1')||'nic-heating-documents-v1';
  const db=await new Promise((resolve,reject)=>{const request=indexedDB.open(scope); request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
  try{
   const records=await new Promise((resolve,reject)=>{const request=db.transaction('documents','readonly').objectStore('documents').getAll();request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
   return await Promise.all(records.map(async({pdf,...metadata})=>({...metadata,bytes:Array.from(new Uint8Array(await pdf.arrayBuffer()))})));
  }finally{db.close();}
 });
 for(let attempt=0;attempt<2;attempt++){
  await upload.setInputFiles(zipFile);
  await archiveImportPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
  await archiveImportPage.locator('.table-import-panel').getByRole('status').filter({hasText:'2 separate Heizkosten-PDFs sind verfügbar.'}).waitFor();
  const restored=await storedHeating();
  assert.equal(restored.length,2);
  for(const item of archiveManifest.attachments){
   const record=restored.find(row=>row.id===item.id);
   assert.ok(record,'Separate heating PDF missing after ZIP import');
   const {path,sha256,...metadata}=item;
   const {bytes,...restoredMetadata}=record;
   assert.deepEqual(restoredMetadata,metadata);
   assert.deepEqual(Buffer.from(bytes),fs.readFileSync(fixturePath(item.name)));
  }
  assert.deepEqual(await storedArchive(),firstRestoredArchive);
 }

 // Reproduce importing master data into a browser with an extra existing contact:
 // the landlord and tenants receive different contact indexes.
 const shifted=JSON.parse(JSON.stringify(archiveInput));
 shifted.contacts.unshift(['Verwalter/in','Zusatz','Test','','extra@example.test','','','','','','','']);
 const shift=value=>value===undefined||value===''?value:String(Number(value)+1);
 for(const object of shifted.objects)for(const key of ['objectLandlord','objectManager'])if(Object.hasOwn(object.fields,key))object.fields[key]=shift(object.fields[key]);
 for(const unit of shifted.units)if(Object.hasOwn(unit,'tenant'))unit.tenant=shift(unit.tenant);
 for(const lease of shifted.leases)lease.tenantId=shift(lease.tenantId);
 const shiftedPage=await browser.newPage();
 try{
  await shiftedPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript; charset=utf-8',body:source}:{contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
  await shiftedPage.addInitScript(state=>localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(state)),shifted);
  await shiftedPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await shiftedPage.locator('#wegUploadInput').setInputFiles(file);
  await shiftedPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
  await shiftedPage.locator('.table-import-panel').getByRole('status').filter({hasText:'archivierte Abrechnungen übernommen'}).waitFor();
  const restored=await shiftedPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1')));
  assert.equal(restored.length,archiveSnapshot.length);
  for(const record of restored){
   const original=archiveSnapshot.find(x=>archiveKeyForTest(x)===archiveKeyForTest(record));
   assert.ok(original);
   assert.ok(archiveUuid.test(record.id));
   if(archiveUuid.test(original.id))assert.equal(record.id,original.id);
   if(record.leaseId)assert.equal(record.tenantId,shift(original.tenantId));
   assert.deepEqual(record.report,original.report);
   assert.deepEqual(record.letter,original.letter);
   assert.equal(record.sentAt,original.sentAt);
   if(record.editData?.fields.billingLandlord)assert.equal(record.editData.fields.billingLandlord,shift(original.editData.fields.billingLandlord));
  }
  await shiftedPage.locator('#wegUploadInput').setInputFiles(file);
  await shiftedPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
  await shiftedPage.getByText('Alle Abrechnungen sind bereits vorhanden.').waitFor();
 }finally{await shiftedPage.close();}
 await archiveImportPage.evaluate(()=>{
  const key='nic-settlement-archive-v1';
  const records=JSON.parse(localStorage.getItem(key));
  records[0].savedAt='2020-01-01T00:00:00Z';
  localStorage.setItem(key,JSON.stringify(records));
 });
 const existing=await storedArchive();
 await upload.setInputFiles(file);
 await archiveImportPage.getByRole('button',{name:'Abrechnungen übernehmen',exact:true}).click();
 await archiveImportPage.locator('.table-import-panel').getByRole('status').filter({hasText:'einen anderen Stand'}).waitFor();
 assert.deepEqual(await storedArchive(),existing);
} finally { await archiveImportPage.close(); }
const combinedPage=await browser.newPage();
combinedPage.setDefaultTimeout(5000);
try {
 await combinedPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 if(pdfLibPath)await combinedPage.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',route=>route.fulfill({path:pdfLibPath,contentType:'application/javascript'}));
 const one={...archiveSnapshot.find(record=>record.leaseId&&record.pdfId),editing:false};
 const oldUnit=archiveInput.units.find(unit=>unit.id===one.unitId);
 const newLease={...archiveInput.leases.find(lease=>lease.id===one.leaseId),id:'combined-lease',unitId:'combined-unit'};
 const two={...one,id:'combined-record',unitId:'combined-unit',unit:'Garage',leaseId:newLease.id,pdfId:'combined-pdf'};
 const data={
  ...archiveInput,fields:{},
  objects:archiveInput.objects.map(object=>object.id===one.objectId?{...object,fields:{...object.fields,propertyUnits:'2'}}:object),
  units:[...archiveInput.units,{...oldUnit,id:two.unitId,name:two.unit}],
  leases:[...archiveInput.leases,newLease]
 };
 await combinedPage.addInitScript(({data,records})=>{
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify(data));
  localStorage.setItem('nic-settlement-archive-v1',JSON.stringify(records));
 },{data,records:[one,two]});
 await combinedPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const ids=[one.pdfId,two.pdfId];
 const bytes=await page.evaluate(async id=>{
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('nic-settlement-pdfs-v1',1);
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  const result=await new Promise((resolve,reject)=>{
   const request=db.transaction('pdfs').objectStore('pdfs').get(id);
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  db.close();return Array.from(new Uint8Array(await result.pdf.arrayBuffer()));
 },one.pdfId);
 await combinedPage.evaluate(async ({ids,bytes})=>{
  const db=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('nic-settlement-pdfs-v1',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('pdfs',{keyPath:'id'});
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  await new Promise((resolve,reject)=>{
   const transaction=db.transaction('pdfs','readwrite');
   const pdf=new Blob([Uint8Array.from(bytes)],{type:'application/pdf'});
   for(const id of ids)transaction.objectStore('pdfs').put({id,pdf});
   transaction.oncomplete=resolve;transaction.onerror=()=>reject(transaction.error);
  });
  db.close();
 },{ids,bytes});
 await combinedPage.locator('[data-page="abrechnungen"]').evaluate(el=>el.click());
 await combinedPage.locator('#archiveFilterJahr').selectOption(String(one.year));
 await combinedPage.getByRole('button',{name:/^Gemeinsame Abrechnung ·/}).click().catch(async error=>{
  throw Error(error.message+' '+await combinedPage.locator('#settlementArchive').textContent());
 });
 const [combined]=await Promise.all([combinedPage.waitForEvent('download',{timeout:10000}),combinedPage.getByRole('button',{name:'Gemeinsame PDF herunterladen'}).click()]).catch(async error=>{
  throw Error(error.message+' '+await combinedPage.locator('.import-assignment-dialog [role=status]').allTextContents());
 });
 assert.match(combined.suggestedFilename(),/^Neustart-ImmoCheck_Gemeinsame-Betriebskostenabrechnung_/);
 const {PDFDocument}=require(pdfLibPath||'pdf-lib');
 const original=await PDFDocument.load(Uint8Array.from(bytes));
 const result=await PDFDocument.load(fs.readFileSync(await combined.path()));
 assert.equal(result.getPageCount(),1+2*original.getPageCount());
 assert.deepEqual(await combinedPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-archive-v1'))),[one,two]);
} finally { await combinedPage.close(); }
await chooseSection(settingsMenu, 'logo');
const logoPage = settings.locator('#logo');
const logoInput = logoPage.locator('input[type=file]');
const uploadLogo = (name, buffer) => logoInput.setInputFiles({name, mimeType:'image/svg+xml', buffer});
await uploadLogo('gross.svg', Buffer.alloc(5_000_001));
await logoPage.getByText('Das Logo darf maximal 5 MB groß sein.').waitFor();
await uploadLogo('defekt.svg', Buffer.from('invalid'));
await logoPage.getByText('Die Datei entspricht keinem gültigen Bild im gewählten Format.').waitFor();
await uploadLogo('logo.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="green"/></svg>'));
await logoPage.getByText('Logo in diesem Browser gespeichert.').waitFor();
const logoBox = logoPage.locator('.settings-logo-preview');
const logoZoom = logoPage.locator('.settings-logo-zoom');
const logoTooltip = logoPage.locator('.settings-logo-tooltip');
assert.deepEqual(await logoBox.evaluate(el => [getComputedStyle(el).width, getComputedStyle(el).height]), ['100px', '100px']);
await logoZoom.click();
assert.equal(await logoZoom.getAttribute('aria-expanded'), 'true');
await logoZoom.click();
assert.equal(await logoZoom.getAttribute('aria-expanded'), 'false');
for (const [width, height] of [[1200, 600], [600, 1200]]) {
 const name = 'large-' + width + '.svg';
 await uploadLogo(name, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + width + '" height="' + height + '"><rect width="100%" height="100%" fill="red"/></svg>'));
 await logoPage.getByText('Logo in diesem Browser gespeichert.').waitFor();
 await logoPage.getByRole('heading', {name:'5. Logo',exact:true}).hover();
 assert.equal(await logoTooltip.isVisible(), false);
 await logoZoom.hover();
 assert.equal(await logoTooltip.isVisible(), true);
 assert.equal(await logoTooltip.textContent(), name);
 await logoPage.getByRole('heading', {name:'5. Logo',exact:true}).hover();
 assert.equal(await logoTooltip.isVisible(), false);
 assert.deepEqual(await logoBox.evaluate(el => [getComputedStyle(el).width, getComputedStyle(el).height]), ['100px', '100px']);
}
await uploadLogo('logo.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="green"/></svg>'));
await logoPage.getByText('Logo in diesem Browser gespeichert.').waitFor();
await page.setViewportSize({width:1440,height:1000});
await chooseSection(settingsMenu, 'vorlagen');
const editor = settings.locator('#settlementLetterTemplate');
const letterLayout = settings.locator('.letter-template-layout');
const letterEditorPane = settings.locator('.letter-editor-pane');
const letterLivePreview = settings.locator('.letter-live-preview');
assert.equal(await letterLayout.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length), 1, 'Letter editor and preview use one column on desktop');
assert.ok((await letterLivePreview.boundingBox()).y > (await letterEditorPane.boundingBox()).y, 'Live preview is below the editor');
assert.equal(await settings.getByLabel('Schriftart', {exact:true}).count(),1,'The main font selection remains available');
assert.equal(await settings.getByLabel('Schriftgröße', {exact:true}).count(),1,'The main font size selection remains available');
assert.deepEqual(await settings.getByLabel('Baustein einfügen', {exact:true}).locator('option').allTextContents(),['Baustein einfügen','Wenn–dann: Abrechnungsergebnis']);
const insertBlockToolbarBox=await settings.getByLabel('Baustein einfügen',{exact:true}).boundingBox();
const letterEditorBox=await settings.locator('#settlementLetterTemplate').boundingBox();
assert.ok(Math.abs(insertBlockToolbarBox.x+insertBlockToolbarBox.width-letterEditorBox.x-letterEditorBox.width)<2,'Block selector ends at the right edge of the editor');
assert.deepEqual(await settings.locator('.letter-preview-outcome option').allTextContents(),['Guthaben','Nachzahlung','Ausgeglichen']);
const livePreviewPages = letterLivePreview.locator('.letter-live-pages');
await livePreviewPages.locator('canvas.letter-live-page').first().waitFor({state:'visible'});
assert.ok(await letterLivePreview.locator('.letter-live-frame').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),'All PDF pages fit inside the live preview without scrollbars');
if (process.env.SETTLEMENT_SCREENSHOT_DIR) {
 fs.mkdirSync(process.env.SETTLEMENT_SCREENSHOT_DIR,{recursive:true});
 await page.screenshot({path:path.join(process.env.SETTLEMENT_SCREENSHOT_DIR,'anschreiben-desktop.png'),fullPage:true});
}
for (const [width,height] of [[768,1024],[390,844],[844,390]]) {
 await page.setViewportSize({width,height});
 assert.ok(await letterLayout.evaluate(el => el.scrollWidth <= el.clientWidth + 1), `No horizontal overflow at ${width}×${height}`);
 const editorBox=await letterEditorPane.boundingBox(),previewBox=await letterLivePreview.boundingBox();
 const colorBox=await settings.getByLabel('Textfarbe',{exact:true}).boundingBox();
 const blockBox=await settings.getByLabel('Baustein einfügen',{exact:true}).boundingBox();
 assert.ok(blockBox.x>=colorBox.x+colorBox.width-1&&Math.abs((blockBox.y+blockBox.height/2)-(colorBox.y+colorBox.height/2))<=2,'Color and block selector stay adjacent at '+width+'×'+height);
 assert.ok(previewBox.y > editorBox.y, `Preview stays below editor at ${width}×${height}`);
 assert.ok(Math.abs(editorBox.width-previewBox.width) <= 2, `Editor and preview use the available width at ${width}×${height}`);
 if (process.env.SETTLEMENT_SCREENSHOT_DIR && width === 390) await page.screenshot({path:path.join(process.env.SETTLEMENT_SCREENSHOT_DIR,'anschreiben-smartphone.png'),fullPage:true});
}
await page.setViewportSize({width:1440,height:1000});
await letterLivePreview.locator('.letter-live-open').click();
const enlargedLetterPreview=page.locator('.letter-preview-dialog');
await enlargedLetterPreview.waitFor({state:'visible'});
assert.match(await enlargedLetterPreview.locator('iframe').getAttribute('src'),/#toolbar=0&navpanes=0&zoom=page-fit/,'The preview click opens the real PDF in the enlarged viewer');
await enlargedLetterPreview.getByRole('button',{name:'Schließen'}).click();
await enlargedLetterPreview.waitFor({state:'hidden'});
await editor.press('Control+Home');
await settings.getByRole('button', {name:'Logo einfügen'}).click();
const logo = editor.locator('.letter-logo');
await logo.waitFor();
for (const [label, align] of [['Zentriert', 'center'], ['Rechtsbündig', 'right'], ['Linksbündig', 'left']]) {
 await settings.getByRole('button', {name:label, exact:true}).click();
 assert.equal(await logo.getAttribute('data-align'), align);
}
assert.deepEqual(await logo.evaluate(image => [image.naturalWidth, image.naturalHeight, getComputedStyle(image).marginRight]), [827, 413, '5px']);
await editor.press('Control+End');
await settings.getByLabel('Baustein einfügen', {exact:true}).selectOption('outcome');
await editor.getByRole('button', {name:'Wenn-dann-Baustein bearbeiten'}).click();
const outcomeDialog = page.getByRole('dialog', {name:'Wenn–dann · Abrechnungsergebnis'});
const paymentText = outcomeDialog.locator('[data-outcome-editor="payment"]');
assert.equal(await outcomeDialog.locator('[data-outcome-editor]').count(), 3, 'All three outcome branches remain available');
assert.equal(await outcomeDialog.locator('.letter-outcome-formatting').count(), 3, 'Each outcome branch has an independent formatting toolbar');
const availableMainFields = await settings.locator('.letter-template-fields select.letter-field-select').evaluateAll(selects => [...new Set(selects.flatMap(select => [...select.options].filter(option => option.value).map(option => option.value)))]);
for (const branchSelect of await outcomeDialog.locator('[data-outcome-field]').all()) {
 assert.deepEqual(await branchSelect.locator('option').evaluateAll(options => options.filter(option => option.value).map(option => option.value)), availableMainFields, 'Every branch keeps the full dynamic field list');
}
await paymentText.fill('Nachzahlung: ');
await outcomeDialog.getByLabel('Datenfeld einfügen für Nachzahlung').selectOption('Betrag');
assert.equal(await paymentText.innerText(), 'Nachzahlung: {{Betrag}}');
await paymentText.evaluate(element => {
 const text=element.firstChild, range=document.createRange(), selection=window.getSelection();
 range.setStart(text,0); range.setEnd(text,11); selection.removeAllRanges(); selection.addRange(range);
});
await outcomeDialog.getByRole('button', {name:'Fett für payment'}).click();
assert.equal(await paymentText.locator('b').first().textContent(), 'Nachzahlung');
const creditText = outcomeDialog.locator('[data-outcome-editor="credit"]');
await creditText.evaluate(element => {
 element.textContent='Guthaben: ';
 const range=document.createRange(), selection=window.getSelection(); range.selectNodeContents(element); selection.removeAllRanges(); selection.addRange(range);
});
await outcomeDialog.getByRole('button', {name:'Kursiv für credit'}).click();
assert.equal((await creditText.locator('i').first().textContent()).trim(), 'Guthaben:');
await outcomeDialog.getByRole('button', {name:'Übernehmen'}).click();
await editor.press('Control+End');
await settings.getByLabel('Baustein einfügen', {exact:true}).selectOption('outcome');
const blocks = editor.locator('.letter-outcome');
assert.equal(await blocks.count(), 2);
const firstBlockBefore = await blocks.first().getAttribute('data-letter-outcome');
await blocks.last().getByRole('button', {name:'Wenn-dann-Baustein bearbeiten'}).click();
await outcomeDialog.locator('[data-outcome-editor="payment"]').fill('Nur zweiter Baustein');
await outcomeDialog.getByRole('button', {name:'Übernehmen'}).click();
assert.equal(await blocks.first().getAttribute('data-letter-outcome'), firstBlockBefore, 'Editing a later block does not change the first block');
assert.notEqual(await blocks.last().getAttribute('data-letter-outcome'), firstBlockBefore, 'Each block stores its own branch formatting');
const removeBlock = blocks.last().getByRole('button', {name:'Wenn-dann-Baustein entfernen'});
page.once('dialog', dialog => dialog.dismiss());
await removeBlock.click();
assert.equal(await blocks.count(), 2);
const remaining = await blocks.first().getAttribute('data-letter-outcome');
page.once('dialog', dialog => dialog.accept());
await removeBlock.click();
assert.equal(await blocks.count(), 1);
assert.equal(await blocks.first().getAttribute('data-letter-outcome'), remaining);
assert.equal(await editor.locator('.letter-logo').count(), 1);
await settings.getByRole('button', {name:'Vorlage speichern'}).click();
const savedLetter = await page.evaluate(() => localStorage.getItem('nic-settlement-letter-format-v1'));
assert.match(savedLetter, /data-letter-logo=/);
const savedOutcome = await page.evaluate(source => {
 const template=document.createElement('template');template.innerHTML=source;
 return JSON.parse(template.content.querySelector('.letter-outcome').dataset.letterOutcome);
}, savedLetter);
assert.match(savedOutcome.payment.html, /<b>Nachzahlung<\/b>/);
assert.match(savedOutcome.credit.html, /<i>Guthaben:\s*<\/i>/);
assert.match(savedOutcome.payment.html, /\{\{Betrag\}\}/);
assert.doesNotMatch(savedLetter, /data:image/);
await settings.locator('.settings-close').click();
await page.evaluate(() => {
 const root=document.querySelector('[data-settlement]').shadowRoot;
 for (const [id,value] of Object.entries({objectName:'WEG Importtest',billingObjectUnits:'1',billingLandlord:'2',wizardYear:'2024',wizardFrom:'2024-01-01',wizardTo:'2024-12-31'})) root.getElementById(id).value=value;
});
await page.locator('#reviewUnit').evaluate(input => {
 input.value = 'Manuell 2';
 input.dispatchEvent(new Event('input', {bubbles:true}));
});
await page.locator('#tenantContact').evaluate(select => {
 select.value = '0';
 select.dispatchEvent(new Event('change', {bubbles:true}));
});
await clickWizard(page,page.locator('.wizard-step').nth(3));
await ocrAssignment.waitFor({state:'visible'});
// An edited target must require a fresh approval, including manual creation.
const editedTargetBefore=await page.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
const editedObjectOptions=await ocrAssignment.locator('#ocrMasterObject option').evaluateAll(options=>options.map(o=>({value:o.value,label:o.textContent})));
const editedObject=editedTargetBefore.objects.find(o=>o.fields.propertyName==='WEG Importtest');
await ocrAssignment.locator('#ocrMasterObject').selectOption(editedObject?.id||'__new__');
await ocrAssignment.locator('#ocrMasterUnit').selectOption('__new__');
await ocrAssignment.getByRole('button',{name:'Auswahl bestätigen'}).click();
await ocrAssignment.waitFor({state:'detached'});
await page.locator('#tenantContact').evaluate(select=>{select.value='0';select.dispatchEvent(new Event('change',{bubbles:true}));});
await clickWizard(page,page.locator('.wizard-step').nth(3));
assert.equal(await page.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
assert.match(await page.locator('#billingMasterStatus').textContent(),/Mietverhältnis/);
await page.setViewportSize({width:1440,height:900});
await page.locator('[data-page="kontakte"]').click();
const contactList = page.locator('#contactOverview');
const contactEditor = page.locator('#contactEntryBody');
assert.equal(await contactList.locator('.contact-delete').count(), 0);
const contactPicker=page.locator('#kontakte').getByRole('combobox',{name:'Kontakt auswählen',exact:true});
assert.equal(await contactPicker.isVisible(),true);
assert.equal(await page.locator('#contactDetailPanel > .entry-heading h3').textContent(),'Kontakt bearbeiten');
for(const [width,height] of [[390,844],[844,390],[768,1024],[1440,900]]){
 await page.setViewportSize({width,height});
 const layout=await page.locator('#kontakte').evaluate(el=>{
  const picker=el.querySelector('.master-selection').getBoundingClientRect();
  const panel=el.querySelector('#contactDetailPanel').getBoundingClientRect();
  const list=el.querySelector('#contactOverview').getBoundingClientRect();
  return {pickerBottom:picker.bottom,panelTop:panel.top,panelBottom:panel.bottom,listTop:list.top,panelWidth:panel.width,listWidth:list.width};
 });
 assert.ok(layout.panelTop>=layout.pickerBottom-1,'Contact picker above editor');
 assert.ok(layout.listTop>=layout.panelBottom-1,'Contact overview below editor');
 assert.ok(Math.abs(layout.panelWidth-layout.listWidth)<2,'Editor and overview share width');
}
await contactPicker.fill('Eva');
await page.locator('#kontakte').getByRole('option',{name:/Eva.*Test/}).click();
assert.equal(await contactEditor.isVisible(),true);
assert.equal(await contactEditor.getByLabel('Name',{exact:true}).inputValue(), 'Test');
const contactSections = await contactEditor.locator(':scope > details > summary').allTextContents();
assert.deepEqual(contactSections.slice(0,3), ['Anschrift','Firma','Bankverbindung']);
await contactEditor.getByText('Firma',{exact:true}).first().click();
const companyData = {'Firma':'Test GmbH','Steuer-Nr.':'01/23','Steuer ID':'00123','HRA':'001','HRB':'002'};
for (const [label,value] of Object.entries(companyData)) {
 await contactEditor.getByLabel(label,{exact:true}).fill(value);
}
await contactEditor.getByRole('button',{name:'Änderungen speichern'}).click();
const savedContact = await page.evaluate(() => JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).contacts[2]);
assert.deepEqual(savedContact.at(-1), {name:'Test GmbH',taxNumber:'01/23',taxId:'00123',hra:'001',hrb:'002'});
await contactEditor.getByText('Firma',{exact:true}).first().click();
for (const [label,value] of Object.entries(companyData)) {
 assert.equal(await contactEditor.getByLabel(label,{exact:true}).inputValue(), value);
}
const deleteContact = contactEditor.getByRole('button',{name:'Eva Test löschen'});
assert.equal(await deleteContact.isVisible(), true);
const contactActions = contactEditor.locator('.foot-actions');
assert.equal((await deleteContact.boundingBox()).x,(await contactActions.boundingBox()).x);
assert.equal(await contactEditor.getByRole('button',{name:/duplizieren|abbrechen/i}).count(),0);
await contactPicker.fill('Test GmbH');
assert.equal(await page.locator('#kontakte').getByRole('option',{name:/Eva.*Test GmbH/}).count(),1,'Company name is searchable');
await contactPicker.press('Escape');
await contactList.getByRole('button',{name:/Ben.*bearbeiten/}).click();
const tenantArchive=contactEditor.locator('details:has(> #tenantSettlementHistory)');
assert.equal(await tenantArchive.count(),1,'Exactly one contact archive section');
const tenantLeases=contactEditor.locator('#contactLeasePanel');
assert.equal(await tenantArchive.isVisible(),true,'Linked tenant retains archive section');
assert.equal(await tenantLeases.isVisible(),true,'Linked tenant retains lease section');
for(const group of [tenantArchive,tenantLeases]){
 const summary=group.locator(':scope > summary');
 assert.equal(await summary.evaluate(el=>getComputedStyle(el,'::after').content),'"+"');
 assert.equal(await summary.evaluate(el=>getComputedStyle(el).paddingTop),'10px');
 await summary.click();
 assert.equal(await group.evaluate(el=>el.open),true);
 assert.equal(await summary.evaluate(el=>getComputedStyle(el,'::after').content),'"−"');
 await summary.click();
}
await page.locator('#addContact').click();
assert.equal(await contactEditor.locator('.editor-delete').isVisible(),false);
assert.equal(await tenantArchive.isVisible(),false,'Unsaved contact has no archive');

await page.locator('[data-page="objekte"]').click();
assert.equal(await page.locator('#objectOverview .contact-delete').count(),0);
await page.locator('#objectOverview').getByRole('button',{name:'Testobjekt bearbeiten'}).click();
assert.equal(await page.locator('#objectDetailPanel').getByRole('button',{name:'Testobjekt löschen'}).isVisible(),true);
await page.locator('.settings-gear').click();
await chooseSection(settingsMenu, 'schluessel');
await page.locator('#keyObjectSelect').selectOption('o');
assert.equal(await page.locator('#keyObjectSelect').inputValue(),'o');
const taxAllocation = page.locator('#schluessel').getByLabel('Grundsteuer',{exact:true});
const taxAllocationGroup=page.locator('#schluessel .allocation-mapping-group').filter({has:page.getByLabel('Grundsteuer',{exact:true})});
if(!await taxAllocationGroup.evaluate(el=>el.open))await taxAllocationGroup.locator('summary').click();
assert.equal(await taxAllocation.isVisible(),true);
assert.equal(await taxAllocation.inputValue(),'Direktzuordnung');
assert.equal(await taxAllocation.locator('option:checked').textContent(),'Direktzuordnung');
assert.equal(await taxAllocation.locator('option[value="Wohneinheit"]').textContent(),'Gleicher Anteil je Einheit');
await page.evaluate(()=>{
 const access=window.NICAccess;
 const user={id:'oauth-fixture',email:'account@example.test'};
 window.NICAccess={...access,user,settlementMail:{status:async()=>({
  user,csrf:'test-csrf',settlementMailOAuthProviders:{custom:'Anderer SMTP-Anbieter',freenet:'Freenet',google:'Google / Gmail'},
  settlementMailOAuthConnection:{provider:'freenet',deliveryReady:true}
 }),request:async(route,fields)=>{
  if(route!=='settlement-mail-oauth'||JSON.stringify(fields)!==JSON.stringify({provider:'google'}))throw Error('Unerwartete OAuth-Anfrage');
  throw Error('OAuth-Testfehler');
 }}};
 window.restoreOAuthFixtureAccess=()=>{window.NICAccess=access;delete window.restoreOAuthFixtureAccess;};
});
await chooseSection(settingsMenu, 'mailkonfiguration');
const oauthSettings=page.locator('#mailkonfiguration');
await oauthSettings.getByText('Wähle den Anbieter für dein bestätigtes E-Mail-Konto.',{exact:true}).waitFor();
assert.deepEqual(await oauthSettings.locator('[data-provider] option').allTextContents(),['Google / Gmail']);
assert.equal(await oauthSettings.locator('input[type=password]').count(),0);
assert.equal(await oauthSettings.locator('[data-google-unavailable]').isVisible(),false);
await oauthSettings.locator('[data-connect]').click();
await oauthSettings.getByText('OAuth-Testfehler',{exact:true}).waitFor();
assert.equal(await oauthSettings.locator('[data-provider]').inputValue(),'google');
await page.evaluate(()=>window.restoreOAuthFixtureAccess());
await page.getByRole('button',{name:'Einstellungen schließen',exact:true}).click();

await openPropertyView(page,'einheiten');
await unitMenu.getByRole('combobox').fill('Testobjekt');
await unitMenu.getByRole('option',{name:'Testobjekt',exact:true}).click();
const selectedUnitGroup=page.locator('.unit-building-group').filter({has:page.locator('summary').getByText('Testobjekt',{exact:true})});
if(!await selectedUnitGroup.evaluate(el=>el.open))
 await selectedUnitGroup.locator('summary').click();
assert.equal(await selectedUnitGroup.locator('tbody .contact-delete').count(),0);
await selectedUnitGroup.getByRole('button',{name:'1 bearbeiten',exact:true}).click();
assert.equal(await page.locator('#unitName').inputValue(),'1');
assert.equal(await unitMenu.getByRole('combobox').inputValue(),'Testobjekt');
const unitEditor = page.locator('#unitEntryCard');
assert.equal(await unitEditor.getByRole('button',{name:'1 löschen',exact:true}).isVisible(),true);
assert.equal(await unitEditor.getByRole('button',{name:'Abbrechen',exact:true}).count(),0);
await page.reload();
await page.locator('.settings-gear').click();
await chooseSection(settingsMenu, 'vorlagen');
await logo.waitFor();
await editor.getByRole('button', {name:'Wenn-dann-Baustein bearbeiten'}).click();
assert.match(await outcomeDialog.locator('[data-outcome-editor="payment"]').innerHTML(), /<b>Nachzahlung<\/b>/, 'Formatted branch text survives save and reload');
assert.match(await outcomeDialog.locator('[data-outcome-editor="credit"]').innerHTML(), /<i>Guthaben:\s*<\/i>/, 'Formatting in other branches stays independent');
await outcomeDialog.getByRole('button', {name:'Abbrechen'}).click();
assert.equal(await logo.getAttribute('data-align'), 'left');
assert.equal(await logo.evaluate(async image => { await image.decode(); return image.naturalWidth; }), 827);
await chooseSection(settingsMenu, 'logo');
const removeLogo = logoPage.getByRole('button', {name:'Gespeichertes Logo löschen'});
let logoDeletePrompt;
page.once('dialog', async dialog => {
 logoDeletePrompt = dialog.message();
 await dialog.dismiss();
});
await removeLogo.click();
assert.equal(logoDeletePrompt, 'Gespeichertes Logo wirklich löschen?');
assert.equal(await logoBox.isVisible(), true);
page.once('dialog', dialog => dialog.accept());
await removeLogo.click();
await logoPage.getByText('Logo entfernt.', {exact:true}).waitFor();
assert.equal(await logoBox.isVisible(), false);
assert.equal(await logoTooltip.textContent(), '');
await chooseSection(settingsMenu, 'vorlagen');
assert.equal(await settings.getByRole('button', {name:'Logo einfügen'}).isDisabled(), true);
await logo.waitFor();
await page.reload();
await page.locator('.settings-gear').click();
await chooseSection(settingsMenu, 'logo');
assert.equal(await logoBox.isVisible(), false);
await chooseSection(settingsMenu, 'vorlagen');
await logo.waitFor();
assert.equal(await logo.evaluate(async image => { await image.decode(); return image.naturalWidth; }), 827);
if (pdfLibPath) {
 await settings.getByRole('button', {name:'A4-PDF-Vorschau öffnen'}).click();
 const frame = page.locator('.letter-preview-dialog iframe');
 await frame.waitFor();
 const bytes = await frame.evaluate(async element => [...new Uint8Array(await (await fetch(element.src)).arrayBuffer())]);
 const {PDFDocument, PDFName} = require(pdfLibPath);
 const pdf = await PDFDocument.load(Uint8Array.from(bytes));
 const cover = pdf.getPage(0);
 assert.deepEqual(cover.getSize(), {width:595.28, height:841.89});
 assert.equal(cover.node.Resources().lookup(PDFName.of('XObject')).keys().length, 1);
 await page.locator('.letter-preview-dialog').getByRole('button', {name:'Schließen'}).click();
}
const deleteTemplateLogo = settings.getByRole('button', {name:'Logo aus Vorlage entfernen'});
await logo.click();
await settings.getByRole('heading', {name:'Anschreiben', exact:true}).hover();
assert.equal(await deleteTemplateLogo.isVisible(), true);
const deleteBox = await deleteTemplateLogo.boundingBox();
assert.deepEqual([deleteBox.width, deleteBox.height], [44, 44]);
page.once('dialog', dialog => dialog.dismiss());
await deleteTemplateLogo.click({position:{x:4,y:4}});
assert.equal(await logo.count(), 1);
page.once('dialog', dialog => dialog.accept());
await deleteTemplateLogo.click({position:{x:4,y:4}});
assert.equal(await logo.count(), 0);
// Empty contact inventory: no selector until a real contact is saved.
const emptyContactPage=await browser.newPage();
try{
 await emptyContactPage.route('http://localhost/**',serveSettlement);
 // Exercise the supported direct-entry URL, not a removed fallback tile.
 await emptyContactPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await emptyContactPage.locator('[data-page="kontakte"]').click();
 const emptyPicker=emptyContactPage.locator('#kontakte .master-selection');
 assert.equal(await emptyPicker.isVisible(),false);
 assert.equal(await emptyContactPage.locator('#contactOverview').textContent(),'Noch keine Kontakte vorhanden');
 await emptyContactPage.locator('#addContact').click();
 await emptyContactPage.locator('#settlementContactField0').selectOption({label:'Vermieter/in'});
 await emptyContactPage.locator('#settlementContactField1').fill('Ada');
 await emptyContactPage.locator('#settlementContactField2').fill('Muster');
 await emptyContactPage.locator('#contactEntryBody').getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
 assert.equal(await emptyPicker.isVisible(),true);
 assert.equal(await emptyContactPage.locator('#contactOverview .master-list-button').count(),1);
}finally{await emptyContactPage.close();}
// New manual draft: the four groups use the same catalogue and allocation defaults.
const manualPage=await browser.newPage();
try {
 manualPage.setDefaultTimeout(3500);
 const manualErrors=[];
 manualPage.on('pageerror',error=>manualErrors.push(error.message));
 await manualPage.route('http://localhost/**',serveSettlement);
 await manualPage.addInitScript(()=>{
  if(localStorage.getItem('nic-settlement-draft-v1'))return;
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({
   modelVersion:2,objects:[],units:[],leases:[],fields:{},rows:[],
   contacts:[['Vermieter/in','Eva','Test','','','','','','','','','']]
  }));
 });
 await manualPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await manualPage.locator('#billingLandlord').waitFor({state:'attached'});
 assert.equal(await manualPage.locator('#abrechnung').evaluate(el=>el.classList.contains('active')),true);
 assert.equal(await manualPage.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
 await clickWizard(manualPage,manualPage.locator('.wizard-step').nth(0));
 await manualPage.locator('#startManual').click();
 assert.equal(await manualPage.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
 assert.equal(await manualPage.locator('.billing-master-group').first().evaluate(el=>el.open),true);
 await openWizard(manualPage);
 assert.equal(await manualPage.locator('.wizard-step').nth(0).locator('.wizard-completion-mark').isVisible(),true);
 const billingError=manualPage.locator('#billingMasterStatus');
 for (const index of [2, 3]) {
  await clickWizard(manualPage,manualPage.locator('.wizard-step').nth(index));
  assert.equal(await manualPage.locator('.wizard-panel.active').getAttribute('data-panel'), '1');
  assert.match(await billingError.textContent(), /Bitte zuerst die fehlenden Daten erfassen/);
  assert.equal(await billingError.evaluate(el=>el.getRootNode().activeElement===el), true);
 }
 await manualPage.locator('[data-panel="1"] [data-next]').click();
 assert.equal(await manualPage.locator('.wizard-panel.active').getAttribute('data-panel'), '1');
 assert.equal(await billingError.isVisible(), true);
 assert.equal(await billingError.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(246, 201, 68)');
 const closeBillingError=billingError.getByRole('button',{name:'Hinweis schließen'});
 await closeBillingError.hover();
 assert.deepEqual(await closeBillingError.evaluate(el=>{
  const css=getComputedStyle(el);
  return [css.backgroundColor,css.borderTopWidth,css.boxShadow];
 }),['rgba(0, 0, 0, 0)','0px','none']);
 await closeBillingError.click();
 assert.equal(await billingError.isVisible(),false);
 await manualPage.locator('[data-panel="1"] [data-next]').click();
 assert.match(await billingError.textContent(), /Bitte zuerst die fehlenden Daten erfassen/);


 await manualPage.evaluate(()=>{
  const root=document.querySelector('[data-settlement]').shadowRoot;
  const values={objectName:'Neue WEG',billingObjectUnits:'10',billingObjectArea:'1000',billingObjectShare:'1000',reviewUnit:'A',billingUnitArea:'100',billingUnitShare:'100',billingLandlord:'0',wizardYear:'2025',wizardFrom:'2025-01-01',wizardTo:'2025-12-31'};
  for(const [id,value] of Object.entries(values))root.getElementById(id).value=value;
 });
 await manualPage.locator('[data-panel="1"] [data-next]').click();
 assert.equal(await manualPage.locator('.wizard-panel.active').getAttribute('data-panel'),'1');
 await manualPage.locator('#assistantVacancy').click();
 await manualPage.locator('[data-panel="1"] [data-next]').click();
 assert.match(await manualPage.locator('.wizard-step').nth(1).getAttribute('class'), /completed/);
 const rows=manualPage.locator('.review-position-row');
 await rows.first().waitFor({state:'attached'});
 assert.deepEqual(await rows.evaluateAll(nodes=>Object.fromEntries([...new Set(nodes.map(n=>n.dataset.category))].map(k=>[k,nodes.filter(n=>n.dataset.category===k).length]))),{umlagefaehig:45,nicht_umlagefaehig:21,ruecklage:12,einnahmen:8});
 assert.ok(await rows.evaluateAll(nodes=>nodes.every(n=>!n.querySelector('.review-money').value&&!n.querySelector('.review-result').value)));
 // Restored input values are DOM properties, not necessarily HTML value attributes.
 const rowByPosition=async name=>{
  const indexes=await rows.evaluateAll((nodes,label)=>nodes.flatMap((row,index)=>row.querySelector('.review-position').value===label?[index]:[]),name);
  assert.equal(indexes.length,1,'Exactly one position expected: '+name);
  return rows.nth(indexes[0]);
 };
 const co2Credit = await rowByPosition('CO₂-Gutschrift (Vermieteranteil)');
 assert.equal(await co2Credit.getAttribute('data-category'),'umlagefaehig');
 assert.equal(await co2Credit.locator('.review-key option:checked').textContent(),'Direktzuordnung');
 const propertyTax = await rowByPosition('Grundsteuer');
 assert.equal(await propertyTax.locator('.review-key option:checked').textContent(),'Direktzuordnung');
 assert.equal(await propertyTax.locator('.review-key option[value="Wohneinheit"]').textContent(),'Gleicher Anteil je Einheit');
 assert.equal(await propertyTax.locator('.review-base').inputValue(),'1');
 assert.equal(await propertyTax.locator('.review-share').inputValue(),'1');
 await propertyTax.locator('.review-money').fill('123,45');
 assert.equal(await propertyTax.locator('.review-result').inputValue(),'123,45');

 await manualPage.locator('[data-add-position="umlagefaehig"]').click();
 const extraRow = rows.filter({visible:true}).last();
 const positionInput = extraRow.getByRole('combobox', {name:'Position', exact:true});
 const longSuggestion = extraRow.getByRole('option', {name:'Warmwasser – Verbrauchskosten', exact:true});
 for (const width of [1280, 390]) {
  await manualPage.setViewportSize({width,height:800});
  await positionInput.fill('Warmwasser');
  const bounds = await longSuggestion.boundingBox();
  assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width);
  assert.ok(await longSuggestion.evaluate(option => option.scrollWidth === option.clientWidth));
  await positionInput.press('Escape');
  assert.equal(await longSuggestion.isVisible(),false);
  await positionInput.press('ArrowDown');
 }
 await positionInput.press('Enter');
 assert.equal(await positionInput.inputValue(),'Warmwasser – Grundkosten');
 await positionInput.fill('Grundsteuer');
 await extraRow.getByRole('option', {name:'Grundsteuer', exact:true}).click();
 assert.equal(await positionInput.inputValue(),'Grundsteuer');
 assert.equal(await extraRow.locator('.review-base').inputValue(),'1');
 assert.equal(await extraRow.locator('.review-share').inputValue(),'1');
 // Manually entered or imported values belong to the previous allocation key.
 const allocation = extraRow.locator('.review-key');
 await extraRow.locator('.review-money').fill('1.000,00');
 await extraRow.locator('.review-base').fill('800');
 await extraRow.locator('.review-share').fill('100');
 await extraRow.locator('.review-result').fill('125,00');
 await allocation.selectOption('Wohnfläche');
 assert.equal(await extraRow.locator('.review-base').inputValue(),'1000');
 assert.equal(await extraRow.locator('.review-share').inputValue(),'100');
 assert.equal(await extraRow.locator('.review-result').inputValue(),'100,00');
 await allocation.selectOption('Wohneinheit');
 assert.equal(await extraRow.locator('.review-base').inputValue(),'10');
 assert.equal(await extraRow.locator('.review-share').inputValue(),'1');
 await allocation.selectOption('Verbrauch');
 for (const field of ['base','share','result']) assert.equal(await extraRow.locator('.review-'+field).inputValue(),'');
 await allocation.selectOption('Objektvorgabe');
 assert.equal(await extraRow.locator('.review-base').inputValue(),'1');
 assert.equal(await extraRow.locator('.review-share').inputValue(),'1');
 assert.equal(await extraRow.locator('.review-result').inputValue(),'1.000,00');
 manualPage.once('dialog',dialog=>dialog.dismiss());
 await extraRow.locator('.remove-position').click();
 assert.equal(await extraRow.count(),1,'Cancel keeps position');
 manualPage.once('dialog',dialog=>dialog.accept());
 await extraRow.locator('.remove-position').click();
 await manualPage.setViewportSize({width:1280,height:720});

 let heating=await rowByPosition('Heizung – Grundkosten');
 assert.equal(await heating.locator('.review-key').inputValue(),'Wohnfläche');
 assert.equal(await heating.locator('.review-base').inputValue(),'1000');
 assert.equal(await heating.locator('.review-share').inputValue(),'100');
 await heating.locator('.review-money').fill('1000');
 assert.equal(await heating.locator('.review-result').inputValue(),'100,00');
 const removed=await rowByPosition('Gartenpflege');
 manualPage.once('dialog',dialog=>dialog.accept());
 await removed.locator('.remove-position').click();
 await clickWizard(manualPage,manualPage.locator('.wizard-step').nth(1));
 await manualPage.locator('#billingUnitArea').evaluate(el=>{
  el.value='200';
  el.dispatchEvent(new Event('input',{bubbles:true}));
 });
 assert.doesNotMatch(await manualPage.locator('.wizard-step').nth(1).getAttribute('class'), /completed/);
 await manualPage.locator('[data-panel="1"] [data-next]').click();
 assert.equal(await rows.count(),85);
 assert.equal(await heating.locator('.review-money').inputValue(),'1.000,00'); // Saved currency values are normalized to German display format.
 assert.equal(await heating.locator('.review-result').inputValue(),'200,00');
 await manualPage.reload();
 await clickWizard(manualPage,manualPage.locator('.wizard-step[data-step="2"]'));
 await manualPage.locator('.wizard-panel[data-panel="2"]').waitFor({state:'visible'});
 assert.equal(await rows.count(),85);
 heating=await rowByPosition('Heizung – Grundkosten');
 assert.equal(await heating.locator('.review-result').inputValue(),'200,00');
 assert.equal(await rows.evaluateAll(nodes=>nodes.some(row=>row.querySelector('.review-position').value==='Gartenpflege')),false);
 // Zero and credit amounts, including scoped OCR flags, are advisory.
 await manualPage.evaluate(()=>{window.__costNotices=[];window.NICNotice=(message,options)=>window.__costNotices.push({message,options});});
 const retainedZero=await rowByPosition('Winterdienst');
 const retainedCredit=await rowByPosition('Hausmeister');
 await retainedZero.locator('.review-money').evaluate(el=>{el.value='0,00';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await retainedZero.locator('.review-result').evaluate(el=>{el.value='0,00';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await retainedCredit.locator('.review-money').evaluate(el=>{el.value='-12,50';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await retainedCredit.locator('.review-result').evaluate(el=>{el.value='-12,50';el.dispatchEvent(new Event('input',{bubbles:true}));});
 for(const row of [retainedZero,retainedCredit])await row.evaluate(el=>{el.dataset.ocrValues=JSON.stringify({scoped:true});el.querySelector('.review-result').setAttribute('aria-invalid','true');});
 await clickWizard(manualPage,manualPage.locator('.wizard-step').nth(3));
 await manualPage.locator('.wizard-panel[data-panel="3"]').waitFor({state:'visible'});
 const costNotices=await manualPage.evaluate(()=>window.__costNotices);
 assert.equal(costNotices.length,0,'No repeated advisory notices on proceeding');
 const zeroCreditDraft=await manualPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.ok(zeroCreditDraft.rows.some(row=>row[1][0]==='Winterdienst'&&row[1][5]==='0,00'));
 assert.ok(zeroCreditDraft.rows.some(row=>row[1][0]==='Hausmeister'&&row[1][5]==='-12,50'));
 await clickWizard(manualPage,manualPage.locator('.wizard-step').nth(2));
 for(const row of [retainedZero,retainedCredit])await row.evaluate(el=>{delete el.dataset.ocrValues;el.querySelector('.review-result').removeAttribute('aria-invalid');for(const selector of ['.review-money','.review-result']){const field=el.querySelector(selector);field.value='';delete field.dataset.calculated;}});


 const group = manualPage.locator('[data-toggle-position-section="umlagefaehig"]');
 if (await group.getAttribute('aria-expanded') === 'false') await group.click();
 const longAmount = '18.535.441,44';
 await heating.locator('.review-money').fill(longAmount);
 await heating.locator('.review-base').fill('77543210,125');
 await heating.locator('.review-share').fill('432100,123');
 const table = manualPage.locator('#unitReviewTable');
 const verifyPositionLayout = async stacked => {
  // ResizeObserver and the scheduled column layout must finish before measuring.
  await manualPage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  await manualPage.waitForFunction(expected => document.querySelector('[data-settlement]').shadowRoot
   .getElementById('unitReviewTable').classList.contains('position-table-stacked') === expected, stacked);
  return table.evaluate((element, stacked) => {
   const row = [...element.querySelectorAll('.review-position-row')].find(item =>
    item.querySelector('.review-money').value === '18.535.441,44');
   const rightEdge = (node, inset) => node.getBoundingClientRect().right - inset;
   const widthsFit = [...row.querySelectorAll('.review-money,.review-base,.review-share,.review-result')].every(field => {
    const style = getComputedStyle(field);
    const sample = document.createElement('span');
    sample.style.cssText = 'position:absolute;white-space:pre';
    sample.style.font = style.font;
    sample.style.fontVariantNumeric = style.fontVariantNumeric;
    sample.textContent = field.value + '88';
    field.after(sample);
    const fits = sample.getBoundingClientRect().width <= field.clientWidth -
     parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1;
    sample.remove();
    return fits;
   });
   const sumRightEdges = ['total','share'].map((name, index) => {
    const field = row.querySelector(index ? '.position-money-field:has(.review-result)' : '.position-money-field:has(.review-money)');
    const sum = element.querySelector('.grand-' + name);
    return Math.abs(rightEdge(field, 9) - rightEdge(sum, parseFloat(getComputedStyle(sum).paddingRight))) <= 1;
   });
   const position = row.querySelector('.review-position');
   const plus = row.querySelector('.position-note-toggle');
   return {
    widthsFit,
    sumsAligned: stacked || sumRightEdges.every(Boolean),
    plusGap: Math.round(plus.getBoundingClientRect().left - position.getBoundingClientRect().right),
    handleAligned: (() => {
     const grip = row.querySelector('.position-move-handle').getBoundingClientRect();
     const input = position.getBoundingClientRect();
     return Math.abs(grip.top - input.top) <= 1 && Math.round(input.left - grip.right) === 5;
    })(),
    deleteVisible: (() => {
     const container = element.parentElement;
     const previousScroll = container.scrollLeft;
     if (container.scrollWidth > container.clientWidth) container.scrollLeft = container.scrollWidth;
     const action = row.querySelector('.position-action-cell');
     const stickyWhenScrollable = (getComputedStyle(action).position === 'sticky') === (!stacked && container.scrollWidth > container.clientWidth);
     const button = row.querySelector('.remove-position').getBoundingClientRect();
     const amount = row.querySelector('.review-result').getBoundingClientRect();
     const wrap = container.getBoundingClientRect();
     container.scrollLeft = previousScroll;
     return stickyWhenScrollable && button.width > 0 && button.right <= wrap.right + 1 && (stacked || amount.right <= button.left);
    })(),
    oneLine: stacked || [...element.tHead.rows[0].cells].every(cell => getComputedStyle(cell).whiteSpace === 'nowrap'),
   };
  }, stacked);
 };
 const expectedLayout = {widthsFit:true,sumsAligned:true,plusGap:5,handleAligned:true,deleteVisible:true,oneLine:true};
 await manualPage.setViewportSize({width:1440,height:900});
 await manualPage.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
 assert.deepEqual(await verifyPositionLayout(false), expectedLayout);
 const desktopSubtotal=table.locator('[data-subtotal="umlagefaehig"]');
 assert.deepEqual(await desktopSubtotal.evaluate(row=>{
  const style=getComputedStyle(row.firstElementChild),end=getComputedStyle(row.lastElementChild);
  return [style.borderTopLeftRadius,style.borderBottomLeftRadius,end.borderTopRightRadius,end.borderBottomRightRadius,style.backgroundColor];
 }),['0px','12px','0px','12px','rgb(237, 244, 252)']);
 await group.click();
 assert(await group.evaluate(button => ['total', 'share'].every(name => {
  const summary = button.parentElement.querySelector('.section-summary-' + name);
  const total = button.closest('table').querySelector('.grand-' + name);
  const textRight = node => node.getBoundingClientRect().right - parseFloat(getComputedStyle(node).paddingRight);
  return Boolean(summary.textContent) && Math.abs(textRight(summary) - textRight(total)) <= 1;
 })));
 await group.click();
 // The independent document comparison remains readable while collapsed.
 const comparison=manualPage.locator('.position-balance-panel');
 const comparisonSummary=comparison.locator('.position-balance-summary');
 for(const viewport of [{width:1440,height:900},{width:820,height:1180},{width:390,height:844}]){
  await manualPage.setViewportSize(viewport);
  assert.equal(await comparison.getAttribute('open'),null);
  assert.equal(await comparisonSummary.isVisible(),true);
  assert.match(await comparisonSummary.innerText(),/Gesamtsumme/);
  const known=await table.locator('.grand-total').innerText();
  assert.ok((await comparisonSummary.innerText()).includes(known));
  assert.equal(await comparisonSummary.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  assert.match(await comparisonSummary.innerText(),/Einnahmen \/ Gutschriften/);
  const geometry=await table.evaluate(el=>{
   const style=node=>getComputedStyle(node);
   const stacked=el.classList.contains('position-table-stacked');
   const group=el.querySelector('.group-row:has([aria-expanded="true"]) td')||el.querySelector('.group-row td');
   const total=el.querySelector('.grand-total-row');
   const left=stacked?total:total.firstElementChild;
   const right=stacked?total:total.lastElementChild;
   const gap=el.querySelector('.position-section-gap');
   return {collapse:style(el).borderCollapse,top:style(group).borderTopRightRadius,border:style(group).borderTopWidth,left:style(left).borderTopLeftRadius,right:style(right).borderBottomRightRadius,gap:Math.round(gap.getBoundingClientRect().height)};
  });
  assert.equal(geometry.collapse,'separate');
  assert.equal(geometry.top,'12px');
  assert.equal(geometry.border,'0px');
  assert.equal(geometry.left,'12px');
  assert.equal(geometry.right,'12px');
  assert.equal(geometry.gap,16);
  assert.doesNotMatch(await comparisonSummary.innerText(),/kein Betrag erfasst|Belegbeträge werden getrennt angezeigt/);

 }
 // Missing and invalid inputs are not treated as actual zero or included in totals.
 const blankAmount=table.locator('.review-money').evaluateAll(fields=>fields.findIndex(field=>field.value===''));
 assert.ok(await blankAmount>=0);
 const missing=table.locator('.review-money').nth(await blankAmount);
 const originalGrand=await table.locator('.grand-total').innerText();
 await missing.evaluate(field=>{field.value='1e2';field.dispatchEvent(new Event('input',{bubbles:true}));});
 assert.equal(await table.locator('.grand-total').innerText(),originalGrand);
 assert.match(await comparisonSummary.innerText(),/Beträge können fehlen/);
 await missing.evaluate(field=>{field.value='';field.dispatchEvent(new Event('input',{bubbles:true}));});
 await comparison.locator('summary').click();
 const expectedField=comparison.locator('[data-balance-block="all"] input').first();
 await expectedField.fill('123,45');
 await comparison.locator('summary').click();
 assert.match(await comparisonSummary.innerText(),/Beleg: 123,45/);
 assert.equal(await comparison.getAttribute('open'),null);
 await comparison.locator('summary').click();
 await expectedField.fill('');
 await comparison.locator('summary').click();
 await manualPage.setViewportSize({width:820,height:1180});
 assert.deepEqual(await verifyPositionLayout(false), expectedLayout);
 await manualPage.setViewportSize({width:932,height:430});
 await manualPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await manualPage.locator('#unitReviewTable thead .position-action-cell').evaluate(cell=>getComputedStyle(cell).backgroundColor),'rgb(255, 255, 255)','Blank action header uses white even when the table scrolls');
 await manualPage.setViewportSize({width:390,height:844});
 assert.deepEqual(await verifyPositionLayout(true), expectedLayout);
 // Open every cost group and verify whitespace after its add button box,
 // including the final group followed by the grand total.
 const costGroups=table.locator('[data-toggle-position-section]');
 for(const toggle of await costGroups.all()){
  if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  const gap=await table.evaluate((element,id)=>{
   const add=element.querySelector('.add-row[data-position-section="'+id+'"]');
   let next=add.nextElementSibling;
   while(next&&(!next.getClientRects().length||next.classList.contains('position-section-gap')))next=next.nextElementSibling;
   return next.getBoundingClientRect().top-add.getBoundingClientRect().bottom;
  },await toggle.getAttribute('data-toggle-position-section'));
  assert.ok(gap>=15,'Minimum 16px separation after add-position box, measured '+gap);
  const add=table.locator('.add-row[data-position-section="'+await toggle.getAttribute('data-toggle-position-section')+'"]');
  assert.deepEqual(await add.evaluate(row=>[getComputedStyle(row).backgroundColor,getComputedStyle(row.firstElementChild).backgroundColor,getComputedStyle(row.querySelector('button')).backgroundColor]),['rgb(255, 255, 255)','rgb(255, 255, 255)','rgb(246, 201, 68)']);
  const corners=await table.evaluate((element,id)=>{
   const subtotal=element.querySelector('[data-subtotal="'+id+'"]');
   const header=element.querySelector('[data-toggle-position-section="'+id+'"]').closest('td');
   const row=[...element.querySelectorAll('[data-category="'+id+'"]')].find(row=>row.getClientRects().length);
   const css=node=>{const style=getComputedStyle(node);return [style.borderTopLeftRadius,style.borderTopRightRadius,style.borderBottomRightRadius,style.borderBottomLeftRadius];};
   return {header:css(header),subtotal:css(subtotal),row:row?css(row):null};
  },await toggle.getAttribute('data-toggle-position-section'));
  assert.deepEqual(corners.header,['12px','12px','0px','0px']);
  assert.deepEqual(corners.subtotal,['0px','0px','12px','12px']);
  if(corners.row)assert.deepEqual(corners.row,['0px','0px','0px','0px']);


 }
 // The position action column contains only the original delete action.
 for (const viewport of [{width:390,height:844},{width:1440,height:900}]) {
  await manualPage.setViewportSize(viewport);
  assert.equal(await manualPage.locator('#unitReviewTable .position-scope').count(),0);
  assert(await manualPage.locator('#unitReviewTable').evaluate(table =>
   [...table.querySelectorAll('.review-position-row .position-action-cell')].every(cell =>
    [...cell.querySelectorAll('button')].every(button => button.classList.contains('remove-position') && button.querySelector('svg.nic-delete-icon') && cell.dataset.label === ''))));
 }
 assert.deepEqual(manualErrors,[]);
} finally {await manualPage.close();}
const importPage = await browser.newPage();
importPage.on("dialog", dialog => dialog.accept());
try {
 await importPage.route('http://localhost/**', route => route.fulfill(route.request().url().endsWith('.js')
  ? {contentType:'text/javascript; charset=utf-8',body:source}
  : {contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await importPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const readImportObjects = () => importPage.evaluate(() =>
  JSON.parse(localStorage.getItem('nic-settlement-draft-v1')).objects);
 for (const [area, decision, expectedArea] of [['840', null, '840'], ['850', 'keep', '840'], ['850', 'update', '850']]) {
  await clickWizard(importPage,importPage.locator('.wizard-step').nth(0));
  await importPage.locator('#wegUploadInput').setInputFiles({
   name:'stammdaten.csv', mimeType:'text/csv',
   buffer:Buffer.from('Objektbezeichnung;Wohnungsnummer;Anzahl Wohneinheiten;Gesamtfläche;Vorname;Nachname;E-Mail;Mietbeginn\n' +
    'WEG Importtest;1;50;' + area + ';Max;Muster;max@example.test;01.01.2024'),
  });
  await importPage.getByRole('button',{name:'Import übernehmen',exact:true}).click();
  const assignment = importPage.locator('.import-assignment-dialog');
  if (decision) {
   await assignment.waitFor();
   await assignment.getByLabel('Vorhandene Objektstammdaten aktualisieren?').selectOption(decision);
   await assignment.getByRole('button',{name:'Zuordnung bestätigen',exact:true}).click();
  }
  await importPage.locator('.wizard-panel[data-panel="1"]').waitFor();
  await assignment.waitFor({state:'detached',timeout:5000});
  const objects = await readImportObjects();
  assert.equal(objects.length, 1);
  assert.equal(objects[0].fields.propertyArea, expectedArea);
  await importPage.locator('.import-progress-dialog').waitFor({state:'detached',timeout:7000});
 }
 // Regression: a rejected import row must leave no master-data residue.
 await clickWizard(importPage,importPage.locator('.wizard-step').nth(0));
 await importPage.locator('#wegUploadInput').setInputFiles({
  name:'neue-einheit.csv', mimeType:'text/csv',
  buffer:Buffer.from('Objektbezeichnung;Wohnungsnummer;Anzahl Wohneinheiten;Vorname;Nachname;Mietbeginn\nWEG Importtest;149;50;Max;Muster;ungueltig'),
 });
 await importPage.getByRole('button',{name:'Import übernehmen',exact:true}).click();
 const newAssignment=importPage.locator('.import-assignment-dialog');
 await newAssignment.waitFor();
 await newAssignment.getByLabel('Vorhandene Objektstammdaten aktualisieren?').selectOption('keep');
 await newAssignment.getByRole('button',{name:'Zuordnung bestätigen',exact:true}).click();
 await importPage.waitForFunction(()=>JSON.parse(localStorage.getItem('nic-settlement-import-logs-v1')||'[]')[0]?.name.endsWith(' neue-einheit.csv'));
 const importedDraft=await importPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.ok(!importedDraft.units.some(u=>u.name==='149'),'Abgewiesener Datensatz darf keine Einheit hinterlassen');
 const logs=await importPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-import-logs-v1')));
 assert.equal(logs[0].accepted.length,0);
 assert.equal(logs[0].rejected.length,1);
 assert.match(logs[0].rejected[0].reason,/Mietbeginn/);
 await importPage.locator('.import-log-section > summary').click();
 await importPage.getByRole('button',{name:/^Import .*neue-einheit.csv$/}).click();
 assert.match(await importPage.locator('#settlementImportLogs').textContent(),/Nicht importiert.*Mietbeginn/s);

} finally { await importPage.close(); }
// A new unit and a mid-year tenancy can be confirmed together after a receipt import.
const newUnitPage=await browser.newPage();
try{
 await newUnitPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await newUnitPage.addInitScript(()=>{
  if(localStorage.getItem('nic-settlement-draft-v1'))return;
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({
   modelVersion:2,objects:[{id:'o',fields:{propertyName:'Objekt Bestand',propertyUnits:'2',objectLandlord:'0'}}],
   units:[{id:'old',objectId:'o',name:'Wohnung A',area:'75'}],leases:[],
   contacts:[['Vermieter/in','Eva','Test'],['Mieter/in','Erster','Mieter']],
   fields:{objectName:'Objekt Bestand',reviewUnit:'Wohnung A',wizardYear:'2025',wizardFrom:'2025-01-01',wizardTo:'2025-12-31',billingLandlord:'0',billingObjectLandlord:'0',billingObjectUnits:'2'},
   rows:[['umlagefaehig',['Grundsteuer','Direktzuordnung','365,00','','','365,00'],[],{method:'days'}]],
   ocrImportAudit:{masterContext:{fields:{objectName:'Objekt Bestand',reviewUnit:'Wohnung A'},issues:[]}}
  }));
 });
 await newUnitPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 const groups=newUnitPage.locator('.billing-master-group');
 await groups.nth(2).evaluate(el=>el.open=true);
 await newUnitPage.locator('#tenantContactField2').fill('Neuer Mieter');
 await groups.nth(2).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 await groups.nth(3).getByLabel('Mietbeginn',{exact:true}).fill('01.07.2025');
 await groups.nth(3).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 const assignment=newUnitPage.getByRole('dialog',{name:'Erkannte Stammdaten zuordnen'});
 await assignment.locator('#ocrMasterUnit').selectOption('__new__');
 const newName=assignment.getByLabel('Bezeichnung der neuen Wohnung');
 const confirm=assignment.getByRole('button',{name:'Auswahl bestätigen'});
 await confirm.click();
 assert.match(await assignment.getByRole('status').textContent(),/Wohnung bereits vorhanden/);
 await newName.fill('Wohnung B');
 await confirm.click();
 await assignment.waitFor({state:'detached'});
 const readDraft=()=>newUnitPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 const draft=await readDraft();
 const unit=draft.units.find(u=>u.name==='Wohnung B');
 assert.equal(unit.objectId,'o');
 assert.equal(draft.units.find(u=>u.id==='old').area,'75');
 assert.deepEqual(draft.leases.map(l=>[l.unitId,l.tenantId,l.start,l.end]),[[unit.id,'2','2025-07-01','']]);
 assert.equal(draft.ocrImportAudit.masterContext.approvedUnit,unit.id);
 assert.equal(await newUnitPage.locator('#billingUnit').inputValue(),unit.id);
 assert.match(await groups.nth(3).locator('summary').textContent(),/Wohnung B/);
 await newUnitPage.reload();
 await clickWizard(newUnitPage,newUnitPage.locator('.wizard-step').nth(3));
 const distribution=newUnitPage.locator('#timeDistribution');
 await distribution.waitFor({state:'visible'});
 assert.match(await distribution.textContent(),/Leerstand/);
 const tenantPayment=newUnitPage.getByRole('textbox',{name:'Geleistete Vorauszahlung für Neuer Mieter in Euro',exact:true});
 assert.match(await tenantPayment.locator('xpath=ancestor::tr').locator('.distribution-balance-money').textContent(),/184,00/);
 const addTenant=newUnitPage.getByRole('button',{name:'+ Weiteren Mieter zur Abrechnung hinzufügen',exact:true});
 const picker=newUnitPage.getByRole('dialog',{name:'Weiteren Mieter zur Abrechnung hinzufügen',exact:true});
 await addTenant.click();
 assert.equal(await picker.getByText('Vorhandenen Mieter auswählen',{exact:true}).count(),0);
 const ownerPayment=distribution.locator('.distribution-owner-payment input').first();
 assert.equal(await ownerPayment.inputValue(),'0,00');
 assert.equal(await ownerPayment.evaluate(input=>input.readOnly),true);
 await picker.getByLabel('Vorhandenen Mieter auswählen').selectOption('2');
 await picker.getByLabel('Mietverhältnis',{exact:true}).selectOption(draft.leases[0].id);
 await picker.getByRole('button',{name:'Weiter',exact:true}).click();
 assert.equal((await readDraft()).leases.length,1);
 await addTenant.click();
 await picker.getByLabel('Vorhandenen Mieter auswählen').selectOption('1');
 await picker.getByRole('button',{name:'Weiter',exact:true}).click();
 const tenancy=newUnitPage.locator('dialog').filter({hasText:'Hauptmietverhältnis hinzufügen'});
 await tenancy.getByLabel('Mietbeginn',{exact:true}).fill('2025-01-01');
 await tenancy.getByLabel('Mietende (optional)',{exact:true}).fill('2025-03-31');
 await tenancy.getByRole('button',{name:'Speichern',exact:true}).click();
 await tenancy.waitFor({state:'detached'});
 assert.match(await distribution.textContent(),/Erster Mieter/);
 assert.match(await distribution.textContent(),/Leerstand/);
 await addTenant.click();
 await picker.getByRole('button',{name:'+ Neues Mietverhältnis erfassen',exact:true}).click();
 await newUnitPage.locator('#settlementContactField2').fill('Zweiter Mieter');
 await newUnitPage.locator('#settlementContactField5').fill('Musterstraße 1');
 await newUnitPage.getByRole('button',{name:'Kontakt übernehmen',exact:true}).click();
 await tenancy.getByLabel('Mietbeginn',{exact:true}).fill('2025-03-01');
 await tenancy.getByLabel('Mietende (optional)',{exact:true}).fill('2025-06-30');
 const saveLease=tenancy.getByRole('button',{name:'Speichern',exact:true});
 await saveLease.click();
 assert.match(await tenancy.getByRole('status').textContent(),/Zwei Hauptmietverhältnisse überschneiden sich in derselben Einheit/);
 assert.equal((await readDraft()).leases.length,2);
 await tenancy.getByLabel('Mietbeginn',{exact:true}).fill('2025-04-01');
 await saveLease.click();
 await distribution.waitFor({state:'visible'});
 assert.match(await distribution.textContent(),/Zweiter Mieter/);
 assert.doesNotMatch(await distribution.locator('tbody').textContent(),/Leerstand/);
 const filled=await readDraft();
 assert.equal(filled.leases.length,3);
 assert.equal(filled.contacts[3][5],'Musterstraße 1');
 assert.ok(filled.leases.every(l=>l.unitId===unit.id));

}finally{await newUnitPage.close();}
// A tenant created directly from billing must become a persisted lease, not merely a contact.
const recoveryPage=await browser.newPage();
try{
 if(pdfLibPath) await recoveryPage.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',route=>
  route.fulfill({path:pdfLibPath,contentType:'application/javascript'}));
 await recoveryPage.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/*.mjs',route=>{
  const file=path.basename(new URL(route.request().url()).pathname);
  return route.fulfill({path:require.resolve('pdfjs-dist/build/'+file),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
 });
 await recoveryPage.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?{contentType:'text/javascript',body:source}:{contentType:'text/html',body:'<html lang="de"><meta charset="utf-8"><main id="nicContentView"></main><script src="/app.js"></script></html>'}));
 await recoveryPage.addInitScript(()=>{
  if(localStorage.getItem('nic-settlement-draft-v1'))return;
  localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({modelVersion:2,objects:[{id:'recovery-object',fields:{propertyName:'Test ohne Mieter',propertyUnits:'1',objectLandlord:'0'}},{id:'other',fields:{propertyName:'Anderes Objekt',propertyUnits:'1'}}],units:[{id:'recovery-unit',objectId:'recovery-object',name:'A'},{id:'other-unit',objectId:'other',name:'Andere Wohnung'}],leases:[],contacts:[['Vermieter/in','Eva','Test','','','','','','','','','']],fields:{objectName:'Test ohne Mieter',reviewUnit:'A',wizardYear:'2025',wizardFrom:'2025-01-01',wizardTo:'2025-12-31',billingLandlord:'0'},rows:[['umlagefaehig',['Grundsteuer','Direktzuordnung','120,00','','','120,00']]]}));
 });
 await recoveryPage.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
 await recoveryPage.locator('#tenantContact').waitFor({state:'attached'});
 // The original logo uses two transparent source layers. Long filenames and
 // status lines must be ellipsized independently without moving the text.
 for(const width of [320,390,820,1440]){
  await recoveryPage.setViewportSize({width,height:900});
  // Let the responsive matchMedia change and initial route render settle
  // before opening the native disclosure; otherwise it may close again.
  await recoveryPage.locator('.wizard-progress').waitFor({state:'visible'});
  await recoveryPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  // The manual entry route deliberately starts in step 2; use the actual
  // wizard navigation to return to the visible import panel before measuring.
  await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(0));
  const importBox=recoveryPage.locator('#abrechnung .wizard-panel[data-panel="0"] .billing-intake-status');
  await importBox.waitFor({state:'visible'});
  assert.ok(await importBox.isVisible(),'Import box must be visible at viewport '+width);
  const status=importBox.locator('#uploadSelection'),indicator=importBox.locator('.billing-import-indicator');
  await status.evaluate(el=>{
   el.hidden=false;delete el.dataset.processing;el.dataset.file='SehrLangerOriginalDateinameOhneTrennstellen'.repeat(12)+'.pdf';
   const line=document.createElement('div');line.textContent='Ein sehr langer Statushinweis mit Beträgen und Erläuterungen. '.repeat(30);el.replaceChildren(line);
  });
  const geometry=()=>status.evaluate(el=>{
   const box=el.closest('.billing-intake-status'),rect=box.getBoundingClientRect(),value=el.getBoundingClientRect(),line=el.firstElementChild,lineRect=line.getBoundingClientRect(),file=getComputedStyle(el,'::before'),lineStyle=getComputedStyle(line),outer=getComputedStyle(el);
   return {x:value.x,y:value.y,w:value.width,h:value.height,boxHeight:rect.height,lineHeight:parseFloat(outer.lineHeight),
    boxOverflow:[box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight],statusOverflowY:el.scrollHeight-el.clientHeight,
    lineFits:lineRect.left>=rect.left&&lineRect.right<=rect.right&&lineRect.bottom<=rect.bottom,
    clipped:line.scrollWidth>line.clientWidth,fileEllipsis:file.textOverflow,detailEllipsis:lineStyle.textOverflow,fileNoWrap:file.whiteSpace,detailNoWrap:lineStyle.whiteSpace,
    lineHidden:lineStyle.overflowX,fileHidden:file.overflowX};
  });
  await status.waitFor({state:'visible'});
  const before=await geometry();
  assert.ok(before.w>0&&before.h>0&&before.boxHeight>0,'Status has a rendered geometry at viewport '+width);
  assert(before.boxOverflow.every(n=>n<=1)&&before.statusOverflowY<=1&&before.lineFits&&before.clipped,JSON.stringify(before));
  assert.ok(Math.abs(before.h-2*before.lineHeight)<1,'Exactly two lines reserved');
  assert.equal(before.fileEllipsis,'ellipsis');assert.equal(before.detailEllipsis,'ellipsis');
  assert.equal(before.fileNoWrap,'nowrap');assert.equal(before.detailNoWrap,'nowrap');assert.equal(before.lineHidden,'hidden');assert.equal(before.fileHidden,'hidden');
  await status.evaluate(el=>{el.dataset.processing='true';});
  const processing=await geometry();
  assert.deepEqual([processing.x,processing.y,processing.w,processing.h,processing.boxHeight],[before.x,before.y,before.w,before.h,before.boxHeight],'Text area must not jump when scan starts');
  assert.equal(await indicator.evaluate(el=>getComputedStyle(el).display==='block'),width>=768);
  if(width>=768){
   const icon=await indicator.evaluate(el=>{
    const r=el.getBoundingClientRect(),box=el.parentElement.getBoundingClientRect(),message=el.parentElement.querySelector('#uploadSelection').getBoundingClientRect();
    return {width:r.width,height:r.height,center:Math.abs((r.top+r.bottom)/2-(box.top+box.bottom)/2),gap:message.left-r.right,
     inside:r.left>=box.left&&r.right<=box.right&&r.top>=box.top&&r.bottom<=box.bottom};
   });
   assert(Math.abs(icon.width-50)<1&&Math.abs(icon.height-50)<1&&icon.center<1&&icon.gap>=9&&icon.inside,JSON.stringify(icon));
   const motion=await indicator.evaluate(async el=>{
    const house=el.querySelector('.billing-import-house'),wave=el.querySelector('.billing-import-wave');
    // Observe the actual running CSS animation instead of seeking a CSSAnimation
    // owned by the style cascade (Chromium can ignore a seek while style is updated).
    const samples=[],transforms=[],fixedTransforms=[];
    const houseAnimation=getComputedStyle(house).animationName;
    const started=performance.now();
    do{
     samples.push(wave.getScreenCTM().f);transforms.push(getComputedStyle(wave).transform);
     fixedTransforms.push(getComputedStyle(house).transform);
     await new Promise(resolve=>setTimeout(resolve,70));
    }while(performance.now()-started<4200);
    const distance=Math.max(...samples)-Math.min(...samples);
    const first=transforms[samples.indexOf(Math.min(...samples))],second=transforms[samples.indexOf(Math.max(...samples))];
    const staticFirst=fixedTransforms[0],staticSecond=fixedTransforms.at(-1);
    if(!fixedTransforms.every(value=>value===staticFirst))throw Error('House unexpectedly moved');
    const read=async(node,shift=0)=>{
     const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');const image=new Image();image.src=node.getAttribute('href');await image.decode();
     ctx.drawImage(image,Number(node.getAttribute('x')),Number(node.getAttribute('y'))+shift,Number(node.getAttribute('width')),Number(node.getAttribute('height')));
     return ctx.getImageData(0,0,256,256).data;
    };
    const fixed=await read(house),waves=await Promise.all([0,9,18].map(shift=>read(wave,shift)));
    const hasGap=waves.every(layer=>{for(let i=3;i<fixed.length;i+=4)if(fixed[i]>0&&layer[i]>0)return false;return true;});
    return {first,second,staticFirst,staticSecond,houseAnimation,distance,hasGap,transparent:fixed[3]===0&&waves.every(layer=>layer[3]===0)};
   });
   assert.notEqual(motion.first,motion.second,'Only yellow wave changes position');
   assert(motion.distance>=3&&motion.distance<=4,'The yellow wave must move visibly by 3–4 CSS pixels: '+JSON.stringify(motion));
   assert.equal(motion.staticFirst,motion.staticSecond);assert.equal(motion.houseAnimation,'none');
   assert(motion.hasGap&&motion.transparent,'Source layers stay separate in every animated position and have transparent backgrounds');
  }
  await recoveryPage.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await indicator.locator('.billing-import-wave').evaluate(el=>getComputedStyle(el).animationName),'none');
  await recoveryPage.emulateMedia({reducedMotion:'no-preference'});
  // Excel also presents explicit title/detail nodes; both stay clipped to their line.
  const explicit=await status.evaluate(el=>{
   const name=document.createElement('strong'),detail=document.createElement('div');name.textContent='Langer Import-Titel '.repeat(60);detail.textContent='Lange Import-Details '.repeat(60);el.replaceChildren(name,detail);
   const box=el.closest('.billing-intake-status'),r=box.getBoundingClientRect();
   return {pseudo:getComputedStyle(el,'::before').content,overflow:[box.scrollWidth-box.clientWidth,box.scrollHeight-box.clientHeight],rows:[name,detail].map(node=>{const style=getComputedStyle(node),line=node.getBoundingClientRect();return {ellipses:style.textOverflow==='ellipsis'&&style.whiteSpace==='nowrap'&&style.overflowX==='hidden'&&node.scrollWidth>node.clientWidth,inside:line.left>=r.left&&line.right<=r.right&&line.top>=r.top&&line.bottom<=r.bottom};})};
  });
  assert(['none','normal'].includes(explicit.pseudo));assert(explicit.overflow.every(n=>n<=1)&&explicit.rows.every(r=>r.ellipses&&r.inside),JSON.stringify(explicit));
  await status.evaluate(el=>{delete el.dataset.processing;delete el.dataset.file;});
  assert.equal(await indicator.evaluate(el=>getComputedStyle(el).display),'none');
  assert.equal(await status.evaluate(el=>el.closest('.billing-intake-status').getBoundingClientRect().height),before.boxHeight);
 }
 await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(1));
 const tenantSelect=recoveryPage.locator('#tenantContact');
 assert.deepEqual(await recoveryPage.locator('#billingUnit option').evaluateAll(nodes=>nodes.map(el=>el.value)),['','recovery-unit']);
 const groups=recoveryPage.locator('.billing-master-group');
 assert.deepEqual(await groups.locator('summary > span').evaluateAll(nodes=>nodes.map(node=>node.firstChild.textContent)),[
  '1. Vermieter','2. Objekt','3. Mieter','4. Wohnung'
 ]);
 await groups.nth(2).evaluate(el=>el.open=true);
 await recoveryPage.locator('#tenantContactField1').fill('Neu');
 await recoveryPage.locator('#tenantContactField2').fill('Test');
 await groups.nth(2).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 assert.equal(await tenantSelect.inputValue(),'1');
 assert.equal((await recoveryPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')))).leases.length,0);
 await groups.nth(3).getByLabel('Mietbeginn',{exact:true}).fill('01.01.2025');
 assert.equal(await recoveryPage.getByLabel('Mietende (optional)',{exact:true}).inputValue(),'');
 await groups.nth(3).getByRole('button',{name:'Daten übernehmen',exact:true}).click();
 await recoveryPage.locator('.wizard-panel[data-panel="1"]').waitFor({state:'visible'});
 const linked=await recoveryPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.equal(linked.leases.length,1);assert.equal(linked.leases[0].unitId,'recovery-unit');assert.equal(linked.leases[0].tenantId,'1');
 assert.equal(linked.leases[0].start,'2025-01-01');assert.equal(linked.rows.length,1);
 assert.equal(await tenantSelect.inputValue(),'1');
 await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(2));
 await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(3));
 const payment=recoveryPage.getByRole('textbox',{name:'Geleistete Vorauszahlung für Neu Test in Euro',exact:true});
 await payment.waitFor({state:'visible'});assert.equal(await payment.inputValue(),'0,00','Missing rent conditions default to zero');
 assert.doesNotMatch(await payment.getAttribute('class')||'',/payment-pending/);
 const balance=()=>payment.locator('xpath=ancestor::tr').locator('.distribution-balance-money').textContent();
 assert.match(await balance(),/120,00/);
 await payment.fill('25');
 await recoveryPage.getByRole('button',{name:'Vorauszahlung für Neu Test übernehmen',exact:true}).click();
 assert.equal(await payment.inputValue(),'25,00');
 assert.match(await balance(),/95,00/);
 await recoveryPage.reload();
 await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(3));
 await payment.waitFor({state:'visible'});assert.equal(await payment.inputValue(),'25,00');
 await payment.fill('0');
 await recoveryPage.getByRole('button',{name:'Vorauszahlung für Neu Test übernehmen',exact:true}).click();
 assert.equal(await payment.inputValue(),'0,00');
 const paid=await recoveryPage.evaluate(()=>JSON.parse(localStorage.getItem('nic-settlement-draft-v1')));
 assert.equal(Object.hasOwn(paid.settlementPayments,JSON.stringify([paid.leases[0].id,'2025-01-01','2025-12-31'])),false,'Calculated zero must not be stored as a redundant override');
 await recoveryPage.reload();
 await clickWizard(recoveryPage,recoveryPage.locator('.wizard-step').nth(3));
 await payment.waitFor({state:'visible'});assert.equal(await payment.inputValue(),'0,00');
 assert.match(await recoveryPage.locator('.wizard-progress > summary').textContent(),/Schritt 4 von 5/);
 await openWizard(recoveryPage);
 await recoveryPage.getByRole('button',{name:/5 · Prüfen \+ Senden/}).click();
 await recoveryPage.locator('.assistant-finish').waitFor({state:'visible',timeout:30000});
 for(const width of [390,820,1440]){await recoveryPage.setViewportSize({width,height:900});const dimensions=await recoveryPage.locator('.assistant-preview-tile').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {w:r.width,h:r.height,labels:[...el.querySelectorAll('span')].map(x=>x.textContent)};}));assert.equal(dimensions.length,2);assert.ok(Math.abs(dimensions[0].w-dimensions[1].w)<1&&Math.abs(dimensions[0].h-dimensions[1].h)<1);assert.deepEqual(dimensions.map(x=>x.labels),[['Vorschau','Mieter'],['Vorschau','Vermieter']]);}
 await recoveryPage.evaluate(()=>{
  window.NICAccess??={};
  window.NICAccess.settlementMail={
   status:async()=>({csrf:'test-csrf',user:{id:'test-owner',email:'owner@example.test'},settlementMailPersonalReplyReady:true}),
   request:()=>{throw Error('Opening the dialog must not send email');}
  };
 });
 for(const role of ['Mieter','Vermieter']){
  await recoveryPage.getByRole('button',{name:'Vorschau '+role,exact:true}).click();
  const pdf=recoveryPage.locator('.settlement-direct-preview[open]');
  await pdf.waitFor({state:'visible'});
  assert.equal(await recoveryPage.locator('.assistant-finish').isVisible(),true);
  const send=pdf.getByRole('button',{name:'Jetzt senden',exact:true});
  assert.equal(await send.isVisible(),true);
  const pdfPage=pdf.locator('canvas').first();
  await pdfPage.waitFor({state:'visible'});
  for(const width of [1440,820,390]){
   await recoveryPage.setViewportSize({width,height:900});
   const [button,page]=await Promise.all([send.boundingBox(),pdfPage.boundingBox()]);
   assert.ok(Math.abs(button.x-page.x)<=1&&Math.abs(button.width-page.width)<=1,'Send button aligns with the PDF at '+width+'px');
   const [close,dialog,shell]=await Promise.all([
    pdf.getByRole('button',{name:'Schließen',exact:true}).boundingBox(),
    pdf.boundingBox(),recoveryPage.locator('.shell').boundingBox()
   ]);
   assert.ok(dialog.width<=shell.width+1);
   assert.ok(Math.abs(close.x+close.width-button.x-button.width)<=1&&close.y+close.height<=button.y);
  }
  const scroll=pdf.getByRole('region',{name:'PDF-Seiten'});
  const closePdf=pdf.getByRole('button',{name:'Schließen',exact:true});
  // Real PDF dialog, simulated non-zero iPhone safe areas in both orientations.
  for(const [width,height,top,bottom,left,right] of [[390,844,59,34,0,0],[844,390,0,21,47,47]]){
   await recoveryPage.setViewportSize({width,height});
   await pdf.evaluate((el,values)=>{
    ['top','bottom','left','right'].forEach((side,i)=>el.style.setProperty('--settlement-preview-safe-'+side,values[i]+'px'));
   },[top,bottom,left,right]);
   await scroll.evaluate(el=>el.scrollTop=0);
   const before=await closePdf.boundingBox();
   const dialog=await pdf.boundingBox();
   assert.ok(dialog.y>=Math.max(12,top+8)-1&&dialog.y+dialog.height<=height-Math.max(12,bottom+8)+1,'Dialog is inside safe vertical bounds');
   assert.ok(dialog.x>=Math.max(12,left)-1&&dialog.x+dialog.width<=width-Math.max(12,right)+1,'Dialog is inside safe horizontal bounds');
   assert.ok(before.height>=44&&before.y>=top&&before.y+before.height<=height-bottom,'Close is a visible touch target');
   await scroll.evaluate(el=>el.scrollTop=el.scrollHeight);
   const after=await closePdf.boundingBox();
   assert.ok(Math.abs(after.y-before.y)<=1,'Close remains pinned while reading the last PDF page');
   assert.ok(await closePdf.evaluate(el=>{
    const rect=el.getBoundingClientRect();
    const target=el.getRootNode().elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
    return target===el||el.contains(target);
   }),'Close can actually be tapped after scrolling');
  }
  await pdf.evaluate(el=>['top','bottom','left','right'].forEach(side=>el.style.removeProperty('--settlement-preview-safe-'+side)));
  await recoveryPage.setViewportSize({width:390,height:900});
  await closePdf.click();
  await pdf.waitFor({state:'hidden'});
  await recoveryPage.getByRole('button',{name:'Vorschau '+role,exact:true}).click();
  await pdf.waitFor({state:'visible'});
  await pdfPage.waitFor({state:'visible'});
  assert.equal(await pdf.evaluate(el=>getComputedStyle(el).overflowY),'hidden');
  assert.ok(await scroll.evaluate(el=>{
   el.scrollTop=100;
   const scrolled=el.scrollTop>0;
   el.scrollTop=0;
   return scrolled&&getComputedStyle(el,'::-webkit-scrollbar-thumb').borderRadius==='999px';
  }));
  await send.click();
  const mail=recoveryPage.getByRole('region',{name:'Abrechnung per E-Mail versenden',exact:true});
  await mail.waitFor({state:'visible'});
  await mail.getByRole('button',{name:'Abbrechen',exact:true}).click();
  assert.equal(await pdf.isVisible(),true);
  await pdf.getByRole('button',{name:'Schließen',exact:true}).click();
  assert.equal(await pdf.count(),0);
 }
 await recoveryPage.evaluate(()=>{window.NICAccess.init=async()=>false;});
 await recoveryPage.getByRole('button',{name:'Vorschau Mieter',exact:true}).click();
 await recoveryPage.getByRole('button',{name:'Jetzt senden',exact:true}).click();
 const previewMail=recoveryPage.getByRole('region',{name:'Abrechnung per E-Mail versenden',exact:true});
 await previewMail.getByText('Dies ist eine Testvorschau.',{exact:false}).waitFor();
 assert.equal(await previewMail.getByRole('button',{name:'Versenden',exact:true}).isDisabled(),true);
 await previewMail.getByRole('button',{name:'Abbrechen',exact:true}).click();
}finally{await recoveryPage.close();}
assert.deepEqual(pageErrors, []);
console.log('Browser: gespeicherte Mietdaten, Auswahl gesperrt, Leerstand, getrennte Vorschau, Vorauszahlung Druck/PDF, CSV-Übernahme, PDF-Fehlerfall, Logo-Upload und Layout bei drei Breiten geprüft.');
} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
