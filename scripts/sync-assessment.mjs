import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),source=JSON.parse(await readFile(new URL('docs/年度10问配置.json',root),'utf8'));
if(source.questions.length!==10||new Set(source.questions.map(q=>q.id)).size!==10)throw new Error('年度测评必须恰好10道题。');
source.questions.forEach((q,i)=>{if(q.number!==i+1||!['single','multiple','scale'].includes(q.type))throw new Error('题目顺序或类型不正确。');if(q.type==='multiple'&&q.maxSelections!==q.options.length)throw new Error('多选题应允许选择所有符合的项目。');});
if(source.questions.filter(q=>q.optionalText).length!==1||!source.questions[2].optionalText)throw new Error('只在第3题保留选填文字。');
const content='// Generated from docs/年度10问配置.json. The original 60-question archive is unchanged.\nexport const ASSESSMENT = '+JSON.stringify(source)+';\n';
const target=new URL('assessment-data.mjs',root);if(process.argv.includes('--check')){if((await readFile(target,'utf8')).replace(/\r\n/g,'\n')!==content)throw new Error('年度10问题库未同步。');}else await writeFile(target,content);
console.log('Annual assessment: 10 questions, 6 unlimited multiple-choice, 3 single-choice, 1 scale.');
