import { browserDownload, copyToClipboard, requestPrint } from './platform-web.mjs';
import { renderArchiveShare } from './archive-ui.mjs';
import { defaultShareOptions, planArchivePages, renderArchivePage, shareCaption } from './archive-canvas.mjs';
import { metricResult } from './archive-data.mjs';
import { hydratePhotos, connectPhotos, storePhoto } from './photo-store.mjs';
import { isMiniTool, readLocal, writeLocal, saveImage, postImages, shareTool, adaptNativeInsets } from './platform.mjs';
import { zipImages } from './zip.mjs';
import { createCardDraft, renderReviewCard, renderEntryQr, reviewEntryUrl } from './review-card.mjs';
import { STORAGE_KEY, createState, normalizeState, exampleState, hasInput, buildReport, reportText } from './core.mjs';
import { renderHome, renderStep, renderReport, renderCardPage, esc } from './views.mjs';
import { initShare, handleShareAction, handleShareInput, loadPublicStory, loadTextStory, handleStoryKeys, leaveStory } from './share.mjs';

const main = document.querySelector('#main');
let state = createState(), route = 'home', sample = false, storageOK = true, toastTimer;
let ownState = state, storageReadFailed = false;
let cardDraft, cardSource='', cardPreviewUrl, cardRevision=0, cardTimer;
let shareOptions=defaultShareOptions(), sharePage=0, photoIndex=null;
function ensureCardDraft(){
  const key=JSON.stringify({title:state.title,bright:state.bright,action:state.action,tone:state.tone,sample});
  if(key!==cardSource){cardDraft=createCardDraft(state);cardSource=key;}
  return cardDraft;
}
function pages(){return planArchivePages(state,shareOptions);}
export function notify(message) {
  const el = document.querySelector('#toast');
  clearTimeout(toastTimer); el.textContent = message; el.classList.add('visible');
  toastTimer = setTimeout(() => el.classList.remove('visible'), 4300);
}
function save() {
  if (sample) return;
  state.updatedAt = new Date().toISOString(); ownState = state;
  if(storageReadFailed){document.querySelector('#save-state').textContent='记录未保存，请保留本页';return;}
  document.querySelector('#save-state').textContent='正在保存…';
  writeLocal(STORAGE_KEY,JSON.stringify(state)).then(()=>{storageOK=true;document.querySelector('#save-state').textContent='已自动保存在本机';}).catch(()=>{storageOK=false;document.querySelector('#save-state').textContent='保存未成功，请保留本页';});
}
function render(focus = true) {
  main.innerHTML = route === 'home' ? renderHome(state) : route === 'review' ? renderStep(state, state.step) : route === 'report' ? renderReport(state, sample) : route === 'card' ? (hasInput(state)?renderArchiveShare(state,sample,ensureCardDraft(),shareOptions,pages(),Math.min(sharePage,pages().length-1)):renderCardPage(state,sample,ensureCardDraft())) : '<div class="loading-state">正在打开这一年的故事…</div>';
  document.body.dataset.view = route;
  document.body.classList.toggle('in-minitool',isMiniTool());
  hydratePhotos(state).then(()=>{connectPhotos(main);});
  if(isMiniTool())main.querySelectorAll('[data-action=import],[data-action=backup],[data-action=print],[data-action=download-text]').forEach(el=>el.hidden=true);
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
  if (push) history.pushState(null, '', `#${sample && next === 'report' ? 'example' : sample && next === 'card' ? (shareOptions.format==='single'?'card-example':'album-example') : next === 'review' ? `review/${state.step}` : next}`);
  render(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function restoreOwn() { sample = false; state = ownState; }
function setField(path, value) {
  const keys = path.split('.'); let target = state;
  for (const key of keys.slice(0, -1)) target = target[key];
  target[keys.at(-1)] = value;
}
export function download(content, filename, type = 'text/plain;charset=utf-8') {
  if(isMiniTool()){notify('请使用图片保存，把年度存档留到相册。');return;}
  browserDownload(content,filename,type);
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
    await hydratePhotos(state);
    const list=pages();sharePage=Math.min(sharePage,list.length-1);
    const blob=await renderArchivePage(state,ensureCardDraft(),shareOptions,list[sharePage],{index:sharePage,total:list.length,entryUrl:reviewEntryUrl(location.href),sample});
    if(revision!==cardRevision||!image.isConnected)return;
    const old=cardPreviewUrl;cardPreviewUrl=URL.createObjectURL(blob);image.src=cardPreviewUrl;image.hidden=false;
    frame.querySelector('.card-preview-placeholder').hidden=true;
    if(status)status.textContent=`第 ${sharePage+1} / ${list.length} 页 · 1080 × 1440 · 所见即所得`;
    if(old)URL.revokeObjectURL(old);
  }catch(error){if(revision===cardRevision&&status)status.textContent=error.message;}
  finally{if(revision===cardRevision)frame.setAttribute('aria-busy','false');}
}
async function currentBlob(index=sharePage){
  const captured=normalizeState(state),draft={...ensureCardDraft()},options={...shareOptions},capturedSample=sample,entryUrl=reviewEntryUrl(location.href);
  const list=planArchivePages(captured,options);index=Math.min(index,list.length-1);
  await hydratePhotos(captured);
  return renderArchivePage(captured,draft,options,list[index],{index,total:list.length,entryUrl,sample:capturedSample});
}
async function exportCard(){
  const label=pages()[sharePage].label,tag=sample?'-示例':'';
  const result=await saveImage(await currentBlob(),`见年-2026-${label}${tag}.png`,download);
  notify(result==='album'?'图片已存到相册，可以分享了。':'图片已生成，请保存到相册后分享。');
}
function newMoment(month=null,tag='值得记住'){
  return {id:'moment-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),month,text:'',tag,photo:'',demo:'',share:true};
}
function addMoment(month=null,tag='值得记住'){
  if(state.archive.moments.length>=12){notify('最多留 12 个瞬间，挑最想记住的就好。');return;}
  state.archive.moments.push(newMoment(month,tag));save();
  if(route!=='review'||state.step!==1)navigate('review',1);else refresh();
  main.querySelector(`#moment-text-${state.archive.moments.length-1}`)?.focus();
}
async function archiveAction(action,el){
  const a=state.archive,index=Number(el.dataset.index);
  if(action==='add-moment'||action==='add-month'||action==='add-first'){addMoment(Number(el.dataset.month)||null,action==='add-first'?'第一次':'值得记住');return;}
  if(action==='photos'||action==='photo'){photoIndex=action==='photo'?index:null;const input=document.querySelector('#archive-photo-input');input.multiple=action==='photos';input.click();return;}
  if(action==='remove-moment'){a.moments.splice(index,1);save();refresh();}
  else if(action==='role'){a.role=a.role===el.dataset.value?'':el.dataset.value;save();refresh();}
  else if(action==='next-word'){const word=el.dataset.value;if(a.nextWords.includes(word))a.nextWords=a.nextWords.filter(v=>v!==word);else if(a.nextWords.length<3)a.nextWords.push(word);else{notify('最多选三个词，留一点空间给未知。');return;}save();refresh();}
  else if(action==='add-metric'){if(a.metrics.length<3)a.metrics.push({kind:'move',amount:null,target:null});save();refresh();}
  else if(action==='remove-metric'){a.metrics.splice(index,1);save();refresh();}
  else if(action==='add-shift'){if(a.shifts.length<3)a.shifts.push({before:'',after:''});save();refresh();}
  else if(action==='remove-shift'){a.shifts.splice(index,1);save();refresh();}
  else if(action==='reuse'){const m=a.moments.find(v=>v.id===el.dataset.id);if(m){state[el.dataset.kind].text=m.text;save();refresh();notify('这个片段已带入，不用再写一遍。');}}
  else if(action==='format'){shareOptions.format=el.dataset.format;sharePage=0;render(false);if(sample)history.replaceState(null,'',shareOptions.format==='single'?'#card-example':'#album-example');}
  else if(action==='page'){sharePage=index;render(false);}
  else if(action==='save-current'){await exportCard();}
  else if(action==='save-all'||action==='post-note'){
    const captured=normalizeState(state),draft={...ensureCardDraft()},options={...shareOptions},capturedSample=sample,entryUrl=reviewEntryUrl(location.href);
    const list=planArchivePages(captured,options),files=[];await hydratePhotos(captured);
    for(let i=0;i<list.length;i++){
      notify(`正在生成第 ${i+1} / ${list.length} 张…`);
      const blob=await renderArchivePage(captured,draft,options,list[i],{index:i,total:list.length,entryUrl,sample:capturedSample});
      if(action==='save-all'&&isMiniTool())await saveImage(blob,'',download);
      else files.push({name:`${String(i+1).padStart(2,'0')}-${list[i].label}.png`,blob});
    }
    if(action==='post-note'){await postImages(files.map(f=>f.blob),'我的2026年度存档',shareCaption(captured,options,draft));notify('已带入笔记编辑页，可继续调整。');}
    else if(isMiniTool())notify('整套年度存档已存入相册。');
    else{download(await zipImages(files),'见年-2026-年度存档图集.zip');notify('整套图已打包下载，解压后可按序发图文。');}
  }
  else if(action==='copy-caption'){await copyText(shareCaption(state,shareOptions,ensureCardDraft()),'这段笔记文案来自我的回顾');}
  else if(action==='share-tool'){await shareTool();}
}
async function copyText(value,title='回顾入口'){
  try{if(isMiniTool())throw new Error();await copyToClipboard(value);notify('已复制，可以再改成你自己的口吻。');}
  catch{document.querySelector('#dialog-content').innerHTML=`<h2>${esc(title)}</h2><textarea rows="8" readonly aria-label="可选中的文本">${esc(value)}</textarea>`;document.querySelector('#info-dialog').showModal();}
}
function archiveInput(el){
  const path=el.dataset.archiveInput;if(!path)return false;
  const keys=path.split('.');let target=state.archive;for(const k of keys.slice(0,-1))target=target[k];const k=keys[keys.length-1];
  let value=el.type==='checkbox'?el.checked:el.value;
  if(k==='month')value=value?Number(value):null;
  if(k==='amount'||k==='target')value=value!==''&&Number(value)>=0&&Number(value)<=100000?Number(value):null;
  target[k]=value;if(k==='tag'&&value==='没那么容易')target.share=false;save();
  if(path.startsWith('metrics.')){const i=Number(keys[1]),n=metricResult(state.archive.metrics[i]),result=main.querySelector(`[data-metric-result="${i}"]`);if(result)result.textContent=n?n.headline+' · '+n.conversion:'留下数字，就能看到换算结果。';}
  if(route==='card'){sharePage=Math.min(sharePage,pages().length-1);render(false);}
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
  if(action==='album-example'){if(!sample)ownState=state;state=exampleState();sample=true;shareOptions=defaultShareOptions();sharePage=0;navigate('card');return;}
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
  else if (action === 'save-card' || action === 'save-entry-qr') { element.disabled=true; try { if(action==='save-card')await exportCard();else download(await renderEntryQr(reviewEntryUrl(location.href)),'见年-年度回顾入口二维码.png'); } catch(error){notify(error.message);} finally{element.disabled=false;} }
  else if (action === 'reset-card-copy') {cardDraft=createCardDraft(state);render(false);}
  else if (action === 'copy-review-entry') { const url=reviewEntryUrl(location.href);try{await copyToClipboard(url);notify('回顾入口已复制，朋友打开后就能开始。');}catch{document.querySelector('#dialog-content').innerHTML=`<h2>回顾入口</h2><p>朋友打开这个链接，即可开始自己的回顾。</p><input type="text" readonly aria-label="回顾入口链接" value="${esc(url)}">`;document.querySelector('#info-dialog').showModal();} }
  else if (action === 'print') requestPrint();
  else if (action === 'import') document.querySelector('#import-file').click();
});
document.addEventListener('input', event => {
  if(archiveInput(event.target))return;
  if(event.target.dataset.archiveOption){shareOptions[event.target.dataset.archiveOption]=event.target.checked;sharePage=Math.min(sharePage,pages().length-1);render(false);return;}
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
document.addEventListener('change', async event => {
  if(event.target.id==='archive-photo-input'){
    const files=[...event.target.files],owner=state;let index=photoIndex;
    try{for(const file of files){if(index===null&&state.archive.moments.length>=12){notify('已达到 12 个瞬间，其余照片没有添加。');break;}notify('正在把照片收进本机存档…');const id=await storePhoto(file);if(owner!==state)return;
      if(index!==null){const m=state.archive.moments[index];if(m){m.photo=id;m.demo='';}index=null;break;}else{const m=newMoment();m.photo=id;state.archive.moments.push(m);}
    }save();refresh();notify('照片已留在本机，可以给它写一句故事。');}catch(error){save();refresh();notify(error.message);}
    return;
  }
  if(event.target.dataset.archiveInput&&event.target.tagName==='SELECT'){archiveInput(event.target);if(event.target.dataset.archiveInput.endsWith('.tag'))refresh();return;}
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
  if (hash === 'card-example' || hash === 'album-example' || hash === 'story-example') {if(!sample)ownState=state;sample=true;state=exampleState();shareOptions=defaultShareOptions();shareOptions.format=hash==='card-example'?'single':'album';sharePage=0;navigate('card',null,false);return;}
  if (hash === 'example') { if (!sample) ownState = state; sample = true; state = exampleState(); navigate('report', null, false); }
  else { restoreOwn(); const match = hash.match(/^review\/([1-4])$/); navigate(match ? 'review' : hash === 'report' ? 'report' : hash === 'card' || hash === 'share' ? 'card' : 'home', match?.[1], false); }
}
window.addEventListener('popstate', fromHash);
window.addEventListener('keydown', handleStoryKeys);
async function boot(){
  adaptNativeInsets();
  try{const saved=await readLocal(STORAGE_KEY);if(saved)state=normalizeState(JSON.parse(saved));ownState=state;}
  catch{storageOK=false;storageReadFailed=true;}
  const publicId = new URL(location.href).searchParams.get('story');
  if(publicId){route='public';render();initLegacyShare();loadPublicStory(publicId);}else fromHash();
  if(!storageOK){document.querySelector('#save-state').textContent='读取未成功，请保留本页';notify('暂时没能读取本机记录。为保护原记录，本次输入不会覆盖旧存档。');}
}
boot();
