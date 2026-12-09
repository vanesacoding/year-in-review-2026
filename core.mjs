import { emptyArchive, normalizeArchive, hasArchiveInput, archiveFacts, exampleArchive, achievementHeadline, MARK_LABELS } from './archive-data.mjs';
export const YEAR = 2026;
export const STORAGE_KEY = 'jiannian-2026-v1';
export const DOMAINS = [
  { id: 'body', name: '身心能量', subtitle: '身体、情绪与日常休息', symbol: '◒', color: '#738a66' },
  { id: 'connection', name: '关系连接', subtitle: '亲密关系、家人和朋友', symbol: '∞', color: '#b97175' },
  { id: 'work', name: '工作 / 学习', subtitle: '投入的事情与创造的价值', symbol: '◇', color: '#658a94' },
  { id: 'stability', name: '生活安定', subtitle: '居住、生活安排与安全感', symbol: '⌂', color: '#aa8651' },
  { id: 'growth', name: '兴趣成长', subtitle: '好奇心、体验与自我探索', symbol: '✳', color: '#9886a0' },
  { id: 'time', name: '自主时间', subtitle: '留给自己、由自己决定的时间', symbol: '◷', color: '#ce825f' }
];
export const WEATHER = ['充实', '奔忙', '转折', '微光', '松弛', '探索', '重启', '起伏', '扎根', '告别', '突破', '平淡'];
export const STRENGTHS = ['坚持行动', '主动选择', '认真准备', '创造新方法', '照顾他人', '寻求支持', '保持好奇', '允许自己休息'];
export const LESSONS = ['调整期待', '划清边界', '尝试新方法', '接受帮助', '允许暂停', '继续尝试', '接受不确定', '还在寻找答案'];
export const SUPPORTS = ['家人', '朋友', '伴侣', '同事 / 同学', '专业支持', '自己的坚持', '一种习惯', '一个爱好'];
export const READINGS = ['这是我有意识的取舍', '想为在意的事留些空间', '有些事暂时不由我决定', '还说不清，先看见它'];
export const TONES = ['稳稳生长', '轻一点', '勇敢尝试', '找回自己的节奏'];
export const CONTROLS = ['能从自己开始', '需要一点支持', '先照顾当下'];
export const TRIGGERS = ['早餐后', '午休时', '晚饭后', '睡前', '周末的一段空闲'];
const validId = value => DOMAINS.some(d => d.id === value) ? value : '';
const text = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '';
const option = (value, list) => list.includes(value) ? value : '';
const options = (value, list, max) => Array.isArray(value) ? [...new Set(value.filter(v => list.includes(v)))].slice(0, max) : [];
const numeric = (value, min, max) => Number.isInteger(value) && value >= min && value <= max ? value : null;

export function createState() {
  return {
    schemaVersion: 1, journeyVersion: 2, year: YEAR, step: 1, updatedAt: '', weather: [], energy: null, archive: emptyArchive(),
    ratings: Object.fromEntries(DOMAINS.map(d => [d.id, { satisfaction: null, importance: null, excluded: false, label: '' }])),
    reading: '',
    bright: { text: '', domain: '', strengths: [] },
    rain: { text: '', domain: '', lessons: [] },
    supports: [], supportNote: '', focus: '', control: '', tone: '', title: '', action: '', trigger: '',
  };
}

export function normalizeState(raw) {
  if (!raw || raw.schemaVersion !== 1 || raw.year !== YEAR) throw new Error('这不是一份可识别的 2026 年回顾备份。');
  const s = createState();
  s.step = numeric(raw.step, 1, 4) || 1;
  // Earlier journeys opened with the radar; preserve the saved chapter when reordering.
  if (raw.journeyVersion !== 2 && s.step <= 2) s.step = 3 - s.step;
  s.updatedAt = text(raw.updatedAt, 40);
  s.archive = normalizeArchive(raw.archive);
  s.weather = options(raw.weather, WEATHER, 3);
  s.energy = numeric(raw.energy, 1, 3);
  for (const d of DOMAINS) {
    const r = raw.ratings?.[d.id] || {};
    s.ratings[d.id] = { satisfaction: numeric(r.satisfaction, 0, 10), importance: numeric(r.importance, 1, 3), excluded: r.excluded === true, label: text(r.label, 12) };
  }
  s.reading = option(raw.reading, READINGS);
  s.bright = { text: text(raw.bright?.text, 160), domain: validId(raw.bright?.domain), strengths: options(raw.bright?.strengths, STRENGTHS, 3) };
  s.rain = { text: text(raw.rain?.text, 160), domain: validId(raw.rain?.domain), lessons: options(raw.rain?.lessons, LESSONS, 3) };
  s.supports = options(raw.supports, SUPPORTS, 3);
  s.supportNote = text(raw.supportNote, 60);
  s.focus = validId(raw.focus);
  if (s.ratings[s.focus]?.excluded) s.focus = '';
  s.control = option(raw.control, CONTROLS);
  s.tone = option(raw.tone, TONES);
  s.title = text(raw.title, 30);
  s.action = text(raw.action, 100);
  s.trigger = option(raw.trigger, TRIGGERS);
  return s;
}

export const domainName = (s, id) => s.ratings[id]?.label?.trim() || DOMAINS.find(d => d.id === id)?.name || '一个在意的领域';
export const scoredDomains = s => DOMAINS.filter(d => !s.ratings[d.id].excluded && s.ratings[d.id].satisfaction !== null);
export const completeDomains = s => scoredDomains(s).filter(d => s.ratings[d.id].importance !== null);
export function candidates(s) {
  return completeDomains(s).map(d => ({ ...d, ...s.ratings[d.id], name: domainName(s, d.id), priority: (10 - s.ratings[d.id].satisfaction) * s.ratings[d.id].importance }))
    .sort((a, b) => b.priority - a.priority || b.importance - a.importance);
}
export function hasInput(s) {
  return !!(hasArchiveInput(s.archive) || s.weather.length || s.energy || scoredDomains(s).length || s.bright.text.trim() || s.bright.strengths.length || s.rain.text.trim() || s.rain.lessons.length || s.supports.length || s.supportNote.trim() || s.focus || s.title.trim() || s.action.trim() || s.tone || s.control || s.reading);
}

const ACTIONS = {
  body: ['留出 5 分钟，做一件能让自己放松的小事', '找一个晚上，比平时早 10 分钟结束手里的事', '给自己安排一段不被打扰的休息'],
  connection: ['给一个想念的人发一条真诚的消息', '约一个重要的人，留 15 分钟听听彼此近况', '对一个支持过自己的人，说一句具体的谢谢'],
  work: ['花 10 分钟，选出眼下最值得投入的一件小事', '记下一件自己做得不错的事，以及它带来的价值', '把一个大任务缩小成一个能在 10 分钟内开始的动作'],
  stability: ['用 10 分钟，整理一处每天会用到的小空间', '写下最近一件让生活不确定的小事，选一个能处理的部分', '给下周的生活留出一段缓冲时间'],
  growth: ['花 10 分钟，重新碰一碰一个好奇很久的东西', '试着做一件没有考核、只因为喜欢的小事', '记下一个问题，再为它找一个新的视角'],
  time: ['为自己留 10 分钟，不安排任何必须完成的任务', '把一个并不必要的安排，从下周的日程里拿掉', '为一件真正想做的小事，预留一个时间段']
};
export function actionOptions(s, id) {
  if (!id) return [];
  if (s.ratings[id]?.label?.trim()) return [`为「${domainName(s, id)}」留 10 分钟，做一件自己在意的小事`, '写下这个领域里自己可以开始的一小步', '向一个信任的人，说说自己希望得到的支持'];
  const list = [...(ACTIONS[id] || [])];
  if (s.energy === 1) list[0] = id === 'connection' ? '只发一条消息，和一个在意的人打声招呼' : `为「${domainName(s, id)}」留 2 分钟，做一件不费力的小事`;
  if (s.control === '需要一点支持') list.unshift(`向一个信任的人提出一个具体请求，一起照顾「${domainName(s, id)}」`);
  if (s.control === '先照顾当下') list.unshift(`写下「${domainName(s, id)}」里眼下能照顾的一小部分，其余暂时放一放`);
  return list.slice(0, 3);
}

export function buildReport(raw) {
  const s = normalizeState(raw);
  const facts = archiveFacts(s);
  const ranked = candidates(s);
  const chosen = s.focus && !s.ratings[s.focus].excluded ? s.focus : '';
  const focus = chosen || ranked[0]?.id || '';
  const tension = ranked.find(d => d.importance >= 2 && d.satisfaction <= 5);
  const best = [...ranked].sort((a, b) => b.satisfaction - a.satisfaction)[0];
  const insights = [];
  if (s.bright.strengths.length) insights.push({ label: '你看见的力量', title: `把「${s.bright.strengths[0]}」留在身边`, evidence: `你选出的能力：${s.bright.strengths.join('、')}${s.bright.text.trim() ? `；对应的片段：${s.bright.text.trim()}` : ''}。`, body: '这些是你自己认出的力量。下次遇到相似情境时，可以先想想：其中哪一种还能再次派上用场？' });
  else if (s.bright.text.trim()) insights.push({ label: '值得被看见', title: '这件小事，也值得为自己记一笔', evidence: s.bright.text.trim(), body: '不用等到足够耀眼才承认自己的投入。可以再问一句：这件事里，我做对了什么？' });
  else if (best) insights.push({ label: '已有的支点', title: `看见「${best.name}」的现状`, evidence: `你给这个领域的满意度是 ${best.satisfaction}/10，重要程度是${['', '一般', '重要', '很重要'][best.importance]}。`, body: best.satisfaction >= 7 ? '可以回想一下：哪些人、习惯或条件帮助它保持在这里？值得留下的，也许已经存在。' : '这个分数只描述你的当下感受。它背后有什么具体经历，还需要由你来补充。' });

  if (tension) {
    const alternatives = {
      [READINGS[0]]: '你说这是有意识的取舍。可以给这份选择设一个回看的时点，而不必现在就把所有领域补齐。',
      [READINGS[1]]: '你希望给在意的事多留空间。先找一个能挪出的小时间段，比同时改变所有领域更容易开始。',
      [READINGS[2]]: '你提醒自己，有些事暂时不由你决定。建议把目光放在能照顾的一小部分，并辨认可以请求的支持。',
      [READINGS[3]]: '暂时没有答案也没关系。可以先记录这个感受，等一个具体片段出现时再回看。'
    };
    insights.push({ label: '一个值得确认的线索', title: `「${tension.name}」也许需要一点空间`, evidence: `满意度 ${tension.satisfaction}/10；重要程度${['', '一般', '重要', '很重要'][tension.importance]}。${s.reading ? `你的理解：${s.reading}。` : ''}`, body: alternatives[s.reading] || '这里存在“很在意、却还不够满意”的差距。它可能来自主动选择，也可能来自外部限制；分数本身不能说明原因。' });
  } else if (s.reading) insights.push({ label: '你对生活的理解', title: s.reading, evidence: `你在看过生活地图后，选了「${s.reading}」。`, body: '让这个理解为下一步定调。你可以选择保持现状、做一点调整，或者给自己更多观察的时间。' });

  if (s.supports.length || s.supportNote.trim()) insights.push({ label: '你提到的支持', title: '有些力量，可以继续同行', evidence: [s.supports.join('、'), s.supportNote.trim()].filter(Boolean).join('；'), body: '可以具体想一想：哪一种支持让事情变得容易了一点？明年需要时，给对方一个明确、可回应的小请求。' });
  else if (s.rain.lessons.length) insights.push({ label: '从风雨里带走', title: s.rain.lessons[0], evidence: `你选出的体会：${s.rain.lessons.join('、')}${s.rain.text.trim() ? `；对应的片段：${s.rain.text.trim()}` : ''}。`, body: '这是一份仍可修改的体会。下次遇到类似情况时，看看它是否仍然适合，而不必把一次经历当作永远的结论。' });
  if(facts.changes.length) insights.unshift({label:'想法变了',title:'把这次发现，再用到一个小场景里',evidence:`以前：${facts.changes[0].before} 现在：${facts.changes[0].after}`,body:`你写下了「${facts.changes[0].after}」。这周找一次能试试这个想法的小机会，做完只记一句：它有没有帮到我？`});
  else if(facts.achievements.length) insights.unshift({label:'值得认可的事',title:'给这件事，安排一个第二次',evidence:`成就墙：「${facts.achievements[0].marks.map(id=>MARK_LABELS[id]).join('、')}」——${facts.achievements[0].text}`,body:'从你勾选的这件事里，挑一个愿意再做一次的部分。先约一个时间，沿用上次有用的准备方式。'});
  else if(facts.firsts.length) insights.unshift({label:'你迈出的第一步',title:'给这件第一次，安排一个第二次',evidence:facts.firsts[0].text,body:'从你记录的这件事里，挑一个愿意再做一次的部分。先约一个时间，沿用上次有用的准备方式。'});
  const title = s.title.trim() || (facts.achievements.length ? achievementHeadline(facts.achievements) : facts.firsts.length ? `这一年，我解锁了 ${facts.firsts.length} 个第一次` : s.tone ? `${s.tone}，是下一章的方向` : s.weather.includes('微光') ? '风雨之间，也有自己的光' : s.weather.includes('重启') ? '这一年，我又开始了一次' : '每一步，都算数');
  const action = s.action.trim() || actionOptions(s, focus)[0] || '';
  return { state: s, facts, empty: !hasInput(s), title, keywords: s.weather, focus, focusName: focus ? domainName(s, focus) : '', focusSource: chosen ? 'chosen' : focus ? 'suggested' : 'none', ranked, tension, insights: insights.slice(0, 3), action, actionIsSuggested: !s.action.trim(), trigger: s.trigger || '这周选一个方便的时段', scoredCount: scoredDomains(s).length, completeCount: completeDomains(s).length, missing: DOMAINS.filter(d => !s.ratings[d.id].excluded && (s.ratings[d.id].satisfaction === null || s.ratings[d.id].importance === null)).map(d => domainName(s, d.id)) };
}

export function reportText(s, sample = false) {
  const r = buildReport(s);
  const lines = [`见年 · 我的 ${YEAR} 年度回顾${sample ? '（示例）' : ''}`, r.title, '', `年度关键词：${r.keywords.join(' / ') || '尚未选择'}`, `记录时间：${s.updatedAt || '尚未记录'}`, '', '我的生活地图（满意度 0–10；重要程度 1–3）'];
  lines.push('', '我的年度存档');
  for (const m of r.facts.moments) lines.push(`${m.month ? m.month+'月' : '这一年'} · ${m.tag}：${m.text || '一张想留下的照片'}`);
  for (const m of r.facts.achievements) lines.push(`成就墙：${m.marks.map(id=>MARK_LABELS[id]).join('、')}——${m.text}`);
  for (const n of r.facts.numbers) lines.push(`${n.name}：${n.headline}；${n.conversion}（${n.formula}）`);
  for (const p of r.facts.changes) lines.push(`以前我以为：${p.before}`, `现在我发现：${p.after}${p.status?'（'+p.status+'）':''}`);
  lines.push(`2027三个词：${r.facts.nextWords.join('、') || '未填写'}`, '');
  for (const d of DOMAINS) {
    const rating = s.ratings[d.id];
    lines.push(`${domainName(s, d.id)}：${rating.excluded ? '暂不适用' : `满意度 ${rating.satisfaction ?? '未评分'}；重要程度 ${rating.importance ?? '未选择'}`}`);
  }
  lines.push('', `我对地图的理解：${s.reading || '尚未选择'}`, '', `微光片段：${s.bright.text || '尚未记录'}`, `我认出的能力：${s.bright.strengths.join('、') || '尚未选择'}`, `风雨片段：${s.rain.text || '尚未记录'}`, `我的体会：${s.rain.lessons.join('、') || '尚未选择'}`, `帮助过我的：${[s.supports.join('、'), s.supportNote].filter(Boolean).join('；') || '尚未记录'}`, '');
  for (const insight of r.insights) lines.push(insight.title, `依据：${insight.evidence}`, `可供思考：${insight.body}`, '');
  lines.push(`2027 年的基调：${s.tone || '尚未选择'}`, `${r.focusSource === 'chosen' ? '我选择照顾的领域' : '可考虑的领域'}：${r.focusName || '尚未选择'}`, `${r.actionIsSuggested ? '建议的小实验' : '我选择的小实验'}：${r.action || '先选择一个想照顾的领域'}`, `开始时机：${r.trigger}`, '7 天后问自己：它让我轻松了一点、靠近了一点，还是需要缩小或换个方法？', '', '这份回顾根据你的选择与记录整理，不是心理测评。未填写的部分不会补造事实。');
  return lines.join('\n');
}

export function exampleState() {
  const s = createState();
  s.archive = exampleArchive();
  s.step = 4; s.weather = ['奔忙', '转折', '微光']; s.energy = 1;
  [[4, 3], [7, 3], [8, 3], [6, 2], [7, 2], [3, 3]].forEach(([satisfaction, importance], i) => { s.ratings[DOMAINS[i].id] = { satisfaction, importance, excluded: false, label: '' }; });
  s.reading = READINGS[1];
  s.bright = { text: '第一次独立完成一个项目，也终于敢在会上说出自己的想法。', domain: 'work', strengths: ['认真准备', '主动选择'] };
  s.rain = { text: '事情挤在一起的时候，总习惯把休息放到最后。', domain: 'body', lessons: ['划清边界', '允许暂停'] };
  s.supports = ['朋友', '自己的坚持']; s.supportNote = '谢谢愿意听我慢慢说完的朋友。';
  s.focus = 'body'; s.control = '能从自己开始'; s.tone = '找回自己的节奏'; s.title = '忙碌里，也给自己留一束光';
  s.action = '晚饭后留 5 分钟，走一走，不处理新的消息'; s.trigger = '晚饭后';
  return s;
}
