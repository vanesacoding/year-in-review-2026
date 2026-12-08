import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnnualDraft, normalizeAnnualDraft, makeAnnualStory, annualTitle } from '../annual-story.mjs';
const photo='data:image/jpeg;base64,YWJj';
test('monthly stories preserve chronology and omit empty months without inventing memories',()=>{
  const d=createAnnualDraft();d.months[11].caption='十二月的故事';d.months[1].caption='二月的故事';
  const s=makeAnnualStory({...d,months:[...d.months].reverse()});
  assert.deepEqual(s.months.map(m=>m.month),[2,12]);assert.deepEqual(s.months.map(m=>m.caption),['二月的故事','十二月的故事']);
});
test('one photo or one story is enough; a completely empty year cannot generate a personal story',()=>{
  const d=createAnnualDraft();assert.throws(()=>makeAnnualStory(d),/先选一个月份/);
  d.months[3].image=photo;assert.equal(makeAnnualStory(d).months[0].caption,'');
  d.months[3].image='';d.months[6].caption='  一件小事  ';assert.equal(makeAnnualStory(d).months.length,1);
});
test('old highlights stay in an undated inbox so migration never invents capture months',()=>{
  const old={version:1,name:'小林',title:'我原来的故事',highlights:[{caption:'旧照片',image:photo},{caption:'旧文字',image:''}],note:'谢谢陪伴'};
  const d=normalizeAnnualDraft(old);assert.equal(d.months.filter(m=>m.image||m.caption).length,0);
  assert.equal(d.inbox.length,2);assert.equal(d.inbox[0].image,photo);assert.equal(d.title,old.title);assert.equal(d.reflections.thanks,old.note);
  assert.deepEqual(old.highlights[0],{caption:'旧照片',image:photo});
});
test('unsupported months, duplicates and unrelated private fields cannot enter exported stories',()=>{
  const s=makeAnnualStory({version:2,privateScores:[1,2],rain:'私密经历',months:[{month:0,caption:'错误月份'},{month:4,caption:'保留'},{month:4,caption:'重复'},{month:13,caption:'错误月份'},{month:'5',caption:'字符串月份'}]});
  assert.deepEqual(s.months.map(m=>m.month),[4]);assert.equal(s.months[0].caption,'保留');assert.equal(s.rain,undefined);assert.equal(s.privateScores,undefined);assert.equal(s.inbox,undefined);
});
test('only bounded local JPEG data is accepted and remote images never load from an imported backup',()=>{
  const d=normalizeAnnualDraft({version:2,months:[{month:1,image:'https://example.com/private.jpg',caption:'文字保留'},{month:2,image:'data:image/svg+xml,<svg onload="alert(1)"/>'},{month:3,image:'data:image/jpeg;base64,'+'A'.repeat(600000)},{month:4,image:photo}]});
  assert.equal(d.months[0].image,'');assert.equal(d.months[0].caption,'文字保留');assert.equal(d.months[1].image,'');assert.equal(d.months[2].image,'');assert.equal(d.months[3].image,photo);
});
test('a twelve-month backup round trip retains all photos and the three closing reflections',()=>{
  const d=createAnnualDraft();d.months.forEach((m,i)=>{m.image=photo;m.caption=`第${i+1}月的故事`;});d.reflections={change:'慢慢接纳自己',thanks:'谢谢朋友',next:'每周散步'};
  const restored=normalizeAnnualDraft(JSON.parse(JSON.stringify(d)));const s=makeAnnualStory(restored);
  assert.equal(s.months.length,12);assert.equal(s.months[11].image,photo);assert.deepEqual(s.reflections,d.reflections);
});
test('cover defaults use only chosen words and enforce bounded editable fields',()=>{
  const d=normalizeAnnualDraft({name:'名'.repeat(30),title:'题'.repeat(50),keywords:['探索','探索','慢慢来','家人','过量'],theme:'invalid'});
  assert.equal(d.name.length,20);assert.equal(d.title.length,40);assert.deepEqual(d.keywords,['探索','慢慢来','家人']);assert.equal(d.theme,'sunset');
  assert.equal(annualTitle({...d,title:''}),'这一年，探索、慢慢来、家人。');
});
