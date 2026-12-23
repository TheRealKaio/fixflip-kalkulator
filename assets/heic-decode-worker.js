// Local HEIF decoder; libheif from heic-to 1.6.7 (LGPL-3.0).
// The source and build instructions: https://www.npmjs.com/package/heic-to/v/1.6.7
// Run one conversion per worker, then terminate it on the caller side.
import buildLibheif from './heic-lib.js';
const libheif=buildLibheif();
self.onmessage=async({data:file})=>{
 let decoder,images,canvas,scaled;
 try{
  decoder=new libheif.HeifDecoder();
  images=decoder.decode(await file.arrayBuffer());
  if(!images.length)throw Error('Kein HEIC-Bild gefunden');
  const image=images.find(item=>item.is_primary())||images[0];
  const width=image.get_width(),height=image.get_height();
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>50000000)
   throw Error('HEIC-Bildgröße nicht unterstützt');
  const raw=new ImageData(width,height);
  for(let i=3;i<raw.data.length;i+=4)raw.data[i]=255;
  const pixels=await new Promise((resolve,reject)=>image.display(raw,data=>data?resolve(data):reject(Error('HEIC-Bild konnte nicht gelesen werden'))));
  canvas=new OffscreenCanvas(width,height);
  canvas.getContext('2d').putImageData(pixels,0,0);
  const scale=Math.min(1,3200/Math.max(width,height),Math.sqrt(6000000/(width*height)));
  scaled=new OffscreenCanvas(Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale)));
  const ctx=scaled.getContext('2d',{alpha:false});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,scaled.width,scaled.height);
  ctx.drawImage(canvas,0,0,scaled.width,scaled.height);
  const result=await scaled.convertToBlob({type:'image/png'});
  self.postMessage({image:result});
 }catch(error){self.postMessage({error:String(error?.message||error)});}
 finally{
  if(canvas)canvas.width=canvas.height=1;
  if(scaled)scaled.width=scaled.height=1;
  for(const image of images||[])image.free();
  if(decoder?.decoder)libheif.heif_context_free(decoder.decoder);
 }
};
