import { STORAGE_KEY, createState, normalizeState, exampleState, hasInput, buildReport, reportText } from './core.mjs';
import { renderHome, renderStep, renderReport, esc } from './views.mjs';
import { initShare, renderShareEditor, handleShareAction, handleShareInput, loadPublicStory, loadTextStory, handleStoryKeys, leaveStory } from './share.mjs';

const main = document.querySelector('#main');
let state = createState(), route = 'home', sample = false, storageOK = true, toastTimer;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) state = normalizeState(JSON.parse(saved));
} catch { storageOK = false; }
let ownState = state;

export function notify(message) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer); el.textContent = message; el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), 4300);
}
function save() {
  if (sample) return;
  state.updatedAt = new Date().toISOString(); ownState = state;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); storageOK = true; }
  catch { storageOK = false; }
  document.querySelector('#save-state').textContent = storageOK ? '已自动保存在本机' : '请及时下载备份';
}
function render(focus = true) {
  main.innerHTML = route === 'home' ? renderHome(state) : route === 'review' ? renderStep(state, state.step) : route === 'report' ? renderReport(state, sample) : route === 'share' ? renderShareEditor() : '<div class="loading-state">正在打开这一年的高光…</div>';
  document.body.dataset.view = route;
  if (focus) main.querySelector('[data-page-title]')?.focus({ preventScroll: true });
}
function refresh(key) {
  const y = window.scrollY;
  render(false);
  if (key) main.querySelector(`[data-focuskey="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
  window.scrollTo({ top: y, behavior: 'instant' });
}
function navigate(next, step, push = true) {
  leaveStory();
  route = next;
  if (step) { state.step = Math.max(1, Math.min(4, Number(step))); if (!sample) save(); }
  if (push) history.pushState(null, '', `#${sample && next === 'report' ? 'example' : next === 'review' ? `review/${state.step}` : next}`);
  render(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function restoreOwn() { sample = false; state = ownState; }
function setField(path, value) {
  const keys = path.split('.'); let target = state;
  for (const key of keys.slice(0, -1)) target = target[key];
  target[keys.at(-1)] = value;
}
export function download(content, filename, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function info(kind) {
  const content = document.querySelector('#dialog-content');
  content.innerHTML = kind === 'privacy' ? `<p class="eyebrow">你的生活，由你掌握</p><h2>回顾默认留在本机。</h2><p>你的评分、经历和反思只保存在当前浏览器，不会上传。无需注册，也没有广告或行为追踪。</p><p>照片在编辑时也保存在本机。只有在高光编辑器里确认并点击「尝试发布照片故事」后，选中的照片和文字才会上传。文字故事则直接保存在分享链接中，任何拿到链接的人都能查看，转发后无法撤回。</p><p>你可以在发布的设备上撤回高光链接。清除浏览器数据或更换设备会失去本地草稿和撤回凭据，请保留备份。</p>` : `<p class="eyebrow">关于见年</p><h2>给每一种生活，留一页。</h2><p>灵感来自「人生平衡轮」与年度反思：从感受、生活领域、具体经历，走到下一步行动。</p><p>我们把长问卷缩成四步，不算总分、不做人群排名，也不根据一次选择判断你的性格。</p><p>报告通过确定的本地规则整理，观察会展示依据；建议可以修改或放下。你可以不同意任何一种解读。</p><p>2026 还没结束也没关系。生活在继续，这份回顾也可以继续更新。</p>`;
  document.querySelector('#info-dialog').showModal();
}

async function exportCard() {
  const r = buildReport(state), canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1440;
  const c = canvas.getContext('2d');
  c.fillStyle = '#f5f0e2'; c.fillRect(0, 0, 1080, 1440);
  c.strokeStyle = '#d6d5bd'; c.lineWidth = 2; c.strokeRect(46, 46, 988, 1348);
  c.fillStyle = '#839073'; c.font = '22px "Microsoft YaHei", sans-serif'; c.fillText('见年  /  THE YEAR, THROUGH MY EYES', 85, 117);
  c.fillStyle = '#40513d'; c.font = '270px Georgia, serif'; c.fillText('2026', 68, 405);
  c.fillStyle = '#cc6842'; c.beginPath(); c.arc(940, 386, 17, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#364735'; c.font = '54px "Microsoft YaHei", sans-serif';
  const wrap = (str, x, y, max, lineHeight, lines = 8) => {
    let line = '', n = 0;
    for (const char of str) {
      if (c.measureText(line + char).width > max) { c.fillText(line, x, y); line = char; y += lineHeight; if (++n >= lines - 1) break; }
      else line += char;
    }
    if (line) c.fillText(line, x, y);
    return y;
  };
  wrap(r.title, 86, 525, 890, 86, 2);
  c.font = '30px "Microsoft YaHei", sans-serif'; c.fillStyle = '#a46c45'; c.fillText(r.keywords.join('   /   ') || '风雨彩虹，都是我。', 87, 710);
  c.fillStyle = '#e1e6d4'; c.fillRect(86, 786, 908, 330);
  c.fillStyle = '#7c8c68'; c.font = '22px "Microsoft YaHei", sans-serif'; c.fillText('带给 2027 的一小步', 120, 840);
  c.fillStyle = '#43563b'; c.font = '34px "Microsoft YaHei", sans-serif';
  wrap(r.action || '给真正重要的事，留一点空间。', 120, 917, 830, 58, 3);
  c.font = '22px "Microsoft YaHei", sans-serif'; c.fillStyle = '#8e967f'; c.fillText('每一步，都算数。', 87, 1240);
  c.fillText('我的年度回顾 · 见年', 87, 1300);
  if (sample) { c.fillStyle = '#b7774e'; c.fillText('虚构示例', 850, 1300); }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (blob) download(blob, `见年-2026${sample ? '-示例' : ''}.png`);
}

document.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) {
    if (event.target.closest('.brand')) { event.preventDefault(); restoreOwn(); navigate('home'); }
    return;
  }
  const action = element.dataset.action;
  if (action.startsWith('share-') || action.startsWith('story-')) { await handleShareAction(action, element); return; }
  if (action === 'start') { restoreOwn(); navigate('review', state.step); }
  else if (action === 'home') { restoreOwn(); navigate('home'); }
  else if (action === 'example') { if (!sample) ownState = state; state = exampleState(); sample = true; navigate('report'); }
  else if (action === 'next') navigate('review', state.step + 1);
  else if (action === 'previous') navigate('review', state.step - 1);
  else if (action === 'step') { if (sample) restoreOwn(); navigate('review', element.dataset.step); }
  else if (action === 'report') { if (!sample) save(); navigate('report'); }
  else if (action === 'edit-report' || action === 'edit-plan') { restoreOwn(); navigate('review', action === 'edit-plan' ? 4 : 1); }
  else if (action === 'choice') {
    const { field, value } = element.dataset;
    const keys = field.split('.'); const object = keys.slice(0, -1).reduce((o, k) => o[k], state); const key = keys.at(-1);
    if (Array.isArray(object[key])) {
      if (object[key].includes(value)) object[key] = object[key].filter(v => v !== value);
      else if (object[key].length < Number(element.dataset.max)) object[key].push(value);
      else { notify(`这里最多选 ${element.dataset.max} 个。可以先取消一个。`); return; }
    } else { object[key] = object[key] === value ? '' : value; if (field === 'focus') state.action = ''; }
    save(); refresh(element.dataset.focuskey);
  }
  else if (action === 'energy') { const n = Number(element.dataset.value); state.energy = state.energy === n ? null : n; save(); refresh(element.dataset.focuskey); }
  else if (action === 'score' || action === 'importance') { state.ratings[element.dataset.domain][action === 'score' ? 'satisfaction' : 'importance'] = Number(element.dataset.value); save(); refresh(element.dataset.focuskey); }
  else if (action === 'exclude') { const id = element.dataset.domain; state.ratings[id].excluded = !state.ratings[id].excluded; if (state.ratings[id].excluded && state.focus === id) { state.focus = ''; state.action = ''; } save(); refresh(element.dataset.focuskey); }
  else if (action === 'privacy' || action === 'method') info(action);
  else if (action === 'close-dialog') document.querySelector('#info-dialog').close();
  else if (action === 'reset') document.querySelector('#reset-dialog').showModal();
  else if (action === 'cancel-reset') document.querySelector('#reset-dialog').close();
  else if (action === 'confirm-reset') { state = createState(); ownState = state; sample = false; save(); document.querySelector('#reset-dialog').close(); navigate('review', 1); notify('已经翻到新的一页。高光草稿与已发布链接可在分享编辑器里管理。'); }
  else if (action === 'backup') download(JSON.stringify(state, null, 2), `见年-2026-记录${sample ? '-示例' : ''}.json`, 'application/json');
  else if (action === 'download-text') download(reportText(state, sample), `见年-2026-回顾${sample ? '-示例' : ''}.txt`);
  else if (action === 'download-card') { try { await exportCard(); } catch { notify('卡片暂时没能生成，可以先下载文字回顾。'); } }
  else if (action === 'print') window.print();
  else if (action === 'import') document.querySelector('#import-file').click();
});
document.addEventListener('input', event => {
  const field = event.target.dataset.input;
  if (field) { setField(field, event.target.value); save(); }
  handleShareInput(event);
});
document.addEventListener('change', event => {
  if (event.target.tagName === 'SELECT' && event.target.dataset.input) { setField(event.target.dataset.input, event.target.value); save(); }
  if (event.target.dataset.input?.startsWith('ratings.')) refresh();
});
document.querySelector('#import-file').addEventListener('change', async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    if (file.size > 200000) throw new Error('备份文件过大，请选择见年导出的记录文件。');
    const imported = normalizeState(JSON.parse(await file.text()));
    if (hasInput(ownState)) download(JSON.stringify(ownState, null, 2), '见年-2026-导入前备份.json', 'application/json');
    sample = false; state = imported; ownState = state; save(); navigate('review', state.step); notify('记录已导入。原有记录已尝试下载备份。');
  } catch (error) { notify(error instanceof SyntaxError ? '文件格式不正确，请选择见年导出的 JSON 备份。' : error.message); }
  finally { event.target.value = ''; }
});
initShare({ main, notify, download, go: () => navigate('share'), refresh: () => render(false), getState: () => ownState });
function fromHash() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('s=')) { route = 'public'; render(); loadTextStory(hash.slice(2)); return; }
  if (hash === 'story-example') { restoreOwn(); navigate('home', null, false); handleShareAction('share-example', null); return; }
  if (hash === 'example') { if (!sample) ownState = state; sample = true; state = exampleState(); navigate('report', null, false); }
  else { restoreOwn(); const match = hash.match(/^review\/([1-4])$/); navigate(match ? 'review' : hash === 'report' ? 'report' : hash === 'share' ? 'share' : 'home', match?.[1], false); }
}
window.addEventListener('popstate', fromHash);
window.addEventListener('keydown', handleStoryKeys);
const publicId = new URL(location.href).searchParams.get('story');
if (publicId) { route = 'public'; render(); loadPublicStory(publicId); }
else fromHash();
if (!storageOK) document.querySelector('#save-state').textContent = '请及时下载备份';
