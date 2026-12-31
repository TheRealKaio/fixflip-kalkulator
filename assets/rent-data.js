/* Offline lookups of licensed, published rental aggregates. No I/O or persistence. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.NICRentData=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const STATES=Object.freeze({'01':'DE-SH','02':'DE-HH','03':'DE-NI','04':'DE-HB','05':'DE-NW','06':'DE-HE','07':'DE-RP','08':'DE-BW','09':'DE-BY','10':'DE-SL','11':'DE-BE','12':'DE-BB','13':'DE-MV','14':'DE-SN','15':'DE-ST','16':'DE-TH'});
  const LEVELS=['plz','municipality','kreis','state'];
  const METRICS=['asking','contract','existing'];
  const UNIT='EUR/m2/month/net-cold';
  const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
  const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
  const requireThat=(condition,message)=>{if(!condition)throw new Error('Rent data: '+message);};
  const exact=(value,required,optional=[],label='object')=>{
    requireThat(object(value),label+' must be an object');
    requireThat(required.every(k=>own(value,k))&&Object.keys(value).every(k=>required.includes(k)||optional.includes(k)),label+' has missing or unknown fields');
  };
  const string=(x,max=250)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\x00-\x1f\x7f]/.test(x);
  const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(x);
  const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
  const url=x=>typeof x==='string'&&/^https:\/\/[^\s]+$/.test(x);
  const amount=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
  const count=x=>Number.isSafeInteger(x)&&x>0;
  const state=x=>typeof x==='string'&&Object.values(STATES).includes(x);
  const code=(x,n)=>typeof x==='string'&&new RegExp('^\\d{'+n+'}$').test(x)&&own(STATES,x.slice(0,2));
  const postal=x=>typeof x==='string'&&/^\d{5}$/.test(x);
  const year=x=>Number.isInteger(x)&&x>=1000&&x<=3000;
  const lex=(a,b)=>a<b?-1:a>b?1:0;
  const days=(a,b)=>Math.floor((Date.parse(a)-Date.parse(b))/86400000);
  const clone=x=>JSON.parse(JSON.stringify(x));
  const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
  const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
  function dateAt(asOf){requireThat(date(asOf),'asOf must be an ISO calendar date');return asOf;}
  function validatePolicy(policy,{testMode=false}={}){
    exact(policy,['schemaVersion','sources'],[],'approval policy');
    requireThat(policy.schemaVersion===1&&Array.isArray(policy.sources),'approval policy schema version');
    const approvals=new Map();
    for(const s of policy.sources){
      exact(s,['id','role','name','url','license','licenseUrl','approvalReference','priority','freshDays','maxAgeDays','minSample','allowUnknownSample','synthetic','publicDistribution','allowDerivedRegional'],[],'approved source');
      requireThat(id(s.id)&&!approvals.has(s.id)&&['rent','geography','weights'].includes(s.role),'invalid or duplicate approved source');
      requireThat(string(s.name)&&url(s.url)&&string(s.license)&&url(s.licenseUrl)&&string(s.approvalReference),'missing source/license approval evidence');
      requireThat(Number.isSafeInteger(s.priority)&&s.priority>=0&&count(s.freshDays)&&count(s.maxAgeDays)&&s.maxAgeDays>=s.freshDays,'invalid source quality policy');
      requireThat(count(s.minSample)&&typeof s.allowUnknownSample==='boolean'&&typeof s.synthetic==='boolean'&&typeof s.publicDistribution==='boolean'&&typeof s.allowDerivedRegional==='boolean','invalid sample policy');
      requireThat(s.synthetic===testMode,'synthetic data prohibited outside explicit test mode, and real data prohibited in test mode');
      approvals.set(s.id,s);
    }
    return approvals;
  }
  function scopeRange(x,kind){
    if(x===null)return;
    exact(x,['min','max'],[],kind+' scope');
    const valid=kind==='area'?amount:year;
    requireThat((x.min===null||valid(x.min))&&(x.max===null||valid(x.max))&&(x.min!==null||x.max!==null)&&(x.min===null||x.max===null||x.min<x.max),kind+' interval invalid');
  }
  const inRange=(x,r)=>r===null||(x!==undefined&&(r.min===null||x>=r.min)&&(r.max===null||x<r.max));
  const rangesOverlap=(a,b)=>a===null&&b===null||a!==null&&b!==null&&Math.max(a.min??-Infinity,b.min??-Infinity)<Math.min(a.max??Infinity,b.max??Infinity);
  function validateSnapshot(snapshot,policy,options={}){
    const testMode=options.testMode===true,asOf=dateAt(options.asOf||new Date().toISOString().slice(0,10));
    const approvals=validatePolicy(policy,{testMode});
    exact(snapshot,['schemaVersion','id','createdOn','synthetic','coverageStates','geography','records'],['districtPartitions','localMarkets'],'snapshot');
    requireThat(snapshot.schemaVersion===1&&id(snapshot.id)&&snapshot.synthetic===testMode&&date(snapshot.createdOn)&&snapshot.createdOn<=asOf,'invalid snapshot metadata');
    requireThat(Array.isArray(snapshot.coverageStates)&&snapshot.coverageStates.length>0&&snapshot.coverageStates.every(state)&&new Set(snapshot.coverageStates).size===snapshot.coverageStates.length,'invalid coverage states');
    const coverage=new Set(snapshot.coverageStates),geo=snapshot.geography;
    exact(geo,['sourceId','asOf','states','kreise','municipalities','postalCodes','completeKreisStates'],['postalSourceId','postalAsOf'],'geography');
    requireThat(approvals.get(geo.sourceId)?.role==='geography'&&date(geo.asOf)&&geo.asOf<=snapshot.createdOn,'geography source/date invalid');
    requireThat((geo.postalSourceId===undefined&&geo.postalAsOf===undefined)||(approvals.get(geo.postalSourceId)?.role==='geography'&&date(geo.postalAsOf)&&geo.postalAsOf<=snapshot.createdOn),'postal source/date invalid');
    requireThat(!geo.postalCodes.length||geo.postalSourceId!==undefined||testMode,'production postal mapping requires explicit postal source');
    const states=new Map(),kreise=new Map(),municipalities=new Map(),postalCodes=new Map();
    for(const name of ['states','kreise','municipalities','postalCodes'])requireThat(Array.isArray(geo[name]),'geography '+name+' must be an array');
    for(const row of geo.states){
      exact(row,['id','name'],[],'state');
      requireThat(state(row.id)&&!states.has(row.id)&&string(row.name),'invalid or duplicate state');
      states.set(row.id,row);
    }
    requireThat(Array.isArray(geo.completeKreisStates)&&new Set(geo.completeKreisStates).size===geo.completeKreisStates.length&&geo.completeKreisStates.every(s=>states.has(s)),'invalid complete kreis state list');
    requireThat([...coverage].every(s=>states.has(s)),'covered state missing geography');
    for(const row of geo.kreise){
      exact(row,['id','state','name'],[],'kreis');
      requireThat(code(row.id,5)&&states.has(row.state)&&STATES[row.id.slice(0,2)]===row.state&&string(row.name)&&!kreise.has(row.id),'invalid or duplicate kreis');
      kreise.set(row.id,row);
    }
    for(const row of geo.municipalities){
      exact(row,['id','kreis','state','name'],[],'municipality');
      requireThat(code(row.id,8)&&row.id.slice(0,5)===row.kreis&&kreise.get(row.kreis)?.state===row.state&&string(row.name)&&!municipalities.has(row.id),'invalid or duplicate municipality');
      municipalities.set(row.id,row);
    }
    for(const row of geo.postalCodes){
      exact(row,['id','municipalities'],[],'postal code');
      requireThat(postal(row.id)&&!postalCodes.has(row.id)&&Array.isArray(row.municipalities)&&row.municipalities.length>0&&new Set(row.municipalities).size===row.municipalities.length&&row.municipalities.every(m=>municipalities.has(m)),'invalid or duplicate postal code mapping');
      postalCodes.set(row.id,row);
    }
    requireThat(Array.isArray(snapshot.records),'records must be an array');
    const partitions=new Map();
    if(snapshot.districtPartitions!==undefined){
      requireThat(Array.isArray(snapshot.districtPartitions),'district partitions must be an array');
      for(const p of snapshot.districtPartitions){
        exact(p,['id','asOf','sourceId','states'],[],'historic district partition');
        requireThat(id(p.id)&&!partitions.has(p.id)&&date(p.asOf)&&p.asOf<=snapshot.createdOn&&approvals.has(p.sourceId)&&Array.isArray(p.states),'district partition metadata invalid');
        const pStates=new Map();
        for(const row of p.states){
          exact(row,['state','kreise'],[],'historic district partition state');
          requireThat(states.has(row.state)&&!pStates.has(row.state)&&Array.isArray(row.kreise)&&row.kreise.length>0&&new Set(row.kreise).size===row.kreise.length&&row.kreise.every(k=>kreise.get(k)?.state===row.state),'historic district partition keys invalid');
          pStates.set(row.state,row.kreise);
        }
        partitions.set(p.id,{...p,states:pStates});
      }
    }
    const rowsByGeo=new Map(),recordIds=new Set(),series=new Map();
    const geography={state:states,kreis:kreise,municipality:municipalities,plz:postalCodes};
    for(const row of snapshot.records){
      exact(row,['id','sourceId','dataset','sourceReference','geography','metric','unit','statistic','value','quantiles','sampleCount','period','publishedOn','scope','method'],['regional'], 'rent aggregate');
      exact(row.geography,['level','id'],['currentComparable'],'aggregate geography');
      const rgeo=row.geography,source=approvals.get(row.sourceId);
      requireThat(id(row.id)&&!recordIds.has(row.id)&&source?.role==='rent'&&id(row.dataset)&&url(row.sourceReference)&&string(row.method,2000),'aggregate identity/source invalid');
      requireThat(LEVELS.includes(rgeo.level)&&geography[rgeo.level].has(rgeo.id)&&[undefined,true,false].includes(rgeo.currentComparable)&&(rgeo.currentComparable!==false||rgeo.level==='kreis'),'aggregate geography missing or invalid historical flag');
      const covered=rgeo.level==='state'?[rgeo.id]:rgeo.level==='plz'?postalCodes.get(rgeo.id).municipalities.map(m=>municipalities.get(m).state):[geography[rgeo.level].get(rgeo.id).state];
      requireThat(covered.some(s=>coverage.has(s)),'aggregate outside snapshot coverage');
      requireThat(METRICS.includes(row.metric)&&row.unit===UNIT&&['median','mean','median_of_district_means','housing_stock_weighted_district_means'].includes(row.statistic)&&amount(row.value),'aggregate metric, unit or value invalid');
      requireThat(row.sampleCount===null?source.allowUnknownSample:count(row.sampleCount)&&row.sampleCount>=source.minSample,'sample size unavailable or below approved threshold');
      exact(row.quantiles,[],['p25','p75'],'quantiles');
      requireThat(Object.values(row.quantiles).every(amount)&&(!own(row.quantiles,'p25')||!own(row.quantiles,'p75')||row.quantiles.p25<=row.quantiles.p75),'quantiles invalid');
      requireThat(row.statistic!=='median'||((!own(row.quantiles,'p25')||row.quantiles.p25<=row.value)&&(!own(row.quantiles,'p75')||row.quantiles.p75>=row.value)),'median outside published quantiles');
      exact(row.period,['start','end'],[],'reference period');
      requireThat(date(row.period.start)&&date(row.period.end)&&date(row.publishedOn)&&row.period.start<=row.period.end&&row.period.end<=row.publishedOn&&row.publishedOn<=snapshot.createdOn,'aggregate observation/publication dates invalid');
      exact(row.scope,['propertyType','stock','area','constructionYear'],[],'scope');
      requireThat(row.scope.propertyType==='apartment'&&['all','existing_stock','new_build'].includes(row.scope.stock),'only residential apartment aggregates with defined stock scope are supported');
      scopeRange(row.scope.area,'area');scopeRange(row.scope.constructionYear,'constructionYear');
      if(row.regional!==undefined){
        exact(row.regional,['basis','districtsUsed','districtsExpected','min','max','recordIds'],['partitionId','weightSourceId','weightPeriod','weights'],'regional indicator');
        requireThat(source.allowDerivedRegional&&rgeo.level==='state'&&(row.regional.partitionId?partitions.get(row.regional.partitionId)?.states.has(rgeo.id):geo.completeKreisStates.includes(rgeo.id))&&row.regional.basis==='district_mean'&&row.regional.districtsUsed===row.regional.districtsExpected&&count(row.regional.districtsUsed)&&amount(row.regional.min)&&amount(row.regional.max)&&row.regional.min<=row.regional.max&&row.value>=row.regional.min&&row.value<=row.regional.max&&row.sampleCount===null&&Object.keys(row.quantiles).length===0&&Array.isArray(row.regional.recordIds)&&new Set(row.regional.recordIds).size===row.regional.districtsUsed&&row.regional.recordIds.length===row.regional.districtsUsed,'invalid regional indicator');
        requireThat(row.statistic==='median_of_district_means'||row.statistic==='housing_stock_weighted_district_means'||(row.statistic==='mean'&&row.regional.districtsUsed===1),'regional indicator statistic invalid');
        if(row.statistic==='housing_stock_weighted_district_means'){
          requireThat(approvals.get(row.regional.weightSourceId)?.role==='weights'&&date(row.regional.weightPeriod)&&row.regional.weightPeriod<=snapshot.createdOn&&Array.isArray(row.regional.weights)&&row.regional.weights.length===row.regional.districtsUsed,'regional weight provenance invalid');
          for(const w of row.regional.weights){exact(w,['recordId','count'],[],'regional weight');requireThat(id(w.recordId)&&count(w.count),'weight invalid');}
          requireThat(new Set(row.regional.weights.map(w=>w.recordId)).size===row.regional.districtsUsed&&row.regional.weights.every(w=>row.regional.recordIds.includes(w.recordId)),'regional weights do not map one-to-one');
        }else requireThat(!own(row.regional,'weights')&&!own(row.regional,'weightPeriod')&&!own(row.regional,'weightSourceId'),'unexpected regional weights');
      }else requireThat(!['median_of_district_means','housing_stock_weighted_district_means'].includes(row.statistic),'regional statistic requires explicit derivation');
      const key=[rgeo.level,rgeo.id,row.metric].join('|');
      const seriesKey=key+'|'+row.scope.stock+'|'+row.sourceId+'|'+row.dataset+'|'+row.statistic+'|'+row.period.start+'|'+row.period.end;
      const previous=series.get(seriesKey)||[];
      requireThat(!previous.some(other=>rangesOverlap(other.scope.area,row.scope.area)&&rangesOverlap(other.scope.constructionYear,row.scope.constructionYear)),'duplicate or overlapping aggregate scopes in same series/period');
      previous.push(row);series.set(seriesKey,previous);
      recordIds.add(row.id);
      if(!rowsByGeo.has(key))rowsByGeo.set(key,[]);
      rowsByGeo.get(key).push(row);
    }
    const byId=new Map(snapshot.records.map(row=>[row.id,row]));
    for(const row of snapshot.records.filter(row=>row.regional)){
      const members=row.regional.recordIds.map(key=>byId.get(key));
      const expected=(row.regional.partitionId?partitions.get(row.regional.partitionId).states.get(row.geography.id):[...kreise.values()].filter(k=>k.state===row.geography.id).map(k=>k.id)).slice().sort();
      requireThat(expected.length===row.regional.districtsExpected&&members.every(m=>m&&m.geography.level==='kreis'&&m.statistic==='mean'&&!m.regional&&m.sourceId===row.sourceId&&m.dataset===row.dataset&&m.metric===row.metric&&m.period.start===row.period.start&&m.period.end===row.period.end&&m.publishedOn===row.publishedOn&&same(m.scope,row.scope))&&JSON.stringify(members.map(m=>m.geography.id).sort())===JSON.stringify(expected),'regional derivation member coverage/comparability invalid');
      const values=members.map(m=>m.value).sort((a,b)=>a-b),mid=Math.floor(values.length/2),median=values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
      let expectedValue=median;
      if(row.statistic==='housing_stock_weighted_district_means'){
        const denominator=row.regional.weights.reduce((total,w)=>total+w.count,0);
        requireThat(Number.isSafeInteger(denominator)&&denominator>0,'regional weight total invalid');
        expectedValue=row.regional.weights.reduce((total,w)=>total+byId.get(w.recordId).value*w.count,0)/denominator;
      }
      requireThat(row.regional.min===values[0]&&row.regional.max===values.at(-1)&&Math.abs(row.value-expectedValue)<=1e-9,'regional indicator is not the documented median or weighted mean of district means');
    }
    const localPostal=new Map();
    if(snapshot.localMarkets!==undefined){
      requireThat(Array.isArray(snapshot.localMarkets),'local markets must be an array');
      for(const set of snapshot.localMarkets){
        exact(set,['state','market','geography','markets','postal','inputSha256'],[],'local market dataset');
        const meta=set.market, g=set.geography;
        exact(meta,['name','sourceId','sourceUrl','license','licenseUrl','publishedOn','periodStart','periodEnd','stock','statistic','method'],[],'local market metadata');
        exact(g,['sourceId','name','url','license','licenseUrl','asOf','weightMethod'],['weightUrl','postalUrl'],'local geography metadata');
        const source=approvals.get(meta.sourceId),geoSource=approvals.get(g.sourceId);
        requireThat(coverage.has(set.state)&&source?.role==='rent'&&geoSource?.role==='geography'&&source.name===meta.name&&source.url===meta.sourceUrl&&source.license===meta.license&&source.licenseUrl===meta.licenseUrl&&geoSource.name===g.name&&geoSource.url===g.url&&geoSource.license===g.license&&geoSource.licenseUrl===g.licenseUrl,'unapproved local market/geography source');
        requireThat(date(meta.periodStart)&&date(meta.periodEnd)&&date(meta.publishedOn)&&meta.periodStart<=meta.periodEnd&&meta.periodEnd<=meta.publishedOn&&meta.publishedOn<=snapshot.createdOn&&date(g.asOf)&&g.asOf<=snapshot.createdOn&&['all','existing_stock','new_build'].includes(meta.stock)&&['mean','median'].includes(meta.statistic)&&string(meta.method,2000)&&string(g.weightMethod,1000)&&(!g.weightUrl||url(g.weightUrl))&&(!g.postalUrl||url(g.postalUrl)),'invalid local methodology or dates');
        requireThat(object(set.inputSha256)&&Object.values(set.inputSha256).length>0&&Object.values(set.inputSha256).every(x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)),'local input hashes required');
        const markets=new Map(),seenPostal=new Set();
        requireThat(Array.isArray(set.markets)&&set.markets.length>0&&Array.isArray(set.postal),'local market rows required');
        for(const m of set.markets){
          exact(m,['id','name','value','sampleCount'],[],'local source market');
          requireThat(id(m.id)&&!markets.has(m.id)&&string(m.name)&&amount(m.value)&&(m.sampleCount===null?source.allowUnknownSample:count(m.sampleCount)&&m.sampleCount>=source.minSample),'invalid local market or insufficient sample');
          markets.set(m.id,m);
        }
        for(const row of set.postal){
          exact(row,['plz','components','unmappedWeight'],[],'local postal mapping');
          requireThat(postal(row.plz)&&!seenPostal.has(row.plz)&&Array.isArray(row.components)&&row.components.length>0&&Number.isSafeInteger(row.unmappedWeight)&&row.unmappedWeight>=0,'invalid local postal row');
          seenPostal.add(row.plz);
          const components=new Set();let total=0;
          for(const c of row.components){
            exact(c,['id','weight'],[],'local geographic weight');
            requireThat(markets.has(c.id)&&!components.has(c.id)&&count(c.weight),'invalid local market weight');
            components.add(c.id);total+=c.weight;
          }
          requireThat(Number.isSafeInteger(total+row.unmappedWeight),'local weight overflow');
          const key=set.state+'|'+row.plz;
          requireThat(!localPostal.has(key),'ambiguous local postal dataset');
          // No invented market value for underrepresented or unmapped postal areas.
          if(total<20||total/(total+row.unmappedWeight)<.8)continue;
          localPostal.set(key,{meta,g,source,geoSource,markets,row,total});
        }
      }
    }
    return {snapshot,approvals,states,kreise,municipalities,postalCodes,coverage,rowsByGeo,partitions,localPostal,asOf};
  }
  function resolve(query,index){
    const {states,kreise,municipalities,postalCodes}=index;
    exact(query,['metric'],['state','municipality','kreis','plz','area','constructionYear','stock'],'query');
    requireThat(METRICS.includes(query.metric),'metric required');
    requireThat(query.stock===undefined||['all','existing_stock','new_build'].includes(query.stock),'stock scope invalid');
    requireThat(query.state===undefined||state(query.state),'state code invalid');
    requireThat(query.kreis===undefined||code(query.kreis,5),'kreis code invalid');
    requireThat(query.municipality===undefined||code(query.municipality,8),'municipality code invalid');
    requireThat(query.plz===undefined||postal(query.plz),'postal code invalid');
    requireThat(query.area===undefined||amount(query.area),'area invalid');
    requireThat(query.constructionYear===undefined||year(query.constructionYear)&&query.constructionYear<=Number(index.asOf.slice(0,4)),'construction year invalid');
    requireThat(query.state||query.kreis||query.municipality||query.plz,'geography required');
    if(query.state&&query.kreis)requireThat(STATES[query.kreis.slice(0,2)]===query.state,'state and kreis conflict');
    if(query.municipality&&query.kreis)requireThat(query.municipality.slice(0,5)===query.kreis,'municipality and kreis conflict');
    if(query.state&&query.municipality)requireThat(STATES[query.municipality.slice(0,2)]===query.state,'state and municipality conflict');
    const unknown=(query.municipality&&!municipalities.has(query.municipality))||(query.kreis&&!kreise.has(query.kreis))||(query.state&&!states.has(query.state));
    if(unknown)return {candidates:[],reason:'geography_not_mapped'};
    if(days(index.asOf,index.snapshot.geography.asOf)>index.approvals.get(index.snapshot.geography.sourceId).maxAgeDays)return {candidates:[],reason:'geography_outdated'};
    const postalOutdated=query.plz&&index.snapshot.geography.postalSourceId&&days(index.asOf,index.snapshot.geography.postalAsOf)>index.approvals.get(index.snapshot.geography.postalSourceId).maxAgeDays;
    const postalUnavailable=query.plz&&(!postalCodes.has(query.plz)||postalOutdated);
    if(postalUnavailable&&!query.state&&!query.kreis&&!query.municipality)return {candidates:[],reason:postalOutdated?'geography_outdated':'geography_not_mapped'};
    const common=(values)=>values.length&&values.every(x=>x===values[0])?values[0]:null;
    let m=query.municipality||null,k=query.kreis||null,s=query.state||null,p=postalUnavailable?null:(query.plz||null);
    if(p){
      const ids=postalCodes.get(p).municipalities;
      const matches=ids.filter(key=>!m||key===m).filter(key=>!k||municipalities.get(key).kreis===k).filter(key=>!s||municipalities.get(key).state===s);
      requireThat(matches.length,'postal code conflicts with supplied geography');
      // PLZ values cover the full postal geography; do not treat a cross-boundary PLZ
      // aggregate as a quote for a specified subset municipality/district/state.
      if(matches.length!==ids.length)p=null;
      m=common(matches);
      k=common(matches.map(key=>municipalities.get(key).kreis));
      s=common(matches.map(key=>municipalities.get(key).state));
    }else if(m){
      const geo=municipalities.get(m);k=geo.kreis;s=geo.state;
    }else if(k)s=kreise.get(k).state;
    const candidates=[['plz',p],['municipality',m],['kreis',k],['state',s]].filter(x=>x[1]!==null);
    if(s&&!index.coverage.has(s))return {candidates:[],reason:'state_not_loaded'};
    return {candidates,reason:postalUnavailable?'postal_geography_not_mapped':!m&&query.plz?'postal_geography_ambiguous':null};
  }
  function createLookup(snapshot,approvedSources,options={}){
    // Clone inputs to prevent external mutation after successful validation.
    validateSnapshot(snapshot,approvedSources,options);
    const index=validateSnapshot(clone(snapshot),clone(approvedSources),options);
    const specificity=row=>Number(row.scope.area!==null)+Number(row.scope.constructionYear!==null);
    const age=row=>days(index.asOf,row.period.end);
    const stale=row=>age(row)>index.approvals.get(row.sourceId).freshDays;
    const rank=(a,b)=>
      Number(!!a.regional)-Number(!!b.regional)||Number(b.statistic==='housing_stock_weighted_district_means')-Number(a.statistic==='housing_stock_weighted_district_means')||specificity(b)-specificity(a)||
      index.approvals.get(a.sourceId).priority-index.approvals.get(b.sourceId).priority||
      lex(b.period.end,a.period.end)||
      lex(b.publishedOn,a.publishedOn)||
      (b.sampleCount??0)-(a.sampleCount??0)||
      lex(a.id,b.id);
    function localQuote(query){
      if(query.metric!=='asking'||!query.state||!postal(query.plz)||query.municipality||query.kreis)return null;
      const local=index.localPostal.get(query.state+'|'+query.plz);if(!local)return null;
      // The selected state explicitly scopes an official local mapping, including
      // postal areas on city/state borders. Validate all other user query fields.
      const {plz,...rest}=query;try{resolve(rest,index);}catch(_){return null;}
      const {meta,g,source,geoSource,markets,row,total}=local;
      const ageDays=days(index.asOf,meta.periodEnd);
      if(ageDays>source.freshDays||days(index.asOf,g.asOf)>geoSource.maxAgeDays||
         (query.stock!==undefined&&meta.stock!=='all'&&query.stock!==meta.stock))return null;
      const components=row.components.map(c=>({...markets.get(c.id),weight:c.weight})).sort((a,b)=>b.weight-a.weight);
      const value=components.reduce((sum,c)=>sum+c.value*c.weight,0)/total;
      return {status:'ok',metric:'asking',unit:UNIT,statistic:'local_market_weighted_values',value,quantiles:{},sampleCount:null,regionalExtent:null,
        geography:{level:'plz',id:plz,name:plz},fallback:false,fallbackReason:null,
        scope:{propertyType:'apartment',stock:meta.stock,area:null,constructionYear:null},period:{start:meta.periodStart,end:meta.periodEnd},publishedOn:meta.publishedOn,ageDays,stale:false,
        localMarket:{components,min:Math.min(...components.map(c=>c.value)),max:Math.max(...components.map(c=>c.value)),totalWeight:total,unmappedWeight:row.unmappedWeight,weightMethod:g.weightMethod,geometryUrl:g.url,postalUrl:g.postalUrl??null,weightUrl:g.weightUrl??null,statistic:meta.statistic},
        accuracy:{geographyResolution:'postal_to_local_markets',sampleKnown:false,areaMatched:false,constructionYearMatched:false,method:meta.method},
        provenance:{snapshotId:index.snapshot.id,recordId:meta.sourceId+'-'+plz,dataset:meta.sourceId,sourceId:source.id,sourceName:source.name,sourceUrl:source.url,sourceReference:meta.sourceUrl,license:source.license,licenseUrl:source.licenseUrl,geographySourceId:g.sourceId,geographySourceName:g.name,geographyAsOf:g.asOf,geographyLicense:g.license,geographyLicenseUrl:g.licenseUrl}};
    }
    function getQuote(query){
      if(object(query)){const local=localQuote(query);if(local)return local;}
      let resolved;
      try{resolved=resolve(query,index);}catch(error){return {status:'invalid_query',reason:error.message};}
      const candidates=resolved.candidates;
        let selection=null,selectedLevel=null,selectedId=null;
        // A current broader reference is preferred to an expired local reference.
        // Stale data is a last-resort quote, never beyond the approved maximum age.
        for(const allowStale of [false,true]){
          for(const [level,key] of candidates){
            const applicable=(index.rowsByGeo.get([level,key,query.metric].join('|'))||[]).filter(r=>
              r.geography.currentComparable!==false&&inRange(query.area,r.scope.area)&&inRange(query.constructionYear,r.scope.constructionYear)&&
              (query.stock===undefined||query.stock===r.scope.stock)&&
              age(r)<=index.approvals.get(r.sourceId).maxAgeDays&&(!stale(r)||allowStale));
            applicable.sort(rank);
            if(applicable.length){selection=applicable[0];selectedLevel=level;selectedId=key;break;}
          }
          if(selection)break;
        }
        if(!selection)return {status:'no_data',metric:query.metric,reason:resolved.reason||'no_comparable_aggregate',snapshotId:index.snapshot.id};
        const row=selection,source=index.approvals.get(row.sourceId);
        const geoMap={state:index.states,kreis:index.kreise,municipality:index.municipalities,plz:index.postalCodes};
        const requestedLevel=query.plz?'plz':query.municipality?'municipality':query.kreis?'kreis':'state';
        return {
          status:'ok',metric:row.metric,unit:row.unit,statistic:row.statistic,value:row.value,
          quantiles:clone(row.quantiles),sampleCount:row.sampleCount,regionalExtent:row.regional?{min:row.regional.min,max:row.regional.max,basis:'district_mean',districtsUsed:row.regional.districtsUsed,districtsExpected:row.regional.districtsExpected,partitionAsOf:row.regional.partitionId?index.partitions.get(row.regional.partitionId).asOf:null,weightPeriod:row.regional.weightPeriod??null,weightTotal:row.regional.weights?.reduce((sum,w)=>sum+w.count,0)??null}:null,
          geography:{level:selectedLevel,id:selectedId,name:geoMap[selectedLevel].get(selectedId).name??selectedId},
          fallback:requestedLevel!==selectedLevel, fallbackReason:requestedLevel===selectedLevel?null:resolved.reason||'more_specific_comparable_data_unavailable',
          scope:clone(row.scope),period:clone(row.period),publishedOn:row.publishedOn,ageDays:age(row),stale:stale(row),
          accuracy:{geographyResolution:selectedLevel, geographyAgeDays:days(index.asOf,index.snapshot.geography.asOf), geographyStale:days(index.asOf,index.snapshot.geography.asOf)>index.approvals.get(index.snapshot.geography.sourceId).freshDays, postalAgeDays:query.plz&&index.snapshot.geography.postalAsOf?days(index.asOf,index.snapshot.geography.postalAsOf):null, postalStale:query.plz&&index.snapshot.geography.postalAsOf?days(index.asOf,index.snapshot.geography.postalAsOf)>index.approvals.get(index.snapshot.geography.postalSourceId).freshDays:null, sampleKnown:row.sampleCount!==null, areaMatched:row.scope.area!==null, constructionYearMatched:row.scope.constructionYear!==null, method:row.method},
          provenance:{snapshotId:index.snapshot.id,recordId:row.id,dataset:row.dataset,sourceId:source.id,sourceName:source.name,sourceUrl:source.url,sourceReference:row.sourceReference,license:source.license,licenseUrl:source.licenseUrl,geographySourceId:index.snapshot.geography.sourceId,geographyAsOf:index.snapshot.geography.asOf,geographySourceName:index.approvals.get(index.snapshot.geography.sourceId).name,geographyLicense:index.approvals.get(index.snapshot.geography.sourceId).license,geographyLicenseUrl:index.approvals.get(index.snapshot.geography.sourceId).licenseUrl,postalSourceId:index.snapshot.geography.postalSourceId??null,postalAsOf:index.snapshot.geography.postalAsOf??null,postalSourceName:index.approvals.get(index.snapshot.geography.postalSourceId)?.name??null,postalLicense:index.approvals.get(index.snapshot.geography.postalSourceId)?.license??null,postalLicenseUrl:index.approvals.get(index.snapshot.geography.postalSourceId)?.licenseUrl??null,weightSourceId:row.regional?.weightSourceId??null,weightSourceName:index.approvals.get(row.regional?.weightSourceId)?.name??null,weightSourceUrl:index.approvals.get(row.regional?.weightSourceId)?.url??null,weightLicense:index.approvals.get(row.regional?.weightSourceId)?.license??null,weightLicenseUrl:index.approvals.get(row.regional?.weightSourceId)?.licenseUrl??null}
        };
    }
    return Object.freeze({getQuote,snapshotId:index.snapshot.id});
  }
  return Object.freeze({schemaVersion:1,UNIT,METRICS:Object.freeze(METRICS),validatePolicy,validateSnapshot:(s,p,o)=>{validateSnapshot(s,p,o);return true;},createLookup});
});
