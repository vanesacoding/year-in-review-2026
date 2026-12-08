import { createCardDraft, renderReviewCard, renderEntryQr, reviewEntryUrl } from './review-card.mjs';
import { STORAGE_KEY, createState, normalizeState, exampleState, hasInput, buildReport, reportText } from './core.mjs';
import { renderHome, renderStep, renderReport, renderCardPage, esc } from './views.mjs';
import { initShare, handleShareAction, handleShareInput, loadPublicStory, loadTextStory, handleStoryKeys, leaveStory } from './share.mjs';

const main = document.querySelector('#main');
let state = createState(), route = 'home', sample = false, storageOK = true, toastTimer;
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) state = normalizeState(JSON.parse(saved));
} catch { storageOK = false; }
let ownState = state;
let cardDraft, cardSource='', cardPreviewUrl, cardRevision=0, cardTimer;
function ensureCardDraft(){ const key=JSON.stringify({state,sample}); if(key!==cardSource){cardDraft=createCardDraft(state);cardSource=key;} return cardDraft; }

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
  main.innerHTML = route === 'home' ? renderHome(state) : route === 'review' ? renderStep(state, state.step) : route === 'report' ? renderReport(state, sample) : route === 'card' ? renderCardPage(state, sample, ensureCardDraft()) : '<div class="loading-state">正在打开这一年的故事…</div>';
  document.body.dataset.view = route;
  if(route==='card')updateCardPreview();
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
  if (push) history.pushState(null, '', `#${sample && next === 'report' ? 'example' : sample && next === 'card' ? 'card-example' : next === 'review' ? `review/${state.step}` : next}`);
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
function info() {
  document.querySelector('#dialog-content').innerHTML = '<p class="eyebrow">你的记录，由你掌握</p><h2>照片和故事，留在本机。</h2><p>评分、经历、照片和年度故事只在当前浏览器保存与处理。生成长图或网页时，也不会上传到服务器。</p><p>你可以保存图片、下载离线网页，或备份草稿。清除浏览器数据、更换设备后，本机记录无法自动找回。</p>';
  document.querySelector('#info-dialog').showModal();
}

async function updateCardPreview(){
  clearTimeout(cardTimer); const revision=++cardRevision;
  const image=document.querySelector('#review-card-preview'); if(!image)return;
  const frame=image.closest('.card-preview-frame'),status=document.querySelector('.card-preview-status');
  frame.setAttribute('aria-busy','true'); if(status)status.textContent='正在生成年度图…';
  try{
    const blob=await renderReviewCard(state,ensureCardDraft(),{entryUrl:reviewEntryUrl(location.href),sample});
    if(revision!==cardRevision||!image.isConnected)return;
    const old=cardPreviewUrl;cardPreviewUrl=URL.createObjectURL(blob);image.src=cardPreviewUrl;image.hidden=false;
    frame.querySelector('.card-preview-placeholder').hidden=true;
    if(status)status.textContent='已根据你的回顾生成 · 1080 × 1440';
    if(old)URL.revokeObjectURL(old);
  }catch(error){if(revision===cardRevision&&status)status.textContent=error.message;}
  finally{if(revision===cardRevision)frame.setAttribute('aria-busy','false');}
}
async function exportCard(){
  const blob=await renderReviewCard(state,ensureCardDraft(),{entryUrl:reviewEntryUrl(location.href),sample});
  download(blob,`见年-2026-朋友圈年度图${sample?'-示例':''}.png`);
  notify('年度图已生成，保存到相册后即可发朋友圈。');
}

document.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) {
    if (event.target.closest('.brand')) { event.preventDefault(); restoreOwn(); navigate('home'); }
    return;
  }
  const action = element.dataset.action;
  if (action.startsWith('share-') || action.startsWith('story-')) { await handleShareAction(action, element); return; }
  if (action === 'start') { restoreOwn(); navigate('review', hasInput(state) ? state.step : 1); }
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
  else if (action === 'privacy') info(action);
  else if (action === 'close-dialog') document.querySelector('#info-dialog').close();
  else if (action === 'reset') document.querySelector('#reset-dialog').showModal();
  else if (action === 'cancel-reset') document.querySelector('#reset-dialog').close();
  else if (action === 'confirm-reset') { state = createState(); ownState = state; sample = false; save(); document.querySelector('#reset-dialog').close(); navigate('review', 1); notify('已经翻到新的一页。旧版照片草稿仍保存在本机。'); }
  else if (action === 'backup') download(JSON.stringify(state, null, 2), `见年-2026-记录${sample ? '-示例' : ''}.json`, 'application/json');
  else if (action === 'download-text') download(reportText(state, sample), `见年-2026-回顾${sample ? '-示例' : ''}.txt`);
  else if (action === 'card' || action === 'download-card') navigate('card');
  else if (action === 'back-report') navigate('report');
  else if (action === 'save-card' || action === 'save-entry-qr') { element.disabled=true; try { if(action==='save-card')await exportCard();else download(await renderEntryQr(reviewEntryUrl(location.href)),'见年-年度回顾入口二维码.png'); } catch(error){notify(error.message);} finally{element.disabled=false;} }
  else if (action === 'reset-card-copy') {cardDraft=createCardDraft(state);render(false);}
  else if (action === 'copy-review-entry') { const url=reviewEntryUrl(location.href);try{await navigator.clipboard.writeText(url);notify('回顾入口已复制，朋友打开后就能开始。');}catch{document.querySelector('#dialog-content').innerHTML=`<h2>回顾入口</h2><p>朋友打开这个链接，即可开始自己的回顾。</p><input type="text" readonly aria-label="回顾入口链接" value="${esc(url)}">`;document.querySelector('#info-dialog').showModal();} }
  else if (action === 'print') window.print();
  else if (action === 'import') document.querySelector('#import-file').click();
});
document.addEventListener('input', event => {
  const cardField=event.target.dataset.cardField;
  if(cardField&&['title','memory','next','includeMemory','includeNext'].includes(cardField)){
    ensureCardDraft()[cardField]=event.target.type==='checkbox'?event.target.checked:event.target.value;
    if(cardField==='next')cardDraft.nextEdited=true;
    if(cardField==='includeMemory'||cardField==='includeNext'){const target=cardField==='includeMemory'?'memory':'next';const field=main.querySelector('[data-card-field="'+target+'"]');if(field)field.disabled=!event.target.checked;}
    clearTimeout(cardTimer);cardTimer=setTimeout(updateCardPreview,180);return;
  }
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
let legacyShareReady=false;
function initLegacyShare(){if(legacyShareReady)return;legacyShareReady=true;initShare({ main, notify, download, go: () => navigate('card'), refresh: () => render(false), getState: () => ownState });}
function fromHash() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('s=')) { route = 'public'; render(); initLegacyShare(); loadTextStory(hash.slice(2)); return; }
  if (hash === 'card-example' || hash === 'story-example') {if(!sample)ownState=state;sample=true;state=exampleState();navigate('card',null,false);return;}
  if (hash === 'example') { if (!sample) ownState = state; sample = true; state = exampleState(); navigate('report', null, false); }
  else { restoreOwn(); const match = hash.match(/^review\/([1-4])$/); navigate(match ? 'review' : hash === 'report' ? 'report' : hash === 'card' || hash === 'share' ? 'card' : 'home', match?.[1], false); }
}
window.addEventListener('popstate', fromHash);
window.addEventListener('keydown', handleStoryKeys);
const publicId = new URL(location.href).searchParams.get('story');
if (publicId) { route = 'public'; render(); initLegacyShare(); loadPublicStory(publicId); }
else fromHash();
if (!storageOK) document.querySelector('#save-state').textContent = '请及时下载备份';
