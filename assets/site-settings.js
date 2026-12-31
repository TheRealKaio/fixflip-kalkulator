(function(){
  'use strict';
  const ROOT=new URL('.',document.currentScript.src);
  const KEY='nic_site_settings_v1';
  const companyFields=[
    ['name','Vollständiger Name / Firma'],['legalForm','Rechtsform (falls zutreffend)'],['representative','Vertretungsberechtigte Person(en)'],
    ['street','Straße und Hausnummer'],['postalCode','Postleitzahl'],['city','Ort'],['country','Land'],['email','E-Mail-Adresse'],['website','Internetadresse'],['phone','Telefon / direkte Kontaktmöglichkeit'],['fax','Fax (optional)'],
    ['registerType','Registerart (falls eingetragen)'],['registerCourt','Registergericht / registerführende Stelle'],['registerNumber','Registernummer'],
    ['vatId','Umsatzsteuer-Identifikationsnummer (falls vorhanden)'],['businessId','Wirtschafts-Identifikationsnummer (falls vorhanden)'],
    ['authority','Zuständige Aufsichtsbehörde (bei erlaubnispflichtiger Tätigkeit)'],['profession','Gesetzliche Berufsbezeichnung (bei reglementiertem Beruf)'],['professionalCountry','Staat der Verleihung'],['chamber','Zuständige Kammer'],['professionalRules','Berufsrechtliche Regelungen und Fundstelle'],
    ['capital','Stamm-/Grundkapital und ausstehende Einlagen (falls angegeben)'],['liquidation','Abwicklung / Liquidation (falls zutreffend)'],['mediaState','Sitzland (bei audiovisuellen Mediendiensten)'],['mediaAuthority','Medienaufsicht (falls zutreffend)'],
    ['editorialResponsible','Redaktionell verantwortlich (falls erforderlich)'],['editorialAddress','Anschrift der redaktionell verantwortlichen Person'],['disputeResolution','Angaben zur Verbraucherstreitbeilegung (falls zutreffend)'],['additional','Weitere Angaben']
  ];
  const imprintGroups=[
      [['name','legalForm'],'Anbieter'],[['representative'],'Vertreten durch'],[['street','postalCode','city','country'],'Anschrift'],[['email','website','phone','fax'],'Kontakt'],
      [['registerType','registerCourt','registerNumber'],'Register'],[['vatId'],'Umsatzsteuer-ID'],[['businessId'],'Wirtschafts-ID'],[['authority'],'Aufsichtsbehörde'],[['profession','professionalCountry','chamber','professionalRules'],'Berufsrechtliche Angaben'],[['capital'],'Kapitalangaben'],[['liquidation'],'Abwicklung / Liquidation'],[['mediaState','mediaAuthority'],'Audiovisuelle Mediendienste'],[['editorialResponsible','editorialAddress'],'Redaktionell verantwortlich'],[['disputeResolution'],'Verbraucherstreitbeilegung'],[['additional'],'Weitere Angaben']
    ];
  const legalLabels={impressum:'Impressum',agbs:'AGBs',datenschutz:'Datenschutz',haftungsausschluss:'Haftungsausschluss',widerruf:'Widerruf',avv:'AVV','cookie-hinweis':'Cookie-Hinweis'};
  const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const budgetStatisticsNotice='Mit deiner Zustimmung erfassen wir zusätzlich für die interne Budgetrechner-Statistik je Berechnung die auf 100 € gerundeten monatlichen Einnahmen und festen Ausgaben, die auf 1.000 € gerundete mögliche Kreditsumme sowie die Anzahl der Erwachsenen und Kinder. Wir speichern nur den Kalendertag, ohne Kontozuordnung, IP-Adresse oder Gerätekennung im Protokoll; maximal 90 Tage. Keine Übermittlung dieser Werte an Google. Bei Ablehnung bleibt der Rechner uneingeschränkt nutzbar. Du kannst deine Zustimmung jederzeit über den Cookie-Hinweis widerrufen.';
  // The notice used to be appended in the public views. Fold it into the
  // editable legal HTML once when an older settings record is normalized.
  function appendBudgetStatisticsNotice(key,html){
    if(!['cookie-hinweis','datenschutz'].includes(key)||html.includes(budgetStatisticsNotice))return html;
    return html+'\n'+(key==='datenschutz'?'<h2>Interne Budgetrechner-Statistik</h2>\n':'')+'<p>'+escapeHTML(budgetStatisticsNotice)+'</p>';
  }
  function legalSource(s,key,disclaimer=''){
    if(s.legal?.[key])return s.legal[key];
    function operatorTemplate(all){
      const parts=[];for(const [keys,label]of imprintGroups){if(!all&&!['Anbieter','Vertreten durch','Anschrift','Kontakt'].includes(label))continue;const token=k=>s.company[k]?'{{company.'+k+'}}':'';const values=label==='Anschrift'?[token('street'),['postalCode','city'].map(token).filter(Boolean).join(' '),token('country')]:keys.map(token);const value=values.filter(Boolean).join('\n');if(value)parts.push((all?'<h2>'+escapeHTML(label)+'</h2>':'')+'<p>'+value+'</p>');}
      return parts.join('\n')||'<p>Die Betreiberangaben wurden noch nicht veröffentlicht.</p>';
    }
    if(key==='impressum')return operatorTemplate(true);
    if(key==='haftungsausschluss')return disclaimer;
    if(key==='cookie-hinweis')return appendBudgetStatisticsNotice(key,'<p>Du hast die Wahl: Unsere Kalkulatoren funktionieren auch ohne optionale Statistik. Mit „Zustimmen“ erlaubst du, Nutzungszahlen in zusammengefasster Form auf unserem Server zu speichern. Erfasst werden Seiten- und Rechneraufrufe, Berechnungen, PDF-Downloads und Teilen-Aktionen sowie bei Seitenaufrufen Geräteart, Betriebssystem und erkennbare Herkunft. Außer den zusätzlich beschriebenen gerundeten Budgetwerten werden keine Finanz- oder Objektdaten erfasst.</p>\n<p>Sofern Google Analytics eingerichtet ist, werden diese Nutzungsdaten nach deiner Zustimmung auch von Google verarbeitet. Dabei können Online-Kennungen und Länderinformationen verarbeitet und Daten in die USA übermittelt werden. Deine eingegebenen Finanz- und Objektdaten werden nicht an Google übermittelt.</p>\n<p>Mit „Ablehnen“ bleiben die optionale Statistik und Google Analytics ausgeschaltet. Deine Auswahl merken wir bis zu 180 Tage. Du kannst deine Einwilligung jederzeit unten über „Cookie-Hinweis“ mit Wirkung für die Zukunft widerrufen oder ändern.</p>');
    const heading=key==='datenschutz'?'Verantwortlicher':'Anbieter';
    return appendBudgetStatisticsNotice(key,'<h2>'+heading+'</h2>\n'+operatorTemplate(false)+'\n<h2>Inhalt noch nicht hinterlegt</h2>\n<p>'+(key==='datenschutz'?'Die vollständige Datenschutzerklärung wird noch erstellt. Die hier angezeigten Betreiberangaben ersetzen keine vollständige Datenschutzerklärung.':'Ein vollständiger AGB-Text wurde noch nicht hinterlegt. Die hier angezeigten Anbieterangaben stellen keine Allgemeinen Geschäftsbedingungen dar.')+'</p>');
  }
  function legalIssues(html,s){const issues=new Set();for(const m of html.matchAll(/{{\s*([^{}]+?)\s*}}/g)){const token=m[1].trim(),field=token.startsWith('company.')?token.slice(8):'';if(!companyFields.some(([k])=>k===field))issues.add('Unbekannter Platzhalter: '+token);else if(!s.company[field])issues.add('Kein Wert hinterlegt: '+companyFields.find(([k])=>k===field)[1]);}return [...issues];}
  function legalFragment(html,s){
    const tpl=document.createElement('template');tpl.innerHTML=html;
    const allowed=new Set(['H1','H2','H3','H4','H5','H6','P','BR','STRONG','B','EM','I','U','S','UL','OL','LI','A','BLOCKQUOTE','HR','DIV','SPAN','TABLE','THEAD','TBODY','TR','TH','TD']);
    for(const el of [...tpl.content.querySelectorAll('*')]){
      if(!allowed.has(el.tagName)){el.remove();continue;}
      const href=el.getAttribute('href'),align=el.style.textAlign||el.getAttribute('align');
      for(const attr of [...el.attributes])el.removeAttribute(attr.name);
      if(['left','right','center','justify'].includes(align))el.style.textAlign=align;
      if(el.tagName==='A'&&href){let value=href.replace(/{{\s*company\.(\w+)\s*}}/g,(_,k)=>s.company[k]||'');try{const u=new URL(value.startsWith('/')&&!value.startsWith('//')&&!value.startsWith(ROOT.pathname)?value.slice(1):value,ROOT);if(['https:','http:','mailto:','tel:'].includes(u.protocol)){el.setAttribute('href',u.href);el.setAttribute('rel','noopener noreferrer');}}catch(_){}}
    }
    const walker=document.createTreeWalker(tpl.content,4);let node;while((node=walker.nextNode()))node.textContent=node.textContent.replace(/{{\s*company\.(\w+)\s*}}/g,(token,k)=>Object.hasOwn(s.company,k)?s.company[k]:token);
    return tpl.content;
  }

  const CONTENT_HTML_LIMIT=100000;
  let contentScope=0;
  function contentText(value){
    if(typeof value!=='string')return '';
    if(value.length>CONTENT_HTML_LIMIT)throw new Error('HTML-Inhalt zu lang: maximal '+CONTENT_HTML_LIMIT+' Zeichen. Der Text wurde nicht gekürzt.');
    return value;
  }
  // Admin sessions are host-only on the configured API origin. Use that origin
  // for unpublished previews; public pages retain same-origin/static media URLs.
  function contentMediaUrl(item,adminPreview=false){
    if(adminPreview&&window.NICAccess?.enabled&&window.NICAccess?.mediaUrl)return window.NICAccess.mediaUrl(item.id);
    return '/api/index.php?r=media&id='+encodeURIComponent(item.id);
  }
  function contentFragment(html,s,{adminPreview=false}={}){
    const tpl=document.createElement('template');tpl.innerHTML=html;
    const css=[...tpl.content.querySelectorAll('style')].map(el=>el.textContent);
    tpl.content.querySelectorAll('script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,math,template').forEach(el=>el.remove());
    const allowed=new Set('SECTION ARTICLE HEADER FOOTER MAIN ASIDE DETAILS SUMMARY H1 H2 H3 H4 H5 H6 P BR STRONG SMALL B EM I U S UL OL LI A IMG BLOCKQUOTE HR DIV SPAN TABLE CAPTION THEAD TBODY TFOOT TR TH TD SVG PATH'.split(' '));
    for(const el of [...tpl.content.querySelectorAll('*')]){
      const isSvg=el.namespaceURI==='http://www.w3.org/2000/svg';
      const tag=isSvg?el.localName.toUpperCase():el.tagName;
      if(isSvg && !['SVG','PATH'].includes(tag)){el.remove();continue;}
      if(!allowed.has(tag)){el.replaceWith(...el.childNodes);continue;}
      const attrs=Object.fromEntries([...el.attributes].map(a=>[a.name,a.value]));
      for(const attr of [...el.attributes])el.removeAttribute(attr.name);
      for(const key of ['class','id','title','lang','dir','aria-label','aria-labelledby','aria-describedby','role'])if(attrs[key])el.setAttribute(key,attrs[key]);
      if(isSvg && tag==='SVG'){
        if(/^[0-9.\s]+$/.test(attrs.viewBox||''))el.setAttribute('viewBox',attrs.viewBox);
        if(attrs['aria-hidden']==='true')el.setAttribute('aria-hidden','true');
        el.setAttribute('focusable','false');
      }
      if(isSvg && tag==='PATH'){
        if(/^[MmLlHhVvCcSsQqTtAaZz0-9,.\s+\-]*$/.test(attrs.d||''))el.setAttribute('d',attrs.d);
        if(['none','currentColor'].includes(attrs.fill||''))el.setAttribute('fill',attrs.fill);
        if(['none','currentColor'].includes(attrs.stroke||''))el.setAttribute('stroke',attrs.stroke);
        if(/^\d+(?:\.\d+)?$/.test(attrs['stroke-width']||''))el.setAttribute('stroke-width',attrs['stroke-width']);
        for(const key of ['stroke-linecap','stroke-linejoin'])if(['round','butt','square','miter','bevel'].includes(attrs[key]||''))el.setAttribute(key,attrs[key]);
      }
      if(el.tagName==='DETAILS'&&Object.hasOwn(attrs,'open'))el.open=true;const mediaMatch=value=>String(value||'').match(/^{{\s*media\.([a-f0-9-]{36})\s*}}$/i),mediaFor=(value,type)=>{const m=mediaMatch(value),item=m&&s.mediaLibrary?.[m[1]];return item&&item.type===type?contentMediaUrl(item,adminPreview):null;};if(el.tagName==='IMG'){const url=mediaFor(attrs.src,'image');if(!url){el.remove();continue;}el.src=url;el.dataset.nicMediaId=mediaMatch(attrs.src)[1];el.alt=String(attrs.alt||'');el.loading='lazy';el.decoding='async';}if(el.tagName==='A'&&mediaMatch(attrs.href)){const url=mediaFor(attrs.href,'pdf');if(url){el.href=url;el.rel='noopener noreferrer';if(attrs.target==='_blank')el.target='_blank';}else el.removeAttribute('href');}
      if(['TH','TD'].includes(el.tagName))for(const key of ['colspan','rowspan'])if(/^[1-9]\d?$/.test(attrs[key]||''))el.setAttribute(key,attrs[key]);
      if(el.tagName==='A'&&attrs.href&&!mediaMatch(attrs.href)){
        const href=attrs.href.replace(/{{\s*company\.(\w+)\s*}}/g,(_,k)=>s.company[k]||'');
        try{const url=new URL(href.startsWith('/')&&!href.startsWith('//')&&!href.startsWith(ROOT.pathname)?href.slice(1):href,ROOT);
          if(['https:','http:','mailto:','tel:'].includes(url.protocol)){el.href=url.href;el.rel='noopener noreferrer';}
        }catch(_){}
      }
    }
    const legacySections=[...tpl.content.querySelectorAll('.nic-content-section')]
      .filter(section=>[...section.childNodes].some(node=>node.nodeType===3&&/^(?:\s|\\n)+$/.test(node.textContent)&&node.textContent.includes('\\n')));
    const walker=document.createTreeWalker(tpl.content,4);let node;
    while((node=walker.nextNode())){
      if(legacySections.length&&(!node.textContent.replace(/\\n/g,'').trim()||
        /\\n\s*$/.test(node.textContent)&&!node.nextSibling)){
        node.textContent=node.textContent.replace(/\\n/g,'\n');
      }
      node.textContent=node.textContent.replace(/{{\s*company\.(\w+)\s*}}/g,(token,k)=>Object.hasOwn(s.company,k)?s.company[k]:token);
    }
    for(const section of legacySections){
      if(!section.textContent.trim()&&!section.querySelector('img,svg,a,hr,table'))section.remove();
    }
    for(const grid of tpl.content.querySelectorAll('.nic-copy-tile-grid')){
      if(grid.classList.contains('nic-generator-grid')||!grid.parentNode||!grid.children.length||!Array.from(grid.children).every(tile=>tile.matches('a.nic-copy-tile')))continue;
      let next=grid.nextSibling;
      while(next?.nodeType===3&&!next.textContent.trim())next=next.nextSibling;
      while(next?.matches?.('.nic-copy-tile-grid:not(.nic-generator-grid)')&&next.children.length&&
        Array.from(next.children).every(tile=>tile.matches('a.nic-copy-tile'))){
        grid.append(...next.childNodes);
        next.remove();
        next=grid.nextSibling;
        while(next?.nodeType===3&&!next.textContent.trim())next=next.nextSibling;
      }
    }
    if(css.length){
      const wrapper=document.createElement('div');wrapper.className='nic-html-content';
      const scope='nic-content-'+(++contentScope);wrapper.dataset.nicHtmlScope=scope;
      const prefix='[data-nic-html-scope="'+scope+'"]';
      function selectors(source){
        const result=[];let begin=0,depth=0,quote='';
        for(let i=0;i<source.length;i++){
          const ch=source[i];if(ch==='\\'){i++;continue;}
          if(quote){if(ch===quote)quote='';continue;}
          if(ch==='"'||ch==="'"){quote=ch;continue;}
          if(ch==='('||ch==='[')depth++;
          if(ch===')'||ch===']')depth--;
          if(ch===','&&!depth){result.push(source.slice(begin,i));begin=i+1;}
        }
        result.push(source.slice(begin));return result.map(x=>prefix+' '+x.trim()).join(',');
      }
      function rules(items){
        let out='';
        for(const rule of items){
          if(rule.type===1){
            let declarations='';
            for(let i=0;i<rule.style.length;i++){
              const property=rule.style[i],value=rule.style.getPropertyValue(property);
              if(/url\s*\(|expression\s*\(|@import|\\|[<>]/i.test(value))continue;
              declarations+=property+':'+value+(rule.style.getPropertyPriority(property)?' !important':'')+';';
            }
            out+=selectors(rule.selectorText)+'{'+declarations+'}';
          }else if(rule.type===4||rule.type===12)out+=(rule.type===4?'@media ':'@supports ')+rule.conditionText+'{'+rules(rule.cssRules)+'}';
        }
        return out;
      }
      try{
        const sheet=new CSSStyleSheet();sheet.replaceSync(css.join('\n'));
        const style=document.createElement('style');style.textContent=rules(sheet.cssRules);wrapper.append(style);
      }catch(error){console.warn('Content-CSS konnte nicht übernommen werden:',error.message);}
      wrapper.append(tpl.content);tpl.content.append(wrapper);
    }
    return tpl.content;
  }

  const imageAltDefaults={websiteLogo:'Neustart ImmoCheck – Immobilien-Kalkulatoren',favicon:'Haus-Symbol von Neustart ImmoCheck',appleTouchIcon:'Neustart ImmoCheck – Haus-Symbol',sharing:'Neustart ImmoCheck – Immobilien verstehen. Sicherer entscheiden.'};
  const portals=[['instagram','Instagram'],['facebook','Facebook'],['youtube','YouTube'],['linkedin','LinkedIn'],['tiktok','TikTok'],['pinterest','Pinterest'],['x','X'],['threads','Threads'],['xing','XING'],['whatsapp','WhatsApp']];
  const seoRouteDefaults={website:true,company:true,budget:true,own:true,rent:true,flip:true,finance:true,settlement:true,hausgeld:true,prices:true,why:true,'immobilien-abc':true,about:true,contact:true,login:false,impressum:false,agbs:false,datenschutz:false,haftungsausschluss:false,widerruf:false,avv:false,'cookie-hinweis':false,admin:false};
  const pages=[['website','Webseite',''],['company','Unternehmen','unternehmen/'],['budget','Budget','budget/'],['own','Eigennutzung','eigennutzung/'],['rent','Vermietung','vermietung/'],['flip','Fix & Flip','fix-flip/'],['finance','Finanzierungsrechner','finanzierungsrechner/']];
  const contentPageDefaults={"hausgeld":{"headerTitle": "Umlagefähigkeit Hausgeld", "headerDescription": "So unterscheidest du laufende Betriebskosten von Kosten, die du selbst trägst.", "title": "Welche Hausgeldkosten sind umlagefähig?", "boxTitle": "Was darfst du auf deine Mieter umlegen?", "seoTitle": "Umlagefähige Hausgeldkosten | Neustart ImmoCheck", "metaDescription": "Welche Kosten aus dem Hausgeld darfst du auf Mieter umlegen? Prüfe die 17 Kostenarten, typische Ausnahmen und Beispiele für gemischte Rechnungen.", "description": "<p>Als Eigentümer zahlst du Hausgeld an die Wohnungseigentümergemeinschaft. Für deine Mieterabrechnung kommt es darauf an, welche laufenden Betriebskosten du im Mietvertrag vereinbart hast. Der Wirtschaftsplan enthält Schätzwerte. Rechne für das jeweilige Jahr mit den tatsächlich angefallenen Kosten.</p>\n<div class=\"nic-content-columns nic-content-columns-2\">\n<div><h3>In der Regel umlagefähig</h3><ul><li>Grundsteuer, Wasser und Abwasser</li><li>Heizung und Warmwasser</li><li>Müllabfuhr und Winterdienst</li><li>Treppenhausreinigung und Gartenpflege</li><li>Beleuchtung der Gemeinschaftsflächen</li><li>Gebäudeversicherung und Grundstückshaftpflichtversicherung</li></ul></div>\n<div><h3>Nicht umlagefähig</h3><ul><li>Verwalterhonorar, Bankspesen und Kosten der Eigentümerversammlung</li><li>Reparaturen, Instandhaltung und Erneuerungen</li><li>Zuführung zur Erhaltungsrücklage</li><li>Kauf und Miete von Rauchwarnmeldern</li><li>Übliche Kabel-TV-Grundgebühren seit Juli 2024</li></ul></div></div>\n<h3>Wann lohnt sich ein genauer Blick?</h3>\n<p><strong>Objektbetreuung und Winterdienst</strong> stehen oft gemeinsam auf der Rechnung. Schneeräumen und Streuen gehören zur Straßenreinigung. Ziehe Verwaltung und Reparaturen ab. Rechne Leistungen des Hauswarts wie Treppenreinigung oder Gartenpflege nur einmal ab.</p>\n<p><strong>Strom Haus 7</strong> verrät dir, welches Gebäude gemeint ist. Prüfe, welche Verbraucher am Zähler hängen. Licht im Treppenhaus gehört zur Beleuchtung, Betriebsstrom der Heizung zu den Heizkosten.</p>\n<p><strong>Dachrinnenreinigung</strong> kann bei regelmäßiger Durchführung und ausdrücklicher Vereinbarung im Mietvertrag umlagefähig sein. Eine einmalige Beseitigung einer Verstopfung gehört nicht dazu.</p>\n<p><strong>Rauchmelderwartung</strong> kann als regelmäßige Funktionskontrolle umlagefähig sein, wenn der Mietvertrag sie erfasst. Suche zum Beispiel nach „Wartung von Rauchwarnmeldern“ oder „Betrieb von Brandschutz- und Brandmeldeanlagen“. Trenne die Wartung von Miete und Anschaffung.</p>\n<p><strong>Sonstige Kosten</strong> sagen allein zu wenig aus. Sieh die Rechnung ein und prüfe, welche konkrete Leistung im Mietvertrag vereinbart wurde. Der Import schlägt bis zur Klärung „Nein“ vor.</p>\n<section class=\"hausgeld-example\"><h3>Beispiel für einen Teilbetrag</h3><p>Von 129,48 € entfallen 80,00 € auf Winterdienst und 49,48 € auf Reparaturen. Wähle im Import „Teilweise umlagefähig“ und gib nur <strong>80,00 €</strong> ein. Die übrigen 49,48 € ordnet die Vorschau dir zu.</p></section>\n<h3>Die 17 Kostenarten nach § 2 BetrKV</h3>\n<p>Öffne eine Gruppe, um die einzelnen Positionen zu prüfen. Die Nummern entsprechen der Betriebskostenverordnung.</p>\n<details><summary>1 bis 3 · Grundstück und Wasser</summary>\n<p><strong>1. Öffentliche Lasten.</strong> Dazu zählt vor allem die Grundsteuer. Prüfe deinen Steuerbescheid, falls sie außerhalb des Hausgelds anfällt. Erfasse sie nur einmal.</p>\n<p><strong>2. Wasserversorgung.</strong> Dazu zählen Verbrauch, Grundgebühren und die laufenden Kosten der Wasserzähler einschließlich Ablesung.</p>\n<p><strong>3. Entwässerung.</strong> Dazu gehören Schmutzwasser, Niederschlagswasser und der Betrieb einer Entwässerungspumpe.</p></details>\n<details><summary>4 bis 7 · Wärme und Aufzug</summary>\n<p><strong>4. Heizung.</strong> Brennstoffe, Wärmelieferung, Betriebsstrom, regelmäßige Wartung und Verbrauchserfassung können dazugehören. Beachte die Heizkostenverordnung und ziehe gegebenenfalls deinen Anteil an den CO₂-Kosten ab.</p>\n<p><strong>5. Warmwasser.</strong> Berücksichtige Wasser und Erwärmung nur, soweit sie noch nicht an anderer Stelle enthalten sind.</p>\n<p><strong>6. Verbundene Anlagen.</strong> Versorgt eine Anlage Heizung und Warmwasser, nutze für die Aufteilung die Heizkostenabrechnung.</p>\n<p><strong>7. Aufzug.</strong> Hierzu zählen Strom, regelmäßige Sicherheitsprüfungen, Reinigung und laufende Wartung. Ziehe Reparaturen aus Vollwartungsverträgen ab.</p></details>\n<details><summary>8 bis 12 · Reinigung, Außenflächen und Gebäude</summary>\n<p><strong>8. Straßenreinigung und Müll.</strong> Beispiele sind Müllabfuhr, Straßenreinigung und Winterdienst.</p>\n<p><strong>9. Gebäudereinigung und Ungezieferbekämpfung.</strong> Hierzu zählen die Reinigung gemeinsamer Flächen und laufende Maßnahmen zur Schädlingsbekämpfung.</p>\n<p><strong>10. Gartenpflege.</strong> Dazu gehören Rasenmähen, Gehölzpflege und die Pflege von Spielplätzen.</p>\n<p><strong>11. Beleuchtung.</strong> Dazu zählt Strom für gemeinsam genutzte Flure, Keller, Treppen und Außenbeleuchtung.</p>\n<p><strong>12. Schornsteinreinigung.</strong> Berücksichtige Kehrgebühren nur, wenn sie nicht bereits in der Heizkostenabrechnung stehen.</p></details>\n<details><summary>13 bis 17 · Versicherung, Hauswart und weitere Leistungen</summary>\n<p><strong>13. Sach- und Haftpflichtversicherung.</strong> Prüfe den versicherten Zweck. Gebäudeversicherung und Grundstückshaftpflichtversicherung sind typische Beispiele. Eine Vermögensschadenhaftpflicht der Verwaltung trägst du selbst.</p>\n<p><strong>14. Hauswart.</strong> Prüfe die Tätigkeitsaufstellung. Berücksichtige laufende Betriebsleistungen und ziehe Verwaltung, Reparaturen und Erneuerungen ab.</p>\n<p><strong>15. Antennen-, Kabel- und Glasfaseranlagen.</strong> Seit dem 1. Juli 2024 entfallen die üblichen Kabelanschlussgebühren aus der Betriebskostenabrechnung. Für bestimmte Betriebskosten der Anlage und Glasfaserbereitstellungsentgelte gelten eigene Voraussetzungen.</p>\n<p><strong>16. Gemeinschaftliche Wäschepflege.</strong> Dazu zählen Strom, Reinigung und laufende Überprüfung gemeinschaftlicher Wascheinrichtungen. Vermeide eine doppelte Abrechnung des Wassers.</p>\n<p><strong>17. Sonstige Betriebskosten.</strong> Prüfe, ob die konkrete laufende Leistung im Mietvertrag erfasst ist. Beispiele sind regelmäßige Dachrinnenreinigung und Rauchmelderwartung.</p></details>\n<h3>Rechtsgrundlagen zum Nachlesen</h3>\n<ul><li><a href=\"https://www.gesetze-im-internet.de/betrkv/__1.html\">§ 1 BetrKV – Definition und Ausschlüsse</a></li><li><a href=\"https://www.gesetze-im-internet.de/betrkv/__2.html\">§ 2 BetrKV – alle 17 Kostenarten</a></li><li><a href=\"https://www.gesetze-im-internet.de/bgb/__556.html\">§ 556 BGB – Vereinbarungen über Betriebskosten</a></li><li><a href=\"https://www.gesetze-im-internet.de/bgb/__556a.html\">§ 556a BGB – Verteilung der Betriebskosten</a></li><li><a href=\"https://www.gesetze-im-internet.de/heizkostenv/\">Heizkostenverordnung – Wärme und Warmwasser</a></li><li><a href=\"https://www.gesetze-im-internet.de/co2kostaufg/\">CO₂-Kostenaufteilungsgesetz – Aufteilung zwischen Mieter und Vermieter</a></li></ul>"},"immobilien-abc":{"title":"Begriffe von A bis Z","description":"<p>Wichtige Begriffe rund um Kauf, Notar, Finanzierung, Vermietung und die ImmoCheck-Rechner – einfach erklärt und mit Beispielen.</p>","seoTitle":"Immobilien ABC – Immobilienbegriffe einfach erklärt | Neustart ImmoCheck","metaDescription":"Immobilienbegriffe rund um Kauf, Notar, Finanzierung und Vermietung – verständlich erklärt mit Beispielen.","headerTitle":"Immobilien ABC","headerDescription":"Immobilienwissen einfach erklärt – mit Beispielen aus der Praxis."},"welcome":{"title":"Deine Immobilien. Klar gerechnet.","description":"<p>Für private Vermieter, die ihre Immobilien selbst im Blick behalten möchten: verständliche Rechner und eine schlanke Mieterabrechnung – ohne die Komplexität einer großen Verwaltungssoftware.</p><p>Von der ersten Kaufentscheidung bis zur jährlichen Abrechnung bekommst du klare Schritte und nachvollziehbare Ergebnisse – alles an einem Ort.</p>","seoTitle":"Immobilienrechner & Mieterabrechnung | ImmoCheck","metaDescription":"Immobilien einfach berechnen und Nebenkosten für Mieter verständlich abrechnen. Schlanke Online-Tools für private Vermieter in Deutschland.","headerTitle":"Deine Immobilie. Dein Plan. Dein Überblick.","headerDescription":"Plane deinen Immobilienkauf, prüfe deine Finanzierung und vergleiche deine Möglichkeiten."},"settlement":{"title":"Nebenkostenabrechnung","description":"<p>Erstelle die jährliche Mieterabrechnung für deine Mietwohnung Schritt für Schritt. Erfasse Kosten, ordne sie verständlich zu und behalte die Abrechnung für deine Mieter im Blick.</p><h3>Betriebskosten nachvollziehbar zuordnen</h3><p>ImmoCheck konzentriert sich auf das, was private Vermieter wirklich brauchen: eine klare Abrechnung ohne den Ballast einer umfassenden Hausverwaltungssoftware. Eine Mieterabrechnung stellt den Betriebskostenanteil der Wohnung den Vorauszahlungen gegenüber. Daraus ergibt sich ein Guthaben oder eine Nachzahlung.</p><h3>Unterlagen, Verteilung und Wirtschaftlichkeit prüfen</h3><p>Für Mietwohnungen in Deutschland brauchst Du Belege, Abrechnungszeitraum und einen passenden Verteilerschlüssel. Berücksichtige Mietdauer, Fläche oder Verbrauch und trenne umlagefähige Betriebskosten von Eigentümerkosten. Eine Hausgeldabrechnung ist noch keine fertige Mieterabrechnung. Den wirtschaftlichen Überblick bietet der <a href=\"/vermietung/\">Vermietungsrechner</a>; Informationen zum Abrechnungsangebot findest Du unter <a href=\"/preise/\">Preise</a>.</p>","seoTitle":"Mieterabrechnung für Vermieter einfach erstellen | ImmoCheck","metaDescription":"Mieterabrechnung für Mietwohnungen in Deutschland einfach vorbereiten: Kosten erfassen, übersichtlich zuordnen und die Jahresabrechnung nachvollziehbar erstellen.","boxTitle":"Was gehört in eine nachvollziehbare Mieterabrechnung?","headerTitle":"Nebenkostenabrechnung","headerDescription":"Betriebskosten erfassen, WEG-Belege prüfen und die Jahresabrechnung erstellen.","guidance":"<p>Grundsätzlich kommen laufende Kosten des bestimmungsgemäßen Betriebs von Gebäude und Grundstück in Betracht, wenn ihre Übernahme im Mietvertrag wirksam vereinbart ist. Die Hausgeldabrechnung der Eigentümergemeinschaft ist deshalb nicht automatisch die Betriebskostenabrechnung für deinen Mieter.</p><h4>Typischerweise umlagefähige Betriebskosten</h4><p>Grundsteuer, Wasser und Abwasser, Heizung und Warmwasser, Aufzugsbetrieb, Müllabfuhr, Straßen- und Gebäudereinigung, Gartenpflege, Allgemeinbeleuchtung, Schornsteinreinigung, Gebäude- und Gebäudehaftpflichtversicherung sowie der betriebliche Anteil der Hauswartkosten. Auch weitere Kostenarten nach § 2 BetrKV können unter den jeweiligen Voraussetzungen berücksichtigt werden.</p><h4>Nicht umlagefähige Eigentümerkosten</h4><p>Verwaltervergütung, Verwaltungskosten, Reparaturen, Instandhaltung, Instandsetzung, Zuführungen zur Erhaltungsrücklage, Finanzierungskosten und Bankgebühren der Eigentümergemeinschaft bleiben grundsätzlich beim Eigentümer. Gemischte Positionen, etwa Hausmeisterleistungen mit Reparaturanteil, müssen getrennt werden.</p><h4>Was musst du im Mietvertrag prüfen?</h4><p>Prüfe, ob Betriebskosten überhaupt vereinbart wurden, ob einzelne Kosten ausgeschlossen sind, ob Vorauszahlungen oder eine Pauschale vereinbart sind und welcher Verteilerschlüssel gilt. Sonstige Betriebskosten müssen grundsätzlich konkret bezeichnet sein. Zwingende gesetzliche Vorgaben gehen entgegenstehenden Vertragsregelungen vor.</p><h4>Wasser, Warmwasser und Heizung richtig zuordnen</h4><p>Prüfe, welche Beträge bereits in der Heizkostenabrechnung enthalten sind. Wasser, Abwasser und Warmwasserbereitung dürfen nicht doppelt angesetzt werden. Bei unklaren Sammelpositionen prüfe die Originalbelege und die Aufteilung, bevor du sie übernimmst.</p><h4>Gesetzliche Grundlagen</h4><ul><li><a href=\"https://www.gesetze-im-internet.de/betrkv/__1.html\">§ 1 BetrKV – Begriff und Abgrenzung</a></li><li><a href=\"https://www.gesetze-im-internet.de/betrkv/__2.html\">§ 2 BetrKV – Kostenarten</a></li><li><a href=\"https://www.gesetze-im-internet.de/bgb/__556.html\">§ 556 BGB – Vereinbarung und Abrechnung</a></li><li><a href=\"https://www.gesetze-im-internet.de/bgb/__556a.html\">§ 556a BGB – Abrechnungsmaßstab</a></li><li><a href=\"https://www.gesetze-im-internet.de/heizkostenv/\">Heizkostenverordnung</a></li><li><a href=\"https://www.gesetze-im-internet.de/co2kostaufg/\">CO₂-Kostenaufteilungsgesetz</a></li></ul><p>Die Hinweise dienen der Orientierung. Entscheidend sind der konkrete Mietvertrag, die tatsächlichen Kosten und die geltenden gesetzlichen Vorgaben.</p>"},"prices":{"title":"Klare Preise für deine Mieterabrechnung","description":"<p>Du siehst vor dem Start, welche Leistung enthalten ist und was deine Abrechnung kostet. So kannst du den Aufwand und den Preis für deine Mietwohnung klar einschätzen.</p><p>Die Abrechnung bleibt eine gezielte Einzelfunktion – ohne ein umfangreiches Verwaltungspaket buchen zu müssen.</p>","seoTitle":"Preise für die Mieterabrechnung | ImmoCheck","metaDescription":"Informiere dich über Preise und enthaltene Leistungen für die digitale Mieterabrechnung deiner Mietwohnung. Klar ausgewiesen vor dem Start.","headerTitle":"Klare Preise für deine Mieterabrechnung","headerDescription":"Preise und Leistungen für die digitale Mieterabrechnung auf einen Blick."},"why":{"title":"Warum ImmoCheck? Immobilien im Blick, ohne Verwaltungsballast","description":"<p>ImmoCheck verbindet verständliche Rechner für Immobilienentscheidungen mit einer gezielten Mieterabrechnung für private Vermieter. Du nutzt genau die Werkzeuge, die du brauchst – ohne dich erst in eine große Verwaltungsplattform einarbeiten zu müssen.</p><ul><li>Klare Schritte statt komplizierter Software</li><li>Rechner und Mieterabrechnung an einem Ort</li><li>Für private Vermieter mit überschaubarem Immobilienbestand</li></ul>","seoTitle":"Warum ImmoCheck? Immobilien einfach berechnen & abrechnen","metaDescription":"ImmoCheck bietet privaten Vermietern verständliche Immobilienrechner und eine schlanke Mieterabrechnung – fokussiert, übersichtlich und ohne Verwaltungsballast.","headerTitle":"Warum ImmoCheck? Immobilien im Blick, ohne Verwaltungsballast","headerDescription":"Immobilienrechner und Mieterabrechnung für private Vermieter – einfach und übersichtlich."},"contact":{"title":"Fragen zu ImmoCheck? Wir helfen dir weiter.","description":"<p>Du möchtest wissen, wie ImmoCheck deine Immobilienberechnung oder Mieterabrechnung unterstützt? Schreib uns – wir beantworten deine Fragen verständlich und direkt.</p><p><a href=\"mailto:{{company.email}}\">Kontakt per E-Mail aufnehmen</a></p>","seoTitle":"Kontakt zu ImmoCheck | Immobilienrechner & Mieterabrechnung","metaDescription":"Kontaktiere ImmoCheck bei Fragen zu Immobilienrechnern und zur Mieterabrechnung für private Vermieter. Wir helfen dir gerne weiter.","headerTitle":"Fragen zu ImmoCheck? Wir helfen dir weiter.","headerDescription":"Fragen zu den Rechnern oder zur Mieterabrechnung? Nimm Kontakt mit uns auf."},"login":{"title":"Bei ImmoCheck anmelden","description":"<p>Die Anmeldung für persönliche Nutzerkonten wird derzeit vorbereitet. Bis dahin kannst du die öffentlich verfügbaren Immobilienrechner direkt ohne Anmeldung nutzen.</p>","seoTitle":"Bei ImmoCheck anmelden","metaDescription":"Melde dich bei ImmoCheck an und öffne deine persönlichen Funktionen.","noindex":true,"headerTitle":"Bei ImmoCheck anmelden","headerDescription":"Melde dich bei ImmoCheck an und öffne deine persönlichen Funktionen."},"about":{"title":"Über uns","description":"<p>Neustart ImmoCheck unterstützt private Eigentümerinnen und Eigentümer dabei, Immobilienentscheidungen verständlich zu berechnen und Nebenkosten nachvollziehbar abzurechnen.</p><p>Die digitalen Werkzeuge konzentrieren sich auf die Aufgaben, die im Alltag wirklich zählen – klar geführt und ohne unnötigen Verwaltungsaufwand.</p>","seoTitle":"Über uns | Neustart ImmoCheck","metaDescription":"Erfahre, wie Neustart ImmoCheck private Eigentümerinnen und Eigentümer bei Immobilienentscheidungen und der Mieterabrechnung unterstützt.","headerTitle":"Über uns","headerDescription":"Lerne Neustart ImmoCheck und die Vorteile für private Immobilieneigentümer kennen."},"budget":{"title":"Welches Immobilienbudget passt zu Deinem Alltag?","description":"<p>Ein tragfähiges Immobilienbudget beginnt mit dem Betrag, der nach Deinen regelmäßigen Ausgaben und einer Reserve übrig bleibt. Zusammen mit dem verfügbaren Eigenkapital ergibt sich daraus eine Orientierung für die Immobiliensuche in Deutschland. Entscheidend ist, welche Belastung langfristig zu Deinem Haushalt passt.</p><h3>Einnahmen, Ausgaben und Reserven vollständig erfassen</h3><p>Berücksichtige sichere Einnahmen, bestehende Verpflichtungen und absehbare Veränderungen. Plane Rücklagen für unerwartete Ausgaben ein. Kaufnebenkosten und geplante Sanierungen gehören zusätzlich zum Kaufpreis in Deine Rechnung; setze die Annahmen passend zum Standort und zum Zustand des Objekts an.</p><h3>Vom Suchbudget zur konkreten Wunschimmobilie</h3><p>Mit dem <a href=\"/eigennutzung/\">Eigenheim-Rechner</a> prüfst Du anschließend ein bestimmtes Haus oder eine Eigentumswohnung. Der <a href=\"/finanzierungsrechner/\">Finanzierungsrechner</a> vertieft Rate, Zinsbindung und Restschuld. Das Budget ist eine Planungshilfe und ersetzt keine individuelle Kreditzusage.</p>","seoTitle":"","metaDescription":"","headerTitle":"Wie viel Immobilie kannst du dir leisten?","headerDescription":"Berechne deinen finanziellen Spielraum anhand von Einkommen, Ausgaben und Eigenkapital."},"own":{"title":"Welche Gesamtkosten entstehen beim eigenen Haus oder der eigenen Wohnung?","description":"<p>Für ein selbst genutztes Eigenheim zählt neben dem Kaufpreis auch, was nach dem Einzug monatlich übrig bleibt. Kaufnebenkosten, Sanierung und laufende Ausgaben verändern die tatsächliche Belastung. Eine gemeinsame Übersicht hilft Dir, Häuser und Eigentumswohnungen in Deutschland auf derselben Grundlage zu vergleichen.</p><h3>Laufende Kosten nachvollziehbar eintragen</h3><p>Erfasse beim Haus Energie, Grundsteuer, Versicherungen und Instandhaltung. Bei einer Eigentumswohnung berücksichtige das Hausgeld und zusätzliche Kosten, die darin noch nicht enthalten sind. Trage jeden Posten nur einmal ein und halte eine Reserve für Reparaturen und Veränderungen Deiner Lebenssituation frei.</p><h3>Budget und Finanzierung sinnvoll verbinden</h3><p>Der <a href=\"/budget/\">Budgetrechner</a> klärt zuerst Deinen grundsätzlichen Spielraum. Hier ordnest Du die Kosten einer konkreten Immobilie ein. Im <a href=\"/finanzierungsrechner/\">Finanzierungsrechner</a> vergleichst Du anschließend Rate, Sondertilgungen und die verbleibende Restschuld.</p>","seoTitle":"","metaDescription":"","headerTitle":"Kannst Du Dir Dein Eigenheim leisten?","headerDescription":"Berechne Kaufpreis, Nebenkosten, Sanierung und Finanzierung für Dein Eigenheim."},"finance":{"title":"Wie verteilen sich Kreditrate, Zinsen und Tilgung?","description":"<p>Bei einem Annuitätendarlehen besteht die regelmäßige Kreditrate aus Zinsen und Tilgung. Die Tilgung verringert die Darlehensschuld; die Zinsen sind die Kosten für das geliehene Geld. Für Deine Immobilienfinanzierung in Deutschland lohnt sich deshalb der Blick auf den gesamten Verlauf und nicht nur auf die erste Monatsrate.</p><h3>Zinsbindung, Sondertilgung und Restschuld vergleichen</h3><p>Erfasse Darlehensbetrag, Zinssatz und Tilgung mit nachvollziehbaren Annahmen. Vergleiche, wie Sondertilgungen und unterschiedliche Zeiträume die Restschuld beeinflussen. Eine niedrige Anfangsrate bedeutet nicht automatisch, dass die Finanzierung insgesamt günstiger ist; betrachte auch die Anschlussfinanzierung.</p><h3>Kreditplanung mit dem Kaufvorhaben abstimmen</h3><p>Im <a href=\"/budget/\">Budgetrechner</a> ordnest Du die Rate in Deinen Haushalt ein. Der <a href=\"/eigennutzung/\">Eigenheim-Rechner</a> ergänzt Kaufnebenkosten, Sanierung und laufende Objektkosten. Verwende für einen konkreten Vergleich die Konditionen Deiner vorliegenden Darlehensangebote.</p>","seoTitle":"","metaDescription":"","headerTitle":"Finanzierungsrechner","headerDescription":"Berechne Kreditrate, Zinsen, Tilgung, Sondertilgungen und Restschuld Deines Darlehens."},"rent":{"title":"Was bleibt von der Miete nach Kosten und Finanzierung?","description":"<p>Eine vermietete Wohnung ist nicht allein wegen einer hohen Mieteinnahme wirtschaftlich. Entscheidend ist, welcher Betrag nach laufenden Eigentümerkosten, Rücklagen und Kreditrate übrig bleibt. Die Vermietungskalkulation hilft Dir, eine Kapitalanlage in Deutschland anhand Deiner eigenen Annahmen einzuordnen.</p><h3>Mietrendite und laufenden Geldfluss unterscheiden</h3><p>Die Mietrendite beschreibt das Verhältnis von Mieteinnahmen zum eingesetzten Kauf- oder Gesamtaufwand. Der Cashflow betrachtet dagegen die laufenden Ein- und Auszahlungen. Berücksichtige auch Leerstand, Instandhaltung und nicht umlagefähige Kosten, statt die Warmmiete vollständig als verfügbaren Ertrag anzusetzen.</p><h3>Finanzierung und Betriebskosten getrennt betrachten</h3><p>Mit dem <a href=\"/finanzierungsrechner/\">Finanzierungsrechner</a> prüfst Du die Darlehensbelastung genauer. Die <a href=\"/nebenkostenabrechnung/\">Mieterabrechnung</a> betrifft die Zuordnung und Abrechnung von Betriebskosten mit Deinen Mietern. Passe Miete und Kosten an das konkrete Objekt und seinen Standort an.</p>","seoTitle":"","metaDescription":"","headerTitle":"Lohnt sich diese Mietwohnung?","headerDescription":"Prüfe Mieteinnahmen, Kosten, Finanzierung, Cashflow und Rendite Deiner Mietwohnung."},"flip":{"title":"Welche Kosten bestimmen den Erfolg eines Fix-&-Flip-Projekts?","description":"<p>Beim Fix &amp; Flip soll eine Immobilie nach dem Kauf und einer Aufwertung wieder verkauft werden. Ob sich das Vorhaben rechnet, hängt vom gesamten Projektaufwand und einem realistischen Verkaufserlös ab. Für Objekte in Deutschland sollten deshalb auch Nebenkosten, Finanzierung und die geplante Haltedauer in die Kalkulation einfließen.</p><h3>Sanierung, Zeitbedarf und Verkauf realistisch ansetzen</h3><p>Gliedere Maßnahmen und Kostenschätzungen nachvollziehbar und ergänze eine Reserve. Prüfe, was längere Bauzeiten, höhere Ausgaben oder ein niedrigerer Verkaufspreis am Ergebnis ändern. Ein rechnerischer Überschuss ist noch kein gesicherter Gewinn; auch Steuern und Verkaufsnebenkosten hängen vom konkreten Fall ab.</p><h3>Kapitalbedarf und Kreditbelastung abgleichen</h3><p>Der <a href=\"/budget/\">Budgetrechner</a> hilft Dir, den eigenen finanziellen Spielraum einzuordnen. Mit dem <a href=\"/finanzierungsrechner/\">Finanzierungsrechner</a> betrachtest Du die Darlehensrate genauer. Vergleiche Deine Annahmen mit Angeboten und passenden Objekten im örtlichen Markt.</p>","seoTitle":"","metaDescription":"","headerTitle":"Lohnt sich dieses Objekt?","headerDescription":"Prüfe Kaufpreis, Sanierung, Verkaufskosten, Gewinn und Rendite Deines Fix-&-Flip-Projekts."}};
  const legacySettlementDescription="<p>Erstelle die jährliche Mieterabrechnung für deine Mietwohnung Schritt für Schritt. Erfasse Kosten, ordne sie verständlich zu und behalte die Abrechnung für deine Mieter im Blick.</p><p>ImmoCheck konzentriert sich auf das, was private Vermieter wirklich brauchen: eine klare Abrechnung ohne den Ballast einer umfassenden Hausverwaltungssoftware.</p>";
  const fonts={system:'-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',arial:'Arial,Helvetica,sans-serif',verdana:'Verdana,Geneva,sans-serif',georgia:'Georgia,"Times New Roman",serif',trebuchet:'"Trebuchet MS",Arial,sans-serif'};
  const homeFields={"homeTitle": {"label": "Startseite · Titel im Headerbild", "max": 240, "default": "Deine Immobilie. Dein Plan. Dein Überblick."}, "homeDescription": {"label": "Startseite · Kurzbeschreibung im Headerbild", "max": 500, "default": "Plane deinen Immobilienkauf, prüfe deine Finanzierung und vergleiche deine Möglichkeiten. Oder bereite die Mieterabrechnung vor – wähle einfach das passende Werkzeug für dein Vorhaben."}};
  // Layout controls are independent of access permissions and the retired tile bars.
  const navigationItems=['budget','own','rent','flip','finance','settlement','settlementApp'];
  const navigationPages=["website","company","budget","own","rent","flip","finance","settlement","settlementApp","prices","why","immobilien-abc","about","contact","login","impressum","agbs","datenschutz","haftungsausschluss","widerruf","avv","cookie-hinweis","admin"];
  const navigationSections=['header','dropdown'];
  function navigationVisibility(raw){
    const result={header:{},dropdown:{}};
    for(const section of navigationSections)for(const screen of ['mobile','desktop']){
      const current=raw?.[section]?.[screen];
      const keys=section==='dropdown'?navigationPages:navigationItems;
      result[section][screen]=Object.fromEntries(keys.map(key=>{
        const fallback=key==='settlementApp'?'settlement':key;
        const previous=section==='dropdown'?(raw?.[key==='website'?'dropdownHome':'dropdownOther']?.[screen]?.dropdown??raw?.[screen]?.dropdown):undefined;
        return [key,(current?.[key]??current?.[fallback]??previous)!==false];
      }));
    }
    return result;
  }
  const layoutDefaults={font:'system',bodySize:16,subtextSize:14,hintSize:12,h1:30,h2:18,h3:22,h4:16,cornerRadius:22,expandBackground:'#FDE68A',expandBorder:'#FDE68A',expandGlyphSize:19.2,expandPadding:0,footerExpandBackground:'#EDF3FF',footerExpandBorder:'#C7D8FF',footerExpandInk:'#2563EB',footerExpandGlyphSize:16,footerExpandPadding:0,background:'#F5F7FB',text:'#172033',buttonBackground:'#0F172A',buttonText:'AUTO',greenBackground:'#075C55',greenText:'AUTO',redBackground:'#B42318',redText:'AUTO',highlightBackground:'#FDE68A',highlightGoodBackground:'#F0FDF4',highlightWarningBackground:'#FECACA',outerBackground:'#F6F1E9'};
  let published=null,current=null;
  let settingsReady=false,initPending=null,settingsEpoch=0;
  const text=(v,max=2000)=>typeof v==='string'?v.trim().slice(0,max):'';
  function httpUrl(v){try{const u=new URL(text(v));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';}catch(_){return '';}}
  function websiteUrl(v){const value=text(v);return httpUrl(/^[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]|$)/i.test(value)?'https://'+value:value);}
  function validFavicon(v){return typeof v==='string' && v.length<=400000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)?v:'';}
  // Add only explicitly introduced glossary entries to older custom catalogs.
  // Once an administrator saves the migrated catalog, later deletions stay deleted.
  const abcCatalogVersion=2;
  function mergeAbcCatalog(rows,defaults,version){
    if(version>=abcCatalogVersion||rows.some(row=>row.id==='break-even-miete'))return rows;
    const entry=defaults.find(row=>row.id==='break-even-miete');
    if(!entry)throw Error('Der neue ABC-Begriff Break-even-Miete fehlt im Standardkatalog.');
    const equivalent=rows.find(row=>String(row.term||'').trim().toLocaleLowerCase('de')===entry.term.toLocaleLowerCase('de'));
    if(equivalent)return rows.map(row=>row===equivalent?{...row,id:entry.id}:row);
    return [...rows,entry];
  }
  function normalize(raw){
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||raw.version!==1)throw new Error('Ungültiges Konfigurationsformat (Version 1 erforderlich).');
    const s={version:1,seoIndexing:{},company:{},layout:{},social:{},content:{},favicon:validFavicon(raw.favicon),websiteLogo:validFavicon(raw.websiteLogo),appleTouchIcon:typeof raw.appleTouchIcon==='string' && raw.appleTouchIcon.length<=400000 && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(raw.appleTouchIcon)?raw.appleTouchIcon:'',meta:{immobilienABCVersion:raw.meta?.immobilienABCVersion===2?2:1,immobilienABC:typeof raw.meta?.immobilienABC==='string'&&raw.meta.immobilienABC.length<=200000?raw.meta.immobilienABC:''},reporting:{},sharing:{text:text(raw.sharing?.text??'Immobilien verstehen. Sicherer entscheiden.',160),image:validFavicon(raw.sharing?.image)},mediaLibrary:{}};
    s.settlementLetterDefault=typeof raw.settlementLetterDefault==='string'&&raw.settlementLetterDefault.length<=100000?raw.settlementLetterDefault:'';
    s.navigationVisibility=navigationVisibility(raw.navigationVisibility);for(const [id,item] of Object.entries(raw.mediaLibrary||{})){if(!/^[a-f0-9-]{36}$/i.test(id)||!item||typeof item!=='object')continue;const name=typeof item.name==='string'?item.name.slice(0,255):'',type=item.type;if((type==='image'||type==='pdf')&&name)s.mediaLibrary[id]={id,name,type};}
    for(const [key,defaultIndex] of Object.entries(seoRouteDefaults))s.seoIndexing[key]=key==='admin'||key==='login'?false:(typeof raw.seoIndexing?.[key]==='boolean'?raw.seoIndexing[key]:defaultIndex);
    const legacyBillingSuffix="<h3>So funktioniert die Mieterabrechnung</h3><p>Du hast bereits eine WEG-Jahresabrechnung? Später kannst du sie hochladen und die erkannten Angaben überprüfen. Alternativ erfasst du deine Betriebskosten selbst. Beide Wege führen dich mit wenigen Schritten zur fertigen Abrechnung.</p><p>Für die Abrechnung benötigst du die Angaben zur Wohnung, zum Mietverhältnis und zu den geleisteten Vorauszahlungen. Der automatische Import und die manuelle Erfassung befinden sich derzeit noch in Entwicklung.</p>";
    for(const [key,defaults] of Object.entries(contentPageDefaults)){const value=(raw.content||raw.meta?.content)?.[key]||{};s.content[key]={mobileReadMore:value.mobileReadMore!==false,title:text(value.title,240)||defaults.title,description:contentText(value.description)||defaults.description,seoTitle:text(value.seoTitle,200)||defaults.seoTitle,metaDescription:text(value.metaDescription,500)||defaults.metaDescription,headerTitle:text(value.headerTitle??published?.content?.[key]?.headerTitle??defaults.headerTitle??'',70),headerDescription:text(value.headerDescription??published?.content?.[key]?.headerDescription??defaults.headerDescription??'',90),noindex:key==='login'||!s.seoIndexing[key]};if(key==='settlement'){s.content[key].boxTitle=text(value.boxTitle,240)||defaults.boxTitle;s.content[key].guidance=contentText(value.guidance)||defaults.guidance;if(value.description&&!value.boxTitle)s.content[key].description=value.description===legacySettlementDescription?defaults.description:value.description;
      const description=s.content[key].description.trimEnd();
      if(description.endsWith(legacyBillingSuffix)){
        const preceding=description.slice(0,-legacyBillingSuffix.length);
        if(/<h[1-6]\b[^>]*>\s*So funktioniert die Mieterabrechnung\s*<\/h[1-6]>/i.test(preceding))s.content[key].description=preceding;
      }
    }}
    const savedContent=raw.content||raw.meta?.content||{};
    s.content.hausgeld.boxTitle=text(savedContent.hausgeld?.boxTitle,240)||contentPageDefaults.hausgeld.boxTitle;
    const previousGuide=contentText(savedContent.settlement?.guidance);
    if(!savedContent.hausgeld?.description&&previousGuide&&previousGuide!==contentPageDefaults.settlement.guidance)s.content.hausgeld.description=previousGuide;
    companyFields.forEach(([k])=>s.company[k]=text(raw.company?.[k]));
    s.company.website=websiteUrl(raw.company?.website);
    for(const key of ['postalCode','city'])s.company[key]=s.company[key].replace(/\s+/g,' ');
    s.imageAlts={};Object.entries(imageAltDefaults).forEach(([k,v])=>s.imageAlts[k]=text(raw.imageAlts?.[k]??v,300).replace(/\s+/g,' '));
    for(const [k,v] of Object.entries(layoutDefaults)){
      const x=raw.layout?.[k];
      if(k==='font')s.layout[k]=Object.hasOwn(fonts,x)?x:v;
      else if(typeof v==='number'){const n=Number(x);const min=k==='cornerRadius'?0:k==='expandPadding'||k==='footerExpandPadding'?0:k==='expandGlyphSize'||k==='footerExpandGlyphSize'?8:10,max=k==='cornerRadius'?40:k==='expandPadding'?6:k==='expandGlyphSize'?24:k==='footerExpandPadding'?3:k==='footerExpandGlyphSize'?32:72;s.layout[k]=Number.isFinite(n)&&n>=min&&n<=max?n:v;}
      else s.layout[k]=/Text$/.test(k)&&x==='AUTO'?'AUTO':/^#[0-9a-f]{6}$/i.test(x)?x.toUpperCase():v;
    }
    portals.forEach(([k])=>s.social[k]=httpUrl(raw.social?.[k]));
    if(!raw.meta?.finance)raw={...raw,meta:{...raw.meta,finance:{"title": "Finanzierungsrechner: Rate & Restschuld | Neustart ImmoCheck", "description": "Berechne deine monatliche Kreditrate, Zinsen, Tilgung und Restschuld. Vergleiche Laufzeiten und prüfe, wie Sondertilgungen deine Finanzierung verändern.", "googleTag": ""}}};
    pages.forEach(([k])=>{const tag=text(raw.meta?.[k]?.googleTag,40).toUpperCase();s.meta[k]={title:text(raw.meta?.[k]?.title,200),description:text(raw.meta?.[k]?.description,500),googleTag:/^(G|GT)-[A-Z0-9]{4,30}$/.test(tag)?tag:''};});
    for(const [key,field] of Object.entries(homeFields))s.meta.website[key]=text(raw.meta?.website?.[key],field.max)||field.default;
    const propertyId=text(raw.reporting?.propertyId,20),clientId=text(raw.reporting?.clientId,200);
    s.reporting={propertyId:/^[0-9]{1,20}$/.test(propertyId)?propertyId:'',clientId:/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)?clientId:''};
    s.legal={};for(const key of Object.keys(legalLabels)){const value=raw.legal?.[key];if(value!==undefined&&typeof value!=='string')throw new Error('Ungültiger HTML-Text: '+legalLabels[key]);if(value?.length>100000)throw new Error('HTML-Text zu lang (maximal 100.000 Zeichen): '+legalLabels[key]);s.legal[key]=value||'';}
    if(raw.legal?.budgetStatisticsIntegrated!==true){for(const key of ['cookie-hinweis','datenschutz'])if(s.legal[key])s.legal[key]=appendBudgetStatisticsNotice(key,s.legal[key]);}
    s.legal.budgetStatisticsIntegrated=true;
    s.access={};for(const key of ['registrationBlocked','loginBlocked','calculators','pdfDownload','pdfShare','budgetInsightsLoginRequired']){const value=raw.access?.[key];if(value!==undefined&&typeof value!=='boolean')throw new Error('Ungültige Zugangsregel: '+key);s.access[key]=value??!['registrationBlocked','loginBlocked','budgetInsightsLoginRequired'].includes(key);}
    s.access.totp={};for(const role of ['admin','user']){const value=raw.access?.totp?.[role]??'optional';if(!['disabled','optional','required'].includes(value))throw Error('Ungültige 2FA-Regel.');s.access.totp[role]=value;}
    s.access.mail={};
    for(const key of ['module','central','account']){
      const value=raw.access?.mail?.[key]??'users';
      if(!['all','users','hidden'].includes(value))throw new Error('Ungültiger Zugang zum E-Mail-Versand.');
      s.access.mail[key]=value;
    }
    s.access.mailLimits={};
    for(const [key,maximum] of [['dailyLimit',100],['recipientLimit',10],['sizeLimit',15]]){
      const value=raw.access?.mailLimits?.[key]??maximum;
      if(!Number.isInteger(value)||value<1||value>maximum)throw Error('Ungültiges E-Mail-Versandlimit.');
      s.access.mailLimits[key]=value;
    }
    const allowCopies=raw.access?.mailLimits?.allowCopies??true;
    if(typeof allowCopies!=='boolean')throw Error('Ungültige Einstellung für CC und BCC.');
    s.access.mailLimits.allowCopies=allowCopies;
    s.access.settlement={};for(const key of ["module","app","contacts","properties","billing","reports","sending","statistics","objects","units","objectHeating","unitHeating","objectMeters","unitMeters","objectFinancing","unitFinancing","objectWg","unitWg","subtenants","subtenantConditions","step1","step2","step3","step4","step5","import","manual","edit","view","print","download","share","markSent","settings","heating","meters"]){const value=raw.access?.settlement?.[key]??raw.access?.settlement?.[({objectHeating:'heating',unitHeating:'heating',objectMeters:'meters',unitMeters:'meters',print:'download',markSent:'share',sending:'reports'})[key]]??(['heating','meters','objectHeating','unitHeating','objectMeters','unitMeters'].includes(key)?'users':'all');if(!['all','users','hidden'].includes(value))throw new Error('Ungültiger Zugang zur Nebenkostenabrechnung.');s.access.settlement[key]=value;}
    s.contentSections={};const sectionSettings=raw.contentSections??{};if(!sectionSettings||typeof sectionSettings!=='object'||Array.isArray(sectionSettings)||Object.keys(sectionSettings).length>200)throw new Error('Ungültige Box-Einstellungen.');
    for(const [key,value] of Object.entries(sectionSettings)){if(!/^[a-z0-9][a-z0-9._-]{0,120}$/.test(key)||!value||typeof value!=='object'||Array.isArray(value))throw new Error('Ungültige Box-Einstellung: '+key);for(const field of ['visible','guestAllowed'])if(value[field]!==undefined&&typeof value[field]!=='boolean')throw new Error('Ungültige Box-Einstellung: '+key);s.contentSections[key]={visible:value.visible??true,guestAllowed:value.guestAllowed??true};}
    // Preserve rules saved before visible heading changes; canonical keys stay permanent.
    const sectionAliases={
      'budget.deine-mogliche-finanzierung':['budget.wieviel-haus-kann-ich-mir-leisten'],
      'budget.3-annahme-zur-moglichen-finanzierung':['budget.3-was-kostet-eine-immobilie','budget.3-finanzierung-und-nebenkosten'],
      'budget.monatliche-belastung-und-restschuld':['budget.monatliche-tilgung-und-restschuld']
    };
    for(const [canonical,aliases] of Object.entries(sectionAliases)){
      if(!s.contentSections[canonical]){
        const previous=aliases.slice().reverse().find(key=>s.contentSections[key]);
        if(previous)s.contentSections[canonical]={...s.contentSections[previous]};
      }
    }
    // Legacy global PDF flags become initial per-calculator rules only. Explicit
    // choices always win; the general calculator registration policy still applies.
    for(const calculator of ['budget','own','rent','flip','finance'])for(const [suffix,action] of [['pdf-download','pdfDownload'],['pdf-share','pdfShare']]){
      const key=calculator+'.'+suffix;
      if(!s.contentSections[key])s.contentSections[key]={visible:true,guestAllowed:s.access[action]!==false};
    }
    // Retire only the wrong Eigennutzung rule; the real Fix & Flip rule remains independent.
    delete s.contentSections['own.szenario-was-ware-wenn'];
    if(raw.access?.budgetInsightsLoginRequired===true)for(const [key,field] of [['wo-geht-das-geld-hin','guestAllowed'],['szenario-was-ware-wenn','guestAllowed']]){const match=Object.keys(s.contentSections).find(k=>k.includes(key));if(match)s.contentSections[match][field]=false;}
    // Payment planning only: these flags do not activate any checkout or access gate.
    const paymentFeatures=raw.access?.paidFeatures??{};
    if(!paymentFeatures||typeof paymentFeatures!=='object'||(Array.isArray(paymentFeatures)&&paymentFeatures.length)||Object.keys(paymentFeatures).length>250)throw new Error('Ungültige Zahlungsmerkmale.');
    s.access.paidFeatures={};
    for(const key of Object.keys(paymentFeatures).sort()){
      if(typeof paymentFeatures[key]!=='boolean')throw new Error('Ungültiges Zahlungsmerkmal.');
      const valid=Object.hasOwn(s.contentSections,key)||key.startsWith('settlement.')&&Object.hasOwn(s.access.settlement,key.slice(11));
      if(valid&&paymentFeatures[key])s.access.paidFeatures[key]=true;
    }
    s.meta.content=s.content;
    return s;
  }
  function pageMeta(s,key){const c=s.content[key]||{},m=s.meta[key]||{};return {title:c.seoTitle||m.title||s.meta.website.title||'Neustart ImmoCheck',description:c.metaDescription||m.description||s.meta.website.description||''};}
  function setMeta(selector,attrs,value){let el=document.head.querySelector(selector);if(!el){el=document.createElement('meta');Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));document.head.append(el);}el.content=value;}
  function applyMeta(s,key){
    const m=pageMeta(s,key);document.title=m.title;
    setMeta('meta[name="description"]',{name:'description'},m.description);
    const routeKey=key==='company'&&/\/impressum\//.test(location.pathname)?'impressum':key;
    const blocked=routeKey==='admin'||routeKey==='login'||s.seoIndexing?.[routeKey]===false;
    // An explicit noindex,nofollow on the HTML page (especially GitHub preview) is a hard crawl lock.
    if(!document.head.querySelector('meta[name="robots"][content="noindex,nofollow"]'))setMeta('meta[name="robots"]',{name:'robots'},blocked?'noindex,follow':'index,follow');
    setMeta('meta[property="og:title"]',{property:'og:title'},m.title);
    setMeta('meta[property="og:description"]',{property:'og:description'},m.description);
    setMeta('meta[name="twitter:title"]',{name:'twitter:title'},m.title);
    setMeta('meta[name="twitter:description"]',{name:'twitter:description'},m.description);
    const path=(key==='company' && /\/impressum\//.test(location.pathname))?'impressum/':(pages.find(p=>p[0]===key)?.[2]||({hausgeld:'nebenkostenabrechnung/?modus=upload&info=umlagefaehigkeit-hausgeld',settlement:'nebenkostenabrechnung/',prices:'preise/',why:'warum-immocheck/','immobilien-abc':'immobilien-abc/',about:'ueber-uns/',contact:'kontakt/',login:'anmelden/'}[key])||'');
    let canonical=document.querySelector('link[rel="canonical"]');if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.append(canonical);}canonical.href=new URL(path,ROOT).href;
    setMeta('meta[property="og:url"]',{property:'og:url'},canonical.href);
  }
  function applyLogo(value,alt=current?.imageAlts?.websiteLogo??imageAltDefaults.websiteLogo,website=current?.company?.website){
    const src=validFavicon(value)||new URL('header-logo.png',ROOT).href;
    document.querySelectorAll('.brand-logo-wrap').forEach(wrap=>{
      const inline=wrap.querySelector('svg.brand-logo');
      if(!validFavicon(value)&&inline){const link=wrap.querySelector('a.nic-logo-link');if(link)link.href=websiteUrl(website)||ROOT.href;inline.removeAttribute('aria-labelledby');inline.setAttribute('role','img');inline.setAttribute('aria-label',alt);return;}
      let img=wrap.querySelector('img.brand-logo');
      if(!img){img=document.createElement('img');img.className='brand-logo';img.alt='Neustart ImmoCheck';wrap.replaceChildren(img);}
      let link=wrap.querySelector('a.nic-logo-link');if(!link){link=document.createElement('a');link.className='nic-logo-link';wrap.replaceChildren(link);link.append(img);}link.href=websiteUrl(website)||ROOT.href;link.removeAttribute('target');
      img.alt=alt;img.src=src;img.style.maxHeight='72px';img.style.objectFit='contain';
    });
  }
  function applyHeader(key){
    if(document.body?.matches('.nic-admin-open,.nic-legal-open'))return;
    const name=key==='home'||key==='website'?'welcome':key;
    const values=current?.content[name];
    if(!values)return;
    for(const [id,value] of [['heroTitle',values.headerTitle],['heroText',values.headerDescription]]){
      const element=document.getElementById(id);
      if(!element)continue;
      if(element.textContent!==value)element.textContent=value;
      element.style.display=value?'':'none';
    }
    window.NICHeader?.refresh();
  }
  function calculatorReportMode(s,calculator,action){
    if(!['budget','own','rent','flip','finance'].includes(calculator)||!['pdfDownload','pdfShare'].includes(action))return 'hidden';
    const rule=s?.contentSections?.[calculator+(action==='pdfDownload'?'.pdf-download':'.pdf-share')];
    if(rule?.visible===false)return 'hidden';
    return s?.access?.calculators===false||(rule?rule.guestAllowed===false:s?.access?.[action]===false)?'users':'all';
  }
  function syncCalculatorReportButtons(s,key){
    const calculator=key||document.documentElement?.dataset?.nicPage||document.documentElement?.dataset?.calculator;
    const active=['budget','own','rent','flip','finance'].includes(calculator);
    for(const [action,selector] of [['pdfDownload','.bottom .bottom-save,#nicFinanceModule [data-finance-id="download"]'],['pdfShare','.bottom .bottom-pdf,#nicFinanceModule [data-finance-id="share"]']]){
      const mode=active?calculatorReportMode(s,calculator,action):'all';
      for(const button of document.querySelectorAll?.(selector)||[]){
        if(button.classList?.toggle)button.classList.toggle('nic-calculator-report-hidden',mode==='hidden');
      }
    }
  }
  function apply(s,key){
    current=normalize(s);const l=current.layout;
    let style=document.getElementById('nic-custom-layout');if(!style){style=document.createElement('style');style.id='nic-custom-layout';document.head.append(style);}
    const contrastText=(bg,choice)=>{if(choice!=='AUTO')return choice;const rgb=[1,3,5].map(i=>parseInt(bg.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#000000':'#FFFFFF';};
    const greenText=contrastText(l.greenBackground,l.greenText),blackText=contrastText(l.buttonBackground,l.buttonText),redText=contrastText(l.redBackground,l.redText),highlightText=contrastText(l.highlightBackground,'AUTO');
    const scaledRadius=original=>Math.round(l.cornerRadius*original/22);
    style.textContent=`:root{--bg:${l.background};--ink:${l.text};--nic-outer-bg:${l.outerBackground};--nic-green-bg:${l.greenBackground};--nic-green-text:${greenText};--nic-black-bg:${l.buttonBackground};--nic-black-text:${blackText};--nic-red-bg:${l.redBackground};--nic-red-text:${redText};--nic-highlight-bg:${l.highlightBackground};--nic-highlight-text:${highlightText};--nic-highlight-good-bg:${l.highlightGoodBackground};--nic-highlight-warning-bg:${l.highlightWarningBackground};--nic-expand-bg:${l.expandBackground};--nic-expand-border:${l.expandBorder};--nic-expand-glyph-size:${l.expandGlyphSize}px;--nic-expand-padding:${l.expandPadding}px;--nic-footer-expand-bg:${l.footerExpandBackground};--nic-footer-expand-border:${l.footerExpandBorder};--nic-footer-expand-ink:${l.footerExpandInk};--nic-footer-expand-glyph-size:${l.footerExpandGlyphSize}px;--nic-footer-expand-padding:${l.footerExpandPadding}px;--nic-body-font-size:${l.bodySize}px;--nic-subtext-font-size:${l.subtextSize}px;--nic-hint-font-size:${l.hintSize}px;--nic-h1-font-size:${l.h1}px;--nic-h2-font-size:${l.h2}px;--nic-h3-font-size:${l.h3}px;--nic-h4-font-size:${l.h4}px;--nic-body-font-family:${fonts[l.font]};--nic-header-h1-max:${l.h1}px;--nic-menu-title-size:${l.h2}px;--nic-control-radius:${scaledRadius(10)}px;--nic-button-bg:${l.buttonBackground};--nic-button-text:${blackText};--nic-brand-radius:${l.cornerRadius}px;--nic-footer-radius:${l.cornerRadius}px;--nic-menu-radius:${scaledRadius(16)}px;--nic-bottom-button-radius:${scaledRadius(17)}px}body:not(.nic-admin){font-family:${fonts[l.font]};font-size:var(--nic-body-font-size);color:${l.text};background:${l.outerBackground}!important}body:not(.nic-admin),body:not(.nic-admin) *{font-family:${fonts[l.font]}!important}
body:not(.nic-admin) :is(p,li,td,th,label,button,input,select,textarea,.mini,.hint,.nic-consent,.nic-cookie-custom,.nic-brand-description,.nic-legal-card,.nic-legal-card :where(:not(h1,h2,h3,h4)),.legal-page-card p,.legal-page-card li){font-size:${l.bodySize}px!important;line-height:1.5}
html body:not(.nic-admin) :is(.plus-btn,.market-check-toggle),html body:not(.nic-admin) :is(.own-finance-card,.flip-section-card) details.advanced>summary::after{font-size:var(--nic-expand-glyph-size)!important;line-height:1!important}
html body :is(.bottom .bottom-save,.bottom .bottom-pdf,#nicFinanceModule [data-finance-id]).nic-calculator-report-hidden{display:none!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer,.public-footer),body:not(.nic-admin) :is(.footer-note,.nic-shared-footer,.public-footer) *{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(p,li,.footer-note,.nic-legal-card){overflow-wrap:anywhere}
body:not(.nic-admin) .footer-note{height:auto!important;min-height:0!important}
body:not(.nic-admin) h2{font-size:${l.h2}px!important}body:not(.nic-admin) h3,body:not(.nic-admin) .nic-reno-split-h3{font-size:${l.h3}px!important}body:not(.nic-admin) h4{font-size:${l.h4}px!important}
body:not(.nic-admin) :is(.card,.form-card,.budget-summary,.scenario-card){border-radius:${l.cornerRadius}px!important}
body:not(.nic-admin) .nic-brand-bar{border-radius:0!important}
body:not(.nic-admin) .app>.hero{border-radius:0 0 var(--nic-brand-radius,22px) var(--nic-brand-radius,22px)!important}
body:not(.nic-admin):not(.nic-embed) :is(.app>.footer-note,.app>.nic-shared-footer,.footer-note,.nic-shared-footer){border-radius:var(--nic-footer-radius,22px) var(--nic-footer-radius,22px) 0 0!important}
body:not(.nic-admin) .kpi{border-radius:${scaledRadius(17)}px!important}
body:not(.nic-admin) :is(.info-box,.info-card,.tip-box,.note-box){border-radius:${scaledRadius(14)}px!important}
body:not(.nic-admin) .metric-box{border-radius:var(--nic-control-radius,10px)!important}
body:not(.nic-admin) .equity-capital-note{border-radius:${scaledRadius(12)}px!important}
body:not(.nic-admin) :is(.finance-full-warning,.equity-shortfall-warning){border-radius:${scaledRadius(10)}px!important}
body:not(.nic-admin) :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),select,textarea,button,.button,.btn,[role="button"],.import-label,.nic-clear-reno,.nic-login-button,.nic-account-link,.budget-apply-btn,.save-reno-btn,.nic-green-budget-transfer):where(:not(.nic-demo-indicator)){border-radius:${scaledRadius(10)}px!important}
body:not(.nic-admin) :is(.deal-type-option,.budget-result-card){border-radius:${scaledRadius(16)}px!important}
body:not(.nic-admin) :is(.nic-actions-above-footer .bottom-actions>button,.bottom .bottom-actions>button,.bottom-actions>button){border-radius:var(--nic-bottom-button-radius,17px)!important}
body:not(.nic-admin) .deal-type-row>.deal-type-option{border-radius:${scaledRadius(16)}px!important}
body:not(.nic-admin) .nic-brand-bar .nic-login-button{border-radius:${scaledRadius(16)}px!important}
body:not(.nic-admin) :is(.info-btn,.nic-menu-icon){border-radius:50%!important}
body:not(.nic-admin) .flip-section-card summary{font-size:${l.h2}px!important}body:not(.nic-admin) .section-summary-title{font-size:${l.h2}px!important}body:not(.nic-admin) .section-summary-subtitle{font-size:${l.bodySize}px!important;line-height:1.5}body:not(.nic-admin) .flip-section-card .advanced>summary:after{border-radius:${scaledRadius(11)}px!important}.nic-content-box-hidden{display:none!important}
body:not(.nic-admin) .nic-content-box-guest-overlay{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;border-radius:inherit;background:rgba(248,250,252,.82);color:#94a3b8;text-align:center;font-size:${l.subtextSize}px!important;line-height:1.5;cursor:not-allowed;backdrop-filter:blur(1px)}
body:not(.nic-admin) .nic-content-box-guest-locked{position:relative!important;isolation:isolate}
body:not(.nic-admin) :is(.sub,.subtitle,.card>h2+p,.card>h3+p,.section-subtitle,.nic-brand-description){font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) #budgetExpensesSection .budget-expense-guidance{font-size:var(--nic-body-font-size)!important;line-height:1.5!important}
body:not(.nic-admin) .nic-household-net-income-guidance{font-size:var(--nic-body-font-size)!important;line-height:1.5!important}
body:not(.nic-admin) :is(#budgetSuggestionTotal,.budget-suggestion-actions .suggestion-total,.reno-head-actions .suggestion-total,.nic-budget-proposal-total,.nic-reno-proposal-total,.nic-rental-proposal-total){font-size:var(--nic-subtext-font-size)!important;line-height:1.5!important}
body:not(.nic-admin) #budgetExpensesSection .budget-expense-list .budget-expense-name{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) #budgetExpensesSection .budget-expense-list .budget-expense-name :is(strong,b,.name,.budget-expense-title),body:not(.nic-admin) #budgetExpensesSection .budget-expense-list .budget-expense-name > :first-child{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) #budgetExpensesSection .budget-expense-list .budget-expense-name :is(small,.mini,.sub,.hint,.description,.budget-expense-description),body:not(.nic-admin) #budgetExpensesSection .budget-expense-list .budget-expense-name > :not(:first-child){font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.mini,.hint,.note,.info-text,.tip,.helper,.rent-maintenance-status,.kpi .note,.field .mini,.field .hint,.field label .hint){font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.kpi .name,.budget-result-card .name,.metric-box .metric-label,.rent-kpi-name,.kpi .value,.metric-box .metric-value,.info-box,.info-box p,.info-box strong,.info-box span,.info-box label,.info-card p,.tip-box p,.equity-capital-note){font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.budget-result-card:has(#budgetLoan),.budget-result-card:has(#budgetEquityResult),.budget-result-card:has(#budgetAllIn),.budget-result-card:has(#budgetAncillaryAmount),.budget-result-card:has(#budgetExtraCostsAmount),.budget-result-card:has(#budgetPropertyPrice)) .name{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.budget-summary-row,.budget-summary-row span,.budget-summary-row strong){font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) .own-budget-transfer-copy>.name{font-size:${l.bodySize}px!important;line-height:1.5}
body:not(.nic-admin) .own-budget-transfer-copy>.note{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) .own-budget-household-row,body:not(.nic-admin) .own-budget-household-row :where(*){font-size:${l.bodySize}px!important;line-height:1.5!important}
body:not(.nic-admin) :is(.budget-rate-slider-head,.budget-rate-slider-head span,.budget-rate-slider-head strong,.budget-rate-slider-note,.budget-rate-slider-warning,.budget-rate-guidance,.budget-rate-guidance *,.rent-note,.rent-note *, .legend,.legend *){font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) #rentSection .rent-note,body:not(.nic-admin) #rentSection .rent-note *{font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) .source,body:not(.nic-admin) .source *{font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) .status,body:not(.nic-admin) .status *{font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) .rate-actions button,body:not(.nic-admin) .rate-actions button *{font-size:${l.hintSize}px!important;line-height:1.5}
body:not(.nic-admin) #scenarioDetails>summary{font-size:${l.bodySize}px!important}
body:not(.nic-admin) .reno-note,body:not(.nic-admin) .reno-note *{font-size:${l.subtextSize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.card h2~p,.rent-finance-head h2~p,.section-intro h2~p,.section-heading h2~p,.flip-section-subtitle){font-size:${l.bodySize}px!important;line-height:1.5}
body:not(.nic-admin) :is(.bottom-pdf,.bottom-save,#share,#downloadPDF,.bottom-share){background:var(--nic-black-bg)!important;color:var(--nic-black-text)!important;border-color:var(--nic-black-bg)!important}
body:not(.nic-admin) :is(.nic-login-button,.nic-account-link,.budget-apply-btn,.save-reno-btn,#applyTradeSuggestions,.nic-green-budget-transfer,.btn.primary){background:var(--nic-green-bg)!important;color:var(--nic-green-text)!important;border-color:var(--nic-green-bg)!important}
${buttonInteractionCss}
${deleteIconCss}
body:not(.nic-admin) :is(.bottom-primary,#newCalc){background:var(--nic-red-bg)!important;color:var(--nic-red-text)!important;border-color:var(--nic-red-bg)!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer){background:var(--nic-green-bg)!important;color:var(--nic-green-text)!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer) :is(a,.footer-version,.nic-consent-settings){color:var(--nic-green-text)!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer) :is(.nic-consent-settings,#nicConsentSettings){background:var(--nic-green-bg)!important;border-color:var(--nic-green-bg)!important;color:var(--nic-green-text)!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer) :is(.nic-consent-settings,#nicConsentSettings){text-decoration:none!important}
body:not(.nic-admin) :is(.footer-note,.nic-shared-footer) :is(.nic-consent-settings,#nicConsentSettings):hover{text-decoration:underline!important}
body:not(.nic-admin) .deal-type-row>.deal-type-option:is(:has(input:checked),[aria-pressed="true"],.current,[aria-current="page"]){background:var(--nic-green-bg)!important;border-color:var(--nic-green-bg)!important;color:var(--nic-green-text)!important}
body:not(.nic-admin) .deal-type-row>.deal-type-option:is(:has(input:checked),[aria-pressed="true"],.current,[aria-current="page"]) :is(strong,small,.nic-menu-icon){color:var(--nic-green-text)!important}
body:not(.nic-admin) .deal-type-option:is(:has(input:checked),[aria-pressed="true"],.current,[aria-current="page"])::after{background:var(--nic-green-bg)!important}
body:not(.nic-embed) .deal-type-row>.deal-type-option{box-sizing:border-box!important;border:2px solid #dce8e2!important;border-radius:${scaledRadius(16)}px!important}
body:not(.nic-embed) .deal-type-row>.deal-type-option.nic-tile-active{border:2px solid var(--nic-green-bg,#075c55)!important;background:var(--nic-green-bg,#075c55)!important;color:var(--nic-green-text,#fff)!important}
body:not(.nic-embed) .deal-type-row>.deal-type-option.nic-tile-active :is(strong,small){color:var(--nic-green-text,#fff)!important}
body.nic-admin .admin-tabs button{font-size:${l.bodySize}px!important}
`;
    for(const [name,value] of [
      ['--nic-expand-bg',l.expandBackground],['--nic-expand-border',l.expandBorder],['--nic-expand-glyph-size',`${l.expandGlyphSize}px`],['--nic-expand-padding',`${l.expandPadding}px`],
      ['--nic-footer-expand-bg',l.footerExpandBackground],['--nic-footer-expand-border',l.footerExpandBorder],['--nic-footer-expand-ink',l.footerExpandInk],['--nic-footer-expand-glyph-size',`${l.footerExpandGlyphSize}px`],['--nic-footer-expand-padding',`${l.footerExpandPadding}px`]
    ])document.documentElement.style.setProperty(name,value,'important');
    // Preserve semantic red reset buttons and the green/amber/red result indicators.
    {
      for(const rel of ['icon','apple-touch-icon']){
        const links=Array.from(document.head.querySelectorAll(`link[rel="${rel}"]`));let el=links.shift();links.forEach(x=>x.remove());
        if(!el){el=document.createElement('link');el.rel=rel;document.head.append(el);}
        if(rel==='apple-touch-icon'){el.href=current.appleTouchIcon||new URL('apple-touch-icon.png?v=8.364',ROOT).href;el.type='image/png';el.setAttribute('sizes','180x180');}
        else{el.href=current.favicon||new URL('favicon-64.png?v=8.364',ROOT).href;el.type=current.favicon?(current.favicon.slice(5,current.favicon.indexOf(';'))||'image/png'):'image/png';}
      }
    }
    applyLogo(current.websiteLogo,current.imageAlts.websiteLogo);
    window.NICContentSections?.apply(current);
    setMeta('meta[property="og:image:alt"]',{property:'og:image:alt'},current.imageAlts.sharing);
    setMeta('meta[name="twitter:image:alt"]',{name:'twitter:image:alt'},current.imageAlts.sharing);
    if(key)applyMeta(current,key);
    if(window.NICCalculators||document.body?.classList.contains('nic-standard-header-page')){
      applyHeader(key||document.documentElement?.dataset?.nicPage||window.NICCalculators?.active);
    }
    syncCalculatorMenu(key);
    syncCalculatorReportButtons(current,key);
    window.NICHome?.refresh();
    window.NICContent?.refresh();
    window.NICHeader?.refresh();
    window.NICExplanations?.refresh();
    window.NICNavigationVisibility?.refresh();
  }
  if(typeof window.addEventListener==='function')window.addEventListener('nic-auth-changed',()=>{if(current)apply(current);});
  // Shared five-tile active state for all calculator routes.
  const calculatorKeys=['budget','own','rent','flip','finance'];
  function syncCalculatorMenu(active){
    if(!calculatorKeys.includes(active)){
      const route={'/budget/':'budget','/eigennutzung/':'own','/vermietung/':'rent','/fix-flip/':'flip','/finanzierungsrechner/':'finance'}[window.location?.pathname];
      const page=route||document.documentElement?.dataset?.nicPage;
      active=calculatorKeys.includes(page)?page:document.getElementById('dealTypeRent')?.getAttribute('aria-pressed')==='true'?'rent':document.querySelector('input[name="dealType"]:checked')?.value||'budget';
    }
    document.querySelectorAll('.deal-type-card .deal-type-row > .deal-type-option').forEach((tile,index)=>{
      const key=tile.dataset.calculator||calculatorKeys[index];
      const selected=key===active;
      tile.dataset.calculator=key;
      if(tile.hasAttribute?.('aria-pressed'))tile.setAttribute('aria-pressed',String(selected));
      tile.classList.toggle('current',selected);
      tile.classList.toggle('nic-tile-active',selected);
      if(selected)tile.setAttribute('aria-current','page');
      else tile.removeAttribute('aria-current');
      tile.querySelectorAll('input[type="radio"]').forEach(input=>{
        input.checked=selected;
      });
    });
  }
  function readLocal(){try{const raw=localStorage.getItem(KEY);return raw?normalize(JSON.parse(raw)):null;}catch(_){return null;}}
  function init(){
    if(initPending)return initPending;
    const epoch=settingsEpoch;
    initPending=(async()=>{
      const response=await fetch(new URL('site-settings.json',ROOT),{cache:'no-store'});
      if(!response.ok)throw new Error('Veröffentlichte Einstellungen konnten nicht geladen werden.');
      const bundled=normalize(await response.json());
      const cloud=window.NICAccess?await window.NICAccess.loadSettings():null;
      if(epoch!==settingsEpoch)return current;
      published=cloud?normalize(cloud):bundled;
      current=cloud?published:(readLocal()||published);
      settingsReady=true;
      return current;
    })().finally(()=>{initPending=null;});
    return initPending;
  }
  function useFallback(settings){
    settingsEpoch++;
    published=normalize(settings);
    current=readLocal()||published;
    settingsReady=true;
    return current;
  }
  function save(s){const safe=normalize(s);localStorage.setItem(KEY,JSON.stringify(safe));settingsEpoch++;settingsReady=true;current=safe;return safe;}
  async function saveGlobal(s){const safe=normalize(s);if(!window.NICAccess?.enabled)return save(safe);const result=normalize(await window.NICAccess.saveSettings(safe));localStorage.removeItem(KEY);settingsEpoch++;settingsReady=true;published=current=result;return result;}
  function discard(){localStorage.removeItem(KEY);settingsEpoch++;current=published;return published;}
  function imprint(s){const c=s.company,lines=[];
    for(const [keys,label] of imprintGroups){const values=label==='Anschrift'?[c.street,[c.postalCode,c.city].filter(Boolean).join(' '),c.country]:keys.map(k=>c[k]);const value=values.filter(Boolean).join('\n');if(value)lines.push({label,value});}return lines;
  }
  const deleteIcon = '<svg class="nic-delete-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h18M8 6V4h8v2M5 6l1 14h12l1-14M10 10v6M14 10v6"/></svg>';
  const deleteIconCss = "button:is(.nic-clear-reno,.content-media-remove):has(.nic-delete-icon),button:has(> .nic-delete-icon){background:transparent!important;background-image:none!important;border-color:transparent!important;box-shadow:none!important;color:var(--nic-ink,var(--ink,#172033))!important;filter:none!important;transform:none!important}button:has(> .nic-delete-icon):is(:hover,:active){background:transparent!important;box-shadow:none!important}button > .nic-delete-icon{display:inline-block;width:22px;height:22px;flex:none;vertical-align:middle;color:inherit!important;stroke:currentColor;fill:none}button:has(> .nic-delete-icon):focus-visible{outline:2px solid currentColor;outline-offset:2px}";
  const buttonCloseSelector = ":is([data-nic-plain-close],.nic-demo-close,.nic-account-menu-close-icon,.settings-close,.meter-close,.nic-example-close,.portfolio-tile-close,.portfolio-info-close,.nic-abc-context-close,#closePreview,:has(> .nic-close-icon))";
  const buttonFeedbackSelector = ":is(button,.button,.btn,[role=\"button\"],input[type=\"button\"],input[type=\"submit\"],input[type=\"reset\"],.nic-copy-tile,.nic-settlement-action,a.ic-cta,a.nic-auth-button,.nic-user-admin-action,.nic-login-button,.nic-account-link,.deal-type-option):not(:disabled,[aria-disabled=\"true\"],:is([data-nic-plain-close],.nic-demo-close,.nic-account-menu-close-icon,.settings-close,.meter-close,.nic-example-close,.portfolio-tile-close,.portfolio-info-close,.nic-abc-context-close,#closePreview,:has(> .nic-close-icon)),:is(.nic-demo-inline,.import-feedback-trigger,.contact-delete,.contact-edit,.master-list-button,.settlement-exit-button,.back-step,.add-rent-period,.position-section-toggle,.entry-toggle,.portfolio-info-button,.contact-role-trigger,.letter-logo-remove,.settings-logo-remove,.economic-plan-pending,.open-object,.archive-filter-toggle,.archive-filter-chip,.position-move-handle,.remove-position,.portfolio-tile-picker,.heating-add-entry,.object-unit-link,.position-note-toggle,.meter-add-reading))";
  const buttonInteractionCss = (()=>{const controls=buttonFeedbackSelector, special=":is(.nic-example-tile,.assistant-preview-tile,.immobilien-view-switch > button,.tab,.wizard-step,[data-section-option])", ordinary=controls+`:not(${special})`, regular=controls+`:not(${special},:has(> .nic-delete-icon))`, close=`button${buttonCloseSelector}`;return [`${controls}{transition:filter var(--nic-button-feedback-duration,120ms) ease!important;touch-action:manipulation}`,`${controls}:is(:hover,:active,:focus,.nic-touch-feedback){transform:none!important;scale:none!important;translate:none!important}`,`${ordinary}:is(:hover,:active,:focus,.nic-touch-feedback){box-shadow:none!important}`,`@media(hover:hover) and (pointer:fine){${regular}:hover:not(:active,.nic-touch-feedback){filter:brightness(.95)!important}}`,`${controls}:not(:has(> .nic-delete-icon)):is(:active,.nic-touch-feedback){filter:brightness(.85)!important}`,`${controls}:has(> .nic-delete-icon):is(:active,.nic-touch-feedback){opacity:.65!important}`,`@media(hover:hover) and (pointer:fine){${controls}:has(> .nic-delete-icon):hover>svg{stroke-width:2.5}}`,`${controls}:focus-visible{outline:2px solid currentColor;outline-offset:2px}`,`@media(prefers-reduced-motion:reduce){${controls}{transition:none!important}}`,`${close}{transition:none!important;animation:none!important;box-shadow:none!important}`,`${close}:active{opacity:.7}`].join('');})();
  window.NICSettings={abcCatalogVersion,mergeAbcCatalog,deleteIcon,deleteIconCss,buttonFeedbackSelector,buttonInteractionCss,ROOT,KEY,navigationItems,navigationPages,navigationSections,navigationVisibility,calculatorReportMode,seoRouteDefaults,homeFields,contentPageDefaults,legalLabels,appendBudgetStatisticsNotice,legalSource,legalIssues,legalFragment,contentFragment,contentMediaUrl,CONTENT_HTML_LIMIT,companyFields,imageAltDefaults,portals,pages,fonts,layoutDefaults,normalize,httpUrl,websiteUrl,validFavicon,applyLogo,apply,applyMeta,pageMeta,applyHeader,save,saveGlobal,discard,imprint,init,useFallback,syncCalculatorMenu,get ready(){return settingsReady;},get current(){return current;},get published(){return published;},get isLocal(){return !!readLocal();}};
  // Apply the versioned public configuration before the first rendered frame.
  const bootstrap=document.getElementById?.('nic-published-settings');
  if(bootstrap){try{published=normalize(JSON.parse(bootstrap.textContent));apply(readLocal()||published);}catch(err){console.warn('Initiale Einstellungen:',err.message);}}
  if(typeof window.dispatchEvent==='function'&&typeof Event==='function')window.dispatchEvent(new Event('nic-settings-ready'));
})();
