import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { createState, exampleState } from '../core.mjs';
import { createCardDraft, cardContent, reviewEntryUrl, REVIEW_ENTRY, makeQr } from '../review-card.mjs';
import { renderHome, renderReport, renderCardPage } from '../views.mjs';

test('the four-step review leads to one detailed long image',()=>{
  const s=exampleState(),home=renderHome(s),report=renderReport(s);
  for(const label of ['找回记忆','看看生活','想法变了','续写下一章'])assert.ok(home.includes(label));
  assert.match(home,/data-action="memory-keep"/);assert.match(home,/data-archive-input="moments\.0\.text"/);
  const ending=renderReport(s,false,{report:4});assert.match(ending,/data-action="card"/);assert.ok(ending.includes('回顾长图'));
  assert.doesNotMatch(home+report,/九宫格|save-grid|share-editor/);
  assert.doesNotMatch(report,/data-input="ratings\./);
});
test('the social card uses the actual report and excludes private scores, rain text and support names',()=>{
  const s=exampleState();s.rain.text='PRIVATE_RAIN';s.supportNote='PRIVATE_SUPPORT_NAME';
  const c=cardContent(s);assert.equal(c.title,s.title);assert.deepEqual(c.keywords,s.weather);assert.equal(c.memory,s.bright.text);assert.equal(c.next,s.action);
  const out=JSON.stringify(c);assert.ok(!out.includes('PRIVATE_RAIN'));assert.ok(!out.includes('PRIVATE_SUPPORT_NAME'));assert.equal(c.ratings,undefined);
});
test('a user can remove both excerpts or change the copy without modifying their private review',()=>{
  const s=exampleState(),before=JSON.stringify(s),d=createCardDraft(s);d.title='我的新标题';d.includeMemory=false;d.includeNext=false;
  const c=cardContent(s,d);assert.equal(c.title,'我的新标题');assert.equal(c.memory,'');assert.equal(c.next,'');assert.equal(JSON.stringify(s),before);
});
test('suggestions remain labelled as suggestions until the user edits the next step',()=>{
  const s=exampleState();s.action='';let d=createCardDraft(s);assert.match(cardContent(s,d).nextLabel,/建议/);
  d.next='每周好好休息一次';d.nextEdited=true;assert.equal(cardContent(s,d).nextLabel,'带给 2027 的一小步');
});
test('only selected strengths or lessons become the fallback, and empty results do not fabricate a story',()=>{
  const s=createState();assert.equal(cardContent(s).empty,true);assert.equal(cardContent(s).memory,'');assert.equal(cardContent(s).next,'');
  s.bright.strengths=['保持好奇'];assert.match(cardContent(s).memory,/保持好奇/);
  s.bright.strengths=[];s.rain.lessons=['允许暂停'];assert.match(cardContent(s).memory,/允许暂停/);
});
test('long memories stay intact on the review even though cards truncate',()=>{
  const s=exampleState();s.bright.text='记'.repeat(160);const draft=createCardDraft(s);assert.equal([...draft.memory].length,80);assert.ok(draft.memory.endsWith('…'));assert.equal(s.bright.text.length,160);
});
test('the QR starts the tool and strips query strings, report identifiers and private text',()=>{
  assert.equal(reviewEntryUrl('https://vanesacoding.github.io/year-in-review-2026/?story=PRIVATE_ID#s=PRIVATE_ANSWERS'),REVIEW_ENTRY);
  assert.equal(reviewEntryUrl('http://127.0.0.1:4186/#card'),REVIEW_ENTRY);
  assert.equal(reviewEntryUrl('javascript:alert(1)'),REVIEW_ENTRY);
  assert.equal(reviewEntryUrl('https://example.com/demo/index.html?secret=PRIVATE#card'),'https://example.com/demo/#directory');
});
test('the export page has one PNG preview and one save action',()=>{
  const s=exampleState(),html=renderCardPage(s,false);
  assert.equal((html.match(/id="long-image-preview"/g)||[]).length,1);
  assert.match(html,/data-action="save-long"/);assert.match(html,/data-long-option="map"/);
  assert.doesNotMatch(html,/data-grid-cell|save-grid|九宫格/);
  assert.match(renderCardPage(s,true),/虚构示例/);
});
test('the bundled QR encoder creates a real, non-empty matrix for the review entry',()=>{
  const context=createContext({});runInContext(readFileSync(new URL('../vendor/qrcode.js',import.meta.url),'utf8'),context);
  const qr=makeQr(REVIEW_ENTRY,context.qrcode),n=qr.getModuleCount();assert.ok(n>=21);assert.equal(n%4,1);assert.equal(qr.isDark(0,0),true);assert.equal(qr.isDark(1,1),false);
  assert.throws(()=>makeQr(REVIEW_ENTRY,null),/二维码/);
});
