import { DOMAINS } from './core.mjs';

export const JOURNEY_VERSION = 2;
export const CHAPTERS = [
  { label: '找回记忆', detail: '记忆簿与成就墙', line: '从一个记得的瞬间开始。', pose: 'carry' },
  { label: '看看生活', detail: '我的生活雷达', line: '把视线拉远，看见生活的全貌。', pose: 'cheer' },
  { label: '想法变了', detail: '以前与现在', line: '有些答案，是这一年慢慢教会的。', pose: 'rest' },
  { label: '续写下一章', detail: '带给2027的一小步', line: '带着这些发现，往前一点点。', pose: 'grow' },
];
export const MEMORY_CUES = [
  { question: '这一年，哪个瞬间\n你还记得？', hint: '翻翻相册。哪张照片，会让你一下想起那一天？', placeholder: '那天在哪里，和谁在一起，发生了什么？写一句就好。' },
  { question: '有哪件事，\n你终于做到了？', hint: '第一次尝试、一个做完的项目，或者坚持了一阵子的小习惯。', placeholder: '今年，我终于……' },
  { question: '哪个普通的日子，\n你其实很喜欢？', hint: '一顿好吃的饭、一次散步、一个让你放松的下午，都可以。', placeholder: '有一天……现在想起来，还是很喜欢。' },
  { question: '这一年，\n谁让你觉得被接住？', hint: '想起一个人、一句话，或一次有人陪着你的时刻。', placeholder: '那一次……' },
  { question: '有哪段不容易，\n你想为自己记一笔？', hint: '不用把它写成励志故事。记下你愿意留下的部分就好。', placeholder: '那段时间……' },
];
export const DOMAIN_PROMPTS = {
  body: ['今年，你有好好\n照顾自己吗？', '想想睡眠、身体和心情。有多少时候，你觉得自己的状态还不错？'],
  connection: ['重要的人，\n离你近吗？', '想想家人、朋友和亲密关系。你感受到陪伴、理解或连接了吗？'],
  work: ['投入的事情，\n让你觉得值得吗？', '工作、学习或日常承担的事，有没有给你价值感和进展感？'],
  stability: ['日子过起来，\n有安定感吗？', '想想住处、生活安排和日常开销，你有多少踏实与安心？'],
  growth: ['你有没有，\n给好奇心留位置？', '想想兴趣、新体验和学到的东西。有没有一些事情，让你觉得自己在生长？'],
  time: ['有没有一些时间，\n真正属于你？', '想想可以自己安排的时刻。你能留出一点空白，做想做的事吗？'],
};
export function activeMoment(s, u = {}) {
  const index = Math.max(0, Math.min(Number(u.moment) || 0, Math.max(0, s.archive.moments.length - 1)));
  return { index, moment: s.archive.moments[index] || { text: '', tag: '值得记住', month: null, marks: [], photo: '', demo: '', how: '', supported: '', share: true } };
}
export const hasMoment = m => !!(m && (m.text.trim() || m.photo || m.demo));
export function carryMoment(s, u = {}) {
  const active = activeMoment(s, u).moment;
  return hasMoment(active) ? active : s.archive.moments.find(hasMoment) || null;
}
export function activeDomain(s, u = {}) {
  return DOMAINS.find(d => d.id === u.domain) || DOMAINS.find(d => !s.ratings[d.id].excluded) || DOMAINS[0];
}
export function completedChapters(s) {
  return [s.archive.moments.some(hasMoment) || !!(s.bright.text.trim() || s.rain.text.trim()),
    DOMAINS.some(d => !s.ratings[d.id].excluded && (s.ratings[d.id].satisfaction !== null || s.ratings[d.id].importance !== null)),
    s.archive.shifts.some(p => p.before.trim() || p.after.trim()), !!s.action.trim()];
}
// Pick up a memory only for a blank reflection, once per session. Never reassign existing text or links.
export function connectBlankReflection(s, index, u, prepared) {
  if (prepared.has(index)) return;
  const p = s.archive.shifts[index], m = carryMoment(s, u);
  if(!p || !m?.id)return;
  prepared.add(index);
  if (!p.before.trim() && !p.after.trim() && !p.momentId) p.momentId = m.id;
}
