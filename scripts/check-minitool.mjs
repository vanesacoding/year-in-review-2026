import { readFile, writeFile } from 'node:fs/promises';
import { runInContext } from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

// Executes the real classic-script artifact against SDK contract doubles.
// This does not simulate a platform client, its permission UI, layout or album.
const root=new URL('../minitool-dist/',import.meta.url);
const [html,app,qr]=await Promise.all(['index.html','app.js','qrcode.js'].map(name=>readFile(new URL(name,root),'utf8')));
assert.match(html,/<body class="in-minitool">/);
assert.doesNotMatch(html,/type="module"|<iframe|<object|<script(?![^>]*src)[^>]*>\s*\S/);
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const key='jiannian-2026-v1',storage=new Map();
async function instance(failingRead=false){
  const dom=new JSDOM(html,{url:'https://container.test/index.html#review/1',runScripts:'outside-only'}),w=dom.window,calls=[];
  for(const name of ['localStorage','sessionStorage','indexedDB'])Object.defineProperty(w,name,{configurable:true,get(){throw new Error('Forbidden web storage: '+name);}});
  w.fetch=()=>assert.fail('Network access forbidden');w.scrollTo=()=>{};w.CSS={escape:value=>String(value).replace(/[^a-zA-Z0-9_-]/g,'\\$&')};
  w.xhs={launchOptions:{miniToolEnv:{buildVersion:9560001}},miniTool:{
    async getStorage({key}){calls.push('read');if(failingRead)throw new Error('Storage unavailable');return {errMsg:'getStorage:ok',data:storage.get(key)||''};},
    async setStorage({key,data}){calls.push('write');storage.set(key,data);return {errMsg:'setStorage:ok'};},
    async getWindowInfo(){return {windowHeight:844,safeArea:{top:24,bottom:810},menuButtons:{capsule:{bottom:62,width:110,height:32}}};}
  }};
  runInContext(qr,dom.getInternalVMContext());runInContext(app,dom.getInternalVMContext());await tick();await tick();
  const click=async selector=>{const el=w.document.querySelector(selector);assert.ok(el,selector);el.click();await tick();};
  const fill=async(selector,value)=>{const el=w.document.querySelector(selector);assert.ok(el,selector);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();};
  return {dom,w,calls,click,fill};
}
const first=await instance();
try{
  assert.ok(first.w.document.querySelector('[data-archive-input="moments.0.text"]'));
  assert.equal(first.w.document.documentElement.style.getPropertyValue('--native-header-top'),'70px');
  assert.equal(first.w.document.documentElement.style.getPropertyValue('--safe-area-inset-bottom'),'34px');
  first.w.document.querySelectorAll('[data-action="backup"],[data-action="import"]').forEach(el=>assert.ok(el.hidden));
  await first.fill('[data-archive-input="moments.0.text"]','SDK契约检查：留住一个普通的好日子。');
  await first.click('[data-action="memory-keep"]');await first.click('[data-mark="done"]');await first.click('[data-action="next"]');
  await first.click('[data-action="score"][data-value="0"]');await first.click('[data-action="importance"][data-value="3"]');
  const saved=JSON.parse(storage.get(key));
  assert.equal(saved.ratings.body.satisfaction,0);assert.deepEqual(saved.archive.moments[0].marks,['done']);
  assert.equal(saved.journeyVersion,2);assert.ok(first.calls.includes('write'));
}finally{first.dom.window.close();}

const reopened=await instance();
try{assert.equal(reopened.w.document.querySelector('[data-archive-input="moments.0.text"]').value,'SDK契约检查：留住一个普通的好日子。');}
finally{reopened.dom.window.close();}
const beforeFailure=storage.get(key),failed=await instance(true);
try{
  await failed.fill('[data-archive-input="moments.0.text"]','这次输入不能覆盖读取失败的旧记录。');
  assert.equal(storage.get(key),beforeFailure);assert.ok(!failed.calls.includes('write'));
  assert.match(failed.w.document.querySelector('#save-state').textContent,/未保存/);
}finally{failed.dom.window.close();}
// An earlier write must not advertise success while newer input is still queued.
const delayed=await instance(),pending=[];
try{
  delayed.w.xhs.miniTool.setStorage=({key,data})=>new Promise(resolve=>pending.push(()=>{storage.set(key,data);resolve({errMsg:'setStorage:ok'});}));
  await delayed.fill('[data-archive-input="moments.0.text"]','第一版输入');
  await delayed.fill('[data-archive-input="moments.0.text"]','最新一版输入');
  assert.equal(pending.length,1);pending.shift()();await tick();await tick();
  assert.match(delayed.w.document.querySelector('#save-state').textContent,/正在保存/);
  assert.equal(pending.length,1);pending.shift()();await tick();await tick();
  assert.match(delayed.w.document.querySelector('#save-state').textContent,/已自动保存/);
  assert.equal(JSON.parse(storage.get(key)).archive.moments[0].text,'最新一版输入');
}finally{while(pending.length)pending.shift()();delayed.dom.window.close();}
const zip=await readFile(new URL('../output/见年-2026-小红书小工具.zip',import.meta.url));
await writeFile(new URL('../output/小工具-接口契约自检.json',import.meta.url),JSON.stringify({
  status:'passed',kind:'SDK contract doubles only',zipSha256:createHash('sha256').update(zip).digest('hex'),
  checks:['classic script boot','native-only storage','hidden web import and backup','logical capsule and bottom insets','memory and achievement persistence','zero score retained','reopen recovery','read failure cannot overwrite records','latest input waits for its own write confirmation'],
  platformSimulator:'not_run',androidDevice:'not_run',iosDevice:'not_run'
},null,2)+'\n');
console.log('PASS: compiled mini-tool SDK contract smoke checks (not platform/device verification).');
