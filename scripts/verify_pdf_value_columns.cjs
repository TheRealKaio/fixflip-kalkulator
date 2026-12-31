'use strict';
// Run after verify_all_reports.cjs; inspect the actual downloadable A4 PDF
// files, not CSS or a screenshot of the calculator.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
 const pdfjs=await import(pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
 const files=['budget','eigennutzung','vermietung','fix-flip','finanzierungsrechner'].flatMap(s=>[16,20].map(size=>'tmp/pdfs/'+s+'-'+size+'.pdf'));
 if(fs.existsSync('tmp/pdfs/rent-cashflow-spacing.pdf'))files.push('tmp/pdfs/rent-cashflow-spacing.pdf');
 const mm=25.4/72;
 for(const file of files){
  const pdf=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync(file)),useSystemFonts:true}).promise;
  let audited=0,comparison=0;
  for(let n=1;n<=pdf.numPages;n++){
   const pg=await pdf.getPage(n);const items=(await pg.getTextContent()).items.filter(i=>i.str?.trim()).map(i=>({str:i.str.trim(),x:i.transform[4]*mm,y:i.transform[5]*mm,w:i.width*mm}));
   for(const unit of items.filter(i=>/^(?:€(?:\/(?:Mtl\.|m²|Jahr))?|%|m²|kWh\/\(m²·a\)|Monate|Jahre|Jahr|×)$/.test(i.str))){
    if(Math.abs(unit.x-176)>.1&&Math.abs(unit.x-146)>.1)continue; // first-page cards have local anchor
    const target=Math.abs(unit.x-176)<.1?172:143;
    assert(unit.x+unit.w<200.3,JSON.stringify({file,n,unit}));
    const value=items.find(i=>Math.abs(i.y-unit.y)<.2&&/^[+-]?[\d.,]+$/.test(i.str)&&Math.abs(i.x+i.w-target)<1.5);
    assert(value,JSON.stringify({file,n,unit,target}));
    assert(value.x+value.w<unit.x-1,JSON.stringify({file,n,unit,value}));
    if(unit.str==='%'||unit.str==='€/Mtl.'||unit.str==='€/m²'||unit.str==='kWh/(m²·a)')assert(/,\d{2}$/.test(value.str),JSON.stringify({file,n,unit,value}));
    audited++;if(target===143)comparison++;
   }
  }
  assert(audited>=10,file+' missing separate aligned units');
  if(file.includes('rent-cashflow-spacing'))assert(comparison>=10,file+' missing comparison columns');
  console.log('PASS',file,pdf.numPages+' pages',audited+' unit/value pairs',comparison+' monthly comparison pairs');await pdf.destroy();
 }
})().catch(err=>{console.error(err);process.exitCode=1;});
