const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const files=['weg-jahresabrechnung.png','weg-einzelabrechnung.png','mieterabrechnung.png','kontakte-objekte.png'];
const templates=['ImmoCheck_Einzelabrechnung_Importvorlage.xlsx','ImmoCheck_Importvorlage_aktualisiert.xlsx'];
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const original=name=>fs.readFileSync(path.join('assets/import-samples',name));

async function verifyImportSamples(page, width) {
 const mobile=width<768||(width<1024&&page.viewportSize().height<=540);
 const tiles=page.locator('.nic-example-tile:visible'), dialog=page.locator('.nic-example-dialog');
 await tiles.first().waitFor({state:'visible'});
 const visibleIndices=mobile?[1,3]:[0,1,2,3];
 assert.equal(await tiles.count(),visibleIndices.length);
 assert.equal(await page.locator('.billing-intake-help button, .billing-intake-help a').count(),0);
 assert.equal(await page.getByText('Muster für Objekt- und Mieterdaten ansehen',{exact:true}).count(),0);
 assert.match(await tiles.nth(mobile?0:1).innerText(),/Foto oder Bilddateien/);
 assert.equal(await page.locator('.import-log-section').evaluate(el=>el.nextElementSibling?.matches('.billing-wizard-actions')),true,'Weiter folgt auf die Importprotokolle');
 const cols=await page.locator('.nic-example-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
 assert.equal(cols,mobile?2:4);
 const links=page.locator('.billing-template-download:visible');
 assert.equal(await links.count(),2);
 for(const [index,file] of templates.entries()){
  const link=links.nth(index);
  const owningCard=link.locator('..');
  assert.match(await owningCard.locator('.nic-example-label').innerText(),index===0?/Einzelabrechnung/:/Objektdaten/);
  assert.equal(await link.getAttribute('download'),file);
  const bytes=await link.evaluate(async el=>{
   const response=await fetch(el.href);if(!response.ok)throw Error('Missing workbook '+el.href);
   return Array.from(new Uint8Array(await response.arrayBuffer()));
  });
  assert.equal(digest(Buffer.from(bytes)),digest(original(file)));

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
  if(originalIndex===1){
   assert.match(await dialog.innerText(),/Excel-Datei · z\. B\. Abrechnung\.xlsx/);
   assert.match(await dialog.innerText(),/PDF-Datei · z\. B\. Abrechnung\.pdf/);
   assert.match(await dialog.innerText(),/Bilddatei • JPG, PNG oder WebP/);
   assert.doesNotMatch(await dialog.innerText(),/JPG-Bilddatei|Einzelabrechnung\.(xlsx|pdf|jpg)/);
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
