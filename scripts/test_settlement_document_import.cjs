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
