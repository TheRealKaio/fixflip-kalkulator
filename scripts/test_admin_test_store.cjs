'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const source=fs.readFileSync('assets/settlement-demo.js','utf8');
const draftKey='nic-settlement-draft-v1',archiveKey='nic-settlement-archive-v1';
const storage=()=>{const values=new Map();return {getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k),keys:()=>Array.from(values.keys())};};
function node(){
 const n={children:[],classList:{add(){},toggle(){}},setAttribute(){},addEventListener(){},matches:()=>false,querySelector:()=>null,
  append(...items){for(const x of items){if(typeof x==='object'){x.parentElement=n;n.lastElementChild=x;}n.children.push(x);}}};return n;
}
const local=storage(),sess=storage();
async function reload(user,{session=sess,template=null}={}){
 const document={body:node(),documentElement:{...node(),dataset:{}},readyState:'loading',currentScript:{src:'http://localhost/settlement-demo.js'},createElement:node,createElementNS:node,addEventListener(){},getElementById:()=>null};
 document.body.hasAttribute=()=>false;
 const location={href:'http://localhost/nebenkostenabrechnung/?modus=manuell',pathname:'/nebenkostenabrechnung/',search:'?modus=manuell',hash:'',reload(){},assign(){}};
 const listeners={},access={user,enabled:true,init:async()=>true,demoTemplate:async()=>template};
 const window={NICAccess:access,addEventListener:(type,fn)=>listeners[type]=fn};
 const ctx={document,window,location,localStorage:local,sessionStorage:session,crypto,URL,URLSearchParams,Intl,navigator:{userAgent:''},MutationObserver:class{observe(){}},console};
 vm.createContext(ctx);vm.runInContext(source,ctx);await window.NICDemo.init();
 return {api:window.NICDemo,access,listeners};
}
(async()=>{
 const adminA={id:'a',role:'admin'},adminB={id:'b',role:'admin'},regular={id:'c',role:'user'};
 let {api}=await reload(adminA);
 assert.equal(api.active,true);assert.equal(api.testActive,false);
 let demo=await api.prepare(),demoKey=demo.key,initial=JSON.parse(demo.getItem(draftKey));
 assert.equal(initial.objects.length,3);
 demo.setItems({custom:'demo only'});
 await api.change(false);assert.throws(()=>demo.setItems({custom:'forbidden'}),/gewechselt/);
 ({api}=await reload(adminA));assert.equal(api.active,false);assert.equal(api.testActive,true);
 const own=await api.prepare(),ownKey=own.key,ownDb=own.database;
 assert.notEqual(ownKey,demoKey);assert.notEqual(ownDb,demo.database);
 assert.deepEqual(JSON.parse(own.getItem(draftKey)),{modelVersion:2,contactVersion:1,contacts:{},objects:[],units:[],leases:[],fields:{},rows:[]});
 assert.deepEqual(JSON.parse(own.getItem(archiveKey)),[]);
 assert.throws(()=>api.publicationSnapshot(),/nicht als Demodaten/);assert.throws(()=>own.reset(),/nicht durch die Demo-Wiederherstellung/);
 own.setItems({custom:'local only'});
 await api.change(true);
 ({api}=await reload(adminA));demo=await api.prepare();assert.equal(demo.getItem('custom'),'demo only');assert.equal(demo.key,demoKey);
 demo.reset();assert.equal(demo.getItem('custom'),null);assert.deepEqual(JSON.parse(demo.getItem(draftKey)),initial);
 await api.change(false);({api}=await reload(adminA));assert.equal(api.testActive,true);assert.equal(api.store().getItem('custom'),'local only');assert.equal(api.store().database,ownDb);
 const retained=api.store();
 const b=await reload(adminB);assert.equal(b.api.active,true);await b.api.change(false);
 const ownB=await reload(adminB);assert.equal(ownB.api.testActive,true);assert.equal(ownB.api.store().getItem('custom'),null);
 assert.notEqual(ownB.api.store().key,ownKey);
 assert.throws(()=>retained.setItems({custom:'wrong mode'}),/gewechselt/);
 // Session selection is independent while per-account data persists.
 const freshSession=await reload(adminA,{session:storage()});assert.equal(freshSession.api.active,true);
 await freshSession.api.change(false);
 assert.equal((await reload(adminA,{session:storage()})).api.active,true);
 ({api}=await reload(regular));assert.equal(api.active,false);assert.equal(api.testActive,false);await api.change(true);
 ({api}=await reload(regular));assert.equal(api.active,true);assert.equal(api.testActive,false);assert.equal(JSON.parse(api.store().getItem(draftKey)).objects.length,3);
 assert.throws(()=>api.publicationSnapshot(),/Administrator-Anmeldung/);
 await api.change(false);({api}=await reload(regular));assert.equal(api.active,false);assert.equal(api.testActive,false);
 ({api}=await reload(null));assert.equal(api.active,true);assert.equal(api.testActive,false);assert.equal(JSON.parse(api.store().getItem(draftKey)).objects.length,3);
 assert.equal(local.keys().filter(key=>key.includes('test:account:')).length,2,'Only the two administrator-local test snapshots exist');
 const settlementSource=fs.readFileSync('assets/nebenkostenabrechnung.js','utf8');
 const binaryStart=settlementSource.indexOf('  async function encodeSandboxDocument('),binaryEnd=settlementSource.indexOf('  async function guestDocumentTransaction(',binaryStart);
 const binary=new Function(settlementSource.slice(binaryStart,binaryEnd)+';return {encodeSandboxDocument,decodeSandboxDocument}')();
 const oldBlob={id:'old-document',name:'Alt.pdf',pdf:new Blob(['%PDF old'],{type:'application/pdf'})};
 assert.equal(binary.decodeSandboxDocument(oldBlob),oldBlob,'Existing Blob records remain readable without modification');
 const incoming={id:'new-document',name:'Neue Datei.pdf',pdf:new Blob(['%PDF file bytes'],{type:'application/pdf'})};
 const encoded=await binary.encodeSandboxDocument(incoming);
 assert(encoded.pdf.bytes instanceof Uint8Array);assert.equal(encoded.pdf.type,'application/pdf');assert.equal(encoded.name,incoming.name);
 const [decoded]=binary.decodeSandboxDocument([structuredClone(encoded)]);
 assert.equal(decoded.name,incoming.name);assert.equal(decoded.id,incoming.id);assert.equal(decoded.pdf.type,'application/pdf');assert.equal(await decoded.pdf.text(),'%PDF file bytes');
 console.log('PASS: shared demo seed, persistent isolated admin test stores, safe reset, account/mode guards, old Blob and new binary codec, regular and guest behavior.');
})().catch(error=>{console.error(error);process.exitCode=1;});
