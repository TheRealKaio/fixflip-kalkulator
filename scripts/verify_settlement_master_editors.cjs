'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const html='<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main id="nicContentView"></main><script src="/app.js"></script></html>';

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  let answer='dismiss',prompts=[];
  page.on('dialog',async dialog=>{prompts.push(dialog.message());await dialog[answer]();});
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?
   {contentType:'text/javascript',body:source}:{contentType:'text/html',body:html}));
  await page.addInitScript(()=>{
   if(localStorage.getItem('nic-settlement-draft-v1'))return;
   const objects=[
    {id:'o1',fields:{propertyName:'WEG Marmorweg',propertyUnits:'30',propertyStreet:'Marmorweg 7'}},
    {id:'o2',fields:{propertyName:'WEG Alsterufer',propertyUnits:'2',propertyStreet:'Alsterufer 4'}}
   ];
   const units=Array.from({length:30},(_,i)=>({id:'u'+(i+1),objectId:'o1',name:'Wohnung '+(i+1),floor:'2'}));
   units.push({id:'u31',objectId:'o2',name:'Wohnung A'});
   const contacts=[['Mieter/in','Anna','Test'],['Mieter/in','Ben','Test'],['Mieter/in','Clara','Test']];
   const leases=[
    {id:'l1',unitId:'u1',tenantId:'0',start:'2020-01-01',end:'',periods:[]},
    {id:'l2',unitId:'u31',tenantId:'1',start:'2020-01-01',end:'',periods:[]},
    {id:'l3',unitId:'u2',tenantId:'2',start:'2020-01-01',end:'2021-12-31',periods:[]}
   ];
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({modelVersion:2,objects,units,leases,contacts}));
  });
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await page.locator('#objectDetailPanel').waitFor({state:'attached'});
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
  const area=async id=>openPropertyView(page,id);
  const objectPanel=page.locator('#objectDetailPanel');
  const unitPanel=page.locator('#unitEntryCard');
  const objectSelection=page.locator('#objekte > .master-selection');
  const unitSelection=page.locator('#einheiten .unit-master-selectors > .master-selection:not(.unit-object-field)');
  const unitObjectSelection=page.locator('#einheiten .unit-master-selectors > .unit-object-field');
  const picker=(panel,name)=>panel.getByRole('combobox',{name,exact:true});
  const checkPlainOption=async option=>{
   await option.hover();
   const style=await option.evaluate(el=>{const s=getComputedStyle(el);return [s.textDecorationLine,s.backgroundColor,s.boxShadow,s.fontWeight];});
   assert.deepEqual(style,['none','rgba(0, 0, 0, 0)','none','400']);
  };
  await area('objekte');
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  assert.equal(await objectPanel.isVisible(),false,'Editor only opens after selection');
  const objectPicker=picker(objectSelection,'Objekt auswählen');
  assert.equal(await objectPicker.inputValue(),'Alle Objekte');
  assert.equal(await objectPicker.getAttribute('placeholder'),'Alle Objekte');
  await objectPicker.fill('Marmor');
  assert.equal(await objectSelection.getByRole('option').count(),1);
  await checkPlainOption(objectSelection.getByRole('option',{name:'WEG Marmorweg'}));
  await objectPicker.press('ArrowDown');
  assert.equal(await objectSelection.locator('.is-active').evaluate(el=>getComputedStyle(el).outlineStyle),'dotted');
  await objectPicker.press('Enter');
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Marmorweg');
  await page.locator('#propertyName').fill('Marmorweg Entwurf');
  await objectPicker.fill('Alster');
  await objectSelection.getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.match(prompts.at(-1),/Objekt verwerfen/);
  assert.equal(await page.locator('#propertyName').inputValue(),'Marmorweg Entwurf');
  assert.equal(await objectPicker.inputValue(),'WEG Marmorweg');
  await page.locator('#closeObjectDetail').click();
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  assert.equal(await objectPanel.isVisible(),false);
  await page.locator('#objectOverview').getByRole('button',{name:'WEG Marmorweg bearbeiten'}).click();
  assert.equal(await page.locator('#propertyName').inputValue(),'Marmorweg Entwurf');
  answer='accept';
  await objectPicker.fill('Alster');
  await objectSelection.getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Alsterufer');
  await objectPicker.fill('Marmor');
  await objectSelection.getByRole('option',{name:'WEG Marmorweg'}).click();
  const link=objectPanel.getByRole('link',{name:'Einheit hinzufügen'});
  const [nameBox,linkBox]=await Promise.all([page.locator('#propertyName').boundingBox(),link.boundingBox()]);
  assert.ok(linkBox.x>=nameBox.x+nameBox.width&&Math.abs(linkBox.y+linkBox.height/2-nameBox.y-nameBox.height/2)<2);
  const checkAddLinkStyle=async()=>assert.deepEqual(await link.evaluate(el=>{
   const style=getComputedStyle(el);return [style.textDecorationLine,style.backgroundColor,style.borderTopWidth,style.borderRightWidth,style.borderBottomWidth,style.borderLeftWidth,style.boxShadow,style.outlineStyle];
  }),['none','rgba(0, 0, 0, 0)','0px','0px','0px','0px','none','none'],'Einheit hinzufügen ohne Unterstreichung, Rahmen, Hintergrund und Fokusrahmen');
  await checkAddLinkStyle();
  await link.hover();await checkAddLinkStyle();
  await link.focus();await checkAddLinkStyle();
  await link.click();
  assert.equal(await page.locator('#unitObjectSelect').inputValue(),'o1');
  assert.equal(await page.locator('#unitName').inputValue(),'');
  assert.equal(await page.locator('#unitEntryBody').isVisible(),true);
  await area('objekte');
  await page.locator('#addObject').click();
  assert.equal(await page.locator('#propertyName').inputValue(),'');
  assert.equal(await objectPanel.getByRole('link',{name:'Einheit hinzufügen'}).isVisible(),false);
  await page.locator('#propertyName').fill('WEG Neubau');
  await page.locator('#propertyUnits').fill('2');
  await page.locator('#saveProperty').click();
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  assert.equal(await page.locator('#objectOverview').getByRole('button',{name:'WEG Neubau bearbeiten'}).count(),1);
  const next=page.locator('#objekte .immobilien-next');assert.equal(await next.isVisible(),true);
  await next.getByRole('button',{name:'Einheit hinzufügen',exact:true}).click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),true);
  assert.equal(await page.locator('#unitAssignment option:checked').textContent(),'WEG Neubau');
  await page.locator('#unitEntryToggle').click();
  await area('objekte');
  const checkNeutralList=async row=>{
   assert.equal(await row.locator('svg').count(),1,'Bearbeitungsstift vorhanden');
   assert.equal(await row.getAttribute('title'),null,'Kein Browser-Hinweis');
   await row.hover();
   const style=await row.evaluate(el=>{const s=getComputedStyle(el),t=getComputedStyle(el.firstElementChild);return [s.backgroundColor,s.boxShadow,s.filter,s.transform,t.textDecorationLine];});
   assert.deepEqual(style,['rgba(0, 0, 0, 0)','none','none','none','none']);
  };
  assert.equal(await page.locator('#objectOverview .master-list-button > span:first-child').first().evaluate(el=>getComputedStyle(el).fontWeight),'700','Objektbezeichnung fett');
  await checkNeutralList(page.locator('#objectOverview').getByRole('button',{name:'WEG Neubau bearbeiten'}));
  await area('einheiten');
  const reset=page.locator('#einheiten .unit-master-selectors .master-picker-input').nth(1);await reset.fill('Alle Einheiten');await page.getByRole('option',{name:'Alle Einheiten',exact:true}).click();
  const metrics=async()=>Promise.all(['unitCount','rentedCount','vacantCount','openLeaseCount'].map(id=>page.locator('#'+id).textContent()));
  assert.deepEqual(await metrics(),['31','2','29','2'],'Portfolio metrics across both objects');
  const unitPicker=picker(unitSelection,'Einheit auswählen');
  assert.equal(await unitPicker.inputValue(),'Alle Einheiten');
  assert.equal(await unitPicker.getAttribute('placeholder'),'Alle Einheiten');
  await unitPicker.fill('Wohnung 12');
  await unitSelection.getByRole('option',{name:'Wohnung 12',exact:true}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 12');
  await page.locator('#unitName').fill('Wohnung Entwurf');
  answer='dismiss';
  await unitPicker.fill('Wohnung 20');
  await unitSelection.getByRole('option',{name:'Wohnung 20',exact:true}).click();
  assert.match(prompts.at(-1),/Einheit verwerfen/);
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung Entwurf');
  answer='accept';
  await unitPicker.fill('Alle Einheiten');await unitSelection.getByRole('option',{name:'Alle Einheiten',exact:true}).click();
  assert.equal(await unitPicker.inputValue(),'Alle Einheiten');
  assert.equal(await unitObjectSelection.getByRole('combobox').inputValue(),'Alle Objekte');
  const unitGroup=page.locator('.unit-building-group').filter({has:page.locator('summary').getByText('WEG Marmorweg',{exact:true})});
  if(!await unitGroup.evaluate(el=>el.open))await unitGroup.locator('summary').click();
  await checkNeutralList(unitGroup.getByRole('button',{name:'Wohnung 30 bearbeiten'}));
  await unitGroup.getByRole('button',{name:'Wohnung 30 bearbeiten'}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 30');
  assert.equal(await page.locator('#unitName').evaluate(el=>el.getRootNode().activeElement===el),true);
  assert.equal(await unitGroup.locator('tbody tr').count(),1);
  assert.equal(await unitObjectSelection.getByRole('combobox').inputValue(),'WEG Marmorweg');
  assert.equal(await unitPicker.inputValue(),'Wohnung 30');
  assert.equal(await unitGroup.locator('h3,thead').count(),0);
  const objectInUnit=unitObjectSelection.getByRole('combobox',{name:'Objekt auswählen'});
  await objectInUnit.fill('Alster');
  await checkPlainOption(unitObjectSelection.getByRole('option',{name:'WEG Alsterufer'}));
  await unitObjectSelection.locator('.unit-object-menu').getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
  assert.equal(await unitPicker.inputValue(),'Alle Einheiten dieses Objekts');
  assert.equal(await page.locator('.unit-building-group').count(),1);
  await objectInUnit.fill('Alle Objekte');await unitObjectSelection.getByRole('option',{name:'Alle Objekte',exact:true}).click();
  assert.equal(await unitPicker.inputValue(),'Alle Einheiten');
  assert.deepEqual(await metrics(),['31','2','29','2'],'Object selection cannot change portfolio metrics');
  await page.locator('#addUnit').click();
  await page.locator('#unitName').fill('Wohnung B');
  await page.locator('#saveUnit').click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),true);
  assert.equal(await page.locator('#unitSaveStatus').textContent(),'Objekt auswählen oder anlegen.');
  await page.locator('#unitAssignment').selectOption('o2');
  await page.locator('#saveUnit').click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
  assert.deepEqual(await metrics(),['32','2','30','2'],'New unit updates portfolio vacancy');
  assert.equal(await unitGroup.count(),0);
  assert.equal(await page.locator('.unit-building-group').filter({hasText:'WEG Alsterufer'}).count(),1);
  await page.locator('#einheiten .unit-master-selectors .master-picker-input').nth(1).fill('Wohnung B');await page.getByRole('option',{name:'Wohnung B',exact:true}).click();
  for(const [width,height] of [[320,844],[390,844],[690,390],[768,1024],[1024,768],[1440,1000]]){
   await page.setViewportSize({width,height});
   await area('einheiten');
   const pair=await page.locator('.unit-master-selectors').evaluate(el=>[...el.querySelectorAll('.master-picker-input')].map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
   assert.equal(pair.length,2);
   if(width<=700)assert.ok(pair[1].y>=pair[0].y+pair[0].h-1);
   else assert.ok(Math.abs(pair[0].y-pair[1].y)<2&&pair[1].x>=pair[0].x+pair[0].w-1);
   for(const [id,panel,body,save,add] of [
    ['objekte',objectPanel,'#objectEntryBody','#saveProperty','#addObject'],
    ['einheiten',unitPanel,'#unitEntryBody','#saveUnit','#addUnit']
   ]){
    await area(id);
    if(!await page.locator(body).isVisible()){if(id==='objekte')await page.locator('#objectOverview').getByRole('button',{name:'WEG Neubau bearbeiten'}).click();else{await unitPicker.fill('Wohnung B');await unitSelection.getByRole('option',{name:'Wohnung B',exact:true}).click();}}
    const layout=await panel.evaluate((el,{body,save,add})=>{
     const rect=(n,label)=>{if(!n)throw Error('Layout-Element fehlt: '+el.id+' '+label);const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
     const field=el.querySelector(body).querySelector('.form-grid input:not([type=checkbox])');
     return {card:rect(el),field:rect(field),body:rect(el.querySelector(body),body),save:rect(el.querySelector(save),save),add:rect(el.getRootNode().getElementById(add.slice(1)),add),
      picker:rect(el.getRootNode().getElementById(el.id==='objectDetailPanel'?'objekte':'einheiten').querySelector('.master-selection:not(.unit-object-field) .master-picker')),background:getComputedStyle(el).backgroundColor,
      inputBackground:getComputedStyle(field).backgroundColor,overflow:el.scrollWidth-el.clientWidth};
    },{body,save,add});
    assert.ok(layout.overflow<=1,id+' overflow at '+width+' '+JSON.stringify(layout));
    assert.notEqual(layout.background,'rgba(0, 0, 0, 0)');
    assert.equal(layout.inputBackground,'rgb(255, 255, 255)');
    assert.ok(layout.field.left>=layout.card.left&&layout.field.right<=layout.card.right+1);
    assert.ok(layout.picker.bottom<=layout.card.top+1,id+' Auswahl oberhalb der Box at '+width);
    assert.ok(layout.add.bottom<=layout.card.top+1,id+' Hinzufügen im Seitenkopf at '+width);
    if(width>700)assert.ok(Math.abs(layout.add.right-layout.card.right)<2,id+' rechtsbündig at '+width);
    if(process.env.NIC_SCREENSHOT_DIR&&width===1440){
     await panel.scrollIntoViewIfNeeded();
     await page.screenshot({path:process.env.NIC_SCREENSHOT_DIR+'/'+id+'-Editor.png'});
    }
   }
  }
  assert.deepEqual(errors,[]);
  console.log('Objekt- und Einheitenauswahl, Suche, Entwürfe, Listen und sechs Bildschirmformate geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
