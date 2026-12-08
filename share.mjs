import { SHARE_API } from './config.mjs';
import { esc, icon } from './views.mjs';
import { encodeTextStory, decodeTextStory } from './share-codec.mjs';

const THEMES = { sunset: ['落日橘', '#bf4e32', '#fff4df', '#eeb977'], midnight: ['深夜蓝', '#182d4b', '#f1ede0', '#b0c4d9'], meadow: ['青草绿', '#3b5846', '#f4f0dc', '#c3d19b'] };
const freshDraft = () => ({ version: 1, name: '', title: '每一束微光，都算数。', note: '', theme: 'sunset', keywords: [], highlights: [] });
let draft = freshDraft(), ready = false, loading, cfg, db, busy = false, published = [], activeStory, storyIndex = 0, storyContext = '', touchX;
let lastTextShare;
const PUBLIC_KEY = 'jiannian-published-v1';
function showError(error) { cfg.notify(error?.message || '暂时没有完成，请稍后再试。'); }
async function database() {
  if (db) return db;
  return db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('jiannian-media-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('drafts');
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
async function persistDraft() {
  try {
    const conn = await database();
    await new Promise((resolve, reject) => { const tx = conn.transaction('drafts', 'readwrite'); tx.objectStore('drafts').put(structuredClone(draft), '2026'); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
  } catch { cfg.notify('照片草稿暂时无法保存到本机，请保持页面打开，或下载独立分享网页。'); }
}
function loadDraft() {
  if (loading) return loading;
  loading = (async () => {
    try {
      const conn = await database();
      const value = await new Promise((resolve, reject) => { const req = conn.transaction('drafts').objectStore('drafts').get('2026'); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
      if (value?.version === 1 && Array.isArray(value.highlights)) draft = cleanDraft(value);
    } catch { /* Editing still works for this session. */ }
    try { published = JSON.parse(localStorage.getItem(PUBLIC_KEY) || '[]').filter(v => /^[a-f0-9-]{36}$/.test(v.id) && typeof v.token === 'string').slice(0, 30); } catch { published = []; }
    ready = true; if (document.body.dataset.view === 'share') cfg.refresh();
  })();
  return loading;
}
function cleanDraft(value) {
  const t = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  return { version: 1, name: t(value.name, 20), title: t(value.title, 30), note: t(value.note, 80), theme: THEMES[value.theme] ? value.theme : 'sunset', keywords: Array.isArray(value.keywords) ? value.keywords.filter(v => typeof v === 'string').map(v => v.slice(0, 12)).slice(0, 3) : [], highlights: value.highlights.slice(0, 5).map(v => ({ id: typeof v.id === 'string' ? v.id : crypto.randomUUID(), caption: t(v.caption, 100), image: typeof v.image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.image) && v.image.length < 530000 ? v.image : '' })) };
}
function persistPublished() {
  try { localStorage.setItem(PUBLIC_KEY, JSON.stringify(published)); return true; } catch { return false; }
}
export function initShare(config) {
  cfg = config;
  const input = document.createElement('input'); input.id = 'photo-upload'; input.type = 'file'; input.multiple = true; input.accept = 'image/jpeg,image/png,image/webp,image/avif'; input.hidden = true; document.body.append(input);
  input.addEventListener('change', uploadPhotos);
  const modal = document.createElement('dialog'); modal.id = 'story-dialog'; modal.className = 'story-dialog'; document.body.append(modal);
  modal.addEventListener('close', () => { storyContext = ''; });
  modal.addEventListener('touchstart', event => { touchX = event.changedTouches[0]?.clientX; }, { passive: true });
  modal.addEventListener('touchend', storySwipe, { passive: true });
  cfg.main.addEventListener('touchstart', event => { if (storyContext === 'public') touchX = event.changedTouches[0]?.clientX; }, { passive: true });
  cfg.main.addEventListener('touchend', storySwipe, { passive: true });
  loadDraft();
}
function storySwipe(event) {
  if (!storyContext || touchX == null || event.target.closest('button,input,a')) return;
  const dx = event.changedTouches[0]?.clientX - touchX;
  if (Math.abs(dx) > 45) storyMove(dx < 0 ? 1 : -1);
  touchX = null;
}
export function renderShareEditor() {
  if (!ready) return '<div class="loading-state">正在取回你的高光草稿…</div>';
  return `<div class="share-workspace"><div class="share-back"><button type="button" class="text-link" data-action="home">回到年度回顾</button><button type="button" class="text-link" data-action="share-links">管理已发布的链接${published.length ? `（${published.length}）` : ''}</button></div><div class="step-heading"><p class="eyebrow">MY HIGHLIGHTS, MY STORY</p><h1 data-page-title tabindex="-1">把这一年的光，<br>留给自己，也分享给在意的人。</h1><p>几张照片、几句心里话，就是你的年度故事。没有照片，也可以只用文字。</p></div><div class="share-editor-layout"><div class="share-form"><section class="form-paper"><div class="question-title"><h2>这一年的封面</h2><span>会出现在公开分享页</span></div><label class="field-label">你的称呼<span>选填，不需要真实姓名</span><input data-share-field="name" maxlength="20" value="${esc(draft.name)}" placeholder="比如：小林"></label><label class="field-label">故事的名字<input data-share-field="title" maxlength="30" value="${esc(draft.title)}" placeholder="给我的 2026，起个名字"></label><label class="field-label">写给这一年的一句话<span>选填，80 字以内</span><textarea data-share-field="note" maxlength="80" rows="2" placeholder="比如：谢谢那些普通却发着光的日子。">${esc(draft.note)}</textarea></label><div class="theme-choices" role="group" aria-label="分享页颜色">${Object.entries(THEMES).map(([id, [name, bg]]) => `<button type="button" class="theme-chip ${id === draft.theme ? 'selected' : ''}" style="--theme-swatch:${bg}" data-action="share-theme" data-value="${id}" aria-pressed="${id === draft.theme}"><i></i>${name}</button>`).join('')}</div>${cfg.getState().weather.length ? `<button class="text-link" data-action="share-keywords" type="button">${draft.keywords.length ? '移除' : '带入'}我的年度关键词</button>` : ''}</section><section class="form-paper highlights-paper"><div class="question-title"><h2>我的高光片段</h2><span>最多 5 个 · 可随时排序</span></div><p class="field-hint">大成就、小确幸、一顿饭或一次出发，值得记住就好。</p><div class="highlight-list">${draft.highlights.map((h, i) => `<section class="highlight-editor"><div class="highlight-topline"><span>片段 ${i + 1}</span><div><button type="button" data-action="share-up" data-id="${h.id}" ${i === 0 ? 'disabled' : ''} aria-label="片段${i + 1}上移">上移</button><button type="button" data-action="share-down" data-id="${h.id}" ${i === draft.highlights.length - 1 ? 'disabled' : ''} aria-label="片段${i + 1}下移">下移</button><button type="button" data-action="share-remove" data-id="${h.id}" aria-label="移除片段${i + 1}">移除</button></div></div>${h.image ? `<img class="highlight-thumbnail" src="${h.image}" alt="你选择的第${i + 1}张高光照片">` : '<div class="text-highlight-symbol" aria-hidden="true">✳</div>'}<label class="field-label">给这个片段配一句话<textarea rows="2" data-share-caption="${h.id}" maxlength="100" placeholder="那天发生了什么？为什么想把它留住？">${esc(h.caption)}</textarea></label></section>`).join('') || '<div class="upload-empty"><span>✳</span><p>这里等着，你想留下的一束光。</p><small>照片只会在你确认发布后上传</small></div>'}</div><div class="highlight-add">${draft.highlights.length < 5 ? `<button type="button" class="button secondary" data-action="share-photo">${icon('photo')}选择照片</button><button type="button" class="button secondary" data-action="share-text">${icon('plus')}添加文字片段</button>` : '<p class="field-hint">5 个片段已经装满这一页，也足够闪亮。</p>'}</div><p class="photo-help">支持 JPG / PNG / WebP / AVIF，每张原图不超过 15 MB。会自动压缩，移除照片定位等原始信息。</p>${cfg.getState().bright.text.trim() ? '<button type="button" class="text-link" data-action="share-bright">把我的微光片段加进来</button>' : ''}</section></div><aside class="share-preview-aside"><div class="phone-preview theme-${draft.theme}" style="--story-bg:${THEMES[draft.theme][1]};--story-fg:${THEMES[draft.theme][2]};--story-accent:${THEMES[draft.theme][3]}"><div class="phone-speaker"></div><span class="phone-kicker">MY YEAR IN VIEW</span><div class="phone-year">2026<span>✳</span></div><h2 id="preview-title">${esc(draft.title || '我的 2026')}</h2><p id="preview-name">${esc(draft.name ? `${draft.name}的年度故事` : '一些值得记住的，属于我的时刻。')}</p><div class="phone-photo-stack">${draft.highlights.find(h => h.image) ? `<img src="${draft.highlights.find(h => h.image).image}" alt="封面中的高光照片">` : '<span>KEEP THE LIGHT.</span>'}</div><span class="phone-footer">风雨彩虹，都是我。 · 见年</span></div><button type="button" class="button secondary preview-story-button" data-action="share-preview">预览完整故事</button><button type="button" class="text-link" data-action="share-preview-cover">保存高光封面图</button><div class="publish-paper"><h2>准备分享这一年的光</h2><p class="service-notice">照片故事的云端发布仍在验证，当前测试网络连接受限。文字故事链接、封面和完整网页下载均可使用。</p><p>会公开：上方封面、选中的片段与照片。<br>评分、风雨片段与私人报告不会带入。</p><label class="publish-consent"><input type="checkbox" id="publish-consent">我确认这些照片与文字可以公开，拥有相应的分享权利。</label><button type="button" class="button primary" data-action="share-text-link">生成文字故事分享链接</button><p class="text-share-help">分享封面与片段文字，无需云端存储；链接转发后无法撤回。</p><button type="button" class="button secondary" id="publish-button" data-action="share-publish">尝试发布照片故事</button><p class="publish-footnote">照片故事发布成功后，链接 90 天有效。<br>可在当前设备撤回；每次发布生成新链接。</p><button type="button" class="text-link" data-action="share-download">下载独立分享网页</button></div></aside></div></div>`;
}
export function handleShareInput(event) {
  const field = event.target.dataset.shareField, captionId = event.target.dataset.shareCaption;
  if (field && ['name', 'title', 'note'].includes(field)) {
    draft[field] = event.target.value;
    const live = document.querySelector(field === 'title' ? '#preview-title' : field === 'name' ? '#preview-name' : '#unused');
    if (live) live.textContent = field === 'name' ? draft.name ? `${draft.name}的年度故事` : '一些值得记住的，属于我的时刻。' : draft.title || '我的 2026';
    persistDraft();
  }
  if (captionId) { const item = draft.highlights.find(h => h.id === captionId); if (item) { item.caption = event.target.value; persistDraft(); } }
}
async function compressPhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) throw new Error('这张照片暂不支持，请换成 JPG、PNG、WebP 或 AVIF。');
  if (file.size > 15 * 1024 * 1024) throw new Error('有一张照片超过 15 MB，请选择小一点的图片。');
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('照片无法打开，请换一张常见格式的图片。'); }
  if (bitmap.width * bitmap.height > 100000000) { bitmap.close(); throw new Error('这张照片分辨率过高，请缩小后再试。'); }
  const canvas = document.createElement('canvas');
  let scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height)), result;
  for (let i = 0; i < 5; i++) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL('image/jpeg', .78 - i * .055);
    if (result.length < 480000) break; scale *= .82;
  }
  bitmap.close();
  if (!result || result.length > 520000) throw new Error('这张照片暂时无法压缩到合适大小，请换一张试试。');
  return result;
}
async function uploadPhotos(event) {
  const files = [...event.target.files || []]; event.target.value = ''; if (!files.length) return;
  const allowed = Math.min(files.length, 5 - draft.highlights.length);
  if (allowed < files.length) cfg.notify(`这次可以再添加 ${allowed} 张，最多保留 5 个片段。`);
  busy = true;
  try {
    for (const file of files.slice(0, allowed)) {
      const image = await compressPhoto(file);
      draft.highlights.push({ id: crypto.randomUUID(), image, caption: '' });
    }
    await persistDraft(); cfg.refresh(); cfg.notify('照片已放进本机草稿，预览满意后再发布。');
  } catch (error) { cfg.refresh(); showError(error); await persistDraft(); }
  finally { busy = false; }
}
function validatedStory() {
  const story = cleanDraft(draft);
  story.highlights = story.highlights.filter(h => h.image || h.caption.trim());
  if (!story.highlights.length) throw new Error('先添加一张照片或一句高光文字，再试试。');
  story.title = story.title.trim() || '每一束微光，都算数。';
  return story;
}
function storyMarkup() {
  const s = activeStory, theme = THEMES[s.theme] || THEMES.sunset, total = s.highlights.length + 2;
  const first = storyIndex === 0, last = storyIndex === total - 1, current = s.highlights[storyIndex - 1];
  const content = first ? `<div class="story-cover"><p class="story-eyebrow">${esc(s.name ? `${s.name}的年度故事` : 'MY YEAR, MY STORY')}</p><div class="story-year">2026<span>✳</span></div><h1>${esc(s.title)}</h1>${s.keywords.length ? `<div class="story-keywords">${s.keywords.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : ''}<p class="story-note">${esc(s.note || '一些普通却发着光的日子，值得被记住。')}</p><div class="story-cover-line"></div><p class="story-swipe-hint">点按下方，或左右滑动，走进我的这一年</p></div>` : last ? `<div class="story-ending"><span class="story-end-star">✳</span><p class="story-eyebrow">TO ALL THE DAYS AHEAD</p><h1>风雨彩虹，<br>都是我。</h1><p>${esc(s.note || '谢谢所有的相遇，也谢谢一直向前的自己。')}</p><div class="story-ending-year">2027</div><span>下一章，慢慢写。</span><a class="button story-create" href="${esc(location.origin + location.pathname)}#share" target="_blank" rel="noopener">制作我的年度高光</a></div>` : `<div class="story-moment ${current.image ? 'has-photo' : 'text-only'}"><p class="story-eyebrow">MY LITTLE HIGHLIGHT <span>${String(storyIndex).padStart(2, '0')} / ${String(s.highlights.length).padStart(2, '0')}</span></p>${current.image ? `<div class="story-photo-frame"><img src="${current.image}" alt="${esc(current.caption || `年度高光照片 ${storyIndex}`)}"></div>` : '<span class="text-story-star">✳</span>'}<div class="story-caption"><span>这一刻，值得记住。</span><h1>${esc(current.caption || '有些美好，不用太多解释。')}</h1></div></div>`;
  return `<section class="story-shell" style="--story-bg:${theme[1]};--story-fg:${theme[2]};--story-accent:${theme[3]}" aria-label="2026年度高光故事"><div class="story-progress" role="group" aria-label="故事页码">${Array.from({ length: total }, (_, i) => `<button type="button" aria-label="跳到第 ${i + 1} 页，共 ${total} 页" data-action="story-jump" data-index="${i}" class="${i <= storyIndex ? 'filled' : ''}" ${storyIndex === i ? 'aria-current="page"' : ''}></button>`).join('')}</div><div class="story-topbar"><span>见年 · YEAR IN VIEW</span>${storyContext === 'preview' ? '<button type="button" data-action="story-close" aria-label="关闭故事预览">关闭预览</button>' : '<a href="' + esc(location.origin + location.pathname) + '">写我的 2026</a>'}</div><div class="story-content" aria-live="polite">${content}</div><div class="story-bottom"><button type="button" data-action="story-prev" ${first ? 'disabled' : ''}>上一页</button><span>${storyIndex + 1} / ${total}</span><button type="button" data-action="${last ? 'story-replay' : 'story-next'}">${last ? '再看一次' : '下一页'}</button></div></section>`;
}
function refreshStory() {
  const host = storyContext === 'preview' ? document.querySelector('#story-dialog') : cfg.main;
  host.innerHTML = storyMarkup();
}
function storyMove(delta) { storyIndex = Math.max(0, Math.min(activeStory.highlights.length + 1, storyIndex + delta)); refreshStory(); }
export function handleStoryKeys(event) {
  if (!storyContext || event.target.closest('input,textarea')) return;
  if (event.key === 'ArrowRight') { event.preventDefault(); storyMove(1); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); storyMove(-1); }
}
export function leaveStory() {
  storyContext = ''; activeStory = null; storyIndex = 0;
  const modal = document.querySelector('#story-dialog'); if (modal?.open) modal.close();
}
async function responseJSON(response) {
  let result; try { result = await response.json(); } catch { throw new Error('分享服务暂时没有回应，请稍后再试。'); }
  if (!response.ok) { const error = new Error(result.error || '操作暂时没有完成，请稍后再试。'); error.status = response.status; throw error; }
  return result;
}
function api(path, options = {}) {
  return fetch(`${SHARE_API}${path}`, { ...options, signal: AbortSignal.timeout(30000) }).then(responseJSON).catch(error => {
    if (error instanceof TypeError) throw new Error('线上分享服务暂时连接不上。照片仍在本机，可以先预览或下载独立分享网页。');
    throw error;
  });
}
export async function loadPublicStory(id) {
  document.body.dataset.view = 'public';
  if (!/^[a-f0-9-]{36}$/.test(id) || !SHARE_API) { publicError('这份年度故事暂时无法打开。'); return; }
  try {
    const response = await api(`/api/stories/${id}`); activeStory = cleanDraft(response.story); storyIndex = 0; storyContext = 'public';
    document.title = `${activeStory.name ? `${activeStory.name}的` : ''}2026 · ${activeStory.title} | 见年`;
    refreshStory();
  } catch (error) { publicError(error.name === 'TimeoutError' ? '加载有点慢，请稍后再打开这份故事。' : error.message, error.status === 404 || error.status === 410); }
}
export async function loadTextStory(capsule) {
  document.body.dataset.view = 'public';
  try {
    activeStory = await decodeTextStory(capsule); storyIndex = 0; storyContext = 'public';
    document.title = `2026 · ${activeStory.title} | 见年`;
    refreshStory();
  } catch (error) { publicError(error.message, false, '请确认链接完整，或让朋友重新发送。'); }
}
async function createTextLink() {
  if (!document.querySelector('#publish-consent')?.checked) throw new Error('请先确认选中的文字可以公开。');
  const { capsule, story } = await encodeTextStory(validatedStory());
  const url = new URL(location.origin + location.pathname); url.hash = `s=${capsule}`;
  lastTextShare = { url: url.href, title: story.title, story };
  document.querySelector('#dialog-content').innerHTML = `<p class="eyebrow">文字故事，已经准备好了</p><h2>你的年度高光，可以分享了。</h2><p>这个链接直接包含你选中的封面与高光文字，无需登录或上传到存储服务。照片可通过独立网页保存。</p><p class="text-link-warning">文字保存在链接里，转发后无法撤回。请确认只包含你愿意公开的内容。</p><input class="share-link-input" aria-label="文字高光公开链接" readonly value="${esc(url.href)}"><div class="share-result-actions"><button type="button" class="button primary" data-action="share-text-copy">复制分享链接</button><button type="button" class="button secondary" data-action="share-text-cover">保存二维码封面</button><a class="button secondary" href="${esc(url.href)}" target="_blank" rel="noopener">打开文字分享页</a></div>`;
  document.querySelector('#info-dialog').showModal();
}
function publicError(message, missing = false, description = '') { cfg.main.innerHTML = `<div class="empty-report"><p class="eyebrow">每一段故事，都值得好好收藏</p><h1>${esc(message)}</h1><p>${description || (missing ? '链接可能已被作者撤回，或已过 90 天有效期。' : '分享服务暂时未能连接，可以稍后再试。')}</p><a class="button primary" href="${esc(location.origin + location.pathname)}">写下我的 2026</a></div>`; }
async function publish() {
  if (busy) return;
  const story = validatedStory();
  if (!document.querySelector('#publish-consent')?.checked) throw new Error('请先确认上方选中的照片与文字可以公开。');
  if (!SHARE_API) throw new Error('线上分享服务尚未连接。可以先预览或下载独立分享网页。');
  busy = true; const btn = document.querySelector('#publish-button'); btn.disabled = true; btn.textContent = '正在制作你的分享页…';
  try {
    const session = await api('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const token = crypto.randomUUID() + crypto.randomUUID();
    const result = await api('/api/stories', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` }, body: JSON.stringify({ story, ownerToken: token }) });
    const url = new URL(location.origin + location.pathname); url.searchParams.set('story', result.id);
    const record = { id: result.id, token, url: url.href, title: story.title, createdAt: new Date().toISOString(), expiresAt: result.expiresAt };
    published.unshift(record); published = published.slice(0, 30);
    const saved = persistPublished();
    publishedDialog(record, !saved);
  } finally { busy = false; if (btn.isConnected) { btn.disabled = false; btn.textContent = '尝试发布照片故事'; } }
}
function publishedDialog(record, storageFailed = false) {
  const content = document.querySelector('#dialog-content');
  content.innerHTML = `<p class="eyebrow">这束光，可以出发了</p><h2>你的年度故事已发布。</h2><p>把链接发给朋友，或保存带二维码的封面图发朋友圈。</p><input class="share-link-input" aria-label="年度高光公开链接" readonly value="${esc(record.url)}"><div class="share-result-actions"><button class="button primary" data-action="share-copy" data-id="${record.id}" type="button">复制分享链接</button><button class="button secondary" data-action="share-native" data-id="${record.id}" type="button">系统分享</button><button class="button secondary" data-action="share-cover" data-id="${record.id}" type="button">保存朋友圈封面</button><a class="button secondary" href="${esc(record.url)}" target="_blank" rel="noopener">打开分享页</a></div><p class="wechat-note">在微信中打开后，可用右上角菜单分享给朋友或朋友圈；是否能直接分享由微信决定。也可以发封面图，让朋友扫码看故事。</p>${storageFailed ? '<p>当前浏览器无法保存撤回凭据。请下载下方凭据后妥善保留。</p>' : ''}<button type="button" class="text-link" data-action="share-receipt" data-id="${record.id}">下载撤回凭据</button>`;
  document.querySelector('#info-dialog').showModal();
}
async function copy(value) {
  try { await navigator.clipboard.writeText(value); cfg.notify('链接已复制，可以粘贴给朋友。'); }
  catch { cfg.notify('请长按或选中上方链接，复制后分享。'); document.querySelector('.share-link-input')?.select(); }
}
function manageLinks() {
  document.querySelector('#dialog-content').innerHTML = `<p class="eyebrow">我发布过的光</p><h2>管理我的分享链接</h2><p>撤回后，朋友将无法再打开这份故事。</p>${published.map(r => `<section class="published-record"><strong>${esc(r.title)}</strong><p>${new Date(r.createdAt).toLocaleDateString('zh-CN')} 发布 · 90 天有效</p><div><button type="button" data-action="share-open-result" data-id="${r.id}">查看与分享</button><button type="button" data-action="share-revoke" data-id="${r.id}">撤回此链接</button></div></section>`).join('') || '<p>当前设备上还没有已发布的链接。</p>'}<label class="text-link receipt-import-label">导入撤回凭据<input id="receipt-import" type="file" accept="application/json,.json" hidden></label>`;
  document.querySelector('#info-dialog').showModal();
  document.querySelector('#receipt-import')?.addEventListener('change', async event => {
    try {
      const f = event.target.files?.[0]; if (!f || f.size > 5000) throw new Error('请使用下载的撤回凭据。');
      const r = JSON.parse(await f.text());
      if (r.kind !== 'jiannian-revoke' || !/^[a-f0-9-]{36}$/.test(r.id) || !/^[a-f0-9-]{72}$/.test(r.token)) throw new Error('这不是有效的撤回凭据。');
      const url = new URL(location.origin + location.pathname); url.searchParams.set('story', r.id);
      const safe = { id: r.id, token: r.token, title: typeof r.title === 'string' ? r.title.slice(0, 30) : '我的年度高光', createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(), url: url.href };
      published = [safe, ...published.filter(p => p.id !== r.id)].slice(0, 30); persistPublished(); manageLinks(); cfg.notify('凭据已导入，可以撤回对应链接。');
    } catch (error) { showError(error); }
  });
}
async function saveCover(record = null) {
  const story = record?.story || (record ? (await api(`/api/stories/${record.id}`)).story : validatedStory()), theme = THEMES[story.theme] || THEMES.sunset;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1440;
  const c = canvas.getContext('2d'); c.fillStyle = theme[1]; c.fillRect(0, 0, 1080, 1440);
  c.strokeStyle = theme[3] + '66'; c.strokeRect(45, 45, 990, 1350);
  c.fillStyle = theme[3]; c.font = '24px "Microsoft YaHei",sans-serif'; c.fillText('见年  /  MY YEAR IN VIEW', 85, 115);
  c.fillStyle = theme[2]; c.font = '235px Georgia,serif'; c.fillText('2026', 70, 365);
  c.font = '48px "Microsoft YaHei",sans-serif';
  let text = '', y = 467; for (const char of story.title) { if (c.measureText(text + char).width > 900) { c.fillText(text, 85, y); y += 72; text = char; } else text += char; } c.fillText(text, 85, y);
  const photo = story.highlights.find(h => h.image)?.image;
  if (photo) { const im = new Image(); im.src = photo; await im.decode(); const ratio = Math.max(890 / im.width, 430 / im.height); c.save(); c.beginPath(); c.rect(95, 640, 890, 430); c.clip(); c.drawImage(im, 95 + (890 - im.width * ratio) / 2, 640 + (430 - im.height * ratio) / 2, im.width * ratio, im.height * ratio); c.restore(); }
  else { c.fillStyle = theme[3]; c.font = '190px Georgia,serif'; c.fillText('✳', 425, 935); }
  c.fillStyle = theme[2]; c.font = '27px "Microsoft YaHei",sans-serif'; c.fillText(story.name ? `${story.name}的年度故事` : '风雨彩虹，都是我。', 85, 1175);
  c.font = '21px "Microsoft YaHei",sans-serif'; c.fillStyle = theme[3]; c.fillText(record ? '长按识别二维码，看我的 2026' : '一些值得记住的，属于我的时刻。', 85, 1230);
  c.fillText('一些普通却发着光的日子。', 85, 1275);
  if (record && typeof window.qrcode === 'function') {
    const qr = window.qrcode(0, 'M'); qr.addData(record.url); qr.make(); const count = qr.getModuleCount(); const module = Math.max(2, Math.floor(220 / (count + 8))); const side = module * (count + 8), x = 980 - side, yy = 1370 - side;
    c.fillStyle = '#fff'; c.fillRect(x, yy, side, side); c.fillStyle = '#23352b';
    for (let row = 0; row < count; row++) for (let col = 0; col < count; col++) if (qr.isDark(row, col)) c.fillRect(x + (col + 4) * module, yy + (row + 4) * module, module, module);
  } else if (record) { c.fillStyle = theme[3]; c.font = '14px sans-serif'; c.fillText(record.url, 85, 1325, 900); }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); if (blob) cfg.download(blob, '我的2026-朋友圈封面.png');
}
function downloadPage() {
  const s = validatedStory(), th = THEMES[s.theme];
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(s.title)} · 见年</title><style>*{box-sizing:border-box}html{scroll-snap-type:y mandatory}body{margin:0;background:${th[1]};color:${th[2]};font-family:system-ui,"Microsoft YaHei",sans-serif}section{min-height:100svh;scroll-snap-align:start;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:35px 25px;text-align:center;max-width:600px;margin:auto;position:relative}h1{font-size:33px;line-height:1.6;font-weight:500;white-space:pre-wrap}p{line-height:1.9;font-size:15px;opacity:.85;white-space:pre-wrap}small{color:${th[3]}}strong{font:110px Georgia,serif;letter-spacing:-.07em}img{width:100%;max-height:62svh;object-fit:contain;border:8px solid ${th[2]};transform:rotate(-2deg)}.star{font-size:100px;color:${th[3]}}footer{font-size:12px;margin-top:40px;opacity:.6}</style></head><body><section><small>见年 · MY YEAR IN VIEW</small><strong>2026</strong><h1>${esc(s.title)}</h1><p>${esc(s.name ? `${s.name}的年度故事` : '')}</p><p>${esc(s.note || '一些普通却发着光的日子，值得被记住。')}</p><footer>向下滑动，走进我的这一年</footer></section>${s.highlights.map((h, i) => `<section><small>MY HIGHLIGHT · ${i + 1}</small>${h.image ? `<img src="${h.image}" alt="${esc(h.caption || '我的高光照片')}">` : '<div class="star">✳</div>'}<h1>${esc(h.caption || '有些美好，不用太多解释。')}</h1></section>`).join('')}<section><div class="star">✳</div><h1>风雨彩虹，都是我。</h1><p>${esc(s.note || '谢谢所有的相遇，也谢谢一直向前的自己。')}</p><strong>2027</strong><p>下一章，慢慢写。</p><footer>我的年度高光 · 见年</footer></section></body></html>`;
  cfg.download(html, '我的2026-高光故事.html', 'text/html;charset=utf-8');
}
export async function handleShareAction(action, element) {
  try {
    if (action === 'share-editor') { await loadDraft(); cfg.go(); }
    else if (action === 'share-example') {
      const photo = await fetch('./assets/story-sample.jpg').then(r => { if (!r.ok) throw new Error('示例照片暂时没有加载成功，请稍后再试。'); return r.blob(); });
      const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(photo); });
      activeStory = { version: 1, name: '示例小林', title: '这一年，我收集了一些光。', note: '这是一份虚构示例。普通的日子，也有值得珍藏的闪光。', theme: 'meadow', keywords: ['探索', '微光', '扎根'], highlights: [{ id: 'example-photo', caption: '把脚步放慢一点，也看见了路上的风景。', image: data }, { id: 'example-text', caption: '终于开始做一件想做很久的事。原来不用等到准备完美，才值得出发。', image: '' }] };
      storyContext = 'preview'; storyIndex = 0; refreshStory(); document.querySelector('#story-dialog').showModal();
    }
    else if (action === 'share-photo') { if (!busy) document.querySelector('#photo-upload').click(); }
    else if (action === 'share-text' || action === 'share-bright') {
      if (busy) return; if (draft.highlights.length >= 5) throw new Error('最多保留 5 个片段，可以先移除一个。');
      draft.highlights.push({ id: crypto.randomUUID(), image: '', caption: action === 'share-bright' ? cfg.getState().bright.text.slice(0, 100) : '' }); await persistDraft(); cfg.refresh();
    }
    else if (action === 'share-remove') { if (busy) return; draft.highlights = draft.highlights.filter(h => h.id !== element.dataset.id); await persistDraft(); cfg.refresh(); }
    else if (action === 'share-up' || action === 'share-down') { const i = draft.highlights.findIndex(h => h.id === element.dataset.id), j = i + (action === 'share-up' ? -1 : 1); if (i >= 0 && j >= 0 && j < draft.highlights.length) { [draft.highlights[i], draft.highlights[j]] = [draft.highlights[j], draft.highlights[i]]; await persistDraft(); cfg.refresh(); } }
    else if (action === 'share-theme') { draft.theme = THEMES[element.dataset.value] ? element.dataset.value : 'sunset'; await persistDraft(); cfg.refresh(); }
    else if (action === 'share-keywords') { draft.keywords = draft.keywords.length ? [] : [...cfg.getState().weather]; await persistDraft(); cfg.refresh(); }
    else if (action === 'share-preview') { activeStory = validatedStory(); storyContext = 'preview'; storyIndex = 0; refreshStory(); document.querySelector('#story-dialog').showModal(); }
    else if (action === 'story-close') document.querySelector('#story-dialog').close();
    else if (action === 'story-next') storyMove(1);
    else if (action === 'story-prev') storyMove(-1);
    else if (action === 'story-jump') { storyIndex = Math.max(0, Math.min(activeStory.highlights.length + 1, Number(element.dataset.index))); refreshStory(); }
    else if (action === 'story-replay') { storyIndex = 0; refreshStory(); }
    else if (action === 'share-publish') await publish();
    else if (action === 'share-download') downloadPage();
    else if (action === 'share-preview-cover') await saveCover();
    else if (action === 'share-text-link') await createTextLink();
    else if (action === 'share-text-copy' && lastTextShare) await copy(lastTextShare.url);
    else if (action === 'share-text-cover' && lastTextShare) await saveCover(lastTextShare);
    else if (action === 'share-links') manageLinks();
    else {
      const record = published.find(p => p.id === element.dataset.id); if (!record) return;
      if (action === 'share-open-result') { document.querySelector('#info-dialog').close(); publishedDialog(record); }
      else if (action === 'share-copy') await copy(record.url);
      else if (action === 'share-native') { if (navigator.share) { try { await navigator.share({ title: `我的2026 · ${record.title}`, text: '一些普通却发着光的日子，想与你分享。', url: record.url }); } catch (e) { if (e.name !== 'AbortError') await copy(record.url); } } else await copy(record.url); }
      else if (action === 'share-cover') await saveCover(record);
      else if (action === 'share-receipt') cfg.download(JSON.stringify({ kind: 'jiannian-revoke', ...record }, null, 2), '见年-分享撤回凭据-请勿公开.json', 'application/json');
      else if (action === 'share-revoke') { element.disabled = true; try { await api(`/api/stories/${record.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${record.token}` } }); published = published.filter(p => p.id !== record.id); persistPublished(); manageLinks(); cfg.notify('链接已撤回，照片与文字已从分享存储删除。'); } finally { if (element.isConnected) element.disabled = false; } }
    }
  } catch (error) { showError(error.name === 'TimeoutError' ? '网络有点慢，请稍后重试。照片草稿还在本机。' : error); }
}
