import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { STORAGE_KEY } from '../core.mjs';

// This is a DOM integration check, not browser/device or visual verification.
test('the real app supports skipping, memory recognition, six map sides, linked reflection and one chosen action',async()=>{
  const dom=new JSDOM(await readFile(new URL('../index.html',import.meta.url),'utf8'),{url:'https://review.test/#review/1'});
  const w=dom.window;
  for(const name of ['window','document','history','location','localStorage'])globalThis[name]=name==='window'?w:w[name];
  globalThis.CSS={escape:value=>String(value).replace(/[^a-zA-Z0-9_-]/g,'\\$&')};
  w.scrollTo=()=>{};
  const tick=()=>new Promise(r=>setTimeout(r,0));
  const click=async selector=>{const el=document.querySelector(selector);assert.ok(el,'Control missing: '+selector);el.click();await tick();};
  const fill=async(selector,value)=>{const el=document.querySelector(selector);assert.ok(el,'Input missing: '+selector);el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();};
  const saved=()=>JSON.parse(localStorage.getItem(STORAGE_KEY));
  await import('../app.mjs?journey-integration');await tick();
  assert.match(document.querySelector('h1').textContent,/哪个瞬间/);
  document.querySelector('#archive-photo-input').dispatchEvent(new w.Event('change',{bubbles:true}));await tick();
  assert.doesNotMatch(document.querySelector('#toast').textContent,/照片已留在本机/);
  await click('[data-action="memory-cue"]');assert.match(document.querySelector('h1').textContent,/终于做到了/);
  assert.equal(saved()?.archive.moments.length||0,0);

  // Every chapter may be skipped; no personal report is fabricated.
  await click('[data-action="next"]');await click('[data-action="map-overview"]');
  await click('[data-action="next"]');await click('[data-action="next"]');await click('[data-action="report"]');
  assert.match(document.querySelector('h1').textContent,/先留一个瞬间/);
  await click('[data-action="start"]');

  const story='第一次一个人去爬山，慢慢走也走到了山顶。';
  await fill('[data-archive-input="moments.0.text"]',story);
  await click('[data-action="memory-keep"]');assert.match(document.querySelector('h1').textContent,/认可自己/);
  assert.equal(document.querySelector('.story-trace p').textContent,story);
  await click('[data-mark="first"]');await click('[data-mark="kept"]');
  assert.deepEqual(saved().archive.moments[0].marks,['first','kept']);
  await click('[data-action="next"]');
  for(let i=0;i<6;i++){
    await click(`[data-action="score"][data-value="${i===0?0:7}"]`);
    await click('[data-action="importance"][data-value="3"]');
    await click('[data-action="domain-next"]');
  }
  assert.ok(document.querySelector('.book-radar .radar'));
  assert.equal(saved().ratings.body.satisfaction,0);assert.equal(saved().ratings.time.satisfaction,7);
  await click('[data-action="choice"][data-field="focus"][data-value="body"]');
  await click('[data-action="next"]');
  assert.equal(document.querySelector('.story-trace p').textContent,story);
  assert.equal(saved().archive.shifts[0].momentId,saved().archive.moments[0].id);
  await fill('[data-archive-input="shifts.0.before"]','我以为只有走得快才算厉害。');
  await fill('[data-archive-input="shifts.0.after"]','按照自己的节奏，也能到达想去的地方。');
  await click('[data-action="reflection-status"][data-value="还在尝试"]');
  await click('[data-action="next"]');
  assert.match(document.querySelector('.thought-trace p').textContent,/自己的节奏/);
  assert.match(document.querySelector('.plan-focus strong').textContent,/身心能量/);
  await click('[data-action="use-suggestion"]');assert.ok(saved().action);
  const action='周末吃完早饭，去附近的公园走十分钟。';
  await fill('[data-input="action"]',action);await click('[data-action="report"]');
  assert.equal(document.querySelector('.book-memory figcaption>p').textContent,story);
  await click('[data-action="report-next"]');assert.ok(document.querySelector('.book-radar'));
  await click('[data-action="report-next"]');assert.match(document.querySelector('.belief-reading').textContent,/自己的节奏/);
  await click('[data-action="report-next"]');assert.equal(document.querySelector('.book-next-result>p').textContent,action);
  assert.equal(document.querySelectorAll('[data-action="card"]').length,1);
  assert.equal(saved().journeyVersion,2);assert.equal(saved().archive.moments.length,1);
  assert.equal(saved().archive.shifts[0].status,'还在尝试');
  assert.equal(document.querySelectorAll('textarea').length,0);
  dom.window.close();
});
