import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { createState, exampleState } from '../core.mjs';
import { createCardDraft, cardContent, reviewEntryUrl, REVIEW_ENTRY, makeQr } from '../review-card.mjs';
import { renderHome, renderReport, renderCardPage } from '../views.mjs';

test('the primary journey stays the four-step review and ends with a nine-square card from that report',()=>{
  const s=exampleState(), home=renderHome(s),report=renderReport(s);
  for(const label of ['角色面板','年度经历','想法变了','2027下一章'])assert.ok(home.includes(label));
  assert.doesNotMatch(home,/data-action="share-editor"|十二个月/);
  assert.match(home,/data-action="start"[^>]*>(开始|继续)我的年度回顾/);
  assert.ok(report.includes('角色面板'));assert.ok(report.includes('这条观察依据什么'));
  assert.match(report,/data-action="card"/);assert.ok(report.includes('生成我的年度九宫格'));
  assert.doesNotMatch(report,/data-action="(share-editor|album|single-card)"/);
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
  assert.equal(reviewEntryUrl('https://example.com/demo/index.html?secret=PRIVATE#card'),'https://example.com/demo/#review/1');
});
test('the nine-square page previews exactly nine cells and escapes hostile memory text',()=>{
  const s=exampleState();s.archive.moments[0].text='"><img src=x onerror=alert(1)>';
  const html=renderCardPage(s,false);
  assert.equal((html.match(/data-grid-cell="/g)||[]).length,9);
  assert.ok(html.includes('data-action="save-grid"'));assert.ok(html.includes('data-grid-option="map"'));
  assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img src=x'));
  const sample=renderCardPage(s,true);assert.match(sample,/虚构示例/);
});
test('the bundled QR encoder creates a real, non-empty matrix for the review entry',()=>{
  const context=createContext({});runInContext(readFileSync(new URL('../vendor/qrcode.js',import.meta.url),'utf8'),context);
  const qr=makeQr(REVIEW_ENTRY,context.qrcode),n=qr.getModuleCount();assert.ok(n>=21);assert.equal(n%4,1);assert.equal(qr.isDark(0,0),true);assert.equal(qr.isDark(1,1),false);
  assert.throws(()=>makeQr(REVIEW_ENTRY,null),/二维码/);
});
