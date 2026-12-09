// Build the official SDK and its shipped worker as local browser assets.
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,cpSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const temp=mkdtempSync(join(tmpdir(),'nic-paddle-'));
const out=resolve('_site/ocr-runtime');
try{
 writeFileSync(join(temp,'package.json'),JSON.stringify({private:true,type:'module',dependencies:{'@paddleocr/paddleocr-js':'0.4.2','onnxruntime-web':'1.24.3',vite:'6.4.1'},overrides:{'onnxruntime-web':'1.24.3'}}));
 execFileSync('npm',['install','--no-audit','--no-fund','--ignore-scripts'],{cwd:temp,stdio:'inherit'});
 writeFileSync(join(temp,'entry.js'),'export { PaddleOCR } from "@paddleocr/paddleocr-js";\n');
 writeFileSync(join(temp,'vite.config.mjs'),`export default {base:'./',build:{target:'es2022',outDir:${JSON.stringify(out)},emptyOutDir:true,assetsInlineLimit:0,lib:{entry:'entry.js',formats:['es'],fileName:()=> 'entry.js'},rollupOptions:{output:{inlineDynamicImports:true}}}};`);
 mkdirSync(out,{recursive:true});
 execFileSync(process.execPath,[join(temp,'node_modules/vite/bin/vite.js'),'build'],{cwd:temp,stdio:'inherit'});
 const files=readdirSync(out,{recursive:true}).map(String);
 if(!files.includes('entry.js')||!files.some(f=>/worker-entry.*\.js$/.test(f)))throw Error('Official PaddleOCR worker was not emitted');
 console.log('Official PaddleOCR runtime emitted:',files);
}finally{rmSync(temp,{recursive:true,force:true});}
