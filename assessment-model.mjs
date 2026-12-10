import {ASSESSMENT} from './assessment-data.mjs';
export {ASSESSMENT};
export const ASSESSMENT_KEY='year-review-2026-annual10-v3',SOURCE_KEY='year-review-2026-questions-v2';
export const QUESTIONS=ASSESSMENT.questions,TOTAL=QUESTIONS.length;
export const clean=(value,max=120)=>typeof value==='string'?Array.from(value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')).slice(0,max).join(''):'';
export const blankAssessment=()=>({schemaVersion:3,answers:{},position:1,done:false,title:'',summary:'',ending:'',updatedAt:''});
export const questionAt=n=>QUESTIONS[n-1];
const statuses=['answered','skipped','none','unsure','not-applicable','private'];
export function answerAt(d,n){const q=questionAt(n),a=d.answers?.[n];if(!q||a?.status!=='answered')return null;const values=[...new Set((Array.isArray(a.selected)?a.selected:[]).filter(v=>q.options.includes(v)))],exclusive=values.find(v=>q.exclusive?.includes(v)),selected=exclusive?[exclusive]:values.slice(0,q.type==='multiple'?q.options.length:1),note=q.optionalText?clean(a.note).trim():'';return selected.length||note?{selected,note}:null;}
export const choices=(d,n)=>answerAt(d,n)?.selected||[];
export const indices=(d,n)=>choices(d,n).map(value=>questionAt(n).options.indexOf(value));
export const has=(d,n,...values)=>indices(d,n).some(i=>values.includes(i));
export function progress(d){let answered=0,skipped=0;for(let n=1;n<=TOTAL;n++){if(answerAt(d,n))answered++;else if(d.answers[n]?.status)skipped++;}return {answered,skipped,remaining:TOTAL-answered-skipped};}
export function normalizeAssessment(raw){if(raw?.schemaVersion!==3)throw new Error('这份本机记录暂时无法读取，原记录会保留。');const d=blankAssessment();d.position=Math.max(1,Math.min(TOTAL,Math.floor(Number(raw.position)||1)));d.done=raw.done===true;for(const field of ['title','summary','ending'])d[field]=clean(raw[field],field==='title'?40:field==='summary'?360:120);d.updatedAt=clean(raw.updatedAt,40);for(let n=1;n<=TOTAL;n++){const a=raw.answers?.[n];if(!a||!statuses.includes(a.status))continue;d.answers[n]={status:a.status,selected:Array.isArray(a.selected)?a.selected:[],note:a.note};const valid=answerAt(d,n);d.answers[n]={status:a.status,selected:valid?.selected||[],note:valid?.note||''};}return d;}
export function clearCard(d){d.title='';d.summary='';d.ending='';d.done=false;}
export function toggleChoice(d,n,value){const q=questionAt(n);if(!q?.options.includes(value))return false;const a=answerAt(d,n),current=a?.selected||[];let next;if(q.type!=='multiple')next=[value];else if(current.includes(value))next=current.filter(v=>v!==value);else if(q.exclusive?.includes(value))next=[value];else next=[...current.filter(v=>!q.exclusive?.includes(v)),value];d.answers[n]={status:'answered',selected:next,note:a?.note||''};clearCard(d);return true;}
export function setResponse(d,n,status){if(!statuses.includes(status)||status==='answered')return;d.answers[n]={status,selected:[],note:''};clearCard(d);}
export function migratePersonalV2(raw){if(raw?.schemaVersion!==2||!raw.drafts?.personal)return null;const previous=raw.drafts.personal,d=blankAssessment();for(const q of QUESTIONS){const a=previous.answers?.[q.sourceQuestion];if(a)d.answers[q.number]={status:statuses.includes(a.status)?a.status:'answered',selected:a.selected,note:q.optionalText?a.note:''};}const restored=normalizeAssessment(d);if(!progress(restored).answered)return null;restored.position=QUESTIONS.find(q=>!answerAt(restored,q.number)&&!restored.answers[q.number]?.status)?.number||TOTAL;restored.done=previous.done===true&&progress(restored).remaining===0;return restored;}
