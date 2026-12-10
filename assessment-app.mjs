import {ASSESSMENT_KEY,SOURCE_KEY,QUESTIONS,TOTAL,blankAssessment,normalizeAssessment,migratePersonalV2,answerAt,progress,toggleChoice,setResponse,clearCard,clean} from './assessment-model.mjs';
import {renderHome,renderQuestion,renderResult,renderReview,renderEdit,renderPrivateExport} from './assessment-views.mjs';
import {renderShareImage,renderPrivateImage} from './assessment-image.mjs';
import {isMiniTool,readLocal,writeLocal,saveImage,postImages,shareTool,adaptNativeInsets} from './platform.mjs';
import {buildXiaohongshuNote} from './assessment-sharing.mjs';
import {browserDownload} from './platform-web.mjs';
import {entryUrl} from './assessment-link.mjs';
const main=document.querySelector('#main'),saveLabel=document.querySelector('#save-state');
let state=blankAssessment(),page='home',loaded=false,readFailed=false,revision=0,toastTimer;
let imageRevision=0,objectUrl='',imageBlob=null,imageKey='',imageTask=null,saving=false,sharing=false,toolSharing=false;
function note(value){const el=document.querySelector('#toast');clearTimeout(toastTimer);el.textContent=value;el.classList.add('visible');toastTimer=setTimeout(()=>el.classList.remove('visible'),3600);}
function save(){if(!loaded)return Promise.resolve(true);if(readFailed){saveLabel.textContent='本次输入尚未保存';return Promise.resolve(false);}const current=++revision;state.updatedAt=new Date().toISOString();const snapshot=JSON.stringify(state);saveLabel.textContent='正在保存…';return writeLocal(ASSESSMENT_KEY,snapshot).then(()=>{if(current===revision)saveLabel.textContent='已保存在本机';return true;}).catch(()=>{if(current===revision)saveLabel.textContent='未能保存，请保留本页';return false;});}
function dialog(id,open=true){const el=document.querySelector(id);if(open){if(typeof el.showModal==='function')el.showModal();else el.setAttribute('open','');}else if(typeof el.close==='function')el.close();else el.removeAttribute('open');}
function releasePreview(){imageRevision++;if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}}
function render(focus=true){releasePreview();document.body.dataset.page=page;document.body.classList.toggle('in-minitool',isMiniTool());document.documentElement.dataset.assessment='v3';const brand=document.querySelector('.brand-title');brand.textContent=page==='home'?'我的2026年终总结':'← 首页';
 const views={home:renderHome,question:renderQuestion,result:renderResult,review:renderReview,edit:renderEdit,'private-export':renderPrivateExport};main.innerHTML=(views[page]||renderHome)(state,{native:isMiniTool()});
 if(focus){main.querySelector('[data-page-title]')?.focus({preventScroll:true});try{window.scrollTo({top:0,behavior:'instant'});}catch{window.scrollTo(0,0);}}
 if(main.querySelector('#a-export-image'))prepareImage();
 syncImageControls();
}
const hash=()=>page==='home'?'#directory':page==='question'?'#question/'+state.position:'#'+page;
function go(next,{number,push=true,focus=true}={}){page=next;if(Number.isInteger(number)){state.position=Math.max(1,Math.min(TOTAL,number));save();}if(push)history.pushState(null,'',hash());render(focus);}
function start(){go(state.done&&progress(state).answered?'result':'question',{number:state.position});}
function advance(skip=false){if(skip)setResponse(state,state.position,'skipped');if(state.position>=TOTAL){state.done=true;save();go('result');}else go('question',{number:state.position+1});}
async function captureImage({kind=page==='private-export'?'private':'share',snapshot=JSON.parse(JSON.stringify(state))}={}){const key=JSON.stringify({kind,snapshot});if(imageBlob&&key===imageKey)return {blob:imageBlob,key};if(imageTask?.key===key)return imageTask.promise;const previous=imageTask?.promise,promise=(async()=>{if(previous)await previous.catch(()=>{});const options={entryUrl:entryUrl(location.href)};return {blob:kind==='private'?await renderPrivateImage(snapshot,options):await renderShareImage(snapshot,options),key};})();imageTask={key,promise};try{return await promise;}finally{if(imageTask?.promise===promise)imageTask=null;}}
function syncImageControls(){
 const ready=!!imageBlob&&imageKey===JSON.stringify({kind:page==='private-export'?'private':'share',snapshot:state}),busy=saving||sharing||toolSharing;
 main.querySelectorAll('[data-me-action="save-image"],[data-me-action="share-xhs"]').forEach(control=>{control.disabled=!ready||busy;control.setAttribute('aria-busy',String(busy));});
 const share=main.querySelector('[data-me-action="share-xhs"]');if(share)share.textContent=sharing?'正在打开小红书…':'分享到小红书';
 const tool=main.querySelector('[data-me-action="share-tool"]');if(tool)tool.disabled=busy;
}
async function prepareImage(){const current=++imageRevision,img=main.querySelector('#a-export-image'),frame=main.querySelector('.q-export-preview'),status=main.querySelector('.q-export-status');if(!img)return;try{const result=await captureImage();if(current!==imageRevision||!img.isConnected)return;imageBlob=result.blob;imageKey=result.key;objectUrl=URL.createObjectURL(imageBlob);img.src=objectUrl;img.hidden=false;frame.querySelector('.q-image-placeholder').hidden=true;status.textContent=page==='private-export'?'完整回顾已收好，留给自己。':'这一页，可以留下了。';syncImageControls();}catch(error){if(current!==imageRevision||!img.isConnected)return;status.textContent=error.message||'图片暂时没生成成功。';frame.querySelector('.q-image-placeholder').innerHTML='<button type="button" class="q-button" data-me-action="retry-image">重新生成</button>';}finally{if(current===imageRevision&&frame.isConnected)frame.setAttribute('aria-busy','false');}}
async function saveCurrentImage(){if(saving||sharing||toolSharing)return;saving=true;syncImageControls();const kind=page==='private-export'?'完整回顾':'年度明信片';try{const {blob}=await captureImage(),result=await saveImage(blob,`我的2026年终总结-${kind}.png`,browserDownload);note(result==='album'?'图片已保存到相册。':'图片已生成，正在保存到设备。');}catch(error){note(error.message||'保存暂时没完成，请保留本页重试。');}finally{saving=false;syncImageControls();}}
async function shareCurrentResult(){
 if(page!=='result'||!isMiniTool()||sharing||saving||toolSharing)return;
 sharing=true;syncImageControls();
 try{
  const snapshot=JSON.parse(JSON.stringify(state)),copy=buildXiaohongshuNote(snapshot),{blob}=await captureImage({kind:'share',snapshot});
  const outcome=await postImages([blob],copy.title,copy.content);
  note(outcome==='cancelled'?'已回到年度卡片，内容都还在。':'分享操作已完成，卡片仍保留在这里。');
 }catch(error){note((error.message||'暂时没能打开小红书发布页。')+' 也可以在“更多”里保存卡片。');}
 finally{sharing=false;syncImageControls();}
}
async function shareCurrentTool(){
 if(!isMiniTool()||sharing||saving||toolSharing)return;
 toolSharing=true;syncImageControls();
 try{await shareTool();}catch(error){note(error.message||'暂时没能打开小工具分享面板。');}
 finally{toolSharing=false;syncImageControls();}
}
document.addEventListener('click',async event=>{const el=event.target.closest('[data-me-action]');if(!el)return;event.preventDefault();const action=el.dataset.meAction;
 if(action==='privacy'){document.querySelector('#dialog-content').innerHTML='<h2>这份回顾，先留给自己。</h2><p>回答只在本机保存。清理应用数据或更换设备后，记录不能自动找回。</p><p>分享图只包含预览中的文字与插画。二维码打开工具首页，不包含你的回答。年度雷达和完整回顾留在个人结果中。</p>';dialog('#info-dialog');return;}if(action==='close-dialog'){dialog('#info-dialog',false);return;}if(!loaded){note('正在打开本机记录，请稍等一下。');return;}
 try{if(action==='home'){await save();go('home');}else if(action==='start')start();
 else if(action==='choice'){const index=Number(el.dataset.option),value=QUESTIONS[state.position-1].options[index];if(toggleChoice(state,state.position,value)){save();render(false);main.querySelector(`[data-option="${index}"]`)?.focus({preventScroll:true});}}
 else if(action==='response'){setResponse(state,state.position,el.dataset.status);save();render(false);}
 else if(action==='next')advance();else if(action==='skip')advance(true);else if(action==='previous'){if(state.position===1)go('home');else go('question',{number:state.position-1});}
 else if(action==='result'){state.done=true;save();go('result');}else if(action==='review')go('review');else if(action==='edit')go('edit');else if(action==='edit-question')go('question',{number:Number(el.dataset.number)});else if(action==='private-export'){if(progress(state).answered)go('private-export');}
 else if(action==='save-image')await saveCurrentImage();else if(action==='share-xhs')await shareCurrentResult();else if(action==='share-tool')await shareCurrentTool();else if(action==='retry-image')prepareImage();
 else if(action==='reset'){document.querySelector('#q-reset-description').textContent='这会重新开始当前10题。已经保存到设备的图片会保留。';dialog('#q-reset-dialog');}else if(action==='cancel-reset')dialog('#q-reset-dialog',false);else if(action==='confirm-reset'){state=blankAssessment();dialog('#q-reset-dialog',false);await save();go('home');}
 }catch(error){note(error.message||'这次操作暂未完成，请保留本页。');el.disabled=false;}
});
document.addEventListener('input',event=>{const el=event.target,field=el.dataset.meInput;if(!loaded||!field)return;if(field==='note'&&QUESTIONS[state.position-1].optionalText){const a=answerAt(state,state.position);state.answers[state.position]={status:'answered',selected:a?.selected||[],note:clean(el.value)};clearCard(state);}else if(['title','summary','ending'].includes(field))state[field]=clean(el.value,field==='title'?40:field==='summary'?360:120);else return;save();});
document.addEventListener('keydown',event=>{const el=event.target;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)||el.getAttribute?.('role')!=='radio'||!el.dataset.option)return;const options=Array.from(main.querySelectorAll('[role="radio"][data-option]')),i=options.indexOf(el),direction=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;event.preventDefault();options[(i+direction+options.length)%options.length]?.focus();});
function fromHash(){const value=location.hash.slice(1);let match;if((match=value.match(/^question\/(\d+)$/))){page='question';state.position=Math.max(1,Math.min(TOTAL,Number(match[1])));}else if(['result','review','edit','private-export'].includes(value))page=value;else if((match=value.match(/^questions\/personal\/(\d+)$/))){page='question';state.position=QUESTIONS.find(q=>q.sourceQuestion===Number(match[1]))?.number||state.position;}else if(['result/personal','report','card','export/personal'].includes(value))page=value==='export/personal'?'private-export':'result';else page='home';render();}
window.addEventListener('popstate',fromHash);window.addEventListener('hashchange',fromHash);
function viewport(){document.documentElement.style.setProperty('--app-height',Math.round(window.visualViewport?.height||window.innerHeight||800)+'px');}window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);
async function boot(){viewport();adaptNativeInsets();let migrated=false;try{const raw=await readLocal(ASSESSMENT_KEY);if(raw)state=normalizeAssessment(JSON.parse(raw));else try{const old=await readLocal(SOURCE_KEY);if(old){const imported=migratePersonalV2(JSON.parse(old));if(imported){state=imported;migrated=true;}}}catch{/* An optional old record never overwrites or blocks the new assessment. */}saveLabel.textContent='已保存在本机';}catch{readFailed=true;saveLabel.textContent='本次输入尚未保存';}loaded=true;if(migrated)await save();fromHash();if(readFailed)note('没能读取本机记录。本次输入暂不覆盖旧记录，请保留本页。');}
export const ready=boot();
