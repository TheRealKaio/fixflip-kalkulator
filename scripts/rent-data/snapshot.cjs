#!/usr/bin/env node
'use strict';
// Manual, offline activation only. No fetching, scheduling or production deployment.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const core=require('../../assets/rent-data.js');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const today=()=>new Date().toISOString().slice(0,10);
function validate(file,policyFile,asOf=today(),testMode=false){
 const snapshot=read(file),policy=read(policyFile);
 core.validateSnapshot(snapshot,policy,{asOf,testMode});
 return snapshot;
}
function activate(candidatePath,policyPath,activePath,asOf=today(),testMode=false){
 const candidate=validate(candidatePath,policyPath,asOf,testMode);
 const target=path.resolve(activePath),dir=path.dirname(target),lock=target+'.lock';
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 let fd=null,tmp=null;
 // Lock out overlapping activation attempts; stale lock needs explicit operator
 // inspection/removal. Fail closed rather than overwrite a concurrent refresh.
 try{
  fd=fs.openSync(lock,'wx',0o600);
  if(fs.existsSync(target)){
   const active=validate(target,policyPath,asOf,testMode);
   if(active.createdOn>candidate.createdOn)throw Error('Candidate snapshot older than active snapshot');
   if(JSON.stringify([...active.coverageStates].sort())!==JSON.stringify([...candidate.coverageStates].sort()))throw Error('Candidate changes state partition coverage');
   if(active.id===candidate.id){
    if(JSON.stringify(active)!==JSON.stringify(candidate))throw Error('Immutable snapshot ID reused with different content');
    return {status:'unchanged',id:active.id};
   }
   if(active.records.length&&!candidate.records.length)throw Error('Refusing to replace nonempty active snapshot with empty candidate');
  }
  tmp=path.join(dir,'.rent-snapshot-'+crypto.randomUUID()+'.tmp');
  const bytes=JSON.stringify(candidate)+'\n';
  const out=fs.openSync(tmp,'wx',0o600);
  try{fs.writeFileSync(out,bytes);fs.fsyncSync(out);}finally{fs.closeSync(out);}
  // Re-read and validate exact bytes before replacing the previous valid snapshot.
  validate(tmp,policyPath,asOf,testMode);
  fs.renameSync(tmp,target);tmp=null;
  const dirFd=fs.openSync(dir,'r');try{fs.fsyncSync(dirFd);}finally{fs.closeSync(dirFd);}
  return {status:'activated',id:candidate.id,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};
 }finally{
  if(tmp)fs.rmSync(tmp,{force:true});
  if(fd!==null){fs.closeSync(fd);fs.rmSync(lock,{force:true});}
 }
}
function main(args){
 const [command,candidate,policy,active]=args;
 if(command==='validate'&&candidate&&policy&&!active){console.log(JSON.stringify({status:'valid',id:validate(candidate,policy).id}));return;}
 if(command==='activate'&&candidate&&policy&&active){console.log(JSON.stringify(activate(candidate,policy,active)));return;}
 throw Error('Usage: node scripts/rent-data/snapshot.cjs validate CANDIDATE.json POLICY.json | activate CANDIDATE.json POLICY.json ACTIVE.json');
}
if(require.main===module)try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={validate,activate};
