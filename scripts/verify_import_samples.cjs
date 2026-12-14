const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const files = [
  'weg-jahresabrechnung.png',
  'weg-einzelabrechnung.png',
  'mieterabrechnung.png',
  'kontakte-objekte.png',
];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

async function verifyImportSamples(page, width) {
  const tiles = page.locator('.nic-example-tile');
  const dialog = page.locator('.nic-example-dialog');
  const excel = dialog.getByRole('button', {name:'Excel-Importvorlage herunterladen'});
  await tiles.first().waitFor({state:'visible'});
  assert.equal(await tiles.count(), 4);
  assert.equal(await page.locator('.import-log-section').evaluate(el=>!el.nextElementSibling || (el.nextElementSibling?.matches('.step-footer-actions') && !el.nextElementSibling.nextElementSibling)),true,'Importprotokolle stehen am Ende');
  assert.equal(await page.locator('.nic-import-examples button').count(),4);
  const columns = await page.locator('.nic-example-grid').evaluate(
    grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length
  );
  assert.equal(columns, width >= 1024 ? 4 : 2);

  for (const [index, file] of files.entries()) {
    const tile = tiles.nth(index);
    const thumbnail = tile.locator('img');
    await thumbnail.scrollIntoViewIfNeeded();
    const details = await thumbnail.evaluate(async image => {
      await image.decode();
      return {url:image.currentSrc, width:image.naturalWidth, height:image.naturalHeight,
        fit:getComputedStyle(image).objectFit};
    });
    const asset = new URL(details.url);
    const entry = new URL('../import-samples/'+file, page.url());
    assert.equal(asset.href, entry.href);
    assert.deepEqual([details.width,details.height,details.fit],[1191,1684,'contain']);
    const hash = await page.evaluate(async url => {
      const response = await fetch(url);
      if(!response.ok) throw new Error('Missing original PNG: '+url);
      const bytes = await response.arrayBuffer();
      return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
        byte => byte.toString(16).padStart(2,'0')).join('');
    }, asset.href);
    assert.equal(hash,digest(fs.readFileSync(path.join('assets/import-samples',file))));

    await tile.click();
    assert.equal(await dialog.evaluate(el => el.open),true);
    const full = await dialog.locator('img').evaluate(async image => {
      await image.decode();
      const bounds = image.getBoundingClientRect();
      return {url:image.currentSrc,width:bounds.width,height:bounds.height};
    });
    assert.equal(full.url,details.url);
    assert(Math.abs(full.width/full.height - 1191/1684) < 0.01,'Original aspect ratio in enlarged preview');
    assert(full.height > (await thumbnail.boundingBox()).height,'Enlarged image must be larger than its thumbnail');
    assert.equal(await excel.isVisible(),index === 3);
    if(index === 3){
      const promisedDownload = page.waitForEvent('download');
      await excel.click();
      const download = await promisedDownload;
      assert.equal(download.suggestedFilename(),'ImmoCheck_Objekt_und_Mieterdaten.xlsx');
      const workbook = fs.readFileSync(await download.path());
      assert.equal(workbook.subarray(0,4).toString('hex'),'504b0304');
      assert(workbook.includes(Buffer.from('xl/workbook.xml')));
      assert(workbook.includes(Buffer.from('Objektkennung')));
      assert(workbook.includes(Buffer.from('Anleitung')));
      if(process.env.IMMO_EXCEL_OUTPUT) fs.copyFileSync(await download.path(),process.env.IMMO_EXCEL_OUTPUT);
    }
    const close=dialog.getByRole('button',{name:'Schließen',exact:true});
    const mobile=width<768 || (width<1024 && page.viewportSize().height<=540);
    assert.equal(await close.locator('.nic-close-icon').isVisible(),mobile);
    assert.equal(await close.locator('.nic-close-label').isVisible(),!mobile);
    if(mobile){
      await close.focus();
      const style=await close.evaluate(button=>{
        const css=getComputedStyle(button);
        return [css.outlineStyle,css.borderTopWidth,css.boxShadow];
      });
      assert.deepEqual(style,['none','0px','none']);
      const icon=await close.locator('.nic-close-icon').boundingBox();
      const target=await close.boundingBox();
      assert(icon.width>=14 && icon.width<=18 && target.width>=44 && target.height>=44);
    }
    await close.click();
    assert.equal(await dialog.evaluate(el => el.open),false);
  }
  console.log('Import samples, enlarged previews and Excel verified at '+width+'px');
}
module.exports = {verifyImportSamples};
