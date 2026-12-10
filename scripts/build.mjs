import {mkdir,copyFile,readFile,writeFile,rm,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {build} from 'esbuild';
const root=new URL('../',import.meta.url),output=new URL('dist/',root);
const rootPath=resolve(fileURLToPath(root)),outputPath=resolve(fileURLToPath(output));
if(dirname(outputPath)!==rootPath||!outputPath.endsWith('dist'))throw new Error('Unsafe generated output directory');
try{if((await lstat(outputPath)).isSymbolicLink())throw new Error('Generated output must not be a symbolic link');}catch(e){if(e.code!=='ENOENT')throw e;}
const compiled=await build({absWorkingDir:rootPath,entryPoints:['assessment-app.mjs'],bundle:true,format:'esm',target:['es2017'],write:false,legalComments:'inline',define:{__MINITOOL_BUILD__:'false'},treeShaking:true});
const resources=new Map([['assessment-app.mjs',Buffer.from(compiled.outputFiles[0].contents)]]);
for(const name of ['questions.css','postcard.css','assessment.css','vendor/qrcode.js','assets/year-hand.ttf','assets/year-hand-OFL.txt',...['fox','beaver','cat','otter','capybara','bear','owl','penguin','postcard-paper'].map(n=>'assets/'+n+'.webp')])resources.set(name,await readFile(new URL(name,root)));
const hash=createHash('sha256');for(const[name,content]of resources)hash.update(name).update(content);const version=hash.digest('hex').slice(0,12),versioned=name=>name.replace(/\.([^.]+)$/,`.${version}.$1`);
await rm(outputPath,{recursive:true,force:true});await mkdir(new URL('assets/',output),{recursive:true});await mkdir(new URL('vendor/',output),{recursive:true});
for(const[name,content]of resources){let result=content;if(name.endsWith('.css')||name.endsWith('.mjs')){result=content.toString('utf8');for(const asset of resources.keys())if(asset.startsWith('assets/'))result=result.replaceAll('./'+asset,'./'+versioned(asset));}await writeFile(new URL(versioned(name),output),result);}
let html=await readFile(new URL('index.html',root),'utf8');for(const name of resources.keys())html=html.replaceAll('./'+name,'./'+versioned(name));await writeFile(new URL('index.html',output),html);for(const name of ['icon.svg','.nojekyll','vendor/qrcode-LICENSE'])await copyFile(new URL(name,root),new URL(name,output));
console.log('已生成 GitHub Pages 静态网站：dist/（独立离线字体，无示例资源）');
