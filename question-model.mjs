import {BANKS,EXTRA_RESPONSES} from './question-data.mjs';
import {normalizePhotoItems,normalizePhotoCollections} from './photo-album.mjs';
export {BANKS,EXTRA_RESPONSES};
export const QUESTION_KEY='year-review-2026-questions-v2',PREVIOUS_QUESTION_KEY='year-review-2026-questions-v1';
export const MODES=['personal','friends','family'];
export const LABELS={personal:'见我',friends:'同路',family:'家常',photos:'拾光'};
export const SUBTITLES={personal:'回看这一年的自己',friends:'回看这一年的友情',family:'回看这一年的亲情',photos:'用照片留住这一年'};
export const cleanText=(v,n=120)=>typeof v==='string'?Array.from(v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')).slice(0,n).join(''):'';
export const blankDraft=()=>({answers:{},position:1,title:'',summary:'',ending:'',done:false,share:{map:true,needs:false}});
export function blankJournal(){return {schemaVersion:2,activeMode:'personal',drafts:Object.fromEntries(MODES.map(m=>[m,blankDraft()])),photos:{items:[],title:'我的2026，几个想留下的画面',caption:''},updatedAt:''};}
const statuses=['answered','skipped','none','unsure','not-applicable','private'];
export const questionAt=(mode,d,n)=>BANKS[mode]?.questions[n-1];
export function normalizeDraft(mode,raw={}){const d=blankDraft();if(!raw||typeof raw!=='object')return d;
 d.position=Math.max(1,Math.min(20,Math.floor(Number(raw.position)||1)));for(const field of ['title','summary','ending'])d[field]=cleanText(raw[field],field==='title'?40:field==='summary'?360:120);d.done=raw.done===true;d.share={map:raw.share?.map!==false,needs:raw.share?.needs===true};
 for(let n=1;n<=20;n++){const a=raw.answers?.[n],q=questionAt(mode,d,n);if(!a||typeof a!=='object')continue;const allowed=[...q.options,...q.extraResponses||[]],values=[...new Set(Array.isArray(a.selected)?a.selected.filter(v=>allowed.includes(v)):[])],exclusive=values.find(v=>(q.exclusive||[]).includes(v));d.answers[n]={status:statuses.includes(a.status)?a.status:'answered',selected:exclusive?[exclusive]:values.slice(0,q.type==='multiple'?2:1),note:q.optionalText?cleanText(a.note):''};}return d;}
export function normalizeJournal(raw){if(!raw||raw.schemaVersion!==2)throw new Error('这份记录的版本暂时无法读取，原记录会保留。');const j=blankJournal();j.activeMode=[...MODES,'photos'].includes(raw.activeMode)?raw.activeMode:'personal';for(const m of MODES)j.drafts[m]=normalizeDraft(m,raw.drafts?.[m]);j.photos={items:normalizePhotoItems(raw.photos?.items),title:cleanText(raw.photos?.title,40)||j.photos.title,caption:cleanText(raw.photos?.caption),collections:normalizePhotoCollections(raw.photos?.collections,cleanText)};j.updatedAt=cleanText(raw.updatedAt,40);return j;}
export function answerAt(mode,d,n){const q=questionAt(mode,d,n),a=d.answers[n];if(!q||a?.status!=='answered')return null;const allowed=[...q.options,...q.extraResponses||[]],values=(a.selected||[]).filter(v=>allowed.includes(v)),exclusive=values.find(v=>(q.exclusive||[]).includes(v)),selected=exclusive?[exclusive]:values.slice(0,q.type==='multiple'?2:1),note=q.optionalText?cleanText(a.note).trim():'';return selected.length||note?{selected,note}:null;}
export const choices=(mode,d,n)=>answerAt(mode,d,n)?.selected||[];
export const selected=(mode,d,n)=>choices(mode,d,n)[0]||'';
export function clearCopy(d){d.title='';d.summary='';d.ending='';d.done=false;}
export function toggleAnswer(mode,d,n,value){const q=questionAt(mode,d,n);if(!q||![...q.options,...q.extraResponses||[]].includes(value))return false;const prior=answerAt(mode,d,n),values=prior?.selected||[];let next;if(q.type==='multiple'){if(values.includes(value))next=values.filter(v=>v!==value);else if((q.exclusive||[]).includes(value))next=[value];else{next=values.filter(v=>!(q.exclusive||[]).includes(v));if(next.length>=2)return false;next.push(value);}}else next=[value];d.answers[n]={status:'answered',selected:next,note:prior?.note||''};clearCopy(d);return true;}
export function setResponse(d,n,status){if(!statuses.includes(status)||status==='answered')return;d.answers[n]={status,selected:[],note:''};clearCopy(d);}
export const nextPosition=(mode,d,n,direction=1)=>n+direction;
export const inactiveQuestion=()=>false;
export function progress(mode,d){let answered=0,skipped=0;for(let n=1;n<=20;n++){if(answerAt(mode,d,n))answered++;else if(d.answers[n]?.status)skipped++;}return {answered,skipped};}
export function entryState(mode,d){const p=progress(mode,d);return d.done&&p.answered?'complete':p.answered||p.skipped||d.position>1?'started':'new';}
export function recommendedMode(j,current){const rest=MODES.filter(m=>m!==current);return rest.find(m=>entryState(m,j.drafts[m])==='started')||rest.find(m=>entryState(m,j.drafts[m])==='new')||(!j.photos.items.length?'photos':'');}
const excluded=/^(今年没有|今年基本没有|今年很少有|暂时没有|没有明显|没有类似|没有这样的|年初没有|这页先留白)/;
export const useful=values=>values.filter(v=>v&&!excluded.test(v));
const join=xs=>xs.slice(0,2).join('、');
const excerpt=v=>Array.from(v).length>48?Array.from(v).slice(0,48).join('')+'…':v;
const sentence=(lead,items)=>items.length?lead+join(items)+'。':'';
function score(mode,d,n){const q=questionAt(mode,d,n),v=selected(mode,d,n);return q.type==='scale'&&q.options.includes(v)?q.options.indexOf(v)+1:null;}
export function buildYearResult(mode,d,{publicView=false}={}){const pick=n=>choices(mode,d,n),one=n=>selected(mode,d,n),fact=n=>useful(pick(n)),note=n=>answerAt(mode,d,n)?.note||'',has=(n,...keys)=>pick(n).some(v=>keys.some(k=>v.includes(k))),privateView=!publicView||d.share.needs,count=progress(mode,d);
 const r={mode,empty:count.answered===0,keyword:'',title:'',summary:'',sections:[],ratings:[],ending:'',count},candidates=[];
 const theme=(word,refs,sensitive=false)=>{if(sensitive&&!privateView)return;const ids=new Set(refs.filter(([n,yes])=>yes&&answerAt(mode,d,n)).map(([n])=>n));if(ids.size>=2)candidates.push({word,count:ids.size});};
 const item=(label,text)=>text?{label,text}:null;
 const section=(id,title,items)=>{const valid=items.filter(Boolean);if(valid.length)r.sections.push({id,title,items:valid});};let lines=[];
 if(mode==='personal'){
  theme('边走边试',[[2,fact(2).length>0],[11,has(11,'新东西','选择')],[15,has(15,'先试')]]);theme('把日常过好',[[3,fact(3).length>0],[11,has(11,'日常')],[17,has(17,'改善日常')]]);theme('愿意停一停',[[14,has(14,'休息')],[15,has(15,'停下来')],[18,has(18,'独处')]]);theme('慢慢看见自己',[[15,has(15,'自己的需要')],[18,has(18,'真实想法','在意的选择')],[19,has(19,'更清楚','改变')]]);if(has(16,'失望还在')||(has(12,'没有如愿')&&has(4,'失落')))theme('收获，也有遗憾',[[11,fact(11).length>0],[16,has(16,'失望还在')],[12,has(12,'没有如愿')]]);
  const fields={body:'身体精力',stability:'生活安定',work:'主要投入',connection:'重要关系',growth:'兴趣空间',time:'自主时间'};r.ratings=BANKS.personal.questions.filter(q=>q.domain).map(q=>({id:q.domain,name:fields[q.domain],value:score(mode,d,q.number)}));if(publicView&&!d.share.map)r.ratings=[];
  lines=[pick(4).length?`这一年，${join(pick(4))}${pick(4).length>1?'都出现过':'也曾出现过'}。`:'',fact(2).length?`我记得自己${join(fact(2))}。`:has(1,'大体照常')?'这一年的生活，大体照常。':'',note(3)?`我记得：${excerpt(note(3))}`:sentence('普通日子里，给过我安慰的有',fact(3)),note(11)?`有件事，我想为自己记下：${excerpt(note(11))}`:sentence('回头看，我也',fact(11)),has(12,'没有如愿')?'有些期待尝试过，结果并没有如愿。':'',has(16,'失望还在')?'未完成的事带来的失望，也还在。':''];
  const shift=note(15)||fact(15)[0];if(shift)lines.push(shift.includes(' → ')?`这一年，我从“${shift.split(' → ')[0]}”，走向了“${shift.split(' → ')[1]}”。`:`关于自己的变化，我想记下：${shift}`);
  section('left','这一年，我留下的',[...fact(11).map(t=>item('值得记一笔',t)),item('那件事',note(11)),item('尝试与经历',join(fact(2))),item('想法变了',shift),privateView?item('不容易的部分',join(fact(13))):null,item('支撑过我的',join(fact(14))),has(14,'没有找到')&&privateView?item('真实的近况','暂时还没有找到合适的办法。'):null,item('觉得值得的投入',join(fact(17))),item('更像自己的时刻',join(fact(18)))]);
 }else if(mode==='friends'){
  theme('各有远近',[[1,has(1,'淡了','节奏')],[13,has(13,'不同朋友','减少')],[14,has(14,'边界','停在这里')],[19,has(19,'不同关系')]]);theme('久别也亲近',[[1,has(1,'重新联系')],[4,has(4,'隔很久')],[14,has(14,'不常见')]]);theme('一起过日常',[[2,has(2,'消息')],[3,has(3,'吃饭','普通')],[4,has(4,'一起为小事')]]);if(!has(19,'我更常','很少有来往')&&!has(8,'多数没有'))theme('有来有往',[[8,has(8,'大多得到')],[10,fact(10).length>0],[19,has(19,'大体合适')]]);theme('有些话，留在心里',[[6,has(6,'怕打扰','想不到')],[9,has(9,'留在心里')],[15,fact(15).length>0]],true);
  const feelings=pick(5).filter(v=>privateView||!['遗憾','疲惫','疏离'].includes(v));lines=[sentence('回想今年的友情，我感到',feelings),has(1,'重新联系')?'这一年，我重新联系上了旧友。':has(1,'老朋友更近')?'这一年，我和一些老朋友更近了。':has(1,'聊得来')?'这一年，我认识了聊得来的人。':'',fact(3).length?sentence('我记得一起',fact(3)):privateView&&has(2,'基本没有')?'今年，我和朋友基本没有联系。':'',note(4)?`有个小细节，我还记得：${excerpt(note(4))}`:fact(4).length?`让我记得的一个细节是：${fact(4)[0]}。`:'',privateView&&has(8,'多数没有')?'在确实需要帮忙的时候，我的需要多数没有得到回应。':'',privateView&&has(9,'多数时候')?'有些真实的想法，我更多留在了心里。':'',note(14)?`关于友情，我想记下：${excerpt(note(14))}`:fact(14).length?`今年我更认同：${fact(14)[0]}。`:''];
  section('memory','一起走过的片刻',[...fact(3).map(t=>item('共同经历',t)),item('还记得',note(4)||fact(4)[0]),item('一起接触的新事物',join(fact(16)))]);
  section('meaning','友情留给我的',[item('我付出的关心',join(fact(10))),has(8,'大多得到')?item('收到的回应','需要大多得到回应'):privateView&&has(8,'有些得到','多数没有')?item('回应的真实感受',one(8)):null,item('多明白的一点',note(14)||fact(14)[0]),privateView?item('相处的节奏',one(13)):null,privateView?item('费力的部分',join(fact(11))):null,privateView?item('希望被理解的',join(fact(15))):null,privateView?item('慢下来的联系',fact(18)[0]):null,privateView?item('付出与回应',fact(19)[0]):null]);
 }else{
  if(score(mode,d,4)===null||score(mode,d,4)>=3||has(5,'温暖','安心'))theme('家常里的牵挂',[[3,fact(3).length>0],[4,score(mode,d,4)>=4],[5,has(5,'温暖','安心')],[7,fact(7).length>0]]);theme('靠近，也留空间',[[10,has(10,'空间')],[14,has(14,'自在地保留')],[15,has(15,'边界','不同选择')]]);theme('照顾与被照顾',[[7,fact(7).length>0],[8,fact(8).length>0]]);theme('相处，也在改变',[[1,!has(1,'大体照常')&&fact(1).length>0],[16,has(16,'改变','适应','更亲近','距离多')],[17,fact(17).length>0]]);theme('仍有未说完的话',[[9,has(9,'不说','不安')],[11,has(11,'沟通')],[19,has(19,'仍然','没有解决','不想再谈')]],true);
  const feelings=pick(5).filter(v=>privateView||!['疲惫','委屈','矛盾'].includes(v));lines=[feelings.length?`回看今年的亲情，${join(feelings)}${feelings.length>1?'可以同时存在':'是我记得的感受'}。`:'',note(3)?`我还记得：${excerpt(note(3))}`:fact(3).length?sentence('我记得的家常，有',fact(3)):privateView&&has(2,'基本没有')?'这一年，我与家人基本没有联系。':'',sentence('我收到过的关心，有',fact(7)),privateView&&has(7,'没有感受到')?'今年，我没有感受到这些关心。':'',privateView&&has(13,'经常超出')?'家庭里的责任，经常超出我能承担的量。':'',privateView&&has(9,'压力或不安')?'有些想法的表达，会让我感到压力或不安。':'',fact(15).length?`关于亲情，我开始认同：${note(15)||fact(15)[0]}。`:note(15)?`关于亲情，我想记下：${note(15)}`:''];
  section('memory','记得的家常',[...fact(3).map(t=>item('家常片刻',t)),item('那个画面',note(3)),item('收到的关心',join(fact(7))),item('我表达过的在意',join(fact(8))),item('我留意到的变化',join(fact(17)))]);
  section('meaning','这一年，我更明白',[item('对亲情的理解',note(15)||fact(15)[0]),item('舒服一点的相处',join(fact(10))),privateView?item('费心的部分',join(fact(11))):null,privateView?item('责任的分量',fact(13)[0]):null,privateView?item('自己的空间',one(14)):null,privateView?item('还没说清的事',fact(19)[0]):null]);
 }
 candidates.sort((a,b)=>b.count-a.count);r.keyword=candidates[0]?.word||'';r.title=d.title||r.keyword||({personal:'这一年，我记得',friends:'友情里的这一年',family:'亲情里的这一年'}[mode]);r.summary=publicView&&d.summary?d.summary:lines.filter(Boolean).join('\n\n');
 if(!r.summary&&!r.empty&&publicView&&mode!=='personal'&&!d.share.needs)r.summary='这一年，我为自己留下了一些关于相处的感受。';
 if(!r.summary&&!r.empty){const q=BANKS[mode].questions.find(q=>q.number!==20&&answerAt(mode,d,q.number));r.summary=q?(q.type==='scale'?'我为这一年的生活，留下了一个侧面的感受。':`这一年，我记下了：${choices(mode,d,q.number).join('、')}。`):'这一年，我想留下一句话。';}
 for(const block of r.sections){if(mode==='personal')block.items.sort((a,b)=>({"那件事":0,"值得记一笔":1,"想法变了":2,"支撑过我的":3}[a.label]??5)-({"那件事":0,"值得记一笔":1,"想法变了":2,"支撑过我的":3}[b.label]??5));block.items=block.items.slice(0,mode==='personal'?5:4);}
 r.ending=d.ending||note(20)||(one(20)==='这页先留白'?'':one(20));return r;
}
