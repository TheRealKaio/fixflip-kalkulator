'use strict';
const fs=require('node:fs');
const path=require('node:path');
module.exports=function readSettlementSource(){
 return ['settlement-workbook.js','nebenkostenabrechnung.js'].map(name=>fs.readFileSync(path.join(__dirname,'..','assets',name),'utf8')).join('\n');
};
