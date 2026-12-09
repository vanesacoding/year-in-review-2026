import { buildYearResult } from './question-model.mjs';
import { drawYear, drawWorker } from './doodles.mjs';
import { makeQr } from './review-card.mjs';
import { photoSource } from './photo-store.mjs';
const PAPER='#f7f5ef',INK='#272820',MUTED='#6c7561',PALE='#e5ebda',LINE='#d3dac7';
function font(c,size,bold=false){c.font=`${bold?'600 ':''}${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;}
function wrap(c,value,width,size){font(c,size);let line='';const rows=[];for(const ch of String(value||'')){if(ch==='\n'){rows.push(line);line='';}else if(line&&c.measureText(line+ch).width>width){rows.push(line);line=ch;}else line+=ch;}if(line)rows.push(line);return rows;}
const height=(c,text,width,size)=>Math.max(1,wrap(c,text,width,size).length)*size*1.6;
function text(c,value,x,y,width,size=30,bold=false,color=INK){const rows=wrap(c,value,width,size);font(c,size,bold);c.fillStyle=color;for(let i=0;i<rows.length;i++)c.fillText(rows[i],x,y+i*size*1.6);return y+rows.length*size*1.6;}
function rule(c,y){c.beginPath();c.strokeStyle=LINE;c.lineWidth=2;c.moveTo(80,y);c.lineTo(1000,y);c.stroke();}
function qr(c,url,x,y,size){const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8)),side=cell*(n+8);x=Math.round(x+(size-side)/2);y=Math.round(y+(size-side)/2);c.fillStyle='#fff';c.fillRect(x,y,side,side);c.fillStyle=INK;for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);}
function radar(c,ratings,y){const cx=540,cy=y+300,r=165,pt=(i,n)=>[cx+Math.sin(i*Math.PI/3)*n,cy-Math.cos(i*Math.PI/3)*n];
 for(let n=1;n<=5;n++){c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*n/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.strokeStyle=LINE;c.lineWidth=2;c.stroke();}
 c.beginPath();ratings.forEach((v,i)=>{const p=pt(i,r*v.value/5);i?c.lineTo(...p):c.moveTo(...p);});c.closePath();c.fillStyle='rgba(141,160,121,.3)';c.fill();c.strokeStyle='#566b4f';c.lineWidth=4;c.stroke();
 ratings.forEach((v,i)=>{const p=pt(i,r+90);c.textAlign='center';text(c,v.name,p[0],p[1],300,24,false,MUTED);text(c,`${v.value} / 5`,p[0],p[1]+39,180,23);});c.textAlign='left';text(c,'五档满意程度自评 · 不需要成为一个圆',280,y+650,700,22,false,MUTED);
}
export function imageContent(mode,draft){return buildYearResult(mode,draft,{publicView:true});}
export async function renderQuestionImage(mode,draft,{entryUrl,sample=false}={}){
 const r=imageContent(mode,draft);if(r.empty)throw new Error('先留下一个自己的回答，再保存年度回顾。');
 if(document.fonts?.ready)await document.fonts.ready;
 const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片，请保留本页重试。');
 const blocks=[];let total=0;const add=(kind,h,extra={})=>{blocks.push({kind,y:total,h,...extra});total+=h;};
 add('cover',440+height(c,r.title,920,72)+height(c,r.summary,920,30));
 if(r.ratings.length){const complete=r.ratings.every(v=>v.value!==null);add(complete?'radar':'domains',complete?700:420);}
 r.sections.forEach(section=>add('section',120+section.items.reduce((n,item)=>n+height(c,item,885,30)+20,0),{section}));
 if(r.wish||r.plan||r.advice)add('next',180+height(c,r.wish||'',860,35)+height(c,r.plan||r.advice,860,31)+(r.trigger?height(c,'开始时机：'+r.trigger,860,26):0));
 add('footer',380);
 const scale=Math.min(1,12000/total,Math.sqrt(10000000/(1080*total)));canvas.width=Math.floor(1080*scale);canvas.height=Math.ceil(total*scale);c.fillStyle=PAPER;c.fillRect(0,0,canvas.width,canvas.height);c.scale(scale,scale);
 let chapter=0;
 for(const b of blocks){const y=b.y;
  if(b.kind==='cover'){text(c,`${r.name?r.name+' / ':''}我的2026年终总结`,80,73,720,24,false,MUTED);if(sample){c.textAlign='right';text(c,'虚构示例',900,73,300,22,false,MUTED);c.textAlign='left';}drawYear(c,80,128,430);c.fillStyle='#abbc95';c.fillRect(933,0,50,115);text(c,r.keyword?'这一年，我的关键词是':'给这一年留一页',80,320,900,25,false,MUTED);let bottom=text(c,r.title,80,400,920,72,true);bottom=text(c,r.summary,80,bottom+35,920,30);rule(c,b.h-35);}
  else if(b.kind==='radar'){text(c,'我的生活雷达',80,y+45,920,30,true);radar(c,r.ratings,y);}
  else if(b.kind==='domains'){text(c,'生活的六个侧面',80,y+45,920,30,true);r.ratings.forEach((v,i)=>{const x=80+(i%2)*480,top=y+100+Math.floor(i/2)*90;c.fillStyle=PALE;c.fillRect(x,top-24,440,75);text(c,v.name,x+18,top+8,255,26);text(c,v.value===null?'未评':v.value+' / 5',x+318,top+8,100,26,false,MUTED);});}
  else if(b.kind==='section'){chapter++;rule(c,y+8);text(c,String(chapter).padStart(2,'0'),80,y+67,100,23,false,MUTED);text(c,b.section.title,155,y+66,840,31,true);let top=y+129;b.section.items.forEach(item=>{c.fillStyle='#8b9b78';c.fillRect(84,top-16,5,5);top=text(c,item,114,top,885,30)+20;});}
  else if(b.kind==='next'){c.fillStyle=PALE;c.fillRect(65,y+20,950,b.h-40);text(c,'留给下一章的一点空间',95,y+76,870,24,false,MUTED);let top=y+137;if(r.wish)top=text(c,r.wish,95,top,860,35,true)+18;top=text(c,r.plan||r.advice,95,top,860,31);if(r.trigger)text(c,'开始时机：'+r.trigger,95,top+25,860,26,false,MUTED);}
  else if(b.kind==='footer'){rule(c,y+10);text(c,'你的这一年，也值得留一页。',80,y+100,580,32,true);text(c,'扫码，开始自己的20问。',80,y+163,580,25,false,MUTED);drawWorker(c,480,y+211,95,'grow');text(c,'来自我的选择，写给我的2026。',80,y+320,600,21,false,MUTED);}
 }
 c.setTransform(1,0,0,1,0,0);const footer=blocks[blocks.length-1];qr(c,entryUrl,Math.round(715*scale),Math.round((footer.y+65)*scale),Math.round(270*scale));
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;if(!blob)throw new Error('图片暂时没生成成功，请再试一次。');return blob;
}
async function loadPhoto(item){const src=photoSource(item);if(!src)throw new Error('有一张照片暂时没读取到，请回相册页重新选择后再保存。');return new Promise((resolve,reject)=>{const image=new Image(),timer=setTimeout(()=>reject(new Error('照片读取较慢，请稍后重试。')),10000);image.onload=()=>{clearTimeout(timer);resolve(image);};image.onerror=()=>{clearTimeout(timer);reject(new Error('有一张照片读取失败，请重新选择。'));};image.src=src;});}
export async function renderPhotoImage(album,{entryUrl,sample=false}={}){
 if(!album.items.length)throw new Error('先选择一张想留下的照片。');const canvas=document.createElement('canvas'),c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片。');
 const columns=album.items.length===1?1:album.items.length===2?2:3,rows=Math.ceil(album.items.length/columns),gap=10,cell=(920-gap*(columns-1))/columns,gridHeight=rows*cell+(rows-1)*gap;
 const titleHeight=height(c,album.title,920,46),captionHeight=album.caption?height(c,album.caption,920,28)+30:0,gridY=300+titleHeight;canvas.width=1080;canvas.height=Math.ceil(gridY+gridHeight+captionHeight+330);c.fillStyle=PAPER;c.fillRect(0,0,1080,canvas.height);
 text(c,'我的2026 / 年度9图'+(sample?' / 示例照片':''),80,65,920,22,false,MUTED);drawYear(c,80,105,400);text(c,album.title,80,275,920,46,true);
 for(let i=0;i<rows*columns;i++){const x=80+(i%columns)*(cell+gap),y=gridY+Math.floor(i/columns)*(cell+gap),item=album.items[i];c.fillStyle=PALE;c.fillRect(x,y,cell,cell);if(item){const image=await loadPhoto(item),ratio=Math.max(cell/image.naturalWidth,cell/image.naturalHeight),sw=cell/ratio,sh=cell/ratio;c.drawImage(image,(image.naturalWidth-sw)/2,(image.naturalHeight-sh)/2,sw,sh,x,y,cell,cell);image.onload=null;image.onerror=null;if(typeof image.removeAttribute==='function')image.removeAttribute('src');}else text(c,'2026',x+30,y+cell-40,240,45,false,'#a1af91');}
 let bottom=gridY+gridHeight+40;if(album.caption)bottom=text(c,album.caption,80,bottom,920,28)+30;rule(c,bottom+10);text(c,'几个画面，留住这一年。',80,bottom+95,590,31,true);text(c,'扫码，回顾你的2026。',80,bottom+153,590,24,false,MUTED);qr(c,entryUrl,770,bottom+35,220);
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;if(!blob)throw new Error('照片拼贴生成失败，请再试一次。');return blob;
}
