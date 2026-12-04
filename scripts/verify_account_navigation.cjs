'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('assets/user-access.js','utf8');
const elements=[];let destination=null,fail=false;
function element(tag,text,attrs={}){const el={tag,text,attrs,children:[],events:{},append(...items){this.children.push(...items)},addEventListener(name,fn){this.events[name]=fn},showModal(){this.open=true},close(){this.open=false},remove(){this.removed=true}};elements.push(el);return el;}
const ctx={URL,location:{hash:''},element,ROOT:new URL('https://www.neustart-immocheck.de/'),user:{role:'admin',first_name:'Test',last_name:'Admin',email:'admin@example.test'},csrf:'token',init:async()=>true,api:async()=>{if(fail)throw Error('logout failed')},Event:class{},document:{body:{append(){}}},window:{dispatchEvent(){},top:{location:{replace(url){destination=url}}}}};
vm.createContext(ctx);
vm.runInContext(source.slice(source.indexOf('async function logout()'),source.indexOf('function mountUsers()')),ctx);
(async()=>{
 ctx.user=null;ctx.location.hash='';ctx.login=async()=>{ctx.user={role:'admin',first_name:'Test',last_name:'Admin'};return true;};
 await ctx.profile();assert.equal(ctx.location.hash,'','admin login must not redirect before selection');
 const adminMenu=elements.find(el=>el.attrs['aria-label']==='Mein Kundenkonto'&&el.open);assert(adminMenu);
 const adminActions=adminMenu.children.find(el=>el.attrs.class==='nic-account-menu-actions');
 assert(adminActions.children.some(el=>el.text==='Zum Adminportal'));assert(!adminActions.children.some(el=>el.text==='Kundenkonto löschen'));
 adminActions.children.find(el=>el.text==='Zum Adminportal').events.click();assert.equal(ctx.location.hash,'#admin');
 ctx.user=null;ctx.location.hash='';ctx.login=async()=>{ctx.user={role:'user',first_name:'Test',last_name:'User'};return true;};
 await ctx.profile();assert.equal(ctx.location.hash,'','user login must not redirect before selection');
 const menu=elements.find(el=>el.attrs['aria-label']==='Mein Kundenkonto'&&el.open);assert(menu);
 const menuActions=menu.children.find(el=>el.attrs.class==='nic-account-menu-actions');
 assert(menuActions.children.some(el=>el.text==='Sicherheit & 2FA'));assert(menuActions.children.some(el=>el.text==='Kundenkonto löschen'));assert(!menuActions.children.some(el=>el.text==='Zum Adminportal'));
 menuActions.children.find(el=>el.text==='Persönliche Daten').events.click();assert.equal(ctx.location.hash,'#account');
 await ctx.logout();assert.equal(destination,'https://www.neustart-immocheck.de/?logged-out=1');assert.equal(ctx.user,null);
 destination=null;fail=true;await assert.rejects(ctx.logout());assert.equal(destination,null,'failed logout must not show success');
 // Opening the portal must use the account established by the page's initial /me call,
// without a second request that can incorrectly clear a valid signed-in state.
const accessSource=fs.readFileSync('assets/user-access.js','utf8');
const listenerStart=accessSource.indexOf("// The page's initial /me response already establishes the active account.");
const listenerEnd=accessSource.indexOf("},true);",listenerStart)+7;
assert(listenerStart>=0&&listenerEnd>listenerStart,'portal click handler must be present');
let clickHandler,loginCalls=0,menuCalls=0;
const navigation={openAccountMenu:async()=>{menuCalls++;},document:{addEventListener(_name,handler){clickHandler=handler}},config:{enabled:true},location:{hash:''},profile:async()=>{await navigation.openAccountMenu();},user:{role:'admin'},alert(message){throw Error(message);}};
vm.createContext(navigation);vm.runInContext(accessSource.slice(listenerStart,listenerEnd),navigation);
let prevented=false,stopped=false;
clickHandler({target:{closest:selector=>selector==='#nicAccountLink,.nic-account-link'?{}:null},button:0,ctrlKey:false,metaKey:false,shiftKey:false,altKey:false,preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
await new Promise(setImmediate);
assert.equal(prevented,true,'portal click must be handled by the access flow');
assert.equal(stopped,true,'the access flow must prevent a second navigation handler');
assert.equal(navigation.location.hash,'','the menu must precede navigation');
assert.equal(loginCalls,0,'portal navigation must not trigger another login request');
assert.equal(menuCalls,1,'ordinary portal link opens the account menu');
clickHandler({target:{closest:selector=>['#nicAccountLink,.nic-account-link','[data-nic-account-menu]'].includes(selector)?{}:null},button:0,preventDefault(){},stopImmediatePropagation(){}});
await new Promise(setImmediate);assert.equal(menuCalls,2,'explicit menu link must open the account menu');

const profileSource=fs.readFileSync('assets/user-data.js','utf8');
 const begin=profileSource.indexOf("yes.addEventListener('click',async()=>");
 const callback=profileSource.slice(begin+"yes.addEventListener('click',".length,profileSource.indexOf(');actions.append',begin));
 const deletion={A:{deleteOwn:async()=>({ok:true})},yes:{},no:{},choice:{checked:true},notice:{},URL,document:{baseURI:'https://www.neustart-immocheck.de/user-data.html?embedded=1'},window:{top:{location:{replace(url){destination=url}}}}};
 vm.createContext(deletion);await vm.runInContext('('+callback+')()',deletion);
 assert.equal(destination,'https://www.neustart-immocheck.de/?account-deleted=1','deletion must leave iframe and restore top-level homepage');
 assert.equal(deletion.notice.textContent,undefined,'successful deletion must not report an error');
 console.log('Account navigation passed: admin and standard logins open the role-specific account menu; logout and account deletion return safely.');
})().catch(error=>{console.error(error);process.exitCode=1});
