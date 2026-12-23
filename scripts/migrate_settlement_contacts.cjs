'use strict';

const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

const exportFormat='neustart-immocheck-account-export-v1';
const draftKey='nic-settlement-draft-v1';
const backupKey=draftKey+'-backup-v1';
const archiveKey='nic-settlement-archive-v1';
const contactVersion=1;
const roles=['Mieter/in','Vermieter/in','Verwalter/in','Mitbewohner','Untermieter'];
const roleFields=[
 ['tenantContact',roles[0]],['billingUnitTenant',roles[0]],
 ['objectLandlord',roles[1]],['billingLandlord',roles[1]],['billingObjectLandlord',roles[1]],
 ['objectManager',roles[2]],['billingObjectManager',roles[2]],
];

const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(value)&&!/^[0-9]+$/.test(value)&&
 !['__proto__','constructor','prototype'].includes(value);
const fail=(location,reason)=>{throw Error(location+': '+reason);};

function readJson(value,location){
 if(typeof value!=='string')fail(location,'JSON-Text erwartet.');
 try{return JSON.parse(value);}
 catch{fail(location,'Ungültiges JSON.');}
}

function optionalList(value,location){
 if(value===undefined)return [];
 if(!Array.isArray(value))fail(location,'Liste erwartet.');
 return value;
}

function readContacts(draft,location,usedIds,positions,generate){
 const stored=draft.contacts;
 const byPosition=new Map();
 const byId=new Map();
 const knownVersion=draft.contactVersion;
 if(knownVersion!==undefined&&knownVersion!==contactVersion)fail(location,'Unbekannte Kontaktversion.');
 const entries=knownVersion===contactVersion
  ?Object.entries(isObject(stored)?stored:fail(location,'Kontaktverzeichnis erwartet.'))
  :optionalList(stored,location).map((value,index)=>[String(index),value]);
 for(const [key,value] of entries){
  if(knownVersion===undefined&&value===null)continue;
  const fields=knownVersion===contactVersion||Array.isArray(value)?value:value?.fields;
  if(!Array.isArray(fields)||!roles.includes(fields[0]))fail(location,'Ungültiger Kontaktdatensatz.');
  let id=knownVersion===contactVersion?key:value.id;
  const knownPosition=knownVersion===undefined?positions.get(key):undefined;
  if(id===undefined){
   if(knownPosition)id=knownPosition;
   else {
    id=generate();
    if(usedIds.has(id))fail(location,'Neu erzeugte Kontaktkennung ist bereits belegt.');
   }
  }else if(knownPosition&&id!==knownPosition){
   fail(location,'Widersprüchliche Kontaktkennungen in Entwurf und Sicherungsstand.');
  }
  if(!validId(id)||byId.has(id))fail(location,'Ungültige oder doppelte Kontaktkennung.');
  if(knownVersion===undefined&&usedIds.has(id)&&knownPosition!==id)fail(location,'Kontaktkennung gehört zu einer anderen Listenposition.');
  if(knownVersion===undefined)byPosition.set(key,id);
  byId.set(id,fields);
  usedIds.add(id);
 }
 return {byId,byPosition};
}

function resolveContact(contacts,value,role,location,{required=false}={}){
 if(value===undefined||value===null||value===''){
  if(required)fail(location,'Kontaktverweis fehlt.');
  return value;
 }
 if(typeof value!=='string'&&(!Number.isSafeInteger(value)||value<0))
  fail(location,'Ungültiger Kontaktverweis.');
 const source=String(value);
 const id=contacts.byPosition.get(source)??source;
 const person=contacts.byId.get(id);
 if(!person)fail(location,'Verwaister Kontaktverweis.');
 if(role&&person[0]!==role)fail(location,'Kontaktrolle widerspricht der Zuordnung.');
 return id;
}

function convertFields(fields,contacts,location){
 if(fields===undefined)return;
 if(!isObject(fields))fail(location,'Felder erwartet.');
 for(const [key,role] of roleFields){
  if(Object.hasOwn(fields,key))fields[key]=resolveContact(contacts,fields[key],role,location+'.'+key);
 }
}

const tenancyLink=(leaseId,unitId,tenantId)=>JSON.stringify([leaseId,unitId,tenantId]);

function convertMaster({objects,units,leases},contacts,location,tenancies){
 const storedLeases=optionalList(leases,location+'.leases');
 const leaseIds=new Set();
 for(const [i,object] of optionalList(objects,location+'.objects').entries()){
  if(!isObject(object))fail(location+'.objects['+i+']','Objekt erwartet.');
  convertFields(object.fields,contacts,location+'.objects['+i+'].fields');
 }
 for(const [i,unit] of optionalList(units,location+'.units').entries()){
  if(!isObject(unit))fail(location+'.units['+i+']','Einheit erwartet.');
  if(Object.hasOwn(unit,'tenant'))unit.tenant=resolveContact(contacts,unit.tenant,roles[0],location+'.units['+i+'].tenant');
 }
 for(const [i,lease] of storedLeases.entries()){
  const entry=location+'.leases['+i+']';
  if(!isObject(lease)||typeof lease.id!=='string'||!lease.id||typeof lease.unitId!=='string'||!lease.unitId)
   fail(entry,'Mietverhältnis mit Einheitenbezug erwartet.');
  if(leaseIds.has(lease.id))fail(entry,'Doppelte Mietverhältnis-ID.');
  leaseIds.add(lease.id);
  lease.tenantId=resolveContact(contacts,lease.tenantId,roles[0],entry+'.tenantId',{required:true});
  for(const resident of optionalList(lease.residents,entry+'.residents')){
   if(!isObject(resident)||!['Mitmieter','Mitbewohner','Untermieter'].includes(resident.role))fail(entry+'.residents','Ungültige Bewohnerzuordnung.');
   resident.contactId=resolveContact(contacts,resident.contactId,null,entry+'.residents.contactId',{required:true});
   if(resident.contactId===lease.tenantId)fail(entry+'.residents','Hauptmieter kann nicht als Bewohner zugeordnet werden.');
  }
  tenancies?.add(tenancyLink(lease.id,lease.unitId,lease.tenantId));
 }
}

function convertTiming(rows,contacts,location){
 for(const [i,row] of optionalList(rows,location).entries()){
  if(!Array.isArray(row))fail(location+'['+i+']','Abrechnungszeile erwartet.');
  const timing=row[3];
  if(!timing?.externalTarget)continue;
  const targetLocation=location+'['+i+'].externalTarget';
  const target=readJson(timing.externalTarget,targetLocation);
  if(!Array.isArray(target)||![4,7].includes(target.length))fail(targetLocation,'Unbekannte zeitliche Zuordnung.');
  if(target.length===7){
   target[4]=resolveContact(contacts,target[4],roles[0],targetLocation,{required:true});
   timing.externalTarget=JSON.stringify(target);
  }
 }
}

function convertDraft(draft,contacts,location,tenancies){
 convertFields(draft.fields,contacts,location+'.fields');
 convertMaster(draft,contacts,location,tenancies);
 convertTiming(draft.rows,contacts,location+'.rows');
 draft.contacts=Object.fromEntries(contacts.byId);
 draft.contactVersion=contactVersion;
}

function convertArchive(records,contacts,location,tenancies,depth=0){
 if(depth>32)fail(location,'Abrechnungshistorie ist zu tief verschachtelt.');
 for(const [i,record] of optionalList(records,location).entries()){
  const entry=location+'['+i+']';
  if(!isObject(record))fail(entry,'Abrechnung erwartet.');
  if(Object.hasOwn(record,'tenantId')||record.leaseId)
   record.tenantId=resolveContact(contacts,record.tenantId,roles[0],entry+'.tenantId',{required:!!record.leaseId});
  if(record.editData!=null){
   const edit=record.editData;
   if(!isObject(edit))fail(entry+'.editData','Bearbeitungsdaten erwartet.');
   convertFields(edit.fields,contacts,entry+'.editData.fields');
   convertTiming(edit.rows,contacts,entry+'.editData.rows');
   if(edit.master!=null){
    const wasText=typeof edit.master==='string';
    const master=wasText?readJson(edit.master,entry+'.editData.master'):edit.master;
    if(!Array.isArray(master)||master.length!==3)fail(entry+'.editData.master','Stammdatensicherung erwartet.');
    const [object,unit,leases]=master;
    convertMaster({objects:object==null?[]:[object],units:unit==null?[]:[unit],leases},contacts,entry+'.editData.master',tenancies);
    const lease=record.leaseId&&leases?.find(item=>item.id===record.leaseId);
    if(lease&&(lease.tenantId!==record.tenantId||(record.unitId&&lease.unitId!==record.unitId)))
     fail(entry,'Historische Abrechnung widerspricht ihrem Mietverhältnis.');
    if(wasText)edit.master=JSON.stringify(master);
   }
  }
  if(record.leaseId&&record.unitId)tenancies.add(tenancyLink(record.leaseId,record.unitId,record.tenantId));
  convertArchive(record.history,contacts,entry+'.history',tenancies,depth+1);
 }
}

function convertDocuments(documents,contacts,tenancies){
 const seen=new Set();
 for(const [i,document] of documents.entries()){
  const location='documents['+i+']';
  if(!isObject(document)||!['logos','pdfs','attachments','contactdocs','objectdocs'].includes(document.kind)||
    typeof document.key!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(document.key))fail(location,'Ungültiger Dokumenteintrag.');
  const key=document.kind+'/'+document.key;
  if(seen.has(key))fail(location,'Doppelte Dokumentkennung.');
  seen.add(key);
  if(document.kind==='contactdocs'){
   if(!isObject(document.value))fail(location,'Kontaktmetadaten fehlen.');
   document.value.contactId=resolveContact(contacts,document.value.contactId,null,location+'.contactId',{required:true});
  }
  if(document.kind==='attachments'){
   if(!isObject(document.value))fail(location,'Anlagenmetadaten fehlen.');
   document.value.tenantId=resolveContact(contacts,document.value.tenantId,roles[0],location+'.tenantId',{required:true});
   const {leaseId,unitId,tenantId}=document.value;
   if(!tenancies.has(tenancyLink(leaseId,unitId,tenantId)))fail(location,'Anlage ohne passendes Mietverhältnis.');

  }
 }
}

function migrateAccountExport(account,generate=randomUUID){
 if(!isObject(account)||account.format!==exportFormat||!Array.isArray(account.data)||!Array.isArray(account.documents))
  fail('Export','Vollständiger persönlicher ImmoCheck-JSON-Export erwartet.');
 const result=structuredClone(account);
 const records=result.data.filter(record=>record?.namespace==='settlement-state');
 if(records.length>1)fail('Export','Mehrere Abrechnungsdatenbereiche.');
 if(!records.length){
  if(result.documents.some(document=>['attachments','contactdocs','objectdocs'].includes(document?.kind)))
   fail('Export','Kontaktdokumente ohne Abrechnungsdatenbereich.');
  return result;
 }
 const values=records[0].payload?.values;
 if(!isObject(values))fail('settlement-state','Speicherwerte erwartet.');
 const readDraft=key=>{
  if(!Object.hasOwn(values,key))return null;
  const draft=readJson(values[key],key);
  if(!isObject(draft))fail(key,'Entwurf erwartet.');
  return draft;
 };
 const draft=readDraft(draftKey);
 const backup=readDraft(backupKey);
 if(draft&&backup&&draft.contactVersion!==backup.contactVersion)
  fail(backupKey,'Gemischte Kontaktversionen ohne eindeutige Positionszuordnung.');
 const usedIds=new Set();
 const contacts=readContacts(draft??{},draftKey,usedIds,new Map(),generate);
 const tenancies=new Set();
 if(draft)convertDraft(draft,contacts,draftKey,tenancies);
 if(backup){
  const backupContacts=readContacts(backup,backupKey,usedIds,contacts.byPosition,generate);
  convertDraft(backup,backupContacts,backupKey);
 }
 if(Object.hasOwn(values,archiveKey)){
  const archive=readJson(values[archiveKey],archiveKey);
  if(!Array.isArray(archive))fail(archiveKey,'Abrechnungsliste erwartet.');
  convertArchive(archive,contacts,archiveKey,tenancies);
  values[archiveKey]=JSON.stringify(archive);
 }
 convertDocuments(result.documents,contacts,tenancies);
 if(draft)values[draftKey]=JSON.stringify(draft);
 if(backup)values[backupKey]=JSON.stringify(backup);
 return result;
}

function writeNewFile(target,content){
 const folder=fs.mkdtempSync(path.join(path.dirname(path.resolve(target)),'.contact-migration-'));
 const temp=path.join(folder,'result');
 try{
  fs.writeFileSync(temp,content,{mode:0o600,flag:'wx'});
  fs.linkSync(temp,target);
 }finally{
  fs.rmSync(folder,{recursive:true,force:true});
 }
}

if(require.main===module){
 try{
  const args=process.argv.slice(2);
  if(args.length!==1&&args.length!==2)throw Error('Aufruf: node scripts/migrate_settlement_contacts.cjs EINGABE.json [NEUE_AUSGABE.json]');
  const [source,target]=args;
  const migrated=migrateAccountExport(readJson(fs.readFileSync(source,'utf8'),'Eingabe'));
  if(target)writeNewFile(target,JSON.stringify(migrated)+'\n');
  process.stdout.write(target?'Kontaktmigration in neue lokale Datei geschrieben.\n':'Kontaktmigration ohne Schreibzugriff geprüft.\n');
 }catch(error){
  if(error.code)process.stderr.write('Dateivorgang fehlgeschlagen ('+error.code+').\n');
  else process.stderr.write(error.message+'\n');
  process.exitCode=1;
 }
}

module.exports={migrateAccountExport};
