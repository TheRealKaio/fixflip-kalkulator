(function(){
'use strict';
const titles={budget:'Budget',own:'Eigennutzung',rent:'Vermietung',flip:'Fix und Flip',finance:'Finanzierungsrechner'};
const defaults=JSON.parse(document.getElementById('nic-pdf-defaults')?.textContent||'{}');
let prepared=null,latest=null;
const snapshots=new WeakMap(),rawFontSizes=new WeakMap(),reportReferences=new WeakMap();
const pageLayout=Object.freeze({width:210,height:297,left:10,right:200,top:12,bottom:285,contentWidth:190});
// Coordinates use mm. Leave visual breathing room before and after narrative boxes.
const infoBoxSpacing=Object.freeze({before:3,after:8});
const safe=s=>String(s??'').replace(/€/g,'EUR').replace(/[–−]/g,'-').replace(/\u00ad/g,'');
const money=n=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' EUR';
const percent=n=>new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n)+' %';
const date=()=>new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin'}).format(new Date());
function settings(doc){return (doc&&snapshots.get(doc))||latest||window.NICSettings?.current||{company:{},layout:{},meta:{},legal:{}};}
function rgb(value,fallback){return /^#[a-f\d]{6}$/i.test(value||'')?[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)):fallback;}
function font(s){return s.layout?.font==='georgia'?'times':'helvetica';}
function filename(mode,now=new Date()){
 return window.NICExportNames.name(titles[mode]+'-Bericht','pdf',{now,time:true});
}
async function prepare(){
 const S=window.NICSettings;if(S){try{latest=await S.init();}catch(err){let raw;try{raw=JSON.parse(localStorage.getItem(S.KEY)||'null');}catch(_){}latest=raw?S.normalize(raw):S.current;if(!latest)throw err;}S.apply(latest);}
 const s=settings(),source=s.websiteLogo||defaults.logo;
 if(prepared?.source===source)return prepared;
 const img=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(new Error('Das hinterlegte Logo konnte nicht geladen werden.'));im.src=source;});
 const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=600;const c=canvas.getContext('2d');c.fillStyle='#ffffff';c.fillRect(0,0,1800,600);
 const scale=Math.min(1800/img.naturalWidth,600/img.naturalHeight),w=img.naturalWidth*scale,h=img.naturalHeight*scale;c.drawImage(img,(1800-w)/2,(600-h)/2,w,h);
 prepared={source,data:canvas.toDataURL('image/png')};return prepared;
}
// An export reference identifies the calculation on each printed page. It is
// generated in the browser, is not a user/account/payment ID, and is not stored.
function reportReference(doc,mode){
 if(reportReferences.has(doc))return reportReferences.get(doc);
 const prefix={budget:'BUD',own:'EIG',rent:'VER',flip:'FLP',finance:'FIN'}[mode]||'NIC';
 const time=new Date().toISOString().slice(0,19).replace(/[-:T]/g,'');
 const random=window.crypto?.randomUUID?.().slice(0,6)||Math.random().toString(36).slice(2,8).padEnd(6,'0');
 const ref=prefix+'-'+time+'-'+random.toUpperCase();
 reportReferences.set(doc,ref);return ref;
}
function create(options={},mode){
 if(!window.jspdf?.jsPDF)throw Error('PDF-Bibliothek konnte nicht geladen werden.');
 const doc=new window.jspdf.jsPDF({...options,unit:'mm',format:'a4',orientation:'portrait'}),s=JSON.parse(JSON.stringify(settings()));snapshots.set(doc,s);
 rawFontSizes.set(doc,doc.setFontSize.bind(doc));
 const setFont=doc.setFont.bind(doc),setTextColor=doc.setTextColor.bind(doc),setFillColor=doc.setFillColor.bind(doc);
 doc.setFont=(name,style,...rest)=>setFont(name==='helvetica'?font(s):name,style,...rest);
 doc.setTextColor=(...args)=>setTextColor(...(args.length===3&&args[0]===23&&args[1]===32&&args[2]===51?rgb(s.layout?.text,args):args));
 doc.setFillColor=(...args)=>setFillColor(...(args.length===3&&args[0]===15&&args[1]===23&&args[2]===42?rgb(s.layout?.buttonBackground,args):args.length===3&&args[0]===247&&args[1]===249&&args[2]===252?rgb(s.layout?.background,args):args));
 doc.setProperties({author:s.company?.name||'Neustart ImmoCheck',creator:'Neustart ImmoCheck '+defaults.version,title:s.meta?.[mode]?.title||(mode?filename(mode).slice(0,-4):''),subject:s.meta?.[mode]?.description||'',keywords:'Berichtsreferenz '+reportReference(doc,mode)});return doc;
}
// A compact, fixed-height header leaves at least 7 mm of clear space above
// the existing first report baseline (43 mm). Both title lines and the date
// remain inside their own columns, even with a larger saved typography setting.
const headerLayout=Object.freeze({height:20,logoX:14,logoY:16,logoW:36,logoH:12,titleX:55,dateRight:196,inset:3});
function exactFontSize(doc,size){return (rawFontSizes.get(doc)||doc.setFontSize.bind(doc))(size);}
// Single geometry for all five reports. The 10 mm printable right margin
// stays intact; all numbers share x=172, irrespective of the unit length.
const valueColumnLayout=Object.freeze({valueX:172,unitX:176,right:200,labelRight:120});
function reportAmount(n,unit='€',digits=0){
 if(n==null||!Number.isFinite(Number(n)))return '-';
 const value=Number(n),rounded=Math.abs(value)<.5*Math.pow(10,-digits)?0:value;
 return new Intl.NumberFormat('de-DE',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(rounded)+' '+unit;
}
function splitReportValue(input){
 const text=String(input??'').trim().replace(/−/g,'-');
 const match=text.match(/^([+-]?[\d.,]+|[-–])\s*(EUR|€|%|m²|kWh\s*\/\s*\(m²[·*]a\)|Monate|Jahre|Jahr|×|x)(?:\s*\/\s*(m²|Monat|Mtl\.|Jahr))?$/i);
 if(!match)return {value:text||'-',unit:''};
 let unit=match[2].replace(/EUR/i,'€').replace(/\*/g,'·');
 if(match[3])unit+='/'+(match[3]==='Monat'?'Mtl.':match[3]);
 // Percentages always have two fractional digits, while years, postcodes
 // and quantities without a suffix retain their exact original display.
 let value=match[1];
 if(unit==='%'){const n=Number(value.replace(/\./g,'').replace(',','.'));if(Number.isFinite(n))value=new Intl.NumberFormat('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);}
 return {value,unit};
}
function fittedText(doc,text,x,y,maxWidth,align='left'){
 const size=doc.getFontSize(),width=doc.getTextWidth(text);
 if(width>maxWidth&&width>0)exactFontSize(doc,size*maxWidth/width);
 doc.text(text,x,y,{align});
 exactFontSize(doc,size);
}
function valueColumns(doc,input,y,{valueX=valueColumnLayout.valueX,unitX=valueColumnLayout.unitX,right=valueColumnLayout.right,left=valueColumnLayout.labelRight+3}={}){
 const {value,unit}=splitReportValue(input),color=doc.getTextColor(),font=doc.getFont(),size=doc.getFontSize();
 fittedText(doc,value,valueX,y,Math.max(1,valueX-left),'right');
 if(unit){
  doc.setFont(font.fontName,font.fontStyle);
  exactFontSize(doc,size*.90);
  doc.setTextColor(100,110,125);
  fittedText(doc,unit,unitX,y,Math.max(1,right-unitX),'left');
  doc.setTextColor(color);exactFontSize(doc,size);
 }
}
function reportLabel(doc,label,x,y,{right=valueColumnLayout.labelRight,suffix='',suffixSmall=false}={}){
 const text=safe(label),font=doc.getFont(),size=doc.getFontSize(),color=doc.getTextColor();
 if(!suffix){fittedText(doc,text,x,y,right-x);return;}
 const suffixText=' ('+safe(suffix)+')';
 const labelWidth=doc.getTextWidth(text);
 doc.setFont(font.fontName,'normal');exactFontSize(doc,suffixSmall?size*.79:size);
 const suffixWidth=doc.getTextWidth(suffixText),scale=Math.min(1,(right-x)/Math.max(1,labelWidth+suffixWidth));
 doc.setFont(font.fontName,font.fontStyle);exactFontSize(doc,size*scale);doc.text(text,x,y);
 doc.setFont(font.fontName,'normal');exactFontSize(doc,(suffixSmall?size*.79:size)*scale);
 if(suffixSmall)doc.setTextColor(100,110,125);
 doc.text(suffixText,x+labelWidth*scale,y);
 doc.setFont(font.fontName,font.fontStyle);exactFontSize(doc,size);doc.setTextColor(color);
}
function cardHeading(doc,label,x,y,w,padding=4){
 fittedText(doc,safe(label),x+padding,y,w-padding*2);
}
function cardValue(doc,input,x,y,w,padding=4){
 // Repeated cards share local numeric and unit anchors, keeping the title
 // and explanatory text left-aligned while the value is right-aligned.
 const right=x+w-padding,unitX=right-15;
 valueColumns(doc,input,y,{valueX:unitX-2,unitX,right,left:x+padding});
}
function columnHeader(doc,x,y){
 const color=doc.getTextColor(),font=doc.getFont(),size=doc.getFontSize();
 doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(100,110,125);
 doc.text('Position',x,y);doc.text('Wert',valueColumnLayout.valueX,y,{align:'right'});doc.text('Einheit',valueColumnLayout.unitX,y);
 doc.setTextColor(color);doc.setFont(font.fontName,font.fontStyle);exactFontSize(doc,size);
}

function logo(doc){
 const h=headerLayout;
 doc.setFillColor(255,255,255);doc.roundedRect(h.logoX,h.logoY,h.logoW,h.logoH,1.5,1.5,'F');
 const image=prepared?.data||defaults.logo;if(image)doc.addImage(image,'PNG',h.logoX+1,h.logoY+(h.logoH-34/3)/2,34,34/3,undefined,'FAST');
}
function header(doc,title,subtitle,dateText=date()){
 const s=settings(doc),h=headerLayout,center=pageLayout.top+h.height/2;
 doc.setFillColor(...rgb(s.layout?.greenBackground,[7,92,85]));doc.roundedRect(pageLayout.left,pageLayout.top,pageLayout.contentWidth,h.height,1.7,1.7,'F');logo(doc);
 doc.setTextColor(...rgb(s.layout?.greenText,[255,255,255]));
 const dateValue=safe(dateText),titleValue=safe(title),subtitleValue=safe(subtitle);
 doc.setFont('helvetica','normal');doc.setFontSize(8.2);let dateSize=Math.min(8.2,doc.getFontSize());exactFontSize(doc,dateSize);
 if(dateValue&&doc.getTextWidth(dateValue)>24){dateSize*=24/doc.getTextWidth(dateValue);exactFontSize(doc,dateSize);}
 const available=(dateValue?h.dateRight-doc.getTextWidth(dateValue)-6:h.dateRight)-h.titleX;
 // Respect the configured font sizes inside the physical constraints; shrink
 // only when the header would otherwise overflow its fixed-height band.
 doc.setFont('helvetica','bold');doc.setFontSize(14);const titleBase=Math.min(14,doc.getFontSize());
 doc.setFont('helvetica','normal');doc.setFontSize(8.2);const subBase=Math.min(8.2,doc.getFontSize());
 let layout;
 for(let factor=1;factor>=.1;factor*=.88){
  const titleSize=titleBase*factor,subSize=subBase*factor;
  doc.setFont('helvetica','bold');exactFontSize(doc,titleSize);const titleLines=doc.splitTextToSize(titleValue,available);
  doc.setFont('helvetica','normal');exactFontSize(doc,subSize);const subLines=subtitleValue?doc.splitTextToSize(subtitleValue,available):[];
  const t=titleSize/doc.internal.scaleFactor,u=subSize/doc.internal.scaleFactor;
  const titleH=(titleLines.length-1)*t*1.05+t*.95;
  const subH=subLines.length?(subLines.length-1)*u*1.15+u*.95:0;
  const gap=subLines.length?1.2:0,total=titleH+gap+subH;
  if(total<=h.height-2*h.inset){layout={titleSize,subSize,titleLines,subLines,t,u,titleH,gap,total};break;}
 }
 if(!layout)throw Error('Die PDF-Kopfzeile ist zu lang.');
 const top=center-layout.total/2;
 doc.setFont('helvetica','bold');exactFontSize(doc,layout.titleSize);
 doc.text(layout.titleLines,h.titleX,top+layout.t*.78,{lineHeightFactor:1.05});
 if(layout.subLines.length){doc.setFont('helvetica','normal');exactFontSize(doc,layout.subSize);doc.text(layout.subLines,h.titleX,top+layout.titleH+layout.gap+layout.u*.78,{lineHeightFactor:1.15});}
 if(dateValue){doc.setFont('helvetica','normal');exactFontSize(doc,dateSize);doc.text(dateValue,h.dateRight,center+dateSize/doc.internal.scaleFactor*.30,{align:'right'});}
 doc.setTextColor(23,32,51);
}
function footer(doc,page,total,version){
 const s=settings(doc),c=s.company||{};let domain='neustart-immocheck.de';try{if(c.website)domain=new URL(window.NICSettings.websiteUrl(c.website)).hostname.replace(/^www\./,'');}catch(_){}
 doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(100,110,125);doc.text(safe(domain),pageLayout.left,pageLayout.bottom);doc.text((version||defaults.version)+' · Ref. '+reportReference(doc),105,pageLayout.bottom,{align:'center'});doc.text('Seite '+page+' von '+total,pageLayout.right,pageLayout.bottom,{align:'right'});
 if(c.name){doc.setFontSize(6.7);doc.text(doc.splitTextToSize(safe(c.name),95)[0],pageLayout.left,pageLayout.bottom-4);}
 if(page===total){doc.setFontSize(6.7);doc.text('Datenschutz · Haftungsausschluss',pageLayout.right,pageLayout.bottom-4,{align:'right'});}doc.setTextColor(23,32,51);
}
function legalBlocks(s){
 const S=window.NICSettings,source=S.legalSource(s,'haftungsausschluss',defaults.disclaimer||''),root=document.createElement('div');root.append(S.legalFragment(source,s));
 const blocks=[];
 function visit(node){
  if(node.nodeType===3){const text=node.textContent.replace(/\s+/g,' ').trim();if(text&&text!=='Hinweise zur Nutzung der Kalkulatoren und PDF-Berichte')blocks.push({text,bold:false});return;}
  if(node.nodeType!==1)return;const tag=node.tagName;
  if(/^H[1-6]$/.test(tag)){const text=node.textContent.trim();if(text&&!/^Haftungsausschluss(?:\s*\/\s*Disclaimer)?$/i.test(text))blocks.push({text,bold:true});return;}
  if(['P','LI','BLOCKQUOTE','TR'].includes(tag)){let text=node.textContent.trim();if(tag==='LI')text='- '+text;if(text&&text!=='Hinweise zur Nutzung der Kalkulatoren und PDF-Berichte')blocks.push({text,bold:false,align:node.style?.textAlign||'justify'});return;}
  for(const child of node.childNodes)visit(child);
 }
 for(const child of root.childNodes)visit(child);
 return blocks;
}
// German 1996 hyphenation patterns are bundled during the build. Breakpoints
// are spelling-aware; inserted hyphens appear only at a physical line ending.
function wordBreaks(word){
 const points=[];
 for(let i=1;i<word.length-1;i++)if(word[i-1]==='-'||word[i-1]==='/')points.push({index:i,suffix:''});
 for(const match of word.matchAll(/[\p{L}]+/gu)){
  const part=match[0];if(part.length<6)continue;
  let value;try{value=window.NICGermanPDFHyphenate?.(part);}catch{}
  if(typeof value!=='string'||value.replace(/\u00ad/g,'')!==part)continue;
  let index=match.index;
  for(const piece of value.split('\u00ad').slice(0,-1)){index+=piece.length;if(index-match.index>=3&&match.index+part.length-index>=3)points.push({index,suffix:'-'});}
 }
 return points.sort((a,b)=>b.index-a.index);
}
function wrapParagraph(doc,text,width){
 const lines=[],fits=value=>doc.getTextWidth(value)<=width+.001;
 for(const paragraph of safe(text).replace(/\r\n?/g,'\n').split('\n')){
  let line='';
  for(let word of paragraph.trim().split(/\s+/).filter(Boolean)){
   while(!fits(line?line+' '+word:word)){
    const prefix=line?line+' ':'';
    const point=wordBreaks(word).find(p=>fits(prefix+word.slice(0,p.index)+p.suffix));
    if(point){lines.push(prefix+word.slice(0,point.index)+point.suffix);word=word.slice(point.index);line='';continue;}
    if(line){lines.push(line);line='';continue;}
    // Extremely long non-word tokens (URLs or identifiers) must not leave the
    // printable area. No invented syllable or additional hyphen is inserted.
    let end=0;for(const letter of word){if(!fits(word.slice(0,end)+letter))break;end+=letter.length;}
    if(!end)end=Array.from(word)[0].length;
    if(end>=word.length)break;
    lines.push(word.slice(0,end));word=word.slice(end);
   }
   line=line?line+' '+word:word;
  }
  lines.push(line);
 }
 return lines;
}
function lineHeight(doc,factor=1.28){return doc.getFontSize()/doc.internal.scaleFactor*factor;}
function drawTextLine(doc,line,x,y,width,{align='justify',last=false,baseline='alphabetic',lineHeightFactor=1.28}={}){
 if(!line)return;
 const spaces=line.split(' ').length-1;
 // jsPDF marks the last array line ragged. A trailing empty line enables a
 // single justified line across page breaks; avoid excessive word spacing.
 if(align==='justify'&&!last&&spaces>0&&(width-doc.getTextWidth(line))/spaces<=doc.getTextWidth(' ')*1.6){
  doc.text([line,''],x,y,{align:'justify',maxWidth:width,baseline,lineHeightFactor});
 }else if(align==='right'||align==='center'){
  doc.text(line,x+(align==='right'?width:width/2),y,{align,baseline});
 }else doc.text(line,x,y,{baseline});
}
function drawParagraph(doc,lines,x,y,width,options={}){
 const step=lineHeight(doc,options.lineHeightFactor||1.28);
 lines.forEach((line,i)=>drawTextLine(doc,line,x,y+i*step,width,{...options,last:i===lines.length-1||!lines[i+1]}));
 return y+lines.length*step;
}
// Chosen report style B: the section is set in the brand green, with a
// quiet rule across the printable area. Restore the caller's stroke style.
function sectionHeading(doc,title,y,{fontSize=10.5,left=pageLayout.left,right=pageLayout.right}={}){
 const s=settings(doc),previousColor=doc.getDrawColor(),previousWidth=doc.getLineWidth();
 doc.setFont('helvetica','bold');doc.setFontSize(fontSize);doc.setTextColor(...rgb(s.layout?.greenBackground,[7,92,85]));
 doc.text(safe(title),left,y);
 doc.setDrawColor(167,201,196);doc.setLineWidth(.25);doc.line(left,y+1.6,right,y+1.6);
 doc.setDrawColor(previousColor);doc.setLineWidth(previousWidth);doc.setTextColor(23,32,51);
}
function disclaimer(doc){
 const s=settings(doc),blocks=legalBlocks(s),left=16,width=178,start=43,limit=276;
 let y=start;
 const next=()=>{doc.addPage();header(doc,'Haftungsausschluss / Disclaimer','Hinweise zur Nutzung der Kalkulatoren und PDF-Berichte');y=start;};
 const style=block=>{
  doc.setFont('helvetica',block.bold?'bold':'normal');
  // One level smaller than regular H2/body prose, including legal headings.
  exactFontSize(doc,block.bold?10.5*(s.layout?.h4||16)/16:8.2*(s.layout?.subtextSize||14)/14);
  doc.setTextColor(...(block.bold?[23,32,51]:[71,85,105]));
 };
 next();
 blocks.forEach((block,index)=>{
  style(block);const lines=wrapParagraph(doc,block.text,width),height=lineHeight(doc,1.30);
  let minimum=Math.min(lines.length,block.bold?lines.length:2)*height;
  if(block.bold&&blocks[index+1]&&!blocks[index+1].bold){style(blocks[index+1]);minimum+=2+Math.min(2,wrapParagraph(doc,blocks[index+1].text,width).length)*lineHeight(doc,1.30);style(block);}
  if(y+minimum>limit&&y>start){next();style(block);}
  lines.forEach((line,i)=>{
   if(y+height>limit){next();style(block);}
   drawTextLine(doc,line,left,y,width,{align:block.bold?'left':(block.align||'justify'),last:i===lines.length-1||!lines[i+1],lineHeightFactor:1.30});
   y+=height;
  });
  y+=block.bold?1.4:3.3;
 });
 doc.setTextColor(23,32,51);
}
function model(v){
 const loan=Math.max(0,Math.min(1e9,Number(v.loan)||0)),interest=Number(v.interest)||0,repay=Number(v.repay)||0,extra=Number(v.extra)||0,years=Number(v.years)||10;
 const monthly=loan*(interest+repay)/1200,annualExtra=loan*extra/100;let balance=loan,interestTotal=0;const balances=[loan];
 for(let m=1;m<=years*12;m++){if(balance>0){const i=balance*interest/1200;interestTotal+=i;balance=Math.max(0,balance-Math.max(0,Math.min(balance,monthly-i)));if(m%12===0)balance=Math.max(0,balance-annualExtra);}if(m%12===0)balances.push(balance);}
 return {loan,interest,repay,extra,years,monthly,annualExtra,balance,interestTotal,paid:loan-balance,interestMonthly:loan*interest/1200,repayMonthly:loan*repay/1200,balances};
}
function financeOutlook(doc,m,values){
 doc.addPage();header(doc,'Finanzierungsrechner - Bericht','Anschlussfinanzierung und historische Hypothekenzinsen');
 sectionHeading(doc,'4. Anschlussfinanzierung',45);
 doc.setFont('helvetica','normal');doc.setFontSize(8.2);doc.setTextColor(100,110,125);
 doc.text(doc.splitTextToSize('Wir können die Zinsen für die Zukunft nicht seriös vorhersagen. Wir können aber historische Schwankungen verwenden, um mögliche Belastungsszenarien zu simulieren.',pageLayout.contentWidth),pageLayout.left,52,{lineHeightFactor:1.3});
 [['Zinssatz fällt',-1.5],['Zinssatz stabil',0],['Zinssatz steigt',2]].forEach(([label,delta],i)=>{
  const x=pageLayout.left+i*64,rate=m.interest+delta;doc.setFillColor(247,249,252);doc.roundedRect(x,65,62,36,3,3,'F');
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(100,110,125);cardHeading(doc,label,x,72,62,3);
  doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(23,32,51);cardValue(doc,reportAmount(m.balance*(rate+m.repay)/1200,'€/Mtl.',2),x,81,62,3);
  doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,110,125);doc.text('pro Monat · '+(delta>0?'+':'')+String(delta).replace('.',',')+' Prozentpunkte',x+3,88);doc.text(percent(rate)+' Sollzins p. a.',x+3,95);
 });
 doc.setFontSize(7.4);doc.setTextColor(148,163,184);doc.text(doc.splitTextToSize('Annuitätendarlehen mit konstantem Sollzins und gleichbleibender Monatsrate während der ersten Zinsbindung. Die Anschlussrate wird aus der Restschuld, dem Szenariozins und der gewählten neuen Anfangstilgung berechnet. Keine Sondertilgungen, Gebühren oder Zinsänderungen während der jeweiligen Bindung berücksichtigt.',pageLayout.contentWidth),pageLayout.left,108,{lineHeightFactor:1.3});
 sectionHeading(doc,'5. Hypothekenzinsen - rollierende 10 Jahre',135);
 doc.setFont('helvetica','normal');doc.setFontSize(7.8);doc.setTextColor(100,110,125);doc.text(doc.splitTextToSize('Bundesweiter durchschnittlicher Effektivzins für neue Wohnungsbaukredite mit über 1 bis 5 Jahren (SUD117) und über 5 bis 10 Jahren (SUD118) Zinsbindung.',pageLayout.contentWidth),pageLayout.left,142,{lineHeightFactor:1.25});
 const series=(Array.isArray(values.rateSeries)?values.rateSeries:[]).filter(r=>/^\d{4}-\d{2}$/.test(r.month)&&(Number.isFinite(r.five)||Number.isFinite(r.ten))).sort((a,b)=>a.month.localeCompare(b.month)).slice(-121);
 const colors=[[13,148,136],[99,102,241],[234,88,12]];
 ['1-5 Jahre','5-10 Jahre','Dein Sollzins'].forEach((label,i)=>{const x=16+i*59;doc.setDrawColor(...colors[i]);doc.setLineWidth(i===2?.74:.66);doc.setLineDashPattern(i===2?[2,1.5]:[],0);doc.line(x,157,x+8,157);doc.setLineDashPattern([],0);doc.setFont('helvetica',i===2?'bold':'normal');doc.setFontSize(8);doc.text(label,x+10,158);});
 doc.setFont('helvetica','normal');
 if(series.length){
  const all=series.flatMap(r=>[r.five,r.ten]).filter(Number.isFinite).concat(m.interest),low=Math.max(0,Math.floor(Math.min(...all)*2)/2-.5),high=Math.max(low+2,Math.ceil(Math.max(...all)*2)/2+.5);
  const left=31,right=190,top=168,bottom=236,X=i=>left+i/Math.max(1,series.length-1)*(right-left),Y=v=>bottom-(v-low)/(high-low)*(bottom-top);
  doc.setFontSize(7);
  for(let i=0;i<=4;i++){const v=low+(high-low)*i/4,y=Y(v);doc.setDrawColor(220,225,232);doc.setLineWidth(.2);doc.line(left,y,right,y);doc.text(percent(v),left-3,y+1,{align:'right'});}
  for(const [key,c] of [['five',colors[0]],['ten',colors[1]]]){doc.setDrawColor(...c);doc.setLineWidth(.66);for(let i=1;i<series.length;i++)if(Number.isFinite(series[i-1][key])&&Number.isFinite(series[i][key]))doc.line(X(i-1),Y(series[i-1][key]),X(i),Y(series[i][key]));}
  doc.setDrawColor(...colors[2]);doc.setLineWidth(.74);doc.setLineDashPattern([2,1.5],0);doc.line(left,Y(m.interest),right,Y(m.interest));doc.setLineDashPattern([],0);
  for(let i=0;i<series.length;i+=24)doc.text(series[i].month.slice(0,4),X(i),bottom+5,{align:'center'});
  doc.setFontSize(7.4);doc.text('Datenstand: '+series.at(-1).month.slice(5)+'.'+series.at(-1).month.slice(0,4),16,250);
 }else{doc.setFontSize(9);doc.text('Keine historischen Monatswerte verfügbar.',16,190);}
 doc.setFontSize(7.4);doc.setTextColor(100,110,125);doc.text(doc.splitTextToSize('Quelle: Deutsche Bundesbank, MFI-Zinsstatistik. Die Statistik zeigt Effektivzinsen; der Rechner kalkuliert mit dem eingestellten Sollzins. Der Vergleich dient der Orientierung und ist keine Zinsprognose.',pageLayout.contentWidth),pageLayout.left,258,{lineHeightFactor:1.3});
}


function financeSummaryParagraphs(m){
 if(!(m.loan>0))return ['Es fehlt ein positiver Darlehensbetrag. Ergänze zuerst die Finanzierungsdaten; die Nullwerte sind keine Aussage zur Tragbarkeit oder zur vollständigen Rückzahlung.'];
 const paragraphs=[];
 paragraphs.push('Dein Darlehen von '+money(m.loan)+' wird über eine Laufzeit von '+m.years+' Jahren betrachtet. Bei einem Sollzins von '+percent(m.interest)+' und einer anfänglichen Tilgung von '+percent(m.repay)+' beträgt die monatliche Rate '+money(m.monthly)+'. Sondertilgungen werden zusätzlich angesetzt.');
 if(m.repay<2){
  paragraphs.push('Deine gewählte Anfangstilgung liegt unter der häufig genannten Zwei-Prozent-Orientierung. Eine höhere Tilgung senkt die Restschuld bei sonst gleichen Bedingungen schneller, erhöht aber die Monatsrate. Prüfe deshalb, welche Rate dauerhaft in dein Budget passt. Zwei Prozent sind ein Orientierungswert, keine für alle passende Vorgabe.');
 }else{
  paragraphs.push('Deine gewählte Anfangstilgung beträgt '+percent(m.repay)+'. Eine höhere Tilgung senkt die Restschuld bei sonst gleichen Bedingungen schneller, erhöht aber auch die Monatsrate. Entscheidend ist, dass die Rate dauerhaft in dein Budget passt.');
 }
 if(m.annualExtra>0){
  paragraphs.push('In dieser Modellrechnung sind jährliche Sondertilgungen von '+money(m.annualExtra)+' ('+percent(m.extra)+' der ursprünglichen Darlehenssumme) enthalten. Sie werden jeweils am Jahresende angesetzt. Prüfe im Vertrag, ob diese Sondertilgung in der vorgesehenen Höhe und zu diesem Termin kostenfrei möglich ist.');
 }else{
  paragraphs.push('Wenn dein Vertrag Sondertilgungen erlaubt, kannst du damit in Jahren mit zusätzlichem finanziellen Spielraum die Restschuld weiter senken. Prüfe vor Abschluss Höhe, Termin und mögliche Kosten; behalte zugleich eine ausreichende Rücklage.');
 }
 if(m.balance>0.005){
  paragraphs.push('Am Ende der '+m.years+'-jährigen Laufzeit verbleibt in dieser Modellrechnung eine Restschuld von '+money(m.balance)+'. Plane rechtzeitig, wie du sie tilgst oder eine Anschlussfinanzierung vereinbarst. Die Szenarien im Bericht zeigen beispielhaft, wie sich die Rate bei anderen Zinssätzen verändern kann. Ein Forward-Darlehen kann Konditionen für später vorab sichern; es bindet dich aber auch, wenn die Zinsen bis dahin fallen. Vergleiche deshalb Laufzeit und Konditionen.');
 }else{
  paragraphs.push('In dieser Modellrechnung ist das Darlehen bis zum Ende der '+m.years+'-jährigen Laufzeit vollständig zurückgezahlt. Für dieses Darlehen wäre unter diesen Annahmen keine Anschlussfinanzierung erforderlich; der Hinweis auf ein Forward-Darlehen entfällt.');
 }
 return paragraphs;
}
function drawFinanceSummary(doc,m){
 const x=pageLayout.left,top=50,width=pageLayout.contentWidth,padding=10,fontSize=9,lineHeightFactor=1.18;
 const innerWidth=width-2*padding;
 doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(23,32,51);
 doc.text('Zusammenfassung deiner Finanzierung',x,45);
 doc.setFont('helvetica','normal');doc.setFontSize(fontSize);doc.setTextColor(45,55,70);
 const paragraphs=financeSummaryParagraphs(m).map(text=>wrapParagraph(doc,text,innerWidth));
 const lineHeight=doc.getFontSize()/doc.internal.scaleFactor*lineHeightFactor;
 const gap=lineHeight/2;
 const boxHeight=2*padding+paragraphs.reduce((sum,lines)=>sum+lines.length*lineHeight,0)+(paragraphs.length-1)*gap;
 doc.setFillColor(239,246,255);doc.setDrawColor(191,219,254);
 doc.roundedRect(x,top,width,boxHeight,3,3,'FD');
 let y=top+padding;
 for(const lines of paragraphs){
  drawParagraph(doc,lines,x+padding,y,innerWidth,{align:'justify',baseline:'top',lineHeightFactor});
  y+=lines.length*lineHeight+gap;
 }
 return top+boxHeight+11;
}

function financeDocument(values){
 const m=model(values),doc=create({unit:'mm',format:'a4'},'finance'),s=settings(doc);
 doc.setProperties({title:s.meta?.finance?.title||filename('finance').slice(0,-4),subject:s.meta?.finance?.description||'Finanzierung und Restschuld'});
 header(doc,'Finanzierungsrechner - Bericht','Darlehen, Rate, Tilgung und Restschuld am Ende der Darlehenslaufzeit');
 const resultsY=drawFinanceSummary(doc,m);
 doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(23,32,51);
 doc.text('Wichtigste Ergebnisse auf einen Blick',pageLayout.left,resultsY);
 doc.setFont('helvetica','normal');doc.setFontSize(8.2);doc.setTextColor(100,110,125);
 doc.text('Deine Finanzierung und die voraussichtliche Restschuld am Ende der Darlehenslaufzeit.',pageLayout.left,resultsY+6);
 const cardsY=resultsY+11;
 const boxes=[['Darlehenssumme',reportAmount(m.loan)],['Kreditrate inkl. Tilgung',reportAmount(m.monthly,'€/Mtl.',2)],['Restschuld am Ende der Laufzeit',reportAmount(m.balance)]];
 boxes.forEach(([label,value],i)=>{const x=pageLayout.left+i*64;doc.setFillColor(247,249,252);doc.roundedRect(x,cardsY,62,26,3,3,'F');doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,110,125);doc.text(doc.splitTextToSize(label,56),x+3,cardsY+7);doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(23,32,51);cardValue(doc,value,x,cardsY+21,62,3);});
 doc.addPage();
 header(doc,'Finanzierungsrechner - Bericht','Übersicht der Einzelpositionen');
 let y=39;
 columnHeader(doc,pageLayout.left,y);y+=6;
 const section=title=>{sectionHeading(doc,title,y);y+=8;};
 const row=(label,value)=>{doc.setFont('helvetica','normal');doc.setFontSize(8.2);doc.setTextColor(100,110,125);reportLabel(doc,label,pageLayout.left,y);doc.setFont('helvetica','bold');doc.setTextColor(23,32,51);valueColumns(doc,value,y);y+=6;};
 section('1. Deine Finanzierung');
 row('Darlehensbetrag',reportAmount(m.loan));row('Sollzins p. a.',percent(m.interest));row('Anfängliche Tilgung p. a.',percent(m.repay));row('Sondertilgung ('+percent(m.extra)+')',reportAmount(m.annualExtra,'€/Jahr'));row('Laufzeit für dein Darlehen',m.years+' Jahre');
 y+=5;section('2. Monatliche Belastung und Ergebnis');
 row('Kreditrate inkl. Tilgung',reportAmount(m.monthly,'€/Mtl.',2));row('Zinsen zu Beginn',reportAmount(m.interestMonthly,'€/Mtl.',2));row('Tilgung zu Beginn',reportAmount(m.repayMonthly,'€/Mtl.',2));row('Gezahlte Zinsen während der Laufzeit',reportAmount(m.interestTotal));row('Getilgter Kreditbetrag inkl. Sondertilgung',reportAmount(m.paid));row('Restschuld am Ende der Zinsbindung',reportAmount(m.balance));
 y+=6;section('3. Tilgungsverlauf');
 const top=y+2,bottom=top+34,left=22,right=190;doc.setDrawColor(225,229,236);doc.line(left,top,left,bottom);doc.line(left,bottom,right,bottom);doc.setDrawColor(13,148,136);doc.setLineWidth(.8);
 for(let i=1;i<m.balances.length;i++)doc.line(left+(i-1)/m.years*(right-left),bottom-m.balances[i-1]/Math.max(m.loan,1)*32,left+i/m.years*(right-left),bottom-m.balances[i]/Math.max(m.loan,1)*32);
 doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(100,110,125);doc.text('Start',left,bottom+5);doc.text('Ende der Zinsbindung',right,bottom+5,{align:'right'});
 y=bottom+13;doc.setFontSize(7.4);doc.text(doc.splitTextToSize('Modellrechnung mit konstantem Sollzins und konstanter Monatsrate über die gewählte Laufzeit. Sondertilgungen werden jeweils am Jahresende angesetzt.',pageLayout.contentWidth),pageLayout.left,y,{lineHeightFactor:1.2});
 // Quantify the effect of special repayments with the same model, term,
 // principal and monthly rate. This is a comparison, never a forecast.
 if(m.loan>0){
  y+=20;section('Sondertilgung im Vergleich');
  const alternative=model({...values,extra:m.extra>0?0:1});
  const label=m.extra>0?'Ohne Sondertilgung':'Beispiel: Sondertilgung 1 % pro Jahr';
  row(label+' - Restschuld',reportAmount(alternative.balance));
  row('Dein Szenario - Restschuld',reportAmount(m.balance));
  row('Differenz der gezahlten Zinsen',reportAmount(Math.abs(alternative.interestTotal-m.interestTotal)));
  doc.setFont('helvetica','normal');doc.setFontSize(7.4);doc.setTextColor(100,110,125);
  const note=m.extra>0?'Mit deiner gewählten Sondertilgung sinken Zinsen und Restschuld rechnerisch gegenüber einer Finanzierung ohne Sondertilgung.':'Bei jährlich 1 % der ursprünglichen Darlehenssumme als Sondertilgung sinken Zinsen und Restschuld rechnerisch. Das Beispiel lässt deine Eingaben unverändert.';
  doc.text(doc.splitTextToSize(note+' Prüfe Sondertilgungsrechte und Rücklagen.',pageLayout.contentWidth),pageLayout.left,y+2,{lineHeightFactor:1.2});
 }
 financeOutlook(doc,m,values);disclaimer(doc);const total=doc.getNumberOfPages();for(let p=1;p<=total;p++){doc.setPage(p);footer(doc,p,total,defaults.version);}return doc;
}
 
async function exportFinance(values,download){
 if(window.NICAccess&&!await window.NICAccess.authorize(download?'pdfDownload':'pdfShare','finance'))return;
 await prepare();if(!values.rateSeries?.length){try{const response=await fetch('/mortgage-rates.json',{cache:'no-store'});if(response.ok)values={...values,rateSeries:(await response.json()).series};}catch(err){console.warn('Historische Zinsdaten für den Bericht nicht verfügbar',err);}}const doc=financeDocument(values),name=filename('finance');
 if(download){doc.save(name);return;}
 const blob=doc.output('blob'),file=new File([blob],name,{type:'application/pdf'});
 if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:name.slice(0,-4),text:name.slice(0,-4)});else{if(window.NICAccess&&!await window.NICAccess.authorize('pdfDownload','finance'))return;doc.save(name);}
}
window.NICPDF={pageLayout,infoBoxSpacing,valueColumnLayout,reportAmount,splitReportValue,valueColumns,reportLabel,cardHeading,cardValue,columnHeader,prepare,create,logo,header,footer,disclaimer,sectionHeading,wrapParagraph,drawParagraph,lineHeight,filename,financeDocument,exportFinance,model,legalBlocks};
})();
