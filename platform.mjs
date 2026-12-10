import { browserRead, browserWrite } from './platform-web.mjs';
// Small-tool bridge based on the public 2026-12-04 container documentation.
// No cloud storage, account profile or network requests are used here.
export const isMiniTool = () => (typeof __MINITOOL_BUILD__ !== 'undefined' && __MINITOOL_BUILD__) || !!globalThis.window?.xhs?.miniTool;
let launchPromise;
function bounded(promise){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('本机操作暂未完成，请保留本页后重试。')),8000);Promise.resolve(promise).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});});}
function buildVersion(options){
  const raw=options?.miniToolEnv?.buildVersion;
  return (typeof raw==='number'||typeof raw==='string')&&/^[1-9]\d{6,}$/.test(String(raw))&&Number.isSafeInteger(Number(raw))?Number(raw):null;
}
async function launch() {
  const xhs = globalThis.window?.xhs;
  if (buildVersion(xhs?.launchOptions)!==null) return xhs.launchOptions;
  if (!launchPromise) launchPromise = typeof xhs?.miniTool?.getLaunchOptions==='function'
    ? bounded(Promise.resolve().then(()=>xhs.miniTool.getLaunchOptions())).catch(() => null) : Promise.resolve(null);
  return launchPromise;
}
async function nativeClientVersion(){
  const raw=buildVersion(await launch());
  if(raw===null)throw new Error('暂时无法确认小红书版本，请重新打开小工具后再试。');
  return Math.floor(raw/1000);
}
export async function nativeApi(methods, minimum = 0) {
  if (minimum && await nativeClientVersion()<minimum) throw new Error('当前小红书版本暂不支持此操作，请升级后重试。');
  const api = globalThis.window?.xhs?.miniTool;
  if (!api || methods.some(m => typeof api[m] !== 'function')) throw new Error('当前环境暂不支持此操作，输入仍保留在本页。');
  return api;
}
export async function readLocal(key) {
  if (!isMiniTool()) return browserRead(key);
  const api = await nativeApi(['getStorage'], 9460);
  const result = await bounded(api.getStorage({key}));
  if (typeof result?.data !== 'string' && result?.data !== null) throw new Error('未能读取本机记录，请稍后重试。');
  return result.data || null;
}
const queues = new Map();
export function writeLocal(key, value) {
  const task = (queues.get(key) || Promise.resolve()).catch(() => {}).then(async () => {
    if (!isMiniTool()) { browserWrite(key, value); return; }
    const api = await nativeApi(['setStorage'], 9460);
    const result = await bounded(api.setStorage({key, data:value}));
    if (result?.errMsg !== 'setStorage:ok') throw new Error('本机保存未确认，请保留本页并稍后重试。');
  });
  queues.set(key, task); return task;
}
export function blobData(blob) {
  return new Promise((resolve,reject) => {const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('图片暂时无法读取。'));r.readAsDataURL(blob);});
}
export async function saveImage(blob, filename, browserDownload) {
  if (!isMiniTool()) { browserDownload(blob,filename); return 'download'; }
  const modern=await nativeClientVersion()>=9560;
  const method=modern?'saveMediaToPhotosAlbum':'saveImageToPhotosAlbum';
  const api = await nativeApi([method,'writeTempFile'],modern?9560:9420);
  try{
    const temporary=await bounded(api.writeTempFile({data:await blobData(blob)}));
    const filePath=temporary?.filePath;
    if(typeof filePath!=='string'||!filePath.trim())throw new Error('图片准备失败，请再试一次。');
    if(modern){
      const result=await api.saveMediaToPhotosAlbum({items:[{type:'image',filePath}]});
      const item=result?.results?.[0];
      if(result?.errMsg!=='saveMediaToPhotosAlbum:ok'||!Array.isArray(result.results)||result.results.length!==1||item?.index!==0||item.errCode!==0){
        const error=new Error('这张图片还没保存成功，请保留本页后再试。');error.errCode=item?.errCode;throw error;
      }
    }else{
      const result=await api.saveImageToPhotosAlbum({filePath});
      if(result?.errMsg!=='saveImageToPhotosAlbum:ok')throw new Error('相册保存未确认，请保留本页后再试。');
    }
    return 'album';
  }catch(error){
    if(error?.errCode===20001)throw new Error('未获得相册权限。图片仍留在本页，允许保存后可以再试。');
    if(error instanceof Error)throw error;
    throw new Error('长图暂时没能存进相册，请保留本页后再试。');
  }
}
export async function postImages(blobs, title, content) {
  if(!Array.isArray(blobs)||blobs.length<1||blobs.length>18)throw new Error('请准备1到18张图片后再分享。');
  const api = await nativeApi(['postNote','writeTempFile'],9430);
  const image_resources=[];
  for(const blob of blobs){const result=await bounded(api.writeTempFile({data:await blobData(blob)}));if(typeof result?.filePath!=='string'||!result.filePath.trim())throw new Error('卡片暂时没准备好，请保留本页后重试。');image_resources.push({url:result.filePath});}
  try{
    // Editing the native note can take time. Do not time it out or retry publishing.
    const result=await api.postNote({title:[...String(title||'')].slice(0,20).join(''),content:[...String(content||'')].slice(0,1000).join(''),pageType:'photo_publish',mediaInfo:{image_resources}});
    if(result?.errMsg!=='postNote:ok')throw result||new Error('暂时没能确认分享，请保留卡片后再试。');
    return 'complete';
  }catch(error){
    if(/cancel|取消/i.test(String(error?.errMsg||error?.message||'')))return 'cancelled';
    if(error instanceof Error)throw error;
    throw new Error('暂时没能打开小红书发布页，卡片仍留在这里。');
  }
}
export async function shareTool() {
  const api=await nativeApi(['share'],9530);
  try{
    const result=await api.share({type:'card'});
    if(result?.errMsg!=='share:ok')throw result||new Error('暂时没能确认分享，请稍后再试。');
  }catch(error){
    if(/cancel|取消/i.test(String(error?.errMsg||error?.message||'')))return;
    if(error?.errCode===15502)throw new Error('请在小工具全屏页尝试分享，或稍后重试。');
    if(error?.errCode===15503)throw new Error('今天分享的次数较多，可以先保存年度卡片。');
    if(error instanceof Error)throw error;
    throw new Error('暂时没能打开分享面板，请稍后再试。');
  }
}
export async function adaptNativeInsets(){
  if(!isMiniTool())return;
  try{
    const api=await nativeApi(['getWindowInfo'],9490),info=await bounded(api.getWindowInfo()),buttons=info?.menuButtons||{};
    const visible=r=>r&&Number.isFinite(r.bottom)&&r.width>0&&r.height>0;
    const rects=visible(buttons.capsule)?[buttons.capsule]:[buttons.back,buttons.me,buttons.share].filter(visible);
    const top=rects.reduce((n,r)=>Math.max(n,r.bottom),Number(info?.safeArea?.top)||0);
    document.documentElement.style.setProperty('--native-header-top',Math.max(8,top+8)+'px');
    if(Number.isFinite(info?.windowHeight)&&Number.isFinite(info?.safeArea?.bottom))
      document.documentElement.style.setProperty('--safe-area-inset-bottom',Math.max(0,info.windowHeight-info.safeArea.bottom)+'px');
  }catch{/* Keep the CSS safe-area fallback without delaying the review. */}
}
export async function saveNativePhoto(id, data) {
  const api=await nativeApi(['writeTempFile','saveFile','setStorage'],9490);
  const temp=await api.writeTempFile({data});if(!temp?.filePath)throw new Error('照片暂时未能保存。');
  const saved=await api.saveFile({tempFilePath:temp.filePath});if(!saved?.savedFilePath)throw new Error('照片暂时未能保存。');
  await writeLocal('jiannian-image-'+id,JSON.stringify({path:saved.savedFilePath})); return saved.savedFilePath;
}
