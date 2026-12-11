// The packaged postcard ends with a paper keepsake mark, without a web entry.
const MUTED='#837164';
export function footerHeight(c,ending,{height}){
 const size=Array.from(ending||'').length>42?28:32;
 return Math.max(295,height(c,(ending||'').replace(/\s*\n+\s*/g,' '),916,size,true)+180);
}
export function footer(c,total,ending,{text,font,height}){
 const size=Array.from(ending).length>42?28:32,top=total-footerHeight(c,ending,{height});
 c.save();c.strokeStyle='#d1bba1';c.lineWidth=1.5;c.setLineDash([3,7]);c.beginPath();c.moveTo(82,top+10);c.lineTo(998,top+10);c.stroke();c.restore();
 if(ending)text(c,ending.replace(/\s*\n+\s*/g,' '),82,top+72,916,size,true);
 text(c,'给走过这一年的自己。',82,total-89,740,24,true,MUTED);
 c.save();c.translate(939,total-96);c.rotate(-.12);c.strokeStyle='#b59677';c.globalAlpha=.65;c.lineWidth=2;c.beginPath();c.arc(0,0,43,0,Math.PI*2);c.stroke();font(c,19,true);c.fillStyle='#97785b';c.textAlign='center';c.fillText('2026',0,-4);font(c,16,true);c.fillText('留存',0,20);c.restore();
 return null;
}
export function paintEntry(){}
