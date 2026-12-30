'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
const range=source.slice(source.indexOf('  async function deletedPrivateDocumentIds('),source.indexOf('  function settlementNotice('));
const owner={id:'one'},store={owner:owner.id},calls=[];
const context={Set,Map,privateSettlementStore:store,window:{NICAccess:{user:owner,async privateDocuments(kind,action,{keys},scope){
 calls.push({kind,action,keys,scope});return {keys:keys.filter(key=>key.endsWith('-deleted'))};
}}}};
const hooks=vm.runInNewContext(range+'\n({deletedPrivateDocumentIds,planDeletedDocumentImport,scrubDeletedArchiveDocuments})',context);
const plain=value=>JSON.parse(JSON.stringify(value));
(async()=>{
 const items=[{id:'one-deleted',pdf:'bytes'},{id:'legacy',legacyId:'legacy-deleted'},{id:'live'}];
 const deleted=await hooks.deletedPrivateDocumentIds('contactdocs',items.flatMap(item=>[item.id,item.legacyId].filter(Boolean)),store);
 const skipped=hooks.planDeletedDocumentImport(items,deleted,()=>false,()=>assert.fail('Unconfirmed documents must not get identifiers'));
 assert.equal(skipped.skipped,2);
 assert.deepEqual(plain(skipped.entries),[{id:'live'}]);
 let next=0;
 const plan=hooks.planDeletedDocumentImport(items,deleted,count=>count===2,()=>`fresh-${++next}`);
 assert.equal(plan.skipped,0);
 assert.deepEqual(plain(plan.entries),[{id:'fresh-1',pdf:'bytes'},{id:'fresh-2'},{id:'live'}]);
 const records=[{id:'archive',pdfId:'one-deleted',history:[{pdfId:'unrelated'},{pdfId:'one-deleted',history:[{pdfId:'orphan-deleted'}]}]}];
 const allDeleted=new Set([...deleted,'orphan-deleted']);
 assert.deepEqual(plain(hooks.scrubDeletedArchiveDocuments(records,allDeleted,skipped.recreated)),
  [{id:'archive',history:[{pdfId:'unrelated'},{history:[{}]}]}]);
 assert.deepEqual(plain(hooks.scrubDeletedArchiveDocuments(records,allDeleted,plan.recreated)),
  [{id:'archive',pdfId:'fresh-1',history:[{pdfId:'unrelated'},{pdfId:'fresh-1',history:[{}]}]}]);
 assert.equal(records[0].pdfId,'one-deleted','Source archive remains unchanged');
 calls.length=0;
 await hooks.deletedPrivateDocumentIds('pdfs',Array.from({length:101},(_,i)=>'id-'+i),store);
 assert.deepEqual(calls.map(x=>[x.kind,x.action,x.scope,x.keys.length]),[['pdfs','check-deleted','one',100],['pdfs','check-deleted','one',1]]);
 const called=calls.length;
 assert.equal((await hooks.deletedPrivateDocumentIds('pdfs',['one-deleted'],null)).size,0);
 assert.equal(calls.length,called,'Guests are never sent to the server.');
 owner.id='switched';
 await assert.rejects(hooks.deletedPrivateDocumentIds('pdfs',['one-deleted'],store),/Benutzerkonto/);
 console.log('PASS: document import skips revoked IDs, uses fresh confirmed keys, remaps PDF history and isolates accounts.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Archive ZIP exports must keep separate heating-PDF attachments even when
// the tenant's statement has not yet been created. Exercise the real workbook,
// package writer/reader and archive import action in a local in-memory account.
(async()=>{
 const {webcrypto}=require('node:crypto'),{TextEncoder,TextDecoder}=require('node:util');
 const {readZip,xZip,pdfExportLimit,excelImportLimit,pdfDocumentLimit}=require('../assets/settlement-workbook.js');
 require('../assets/export-filenames.js');
 const id='cafebabe-0000-4000-8000-000000000001',name='Heizkosten 2026.pdf';
 const tenant=['Mieter/in','Herr','Max','Beispiel','mail@example.test'];
 const sourceMaster={objects:[{id:'old-object',fields:{propertyName:'Objekt A'}}],units:[{id:'old-unit',objectId:'old-object',name:'Wohnung A'}],leases:[{id:'old-lease',unitId:'old-unit',tenantId:'old-tenant',start:'2025-01-01',end:''}],contacts:{'old-tenant':tenant}};
 const targetMaster={objects:[{id:'new-object',fields:{propertyName:'Objekt A'}}],units:[{id:'new-unit',objectId:'new-object',name:'Wohnung A'}],leases:[{id:'new-lease',unitId:'new-unit',tenantId:'new-tenant',start:'2025-01-01',end:''}],contacts:{'new-tenant':tenant}};
 const binary=new Blob(['%PDF-1.4\nHeizkosten-Anlage\n%%EOF'],{type:'application/pdf'});
 const document={id,year:'2026',leaseId:'old-lease',tenantId:'old-tenant',unitId:'old-unit',name,pdf:binary};
 let heating=[document],downloaded=null;
 const values=new Map([['archive','[]'],['draft','{}']]);
 const canonicalModelId=value=>/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
 const account={id:'owner-a'},privateStore={owner:account.id,flush:async()=>{}};
 const node=(tag,text='')=>({tag,textContent:text,children:[],classList:{add(){}},setAttribute(){},append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes}});
 const status=node('status'),panel=node('panel'),actions=new Map(),restored=new Map(),tombstones=new Set();
 const restoreTab=(title,data)=>({name:title,data});
 let workbookSnapshot=null;
 const ctx={Blob,TextEncoder,TextDecoder,crypto:webcrypto,Date,readZip,xZip,pdfExportLimit,excelImportLimit,pdfDocumentLimit,canonicalModelId,
  window:{NICAccess:{user:account},NICExportNames:globalThis.NICExportNames},privateSettlementStore:privateStore,demoStore:null,
  storageKey:'draft',archiveKey:'archive',settlementStorage:{getItem:key=>values.get(key),setItem:(k,v)=>values.set(k,v)},exportStatus:status,
  savedObjects:sourceMaster.objects,savedUnits:sourceMaster.units,savedLeases:sourceMaster.leases,contacts:sourceMaster.contacts,
  settlementSettingsAccess:()=> 'all',authenticatedDemoStore:()=>null,demoActive:()=>false,dateDay:value=>Date.parse(value)/86400000,
  heatingTransaction:async(mode,operation,strict)=>operation({getAll:()=>{assert.equal(strict,true);return heating;},get:key=>restored.get(key),add:item=>{assert.equal(mode,'readwrite');if(restored.has(item.id))throw Error('duplicate');restored.set(item.id,item);}}),
  settlementPdfTransaction:async()=>undefined,downloadExportFile:(name,blob)=>{downloaded={name,blob};},
  readXlsx:async blob=>{assert.equal(await blob.text(),'workbook-bytes');return new Map([['ImmoCheck-Abrechnungen','rows']]);},
  billingMasterWithoutFinancing:x=>x,draftFields:[],orderedArchive:x=>x,
  restoreTab,buildWorkbook:(filename,headers,groups,rows,formats,tabs)=>{workbookSnapshot=tabs.find(x=>x.name==='ImmoCheck-Abrechnungen').data;return {filename,blob:new Blob(['workbook-bytes'])};},
  canonical:x=>String(x??'').trim().toLowerCase(),modelId:()=> 'cafebabe-0000-4000-8000-000000000099',contactName:x=>[x?.[2],x?.[3]].join(' '),
  tenantLabel:x=>x,makeImportEl:node,importPanel:panel,action:(label,callback)=>{const a=node('button',label);a.callback=callback;actions.set(label,a);return a;},
  importActionRow:(...nodes)=>node('actions'),clearImportTransient:()=>{},permitSettlement:()=>true,modelBlocked:false,
  confirmSettlementStorage:async()=>{},renderTenantSettlementHistory:()=>{},editingContact:null,renderSettlementList:()=>{},recordImportLog:()=>{},
  archiveIdentityKey:record=>record.id,settlementArchive:[],readRestoreTab:()=>({records:[],draft:null,master:sourceMaster}),
  deletedPrivateDocumentIds:async(kind,keys)=>new Set([...keys].filter(key=>kind==='attachments'&&tombstones.has(key))),
  confirmDeletedDocumentImport:()=>false,standardSections:[],
 };
 const helpers=source.slice(source.indexOf('    function archivePdfIds('),source.indexOf('    function exportNumber('));
 const workbookFn=source.slice(source.indexOf('    function exportSettlementData('),source.indexOf('    function importFeedbackIcon('));
 const importFn=source.slice(source.indexOf('    function showSettlementWorkbook('),source.indexOf('    async function readBillingTable('));
 const documentPlan=source.slice(source.indexOf('  function planDeletedDocumentImport('),source.indexOf('  function confirmDeletedDocumentImport('));
 const code=vm.runInNewContext(helpers+workbookFn+documentPlan+importFn+'\n({downloadPdfExport,readPdfExport,exportSettlementData,showSettlementWorkbook,heatingAttachmentOwner})',ctx);
 assert.equal(code.exportSettlementData(),false,'Plain Excel export does not manufacture empty data');
 const workbook=code.exportSettlementData(true);
 assert.equal(workbook.hasData,false);
 assert.equal(workbookSnapshot.records.length,0);
 assert.equal(workbookSnapshot.master.leases[0].id,'old-lease','Empty archive ZIP still includes master relationships');
 await code.downloadPdfExport('archive',workbook);
 assert(downloaded?.name.endsWith('.zip'));
 const zip=await readZip(downloaded.blob,true),manifest=JSON.parse(await zip.read('ImmoCheck-Export.json'));
 assert.equal(manifest.format,'immocheck-pdf-export-v2');
 assert.equal(manifest.documents.length,0);assert.equal(manifest.attachments.length,1);
 assert.equal(manifest.attachments[0].id,id);assert.equal(manifest.attachments[0].name,name);
 assert.match(manifest.attachments[0].sha256,/^[a-f0-9]{64}$/);
 const packet=await code.readPdfExport(downloaded.blob);
 assert.equal(await packet.attachments[0].pdf.text(),await binary.text());
 assert.equal(packet.attachments[0].leaseId,'old-lease');
 // Damage or omission must not become a partial accepted ZIP.
 const entries=Object.fromEntries([...zip.files.keys()].map(path=>[path,zip.bytes(path)]));
 const attachmentPath=manifest.attachments[0].path;
 await assert.rejects(code.readPdfExport(xZip({...entries,[attachmentPath]:new TextEncoder().encode('%PDF-tampered')})),/Prüfsumme/);
 const missing={...entries};delete missing[attachmentPath];
 await assert.rejects(code.readPdfExport(xZip(missing)),/Exportpaket|fehlt/);
 const wrongOwner={...manifest,attachments:[{...manifest.attachments[0],unitId:'not-a-unit'}]};
 const wronglyAssigned=await code.readPdfExport(xZip({...entries,'ImmoCheck-Export.json':JSON.stringify(wrongOwner)}));
 assert.throws(()=>code.showSettlementWorkbook('rows','zip',[],false,wronglyAssigned.attachments),/Mietverhältnis/);
 // Old v1 ZIPs still parse without an attachment field.
 const oldFormat={format:'immocheck-pdf-export-v1',kind:'archive',workbook:manifest.workbook,documents:[]};
 const oldPacket=await code.readPdfExport(xZip({[manifest.workbook]:entries[manifest.workbook],'ImmoCheck-Export.json':JSON.stringify(oldFormat)}));
 assert.equal(oldPacket.attachments.length,0);
 // A missing separate PDF or account change never yields a successful download.
 downloaded=null;heating=[{...document,pdf:null}];
 await assert.rejects(code.downloadPdfExport('archive',workbook),/PDF fehlt/);assert.equal(downloaded,null);
 heating=[document];account.id='different-owner';
 await assert.rejects(code.downloadPdfExport('archive',workbook),/Benutzerkonto/);assert.equal(downloaded,null);
 account.id=privateStore.owner;
 // Reimport in account with matching master data but different entity IDs;
 // retain the immutable attachment ID and bytes, and never write old foreign IDs.
 ctx.savedObjects=targetMaster.objects;ctx.savedUnits=targetMaster.units;ctx.savedLeases=targetMaster.leases;ctx.contacts=targetMaster.contacts;
 code.showSettlementWorkbook('rows','archive.zip',[],false,packet.attachments);
 const apply=actions.get('Heizkosten-PDFs übernehmen');assert(apply);
 await apply.callback();
 const record=restored.get(id);assert(record,'Attachments-only restore saves its PDF: '+panel.children.at(-1)?.textContent);
 assert.equal(record.unitId,'new-unit');assert.equal(record.leaseId,'new-lease');assert.equal(record.tenantId,'new-tenant');assert.equal(record.name,name);
 assert.equal(await record.pdf.text(),await binary.text());
 assert.deepEqual(Object.keys(record).sort(),['id','leaseId','name','pdf','tenantId','unitId','year']);
 await apply.callback();assert.equal(restored.size,1,'Retry never duplicates attachment');
 // Conflict is rejected rather than overwritten.
 restored.set(id,{...record,pdf:new Blob(['%PDF-conflict'])});
 await apply.callback();assert.equal(await restored.get(id).pdf.text(),'%PDF-conflict');
 restored.clear();tombstones.add(id);
 await apply.callback();assert.equal(restored.size,0,'Deleted attachment IDs are not silently resurrected');
 tombstones.clear();account.id='switched';
 await apply.callback();assert.equal(restored.size,0,'Account switch stops import');
 console.log('PASS: archive ZIP v2 separate heating PDFs, empty archive, digest/missing validation, old ZIP, remap, idempotency, collision, tombstones and account isolation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
