import {buildYearResult,LABELS} from './question-model.mjs';
import {makeQr} from './review-card.mjs';
import {photoSource} from './photo-store.mjs';
import {buildAnimalResult,POSTCARD_PAPER} from './animal-model.mjs';
import {PHOTO_LABELS,PHOTO_TITLES} from './photo-album.mjs';
import {recapParagraphs} from './share-copy.mjs';

const INK='#49382f',MUTED='#837164',LINE='#e1d4c4';
function font(c,size,hand=false){c.font=`${size}px ${hand?'YearHand, "KaiTi",':''}"PingFang SC", "Microsoft YaHei", sans-serif`;}
function wrap(c,value,width,size,hand=false){font(c,size,hand);let line='';const rows=[];for(const ch of String(value||'')){if(ch==='\n'){rows.push(line);line='';}else if(line&&c.measureText(line+ch).width>width){rows.push(line);line=ch;}else line+=ch;}if(line)rows.push(line);return rows;}
const height=(c,value,width,size,hand=false)=>Math.max(1,wrap(c,value,width,size,hand).length)*size*1.6;
function text(c,value,x,y,width,size=30,hand=false,color=INK){const rows=wrap(c,value,width,size,hand);font(c,size,hand);c.fillStyle=color;rows.forEach((line,i)=>c.fillText(line,x,y+i*size*1.6));return y+rows.length*size*1.6;}
function rule(c,y){c.beginPath();c.strokeStyle=LINE;c.lineWidth=2;c.moveTo(82,y);c.lineTo(998,y+1);c.stroke();}
function qr(c,url,x,y,size){const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8)),side=cell*(n+8);if(cell<1)throw new Error('图片过长，请减少文字后重试。');x=Math.round(x+(size-side)/2);y=Math.round(y+(size-side)/2);c.fillStyle='#fff';c.fillRect(x,y,side,side);c.fillStyle=INK;for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);}
async function readyFont(){if(!document.fonts)return;try{await Promise.race([document.fonts.load('32px YearHand'),new Promise(resolve=>setTimeout(resolve,1800))]);}catch{/* Readable system fonts remain available offline. */}}
function proseLayout(c,value,width,size=32){const paragraphs=recapParagraphs(value),leading=size*1.55,gap=size*.5,runs=paragraphs.map(p=>wrap(c,p,width,size,true));return {runs,size,leading,gap,height:runs.reduce((sum,rows)=>sum+rows.length*leading,0)+Math.max(0,runs.length-1)*gap};}
function prose(c,layout,x,y,color=INK){font(c,layout.size,true);c.fillStyle=color;for(let p=0;p<layout.runs.length;p++){for(const line of layout.runs[p]){c.fillText(line,x,y);y+=layout.leading;}if(p<layout.runs.length-1)y+=layout.gap;}return y;}
function fittedText(c,value,x,y,width,maxHeight,start=32,hand=false){let size=start;while(size>21&&height(c,value,width,size,hand)>maxHeight)size--;return text(c,value,x,y,width,size,hand);}

const artworkCache=new Map();
function loadArtwork(src){
 if(artworkCache.has(src))return artworkCache.get(src);
 const pending=new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.onload=null;image.onerror=null;reject(new Error('插画读取较慢，请稍后重新生成。'));},10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('插画暂时没能打开，请重新生成。'));};image.src=src;});
 artworkCache.set(src,pending);pending.catch(()=>artworkCache.delete(src));while(artworkCache.size>3)artworkCache.delete(artworkCache.keys().next().value);return pending;
}
function contain(c,image,x,y,w,h){const ratio=Math.min(w/image.naturalWidth,h/image.naturalHeight),dw=image.naturalWidth*ratio,dh=image.naturalHeight*ratio;c.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
function drawSquare(c,image,x,y,side){const ratio=Math.max(side/image.naturalWidth,side/image.naturalHeight),sw=side/ratio,sh=side/ratio;c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,side,side);}
function releasePhoto(image){image.onload=null;image.onerror=null;if(typeof image.removeAttribute==='function')image.removeAttribute('src');}
async function loadPhoto(item){const src=photoSource(item);if(!src)throw new Error('有一张照片暂时没读取到，请回拾光重新选择后再保存。');return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.onload=null;image.onerror=null;reject(new Error('照片读取较慢，请稍后重试。'));},10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('有一张照片读取失败，请重新选择。'));};image.src=src;});}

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
function gridLayout(count){const columns=count===1?1:count===2?2:3,gap=24,side=count===1?620:(916-gap*(columns-1))/columns,rows=Math.ceil(count/columns);return {columns,gap,side,height:rows*(side+34)+(rows-1)*gap};}
async function photoGrid(c,items,y,scope){const grid=gridLayout(items.length);for(let i=0;i<items.length;i++){
 const row=Math.floor(i/grid.columns),col=i%grid.columns,x=82+(grid.columns===1?(916-grid.side)/2:col*(grid.side+grid.gap)),top=y+row*(grid.side+34+grid.gap),image=await loadPhoto(items[i]);
 try{c.save();c.translate(x+grid.side/2,top+(grid.side+34)/2);c.rotate(i%2?.018:-.018);const left=-grid.side/2,upper=-(grid.side+34)/2;c.shadowColor='rgba(93,68,42,.17)';c.shadowBlur=12;c.shadowOffsetY=6;c.fillStyle='#fffdf7';c.fillRect(left,upper,grid.side,grid.side+34);c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;drawSquare(c,image,left+14,upper+14,grid.side-28);text(c,`${String(i+1).padStart(2,'0')} / ${PHOTO_LABELS[scope]||'拾光'}`,left+16,upper+grid.side+15,grid.side-32,grid.columns===3?19:23,true,MUTED);c.restore();}finally{releasePhoto(image);}
 }return y+grid.height;}

export const imageContent=(mode,draft)=>buildYearResult(mode,draft,{publicView:true});
function shortRecap(summary){let copy='';for(const paragraph of recapParagraphs(summary)){const remaining=168-Array.from(copy).length;if(Array.from(paragraph).length>remaining){if(!copy)copy=Array.from(paragraph).slice(0,165).join('')+'…';break;}copy+=(copy?'\n\n':'')+paragraph;}return copy;}
export function postcardContent(mode,draft){const r=imageContent(mode,draft),animal=buildAnimalResult(mode,draft);return {...r,animal,title:draft.title||animal?.theme||r.title,summary:draft.summary||shortRecap(r.summary)};}
export async function renderPostcardImage(mode,draft,{entryUrl,photos=[],photoCaption='',photoTitle=''}={}){
 const r=postcardContent(mode,draft);if(r.empty)throw new Error('先留下一个自己的回答，再保存这一年。');
 await readyFont();const [paper,animal]=await Promise.all([loadArtwork(POSTCARD_PAPER),r.animal?loadArtwork(r.animal.asset):Promise.resolve(null)]);
 const measure=document.createElement('canvas').getContext('2d');if(!measure)throw new Error('当前环境暂时无法生成图片。');
 let summary=proseLayout(measure,r.summary,916,34);while(summary.size>28&&summary.height>330)summary=proseLayout(measure,r.summary,916,summary.size-1);
 const summaryY=795,bodyEnd=summaryY+summary.height,photoY=bodyEnd+48,grid=photos.length?gridLayout(photos.length):null,caption=photoCaption?proseLayout(measure,photoCaption,916,30):null,photoHeading=photoTitle||PHOTO_TITLES[mode],gridOffset=64+height(measure,photoHeading,916,38,true);
 const photoEnd=grid?photoY+gridOffset+grid.height+(caption?caption.height+55:0):bodyEnd,fh=footerHeight(measure,r.ending||''),footerTop=Math.max(1145,photoEnd+(grid?75:35)),total=footerTop+fh,s=surface(total),{c,canvas}=s;
 try{
  paintPaper(c,paper,total);text(c,'2026',82,120,550,66,true,'#9e7b57');text(c,`${LABELS[mode]} · 我的年度明信片`,82,165,800,23,true,MUTED);rule(c,198);
  const titleBottom=fittedText(c,r.title.replace(/\s*\n+\s*/g,' '),82,270,916,140,56,true);
  if(animal){text(c,`${r.animal.context}，像一只${r.animal.name}`,82,titleBottom+12,916,25,true,MUTED);const artY=Math.max(370,titleBottom+54);contain(c,animal,285,artY,510,Math.min(325,700-artY));text(c,r.animal.line,82,742,916,28,true,'#987453');}
  else{c.save();font(c,176,true);c.fillStyle='#d7b68d';c.translate(295,585);c.rotate(-.07);c.fillText('2026',0,0);c.restore();text(c,'日子经过，留下自己的形状。',82,742,916,30,true,MUTED);}
  prose(c,summary,82,summaryY);
  if(grid){rule(c,photoY-12);text(c,photoHeading,82,photoY+42,916,38,true);await photoGrid(c,photos,photoY+gridOffset,mode);if(caption)prose(c,caption,82,photoY+gridOffset+grid.height+48);}
  return await encode(s,entryUrl,footer(c,total,r.ending||''));
 }finally{canvas.width=1;canvas.height=1;}
}
function radar(c,ratings,y){const cx=540,cy=y+290,r=160,pt=(i,n)=>[cx+Math.sin(i*Math.PI/3)*n,cy-Math.cos(i*Math.PI/3)*n];for(let n=1;n<=5;n++){c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*n/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.strokeStyle=LINE;c.lineWidth=2;c.stroke();}c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*v.value/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.fillStyle='rgba(141,160,121,.25)';c.fill();c.strokeStyle='#69775f';c.lineWidth=4;c.stroke();ratings.forEach((v,i)=>{const p=pt(i,r+95);c.textAlign='center';text(c,v.name,p[0],p[1],300,24,true,MUTED);text(c,`${v.value} / 5`,p[0],p[1]+39,180,23,true);});c.textAlign='left';text(c,'生活有自己的形状。',82,y+620,800,26,true,MUTED);}
async function resultImage(r,{entryUrl,mode='personal',photos=[],photoCaption='',photoTitle='',animal=null}={}){
 await readyFont();const paper=await loadArtwork(POSTCARD_PAPER),measure=document.createElement('canvas').getContext('2d');if(!measure)throw new Error('当前环境暂时无法生成图片。');const blocks=[];let total=0;
 const add=(kind,h,extra={})=>{blocks.push({kind,y:total,h,...extra});total+=h;},summary=proseLayout(measure,r.summary,916,33);
 add('cover',270+height(measure,r.title,916,66,true)+summary.height+80,{summary});if(animal)add('animal',500);
 if(r.ratings?.some(v=>v.value!==null))add(r.ratings.every(v=>v.value!==null)?'radar':'domains',r.ratings.every(v=>v.value!==null)?690:410);
 r.sections.forEach(section=>add('section',130+section.items.reduce((n,x)=>n+height(measure,x.text,916,32,true)+75,0),{section}));
 const caption=photoCaption?proseLayout(measure,photoCaption,916,30):null;
 if(photos.length){const title=photoTitle||PHOTO_TITLES[mode]||PHOTO_TITLES.unfiled,offset=80+height(measure,title,916,40,true);add('photos',offset+35+gridLayout(photos.length).height+(caption?caption.height+55:0),{caption,title,offset});}
 add('footer',footerHeight(measure,r.ending||''));const s=surface(total),{canvas,c}=s;
 try{paintPaper(c,paper,total);for(const b of blocks){const y=b.y;
  if(b.kind==='cover'){text(c,`${LABELS[mode]||'旧版记录'} / 我的2026`,82,85,916,25,true,MUTED);const bottom=text(c,r.title,82,190,916,66,true);c.fillStyle='#ddc99e';c.fillRect(82,bottom+4,110,6);prose(c,b.summary,82,bottom+72);}
  else if(b.kind==='animal'){const image=await loadArtwork(animal.asset);text(c,`${animal.context}，像一只${animal.name}`,82,y+35,916,30,true,MUTED);contain(c,image,290,y+70,500,350);text(c,animal.line,82,y+470,916,30,true);}
  else if(b.kind==='radar'){rule(c,y);text(c,'生活的六个侧面',82,y+65,916,39,true);radar(c,r.ratings,y);}
  else if(b.kind==='domains'){rule(c,y);text(c,'生活的六个侧面',82,y+65,916,39,true);r.ratings.forEach((v,i)=>{const x=82+(i%2)*480,top=y+130+Math.floor(i/2)*87;text(c,v.name,x,top,280,26,true);text(c,v.value===null?'留白':v.value+' / 5',x+330,top,100,26,true,MUTED);});}
  else if(b.kind==='section'){rule(c,y);text(c,b.section.title,82,y+72,916,40,true);let top=y+141;for(const x of b.section.items){text(c,x.label,82,top,916,22,false,MUTED);top=text(c,x.text,82,top+45,916,32,true)+30;}}
  else if(b.kind==='photos'){rule(c,y);text(c,b.title,82,y+72,916,40,true);const end=await photoGrid(c,photos,y+b.offset,mode);if(b.caption)prose(c,b.caption,82,end+48);}
 }return await encode(s,entryUrl,footer(c,total,r.ending||''));}finally{canvas.width=1;canvas.height=1;}
}
export async function renderQuestionImage(mode,draft,options={}){const r=imageContent(mode,draft);if(r.empty)throw new Error('先留下一个自己的回答，再保存年度回顾。');const animal=buildAnimalResult(mode,draft);if(animal&&!draft.title)r.title=animal.theme;return resultImage(r,{...options,mode,animal});}
export async function renderHistoricalImage(record,options={}){return resultImage({title:record.title,summary:record.summary||'旧版原回答 · 本机保留',ratings:[],sections:[{title:'原来的记录',items:record.items}],ending:''},{...options,mode:'history'});}
export async function renderPhotoImage(album,{entryUrl}={}){
 if(!album.items.length)throw new Error('先选择一张想留下的照片。');await readyFont();const paper=await loadArtwork(POSTCARD_PAPER),measure=document.createElement('canvas').getContext('2d');if(!measure)throw new Error('当前环境暂时无法生成图片。');
 const scope=album.scope||'unfiled',defaultTitle='我的2026，几个想留下的画面',title=album.title&&album.title!==defaultTitle?album.title:PHOTO_TITLES[scope]||PHOTO_TITLES.unfiled,titleHeight=height(measure,title,916,54,true),gridY=260+titleHeight,grid=gridLayout(album.items.length),caption=album.caption?proseLayout(measure,album.caption,916,32):null;
 const bodyEnd=gridY+grid.height+(caption?caption.height+55:0),total=Math.max(1440,bodyEnd+75+295),s=surface(total),{canvas,c}=s;
 try{paintPaper(c,paper,total);text(c,'2026',82,120,550,66,true,'#9e7b57');text(c,`拾光 / ${PHOTO_LABELS[scope]||'这一年的画面'}`,82,165,916,24,true,MUTED);rule(c,198);text(c,title,82,269,916,54,true);await photoGrid(c,album.items,gridY,scope);if(caption)prose(c,caption,82,gridY+grid.height+48);return await encode(s,entryUrl,footer(c,total));}finally{canvas.width=1;canvas.height=1;}
}
