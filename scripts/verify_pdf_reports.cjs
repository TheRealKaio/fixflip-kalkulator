const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const dependencies=process.argv[3]||'/tmp/nic-pdf-check/node_modules';
const {parseHTML}=require(dependencies+'/linkedom'),{jsPDF}=require(dependencies+'/jspdf');
const dir=process.cwd(),site=process.argv[2]||'_site',html=fs.readFileSync(site+'/index.html','utf8'),{document}=parseHTML(html),config=JSON.parse(fs.readFileSync(dir+'/assets/site-settings.json','utf8'));
Object.defineProperty(document,'currentScript',{value:{src:'https://www.neustart-immocheck.de/site-settings.js'},configurable:true});
const storage=new Map(),ctx={URL,Intl,Date,console,WeakMap,Image:class{},document,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},fetch:async()=>({ok:true,json:async()=>config})};ctx.window=ctx;ctx.jspdf={jsPDF};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(dir+'/assets/site-settings.js','utf8'),ctx);vm.runInContext(fs.readFileSync(site+'/pdf-reports.js','utf8'),ctx);
fs.mkdirSync(dir+'/tmp/pdfs',{recursive:true});
const values={loan:300000,interest:4,repay:2,extra:5,years:10,rateSeries:JSON.parse(fs.readFileSync(site+'/mortgage-rates.json')).series},pdf=ctx.NICPDF.financeDocument(values);assert.equal(pdf.getNumberOfPages(),4);fs.writeFileSync(dir+'/tmp/pdfs/finance-default.pdf',Buffer.from(pdf.output('arraybuffer')));
assert(pdf.internal.pages[3].join(' ').includes('Hypothekenzinsen'));assert(pdf.internal.pages[3].filter(x=>/ l$/.test(x)).length>100,'Historical series must contain plotted segments');
const current=JSON.parse(JSON.stringify(ctx.NICSettings.current));current.company.name='QA Anbieter';current.company.website='https://example.org';current.layout.font='georgia';current.layout.buttonBackground='#07345F';current.legal.haftungsausschluss='<h2>Aktuelle rechtliche Hinweise</h2><p>QA LIVE TEXT: Dieser Bericht verwendet die gespeicherten Angaben von {{company.name}}.</p>';
ctx.NICSettings.save(current);const custom=ctx.NICPDF.financeDocument(values);assert.equal(custom.getNumberOfPages(),4);fs.writeFileSync(dir+'/tmp/pdfs/finance-custom.pdf',Buffer.from(custom.output('arraybuffer')));
const name=ctx.NICPDF.filename('finance',new Date('2026-10-26T13:47:59Z'));assert.equal(name,'Neustart-ImmoCheck_Finanzierungsrechner-Bericht_2026-10-26_14-47.pdf');
// Exercise each existing report's final-page helper with the same live settings.
for(const mode of ['budget','own','rent','flip']){const d=ctx.NICPDF.create({unit:'mm',format:'a4'},mode);ctx.NICPDF.header(d,mode+' Bericht','QA Bestandsbericht');ctx.NICPDF.disclaimer(d);assert.equal(d.getNumberOfPages(),2);for(let p=1;p<=2;p++){d.setPage(p);ctx.NICPDF.footer(d,p,2,'V8.347');}fs.writeFileSync(dir+'/tmp/pdfs/'+mode+'-legal.pdf',Buffer.from(d.output('arraybuffer')));}
const big=JSON.parse(JSON.stringify(ctx.NICSettings.current));big.layout.bodySize=20;big.layout.h2=24;big.layout.subtextSize=17;big.layout.hintSize=11;ctx.NICSettings.save(big);fs.writeFileSync(dir+'/tmp/pdfs/finance-size20.pdf',Buffer.from(ctx.NICPDF.financeDocument(values).output('arraybuffer')));const sized=ctx.NICPDF.create({},'budget');sized.setFont('helvetica','normal');sized.setFontSize(9);assert.equal(sized.getFontSize(),11.25);sized.setFontSize(7.5);assert(Math.abs(sized.getFontSize()-7.5*11/12)<.0001);sized.setFontSize(8.2);assert(Math.abs(sized.getFontSize()-8.2*17/14)<.0001);sized.setFont('helvetica','bold');sized.setFontSize(13);assert.equal(sized.getFontSize(),13*24/18);
// A browser-local report reference identifies every page of the same PDF;
// the reference of a separate export changes, with no account identity.
const refDoc=ctx.NICPDF.create({},'own'),refOther=ctx.NICPDF.create({},'own');
ctx.NICPDF.footer(refDoc,1,2,'V8.449');refDoc.addPage();ctx.NICPDF.footer(refDoc,2,2,'V8.449');
ctx.NICPDF.footer(refOther,1,1,'V8.449');
const refAt=(d,p)=>d.internal.pages[p].join(' ').match(/EIG-[0-9]{14}-[A-Z0-9]{6}/)?.[0];
assert(refAt(refDoc,1));assert.equal(refAt(refDoc,1),refAt(refDoc,2));assert.notEqual(refAt(refDoc,1),refAt(refOther,1));
// Chosen section design: green text, light rule, no filled rectangle, and
// reusable chart/row stroke state unaffected by the heading renderer.
const sectionDoc=ctx.NICPDF.create({},'own'),sectionCalls=[];
sectionDoc.setDrawColor('#123456');sectionDoc.setLineWidth(.9);
const sectionText=sectionDoc.text.bind(sectionDoc),sectionLine=sectionDoc.line.bind(sectionDoc);
sectionDoc.text=(value,x,y,options)=>{sectionCalls.push(['text',value,x,y,sectionDoc.getTextColor()]);return sectionText(value,x,y,options);};
sectionDoc.line=(x,y,x2,y2)=>{sectionCalls.push(['line',x,y,x2,y2,sectionDoc.getDrawColor(),sectionDoc.getLineWidth()]);return sectionLine(x,y,x2,y2);};
ctx.NICPDF.sectionHeading(sectionDoc,'Objekt & Ankauf',45);
assert.equal(sectionCalls[0][1],'Objekt & Ankauf');assert.equal(sectionCalls[0][2],10);const colorNear=(a,b)=>[1,3,5].every(i=>Math.abs(parseInt(a.slice(i,i+2),16)-parseInt(b.slice(i,i+2),16))<=2);assert(colorNear(sectionCalls[0][4],'#075c55'));
assert.deepEqual(sectionCalls[1].slice(0,5),['line',10,46.6,200,46.6]);assert.equal(sectionCalls[1][6],.25);
assert(colorNear(sectionDoc.getDrawColor(),'#123456'));assert.equal(sectionDoc.getLineWidth(),.9);
// Header geometry and real German syllabus patterns, with stress-length legal text.
assert.equal(typeof ctx.NICGermanPDFHyphenate,'function');
assert(ctx.NICGermanPDFHyphenate('Haftungsausschluss').includes('\u00ad'));
const longDoc=ctx.NICPDF.create({},'own');longDoc.setFont('helvetica','normal');longDoc.setFontSize(9);
const words=ctx.NICPDF.wrapParagraph(longDoc,'Haftungsausschluss Immobilienfinanzierungsbedingungen',30);
assert(words.some(line=>line.endsWith('-')),'German compound words should break at syllables');
assert(words.every(line=>longDoc.getTextWidth(line)<=30.001),'Wrapped lines must stay within the printable width');
const headerTexts=[];const rawText=longDoc.text.bind(longDoc);longDoc.text=(value,x,y,options)=>{headerTexts.push({value,x,y,options,font:longDoc.getFontSize()});return rawText(value,x,y,options);};
ctx.NICPDF.header(longDoc,'Lange Immobilienfinanzierungsbezeichnung und ausführliche Überschrift','Dieser ausführliche Untertitel darf weder Datum noch Kopfzeile verlassen','30.12.2026');
assert(headerTexts.every(t=>t.y>12&&t.y<32));assert.equal(headerTexts.at(-1).x,196);assert.equal(headerTexts.at(-1).options.align,'right');
const stress=JSON.parse(JSON.stringify(ctx.NICSettings.current));stress.legal.haftungsausschluss='<h2>QA Rechtsüberschrift</h2>'+Array.from({length:28},(_,i)=>'<p>Absatz '+i+' '+('Immobilienfinanzierungsbedingungen und Grundstücksbewertung werden nachvollziehbar erläutert. '.repeat(5))+' Ende '+i+'</p>').join('');ctx.NICSettings.save(stress);
const multi=ctx.NICPDF.create({},'own');ctx.NICPDF.disclaimer(multi);assert(multi.getNumberOfPages()>3,'Long legal content must paginate instead of clipping');assert(multi.internal.pages.at(-1).join(' ').includes('Ende 27'));
console.log('PDF QA passed: four-page finance report with results, itemized financing, historical rates and disclaimer on separate pages; all five final legal sections, live operator tokens/theme and Berlin minute filename.');
