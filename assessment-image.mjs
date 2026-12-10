import {buildAssessmentResult,PAPER_ASSET} from './assessment-result.mjs';
import {makeQr} from './assessment-link.mjs';
import {recapParagraphs} from './share-copy.mjs';
const INK='#49382f',MUTED='#837164',LINE='#e1d4c4';
function font(c,size,hand=false){c.font=`${size}px ${hand?'YearHand, "KaiTi",':''}"PingFang SC", "Microsoft YaHei", sans-serif`;}
function wrap(c,value,width,size,hand=false){font(c,size,hand);let line='';const rows=[];for(const ch of String(value||'')){if(ch==='\n'){rows.push(line);line='';}else if(line&&c.measureText(line+ch).width>width){rows.push(line);line=ch;}else line+=ch;}if(line)rows.push(line);return rows;}
const height=(c,value,width,size,hand=false)=>Math.max(1,wrap(c,value,width,size,hand).length)*size*1.6;
function text(c,value,x,y,width,size=30,hand=false,color=INK){const rows=wrap(c,value,width,size,hand);font(c,size,hand);c.fillStyle=color;rows.forEach((line,i)=>c.fillText(line,x,y+i*size*1.6));return y+rows.length*size*1.6;}
function rule(c,y){c.beginPath();c.strokeStyle=LINE;c.lineWidth=2;c.moveTo(82,y);c.lineTo(998,y+1);c.stroke();}
function qr(c,url,x,y,size){const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8)),side=cell*(n+8);if(cell<1)throw new Error('图片过长，请减少文字后重试。');x=Math.round(x+(size-side)/2);y=Math.round(y+(size-side)/2);c.fillStyle='#fff';c.fillRect(x,y,side,side);c.fillStyle=INK;for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);}
async function readyFont(){if(!document.fonts)return;try{await Promise.race([document.fonts.load('32px YearHand'),new Promise(resolve=>setTimeout(resolve,1800))]);}catch{/* Readable system fonts remain available offline. */}}
function proseLayout(c,value,width,size=32,privateView=false){const paragraphs=privateView?value.split('\n\n').map(p=>p.trim()).filter(Boolean):recapParagraphs(value),leading=size*1.55,gap=size*.5,runs=paragraphs.map(p=>wrap(c,p,width,size,true));return {runs,size,leading,gap,height:runs.reduce((sum,rows)=>sum+rows.length*leading,0)+Math.max(0,runs.length-1)*gap};}
function prose(c,layout,x,y,color=INK){font(c,layout.size,true);c.fillStyle=color;for(let p=0;p<layout.runs.length;p++){for(const line of layout.runs[p]){c.fillText(line,x,y);y+=layout.leading;}if(p<layout.runs.length-1)y+=layout.gap;}return y;}
function fittedText(c,value,x,y,width,maxHeight,start=32,hand=false){let size=start;while(size>21&&height(c,value,width,size,hand)>maxHeight)size--;return text(c,value,x,y,width,size,hand);}

const artworkCache=new Map();
function loadArtwork(src){
 if(artworkCache.has(src))return artworkCache.get(src);
 const pending=new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.onload=null;image.onerror=null;reject(new Error('插画读取较慢，请稍后重新生成。'));},10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('插画暂时没能打开，请重新生成。'));};image.src=src;});
 artworkCache.set(src,pending);pending.catch(()=>artworkCache.delete(src));while(artworkCache.size>3)artworkCache.delete(artworkCache.keys().next().value);return pending;
}
function contain(c,image,x,y,w,h){const ratio=Math.min(w/image.naturalWidth,h/image.naturalHeight),dw=image.naturalWidth*ratio,dh=image.naturalHeight*ratio;c.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}

function surface(total){const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片，请保留本页重试。');const scale=Math.min(1,12000/total,Math.sqrt(10000000/(1080*total)));canvas.width=Math.floor(1080*scale);canvas.height=Math.floor(total*scale);c.scale(scale,scale);return {canvas,c,scale};}
function paintPaper(c,paper,total){
 c.fillStyle='#ede3d3';c.fillRect(0,0,1080,total);
 if(total<=1440){c.drawImage(paper,0,0,1080,total);return;}
 const sx=paper.naturalWidth/1080,sy=paper.naturalHeight/1440;
 c.drawImage(paper,0,0,1080*sx,180*sy,0,0,1080,180);
 for(let y=180;y<total-180;){const h=Math.min(1000,total-180-y);c.drawImage(paper,0,200*sy,1080*sx,h*sy,0,y,1080,h);y+=h;}
 c.drawImage(paper,0,1260*sy,1080*sx,180*sy,0,total-180,1080,180);
}
function footerHeight(c,ending){const size=Array.from(ending||'').length>42?28:32;return Math.max(295,height(c,(ending||'').replace(/\s*\n+\s*/g,' '),600,size,true)+160);}
function footer(c,total,ending=''){
 const size=Array.from(ending).length>42?28:32,fh=footerHeight(c,ending),top=total-fh;
 if(ending)text(c,ending.replace(/\s*\n+\s*/g,' '),82,top+72,600,size,true);
 text(c,'给走过这一年的自己。',82,total-89,640,24,true,MUTED);
 const stampY=total-269;c.fillStyle='#fff';c.fillRect(779,stampY,224,224);c.strokeStyle='#bea585';c.lineWidth=2;c.setLineDash([4,6]);c.strokeRect(776,stampY-3,230,230);c.setLineDash([]);
 text(c,'扫码 · 留下你的2026',741,total-304,270,19,true,MUTED);
 c.save();c.translate(696,total-129);c.rotate(-.18);c.strokeStyle='#bf9f80';c.globalAlpha=.6;c.lineWidth=2;c.beginPath();c.arc(0,0,42,0,Math.PI*2);c.stroke();font(c,16,true);c.fillStyle='#9b7e60';c.textAlign='center';c.fillText('2026',0,-3);c.fillText('留存',0,20);c.restore();
 return {x:788,y:total-260,size:206};
}
async function encode(s,entryUrl,box){const {canvas,c,scale}=s;c.setTransform(1,0,0,1,0,0);qr(c,entryUrl,Math.round(box.x*scale),Math.round(box.y*scale),Math.round(box.size*scale));const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('图片暂时没生成成功，请再试一次。');return blob;}

export async function renderShareImage(d,{entryUrl}={}){
 const r=buildAssessmentResult(d);if(r.empty)throw new Error('先留下一个自己的回答，再收好这一年。');await readyFont();
 const [paper,animal]=await Promise.all([loadArtwork(PAPER_ASSET),r.animal?loadArtwork(r.animal.asset):Promise.resolve(null)]),measure=document.createElement('canvas').getContext('2d');if(!measure)throw new Error('当前环境暂时无法生成图片。');
 let summary=proseLayout(measure,r.summary,916,34);while(summary.size>28&&summary.height>330)summary=proseLayout(measure,r.summary,916,summary.size-1);
 const summaryY=795,fh=footerHeight(measure,r.ending),total=Math.max(1145,summaryY+summary.height+35)+fh,s=surface(total),{canvas,c}=s;
 try{paintPaper(c,paper,total);text(c,'2026',82,120,550,66,true,'#9e7b57');text(c,'我的年度明信片',82,165,800,23,true,MUTED);rule(c,198);
  const bottom=fittedText(c,r.title.replace(/\s*\n+\s*/g,' '),82,270,916,140,56,true);
  if(animal){text(c,`这一年的你，像一只${r.animal.name}`,82,bottom+12,916,25,true,MUTED);const y=Math.max(370,bottom+54);contain(c,animal,285,y,510,Math.min(325,700-y));text(c,r.verdict,82,742,916,28,true,'#987453');}
  else{c.save();font(c,176,true);c.fillStyle='#d7b68d';c.translate(295,585);c.rotate(-.07);c.fillText('2026',0,0);c.restore();text(c,'日子经过，留下自己的形状。',82,742,916,30,true,MUTED);}
  prose(c,summary,82,summaryY);return await encode(s,entryUrl,footer(c,total,r.ending));
 }finally{canvas.width=1;canvas.height=1;}
}
function drawStateRadar(c,axes,y){const cx=540,cy=y+290,pt=(i,r)=>[cx+Math.sin(i*Math.PI/3)*r,cy-Math.cos(i*Math.PI/3)*r];for(let n=1;n<=5;n++){c.beginPath();axes.forEach((a,i)=>{const p=pt(i,32*n);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.strokeStyle=LINE;c.lineWidth=2;c.stroke();}if(axes.every(a=>a.value!==null)){c.beginPath();axes.forEach((a,i)=>{const p=pt(i,a.value*32);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.fillStyle='rgba(159,182,138,.3)';c.fill();c.strokeStyle='#81936e';c.lineWidth=4;c.stroke();}axes.forEach((a,i)=>{const p=pt(i,225);c.textAlign='center';text(c,a.name,p[0],p[1],200,30,true);if(a.value===null)text(c,'留白',p[0],p[1]+40,200,22,true,MUTED);else{const dot=pt(i,a.value*32);c.beginPath();c.arc(...dot,4,0,Math.PI*2);c.fillStyle='#81936e';c.fill();}});c.textAlign='left';text(c,'整理的是回答中的线索，留白不代表缺少，也不作能力评分。',82,y+620,916,24,true,MUTED);}
export async function renderPrivateImage(d,{entryUrl}={}){
 const r=buildAssessmentResult(d);if(r.empty)throw new Error('先留下一点自己的回答，再保存完整回顾。');await readyFont();const paper=await loadArtwork(PAPER_ASSET),measure=document.createElement('canvas').getContext('2d');if(!measure)throw new Error('当前环境暂时无法生成图片。');
 const summary=proseLayout(measure,r.fullSummary,916,33,true),titleHeight=height(measure,r.title,916,64,true),bodyY=220+titleHeight+75,radarY=bodyY+summary.height+70,total=radarY+750+footerHeight(measure,r.ending),s=surface(total),{canvas,c}=s;
 try{paintPaper(c,paper,total);text(c,'2026 / 我的年度回顾 · 留给自己',82,85,916,25,true,MUTED);text(c,r.title,82,185,916,64,true);if(r.verdict)text(c,r.verdict,82,185+titleHeight+23,916,27,true,'#987453');prose(c,summary,82,bodyY);rule(c,radarY);text(c,'这一年的状态轮廓',82,radarY+65,916,40,true);drawStateRadar(c,r.radar,radarY);return await encode(s,entryUrl,footer(c,total,r.ending));}finally{canvas.width=1;canvas.height=1;}
}
