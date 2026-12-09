import { readFile, writeFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const source = JSON.parse(await readFile(new URL('docs/年度回顾60题配置.json', root), 'utf8'));
const keys = ['id','number','title','type','options','maxSelections','exclusive','chapter','domain','hint','optionalText','ageBands','extraResponses','dynamicMenu','autoNotApplicableWhen','autoNotApplicableAny'];
const pick = q => Object.fromEntries(keys.filter(k => q[k] !== undefined).map(k => [k,q[k]]));
const banks = Object.fromEntries(source.banks.map(b => [b.id,{id:b.id,name:b.name,chapters:b.chapters,questions:b.questions.map(pick)}]));
const child = {common:Object.fromEntries(Object.entries(source.childAdaptation.common).map(([k,q])=>[k,pick(q)])),stages:Object.fromEntries(Object.entries(source.childAdaptation.stages).map(([age,qs])=>[age,Object.fromEntries(Object.entries(qs).map(([k,q])=>[k,pick(q)]))]))};
const out = '// Generated from the approved 60-question content. Run npm run sync:questions after editing its source.\n'+[
  ['BANKS',banks],['CHILD',child],['PERSONAL_ACTIONS',source.actionMenus],['FALLBACK_ACTIONS',source.personalActionFallback],['EXTRA_RESPONSES',source.globalResponses]
].map(([name,value])=>`export const ${name} = ${JSON.stringify(value)};`).join('\n')+'\n';
const target = new URL('question-data.mjs',root);
if(process.argv.includes('--check')){if(await readFile(target,'utf8')!==out)throw new Error('题库配置与生成的数据不同，请运行 npm run sync:questions。');}
else await writeFile(target,out);
console.log('Question content: 3 × 20, four child age branches, synchronized.');
