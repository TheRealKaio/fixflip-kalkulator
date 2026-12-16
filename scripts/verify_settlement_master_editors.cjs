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
   localStorage.setItem('nic-settlement-draft-v1',JSON.stringify({modelVersion:2,objects,units,leases:[],contacts:[]}));
  });
  await page.goto('http://localhost/nebenkostenabrechnung/?modus=manuell');
  await page.locator('#objectDetailPanel').waitFor({state:'attached'});
  const area=async id=>page.locator('.tabs [data-page="'+id+'"]').evaluate(el=>el.click());
  const objectPanel=page.locator('#objectDetailPanel');
  const unitPanel=page.locator('#unitEntryCard');
  const picker=(panel,name)=>panel.getByRole('combobox',{name,exact:true});
  await area('objekte');
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  await page.locator('#closeObjectDetail').click();
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Alsterufer');
  const objectPicker=picker(objectPanel,'Objekt auswählen');
  await objectPicker.fill('Marmor');
  assert.equal(await objectPanel.locator('.master-editor-tools').getByRole('option').count(),1);
  await objectPicker.press('Enter');
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Marmorweg');
  await page.locator('#propertyName').fill('Marmorweg Entwurf');
  await objectPicker.fill('Alster');
  await objectPanel.locator('.master-editor-tools').getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.match(prompts.at(-1),/Objekt verwerfen/);
  assert.equal(await page.locator('#propertyName').inputValue(),'Marmorweg Entwurf');
  assert.equal(await objectPicker.inputValue(),'WEG Marmorweg');
  await page.locator('#closeObjectDetail').click();
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  const closed=await objectPanel.evaluate(el=>({border:getComputedStyle(el).borderBottomWidth,radius:getComputedStyle(el).borderBottomLeftRadius,
   headingBorder:getComputedStyle(el.querySelector('.split')).borderBottomWidth}));
  assert.equal(closed.border,'0px');
  assert.equal(closed.headingBorder,'0px');
  assert.notEqual(closed.radius,'0px');
  await page.locator('#closeObjectDetail').click();
  assert.equal(await page.locator('#propertyName').inputValue(),'Marmorweg Entwurf');
  answer='accept';
  await objectPicker.fill('Alster');
  await objectPanel.locator('.master-editor-tools').getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.equal(await page.locator('#propertyName').inputValue(),'WEG Alsterufer');
  await page.locator('#addObject').click();
  assert.equal(await page.locator('#propertyName').inputValue(),'');
  await page.locator('#propertyName').fill('WEG Neubau');
  await page.locator('#propertyUnits').fill('1');
  await page.locator('#saveProperty').click();
  assert.equal(await page.locator('#objectEntryBody').isVisible(),false);
  assert.equal(await page.locator('#objectOverview').getByRole('button',{name:'WEG Neubau bearbeiten'}).count(),1);
  await area('einheiten');
  const unitPicker=picker(unitPanel,'Einheit auswählen');
  await unitPicker.fill('Wohnung 12');
  await unitPanel.locator('.master-editor-tools').getByRole('option',{name:'Wohnung 12',exact:true}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 12');
  await page.locator('#unitName').fill('Wohnung Entwurf');
  answer='dismiss';
  await unitPicker.fill('Wohnung 20');
  await unitPanel.locator('.master-editor-tools').getByRole('option',{name:'Wohnung 20',exact:true}).click();
  assert.match(prompts.at(-1),/Einheit verwerfen/);
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung Entwurf');
  answer='accept';
  const unitGroup=page.locator('.unit-building-group').filter({has:page.locator('summary').getByText('WEG Marmorweg',{exact:true})});
  if(!await unitGroup.evaluate(el=>el.open))await unitGroup.locator('summary').click();
  await unitGroup.getByRole('button',{name:'Wohnung 30 bearbeiten'}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung 30');
  assert.equal(await page.locator('#unitName').evaluate(el=>el.getRootNode().activeElement===el),true);
  assert.equal(await unitGroup.locator('tbody tr').count(),30);
  assert.equal(await unitGroup.locator('h3,thead').count(),0);
  const objectInUnit=unitPanel.getByRole('combobox',{name:'Objekt wählen'});
  await objectInUnit.fill('Alster');
  await unitPanel.locator('.unit-object-menu').getByRole('option',{name:'WEG Alsterufer'}).click();
  assert.equal(await page.locator('#unitName').inputValue(),'Wohnung A');
  await page.locator('#addUnit').click();
  await page.locator('#unitName').fill('Wohnung B');
  await page.locator('#saveUnit').click();
  assert.equal(await page.locator('#unitEntryBody').isVisible(),false);
  assert.equal(await unitGroup.count(),1);
  assert.equal(await page.locator('.unit-building-group').filter({hasText:'WEG Alsterufer'}).count(),1);
  await page.locator('#unitEntryToggle').click();
  for(const [width,height] of [[320,844],[390,844],[690,390],[768,1024],[1024,768],[1440,1000]]){
   await page.setViewportSize({width,height});
   for(const [id,panel,body,save,add] of [
    ['objekte',objectPanel,'#objectEntryBody','#saveProperty','#addObject'],
    ['einheiten',unitPanel,'#unitEntryBody','#saveUnit','#addUnit']
   ]){
    await area(id);
    if(!await page.locator(body).isVisible())await page.locator(id==='objekte'?'#closeObjectDetail':'#unitEntryToggle').click();
    const layout=await panel.evaluate((el,{body,save,add})=>{
     const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
     const field=el.querySelector(body).querySelector('.form-grid input:not([type=checkbox])');
     return {card:rect(el),field:rect(field),body:rect(el.querySelector(body)),save:rect(el.querySelector(save)),add:rect(el.querySelector(add)),
      picker:rect(el.querySelector('.master-editor-tools .master-picker')),background:getComputedStyle(el).backgroundColor,
      inputBackground:getComputedStyle(field).backgroundColor,overflow:el.scrollWidth-el.clientWidth};
    },{body,save,add});
    assert.ok(layout.overflow<=1,id+' overflow at '+width+' '+JSON.stringify(layout));
    assert.notEqual(layout.background,'rgba(0, 0, 0, 0)');
    assert.equal(layout.inputBackground,'rgb(255, 255, 255)');
    assert.ok(layout.field.left>=layout.card.left&&layout.field.right<=layout.card.right+1);
    if(width===320||width===390)assert.ok(layout.add.top>=layout.picker.bottom-1);
    else assert.ok(Math.abs(layout.add.width-layout.save.width)<2,id+' standard width at '+width);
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
