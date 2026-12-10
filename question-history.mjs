import {BANKS as PREVIOUS_BANKS,CHILD as PREVIOUS_CHILD} from './question-data-v1.mjs';
const modes=['personal','friends','family'];
const labels={personal:'我的一年',friends:'我和朋友',family:'我和家人'};
const clean=(v,n=500)=>typeof v==='string'?Array.from(v).slice(0,n).join(''):'';
export function previousRecords(raw){
 if(!raw||raw.schemaVersion!==1)return {records:[],photos:null};
 const records=[];
 const add=(mode,draft,suffix='')=>{if(!draft||!draft.answers)return;const items=[];
  const wasChild=mode==='family'&&(draft.target||draft.answers[1]?.selected?.[0])==='孩子'&&draft.age!=='成年';
  for(let n=1;n<=20;n++){const a=draft.answers[n];if(!a)continue;const values=(Array.isArray(a.selected)?a.selected:[]).filter(x=>typeof x==='string').map(x=>clean(x,150));const text=[...values,clean(a.note,120)].filter(Boolean).join('；');const title=wasChild?(PREVIOUS_CHILD.stages[draft.age]?.[n]?.title||PREVIOUS_CHILD.common[n]?.title||PREVIOUS_BANKS[mode].questions[n-1].title):PREVIOUS_BANKS[mode].questions[n-1].title;if(text)items.push({label:title,text});}
  if(items.length)records.push({title:clean(draft.title,40)||labels[mode]+suffix,summary:clean(draft.summary,360),items});
 };
 for(const mode of modes)add(mode,raw.drafts?.[mode]);
 for(const [role,draft] of Object.entries(raw.familyRecords||{}))if(role!==raw.drafts?.family?.target)add('family',draft,' · '+clean(role,18));
 if(raw.previousFamily&&!raw.familyRecords?.[raw.previousFamily.target]&&raw.previousFamily.target!==raw.drafts?.family?.target)add('family',raw.previousFamily,' · 上一份');
 const items=(Array.isArray(raw.photos?.items)?raw.photos.items:[]).filter(p=>/^photo-[a-z0-9-]{1,80}$/i.test(p?.photo||'')).slice(0,9).map(p=>({photo:p.photo}));
 return {records,photos:items.length?{items,title:clean(raw.photos.title,40)||'之前的2026照片',caption:clean(raw.photos.caption,120)}:null};
}
