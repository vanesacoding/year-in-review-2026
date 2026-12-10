import { blankJournal, blankDraft, normalizeJournal, QUESTION_KEY, PREVIOUS_QUESTION_KEY, BANKS, MODES, LABELS, progress, questionAt, answerAt, toggleAnswer, setResponse, nextPosition, entryState, clearCopy, buildYearResult } from './question-model.mjs';
import { previousRecords } from './question-history.mjs';
import { renderQuestion, renderExport, escapeHtml } from './question-views.mjs';
import { renderLanding, renderResult, renderPhotos, renderEdit } from './review-layout.mjs';
import { renderQuestionImage, renderPostcardImage, renderPhotoImage, renderHistoricalImage } from './question-image.mjs';
import { PHOTO_SCOPES, PHOTO_LABELS, scopedItems, scopedAlbum, togglePhotoScope, editPhotoCollection } from './photo-album.mjs';
import { isMiniTool, readLocal, writeLocal, saveImage, adaptNativeInsets } from './platform.mjs';
import { browserDownload } from './platform-web.mjs';
import { hydratePhotos, storePhoto, connectPhotos, photoSource } from './photo-store.mjs';
import { reviewEntryUrl } from './review-card.mjs';
import { normalizeState, hasInput, reportText } from './core.mjs';
import { renderLongImage } from './long-image.mjs';
const main=document.querySelector('#main'),saveLabel=document.querySelector('#save-state');
let journal=blankJournal(),mode='personal',page='home',legacy=null,loaded=false,readFailed=false,saveRevision=0,toastTimer;
let imageRevision=0,objectUrl='',imageBlob=null,imageKey='',imageTask=null,photoBusy=false,saving=false;
let oldRecords=[],oldPhotos=null,historicalAlbum=null,photoScope='personal',photoReturn='';
const draft=()=>journal.drafts[mode];
const album=()=>historicalAlbum||journal.photos;
function note(message){const t=document.querySelector('#toast');clearTimeout(toastTimer);t.textContent=message;t.classList.add('visible');toastTimer=setTimeout(()=>t.classList.remove('visible'),4200);}
function save(){if(historicalAlbum||!loaded)return Promise.resolve(true);if(readFailed){saveLabel.textContent='本次输入尚未保存';return Promise.resolve(false);}const revision=++saveRevision;journal.updatedAt=new Date().toISOString();const snapshot=JSON.stringify(journal);saveLabel.textContent='正在保存…';return writeLocal(QUESTION_KEY,snapshot).then(()=>{if(revision===saveRevision)saveLabel.textContent='已保存在本机';return true;}).catch(()=>{if(revision===saveRevision)saveLabel.textContent='未能保存，请保留本页';return false;});}
function openDialog(id){const el=document.querySelector(id);if(typeof el.showModal==='function')el.showModal();else el.setAttribute('open','');}
function closeDialog(id){const el=document.querySelector(id);if(typeof el.close==='function')el.close();else el.removeAttribute('open');}
function releasePreview(){imageRevision++;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}}
function scrollTop(){try{window.scrollTo({top:0,behavior:'instant'});}catch{window.scrollTo(0,0);}}
function render(focus=true){releasePreview();document.body.dataset.page=page;document.body.classList.toggle('in-minitool',isMiniTool());const brand=document.querySelector('.brand-title');if(brand)brand.textContent=page==='home'?'我的2026年终总结':'← 年度目录';
 if(page==='home')main.innerHTML=renderLanding(journal,mode,{legacy:!!legacy||oldRecords.length>0||!!oldPhotos});
 else if(page==='questions')main.innerHTML=renderQuestion(mode,draft(),draft().position);
 else if(page==='result')main.innerHTML=renderResult(mode,draft(),{journal});
 else if(page==='edit')main.innerHTML=renderEdit(mode,draft());
 else if(page==='export')main.innerHTML=renderExport(mode==='photos'?'photos':mode,mode==='photos'?{share:{}}:draft());
 else if(page==='photos')main.innerHTML=renderPhotos({...journal,photos:album()},{readOnly:!!historicalAlbum,scope:photoScope,returnMode:photoReturn});
 else if(page==='history')main.innerHTML=`<section class="q-history"><p class="q-eyebrow">之前的回顾 / 原记录保留</p><h1 tabindex="-1" data-page-title>记下的，都在。</h1>${oldRecords.map((r,i)=>`<details class="q-history-record"><summary>${escapeHtml(r.title)}</summary>${r.summary?`<p>${escapeHtml(r.summary)}</p>`:''}<dl>${r.items.map(x=>`<dt>${escapeHtml(x.label)}</dt><dd>${escapeHtml(x.text)}</dd>`).join('')}</dl><button type="button" class="q-button" data-q-action="history-image" data-index="${i}">保存这份旧记录</button></details>`).join('')}${oldPhotos?'<button type="button" class="q-button" data-q-action="history-photos">查看之前的照片</button>':''}${legacy?'<button type="button" class="q-button" data-q-action="legacy">查看更早的小册</button>':''}<p class="q-soft-note">这里保留的是旧版原回答，新题库另开一页。</p><button type="button" class="q-text-button" data-q-action="home">回到年度目录</button></section>`;
 else if(page==='legacy')main.innerHTML=`<section class="q-result"><p class="q-eyebrow">之前的小册 · 原记录已保留</p><h1 tabindex="-1" data-page-title>那些记下的，<br>还在这里。</h1><pre class="q-legacy-text">${escapeHtml(legacy?reportText(legacy):'还没有之前的回顾记录。')}</pre><div class="q-result-buttons">${legacy?'<button class="q-button q-primary" data-q-action="legacy-image">保存旧版回顾长图</button>':''}<button class="q-text-button" data-q-action="home">开始新版20问</button></div></section>`;
 if(focus){main.querySelector('[data-page-title]')?.focus({preventScroll:true});scrollTop();}
 if(page==='photos'){hydratePhotoGrid();const add=main.querySelector('[data-q-action="add-photos"]');if(add)add.disabled=photoBusy;}if(page==='export'||(page==='result'&&main.querySelector('#q-export-image')))prepareImage();
}
function routeHash(){if(page==='history'||page==='legacy')return '#'+page;if(historicalAlbum)return page==='export'?'#history-photo-export':'#history-photos';if(page==='photos')return `#photos/${photoScope}${photoReturn?'/'+photoReturn:''}`;if(page==='export'&&mode==='photos')return `#export/photos/${photoScope}${photoReturn?'/'+photoReturn:''}`;if(page==='home')return '#directory';return page==='questions'?`#questions/${mode}/${draft().position}`:`#${page}/${mode}`;}
function go(next,{number,push=true,focus=true}={}){page=next;if(number&&MODES.includes(mode)){draft().position=Math.max(1,Math.min(20,number));save();}if(push)history.pushState(null,'',routeHash());render(focus);}
function own(){historicalAlbum=null;}
function openPhotos(scope='personal',returnMode=''){own();photoScope=[...PHOTO_SCOPES,'unfiled'].includes(scope)?scope:'personal';photoReturn=MODES.includes(returnMode)?returnMode:'';mode='photos';go('photos');}
function setMode(value){if(![...MODES,'photos'].includes(value))return;if(value==='photos'){openPhotos();return;}own();mode=value;journal.activeMode=mode;save();go(entryState(mode,draft())==='complete'?'result':'questions');}
function start(){if(mode==='photos'){go('photos');return;}go('questions',{number:draft().position});}
function advance(skip=false){const d=draft(),n=d.position;if(skip)setResponse(d,n,'skipped');const next=nextPosition(mode,d,n);if(next>20){d.done=true;save();go('result');}else{save();go('questions',{number:next});}}
function editNumber(n){if(!Number.isInteger(n)||n<1||n>20)return;go('questions',{number:n});}
function handleOption(index){const d=draft(),n=d.position,q=questionAt(mode,d,n),value=[...q.options,...q.extraResponses||[]][index];if(value===undefined)return;
 const ok=toggleAnswer(mode,d,n,value);
 if(!ok){note(`这里最多选${q.maxSelections||2}项，可以先取消一个。`);return;}save();render(false);main.querySelector(`[data-option="${index}"]`)?.focus({preventScroll:true});
}
async function hydratePhotoGrid(){const captured=album();await hydratePhotos({archive:{moments:captured.items}});if(page!=='photos'||captured!==album())return;connectPhotos(main);}
async function capturedImage(){const kind=page==='result'?'postcard':'full',captured=JSON.parse(JSON.stringify(mode==='photos'?(historicalAlbum?album():scopedAlbum(album(),photoScope)):draft())),capturedAlbum=JSON.parse(JSON.stringify(mode==='photos'?{items:[]}:scopedAlbum(journal.photos,mode))),capturedMode=mode,key=JSON.stringify({mode:capturedMode,kind,captured,album:capturedAlbum});if(imageBlob&&key===imageKey)return {blob:imageBlob,key};if(imageTask?.key===key)return imageTask.promise;
 const old=imageTask?.promise;const task=(async()=>{if(old)await old.catch(()=>{});const entryUrl=reviewEntryUrl(location.href);if(capturedMode==='photos'){await hydratePhotos({archive:{moments:captured.items}});return {blob:await renderPhotoImage(captured,{entryUrl}),key};}await hydratePhotos({archive:{moments:capturedAlbum.items}});const options={entryUrl,photos:capturedAlbum.items,photoCaption:capturedAlbum.caption,photoTitle:capturedAlbum.title};return {blob:kind==='postcard'?await renderPostcardImage(capturedMode,captured,options):await renderQuestionImage(capturedMode,captured,options),key};})();
 imageTask={key,promise:task};try{return await task;}finally{if(imageTask?.promise===task)imageTask=null;}
}
async function prepareImage(){const revision=++imageRevision,img=main.querySelector('#q-export-image'),status=main.querySelector('.q-export-status'),frame=main.querySelector('.q-export-preview');if(!img)return;
 try{const result=await capturedImage();if(revision!==imageRevision||!img.isConnected)return;imageBlob=result.blob;imageKey=result.key;objectUrl=URL.createObjectURL(imageBlob);img.src=objectUrl;img.hidden=false;frame.querySelector('.q-image-placeholder').hidden=true;status.textContent=page==='result'?'这一页，可以留下了。':mode==='photos'?'这些画面，已收进一张图。':'完整回顾已生成 · 含这一篇的照片';main.querySelector('[data-q-action="save-image"]').disabled=false;}
 catch(error){if(revision===imageRevision&&img.isConnected){status.textContent=error.message||'图片没能生成，请重试。';const placeholder=frame.querySelector('.q-image-placeholder');placeholder.innerHTML='<button type="button" class="q-button" data-q-action="retry-image">重新生成</button>';}}
 finally{if(revision===imageRevision&&frame.isConnected)frame.setAttribute('aria-busy','false');}
}
async function saveCurrentImage(){if(saving)return;saving=true;const capturedMode=mode,control=main.querySelector('[data-q-action="save-image"]');if(control)control.disabled=true;try{const {blob}=await capturedImage();const result=await saveImage(blob,`我的2026年终总结-${LABELS[capturedMode]}.png`,browserDownload);note(result==='album'?'图片已保存到相册。':'图片已生成，正在保存到设备。');}catch(error){note(error.message||'保存没有成功，请保留本页重试。');}finally{saving=false;if(control?.isConnected)control.disabled=false;}}
document.addEventListener('click',async event=>{const el=event.target.closest('[data-q-action]');if(!el)return;event.preventDefault();const action=el.dataset.qAction;
 if(action==='privacy'){document.querySelector('#dialog-content').innerHTML='<h2>这份回顾，先留给自己。</h2><p>回答和照片只在本机处理与保存。清理应用数据或更换设备后，记录不能自动找回。</p><p>生成图片前可以预览分享内容。二维码只打开工具入口，不带你的回答。</p>';openDialog('#info-dialog');return;}
 if(action==='close-dialog'){closeDialog('#info-dialog');return;}if(!loaded){note('正在打开本机记录，请稍等一下。');return;}
 try{
  if(action==='mode'||action==='open-mode')setMode(el.dataset.mode);
  else if(action==='home'){const saved=await save();own();go('home');if(!saved)note('当前回答保留在本页，尚未写入本机。');}
  else if(action==='start')start();
  else if(action==='option')handleOption(Number(el.dataset.option));
  else if(action==='response'){setResponse(draft(),draft().position,el.dataset.status);save();render(false);}
  else if(action==='next')advance();else if(action==='skip')advance(true);
  else if(action==='previous'){const n=nextPosition(mode,draft(),draft().position,-1);if(n<1)go('home');else go('questions',{number:n});}
  else if(action==='result'){if(MODES.includes(mode)&&page==='questions')draft().done=true;save();go(mode==='photos'?'photos':'result');}
  else if(action==='edit')editNumber(Number(el.dataset.number));
  else if(action==='edit-review')go('edit');
  else if(action==='mode-photos')openPhotos(el.dataset.mode,el.dataset.mode);
  else if(action==='photo-tab'){photoScope=el.dataset.scope;go('photos',{focus:false});}
  else if(action==='photos-done'){mode=el.dataset.mode;photoReturn='';go('result');}
  else if(action==='finish-edit'){save();go('result');}
  else if(action==='export'){if(buildYearResult(mode,draft()).empty)return;go('export');}
  else if(action==='retry-image')prepareImage();
  else if(action==='refresh-image'){save();go('export',{push:false,focus:false});}
  else if(action==='save-image')await saveCurrentImage();
  else if(action==='add-photos'){document.querySelector('#q-photo-input').click();}
  else if(action==='photo-move'&&!historicalAlbum){const p=album().items,i=Number(el.dataset.index),visible=scopedItems(album(),photoScope),position=visible.indexOf(p[i]),target=visible[position+Number(el.dataset.direction)],next=p.indexOf(target);if(position>=0&&next>=0){[p[i],p[next]]=[p[next],p[i]];save();render(false);}}
  else if(action==='photo-remove'&&!historicalAlbum){album().items.splice(Number(el.dataset.index),1);save();render(false);}
  else if(action==='photo-export'){if(album().items.length)go('export');}
  else if(action==='history')go('history');
  else if(action==='history-photos'&&oldPhotos){own();historicalAlbum=oldPhotos;mode='photos';go('photos');}
  else if(action==='history-image'){const record=oldRecords[Number(el.dataset.index)];if(record){el.disabled=true;const blob=await renderHistoricalImage(record,{entryUrl:reviewEntryUrl(location.href)});await saveImage(blob,'我的2026-旧版回顾.png',browserDownload);el.disabled=false;}}
  else if(action==='reset'){document.querySelector('#q-reset-description').textContent=`这会重新开始「${LABELS[mode]}」，其他主题的记录会保留。`;openDialog('#q-reset-dialog');}
  else if(action==='cancel-reset')closeDialog('#q-reset-dialog');
  else if(action==='confirm-reset'){if(MODES.includes(mode))journal.drafts[mode]=blankDraft();closeDialog('#q-reset-dialog');save();go('home');}
  else if(action==='legacy')go('legacy');
  else if(action==='legacy-image'&&legacy){el.disabled=true;await hydratePhotos(legacy);const blob=await renderLongImage(legacy,{map:true},{entryUrl:reviewEntryUrl(location.href)});await saveImage(blob,'我的2026-之前的小册.png',browserDownload);el.disabled=false;note('旧版小册长图已生成。');}
 }catch(error){note(error.message||'这次操作未完成，请保留本页后再试。');el.disabled=false;}
});
document.addEventListener('input',event=>{const el=event.target;if(!loaded||historicalAlbum)return;const field=el.dataset.qInput;if(field){const d=draft();if(field==='note'){const n=d.position;d.answers[n]={...(d.answers[n]||{selected:[]}),status:'answered',note:el.value};clearCopy(d);}else if(['title','summary','ending'].includes(field))d[field]=el.value;save();if(page==='export'){imageRevision++;const control=main.querySelector('[data-q-action="save-image"]');if(control)control.disabled=true;const status=main.querySelector('.q-export-status');if(status)status.textContent='文字已调整，更新预览后就能保存。';}}if(el.dataset.qPhoto){editPhotoCollection(album(),photoScope,el.dataset.qPhoto,el.value);save();}});
document.addEventListener('change',async event=>{const el=event.target;if(el.dataset.photoScope&&!historicalAlbum){const item=journal.photos.items[Number(el.dataset.index)];if(item){togglePhotoScope(item,el.dataset.photoScope);save();render(false);}return;}if(el.dataset.qShare){draft().share[el.dataset.qShare]=el.checked;save();render(false);return;}if(el.id!=='q-photo-input'||photoBusy)return;const files=Array.from(el.files||[]);if(!files.length)return;photoBusy=true;const captured=journal.photos,capturedScope=photoScope,addButton=main.querySelector('[data-q-action="add-photos"]');if(addButton)addButton.disabled=true;
 try{note('正在把照片收进本机…');let added=0;for(const file of files){if(captured.items.length>=9)break;const id=await storePhoto(file,stage=>note(stage));if(journal.photos!==captured)break;captured.items.push({photo:id,scopes:PHOTO_SCOPES.includes(capturedScope)?[capturedScope]:[]});added++;save();}if(page==='photos')render(false);note(added?`已收好 ${added} 张照片。`:'最多留9张照片，挑最想留下的就好。');}
 catch(error){if(page==='photos')render(false);note(error.message||'照片没有添加成功，已经添加的照片仍在。');}finally{photoBusy=false;el.value='';const add=main.querySelector('[data-q-action="add-photos"]');if(add)add.disabled=false;}
});
document.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;const el=event.target;if(el.getAttribute?.('role')!=='radio'||!el.dataset.option)return;const controls=Array.from(main.querySelectorAll('[role="radio"][data-option]')),i=controls.indexOf(el),dir=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;event.preventDefault();controls[(i+dir+controls.length)%controls.length]?.focus();});
function fromHash(){const h=location.hash.slice(1);own();let match;
 if((match=h.match(/^questions\/(personal|friends|family)\/(\d+)$/))){mode=match[1];page='questions';journal.drafts[mode].position=Math.max(1,Math.min(20,Number(match[2])));}
 else if((match=h.match(/^export\/photos\/(personal|friends|family|unfiled)(?:\/(personal|friends|family))?$/))){mode='photos';page='export';photoScope=match[1];photoReturn=match[2]||'';}
 else if((match=h.match(/^(result|export|edit)\/(personal|friends|family|photos)$/))){page=match[1];mode=match[2];if(mode==='photos'&&page!=='export')page='photos';}
 else if((match=h.match(/^photos\/(personal|friends|family|unfiled)(?:\/(personal|friends|family))?$/))){mode='photos';page='photos';photoScope=match[1];photoReturn=match[2]||'';}
 else if(h==='photos'||h==='share'){mode='photos';page='photos';photoScope='personal';photoReturn='';}
 else if(h==='history'){page='history';}
 else if(h==='history-photos'||h==='history-photo-export'){if(oldPhotos){historicalAlbum=oldPhotos;mode='photos';page=h==='history-photos'?'photos':'export';}else page='history';}
 else if(h==='legacy'){mode='personal';page='legacy';}
 else if(/^review\//.test(h)){page='home';}
 else if(h==='report'||h==='card'){mode='personal';page=h==='card'?'export':'result';}
 else{match=h.match(/^home\/(personal|friends|family|photos)$/);mode=match?match[1]:journal.activeMode;page='home';}
 render();
}
window.addEventListener('popstate',fromHash);window.addEventListener('hashchange',fromHash);
function viewport(){document.documentElement.style.setProperty('--app-height',Math.round(window.visualViewport?.height||window.innerHeight||800)+'px');}window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);
async function boot(){viewport();adaptNativeInsets();try{const saved=await readLocal(QUESTION_KEY);if(saved)journal=normalizeJournal(JSON.parse(saved));saveLabel.textContent='已保存在本机';}catch{readFailed=true;saveLabel.textContent='本次输入尚未保存';}loaded=true;fromHash();if(readFailed)note('没能读取本机记录。本次输入暂不覆盖旧记录，请保留本页。');
 try{const saved=await readLocal(PREVIOUS_QUESTION_KEY);if(saved){const old=previousRecords(JSON.parse(saved));oldRecords=old.records;oldPhotos=old.photos;}if(page==='history'||location.hash.startsWith('#history-photos')||location.hash.startsWith('#history-photo-export'))fromHash();else if(page==='home')render(false);}catch{/* Previous-version storage is read-only and never blocks the new journal. */}
 try{const old=await readLocal('jiannian-2026-v1');if(old){const value=normalizeState(JSON.parse(old));if(hasInput(value))legacy=value;}if(page==='home'||page==='legacy'||page==='history')render(false);}catch{/* Optional old records never block the new questionnaire. */}
}
export const ready=boot();
