'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const site=process.argv[2]||'_site';
const store=new Map();let failStorage=false;
const context={URL,console,document:{currentScript:{src:'https://www.neustart-immocheck.de/site-settings.js'}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>{if(failStorage)throw new Error('quota');store.set(k,v);},removeItem:k=>store.delete(k)},fetch:async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(site+'/site-settings.json','utf8'))})};
context.window=context;vm.createContext(context);vm.runInContext(fs.readFileSync(site+'/site-settings.js','utf8'),context);const S=context.window?.NICSettings;

(async()=>{
 const s=await S.init();
 // Editable header copy: limits, deliberate emptiness, and JSON export/import.
 for(const [key,entry] of Object.entries(s.content)){
  assert.equal(typeof entry.headerTitle,'string',key+' header title missing');
  assert.equal(typeof entry.headerDescription,'string',key+' header description missing');
  assert(entry.headerTitle.length<=70,key+' header title too long');
  assert(entry.headerDescription.length<=90,key+' header description too long');
 }
 const editedHeader=S.normalize({...s,content:{...s.content,budget:{...s.content.budget,headerTitle:'',headerDescription:''},rent:{...s.content.rent,headerTitle:'T'.repeat(90),headerDescription:'D'.repeat(120)}}});
 assert.equal(editedHeader.content.budget.headerTitle,'');
 assert.equal(editedHeader.content.budget.headerDescription,'');
 assert.equal(editedHeader.content.rent.headerTitle.length,70);
 assert.equal(editedHeader.content.rent.headerDescription.length,90);
 assert.equal(S.normalize(JSON.parse(JSON.stringify(editedHeader))).content.budget.headerDescription,'');
 S.save(editedHeader);
 assert.equal((await S.init()).content.budget.headerTitle,'');
 assert.equal((await S.init()).content.budget.headerDescription,'');
 S.discard();
 assert.equal(s.meta.website.homeTitle,S.homeFields.homeTitle.default);
 assert.equal(Object.hasOwn(s.meta.website,'settlementButtonTitle'),false,'Retired homepage tile fields omitted');
assert.equal(S.portals.length,10);assert.equal(S.pages.length,7);assert.equal(S.companyFields.length,29);
 assert.equal(s.layout.subtextSize,14);assert.equal(s.layout.hintSize,12);
 assert.equal(s.layout.expandGlyphSize,19.2);assert.equal(s.layout.expandPadding,0);
 assert.equal(s.layout.footerExpandBackground,'#EDF3FF');assert.equal(s.layout.footerExpandBorder,'#C7D8FF');
 assert.equal(s.layout.footerExpandInk,'#2563EB');assert.equal(s.layout.footerExpandGlyphSize,16);assert.equal(s.layout.footerExpandPadding,0);
 const boundedFooter=S.normalize({...s,layout:{...s.layout,footerExpandGlyphSize:33,footerExpandPadding:4}});
 assert.equal(boundedFooter.layout.footerExpandGlyphSize,16);assert.equal(boundedFooter.layout.footerExpandPadding,0);
 const secondary=S.normalize({...s,layout:{...s.layout,subtextSize:17,hintSize:11}});S.save(secondary);assert.equal((await S.init()).layout.subtextSize,17);assert.equal((await S.init()).layout.hintSize,11);S.discard();
 const migratedReports=S.normalize({...s,contentSections:{},access:{...s.access,pdfDownload:false,pdfShare:true}});
 for(const calc of ['budget','own','rent','flip','finance']){
  assert.equal(S.calculatorReportMode(migratedReports,calc,'pdfDownload'),'users');
  assert.equal(S.calculatorReportMode(migratedReports,calc,'pdfShare'),'all');
 }
 const explicit=S.normalize({...migratedReports,contentSections:{...migratedReports.contentSections,'budget.pdf-download':{visible:true,guestAllowed:true},'own.pdf-download':{visible:false,guestAllowed:false}}});
 assert.equal(S.calculatorReportMode(explicit,'budget','pdfDownload'),'all','individual override wins over legacy global');
 assert.equal(S.calculatorReportMode(explicit,'own','pdfDownload'),'hidden');
 assert.equal(S.calculatorReportMode(explicit,'own','pdfShare'),'all');
 assert.equal(S.calculatorReportMode({...explicit,access:{...explicit.access,calculators:false}},'budget','pdfDownload'),'users','general calculator login still applies');
 const paid=S.normalize({...explicit,access:{...explicit.access,paidFeatures:{'budget.pdf-download':true,'settlement.settings':true,'settlement.share':false}}});
 assert.equal(paid.access.paidFeatures['budget.pdf-download'],true);assert.equal(paid.access.paidFeatures['settlement.settings'],true);assert.equal(paid.access.paidFeatures['settlement.share'],undefined);
 assert.equal(S.calculatorReportMode(paid,'budget','pdfDownload'),'all','payment planning does not restrict access yet');
 assert.deepEqual(Object.keys(S.normalize(JSON.parse(JSON.stringify(paid))).access.paidFeatures),['budget.pdf-download','settlement.settings']);
 assert.throws(()=>S.normalize({...paid,access:{...paid.access,paidFeatures:{'budget.pdf-download':'true'}}}));
 const accessKeys=['calculators','pdfDownload','pdfShare'];
 for(const key of accessKeys){
  assert.equal(s.access[key],true,'published defaults keep public access');
  assert.equal(S.normalize({...s,access:undefined}).access[key],true,'legacy config keeps public access');
  const restricted=S.normalize({...s,access:{...s.access,[key]:false}});
  assert.equal(restricted.access[key],false);
  S.save(restricted);assert.equal((await S.init()).access[key],false);
  assert.equal(S.normalize(JSON.parse(JSON.stringify(restricted))).access[key],false);
  for(const invalid of ['false',0,null])assert.throws(()=>S.normalize({...s,access:{[key]:invalid}}));
 }
 S.discard();
 const adminSource=fs.readFileSync('assets/admin.html','utf8');
 assert(adminSource.indexOf('id="tab-users"')<adminSource.indexOf('id="tab-stats"'));
 assert(adminSource.includes('id="panel-users"'));
 assert(adminSource.includes('id="access-calculators"'));for(const key of ['pdfDownload','pdfShare'])assert(!adminSource.includes('id="access-'+key+'"'));
 assert(adminSource.includes('Aktivierte Sperren verhindern neue Registrierungen beziehungsweise neue Nutzeranmeldungen.'));
 assert(adminSource.includes('Administratoren können sich weiterhin anmelden.'));
 assert(adminSource.includes('Bestehende Sitzungen bleiben erhalten.'));
 assert(adminSource.includes('id="access-totp-admin"')&&adminSource.includes('id="access-totp-user"'));
 const raw=JSON.parse(JSON.stringify(s));raw.layout.background='red;display:none';raw.layout.h1=999;raw.layout.font='evil';raw.social.instagram='javascript:alert(1)';raw.social.facebook='https://www.facebook.com/example';raw.company.name='<img onerror=alert(1)>';raw.company.secret='ignored';raw.meta.rent.title='Mietwohnung prüfen';raw.meta.rent.googleTag='g-example1234';raw.meta.own.googleTag='<script>alert(1)</script>';raw.reporting={propertyId:'123456789',clientId:'123-example.apps.googleusercontent.com'};
 const safe=S.normalize(raw);const address=S.normalize({...raw,company:{street:'Musterstraße 1',postalCode:'20095\n',city:'\nHamburg\n',country:'Deutschland'}});assert.equal(S.imprint(address).find(x=>x.label==='Anschrift').value,'Musterstraße 1\n20095 Hamburg\nDeutschland');address.company.postalCode='';assert.equal(S.imprint(address).find(x=>x.label==='Anschrift').value,'Musterstraße 1\nHamburg\nDeutschland');assert.equal(safe.meta.rent.googleTag,'G-EXAMPLE1234');assert.equal(safe.meta.own.googleTag,'');assert.equal(safe.reporting.propertyId,'123456789');assert.equal(safe.reporting.clientId,'123-example.apps.googleusercontent.com');assert.equal(safe.layout.background,'#F5F7FB');assert.equal(safe.layout.h1,30);assert.equal(safe.layout.font,'system');assert.equal(safe.social.instagram,'');assert.equal(safe.social.facebook,'https://www.facebook.com/example');assert.equal(safe.company.secret,undefined);assert.equal(S.pageMeta(safe,'rent').title,'Mietwohnung prüfen');assert(S.imprint(safe).some(x=>x.value==='<img onerror=alert(1)>'));
 assert.equal(S.websiteUrl('www.beispiel.de'),'https://www.beispiel.de/');assert.equal(S.websiteUrl('javascript:alert(1)'),'');assert.equal(S.websiteUrl('https://user:pass@beispiel.de'),'');safe.company.website='https://www.beispiel.de/';
 assert.equal(S.validFavicon('data:image/svg+xml;base64,AAAA'),'');assert.equal(S.validFavicon('data:image/png;base64,AAAA'),'data:image/png;base64,AAAA');
 const apple='data:image/png;base64,'+fs.readFileSync(site+'/apple-touch-icon.png').toString('base64');
 safe.sharing={text:'Dein nächster Schritt.',image:apple};assert.equal(S.normalize(safe).sharing.text,'Dein nächster Schritt.');assert.equal(S.normalize({...safe,sharing:{text:'x'.repeat(200),image:'javascript:alert(1)'}}).sharing.text.length,160);assert.equal(S.normalize({...safe,sharing:{image:'javascript:alert(1)'}}).sharing.image,'');safe.websiteLogo=apple;assert.equal(S.normalize(safe).websiteLogo,apple);assert.equal(S.normalize({...safe,websiteLogo:'javascript:alert(1)'}).websiteLogo,'');assert.equal(S.normalize({...safe,websiteLogo:undefined}).websiteLogo,'');safe.appleTouchIcon=apple;assert.equal(S.normalize(safe).appleTouchIcon,apple);assert.equal(S.normalize({...safe,appleTouchIcon:'data:image/svg+xml;base64,AAAA'}).appleTouchIcon,'');
 assert.equal(S.normalize({...safe,appleTouchIcon:undefined}).appleTouchIcon,'');
 safe.imageAlts={websiteLogo:'Mein Logo',favicon:'Mein Haus',appleTouchIcon:'Mein App-Icon',sharing:'Mein Vorschaubild'};S.save(safe);assert(S.isLocal);for(const key of Object.keys(safe.imageAlts))assert.equal((await S.init()).imageAlts[key],safe.imageAlts[key]);assert.equal((await S.init()).meta.rent.title,'Mietwohnung prüfen');const exported=JSON.stringify(S.current);assert.equal(S.normalize(JSON.parse(exported)).company.website,'https://www.beispiel.de/');assert.equal(S.normalize(JSON.parse(exported)).sharing.text,'Dein nächster Schritt.');assert.equal(S.normalize(JSON.parse(exported)).sharing.image,apple);assert.equal(S.normalize(JSON.parse(exported)).websiteLogo,apple);assert.equal(S.normalize(JSON.parse(exported)).appleTouchIcon,apple);assert.equal(S.normalize(JSON.parse(exported)).meta.rent.title,'Mietwohnung prüfen');
 failStorage=true;assert.throws(()=>S.save(safe));failStorage=false;S.discard();assert(!S.isLocal);assert.notEqual((await S.init()).meta.rent.title,'Mietwohnung prüfen');
 for(const [key,label,path] of S.pages){const file=site+'/'+path+'index.html',html=fs.readFileSync(file,'utf8');assert(html.includes('data-nic-page="'+key+'"'));assert(html.includes(S.published.meta[key].title.replaceAll('&','&amp;')));assert(html.includes('rel="canonical"'));assert(html.includes('name="description"'));}
 const html=fs.readFileSync(site+'/index.html','utf8');assert.equal((html.match(/id="nicAccountLink"/g)||[]).length,1);assert(html.includes('href="admin.html"'));assert(fs.readFileSync(site+'/admin.html','utf8').includes('noindex,nofollow'));assert(fs.existsSync(site+'/icon.svg'));
 for(const path of ['', 'budget/', 'eigennutzung/', 'vermietung/', 'fix-flip/', 'unternehmen/', 'impressum/', 'admin.html']){const file=path.endsWith('.html')?path:path+'index.html';const page=fs.readFileSync(site+'/'+file,'utf8');assert.equal((page.match(/rel="apple-touch-icon"/g)||[]).length,1);assert(page.includes('sizes="180x180" type="image/png" href="/apple-touch-icon.png'));}
 assert(fs.readFileSync(site+'/admin.html','utf8').includes('id="adminVersion">'+fs.readFileSync(site+'/.release-version','utf8').trim()+'</span>'));
 console.log('Site settings passed: fields, URL/CSS safety, local persistence, export/import roundtrip, quota error, reset and seven static metadata pages.');
})().catch(e=>{console.error(e);process.exit(1);});
