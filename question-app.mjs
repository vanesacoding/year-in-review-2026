import { blankJournal, blankDraft, normalizeJournal, normalizeDraft, QUESTION_KEY, BANKS, MODES, LABELS, progress, questionAt, answerAt, toggleAnswer, setResponse, nextPosition, changeFamily, restoreFamily, exampleDraft, buildYearResult, inactiveQuestion } from './question-model.mjs';
import { renderLanding, renderQuestion, renderResult, renderExport, renderPhotos, escapeHtml } from './question-views.mjs';
import { renderQuestionImage, renderPhotoImage } from './question-image.mjs';
import { isMiniTool, readLocal, writeLocal, saveImage, adaptNativeInsets } from './platform.mjs';
import { browserDownload } from './platform-web.mjs';
import { hydratePhotos, storePhoto, connectPhotos, photoSource } from './photo-store.mjs';
import { reviewEntryUrl } from './review-card.mjs';
import { normalizeState, hasInput, reportText } from './core.mjs';
import { renderLongImage } from './long-image.mjs';
const main=document.querySelector('#main'),saveLabel=document.querySelector('#save-state');
let journal=blankJournal(),mode='personal',page='home',sample=false,sampleDraft=null,sampleAlbum=null,legacy=null,loaded=false,readFailed=false,saveRevision=0,toastTimer;
let imageRevision=0,objectUrl='',imageBlob=null,imageKey='',imageTask=null,photoBusy=false,saving=false;
const draft=()=>sample?sampleDraft:journal.drafts[mode];
const album=()=>sample?sampleAlbum:journal.photos;
function note(message){const t=document.querySelector('#toast');clearTimeout(toastTimer);t.textContent=message;t.classList.add('visible');toastTimer=setTimeout(()=>t.classList.remove('visible'),4200);}
function save(){if(sample||!loaded)return;if(readFailed){saveLabel.textContent='本次输入尚未保存';return;}const revision=++saveRevision;journal.updatedAt=new Date().toISOString();const snapshot=JSON.stringify(journal);saveLabel.textContent='正在保存…';writeLocal(QUESTION_KEY,snapshot).then(()=>{if(revision===saveRevision)saveLabel.textContent='已保存在本机';}).catch(()=>{if(revision===saveRevision)saveLabel.textContent='未能保存，请保留本页';});}
function openDialog(id){const el=document.querySelector(id);if(typeof el.showModal==='function')el.showModal();else el.setAttribute('open','');}
function closeDialog(id){const el=document.querySelector(id);if(typeof el.close==='function')el.close();else el.removeAttribute('open');}
function releasePreview(){imageRevision++;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}}
function scrollTop(){try{window.scrollTo({top:0,behavior:'instant'});}catch{window.scrollTo(0,0);}}
function render(focus=true){releasePreview();document.body.dataset.page=page;document.body.classList.toggle('in-minitool',isMiniTool());
 if(page==='home')main.innerHTML=renderLanding(journal,mode,{legacy:!!legacy});
 else if(page==='questions')main.innerHTML=renderQuestion(mode,draft(),draft().position,{sample});
 else if(page==='result')main.innerHTML=renderResult(mode,draft(),{sample});
 else if(page==='export')main.innerHTML=renderExport(mode==='photos'?'photos':mode,mode==='photos'?{share:{},name:''}:draft(),{sample});
 else if(page==='photos')main.innerHTML=renderPhotos({...journal,photos:album()},{sample});
 else if(page==='legacy')main.innerHTML=`<section class="q-result"><p class="q-eyebrow">之前的小册 · 原记录已保留</p><h1 tabindex="-1" data-page-title>那些记下的，<br>还在这里。</h1><pre class="q-legacy-text">${escapeHtml(legacy?reportText(legacy):'还没有之前的回顾记录。')}</pre><div class="q-result-buttons">${legacy?'<button class="q-button q-primary" data-q-action="legacy-image">保存旧版回顾长图</button>':''}<button class="q-text-button" data-q-action="home">开始新版20问</button></div></section>`;
 if(!sample&&page==='home'&&MODES.includes(mode)&&progress(mode,draft()).answered)main.querySelector('.q-home-bottom')?.insertAdjacentHTML('beforeend','<button class="q-text-button" data-q-action="reset">重新回顾</button>');
 if(focus){main.querySelector('[data-page-title]')?.focus({preventScroll:true});scrollTop();}
 if(page==='photos'){hydratePhotoGrid();const add=main.querySelector('[data-q-action="add-photos"]');if(add)add.disabled=photoBusy;}if(page==='export')prepareImage();
}
function routeHash(){if(page==='legacy')return '#legacy';if(page==='photos')return sample?'#example/photos':'#photos';if(page==='home')return `#home/${mode}`;if(sample)return page==='export'?`#example-export/${mode}`:`#example/${mode}`;return page==='questions'?`#questions/${mode}/${draft().position}`:`#${page}/${mode}`;}
function go(next,{number,push=true,focus=true}={}){page=next;if(number&&MODES.includes(mode)){draft().position=Math.max(1,Math.min(20,number));save();}if(push)history.pushState(null,'',routeHash());render(focus);}
function own(){sample=false;sampleDraft=null;sampleAlbum=null;}
function setMode(value){if(![...MODES,'photos'].includes(value))return;own();mode=value;journal.activeMode=mode;save();go('home');}
function start(){if(mode==='photos'){go('photos');return;}let n=draft().position;if(inactiveQuestion(mode,draft(),n)){n=nextPosition(mode,draft(),n-1);if(n>20)n=1;}go('questions',{number:n});}
function showExample(){sample=true;sampleDraft=exampleDraft(mode==='photos'?'personal':mode);sampleAlbum={items:[{demo:'walk'},{demo:'cake'},{demo:'cat'}],title:'我的2026，几个普通却喜欢的画面',caption:'虚构示例 · 照片为生成素材'};go(mode==='photos'?'photos':'result');}
function advance(skip=false){const d=draft(),n=d.position;if(skip)setResponse(d,n,'skipped');const next=nextPosition(mode,d,n);if(next>20){d.done=true;save();go('result');}else{save();go('questions',{number:next});}}
function editNumber(n){if(!Number.isInteger(n)||n<1||n>20)return;go('questions',{number:n});}
function handleOption(index){const d=draft(),n=d.position,q=questionAt(mode,d,n),value=[...q.options,...q.extraResponses||[]][index];if(value===undefined)return;
 const ok=mode==='family'&&n===1&&!sample?changeFamily(journal,value):toggleAnswer(mode,d,n,value);
 if(!ok){note(`这里最多选${q.maxSelections||2}项，可以先取消一个。`);return;}save();render(false);main.querySelector(`[data-option="${index}"]`)?.focus({preventScroll:true});
}
async function hydratePhotoGrid(){const captured=album();await hydratePhotos({archive:{moments:captured.items}});if(page!=='photos'||captured!==album())return;connectPhotos(main);main.querySelectorAll('img[data-demo]').forEach(img=>{img.src=photoSource({demo:img.dataset.demo});});}
async function capturedImage(){const captured=JSON.parse(JSON.stringify(mode==='photos'?album():draft())),capturedMode=mode,capturedSample=sample,key=JSON.stringify({mode:capturedMode,captured,sample:capturedSample});if(imageBlob&&key===imageKey)return {blob:imageBlob,key};if(imageTask?.key===key)return imageTask.promise;
 const old=imageTask?.promise;const task=(async()=>{if(old)await old.catch(()=>{});const entryUrl=reviewEntryUrl(location.href);if(capturedMode==='photos'){await hydratePhotos({archive:{moments:captured.items}});return {blob:await renderPhotoImage(captured,{entryUrl,sample:capturedSample}),key};}return {blob:await renderQuestionImage(capturedMode,captured,{entryUrl,sample:capturedSample}),key};})();
 imageTask={key,promise:task};try{return await task;}finally{if(imageTask?.promise===task)imageTask=null;}
}
async function prepareImage(){const revision=++imageRevision,img=main.querySelector('#q-export-image'),status=main.querySelector('.q-export-status'),frame=main.querySelector('.q-export-preview');if(!img)return;
 try{const result=await capturedImage();if(revision!==imageRevision||!img.isConnected)return;imageBlob=result.blob;imageKey=result.key;objectUrl=URL.createObjectURL(imageBlob);img.src=objectUrl;img.hidden=false;frame.querySelector('.q-image-placeholder').hidden=true;status.textContent=mode==='photos'?'年度拼贴已生成 · 照片在本机处理':'回顾长图已生成 · 底部含工具入口二维码';main.querySelector('[data-q-action="save-image"]').disabled=false;}
 catch(error){if(revision===imageRevision&&img.isConnected){status.textContent=error.message||'图片没能生成，请重试。';const placeholder=frame.querySelector('.q-image-placeholder');placeholder.innerHTML='<button type="button" class="q-button" data-q-action="retry-image">重新生成</button>';}}
 finally{if(revision===imageRevision&&frame.isConnected)frame.setAttribute('aria-busy','false');}
}
async function saveCurrentImage(){if(saving)return;saving=true;const control=main.querySelector('[data-q-action="save-image"]');if(control)control.disabled=true;try{const {blob}=await capturedImage();const result=await saveImage(blob,`我的2026年终总结-${LABELS[mode]}${sample?'-示例':''}.png`,browserDownload);note(result==='album'?'图片已保存到相册。':'图片已生成，正在保存到设备。');}catch(error){note(error.message||'保存没有成功，请保留本页重试。');}finally{saving=false;if(control?.isConnected)control.disabled=false;}}
document.addEventListener('click',async event=>{const el=event.target.closest('[data-q-action]');if(!el)return;event.preventDefault();const action=el.dataset.qAction;
 if(action==='privacy'){document.querySelector('#dialog-content').innerHTML='<h2>这份回顾，先留给自己。</h2><p>回答和照片只在本机处理与保存。清理应用数据或更换设备后，记录不能自动找回。</p><p>生成图片前可以预览分享内容。二维码只打开工具入口，不带你的回答。</p>';openDialog('#info-dialog');return;}
 if(action==='close-dialog'){closeDialog('#info-dialog');return;}if(!loaded){note('正在打开本机记录，请稍等一下。');return;}
 try{
  if(action==='mode')setMode(el.dataset.mode);
  else if(action==='home'){own();go('home');}
  else if(action==='start')start();
  else if(action==='example')showExample();
  else if(action==='own'){own();start();}
  else if(action==='option')handleOption(Number(el.dataset.option));
  else if(action==='age'){draft().age=el.dataset.age;draft().title='';draft().summary='';save();render(false);}
  else if(action==='response'){setResponse(draft(),draft().position,el.dataset.status);save();render(false);}
  else if(action==='next')advance();else if(action==='skip')advance(true);
  else if(action==='previous'){const n=nextPosition(mode,draft(),draft().position,-1);if(n<1)go('home');else go('questions',{number:n});}
  else if(action==='result'){save();go(mode==='photos'?'photos':'result');}
  else if(action==='edit')editNumber(Number(el.dataset.number));
  else if(action==='finish-edit'){save();go('result');}
  else if(action==='export'){if(buildYearResult(mode,draft()).empty)return;go('export');}
  else if(action==='retry-image')prepareImage();
  else if(action==='save-image')await saveCurrentImage();
  else if(action==='add-photos'){if(sample){own();go('photos');}document.querySelector('#q-photo-input').click();}
  else if(action==='photo-move'){const p=album().items,i=Number(el.dataset.index),next=i+Number(el.dataset.direction);if(next>=0&&next<p.length){[p[i],p[next]]=[p[next],p[i]];save();render(false);}}
  else if(action==='photo-remove'){album().items.splice(Number(el.dataset.index),1);save();render(false);}
  else if(action==='photo-export'){if(album().items.length)go('export');}
  else if(action==='family-open'){changeFamily(journal,el.dataset.role);setMode('family');}
  else if(action==='undo-family'){if(restoreFamily(journal)){save();go('home');note('上一位家人的回顾已恢复。');}}
  else if(action==='reset'){document.querySelector('#q-reset-description').textContent=`这会重新开始「${LABELS[mode]}」，其他主题的记录会保留。`;openDialog('#q-reset-dialog');}
  else if(action==='cancel-reset')closeDialog('#q-reset-dialog');
  else if(action==='confirm-reset'){if(mode==='family'){journal.previousFamily=normalizeDraft('family',journal.drafts.family);if(journal.drafts.family.target)delete journal.familyRecords[journal.drafts.family.target];}if(MODES.includes(mode))journal.drafts[mode]=blankDraft();else journal.photos={items:[],title:'我的2026，九个画面',caption:''};closeDialog('#q-reset-dialog');save();go('home');}
  else if(action==='legacy')go('legacy');
  else if(action==='legacy-image'&&legacy){el.disabled=true;await hydratePhotos(legacy);const blob=await renderLongImage(legacy,{map:true},{entryUrl:reviewEntryUrl(location.href)});await saveImage(blob,'我的2026-之前的小册.png',browserDownload);el.disabled=false;note('旧版小册长图已生成。');}
 }catch(error){note(error.message||'这次操作未完成，请保留本页后再试。');el.disabled=false;}
});
document.addEventListener('input',event=>{const el=event.target;if(!loaded)return;const field=el.dataset.qInput;if(field){const d=draft();if(field==='note'){const n=d.position;d.answers[n]={...(d.answers[n]||{selected:[]}),status:'answered',note:el.value};d.title='';d.summary='';}else if(['name','title','summary'].includes(field))d[field]=el.value;save();}if(el.dataset.qPhoto){album()[el.dataset.qPhoto]=el.value;save();}});
document.addEventListener('change',async event=>{const el=event.target;if(el.dataset.qShare){draft().share[el.dataset.qShare]=el.checked;save();render(false);return;}if(el.id!=='q-photo-input'||photoBusy)return;const files=Array.from(el.files||[]);if(!files.length)return;photoBusy=true;const captured=journal.photos,addButton=main.querySelector('[data-q-action="add-photos"]');if(addButton)addButton.disabled=true;
 try{note('正在把照片收进本机…');let added=0;for(const file of files){if(captured.items.length>=9)break;const id=await storePhoto(file,stage=>note(stage));if(journal.photos!==captured)break;captured.items.push({photo:id});added++;save();}if(page==='photos'&&!sample)render(false);note(added?`已收进 ${added} 张照片，可以调整顺序再生成。`:'最多留9张照片，挑最想留下的就好。');}
 catch(error){if(page==='photos')render(false);note(error.message||'照片没有添加成功，已经添加的照片仍在。');}finally{photoBusy=false;el.value='';const add=main.querySelector('[data-q-action="add-photos"]');if(add)add.disabled=false;}
});
document.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;const el=event.target;if(el.getAttribute?.('role')!=='radio'||!el.dataset.option)return;const controls=Array.from(main.querySelectorAll('[role="radio"][data-option]')),i=controls.indexOf(el),dir=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;event.preventDefault();controls[(i+dir+controls.length)%controls.length]?.focus();});
function fromHash(){const h=location.hash.slice(1);own();let match;
 if((match=h.match(/^example(?:-export)?\/(personal|friends|family|photos)$/))){mode=match[1];sample=true;sampleDraft=exampleDraft(mode==='photos'?'personal':mode);sampleAlbum={items:[{demo:'walk'},{demo:'cake'},{demo:'cat'}],title:'我的2026，几个普通却喜欢的画面',caption:'示例照片为生成素材'};page=h.startsWith('example-export')?'export':mode==='photos'?'photos':'result';}
 else if(h==='example'||h==='card-example'||h==='album-example'){mode='personal';sample=true;sampleDraft=exampleDraft();page=h==='example'?'result':'export';}
 else if((match=h.match(/^questions\/(personal|friends|family)\/(\d+)$/))){mode=match[1];page='questions';journal.drafts[mode].position=Math.max(1,Math.min(20,Number(match[2])));if(inactiveQuestion(mode,draft(),draft().position)){const n=nextPosition(mode,draft(),draft().position);if(n>20)page='result';else draft().position=n;}}
 else if((match=h.match(/^(result|export)\/(personal|friends|family|photos)$/))){page=match[1];mode=match[2];if(mode==='photos'&&page==='result')page='photos';}
 else if(h==='photos'||h==='share'){mode='photos';page='photos';}
 else if(h==='legacy'){mode='personal';page='legacy';}
 else if(/^review\//.test(h)){mode='personal';page='questions';journal.drafts.personal.position=1;}
 else if(h==='report'||h==='card'){mode='personal';page=h==='card'?'export':'result';}
 else{match=h.match(/^home\/(personal|friends|family|photos)$/);mode=match?match[1]:journal.activeMode;page='home';}
 render();
}
window.addEventListener('popstate',fromHash);window.addEventListener('hashchange',fromHash);
function viewport(){document.documentElement.style.setProperty('--app-height',Math.round(window.visualViewport?.height||window.innerHeight||800)+'px');}window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);
async function boot(){viewport();adaptNativeInsets();try{const saved=await readLocal(QUESTION_KEY);if(saved)journal=normalizeJournal(JSON.parse(saved));saveLabel.textContent='已保存在本机';}catch{readFailed=true;saveLabel.textContent='本次输入尚未保存';}loaded=true;fromHash();if(readFailed)note('没能读取本机记录。本次输入暂不覆盖旧记录，请保留本页。');
 try{const old=await readLocal('jiannian-2026-v1');if(old){const value=normalizeState(JSON.parse(old));if(hasInput(value))legacy=value;}if(page==='home'||page==='legacy')render(false);}catch{/* Optional old records never block the new questionnaire. */}
}
export const ready=boot();
