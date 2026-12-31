#!/usr/bin/env node
'use strict';
// Manual, offline publication into a local/test static output directory, never
// into the active web root. Immutable digest-addressed assets + atomic manifest.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../../assets/rent-data.js');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const bytes=o=>JSON.stringify(o)+'\n';
const canonical=o=>Array.isArray(o)?o.map(canonical):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,canonical(o[k])])):o;
const isoState=x=>/^DE-(SH|HH|NI|HB|NW|HE|RP|BW|BY|SL|BE|BB|MV|SN|ST|TH)$/.test(x);
function syncWrite(file,content){
 const tmp=path.join(path.dirname(file),'.rent-'+crypto.randomUUID()+'.tmp');
 try{
  const fd=fs.openSync(tmp,'wx',0o644);
  try{fs.writeFileSync(fd,content);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(tmp,file);
 }finally{if(fs.existsSync(tmp))fs.rmSync(tmp);}
}
function immutable(dir,name,content){
 const target=path.join(dir,name);
 if(fs.existsSync(target)){
  if(digest(fs.readFileSync(target))!==digest(content))throw Error('Content-addressed file differs: '+name);
 }else syncWrite(target,content);
}
function getOldPartition(dir,state,entry){
 if(!entry||!/^\w{2}-\w{2}\.[a-f0-9]{64}\.json$/.test(entry.snapshot)||!/^\w{2}-\w{2}\.geo\.[a-f0-9]{64}\.json$/.test(entry.geography)||!entry.snapshot.startsWith(state+'.')||!entry.geography.startsWith(state+'.geo.'))throw Error('Malformed existing manifest');
 const sb=fs.readFileSync(path.join(dir,entry.snapshot)),gb=fs.readFileSync(path.join(dir,entry.geography));
 if(digest(sb)!==entry.sha256||digest(gb)!==entry.geographySha256||entry.snapshot!==state+'.'+entry.sha256+'.json'||entry.geography!==state+'.geo.'+entry.geographySha256+'.json')throw Error('Existing manifest digest mismatch');
 let geography=JSON.parse(gb);
 if(entry.postal!==undefined){
  if(entry.postal!==state+'.postal.'+entry.postalSha256+'.json'||!/^[a-f0-9]{64}$/.test(entry.postalSha256))throw Error('Existing postal manifest invalid');
  const pb=fs.readFileSync(path.join(dir,entry.postal));if(digest(pb)!==entry.postalSha256)throw Error('Existing postal digest mismatch');
  const postal=JSON.parse(pb);geography={...geography,postalSourceId:postal.sourceId,postalAsOf:postal.asOf,postalCodes:postal.postalCodes};
 }
 return {...JSON.parse(sb),geography};
}
function partition(snapshot,state){
 const geo=snapshot.geography;
 const byMunicipality=new Map(geo.municipalities.map(m=>[m.id,m]));
 const postalCodes=geo.postalCodes.filter(p=>p.municipalities.some(m=>byMunicipality.get(m).state===state));
 const external=new Set(postalCodes.flatMap(p=>p.municipalities));
 const municipalities=geo.municipalities.filter(m=>m.state===state||external.has(m.id));
 const districtKeys=new Set(municipalities.map(m=>m.kreis));
 const kreise=geo.kreise.filter(k=>k.state===state||districtKeys.has(k.id));
 const stateKeys=new Set([state,...kreise.map(k=>k.state)]);
 const postalKeys=new Set(postalCodes.map(p=>p.id));
 const recordFilter=row=>{
  const g=row.geography;
  if(g.level==='state')return g.id===state;
  if(g.level==='kreis')return geo.kreise.find(k=>k.id===g.id)?.state===state;
  if(g.level==='municipality')return byMunicipality.get(g.id)?.state===state;
  return postalKeys.has(g.id);
 };
 const districtPartitions=snapshot.districtPartitions?.map(p=>({...p,states:p.states.filter(x=>x.state===state)})).filter(p=>p.states.length);
 return {...snapshot,...(districtPartitions?{districtPartitions}:{}),...(snapshot.localMarkets?{localMarkets:snapshot.localMarkets.filter(x=>x.state===state)}:{}),coverageStates:[state],geography:{...geo,states:geo.states.filter(s=>stateKeys.has(s.id)),kreise,municipalities,postalCodes,completeKreisStates:geo.completeKreisStates.filter(s=>s===state)},records:snapshot.records.filter(recordFilter)};
}
function deriveRegional(snapshot,policy,options={}){
 core.validateSnapshot(snapshot,policy,options);
 const approvals=new Map(policy.sources.map(s=>[s.id,s])),groups=new Map();
 for(const r of snapshot.records){
  if(r.geography.level!=='kreis'||r.statistic!=='mean'||!approvals.get(r.sourceId).allowDerivedRegional||!approvals.get(r.sourceId).allowUnknownSample)continue;
  const state=snapshot.geography.kreise.find(k=>k.id===r.geography.id).state;
  if(!snapshot.coverageStates.includes(state)||!snapshot.geography.completeKreisStates.includes(state))continue;
  const scope=r.scope;
  const key=JSON.stringify([state,r.sourceId,r.dataset,r.metric,r.period.start,r.period.end,r.publishedOn,scope.propertyType,scope.stock,scope.area?.min??null,scope.area?.max??null,scope.constructionYear?.min??null,scope.constructionYear?.max??null]);
  if(!groups.has(key))groups.set(key,{state,rows:[]});
  groups.get(key).rows.push(r);
 }
 const derived=[];
 for(const [key,{state,rows}] of groups){
  const expected=snapshot.geography.kreise.filter(k=>k.state===state).map(k=>k.id).sort();
  if(!expected.length||JSON.stringify(rows.map(r=>r.geography.id).sort())!==JSON.stringify(expected))continue;
  const source=rows[0],values=rows.map(r=>r.value).sort((a,b)=>a-b),mid=Math.floor(values.length/2),median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
  const id='regional-'+digest(key).slice(0,40);
  if(snapshot.records.some(r=>r.id===id))continue;
  derived.push({...source,id,geography:{level:'state',id:state},statistic:values.length===1?'mean':'median_of_district_means',value:median,sampleCount:null,quantiles:{},method:values.length===1?'Kreis und Bundesland deckungsgleich; veröffentlichter Kreis-Mittelwert.':'Median der veröffentlichten Kreis-Mittelwerte (Kreise gleich gewichtet); kein Mittelwert oder Median einzelner Wohnungsangebote.',regional:{basis:'district_mean',districtsUsed:values.length,districtsExpected:expected.length,min:values[0],max:values.at(-1),recordIds:rows.map(r=>r.id).sort()}});
 }
 const result={...snapshot,records:[...snapshot.records,...derived]};
 core.validateSnapshot(result,policy,options);
 return result;
}
function publish(snapshot,policy,dir,asOf=new Date().toISOString().slice(0,10),testMode=false){
 core.validateSnapshot(snapshot,policy,{asOf,testMode});
 if(!snapshot.records.length)throw Error('No approved rental aggregates to publish');
 if(!testMode&&policy.sources.some(s=>!s.publicDistribution))throw Error('Policy contains sources not explicitly approved for redistribution');
 const root=path.resolve(dir);
 fs.mkdirSync(root,{recursive:true});
 const manifestPath=path.join(root,'manifest.json'),lock=manifestPath+'.lock';let fd;
 try{
  fd=fs.openSync(lock,'wx',0o600);
  const old=fs.existsSync(manifestPath)?read(manifestPath):{schemaVersion:1,policy:null,policySha256:null,states:{}};
  if(old.schemaVersion!==1||!old.states||Object.keys(old.states).some(s=>!isoState(s)))throw Error('Existing manifest schema invalid');
  if(Object.keys(old.states).length&&JSON.stringify(Object.keys(old.states).sort())!==JSON.stringify([...snapshot.coverageStates].sort()))throw Error('Refusing to remove or silently change active state coverage');
  // Validate all partitions and prepare bytes before any write.
  const parts=snapshot.coverageStates.map(state=>{
   const full=partition(snapshot,state);
   core.validateSnapshot(full,policy,{asOf,testMode});
   if(!full.records.length)throw Error('Empty state partition: '+state);
   if(old.states[state]){
    const previous=getOldPartition(root,state,old.states[state]);
    if(previous.createdOn>full.createdOn)throw Error('Candidate partition older than active '+state);
    if(previous.id===full.id&&digest(bytes(canonical(previous)))!==digest(bytes(canonical(full))))throw Error('Immutable partition snapshot ID reused: '+state);
   }
   const {geography,...rent}=full,{postalSourceId,postalAsOf,postalCodes,...official}=geography;
   const geoBytes=bytes({...official,postalCodes:[]}),rentBytes=bytes(rent),postalBytes=postalSourceId?bytes({sourceId:postalSourceId,asOf:postalAsOf,postalCodes}):null;
   const sha256=digest(rentBytes),geographySha256=digest(geoBytes),postalSha256=postalBytes?digest(postalBytes):null;
   const entry={snapshot:state+'.'+sha256+'.json',sha256,geography:state+'.geo.'+geographySha256+'.json',geographySha256};
   if(postalBytes)Object.assign(entry,{postal:state+'.postal.'+postalSha256+'.json',postalSha256});
   return {state,geoBytes,rentBytes,postalBytes,entry};
  });
  const policyBytes=bytes(policy),policySha256=digest(policyBytes),policyName='approved-sources.'+policySha256+'.json';
  immutable(root,policyName,policyBytes);
  const manifest={schemaVersion:1,policy:policyName,policySha256,states:{}};
  if(snapshot.geography.postalSourceId){
   const fullPostalBytes=bytes({sourceId:snapshot.geography.postalSourceId,asOf:snapshot.geography.postalAsOf,postalCodes:snapshot.geography.postalCodes});
   const postalDownloadSha256=digest(fullPostalBytes),postalDownload='postal-crosswalk.'+postalDownloadSha256+'.json';
   immutable(root,postalDownload,fullPostalBytes);
   const source=policy.sources.find(s=>s.id===snapshot.geography.postalSourceId);
   const attributionBytes=bytes({source:source.name,sourceUrl:source.url,license:source.license,licenseUrl:source.licenseUrl,asOf:snapshot.geography.postalAsOf,adaptation:'Conservative PLZ-AGS crosswalk, normalized and checked against independent official municipality keys; disputed mappings withheld. The complete adapted crosswalk is offered separately under ODbL 1.0 where applicable.',download:postalDownload,sha256:postalDownloadSha256});
   const postalAttributionSha256=digest(attributionBytes),postalAttribution='postal-attribution.'+postalAttributionSha256+'.json';
   immutable(root,postalAttribution,attributionBytes);
   Object.assign(manifest,{postalDownload,postalDownloadSha256,postalAttribution,postalAttributionSha256});
  }
  for(const p of parts){
   immutable(root,p.entry.snapshot,p.rentBytes);immutable(root,p.entry.geography,p.geoBytes);if(p.postalBytes)immutable(root,p.entry.postal,p.postalBytes);
   manifest.states[p.state]=p.entry;
  }
  syncWrite(manifestPath,bytes(manifest));
  const dfd=fs.openSync(root,'r');try{fs.fsyncSync(dfd);}finally{fs.closeSync(dfd);}
  return manifest;
 }finally{if(fd!==undefined){fs.closeSync(fd);fs.rmSync(lock,{force:true});}}
}
if(require.main===module){
 try{
  const [candidate,policy,out]=process.argv.slice(2);
  if(!candidate||!policy||!out)throw Error('Usage: node scripts/rent-data/public-manifest.cjs SNAPSHOT.json POLICY.json LOCAL_OUTPUT_DIR');
  console.log(JSON.stringify(publish(read(candidate),read(policy),out)));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={partition,deriveRegional,publish};
