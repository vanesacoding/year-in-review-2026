import { BANKS, CHILD, PERSONAL_ACTIONS, FALLBACK_ACTIONS, EXTRA_RESPONSES } from './question-data.mjs';
export { BANKS };
export const QUESTION_KEY = 'year-review-2026-questions-v1';
export const MODES = ['personal','friends','family'];
export const LABELS = {personal:'我的一年',friends:'我和朋友',family:'我和家人',photos:'年度9图'};
export const cleanText = (v,n=120) => typeof v==='string' ? Array.from(v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')).slice(0,n).join('') : '';
export const blankDraft = () => ({answers:{},position:1,age:'',name:'',target:'',title:'',summary:'',done:false,share:{map:true,needs:false,name:false}});
export function blankJournal(){return {schemaVersion:1,activeMode:'personal',drafts:Object.fromEntries(MODES.map(m=>[m,blankDraft()])),photos:{items:[],title:'我的2026，九个画面',caption:''},familyRecords:{},previousFamily:null,updatedAt:''};}
const allActions = [...Object.values(PERSONAL_ACTIONS).reduce((a,v)=>a.concat(v),[]),...FALLBACK_ACTIONS,'暂时不行动'];
const statuses = ['answered','skipped','not-applicable','unsure','private'];
function possibleLabels(mode,n){const q=BANKS[mode].questions[n-1],set=new Set([...q.options,...q.extraResponses||[]]);
  if(q.dynamicMenu)allActions.forEach(v=>set.add(v));
  if(mode==='family'&&n===18)set.add('先寻找可信赖的支持');
  if(mode==='family'){for(const patch of [CHILD.common[n],...Object.values(CHILD.stages).map(s=>s[n])])if(patch)[...patch.options||[],...patch.extraResponses||[]].forEach(v=>set.add(v));}
  return set;
}
export function normalizeDraft(mode,raw={}){const d=blankDraft();if(!raw||typeof raw!=='object')return d;
  d.position=Math.max(1,Math.min(20,Number(raw.position)||1));d.age=Object.keys(CHILD.stages).includes(raw.age)||raw.age==='成年'?raw.age:'';
  d.name=cleanText(raw.name,18);d.target=mode==='family'&&BANKS.family.questions[0].options.includes(raw.target||raw.answers?.[1]?.selected?.[0])?(raw.target||raw.answers[1].selected[0]):'';d.title=cleanText(raw.title,40);d.summary=cleanText(raw.summary,360);d.done=raw.done===true;
  d.share={map:raw.share?.map!==false,needs:raw.share?.needs===true,name:raw.share?.name===true};
  for(let n=1;n<=20;n++){const a=raw.answers?.[n];if(!a||typeof a!=='object')continue;const allowed=possibleLabels(mode,n);
    d.answers[n]={status:statuses.includes(a.status)?a.status:'answered',selected:[...new Set(Array.isArray(a.selected)?a.selected.filter(v=>allowed.has(v)):[])].slice(0,3),note:cleanText(a.note,120)};
  }return d;
}
export function normalizeJournal(raw){const j=blankJournal();if(!raw||typeof raw!=='object'||raw.schemaVersion!==1)throw new Error('本机记录格式暂时无法读取，请保留本页。');
  j.activeMode=[...MODES,'photos'].includes(raw.activeMode)?raw.activeMode:'personal';for(const m of MODES)j.drafts[m]=normalizeDraft(m,raw.drafts?.[m]);
  j.photos={items:(Array.isArray(raw.photos?.items)?raw.photos.items:[]).filter(p=>/^photo-[a-z0-9-]{1,80}$/i.test(p?.photo||'')).slice(0,9).map(p=>({photo:p.photo})),title:cleanText(raw.photos?.title,40)||j.photos.title,caption:cleanText(raw.photos?.caption,120)};
  for(const role of BANKS.family.questions[0].options)if(raw.familyRecords?.[role])j.familyRecords[role]=normalizeDraft('family',raw.familyRecords[role]);
  if(raw.previousFamily)j.previousFamily=normalizeDraft('family',raw.previousFamily);j.updatedAt=cleanText(raw.updatedAt,40);return j;
}
const familyRole = d => d.target||d.answers?.[1]?.selected?.[0]||'';
export const isMinor = d => familyRole(d)==='孩子'&&d.age!=='成年';
export function questionAt(mode,d,n){let q={...BANKS[mode].questions[n-1]};if(!q.id)return q;
  if(mode==='family'&&familyRole(d)==='孩子'&&d.age!=='成年'){
    q={...q,...CHILD.common[n],...CHILD.stages[d.age]?.[n]};
    if(!CHILD.stages[d.age]&&Object.values(CHILD.stages).some(s=>s[n]))q.blocked=true;
  }
  if(q.dynamicMenu){const direction=d.answers?.[17]?.status==='answered'?d.answers?.[17]?.selected?.[0]:'';q.options=PERSONAL_ACTIONS[direction]?[...PERSONAL_ACTIONS[direction],'暂时不行动']:[...FALLBACK_ACTIONS];}
  if(n===18&&mode!=='personal'){
    const a=d.answers?.[mode==='family'?13:13],b=d.answers?.[17];
    const guarded=mode==='family'&&!isMinor(d)&&a?.status==='answered'&&a.selected?.some(v=>v==='想表达，但担心后果'||v==='保持一些距离才让我安心');
    const distance=mode==='friends'&&((a?.status==='answered'&&a.selected?.includes('想留一些距离'))||(b?.status==='answered'&&b.selected?.includes('为彼此保留一些空间')));
    if(guarded||distance)q.options=mode==='family'?['清楚表达一个自己的界限','为自己安排一次休息','先寻找可信赖的支持','暂时不行动']:['清楚表达一个自己的需要','先给彼此一些空间','暂时不行动'];
  }return q;
}
export function inactiveQuestion(mode,d,n,seen=new Set()){if(seen.has(n))return true;seen.add(n);const q=questionAt(mode,d,n);if(q.blocked)return true;
  const rules=[...q.autoNotApplicableWhen?[q.autoNotApplicableWhen]:[],...q.autoNotApplicableAny||[]];
  return rules.some(r=>!inactiveQuestion(mode,d,r.question,new Set(seen))&&d.answers?.[r.question]?.status==='answered'&&d.answers[r.question].selected?.includes(r.option));
}
export function answerAt(mode,d,n){if(inactiveQuestion(mode,d,n))return null;const a=d.answers?.[n];if(!a||a.status!=='answered')return null;const q=questionAt(mode,d,n),allowed=[...q.options,...q.extraResponses||[]];
  const selected=(a.selected||[]).filter(v=>allowed.includes(v));const excluded=q.exclusive||[];
  const values=selected.some(v=>excluded.includes(v))?[selected.find(v=>excluded.includes(v))]:selected.slice(0,q.type==='multiple'?q.maxSelections||2:1);
  const note=cleanText(a.note,120).trim();return values.length||note?{selected:values,note}:null;
}
export const choices = (mode,d,n) => answerAt(mode,d,n)?.selected||[];
export const selected = (mode,d,n) => choices(mode,d,n)[0]||'';
export function toggleAnswer(mode,d,n,value){const q=questionAt(mode,d,n);if(inactiveQuestion(mode,d,n)||![...q.options,...q.extraResponses||[]].includes(value))return false;
  const prior=answerAt(mode,d,n),values=prior?.selected||[];let next;
  if(q.type==='multiple'){
    if(values.includes(value))next=values.filter(v=>v!==value);
    else if((q.exclusive||[]).includes(value))next=[value];
    else{next=values.filter(v=>!(q.exclusive||[]).includes(v));if(next.length>=(q.maxSelections||2))return false;next=[...next,value];}
  }else next=[value];
  d.answers[n]={status:'answered',selected:next,note:prior?.note||d.answers[n]?.note||''};d.title='';d.summary='';d.done=false;return true;
}
export function setResponse(d,n,status){d.answers[n]={status,selected:[],note:''};d.title='';d.summary='';d.done=false;}
export function nextPosition(mode,d,n,direction=1){for(let k=n+direction;k>=1&&k<=20;k+=direction)if(!inactiveQuestion(mode,d,k))return k;return direction>0?21:0;}
export function progress(mode,d){let answered=0,skipped=0,inactive=0;for(let n=1;n<=20;n++){if(inactiveQuestion(mode,d,n))inactive++;else if(answerAt(mode,d,n))answered++;else if(d.answers[n]?.status)skipped++;}return {answered,skipped,inactive};}
export function restoreFamily(j){if(!j.previousFamily)return false;const current=j.drafts.family;if(current.target)j.familyRecords[current.target]=normalizeDraft('family',current);j.drafts.family=j.previousFamily;j.previousFamily=current;return true;}
export function changeFamily(j,value){if(!BANKS.family.questions[0].options.includes(value))return false;const d=j.drafts.family,old=familyRole(d);
  if(old!==value){if(old){j.familyRecords[old]=normalizeDraft('family',d);if(Object.keys(d.answers).some(n=>Number(n)>1))j.previousFamily=normalizeDraft('family',d);}j.drafts.family=j.familyRecords[value]?normalizeDraft('family',j.familyRecords[value]):blankDraft();}
  const target=j.drafts.family;target.target=value;target.answers[1]={status:'answered',selected:[value],note:''};return true;
}
export const useful = values => values.filter(v=>! /^(暂时|今年没有|还没|没有明显|说不清|现在还不想|我还没有|记不清|不方便)/.test(v));
function score(mode,d,n){const q=questionAt(mode,d,n),v=selected(mode,d,n);return v&&q.type==='scale'?q.options.indexOf(v)+1:null;}
export function buildYearResult(mode,d,{publicView=false}={}){
  const pick=n=>choices(mode,d,n),one=n=>selected(mode,d,n),has=(n,...words)=>pick(n).some(v=>words.some(w=>v.includes(w))),fact=n=>useful(pick(n)),note=n=>answerAt(mode,d,n)?.note||'';
  const count=progress(mode,d),evidenceCount=Array.from({length:mode==='personal'?16:15},(_,i)=>i+1).filter(n=>answerAt(mode,d,n)&&!(n===1&&mode!=='personal')&&!(n===2&&mode!=='personal')).length;
  const result={mode,empty:evidenceCount===0&&count.answered===0,keyword:'',title:'',summary:'',evidence:[],sections:[],ratings:[],plan:'',trigger:'',wish:'',advice:'',count,name:!publicView||d.share.name?d.name:'',isMinor:isMinor(d)};
  const candidates=[];const theme=(word,refs)=>{const ids=refs.filter(([n,yes])=>yes&&answerAt(mode,d,n)).map(([n])=>n);if(new Set(ids).size>=2)candidates.push({word,ids:[...new Set(ids)]});};
  const add=(id,title,items,privateOnly=false)=>{items=items.filter(Boolean);if(items.length&&(!publicView||!privateOnly||d.share.needs))result.sections.push({id,title,items});};
  if(mode==='personal'){
    theme('探索',[[2,has(2,'不熟悉','新兴趣')],[11,has(11,'第一次')],[16,has(16,'试一试')]]);
    theme('建造',[[11,has(11,'完成','坚持')],[13,has(13,'拆成','调整')],[16,has(16,'认真承担')]]);
    theme('连接',[[2,has(2,'相聚')],[6,score(mode,d,6)>=4],[14,has(14,'重要的人')]]);
    theme('日常',[[3,fact(3).length>0],[14,has(14,'小日常','兴趣')]]);
    theme('调整',[[1,fact(1).length>0],[13,has(13,'调整')],[15,has(15,'重新选择')]]);
    theme(score(mode,d,8)!==null&&score(mode,d,8)<=2?'寻找安顿':'安顿',[[1,has(1,'住处','节奏')],[3,has(3,'收拾')],[14,has(14,'小日常')]]);
    theme('喘息',[[4,has(4,'疲惫')],[13,has(13,'恢复')],[14,has(14,'小日常')]]);
    result.ratings=BANKS.personal.questions.filter(q=>q.domain).map(q=>({id:q.domain,name:{body:'身体状态',connection:'亲友连接',work:'主要投入',stability:'生活安定',growth:'兴趣探索',time:'自主时间'}[q.domain],value:score(mode,d,q.number)}));
    if(publicView&&!d.share.map)result.ratings=[];
    const feeling=fact(4),memory=fact(2).length?fact(2):fact(3),honor=fact(11),shift=fact(15);
    const honorVoice={'尝试过一个第一次':'愿意尝试','完成过一件在意的事':'做完一件在意的事','把一件事坚持了一阵':'坚持过一阵','为自己作出过一个选择':'为自己作出选择','把不容易的日子过了下来':'走过不容易的日子'};
    const feelings=feeling.map(v=>v==='起伏很大'?'起伏':v),memoryNote=note(11),memoryExcerpt=memoryNote?Array.from(memoryNote).slice(0,60).join('')+(Array.from(memoryNote).length>60?'…':''):'';
    const memoryLine=memoryExcerpt?`我想记住：${memoryExcerpt}${/[。！？…]$/.test(memoryExcerpt)?'':'。'}`:fact(2).length?`我${fact(2).slice(0,2).join('，也')}。`:memory.length?`普通日子里，${memory.slice(0,2).join('、')}曾让我舒服一点。`:'';
    result.summary=[feelings.length>1?`${feelings.join('与')}，都在这一年出现过。`:feelings.length?`这一年的日子，有过${feelings[0]}。`:'',memoryLine,honor.length&&!memoryNote?`我也想认真记下，那个${honorVoice[honor[0]]||honor[0]}的自己。`:'',shift.length?`这一年，我开始认同：${shift[0]}。`:''].filter(Boolean).join('');
    add('change','生活里发生的变化',fact(1));add('memory','这些日子，我想留下',[...fact(2),...fact(3),note(11)]);add('honor','我的成就墙',honor);add('shift','想法变了',[...shift,note(15)]);
    add('support','支撑过我的',[...fact(13),...fact(14)]);add('need','不容易的部分',fact(12),true);
    result.wish=[one(17),one(18)].filter(v=>v&&!/^(还没|暂时)/.test(v)).join(' · ');
    result.plan=one(19)==='暂时不行动'?'':one(19);result.trigger=result.plan?one(20):'';
  }else{
    const family=mode==='family',minor=isMinor(d),memory=fact(3),picture=one(4),support=fact(family?9:8),honor=fact(family?10:9),shift=fact(14),guard=!minor&&family&&has(13,'担心后果','安心');
    if(family){
      theme('相伴',[[3,memory.length>0],[4,fact(4).length>0],[6,score(mode,d,6)>=4]]);
      theme('看见',[[5,fact(5).length>0],[8,has(8,'听','陪','观察','安抚')],[14,has(14,'需要','想法')]]);
      theme('重新认识',[[5,fact(5).length>0],[14,shift.length>0]]);
      if(!minor)theme('分担',[[9,has(9,'分担','实际帮助')],[10,has(10,'陪伴','求助')]]);
      if(guard)theme('给自己留一点空间',[[11,has(11,'空间','交流')],[13,true],[15,has(15,'休息','说“不”','尊重')]]);
      if(minor&&score(mode,d,7)!==null&&score(mode,d,7)<=2)theme('照顾与喘息',[[7,true],[11,fact(11).length>0],[13,score(mode,d,13)!==null&&score(mode,d,13)<=2]]);
    }else{
      if(score(mode,d,6)>=4)theme('自在',[[6,true],[10,has(10,'自在')],[13,has(13,'合适')]]);
      theme('并肩',[[3,has(3,'完成','难处')],[8,support.length>0],[9,honor.length>0]]);
      theme('听见',[[7,score(mode,d,7)>=4],[8,has(8,'听我说完')],[10,has(10,'认真聊')]]);
      theme('惦念',[[3,has(3,'分享')],[5,fact(5).length>0],[8,has(8,'问候')]]);
      theme('各自的节奏',[[11,has(11,'距离','阶段')],[13,has(13,'距离','压力')],[14,has(14,'空间','变化')]]);
    }
    const privateStrain=score(mode,d,7)!==null&&score(mode,d,7)<=2;
    result.summary=[memory.length?`我想记下今年${memory.join('、')}的那些时刻。`:'',useful([picture]).length?`最想留下的画面，是${picture}。`:'',honor.length?`我也为自己“${honor[0]}”的时刻记了一笔。`:'',!publicView&&privateStrain?(minor?'照顾孩子时，我也需要来自其他成年人的支持。':'在表达需要时，我并不总能感到被认真对待。'):'',!publicView&&guard?'同时，我也需要能安心表达的空间。':'',!publicView&&!family&&has(13,'距离')?'现在，我希望给自己留一些空间。':'',shift.length?`这一年，我开始认同：${shift[0]}。`:''].filter(Boolean).join('');
    add('memory','想留下的共同记忆',[...memory,...useful([picture]),note(4),...(!family&&note(5)?[note(5)]:[])]);
    if(family)add('notice','我记录到的变化',fact(5));else{add('marker','让我想起这位朋友的',note(5)?[note(5)]:fact(5));add('value','在这份友情里，我珍惜的',fact(10));}add('honor','我愿意记下的相处动作',honor);add('support',minor?'照顾中的支持':'我感受到的支持',support);add('shift','今年对相处的新认识',shift);
    add('need','我也希望被理解',[...fact(15),note(15)],true);add('strain','相处中的真实感受',[...fact(11),...fact(13)],true);
    const keep=one(16);result.wish=useful([keep]).join('');const memoryOnly=one(17)==='这次只想留存回忆';
    const action=one(18);result.plan=memoryOnly||['暂时不行动','暂时不增加新约定'].includes(action)?'':action;result.trigger=result.plan?one(19):'';
    if(memoryOnly){result.wish='这次，先把回忆好好留住。';result.plan='';result.advice='这份回顾先留给记忆，不需要为它安排下一次联系。';}
    else if(guard)result.advice='你提到表达需要有顾虑。可以先梳理自己需要的空间，寻找愿意尊重你、让你安心的支持。';
    else if(minor&&privateStrain)result.advice='照顾孩子时，你也需要支持。可以先和可信赖的成年人商量一项实际分工，给恢复留一点条件。';
    const ending=one(20);if(ending&&!/暂时|还没/.test(ending))add('ending','留在这份回顾末尾',[ending, note(20)]);
  }
  candidates.sort((a,b)=>b.ids.length-a.ids.length);
  const winner=candidates[0];if(winner){result.keyword=winner.word;result.evidence=winner.ids.slice(0,3).map(n=>({number:n,title:questionAt(mode,d,n).title,answer:choices(mode,d,n).join('、')}));}
  result.title=d.title||(result.keyword?result.keyword:mode==='personal'?'我的2026，慢慢回看':mode==='friends'?'写给这段友情':'我眼中的家人这一年');
  if(d.summary)result.summary=d.summary;
  if(!result.summary)result.summary=evidenceCount?'我留下了一些真实的选择。还没有说清楚的部分，可以以后慢慢补上。':'先留下一个真实选择，再整理属于自己的回顾。';
  result.empty=evidenceCount===0&&!result.plan&&!result.wish;
  if(!result.advice)result.advice=result.plan?'这一步由你决定，也可以根据自己的余力再缩小一点。':'这次可以先把回顾留住。下一步，等你有余力时再选择。';
  if(publicView){result.evidence=[];if(mode!=='personal'&&!d.share.needs)result.advice='';}
  return result;
}
export function exampleDraft(mode='personal'){const d=blankDraft();d.done=true;d.position=20;
 const answers=mode==='personal'?{1:['日常生活节奏变了'],2:['试过一种新兴趣','和重要的人认真相聚过'],3:['到户外待一会儿'],4:['充实','疲惫'],5:['一般'],6:['比较满意'],7:['比较满意'],8:['一般'],9:['很满意'],10:['不太满意'],11:['尝试过一个第一次','把一件事坚持了一阵'],12:['工作或学习上的事'],13:['调整原来的计划'],14:['重要的人'],15:['计划变了，也可以重新选择'],16:['愿意试一试'],17:['自主时间'],18:['少一点压力'],19:['为自己留十分钟'],20:['这周有余力的时候']}:mode==='friends'?{1:['2021—2024年'],2:['偶尔'],3:['见面吃饭','聊天、分享日常'],4:['一起笑的时候'],5:['一种食物'],6:['很自在'],7:['经常'],8:['听我说完','尊重我的节奏'],9:['主动联系'],10:['轻松自在'],11:['时间难凑'],12:['今年没有这类经历'],13:['觉得合适'],14:['相处需要给彼此空间'],15:['谢谢你做过的一件小事'],16:['轻松分享日常'],17:['继续自然来往'],18:['邀请一次吃饭或散步'],19:['先问过对方以后'],20:['想把这段记忆好好留住']}:{1:['妈妈'],2:['相隔两地'],3:['聊天或视频','一起吃饭'],4:['普通的一顿饭'],5:['有了新的兴趣'],6:['经常'],7:['有时'],8:['听对方说一会儿'],9:['有人照顾日常'],10:['认真陪伴过'],11:['时间总凑不到一起'],12:['先冷静，之后再谈'],13:['还在协商适合的方式'],14:['有不同想法也可以相处'],15:['多听我说一会儿'],16:['轻松地聊聊天'],17:['更清楚地表达需要'],18:['认真听完一次再回应'],19:['下次联系时'],20:['谢谢那些具体的陪伴']};
 for(const[n,values]of Object.entries(answers))d.answers[n]={status:'answered',selected:values,note:''};
 if(mode==='personal')d.answers[11].note='第一次做了一个不太圆的蛋糕，也开始坚持周末散步。';
 return d;
}
