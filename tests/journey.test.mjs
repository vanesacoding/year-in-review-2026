import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, normalizeState, exampleState } from '../core.mjs';
import { connectBlankReflection, completedChapters } from '../journey-model.mjs';
import { renderHome, renderStep, renderReport } from '../views.mjs';

test('legacy saved chapters migrate once while all answers and photos retain their identity',()=>{
  for(const [previous,next] of [[1,2],[2,1],[3,3],[4,4]]){
    const raw=exampleState();delete raw.journeyVersion;raw.step=previous;
    raw.archive.moments[0].photo='photo-still-local';raw.archive.moments[0].demo='';
    const migrated=normalizeState(raw);
    assert.equal(migrated.step,next);assert.equal(migrated.journeyVersion,2);
    assert.deepEqual(migrated.ratings,raw.ratings);assert.equal(migrated.archive.moments[0].photo,'photo-still-local');
    assert.equal(migrated.bright.text,raw.bright.text);assert.deepEqual(normalizeState(migrated),migrated);
  }
});

test('memory-to-reflection continuity never reassigns an existing thought or an explicitly removed source',()=>{
  const s=exampleState(),prepared=new Set();s.archive.shifts=[{before:'',after:'',status:'',momentId:''}];
  connectBlankReflection(s,0,{moment:1},prepared);
  assert.equal(s.archive.shifts[0].momentId,s.archive.moments[1].id);
  s.archive.shifts[0].momentId='';connectBlankReflection(s,0,{moment:2},prepared);
  assert.equal(s.archive.shifts[0].momentId,'');
  s.archive.shifts[0].after='一个独立发现';connectBlankReflection(s,0,{moment:2},new Set());
  assert.equal(s.archive.shifts[0].momentId,'');assert.equal(s.archive.shifts[0].after,'一个独立发现');
});

test('the first question starts with a real memory and an unanswered map does not pretend to have a score',()=>{
  const s=createState(),home=renderHome(s),map=renderStep(s,2);
  assert.match(home,/data-action="memory-keep"/);assert.match(home,/我想留下的这一刻/);
  assert.doesNotMatch(home,/data-action="score"/);
  assert.equal((map.match(/data-action="score"/g)||[]).length,11);
  assert.match(map,/还没选，也可以先留白/);assert.doesNotMatch(map,/你的感受：5/);
  assert.deepEqual(completedChapters(s),[false,false,false,false]);
});

test('the report remains read-only and quotes are escaped across every linked chapter',()=>{
  const s=exampleState();s.archive.moments[0].text='</textarea><script>bad()</script>';
  s.archive.shifts[0].momentId=s.archive.moments[0].id;
  const report=[1,2,3,4].map(report=>renderReport(s,false,{report})).join('');
  assert.doesNotMatch(report,/<textarea|data-archive-input=|<script>/);
  assert.match(report,/&lt;script&gt;/);
  const linked=renderStep(s,3,{shift:0});assert.match(linked,/从你留下的这件事说起/);assert.match(linked,/&lt;script&gt;/);
});
