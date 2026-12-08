import { browserDownload, requestPrint } from './platform-web.mjs';
import { renderGridPage, planGridPages } from './archive-canvas.mjs';
import { metricResult } from './archive-data.mjs';
import { hydratePhotos, connectPhotos, storePhoto } from './photo-store.mjs';
import { isMiniTool, readLocal, writeLocal, saveImage, adaptNativeInsets } from './platform.mjs';
import { zipImages } from './zip.mjs';
import { reviewEntryUrl } from './review-card.mjs';
import { STORAGE_KEY, createState, normalizeState, exampleState, hasInput, reportText } from './core.mjs';
import { renderHome, renderStep, renderReport, renderCardPage } from './views.mjs';
import { initShare, handleShareAction, handleShareInput, loadPublicStory, loadTextStory, handleStoryKeys, leaveStory } from './share.mjs';

const main = document.querySelector('#main');
let state = createState(), route = 'home', sample = false, toastTimer;
let ownState = state, storageReadFailed = false;
let gridOptions = { map: false }, gridBlobs = [], gridBusy = false;
function save() {
  if (sample) return;
  state.updatedAt = new Date().toISOString(); ownState = state;
  if(storageReadFailed){document.querySelector('#save-state').textContent='记录未保存，请保留本页';return;}
  document.querySelector('#save-state').textContent='正在保存…';
  writeLocal(STORAGE_KEY,JSON.stringify(state)).then(()=>{document.querySelector('#save-state').textContent='已自动保存在本机';}).catch(()=>{document.querySelector('#save-state').textContent='保存未成功，请保留本页';});
}
function render(focus = true) {
  main.innerHTML = route === 'home' ? renderHome(state) : route === 'review' ? renderStep(state, state.step) : route === 'report' ? renderReport(state, sample) : route === 'card' ? (hasInput(state) || sample ? renderCardPage(state, sample, gridOptions) : renderCardPage(state, sample, gridOptions, true)) : '<div class="loading-state">正在打开这一年的故事…</div>';
  document.body.dataset.view = route;
  document.body.classList.toggle('in-minitool',isMiniTool());
  hydratePhotos(state).then(()=>{connectPhotos(main);});
  if(isMiniTool())main.querySelectorAll('[data-action=import],[data-action=backup],[data-action=print],[data-action=download-text]').forEach(el=>el.hidden=true);
  if(route==='card')updateGridPreview();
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
export function notify(message) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer); el.textContent = message; el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), 4300);
}
export function download(content, filename, type = 'text/plain;charset=utf-8') {
  if(isMiniTool()){notify('请使用图片保存，把年度回顾留到相册。');return;}
  browserDownload(content,filename,type);
}
function info() {
  document.querySelector('#dialog-content').innerHTML = '<p class="eyebrow">你的记录，由你掌握</p><h2>照片和故事，留在本机。</h2><p>评分、经历、照片和年度回顾只在当前浏览器保存与处理。生成九宫格或网页时，也不会上传到服务器。</p><p>你可以保存图片、下载离线网页，或备份草稿。清除浏览器数据、更换设备后，本机记录无法自动找回。</p>';
  document.querySelector('#info-dialog').showModal();
}

// ===== 九宫格：预览、快照导出 =====
async function updateGridPreview() {
  const cells = [...main.querySelectorAll('[data-grid-cell]')];
  if (!cells.length || gridBusy) return;
  const status = main.querySelector('.card-preview-status');
  if (!hasInput(state) && !sample) { if (status) status.textContent = '还没有可以排版的回顾。'; return; }
  cells.forEach(cell => { const img = cell.querySelector('img'); const ph = cell.querySelector('.grid-cell-placeholder'); if (img) img.hidden = true; if (ph) ph.textContent = '生成中…'; });
  if (status) status.textContent = '正在生成九宫格…';
  try {
    const captured = normalizeState(state), capturedSample = sample, entryUrl = reviewEntryUrl(location.href);
    await hydratePhotos(captured);
    const slots = planGridPages(captured, gridOptions);
    gridBlobs = [];
    for (let i = 0; i < 9; i++) {
      const blob = await renderGridPage(captured, slots[i], { index: i, entryUrl, sample: capturedSample });
      gridBlobs[i] = blob;
      const cell = cells[i]; if (!cell || !cell.isConnected) return;
      const img = cell.querySelector('img'); const ph = cell.querySelector('.grid-cell-placeholder');
      if (img) { const old = img.src; img.src = URL.createObjectURL(blob); img.hidden = false; if (old) URL.revokeObjectURL(old); }
      if (ph) ph.hidden = true;
      if (status) status.textContent = `已生成 ${i + 1} / 9 张…`;
    }
    if (status) status.textContent = '九宫格已生成，可以保存了。';
  } catch (error) {
    if (status) status.textContent = error.message || '九宫格生成失败，请再试一次。';
  }
}
async function saveGrid() {
  if (gridBusy) return;
  gridBusy = true;
  const button = main.querySelector('.grid-save-button'); if (button) button.disabled = true;
  try {
    // 数据快照：导出中途的修改不会混入这次输出
    const captured = normalizeState(state), capturedSample = sample, entryUrl = reviewEntryUrl(location.href);
    await hydratePhotos(captured);
    const slots = planGridPages(captured, gridOptions);
    if (isMiniTool()) {
      for (let i = 0; i < 9; i++) {
        notify(`正在保存第 ${i + 1} / 9 张…`);
        const blob = await renderGridPage(captured, slots[i], { index: i, entryUrl, sample: capturedSample });
        await saveImage(blob, '', download);
      }
      notify('九张图已存入相册，按 01–09 顺序发朋友圈。');
    } else {
      const files = [];
      for (let i = 0; i < 9; i++) {
        const blob = await renderGridPage(captured, slots[i], { index: i, entryUrl, sample: capturedSample });
        files.push({ name: `${String(i + 1).padStart(2, '0')}.png`, blob });
      }
      download(await zipImages(files), `见年-2026-九宫格${capturedSample ? '-示例' : ''}.zip`, 'application/zip');
      notify('ZIP 已下载，解压后按 01–09 编号顺序选择九张图发朋友圈。');
    }
  } catch (error) { notify(error.message || '九宫格保存失败，请再试一次。'); }
  finally { gridBusy = false; if (button && button.isConnected) button.disabled = false; }
}
function newMoment(month=null,tag='值得记住'){
  return {id:'moment-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),month,text:'',tag,marks:[],how:'',supported:'',photo:'',demo:'',share:true};
}
function addMoment(month=null,tag='值得记住'){
  if(state.archive.moments.length>=12){notify('最多留 12 个瞬间，挑最想记住的就好。');return;}
  state.archive.moments.push(newMoment(month,tag));save();
  if(route!=='review'||state.step!==2)navigate('review',2);else refresh();
  main.querySelector(`#moment-text-${state.archive.moments.length-1}`)?.focus();
}
async function archiveAction(action,el){
  const a=state.archive,index=Number(el.dataset.index);
  if(action==='add-moment'||action==='add-month'||action==='add-first'){addMoment(Number(el.dataset.month)||null,action==='add-first'?'第一次':'值得记住');return;}
  if(action==='photos'||action==='photo'){photoIndex=action==='photo'?index:null;const input=document.querySelector('#archive-photo-input');input.multiple=action==='photos';input.click();return;}
  if(action==='remove-moment'){a.moments.splice(index,1);a.shifts.forEach(p=>{if(p.momentId&&!a.moments.some(m=>m.id===p.momentId))p.momentId='';});save();refresh();}
  else if(action==='role'){a.role=a.role===el.dataset.value?'':el.dataset.value;save();refresh();}
  else if(action==='next-word'){const word=el.dataset.value;if(a.nextWords.includes(word))a.nextWords=a.nextWords.filter(v=>v!==word);else if(a.nextWords.length<3)a.nextWords.push(word);else{notify('最多选三个词，留一点空间给未知。');return;}save();refresh();}
  else if(action==='add-metric'){if(a.metrics.length<3)a.metrics.push({kind:'move',amount:null,target:null});save();refresh();}
  else if(action==='remove-metric'){a.metrics.splice(index,1);save();refresh();}
  else if(action==='add-shift'){if(a.shifts.length<3)a.shifts.push({before:'',after:'',status:'',momentId:''});save();refresh();}
  else if(action==='remove-shift'){a.shifts.splice(index,1);save();refresh();}
  else if(action==='reuse'){const m=a.moments.find(v=>v.id===el.dataset.id);if(m){state[el.dataset.kind].text=m.text;save();refresh();notify('这个片段已带入，不用再写一遍。');}}
}
let photoIndex=null;
function archiveInput(el){
  const path=el.dataset.archiveInput;if(!path)return false;
  const keys=path.split('.');let target=state.archive;for(const k of keys.slice(0,-1))target=target[k];const k=keys[keys.length-1];
  let value=el.type==='checkbox'?el.checked:el.value;
  if(k==='month')value=value?Number(value):null;
  if(k==='amount'||k==='target')value=value!==''&&Number(value)>=0&&Number(value)<=100000?Number(value):null;
  if(k==='marks'){const mark=el.dataset.mark,marks=target.marks;value=marks.includes(mark)?marks.filter(v=>v!==mark):[...marks,mark];}
  target[k]=value;if(k==='tag'&&value==='没那么容易')target.share=false;save();
  if(k==='marks')refresh();
  if(path.startsWith('metrics.')){const i=Number(keys[1]),n=metricResult(state.archive.metrics[i]),result=main.querySelector(`[data-metric-result="${i}"]`);if(result)result.textContent=n?n.headline+' · '+n.conversion:'留下数字，就能看到换算结果。';}
  if(route==='card'&&path.endsWith('.share'))updateGridPreview();
  return true;
}

document.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) {
    if (event.target.closest('.brand')) { event.preventDefault(); restoreOwn(); navigate('home'); }
    return;
  }
  const action = element.dataset.action;
  if(action.startsWith('archive-')){element.disabled=true;try{await archiveAction(action.slice(8),element);}catch(error){notify(error.message||error.errMsg||'这次没有成功，请再试一次。');}finally{element.disabled=false;}return;}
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
  else if (action === 'confirm-reset') { state = createState(); ownState = state; sample = false; storageReadFailed=false;save(); document.querySelector('#reset-dialog').close(); navigate('review', 1); notify('已经翻到新的一页。旧版照片草稿仍保存在本机。'); }
  else if (action === 'backup') download(JSON.stringify(state, null, 2), `见年-2026-记录${sample ? '-示例' : ''}.json`, 'application/json');
  else if (action === 'download-text') download(reportText(state, sample), `见年-2026-回顾${sample ? '-示例' : ''}.txt`);
  else if (action === 'card' || action === 'download-card') navigate('card');
  else if (action === 'back-report') navigate('report');
  else if (action === 'save-grid') await saveGrid();
  else if (action === 'print') requestPrint();
  else if (action === 'import') document.querySelector('#import-file').click();
});
document.addEventListener('input', event => {
  if(archiveInput(event.target))return;
  const gridOption=event.target.dataset.gridOption;
  if(gridOption){gridOptions[gridOption]=event.target.checked;save();render(false);return;}
  const field = event.target.dataset.input;
  if (field) { setField(field, event.target.value); save(); }
  handleShareInput(event);
});
document.addEventListener('change', async event => {
  if(event.target.id==='archive-photo-input'){
    const files=[...event.target.files],owner=state;let index=photoIndex;
    try{for(const file of files){if(index===null&&state.archive.moments.length>=12){notify('已达到 12 个瞬间，其余照片没有添加。');break;}notify('正在把照片收进本机存档…');const id=await storePhoto(file);if(owner!==state)return;
      if(index!==null){const m=state.archive.moments[index];if(m){m.photo=id;m.demo='';}index=null;break;}else{const m=newMoment();m.photo=id;state.archive.moments.push(m);}
    }save();refresh();notify('照片已留在本机，可以给它写一句故事。');}catch(error){save();refresh();notify(error.message);}
    return;
  }
  if(event.target.dataset.archiveInput&&event.target.tagName==='SELECT'){archiveInput(event.target);if(event.target.dataset.archiveInput.endsWith('.tag')||event.target.dataset.archiveInput.endsWith('.momentId')||event.target.dataset.archiveInput.endsWith('.status'))refresh();return;}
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
function initLegacyShare(){if(legacyShareReady)return;legacyShareReady=true;initShare({ main, notify, download, go: () => navigate('home'), refresh: () => render(false), getState: () => ownState });}
function fromHash() {
  const hash = location.hash.slice(1);
  if (hash.startsWith('s=')) { route = 'public'; render(); initLegacyShare(); loadTextStory(hash.slice(2)); return; }
  if (hash === 'card-example' || hash === 'album-example') {if(!sample)ownState=state;sample=true;state=exampleState();gridOptions={map:false};navigate('card',null,false);return;}
  if (hash === 'example') { if (!sample) ownState = state; sample = true; state = exampleState(); navigate('report', null, false); }
  else { restoreOwn(); const match = hash.match(/^review\/([1-4])$/); navigate(match ? 'review' : hash === 'report' ? 'report' : hash === 'card' ? 'card' : 'home', match?.[1], false); }
}
window.addEventListener('popstate', fromHash);
window.addEventListener('keydown', handleStoryKeys);
async function boot(){
  adaptNativeInsets();
  try{const saved=await readLocal(STORAGE_KEY);if(saved)state=normalizeState(JSON.parse(saved));ownState=state;}
  catch{storageReadFailed=true;}
  const publicId = new URL(location.href).searchParams.get('story');
  if(publicId){route='public';render();initLegacyShare();loadPublicStory(publicId);}else fromHash();
  if(storageReadFailed){document.querySelector('#save-state').textContent='读取未成功，请保留本页';notify('暂时没能读取本机记录。为保护原记录，本次输入不会覆盖旧存档。');}
}
boot();
