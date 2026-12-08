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
