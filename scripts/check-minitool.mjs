import { readFile, writeFile } from 'node:fs/promises';
import { runInContext } from 'node:vm';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
const root=new URL('../minitool-dist/',import.meta.url);
const [html,app,qr]=await Promise.all(['index.html','app.js','qrcode.js'].map(name=>readFile(new URL(name,root),'utf8')));
assert.match(html,/<body class="in-minitool">/);
assert.doesNotMatch(html,/type="module"|<iframe|<object|<script(?![^>]*src)[^>]*>\s*\S/);
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const key='year-review-2026-questions-v2',legacyKey='jiannian-2026-v1',storage=new Map([[legacyKey,'OLD_RECORD_MUST_STAY']]);
async function instance(failingRead=false){
 const dom=new JSDOM(html,{url:'https://container.test/index.html#questions/personal/1',runScripts:'outside-only'}),w=dom.window,calls=[];
 for(const name of ['localStorage','sessionStorage','indexedDB'])Object.defineProperty(w,name,{configurable:true,get(){throw new Error('Forbidden web storage: '+name);}});
 w.fetch=()=>assert.fail('Network access forbidden');w.scrollTo=()=>{};
 w.xhs={launchOptions:{miniToolEnv:{buildVersion:9560001}},miniTool:{
  async getStorage({key}){calls.push('read');if(failingRead)throw new Error('Storage unavailable');return {errMsg:'getStorage:ok',data:storage.get(key)||''};},
  async setStorage({key,data}){calls.push('write');storage.set(key,data);return {errMsg:'setStorage:ok'};},
  async getWindowInfo(){return {windowHeight:844,safeArea:{top:24,bottom:810},menuButtons:{capsule:{bottom:62,width:110,height:32}}};}
 }};
 runInContext(qr,dom.getInternalVMContext());runInContext(app,dom.getInternalVMContext());for(let i=0;i<4;i++)await tick();
 const click=async selector=>{const el=w.document.querySelector(selector);assert.ok(el,selector);el.click();await tick();await tick();};
 const fill=async(selector,value)=>{const el=w.document.querySelector(selector);assert.ok(el,selector);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();};
 const route=async hash=>{w.history.pushState(null,'','#'+hash);w.dispatchEvent(new w.PopStateEvent('popstate'));await tick();};
 return {dom,w,calls,click,fill,route};
}
const first=await instance();
try{
 assert.ok(first.w.document.querySelector('[data-option="0"]'));
 assert.equal(first.w.document.documentElement.style.getPropertyValue('--native-header-top'),'70px');
 assert.equal(first.w.document.documentElement.style.getPropertyValue('--safe-area-inset-bottom'),'34px');
 await first.click('[data-option="0"]');await first.click('[data-q-action="next"]');
 await first.click('[data-option="0"]');
 await first.route('questions/personal/5');await first.click('[data-option="0"]');
 const saved=JSON.parse(storage.get(key));
 assert.equal(saved.drafts.personal.answers[5].selected[0],'很不满意');
 assert.equal(saved.drafts.personal.answers[1].selected[0],'工作或学习有变化');
 assert.equal(storage.get(legacyKey),'OLD_RECORD_MUST_STAY');
 await first.click('[data-q-action="home"]');assert.equal(first.w.document.querySelectorAll('.q-entry').length,3);assert.ok(first.w.document.querySelector('.q-album-shortcut'));await first.click('[data-mode="family"]');
 await first.click('[data-option="3"]');assert.equal(first.w.document.querySelector('[data-q-action="age"]'),null);
 await first.route('questions/family/7');assert.match(first.w.document.querySelector('h1').textContent,/确实收到过/);
 await first.click('[data-option="0"]');assert.equal(JSON.parse(storage.get(key)).drafts.family.age,undefined);assert.equal(JSON.parse(storage.get(key)).schemaVersion,2);
}finally{first.dom.window.close();}
const reopened=await instance();
try{assert.equal(reopened.w.document.querySelector('[data-option="0"]').getAttribute('aria-checked'),'true');}
finally{reopened.dom.window.close();}
const beforeFailure=storage.get(key),failed=await instance(true);
try{
 await failed.click('[data-option="1"]');
 assert.equal(storage.get(key),beforeFailure);assert.ok(!failed.calls.includes('write'));
 assert.match(failed.w.document.querySelector('#save-state').textContent,/未保存/);
}finally{failed.dom.window.close();}
const delayed=await instance(),pending=[];
try{
 await delayed.route('questions/personal/11');
 delayed.w.xhs.miniTool.setStorage=({key,data})=>new Promise(resolve=>pending.push(()=>{storage.set(key,data);resolve({errMsg:'setStorage:ok'});}));
 await delayed.fill('#q-note','第一版输入');await delayed.fill('#q-note','最新一版输入');
 assert.equal(pending.length,1);pending.shift()();await tick();await tick();
 assert.match(delayed.w.document.querySelector('#save-state').textContent,/正在保存/);
 assert.equal(pending.length,1);pending.shift()();await tick();await tick();
 assert.match(delayed.w.document.querySelector('#save-state').textContent,/已保存/);
 assert.equal(JSON.parse(storage.get(key)).drafts.personal.answers[11].note,'最新一版输入');
}finally{while(pending.length)pending.shift()();delayed.dom.window.close();}
const zip=await readFile(new URL('../output/我的2026年终总结-小红书小工具.zip',import.meta.url));
await writeFile(new URL('../output/小工具-接口契约自检.json',import.meta.url),JSON.stringify({
 status:'passed',kind:'SDK contract doubles only',zipSha256:createHash('sha256').update(zip).digest('hex'),
 checks:['classic-script questionnaire boot','native-only storage','logical capsule and bottom insets','directory navigation and three-mode choice persistence','lowest satisfaction retained as one rather than missing','whole-year family review without target or age','legacy data unchanged','reopen recovery','read failure never overwrites records','newest input waits for its own confirmation'],
 platformSimulator:'not_run',androidDevice:'not_run',iosDevice:'not_run'
},null,2)+'\n');
console.log('PASS: compiled questionnaire SDK contract checks (not platform/device verification).');
