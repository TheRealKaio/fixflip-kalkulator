'use strict';
const assert=require('node:assert/strict');
  async function checkCardLayout(dialog,width){
   const cards=await dialog.locator('.financing-card').evaluateAll(nodes=>nodes.map(card=>{
    const rect=node=>node.getBoundingClientRect();
    const header=rect(card.querySelector('.financing-card-heading')),title=rect(card.querySelector('.financing-card-heading>strong'));
    const meta=rect(card.querySelector('.financing-card-meta')),state=rect(card.querySelector('.financing-state'));
    const actions=card.querySelector('.financing-card-actions');
    const [edit,remove]=Array.from(actions.children).map(rect);
    const [editIcon,removeIcon]=Array.from(actions.querySelectorAll('svg')).map(rect);
    const mid=r=>(r.top+r.bottom)/2,near=(a,b)=>Math.abs(a-b)<=1;
    return {titleAbove:title.bottom<=meta.top+1, left:near(state.left,header.left),right:near(remove.right,header.right),sameRow:near(mid(state),mid(edit))&&near(mid(edit),mid(remove)),noOverlap:state.right<=edit.left+1&&edit.right<=remove.left+1,buttons:near(edit.width,remove.width)&&near(edit.height,remove.height)&&edit.width>=43&&edit.height>=43,icons:near(editIcon.width,removeIcon.width)&&near(editIcon.height,removeIcon.height)&&near(editIcon.width,22)&&near(editIcon.height,22),status:card.querySelector('.financing-state').textContent};
   }));
   assert(cards.length>0,'Expected at least one credit card');
   for(const {status,...layout} of cards)assert(Object.values(layout).every(Boolean),JSON.stringify({width,status,layout}));
   return cards.map(card=>card.status);
  }
async function checkCreditFooter(dialog,width){
 const layout=await dialog.locator('.financing-footer-detail').evaluate(footer=>{
  const [cancel,accept]=Array.from(footer.querySelectorAll('button'));
  const r=node=>node.getBoundingClientRect(),a=r(cancel),b=r(accept),near=(x,y)=>Math.abs(x-y)<=1;
  return {labels:cancel.textContent==='Abbrechen'&&accept.textContent==='Übernehmen',equalWidth:near(a.width,b.width),equalHeight:near(a.height,b.height),sameRow:near(a.top,b.top)&&a.right<b.left,adequate:a.height>=43&&b.height>=43,nowrap:getComputedStyle(cancel).whiteSpace==='nowrap'&&getComputedStyle(accept).whiteSpace==='nowrap',fit:cancel.scrollWidth<=cancel.clientWidth+1&&accept.scrollWidth<=accept.clientWidth+1};
 });
 assert(Object.values(layout).every(Boolean),JSON.stringify({width,layout}));
}
module.exports=checkCardLayout;
module.exports.checkCreditFooter=checkCreditFooter;
