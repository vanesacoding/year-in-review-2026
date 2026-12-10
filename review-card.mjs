import { isMiniTool } from './platform.mjs';
import { buildReport } from './core.mjs';
import { archiveFacts } from './archive-data.mjs';
import { drawYear, drawWorker } from './doodles.mjs';

export const REVIEW_ENTRY = 'https://vanesacoding.github.io/year-in-review-2026/#directory';
const clean = (value, max) => [...String(value ?? '').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
const excerpt = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return [...text].length > max ? clean(text, max - 1) + '…' : text;
};
export function reviewEntryUrl(href = REVIEW_ENTRY) {
  if(isMiniTool()){
    const published=typeof __PUBLISHED_TOOL_ENTRY__==='string'?__PUBLISHED_TOOL_ENTRY__:'';
    try{const entry=new URL(published);if(entry.protocol==='https:'&&!entry.username&&!entry.password)return entry.href;}catch{}
    return REVIEW_ENTRY;
  }
  try {
    const url = new URL(href);
    if (!['https:', 'http:'].includes(url.protocol) || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return REVIEW_ENTRY;
    const entry = new URL('./', url);
    entry.search = ''; entry.hash = 'directory'; entry.username = ''; entry.password = '';
    return entry.href;
  } catch { return REVIEW_ENTRY; }
}
export function createCardDraft(state) {
  const r = buildReport(state), s = r.state;
  let memory = '', memoryLabel = '这一年，值得记住';
  if (s.bright.text.trim()) memory = s.bright.text;
  else if (s.bright.strengths.length) { memory = `我看见了自己的${s.bright.strengths.join('、')}。`; memoryLabel = '这一年，我认出的力量'; }
  else if (s.rain.lessons.length) { memory = `我想带走：${s.rain.lessons.join('、')}。`; memoryLabel = '从这一年带走的体会'; }
  else {const moment=archiveFacts(s,true).moments.find(m=>m.text.trim()&&m.tag!=='没那么容易');if(moment)memory=moment.text;}
  return { title: excerpt(r.title, 36), memory: excerpt(memory, 80), memoryLabel, next: excerpt(r.action, 70), nextLabel: r.actionIsSuggested ? '给明年的一个小建议' : '带给 2027 的一小步', nextEdited: false, includeMemory: !!memory, includeNext: !!r.action };
}
export function cardContent(state, draft = createCardDraft(state)) {
  const r = buildReport(state), defaults = createCardDraft(state);
  return {
    empty: r.empty, title: clean(draft.title, 36) || defaults.title,
    keywords: r.keywords.slice(0, 3),
    strengths: draft.includeMemory === false || !r.state.bright.text.trim() ? [] : r.state.bright.strengths.slice(0, 3),
    memory: draft.includeMemory === false ? '' : clean(draft.memory ?? defaults.memory, 80),
    memoryLabel: defaults.memoryLabel,
    next: draft.includeNext === false ? '' : clean(draft.next ?? defaults.next, 70),
    nextLabel: draft.nextEdited ? '带给 2027 的一小步' : defaults.nextLabel
  };
}
export function makeQr(url, factory = globalThis.qrcode) {
  if (typeof factory !== 'function') throw new Error('二维码暂时没有加载成功，请刷新页面后再试。');
  const qr = factory(0, 'M'); qr.addData(url); qr.make(); return qr;
}
function drawQr(c, qr, x, y, size) {
  const n = qr.getModuleCount(), cell = Math.max(1, Math.floor(size / (n + 8))), side = cell * (n + 8);
  x = Math.round(x + (size - side) / 2); y = Math.round(y + (size - side) / 2);
  c.fillStyle = '#fff'; c.fillRect(x, y, side, side); c.fillStyle = '#171917';
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) if (qr.isDark(row, col)) c.fillRect(x + (col + 4) * cell, y + (row + 4) * cell, cell, cell);
}
function wrap(c, value, x, y, width, height) {
  let line = '';
  for (const char of value) {
    if (c.measureText(line + char).width > width && line) { c.fillText(line, x, y); y += height; line = char; }
    else line += char;
  }
  if (line) c.fillText(line, x, y);
  return y;
}
async function blobOf(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('图片这次没有生成成功，请再试一次。');
  return blob;
}
export async function renderReviewCard(state, draft, { entryUrl = REVIEW_ENTRY, sample = false } = {}) {
  const data = cardContent(state, draft);
  if (data.empty) throw new Error('先留一个真实的选择或片段，再生成属于你的年度图。');
  const qr = makeQr(reviewEntryUrl(entryUrl));
  await document.fonts?.ready;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1440;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('当前浏览器暂时无法生成图片，请换一个浏览器试试。');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 1080, 1440);
  c.fillStyle = '#7a866a'; c.font = '22px "Microsoft YaHei", sans-serif';
  c.fillText('见年  /  MY YEAR IN VIEW', 80, 90);
  if (sample) { c.textAlign = 'right'; c.fillText('虚构示例', 1000, 90); c.textAlign = 'left'; }
  drawYear(c, 82, 144, 880);
  c.fillStyle = '#242820'; c.font = 'bold 48px "Microsoft YaHei", sans-serif';
  wrap(c, data.title, 80, 517, 920, 70);
  c.font = '26px "Microsoft YaHei", sans-serif';
  let tx = 82;
  for (const [i, word] of data.keywords.entries()) {
    const w = c.measureText(word).width + 34, y = 620 + (i % 2 ? 4 : 0);
    c.strokeStyle = '#a9b894'; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(tx, y + 3); c.lineTo(tx + w - 2, y); c.lineTo(tx + w, y + 41); c.lineTo(tx + 1, y + 43); c.closePath(); c.stroke();
    c.fillStyle = '#6d8055'; c.fillText(word, tx + 17, y + 31); tx += w + 18;
  }
  const blocks = [data.memory && { label: data.memoryLabel, text: data.memory }, data.next && { label: data.nextLabel, text: data.next }].filter(Boolean);
  if (blocks.length) {
    const start = blocks.length === 1 ? 784 : 730;
    blocks.forEach((b, i) => {
      const y = start + i * 203;
      c.fillStyle = '#7a8b65'; c.font = '21px "Microsoft YaHei", sans-serif'; c.fillText(b.label, 84, y);
      c.fillStyle = '#343b2b'; c.font = '31px "Microsoft YaHei", sans-serif'; const end=wrap(c, b.text, 84, y + 54, 910, 43);
      if(i===0&&data.memory&&data.strengths.length){c.fillStyle='#899875';c.font='21px "Microsoft YaHei", sans-serif';c.fillText('我认出的力量：'+data.strengths.join(' · '),84,end+35);}
    });
  } else {
    drawWorker(c, 432, 743, 190, 'rest');
    c.fillStyle = '#748265'; c.font = '30px "Microsoft YaHei", sans-serif'; c.textAlign = 'center';
    c.fillText('给这一年的自己，留一页。', 540, 985); c.textAlign = 'left';
  }
  c.strokeStyle = '#d9e0cf'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(80, 1137); c.lineTo(1000, 1140); c.stroke();
  c.fillStyle = '#343b2b'; c.font = '28px "Microsoft YaHei", sans-serif'; c.fillText('你的这一年，也值得被看见。', 80, 1225);
  c.fillStyle = '#849071'; c.font = '23px "Microsoft YaHei", sans-serif'; c.fillText('扫码，开始你的年度回顾。', 80, 1280);
  c.font = '21px "Microsoft YaHei", sans-serif'; c.fillText('2026 → 2027 · 每一步，都算数。', 80, 1360);
  drawWorker(c, 638, 1264, 95, 'grow');
  drawQr(c, qr, 770, 1165, 230);
  c.fillStyle = '#7e896d'; c.font = '17px "Microsoft YaHei", sans-serif'; c.textAlign = 'center'; c.fillText('扫码回顾你的 2026', 885, 1411);
  return blobOf(canvas);
}
export async function renderEntryQr(entryUrl = REVIEW_ENTRY) {
  const qr = makeQr(reviewEntryUrl(entryUrl)), canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 820;
  const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 720, 820);
  drawQr(c, qr, 60, 50, 600);
  c.fillStyle = '#303829'; c.font = 'bold 30px "Microsoft YaHei", sans-serif'; c.textAlign = 'center'; c.fillText('扫码，开始你的 2026 年度回顾', 360, 718);
  c.fillStyle = '#7d8a6b'; c.font = '22px "Microsoft YaHei", sans-serif'; c.fillText('见年 · 好好看见这一年的自己', 360, 768);
  return blobOf(canvas);
}
