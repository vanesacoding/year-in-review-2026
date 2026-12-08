import { isMiniTool, readLocal, saveNativePhoto } from './platform.mjs';
import { photoGet, photoPut } from './platform-web.mjs';
const images = new Map();
const demoImages = {walk:'./assets/demo-walk.jpg',cake:'./assets/demo-cake.jpg',cat:'./assets/demo-cat.jpg'};
export const photoSource = m => m.demo ? demoImages[m.demo] || '' : images.get(m.photo) || '';
export async function hydratePhotos(s){
  for(const m of s.archive.moments){
    if(!m.photo||images.has(m.photo))continue;
    try{
      let value;
      if(isMiniTool()){const raw=await readLocal('jiannian-image-'+m.photo);value=raw?JSON.parse(raw).path:'';}
      else value=await photoGet(m.photo);
      if(value)images.set(m.photo,value);
    }catch { /* Missing photos remain visibly missing; never replace with sample images. */ }
  }
}
export async function storePhoto(file){
  if(!file||!file.type.startsWith('image/'))throw new Error('请选择 JPG、PNG 或 WebP 照片。');
  if(file.size>25*1024*1024)throw new Error('这张照片超过 25MB，请先选一张小一点的。');
  const url=URL.createObjectURL(file), image=new Image();
  try{
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error('这张照片暂时读不了，可换成 JPG 或 PNG 再试。'));image.src=url;});
    const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
    const c=document.createElement('canvas');c.width=Math.max(1,Math.round(image.naturalWidth*scale));c.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
    const data=c.toDataURL('image/jpeg',.79),id='photo-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
    // Raster re-encoding also removes EXIF location and device metadata.
    if(isMiniTool())images.set(id,await saveNativePhoto(id,data));
    else{await photoPut(id,data);images.set(id,data);}
    return id;
  } finally{URL.revokeObjectURL(url);}
}
export function connectPhotos(root){
  root.querySelectorAll('img[data-photo-id]').forEach(img=>{const src=images.get(img.dataset.photoId);if(src){img.src=src;img.hidden=false;img.closest('.moment-photo')?.classList.add('has-photo');}});
}
