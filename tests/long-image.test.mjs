import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, exampleState } from '../core.mjs';
import { longImageContent } from '../long-image.mjs';
import { renderStep, renderReport } from '../views.mjs';

test('long image keeps all chosen stories and complete reflections without truncating them',()=>{
  const s=exampleState();
  s.archive.moments=Array.from({length:12},(_,i)=>({id:'m-'+i,month:i+1,text:'这一天值得记住。'.repeat(16),marks:['done'],tag:'值得记住',share:true}));
  const before=JSON.stringify(s),d=longImageContent(s,{map:true});
  assert.equal(d.moments.length,13); // The previous separate bright memory is also retained.
  assert.equal(d.moments[11].text,s.archive.moments[11].text);
  assert.equal(d.achievements.length,12);
  assert.deepEqual(d.changes.map(p=>p.after),s.archive.shifts.filter(p=>p.before&&p.after).map(p=>p.after));
  assert.equal(d.action,s.action);assert.equal(JSON.stringify(s),before);
});

test('private memories, linked beliefs, raw hardship and supporter names cannot leak into the image or its advice',()=>{
  const s=exampleState();
  s.archive.moments=[{id:'private',text:'PRIVATE_MEMORY',tag:'第一次',marks:['first'],share:false},{id:'public',text:'去公园走了一圈',tag:'值得记住',share:true,supported:'PRIVATE_PERSON'}];
  s.archive.shifts=[{before:'PRIVATE_BEFORE',after:'PRIVATE_AFTER',momentId:'private'}];
  s.bright.text='PRIVATE_MEMORY';s.rain.text='PRIVATE_RAIN';s.supportNote='PRIVATE_SUPPORT';
  const d=longImageContent(s,{map:false}),out=JSON.stringify(d);
  assert.doesNotMatch(out,/PRIVATE_/);assert.equal(d.achievements.length,0);
  assert.equal(d.changes.length,0);assert.equal(d.privateCount,1);assert.deepEqual(d.ratings,[]);
});

test('unfilled scores stay unknown, zero stays zero and a suggested action stays labelled',()=>{
  const s=createState();assert.equal(longImageContent(s).empty,true);
  s.ratings.body.satisfaction=0;s.ratings.body.importance=3;
  const d=longImageContent(s,{map:true});
  assert.equal(d.empty,false);assert.equal(d.ratings[0].satisfaction,0);
  assert.equal(d.ratings[1].satisfaction,null);assert.equal(d.actionIsSuggested,true);
});

test('each editing screen opens one item at a time and report chapters do not become another long form',()=>{
  const s=exampleState();
  const memories=renderStep(s,1,{moment:0}),shifts=renderStep(s,3,{shift:0});
  assert.equal((memories.match(/class="memory-writing single-memory-editor"/g)||[]).length,1);
  assert.equal((memories.match(/data-archive-input="moments\.\d+\.text"/g)||[]).length,1);
  assert.equal((shifts.match(/data-archive-input="shifts\.\d+\.before"/g)||[]).length,1);
  const map=renderReport(s,false,{report:2});
  assert.doesNotMatch(map,/data-input="ratings\.|single-memory-editor|change-report/);
  const changes=renderReport(s,false,{report:3});assert.doesNotMatch(changes,/rating-sheet|report-photo-grid/);
});
