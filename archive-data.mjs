export const MOMENT_TAGS = ['值得记住', '第一次', '我做到了', '普通却很爱', '没那么容易', '有人接住我'];
// 主动成就标记：成就墙只认可这些勾选，普通记忆不自动计为成就。
export const ACHIEVEMENT_MARKS = [
  { id: 'first', label: '第一次' },
  { id: 'done', label: '完成了一件事' },
  { id: 'kept', label: '坚持了一件事' },
  { id: 'crossed', label: '跨过一个难关' }
];
export const MARK_LABELS = Object.fromEntries(ACHIEVEMENT_MARKS.map(m => [m.id, m.label]));
export const SHIFT_STATUS = ['还在尝试', '暂时没有答案'];
export const ROLE_WORDS = ['生活探险家', '慢慢建造者', '日常收藏家', '认真闯关人', '重新出发的人', '自己的后援团'];
export const NEXT_WORDS = ['在场', '健康', '松弛', '勇气', '专注', '连接', '创造', '自由', '稳定', '好奇', '享受', '慢一点'];
export const METRICS = [
  { id: 'move', name: '运动', unit: '次', verb: '动了起来', hint: '散步、跳舞、打球，都算数' },
  { id: 'read', name: '读完的书', unit: '本', verb: '读完了书', hint: '填你记得的数量，不用查账' },
  { id: 'cook', name: '为自己做饭', unit: '顿', verb: '认真吃了饭', hint: '好好吃饭，也是年度大事' },
  { id: 'make', name: '做出的作品', unit: '件', verb: '把想法做了出来', hint: '笔记、手作、小项目，都可以' },
  { id: 'meet', name: '认真见面', unit: '次', verb: '和重要的人见了面', hint: '一顿饭、一场散步、一次相聚' },
  { id: 'time', name: '留给自己的时间', unit: '小时', verb: '把时间留给了自己', hint: '按你自己的记录估计即可' },
];
const clean = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '';
const number = (v, max) => Number.isFinite(Number(v)) && v !== '' && v !== null && Number(v) >= 0 && Number(v) <= max ? Number(v) : null;
const array = (v, max) => Array.isArray(v) ? v.slice(0, max) : [];
const blankShift = () => ({ before: '', after: '', status: '', momentId: '' });
export function emptyArchive() {
  return { nickname: '', role: '', moments: [], evidence: {}, metrics: [], shifts: [blankShift()], nextWords: [] };
}
export function normalizeArchive(raw = {}) {
  if (!raw || typeof raw !== 'object') raw = {};
  const out = emptyArchive();
  out.nickname = clean(raw.nickname, 12); out.role = ROLE_WORDS.includes(raw.role) ? raw.role : '';
  const ids = new Set();
  out.moments = array(raw.moments, 12).map((m, i) => {
    m = m && typeof m === 'object' ? m : {};
    let id = /^[a-z0-9-]{1,60}$/i.test(m.id) ? m.id : `moment-${i}`;
    while (ids.has(id)) id += '-x'; ids.add(id);
    const tag = MOMENT_TAGS.includes(m.tag) ? m.tag : '值得记住';
    // 旧备份没有 marks 字段时，从原标签推导一次；一旦保存过 marks（含空），以勾选为准。
    const marks = Array.isArray(m.marks) ? [...new Set(m.marks.filter(v => MARK_LABELS[v]))].slice(0, 4)
      : tag === '第一次' ? ['first'] : tag === '我做到了' ? ['done'] : [];
    return { id, month: Number.isInteger(m.month) && m.month >= 1 && m.month <= 12 ? m.month : null, text: clean(m.text, 160), tag, marks,
      how: clean(m.how, 60), supported: clean(m.supported, 60), photo: /^photo-[a-z0-9-]{1,80}$/i.test(m.photo) ? m.photo : '', demo: ['walk','cake','cat'].includes(m.demo) ? m.demo : '', share: m.share === true || (m.share !== false && m.tag !== '没那么容易') };
  });
  for (const id of ['body','connection','work','stability','growth','time']) out.evidence[id] = clean(raw.evidence?.[id], 60);
  out.metrics = array(raw.metrics, 3).map(m => ({ kind: METRICS.some(k => k.id === m?.kind) ? m.kind : 'move', amount: number(m?.amount, 100000), target: number(m?.target, 100000) }));
  out.shifts = array(raw.shifts, 3).map(p => ({ before: clean(p?.before, 60), after: clean(p?.after, 60), status: SHIFT_STATUS.includes(p?.status) ? p.status : '', momentId: out.moments.some(m => m.id === p?.momentId) ? p.momentId : '' }));
  if (!out.shifts.length) out.shifts.push(blankShift());
  out.nextWords = [...new Set(array(raw.nextWords, 3).filter(v => NEXT_WORDS.includes(v)))];
  return out;
}
export function meaningfulMoments(s, shared = false) {
  return normalizeArchive(s.archive).moments.filter(m => (m.text.trim() || m.photo || m.demo) && (!shared || m.share)).sort((a,b) => (a.month ?? 13) - (b.month ?? 13));
}
export function firstMoments(s, shared = false) { return meaningfulMoments(s, shared).filter(m => m.tag === '第一次' && m.text.trim()); }
// 成就墙：只取用户主动勾选了标记、且有实际内容的经历；“没那么容易”不被当作“已克服”。
export function achievementMoments(s, shared = false) {
  return meaningfulMoments(s, shared).filter(m => m.marks.length);
}
export const achievementCount = list => list.reduce((count, m) => count + m.marks.length, 0);
export const achievementHeadline = list => {
  const firsts = list.filter(m => m.marks.includes('first')).length;
  const rest = achievementCount(list) - firsts;
  if (firsts && rest) return `记下了 ${firsts} 个第一次，还有 ${rest} 件值得认可的事`;
  if (firsts) return `记下了 ${firsts} 个第一次`;
  if (rest) return `记下了 ${rest} 件值得认可的事`;
  return '';
};
export function hasArchiveInput(raw) {
  const a = normalizeArchive(raw);
  return !!(a.nickname.trim() || a.role || a.nextWords.length || a.moments.some(m => m.text.trim() || m.photo || m.demo) || Object.values(a.evidence).some(v => v.trim()) || a.metrics.some(m => m.amount !== null) || a.shifts.some(p => p.before.trim() || p.after.trim()));
}
const neat = n => Number(n.toFixed(1)).toString();
export function metricResult(m) {
  const kind = METRICS.find(v => v.id === m.kind);
  if (!kind || m.amount === null || !Number.isFinite(Number(m.amount))) return null;
  const amount = Number(m.amount);
  if (amount < 0 || amount > 100000) return null;
  const target = Number(m.target);
  return { ...kind, amount, display: neat(amount), headline: `${neat(amount)} ${kind.unit}`, conversion: m.target !== null && m.target !== '' && target > 0 ? `原计划 ${neat(target)} ${kind.unit}，完成了 ${Math.round(amount / target * 100)}%` : `平均每个月 ${neat(amount / 12)} ${kind.unit}`, formula: m.target !== null && m.target !== '' && target > 0 ? `${neat(amount)} ÷ ${neat(target)} × 100%，四舍五入` : `${neat(amount)} ÷ 12，按全年 12 个月粗算`, estimated: true };
}
export function archiveFacts(s, shared = false) {
  const a = normalizeArchive(s.archive), moments = meaningfulMoments(s, shared), firsts = firstMoments(s, shared), achievements = achievementMoments(s, shared);
  return { ...a, moments, firsts, achievements, numbers: a.metrics.map(metricResult).filter(Boolean), changes: a.shifts.filter(p => p.before.trim() && p.after.trim()) };
}
export function exampleArchive() {
  return normalizeArchive({ nickname: '小见', role: '慢慢建造者', nextWords: ['健康','在场','勇气'],
    moments: [
      { id:'demo-1', month:3, text:'第一次一个人去爬山，走得慢也到达了。',tag:'第一次',marks:['first'],demo:'walk',how:'提前查了路线，也给自己留足了时间。' },
      { id:'demo-2', month:6, text:'做了一个不太圆的蛋糕，朋友还是认真许了愿。',tag:'我做到了',marks:['done','kept'],demo:'cake' },
      { id:'demo-3', month:9, text:'猫睡着的普通下午，我终于没有急着做下一件事。',tag:'普通却很爱',demo:'cat' },
      { id:'demo-4', month:11, text:'第一次在会上主动发言，声音有点抖，也讲完了。',tag:'第一次',marks:['first','crossed'] },
    ], evidence: { body:'散步 36 次，找到了愿意重复的运动。', connection:'好好庆祝了一个朋友的生日。', work:'第一次主动在会上表达想法。', stability:'把租的小屋收拾成了喜欢的样子。', growth:'试着学会做一个蛋糕。', time:'开始给周末留一段空白。' },
    metrics:[{kind:'move',amount:36,target:null},{kind:'make',amount:12,target:12}],
    shifts:[{before:'准备好了，才可以开口。',after:'先开口，才会慢慢准备好。',momentId:'demo-4'},{before:'休息要等到所有事情做完。',after:'休息也是我生活里的一件正事。'}]
  });
}
