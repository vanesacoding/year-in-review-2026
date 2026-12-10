import test from 'node:test';
import assert from 'node:assert/strict';

test('native storage treats an iOS empty cache as empty and never falls back on read failure',async()=>{
 let browserCalls=0;globalThis.localStorage={getItem(){browserCalls++;throw new Error('Browser fallback forbidden');},setItem(){browserCalls++;}};
 globalThis.window={xhs:{launchOptions:{miniToolEnv:{buildVersion:9462004}},miniTool:{async getStorage(){return {data:''};}}}};
 const p=await import('../platform.mjs?storage-contract');assert.equal(await p.readLocal('new-key'),null);
 window.xhs.miniTool.getStorage=async()=>{throw new Error('READ_FAILED');};await assert.rejects(p.readLocal('existing-key'),/READ_FAILED/);assert.equal(browserCalls,0);delete globalThis.window;delete globalThis.localStorage;
});
test('native writes remain ordered and unavailable or unknown client versions cannot use browser storage',async()=>{
 let browserCalls=0;globalThis.localStorage={setItem(){browserCalls++;}};const writes=[];
 globalThis.window={xhs:{launchOptions:{miniToolEnv:{buildVersion:9462004}},miniTool:{async setStorage({data}){await new Promise(r=>setTimeout(r,data==='old'?10:0));writes.push(data);return {errMsg:'setStorage:ok'};}}}};
 const p=await import('../platform.mjs?write-contract');await Promise.all([p.writeLocal('one','old'),p.writeLocal('one','new')]);assert.deepEqual(writes,['old','new']);
 window.xhs.launchOptions.miniToolEnv.buildVersion='unknown';await assert.rejects(p.writeLocal('one','bad'));assert.equal(browserCalls,0);assert.deepEqual(writes,['old','new']);delete globalThis.window;delete globalThis.localStorage;
});

function imageReader(){
 globalThis.FileReader=class{
  readAsDataURL(blob){blob.arrayBuffer().then(buffer=>{this.result='data:'+blob.type+';base64,'+Buffer.from(buffer).toString('base64');this.onload();},()=>this.onerror());}
 };
}
function nativeWindow(version,methods){
 globalThis.window={xhs:{launchOptions:{miniToolEnv:{buildVersion:version}},miniTool:methods}};
}
const imageBlob=()=>new Blob(['contract-fixture'],{type:'image/png'});

test('posting a note sends the prepared local image, Unicode title and body to the editable native publisher',async t=>{
 imageReader();const calls=[];nativeWindow(9560001,{async writeTempFile({data}){assert.match(data,/^data:image\/png;base64,/);calls.push('temp');return {filePath:'xhsfile://annual-card.png'};},async postNote(payload){calls.push(payload);return {errMsg:'postNote:ok'};}});t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?note-payload');assert.equal(await p.postImages([imageBlob()],'🐻'.repeat(21),'年'.repeat(1001)),'complete');assert.deepEqual(calls,['temp',{title:'🐻'.repeat(20),content:'年'.repeat(1000),pageType:'photo_publish',mediaInfo:{image_resources:[{url:'xhsfile://annual-card.png'}]}}]);
});
test('a failed temporary file or unconfirmed native response cannot report a successful note',async t=>{
 imageReader();let path='',posts=0;nativeWindow(9560001,{async writeTempFile(){return {filePath:path};},async postNote(){posts++;return undefined;}});t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?note-failures');await assert.rejects(p.postImages([imageBlob()],'标题','正文'),/卡片暂时/);assert.equal(posts,0);path='xhsfile://annual.png';await assert.rejects(p.postImages([imageBlob()],'标题','正文'),/确认分享/);await assert.rejects(p.postImages([],'标题','正文'),/1到18/);
 window.xhs.miniTool.postNote=async()=>({errMsg:'postNote:fail denied'});await assert.rejects(p.postImages([imageBlob()],'标题','正文'),/没能打开/);
});
test('cancelling the native note preserves a distinct outcome without retrying or saving to the album',async t=>{
 imageReader();let calls=0;nativeWindow(9560001,{async writeTempFile(){return {filePath:'xhsfile://annual.png'};},async postNote(){calls++;throw {errMsg:'postNote:fail user cancel'};},async saveMediaToPhotosAlbum(){assert.fail('Sharing must not save implicitly');}});t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?note-cancel');assert.equal(await p.postImages([imageBlob()],'标题','正文'),'cancelled');assert.equal(calls,1);
});
test('tool sharing uses only the documented card type and respects minimum version and rejected responses',async t=>{
 const calls=[];nativeWindow(9530001,{async share(payload){calls.push(payload);return {errMsg:'share:ok'};}});t.after(()=>delete globalThis.window);const p=await import('../platform.mjs?tool-card-share');await p.shareTool();assert.deepEqual(calls,[{type:'card'}]);
 window.xhs.launchOptions.miniToolEnv.buildVersion=9520001;await assert.rejects(p.shareTool(),/升级/);assert.equal(calls.length,1);window.xhs.launchOptions.miniToolEnv.buildVersion=9530001;window.xhs.miniTool.share=async()=>{throw {errCode:15502};};await assert.rejects(p.shareTool(),/全屏页/);
});

test('new clients save exactly one long image through the unified API and confirm its per-item result',async t=>{
 imageReader();const calls=[];
 nativeWindow(9560001,{
  async writeTempFile({data}){assert.match(data,/^data:image\/png;base64,/);calls.push('temp');return {filePath:'xhsfile://temp-long.png'};},
  async saveMediaToPhotosAlbum(args){calls.push(args);return {errMsg:'saveMediaToPhotosAlbum:ok',results:[{index:0,errCode:0,errMsg:'ok'}]};},
  async saveImageToPhotosAlbum(){throw new Error('Legacy API must not be called');}
 });
 t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?unified-save');
 assert.equal(await p.saveImage(imageBlob(),'long.png',()=>assert.fail('Browser download forbidden')),'album');
 assert.deepEqual(calls,['temp',{items:[{type:'image',filePath:'xhsfile://temp-long.png'}]}]);
});

test('a unified top-level ok cannot disguise an image failure or a missing result',async t=>{
 imageReader();let results=[{index:0,errCode:15101}],legacy=0;
 nativeWindow(9560001,{
  async writeTempFile(){return {filePath:'xhsfile://temp-long.png'};},
  async saveMediaToPhotosAlbum(){return {errMsg:'saveMediaToPhotosAlbum:ok',results};},
  async saveImageToPhotosAlbum(){legacy++;}
 });
 t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?unified-failures');
 for(const value of [[{index:0,errCode:15101}],[],undefined,[{index:1,errCode:0}]]){
  results=value;await assert.rejects(p.saveImage(imageBlob(),'long.png',()=>assert.fail()),/还没保存成功/);
 }
 window.xhs.miniTool.saveMediaToPhotosAlbum=async()=>{throw {errCode:20001,errMsg:'saveMediaToPhotosAlbum:fail permission denied'};};
 await assert.rejects(p.saveImage(imageBlob(),'long.png',()=>assert.fail()),/相册权限/);
 assert.equal(legacy,0);
});

test('only a known older client uses the existing image API and it must confirm saving',async t=>{
 imageReader();let result={errMsg:'saveImageToPhotosAlbum:ok'},count=0;
 nativeWindow(9553001,{
  async writeTempFile(){return {filePath:'xhsfile://temp-long.png'};},
  async saveImageToPhotosAlbum({filePath}){assert.equal(filePath,'xhsfile://temp-long.png');count++;return result;}
 });
 t.after(()=>{delete globalThis.window;delete globalThis.FileReader;});
 const p=await import('../platform.mjs?legacy-save');
 assert.equal(await p.saveImage(imageBlob(),'long.png',()=>assert.fail()),'album');
 result=undefined;await assert.rejects(p.saveImage(imageBlob(),'long.png',()=>assert.fail()),/保存未确认/);
 assert.equal(count,2);
});

test('unknown versions or a missing new method never fall back to old saving or web downloads',async t=>{
 let calls=0;const methods={async writeTempFile(){calls++;},async saveImageToPhotosAlbum(){calls++;}};
 nativeWindow('unknown',methods);
 t.after(()=>delete globalThis.window);
 const p=await import('../platform.mjs?save-version-guard');
 await assert.rejects(p.saveImage(imageBlob(),'long.png',()=>assert.fail()),/确认小红书版本/);
 window.xhs.launchOptions.miniToolEnv.buildVersion=9560001;
 await assert.rejects(p.saveImage(imageBlob(),'long.png',()=>assert.fail()),/当前环境暂不支持/);
 assert.equal(calls,0);
});

test('a malformed synchronous launch value can recover through documented asynchronous launch options',async t=>{
 nativeWindow('unknown',{async getLaunchOptions(){return {miniToolEnv:{buildVersion:9560001}};},async getStorage(){return {data:''};}});
 t.after(()=>delete globalThis.window);
 const p=await import('../platform.mjs?launch-version-recovery');assert.equal(await p.readLocal('review'),null);
});

test('capsule avoidance uses logical rectangles once and supplies the bottom safe area',async t=>{
 const values={};globalThis.document={documentElement:{style:{setProperty:(name,value)=>values[name]=value}}};
 nativeWindow(9550001,{async getWindowInfo(){return {pixelRatio:3,statusBarHeight:22,windowHeight:844,safeArea:{top:24,bottom:810},menuButtons:{capsule:{bottom:62,width:110,height:32},back:null,me:null,share:null}};}});
 t.after(()=>{delete globalThis.window;delete globalThis.document;});
 const p=await import('../platform.mjs?native-safe-area');await p.adaptNativeInsets();
 assert.equal(values['--native-header-top'],'70px');assert.equal(values['--safe-area-inset-bottom'],'34px');
});

test('photo records retain only a confirmed persistent file handle, and a file failure cannot write a temporary reference',async t=>{
 const writes=[];
 nativeWindow(9490001,{
  async writeTempFile(){return {filePath:'xhsfile://tmp/photo.jpg'};},
  async saveFile({tempFilePath}){assert.equal(tempFilePath,'xhsfile://tmp/photo.jpg');return {savedFilePath:'xhsfile://usr/photo.jpg'};},
  async setStorage(args){writes.push(args);return {errMsg:'setStorage:ok'};}
 });
 t.after(()=>delete globalThis.window);
 const p=await import('../platform.mjs?persistent-photo');
 assert.equal(await p.saveNativePhoto('photo-test','data:image/jpeg;base64,AA=='),'xhsfile://usr/photo.jpg');
 assert.deepEqual(writes,[{key:'jiannian-image-photo-test',data:JSON.stringify({path:'xhsfile://usr/photo.jpg'})}]);
 window.xhs.miniTool.saveFile=async()=>{throw new Error('SAVE_FILE_FAILED');};
 await assert.rejects(p.saveNativePhoto('photo-failed','data:image/jpeg;base64,AA=='),/SAVE_FILE_FAILED/);
 assert.equal(writes.length,1);
});
