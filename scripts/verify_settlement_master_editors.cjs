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
  assert.equal(await objectPanel.isVisible(),false,'Filtering does not open the editor');
  assert.equal(await page.locator('#objectOverview .immobilien-object-row > .master-list-button').count(),1);
  await page.locator('#objectOverview').getByRole('button',{name:'WEG Marmorweg bearbeiten'}).click();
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
  assert.equal(await objectPanel.isVisible(),false);
  await page.locator('#objectOverview').getByRole('button',{name:'WEG Alsterufer bearbeiten'}).click();
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Alsterufer');
  await objectPicker.fill('Marmor');
  await objectSelection.getByRole('option',{name:'WEG Marmorweg'}).click();
  await page.locator('#objectOverview').getByRole('button',{name:'WEG Marmorweg bearbeiten'}).click();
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
  assert.equal(await page.locator('#objectOverview').getByRole('button',{name:'WEG Neubau bearbeiten'}).locator('svg').count(),1);
  await area('einheiten');
  const metrics=async()=>Promise.all(['immobilienObjectCount','unitCount','rentedCount','vacantCount'].map(id=>page.locator('#'+id).textContent()));
  const objectInUnit=unitObjectSelection.getByRole('combobox',{name:'Objekt auswählen'});
  assert.equal(await objectInUnit.inputValue(),'WEG Neubau','Selection persists when switching tabs');
  assert.equal(await page.locator('#einheiten .unit-master-selectors input').count(),1);
  assert.deepEqual(await metrics(),['3','31','2','29'],'Metrics cover whole portfolio');
  await objectInUnit.fill('Alle Objekte');await unitObjectSelection.getByRole('option',{name:'Alle Objekte',exact:true}).click();
  const unitGroup=page.locator('.unit-building-group').filter({has:page.locator('summary').getByText('WEG Marmorweg',{exact:true})});
  await unitGroup.getByRole('button',{name:'Wohnung 12 bearbeiten',exact:true}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 12');
  await page.locator('#unitName').fill('Wohnung Entwurf');
  answer='dismiss';
  await unitGroup.getByRole('button',{name:'Wohnung 20 bearbeiten',exact:true}).click();
  assert.match(prompts.at(-1),/Einheit verwerfen/);
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung Entwurf');
  answer='accept';
  await unitGroup.getByRole('button',{name:'Wohnung 30 bearbeiten',exact:true}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 30');
  assert.equal(await page.locator('#unitName').evaluate(el=>el.getRootNode().activeElement===el),true);
  assert.equal(await unitGroup.locator('tbody tr').count(),30,'Editing never hides sibling units');
  assert.equal(await objectInUnit.inputValue(),'Alle Objekte');
  await checkNeutralList(unitGroup.getByRole('button',{name:'Wohnung 30 bearbeiten'}));
  assert.equal(await unitGroup.locator('h3,thead').count(),0);
  await objectInUnit.fill('Alster');
  await checkPlainOption(unitObjectSelection.getByRole('option',{name:'WEG Alsterufer'}));
  await unitObjectSelection.locator('.unit-object-menu').getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
  assert.equal(await page.locator('.unit-building-group').count(),1);
  await area('objekte');
  assert.equal(await objectPicker.inputValue(),'WEG Alsterufer');
  assert.equal(await page.locator('#objectOverview .immobilien-object-row > .master-list-button').count(),1);
  assert.equal(await page.locator('#objekte > .immobilien-summary').isVisible(),true);
  assert.deepEqual(await metrics(),['3','31','2','29']);
  await area('einheiten');
  assert.equal(await objectInUnit.inputValue(),'WEG Alsterufer');
  assert.equal(await page.locator('#einheiten > .immobilien-summary').isVisible(),true);
  await objectInUnit.fill('Alle Objekte');await unitObjectSelection.getByRole('option',{name:'Alle Objekte',exact:true}).click();
  assert.deepEqual(await metrics(),['3','31','2','29'],'Object selection cannot change portfolio metrics');
  await page.locator('#addUnit').click();
  await page.locator('#unitName').fill('Wohnung B');
  await page.locator('#saveUnit').click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),true);
  assert.equal(await page.locator('#unitSaveStatus').textContent(),'Objekt auswählen oder anlegen.');
  await page.locator('#unitAssignment').selectOption('o2');
  await page.locator('#saveUnit').click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
  assert.deepEqual(await metrics(),['3','32','2','30'],'New unit updates portfolio vacancy');
  assert.equal(await unitGroup.count(),0);
  assert.equal(await page.locator('.unit-building-group').filter({hasText:'WEG Alsterufer'}).count(),1);
  await page.locator('.unit-building-group').getByRole('button',{name:'Wohnung B bearbeiten',exact:true}).click();
  for(const [width,height] of [[320,844],[390,844],[690,390],[768,1024],[1024,768],[1440,1000]]){
   await page.setViewportSize({width,height});
   await area('einheiten');
   const pair=await page.locator('.unit-master-selectors').evaluate(el=>[...el.querySelectorAll('.master-picker-input')].map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};}));
   assert.equal(pair.length,1);
   const placement=await page.locator('#einheiten').evaluate(el=>{const summary=el.querySelector('.immobilien-summary'),tabs=el.querySelector('.immobilien-view-switch'),filter=el.querySelector('.unit-master-selectors');return {metrics:summary.getBoundingClientRect().bottom,tabs:tabs.getBoundingClientRect(),filter:filter.getBoundingClientRect().top,overflow:summary.scrollWidth-summary.clientWidth};});
   assert.ok(placement.metrics<=placement.tabs.top+1&&placement.tabs.bottom<=placement.filter+1&&placement.overflow<=1,'Metrics, tabs, filter order at '+width);
   for(const [id,panel,body,save,add] of [
    ['objekte',objectPanel,'#objectEntryBody','#saveProperty','#addObject'],
    ['einheiten',unitPanel,'#unitEntryBody','#saveUnit','#addUnit']
   ]){
    await area(id);
    if(!await page.locator(body).isVisible()){if(id==='objekte')await page.locator('#objectOverview').getByRole('button',{name:'WEG Alsterufer bearbeiten'}).click();else await page.locator('.unit-building-group').getByRole('button',{name:'Wohnung B bearbeiten',exact:true}).click();}
    const layout=await panel.evaluate((el,{body,save,add})=>{
     const rect=(n,label)=>{if(!n)throw Error('Layout-Element fehlt: '+el.id+' '+label);const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
     const field=el.querySelector(body).querySelector('.form-grid input:not([type=checkbox])');
     return {card:rect(el),field:rect(field),body:rect(el.querySelector(body),body),save:rect(el.querySelector(save),save),add:rect(el.getRootNode().getElementById(add.slice(1)),add),
      picker:rect(el.getRootNode().getElementById(el.id==='objectDetailPanel'?'objekte':'einheiten').querySelector('.master-selection .master-picker')),background:getComputedStyle(el).backgroundColor,
      inputBackground:getComputedStyle(field).backgroundColor,overflow:el.scrollWidth-el.clientWidth};
    },{body,save,add});
    assert.ok(layout.overflow<=1,id+' overflow at '+width+' '+JSON.stringify(layout));
    assert.notEqual(layout.background,'rgba(0, 0, 0, 0)');
    assert.equal(layout.inputBackground,'rgb(255, 255, 255)');
    assert.ok(layout.field.left>=layout.card.left&&layout.field.right<=layout.card.right+1);
    assert.ok(layout.picker.bottom<=layout.card.top+1,id+' Auswahl oberhalb der Box at '+width);
    assert.ok(layout.add.bottom<=layout.card.top+1,id+' Hinzufügen im Seitenkopf at '+width);
    if(width>700)assert.ok(Math.abs(layout.add.right-layout.card.right)<2,id+' rechtsbündig at '+width);
    if(id==='einheiten'&&width<=700&&height>width){
     const rows=await page.locator('#einheiten .unit-building-group .master-list-button').evaluateAll(buttons=>
      buttons.map(button=>{
       const bounds=el=>el.getBoundingClientRect();
       return {left:bounds(button).left,right:bounds(button).right,iconRight:bounds(button.querySelector('svg')).right};
      }));
     assert.ok(rows.length>0,'Einheiten für die mobile Ausrichtungsprüfung');
     for(const row of rows){
      assert.ok(Math.abs(row.left-layout.card.left)<2&&Math.abs(row.right-layout.card.right)<2,
       'Trennlinie nutzt die volle Breite bei '+width+'px');
      assert.ok(Math.abs(row.iconRight-layout.save.right)<2,
       'Bleistift bündig mit rechter Kante der Formularfelder bei '+width+'px');
     }
    }
    if(process.env.NIC_SCREENSHOT_DIR&&width===1440){
     await panel.scrollIntoViewIfNeeded();
     await page.screenshot({path:process.env.NIC_SCREENSHOT_DIR+'/'+id+'-Editor.png'});
    }
   }
  }
  for(const [width,height] of [[320,844],[390,844],[690,390],[1440,1000]]){
   await page.setViewportSize({width,height});
   await area('objekte');
   const object=page.locator('#objectOverview .immobilien-object-row').filter({
    has:page.getByRole('button',{name:'WEG Alsterufer bearbeiten',exact:true})});
   const title=object.getByRole('button',{name:'WEG Alsterufer',exact:true});
   const pencil=object.getByRole('button',{name:'WEG Alsterufer bearbeiten',exact:true});
   const portrait=width<=700&&height>width;
   assert.equal(await object.locator('svg').count(),1,'One pencil per object; no pencil beside a nested unit');
   assert.equal(await object.getByText(/^\d+ Einheit/).count(),0);
   assert.equal(await pencil.locator('svg').isVisible(),true);
   assert.equal(await title.locator('svg').count(),0);
   if(portrait){
    const row=await object.evaluate(el=>{
     const title=el.querySelector(':scope > .master-list-button'),name=title.firstElementChild,button=el.querySelector('.immobilien-object-edit');
     return {nowrap:getComputedStyle(name).whiteSpace,overlap:title.getBoundingClientRect().right-button.getBoundingClientRect().left,
      overflow:el.scrollWidth-el.clientWidth,height:button.getBoundingClientRect().height};
    });
    assert.equal(row.nowrap,'nowrap');assert.ok(row.overflow<=1&&row.overlap<=1&&row.height>=44);
   }
   if((await title.getAttribute('aria-expanded'))==='false')await title.press('Enter');
   assert.equal(await title.getAttribute('aria-expanded'),'true');
   const child=object.getByRole('button',{name:'Wohnung B bearbeiten',exact:true});
   assert.equal(await child.isVisible(),true);
   assert.equal(await child.locator('svg').count(),0);
   assert.equal(await object.getByRole('button',{name:'+ Einheit hinzufügen',exact:true}).isVisible(),true);
   const typography=node=>node.evaluate(el=>{const style=getComputedStyle(el);return [Number.parseFloat(style.fontSize),style.fontWeight];});
   const objectTitle=await typography(title.locator('span').first());
   const objectContext=await typography(child.locator('span').first());
   assert.equal(objectTitle[1],'700');
   assert.equal(objectContext[1],'400');
   assert.ok(objectTitle[0]>=objectContext[0]);
   await title.click();
   assert.equal(await title.getAttribute('aria-expanded'),'false');
   await pencil.click();
   assert.equal(await title.getAttribute('aria-expanded'),'true','Object pencil also reveals its units');
   assert.equal(await page.locator('#propertyName').inputValue(),'WEG Alsterufer');
   assert.equal(await objectPanel.isVisible(),true);
   await page.locator('#closeObjectDetail').click();
   await title.click();
   await area('einheiten');
   const listedUnit=page.locator('.unit-building-group').getByRole('button',{name:'Wohnung B bearbeiten',exact:true});
   assert.deepEqual(await typography(listedUnit.locator('span').first()),objectTitle,'Gleiche Titel in Objekte/Einheiten');
   assert.deepEqual(await typography(listedUnit.locator('.immobilien-unit-context')),objectContext,'Gleicher Hinweistext in Objekte/Einheiten');
  }
  await area('objekte');
  await page.setViewportSize({width:390,height:844});
  const compactObject=page.locator('#objectOverview .immobilien-object-row').filter({
   has:page.getByRole('button',{name:'WEG Alsterufer bearbeiten',exact:true})});
  const compactTitle=compactObject.getByRole('button',{name:'WEG Alsterufer',exact:true});
  if(await compactTitle.getAttribute('aria-expanded')==='false')await compactTitle.click();
  const priorObject=await page.locator('#propertyName').inputValue();
  assert.equal(await objectPanel.isVisible(),false,'Object title only opens the list');
  assert.equal(await page.locator('#propertyName').inputValue(),priorObject);
  await compactObject.getByRole('button',{name:'Wohnung B bearbeiten',exact:true}).click();
  assert.equal(await page.locator('.shell > .page.active').getAttribute('id'),'einheiten');
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung B');
  assert.deepEqual(errors,[]);
  console.log('Objekt- und Einheitenauswahl, Suche, Entwürfe, Listen und sechs Bildschirmformate geprüft.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
