'use strict';
const fs=require('node:fs');
const path=require('node:path');
module.exports=function readSettlementSource(){
 const read=name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8');
 // Standalone browser fixtures do not load the full site settings runtime.
 // Use the actual shared definitions, not a second copy of the icon or CSS.
 const settings=read('site-settings.js');
 const definitions=settings.match(/^  const (?:deleteIcon(?:Css)?|button(?:CloseSelector|FeedbackSelector|InteractionCss)) = .+;$/gm);
 if(definitions?.length!==5)throw Error('Missing shared interaction and delete icon definitions');
 const shared='(()=>{'+definitions.join('\n')+';window.NICSettings=Object.assign(window.NICSettings||{},{deleteIcon,deleteIconCss,buttonFeedbackSelector,buttonInteractionCss});})();';
 return [shared,read('settlement-workbook.js'),read('nebenkostenabrechnung.js')].join('\n');
};
