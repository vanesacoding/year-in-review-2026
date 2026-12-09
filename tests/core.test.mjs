import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, normalizeState, hasInput, buildReport, candidates, reportText, exampleState, actionOptions, READINGS } from '../core.mjs';
import { renderReport, renderStep, radar } from '../views.mjs';

test('empty answers never fabricate scores, insights or a personal plan', () => {
  const s = createState(), r = buildReport(s);
  assert.equal(hasInput(s), false); assert.equal(r.empty, true); assert.equal(r.focus, ''); assert.equal(r.insights.length, 0); assert.equal(r.action, '');
  assert.equal((radar(s).match(/satisfaction-point/g) || []).length, 0);
});
test('zero is a real score and has higher priority than higher scores', () => {
  const s = createState(); s.ratings.body = { satisfaction: 0, importance: 3, excluded: false, label: '' }; s.ratings.work = { satisfaction: 8, importance: 3, excluded: false, label: '' };
  assert.equal(candidates(s)[0].id, 'body'); assert.equal(buildReport(s).tension.satisfaction, 0); assert.equal(buildReport(s).empty, false);
});
test('missing importance cannot become an assumed priority', () => {
  const s = createState(); s.ratings.body.satisfaction = 2;
  assert.equal(candidates(s).length, 0); assert.equal(buildReport(s).focus, ''); assert.equal(buildReport(s).insights.length, 0);
});
test('user choice overrides a computed reference', () => {
  const s = exampleState(); s.focus = 'connection';
  assert.equal(buildReport(s).focus, 'connection'); assert.equal(buildReport(s).focusSource, 'chosen');
});
test('an excluded domain cannot be recommended', () => {
  const s = exampleState(); s.ratings.body.excluded = true;
  assert.notEqual(buildReport(s).focus, 'body'); assert.equal(normalizeState(s).focus, ''); assert.ok(candidates(s).every(d => d.id !== 'body'));
});
test('a conscious tradeoff does not become an instruction to repair every low score', () => {
  const s = exampleState(); s.reading = READINGS[0];
  assert.ok(buildReport(s).insights.some(i => i.body.includes('不必现在就把所有领域补齐')));
});
test('low energy and external constraints reduce the next action', () => {
  const s = exampleState(); s.action = '';
  assert.match(buildReport(s).action, /2 分钟/);
  s.control = '先照顾当下'; assert.match(actionOptions(s, 'body')[0], /暂时放一放/);
  s.control = '需要一点支持'; assert.match(actionOptions(s, 'body')[0], /具体请求/);
});
test('renamed domains receive generic actions instead of the old category advice', () => {
  const s = exampleState(); s.ratings.body.label = '信仰'; s.action = '';
  assert.match(buildReport(s).action, /信仰/); assert.doesNotMatch(buildReport(s).action, /放松/);
});
test('hostile imported fields are escaped in reports and input values', () => {
  const s = exampleState(); s.title = '<img src=x onerror=alert(1)>'; s.bright.text = '</textarea><script>x</script>'; s.ratings.body.label = '"><img>';
  const html = renderReport(s) + renderReport(s,false,{report:2}) + renderStep(s, 1);
  assert.ok(!html.includes('<script>')); assert.ok(!html.includes('<img src=x')); assert.ok(html.includes('&lt;script&gt;'));
});
test('backup parsing validates schema and filters unsupported data', () => {
  assert.throws(() => normalizeState({ schemaVersion: 7, year: 2026 }));
  const raw = createState(); raw.weather = ['微光', '微光', 'malicious', '奔忙', '转折', '突破']; raw.ratings.body.satisfaction = -1;
  assert.deepEqual(normalizeState(raw).weather, ['微光', '奔忙', '转折']); assert.equal(normalizeState(raw).ratings.body.satisfaction, null);
});
test('a partial map never draws a polygon by assigning missing values to zero', () => {
  const s = createState(); s.ratings.body.satisfaction = 7;
  const html = radar(s); assert.ok(!html.includes('<polygon class="satisfaction-area"')); assert.ok(html.includes('satisfaction-point'));
});
test('text export retains original moments and marks suggestions honestly', () => {
  const s = exampleState(); const result = reportText(s, true);
  assert.match(result, /虚构示例|示例/); assert.ok(result.includes(s.bright.text)); assert.ok(result.includes('我选择的小实验'));
  s.action = ''; assert.ok(reportText(s).includes('建议的小实验'));
});
