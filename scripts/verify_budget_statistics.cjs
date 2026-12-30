'use strict';
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://www.neustart-immocheck.de';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
const consent='nic_statistics_consent_v1',stats='nic_statistics_v1';
async function run(browser,engine,viewport){
 const context=await browser.newContext({viewport,serviceWorkers:'block'}),page=await context.newPage(),events=[],errors=[];
 let admin=false,reset=0,more=0;
 const settings=JSON.parse(fs.readFileSync('assets/site-settings.json','utf8'));
 // Enable a synthetic GA tag, but intercept every request. No real network traffic.
 settings.meta.budget.googleTag='G-STATS1234';
 const examples=Array.from({length:8},(_,i)=>({id:String(8-i),date:'2026-12-29',income:4600,expenses:2200,loan:320000,adults:2,children:1}));
 const data=()=>({from:'2026-12-01',through:'2026-12-29',events:{},calculators:{},devices:{},systems:{},sources:{},budget:reset?{rows:[],count:0,averages:{},nextBefore:null}:{rows:examples.slice(0,6),count:8,averages:{income:4600,expenses:2200,loan:320000,adults:1.75,children:1},nextBefore:'3'}});
 page.on('pageerror',err=>errors.push(err.message));
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url()),r=u.searchParams.get('r');
  if(u.hostname==='api.statistiken.bundesbank.de')return route.fulfill({contentType:'text/csv',body:'TIME_PERIOD;OBS_VALUE\n2026-09;4,09'});
  if(r==='statistics-event'){
   const body=route.request().postDataJSON();events.push({body,headers:await route.request().allHeaders()});return route.fulfill({json:{ok:true}});
  }
  if(r==='statistics') {
    if(u.searchParams.has('budgetBefore')){more++;return route.fulfill({json:{budget:{rows:examples.slice(6),nextBefore:null}}});}
    return route.fulfill({json:data()});
  }
  if(r==='statistics-reset'){reset++;return route.fulfill({json:{ok:true,deleted:8}});}
  if(r)return route.fulfill({json:{user:admin?{id:'admin',role:'admin',email:'admin@example.test'}:null,settings,revision:1,authControlsVersion:1,csrf:'test-csrf',ok:true,ready:true,users:[],rows:[]}});
  if(u.origin!==origin)return route.fulfill(route.request().resourceType()==='script'?{contentType:'application/javascript',body:''}:{status:404,body:''});
  if(u.pathname==='/backend-config.json')return route.fulfill({json:{enabled:true,apiUrl:origin+'/api/index.php'}});
  let name=u.pathname;if(name.endsWith('/'))name+='index.html';const file=path.join(process.cwd(),'_site',name);
  return fs.existsSync(file)?route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'}):route.fulfill({status:404,body:''});
 });
 // New grant only, even when the previous consent covered usage counters.
 await page.addInitScript(({consent})=>{if(!localStorage.getItem(consent))localStorage.setItem(consent,JSON.stringify({status:'granted',at:Date.now()}));},{consent});
 await page.goto(origin+'/budget/');
 const dialog=page.locator('#nicConsentDialog[open]');
 await dialog.waitFor({state:'visible'});
 assert.match(await dialog.locator('#nicBudgetConsentInfo').textContent(),/1.000 €/);
 assert.equal(await page.evaluate(()=>NICAnalytics.hasBudgetConsent()),false);
 const consentGeometry=async width=>{
  const result=await dialog.locator('.nic-consent-actions').evaluate(actions=>{
   const agree=actions.querySelector('[data-consent-choice="granted"]'),deny=actions.querySelector('[data-consent-choice="denied"]');
   const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom,r:r.right};};
   const green=document.createElement('span');green.style.color='var(--nic-green-bg,#075c55)';actions.append(green);
   const expectedGreen=getComputedStyle(green).color;green.remove();
   return {labels:[agree.textContent,deny.textContent],focused:document.activeElement===agree,agree:box(agree),deny:box(deny),direction:getComputedStyle(actions).flexDirection,agreeColor:getComputedStyle(agree).backgroundColor,denyColor:getComputedStyle(deny).backgroundColor,expectedGreen};
  });
  assert.deepEqual(result.labels,['Zustimmen','Ablehnen']);
  assert.equal(result.focused,true,'Consent focus is on Zustimmung without granting consent');
  assert.equal(result.agreeColor,result.expectedGreen,'Zustimmung uses the central green action color');
  assert.notEqual(result.denyColor,result.agreeColor,'Ablehnen remains neutral');
  assert(Math.abs(result.agree.w-result.deny.w)<=1&&Math.abs(result.agree.h-result.deny.h)<=1,'Both decisions remain equally sized and easy to reach: '+JSON.stringify(result));
  if(width<=700){assert.equal(result.direction,'column');assert(result.deny.y>=result.agree.b&&Math.abs(result.agree.x-result.deny.x)<=1,'Mobile consent buttons stack in the requested order');}
  else{assert.equal(result.direction,'row');assert(result.deny.x>=result.agree.r&&Math.abs(result.agree.y-result.deny.y)<=1,'Desktop consent buttons sit side by side');}
 };
 await consentGeometry(viewport.width);
 if(viewport.width===390){for(const width of [414,430,700]){await page.setViewportSize({width,height:viewport.height});await consentGeometry(width);}await page.setViewportSize(viewport);}
 await dialog.getByRole('button',{name:'Ablehnen',exact:true}).click();
 const income=page.locator('#budgetNetIncome');
 const typeIncome=async value=>{await income.click();await income.press('ControlOrMeta+a');await income.pressSequentially(value);await income.press('Tab');};
 await income.waitFor({state:'visible'});
 await typeIncome('4627');await page.waitForTimeout(1100);
 assert.equal(events.filter(x=>x.body.budget).length,0);
 await page.evaluate(()=>NICAnalytics.openConsent());await dialog.getByRole('button',{name:'Zustimmen',exact:true}).click();
 assert.equal(await page.evaluate(()=>NICAnalytics.hasBudgetConsent()),true);
 const before=events.filter(x=>x.body.budget).length;
 await typeIncome('4730');await page.waitForTimeout(1100);
 await page.waitForFunction(()=>typeof budgetModel==='function');
 await page.waitForTimeout(350);
 const emitted=events.filter(x=>x.body.budget);
 assert.equal(emitted.length,before+1,JSON.stringify(events.map(x=>x.body)));
 const calc=emitted.at(-1),expected=await page.evaluate(()=>{let m=budgetModel();return {income:Math.round(m.income/100)*100,expenses:Math.round(m.expenses/100)*100,loan:Math.round(m.loan/1000)*1000,adults:Number(document.getElementById('budgetAdults').value),children:Number(document.getElementById('budgetChildren').value)}});
 assert.deepEqual(calc.body.budget,expected);assert.equal(calc.body.budgetConsent,true);
 assert.deepEqual(Object.keys(calc.body).sort(),['budget','budgetConsent','budgetSequence','budgetWindow','calculator','event','section']);
 assert.match(calc.body.budgetWindow,/^[a-f0-9]{32}$/);
 assert.equal(calc.body.budgetSequence,1);
 // A second tab uses the same browser-level temporary window and monotonic
 // sequence. Reloads and ordinary changes do not create a new sample ID.
 await typeIncome('4900');await page.waitForTimeout(1450);
 const second=events.filter(x=>x.body.budget).at(-1).body;
 assert.equal(second.budgetWindow,calc.body.budgetWindow);assert.equal(second.budgetSequence,2);
 const other=await context.newPage();
 try{
  await other.goto(origin+'/budget/');
  const otherIncome=other.locator('#budgetNetIncome');
  await otherIncome.click();await otherIncome.press('ControlOrMeta+a');await otherIncome.pressSequentially('5010');await otherIncome.press('Tab');
  await other.waitForTimeout(1450);
  const third=events.filter(x=>x.body.budget).at(-1).body;
  assert.equal(third.budgetWindow,calc.body.budgetWindow);assert.equal(third.budgetSequence,3);
  assert.notDeepEqual(third.budget,second.budget);
 }finally{await other.close();}
 // A reset/zero is not a valid new result and cannot replace the sample.
 const previous=events.filter(x=>x.body.budget).length;
 await typeIncome('0');await page.waitForTimeout(1450);
 assert.equal(events.filter(x=>x.body.budget).length,previous);
 // Expire the anonymous client-side state without altering the calculator
 // or consent timestamp; a valid later calculation gets a fresh window.
 await page.evaluate(()=>new Promise((resolve,reject)=>{
  const request=indexedDB.open('nic_budget_statistics_window_v1',1);request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{const db=request.result,tx=db.transaction('windows','readwrite'),store=tx.objectStore('windows'),get=store.get('budget');
   get.onsuccess=()=>{const state=get.result;state.expiresAt=Date.now()-1;store.put(state,'budget');};
   tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>{db.close();reject(tx.error);};
  };
 }));
 await typeIncome('5100');await page.waitForTimeout(1450);
 const next=events.filter(x=>x.body.budget).at(-1).body;
 assert.notEqual(next.budgetWindow,calc.body.budgetWindow);assert.equal(next.budgetSequence,1);
 const latestCount=events.filter(x=>x.body.budget).length;
 assert.equal(calc.headers.cookie,undefined);assert.equal(calc.headers['x-nic-csrf'],undefined);
 assert.ok(!(await page.evaluate(()=>JSON.stringify(window.dataLayer||[]))).includes('"income"'));
 assert.ok(!(await page.evaluate(()=>JSON.stringify(window.dataLayer||[]))).includes(calc.body.budgetWindow));
 assert.ok(!(await page.evaluate(key=>localStorage.getItem(key),stats)).includes('"budgetValues"'));
 // Revoke while an edit is pending: no new budget record.
 await typeIncome('5200');await page.evaluate(()=>{NICAnalytics.openConsent();});await dialog.getByRole('button',{name:'Ablehnen',exact:true}).click();await page.waitForTimeout(1100);
 assert.equal(events.filter(x=>x.body.budget).length,latestCount);

 admin=true;await page.goto(origin+'/#admin-stats');
 const card=page.locator('#nicAdminContent #budgetStatistics');await card.waitFor({state:'visible'});
 await page.waitForFunction(()=>document.getElementById('budgetStatsCount')?.textContent==='8 Einträge');
 const protocol=card.locator('#budgetStatsProtocol'),scroll=card.locator('#budgetStatsScroll'),summary=protocol.locator('summary');
 assert.equal(await protocol.getAttribute('open'),null);assert.equal(await scroll.isVisible(),false);assert.equal(await card.locator('.stats-metric').count(),5);
 assert.match(await card.locator('#budgetStatsMetrics').innerText(),/320.000 €/);
 await summary.click();await scroll.waitFor({state:'visible'});
 const size=await scroll.evaluate(el=>({h:el.clientHeight,scrollH:el.scrollHeight,row:el.querySelector('tbody tr').getBoundingClientRect().height,head:el.querySelector('thead').getBoundingClientRect().height,x:el.scrollWidth-el.clientWidth}));
 assert.ok(size.scrollH>size.h&&size.x<=1,JSON.stringify(size));
 const actual=await scroll.evaluate(el=>{let r=el.getBoundingClientRect();return [...el.querySelectorAll('tbody tr')].filter(row=>{let p=row.getBoundingClientRect();return p.top>=r.top-1&&p.bottom<=r.bottom+1}).length;});
 assert.equal(actual,5,JSON.stringify(size));
 await scroll.evaluate(el=>el.scrollTop=el.scrollHeight);await page.waitForFunction(()=>document.querySelectorAll('#budgetStatsRows tr').length===8);assert.equal(more,1);
 await summary.click();assert.equal(await scroll.isVisible(),false);
 await page.locator('#statsReset').waitFor({state:'visible'});page.once('dialog',d=>d.accept());await page.locator('#statsReset').click();
 await page.waitForFunction(()=>document.getElementById('budgetStatsCount')?.textContent==='0 Einträge');assert.equal(reset,1);assert.equal(await card.locator('#budgetStatsRows tr').count(),0);
 assert.match(await card.locator('#budgetStatsMetrics').innerText(),/—/);
 assert.deepEqual(errors,[]);
 console.log(engine,viewport.width,'consent upgrade/deny/revoke, cross-tab 24h windows and reset, rounded internal-only collection, real Admin five-row disclosure, pagination, reset');
 await context.close();
}
(async()=>{for(const [engine,type] of (process.env.BUDGET_CHROMIUM_ONLY?[['Chromium',chromium]]:[['Chromium',chromium],['WebKit',webkit]])){const browser=await type.launch({headless:true});try{for(const viewport of [{width:1440,height:900},{width:810,height:1080},{width:390,height:844}])await run(browser,engine,viewport);}finally{await browser.close();}}})().catch(err=>{console.error(err);process.exit(1)});
