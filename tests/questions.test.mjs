import test from 'node:test';
import assert from 'node:assert/strict';
import { BANKS, MODES, blankJournal, blankDraft, normalizeJournal, questionAt, answerAt, toggleAnswer, setResponse, inactiveQuestion, nextPosition, progress, buildYearResult, changeFamily, restoreFamily, exampleDraft, normalizeDraft } from '../question-model.mjs';
import { renderQuestion, renderResult, renderLanding } from '../question-views.mjs';
import { imageContent } from '../question-image.mjs';
const put=(d,n,...selected)=>{d.answers[n]={status:'answered',selected,note:''};return d;};

test('all three modes contain 20 questions and all four child branches replace the same numbers',()=>{
 for(const mode of MODES){assert.equal(BANKS[mode].questions.length,20);assert.deepEqual(BANKS[mode].questions.map(q=>q.number),Array.from({length:20},(_,i)=>i+1));}
 for(const age of ['0—2岁','3—5岁','6—11岁','12—17岁']){const d=put(blankDraft(),1,'孩子');d.age=age;const qs=Array.from({length:20},(_,i)=>questionAt('family',d,i+1));assert.equal(new Set(qs.map(q=>q.id)).size,20);assert.match(qs[6].title,/其他成年人/);assert.match(qs[8].title,/照顾负担/);assert.match(qs[12].title,/休息/);}
 const unknown=put(blankDraft(),1,'孩子');assert.equal(inactiveQuestion('family',unknown,3),true);assert.match(questionAt('family',unknown,7).title,/其他成年人/);
});
test('multi-select caps and exclusive none answers work without treating unknown as a score',()=>{
 const d=blankDraft();const values=BANKS.personal.questions[1].options;assert.equal(toggleAnswer('personal',d,2,values[0]),true);assert.equal(toggleAnswer('personal',d,2,values[1]),true);assert.equal(toggleAnswer('personal',d,2,values[2]),false);toggleAnswer('personal',d,2,'暂时想不起');assert.deepEqual(answerAt('personal',d,2).selected,['暂时想不起']);toggleAnswer('personal',d,2,values[3]);assert.deepEqual(answerAt('personal',d,2).selected,[values[3]]);
 put(d,5,'很不满意');assert.equal(buildYearResult('personal',d).ratings[0].value,1);assert.equal(buildYearResult('personal',d).ratings[1].value,null);setResponse(d,5,'unsure');assert.equal(buildYearResult('personal',d).ratings[0].value,null);
});
test('conditional answers remain in a draft but cannot enter reports while their questions are inactive',()=>{
 const d=blankDraft();put(d,12,'没有明显的难事');put(d,13,'调整原来的计划');assert.equal(inactiveQuestion('personal',d,13),true);assert.equal(answerAt('personal',d,13),null);assert.equal(nextPosition('personal',d,12),14);
 put(d,12,'工作或学习上的事');assert.equal(answerAt('personal',d,13).selected[0],'调整原来的计划');
 for(const mode of ['friends','family']){const x=blankDraft();put(x,17,'这次只想留存回忆');put(x,18,mode==='friends'?'邀请一次吃饭或散步':'邀请一次轻松相处');put(x,19,'下次联系时');assert.equal(inactiveQuestion(mode,x,18),true);assert.equal(inactiveQuestion(mode,x,19),true);assert.equal(buildYearResult(mode,x).plan,'');}
});
test('personal action choices follow the chosen domain, not the lowest score or a previous domain',()=>{
 const d=blankDraft();put(d,5,'很不满意');put(d,17,'兴趣探索');put(d,19,'试十分钟感兴趣的事');assert.equal(buildYearResult('personal',d).plan,'试十分钟感兴趣的事');put(d,17,'自主时间');assert.equal(buildYearResult('personal',d).plan,'');assert.ok(questionAt('personal',d,19).options.includes('为自己留十分钟'));
 put(d,19,'暂时不行动');assert.equal(inactiveQuestion('personal',d,20),true);
});
test('family role changes are reversible and cannot transfer another person’s answers even after skipping the role question',()=>{
 const j=blankJournal();changeFamily(j,'妈妈');put(j.drafts.family,4,'普通的一顿饭');j.drafts.family.answers[4].note='给妈妈的记忆';setResponse(j.drafts.family,1,'private');changeFamily(j,'伴侣');assert.equal(j.drafts.family.answers[4],undefined);assert.equal(j.previousFamily.answers[4].note,'给妈妈的记忆');restoreFamily(j);assert.equal(j.drafts.family.answers[4].note,'给妈妈的记忆');assert.equal(j.drafts.family.target,'妈妈');
 const restored=normalizeJournal(JSON.parse(JSON.stringify(j)));assert.equal(restored.previousFamily.target,'伴侣');
});
test('unknown schemas are rejected and imported answers are bounded and validated against allowed options',()=>{
 assert.throws(()=>normalizeJournal({schemaVersion:999}));const d=normalizeDraft('personal',{position:80,answers:{5:{status:'answered',selected:['not a rating'],note:''},11:{status:'answered',selected:['完成过一件在意的事'],note:'字'.repeat(500)}}});assert.equal(d.position,20);assert.equal(answerAt('personal',d,5),null);assert.equal(d.answers[11].note.length,120);
});
test('more than two family targets keep their own drafts and skipped identity cannot turn an infant template into an adult one',()=>{
 const j=blankJournal();for(const role of ['妈妈','爸爸','伴侣']){changeFamily(j,role);put(j.drafts.family,4,'普通的一顿饭');j.drafts.family.answers[4].note=role+'的记忆';}
 const saved=normalizeJournal(JSON.parse(JSON.stringify(j)));changeFamily(saved,'妈妈');assert.equal(saved.drafts.family.answers[4].note,'妈妈的记忆');changeFamily(saved,'爸爸');assert.equal(saved.drafts.family.answers[4].note,'爸爸的记忆');
 changeFamily(saved,'孩子');saved.drafts.family.age='0—2岁';setResponse(saved.drafts.family,1,'private');assert.match(questionAt('family',saved.drafts.family,7).title,/其他成年人/);
});
test('future wishes cannot fabricate a past keyword, achievements, support or reciprocal agreements',()=>{
 for(const mode of MODES){const d=blankDraft();put(d,17,mode==='personal'?'兴趣探索':mode==='family'?'更清楚地表达需要':'找机会多相处一点');put(d,18,mode==='personal'?'多一点乐趣':mode==='family'?'邀请一次轻松相处':'邀请一次吃饭或散步');const r=buildYearResult(mode,d);assert.equal(r.keyword,'');assert.equal(r.evidence.length,0);assert.equal(r.sections.some(s=>s.id==='honor'),false);assert.doesNotMatch(r.summary,/已经约好|互相理解|取得成功/);}
});
test('example reports use at least two answered question sources and preserve mixed feelings',()=>{
 for(const mode of MODES){const d=exampleDraft(mode),r=buildYearResult(mode,d);assert.ok(r.keyword);assert.ok(r.evidence.length>=2);assert.ok(r.evidence.every(e=>answerAt(mode,d,e.number)));}
 assert.match(buildYearResult('personal',exampleDraft()).summary,/疲惫/);
});
test('public relationship content excludes boundary concerns, difficulties and raw ratings by default',()=>{
 const d=exampleDraft('family');put(d,11,'交流容易卡住');put(d,13,'想表达，但担心后果');put(d,15,'让我能够安心说“不”');d.answers[15].note='PRIVATE_DETAIL';const privateResult=buildYearResult('family',d),publicResult=imageContent('family',d);assert.match(JSON.stringify(privateResult),/PRIVATE_DETAIL/);assert.doesNotMatch(JSON.stringify(publicResult),/PRIVATE_DETAIL|担心后果|交流容易卡住/);assert.equal(publicResult.evidence.length,0);assert.equal(publicResult.ratings.length,0);assert.ok(!questionAt('family',d,18).options.includes('邀请一次轻松相处'));assert.ok(questionAt('family',d,18).options.includes('先寻找可信赖的支持'));toggleAnswer('family',d,18,'先寻找可信赖的支持');assert.equal(normalizeDraft('family',d).answers[18].selected[0],'先寻找可信赖的支持');
});
test('a cherished quality cannot overrule an explicitly uncomfortable friendship, and share-copy editing starts from safe text',()=>{
 const f=blankDraft();put(f,6,'很不自在');put(f,10,'轻松自在');put(f,13,'觉得合适');assert.notEqual(buildYearResult('friends',f).keyword,'自在');
 const d=exampleDraft('family');put(d,7,'很少');const html=renderResult('family',d),textarea=html.match(/data-q-input="summary">([\s\S]*?)<\/textarea>/)?.[1];assert.ok(textarea);assert.doesNotMatch(textarea,/并不总能感到被认真对待/);assert.match(buildYearResult('family',d).summary,/并不总能感到被认真对待/);
});
test('child no-new-promise answers skip the timing question and never ask children to support adult emotions',()=>{
 for(const age of ['0—2岁','3—5岁','6—11岁','12—17岁']){const d=put(blankDraft(),1,'孩子');d.age=age;put(d,7,'很少');put(d,11,questionAt('family',d,11).options[0]);put(d,18,'暂时不增加新约定');assert.equal(inactiveQuestion('family',d,19),true);assert.equal(buildYearResult('family',d).plan,'');assert.match(buildYearResult('family',d).advice,/成年人|支持/);}
});
test('blank and all-skipped states do not generate a personal result or a fake keyword',()=>{
 for(const mode of MODES){const d=blankDraft();for(let n=1;n<=20;n++)setResponse(d,n,'skipped');assert.equal(buildYearResult(mode,d).empty,true);assert.equal(progress(mode,d).answered,0);assert.doesNotMatch(renderResult(mode,d),/生成我的回顾长图/);}
});
test('views escape user text and display one question rather than a long required form',()=>{
 const d=exampleDraft();d.answers[11].note='<img src=x onerror=alert(1)>';const html=renderQuestion('personal',d,11);assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x/);assert.equal((html.match(/<textarea/g)||[]).length,1);assert.match(html,/maxlength="120"/);assert.equal((html.match(/data-page-title/g)||[]).length,1);assert.doesNotMatch(html,/required[=> ]/);assert.match(renderLanding(blankJournal(),'personal'),/我的一年/);
});
