import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';
import { QUESTION_KEY } from '../question-model.mjs';
test('the actual question app completes all modes, persists choices, respects child stages and can retain friendship memories without an invitation',async()=>{
 const dom=new JSDOM(await readFile(new URL('../index.html',import.meta.url),'utf8'),{url:'https://review.test/'}),w=dom.window;
 for(const key of ['document','history','location','localStorage'])globalThis[key]=w[key];globalThis.window=w;w.scrollTo=()=>{};
 const tick=()=>new Promise(r=>setTimeout(r,0));
 const click=async selector=>{const el=document.querySelector(selector);assert.ok(el,'Missing '+selector);assert.ok(!el.disabled);el.click();await tick();await tick();};
 const read=()=>JSON.parse(localStorage.getItem(QUESTION_KEY));
 const app=await import('../question-app.mjs?dom-integration');await app.ready;
 assert.equal(document.querySelectorAll('.q-tabs button').length,4);await click('[data-q-action="start"]');
 for(let n=1;n<=20;n++){
  assert.match(document.querySelector('.q-page-number').textContent,new RegExp(String(n).padStart(2,'0')));
  await click('[data-q-action="option"][data-option="0"]');
  if(n===11){const el=document.querySelector('#q-note');el.value='第一次把一个想法做成了真实的小东西。';el.dispatchEvent(new w.Event('input',{bubbles:true}));await tick();}
  await click('[data-q-action="next"]');
 }
 assert.ok(document.querySelector('.q-result-cover'));assert.match(document.querySelector('.q-result-summary').textContent,/我/);assert.equal(Object.keys(read().drafts.personal.answers).length,20);assert.equal(read().drafts.personal.answers[11].note,'第一次把一个想法做成了真实的小东西。');assert.ok(document.querySelector('.q-radar'));
 const beforeSample=localStorage.getItem(QUESTION_KEY);await click('[data-q-action="home"]');await click('[data-q-action="example"]');assert.ok(document.querySelector('.q-example-label'));assert.equal(localStorage.getItem(QUESTION_KEY),beforeSample);
 await click('[data-q-action="home"]');await click('[data-mode="family"]');await click('[data-q-action="start"]');await click('[data-option="3"]');await click('[data-q-action="age"][data-age="0—2岁"]');await click('[data-q-action="next"]');
 for(let n=2;n<=20;n++){
  const title=document.querySelector('h1').textContent;
  if(n===7)assert.match(title,/其他成年人/);if(n===9)assert.match(title,/照顾负担/);if(n===13)assert.match(title,/休息/);
  await click('[data-option="0"]');await click('[data-q-action="next"]');
 }
 assert.ok(document.querySelector('.q-result-cover'));assert.equal(read().drafts.family.age,'0—2岁');assert.match(document.querySelector('.q-result-action').textContent,/支持|成年人|大人|换手/);
 await click('[data-q-action="home"]');await click('[data-mode="friends"]');await click('[data-q-action="start"]');
 for(let n=1;n<=20;n++){
  if(n===18||n===19)continue;
  await click(`[data-option="${n===13?3:n===17?4:0}"]`);await click('[data-q-action="next"]');
 }
 assert.ok(document.querySelector('.q-result-cover'));assert.match(document.querySelector('.q-result-action').textContent,/不需要.*下一次联系/);assert.equal(read().drafts.friends.answers[18],undefined);assert.equal(read().drafts.friends.answers[19],undefined);
 assert.equal(read().drafts.personal.answers[11].note,'第一次把一个想法做成了真实的小东西。');
 dom.window.close();
});
