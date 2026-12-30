// Real Admin input/save/reload and public FAQ rendering, isolated from production.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.IMMO_CHROMIUM});
 try{
  const source=fs.readFileSync('scripts/fixtures/content-html-faq.html','utf8');
  assert(source.length>12000);
  for(const width of [390,1440]){
   const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
   const errors=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://localhost'){if(u.hostname==='invalid.example'||u.pathname.startsWith('/api/'))external.push(u.href);return route.abort();}
    if(!u.pathname.startsWith('/fixflip-kalkulator/'))return route.fulfill({status:404,body:'Outside project'});
    let name=u.pathname.slice('/fixflip-kalkulator/'.length);if(!name||name.endsWith('/'))name+='index.html';
    const file=path.join('_preview',name);
    if(!fs.existsSync(file))return route.fulfill({status:404,body:'Missing preview asset'});
    await route.fulfill({body:fs.readFileSync(file),contentType:({'.html':'text/html','.js':'application/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(file)]||'application/octet-stream'});
   });
   await page.goto('http://localhost/fixflip-kalkulator/',{waitUntil:'networkidle'});
   if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Nur technisch erforderliche Cookies',exact:true}).click();
   // Real homepage editorial link grouping; no private or live data required.
   const editorialLinks=await page.evaluate(()=>{
    const section=document.createElement('div');section.className='ic-landing ic-home-editorial';
    section.innerHTML='<section><div class="ic-home-links"><a class="ic-cta" href="/eigennutzung/">Eigenheim berechnen <span>→</span></a><a class="ic-cta" href="/vermietung/">Vermietung als Kapitalanlage <span>→</span></a><a class="ic-cta" href="/fix-flip/">Fix und Flip Projekt <span>→</span></a></div><a class="ic-cta" href="/budget/">Normale Aktion</a></section><section></section><section></section><section><div class="ic-home-links"><a class="ic-cta" href="/nebenkostenabrechnung/">Nebenkostenabrechnung starten <span>→</span></a></div></section>';
    document.querySelector('.app > .footer-note').before(section);
    const group=section.querySelector('.ic-home-links'),links=[...group.querySelectorAll('a')],rects=links.map(a=>a.getBoundingClientRect());
    const normal=getComputedStyle(section.querySelector(':scope > section > a.ic-cta')),primary=getComputedStyle(section.querySelector(':scope > section:nth-of-type(4) a.ic-cta'));
    const measured={display:getComputedStyle(group).display,gap:parseFloat(getComputedStyle(group).rowGap),scale:group.getBoundingClientRect().width/group.offsetWidth,spacing:rects.slice(1).map((r,i)=>r.top-rects[i].bottom),equalWidths:rects.every(r=>Math.abs(r.width-rects[0].width)<1),colors:links.map(a=>{const c=getComputedStyle(a);return {background:c.backgroundColor,text:c.color,border:c.borderTopColor,borderWidth:parseFloat(c.borderTopWidth),align:c.textAlign,arrow:getComputedStyle(a.querySelector('span')).color,layout:c.display};}),normalBackground:normal.backgroundColor,normalText:normal.color,primaryBackground:primary.backgroundColor,primaryText:primary.color};
    section.remove();return measured;
   });
   assert(editorialLinks.display==='grid'&&editorialLinks.gap>=12&&editorialLinks.spacing.every(n=>n>=11*editorialLinks.scale)&&editorialLinks.equalWidths,'Editorial links have consistent separation: '+JSON.stringify(editorialLinks));
   const green='rgb(7, 92, 85)',white='rgb(255, 255, 255)';
   const background=width===390?white:green,ink=width===390?green:white;
   assert(editorialLinks.colors.every(c=>c.background===background&&c.text===ink&&c.border===green&&c.borderWidth>=1&&c.align==='center'&&c.arrow===ink&&c.layout==='flex'),'All editorial links use the shared responsive button standard: '+JSON.stringify(editorialLinks));
   assert.equal(editorialLinks.normalBackground,background,'Base editorial CTA uses shared background');
   assert.equal(editorialLinks.normalText,ink,'Base editorial CTA uses shared text color');
   assert.equal(editorialLinks.primaryBackground,background,'Settlement CTA follows shared responsive standard');
   assert.equal(editorialLinks.primaryText,ink,'Settlement CTA follows shared text color');
   // Compare plain landing CTAs (settlement) with homepage editorial CTAs.
   const dimensions=await page.evaluate(()=>{
    const fixture=document.createElement('div');fixture.style.width='min(100%, 340px)';
    fixture.innerHTML='<div class="ic-landing ic-home-editorial"><div class="ic-home-links"><a class="ic-cta" href="/budget/">Budget berechnen</a><a class="ic-cta" href="/vermietung/">Vermietung als Kapitalanlage</a></div></div><div class="ic-landing"><a class="ic-cta" href="/nebenkostenabrechnung/">Nebenkosten abrechnen</a><a class="ic-cta" href="/budget/">Jetzt starten</a></div>';
    document.querySelector('.app > .footer-note').before(fixture);
    const result=[...fixture.querySelectorAll('a.ic-cta')].map(a=>({height:a.offsetHeight,width:a.offsetWidth,parent:a.parentElement.clientWidth}));
    fixture.remove();return result;
   });
   assert(dimensions.every(d=>Math.abs(d.height-dimensions[0].height)<=1&&d.height>=48&&Math.abs(d.width-d.parent)<=1),'Both editorial layouts share CTA height and available column width: '+JSON.stringify(dimensions));
   await page.goto('http://localhost/fixflip-kalkulator/admin.html',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>location.hash.startsWith('#admin'),null,{timeout:10000});
   await page.locator('#nicAdminContent[data-ready="true"]').waitFor({timeout:20000}).catch(async error=>{throw new Error('Admin setup: '+JSON.stringify({url:page.url(),errors,body:await page.locator('body').getAttribute('class')})+' '+error.message);});
   if(await page.locator('#nicConsentDialog[open]').count())await page.getByRole('button',{name:'Nur technisch erforderliche Cookies',exact:true}).click();
   // The native Admin panel may be mounted before its settings form finishes
   // loading. Wait for the shared layout and enabled save control before editing.
   await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady && [...document.querySelectorAll('[id$="saveSettings"]')].some(button=>!button.disabled));
   await page.evaluate(()=>window.NICAdminUI.select('content'));
   assert.deepEqual(await page.locator('#nicAdminContent [role=tab]').evaluateAll(tabs=>tabs.map(tab=>tab.id)),
    ['tab-company','tab-content','tab-buttons','tab-immobilien-abc','tab-layout','tab-social','tab-legal','tab-users','tab-stats','tab-import-feedback']);
   assert.equal(await page.locator('#nicAdminContent .admin-page[open]').count(),0);
   const settlementPage=page.locator('[data-admin-page="settlement"]');
   await settlementPage.locator(':scope > summary').click();
   const spacing=await settlementPage.evaluate(el=>{
    const buttonEl=el.querySelector(':scope > .nic-tile-copy'),button=buttonEl.getBoundingClientRect();
    const meta=el.querySelector(':scope > fieldset:last-of-type');
    const legend=meta.querySelector('legend').getBoundingClientRect();
    const preview=meta.querySelector('.search-preview').getBoundingClientRect();
    const noindexEl=meta.querySelector('.admin-page-index'),noindex=noindexEl.getBoundingClientRect();
    const outer=el.getBoundingClientRect();
    // Desktop density uses CSS zoom .75; compare logical margins and scaled
    // visual bounds, not unscaled physical pixels.
    const scale=outer.width/el.offsetWidth;
    return {scale,buttonMargin:parseFloat(getComputedStyle(buttonEl).marginLeft),checkboxMargin:parseFloat(getComputedStyle(noindexEl).marginTop),buttonInset:button.left-outer.left,legendInset:legend.left-outer.left,buttonRight:outer.right-button.right,checkboxGap:noindex.top-preview.bottom};
   });
   assert(spacing.buttonMargin>=15 && spacing.buttonInset>=15*spacing.scale && Math.abs(spacing.buttonInset-spacing.legendInset)<=2 && spacing.buttonRight>=15*spacing.scale,'Generator follows metadata inset: '+JSON.stringify(spacing));
   assert(spacing.checkboxMargin>=15 && spacing.checkboxGap>=14*spacing.scale,'Noindex option has breathing room below preview: '+JSON.stringify(spacing));
   await settlementPage.getByRole('button',{name:'Button-Generator öffnen'}).click();
   const generator=page.locator('#panel-buttons');
   assert(await generator.isVisible(),'Generator is a separate admin menu item');
   const iconField=generator.locator('#generatorIcon1');
   await iconField.click();
   const iconMenu=page.locator('nic-one-tap-options').getByRole('listbox');
   await iconMenu.waitFor({state:'visible'});
   const [fieldBounds,menuBounds]=await Promise.all([iconField.boundingBox(),iconMenu.boundingBox()]);
   assert(Math.abs(fieldBounds.x-menuBounds.x)<=1&&Math.abs(fieldBounds.width-menuBounds.width)<=1,'Icon dropdown matches full field width');
   const contactsIcon=iconMenu.getByRole('option',{name:'Kontakte'});
   assert(await contactsIcon.locator('svg path[d]').count()>0,'Standard symbols displayed inside central dropdown');
   await contactsIcon.click();
   assert.equal(await iconField.inputValue(),'kontakte');
   await iconField.selectOption('weg');

   const target=generator.locator('#generatorTarget1'),href=generator.locator('#generatorHref1'),code=generator.locator('#generatorCode'),generatorPreview=generator.locator('.nic-tile-code-preview');
   const copy=generator.getByRole('button',{name:'Kachel-Code kopieren'});
   const previewLink=generatorPreview.locator('a').first();
   const fieldGeometry=async(viewport,bodyFont)=>{
    if(bodyFont)await page.evaluate(size=>{const s=window.NICSettings.current;window.NICSettings.apply({...s,layout:{...s.layout,bodySize:size}});},bodyFont);
    await page.setViewportSize(viewport);
    // Geometry is sampled atomically after responsive reflow.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await target.selectOption('weg');
    assert(await href.isHidden(),'Preset URL must stay hidden');
    await target.click();
    const menu=page.locator('nic-one-tap-options').getByRole('listbox');
    await menu.waitFor({state:'visible'});
    const dimensions=await page.evaluate(()=>{
     const field=document.querySelector('#generatorTarget1').getBoundingClientRect();
     const menu=document.querySelector('nic-one-tap-options').shadowRoot.querySelector('[role=listbox]').getBoundingClientRect();
     return {fx:field.x,fw:field.width,mx:menu.x,mw:menu.width,groups:[...document.querySelector('nic-one-tap-options').shadowRoot.querySelectorAll('.group')].map(e=>e.textContent)};
    });
    assert(Math.abs(dimensions.fx-dimensions.mx)<=1&&Math.abs(dimensions.fw-dimensions.mw)<=1,'Linkziel dropdown full width');
    assert.deepEqual(dimensions.groups,['Nebenkostenabrechnung','Immobilienrechner','Weitere Seiten']);
    await menu.getByRole('option',{name:'Eigenes Linkziel',exact:true}).click();
    assert(await href.isVisible());
    const geometry=await page.evaluate(()=>{
     const rect=id=>document.getElementById(id).getBoundingClientRect().toJSON();
     const target=document.getElementById('generatorTarget1');
     const top=['generatorCount','generatorRows','generatorGap','generatorDevice'].map(id=>({
      input:rect(id),label:document.querySelector('[for="'+id+'"]').getBoundingClientRect().toJSON()
    }));
    const icon=document.getElementById('generatorIcon1'),css=getComputedStyle(icon);
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
    return {icon:rect('generatorIcon1'),title:rect('generatorTitle1'),description:rect('generatorDescription1'),target:rect('generatorTarget1'),href:rect('generatorHref1'),fields:target.closest('.nic-generator-fields').getBoundingClientRect().toJSON(),
      top,layout:document.querySelector('.nic-generator-layout').getBoundingClientRect().toJSON(),layoutCssWidth:document.querySelector('.nic-generator-layout').clientWidth,fieldsCssWidth:target.closest('.nic-generator-fields').clientWidth,iconCssWidth:icon.offsetWidth,iconFontSize:parseFloat(css.fontSize),iconPreview:icon.parentElement.querySelector('.nic-generator-icon-preview').getBoundingClientRect().toJSON(),iconLabel:document.querySelector('label[for="generatorIcon1"]').getBoundingClientRect().toJSON(),
      iconTextRequired:ctx.measureText(icon.selectedOptions[0].label).width+parseFloat(css.paddingInlineStart)+parseFloat(css.paddingInlineEnd)+parseFloat(css.borderLeftWidth)+parseFloat(css.borderRightWidth)};

    });
    const close=(a,b)=>Math.abs(a-b)<=1;
    assert(close(geometry.href.x,geometry.target.x)&&close(geometry.href.width,geometry.target.width)&&close(geometry.href.height,geometry.title.height),'Custom link matches standard input dimensions: '+JSON.stringify(geometry));
    assert(close(geometry.target.x,geometry.fields.x)&&close(geometry.target.width,geometry.fields.width),'Link section uses the complete editor width: '+JSON.stringify(geometry));
    const phone=viewport.width<=700||viewport.width<=1023&&viewport.height<=500;
    assert.equal(await page.locator('label[for="generatorGap"]').textContent(),'Button-Abstand (px)');
    assert.equal(await generator.getByText('Verlinkung',{exact:true}).count(),0);
    const first=geometry.top[0].input;
    const columns=phone?1:geometry.layoutCssWidth<=820?2:4;
    for(const [index,field] of geometry.top.entries()){
     assert(close(field.input.width,first.width)&&close(field.input.height,first.height),'Four top controls use the same height and width: '+JSON.stringify(geometry));
     assert(close(field.input.x,geometry.top[index%columns].input.x),'Layout controls align across rows');
     const row=geometry.top[Math.floor(index/columns)*columns];
     assert(close(field.label.y,row.label.y)&&close(field.input.y,row.input.y),'Field and label baselines aligned: '+JSON.stringify(geometry));
     assert(close(field.input.height,geometry.href.height),'Generator inputs share field height');
    }
    if(bodyFont)assert.equal(geometry.iconFontSize,bodyFont,'Shared body font remains unchanged in the icon select');
    if(geometry.layoutCssWidth<=420){
     assert(geometry.iconPreview.height>0&&geometry.iconPreview.bottom<=geometry.icon.top+1,'Decorative preview remains visible outside dropdown text');
     assert(close(geometry.icon.width,geometry.layout.width),'Narrow editor reuses the full top field width');
    }
    assert(geometry.iconCssWidth+1>=geometry.iconTextRequired,'Default icon title fits without truncation: '+JSON.stringify(geometry));
    if(phone){
     for(const field of [geometry.icon,geometry.title,geometry.description])assert(close(field.width,geometry.fields.width),'Mobile fields full width: '+JSON.stringify(geometry));
     assert(geometry.title.y>=geometry.icon.bottom&&geometry.description.y>=geometry.title.bottom,'Mobile fields stacked: '+JSON.stringify(geometry));
    }else if(geometry.fieldsCssWidth<=1030){
     assert(close(geometry.icon.width,geometry.fields.width),'Icon selector gets a complete row when labels would otherwise truncate');
     assert(geometry.title.y>=geometry.icon.bottom&&close(geometry.title.y,geometry.description.y),'Tablet title/description share second row');
     assert(close(geometry.title.width,geometry.description.width)&&geometry.description.x>=geometry.title.right,'Tablet text fields equal width');
    }else{
     assert(close(geometry.icon.y,geometry.title.y)&&close(geometry.title.y,geometry.description.y),'Large editor top three fields aligned: '+JSON.stringify(geometry));
     assert(geometry.title.x>=geometry.icon.right&&geometry.description.x>=geometry.title.right,'Large editor fields ordered in one row: '+JSON.stringify(geometry));
    }
    await target.selectOption('weg');
    assert(await href.isHidden());
   };
   if(width===390){
    for(const viewport of [{width:390,height:844},{width:844,height:390},{width:820,height:1180},{width:1180,height:820},{width:1440,height:900}])await fieldGeometry(viewport);
    // A public layout snapshot may use a larger base font than the bundled default.
    const prior=await page.evaluate(()=>window.NICSettings.current);
    try{
     for(const font of [18,20])await fieldGeometry({width:390,height:844},font);
    }finally{await page.evaluate(settings=>window.NICSettings.apply(settings),prior);}
    await page.setViewportSize({width,height:900});
   }
   for(const [type,mode] of [['kontakte','manuell'],['immobilien','manuell'],['abrechnung','upload'],['pruefen','manuell'],['statistik','manuell']]){
    await target.selectOption(type);
    const destination='/fixflip-kalkulator/nebenkostenabrechnung/?modus='+mode+'&bereich='+type;
    assert(await href.isHidden());
    assert.equal(await previewLink.getAttribute('href'),destination);
    assert((await code.inputValue()).includes('href="'+destination.replace('&','&amp;')+'"'),'HTML contains a real escaped href');
   }
   // The plain manual-entry preset must also survive a customized title.
   await target.selectOption('manual');
   await generator.locator('#generatorTitle1').fill('WEG-Abrechnung erstellen');
   assert.equal(await previewLink.getAttribute('href'),'/fixflip-kalkulator/nebenkostenabrechnung/?modus=manuell');
   assert((await code.inputValue()).includes('href="/fixflip-kalkulator/nebenkostenabrechnung/?modus=manuell"'));
   assert((await code.inputValue()).includes('WEG-Abrechnung erstellen'));
   await target.selectOption('statistik');
   await target.selectOption('custom');
   assert(await href.isVisible());
   await href.fill('/preise/?test=a&weiter=b');
   assert.equal(await previewLink.getAttribute('href'),'/preise/?test=a&weiter=b');
   assert((await code.inputValue()).includes('href="/preise/?test=a&amp;weiter=b"'));
   assert.equal(await target.inputValue(),'custom');
   await target.selectOption('start');
   assert(await href.isHidden());
   assert.equal(await previewLink.getAttribute('href'),'/fixflip-kalkulator/','Homepage preset stays in the isolated preview');
   await target.selectOption('custom');
   assert.equal(await href.inputValue(),'/preise/?test=a&weiter=b','Custom URL is retained when changing presets');
   await href.fill('javascript:alert(1)');
   assert(await copy.isDisabled());
   assert.equal(await code.inputValue(),'');
   await target.selectOption('weg');
   assert(await href.isHidden());
   assert(await copy.isEnabled(),'Invalid hidden custom address does not block preset');
   assert.equal(await previewLink.getAttribute('href'),'/fixflip-kalkulator/nebenkostenabrechnung/?modus=upload');
   await target.selectOption('custom');
   assert.equal(await href.inputValue(),'javascript:alert(1)');
   assert(await copy.isDisabled());
   await href.fill('https://example.com/path');
   assert(await copy.isEnabled());
   assert.equal(await previewLink.getAttribute('href'),'https://example.com/path');
   await target.selectOption('weg');
   await generator.locator('#generatorCount').selectOption('4');
   await generator.locator('#generatorRows').selectOption('3');
   assert.deepEqual(await generatorPreview.locator('.nic-generator-grid').evaluateAll(rows=>rows.map(row=>row.children.length)),[2,1,1],'Exactly three requested rows');
   await generator.locator('#generatorRows').selectOption('2');
   assert.deepEqual(await generatorPreview.locator('.nic-generator-grid').evaluateAll(rows=>rows.map(row=>row.children.length)),[2,2],'Balanced two rows');
   await generator.locator('#generatorGap').fill('24');
   assert.equal(await generatorPreview.evaluate(el=>getComputedStyle(el).gap),'24px');
   assert(await generatorPreview.locator('.nic-generator-grid').evaluateAll(rows=>rows.every(r=>getComputedStyle(r).gap==='24px')),'Configured horizontal and vertical gaps in every row');
   if(width>=700)assert(await generatorPreview.locator('.nic-generator-grid').evaluateAll(rows=>rows.every(r=>getComputedStyle(r).gridTemplateColumns.split(' ').length===2)),'Desktop preview retains two columns per row');
   await generator.locator('#generatorDevice').selectOption('mobile');
   assert(await generatorPreview.locator('.nic-generator-grid').evaluateAll(rows=>rows.every(row=>getComputedStyle(row).gridTemplateColumns.split(' ').length===1)),'Mobile preview stacks all buttons');
   await generator.locator('#generatorIcon1').selectOption('none');
   assert.equal(await generatorPreview.locator('a').first().locator('svg').count(),0);
   await generator.locator('#generatorTitle1').fill('<Eigener Titel>');
   assert.equal(await generatorPreview.locator('a').first().locator('strong').textContent(),'<Eigener Titel>');
   assert((await code.inputValue()).includes('&lt;Eigener Titel&gt;'));
   const groupedCode=await code.inputValue();
   const groups=await page.evaluate(source=>{
    const f=NICSettings.contentFragment(source+source,NICSettings.current);
    return [...f.querySelectorAll('.nic-generator-group')].map(g=>[...g.querySelectorAll('.nic-generator-grid')].map(r=>r.children.length));
   },groupedCode);
   assert.deepEqual(groups,[[2,2],[2,2]],'Generated groups retain their configured rows when pasted together');
   await generator.locator('#generatorIcon1').selectOption('weg');
   await generator.locator('#generatorTitle1').fill('WEG-Abrechnung hochladen');
   await generator.locator('#generatorCount').selectOption('1');
   await generator.locator('#generatorDevice').selectOption('desktop');
   await generator.locator('#generatorGap').fill('16');
   const tileHtml=await code.inputValue();
   // A historic standalone grid still merges according to existing rules.
   const legacyTileHtml='<div class="nic-copy-tile-grid">'+await generatorPreview.locator('a').first().evaluate(el=>el.outerHTML)+'</div>';
   await page.evaluate(()=>window.NICAdminUI.select('content'));
   const linkEditor=settlementPage.locator('#content-settlement-description'),originalContent=await linkEditor.inputValue();
   const linkTools=settlementPage.locator('.content-link-row');
   assert.equal(await linkTools.count(),1);
   const targetSelect=linkTools.getByRole('combobox',{name:'Linkziel auswählen'});
   const applyLink=linkTools.getByRole('button',{name:'Link übernehmen'});
   const plain='<p>Kontakte hier öffnen.</p>';
   await linkEditor.fill(plain);
   await linkEditor.evaluate(el=>{el.focus();el.setSelectionRange(el.value.indexOf('Kontakte'),el.value.indexOf('Kontakte')+8);});
   await targetSelect.selectOption('kontakte');await applyLink.click();
   assert.equal(await linkEditor.inputValue(),'<p><a href="/fixflip-kalkulator/nebenkostenabrechnung/?modus=manuell&amp;bereich=kontakte">Kontakte</a> hier öffnen.</p>');
   const buttonMarkup='<div class="nic-copy-tile-grid"><a class="nic-copy-tile" href="/nebenkostenabrechnung/" aria-label="href=other"><svg viewBox="0 0 24 24"><path d="M1 2"/></svg><strong class="nic-copy-tile__title">Mein Button</strong></a></div>';
   await linkEditor.fill(buttonMarkup);
   await linkEditor.evaluate(el=>{el.focus();const at=el.value.indexOf('Mein Button')+3;el.setSelectionRange(at,at);});
   await targetSelect.selectOption('immobilien');await applyLink.click();
   assert.equal(await linkEditor.inputValue(),buttonMarkup.replace('href="/nebenkostenabrechnung/"','href="/fixflip-kalkulator/nebenkostenabrechnung/?modus=manuell&amp;bereich=immobilien"'),'Only the existing button href changes');
   const cssText='<style>.a{color:green}</style><p>Text</p>';
   await linkEditor.fill(cssText);
   await linkEditor.evaluate(el=>{el.focus();const at=el.value.indexOf('green');el.setSelectionRange(at,at);});
   await targetSelect.selectOption('statistik');await applyLink.click();
   assert.equal(await linkEditor.inputValue(),cssText,'Do not insert links into CSS');
   await linkEditor.evaluate(el=>{el.focus();const at=el.value.indexOf('</p>');el.setSelectionRange(at,at);});
   await applyLink.click();
   assert.equal(await linkEditor.inputValue(),cssText.replace('Text</p>','Text<a href="/fixflip-kalkulator/nebenkostenabrechnung/?modus=manuell&amp;bereich=statistik">Statistik</a></p>'));
   await linkEditor.fill(originalContent);

   // Save the new generator's actual markup alongside the FAQ. Exercise
   // historical copied grids separately; they may expand to two columns,
   // whereas a configured one-button generator row must stay one column.
   const savedTileHtml=tileHtml;
   await settlementPage.locator(':scope > summary').click();
   const own=page.locator('[data-admin-page="own"]');
   await own.locator('summary').click();
   const title=own.getByLabel('Meta-Titel',{exact:true});
   assert.equal(await title.count(),1);
   await title.fill('Eigenheim Test');
   await own.getByRole('checkbox',{name:'Von Suchmaschinen ausschließen'}).check();
   assert(await own.locator('.admin-page-noindex').isVisible());
   await own.locator('summary').click();
   await page.locator('[data-admin-page="why"] > summary').click();
   const editor=page.locator('[id$="content-why-description"]');
   await editor.waitFor({state:'visible'});
   assert.equal(await editor.getAttribute('maxlength'),'100000');
   await editor.fill(source);
   assert.equal(await editor.inputValue(),source,'Paste keeps full long HTML');
   await editor.evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
   const why=page.locator('[data-admin-page="why"]');
   const tools=why.locator('.content-layout-tools');
   assert.equal(await tools.locator('.content-column-row').count(),1,'Column insertion has its own row');
   assert.equal(await tools.locator('.content-media-row').count(),1,'Media insertion has its own row');
   const titleInput=tools.locator('.content-column-row > .admin-field input');
   const mediaSelect=tools.locator('.content-media-row > select');
   const columnButton=tools.getByRole('button',{name:'2 Spalten',exact:true});
   const mediaButton=tools.getByRole('button',{name:'Medium einfügen',exact:true});
   const dims=await Promise.all([titleInput.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,bottom:r.bottom};}),mediaSelect.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,bottom:r.bottom};}),columnButton.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y};}),mediaButton.evaluate(el=>{const r=el.getBoundingClientRect();return{x:r.x,y:r.y};})]);
   if(width>=640){
    const rowWidth=await tools.locator('.content-column-row').evaluate(el=>el.getBoundingClientRect().width);
    assert(Math.abs(dims[0].width-dims[1].width)<=1,'Title input and media selector have equal widths');
    assert(Math.abs(dims[0].width/rowWidth-.5)<.03,'Each tool input takes half of the available row');
    assert(dims[2].x>dims[0].x,'Column buttons follow the title input');
    assert(dims[3].x>dims[1].x,'Media insert button follows the selector');
   }else{
    assert(dims[2].y>=dims[0].bottom,'Column buttons wrap below their input at mobile width');
    assert(dims[3].y>=dims[1].bottom,'Media insert button wraps below its selector at mobile width');
   }
   await why.getByLabel('Abschnittstitel (optional)').fill('Ein Titel <mit Zeichen>');
   await why.getByRole('button',{name:'2 Spalten',exact:true}).click();
   await editor.evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
   await why.getByRole('button',{name:'3 Spalten',exact:true}).click();
   await editor.fill((await editor.inputValue())+savedTileHtml);
   const editedSource=await editor.inputValue();
   assert(!editedSource.slice(source.length).includes('\\n'),'Column inserts use real newlines');
   assert(editedSource.startsWith(source),'Insertion preserves the existing content');
   async function verifyColumns(container){
    const sections=container.locator('.nic-content-section');
    assert.equal(await sections.count(),2);
    assert.equal(await sections.first().locator('h3').textContent(),'Ein Titel <mit Zeichen>');
    assert.equal(await sections.last().locator('h3').count(),0);
    for(const count of [2,3]){
     const grid=container.locator('.nic-content-columns-'+count);
     assert.equal(await grid.locator(':scope > div').count(),count);
     assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),width>700?count:1);
    }
   }
   const preview=page.locator('[id$="content-why-body-preview"]');
   await verifyColumns(preview);
   assert.equal(await preview.locator('details.imc-faq-item').count(),10,'All ten FAQ previews');
   await preview.locator('details.imc-faq-item summary').first().click();
   assert(await preview.locator('.imc-faq-answer').first().isVisible(),'Native FAQ opens');
   await page.locator('[id$="content-why-headerTitle"]').fill('Mein Titel aus dem Adminbereich');
   await page.locator('[id$="content-why-headerDescription"]').fill('Meine Kurzbeschreibung aus dem Adminbereich');
   await page.locator('[id$="saveSettings"]').click();
   await page.waitForFunction(source=>window.NICSettings.current.content.why.description===source,editedSource);
   await page.locator('[id$="saveState"]').getByText('Lokal gespeichert',{exact:true}).waitFor();
   await page.goto('http://localhost/fixflip-kalkulator/warum-immocheck/',{waitUntil:'networkidle'});
   await page.waitForFunction(()=>document.documentElement.dataset.nicLayoutReady&&window.NICCalculators?.active==='why');
   const content=page.locator('#nicContentView');
   await verifyColumns(content);
   const recovered=await page.evaluate(source=>{
    const section='<section class="nic-content-section">\\n<div class="nic-content-columns">\\n<div><p></p></div>\\n</div>\\n</section>';
    const fragment=window.NICSettings.contentFragment('<p>Einleitung.\\n</p>'+section+'\\n'+source+'\n'+source,window.NICSettings.current);
    return [fragment.querySelectorAll('.nic-copy-tile-grid').length,fragment.querySelectorAll('.nic-copy-tile').length,fragment.textContent.includes('\\n'),fragment.querySelectorAll('.nic-content-section').length];
   },legacyTileHtml);
   assert.deepEqual(recovered,[1,2,false,0],'Legacy column leftovers disappear and adjacent tile grids combine');
   const tile=content.locator('a.nic-copy-tile');
   const icon=tile.locator('svg'), label=tile.locator('strong'), description=tile.locator('small');
   assert(await icon.locator('path[d]').count()>0,'Copied tile retains its icon paths');
   assert.equal(await label.textContent(),'WEG-Abrechnung hochladen');
   assert.equal(await description.textContent(),'Fertige Jahresabrechnung automatisch einlesen');
   async function checkTileOrientation(portrait){
    const [i,t,d]=await Promise.all([icon.boundingBox(),label.boundingBox(),description.boundingBox()]);
    assert(i&&t&&d&&i.height>0);
    if(portrait){
     assert(i.x+i.width<=t.x+1 && Math.abs(i.y+i.height/2-t.y-t.height/2)<2,'Portrait puts the icon left of the centered title');
     assert(d.y+1>=Math.max(i.y+i.height,t.y+t.height),'Portrait description below both');
    }else{
     assert(i.y+i.height<=t.y+1&&t.y+t.height<=d.y+1,'Landscape stacks icon, title and description');
    }
   }
   const [subtextSize,configuredSize]=await description.evaluate(el=>{
    const style=getComputedStyle(el);
    return [style.fontSize,style.getPropertyValue('--nic-subtext-font-size').trim()||'14px'];
   });
   assert.equal(subtextSize,configuredSize,'Previously copied tiles use the configured subtext size');
   assert.deepEqual(await tile.evaluate(el=>{
    const style=getComputedStyle(el);
    return [style.padding,style.minHeight];
   }),['12px 8px','78px'],'Saved tiles use homepage spacing');
   if(width>=900){
    await tile.scrollIntoViewIfNeeded();
    const before=await tile.boundingBox();
    await tile.hover();
    assert.equal(await tile.evaluate(el=>getComputedStyle(el).transform),'none','Saved hover CSS cannot move the tile');
    assert.deepEqual(await tile.boundingBox(),before,'Hover keeps the tile in place');
   }
   await checkTileOrientation(width<900);
   if(width===390){
    await page.setViewportSize({width:844,height:390});
    await checkTileOrientation(false);
    const [singleWidth,multipleWidth,gridWidth]=await tile.evaluate(el=>{
     const generated=el.parentElement;
     const grid=document.createElement('div');grid.className='nic-copy-tile-grid';
     const legacy=el.cloneNode(true);grid.append(legacy);generated.after(grid);
     const gridWidth=grid.getBoundingClientRect().width;
     const singleWidth=legacy.getBoundingClientRect().width;
     const secondTile=legacy.cloneNode(true);
     grid.append(secondTile);
     const multipleWidth=legacy.getBoundingClientRect().width;
     grid.remove();
     return [singleWidth,multipleWidth,gridWidth];
    });
    assert(Math.abs(singleWidth-gridWidth)<=1,'A lone tile spans the grid on mobile landscape');
    assert(multipleWidth<gridWidth/2,'Two tiles retain two columns on mobile landscape');
    await page.setViewportSize({width:390,height:900});
    await checkTileOrientation(true);
   }
   await content.locator('section.imc-content').waitFor({state:'visible'});
   assert.equal(await page.locator('#heroTitle').textContent(),'Mein Titel aus dem Adminbereich');
   assert.equal(await page.locator('#heroText').textContent(),'Meine Kurzbeschreibung aus dem Adminbereich');
   assert.equal(await page.evaluate(()=>window.NICSettings.current.content.why.description),editedSource,'Save/reload is lossless');
   assert.equal(await page.evaluate(()=>window.NICSettings.current.content.own.seoTitle),'Eigenheim Test');
   assert.equal(await page.evaluate(()=>window.NICSettings.current.seoIndexing.own),false);
   assert.equal(await content.locator('details.imc-faq-item').count(),10);
   assert(await content.locator('.imc-faq-note').isVisible(),'End sentinel visible after >12k characters');
   const first=content.locator('details.imc-faq-item').first();
   assert.equal(await first.getAttribute('open'),null);
   await first.locator('summary').click();
   assert(await first.locator('.imc-faq-answer').isVisible());
   assert.equal(await first.locator('summary').evaluate(el=>getComputedStyle(el).display),'flex','Embedded CSS applied');
   const pseudo=await first.locator('summary').evaluate(el=>getComputedStyle(el,'::after').content);
   assert(pseudo.includes('−'),'Open FAQ CSS applied');
   assert.equal(await page.locator('body').evaluate(el=>getComputedStyle(el).getPropertyValue('--nic-content-css-leak').trim()),'','CSS cannot affect body');
   const security=await page.evaluate(()=>{
    const host=document.createElement('div');
    host.append(window.NICSettings.contentFragment('<section><unknown>Erhalten</unknown><script>window.nicContentUnsafe=1</script><img src=x onerror="window.nicContentUnsafe=2"><a href="javascript:alert(1)" onclick="alert(1)">Link</a></section>',window.NICSettings.current));
    return {text:host.textContent,script:host.querySelectorAll('script,img,[onclick],a[href]').length};
   });
   assert(security.text.includes('Erhalten'));assert.equal(security.script,0);
   // About Us must use the saved Admin description, not stale build-time HTML.
   await page.goto('http://localhost/fixflip-kalkulator/ueber-uns/',{waitUntil:'networkidle'});
   const about=page.locator('main.nic-content-main > article.nic-content-card > div');
   await about.waitFor({state:'visible'});
   await page.evaluate(()=>{
    const s=JSON.parse(JSON.stringify(window.NICSettings.current));
    s.content.about.description='<h2>Über uns – aus dem Admin</h2><p>Aktualisierter Inhalt aus den Einstellungen.</p>';
    window.NICSettings.save(s);
    window.dispatchEvent(new Event('nic-settings-updated'));
   });
   assert.equal(await about.locator('h2').textContent(),'Über uns – aus dem Admin');
   assert((await about.innerText()).includes('Aktualisierter Inhalt aus den Einstellungen.'));
   await page.reload({waitUntil:'networkidle'});
   assert.equal(await page.locator('main.nic-content-main > article.nic-content-card h2').textContent(),'Über uns – aus dem Admin','About Us keeps saved Admin content after reload');
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   await page.close();
  }
  console.log('Long Content HTML passed: Admin paste/save/reload, 10 native FAQs, scoped CSS, no truncation or unsafe execution.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
