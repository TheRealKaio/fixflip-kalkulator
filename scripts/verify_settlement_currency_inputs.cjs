'use strict';
const checkCardLayout=require('./check_financing_card_layout.cjs');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs');
const source=['export-filenames.js','immo-profitability.js','settlement-demo.js'].map(file=>fs.readFileSync('assets/'+file,'utf8')).concat(require('./read-settlement-source.cjs')()).join('\n');
const draftKey='nic-settlement-draft-v1';
const url='http://localhost/nebenkostenabrechnung/?modus=manuell';
const html='<html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><main id="nicContentView"></main><script src="/app.js"></script></html>';
const locale=amount=>Number(amount).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2});
const browserType=process.env.IMMO_WEBKIT==='1'?webkit:chromium;

(async()=>{
 const options=browserType===chromium?{executablePath:process.env.IMMO_CHROMIUM,headless:true,args:['--no-sandbox']}:{headless:true};
 const browser=await browserType.launch(options);
 try{
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  page.setDefaultTimeout(9000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('/app.js')?
   {contentType:'text/javascript',body:source}:{contentType:'text/html',body:html}));
  await page.addInitScript(()=>{
   window.NICAccess={enabled:true,user:null,init:async()=>true,refresh:async()=>true};
   window.NICSettings={current:{access:{settlement:{download:'hidden',share:'hidden'}}}};
  });
  const draft=()=>page.evaluate(k=>JSON.parse(window.NICDemo.store().getItem(k)),draftKey);
  const ready=async()=>{await page.goto(url);await page.locator('#contactOverview').waitFor({state:'attached'});await page.getByRole('button',{name:'Demo-Modus',exact:true}).waitFor();};
  console.log('Mounted currency demo test');
  const goTab=async id=>{await page.setViewportSize({width:1440,height:950});await page.locator('.tabs > [data-page="'+id+'"]').click();};
  const assertMoney=async (field,expected)=>{assert.equal(await field.inputValue(),expected);const style=await field.evaluate(input=>{
   const wrapper=input.parentElement,pseudo=getComputedStyle(wrapper,'::after'),css=getComputedStyle(input),bounds=input.getBoundingClientRect(),wrap=wrapper.getBoundingClientRect();
   const canvas=document.createElement('canvas').getContext('2d');canvas.font=pseudo.font;const suffixWidth=canvas.measureText('€').width;
   return {unit:wrapper.dataset.unit,align:css.textAlign,padding:parseFloat(css.paddingRight),requiredPadding:parseFloat(pseudo.right)+suffixWidth,decimal:input.inputMode,content:pseudo.content,inside:wrap.right<=bounds.right+1&&wrap.right>=bounds.right-1&&wrap.left<=bounds.left+1,wrapWidth:wrap.width,inputWidth:bounds.width};
  });
   assert.equal(style.unit,'€');assert.equal(style.align,'right');assert.equal(style.decimal,'decimal');
   assert.match(style.content,/€/);assert.ok(style.padding+1>=style.requiredPadding,JSON.stringify(style));assert.ok(style.inside,JSON.stringify(style));
  };
  await ready();
  const original=await draft(),lease=original.leases.find(l=>l.tenantId==='demo-a');
  assert.ok(lease?.periods?.length);
  const openLease=async()=>{
   await goTab('kontakte');await page.locator('[data-contact-edit-id="demo-a"]').click();
   const panel=page.locator('#contactLeasePanel');if(!await panel.evaluate(el=>el.open))await panel.locator(':scope > summary').click();
   await panel.locator('[data-lease-edit-id="'+lease.id+'"]').click();
   const dialog=page.locator('.lease-editor-dialog');await dialog.waitFor();return dialog;
  };
  let dialog=await openLease();
  const deposit=()=>dialog.getByLabel('Mietkaution (optional)',{exact:true}),rent=()=>dialog.locator('[name=coldRent]').first(),operating=()=>dialog.locator('[name=operatingCosts]').first(),heating=()=>dialog.locator('[name=heatingCosts]').first();
  assert.equal(await dialog.getByLabel('Kaltmiete (€)',{exact:true}).count(),0);
  await assertMoney(deposit(),lease.deposit==null||lease.deposit===''?'':locale(lease.deposit));
  await assertMoney(rent(),locale(lease.periods[0].coldRent));
  await assertMoney(operating(),locale(lease.periods[0].operatingCosts));
  await assertMoney(heating(),lease.periods[0].heatingCosts===''||lease.periods[0].heatingCosts==null?'':locale(lease.periods[0].heatingCosts));
  // Decimal dot, decimal comma, grouping and a pasted currency symbol are accepted.
  await deposit().fill('825.50');await deposit().press('Tab');await assertMoney(deposit(),'825,50');
  await rent().fill('1.234,56 €');await rent().press('Tab');await assertMoney(rent(),'1.234,56');
  await operating().fill('75');await operating().press('Tab');await assertMoney(operating(),'75,00');
  await heating().fill('');await heating().press('Tab');await assertMoney(heating(),'');
  await deposit().fill('-1,00');assert.notEqual(await deposit().evaluate(el=>el.validationMessage),'');
  await deposit().fill('1,001');assert.notEqual(await deposit().evaluate(el=>el.validationMessage),'');
  await deposit().fill('825.50');await deposit().press('Tab');
  for(const [width,height] of [[320,660],[390,844],[844,390],[810,1080],[1440,950]]){
   await page.setViewportSize({width,height});
   await assertMoney(deposit(),'825,50');await assertMoney(rent(),'1.234,56');await assertMoney(heating(),'');
   assert.ok(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth<=1),'lease dialog overflow at '+width);
   assert.ok(await dialog.evaluate(el=>[...el.querySelectorAll('fieldset > legend')].every(legend=>{
     const bounds=legend.getBoundingClientRect(),group=legend.parentElement.getBoundingClientRect();
     return bounds.left>=group.left-1&&bounds.right<=group.right+1;
   })),'lease fieldset legend overflow at '+width);
  }
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();await dialog.waitFor({state:'detached'});
  let saved=(await draft()).leases.find(l=>l.id===lease.id);
  assert.equal(saved.deposit,'825.5');
  assert.equal(saved.periods[0].coldRent,'1234.56');assert.equal(saved.periods[0].operatingCosts,'75');assert.equal(saved.periods[0].heatingCosts,'');
  await page.reload();await page.locator('#contactOverview').waitFor({state:'attached'});
  dialog=await openLease();await assertMoney(deposit(),'825,50');await assertMoney(rent(),'1.234,56');
  await deposit().fill('');await deposit().press('Tab');await assertMoney(deposit(),'');
  await dialog.getByRole('button',{name:'Speichern',exact:true}).click();await dialog.waitFor({state:'detached'});
  saved=(await draft()).leases.find(l=>l.id===lease.id);assert.equal(saved.deposit,'');
  // New unit-level currency field and financing editor.
  await goTab('objekte');
  await page.locator('.shell > .page.active .immobilien-view-switch').getByRole('button',{name:'Einheiten',exact:true}).click();
  console.log('Lease currency roundtrip passed');
  const group=page.locator('.unit-building-group').first();if(!await group.evaluate(el=>el.open))await group.locator('summary').click();
  await group.getByRole('button',{name:'WE 1 bearbeiten',exact:true}).click();
  const tax=page.locator('#unitPropertyTax');await assertMoney(tax,await tax.inputValue());
  await tax.fill('825.00');await tax.press('Tab');await assertMoney(tax,'825,00');
  await page.getByRole('button',{name:'Finanzierung für die Einheit',exact:true}).click();
  const finance=page.getByRole('dialog',{name:'Finanzierung',exact:true});
  await finance.getByRole('button',{name:'+ Kredit hinzufügen',exact:true}).click();
  await finance.getByLabel('Kreditart',{exact:true}).selectOption('refinancing');
  await finance.getByLabel('Laufzeit',{exact:true}).fill('120');
  assert.match(await finance.getByLabel('Kreditende',{exact:true}).inputValue(),/^\d{4}-\d{2}-\d{2}$/);
  const sum=finance.getByLabel('Finanzierte Summe',{exact:true});await sum.fill('100000');await sum.press('Tab');await assertMoney(sum,'100.000,00');
  const rate=finance.getByLabel('Kreditrate',{exact:true});await rate.fill('825.50');await rate.press('Tab');await assertMoney(rate,'825,50');
  const interest=finance.getByLabel('Davon Zinsen',{exact:true});await interest.fill('325,50');await interest.press('Tab');await assertMoney(interest,'325,50');
  await assertMoney(finance.getByLabel('Davon Tilgung',{exact:true}),'500,00');
  for(const [width,height] of [[320,660],[390,844],[844,390],[810,1080],[1440,950]]){
   await page.setViewportSize({width,height});
   await checkCardLayout.checkCreditFooter(finance,width);
  }
  await finance.getByRole('button',{name:'Übernehmen',exact:true}).click();
  for(const [width,height] of [[320,660],[390,844],[844,390],[810,1080],[1440,950]]){
   await page.setViewportSize({width,height});
   await checkCardLayout(finance,width);
  }
  assert(await finance.locator('.financing-card-heading>strong').filter({hasText:'Anschlussfinanzierung'}).count()>0);
  await finance.getByRole('button',{name:'Speichern',exact:true}).click();
  await finance.waitFor({state:'detached'});
  // The actual archive correction flow reuses the cost/advance payment controls.
  console.log('Tax and financing passed');
  await goTab('abrechnungen');
  // The seeded demo archive is historical, not tied to the current year.
  await page.locator('#archiveFilterJahr').selectOption('2025',{force:true});
  const archiveRow=page.locator('#settlementArchive .settlement-archive-row').filter({hasText:'Jona Beispielfeld'}).first();
  await archiveRow.getByRole('button',{name:'Abrechnung korrigieren',exact:true}).click();
  await page.locator('.wizard-panel[data-panel="2"]').waitFor({state:'visible'});
  const toggle=page.locator('[data-toggle-position-section="umlagefaehig"]');
  if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();
  const row=page.locator('.review-position-row[data-category="umlagefaehig"]').first();
  const total=row.locator('.review-money'),share=row.locator('.review-result');
  await total.fill('-12.50');await total.press('Tab');await assertMoney(total,'-12,50');
  // Quantities stay separate, with no € suffix.
  const base=row.locator('.review-base');assert.notEqual(await base.evaluate(el=>el.parentElement.dataset.unit),'€');
  await share.fill('-5.00');await share.press('Tab');await assertMoney(share,'-5,00');
  const balance=page.locator('.position-balance-panel');if(!await balance.evaluate(el=>el.open))await balance.locator('summary').click();
  const check=balance.locator('input').first();await check.fill('-12.50');await check.press('Tab');await assertMoney(check,'-12,50');
  // Cost/advance editors stay right-aligned on desktop, tablet and phones.
  for(const [width,height] of [[390,844],[844,390],[810,1080],[1440,950]]){
    await page.setViewportSize({width,height});await assertMoney(total,'-12,50');await assertMoney(share,'-5,00');await assertMoney(check,'-12,50');
  }
  console.log('Cost and balance fields passed');
  await page.locator('.wizard-step[data-step="3"]').click();
  await page.locator('.wizard-panel[data-panel="3"]').waitFor({state:'visible'});
  const payment=page.locator('.distribution-payment-editor input:not([readonly])').first();
  await payment.fill('825.50');await payment.press('Tab');await assertMoney(payment,'825,50');
  for(const [width,height] of [[390,844],[844,390],[810,1080],[1440,950]]){
    await page.setViewportSize({width,height});await assertMoney(payment,'825,50');
  }
  await payment.locator('xpath=../..').getByRole('button',{name:/Vorauszahlung für .* übernehmen/}).click();
  const savedPayment=(await draft()).settlementPayments;assert.ok(Object.values(savedPayment).includes('825,50'));
  assert.deepEqual(errors,[]);
  console.log('Settlement currency inputs:',browserType.name(),'lease terms, deposit, optional empties, mobile/tablet/desktop, exact stored values, annual tax and financing calculation passed.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});
