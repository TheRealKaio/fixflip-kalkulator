// One naming policy for downloaded ImmoCheck files. Dates use the Berlin
// calendar, not UTC or the device's timezone; supplied labels cannot form paths.
(function(root){
 'use strict';
 if(root.NICExportNames)return;
 const prefix='Neustart-ImmoCheck_';
 const clean=(value,limit=50)=>String(value??'').normalize('NFC')
  .replace(/[äÄöÖüÜß]/g,c=>({ä:'ae',Ä:'Ae',ö:'oe',Ö:'Oe',ü:'ue',Ü:'Ue',ß:'ss'})[c])
  .normalize('NFKD').replace(/\p{M}/gu,'').replace(/[^\p{L}\p{N}-]+/gu,'-')
  .replace(/-+/g,'-').replace(/^-|-$/g,'');
 const capped=(value,limit=50)=>{let result='';for(const ch of clean(value)){if(result.length+ch.length>limit)break;result+=ch;}return result.replace(/-$/,'');};
 function name(kind,ext,{scope=[],now=new Date(),dated=true,time=false}={}){
  const suffix=String(ext).toLowerCase();
  if(!/^[a-z0-9]{1,8}$/.test(suffix))throw Error('Ungültige Dateiendung.');
  const parts=[capped(kind,70),...scope.map(value=>capped(value))].filter(Boolean);
  if(!parts.length)throw Error('Dateiart fehlt.');
  if(dated){
   const fields=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now);
   const v=k=>fields.find(p=>p.type===k).value;
   parts.push(v('year')+'-'+v('month')+'-'+v('day'));
   if(time)parts.push(v('hour')+'-'+v('minute')+(time==='seconds'?'-'+v('second'):''));
  }
  return prefix+parts.join('_')+'.'+suffix;
 }
 function documentName(original,kind='Dokument',scope=[]){
  const value=String(original??'');
  if(/^Neustart-ImmoCheck_[^/\\\x00-\x1f]+\.[a-z0-9]{1,8}$/i.test(value))return value;
  const match=value.match(/\.([a-z0-9]{1,8})$/i);
  return name(kind,match?.[1]||'pdf',{scope:[...scope,value.replace(/\.[a-z0-9]{1,8}$/i,'')]});
 }
 root.NICExportNames=Object.freeze({name,documentName});
})(typeof window==='undefined'?globalThis:window);
