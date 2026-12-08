import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, normalizeState, hasInput, buildReport, exampleState } from '../core.mjs';
import { normalizeArchive, archiveFacts, metricResult } from '../archive-data.mjs';
import { defaultShareOptions, planArchivePages, shareCaption } from '../archive-canvas.mjs';
import { createCardDraft } from '../review-card.mjs';
import { crc32, zipImages } from '../zip.mjs';

test('old saved reviews keep all their original answers and gain an empty optional archive',()=>{
 const s=exampleState();delete s.archive;const loaded=normalizeState(s);assert.equal(loaded.bright.text,s.bright.text);assert.deepEqual(loaded.ratings,s.ratings);assert.equal(loaded.archive.moments.length,0);assert.deepEqual(normalizeState(loaded),loaded);
});
test('a photo or short memory can start the review without a personality or invented monthly history',()=>{
 const s=createState();assert.equal(hasInput(s),false);s.archive.moments=[{id:'one',month:null,text:'陪妈妈散了会儿步',tag:'值得记住',share:true}];const r=buildReport(s);assert.equal(r.empty,false);assert.equal(r.facts.moments.length,1);assert.equal(r.facts.moments[0].month,null);assert.equal(r.facts.firsts.length,0);assert.equal(r.facts.role,'');assert.equal(r.scoredCount,0);
});
test('blank slots are omitted, undated moments follow dated ones, and private firsts stay private',()=>{
 const s=createState();s.archive=normalizeArchive({moments:[{id:'empty',month:2},{id:'secret',month:4,text:'PRIVATE_FIRST',tag:'第一次',share:false},{id:'undated',text:'不记得月份的午后'},{id:'march',month:3,text:'散步'}]});const before=JSON.stringify(s);assert.deepEqual(archiveFacts(s,true).moments.map(m=>m.id),['march','undated']);assert.equal(archiveFacts(s,true).firsts.length,0);assert.equal(archiveFacts(s).firsts.length,1);assert.equal(JSON.stringify(s),before);
});
test('numeric translations use only entered data, preserve zero and never divide by a zero plan',()=>{
 assert.equal(metricResult({kind:'move',amount:null,target:null}),null);assert.equal(metricResult({kind:'move',amount:36,target:null}).conversion,'平均每个月 3 次');assert.match(metricResult({kind:'move',amount:39,target:44}).conversion,/89%/);assert.equal(metricResult({kind:'move',amount:0,target:0}).conversion,'平均每个月 0 次');assert.equal(metricResult({kind:'move',amount:-1,target:4}),null);assert.equal(metricResult({kind:'unknown',amount:4,target:null}),null);
});
test('sharing choices apply to the gallery and note caption; scores need an explicit opt-in',()=>{
 const s=exampleState(),o=defaultShareOptions();assert.ok(!planArchivePages(s,o).some(p=>p.kind==='map'));
 Object.assign(o,{moments:false,firsts:false,numbers:false,changes:false,next:false});const pages=planArchivePages(s,o);assert.deepEqual(pages.map(p=>p.kind),['cover','invite']);const caption=shareCaption(s,o,createCardDraft(s));assert.ok(!caption.includes(s.archive.shifts[0].before));assert.ok(!caption.includes('4 个瞬间'));assert.ok(!caption.includes('健康、在场'));
 o.map=true;assert.ok(planArchivePages(s,o).some(p=>p.kind==='map'));
});
test('page count adapts to actual entries rather than requiring twelve months or twelve firsts',()=>{
 const s=createState();s.weather=['平淡'];const o=defaultShareOptions();assert.deepEqual(planArchivePages(s,o).map(p=>p.kind),['cover','invite']);s.archive.moments=Array.from({length:12},(_,i)=>({id:'m-'+i,month:i+1,text:'记住这一天 '+i,tag:'第一次',share:true}));const pages=planArchivePages(s,o);assert.equal(pages.filter(p=>p.kind==='moments').length,3);assert.equal(pages.filter(p=>p.kind==='firsts').length,2);assert.ok(pages.length<=18);
});
test('reflection advice quotes the user’s changed belief and does not turn it into a personality label',()=>{
 const s=createState();s.archive.shifts=[{before:'要准备完美才能开口',after:'先说一句也很好'}];const r=buildReport(s);assert.match(r.insights[0].evidence,/先说一句也很好/);assert.ok(r.insights[0].body.includes('这周'));assert.equal(r.facts.role,'');
});
test('imported archives cannot load remote photos or exceed bounded fields and lists',()=>{
 const a=normalizeArchive({nickname:'名'.repeat(100),moments:Array.from({length:30},()=>({id:'repeat',month:99,text:'记'.repeat(200),photo:'https://private.example/photo.jpg',demo:'https://evil.example',share:true})),metrics:[{kind:'move',amount:Infinity}],nextWords:['自由','自由','unknown']});assert.equal(a.nickname.length,12);assert.equal(a.moments.length,12);assert.equal(new Set(a.moments.map(m=>m.id)).size,12);assert.equal(a.moments[0].text.length,160);assert.equal(a.moments[0].photo,'');assert.equal(a.moments[0].demo,'');assert.equal(a.moments[0].month,null);assert.equal(a.metrics[0].amount,null);assert.deepEqual(a.nextWords,['自由']);
});
test('the offline image ZIP preserves UTF-8 names, binary bytes and CRC checksums',async()=>{
 const bytes=new Uint8Array([0,1,2,254,255]);const zip=await zipImages([{name:'01-年度封面.png',blob:new Blob([bytes])}]);const raw=new Uint8Array(await zip.arrayBuffer()),v=new DataView(raw.buffer);assert.equal(v.getUint32(0,true),0x04034b50);assert.equal(v.getUint16(12,true),0x21);const n=v.getUint16(26,true);assert.equal(new TextDecoder().decode(raw.slice(30,30+n)),'01-年度封面.png');assert.deepEqual(raw.slice(30+n,30+n+5),bytes);assert.equal(v.getUint32(14,true),crc32(bytes));assert.equal(v.getUint32(raw.length-22,true),0x06054b50);
});
