const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const files=['weg-jahresabrechnung.png','weg-einzelabrechnung.png','mieterabrechnung.png','kontakte-objekte.png'];
const templates=[
 ['Neustart-ImmoCheck_Importvorlage-WEG-Einzelabrechnung.xlsx','f4ff1dc3dc0ebfec530921066a68ce126de62ecaa030d4fa3d3ecdf990b81576'],
 ['Neustart-ImmoCheck_Importvorlage-Kontakte-Objekte.xlsx','9c664db90b9e29c2800721c5e0e26c60bbdef4198ea1b39f66c7ac2881546a3c'],
];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const original=name=>fs.readFileSync(path.join('assets/import-samples',name));

async function verifyImportSamples(page, width) {
 const mobile=width<768||(width<1024&&page.viewportSize().height<=540);
 const tiles=page.locator('.nic-example-tile:visible'), dialog=page.locator('.nic-example-dialog');
 await tiles.first().waitFor({state:'visible'});
 const visibleIndices=mobile?[1,3]:[0,1,3];
 assert.equal(await tiles.count(),visibleIndices.length);
 assert.deepEqual(await page.locator('.billing-intake-status').evaluate(node=>{
  const bar=node.getRootNode().querySelector('.billing-template-bar');
  return [node,bar].map(el=>getComputedStyle(el).backgroundColor);
 }),['rgb(237, 244, 252)','rgba(0, 0, 0, 0)']);
 const tileStyle=()=>tiles.first().evaluate(el=>{
  const style=getComputedStyle(el);
  return [style.backgroundColor,style.boxShadow,style.filter];
 });
 assert.deepEqual(await tileStyle(),['rgb(255, 255, 255)','none','none']);
 const mouseHover=await page.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine)').matches);
 await tiles.first().hover();
 const [hoverBackground,hoverShadow,hoverFilter]=await tileStyle();
 assert.equal(hoverBackground,'rgb(255, 255, 255)','Hover must not change the surface');
 assert.equal(hoverFilter,'none');
 if(mouseHover)assert.match(hoverShadow,/srgb|50, 121, 200/);
 else assert.equal(hoverShadow,'none','Touch must not get a sticky hover shadow');

 assert.equal(await page.getByText('1. Welche Belege kann ich importieren?',{exact:true}).count(),1);
 assert.equal(await page.locator('.billing-intake-help').count(),0);
 const feedback=page.locator('#importFeedbackTrigger');
 assert.equal(await feedback.isVisible(),true);
 const feedbackStyle=()=>feedback.evaluate(el=>{
  const css=getComputedStyle(el),label=getComputedStyle(el.lastElementChild);
  return [css.backgroundColor,css.boxShadow,css.filter,css.transform,css.borderTopWidth,label.textDecorationLine];
 });
 assert.deepEqual(await feedbackStyle(),['rgba(0, 0, 0, 0)','none','none','none','0px','none']);
 await feedback.hover();
 assert.deepEqual(await feedbackStyle(),['rgba(0, 0, 0, 0)','none','none','none','0px',mouseHover?'underline':'none']);
 await tiles.first().hover();
 assert.deepEqual(await feedbackStyle(),['rgba(0, 0, 0, 0)','none','none','none','0px','none']);

 const reportBounds=await feedback.evaluate(el=>{
  const heading=el.closest('.step-heading'),title=heading.querySelector('h3');
  return {button:el.getBoundingClientRect().toJSON(),title:title.getBoundingClientRect().toJSON(),heading:heading.getBoundingClientRect().toJSON()};
 });
 assert(Math.abs(reportBounds.button.right-reportBounds.heading.right)<2,JSON.stringify(reportBounds));
 assert(reportBounds.button.width>=44&&reportBounds.button.height>=44,JSON.stringify(reportBounds));
 if(mobile)assert(reportBounds.button.top>=reportBounds.title.bottom,JSON.stringify(reportBounds));
 else assert(Math.abs(reportBounds.button.top-reportBounds.title.top)<2&&reportBounds.button.left>=reportBounds.title.right,JSON.stringify(reportBounds));
 await feedback.click();
 const feedbackDialog=page.locator('.import-feedback-dialog');
 assert.equal(await feedbackDialog.evaluate(el=>el.open),true);
 assert.equal(await feedbackDialog.locator('input[type=file]').getAttribute('required'),null);
 const picker=feedbackDialog.locator('.import-feedback-file-picker'),fileButton=picker.locator('.import-feedback-file-button'),fileName=picker.locator('.import-feedback-file-name');
 assert.equal(await picker.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(237, 244, 252)');
 assert.deepEqual(await fileButton.evaluate(el=>{
  const css=getComputedStyle(el), root=el.getRootNode();
  // Guests may not have a mounted property view. Mount its exact selected
  // switch markup temporarily inside the same shadow root to compare rules.
  let reference=root.querySelector('.immobilien-view-switch button[aria-pressed=true]'),fixture;
  if(!reference){
   fixture=document.createElement('div');fixture.className='immobilien-view-switch';
   fixture.style.cssText='position:absolute;visibility:hidden;pointer-events:none';
   reference=document.createElement('button');reference.setAttribute('aria-pressed','true');reference.textContent='Objekte';
   fixture.append(reference);root.append(fixture);
  }
  try{
   const selected=getComputedStyle(reference);
   return ['backgroundColor','borderTopColor','color','fontWeight','borderTopLeftRadius'].map(key=>css[key]===selected[key]);
  }finally{fixture?.remove();}
 }),Array(5).fill(true));
 assert.equal(await fileName.textContent(),'Keine Datei ausgewählt');
 const [fileChooser]=await Promise.all([page.waitForEvent('filechooser'),fileButton.click()]);
 await fileChooser.setFiles({name:'Demo-Prüfbeleg.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4')});
 assert.equal(await fileName.textContent(),'Demo-Prüfbeleg.pdf');
 assert.equal(await feedbackDialog.locator('input[type=file]').evaluate(el=>el.files[0]?.name),'Demo-Prüfbeleg.pdf');
 await feedbackDialog.locator('input[type=file]').setInputFiles([]);
 assert.equal(await fileName.textContent(),'Keine Datei ausgewählt');
 assert.equal(await feedbackDialog.locator('input[type=checkbox]').isChecked(),false);
 assert.match(await feedbackDialog.innerText(),/Bitte anonymisiere deine Angaben und den Beleg/);
 await feedbackDialog.getByRole('button',{name:'Abbrechen',exact:true}).click();
 await feedbackDialog.waitFor({state:'detached'});
 const actions=await page.locator('.wizard-panel[data-panel="0"]').evaluate(el=>{
  const bounds=node=>node.getBoundingClientRect().toJSON();
  const status=el.querySelector('.billing-intake-status');
  const upload=el.querySelector('#wegUploadButton'),manual=el.querySelector('#startManual');
  const accent=el.querySelector('.billing-wizard-actions [data-next]');
  return {upload:bounds(upload),manual:bounds(manual),uploadColor:getComputedStyle(upload).backgroundColor,
   manualColor:getComputedStyle(manual).backgroundColor,yellow:getComputedStyle(accent).backgroundColor,
   plus:getComputedStyle(manual.querySelector('.billing-manual-plus')).display,align:getComputedStyle(status).textAlign,
   cards:[...el.querySelectorAll('.nic-example-tile')].filter(card=>card.getClientRects().length).map(bounds)};
 });
 assert.notEqual(actions.uploadColor,actions.yellow);
 assert.equal(actions.align,'center');
 const idle=await page.locator('.billing-status-idle').evaluate(node=>{
  const box=node.parentElement.getBoundingClientRect();
  const center=(box.left+box.right)/2;
  return [...node.children].map(line=>{
   const range=document.createRange();range.selectNodeContents(line);
   const text=range.getBoundingClientRect();
   const css=getComputedStyle(line);
   return {text:line.textContent,align:css.textAlign,offset:Math.abs((text.left+text.right)/2-center),
    noOverflow:line.scrollWidth<=line.clientWidth+1,rows:range.getClientRects().length};
  });
 });
 assert.deepEqual(idle.map(line=>line.text),['Bereit zum Import','Noch keine Datei gewählt.']);
 for(const line of idle)assert(line.align==='center'&&line.offset<1&&line.noOverflow&&line.rows===1,JSON.stringify(line));
 assert.equal(await page.locator('#uploadSelection').evaluate(el=>getComputedStyle(el).textAlign),'center');
 if(mobile){
  assert.equal(actions.plus,'none');
  assert.equal(actions.manualColor,'rgba(0, 0, 0, 0)');
 }else{
  const {upload,manual,cards}=actions;
  assert.notEqual(actions.plus,'none');
  assert.equal(actions.manualColor,actions.yellow);
  assert(Math.abs(upload.top-manual.top)<1&&Math.abs(upload.width-manual.width)<1&&Math.abs(upload.height-manual.height)<1,JSON.stringify(actions));
  const outerRight=width<=1020?cards[1].right:cards[2].right;
  assert(Math.abs((upload.left+manual.right)/2-(cards[0].left+outerRight)/2)<1,JSON.stringify(actions));
 }
 const gaps=await page.locator('.nic-import-examples').evaluate(el=>{
  const css=getComputedStyle(el),font=parseFloat(css.fontSize);
  const intake=el.nextElementSibling;
  return {above:parseFloat(css.paddingBlockStart),below:parseFloat(css.marginBlockEnd),afterActions:parseFloat(getComputedStyle(intake).paddingBlockEnd),font};
 });
 assert(gaps.above>=gaps.font&&gaps.below>=3*gaps.font&&gaps.afterActions>2*gaps.font,JSON.stringify(gaps));
 const trace=page.locator('.import-log-section > summary');
 assert.equal(await trace.textContent(),'Importprotokolle');
 assert.equal(await trace.evaluate(el=>getComputedStyle(el).display),'list-item');
 await trace.press('Enter');
 assert.equal(await trace.evaluate(el=>el.parentElement.open),true);
 await trace.press('Space');
 assert.equal(await trace.evaluate(el=>el.parentElement.open),false);
 assert.equal(await page.getByText('Muster für Objekt- und Mieterdaten ansehen',{exact:true}).count(),0);
 assert.match(await tiles.nth(mobile?0:1).innerText(),/Foto oder Bilddateien/);
 assert.equal(await page.locator('.import-log-section').evaluate(el=>el.nextElementSibling?.matches('.billing-wizard-actions')),true,'Weiter folgt auf die Importprotokolle');
 const cols=await page.locator('.nic-example-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 assert.equal(cols,mobile||width<=1020?2:3);
 const layout=await page.locator('.nic-example-grid').evaluate(grid=>{
  const bounds=node=>node.getBoundingClientRect();
  const status=grid.getRootNode().querySelector('.billing-intake-status');
  const cards=[...grid.querySelectorAll('.nic-example-tile')].filter(el=>el.getClientRects().length);
  return {left:bounds(grid).left,right:bounds(grid).right,statusLeft:bounds(status).left,statusRight:bounds(status).right,
   cards:cards.map(card=>({top:bounds(card).top,height:bounds(card).height,
    rows:[...card.children].filter(el=>el.getClientRects().length).map(el=>bounds(el).top),
    imageHeight:card.querySelector('img').getBoundingClientRect().height,
    pictureBackground:getComputedStyle(card.querySelector('.nic-example-picture')).backgroundColor}))};
 });
 assert(Math.abs(layout.left-layout.statusLeft)<1&&Math.abs(layout.right-layout.statusRight)<1,JSON.stringify(layout));
 for(let i=0;i<layout.cards.length;i+=cols){
  const row=layout.cards.slice(i,i+cols);
  for(const card of row){
   assert(Math.abs(card.height-row[0].height)<1,JSON.stringify(layout.cards));
   if(!mobile){
    assert(card.rows.every((top,j)=>Math.abs(top-row[0].rows[j])<1),JSON.stringify(layout.cards));
    assert(card.imageHeight>0&&Math.abs(card.imageHeight-row[0].imageHeight)<1);
    assert.equal(card.pictureBackground,'rgba(0, 0, 0, 0)');
   }
  }
 }
 assert.equal(await page.locator('.billing-template-bar:visible').count(),mobile?0:1);
 const links=page.locator('.billing-template-download:visible');
 assert.equal(await links.count(),2);
 for(const [index,[file,expectedDigest]] of templates.entries()){
  const link=links.nth(index);
  const owningCard=link.locator('..');
  if(mobile)assert.match(await owningCard.locator('.nic-example-label').innerText(),index===0?/Einzelabrechnung/:/Objektdaten/);
  else assert.match(await link.innerText(),index===0?/WEG-Einzelabrechnung/:/Kontakte und Objektdaten/);
  assert.equal(await link.getAttribute('download'),file);
  const icon=link.locator('svg.billing-template-download-icon');
  assert.equal(await icon.count(),1);
  assert.equal(await icon.getAttribute('aria-hidden'),'true');
  assert.equal(await icon.getAttribute('viewBox'),'0 0 24 24');
  assert.equal(await icon.locator('path').getAttribute('d'),'M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4');
  const sizing=await link.evaluate(el=>{
   const icon=el.querySelector('svg'),label=el.querySelector('.billing-template-download-label'),style=getComputedStyle(icon),a=el.getBoundingClientRect(),i=icon.getBoundingClientRect(),t=label.getBoundingClientRect();
   return {w:parseFloat(style.width),h:parseFloat(style.height),stroke:style.strokeWidth,hasGlyph:getComputedStyle(el,'::before').content,scaledWidth:i.width,scaledHeight:i.height,overlap:i.right>t.left+.5,overflow:t.right>a.right+.5};
  });
  assert.equal(sizing.w,24,JSON.stringify(sizing));assert.equal(sizing.h,24);
  assert.equal(sizing.stroke,'2px');assert(['none','normal'].includes(sizing.hasGlyph));
  assert(sizing.scaledWidth>=17&&sizing.scaledHeight>=17&&!sizing.overlap&&!sizing.overflow,JSON.stringify(sizing));
  const bytes=await link.evaluate(async el=>{
   const response=await fetch(el.href);if(!response.ok)throw Error('Missing workbook '+el.href);
   return Array.from(new Uint8Array(await response.arrayBuffer()));
  });
  assert.equal(digest(Buffer.from(bytes)),expectedDigest);

 }
 for(const [index, originalIndex] of visibleIndices.entries()){
  const tile=tiles.nth(index), file=files[originalIndex];
  await tile.click();assert.equal(await dialog.evaluate(el=>el.open),true);
  const preview=dialog.locator('img');
  const full=await preview.evaluate(async image=>{
   await image.decode();
   const b=image.getBoundingClientRect();
   const bytes=new Uint8Array(await (await fetch(image.currentSrc)).arrayBuffer());
   return {url:image.currentSrc,ratio:b.width/b.height,digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')};
  });
  assert.equal(new URL(full.url).pathname.split('/').at(-1),file);
  assert(Math.abs(full.ratio-1191/1684)<0.01);
  assert.equal(full.digest,digest(original(file)));
  if(originalIndex!==3){
   const formatRows=await dialog.locator('.nic-example-formats li').allTextContents();
   assert.deepEqual(formatRows,[
    ...(originalIndex===1?['Excel-Datei • XLSX']:[]),
    'PDF-Datei • PDF','Bilddatei • JPG, PNG, WEBP oder HEIC/HEIF',
   ]);
  }
  if(originalIndex===1){
   if(mobile){
    await dialog.getByRole('button',{name:'WEG-Jahresabrechnung'}).click();
    assert.match(await preview.getAttribute('src'),/weg-jahresabrechnung\.png$/);
    const switchWidth=await dialog.locator('.nic-example-switch').evaluate(el=>el.getBoundingClientRect().width);
    const buttonWidths=await dialog.locator('.nic-example-switch button').evaluateAll(buttons=>buttons.map(el=>el.getBoundingClientRect().width));
    assert.equal(buttonWidths.length,3);
    assert(buttonWidths.every(w=>Math.abs(w-switchWidth)<1),JSON.stringify({buttonWidths,switchWidth}));
    await dialog.getByRole('button',{name:'WEG-Betriebskostenabrechnung',exact:true}).click();
    assert.match(await preview.getAttribute('src'),/mieterabrechnung\.png$/);
   }
  }
  if(originalIndex===3)assert.match(await dialog.innerText(),/CSV-Datei · z\. B\. Immobilien\.csv/);
  const close=dialog.getByRole('button',{name:'Schließen',exact:true});
  await close.focus();
  assert.deepEqual(await close.evaluate(el=>{const css=getComputedStyle(el);return [css.outlineStyle,css.borderTopWidth,css.boxShadow]}),['none','0px','none']);
  // Desktop preview applies page zoom. Check CSS size, then the rendered shape independently.
  const metrics=await close.evaluate(button=>{
   const icon=button.querySelector('.nic-close-icon');
   const buttonStyle=getComputedStyle(button), iconStyle=getComputedStyle(icon);
   const target=button.getBoundingClientRect(), glyph=icon.getBoundingClientRect();
   return {css:[iconStyle.width,iconStyle.height], hit:[parseFloat(buttonStyle.width),parseFloat(buttonStyle.height)],
     rendered:[glyph.width,glyph.height,target.width,target.height]};
  });
  assert.deepEqual(metrics.css,['18px','18px']);
  assert(metrics.hit.every(size=>size>=44),JSON.stringify(metrics));
  const [iconWidth,iconHeight,targetWidth,targetHeight]=metrics.rendered;
  assert(iconWidth>0&&Math.abs(iconWidth-iconHeight)<0.5&&targetWidth>iconWidth&&targetHeight>iconHeight,JSON.stringify(metrics));
  await close.click();assert.equal(await dialog.evaluate(el=>el.open),false);
 }
 console.log('Import samples, enlarged previews and Excel downloads verified at '+width+'px');
}
module.exports={verifyImportSamples};
