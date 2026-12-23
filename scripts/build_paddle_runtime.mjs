// Build the official SDK and its shipped worker as local browser assets.
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,cpSync,readdirSync,readFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const temp=mkdtempSync(join(tmpdir(),'nic-paddle-'));
const out=resolve('_site/ocr-runtime');
try{
 writeFileSync(join(temp,'package.json'),JSON.stringify({private:true,type:'module',dependencies:{'@paddleocr/paddleocr-js':'0.4.2','heic-to':'1.6.7','onnxruntime-web':'1.24.3',vite:'6.4.1'},overrides:{'onnxruntime-web':'1.24.3'}}));
 execFileSync('npm',['install','--no-audit','--no-fund','--ignore-scripts'],{cwd:temp,stdio:'inherit'});
 writeFileSync(join(temp,'entry.js'),'export { PaddleOCR } from "@paddleocr/paddleocr-js";\n');
 writeFileSync(join(temp,'vite.config.mjs'),`export default {base:'./',build:{target:'es2022',outDir:${JSON.stringify(out)},emptyOutDir:true,assetsInlineLimit:0,rollupOptions:{input:'entry.js',preserveEntrySignatures:'strict',output:{entryFileNames:'entry.js',chunkFileNames:'assets/[name]-[hash].js',assetFileNames:'assets/[name]-[hash][extname]'}}}};`);
 mkdirSync(out,{recursive:true});
 execFileSync(process.execPath,[join(temp,'node_modules/vite/bin/vite.js'),'build'],{cwd:temp,stdio:'inherit'});
 // Keep the HEIF decoder self-contained and local. Its ESM WASM bundle needs no external requests.
 cpSync(join(temp,'node_modules/heic-to/src/lib/libheif-without-unsafe-eval.js'),join(out,'heic-lib.js'));
 cpSync(resolve('assets/heic-decode-worker.js'),join(out,'heic-worker.js'));
 cpSync(join(temp,'node_modules/heic-to/LICENSE'),join(out,'heic-LICENSE.txt'));
 const files=readdirSync(out,{recursive:true}).map(String);
 // App-mode Vite respects assetsInlineLimit=0, unlike library mode.
 // Fail closed on missing worker or accidentally inlined huge runtime.
 console.log('Runtime files:',files.filter(f=>statSync(join(out,f)).isFile()).map(f=>[f,statSync(join(out,f)).size]));
 if(statSync(join(out,'entry.js')).size>20000000)throw Error('OCR entry unexpectedly large');

 if(!files.includes('entry.js')||!files.some(f=>/worker-entry.*\.js$/.test(f)))throw Error('Official PaddleOCR worker was not emitted');
 console.log('Official PaddleOCR runtime emitted:',files);
}finally{rmSync(temp,{recursive:true,force:true});}
