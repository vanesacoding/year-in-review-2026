import { buildReport, DOMAINS, domainName } from './core.mjs';
import { archiveFacts, achievementHeadline, MARK_LABELS } from './archive-data.mjs';
import { cardContent, makeQr, REVIEW_ENTRY } from './review-card.mjs';
import { drawYear, drawWorker } from './doodles.mjs';
import { photoSource } from './photo-store.mjs';
export const defaultShareOptions=()=>({format:'album',moments:true,numbers:true,firsts:true,changes:true,next:true,map:false});
export function planArchivePages(s,o=defaultShareOptions()){
 const f=archiveFacts(s,true),pages=[{kind:o.format==='single'?'single':'cover',label:o.format==='single'?'朋友圈精选':'年度封面'}];
 if(o.format==='single')return pages;
 if(o.moments)for(let i=0;i<f.moments.length;i+=4)pages.push({kind:'moments',label:`生活切片 ${Math.floor(i/4)+1}`,items:f.moments.slice(i,i+4)});
 if(o.firsts)for(let i=0;i<f.firsts.length;i+=6)pages.push({kind:'firsts',label:'第一次清单'+(i?' 续':''),items:f.firsts.slice(i,i+6)});
 if(o.numbers&&f.numbers.length)pages.push({kind:'numbers',label:'生活的数字',items:f.numbers});
 if(o.changes&&f.changes.length)pages.push({kind:'changes',label:'想法变了',items:f.changes});
 if(o.map&&DOMAINS.some(d=>!s.ratings[d.id].excluded&&(s.ratings[d.id].satisfaction!==null||f.evidence[d.id])))pages.push({kind:'map',label:'我的生活面板'});
 if(o.next&&(f.nextWords.length||s.action||s.tone||buildReport(s).action))pages.push({kind:'next',label:'2027 下一季'});
 else pages.push({kind:'invite',label:'年度存档完成'});
 return pages;
}
const ink='#20231f',green='#738360',muted='#78816d',pale='#eef2e6';
const font=(c,size,weight='')=>{c.font=`${weight} ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;};
function write(c,value,x,y,width,size=32,lines=3,weight=''){
 font(c,size,weight);c.fillStyle=ink;const chars=[...String(value??'')];let line='',n=0;
 for(let i=0;i<chars.length;i++){
   const char=chars[i];
   if(char==='\n'||(line&&c.measureText(line+char).width>width)){
     if(n===lines-1){while(c.measureText(line+'…').width>width&&line)line=[...line].slice(0,-1).join('');c.fillText(line+'…',x,y);return y;}
     c.fillText(line,x,y);y+=size*1.45;n++;line=char==='\n'?'':char;
   }else line+=char;
 }
 if(line)c.fillText(line,x,y);return y;
}
function rule(c,y){c.strokeStyle='#d9dfd0';c.lineWidth=2;c.beginPath();c.moveTo(72,y);c.lineTo(1008,y+2);c.stroke();}
function small(c,text,x,y,size=23){font(c,size);c.fillStyle=green;c.fillText(text,x,y);}
function qr(c,url,x=790,y=1170,size=220){const code=makeQr(url),n=code.getModuleCount(),cell=Math.floor(size/(n+8));c.fillStyle='#fff';c.fillRect(x,y,cell*(n+8),cell*(n+8));c.fillStyle=ink;for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(code.isDark(r,k))c.fillRect(x+(k+4)*cell,y+(r+4)*cell,cell,cell);}
function footer(c,url,index,total,withQr=false){
 if(withQr){rule(c,1155);write(c,'你的这一年，也值得存档。',76,1230,670,30,2,'bold');small(c,'扫码，生成自己的年度回顾。',76,1280,25);small(c,'见年  /  2026 → 2027',76,1380,22);qr(c,url);}
 else{rule(c,1345);small(c,'见年  /  每一步，都算数。',76,1395,23);font(c,23);c.fillStyle=muted;c.textAlign='right';c.fillText(`${String(index+1).padStart(2,'0')} / ${String(total).padStart(2,'0')}`,1000,1395);c.textAlign='left';}
}
async function photo(c,m,x,y,w,height,angle=0){
 const src=photoSource(m);c.save();c.translate(x+w/2,y+height/2);c.rotate(angle);c.fillStyle='#fff';c.fillRect(-w/2-10,-height/2-10,w+20,height+20);
 if(src){try{const im=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error());image.src=src;});const scale=Math.max(w/im.naturalWidth,height/im.naturalHeight),sw=w/scale,sh=height/scale;c.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,-w/2,-height/2,w,height);c.restore();return true;}catch{}}
 c.fillStyle=pale;c.fillRect(-w/2,-height/2,w,height);write(c,m.photo?'这张照片暂时无法读取':m.text||'一个想留住的瞬间',-w/2+28,-height/2+64,w-56,30,Math.max(1,Math.floor(height/55)-1),'bold');c.restore();return false;
}
function badges(c,words,x,y){font(c,25);for(const word of words){const width=c.measureText(word).width+34;c.strokeStyle='#b7c4a5';c.lineWidth=2;c.strokeRect(x,y-28,width,43);small(c,word,x+17,y+2,25);x+=width+18;}}
function pageTitle(c,kicker,title){small(c,kicker,76,145);write(c,title,76,220,920,57,2,'bold');}
export async function renderArchivePage(state,draft,options,page,{index=0,total=1,entryUrl=REVIEW_ENTRY,sample=false}={}){
 const r=buildReport(state);if(r.empty)throw new Error('先留下一个选择或片段，再生成你的年度存档。');
 const s=r.state,f=archiveFacts(s,true),data=cardContent(s,draft);
 if(document.fonts?.ready)await document.fonts.ready;
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440;const c=canvas.getContext('2d');if(!c)throw new Error('当前环境暂时无法生成图片。');
 c.fillStyle='#fff';c.fillRect(0,0,1080,1440);small(c,`${f.nickname?f.nickname+' / ':''}见年 · 我的年度存档`,76,77,23);
 if(sample||f.moments.some(m=>m.demo)){c.textAlign='right';small(c,'虚构示例 · 演示照片',1002,77,21);c.textAlign='left';}
 const moments=options.moments?f.moments:[],firsts=options.firsts?f.firsts:[],numbers=options.numbers?f.numbers:[];
 if(page.kind==='cover'||page.kind==='single'){
   const single=page.kind==='single';drawYear(c,76,120,single?660:820);
   write(c,data.title,76,single?397:454,930,single?48:54,2,'bold');
   badges(c,[...data.keywords],76,single?498:565);
   const photos=moments.filter(m=>photoSource(m)).slice(0,3);
   if(photos.length){const width=photos.length===1?570:photos.length===2?420:278, gap=28, start=(1080-(width*photos.length+gap*(photos.length-1)))/2;
     for(let i=0;i<photos.length;i++)await photo(c,photos[i],start+i*(width+gap),single?566:665,width,single?250:320,[-.035,.027,-.02][i]);
     drawWorker(c,915,single?760:956,75,'carry');
   }else{drawWorker(c,670,610,single?150:220,'carry');write(c,data.memory||'这一年，也有属于我的认真。',76,740,550,36,3,'bold');}
   if(single){
     const stats=[...numbers.slice(0,2).map(n=>n.headline+' '+n.name),firsts.length?firsts.length+' 个第一次':''].filter(Boolean);
     if(stats.length)write(c,stats.join('  /  '),76,858,930,22,2);
     if(options.changes&&f.changes.length){small(c,'以前以为：'+f.changes[0].before.slice(0,34),76,930,22);write(c,'现在发现：'+f.changes[0].after,76,983,930,31,2,'bold');}
     else if(photos.length&&data.memory)write(c,data.memory,76,940,930,29,3);
     else if(!photos.length)badges(c,f.role?[f.role]:[],76,938);
     if(options.next&&data.next){small(c,data.nextLabel,76,1067,19);write(c,data.next,76,1106,930,24,1);}
     footer(c,entryUrl,index,total,true);
   }else{
     if(f.role)write(c,f.role,76,1085,800,40,1,'bold');
     const parts=[moments.length&&`${moments.length} 个想留下的瞬间`,firsts.length&&`${firsts.length} 个第一次`,numbers.length&&`${numbers.length} 组生活数字`].filter(Boolean);
     write(c,parts.join('  /  ')||'把日子，过成自己的样子。',76,1155,930,29,2);
     small(c,'不必闪闪发光，也值得认真收藏。',76,1260,28);
     footer(c,entryUrl,index,total,false);
   }
 }else if(page.kind==='moments'){
   pageTitle(c,'这一年，我舍不得删掉的','这些日子，我真的在场。');
   const count=page.items.length,cols=count===1?1:2,w=count===1?860:430,rows=Math.ceil(count/cols),photoH=rows===1?570:330;
   for(let i=0;i<count;i++){const m=page.items[i],x=count===1?110:76+(i%2)*498,y=325+Math.floor(i/2)*477;await photo(c,m,x,y,w,photoH,[.012,-.015,.02,-.01][i]);small(c,`${m.month?String(m.month).padStart(2,'0')+' 月':'这一年'} · ${m.tag}`,x,y+photoH+38,22);write(c,m.text||'这张照片，值得留下。',x,y+photoH+83,w,28,2);}
   footer(c,entryUrl,index,total,false);
 }else if(page.kind==='firsts'){
   pageTitle(c,`解锁 ${f.firsts.length} 个第一次 · 都是真实的小步`,'我的人生，更新了一点。');
   for(let i=0;i<page.items.length;i++){const m=page.items[i],y=355+i*151;c.fillStyle=pale;c.fillRect(76,y-37,928,123);small(c,m.month?String(m.month).padStart(2,'0')+'月':'这一年',100,y+12,25);write(c,m.text,215,y+8,755,32,2,'bold');}
   footer(c,entryUrl,index,total,false);
 }else if(page.kind==='numbers'){
   pageTitle(c,'换个单位，看见自己的投入','生活，也有我的统计。');
   for(let i=0;i<page.items.length;i++){const n=page.items[i],y=405+i*290;write(c,n.display,76,y,680,100,1,'bold');small(c,`${n.unit} · ${n.name}`,610,y,30);write(c,n.conversion,80,y+74,920,32,2);small(c,n.formula,80,y+132,20);rule(c,y+190);}
   footer(c,entryUrl,index,total,false);
 }else if(page.kind==='changes'){
   pageTitle(c,'以前以为 / 现在发现','我的想法，悄悄变了。');
   const count=page.items.length,gap=count===3?330:410;
   for(let i=0;i<count;i++){const p=page.items[i],y=340+i*gap;small(c,'以前我以为',80,y,23);write(c,p.before,80,y+52,915,29,2);c.fillStyle=pale;c.fillRect(76,y+133,928,145);small(c,'现在我发现',96,y+167,22);write(c,p.after,96,y+217,885,34,2,'bold');}
   footer(c,entryUrl,index,total,false);
 }else if(page.kind==='map'){
   pageTitle(c,'我的感受 / 我的选择 · 评分不代表人生总分','今年的我，长这样。');
   const cx=540,cy=590,rad=190,xy=(i,v)=>[cx+Math.sin(i*Math.PI/3)*v,cy-Math.cos(i*Math.PI/3)*v];
   for(const n of [.2,.4,.6,.8,1]){c.strokeStyle='#d4ddc9';c.lineWidth=2;c.beginPath();DOMAINS.forEach((_,i)=>{const [x,y]=xy(i,rad*n);i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.stroke();}
   for(const [i,d]of DOMAINS.entries()){const [x,y]=xy(i,rad+70);c.textAlign='center';small(c,domainName(s,d.id).slice(0,8),x,y,25);}c.textAlign='left';
   const known=DOMAINS.filter(d=>!s.ratings[d.id].excluded&&s.ratings[d.id].satisfaction!==null);
   c.strokeStyle=ink;c.fillStyle='rgba(116,137,93,.13)';c.lineWidth=5;
   if(known.length===6){c.beginPath();DOMAINS.forEach((d,i)=>{const [x,y]=xy(i,rad*s.ratings[d.id].satisfaction/10);i?c.lineTo(x,y):c.moveTo(x,y);});c.closePath();c.fill();c.stroke();}
   for(const [i,d]of DOMAINS.entries()){const v=s.ratings[d.id];if(!v.excluded&&v.satisfaction!==null){const [x,y]=xy(i,rad*v.satisfaction/10);c.fillStyle=ink;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.fill();}}
   small(c,'满意度 0–10 · 未填不当作零分',76,895,22);
   for(const [i,d]of DOMAINS.entries()){const v=s.ratings[d.id],y=961+i*58;small(c,domainName(s,d.id).slice(0,8),76,y,23);write(c,v.excluded?'本次不适用':`${v.satisfaction??'未填'}/10  ${f.evidence[d.id]||''}`,286,y,710,24,1);}
   footer(c,entryUrl,index,total,false);
 }else if(page.kind==='invite'){
   drawYear(c,76,145,900);write(c,'我的这一年，存档了。',76,570,920,66,2,'bold');
   drawWorker(c,437,720,190,'rest');small(c,'也给认真生活的自己，留一页。',76,1070,29);footer(c,entryUrl,index,total,true);
 }else{
   drawYear(c,76,157,900,true);small(c,'NEXT SEASON / 下一季，想这样过。',80,525,27);
   if(f.nextWords.length)for(const [i,word]of f.nextWords.entries())write(c,word,80,655+i*107,900,74,1,'bold');
   else write(c,s.tone||'带着自己，继续生活。',80,685,900,70,3,'bold');
   if(data.next){small(c,data.nextLabel,80,1000,22);write(c,data.next,80,1048,920,30,2);}
   footer(c,entryUrl,index,total,true);
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));canvas.width=1;canvas.height=1;
 if(!blob)throw new Error('这张图片生成失败，请再试一次。');return blob;
}
export function shareCaption(s,o=defaultShareOptions(),draft){const r=buildReport(s),f=archiveFacts(s,true);return [`我的 2026，存档了。`,draft?.title||r.title,f.role?`今年的自己：${f.role}`:'',o.moments&&f.moments.length?`留下 ${f.moments.length} 个瞬间${o.firsts&&f.firsts.length?`，解锁 ${f.firsts.length} 个第一次`:''}。`:'',o.changes&&f.changes.length?`以前以为：${f.changes[0].before}\n现在发现：${f.changes[0].after}`:'',o.next&&f.nextWords.length?`2027，想带着${f.nextWords.join('、')}继续生活。`:'','#2026年度回顾 #我的年度存档'].filter(Boolean).join('\n\n');}

// ===== 朋友圈九宫格：九张独立的 1080×1080 方图 =====
export const GRID_SLOT_LABELS = ['我的2026封面','角色面板','高光记忆','成就墙','回顾入口','想法变了','生活片段','年度关键词','2027下一小步'];
export function planGridPages(state, o = {}) {
  const f = archiveFacts(state, true), r = buildReport(state);
  const shared = f.moments.filter(m => m.tag !== '没那么容易');
  const highlight = shared.find(m => ['我做到了', '第一次', '值得记住', '有人接住我'].includes(m.tag)) || shared[0] || null;
  const rest = shared.filter(m => m !== highlight);
  const fragment = rest.find(m => ['普通却很爱', '有人接住我'].includes(m.tag)) || rest[0] || null;
  return [
    { kind: 'cover' },
    { kind: 'role', map: o.map === true },
    { kind: 'highlight', moment: highlight },
    { kind: 'achievements', items: f.achievements },
    { kind: 'invite' },
    { kind: 'changes', items: f.changes },
    { kind: 'fragment', moment: fragment },
    { kind: 'keywords', words: r.keywords, role: f.role },
    { kind: 'next', action: r.action, actionIsSuggested: r.actionIsSuggested, trigger: r.trigger, words: f.nextWords }
  ];
}
function gridIndex(c, f, index) {
  c.textAlign = 'right'; font(c, 26); c.fillStyle = muted; c.fillText(`${String(index + 1).padStart(2, '0')} / 09`, 1004, 70); c.textAlign = 'left';
  small(c, `${f.nickname ? f.nickname + ' / ' : ''}见年 · 我的 2026`, 76, 70, 23);
}
function gridKicker(c, kicker) { small(c, kicker, 76, 150, 26); }
function radarHex(c, s, cx, cy, rad) {
  const xy = (i, v) => [cx + Math.sin(i * Math.PI / 3) * v, cy - Math.cos(i * Math.PI / 3) * v];
  for (const n of [.25, .5, .75, 1]) { c.strokeStyle = '#d4ddc9'; c.lineWidth = 2; c.beginPath(); DOMAINS.forEach((_, i) => { const [x, y] = xy(i, rad * n); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); }
  for (const [i, d] of DOMAINS.entries()) { const [x, y] = xy(i, rad + 54); c.textAlign = 'center'; small(c, domainName(s, d.id).slice(0, 6), x, y, 24); } c.textAlign = 'left';
  const known = DOMAINS.filter(d => !s.ratings[d.id].excluded && s.ratings[d.id].satisfaction !== null);
  c.strokeStyle = ink; c.fillStyle = 'rgba(116,137,93,.13)'; c.lineWidth = 5;
  if (known.length === 6) { c.beginPath(); DOMAINS.forEach((d, i) => { const [x, y] = xy(i, rad * s.ratings[d.id].satisfaction / 10); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke(); }
  for (const [i, d] of DOMAINS.entries()) { const v = s.ratings[d.id]; if (!v.excluded && v.satisfaction !== null) { const [x, y] = xy(i, rad * v.satisfaction / 10); c.fillStyle = ink; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); } }
}
export async function renderGridPage(state, slot, { index = 0, entryUrl = REVIEW_ENTRY, sample = false } = {}) {
  const r = buildReport(state);
  if (r.empty) throw new Error('先留下一个真实的选择或片段，再生成你的九宫格。');
  const s = r.state, f = archiveFacts(s, true), data = cardContent(s, {});
  await document.fonts?.ready;
  const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1080;
  const c = canvas.getContext('2d'); if (!c) throw new Error('当前环境暂时无法生成图片。');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 1080, 1080);
  gridIndex(c, f, index);
  if (sample || f.moments.some(m => m.demo)) { c.textAlign = 'right'; small(c, '虚构示例 · 演示素材', 1004, 118, 20); c.textAlign = 'left'; }
  if (slot.kind === 'cover') {
    drawYear(c, 76, 130, 640);
    write(c, data.title, 76, 430, 760, 52, 2, 'bold');
    badges(c, [...data.keywords.slice(0, 3)], 76, 580);
    drawWorker(c, 760, 560, 190, 'carry');
    write(c, f.nickname ? `我是${f.nickname}，这是我的 2026。` : '把这一年，好好收进九宫格。', 76, 760, 620, 32, 2);
    small(c, '见年 · 角色面板 / 年度经历 / 想法变了 / 2027下一章', 76, 890, 24);
  } else if (slot.kind === 'role') {
    gridKicker(c, '01 / 角色面板 · 今年的我');
    if (slot.map) {
      write(c, '满意度地图（主动放入）', 76, 235, 920, 44, 1, 'bold');
      radarHex(c, s, 540, 560, 250);
      small(c, '满意度 0–10 · 未填不当作零分', 76, 950, 24);
    } else {
      write(c, r.focusName ? `我想照顾：${r.focusName}` : '今年的我，长成了什么样？', 76, 235, 920, 46, 2, 'bold');
      const evidence = DOMAINS.map(d => ({ name: domainName(s, d.id), text: (f.evidence[d.id] || '').trim() })).filter(v => v.text);
      let y = 420;
      if (evidence.length) { for (const v of evidence.slice(0, 5)) { small(c, v.name, 76, y, 26); y = write(c, v.text, 76, y + 44, 920, 30, 2) + 34; } }
      else { for (const d of DOMAINS) { small(c, `· ${domainName(s, d.id)}`, 76, y, 32); y += 76; } small(c, '具体评分默认不放进九宫格', 76, y + 20, 24); }
      if (y < 860) drawWorker(c, 780, 700, 160, 'rest');
    }
  } else if (slot.kind === 'highlight' || slot.kind === 'fragment') {
    gridKicker(c, slot.kind === 'highlight' ? '03 / 高光记忆' : '07 / 想留下的生活片段');
    const m = slot.moment;
    if (m) {
      await photo(c, m, 110, 230, 860, 560, .015);
      small(c, `${m.month ? m.month + ' 月' : '这一年'} · ${m.tag}`, 110, 890, 24);
      write(c, m.text || '这张照片，值得留下。', 110, 945, 860, 32, 2, 'bold');
    } else {
      drawWorker(c, 430, 400, 230, 'rest');
      write(c, slot.kind === 'highlight' ? '高光，可以慢慢补。' : '生活里的小片段，还留着位置。', 190, 800, 700, 40, 2, 'bold');
      small(c, '这一格，先留白。', 190, 890, 24);
    }
  } else if (slot.kind === 'achievements') {
    gridKicker(c, '04 / 成就墙');
    const items = slot.items;
    if (items.length) {
      write(c, achievementHeadline(items), 76, 230, 920, 44, 2, 'bold');
      let y = 400;
      for (const m of items.slice(0, 4)) {
        c.fillStyle = pale; c.fillRect(76, y - 44, 928, 120);
        small(c, m.marks.map(id => MARK_LABELS[id]).join(' · '), 100, y - 6, 23);
        write(c, m.text || '一张想留下的照片', 100, y + 42, 850, 30, 2);
        y += 150;
      }
      small(c, '都是自己勾选、自己认可的事', 76, y + 20, 24);
    } else {
      drawWorker(c, 430, 350, 220, 'cheer');
      write(c, '成就墙，从勾一个标记开始。', 190, 720, 700, 44, 2, 'bold');
      small(c, '“第一次”“完成了一件事”“坚持”“跨过难关”', 190, 830, 26);
      small(c, '小事，也值得被认可。', 190, 890, 24);
    }
  } else if (slot.kind === 'invite') {
    font(c, 30); c.fillStyle = green; c.textAlign = 'center'; c.fillText('见年 · 2026 年度回顾', 540, 130); c.textAlign = 'left';
    c.textAlign = 'center';
    write(c, '你的 2026，', 540, 280, 900, 62, 1, 'bold');
    write(c, '也值得好好回顾。', 540, 380, 900, 62, 1, 'bold');
    c.textAlign = 'left';
    qr(c, entryUrl, 340, 480, 400);
    c.textAlign = 'center'; small(c, '扫码，开始你自己的年度回顾', 540, 940, 30); small(c, '见年  ·  2026 → 2027  ·  每一步，都算数', 540, 990, 24); c.textAlign = 'left';
  } else if (slot.kind === 'changes') {
    gridKicker(c, '06 / 想法变了');
    const items = slot.items;
    if (items.length) {
      const p = items[0];
      small(c, '以前我以为', 76, 300, 24);
      write(c, p.before, 76, 360, 920, 36, 2);
      c.fillStyle = pale; c.fillRect(76, 480, 928, 300);
      small(c, '现在我发现', 100, 540, 24);
      write(c, p.after, 100, 610, 870, 40, 3, 'bold');
      if (p.status) small(c, `· ${p.status}`, 100, 750, 24);
      if (items.length > 1) small(c, `还有 ${items.length - 1} 组变化，在完整回顾里`, 76, 880, 24);
    } else {
      drawWorker(c, 430, 400, 220, 'cheer');
      write(c, '以前以为 ____，', 190, 730, 700, 44, 1, 'bold');
      write(c, '现在发现 ____。', 190, 820, 700, 44, 1, 'bold');
      small(c, '有变化时，这里会出现你的原话。', 190, 930, 24);
    }
  } else if (slot.kind === 'keywords') {
    gridKicker(c, '08 / 这一年，我用这几个词');
    if (slot.words.length) {
      let y = 300;
      for (const word of slot.words.slice(0, 3)) { write(c, word, 76, y, 920, 88, 1, 'bold'); y += 200; }
      drawWorker(c, 770, 620, 150, 'grow');
    } else if (slot.role) { write(c, slot.role, 76, 420, 920, 80, 1, 'bold'); drawWorker(c, 760, 640, 160, 'grow'); }
    else { drawWorker(c, 430, 380, 220, 'grow'); write(c, '关键词，还没写下。', 190, 760, 700, 44, 1, 'bold'); small(c, '这一格，先留白。', 190, 870, 24); }
  } else if (slot.kind === 'next') {
    gridKicker(c, '09 / 2027 下一小步');
    drawYear(c, 76, 190, 420, true);
    if (slot.action || slot.words.length) {
      small(c, slot.actionIsSuggested ? '给自己的一个小建议' : '我决定的一小步', 76, 560, 24);
      write(c, slot.action, 76, 630, 920, 44, 3, 'bold');
      if (slot.trigger) small(c, `开始时机：${slot.trigger}`, 76, 890, 26);
      if (slot.words.length) small(c, `2027 关键词：${slot.words.join('、')}`, 76, 940, 26);
    } else {
      drawWorker(c, 740, 400, 170, 'grow');
      write(c, '接下来七天，', 76, 600, 920, 52, 1, 'bold');
      write(c, '愿意先做哪一小步？', 76, 690, 920, 52, 1, 'bold');
    }
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png')); canvas.width = 1; canvas.height = 1;
  if (!blob) throw new Error('这张图片生成失败，请再试一次。');
  return blob;
}
