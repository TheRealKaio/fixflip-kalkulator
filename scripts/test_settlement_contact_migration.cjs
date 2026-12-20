'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const test=require('node:test');
const {migrateAccountExport}=require('./migrate_settlement_contacts.cjs');

const draftKey='nic-settlement-draft-v1';
const backupKey=draftKey+'-backup-v1';
const archiveKey='nic-settlement-archive-v1';
const ownerId='e2c75220-4976-499d-bf98-b0a46117a13e';
const tenantId='80e5b55e-9894-4c26-ad2d-3d0e0b3285a1';
const managerId='7662b12f-460b-4709-97a3-4ad176357600';
const manualTarget=['Objekt','Einheit','2025-01-01','2025-12-31','2','2025-01-01',''];
const segmentTarget=['unit','lease',20089,20453];
const valuesOf=account=>account.data.find(record=>record.namespace==='settlement-state').payload.values;

function fixture(){
 const fields={objectName:'Objekt',objectLandlord:'0',billingLandlord:'0',billingObjectLandlord:'0',
  objectManager:3,billingObjectManager:'3',billingUnitTenant:'2',tenantContact:'2'};
 const object={id:'object',fields:{propertyName:'Objekt',objectLandlord:'0',objectManager:'3'}};
 const unit={id:'unit',objectId:'object',name:'Einheit',tenant:'2'};
 const lease={id:'lease',unitId:'unit',tenantId:'2',start:'2025-01-01',end:'',periods:[{validFrom:'2025-01-01',coldRent:'500'}]};
 const rows=[
  ['umlagefaehig',['Wasser'],[],{externalTarget:JSON.stringify(manualTarget)}],
  ['umlagefaehig',['Heizung'],[],{externalTarget:JSON.stringify(segmentTarget),meter:{[JSON.stringify(segmentTarget)]:'20'}}],
 ];
 const draft={modelVersion:2,fields,objects:[object],units:[unit],leases:[lease],rows,
  contacts:[{id:ownerId,fields:['Vermieter/in','Eva']},null,['Mieter/in','Anna'],['Verwalter/in','Max']]};
 const history={id:'historical',leaseId:lease.id,tenantId:2,editData:{fields,master:JSON.stringify([object,unit,[lease]]),rows}};
 const archive=[{id:'current',leaseId:lease.id,tenantId:'2',pdfId:'pdf',history:[history],editData:{fields,master:[object,unit,[lease]],rows}}];
 return {
  format:'neustart-immocheck-account-export-v1',profile:{first_name:'Test'},
  data:[
   {namespace:'account-preferences',payload:{showFullName:false}},
   {namespace:'settlement-state',revision:7,payload:{values:{
    [draftKey]:JSON.stringify(draft),
    [backupKey]:JSON.stringify({fields,contacts:draft.contacts,units:[unit],rows}),
    [archiveKey]:JSON.stringify(archive),unrelated:'unchanged',
   }}},
  ],
  documents:[
   {kind:'contactdocs',key:'contact-doc',value:{id:'contact-doc',contactId:'2',name:'Mietvertrag.pdf'},binary:'VGVzdA=='},
   {kind:'attachments',key:'heating-doc',value:{id:'heating-doc',tenantId:'2',leaseId:'lease',unitId:'unit'}},
   {kind:'pdfs',key:'pdf',value:{id:'pdf'},binary:'VGVzdA=='},
   {kind:'logos',key:'current',value:'logo'},
  ],
 };
}

function generateFixtureIds(){
 const ids=[tenantId,managerId];
 return ()=>{assert.ok(ids.length,'Unexpected ID allocation');return ids.shift();};
}

test('migrates active and historical references with one identifier per contact',()=>{
 const source=fixture(),before=structuredClone(source);
 const converted=migrateAccountExport(source,generateFixtureIds());
 const values=valuesOf(converted),draft=JSON.parse(values[draftKey]),backup=JSON.parse(values[backupKey]);
 assert.deepEqual(source,before);
 assert.equal(draft.contactVersion,1);
 assert.equal(backup.contactVersion,1);
 assert.deepEqual(Object.keys(draft.contacts),[ownerId,tenantId,managerId]);
 assert.deepEqual(draft.contacts[tenantId],['Mieter/in','Anna']);
 assert.deepEqual(backup.contacts,draft.contacts);
 assert.equal(draft.fields.objectLandlord,ownerId);
 assert.equal(draft.fields.billingLandlord,ownerId);
 assert.equal(draft.fields.billingObjectLandlord,ownerId);
 assert.equal(draft.fields.objectManager,managerId);
 assert.equal(draft.fields.billingObjectManager,managerId);
 assert.equal(draft.fields.billingUnitTenant,tenantId);
 assert.equal(draft.fields.tenantContact,tenantId);
 assert.equal(draft.objects[0].fields.objectLandlord,ownerId);
 assert.equal(draft.objects[0].fields.objectManager,managerId);
 assert.equal(draft.units[0].tenant,tenantId);
 assert.equal(draft.leases[0].tenantId,tenantId);
 assert.equal(backup.units[0].tenant,tenantId);
 assert.deepEqual(JSON.parse(draft.rows[0][3].externalTarget),manualTarget.with(4,tenantId));
 assert.deepEqual(draft.rows[1],JSON.parse(valuesOf(before)[draftKey]).rows[1]);
 const [archived]=JSON.parse(values[archiveKey]);
 assert.equal(archived.tenantId,tenantId);
 assert.equal(archived.editData.master[2][0].tenantId,tenantId);
 assert.equal(archived.history[0].tenantId,tenantId);
 assert.equal(JSON.parse(archived.history[0].editData.master)[1].tenant,tenantId);
 assert.equal(archived.pdfId,'pdf');
 assert.equal(converted.documents[0].value.contactId,tenantId);
 assert.equal(converted.documents[1].value.tenantId,tenantId);
 assert.deepEqual(converted.documents.slice(2),source.documents.slice(2));
 assert.equal(converted.documents[0].binary,source.documents[0].binary);
 assert.equal(values.unrelated,'unchanged');
 assert.equal(converted.data[1].revision,7);
 assert.deepEqual(converted.data[0],source.data[0]);
 assert.deepEqual(migrateAccountExport(converted,()=>assert.fail('ID reassigned')),converted);
});

test('rejects orphaned, conflicting and malformed references without modifying input',()=>{
 const cases=[
  [source=>{source.documents[0].value.contactId='1';},/Verwaister Kontaktverweis/],
  [source=>{source.documents[1].value.tenantId='3';},/Kontaktrolle/],
  [source=>{source.documents[1].value.unitId='unrelated';},/Anlage ohne passendes Mietverhältnis/],
  [source=>{const values=valuesOf(source),[record]=JSON.parse(values[archiveKey]);record.unitId='unrelated';values[archiveKey]=JSON.stringify([record]);},/Historische Abrechnung widerspricht/],
  [source=>{source.documents.push(source.documents[1]);},/Doppelte Dokumentkennung/],
  [source=>{valuesOf(source)[backupKey]='{';},/Ungültiges JSON/],
  [source=>{valuesOf(source)[draftKey]=JSON.stringify({contacts:[{id:ownerId,fields:['Mieter/in']},{id:ownerId,fields:['Mieter/in']}]});},/doppelte Kontaktkennung|anderen Listenposition/],
  [source=>{const values=valuesOf(source),backup=JSON.parse(values[backupKey]);backup.contacts[0].id=tenantId;values[backupKey]=JSON.stringify(backup);},/Widersprüchliche Kontaktkennungen/],
  [source=>{const values=valuesOf(source),[record]=JSON.parse(values[archiveKey]);record.history[0].editData.master='{}';values[archiveKey]=JSON.stringify([record]);},/Stammdatensicherung erwartet/],
 ];
 for(const [damage,message] of cases){
  const source=fixture();
  damage(source);
  const before=structuredClone(source);
  assert.throws(()=>migrateAccountExport(source,generateFixtureIds()),message);
  assert.deepEqual(source,before);
 }
 assert.throws(()=>migrateAccountExport(fixture(),()=>ownerId),/bereits belegt/);
});

test('CLI preflight is read-only and output is private and never replaces an existing file',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'immo-contact-test-'));
 try{
  const source=path.join(dir,'source.json'),target=path.join(dir,'converted.json');
  const input=JSON.stringify(fixture());
  fs.writeFileSync(source,input);
  const run=(...args)=>spawnSync(process.execPath,[path.join(__dirname,'migrate_settlement_contacts.cjs'),...args],{encoding:'utf8'});
  assert.equal(run(source).status,0);
  assert.deepEqual(fs.readdirSync(dir),['source.json']);
  const ok=run(source,target);
  assert.equal(ok.status,0,ok.stderr);
  assert.equal(fs.statSync(target).mode&0o777,0o600);
  const output=fs.readFileSync(target,'utf8');
  assert.equal(JSON.parse(valuesOf(JSON.parse(output))[draftKey]).contactVersion,1);
  assert.equal(run(source,target).status,1);
  assert.equal(fs.readFileSync(target,'utf8'),output);
  assert.equal(fs.readFileSync(source,'utf8'),input);
  const invalid=fixture();
  invalid.documents[0].value.contactId='999';
  const badInput=path.join(dir,'invalid.json'),badTarget=path.join(dir,'invalid-output.json');
  fs.writeFileSync(badInput,JSON.stringify(invalid));
  assert.equal(run(badInput,badTarget).status,1);
  assert.equal(fs.existsSync(badTarget),false);
  assert.deepEqual(fs.readdirSync(dir).sort(),['converted.json','invalid.json','source.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
