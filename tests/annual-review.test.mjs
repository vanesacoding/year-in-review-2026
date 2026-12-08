import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, exampleState, normalizeState } from '../core.mjs';
import { normalizeArchive, archiveFacts, achievementHeadline, ACHIEVEMENT_MARKS, MARK_LABELS, SHIFT_STATUS } from '../archive-data.mjs';
import { planGridPages } from '../archive-canvas.mjs';

test('旧备份的成就标记只从原标签推导一次，之后以勾选为准',()=>{
  const legacy = { moments: [{ id: 'a', month: 3, text: '第一次跑完五公里', tag: '第一次' }, { id: 'b', month: 5, text: '做完了那个小项目', tag: '我做到了' }, { id: 'c', month: 7, text: '一个普通的下午', tag: '值得记住' }] };
  const once = normalizeArchive(legacy);
  assert.deepEqual(once.moments.map(m => m.marks), [['first'], ['done'], []]);
  assert.deepEqual(normalizeArchive(once), once, '迁移必须幂等');
  const cleared = normalizeArchive({ moments: [{ id: 'a', month: 3, text: '第一次跑完五公里', tag: '第一次', marks: [] }] });
  assert.deepEqual(cleared.moments[0].marks, [], '用户取消勾选后不能被重新推导');
});

test('成就墙只统计主动勾选的标记，“没那么容易”不会被当成已跨过',()=>{
  const s = createState();
  s.archive = normalizeArchive({ moments: [
    { id: 'm1', month: 2, text: '第一次一个人搬家', tag: '第一次', marks: ['first'] },
    { id: 'm2', month: 4, text: '把想说的话说完了', tag: '我做到了', marks: ['done', 'crossed'] },
    { id: 'm3', month: 6, text: '普通却很爱的一天', tag: '普通却很爱' },
    { id: 'm4', month: 8, text: '那段时间真的很难', tag: '没那么容易', share: false }
  ] });
  const f = archiveFacts(s);
  assert.deepEqual(f.achievements.map(m => m.id), ['m1', 'm2']);
  assert.ok(!JSON.stringify(f.achievements).includes('真的很难'));
  assert.equal(achievementHeadline(f.achievements), '记下了 1 个第一次，还有 2 件值得认可的事');
  assert.deepEqual(ACHIEVEMENT_MARKS.map(m => m.label), ['第一次', '完成了一件事', '坚持了一件事', '跨过一个难关']);
  assert.deepEqual(SHIFT_STATUS, ['还在尝试', '暂时没有答案']);
});

test('想法变化可以关联一件经历，失效的关联会被清掉但内容保留',()=>{
  const raw = { moments: [{ id: 'keep', month: 3, text: '在会上说完了自己的想法' }], shifts: [
    { before: '准备好了才能开口', after: '先开口，才会慢慢准备好', momentId: 'keep', status: '还在尝试' },
    { before: '休息要等做完', after: '休息也是正事', momentId: 'gone' },
    { before: '必须都做好', after: '可以只做好一件', status: '不存在的状态' }
  ] };
  const a = normalizeArchive(raw);
  assert.equal(a.shifts[0].momentId, 'keep');assert.equal(a.shifts[0].status, '还在尝试');
  assert.equal(a.shifts[1].momentId, '');assert.equal(a.shifts[1].after, '休息也是正事');
  assert.equal(a.shifts[2].status, '');
  assert.deepEqual(normalizeArchive(a), a);
});

test('九宫格永远九张，且不含风雨原文、支持者姓名与未授权经历',()=>{
  const s = exampleState();
  s.rain.text = 'RAIN_PRIVATE_TEXT';s.supportNote = 'SUPPORT_PRIVATE_NAME';s.reading = 'READING_PRIVATE';
  s.archive.moments.push({ id: 'private-one', month: 7, text: 'PRIVATE_MOMENT', tag: '值得记住', marks: [], how: '', supported: '', photo: '', demo: '', share: false });
  const plan = planGridPages(s, { map: false });
  assert.equal(plan.length, 9);
  assert.deepEqual(plan.map(p => p.kind), ['cover', 'role', 'highlight', 'achievements', 'invite', 'changes', 'fragment', 'keywords', 'next']);
  const out = JSON.stringify(plan);
  for (const secret of ['RAIN_PRIVATE_TEXT', 'SUPPORT_PRIVATE_NAME', 'READING_PRIVATE', 'PRIVATE_MOMENT']) assert.ok(!out.includes(secret), `${secret} 不应进入九宫格`);
  assert.ok(!plan.some(p => p.kind === 'role' && p.map), '评分默认不放入');
  assert.ok(planGridPages(s, { map: true })[1].map, '必须显式勾选才放评分');
});

test('稀疏输入也能排满九张，不会补造经历',()=>{
  const s = createState();
  s.archive.moments = normalizeArchive({ moments: [{ id: 'only', text: '陪妈妈散了会儿步', tag: '值得记住' }] }).moments;
  const plan = planGridPages(s, { map: false });
  assert.equal(plan.length, 9);
  assert.equal(plan[2].moment.marks.length, 0);
  assert.deepEqual(plan[3].items, []);
  assert.deepEqual(plan[5].items, []);
  const empty = planGridPages(createState(), { map: false });
  assert.equal(empty.length, 9);
  assert.equal(empty[2].moment, null);assert.equal(empty[6].moment, null);
  assert.deepEqual(empty[7].words, []);
});

test('整份回顾的存档往返不会丢字段或引入旧分享数据',()=>{
  const s = exampleState();
  const round = normalizeState(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(round, s);
  assert.deepEqual(MARK_LABELS, { first: '第一次', done: '完成了一件事', kept: '坚持了一件事', crossed: '跨过一个难关' });
});
