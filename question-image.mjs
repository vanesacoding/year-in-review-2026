import {buildYearResult,LABELS} from './question-model.mjs';
import {drawWorker} from './doodles.mjs';
import {makeQr} from './review-card.mjs';
import {photoSource} from './photo-store.mjs';
import {buildAnimalResult,POSTCARD_PAPER} from './animal-model.mjs';
const PAPER='#fff8ee',INK='#49382f',MUTED='#837164',LINE='#e1d4c4',PALE='#e6e8dc';
function font(c,size,hand=false){c.font=`${size}px ${hand?'YearHand, "KaiTi",':' '}"PingFang SC", "Microsoft YaHei", sans-serif`;}
function wrap(c,value,width,size,hand=false){font(c,size,hand);let line='';const rows=[];for(const ch of String(value||'')){if(ch==='\n'){rows.push(line);line='';}else if(line&&c.measureText(line+ch).width>width){rows.push(line);line=ch;}else line+=ch;}if(line)rows.push(line);return rows;}
const height=(c,value,width,size,hand=false)=>Math.max(1,wrap(c,value,width,size,hand).length)*size*1.65;
function text(c,value,x,y,width,size=30,hand=false,color=INK){const rows=wrap(c,value,width,size,hand);font(c,size,hand);c.fillStyle=color;for(let i=0;i<rows.length;i++)c.fillText(rows[i],x,y+i*size*1.65);return y+rows.length*size*1.65;}
function rule(c,y){c.beginPath();c.strokeStyle=LINE;c.lineWidth=2;c.moveTo(80,y);c.lineTo(1000,y+1);c.stroke();}
function qr(c,url,x,y,size){const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8)),side=cell*(n+8);if(cell<1)throw new Error('图片过长，请减少文字后重试。');x=Math.round(x+(size-side)/2);y=Math.round(y+(size-side)/2);c.fillStyle='#fff';c.fillRect(x,y,side,side);c.fillStyle=INK;for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);}
async function readyFont(){if(!document.fonts)return;try{await Promise.race([document.fonts.load('32px YearHand'),new Promise(resolve=>setTimeout(resolve,1800))]);}catch{/* System text remains available offline. */}}
function radar(c,ratings,y){const cx=540,cy=y+290,r=160,pt=(i,n)=>[cx+Math.sin(i*Math.PI/3)*n,cy-Math.cos(i*Math.PI/3)*n];for(let n=1;n<=5;n++){c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*n/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.strokeStyle=LINE;c.lineWidth=2;c.stroke();}c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*v.value/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.fillStyle='rgba(141,160,121,.25)';c.fill();c.strokeStyle='#69775f';c.lineWidth=4;c.stroke();ratings.forEach((v,i)=>{const p=pt(i,r+95);c.textAlign='center';text(c,v.name,p[0],p[1],300,24,false,MUTED);text(c,`${v.value} / 5`,p[0],p[1]+39,180,23);});c.textAlign='left';text(c,'生活有自己的形状。',80,y+620,800,26,true,MUTED);}
export const imageContent=(mode,draft)=>buildYearResult(mode,draft,{publicView:true});
const artworkCache=new Map();
function loadArtwork(src){
 if(artworkCache.has(src))return artworkCache.get(src);
 const pending=new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>{image.onload=null;image.onerror=null;reject(new Error('插画读取较慢，请稍后重新生成。'));},10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('插画暂时没能打开，请重新生成。'));};image.src=src;});
 artworkCache.set(src,pending);pending.catch(()=>artworkCache.delete(src));
 while(artworkCache.size>3)artworkCache.delete(artworkCache.keys().next().value);
 return pending;
}
function contain(c,image,x,y,w,h){const ratio=Math.min(w/image.naturalWidth,h/image.naturalHeight),dw=image.naturalWidth*ratio,dh=image.naturalHeight*ratio;c.drawImage(image,x+(w-dw)/2,y+(h-dh)/2,dw,dh);}
function drawSquare(c,image,x,y,side){const ratio=Math.max(side/image.naturalWidth,side/image.naturalHeight),sw=side/ratio,sh=side/ratio;c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,side,side);}
function releasePhoto(image){image.onload=null;image.onerror=null;if(typeof image.removeAttribute==='function')image.removeAttribute('src');}
function shortRecap(summary){let copy='';for(const paragraph of summary.split('\n\n').filter(Boolean)){const remaining=168-Array.from(copy).length;if(Array.from(paragraph).length>remaining){if(!copy)copy=Array.from(paragraph).slice(0,165).join('')+'…';break;}copy+=(copy?'\n':'')+paragraph;}return copy;}
export function postcardContent(mode,draft){const r=imageContent(mode,draft),animal=buildAnimalResult(mode,draft);return {...r,animal,title:draft.title||animal?.theme||r.title,summary:draft.summary||shortRecap(r.summary)};}
function fittedText(c,value,x,y,width,maxHeight,start=32,hand=false){let size=start;while(size>19&&wrap(c,value,width,size,hand).length*size*1.65>maxHeight)size--;return text(c,value,x,y,width,size,hand);}
export async function renderPostcardImage(mode,draft,{entryUrl}={}){
 const r=postcardContent(mode,draft);if(r.empty)throw new Error('先留下一个自己的回答，再保存这一年。');
 await readyFont();const [paper,animal]=await Promise.all([loadArtwork(POSTCARD_PAPER),r.animal?loadArtwork(r.animal.asset):Promise.resolve(null)]);
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440;const c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片，请保留本页。');
 try{
  c.fillStyle='#ede3d3';c.fillRect(0,0,1080,1440);c.drawImage(paper,0,0,1080,1440);
  text(c,'2026',82,120,550,66,true,'#9e7b57');text(c,`${LABELS[mode]} · 我的年度明信片`,82,165,800,23,false,MUTED);
  c.strokeStyle='#d1bba1';c.lineWidth=2;c.beginPath();c.moveTo(82,198);c.lineTo(993,196);c.stroke();
  const titleBottom=fittedText(c,r.title.replace(/\s*\n+\s*/g,' '),82,279,916,150,58,true);
  if(animal){text(c,`${r.animal.context}，像一只${r.animal.name}`,82,titleBottom+12,916,25,true,MUTED);const artY=Math.max(400,titleBottom+60);contain(c,animal,285,artY,510,Math.min(385,785-artY));text(c,r.animal.line,82,824,916,27,true,'#987453');}
  else{c.save();c.fillStyle='#d7b68d';font(c,176,true);c.translate(295,630);c.rotate(-.07);c.fillText('2026',0,0);c.restore();text(c,'日子经过，留下自己的形状。',82,790,916,30,true,MUTED);}
  fittedText(c,r.summary.replace(/\s*\n+\s*/g,' '),82,animal?890:860,916,260,31);
  const ending=(r.ending||'').replace(/\s*\n+\s*/g,' ');
  if(ending)fittedText(c,ending,82,1212,600,108,32,true);
  text(c,'给走过这一年的自己。',82,1351,640,24,true,MUTED);
  // The stamp frame and postmark stay outside the QR's white quiet zone.
  c.fillStyle='#fff';c.fillRect(779,1171,224,224);c.strokeStyle='#bea585';c.lineWidth=2;c.setLineDash([4,6]);c.strokeRect(776,1168,230,230);c.setLineDash([]);qr(c,entryUrl,788,1180,206);
  text(c,'扫码 · 留下你的2026',741,1136,270,19,false,MUTED);
  c.save();c.translate(696,1311);c.rotate(-.18);c.strokeStyle='#bf9f80';c.globalAlpha=.6;c.lineWidth=2;c.beginPath();c.arc(0,0,42,0,Math.PI*2);c.stroke();font(c,16,true);c.fillStyle='#9b7e60';c.textAlign='center';c.fillText('2026',0,-3);c.fillText('留存',0,20);c.restore();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('明信片暂时没生成成功，请再试一次。');return blob;
 }finally{canvas.width=1;canvas.height=1;}
}
async function resultImage(r,{entryUrl,mode='personal',photos=[],animal=null}={}){await readyFont();const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片，请保留本页重试。');const blocks=[];let total=0;const add=(kind,h,extra={})=>{blocks.push({kind,y:total,h,...extra});total+=h;};
 add('cover',250+height(c,r.title,920,72,true)+height(c,r.summary,920,30)+70);
 if(animal)add('animal',500);
 if(r.ratings?.some(v=>v.value!==null))add(r.ratings.every(v=>v.value!==null)?'radar':'domains',r.ratings.every(v=>v.value!==null)?690:410);
 r.sections.forEach(section=>add('section',130+section.items.reduce((n,x)=>n+height(c,x.text,920,30)+70,0),{section}));
 if(photos.length)add('photos',160+Math.ceil(photos.length/3)*310);
 if(r.ending)add('ending',100+height(c,r.ending,870,41,true));add('footer',330);
 const scale=Math.min(1,12000/total,Math.sqrt(10000000/(1080*total)));canvas.width=Math.floor(1080*scale);canvas.height=Math.ceil(total*scale);c.fillStyle=PAPER;c.fillRect(0,0,canvas.width,canvas.height);c.scale(scale,scale);
 try{for(const b of blocks){const y=b.y;if(b.kind==='cover'){text(c,`${LABELS[mode]||'旧版记录'} / 我的2026`,80,75,900,25,false,MUTED);let bottom=text(c,r.title,80,185,920,72,true);c.fillStyle='#ddc99e';c.fillRect(80,bottom+4,110,6);text(c,r.summary,80,bottom+72,920,30);}
 else if(b.kind==='animal'){const image=await loadArtwork(animal.asset);text(c,`${animal.context}，像一只${animal.name}`,80,y+35,920,30,true,MUTED);contain(c,image,290,y+70,500,350);text(c,animal.line,80,y+470,920,30,true);}
 else if(b.kind==='radar'){rule(c,y);text(c,'生活的六个侧面',80,y+65,900,39,true);radar(c,r.ratings,y);}
 else if(b.kind==='domains'){rule(c,y);text(c,'生活的六个侧面',80,y+65,900,39,true);r.ratings.forEach((v,i)=>{const x=80+(i%2)*480,top=y+130+Math.floor(i/2)*87;text(c,v.name,x,top,280,26);text(c,v.value===null?'留白':v.value+' / 5',x+330,top,100,26,false,MUTED);});}
 else if(b.kind==='section'){rule(c,y);text(c,b.section.title,80,y+72,920,40,true);let top=y+141;for(const x of b.section.items){text(c,x.label,80,top,920,22,false,MUTED);top=text(c,x.text,80,top+45,920,30)+25;}}
 else if(b.kind==='photos'){rule(c,y);text(c,'想留下的几个画面',80,y+72,920,40,true);for(let i=0;i<photos.length;i++){const image=await loadPhoto(photos[i]);drawSquare(c,image,80+(i%3)*310,y+125+Math.floor(i/3)*310,292);releasePhoto(image);}}
 else if(b.kind==='ending'){c.fillStyle='#d0c9ac';c.fillRect(80,y+30,5,b.h-60);text(c,r.ending,115,y+72,870,41,true);}
 else{rule(c,y+10);text(c,'给属于自己的日子，留一页。',80,y+100,600,35,true);text(c,'扫码，翻开你的年度目录。',80,y+162,600,25,false,MUTED);text(c,'我的2026年终总结',80,y+267,600,21,false,MUTED);drawWorker(c,560,y+206,66,'grow');}}
 c.setTransform(1,0,0,1,0,0);const footer=blocks[blocks.length-1];qr(c,entryUrl,Math.round(748*scale),Math.round((footer.y+50)*scale),Math.round(240*scale));const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw new Error('图片暂时没生成成功，请再试一次。');return blob;}finally{canvas.width=1;canvas.height=1;}
}
export async function renderQuestionImage(mode,draft,options={}){const r=imageContent(mode,draft);if(r.empty)throw new Error('先留下一个自己的回答，再保存年度回顾。');const animal=buildAnimalResult(mode,draft);if(animal&&!draft.title)r.title=animal.theme;return resultImage(r,{...options,mode,animal});}
export async function renderHistoricalImage(record,options={}){return resultImage({title:record.title,summary:record.summary||'旧版原回答 · 本机保留',ratings:[],sections:[{title:'原来的记录',items:record.items}],ending:''},{...options,mode:'history'});}
async function loadPhoto(item){const src=photoSource(item);if(!src)throw new Error('有一张照片暂时没读取到，请回照片页重新选择后再保存。');return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>reject(new Error('照片读取较慢，请稍后重试。')),10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('有一张照片读取失败，请重新选择。'));};image.src=src;});}
export async function renderPhotoImage(album,{entryUrl}={}){if(!album.items.length)throw new Error('先选择一张想留下的照片。');await readyFont();const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片。');const columns=album.items.length===1?1:album.items.length===2?2:3,rows=Math.ceil(album.items.length/columns),gap=12,cell=(920-gap*(columns-1))/columns,gridHeight=rows*cell+(rows-1)*gap,titleHeight=height(c,album.title,920,51,true),captionHeight=album.caption?height(c,album.caption,920,28)+30:0,gridY=210+titleHeight;canvas.width=1080;canvas.height=Math.ceil(gridY+gridHeight+captionHeight+330);c.fillStyle=PAPER;c.fillRect(0,0,1080,canvas.height);text(c,'拾光 / 照片里的2026',80,75,920,24,false,MUTED);text(c,album.title,80,170,920,51,true);
 for(let i=0;i<album.items.length;i++){const x=80+(i%columns)*(cell+gap),y=gridY+Math.floor(i/columns)*(cell+gap),image=await loadPhoto(album.items[i]),ratio=Math.max(cell/image.naturalWidth,cell/image.naturalHeight),sw=cell/ratio,sh=cell/ratio;c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,cell,cell);image.onload=null;image.onerror=null;if(typeof image.removeAttribute==='function')image.removeAttribute('src');}
 let bottom=gridY+gridHeight+40;if(album.caption)bottom=text(c,album.caption,80,bottom,920,28)+30;rule(c,bottom+10);text(c,'几个画面，想起这一年。',80,bottom+95,590,35,true);text(c,'扫码，翻开你的年度目录。',80,bottom+153,590,24,false,MUTED);qr(c,entryUrl,770,bottom+35,220);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;if(!blob)throw new Error('照片拼贴生成失败，请再试一次。');return blob;}
