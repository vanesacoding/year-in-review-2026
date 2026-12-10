import { build } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile, readdir, rm } from 'node:fs/promises';
import { resolve, dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { zipImages } from '../zip.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))), out=join(root,'minitool-dist'), artifacts=join(root,'output');
// Only this dedicated generated directory may be removed.
if(dirname(out)!==root||!out.endsWith('minitool-dist'))throw new Error('Unsafe output directory');
await rm(out,{recursive:true,force:true});await mkdir(join(out,'assets'),{recursive:true});await mkdir(artifacts,{recursive:true});
const unsupported=`const unavailable=()=>{throw new Error('此操作请使用小工具内的图片保存与分享。')};export const browserRead=unavailable,browserWrite=unavailable,browserDownload=unavailable,copyToClipboard=unavailable,requestPrint=unavailable,photoGet=unavailable,photoPut=unavailable;`;
const legacy=`export const initShare=()=>{},handleShareAction=()=>{},handleShareInput=()=>{},loadPublicStory=()=>{},loadTextStory=()=>{},handleStoryKeys=()=>{},leaveStory=()=>{};`;
const polyfills=`
if(!Object.fromEntries)Object.fromEntries=function(items){var out={};Array.from(items).forEach(function(p){Object.defineProperty(out,p[0],{value:p[1],enumerable:true,configurable:true,writable:true});});return out;};
if(!Array.prototype.at)Object.defineProperty(Array.prototype,'at',{value:function(index){index=Math.trunc(Number(index)||0);return this[index<0?this.length+index:index];},configurable:true,writable:true});
if(!String.prototype.replaceAll)Object.defineProperty(String.prototype,'replaceAll',{value:function(search,value){return String(this).split(String(search)).join(String(value));},configurable:true,writable:true});
(function(){var el=document.createElement('div');el.style.cssText='position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px';el.appendChild(document.createElement('div'));el.appendChild(document.createElement('div'));document.body.appendChild(el);var supported=el.scrollHeight===1;el.parentNode.removeChild(el);document.documentElement.classList.add(supported?'supports-flex-gap':'no-flex-gap');}());
`;
const publishedEntry=process.env.JIANNIAN_TOOL_ENTRY||'';
if(publishedEntry){const u=new URL(publishedEntry);if(u.protocol!=='https:'||u.username||u.password)throw new Error('Published entry must be a public HTTPS URL');}
await build({absWorkingDir:root,entryPoints:['assessment-app.mjs'],outfile:join(out,'app.js'),bundle:true,format:'iife',target:['es2017','chrome61'],define:{__MINITOOL_BUILD__:'true',__PUBLISHED_TOOL_ENTRY__:JSON.stringify(publishedEntry),globalThis:'window'},minify:true,sourcemap:false,legalComments:'inline',banner:{js:polyfills},plugins:[{name:'container-capabilities',setup(b){b.onLoad({filter:/platform-web\.mjs$/},()=>({contents:unsupported,loader:'js'}));b.onLoad({filter:/[\\/]share\.mjs$/},()=>({contents:legacy,loader:'js'}));}}]});
let css=(await readFile(join(root,'questions.css'),'utf8'))+'\n'+(await readFile(join(root,'postcard.css'),'utf8'))+'\n'+(await readFile(join(root,'assessment.css'),'utf8'));
css=css.replace('./assets/year-hand.ttf','./assets/year-hand.woff').replace("format('truetype')","format('woff')");
css=`/* Local YearHand font license\n${await readFile(join(root,'assets/year-hand-OFL.txt'),'utf8')}\n*/\n`+css;
css=css.replace(/\binset\s*:\s*([^;}]+)/g,(_,raw)=>{const a=raw.trim().split(/\s+/),t=a[0],r=a[1]||t,b=a[2]||t,l=a[3]||r;return `top:${t};right:${r};bottom:${b};left:${l}`;})
 .replace(/font-size:clamp\(44px,4\.5vw,67px\)/g,'font-size:54px;font-size:clamp(44px,4.5vw,67px)')
 .replace(/font-size:clamp\(100px,10\.9vw,153px\)/g,'font-size:125px;font-size:clamp(100px,10.9vw,153px)')
 .replace(/font-size:clamp\(100px,11vw,150px\)/g,'font-size:125px;font-size:clamp(100px,11vw,150px)')
 .replace(/width:min\(90vw,500px\)/g,'width:90vw;max-width:500px')
 .replace(/max-height:85dvh/g,'max-height:85vh;max-height:85dvh')
 .replace(/(?<![-\w])gap:([^;}]+)/g,'grid-gap:$1;gap:$1');
css+=`\n*:focus{outline:2px solid #839b68;outline-offset:3px}.no-flex-gap .choices{margin-right:-8px;margin-bottom:-8px}.no-flex-gap .choices>.chip{margin:0 8px 8px 0}.no-flex-gap .hero-actions>.button+.button{margin-left:14px}.no-flex-gap .brand-mark{margin-right:12px}.no-flex-gap .header-right>*+*{margin-left:15px}.no-flex-gap .step-bottom>div>*+*{margin-left:12px}.no-flex-gap .importance-row button+button{margin-left:5px}.info-dialog textarea{width:100%}@media(max-width:680px){.no-flex-gap .hero-actions>.button+.button{margin-left:0;margin-top:12px}.no-flex-gap .step-bottom>div>*+*{margin-left:7px}}`;
await writeFile(join(out,'style.css'),css);
let html=await readFile(join(root,'index.html'),'utf8');
html=html.replace('<body>','<body class="in-minitool">').replace(/\s*<link rel="stylesheet"[^>]+>/g,'').replace('<script type="module" src="./assessment-app.mjs"></script>','<script src="./app.js" defer></script>').replace('./vendor/qrcode.js','./qrcode.js').replace('</head>','<link rel="stylesheet" href="./style.css">\n</head>');
await writeFile(join(out,'index.html'),html);await copyFile(join(root,'icon.svg'),join(out,'icon.svg'));
await writeFile(join(out,'qrcode.js'),`/*\n${await readFile(join(root,'vendor/qrcode-LICENSE'),'utf8')}\n*/\n${await readFile(join(root,'vendor/qrcode.js'),'utf8')}`);
for(const name of ['year-hand.woff',...['fox','beaver','cat','otter','capybara','bear','owl','penguin','postcard-paper'].map(n=>n+'.webp')])await copyFile(join(root,'assets',name),join(out,'assets',name));
const js=await readFile(join(out,'app.js'),'utf8');
const forbidden=[/\bfetch\s*\(/,/\bXMLHttpRequest\b/,/\bindexedDB\b/,/\blocalStorage\b/,/\bsessionStorage\b/,/navigator\.clipboard/,/\.download\s*=/,/\beval\s*\(/,/\bnew Function\b/,/\bWebAssembly\b/,/type=["']module/,/\bimport\s*\(/];
for(const pattern of forbidden)if(pattern.test(js))throw new Error('Container capability still present: '+pattern);
if(/<script(?![^>]*src)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>|<iframe|<object|<base|(?:src|href)=["']https?:\/\//i.test(html))throw new Error('Invalid container HTML');
async function gather(dir,prefix=''){const result=[];for(const item of await readdir(dir,{withFileTypes:true})){const name=prefix+item.name;if(item.isDirectory())result.push(...await gather(join(dir,item.name),name+'/'));else result.push({name,blob:new Blob([await readFile(join(dir,item.name))])});}return result;}
const files=await gather(out),allowed=new Set(['.html','.css','.js','.png','.jpg','.jpeg','.gif','.webp','.svg','.woff','.woff2','.json']);
for(const file of files)if(!allowed.has(extname(file.name).toLowerCase()))throw new Error('Unsupported container resource: '+file.name);
const zip=await zipImages(files),bytes=Buffer.from(await zip.arrayBuffer()),zipPath=join(artifacts,'我的2026年终总结-小红书小工具.zip');
if(bytes.length>10*1024*1024)throw new Error('ZIP exceeds 10 MiB');await writeFile(zipPath,bytes);
const sha=createHash('sha256').update(bytes).digest('hex');
await copyFile(join(root,'docs','小红书上传指南.md'),join(artifacts,'小红书上传指南.md'));
await writeFile(join(artifacts,'小工具-静态校验摘要.txt'),`我的2026年终总结 · 年度10问与8种年度动物\n规范：minitool-zip-builder 1.11.1；在线契约核对日期 2026-12-10\nZIP：${zipPath}\nSHA256：${sha}\n大小：${bytes.length} bytes\n文件：${files.map(f=>f.name).join(', ')}\n通过：根目录唯一 index.html；经典外置 JS；ES2017 / Chrome61 语法目标；资源全量本地打包；未发现被禁的网络、浏览器存储、下载或剪贴板调用；必要运行时 API 与 CSS 基线回退；9.56+ 使用 saveMediaToPhotosAlbum 并逐项确认，已知旧版本检查旧相册接口实际响应。\n首屏：静态即避让原生顶部区域；无需 JS 也可见真实标题、用途及打开状态。主流程仅10题，6道多选不限两项，3道单选与1道程度题；仅第3题有选填文字。八种动物与判词、纸张插画全量本地打包；默认分享明信片，私人年度雷达与完整回顾单独查看；没有照片或其他板块入口。旧个人答案仅按明确题目映射续接，原记录只读保留，无云端依赖。\n待验证：创服平台模拟器、Android 真机扫码、iOS 真机扫码；Chrome61 CSS 与真实性能未实测。\n入口：当前自绘二维码指向 GitHub Pages 年度目录，不宣称原生小工具码。上传发布后可通过平台分享工具卡片；如需图片二维码直达小工具，请提供平台实际访问链接后重新构建。\n`);
console.log(JSON.stringify({zipPath,bytes:bytes.length,sha256:sha,files:files.length,staticCheck:'passed',deviceCheck:'pending'},null,2));
