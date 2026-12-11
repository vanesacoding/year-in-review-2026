import {makeQr} from './assessment-link.mjs';
const INK='#49382f',MUTED='#837164';

export function footerHeight(c,ending,{height}){
 const size=Array.from(ending||'').length>42?28:32;
 return Math.max(295,height(c,(ending||'').replace(/\s*\n+\s*/g,' '),600,size,true)+160);
}
export function footer(c,total,ending,{text,font,height}){
 const size=Array.from(ending).length>42?28:32,top=total-footerHeight(c,ending,{height});
 if(ending)text(c,ending.replace(/\s*\n+\s*/g,' '),82,top+72,600,size,true);
 text(c,'给走过这一年的自己。',82,total-89,640,24,true,MUTED);
 const stampY=total-269;c.fillStyle='#fff';c.fillRect(779,stampY,224,224);c.strokeStyle='#bea585';c.lineWidth=2;c.setLineDash([4,6]);c.strokeRect(776,stampY-3,230,230);c.setLineDash([]);
 text(c,'扫码 · 留下你的2026',741,total-304,270,19,true,MUTED);
 c.save();c.translate(696,total-129);c.rotate(-.18);c.strokeStyle='#bf9f80';c.globalAlpha=.6;c.lineWidth=2;c.beginPath();c.arc(0,0,42,0,Math.PI*2);c.stroke();font(c,16,true);c.fillStyle='#9b7e60';c.textAlign='center';c.fillText('2026',0,-3);c.fillText('留存',0,20);c.restore();
 return {x:788,y:total-260,size:206};
}
export function paintEntry(c,url,box,scale){
 let x=Math.round(box.x*scale),y=Math.round(box.y*scale),size=Math.round(box.size*scale);
 const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8)),side=cell*(n+8);
 if(cell<1)throw new Error('图片过长，请减少文字后重试。');
 x=Math.round(x+(size-side)/2);y=Math.round(y+(size-side)/2);c.fillStyle='#fff';c.fillRect(x,y,side,side);c.fillStyle=INK;
 for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);
}
