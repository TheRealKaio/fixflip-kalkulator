'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const core=require('../assets/rent-data.js'),activation=require('../scripts/rent-data/snapshot.cjs');
const asOf='2026-12-30';
const clone=o=>JSON.parse(JSON.stringify(o));
const approved=(id,role,priority=1)=>({id,role,name:'Synthetic '+id,url:'https://example.invalid/'+id,license:'TEST-ONLY',licenseUrl:'https://example.invalid/license',approvalReference:'SYNTHETIC FIXTURE - not a license',priority,freshDays:365,maxAgeDays:730,minSample:10,allowUnknownSample:false,synthetic:true,publicDistribution:false,allowDerivedRegional:false});
const policy={schemaVersion:1,sources:[approved('geo','geography'),approved('source-a','rent'),approved('source-b','rent',2),{...approved('source-u','rent',3),allowUnknownSample:true}]};
function record(id,level,geo,overrides={}){
 return {id,sourceId:'source-a',dataset:'fixture',sourceReference:'https://example.invalid/fixture',geography:{level,id:geo},metric:'asking',unit:core.UNIT,statistic:'median',value:10,quantiles:{p25:8,p75:13},sampleCount:50,period:{start:'2026-01-01',end:'2026-06-30'},publishedOn:'2026-09-01',scope:{propertyType:'apartment',stock:'all',area:null,constructionYear:null},method:'Synthetic methodology; no actual observations',...overrides};
}
function fixture(){
 return {schemaVersion:1,id:'fixture-1',createdOn:'2026-12-01',synthetic:true,coverageStates:['DE-HH','DE-SH'],geography:{sourceId:'geo',asOf:'2026-01-01',completeKreisStates:[],states:[{id:'DE-HH',name:'Test State A'},{id:'DE-SH',name:'Test State B'}],kreise:[{id:'02000',state:'DE-HH',name:'Test Kreis A'},{id:'01001',state:'DE-SH',name:'Test Kreis B'}],municipalities:[{id:'02000000',kreis:'02000',state:'DE-HH',name:'Test Municipality A'},{id:'01001001',kreis:'01001',state:'DE-SH',name:'Test Municipality B'},{id:'01001002',kreis:'01001',state:'DE-SH',name:'Test Municipality C'}],postalCodes:[{id:'99991',municipalities:['02000000']},{id:'99992',municipalities:['01001001','01001002']},{id:'99993',municipalities:['01001001','02000000']}]},records:[
 record('s-hh','state','DE-HH'),record('s-sh','state','DE-SH',{value:11}),
 record('k-sh','kreis','01001',{value:9}),
 record('m-hh','municipality','02000000',{value:12}),
 record('p-hh','plz','99991',{value:13}),
 record('p-secondary','plz','99991',{sourceId:'source-b',value:11}),
 record('p-area','plz','99991',{scope:{propertyType:'apartment',stock:'all',area:{min:50,max:80},constructionYear:null},value:9}),
 record('p-area-year','plz','99991',{scope:{propertyType:'apartment',stock:'all',area:{min:50,max:80},constructionYear:{min:1990,max:2010}},value:8}),
 record('m-existing','municipality','02000000',{metric:'existing',value:8}),
 record('p-mean-contract','plz','99991',{metric:'contract',statistic:'mean',value:7,quantiles:{}}),
 record('m-sh','municipality','01001002',{sourceId:'source-u',sampleCount:null,value:9})
 ]};
}
const lookup=(s=fixture(),p=policy,opts={})=>core.createLookup(s,p,{asOf,testMode:true,...opts});
const quote=(q,s)=>lookup(s).getQuote({metric:'asking',...q});
test('source approval, synthetic segregation and strict shape',()=>{
 assert.throws(()=>core.createLookup(fixture(),policy,{asOf}),/synthetic/);
 assert.throws(()=>core.createLookup(fixture(),{schemaVersion:1,sources:[]},{asOf,testMode:true}),/geography source/);
 for(const make of [s=>s.records[0].address='private',s=>s.records[0].sourceId='unapproved',s=>s.records[0].unit='warm monthly',s=>s.records[0].sampleCount=2,s=>s.records[0].sampleCount=null,s=>s.records[0].value=Infinity,s=>s.records[0].quantiles.p25=20,s=>s.records[0].period.end='2026-02-31',s=>s.records[0].publishedOn='2027-01-01',s=>s.records.push(clone(s.records[0])),s=>s.geography.postalCodes[0].municipalities=['02000099'],s=>s.geography.municipalities[0].kreis='01001']){
  const s=fixture();make(s);assert.throws(()=>lookup(s));
 }
 const s=fixture();s.records.push(record('duplicate-overlap','plz','99991',{scope:{propertyType:'apartment',stock:'all',area:{min:60,max:90},constructionYear:null}}));assert.throws(()=>lookup(s),/overlapping/);
});
test('PLZ, explicit AGS and kreis selection, metric separation and provenance',()=>{
 let r=quote({plz:'99991'});
 assert.equal(r.status,'ok');assert.equal(r.value,13);assert.equal(r.geography.level,'plz');assert.equal(r.fallback,false);assert.equal(r.statistic,'median');assert.deepEqual(r.quantiles,{p25:8,p75:13});assert.equal(r.provenance.sourceId,'source-a');assert.equal(r.provenance.license,'TEST-ONLY');
 r=quote({municipality:'02000000'});assert.equal(r.value,12);assert.equal(r.geography.level,'municipality');
 r=quote({kreis:'01001'});assert.equal(r.value,9);assert.equal(r.geography.level,'kreis');
 r=lookup().getQuote({plz:'99991',metric:'existing'});assert.equal(r.value,8);assert.equal(r.geography.level,'municipality');assert(r.fallback);
 r=lookup().getQuote({plz:'99991',metric:'contract'});assert.equal(r.value,7);assert.equal(r.statistic,'mean');assert.deepEqual(r.quantiles,{});
 assert.equal(lookup().getQuote({state:'DE-HH',metric:'contract'}).status,'no_data');
});
test('only comparable area/year segments, no estimates or extrapolation',()=>{
 assert.equal(quote({plz:'99991',area:50}).value,9);
 assert.equal(quote({plz:'99991',area:80}).value,13);
 assert.equal(quote({plz:'99991',constructionYear:2000}).value,13);
 assert.equal(quote({plz:'99991',area:60,constructionYear:1999}).value,8);
 assert.equal(quote({plz:'99991',area:60,constructionYear:2010}).value,9);
 const r=quote({plz:'99991',area:300,constructionYear:2020});assert.equal(r.value,13);assert.equal(r.accuracy.areaMatched,false);assert.equal(r.accuracy.constructionYearMatched,false);
});
test('ambiguous postal geography uses common ancestors, conflicts fail closed',()=>{
 let r=quote({plz:'99992'});assert.equal(r.geography.level,'kreis');assert.equal(r.fallbackReason,'postal_geography_ambiguous');
 r=quote({plz:'99992',municipality:'01001002'});assert.equal(r.geography.level,'municipality');assert.equal(r.sampleCount,null);assert.equal(r.accuracy.sampleKnown,false);
 assert.equal(quote({plz:'99993'}).status,'no_data');
 assert.equal(quote({plz:'99993',state:'DE-HH'}).geography.level,'municipality');
 assert.equal(quote({plz:'99991',state:'DE-SH'}).status,'invalid_query');
 assert.equal(quote({municipality:'02000000',kreis:'01001'}).status,'invalid_query');
 assert.equal(quote({plz:'12345'}).status,'no_data');assert.equal(quote({plz:'12345',state:'DE-HH'}).geography.level,'state');assert.equal(quote({plz:'12345',state:'DE-HH'}).fallbackReason,'postal_geography_not_mapped');
 for(const q of [{plz:99991},{plz:'99991',area:-1},{plz:'99991',constructionYear:2027},{plz:'99991',address:'private'},{state:'XX'},{metric:'warm'}])assert.equal(quote(q).status,'invalid_query');
});
test('fresh broader data beats stale local, stale last resort and maximum age enforced',()=>{
 const s=fixture(),p=clone(policy);p.sources.find(x=>x.id==='source-a').freshDays=365;
 for(const r of s.records.filter(r=>r.geography.level==='plz')){r.period={start:'2025-01-01',end:'2025-06-30'};r.publishedOn='2025-08-01';}
 let r=lookup(s,p).getQuote({metric:'asking',plz:'99991'});assert.equal(r.geography.level,'municipality');assert.equal(r.stale,false);
 s.records=s.records.filter(x=>x.geography.level==='plz');
 r=lookup(s,p).getQuote({metric:'asking',plz:'99991'});assert.equal(r.geography.level,'plz');assert.equal(r.stale,true);assert.equal(r.ageDays,548);
 assert.equal(lookup(s,p,{asOf:'2028-01-01'}).getQuote({metric:'asking',plz:'99991'}).status,'no_data');
});
test('snapshot lookup immutable and ranking independent of source row ordering',()=>{
 const s=fixture(),p=clone(policy),l=lookup(s,p);
 s.records[0].value=999;p.sources[1].priority=99;
 assert.equal(l.getQuote({metric:'asking',plz:'99991'}).value,13);
 const reversed=fixture();reversed.records.reverse();assert.deepEqual(quote({plz:'99991'},reversed),quote({plz:'99991'}));
});
test('classic browser UMD export gives same deterministic lookup',()=>{
 const sandbox={};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/rent-data.js'),'utf8'),sandbox);
 const json=JSON.stringify({s:fixture(),p:policy});const r=vm.runInContext('(()=>{const {s,p}=JSON.parse('+JSON.stringify(json)+');return NICRentData.createLookup(s,p,{asOf:"2026-12-30",testMode:true}).getQuote({metric:"asking",plz:"99991"});})()',sandbox);
 assert.deepEqual(clone(r),quote({plz:'99991'}));
});
test('activation refuses synthetic fixtures and invalid refresh leaves active bytes unchanged',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rent-snapshot-test-'));
 try{
  const c=path.join(dir,'candidate.json'),p=path.join(dir,'policy.json'),a=path.join(dir,'active.json');
  fs.writeFileSync(c,JSON.stringify(fixture()));fs.writeFileSync(p,JSON.stringify(policy));fs.writeFileSync(a,'existing last-known-good bytes');
  assert.throws(()=>activation.activate(c,p,a,asOf),/synthetic/);assert.equal(fs.readFileSync(a,'utf8'),'existing last-known-good bytes');assert(!fs.existsSync(a+'.lock'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('regional indicator requires complete, comparable district means; no listing distribution fabricated',()=>{
 const {deriveRegional}=require('../scripts/rent-data/public-manifest.cjs');
 const s=fixture(),p=clone(policy);
 p.sources[1].allowUnknownSample=true;p.sources[1].allowDerivedRegional=true;
 s.geography.completeKreisStates=['DE-HH','DE-SH'];
 s.geography.kreise.push({id:'01002',state:'DE-SH',name:'Test Kreis C'});
 s.records=s.records.filter(x=>x.geography.level!=='state');
 s.records=s.records.filter(x=>x.id!=='k-sh');
 s.records.push(record('hh-k','kreis','02000',{statistic:'mean',sampleCount:null,quantiles:{},value:12}),record('sh-k1','kreis','01001',{statistic:'mean',sampleCount:null,quantiles:{},value:9}),record('sh-k2','kreis','01002',{statistic:'mean',sampleCount:null,quantiles:{},value:15}));
 const enriched=deriveRegional(s,p,{asOf,testMode:true}),l=lookup(enriched,p);
 let r=l.getQuote({metric:'asking',state:'DE-SH'});
 assert.equal(r.statistic,'median_of_district_means');assert.equal(r.value,12);assert.deepEqual(r.quantiles,{});assert.equal(r.sampleCount,null);assert.deepEqual(r.regionalExtent,{min:9,max:15,basis:'district_mean',districtsUsed:2,districtsExpected:2,partitionAsOf:null,weightPeriod:null,weightTotal:null});
 r=l.getQuote({metric:'asking',state:'DE-HH'});assert.equal(r.statistic,'mean');assert.equal(r.regionalExtent.districtsUsed,1);
 const broken=clone(enriched);broken.records.find(x=>x.regional?.districtsUsed===2).value=13;assert.throws(()=>lookup(broken,p),/documented median/);
 const missing=clone(s);missing.records=missing.records.filter(r=>r.id!=='sh-k2');assert.equal(deriveRegional(missing,p,{asOf,testMode:true}).records.filter(r=>r.geography.level==='state'&&r.geography.id==='DE-SH').length,0);
});
test('atomic activation retains previous valid bytes on failed refresh; locks and rollback',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rent-snapshot-test-'));
 try{
  const c=path.join(dir,'candidate.json'),p=path.join(dir,'policy.json'),a=path.join(dir,'active.json');
  fs.writeFileSync(c,JSON.stringify(fixture()));fs.writeFileSync(p,JSON.stringify(policy));
  assert.equal(activation.activate(c,p,a,asOf,true).status,'activated');
  const before=fs.readFileSync(a,'utf8');
  assert.equal(activation.activate(c,p,a,asOf,true).status,'unchanged');
  const invalid=fixture();invalid.records[0].value=0;fs.writeFileSync(c,JSON.stringify(invalid));assert.throws(()=>activation.activate(c,p,a,asOf,true));assert.equal(fs.readFileSync(a,'utf8'),before);
  const old=fixture();old.id='old';old.createdOn='2026-10-01';fs.writeFileSync(c,JSON.stringify(old));assert.throws(()=>activation.activate(c,p,a,asOf,true),/older/);assert.equal(fs.readFileSync(a,'utf8'),before);
  const newer=fixture();newer.id='new';newer.createdOn='2026-12-10';fs.writeFileSync(c,JSON.stringify(newer));
  fs.writeFileSync(a+'.lock','other active process');assert.throws(()=>activation.activate(c,p,a,asOf,true),/EEXIST/);assert.equal(fs.readFileSync(a+'.lock','utf8'),'other active process');
  fs.rmSync(a+'.lock');assert.equal(activation.activate(c,p,a,asOf,true).status,'activated');assert.equal(JSON.parse(fs.readFileSync(a)).id,'new');assert(!fs.existsSync(a+'.lock'));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('digest publication splits official geography, postal crosswalk and rent rows; exact state partition and atomic manifest',()=>{
 const {partition,publish}=require('../scripts/rent-data/public-manifest.cjs');
 const crypto=require('node:crypto'),s=fixture(),p=clone(policy);
 p.sources.push(approved('postal','geography'));
 s.geography.postalSourceId='postal';s.geography.postalAsOf='2026-01-02';
 const hh=partition(s,'DE-HH');assert.deepEqual(hh.coverageStates,['DE-HH']);assert.deepEqual(hh.geography.postalCodes.find(x=>x.id==='99993').municipalities,['01001001','02000000']);assert(hh.geography.municipalities.some(m=>m.id==='01001001'));assert(!hh.records.some(r=>r.geography.id==='DE-SH'));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rent-public-test-'));
 try{
  assert.throws(()=>publish(s,p,dir,asOf),/synthetic/);
  const manifest=publish(s,p,dir,asOf,true);
  const load=(file,digest)=>{const b=fs.readFileSync(path.join(dir,file));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),digest);return JSON.parse(b);};
  const policyFile=load(manifest.policy,manifest.policySha256),state=manifest.states['DE-HH'],r=load(state.snapshot,state.sha256),g=load(state.geography,state.geographySha256),postal=load(state.postal,state.postalSha256);
  assert(!('geography' in r));assert.deepEqual(g.postalCodes,[]);assert(!('postalSourceId' in g));assert(!('records' in postal));
  const l=lookup({...r,geography:{...g,postalSourceId:postal.sourceId,postalAsOf:postal.asOf,postalCodes:postal.postalCodes}},policyFile);
  assert.equal(l.getQuote({metric:'asking',plz:'99991'}).value,13);
  const before=fs.readFileSync(path.join(dir,'manifest.json'),'utf8');
  assert.doesNotThrow(()=>publish(s,p,dir,asOf,true));
  const invalid=clone(s);invalid.records[0].value=0;
  assert.throws(()=>publish(invalid,p,dir,asOf,true));assert.equal(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'),before);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('historical district boundary and housing-stock weights are explicit and verified',()=>{
 const s=fixture(),p=clone(policy);
 p.sources[1].allowUnknownSample=true;p.sources[1].allowDerivedRegional=true;
 p.sources.push(approved('weights','weights'));
 s.geography.kreise.push({id:'01002',state:'DE-SH',name:'Historic District B'});
 s.geography.kreise.push({id:'01003',state:'DE-SH',name:'New split District C'});
 s.districtPartitions=[{id:'historic',asOf:'2024-12-31',sourceId:'source-a',states:[{state:'DE-SH',kreise:['01001','01002']}]}];
 s.records=s.records.filter(x=>x.id!=='s-sh'&&x.id!=='k-sh');
 s.records.push(record('historic-1','kreis','01001',{geography:{level:'kreis',id:'01001',currentComparable:false},statistic:'mean',sampleCount:null,quantiles:{},value:9}),record('historic-2','kreis','01002',{statistic:'mean',sampleCount:null,quantiles:{},value:15}));
 s.records.push(record('weighted-state','state','DE-SH',{statistic:'housing_stock_weighted_district_means',sampleCount:null,quantiles:{},value:13.5,regional:{basis:'district_mean',districtsUsed:2,districtsExpected:2,min:9,max:15,recordIds:['historic-1','historic-2'],partitionId:'historic',weightSourceId:'weights',weightPeriod:'2022-05-15',weights:[{recordId:'historic-1',count:100},{recordId:'historic-2',count:300}]}}));
 const l=lookup(s,p),r=l.getQuote({metric:'asking',kreis:'01001'});
 assert.equal(r.geography.level,'state');assert.equal(r.value,13.5);assert.equal(r.regionalExtent.partitionAsOf,'2024-12-31');assert.equal(r.regionalExtent.weightTotal,400);assert.equal(r.regionalExtent.weightPeriod,'2022-05-15');assert.equal(r.provenance.weightSourceId,'weights');assert.equal(r.sampleCount,null);assert.deepEqual(r.quantiles,{});
 assert.equal(l.getQuote({metric:'asking',kreis:'01003'}).value,13.5);
 const invalid=clone(s);invalid.records.find(x=>x.id==='weighted-state').regional.weights[0].count=200;assert.throws(()=>lookup(invalid,p),/weighted mean/);
});
test('local market overlay uses state-scoped postal weights, honors sample and coverage limits, and falls back without fabricating a quote',()=>{
 const s=fixture(),p=clone(policy);p.sources.push(approved('city-geo','geography'));
 s.localMarkets=[{state:'DE-HH',market:{name:'Synthetic source-a',sourceId:'source-a',sourceUrl:'https://example.invalid/source-a',license:'TEST-ONLY',licenseUrl:'https://example.invalid/license',publishedOn:'2026-09-01',periodStart:'2026-01-01',periodEnd:'2026-06-30',stock:'all',statistic:'mean',method:'Test only'},
 geography:{sourceId:'city-geo',name:'Synthetic city-geo',url:'https://example.invalid/city-geo',license:'TEST-ONLY',licenseUrl:'https://example.invalid/license',asOf:'2026-01-01',weightMethod:'Test only'},
 markets:[{id:'m-a',name:'A',value:10,sampleCount:40},{id:'m-b',name:'B',value:20,sampleCount:40}],
 postal:[{plz:'99991',components:[{id:'m-a',weight:30},{id:'m-b',weight:70}],unmappedWeight:0},{plz:'99993',components:[{id:'m-a',weight:30}],unmappedWeight:20},{plz:'99996',components:[{id:'m-a',weight:100}],unmappedWeight:0}],
 inputSha256:{test:'a'.repeat(64)}}];
 const l=lookup(s,p), q=l.getQuote({metric:'asking',state:'DE-HH',plz:'99991',stock:'existing_stock'});
 assert.equal(q.value,17);assert.equal(q.statistic,'local_market_weighted_values');assert.equal(q.sampleCount,null);assert.equal(q.localMarket.min,10);assert.equal(q.localMarket.max,20);assert.equal(q.scope.stock,'all');assert.equal(q.localMarket.totalWeight,100);
 assert.equal(l.getQuote({metric:'asking',state:'DE-HH',plz:'99996'}).value,10);
 assert.equal(l.getQuote({metric:'asking',state:'DE-HH',plz:'99993'}).geography.level,'municipality');
 assert.equal(l.getQuote({metric:'asking',state:'DE-SH',plz:'99991'}).status,'invalid_query');
 assert.equal(l.getQuote({metric:'asking',state:'DE-HH',plz:'99991',area:-1}).status,'invalid_query');
 assert.equal(l.getQuote({metric:'asking',state:'DE-HH'}).geography.level,'state');
 assert.equal(l.getQuote({metric:'existing',state:'DE-HH',plz:'99991'}).value,8);
 assert(!require('../scripts/rent-data/public-manifest.cjs').partition(s,'DE-SH').localMarkets.length);
 const bad=clone(s);bad.localMarkets[0].markets[0].sampleCount=2;assert.throws(()=>lookup(bad,p),/sample/);
 const broken=clone(s);broken.localMarkets[0].postal[0].components[0].id='missing';assert.throws(()=>lookup(broken,p),/weight/);
});
