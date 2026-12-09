import { buildReport, normalizeState, DOMAINS, domainName } from './core.mjs';
import { archiveFacts, MARK_LABELS } from './archive-data.mjs';
import { makeQr, REVIEW_ENTRY } from './review-card.mjs';
import { drawYear, drawWorker } from './doodles.mjs';
import { photoSource } from './photo-store.mjs';

// Only these fields enter the saved image. Private report data stays in the review.
export function longImageContent(raw,{map=false}={}){
  const s=normalizeState(raw),all=archiveFacts(s),f=archiveFacts(s,true),ids=new Set(f.moments.map(m=>m.id));
  const publicState=normalizeState(s);
  publicState.archive.moments=f.moments;
  publicState.archive.shifts=s.archive.shifts.filter(p=>!p.momentId||ids.has(p.momentId));
  if(!publicState.archive.shifts.length)publicState.archive.shifts=[{before:'',after:'',status:'',momentId:''}];
  publicState.rain.text='';publicState.supportNote='';
  if(all.moments.some(m=>m.text.trim()===s.bright.text.trim()&&!m.share))publicState.bright.text='';
  if(!map)for(const d of DOMAINS){publicState.ratings[d.id].satisfaction=null;publicState.ratings[d.id].importance=null;publicState.archive.evidence[d.id]='';}
  const report=buildReport(publicState),seen=new Set(all.moments.map(m=>m.text.trim()));
  const moments=f.moments.map(({id,month,text,tag,marks,how,photo,demo})=>({id,month,text,tag,marks,how,photo,demo}));
  if(publicState.bright.text.trim()&&!seen.has(publicState.bright.text.trim()))moments.push({id:'legacy-bright',month:null,text:publicState.bright.text,tag:'微光时刻',marks:[],how:'',photo:'',demo:''});
  return {empty:buildReport(s).empty,title:report.title,nickname:s.archive.nickname,keywords:s.weather,role:s.archive.role,map,
    ratings:map?DOMAINS.map(d=>({id:d.id,name:domainName(s,d.id),...s.ratings[d.id],evidence:s.archive.evidence[d.id]})):[],
    moments,achievements:f.achievements.map(m=>({text:m.text,month:m.month,marks:m.marks})),
    changes:report.facts.changes.map(({before,after,status})=>({before,after,status})),numbers:f.numbers.map(({name,headline,conversion})=>({name,headline,conversion})),
    strengths:s.bright.strengths,lessons:s.rain.lessons,supports:s.supports,
    nextWords:s.archive.nextWords,tone:s.tone,focusName:report.focusName,focusSource:report.focusSource,action:report.action,actionIsSuggested:report.actionIsSuggested,trigger:report.trigger,
    insights:report.insights.map(({title,body})=>({title,body})),privateCount:all.moments.length-f.moments.length,
    demo:moments.some(m=>m.demo)};
}
const achievementLabel=m=>Array.from(m.text||'一次值得认可的行动').length>50?Array.from(m.text).slice(0,49).join('')+'…':m.text||'一次值得认可的行动';
const INK='#22261e',GREEN='#74845e',MUTED='#8b947e',PALE='#f2f5eb',LINE='#dce3d0';
const font=(c,n,bold=false)=>{c.font=`${bold?'bold ':''}${n}px "PingFang SC", "Microsoft YaHei", sans-serif`;};
function lines(c,text,width,size){font(c,size);const out=[];let line='';for(const char of String(text||'')){if(char==='\n'){out.push(line);line='';}else if(line&&c.measureText(line+char).width>width){out.push(line);line=char;}else line+=char;}if(line)out.push(line);return out;}
function textHeight(c,text,width,size=30){return Math.max(1,lines(c,text,width,size).length)*size*1.5;}
function text(c,value,x,y,width,size=30,bold=false,color=INK){const list=lines(c,value,width,size);font(c,size,bold);c.fillStyle=color;for(let i=0;i<list.length;i++)c.fillText(list[i],x,y+i*size*1.5);return y+list.length*size*1.5;}
function label(c,value,x,y,size=22){font(c,size);c.fillStyle=GREEN;c.fillText(value,x,y);}
function rule(c,y){c.strokeStyle=LINE;c.lineWidth=2;c.beginPath();c.moveTo(76,y);c.lineTo(1004,y);c.stroke();}
function chapter(c,n,title,y){rule(c,y);label(c,n,80,y+68,24);text(c,title,150,y+70,820,44,true);}
function plan(c,d){
  const blocks=[];let y=0;const add=(kind,height,extra={})=>{blocks.push({kind,y,height,...extra});y+=height;};
  add('cover',470+textHeight(c,d.title,920,52)+(d.keywords.length?65:0));
  add('chapter',135,{number:'01',title:'年度经历 · 这些瞬间，我想留下'});
  if(!d.moments.length)add('note',100,{value:'这一页，留给以后想起来的一个瞬间。'});
  for(let i=0;i<d.moments.length;i+=2){const items=d.moments.slice(i,i+2);const card=m=>52+((m.photo||m.demo)?310:0)+textHeight(c,m.text||'一张想留下的照片。',410,28)+(m.how?35+textHeight(c,'我做了：'+m.how,410,24):0)+35;add('memories',Math.max(...items.map(card))+38,{items});}
  if(d.achievements.length){add('subheading',105,{title:`成就墙 · ${d.achievements.length} 件值得认可的事`});for(const m of d.achievements)add('achievement',Math.max(155,125+textHeight(c,achievementLabel(m),755,28)),{moment:m});}
  if(d.strengths.length)add('note',80,{value:'我认出的力量：'+d.strengths.join(' · ')});
  if(d.lessons.length)add('note',80,{value:'想带走的体会：'+d.lessons.join(' · ')});
  if(d.supports.length)add('note',80,{value:'感谢这些支持：'+d.supports.join(' · ')});
  add('chapter',135,{number:'02',title:'角色面板 · 这些日子里的我'});
  if(d.map&&d.ratings.some(r=>!r.excluded&&(r.satisfaction!==null||r.importance!==null)))add('radar',580);
  if(d.map){for(const r of d.ratings)add('rating',Math.max(88,72+(r.evidence?textHeight(c,r.evidence,690,25):0)),{rating:r});}
  else add('note',100,{value:'生活评分留在自己的完整回顾里。'});
  if(d.role)add('note',80,{value:'我给今年的自己选的称号：'+d.role});
  for(const n of d.numbers)add('number',140,{number:n});
  add('chapter',135,{number:'03',title:'想法变了 · 这一年教会我的'});
  if(!d.changes.length)add('note',100,{value:'还没有想通的事，也可以慢慢来。'});
  for(const p of d.changes)add('change',200+textHeight(c,p.before,870,28)+textHeight(c,p.after,870,34)+(p.status?45:0),{change:p});
  add('chapter',135,{number:'04',title:'2027 · 下一章，想这样过'});
  if(d.nextWords.length)add('words',125,{words:d.nextWords});
  else if(d.tone)add('words',125,{words:[d.tone]});
  if(d.focusName)add('note',80,{value:(d.focusSource==='chosen'?'我想照顾：':'一个可考虑的方向：')+d.focusName});
  if(d.action)add('action',130+textHeight(c,d.action,860,34));
  else add('note',100,{value:'下一步，可以从一件很小的事开始。'});
  if(d.insights.length)add('subheading',105,{title:'从回顾里带走的小建议'});
  for(const insight of d.insights)add('insight',65+textHeight(c,insight.title,880,30)+textHeight(c,insight.body,880,27),{insight});
  add('footer',405);return {blocks,height:Math.ceil(y+25)};
}
async function drawPhoto(c,m,x,y,w,h){const src=photoSource(m);c.fillStyle=PALE;c.fillRect(x,y,w,h);if(!src){label(c,m.photo?'照片暂未读取':'一张想留下的照片',x+30,y+65,23);return;}try{const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});const ratio=Math.max(w/image.naturalWidth,h/image.naturalHeight),sw=w/ratio,sh=h/ratio;c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,w,h);}catch{label(c,'照片暂未读取',x+30,y+65,23);}}
function drawRadar(c,ratings,y){const included=ratings.filter(d=>!d.excluded),axes=included.length>=3?included:ratings,cx=540,cy=y+267,r=165,xy=(i,n)=>[cx+Math.sin(i*Math.PI*2/axes.length)*n,cy-Math.cos(i*Math.PI*2/axes.length)*n];
  for(const n of [.2,.4,.6,.8,1]){c.strokeStyle=LINE;c.lineWidth=2;c.beginPath();axes.forEach((_,i)=>{const p=xy(i,r*n);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.stroke();}
  for(const [field,color,dashed,multiplier]of [['importance',GREEN,true,3],['satisfaction',INK,false,1]]){const known=axes.filter(d=>!d.excluded&&d[field]!==null);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=4;c.setLineDash(dashed?[10,8]:[]);if(known.length===axes.length&&included.length>=3){c.beginPath();axes.forEach((d,i)=>{const p=xy(i,r*d[field]*multiplier/10);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.stroke();}c.setLineDash([]);axes.forEach((d,i)=>{if(!d.excluded&&d[field]!==null){const [x,py]=xy(i,r*d[field]*multiplier/10);c.beginPath();c.arc(x,py,5,0,Math.PI*2);c.fill();}});}
  axes.forEach((d,i)=>{const [x,py]=xy(i,r+80);c.textAlign='center';label(c,d.name.slice(0,9),x,py,25);});c.textAlign='left';label(c,'黑色：满意度 0–10   ·   绿色：重要程度 3 / 6 / 9',180,y+555,23);
}
function drawQr(c,url,x,y,size){const qr=makeQr(url),n=qr.getModuleCount(),cell=Math.max(1,Math.floor(size/(n+8)));c.fillStyle='#fff';c.fillRect(x,y,cell*(n+8),cell*(n+8));c.fillStyle='#151815';for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(qr.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);}
export async function renderLongImage(state,options={}, {entryUrl=REVIEW_ENTRY,sample=false}={}){
  const d=longImageContent(state,options);if(d.empty)throw new Error('先留一个真实选择或片段，再生成回顾长图。');
  if(document.fonts?.ready)await document.fonts.ready;
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成长图。');
  const layout=plan(c,d),scale=Math.min(1,12000/layout.height,Math.sqrt(12000000/(1080*layout.height)));
  canvas.width=Math.floor(1080*scale);canvas.height=Math.ceil(layout.height*scale);c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);c.scale(scale,scale);
  for(const b of layout.blocks){const y=b.y;
    if(b.kind==='cover'){label(c,`${d.nickname?d.nickname+' / ':''}见年 · 我的年度回顾`,80,80,24);if(sample||d.demo){c.textAlign='right';label(c,'虚构示例 · 演示照片',1000,80,20);c.textAlign='left';}drawYear(c,80,130,810);text(c,d.title,80,465,920,52,true);if(d.keywords.length)label(c,d.keywords.join('  /  '),83,b.height-40,28);}
    else if(b.kind==='chapter')chapter(c,b.number,b.title,y);
    else if(b.kind==='radar')drawRadar(c,d.ratings,y);
    else if(b.kind==='rating'){const r=b.rating;text(c,r.name,80,y+36,200,25);text(c,r.excluded?'本次不适用':`满意度 ${r.satisfaction??'未填'} / 10  ·  重要程度 ${['未填','一般','重要','很重要'][r.importance||0]}`,305,y+36,690,25);if(r.evidence)text(c,r.evidence,305,y+78,690,25,false,MUTED);}
    else if(b.kind==='note')text(c,b.value,80,y+38,920,27,false,GREEN);
    else if(b.kind==='number'){c.fillStyle=PALE;c.fillRect(76,y+8,928,b.height-25);text(c,b.number.name+'  '+b.number.headline,100,y+50,860,31,true);text(c,b.number.conversion,100,y+96,860,25,false,GREEN);}
    else if(b.kind==='memories'){for(let i=0;i<b.items.length;i++){const m=b.items[i],x=80+i*493;let top=y+40;label(c,`${m.month?String(m.month).padStart(2,'0')+'月 · ':''}${m.tag}`,x,top,22);top+=22;if(m.photo||m.demo){await drawPhoto(c,m,x,top,430,285);top+=322;}top=text(c,m.text||'一张想留下的照片。',x,top+25,410,28);if(m.how)text(c,'我做了：'+m.how,x,top+22,410,24,false,GREEN);}}
    else if(b.kind==='subheading')text(c,b.title,80,y+56,920,34,true);
    else if(b.kind==='achievement'){c.fillStyle=PALE;c.fillRect(76,y+8,928,b.height-22);label(c,b.moment.month?b.moment.month+'月':'这一年',98,y+50,24);const end=text(c,achievementLabel(b.moment),216,y+46,755,28,true);label(c,b.moment.marks.map(v=>MARK_LABELS[v]).join(' · '),216,end+10,21);}
    else if(b.kind==='change'){const p=b.change;label(c,'以前我以为',82,y+35,22);let bottom=text(c,p.before,82,y+80,870,28,false,MUTED);c.fillStyle=PALE;const h=textHeight(c,p.after,870,34)+65;c.fillRect(76,bottom+12,928,h);label(c,'现在我发现',96,bottom+45,22);bottom=text(c,p.after,96,bottom+95,870,34,true);if(p.status)label(c,p.status,96,bottom+15,21);}
    else if(b.kind==='words')text(c,b.words.join('  ·  '),80,y+65,920,50,true);
    else if(b.kind==='action'){c.fillStyle=PALE;c.fillRect(76,y+8,928,b.height-20);label(c,d.actionIsSuggested?'建议的小实验':'我决定的一小步',100,y+44,23);text(c,d.action,100,y+101,860,34,true);label(c,'开始时机：'+d.trigger,100,y+b.height-33,23);}
    else if(b.kind==='insight'){let bottom=text(c,b.insight.title,80,y+35,880,30,true);text(c,b.insight.body,80,bottom+12,880,27,false,GREEN);}
    else if(b.kind==='footer'){rule(c,y+5);text(c,'你的这一年，也值得好好回顾。',80,y+110,565,31,true);text(c,'扫码，开始自己的年度回顾。',80,y+174,565,26,false,GREEN);drawWorker(c,470,y+235,80,'grow');label(c,'见年  /  2026 → 2027',80,y+350,23);}
  }
  c.setTransform(1,0,0,1,0,0);drawQr(c,entryUrl,Math.round(704*scale),Math.round((layout.height-350)*scale),Math.round(300*scale));
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;if(!blob)throw new Error('长图生成失败，请再试一次。');return blob;
}
