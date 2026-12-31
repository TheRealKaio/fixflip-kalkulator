(function(){
'use strict';
const S=window.NICSettings,$=id=>document.getElementById(id),form=$('settingsForm');let favicon='',appleTouchIcon='',websiteLogo='',sharingImage='',dirty=false,contentSectionCatalog=[],importedBase=null,mediaLibrary={};
function status(message,error=false){$('saveStatus').textContent=message;$('saveStatus').classList.toggle('error',error);}
function markDirty(){dirty=true;$('saveState').textContent='Ungespeicherte Änderungen';status(window.NICAccess?.enabled?'Noch nicht global gespeichert.':'Noch nicht im Browser gespeichert.');}
function field(parent,id,label,type='text',hint=''){
 const div=document.createElement('div');div.className='admin-field';const lab=document.createElement('label');lab.htmlFor=id;lab.textContent=label;div.append(lab);
 const input=document.createElement(type==='textarea'?'textarea':'input');input.id=id;input.name=id;if(type!=='textarea')input.type=type;input.maxLength=2000;input.placeholder='';div.append(input);
 if(hint){const small=document.createElement('span');small.className='helper';small.id=id+'-hint';input.setAttribute('aria-describedby',small.id);small.textContent=hint;div.append(small);}parent.append(div);return input;
}
let activeLegal='impressum',legalDefaults={},legalStored={};
function legalDraft(key){const draft=window.NICLegalDrafts?.[key];return draft?S.appendBudgetStatisticsNotice(key,draft):'';}
function disclaimerHTML(){try{const card=window.parent.document.querySelector('#legalDisclaimerPage .legal-page-card');if(card)return [...card.children].filter(x=>x.tagName!=='H1').map(x=>x.outerHTML).join('\n');}catch(_){}return '';}
function buildLegal(){
 for(const [key,label] of Object.entries(S.legalLabels)){
  const button=document.createElement('button');button.type='button';button.textContent=label;button.dataset.legalSection=key;button.addEventListener('click',()=>showLegal(key));$('legalSections').append(button);
  const card=document.createElement('section');card.className='form-card legal-editor-card';card.id='legal-card-'+key;card.hidden=true;const h=document.createElement('h3');h.textContent=label;card.append(h);
  const published=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Aktuell veröffentlichten Text anzeigen';published.append(summary);const live=document.createElement('div');live.className='legal-html-preview';live.id='legal-published-'+key;published.append(live);card.append(published);
  const input=field(card,'legal-'+key,'HTML bearbeiten','textarea');input.maxLength=100000;input.rows=15;input.spellcheck=false;input.classList.add('legal-html-input');
  const hint=document.createElement('p');hint.className='helper';hint.textContent='HTML: h1–h6, p, br, strong, em, Listen, Links und Tabellen. Blocksatz: <p style="text-align:justify">…</p>. Skripte und aktive Einbettungen werden nicht ausgeführt.';card.append(hint);
  if(['cookie-hinweis','datenschutz'].includes(key)){const statisticsHint=document.createElement('p');statisticsHint.className='helper';statisticsHint.textContent=key==='cookie-hinweis'?'Dieser vollständige HTML-Text erscheint auch im Cookie-Dialog. Die Angaben zur Budgetrechner-Statistik sind Bestandteil des Textes und können hier bearbeitet werden.':'Die Angaben zur Budgetrechner-Statistik sind Bestandteil dieses Textes und können hier bearbeitet werden.';card.append(statisticsHint);}
  const issues=document.createElement('p');issues.id='legal-issues-'+key;issues.className='helper legal-issues';issues.setAttribute('role','status');card.append(issues);
  const details=document.createElement('details');details.className='legal-placeholders';details.open=true;const caption=document.createElement('summary');caption.textContent='Verfügbare Platzhalter · zum Einfügen anklicken';details.append(caption);
  for(const [fieldKey,fieldLabel]of S.companyFields){const row=document.createElement('button');row.type='button';row.className='legal-placeholder';row.dataset.companyPlaceholder=fieldKey;const name=document.createElement('span');name.textContent=fieldLabel;const code=document.createElement('code');code.textContent='{{company.'+fieldKey+'}}';const value=document.createElement('span');value.className='legal-placeholder-value';row.append(name,code,value);row.addEventListener('click',()=>{input.setRangeText(code.textContent,input.selectionStart,input.selectionEnd,'end');input.focus();markDirty();updatePreview();});details.append(row);}card.append(details);
  const previewHeading=document.createElement('h4');previewHeading.textContent='Vorschau deines Entwurfs';const preview=document.createElement('div');preview.id='legal-preview-'+key;preview.className='legal-html-preview';card.append(previewHeading,preview);$('legalEditors').append(card);
 }
 showLegal(activeLegal);
}
function showLegal(key){activeLegal=key;for(const k of Object.keys(S.legalLabels)){$('legal-card-'+k).hidden=k!==key;const button=$('legalSections').querySelector('[data-legal-section="'+k+'"]');button.setAttribute('aria-pressed',String(k===key));}}
function fillLegal(s){
 for(const key of Object.keys(S.legalLabels)){
  legalDefaults[key]=S.legalSource(s,key,disclaimerHTML());
  $('legal-'+key).value=s.legal?.[key]||legalDraft(key)||legalDefaults[key];
  const published=S.published||s;$('legal-published-'+key).replaceChildren(S.legalFragment(S.legalSource(published,key,disclaimerHTML()),published));
 }
}
function updateLegal(s){for(const key of Object.keys(S.legalLabels)){const source=$('legal-'+key).value;$('legal-preview-'+key).replaceChildren(S.legalFragment(source,s));$('legal-issues-'+key).textContent=S.legalIssues(source,s).join(' · ');$('legal-card-'+key).querySelectorAll('[data-company-placeholder]').forEach(row=>row.querySelector('.legal-placeholder-value').textContent=s.company[row.dataset.companyPlaceholder]||'Noch nicht hinterlegt');}}
const calculatorPages = ['budget', 'own', 'rent', 'flip', 'finance'];
const pageLabels = {
 budget:'Budget', own:'Eigenheim', rent:'Vermietung', flip:'Fix & Flip', finance:'Finanzierung',
 settlement:'Mieterabrechnung', hausgeld:'Umlagefähigkeit Hausgeld', website:'Startseite', prices:'Preise', why:'Warum ImmoCheck?',
 'immobilien-abc':'Immobilien ABC', about:'Über uns', contact:'Kontakt', login:'Anmelden', company:'Unternehmen (Direktlink)',
 impressum:'Impressum', agbs:'AGB', datenschutz:'Datenschutz', haftungsausschluss:'Haftungsausschluss',
 widerruf:'Widerruf', avv:'AVV', 'cookie-hinweis':'Cookie-Hinweis'
};
function buildContent(){
 const groups = [
  ['Rechner', calculatorPages],
  ['Mieterabrechnung', ['settlement','hausgeld']],
  ['Inhaltsseiten', ['website','prices','why','immobilien-abc','about','contact','login','company']],
  ['Rechtliche Seiten', Object.keys(S.seoRouteDefaults).filter(key =>
   !calculatorPages.includes(key) && !['admin','settlement','hausgeld','website','prices','why','immobilien-abc','about','contact','login','company'].includes(key))]
 ];
 for(const [label,keys] of groups){
  const group=document.createElement('section');
  group.className='admin-page-group';
  const heading=document.createElement('h3');
  heading.textContent=label;
  group.append(heading);
  for(const key of keys)buildPage(group,key);
  $('contentEditors').append(group);
 }
}
function buildPage(group,route){
 const key=route==='website'?'welcome':route;
 const defaults=S.contentPageDefaults[key];
 const legacyMeta=S.pages.find(([page])=>page===route);
 const page=document.createElement('details');
 page.className='form-card admin-page';
 page.dataset.adminPage=route;
 const summary=document.createElement('summary');
 const title=document.createElement('span');
 title.textContent=pageLabels[route]||route;
 const badge=document.createElement('span');
 badge.className='helper admin-page-noindex';
 badge.textContent='Noindex';
 badge.hidden=true;
 title.append(badge);
 summary.append(title);
 page.append(summary);
 if(defaults)buildPageContent(page,key,defaults);
 if(route==='settlement'){const jump=document.createElement('button');jump.className='button nic-tile-copy';jump.type='button';jump.textContent='Button-Generator öffnen';jump.addEventListener('click',()=>selectTab('buttons'));page.append(jump);}

 const meta=document.createElement('fieldset');
 const legend=document.createElement('legend');
 legend.textContent='Metadaten';
 meta.append(legend);
 if(legacyMeta || defaults){
  const prefix=legacyMeta&&!calculatorPages.includes(route)?'meta-'+route:'content-'+key;
  const useMetaKeys=prefix.startsWith('meta-');
  field(meta,prefix+(useMetaKeys?'-title':'-seoTitle'),'Meta-Titel','text',
   'Titel für das Suchergebnis. Rund 60 Zeichen sind ein Richtwert.').maxLength=200;
  field(meta,prefix+(useMetaKeys?'-description':'-metaDescription'),'Meta-Beschreibung','textarea',
   'Kurze Zusammenfassung für das Suchergebnis. Rund 155 Zeichen sind ein Richtwert.').maxLength=500;
  const preview=document.createElement('div'), searchTitle=document.createElement('strong'), searchText=document.createElement('p');
  preview.className='search-preview';
  searchTitle.id='search-'+route+'-title';
  searchText.id='search-'+route+'-description';
  preview.append(searchTitle,searchText);
  meta.append(preview);
 }

 const row=document.createElement('label'), input=document.createElement('input'), caption=document.createElement('span');
 row.className='admin-page-index';
 input.type='checkbox';
 input.id='seo-index-'+route;
 input.checked=!S.seoRouteDefaults[route];
 input.disabled=route==='login';
 caption.textContent='Von Suchmaschinen ausschließen';
 const hint=document.createElement('p');
 hint.className='helper';
 hint.id=input.id+'-hint';
 hint.textContent=input.disabled?'Für diese Seite ist Noindex dauerhaft gesetzt.':
  'Mit diesem Haken erhält die Seite die Anweisung „Noindex“. Die Änderung wird mit der nächsten Veröffentlichung im HTML und in der Sitemap wirksam.';
 input.setAttribute('aria-describedby',hint.id);
 row.append(caption,input);
 meta.append(row,hint);
 page.append(meta);
 if(route==='website')buildWebsiteFields(page);
 group.append(page);
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
async function uploadContentMedium(file){
 if(file.size>5*1024*1024)throw Error('Dateien dürfen höchstens 5 MB groß sein: '+file.name);
 if(!['image/png','image/jpeg','image/webp','application/pdf'].includes(file.type)&&!((!file.type||file.type==='application/octet-stream')&&/\.(png|jpe?g|webp|pdf)$/i.test(file.name)))throw Error('Nicht unterstütztes Format: '+file.name);
 if(!window.NICAccess?.uploadMedia)throw Error('Für den Medienupload ist die zentrale Admin-Anmeldung erforderlich.');
 const item=await window.NICAccess.uploadMedia(file,crypto.randomUUID());
 mediaLibrary[item.id]=item;renderMediaLibrary();markDirty();return item;
}
function renderMediaLibrary(){
 const list=$('contentMediaList');if(!list)return;list.replaceChildren();
 const search=$('contentMediaSearch'),query=(search?.value||'').trim().toLocaleLowerCase('de');
 const all=Object.values(mediaLibrary),values=all.filter(item=>item.name.toLocaleLowerCase('de').includes(query));
 if(search){search.hidden=!all.length;if(!all.length)search.value='';}
 if(!values.length){const e=document.createElement('p');e.className='helper';e.textContent=all.length?'Keine passenden Dateien gefunden.':'Noch keine Dateien hochgeladen.';list.append(e);}
 for(const item of values){
  const row=document.createElement('div');row.className='content-media-item';
  if(item.type==='image'){const img=document.createElement('img');img.src=S.contentMediaUrl(item,true);img.alt='';img.width=44;img.height=44;img.loading='lazy';img.addEventListener('error',()=>{const hint=document.createElement('span');hint.className='content-media-pdf';hint.textContent='!';hint.title='Bild konnte nicht geladen werden: '+item.name;hint.setAttribute('aria-label',hint.title);img.replaceWith(hint);$('contentMediaStatus').textContent=hint.title;},{once:true});row.append(img);}
  else{const pdf=document.createElement('span');pdf.className='content-media-pdf';pdf.textContent='PDF';pdf.setAttribute('aria-hidden','true');row.append(pdf);}
  const label=document.createElement('span');label.className='content-media-filename';label.textContent=item.name;label.title=item.name;
  const del=document.createElement('button');del.type='button';del.className='content-media-remove';del.title='Datei löschen';del.setAttribute('aria-label','Datei löschen: '+item.name);
  del.innerHTML=S.deleteIcon;
  del.addEventListener('click',()=>{if(!confirm('„'+item.name+'“ aus der Medienbibliothek löschen? Die Datei wird beim Speichern entfernt. Bereits verwendete Stellen müssen dann ebenfalls angepasst werden.'))return;delete mediaLibrary[item.id];renderMediaLibrary();$('contentMediaStatus').textContent='Datei zum Löschen vorgemerkt. Bitte global speichern.';markDirty();updatePreview();});
  row.append(label,del);list.append(row);
 }
 refreshMediaChoices();
}
function refreshMediaChoices(){document.querySelectorAll('[data-content-media-select]').forEach(select=>{const value=select.value;select.replaceChildren();select.append(new Option('Medium auswählen …',''));for(const item of Object.values(mediaLibrary))select.append(new Option((item.type==='pdf'?'PDF · ':'Bild · ')+item.name,item.id));if(mediaLibrary[value])select.value=value;});}
function buildMediaLibraryPanel(){const panel=document.createElement('div');panel.className='form-card content-media-panel';panel.innerHTML='<h3>Medien für Content-Seiten</h3><p class="helper">Bilder und PDFs zentral verwalten oder direkt im jeweiligen Inhalt hochladen.</p><input id="contentMediaFiles" aria-label="Bilder oder PDFs auswählen" type="file" accept="image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf" multiple><p class="helper">PNG, JPG, WebP oder PDF. Dateien bis 5 MB je Datei.</p><input id="contentMediaSearch" type="search" aria-label="Dateinamen suchen" placeholder="Dateinamen suchen …" autocomplete="off" hidden><div id="contentMediaList" class="content-media-list" role="region" aria-label="Medienliste" tabindex="0"></div><p id="contentMediaStatus" class="helper" role="status"></p>'; $('contentEditors').before(panel);$('contentMediaSearch').addEventListener('input',e=>{e.stopPropagation();renderMediaLibrary();$('contentMediaList').scrollTop=0;});$('contentMediaSearch').addEventListener('change',e=>e.stopPropagation());$('contentMediaFiles').addEventListener('change',async e=>{try{for(const file of Array.from(e.target.files||[]))await uploadContentMedium(file);updatePreview();$('contentMediaStatus').textContent='Datei(en) vorbereitet. Bitte anschließend global speichern.';}catch(err){$('contentMediaStatus').textContent=err.message;}finally{e.target.value='';}});}
// Public links and the tile generator use one catalog.
const settlementLinkTargets={
 settlement:{label:'Nebenkostenabrechnung',href:'/nebenkostenabrechnung/'},
 weg:{label:'WEG-Abrechnung hochladen',href:'/nebenkostenabrechnung/?modus=upload'},
 manual:{label:'Manuelle Erfassung',href:'/nebenkostenabrechnung/?modus=manuell'},
 kontakte:{label:'Kontakte',href:'/nebenkostenabrechnung/?modus=manuell&bereich=kontakte'},
 immobilien:{label:'Immobilien',href:'/nebenkostenabrechnung/?modus=manuell&bereich=immobilien'},
 abrechnung:{label:'Abrechnung erstellen',href:'/nebenkostenabrechnung/?modus=upload&bereich=abrechnung'},
 pruefen:{label:'Prüfen + Senden',href:'/nebenkostenabrechnung/?modus=manuell&bereich=pruefen'},
 statistik:{label:'Statistik',href:'/nebenkostenabrechnung/?modus=manuell&bereich=statistik'}
};
// Edit only the source range concerned, not the complete HTML. Ignore raw
// CSS/script/comment text and quoted attributes when identifying real tags.
function contentLinkEdit(source,start,end,target){
 const tokens=source.matchAll(/<!--[\s\S]*?-->|<(?:style|script)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/(?:style|script)\s*>|<\/?[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi);
 const ranges=[],anchors=[],stack=[];
 for(const token of tokens){
  const tag=token[0],at=token.index,until=at+tag.length;
  ranges.push([at,until]);
  if(/^<a(?=[\s>])/i.test(tag))stack.push({at,until,tag});
  else if(/^<\/a\s*>$/i.test(tag)&&stack.length)anchors.push({...stack.pop(),end:until});
 }
 const link=anchors.find(a=>start>=a.at&&start<a.end&&end<=a.end);
 if(link){
  // Match attributes as units, so a literal href inside a quoted attribute
  // is never confused with the actual href.
  const attrs=link.tag.slice(2,-1);
  const fields=[...attrs.matchAll(/\s+([^\s=<>/"']+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>]+))?/g)];
  const hrefs=fields.filter(f=>f[1].toLowerCase()==='href');
  if(hrefs.length>1)throw Error('Dieser Button enthält mehrere href-Attribute. Bitte zuerst korrigieren.');
  const newAttr=' href="'+escapeHtml(target.href)+'"';
  if(hrefs.length){const old=hrefs[0],from=link.at+2+old.index;return {start:from,end:from+old[0].length,markup:newAttr,changed:true};}
  return {start:link.until-1,end:link.until-1,markup:newAttr,changed:true};
 }
 if(stack.some(a=>end>a.at||start>=a.at)||anchors.some(a=>start<a.end&&end>a.at)||ranges.some(([a,b])=>start===end?start>a&&start<b:start<b&&end>a))
  throw Error('Bitte markiere nur Text oder setze den Cursor vollständig in einen vorhandenen Link.');
 const selected=source.slice(start,end);
 if(/[<>]/.test(selected))throw Error('Bitte markiere nur den Text, ohne HTML-Tags.');
 return {start,end,markup:'<a href="'+escapeHtml(target.href)+'">'+(selected||escapeHtml(target.label))+'</a>',changed:false};
}
function addContentLayoutButtons(input){
 const tools=document.createElement('div');tools.className='content-layout-tools';
 const columnRow=document.createElement('div');columnRow.className='content-tool-row content-column-row';
 const title=field(columnRow,input.id+'-layout-title','Abschnittstitel (optional)');title.maxLength=240;
 const columnActions=document.createElement('div');columnActions.className='content-layout-actions content-column-actions';
 const notice=document.createElement('span');notice.className='helper';notice.setAttribute('role','status');
 for(const count of [2,3]){
  const button=document.createElement('button');button.type='button';button.className='button content-layout-button';button.textContent=count+' Spalten';
  button.addEventListener('click',()=>{
   const start=input.selectionStart,end=input.selectionEnd,selected=input.value.slice(start,end),heading=document.createElement('h3');
   heading.textContent=title.value.trim();
   const titleMarkup=heading.textContent?heading.outerHTML+'\n':'',opening='\n<section class="nic-content-section">\n'+titleMarkup+'<div class="nic-content-columns nic-content-columns-'+count+'">\n<div>';
   const markup=opening+(selected||'<p></p>')+'</div>\n'+'<div><p></p></div>\n'.repeat(count-1)+'</div>\n</section>\n';
   if(input.value.length-selected.length+markup.length>input.maxLength){notice.textContent='Der Abschnitt überschreitet das Zeichenlimit.';return;}
   input.setRangeText(markup,start,end,'end');
   const caret=start+opening.length+(selected?selected.length:3);input.focus();input.setSelectionRange(caret,caret);title.value='';
   notice.textContent='Abschnitt mit '+count+' Spalten eingefügt.';input.dispatchEvent(new Event('input',{bubbles:true}));
  });
  columnActions.append(button);
 }
 columnRow.append(columnActions);
 const mediaRow=document.createElement('div');mediaRow.className='content-tool-row content-media-row';
 const select=document.createElement('select');select.className='content-media-select';select.dataset.contentMediaSelect='true';select.setAttribute('aria-label','Medium zum Einfügen auswählen');
 const mediaActions=document.createElement('div');mediaActions.className='content-layout-actions content-media-actions';
 const insert=document.createElement('button');insert.type='button';insert.className='button content-layout-button';insert.textContent='Medium einfügen';
 function applyMedium(item,start=input.selectionStart,end=input.selectionEnd){
  const source=input.value,ref='{{media.'+item.id+'}}';
  const tokens=[...source.matchAll(/<!--[\s\S]*?-->|<(?:style|script)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/(?:style|script)\s*>|<\/?[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)];
  const tag=tokens.find(t=>start>=t.index&&end<=t.index+t[0].length&&start<t.index+t[0].length&&/^<img(?=[\s/>])/i.test(t[0]));
  let markup;
  if(tag){
   if(item.type!=='image')throw Error('Bitte ein Bild für diesen Bildplatzhalter auswählen.');
   const attrs=[...tag[0].slice(4).matchAll(/\s+([^\s=<>/"']+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>]+))?/g)];
   const src=attrs.filter(f=>f[1].toLowerCase()==='src');
   if(src.length!==1)throw Error('Das Bildelement benötigt genau ein src-Attribut.');
   start=tag.index+4+src[0].index;end=start+src[0][0].length;markup=' src="'+ref+'"';
  }else{
   if(tokens.some(t=>start===end?start>t.index&&start<t.index+t[0].length:start<t.index+t[0].length&&end>t.index))throw Error('Bitte den Cursor zwischen HTML-Elemente oder in ein vorhandenes Bildelement setzen.');
   markup=item.type==='image'?'<img class="ic-media" src="'+ref+'" alt="'+escapeHtml(item.name.replace(/\.[^.]+$/,''))+'" loading="lazy">':'<a href="'+ref+'" target="_blank" rel="noopener">PDF ansehen: '+escapeHtml(item.name)+'</a>';
  }
  if(source.length-end+start+markup.length>input.maxLength)throw Error('Der Eintrag überschreitet das Zeichenlimit.');
  input.setRangeText(markup,start,end,'end');input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));notice.textContent=tag?'Bild ersetzt.':item.type==='image'?'Bild eingefügt.':'PDF-Link eingefügt.';
 }
 insert.addEventListener('click',()=>{try{const item=mediaLibrary[select.value];if(!item)throw Error('Bitte zuerst ein Medium auswählen.');applyMedium(item);}catch(err){notice.textContent=err.message;}});
 const upload=document.createElement('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf';upload.hidden=true;
 const uploadButton=document.createElement('button');uploadButton.type='button';uploadButton.className='button content-layout-button';uploadButton.textContent='Datei direkt einfügen';
 let selection;
 uploadButton.onclick=()=>{selection={start:input.selectionStart,end:input.selectionEnd,source:input.value};upload.click();};
 upload.addEventListener('change',async()=>{const file=upload.files[0];if(!file)return;uploadButton.disabled=true;try{const item=await uploadContentMedium(file);if(selection.source!==input.value)throw Error('Inhalt wurde geändert. Bitte das hochgeladene Medium erneut auswählen.');select.value=item.id;applyMedium(item,selection.start,selection.end);}catch(err){notice.textContent=err.message;updatePreview();}finally{upload.value='';uploadButton.disabled=false;}});
 select.addEventListener('change',event=>event.stopPropagation());mediaActions.append(insert,uploadButton,upload);mediaRow.append(select,mediaActions);
 const linkRow=document.createElement('div');linkRow.className='content-tool-row content-link-row';
 const linkSelect=document.createElement('select');linkSelect.className='content-media-select content-link-select';linkSelect.setAttribute('aria-label','Linkziel auswählen');
 linkSelect.append(new Option('Linkziel auswählen …',''));
 for(const [key,target] of Object.entries(settlementLinkTargets))linkSelect.append(new Option(target.label,key));
 const linkActions=document.createElement('div');linkActions.className='content-layout-actions content-link-actions';
 const linkButton=document.createElement('button');linkButton.type='button';linkButton.className='button content-layout-button';linkButton.textContent='Link übernehmen';
 linkButton.addEventListener('click',()=>{
  const target=settlementLinkTargets[linkSelect.value];if(!target||!Object.hasOwn(settlementLinkTargets,linkSelect.value)){notice.textContent='Bitte zuerst ein Linkziel auswählen.';return;}
  try{
   const edit=contentLinkEdit(input.value,input.selectionStart,input.selectionEnd,target);
   if(input.value.length-edit.end+edit.start+edit.markup.length>input.maxLength)throw Error('Der Link überschreitet das Zeichenlimit.');
   input.setRangeText(edit.markup,edit.start,edit.end,'end');input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));
   notice.textContent=edit.changed?'Linkziel aktualisiert.':'Link eingefügt.';
  }catch(error){notice.textContent=error.message;}
 });
 linkSelect.addEventListener('change',event=>event.stopPropagation());linkActions.append(linkButton);linkRow.append(linkSelect,linkActions);
 title.addEventListener('input',event=>event.stopPropagation());
 tools.append(columnRow,mediaRow,linkRow,notice);input.parentElement.before(tools);refreshMediaChoices();
}
function buildPageContent(page,key,defaults){
 const card=document.createElement('fieldset');
 card.className='content-editor-card';
 card.dataset.contentPage=key;
 const legend=document.createElement('legend');
 legend.textContent='Inhalt';
 card.append(legend);
  for(const [name,label,limit,type] of [['headerTitle','Headergrafik – Titel',70,'text'],['headerDescription','Headergrafik – Kurzbeschreibung',90,'textarea']]){
   const input=field(card,'content-'+key+'-'+name,label,type,'Wird ausschließlich im Header angezeigt. Leer lassen = keine Ausgabe.');
   input.maxLength=limit;input.value=defaults[name]||'';
   const counter=document.createElement('span');counter.className='counter';counter.id=input.id+'-count';
   input.parentElement.append(counter);
   input.addEventListener('input',()=>{counter.textContent=input.value.length+' / '+limit+' Zeichen';});
   counter.textContent=input.value.length+' / '+limit+' Zeichen';
   if(type==='textarea')input.parentElement.classList.add('wide');
  }
  const title=field(card,'content-'+key+'-title','Überschrift auf der Seite','text','Überschrift im Inhaltsbereich der Seite.');title.maxLength=240;title.value=defaults.title;
  if(key==='settlement'||key==='hausgeld')field(card,'content-'+key+'-boxTitle','Überschrift der Contentbox','text').maxLength=240;
  const description=field(card,'content-'+key+'-description','Inhalt der Box (HTML möglich)','textarea','Text für den Inhaltsbereich. Du kannst HTML-Absätze, Listen und Links verwenden.');description.maxLength=S.CONTENT_HTML_LIMIT;description.value=defaults.description;description.parentElement.classList.add('wide');description.rows=18;description.spellcheck=false;
  addContentLayoutButtons(description);
  const contentFooter=document.createElement('div');contentFooter.className='nic-content-editor-footer';
  // The generated mobile disclosure exists only on the homepage and the five calculator introductions.
  if(key==='welcome'||calculatorPages.includes(key)){
   const mobileLabel=document.createElement('label');mobileLabel.className='nic-content-mobile-read-more';
   const mobileReadMore=document.createElement('input');mobileReadMore.type='checkbox';mobileReadMore.id='content-'+key+'-mobileReadMore';mobileReadMore.checked=true;
   mobileLabel.append(mobileReadMore,document.createTextNode('Weiterlesen mobil'));
   contentFooter.append(mobileLabel);
  }
  const contentCounter=document.createElement('span');contentCounter.className='counter';contentCounter.dataset.contentCounter=key;
  contentFooter.append(contentCounter);description.parentElement.append(contentFooter);
  description.addEventListener('input',()=>{contentCounter.textContent=description.value.length+' / '+S.CONTENT_HTML_LIMIT+' Zeichen';});
  const bodyPreview=document.createElement('div');
  bodyPreview.className='legal-html-preview';
  bodyPreview.id='content-'+key+'-body-preview';
  card.append(Object.assign(document.createElement('strong'),{textContent:'Textvorschau'}),bodyPreview);
  page.append(card);
}
function buildButtonGenerator(parent){
 const card=document.createElement('section');card.className='form-card nic-tile-code-card nic-button-generator';card.dataset.buttonGenerator='';
 const intro=document.createElement('p');intro.className='helper';intro.textContent='Gestalte bis zu vier Kachel-Buttons im bestehenden ImmoCheck-Standard. Kopiere den fertigen HTML-Code in eine beliebige Inhaltsbox. Änderungen hier werden nicht automatisch veröffentlicht.';
 const layout=document.createElement('div');layout.className='nic-generator-layout';
 function selectField(parent,id,label,options){
  const wrap=document.createElement('div');wrap.className='admin-field';
  const lab=document.createElement('label');lab.htmlFor=id;lab.textContent=label;
  const input=document.createElement('select');input.id=id;
  for(const [value,title] of options)input.append(new Option(title,String(value)));
  wrap.append(lab,input);parent.append(wrap);return input;
 }
 const count=selectField(layout,'generatorCount','Anzahl Buttons',Array.from({length:4},(_,i)=>[i+1,i+1]));count.value='2';
 const rows=selectField(layout,'generatorRows','Anzahl Zeilen',[[1,'1'],[2,'2']]);
 const gap=field(layout,'generatorGap','Button-Abstand (px)','number');gap.min=0;gap.max=80;gap.step=1;gap.value='16';
 const editors=document.createElement('div');editors.className='nic-generator-editors';
 const previewTitle=document.createElement('h3');previewTitle.textContent='Vorschau';
 const device=selectField(layout,'generatorDevice','Vorschau', [['desktop','Desktop / Tablet'],['mobile','Mobil']]);
 const preview=document.createElement('div');preview.className='nic-tile-code-preview nic-copy-tile-grid nic-generator-grid';preview.setAttribute('aria-label','Vorschau der Buttons');
 const previewStyles=document.createElement('style');previewStyles.dataset.generatorPreview='';
 const codeBox=document.createElement('details');codeBox.className='nic-generator-code';codeBox.open=false;
 const summary=document.createElement('summary');summary.textContent='HTML- und CSS-Code anzeigen';codeBox.append(summary);
 const code=document.createElement('textarea');code.id='generatorCode';code.readOnly=true;code.rows=18;code.spellcheck=false;code.setAttribute('aria-label','Kopierbarer Kachel-Code');codeBox.append(code);
 const copy=document.createElement('button');copy.type='button';copy.className='button nic-tile-copy';copy.textContent='Kachel-Code kopieren';
 const copyStatus=document.createElement('p');copyStatus.className='helper';copyStatus.setAttribute('role','status');
 copy.addEventListener('click',async()=>{if(copy.disabled)return;let copied=false;try{await navigator.clipboard.writeText(code.value);copied=true;}catch{codeBox.open=true;code.focus();code.select();code.setSelectionRange(0,code.value.length);try{copied=document.execCommand('copy');}catch{}}copyStatus.textContent=copied?'Kachel-Code kopiert.':'Der Code ist markiert. Wähle „Kopieren“ im Auswahlmenü.';});
 preview.addEventListener('click',event=>{if(event.target.closest('a'))event.preventDefault();});
 // The configurator is a copying tool, not a website settings form.
 for(const type of ['input','change'])card.addEventListener(type,event=>event.stopPropagation());
 card.append(intro,layout,editors,previewTitle,preview,previewStyles,codeBox,copy,copyStatus);parent.append(card);
 const tiles={
  settlement:{title:'Nebenkostenabrechnung',description:'Betriebskosten erfassen und versenden',href:settlementLinkTargets.settlement.href,icon:'<path d="M6 2h9l4 4v16H5V2Z"/><path d="M14 2v5h5M8 12h8M8 16h8"/>'},
  weg:{title:'WEG-Abrechnung hochladen',description:'Fertige Jahresabrechnung automatisch einlesen',href:settlementLinkTargets.weg.href,icon:'<path d="M6 2h9l4 4v16H5V2Z"/><path d="M14 2v5h5M12 19v-8m-3 3 3-3 3 3"/>'},
  manual:{title:'Manuelle Erfassung',description:'Betriebskosten selbst eintragen',href:settlementLinkTargets.manual.href,icon:'<path d="M12 20h9"/><path d="m16 4 4 4-12 12-4 1 1-4L17 5a2.12 2.12 0 0 1 3 3"/>'},
  kontakte:{title:'Kontakte',description:'Vermieter, Mieter und Verwalter verwalten',href:settlementLinkTargets.kontakte.href,icon:'<path d="M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2Z"/>'},
  immobilien:{title:'Immobilien',description:'Objekte und Einheiten verwalten',href:settlementLinkTargets.immobilien.href,icon:'<path d="m3 10 9-7 9 7v11H3Z"/><path d="M9 21v-8h6v8"/>'},
  abrechnung:{title:'Abrechnung erstellen',description:'Nebenkosten erfassen und abrechnen',href:settlementLinkTargets.abrechnung.href,icon:'<path d="M13 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M7 7h6M7 11h5M7 15h2"/><path d="m12 18 7-7 3 3-7 7-4 1Z"/>'},
  pruefen:{title:'Prüfen + Senden',description:'Gespeicherte Abrechnungen ansehen',href:settlementLinkTargets.pruefen.href,icon:'<path d="M11 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5M7 9l2 2 4-4"/><path d="m11 15 11-4-4 11-3-5-4-2Zm4 2 7-6"/>'},
  statistik:{title:'Statistik',description:'Wirtschaftlichkeit der Immobilien prüfen',href:settlementLinkTargets.statistik.href,icon:'<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>'}
 };

 const iconCatalog={none:{label:'Kein Icon',path:''}};
 for(const [key,tile] of Object.entries(tiles))iconCatalog[key]={label:tile.title,path:tile.icon};
 // Paths from the standard calculator navigation; circle/rect/ellipse
 // outlines are expressed as PATH so the HTML sanitizer preserves them.
 Object.assign(iconCatalog,{
  budget:{label:'Budgetrechner',path:'<path d="M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM7 7h10M8 11h1m3 0h1m3 0h1M8 15h1m3 0h1m3 0h1M8 19h1m3 0h1m3 0h1"/>'},
  own:{label:'Eigenheim',path:'<path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/>'},
  finance:{label:'Finanzierung / Kosten',path:'<path d="M20 5a8 3 0 1 1-16 0 8 3 0 1 1 16 0ZM4 5v6c0 4 16 4 16 0V5M4 11v6c0 4 16 4 16 0v-6"/>'},
  flip:{label:'Fix & Flip',path:'<path d="M20 7a8 8 0 0 0-14-2L3 8m0-5v5h5M4 17a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/>'}
 });
 const destinations={...settlementLinkTargets,
  start:{label:'Startseite',href:S.ROOT.pathname},budget:{label:'Budgetrechner',href:'/budget/'},own:{label:'Eigenheim',href:'/eigennutzung/'},rent:{label:'Vermietung',href:'/vermietung/'},flip:{label:'Fix & Flip',href:'/fix-flip/'},finance:{label:'Finanzierung',href:'/finanzierungsrechner/'},prices:{label:'Preise',href:'/preise/'},why:{label:'Warum ImmoCheck?',href:'/warum-immocheck/'},abc:{label:'Immobilien ABC',href:'/immobilien-abc/'},about:{label:'Über uns',href:'/ueber-uns/'},contact:{label:'Kontakt',href:'/kontakt/'},login:{label:'Anmelden',href:'/anmelden/'}};
 const targetGroups=[
  ['Nebenkostenabrechnung',Object.keys(settlementLinkTargets)],
  ['Immobilienrechner',['budget','own','rent','flip','finance']],
  ['Weitere Seiten',['start','prices','why','abc','about','contact','login']]
 ];
 const cards=[];
 const defaultKeys=['weg','manual','kontakte','immobilien'];
 function svg(path){return path?'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>':'';}
 for(let i=0;i<4;i++){
  const box=document.createElement('details');box.className='nic-generator-editor';box.open=i===0;box.dataset.generatorButton=String(i+1);
  const titleSummary=document.createElement('summary');box.append(titleSummary);
  const fields=document.createElement('div');fields.className='nic-generator-fields';box.append(fields);
  const title=field(fields,'generatorTitle'+(i+1),'Titel','text');title.maxLength=120;
  const description=field(fields,'generatorDescription'+(i+1),'Untertitel (optional)','text');description.maxLength=240;
  const icon=selectField(fields,'generatorIcon'+(i+1),'Standard-Icon',Object.entries(iconCatalog).map(([key,v])=>[key,v.label]));
  const iconField=icon.parentElement,iconControl=document.createElement('div');iconControl.className='nic-generator-icon-control';icon.before(iconControl);iconControl.append(icon);
  icon.dataset.nicDropdownStyle='icon-list';
  for(const option of icon.options)option.dataset.nicIconPaths=JSON.stringify([...iconCatalog[option.value].path.matchAll(/<path d="([^"]+)"/g)].map(match=>match[1]));
  const iconPreview=document.createElement('span');iconPreview.className='nic-generator-icon-preview';iconPreview.setAttribute('aria-hidden','true');iconControl.append(iconPreview);
  fields.append(iconField,title.parentElement,description.parentElement);
  const links=document.createElement('div');links.className='nic-generator-links nic-tile-code-links';fields.append(links);
  const target=selectField(links,'generatorTarget'+(i+1),'Linkziel',[]);
  for(const [caption,keys] of targetGroups){
   const group=document.createElement('optgroup');group.label=caption;
   for(const key of keys)group.append(new Option(destinations[key].label,key));
   target.append(group);
  }
  target.append(new Option('Eigenes Linkziel','custom'));
  const href=field(links,'generatorHref'+(i+1),'Link (href)','text','Interner Pfad oder vollständige HTTPS-Adresse.');href.maxLength=2000;
  const hrefField=href.parentElement;hrefField.id='generatorCustomLink'+(i+1);target.setAttribute('aria-controls',hrefField.id);
  const preset=tiles[defaultKeys[i]];title.value=preset.title;description.value=preset.description;icon.value=defaultKeys[i];target.value=defaultKeys[i];
  let previousTarget=target.value,customInitialized=false;
  target.addEventListener('change',()=>{
   if(target.value==='custom'&&!customInitialized){href.value=destinations[previousTarget]?.href||'';customInitialized=true;}
   previousTarget=target.value;render();
  });
  href.addEventListener('input',render);
  for(const control of [title,description,icon])control.addEventListener('input',render);
  cards.push({box,titleSummary,title,description,icon,iconPreview,target,href});editors.append(box);
 }
 function safeLink(text){
  const value=text.trim();
  if(!value||/[\u0000-\u0020\\]/.test(value)||!(value.startsWith('/')&&!value.startsWith('//')||value.startsWith('https://')))return null;
  try{const parsed=new URL(value,S.ROOT);return !parsed.username&&!parsed.password&&['http:','https:'].includes(parsed.protocol)?value:null;}catch(_){return null;}
 }
 function rowCounts(n,r){const base=Math.floor(n/r),extra=n%r;return Array.from({length:r},(_,i)=>base+(i<extra?1:0));}
 function syncRows(){const previous=Number(rows.value)||1,n=Number(count.value);rows.replaceChildren();for(let i=1;i<=n;i++)rows.append(new Option(String(i),String(i)));rows.value=String(Math.min(previous,n));}
 function styles(space){return '<style>\n.nic-generator-group.nic-gap-'+space+'{display:grid;grid-template-columns:minmax(0,1fr)!important;gap:'+space+'px!important;min-width:0}\n.nic-generator-grid.nic-gap-'+space+'{display:grid;gap:'+space+'px!important;min-width:0}\n.nic-generator-grid > .nic-copy-tile{display:grid;grid-template-rows:auto auto auto;justify-items:center;align-content:center;align-items:center;min-width:0;min-height:78px;box-sizing:border-box;container-type:inline-size;padding:12px 8px;border:1px solid #dce8e2;border-radius:var(--nic-menu-radius,16px);background:linear-gradient(#fff,#faf7f1);color:#172e2b!important;font-family:var(--nic-body-font-family,system-ui,sans-serif);text-align:center;text-decoration:none!important;box-shadow:0 2px 4px #33230d12;transition:border-color .16s ease}\n.nic-generator-grid > .nic-copy-tile:hover{border-color:var(--nic-green-bg,#075c55)}\n.nic-generator-grid > .nic-copy-tile:focus-visible{outline:3px solid var(--nic-green-bg,#075c55);outline-offset:3px}\n.nic-generator-grid > .nic-copy-tile svg{grid-row:1;width:28px;height:28px;margin:0 0 7px;fill:none;stroke:#075c55;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}\n.nic-generator-grid > .nic-copy-tile > .nic-copy-tile__title{grid-row:2;display:block;min-width:0;width:100%;overflow-wrap:anywhere;font-size:var(--nic-body-font-size,18px)!important;font-size:min(var(--nic-body-font-size,18px),5.6cqi)!important;font-weight:700;line-height:1.2;letter-spacing:-.025em;color:#172e2b!important}\n.nic-generator-grid > .nic-copy-tile > .nic-copy-tile__description{grid-row:3;display:block;width:100%;margin-top:8px;font-size:var(--nic-subtext-font-size,14px)!important;font-weight:400;line-height:1.3;color:#425b62!important}\n.nic-generator-grid.nic-row-1{grid-template-columns:minmax(0,1fr)!important}\n.nic-generator-grid.nic-row-2{grid-template-columns:repeat(2,minmax(0,1fr))!important}\n.nic-generator-grid.nic-row-3{grid-template-columns:repeat(3,minmax(0,1fr))!important}\n.nic-generator-grid.nic-row-4{grid-template-columns:repeat(4,minmax(0,1fr))!important}\n.nic-generator-grid > a.nic-copy-tile.nic-no-icon{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto!important}.nic-generator-grid > a.nic-copy-tile.nic-no-icon > .nic-copy-tile__title{grid-area:1/1/2/2!important;padding:0!important}.nic-generator-grid > a.nic-copy-tile.nic-no-icon > .nic-copy-tile__description{grid-area:2/1/3/2!important}\n@media(orientation:portrait){.nic-generator-grid > a.nic-copy-tile:not(.nic-no-icon){grid-template-columns:minmax(0,1fr) 20px minmax(0,max-content) minmax(0,1fr)!important;grid-template-rows:auto auto!important;align-items:center}.nic-generator-grid > a.nic-copy-tile:not(.nic-no-icon) > svg{grid-area:1/2!important;width:20px!important;height:20px!important;margin:0!important}.nic-generator-grid > a.nic-copy-tile:not(.nic-no-icon) > .nic-copy-tile__title{grid-area:1/3!important;width:auto!important;min-width:0;max-width:100%;box-sizing:border-box;padding-inline-start:9px;overflow-wrap:anywhere}.nic-generator-grid > a.nic-copy-tile:not(.nic-no-icon) > .nic-copy-tile__description{grid-area:2/1/3/-1!important}}\n@media(max-width:700px){.nic-generator-grid.nic-gap-'+space+'{grid-template-columns:minmax(0,1fr)!important}}\n@media(orientation:landscape) and (max-width:1023px) and (max-height:500px){.nic-generator-grid > .nic-copy-tile:only-child{grid-column:1 / -1}}\n</style>';}

 function markup(item){return '<a class="nic-copy-tile'+(item.icon?'':' nic-no-icon')+'" href="'+escapeHtml(item.href)+'" aria-label="'+escapeHtml(item.title+(item.description?': '+item.description:''))+'">'+(item.icon?'\n  '+svg(item.icon):'')+'\n  <strong class="nic-copy-tile__title">'+escapeHtml(item.title)+'</strong>'+(item.description?'\n  <small class="nic-copy-tile__description">'+escapeHtml(item.description)+'</small>':'')+'\n</a>';}
 function render(){
  const n=Number(count.value),r=Number(rows.value)||1,rawGap=Number(gap.value),space=Math.round(Math.max(0,Math.min(80,rawGap||0))),distribution=rowCounts(n,r);
  const items=cards.map((c,i)=>{
   c.box.hidden=i>=n;
   c.titleSummary.textContent='Button '+(i+1)+(c.title.value.trim()?' · '+c.title.value.trim():'');
   const icon=iconCatalog[c.icon.value]?.path||'';c.iconPreview.innerHTML=svg(icon);c.iconPreview.hidden=!icon;
   const custom=c.target.value==='custom';
   c.href.parentElement.hidden=!custom;c.href.disabled=!custom;
   const href=safeLink(custom?c.href.value:destinations[c.target.value]?.href||''),title=c.title.value.trim();
   c.href.setAttribute('aria-invalid',String(i<n&&custom&&!href));c.title.setAttribute('aria-invalid',String(i<n&&!title));
   return {title,description:c.description.value.trim(),href,icon};
  }).slice(0,n);
  const valid=items.every(item=>item.href&&item.title)&&gap.value!==''&&Number.isInteger(rawGap)&&rawGap>=0&&rawGap<=80;
  copy.disabled=!valid;copyStatus.textContent=valid?'':'Bitte Titel, gültige Linkziele und einen Abstand von 0 bis 80 px eintragen.';
  const groupClass='nic-generator-group nic-gap-'+space;
  const css=styles(space);
  previewStyles.textContent=css.replace(/^<style>\n|\n<\/style>$/g,'');
  preview.className='nic-tile-code-preview '+groupClass+(device.value==='mobile'?' nic-generator-preview-mobile':'');
  let offset=0;const html=distribution.map(inRow=>{const children=items.slice(offset,offset+inRow).map((item,i)=>markup({...item,title:item.title||'Button '+(offset+i+1),href:item.href||'#'}));offset+=inRow;return '<div class="nic-copy-tile-grid nic-generator-grid nic-row-'+inRow+' nic-gap-'+space+'">\n'+children.join('\n')+'\n</div>';}).join('\n');
  preview.innerHTML=html;code.value=valid?css+'\n\n<div class="'+groupClass+'">\n'+html+'\n</div>':'';
 }
 count.addEventListener('change',()=>{syncRows();render();});rows.addEventListener('change',render);gap.addEventListener('input',render);device.addEventListener('change',render);
 syncRows();render();
}
function buildWebsiteFields(page){
 const grid=document.createElement('fieldset');
 const legend=document.createElement('legend');
 legend.textContent='Google-Tag';
 grid.append(legend);
 const tag=field(grid,'meta-website-googleTag','Google-Tag-ID','text',
  'Optional. Für eine gemeinsame Gesamtauswertung denselben GA4-Datenstream verwenden.');
 tag.pattern='(G|GT)-[A-Za-z0-9]{4,30}';
 tag.maxLength=40;
 tag.placeholder='G-XXXXXXXXXX';
 tag.title='Google-Tag-ID mit G- oder GT- eintragen, keinen Script-Code.';
 page.append(grid);
}
function updateContentPreview(s){
 for(const key of Object.keys(S.contentPageDefaults)){
  document.querySelector('[data-content-counter="'+key+'"]').textContent=
   $('content-'+key+'-description').value.length+' / '+S.CONTENT_HTML_LIMIT+' Zeichen';
  $('content-'+key+'-body-preview').replaceChildren(S.contentFragment(s.content[key].description,s,{adminPreview:true}));
 }
 for(const route of Object.keys(S.seoRouteDefaults)){
  const index=$('seo-index-'+route);
  if(!index)continue;
  index.closest('details').querySelector('.admin-page-noindex').hidden=!index.checked;
  if(!$('search-'+route+'-title'))continue;
  const meta=S.pageMeta(s,route);
  $('search-'+route+'-title').textContent=meta.title;
  $('search-'+route+'-description').textContent=meta.description;
 }
}
function build(){
 buildContent();
 buildButtonGenerator($('buttonGenerator'));
 buildMediaLibraryPanel();
 buildLegal();
 for(const [key,title] of [['websiteLogo','Webseiten-Logo'],['favicon','Favicon'],['appleTouchIcon','Apple Touch Icon'],['sharing','Vorschaubild beim Teilen']]){const target=$(key==='sharing'?'sharingText':key+'File').closest(key==='sharing'?'.form-card':'div');field(target,'alt-'+key,'Alt-Text: '+title,'text',key==='favicon'||key==='appleTouchIcon'?'Bildbeschreibung für die Vorschau. Browser- und Home-Bildschirm-Icons besitzen kein HTML-Alt-Attribut.':'Beschreibe kurz den Bildinhalt für Screenreader und unterstützte Link-Vorschauen.').maxLength=300;}

 S.companyFields.forEach(([k,label],i)=>{const type=k==='email'?'email':['additional','disputeResolution','editorialAddress','professionalRules','authority'].includes(k)?'textarea':'text';const input=field($(i<11?'companyCore':'companyExtra'),'company-'+k,label,type,k==='website'?'Domain oder vollständige Internetadresse. Das Header-Logo öffnet diese Adresse. Ohne Eintrag führt es zur Startseite.':'');if(k==='website'){input.placeholder='www.beispiel.de';input.addEventListener('change',()=>{const value=S.websiteUrl(input.value);if(input.value.trim()&&!value)input.setCustomValidity('Bitte eine gültige Internetadresse eintragen.');else input.setCustomValidity('');});input.addEventListener('input',()=>input.setCustomValidity(''));}});
 const fontDiv=document.createElement('div');fontDiv.className='admin-field';const label=document.createElement('label');label.htmlFor='layout-font';label.textContent='Schriftfamilie';const select=document.createElement('select');select.id='layout-font';
 for(const [value,title] of [['system','Systemschrift'],['arial','Arial'],['verdana','Verdana'],['georgia','Georgia'],['trebuchet','Trebuchet MS']]){const o=document.createElement('option');o.value=value;o.textContent=title;select.append(o);}fontDiv.append(label,select);$('typeFields').append(fontDiv);
 for(const [k,title] of [['bodySize','Grundschriftgröße'],['subtextSize','Untertexte'],['hintSize','Hinweistexte'],['h1','H1 – Hauptüberschrift'],['h2','H2 – Abschnitt'],['h3','H3 – Unterabschnitt'],['h4','H4 – Detailüberschrift']]){const x=field($('typeFields'),'layout-'+k,title+' (px)','number');x.min=10;x.max=72;x.step=1;}
 const radius=field($('styleFields'),'layout-cornerRadius','Eckenradius (px)','number','Bisheriger Kartenradius: 22 px.');radius.min=0;radius.max=40;radius.step=1;
 for(const [key,label,value] of [['expandBackground','Hintergrundfarbe der Plusfläche','#FDE68A'],['expandBorder','Farbe der Umrandung','#FDE68A']]){const input=field($('styleFields'),'layout-'+key,label,'text');input.pattern='#[0-9A-Fa-f]{6}';input.maxLength=7;input.placeholder=value;input.title='HEX-Code mit # und sechs Zeichen, z. B. #FDE68A';const wrap=document.createElement('div');wrap.className='color-control';input.replaceWith(wrap);const picker=document.createElement('input');picker.type='color';picker.id='color-'+key;picker.setAttribute('aria-label',label+' auswählen');wrap.append(picker,input);picker.addEventListener('input',()=>{input.value=picker.value.toUpperCase();updatePreview();markDirty();});input.addEventListener('input',()=>{if(/^#[0-9a-f]{6}$/i.test(input.value))picker.value=input.value;});}
 const glyph=field($('styleFields'),'layout-expandGlyphSize','Größe des Pluszeichens (px)','number','8–24 px.');glyph.min=8;glyph.max=24;glyph.step=0.1;
 const padding=field($('styleFields'),'layout-expandPadding','Abstand des Pluszeichens zum Rand (px)','number','Innenabstand je Seite: 0–6 px.');padding.min=0;padding.max=6;padding.step=1;
 for(const [key,label,value] of [['footerExpandBackground','Hintergrundfarbe der Plusfläche','#EDF3FF'],['footerExpandBorder','Farbe der Umrandung','#C7D8FF'],['footerExpandInk','Farbe des Pluszeichens','#2563EB']]){const input=field($('footerStyleFields'),'layout-'+key,label,'text');input.pattern='#[0-9A-Fa-f]{6}';input.maxLength=7;input.placeholder=value;input.title='HEX-Code mit # und sechs Zeichen, z. B. #2563EB';const wrap=document.createElement('div');wrap.className='color-control';input.replaceWith(wrap);const picker=document.createElement('input');picker.type='color';picker.id='color-'+key;picker.setAttribute('aria-label',label+' auswählen');wrap.append(picker,input);picker.addEventListener('input',()=>{input.value=picker.value.toUpperCase();updatePreview();markDirty();});input.addEventListener('input',()=>{if(/^#[0-9a-f]{6}$/i.test(input.value))picker.value=input.value;});}
 const footerGlyph=field($('footerStyleFields'),'layout-footerExpandGlyphSize','Größe des Pluszeichens (px)','number','8–32 px; mindestens Footer-Grundschriftgröße.');footerGlyph.min=8;footerGlyph.max=32;footerGlyph.step=1;
 const footerPadding=field($('footerStyleFields'),'layout-footerExpandPadding','Abstand des Pluszeichens zum Rand (px)','number','Innenabstand je Seite: 0–3 px.');footerPadding.min=0;footerPadding.max=3;footerPadding.step=1;
 for(const [k,title] of [['background','Container-Hintergrund'],['outerBackground','Äußerer Seitenhintergrund'],['text','Text'],['greenBackground','Grün – Hintergrund (Buttons und Footer)'],['greenText','Grün – Textfarbe (AUTO oder HEX)'],['buttonBackground','Schwarz – Hintergrund (PDF, Teilen, Download)'],['buttonText','Schwarz – Textfarbe (AUTO oder HEX)'],['redBackground','Rot – Hintergrund (Neu berechnen, X)'],['redText','Rot – Textfarbe (AUTO oder HEX)'],['highlightBackground','Highlight-Farbe – Neutral (Gelb)'],['highlightGoodBackground','Highlight-Farbe – Sehr gut (Grün)'],['highlightWarningBackground','Highlight-Farbe – Warnungen (Rot)']]){
  const input=field($('colorFields'),'layout-'+k,title,'text');input.pattern=k.endsWith('Text')?'(AUTO|#[0-9A-Fa-f]{6})':'#[0-9A-Fa-f]{6}';input.maxLength=7;input.placeholder=k.endsWith('Text')?'AUTO oder #FFFFFF':'#000000';input.title='HEX-Code mit # und sechs Zeichen, z. B. #0F172A';const wrap=document.createElement('div');wrap.className='color-control';input.replaceWith(wrap);const picker=document.createElement('input');picker.type='color';picker.id='color-'+k;picker.setAttribute('aria-label',title+' auswählen');wrap.append(picker,input);picker.addEventListener('input',()=>{input.value=picker.value.toUpperCase();updatePreview();markDirty();});input.addEventListener('input',()=>{if(/^#[0-9a-f]{6}$/i.test(input.value))picker.value=input.value;});
 }
 S.portals.forEach(([k,label])=>{const input=field($('socialFields'),'social-'+k,label,'url','Vollständige Profiladresse mit https://');input.placeholder='https://';input.pattern='https?://.+';input.title='Bitte eine vollständige Adresse mit https:// oder http:// eintragen.';input.maxLength=2000;});
}
const mailAccessEntries=[
 ['module','E-Mail-Versand'],
 ['central','Zentraler E-Mail-Versand'],
 ['account','Eigenes E-Mail-Konto verbinden']
];
function renderMailAccess(rules){
 const container=$('mailAccessControls');
 const header=document.createElement('div');
 header.className='content-section-header';
 header.innerHTML='<strong>Art</strong><strong>Anzeigen</strong><strong>Nur Nutzer</strong>';
 container.replaceChildren(header);
 for(const [key,label] of mailAccessEntries){
  const row=document.createElement('div');
  row.className='content-section-row';
  const name=document.createElement('span');
  name.textContent=label;
  const visible=document.createElement('input'),users=document.createElement('input');
  visible.type=users.type='checkbox';
  visible.id='mail-visible-'+key;
  users.id='mail-users-'+key;
  visible.setAttribute('aria-label',label+' · Anzeigen');
  users.setAttribute('aria-label',label+' · Nur Nutzer');
  const mode=rules?.[key]??'users';
  visible.checked=mode!=='hidden';
  users.checked=mode==='users';
  users.disabled=!visible.checked;
  visible.addEventListener('change',()=>{users.disabled=!visible.checked;});
  row.append(name,visible,users);
  container.append(row);
 }
}
function paymentCheckbox(key,title){const input=document.createElement('input');input.type='checkbox';input.id='content-paid-'+key;input.setAttribute('aria-label',title+': kostenpflichtig');return input;}
async function buildContentSectionControls(){const response=await fetch(new URL('/content-sections.json',S.ROOT),{cache:'no-store'});if(!response.ok)throw new Error('Die Liste der H2-Boxen konnte nicht geladen werden.');contentSectionCatalog=await response.json();const root=$('contentSectionControls');root.replaceChildren();const header=document.createElement('div');header.className='content-section-header';header.innerHTML='<strong>Inhalte</strong><strong>Anzeigen</strong><strong>Nur Nutzer</strong><strong>Kosten&shy;pflichtig</strong>';root.append(header);let group='';for(const item of contentSectionCatalog){if(item.calculator!==group){group=item.calculator;const title=document.createElement('h5');title.className='content-section-group';title.textContent=item.calculatorLabel;root.append(title);}const row=document.createElement('div');row.className='content-section-row';row.dataset.contentKey=item.key;const label=document.createElement('span');label.lang='de';label.textContent=item.title.replace(/^\s*\d+\.\s*/, '').replace('Haushaltsinformationen','Haushalts\u00adinfor\u00adma\u00adtionen');const visible=document.createElement('input');visible.type='checkbox';visible.id='content-visible-'+item.key;visible.setAttribute('aria-label',item.title+': anzeigen');visible.checked=true;const guest=document.createElement('input');guest.type='checkbox';guest.id='content-guest-'+item.key;guest.setAttribute('aria-label',item.title+': nur für Nutzer');guest.checked=false;row.append(label,visible,guest,paymentCheckbox(item.key,item.title));root.append(row);}const title=document.createElement('h5');title.className='content-section-group';title.textContent='Nebenkostenabrechnung';root.append(title);for(const [group,items] of [["Allgemeiner Zugang",[["module","Gesamter Bereich (Inhaltsseite)"],["app","Mieter-App"]]],["Hauptmenü",[["contacts","Kontakte"],["properties","Immobilien"],["billing","Abrechnung erstellen"],["reports","Prüfen"],["sending","Senden"],["statistics","Statistik"]]],["Objekte und Einheiten",[["objects","Objekte"],["units","Einheiten"],["objectHeating","Heizung & Warmwasser – Objekt"],["unitHeating","Heizung & Warmwasser – Einheit"],["objectMeters","Objektzähler"],["unitMeters","Einheitenzähler"],["objectFinancing","Finanzierung – Objekt"],["unitFinancing","Finanzierung – Einheit"],["objectWg","WG – Objekt"],["unitWg","WG – Einheit"]]],["Mietverhältnisse",[["subtenants","Untermieter"],["subtenantConditions","Untermieterkonditionen"]]],["Abrechnung erstellen",[["step1","1 · Beleg und Datenimport"],["step2","2 · Stammdaten zuordnen"],["step3","3 · Nebenkosten erfassen"],["step4","4 · Vorauszahlungen abgleichen"],["step5","5 · Prüfen + Senden"],["import","Daten importieren"],["manual","Manuell erfassen"]]],["Prüfen und Senden",[["edit","Ändern"],["view","Anschauen"],["print","Drucken"],["download","Herunterladen"],["share","Verschicken"],["markSent","Als versendet markieren"],["settings","Einstellungen"]]]]){const heading=document.createElement("h5");heading.className="content-section-group";heading.textContent=group;root.append(heading);for(const [key,name] of items){const row=document.createElement('div');row.className='content-section-row';const label=document.createElement('span');label.lang='de';label.textContent=name;const visible=document.createElement('input');visible.type='checkbox';visible.id='access-settlement-visible-'+key;visible.checked=true;visible.setAttribute('aria-label',name+': anzeigen');const users=document.createElement('input');users.type='checkbox';users.id='access-settlement-users-'+key;users.setAttribute('aria-label',name+': nur für Nutzer');visible.addEventListener('change',()=>{users.disabled=!visible.checked;if(!visible.checked)users.checked=false;});row.append(label,visible,users,paymentCheckbox('settlement.'+key,name));root.append(row);}}const note=document.createElement('p');note.className='helper';note.textContent='Der gesamte Bereich und die App haben Vorrang. Deaktivierte App-Funktionen bleiben sichtbar und sind nicht bedienbar. Nur Nutzer erfordert eine Anmeldung, auch im Demo-Modus. Angemeldete Demo-Nutzer unterliegen diesen Regeln; Administratoren können alle Funktionen in ihrer isolierten Demo- und Testumgebung testen.';root.after(note);}
const navigationLabels={budget:'Budgetrechner',own:'Eigenheim',rent:'Vermietung',flip:'Fix und Flip',finance:'Finanzierung & Restschuld',settlement:'Mieterabrechnung',settlementApp:'Mieter-App',dropdown:'Rechner-Dropdown'};
const navigationSectionTitles={header:'Header-Bildbereich',dropdown:'Rechner-Dropdown'};
function buildNavigationControls(){
 const root=$('nicNavigationVisibilityFields');if(!root)return;
 root.classList.add('nic-navigation-admin-fields');root.replaceChildren();
 for(const section of S.navigationSections){
  let target=root;
  if(section==='dropdown'){
   const details=document.createElement('details');details.className='nic-navigation-admin-dropdown';
   const summary=document.createElement('summary');summary.className='nic-navigation-admin-group';const title=document.createElement('h4');title.textContent=navigationSectionTitles[section];summary.append(title);details.append(summary);
   target=document.createElement('div');target.className='nic-navigation-admin-table';details.append(target);root.append(details);
  }else{
   const title=document.createElement('h4');title.className='nic-navigation-admin-group';title.textContent=navigationSectionTitles[section];root.append(title);
  }
  const header=document.createElement('div');header.className='nic-navigation-admin-row nic-navigation-admin-head';
  for(const label of ['Menüelement','Mobil','Desktop / Rest']){
   const cell=document.createElement('strong');cell.textContent=label;header.append(cell);
  }
  target.append(header);
  for(const key of section==='dropdown'?S.navigationPages:S.navigationItems){
   const row=document.createElement('div');row.className='nic-navigation-admin-row';
   const name=document.createElement('span');name.textContent=section==='dropdown'?(pageLabels[key]||navigationLabels[key]||key):navigationLabels[key];row.append(name);
   for(const screen of ['mobile','desktop']){
    const box=document.createElement('input');box.type='checkbox';box.id='nic-navigation-'+section+'-'+screen+'-'+key;
    box.setAttribute('aria-label',navigationSectionTitles[section]+' · '+name.textContent+' · '+(screen==='mobile'?'Mobil':'Desktop / Rest'));
    box.checked=true;row.append(box);
   }
   target.append(row);
  }
  if(section==='dropdown'){
   const row=document.createElement('div');row.className='nic-navigation-admin-row';row.append(document.createTextNode('Alle Seiten'));
   for(const screen of ['mobile','desktop']){
    const boxes=S.navigationPages.map(key=>$('nic-navigation-dropdown-'+screen+'-'+key));
    const all=document.createElement('input');all.type='checkbox';all.setAttribute('aria-label','Alle Seiten · '+screen);
    const sync=()=>{all.checked=boxes.every(box=>box.checked);all.indeterminate=!all.checked&&boxes.some(box=>box.checked);};
    all.addEventListener('change',()=>{for(const box of boxes){box.checked=all.checked;box.dispatchEvent(new Event('change',{bubbles:true}));}sync();});
    for(const box of boxes)box.addEventListener('change',sync);
    row.append(all);sync();
   }
   target.append(row);
  }
 }
}
function collect(){
 const raw=JSON.parse(JSON.stringify(importedBase||S.current||{version:1}));
 raw.version=1;raw.seoIndexing={...(raw.seoIndexing||{})};for(const key of Object.keys(S.seoRouteDefaults))raw.seoIndexing[key]=(key==='admin'||key==='login')?false:!$('seo-index-'+key).checked;raw.company={...(raw.company||{})};raw.layout={...(raw.layout||{})};raw.social={...(raw.social||{})};raw.meta={...(raw.meta||{})};raw.content={...(raw.content||{})};
 raw.favicon=favicon;raw.appleTouchIcon=appleTouchIcon;raw.websiteLogo=websiteLogo;raw.mediaLibrary=mediaLibrary;
 raw.navigationVisibility={};for(const section of S.navigationSections){raw.navigationVisibility[section]={};for(const screen of ['mobile','desktop']){raw.navigationVisibility[section][screen]={};for(const key of section==='dropdown'?S.navigationPages:S.navigationItems)raw.navigationVisibility[section][screen][key]=$('nic-navigation-'+section+'-'+screen+'-'+key).checked;}}
 S.companyFields.forEach(([k])=>raw.company[k]=$('company-'+k).value);Object.keys(S.layoutDefaults).forEach(k=>raw.layout[k]=$('layout-'+k).value);S.portals.forEach(([k])=>raw.social[k]=$('social-'+k).value);
 S.pages.filter(([k])=>!calculatorPages.includes(k)).forEach(([k])=>raw.meta[k]={...(raw.meta[k]||{}),title:$('meta-'+k+'-title').value,description:$('meta-'+k+'-description').value,googleTag:k==='website'?$('meta-website-googleTag').value:(raw.meta[k]?.googleTag||'')});
 Object.keys(S.contentPageDefaults).forEach(k=>raw.content[k]={...(raw.content[k]||{}),headerTitle:$('content-'+k+'-headerTitle').value,headerDescription:$('content-'+k+'-headerDescription').value,title:$('content-'+k+'-title').value,...($('content-'+k+'-mobileReadMore')?{mobileReadMore:$('content-'+k+'-mobileReadMore').checked}:{}),description:$('content-'+k+'-description').value,...(['settlement','hausgeld'].includes(k)?{boxTitle:$('content-'+k+'-boxTitle').value}:{})});
 for(const key of Object.keys(S.contentPageDefaults)){
  if(key==='welcome')continue;
  for(const [setting,legacy] of [['seoTitle','title'],['metaDescription','description']]){
   const input=$('content-'+key+'-'+setting);
   if(!calculatorPages.includes(key)||input.value!==input.dataset.savedValue){
    raw.content[key][setting]=input.value;
    if(calculatorPages.includes(key)&&!input.value.trim())raw.meta[key][legacy]='';
   }
  }
 }

 for(const name of Object.keys(S.homeFields)){const el=$('meta-website-'+name);if(el)raw.meta.website[name]=el.value;}
 raw.imageAlts={...(raw.imageAlts||{})};Object.keys(S.imageAltDefaults).forEach(k=>raw.imageAlts[k]=$('alt-'+k).value);raw.sharing={...(raw.sharing||{}),text:$('sharingText').value,image:sharingImage};
 raw.access={...(raw.access||{})};for(const key of ['registrationBlocked','loginBlocked','calculators'])raw.access[key]=$('access-'+key).checked;
 raw.access.totp={admin:$('access-totp-admin').value,user:$('access-totp-user').value};
 raw.access.mail=Object.fromEntries(mailAccessEntries.map(([key])=>[key,!$('mail-visible-'+key).checked?'hidden':$('mail-users-'+key).checked?'users':'all']));
 raw.access.mailLimits=Object.fromEntries(['dailyLimit','recipientLimit','sizeLimit'].map(key=>[key,$('mail-'+key).valueAsNumber]));
 raw.access.mailLimits.allowCopies=$('mail-allowCopies').checked;
 raw.access.settlement={heating:raw.access.settlement?.heating??'users',meters:raw.access.settlement?.meters??'users'};for(const key of ["module","app","contacts","properties","billing","reports","sending","statistics","objects","units","objectHeating","unitHeating","objectMeters","unitMeters","objectFinancing","unitFinancing","objectWg","unitWg","subtenants","subtenantConditions","step1","step2","step3","step4","step5","import","manual","edit","view","print","download","share","markSent","settings"])raw.access.settlement[key]=!$('access-settlement-visible-'+key).checked?'hidden':$('access-settlement-users-'+key).checked?'users':'all';
 raw.contentSections={...(raw.contentSections||{})};for(const item of contentSectionCatalog)raw.contentSections[item.key]={...(raw.contentSections[item.key]||{}),visible:$('content-visible-'+item.key).checked,guestAllowed:!$('content-guest-'+item.key).checked};
 raw.access.paidFeatures={};for(const input of document.querySelectorAll('#contentSectionControls [id^="content-paid-"]'))if(input.checked)raw.access.paidFeatures[input.id.slice(13)]=true;
 raw.reporting={...(raw.reporting||{}),propertyId:$('statsPropertyId').value,clientId:$('statsClientId').value};raw.legal={...(raw.legal||{}),budgetStatisticsIntegrated:true};for(const key of Object.keys(S.legalLabels)){const value=$('legal-'+key).value;raw.legal[key]=value===legalDefaults[key]?(legalStored[key]||''):value;}
 raw.meta.immobilienABC=window.NICABCAdmin.serialize();
 raw.meta.immobilienABCVersion=S.abcCatalogVersion;
 return S.normalize(raw);
}
function fill(s){renderMailAccess(s.access.mail);
 for(const key of ['dailyLimit','recipientLimit','sizeLimit'])$('mail-'+key).value=s.access.mailLimits[key];
 $('mail-allowCopies').checked=s.access.mailLimits.allowCopies;
for(const key of ['admin','user'])$('access-totp-'+key).value=s.access.totp[key];mediaLibrary={...(s.mediaLibrary||{})};renderMediaLibrary();for(const section of S.navigationSections)for(const screen of ['mobile','desktop'])for(const key of section==='dropdown'?S.navigationPages:S.navigationItems)$('nic-navigation-'+section+'-'+screen+'-'+key).checked=s.navigationVisibility[section][screen][key];for(const key of S.navigationPages)for(const screen of ['mobile','desktop'])$('nic-navigation-dropdown-'+screen+'-'+key).dispatchEvent(new Event('change'));for(const key of Object.keys(S.seoRouteDefaults)){const index=$('seo-index-'+key);if(index)index.checked=!s.seoIndexing[key];}for(const key of ['registrationBlocked','loginBlocked','calculators'])$('access-'+key).checked=s.access[key];for(const key of ["module","app","contacts","properties","billing","reports","sending","statistics","objects","units","objectHeating","unitHeating","objectMeters","unitMeters","objectFinancing","unitFinancing","objectWg","unitWg","subtenants","subtenantConditions","step1","step2","step3","step4","step5","import","manual","edit","view","print","download","share","markSent","settings"]){const visible=$('access-settlement-visible-'+key),users=$('access-settlement-users-'+key),mode=s.access.settlement[key];visible.checked=mode!=='hidden';users.checked=mode==='users';users.disabled=!visible.checked;}for(const item of contentSectionCatalog){const rule=s.contentSections[item.key]||{};$('content-visible-'+item.key).checked=rule.visible!==false;$('content-guest-'+item.key).checked=rule.guestAllowed===false;}for(const input of document.querySelectorAll('#contentSectionControls [id^="content-paid-"]'))input.checked=s.access.paidFeatures[input.id.slice(13)]===true;legalStored={...s.legal};fillLegal(s);Object.keys(S.imageAltDefaults).forEach(k=>$('alt-'+k).value=s.imageAlts[k]);S.companyFields.forEach(([k])=>$('company-'+k).value=s.company[k]||'');Object.keys(S.layoutDefaults).forEach(k=>{ $('layout-'+k).value=s.layout[k];if($('color-'+k))$('color-'+k).value=s.layout[k];});S.portals.forEach(([k])=>$('social-'+k).value=s.social[k]||'');S.pages.filter(([k])=>!calculatorPages.includes(k)).forEach(([k])=>{['title','description'].forEach(p=>$('meta-'+k+'-'+p).value=s.meta[k][p]||'');});Object.keys(S.contentPageDefaults).forEach(k=>{const mobileReadMore=$('content-'+k+'-mobileReadMore');if(mobileReadMore)mobileReadMore.checked=s.content[k].mobileReadMore!==false;for(const p of ['headerTitle','headerDescription','title','description',...(['settlement','hausgeld'].includes(k)?['boxTitle']:[])])$('content-'+k+'-'+p).value=s.content[k][p]||'';for(const p of ['headerTitle','headerDescription']){const input=$('content-'+k+'-'+p);$('content-'+k+'-'+p+'-count').textContent=input.value.length+' / '+input.maxLength+' Zeichen';}});for(const key of Object.keys(S.contentPageDefaults)){
 if(key==='welcome')continue;
 for(const [setting,legacy] of [['seoTitle','title'],['metaDescription','description']]){
  const input=$('content-'+key+'-'+setting);
  input.value=s.content[key][setting]||s.meta[key]?.[legacy]||'';
  input.dataset.savedValue=input.value;
 }
}for(const name of Object.keys(S.homeFields)){const el=$('meta-website-'+name);if(el)el.value=s.meta.website[name];}$('meta-website-googleTag').value=s.meta.website.googleTag||'';$('statsPropertyId').value=s.reporting.propertyId;$('statsClientId').value=s.reporting.clientId;sharingImage=s.sharing.image;$('sharingText').value=s.sharing.text;$('sharingFile').value='';websiteLogo=s.websiteLogo||'';$('websiteLogoPreview').src=websiteLogo||'neustart-immocheck-logo.svg';$('websiteLogoFile').value='';notifyLogo();appleTouchIcon=s.appleTouchIcon||'';$('appleTouchIconPreview').src=appleTouchIcon||'apple-touch-icon.png';$('appleTouchIconFile').value='';favicon=s.favicon;$('faviconPreview').src=favicon||'icon.svg';$('faviconFile').value='';updatePreview();}
function luminance(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);}
function contrastColor(bg,choice){if(choice!=='AUTO')return choice;return luminance(bg)>.179?'#000000':'#FFFFFF';}
function updatePreview(){
 updateSharingPreview();
      const s=collect();updateLegal(s);updateContentPreview(s);for(const k of ['websiteLogo','favicon','appleTouchIcon'])$(k+'Preview').alt=s.imageAlts[k];$('sharingPreview').setAttribute('aria-label',s.imageAlts.sharing);notifyLogo();const l=s.layout,preview=$('layoutPreview');preview.style.fontFamily=S.fonts[l.font];preview.style.fontSize=l.bodySize+'px';for(const [key,label] of [['subtextSize','Untertext unter einer Überschrift'],['hintSize','Hinweis in einem Feld oder einer Box']]){let el=$('preview-'+key);if(!el){el=document.createElement('p');el.id='preview-'+key;el.textContent=label;preview.append(el);}el.style.fontSize=l[key]+'px';}preview.style.background=l.background;preview.style.color=l.text;preview.style.borderRadius=l.cornerRadius+'px';['h1','h2','h3','h4'].forEach(k=>preview.querySelector(k).style.fontSize=l[k]+'px');$('previewButton').style.background=l.greenBackground;$('previewButton').style.color=contrastColor(l.greenBackground,l.greenText);$('previewButton').style.borderRadius=Math.round(l.cornerRadius*10/22)+'px';
 const vals=[luminance(l.greenBackground),luminance(contrastColor(l.greenBackground,l.greenText))],ratio=(Math.max(...vals)+.05)/(Math.min(...vals)+.05);$('contrastNotice').textContent='Grüne Buttons – Kontrast: '+ratio.toFixed(1).replace('.',',')+':1'+(ratio<4.5?' · Für gut lesbaren kleinen Text sind mindestens 4,5:1 empfehlenswert.':' · Gut lesbarer Kontrast.');$('contrastNotice').classList.toggle('low-contrast',ratio<4.5);
 const root=$('imprintPreview');root.replaceChildren();S.imprint(s).forEach(({label,value})=>{const h=document.createElement('h4');h.textContent=label;const p=document.createElement('p');p.textContent=value;root.append(h,p);});

}
function validForm(){try{window.NICABCAdmin.validate();}catch(err){selectTab('immobilien-abc');status(err.message,true);return false;}const invalid=Array.from(form.querySelectorAll('input,textarea,select')).find(el=>!el.closest('[data-button-generator]')&&!el.checkValidity());if(invalid){const section=invalid.closest('[role=tabpanel]');if(section)selectTab(section.id.replace('panel-',''));const details=invalid.closest('details');if(details)details.open=true;invalid.reportValidity();invalid.focus();return false;}return true;}
let adminMenuButton=null;
function clearAdminMenuHover(nav){
 nav?.querySelector('[data-admin-hover]')?.removeAttribute('data-admin-hover');
}
function setAdminMenuOpen(open){
 const nav=document.querySelector('#nicAdminContent .admin-tabs,body.nic-admin .admin-tabs');
 if(!nav||!adminMenuButton)return;
 clearAdminMenuHover(nav);
 nav.removeAttribute('data-admin-keyboard-focus');
 nav.classList.toggle('is-open',open);
 adminMenuButton.setAttribute('aria-expanded',String(open));
}
function syncAdminMenu(key){
 const label=$('tab-'+key)?.textContent.trim();
 const current=adminMenuButton?.querySelector('[data-active-admin-label]');
 if(current&&label)current.textContent=label;
 const wasOpen=adminMenuButton?.getAttribute('aria-expanded')==='true';
 setAdminMenuOpen(false);
 if(wasOpen)adminMenuButton.focus();
}
async function refreshImportFeedback(){
 const list=$('importFeedbackAdminList'),status=$('importFeedbackAdminStatus'),refresh=$('refreshImportFeedback');
 if(!list||!refresh)return;
 list.replaceChildren();refresh.disabled=true;status.textContent='Meldungen werden geladen …';
 const make=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e;};
 try{
  if(!window.NICAccess?.importFeedback)throw Error('Meldestelle nicht verfügbar.');
  const result=await window.NICAccess.importFeedback();
  if(!Array.isArray(result.reports))throw Error('Meldungen konnten nicht geladen werden.');
  status.textContent=result.reports.length?result.reports.length+' Meldung(en)':'Keine Importfehler gemeldet.';
  for(const record of result.reports){
   const card=make('article','','import-feedback-admin-record');
   const open=record.status==='open';
   card.append(make('strong',open?'Offen':'Erledigt',open?'import-feedback-open':'import-feedback-closed'),
    make('p',String(record.created||'')+(record.version?' · V'+record.version:''),'helper'));
   if(open){
    card.append(make('p',record.description||'','import-feedback-description'));
    if(Number.isSafeInteger(record.recognized))card.append(make('p','Erkannte Positionen: '+record.recognized,'helper'));
    const controls=make('div','','tool-row');
    if(record.attachment){
     const download=make('button','Beleg herunterladen');download.type='button';
     download.onclick=async()=>{download.disabled=true;try{
      const data=await window.NICAccess.importFeedback({action:'attachment',id:record.id});
      if(!data.attachment||!['pdf','jpg','png','webp','heic','heif','xlsx'].includes(data.extension))throw Error('Beleg nicht verfügbar.');
      const bytes=Uint8Array.from(atob(data.attachment),ch=>ch.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
      const link=document.createElement('a');link.href=url;link.download='Importbeleg.'+data.extension;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
     }catch(error){status.textContent=error.message;}finally{download.disabled=false;}};
     controls.append(download);
    }
    const finish=make('button','Als erledigt markieren');finish.type='button';
    finish.onclick=async()=>{if(!confirm('Fehleranalyse abschließen? Beschreibung und Beleg werden unwiderruflich gelöscht.'))return;finish.disabled=true;try{
     const result=await window.NICAccess.importFeedback({action:'resolve',id:record.id});if(result.ok!==true)throw Error('Löschung nicht bestätigt.');await refreshImportFeedback();
    }catch(error){status.textContent=error.message;finish.disabled=false;}};
    controls.append(finish);card.append(controls);
   }else card.append(make('p','Beleg und Beschreibung gelöscht.','helper'));
   list.append(card);
  }
 }catch(error){status.textContent=error.message||'Meldungen nicht verfügbar.';}finally{refresh.disabled=false;}
}
$('refreshImportFeedback')?.addEventListener('click',refreshImportFeedback);
function selectTab(key){if(key==='meta')key='content';document.querySelectorAll('#nicAdminContent [role=tab],body.nic-admin [role=tab]').forEach(t=>{const active=t.id==='tab-'+key;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;$(t.getAttribute('aria-controls')).hidden=!active;});if($('statsReset'))$('statsReset').hidden=key!=='stats'||$('statsSource').value!=='database'||!window.NICAccess?.enabled;syncAdminMenu(key);history.replaceState(null,'',(document.getElementById('nicAdminContent')?'#admin-':'#')+key);if(key==='import-feedback')void refreshImportFeedback();}
form.noValidate=true;
const adminNav=document.querySelector('#nicAdminContent .admin-tabs,body.nic-admin .admin-tabs');
if(adminNav){
 adminNav.id='nicAdminNavigation';
 adminMenuButton=document.createElement('button');adminMenuButton.type='button';adminMenuButton.className='admin-menu-toggle';
 adminMenuButton.setAttribute('aria-controls',adminNav.id);adminMenuButton.setAttribute('aria-expanded','false');
 adminMenuButton.innerHTML='<span>Admin-Menü · <strong data-active-admin-label>Unternehmensdaten</strong></span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
 adminNav.before(adminMenuButton);
 adminMenuButton.addEventListener('click',event=>{
  const open=adminMenuButton.getAttribute('aria-expanded')!=='true';setAdminMenuOpen(open);
  if(open&&event.detail===0){adminNav.setAttribute('data-admin-keyboard-focus','');adminNav.querySelector('[aria-selected=true]')?.focus({preventScroll:true});}
 });
 adminMenuButton.addEventListener('keydown',event=>{
  if(!['ArrowDown','ArrowUp'].includes(event.key))return;
  event.preventDefault();setAdminMenuOpen(true);
  adminNav.setAttribute('data-admin-keyboard-focus','');
  adminNav.querySelector('[aria-selected=true]')?.focus({preventScroll:true});
 });
 // Use the existing tabs, keeping aria-selected as the sole persisted choice.
 // Mouse preview does not apply to a touch-generated or synthetic sticky :hover.
 adminNav.addEventListener('pointermove',event=>{
  adminNav.removeAttribute('data-admin-keyboard-focus');
  if(event.pointerType!=='mouse'){clearAdminMenuHover(adminNav);return;}
  const row=event.target.closest('button[role=tab]');
  if(row?.hasAttribute('data-admin-hover'))return;
  clearAdminMenuHover(adminNav);
  if(row&&adminNav.contains(row))row.setAttribute('data-admin-hover','');
 });
 for(const type of ['pointerleave','pointercancel'])adminNav.addEventListener(type,()=>clearAdminMenuHover(adminNav));
 // Safari does not always apply :focus-visible to programmatic focus moved
 // by a keyboard shortcut; preserve the real focus indicator in that case.
 adminNav.addEventListener('keydown',()=>{clearAdminMenuHover(adminNav);adminNav.setAttribute('data-admin-keyboard-focus','');});
 adminNav.addEventListener('pointerdown',event=>{adminNav.removeAttribute('data-admin-keyboard-focus');if(event.pointerType!=='mouse')clearAdminMenuHover(adminNav);});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&adminMenuButton.getAttribute('aria-expanded')==='true'){setAdminMenuOpen(false);adminMenuButton.focus();}});
 document.addEventListener('click',event=>{if(!adminNav.contains(event.target)&&!adminMenuButton.contains(event.target))setAdminMenuOpen(false);});
 adminNav.setAttribute('aria-orientation','vertical');
 setAdminMenuOpen(false);
}
const tabs=Array.from(document.querySelectorAll('#nicAdminContent [role=tab],body.nic-admin [role=tab]'));tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>selectTab(tab.id.replace('tab-','')));tab.addEventListener('keydown',e=>{let i;if(e.key==='ArrowRight'||e.key==='ArrowDown')i=(index+1)%tabs.length;else if(e.key==='ArrowLeft'||e.key==='ArrowUp')i=(index-1+tabs.length)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();tabs[i].focus();});});
form.addEventListener('input',e=>{if(e.target.closest('[data-stats-filter]'))return;markDirty();updatePreview();});
// Serialize checkbox saves: a second click must never overwrite an in-flight edit.
let savingAccess=false,accessSaveRequested=false;
async function persistAccessChanges(){
 if(savingAccess){accessSaveRequested=true;return;}
 savingAccess=true;
 const button=$('saveSettings');
 button.disabled=true;
 try{
  do{
   accessSaveRequested=false;
   window.NICABCAdmin.validate();
    const requested=collect();
   const online=window.NICAccess?.enabled===true;
   status(online?'Speichere Einstellungen und Inhalte auf dem Server …':'Speichere Einstellungen lokal im Browser …');
   await S.saveGlobal(requested);
   const confirmed=online?await window.NICAccess.loadSettings():S.current;
   if(!confirmed)throw Error('Gespeicherte Einstellungen konnten nicht zurückgelesen werden.');
   const actual=S.normalize(confirmed);
   const mismatch=contentSectionCatalog.find(item=>{
    const expected=requested.contentSections[item.key];
    const found=actual.contentSections[item.key];
    return !found||found.visible!==expected.visible||found.guestAllowed!==expected.guestAllowed;
   });
   if(mismatch)throw Error('Server hat die Box „'+mismatch.title+'“ nicht übernommen.');
   for(const [key,label] of mailAccessEntries){
    if(actual.access.mail[key]!==requested.access.mail[key])throw Error('Server hat die Freigabe „'+label+'“ nicht übernommen.');
   }
   if(JSON.stringify(actual.access.paidFeatures)!==JSON.stringify(requested.access.paidFeatures))throw Error('Server hat die Zahlungsmerkmale nicht übernommen. Bitte zuerst die Backend-Aktualisierung ausführen.');
   if(actual.access.settlement.settings!==requested.access.settlement.settings)throw Error('Server hat die Berechtigung für die App-Einstellungen nicht übernommen. Bitte zuerst die Backend-Aktualisierung ausführen.');
   if(JSON.stringify(actual.content)!==JSON.stringify(requested.content))throw Error('Server hat die Content-Texte nicht vollständig übernommen.');
   if(JSON.stringify(actual.mediaLibrary||{})!==JSON.stringify(requested.mediaLibrary||{}))throw Error('Das STRATO-Backend speichert die Medienbibliothek noch nicht. Bitte zuerst die Medien-API und Settings-Whitelist aktualisieren.');
   if(JSON.stringify(actual.navigationVisibility)!==JSON.stringify(requested.navigationVisibility))throw Error('Server hat die Menü-Sichtbarkeit nicht vollständig gespeichert.');
    if(actual.meta.immobilienABC!==requested.meta.immobilienABC||actual.meta.immobilienABCVersion!==requested.meta.immobilienABCVersion)throw Error('Der Server hat das Immobilien ABC nicht vollständig gespeichert.');
   // Do not reset checkboxes while further changes are waiting.
   if(!accessSaveRequested){
    S.apply(actual);
    importedBase=null;
    dirty=false;
    $('saveState').textContent=online?'Auf Server bestätigt':'Lokal gespeichert';
    status(online?'Einstellungen und Content-Texte dauerhaft gespeichert und vom Server zurückgelesen.':'Lokal im Browser gespeichert. Für alle Besucher ist eine Server-Veröffentlichung erforderlich.');
   }
  }while(accessSaveRequested);
 }catch(err){
  dirty=true;
  $('saveState').textContent='Nicht gespeichert';
  status('Server-Speicherung fehlgeschlagen: '+err.message,true);
 }finally{
  button.disabled=false;
  savingAccess=false;
 }
}
form.addEventListener('change',e=>{
 // Each menu checkbox must save and apply on its own, just like content access.
 // No additional Save click is required to hide one calculator navigation tile.
 if(e.target.matches?.('[id^="content-visible-"],[id^="content-guest-"],[id^="content-paid-"],[id^="nic-navigation-"],[id^="mail-visible-"],[id^="mail-users-"]')){
  markDirty();
  persistAccessChanges();
 }
});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(!validForm())return;
 if(savingAccess){accessSaveRequested=true;return;}
 await persistAccessChanges();
});
$('exportSettings').addEventListener('click',()=>{if(!validForm())return;const blob=new Blob([JSON.stringify(collect(),null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=window.NICExportNames.name('Website-Einstellungen','json');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Konfiguration exportiert. Die Veröffentlichung ist ein separater Schritt.');});
$('importSettings').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>4000000)throw new Error('Datei ist zu groß (maximal 4 MB).');if(dirty&&!confirm('Ungespeicherte Änderungen durch die importierte Konfiguration ersetzen?'))return;const s=S.normalize(JSON.parse(await file.text()));importedBase=s;await window.NICABCAdmin.load(s);fill(s);markDirty();status('Importiert. Prüfe die Angaben und speichere den Entwurf lokal.');}catch(err){importedBase=null;status('Import fehlgeschlagen: '+err.message,true);}finally{e.target.value='';}});
$('discardSettings').addEventListener('click',async ()=>{if(!confirm('Lokale Einstellungen verwerfen und den veröffentlichten Stand laden?'))return;try{const restored=S.discard();await window.NICABCAdmin.load(restored);fill(restored);S.apply(S.published);dirty=false;$('saveState').textContent='Veröffentlichter Stand geladen';status('Der lokale Entwurf wurde entfernt.');}catch(err){status('Zurücksetzen fehlgeschlagen: '+err.message,true);}});
$('faviconFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>2*1024*1024)throw new Error('Bitte ein Bild bis maximal 2 MB wählen.');if(!['image/png','image/jpeg','image/webp','image/x-icon','image/vnd.microsoft.icon'].includes(file.type)&&!(/\.ico$/i.test(file.name)&&!file.type))throw new Error('Bitte PNG, JPG, WebP oder ICO wählen.');const url=URL.createObjectURL(file);const img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Das Bild konnte nicht gelesen werden.'));img.src=url;});const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');const size=Math.min(img.naturalWidth,img.naturalHeight);ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,128,128);favicon=canvas.toDataURL('image/png');$('faviconPreview').src=favicon;markDirty();status('Favicon vorbereitet. Mit „Speichern“ übernehmen.');}finally{URL.revokeObjectURL(url);}}catch(err){status(err.message,true);}finally{e.target.value='';}});
$('removeFavicon').addEventListener('click',()=>{favicon='';$('faviconPreview').src='icon.svg';$('faviconFile').value='';markDirty();});
let sharingPreviewSequence=0;
async function updateSharingPreview(){
 const sequence=++sharingPreviewSequence,canvas=$('sharingPreview'),ctx=canvas.getContext('2d'),img=new Image();
 try{
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=sharingImage||websiteLogo||'share-logo.png';});
  if(sequence!==sharingPreviewSequence)return;
  ctx.fillStyle='#f5f7fb';ctx.fillRect(0,0,1200,630);
  const scale=Math.min(800/img.naturalWidth,300/img.naturalHeight);const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  ctx.drawImage(img,(1200-w)/2,90+(300-h)/2,w,h);
  ctx.fillStyle='#07345f';ctx.textAlign='center';ctx.textBaseline='middle';
  const words=$('sharingText').value.trim().split(/\s+/);let lines=[],fontSize=38;
  for(;fontSize>=14;fontSize--){
   ctx.font=fontSize+'px Arial, sans-serif';lines=[];let line='';
   for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>1000){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);
   if(lines.length<=3&&lines.every(x=>ctx.measureText(x).width<=1000))break;
  }
  while(lines.some(x=>ctx.measureText(x).width>1000)&&fontSize>6){fontSize--;ctx.font=fontSize+'px Arial, sans-serif';}
  lines.forEach((line,i)=>ctx.fillText(line,600,450+i*46));
  $('sharingPreviewStatus').textContent='Vorschau · 1200 × 630 Pixel · wird erst nach globaler Veröffentlichung beim Teilen verwendet.';
 }catch(_){if(sequence===sharingPreviewSequence)$('sharingPreviewStatus').textContent='Das Vorschaubild konnte nicht geladen werden.';}
}
$('sharingFile').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>2*1024*1024)throw new Error('Bitte ein Bild bis maximal 2 MB wählen.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Bitte PNG, JPG oder WebP wählen.');
  const url=URL.createObjectURL(file),img=new Image();
  try{
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Das Bild konnte nicht gelesen werden.'));img.src=url;});
   const canvas=document.createElement('canvas');let scale=Math.min(1,1200/img.naturalWidth,630/img.naturalHeight),value;
   do{canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);value=canvas.toDataURL('image/jpeg',.85);scale*=.8;}while(value.length>400000);
   sharingImage=value;updateSharingPreview();markDirty();status('Bildmotiv vorbereitet. Mit „Speichern“ übernehmen.');
  }finally{URL.revokeObjectURL(url);}
 }catch(err){status(err.message,true);}finally{e.target.value='';}
});
$('removeSharingImage').addEventListener('click',()=>{sharingImage='';$('sharingFile').value='';updateSharingPreview();markDirty();});
function notifyLogo(){S.applyLogo(websiteLogo,$('alt-websiteLogo').value,S.websiteUrl($('company-website').value));}
$('websiteLogoFile').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>2*1024*1024)throw new Error('Bitte ein Bild bis maximal 2 MB wählen.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Bitte PNG, JPG oder WebP wählen.');
  const url=URL.createObjectURL(file),img=new Image();
  try{
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Das Bild konnte nicht gelesen werden.'));img.src=url;});
   if(!img.naturalWidth||!img.naturalHeight)throw new Error('Das Bild hat keine gültigen Abmessungen.');
   const canvas=document.createElement('canvas');let scale=Math.min(1,900/img.naturalWidth,340/img.naturalHeight),value;
   do{canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);value=canvas.toDataURL('image/png');scale*=.8;}while(value.length>400000);
   websiteLogo=value;updateSharingPreview();$('websiteLogoPreview').src=value;notifyLogo();markDirty();status('Webseiten-Logo als Header-Vorschau vorbereitet. Mit „Speichern“ übernehmen.');
  }finally{URL.revokeObjectURL(url);}
 }catch(err){status(err.message,true);}finally{e.target.value='';}
});
$('removeWebsiteLogo').addEventListener('click',()=>{websiteLogo='';updateSharingPreview();$('websiteLogoPreview').src='neustart-immocheck-logo.svg';$('websiteLogoFile').value='';notifyLogo();markDirty();});

$('appleTouchIconFile').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>2*1024*1024)throw new Error('Bitte ein Bild bis maximal 2 MB wählen.');
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Bitte PNG, JPG oder WebP wählen.');
  const url=URL.createObjectURL(file),img=new Image();
  try{
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('Das Bild konnte nicht gelesen werden.'));img.src=url;});
   const canvas=document.createElement('canvas');canvas.width=canvas.height=180;const ctx=canvas.getContext('2d');
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,180,180);const scale=Math.min(180/img.naturalWidth,180/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;
   ctx.drawImage(img,(180-w)/2,(180-h)/2,w,h);appleTouchIcon=canvas.toDataURL('image/png');$('appleTouchIconPreview').src=appleTouchIcon;
   markDirty();status('Apple Touch Icon als PNG mit 180 × 180 Pixeln vorbereitet. Mit „Speichern“ übernehmen.');
  }finally{URL.revokeObjectURL(url);}
 }catch(err){status(err.message,true);}finally{e.target.value='';}
});
$('removeAppleTouchIcon').addEventListener('click',()=>{appleTouchIcon='';$('appleTouchIconPreview').src='apple-touch-icon.png';$('appleTouchIconFile').value='';markDirty();});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
async function start(){window.NICABCAdmin.start(markDirty);build();buildNavigationControls();form.hidden=true;try{await buildContentSectionControls();if(window.NICAccess&&!await window.NICAccess.requireAdmin()){$('saveState').textContent='Admin-Anmeldung erforderlich';status('Bitte als Administrator anmelden und den Bereich erneut öffnen.',true);return;}form.hidden=false;const globalStats=window.NICAccess?.enabled===true;document.querySelector('[data-global-statistics]').hidden=!globalStats;if(globalStats){$('statsSource').value='database';$('statsSource').dispatchEvent(new Event('change'));}const s=await S.init();await window.NICABCAdmin.load(s);fill(s);S.apply(s);$('saveState').textContent=S.isLocal?'Lokaler Entwurf geladen':'Veröffentlichte Einstellungen geladen';if(window.NICAccess?.enabled){document.querySelector('.storage-note')?.remove();$('saveSettings').textContent='Global speichern';document.querySelector('#panel-legal>.helper').textContent='„Global speichern“ übernimmt alle rechtlichen Texte für alle Besucher. Die gespeicherten Inhalte sind in „Website-Daten sichern“ enthalten.';const localConfig=document.querySelector('.configuration-tools');window.NICAccess.mountUsers();if(localConfig){localConfig.hidden=true;document.querySelector('.save-bar-actions').prepend($('discardSettings'));}}window.NICAccess?.mountDemoPublication?.();status(window.NICAccess?.enabled?'Einstellungen werden zentral in der Datenbank gespeichert.':'Änderungen gelten nach dem Speichern nur auf diesem Gerät.');['saveSettings','exportSettings','discardSettings'].forEach(id=>$(id).disabled=false);}catch(err){status(err.message,true);$('saveState').textContent='Einstellungen nicht verfügbar';}const section=location.hash.replace(/^#(?:admin-)?/,'');if(['company','content','buttons','immobilien-abc','layout','social','meta','legal','users','stats','import-feedback'].includes(section))selectTab(section);const note=document.querySelector('.storage-note');if(note)note.hidden=false;}
window.NICAdminUI={select:selectTab,ready:null};
window.NICAdminUI.ready=start();
})();
