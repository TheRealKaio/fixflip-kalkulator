// Rebuild the Admin-downloadable project report from the authoritative Markdown.
// Local tooling: pandoc and Playwright Chromium (NIC_CHROMIUM_BIN may override).
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const source=path.join(root,'docs/PROJEKTSTATUS.md');
const output=path.join(root,'docs/README-Projektdokumentation.pdf');
(async()=>{
 const report=execFileSync('pandoc',['-f','markdown+tex_math_single_backslash','-t','html5','--mathml',source],{encoding:'utf8'});
 const logo='data:image/png;base64,'+fs.readFileSync(path.join(root,'assets/share-logo.png')).toString('base64');
 const browser=await chromium.launch({headless:true,...(process.env.NIC_CHROMIUM_BIN?{executablePath:process.env.NIC_CHROMIUM_BIN,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 try{
  const page=await browser.newPage();
  await page.setContent(`<!doctype html><html lang="de"><meta charset="utf-8"><title>Neustart ImmoCheck – Projektdokumentation</title><style>
  :root{font-family:Arial,Helvetica,sans-serif;color:#233344;font-size:10pt;line-height:1.42}body{margin:0}h1{font-size:21pt;color:#075c55;margin:5px 0 15px}h2{font-size:15pt;color:#075c55;border-bottom:1px solid #dbe4e2;padding-bottom:4px;margin:17px 0 9px;break-after:avoid}h3{font-size:12pt;color:#0f172a;margin:13px 0 6px;break-after:avoid}p{margin:0 0 8px;orphans:3;widows:3}li{margin:2px 0}ul,ol{padding-left:20px;margin-top:3px}a{color:#075c55;text-decoration:underline}code{font-size:9pt;overflow-wrap:anywhere;color:#334155}table{border-collapse:collapse;width:100%;margin:7px 0 14px;table-layout:fixed;font-size:8.7pt}thead{display:table-header-group}tr{break-inside:avoid}th,td{border-bottom:1px solid #dbe4e2;padding:6px;vertical-align:top;overflow-wrap:anywhere;text-align:left}th{background:#e8f1ef;color:#075c55;font-weight:700}tbody tr:nth-child(even){background:#f8fafb}math{font-size:8.3pt}img{max-width:100%}strong{color:#0f172a}hr{border:0;border-bottom:1px solid #dbe4e2}
  </style><body>${report}</body></html>`,{waitUntil:'load'});
  await page.pdf({path:output,format:'A4',printBackground:true,displayHeaderFooter:true,margin:{top:'26mm',right:'14mm',bottom:'20mm',left:'14mm'},headerTemplate:`<div style="font-family:Arial,sans-serif;width:100%;padding:0 14mm;font-size:10px;display:flex;align-items:center;gap:12px;box-sizing:border-box"><img src="${logo}" style="width:108px;max-height:46px;object-fit:contain"><div style="border-left:2px solid #075c55;padding:6px 13px;color:#0f172a;flex:1"><b style="font-size:12px">Neustart ImmoCheck | Projektdokumentation</b><br>Formeln · Funktionen · Layout · Betrieb</div></div>`,footerTemplate:'<div style="font-family:Arial,sans-serif;font-size:8px;color:#475569;width:100%;margin:0 14mm;display:flex;justify-content:space-between;border-top:1px solid #dde5e4;padding-top:6px"><span>neustart-immocheck.de</span><span>Projektdokumentation</span><span>Seite <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>'});
 }finally{await browser.close();}
 console.log('Projektdokumentation aktualisiert:',output);
})().catch(err=>{console.error(err);process.exit(1);});
