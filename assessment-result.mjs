import {QUESTIONS,choices,indices,has,answerAt,progress} from './assessment-model.mjs';
export const PAPER_ASSET='./assets/postcard-paper.webp';
export const ANIMALS={
 fox:{name:'小狐狸',asset:'./assets/fox.webp',theme:'把好奇，带进生活',keyword:'好奇 · 探索',verdict:'你把“想试试”，变成了这一年的“我试过”。'},
 beaver:{name:'河狸',asset:'./assets/beaver.webp',theme:'把日子，一点点筑好',keyword:'行动 · 建造',verdict:'你把在意的事，认真做成了生活的底气。'},
 cat:{name:'小猫',asset:'./assets/cat.webp',theme:'慢慢长出自己的轮廓',keyword:'自我 · 边界',verdict:'你认真听见自己的需要，也活出了自己的轮廓。'},
 otter:{name:'海獭',asset:'./assets/otter.webp',theme:'把小小的欢喜，收进心里',keyword:'欢喜 · 感受',verdict:'你把平凡日子里的欢喜，一点一点收进了心里。'},
 capybara:{name:'水豚',asset:'./assets/capybara.webp',theme:'按自己的步调，过一年',keyword:'节奏 · 安顿',verdict:'你让生活有了自己的节奏，也给心留了呼吸。'},
 bear:{name:'小熊',asset:'./assets/bear.webp',theme:'把温柔，留给重要的人',keyword:'珍惜 · 支持',verdict:'你把重要的人放在心上，也记得被接住的温暖。'},
 owl:{name:'猫头鹰',asset:'./assets/owl.webp',theme:'走过之后，慢慢看清',keyword:'沉淀 · 理解',verdict:'你把走过的经历，慢慢读成了自己的答案。'},
 penguin:{name:'小企鹅',asset:'./assets/penguin.webp',theme:'一步一步，走过这一年',keyword:'坚持 · 前行',verdict:'你把一件不容易的事，认真坚持到了这里。'}
};
const ids=Object.keys(ANIMALS);
// Each question owns a fixed budget. Its selected options share that budget;
// an option that supports several animals divides its share between them.
// Emotions are narrative context and contribute no animal points.
export const QUESTION_BUDGET={1:0,2:2,3:2,4:3,5:2,6:2,7:2,8:2,9:3,10:3};
const VOTES={
 2:[{fox:1},{fox:.7,otter:.3},{fox:.5,owl:.5},{fox:1},{beaver:.6,fox:.4},{}],
 3:[{beaver:1},{beaver:.35,penguin:.65},{owl:.6,fox:.4},{fox:.4,cat:.6},{cat:1},{beaver:.7,capybara:.3}],
 4:[{beaver:1},{beaver:.7,penguin:.3},{penguin:.6,owl:.4},{penguin:1},{penguin:1},{}],
 5:[{bear:1},{otter:1},{penguin:.6,beaver:.4},{capybara:1},{bear:.5,cat:.5},{}],
 6:[{otter:1},{otter:1},{otter:.6,fox:.4},{bear:.6,otter:.4},{cat:.6,capybara:.4},{}],
 7:[{},{},{},{capybara:.45,cat:.3},{capybara:.6,cat:.4}],
 8:[{otter:.6,fox:.4},{cat:.5,capybara:.5},{cat:.7,owl:.3},{bear:.6,otter:.4},{cat:.6,fox:.4},{}],
 9:[{fox:1},{bear:1},{cat:1},{owl:.7,beaver:.3},{capybara:1},{}],
 10:[{owl:.6,cat:.4},{owl:.7,cat:.3},{},{}]
};
const FACET={2:'experience',3:'effort',4:'expectation',5:'support',6:'comfort',7:'agency',8:'authenticity',9:'change',10:'understanding'};
export function animalScores(d){const result=Object.fromEntries(ids.map(id=>[id,{score:0,questions:[],facets:new Set(),anchor:0}]));for(const [n,budget]of Object.entries(QUESTION_BUDGET)){const chosen=indices(d,Number(n));if(!budget||!chosen.length)continue;for(const i of chosen){const vector=VOTES[n]?.[i]||{};for(const[id,weight]of Object.entries(vector)){const points=budget*weight/chosen.length,r=result[id];if(points<=0)continue;r.score+=points;if(!r.questions.includes(Number(n)))r.questions.push(Number(n));r.facets.add(FACET[n]);if([4,9,10].includes(Number(n)))r.anchor+=points;}}}return result;}
function eligible(id,d){
 if(id==='fox')return has(d,2,0,1,2,3)||has(d,9,0);
 if(id==='beaver')return has(d,3,0,1,5)&&(has(d,4,0,1)||has(d,5,2));
 if(id==='cat')return has(d,9,2)||(has(d,8,2,4)&&has(d,10,0,1));
 if(id==='otter')return has(d,6,0,1,2,3)&&(has(d,5,1)||has(d,8,0)||has(d,2,1));
 if(id==='capybara')return has(d,7,3,4)&&(has(d,5,3)||has(d,9,4));
 if(id==='bear')return (has(d,5,0)||has(d,9,1))&&(has(d,6,3)||has(d,8,3));
 if(id==='owl')return has(d,10,0,1)&&(has(d,9,3)||has(d,3,2));
 if(id==='penguin')return has(d,3,1)&&has(d,5,2)&&has(d,4,1,2,3,4);
 return false;
}
export function selectAnimal(d){const scores=animalScores(d),candidates=ids.filter(id=>scores[id].questions.length>=3&&scores[id].facets.size>=2&&eligible(id,d));candidates.sort((a,b)=>scores[b].score-scores[a].score||scores[b].questions.length-scores[a].questions.length||scores[b].anchor-scores[a].anchor);const id=candidates[0];return id?{id,...ANIMALS[id]}:null;}

export const AXES=[['explore','探索'],['action','行动'],['connection','联结'],['autonomy','自主'],['settle','安顿'],['reflect','沉淀']];
const CUES={
 2:[{explore:1},{explore:1},{explore:.6,reflect:.4},{explore:1},{action:.5,settle:.5},{}],
 3:[{action:1},{action:1},{explore:.5,reflect:.5},{autonomy:.5,action:.5},{autonomy:1},{settle:.5,action:.5}],
 4:[{action:1},{action:.8},{reflect:.5},{},{action:.5},{}],
 5:[{connection:1},{settle:1},{action:1},{settle:1},{connection:1},{}],
 6:[{settle:1},{settle:1},{explore:.4,settle:.6},{connection:1},{autonomy:.5,settle:.5},{}],
 7:[{autonomy:0},{autonomy:.25},{autonomy:.5},{autonomy:.75},{autonomy:1}],
 8:[{autonomy:.5,explore:.5},{autonomy:.5,settle:.5},{autonomy:1},{connection:1},{autonomy:1},{}],
 9:[{explore:1},{connection:1},{autonomy:1},{reflect:1},{settle:1},{}],
 10:[{reflect:1},{reflect:1},{reflect:.6},{}]
};
export function buildRadar(d){return AXES.map(([id,name])=>{let clues=0,available=0;for(const[n,vectors]of Object.entries(CUES)){const selected=indices(d,Number(n));if(!selected.length)continue;const q=QUESTIONS[Number(n)-1];if(selected.every(i=>q.exclusive?.includes(q.options[i])))continue;const max=Math.max(...vectors.map(v=>v[id]||0));if(!max)continue;available+=max;clues+=selected.reduce((sum,i)=>sum+(vectors[i]?.[id]||0),0)/selected.length;}return {id,name,value:available?Math.round(50*clues/available)/10:null};});}

const join=items=>items.join('、');
const expectation=['年初的期待，大多已经实现。','年初的期待，完成了一部分。','有些期待，我在途中调整或放下了。','有些期待，还在等一个合适的机会。','有些期待尝试过，结果并没有如愿。','年初没有明确的期待，我也这样走过了这一年。'];
const needs=['这一年，我对自己的需要更清楚了一些。','这一年，我发现自己的需要也会改变。','对于自己的需要，我仍在摸索。','这一年，我暂时没有留意自己的需要。'];
const endings=['试过的每一步，都留在了这一年。','那些接住过我的时刻，我记得。','自己的感受，也值得被认真对待。','走过的过程，也属于这一年的收获。','停下来的片刻，也属于这一年。'];
function shiftText(d){const value=choices(d,9)[0];if(!value)return '';if(!value.includes(' → '))return '这一年，我暂时没有明显的变化。';const [before,after]=value.split(' → ');return `这一年，我从“${before}”，走向了“${after}”。`;}
function excerpt(value,max=60){return Array.from(value).length>max?Array.from(value).slice(0,max-1).join('')+'…':value;}
export function buildAssessmentResult(d){
 const count=progress(d),animal=selectAnimal(d),pick=n=>choices(d,n),index=n=>indices(d,n)[0],note=answerAt(d,3)?.note||'',lines=[];
 if(pick(1).length)lines.push(`这一年，${join(pick(1))}${pick(1).length>1?'都曾出现':'也曾出现'}。`);
 if(pick(2).length)lines.push(has(d,2,5)?'这一年，没有特别的第一次。':`我记得这些第一次：${join(pick(2))}。`);
 if(pick(3).length)lines.push(`回头看，我也${join(pick(3))}。`);if(note)lines.push(`有件事，我想为自己记下：${note}`);
 if(index(4)!==undefined)lines.push(expectation[index(4)]);
 if(pick(5).length)lines.push(has(d,5,5)?'日子不容易时，我暂时还没有找到合适的办法。':`${join(pick(5))}，帮我走过了不容易的日子。`);
 if(pick(6).length)lines.push(has(d,6,5)?'今年，没有选到这样的安慰片刻。':`普通日子里，给过我安慰的有${join(pick(6))}。`);
 if(pick(7).length)lines.push(`对于能自己安排的时间，我的感受是“${pick(7)[0]}”。`);
 if(pick(8).length)lines.push(has(d,8,5)?'这一年，我很少有更像自己的感觉。':`${join(pick(8))}，让我感到更像自己。`);
 if(pick(9).length)lines.push(shiftText(d));if(index(10)!==undefined)lines.push(needs[index(10)]);
 const publicLines=[];
 if(pick(1).length)publicLines.push(lines[0]);
 if(pick(2).length&&!has(d,2,5))publicLines.push(`我记得这些第一次：${join(pick(2).slice(0,2))}。`);
 if(pick(3).length||note)publicLines.push(note?`我想记下：${excerpt(note)}`:`回头看，我也${join(pick(3).slice(0,2))}。`);
 if(has(d,4,4))publicLines.push(expectation[4]);
 if(pick(6).length&&!has(d,6,5))publicLines.push(`普通日子里，给过我安慰的有${join(pick(6).slice(0,2))}。`);
 if(pick(9).length&&!has(d,9,5))publicLines.push(shiftText(d));else if(index(10)!==undefined)publicLines.push(needs[index(10)]);
 if(!publicLines.length&&lines.length)publicLines.push(lines[0]);
 const short=[];let length=0;for(const line of publicLines){if(length+Array.from(line).length>190&&short.length)break;short.push(line);length+=Array.from(line).length;}
 const statusLabels={skipped:'这一题先留白',none:'没有类似经历',unsure:'想不起 / 说不清','not-applicable':'不适用',private:'暂不回答'};
 const record=n=>{const q=QUESTIONS[n-1],a=answerAt(d,n),text=a?[...a.selected,...(a.note?[a.note]:[])].join('；'):statusLabels[d.answers[n]?.status]||'留白';return {number:n,label:q.title,text};};
 const sections=[{title:'这一年，我记得',items:[1,2,3,4].map(record)},{title:'日子里的支撑',items:[5,6,7].map(record)},{title:'慢慢认出自己',items:[8,9,10].map(record)}];
 return {empty:count.answered===0,count,animal,title:d.title||animal?.theme||'这一年，有自己的模样',verdict:animal?.verdict||'',summary:d.summary||short.join('\n\n')||'给这一年的自己，留下一页。',fullSummary:lines.join('\n\n'),sections,radar:buildRadar(d),ending:d.ending||endings[index(9)]||(has(d,10,0,1)?'这一年，我更认识自己了一些。':has(d,10,2)?'有些答案，还在路上。':'这一年，我认真留下了一页。')};
}
