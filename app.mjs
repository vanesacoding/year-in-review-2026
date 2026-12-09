import { browserDownload, requestPrint } from './platform-web.mjs';
import { renderLongImage } from './long-image.mjs';
import { activeMoment, activeDomain, hasMoment, MEMORY_CUES, connectBlankReflection } from './journey-model.mjs';
import { metricResult } from './archive-data.mjs';
import { hydratePhotos, connectPhotos, storePhoto } from './photo-store.mjs';
import { isMiniTool, readLocal, writeLocal, saveImage, adaptNativeInsets } from './platform.mjs';
import { reviewEntryUrl } from './review-card.mjs';
import { STORAGE_KEY, createState, normalizeState, exampleState, hasInput, reportText, DOMAINS, buildReport } from './core.mjs';
import { renderHome, renderStep, renderReport, renderCardPage } from './views.mjs';
import { initShare, handleShareAction, handleShareInput, loadPublicStory, loadTextStory, handleStoryKeys, leaveStory } from './share.mjs';

const main = document.querySelector('#main');
let state = createState(), route = 'home', sample = false, toastTimer;
let ownState = state, storageReadFailed = false, saveRevision = 0;
let longOptions={map:true},longBlob=null,longKey='',longUrl='',longRevision=0,longBusy=false,longTask=null,longTaskKey='';
const ui={domain:'',moment:0,memoryView:'memories',memoryStage:'write',memoryPage:0,cue:0,mapStage:'rate',shift:0,report:1};
const preparedReflections=new Set();
function save() {
  if (sample) return;
  const revision=++saveRevision;
  state.updatedAt = new Date().toISOString(); ownState = state;
  if(storageReadFailed){document.querySelector('#save-state').textContent='记录未保存，请保留本页';return;}
  document.querySelector('#save-state').textContent='正在保存…';
  writeLocal(STORAGE_KEY,JSON.stringify(state)).then(()=>{if(revision===saveRevision)document.querySelector('#save-state').textContent='已自动保存在本机';}).catch(()=>{if(revision===saveRevision)document.querySelector('#save-state').textContent='保存未成功，请保留本页';});
}
function render(focus = true) {
  main.innerHTML = route === 'home' ? renderHome(state) : route === 'review' ? renderStep(state, state.step, ui) : route === 'report' ? renderReport(state, sample, ui) : route === 'card' ? renderCardPage(state, sample, longOptions) : '<div class="loading-state">正在打开这一年的故事…</div>';
  document.body.dataset.view = route;
  main.classList.toggle('page-turn',focus);
  document.body.classList.toggle('in-minitool',isMiniTool());
  hydratePhotos(state).then(()=>{connectPhotos(main);});
  if(isMiniTool())main.querySelectorAll('[data-action=import],[data-action=backup],[data-action=print],[data-action=download-text]').forEach(el=>el.hidden=true);
  if(route==='card')updateLongPreview();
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
  if(next!=='card'){longRevision++;if(longUrl){URL.revokeObjectURL(longUrl);longUrl='';}}
  if(next==='review'&&Number(step)===3)connectBlankReflection(state,ui.shift,ui,preparedReflections);
  route = next;
  if (step) { state.step = Math.max(1, Math.min(4, Number(step))); if (!sample) save(); }
  if (push) history.pushState(null, '', `#${sample && next === 'report' ? 'example' : sample && next === 'card' ? 'card-example' : next === 'review' ? `review/${state.step}` : next}`);
  render(); window.scrollTo({ top: 0, behavior: 'instant' });
}
function restoreOwn() { sample = false; state = ownState; }
function setField(path, value) {
  if(path==='energy'||/^ratings\.[^.]+\.(satisfaction|importance)$/.test(path))value=value===''?null:Number(value);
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
  document.querySelector('#dialog-content').innerHTML='<h2>记录留在本机。</h2><p>照片、评分和文字在当前浏览器处理与保存。生成长图不会公开你的私人回顾。</p><p>更换设备或清除浏览器数据后，记录不能自动找回。文字备份不包含照片，请另外保留原照片。</p>';
  document.querySelector('#info-dialog').showModal();
}
async function capturedLongImage(){
  const captured=normalizeState(state),options={...longOptions},capturedSample=sample,key=JSON.stringify({captured,options,sample:capturedSample});
  if(longBlob&&key===longKey)return {blob:longBlob,key};
  if(longTask&&longTaskKey===key)return longTask;
  const previous=longTask;
  const task=(async()=>{
    if(previous)await previous.catch(()=>{});
    await hydratePhotos(captured);
    return {blob:await renderLongImage(captured,options,{entryUrl:reviewEntryUrl(location.href),sample:capturedSample}),key};
  })();
  longTask=task;longTaskKey=key;
  try{return await task;}finally{if(longTask===task){longTask=null;longTaskKey='';}}
}
async function updateLongPreview(){
  const image=main.querySelector('#long-image-preview');if(!image)return;
  const revision=++longRevision,frame=image.closest('.long-preview-wrap'),status=main.querySelector('.long-image-status');frame.setAttribute('aria-busy','true');
  try{const {blob,key}=await capturedLongImage();if(revision!==longRevision||!image.isConnected)return;
    longBlob=blob;longKey=key;const previous=longUrl;longUrl=URL.createObjectURL(blob);image.src=longUrl;image.hidden=false;
    frame.querySelector('.long-preview-placeholder').hidden=true;status.textContent='长图已生成 · 四个章节 + 网页入口二维码';if(previous)URL.revokeObjectURL(previous);
  }catch(error){if(revision===longRevision&&image.isConnected)status.textContent=error.message||'长图暂时没有生成成功，请再试一次。';}
  finally{if(revision===longRevision)frame.setAttribute('aria-busy','false');}
}
async function saveLong(){
  if(longBusy)return;longBusy=true;const button=main.querySelector('[data-action="save-long"]');if(button)button.disabled=true;
  try{notify('正在准备你的回顾长图…');const {blob}=await capturedLongImage();const result=await saveImage(blob,`见年-2026-年度回顾长图${sample?'-示例':''}.png`,download);notify(result==='album'?'回顾长图已保存到相册。':'已生成一张回顾长图，请保存后分享。');}
  catch(error){notify(error.message||'图片未能保存，请保留本页再试。');}finally{longBusy=false;if(button?.isConnected)button.disabled=false;}
}
function newMoment(month=null,tag='值得记住'){
  return {id:'moment-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),month,text:'',tag,marks:[],how:'',supported:'',photo:'',demo:'',share:true};
}
function addMoment(month=null,tag='值得记住'){
  if(state.archive.moments.length>=12){notify('最多留 12 个瞬间，挑最想记住的就好。');return;}
  state.archive.moments.push(newMoment(month,tag));ui.moment=state.archive.moments.length-1;ui.memoryView='memories';ui.memoryStage='write';ui.cue=0;save();
  if(route!=='review'||state.step!==1)navigate('review',1);else refresh();
  main.querySelector(`#moment-text-${state.archive.moments.length-1}`)?.focus();
}
async function archiveAction(action,el){
  const a=state.archive,index=Number(el.dataset.index);
  if(action==='add-moment'||action==='add-month'||action==='add-first'){addMoment(Number(el.dataset.month)||null,action==='add-first'?'第一次':'值得记住');return;}
  if(action==='photos'||action==='photo'){if(action==='photo'&&!a.moments[index])a.moments.push(newMoment());photoIndex=action==='photo'?index:null;const input=document.querySelector('#archive-photo-input');input.multiple=action==='photos';input.click();return;}
  if(action==='remove-moment'){a.moments.splice(index,1);ui.moment=Math.max(0,Math.min(ui.moment,a.moments.length-1));a.shifts.forEach(p=>{if(p.momentId&&!a.moments.some(m=>m.id===p.momentId))p.momentId='';});save();refresh();}
  else if(action==='role'){a.role=a.role===el.dataset.value?'':el.dataset.value;save();refresh();}
  else if(action==='next-word'){const word=el.dataset.value;if(a.nextWords.includes(word))a.nextWords=a.nextWords.filter(v=>v!==word);else if(a.nextWords.length<3)a.nextWords.push(word);else{notify('最多选三个词，留一点空间给未知。');return;}save();refresh();}
  else if(action==='add-metric'){if(a.metrics.length<3)a.metrics.push({kind:'move',amount:null,target:null});save();refresh();}
  else if(action==='remove-metric'){a.metrics.splice(index,1);save();refresh();}
  else if(action==='add-shift'){if(a.shifts.length<3)a.shifts.push({before:'',after:'',status:'',momentId:''});ui.shift=a.shifts.length-1;connectBlankReflection(state,ui.shift,ui,preparedReflections);save();refresh();}
  else if(action==='remove-shift'){a.shifts.splice(index,1);ui.shift=Math.max(0,Math.min(ui.shift,a.shifts.length-1));preparedReflections.clear();save();refresh();}
  else if(action==='reuse'){const m=a.moments.find(v=>v.id===el.dataset.id);if(m){state[el.dataset.kind].text=m.text;save();refresh();notify('这个片段已带入，不用再写一遍。');}}
}
let photoIndex=null;
function archiveInput(el){
  const path=el.dataset.archiveInput;if(!path)return false;
  const keys=path.split('.');if(keys[0]==='moments'&&!state.archive.moments[Number(keys[1])])state.archive.moments.push(newMoment());let target=state.archive;for(const k of keys.slice(0,-1))target=target[k];const k=keys[keys.length-1];
  let value=el.type==='checkbox'?el.checked:el.value;
  if(k==='month')value=value?Number(value):null;
  if(k==='amount'||k==='target')value=value!==''&&Number(value)>=0&&Number(value)<=100000?Number(value):null;
  if(k==='marks'){const mark=el.dataset.mark,marks=target.marks;value=marks.includes(mark)?marks.filter(v=>v!==mark):[...marks,mark];}
  target[k]=value;if(k==='tag'&&value==='没那么容易')target.share=false;save();
  if(k==='marks')refresh();
  if(path.startsWith('metrics.')){const i=Number(keys[1]),n=metricResult(state.archive.metrics[i]),result=main.querySelector(`[data-metric-result="${i}"]`);if(result)result.textContent=n?n.headline+' · '+n.conversion:'留下数字，就能看到换算结果。';}
  if(route==='card'&&path.endsWith('.share'))updateLongPreview();
  return true;
}

document.addEventListener('click', async event => {
  const element = event.target.closest('[data-action]');
  if (!element) {
    if (event.target.closest('.brand')) { event.preventDefault(); restoreOwn(); navigate('review',1); }
    return;
  }
  const action = element.dataset.action;
  if(action==='ui'){
    const {key,value}=element.dataset;
    if(Object.prototype.hasOwnProperty.call(ui,key)){
      ui[key]=['moment','shift','report','memoryPage','cue'].includes(key)?Number(value):value;
      if(key==='domain')ui.mapStage='rate';
      if(key==='memoryView')ui.memoryPage=0;
      if(key==='shift')connectBlankReflection(state,ui.shift,ui,preparedReflections);
      if(key==='report'&&route==='card'){navigate('report');return;}
      refresh();
    }
    return;
  }
  if(action==='memory-cue'){ui.cue=(ui.cue+1)%MEMORY_CUES.length;refresh();return;}
  if(action==='memory-keep'){
    if(!hasMoment(activeMoment(state,ui).moment)){notify('写一句或选张照片就好，也可以先跳过这一章。');return;}
    ui.memoryStage='honor';save();render();window.scrollTo({top:0,behavior:'instant'});return;
  }
  if(action==='memory-edit'){
    if(sample){restoreOwn();navigate('review',1);return;}
    ui.moment=Number(element.dataset.index)||0;ui.memoryStage='write';navigate('review',1);return;
  }
  if(action==='domain-next'||action==='domain-previous'){
    const index=DOMAINS.findIndex(d=>d.id===activeDomain(state,ui).id),next=index+(action==='domain-next'?1:-1);
    if(next>5)ui.mapStage='overview';else{ui.domain=DOMAINS[Math.max(0,next)].id;ui.mapStage='rate';}
    render();window.scrollTo({top:0,behavior:'instant'});return;
  }
  if(action==='map-overview'){ui.mapStage='overview';render();window.scrollTo({top:0,behavior:'instant'});return;}
  if(action==='reflection-status'){
    const p=state.archive.shifts[Number(element.dataset.index)];if(p)p.status=p.status===element.dataset.value?'':element.dataset.value;
    save();refresh();return;
  }
  if(action==='use-suggestion'){state.action=buildReport(state).action;save();refresh();return;}
  if(action==='report-next'){ui.report=Math.min(4,ui.report+1);render();window.scrollTo({top:0,behavior:'instant'});return;}
  if(action.startsWith('archive-')){element.disabled=true;try{await archiveAction(action.slice(8),element);}catch(error){notify(error.message||error.errMsg||'这次没有成功，请再试一次。');}finally{element.disabled=false;}return;}
  if (action.startsWith('share-') || action.startsWith('story-')) { await handleShareAction(action, element); return; }
  if (action === 'start') { restoreOwn();if(!hasInput(state)){ui.mapStage='rate';ui.domain='';ui.memoryStage='write';preparedReflections.clear();}navigate('review', hasInput(state) ? state.step : 1); }
  else if (action === 'home') { restoreOwn(); navigate('review',1); }
  else if (action === 'example') { if (!sample) ownState = state; state = exampleState(); sample = true; ui.report=1;ui.memoryView='memories';ui.memoryPage=0;navigate('report'); }
  else if (action === 'next') navigate('review', state.step + 1);
  else if (action === 'previous') navigate('review', state.step - 1);
  else if (action === 'step') { if (sample) restoreOwn(); navigate('review', element.dataset.step); }
  else if (action === 'report') { if (!sample) save();ui.report=1;ui.memoryView='memories';ui.memoryPage=0;navigate('report'); }
  else if (action === 'edit-report' || action === 'edit-plan') { restoreOwn(); navigate('review', action === 'edit-plan' ? 4 : Number(element.dataset.step)||Number(ui.report)||1); }
  else if (action === 'choice') {
    const { field, value } = element.dataset;
    const keys = field.split('.'); const object = keys.slice(0, -1).reduce((o, k) => o[k], state); const key = keys.at(-1);
    if (Array.isArray(object[key])) {
      if (object[key].includes(value)) object[key] = object[key].filter(v => v !== value);
      else if (object[key].length < Number(element.dataset.max)) object[key].push(value);
      else { notify(`这里最多选 ${element.dataset.max} 个。可以先取消一个。`); return; }
    } else { object[key] = object[key] === value ? '' : value; }
    save(); refresh(element.dataset.focuskey);
  }
  else if (action === 'energy') { const n = Number(element.dataset.value); state.energy = state.energy === n ? null : n; save(); refresh(element.dataset.focuskey); }
  else if (action === 'score' || action === 'importance') { state.ratings[element.dataset.domain][action === 'score' ? 'satisfaction' : 'importance'] = Number(element.dataset.value); save(); refresh(element.dataset.focuskey); }
  else if (action === 'exclude') { const id = element.dataset.domain; state.ratings[id].excluded = !state.ratings[id].excluded; if (state.ratings[id].excluded && state.focus === id) { state.focus = ''; } save(); refresh(element.dataset.focuskey); }
  else if (action === 'privacy') info(action);
  else if (action === 'close-dialog') document.querySelector('#info-dialog').close();
  else if (action === 'reset') document.querySelector('#reset-dialog').showModal();
  else if (action === 'cancel-reset') document.querySelector('#reset-dialog').close();
  else if (action === 'confirm-reset') { state = createState(); ownState = state; sample = false; storageReadFailed=false;preparedReflections.clear();ui.memoryStage='write';ui.mapStage='rate';ui.domain='';save(); document.querySelector('#reset-dialog').close(); navigate('review', 1); notify('已经翻到新的一页。旧版照片草稿仍保存在本机。'); }
  else if (action === 'backup') download(JSON.stringify(state, null, 2), `见年-2026-记录${sample ? '-示例' : ''}.json`, 'application/json');
  else if (action === 'download-text') download(reportText(state, sample), `见年-2026-回顾${sample ? '-示例' : ''}.txt`);
  else if (action === 'card' || action === 'download-card') navigate('card');
  else if (action === 'back-report') navigate('report');
  else if (action === 'save-long') await saveLong();
  else if (action === 'print') requestPrint();
  else if (action === 'import') document.querySelector('#import-file').click();
});
document.addEventListener('input', event => {
  if(archiveInput(event.target))return;
  const longOption=event.target.dataset.longOption;
  if(longOption){longOptions[longOption]=event.target.checked;updateLongPreview();return;}
  const field = event.target.dataset.input;
  if (field) { setField(field, event.target.value); save(); }
  handleShareInput(event);
});
document.addEventListener('change', async event => {
  if(event.target.id==='archive-photo-input'){
    const files=[...event.target.files],owner=state;let index=photoIndex;
    if(!files.length)return;
    try{for(const file of files){if(index===null&&state.archive.moments.length>=12){notify('已达到 12 个瞬间，其余照片没有添加。');break;}notify('正在把照片收进本机存档…');const id=await storePhoto(file);if(owner!==state)return;
      if(index!==null){const m=state.archive.moments[index];if(m){m.photo=id;m.demo='';}index=null;break;}else{const m=newMoment();m.photo=id;state.archive.moments.push(m);ui.moment=state.archive.moments.length-1;}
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
    sample = false; state = imported; ownState = state;preparedReflections.clear();ui.moment=0;ui.shift=0;ui.memoryStage='write';ui.memoryView='memories';ui.memoryPage=0;ui.domain='';ui.mapStage=DOMAINS.filter(d=>!state.ratings[d.id].excluded).every(d=>state.ratings[d.id].satisfaction!==null&&state.ratings[d.id].importance!==null)?'overview':'rate';save();navigate('review',state.step); notify('记录已导入。原有记录已尝试下载备份。');
  } catch (error) { notify(error instanceof SyntaxError ? '文件格式不正确，请选择见年导出的 JSON 备份。' : error.message); }
  finally { event.target.value = ''; }
});
let legacyShareReady=false;
function initLegacyShare(){if(legacyShareReady)return;legacyShareReady=true;initShare({ main, notify, download, go: () => navigate('home'), refresh: () => render(false), getState: () => ownState });}
function fromHash() {
  const hash = location.hash.slice(1);
  if (!isMiniTool() && hash.startsWith('s=')) { route = 'public'; render(); initLegacyShare(); loadTextStory(hash.slice(2)); return; }
  if (hash === 'card-example' || hash === 'album-example') {if(!sample)ownState=state;sample=true;state=exampleState();longOptions={map:true};navigate('card',null,false);return;}
  if (hash === 'example') { if (!sample) ownState = state; sample = true; state = exampleState(); navigate('report', null, false); }
  else { restoreOwn(); const match = hash.match(/^review\/([1-4])$/); navigate(hash === 'report' ? 'report' : hash === 'card' ? 'card' : 'review', match?.[1] || state.step, false); }
}
window.addEventListener('popstate', fromHash);
window.addEventListener('keydown', handleStoryKeys);
async function boot(){
  adaptNativeInsets();
  try{const saved=await readLocal(STORAGE_KEY);if(saved)state=normalizeState(JSON.parse(saved));ownState=state;
    if(DOMAINS.filter(d=>!state.ratings[d.id].excluded).every(d=>state.ratings[d.id].satisfaction!==null&&state.ratings[d.id].importance!==null))ui.mapStage='overview';}
  catch{storageReadFailed=true;}
  const publicId = new URL(location.href).searchParams.get('story');
  if(publicId&&!isMiniTool()){route='public';render();initLegacyShare();loadPublicStory(publicId);}else fromHash();
  if(storageReadFailed){document.querySelector('#save-state').textContent='读取未成功，请保留本页';notify('暂时没能读取本机记录。为保护原记录，本次输入不会覆盖旧存档。');}
}
boot();
