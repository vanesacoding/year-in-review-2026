import { browserRead, browserWrite } from './platform-web.mjs';
// Small-tool bridge based on the public 2026-12-04 container documentation.
// No cloud storage, account profile or network requests are used here.
export const isMiniTool = () => (typeof __MINITOOL_BUILD__ !== 'undefined' && __MINITOOL_BUILD__) || !!globalThis.window?.xhs?.miniTool;
let launchPromise;
function bounded(promise){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('本机操作暂未完成，请保留本页后重试。')),8000);Promise.resolve(promise).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(e);});});}
async function launch() {
  const xhs = globalThis.window?.xhs;
  if (xhs?.launchOptions?.miniToolEnv?.buildVersion) return xhs.launchOptions;
  if (!launchPromise) launchPromise = xhs?.miniTool?.getLaunchOptions ? bounded(xhs.miniTool.getLaunchOptions()).catch(() => null) : Promise.resolve(null);
  return launchPromise;
}
export async function nativeApi(methods, minimum = 0) {
  const options = await launch(), raw = options?.miniToolEnv?.buildVersion;
  const valid = /^[1-9]\d{6,}$/.test(String(raw)) && Number.isSafeInteger(Number(raw));
  if (minimum && (!valid || Math.floor(Number(raw) / 1000) < minimum)) throw new Error('当前小红书版本暂不支持此操作，请升级后重试。');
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
  const api = await nativeApi(['saveImageToPhotosAlbum','writeTempFile'],9420);
  const {filePath} = await api.writeTempFile({data:await blobData(blob)});
  if (!filePath) throw new Error('图片准备失败，请再试一次。');
  await api.saveImageToPhotosAlbum({filePath}); return 'album';
}
export async function postImages(blobs, title, content) {
  const api = await nativeApi(['postNote','writeTempFile'],9430);
  const image_resources=[];
  for(const blob of blobs){const result=await api.writeTempFile({data:await blobData(blob)});if(!result?.filePath)throw new Error('有一张图片准备失败，请再试一次。');image_resources.push({url:result.filePath});}
  await api.postNote({title:[...title].slice(0,20).join(''),content:[...content].slice(0,1000).join(''),pageType:'photo_publish',mediaInfo:{image_resources}});
}
export async function shareTool() { const api=await nativeApi(['share'],9530);await api.share({type:'card'}); }
export async function adaptNativeInsets(){
  if(!isMiniTool())return;
  try{
    const api=await nativeApi(['getWindowInfo'],9490),info=await bounded(api.getWindowInfo()),buttons=info?.menuButtons||{};
    const visible=r=>r&&Number.isFinite(r.bottom)&&r.width>0&&r.height>0;
    const rects=visible(buttons.capsule)?[buttons.capsule]:[buttons.back,buttons.me,buttons.share].filter(visible);
    const top=rects.reduce((n,r)=>Math.max(n,r.bottom),Number(info?.safeArea?.top)||0);
    document.documentElement.style.setProperty('--native-header-top',Math.max(8,top+8)+'px');
  }catch{/* Keep the CSS safe-area fallback without delaying the review. */}
}
export async function saveNativePhoto(id, data) {
  const api=await nativeApi(['writeTempFile','saveFile','setStorage'],9490);
  const temp=await api.writeTempFile({data});if(!temp?.filePath)throw new Error('照片暂时未能保存。');
  const saved=await api.saveFile({tempFilePath:temp.filePath});if(!saved?.savedFilePath)throw new Error('照片暂时未能保存。');
  await writeLocal('jiannian-image-'+id,JSON.stringify({path:saved.savedFilePath})); return saved.savedFilePath;
}
