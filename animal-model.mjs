import {BANKS, choices} from './question-model.mjs';

export const POSTCARD_PAPER='./assets/postcard-paper.webp';
export const ANIMALS={
 fox:{name:'小狐狸',asset:'./assets/fox.webp',color:'#d88e61',themes:['把好奇，带进生活','一起走进新鲜日子','看见彼此的新模样'],lines:['带着一点好奇，走出了属于自己的路。','有些新鲜的风景，因为有人同行而不同。','熟悉的人，也有值得重新认识的一面。']},
 beaver:{name:'河狸',asset:'./assets/beaver.webp',color:'#ae8660',themes:['把日子，一点点筑好','把在意，落在小事里','家常，是一起搭起来的'],lines:['那些一点点做成的事，已经成了生活的一部分。','友情的分量，藏在一次次实实在在的回应里。','照顾与分担，让普通日子有了可以落脚的地方。']},
 cat:{name:'小猫',asset:'./assets/cat.webp',color:'#bd947c',themes:['慢慢长出自己的轮廓','亲近，也有自己的节奏','在亲情里，留住自己'],lines:['更靠近自己的感受，也更认得自己的模样。','在意没有少，只是相处有了更适合自己的距离。','牵挂着家人，也为自己的心留了一点位置。']},
 otter:{name:'海獭',asset:'./assets/otter.webp',color:'#9cae9b',themes:['被日常的小欢喜接住','一起，把平凡过得有声有色','那些被爱接住的时刻'],lines:['普通的日子里，也有让心轻轻亮起来的片刻。','一起笑过、聊过、待过，日常便多了一点暖意。','一顿饭、一句话、一个回应，都是记得的温度。']},
 capybara:{name:'水豚',asset:'./assets/capybara.webp',color:'#b5b493',themes:['按自己的步调，过一年','不赶路，也在彼此身旁','各有空间，也有牵挂'],lines:['不必每一刻都向前，安稳的片刻也属于这一年。','不必时时热闹，舒服的相处自有它的节奏。','靠近与留白之间，家人有了更自在的相处。']},
 bear:{name:'小熊',asset:'./assets/bear.webp',color:'#c59470',themes:['把温柔，留给重要的人','把彼此，放在心上','牵挂，藏在日常里'],lines:['付出过关心，也记得那些接住自己的时刻。','不一定说得很多，但有人把彼此的事放在心上。','那些平凡的照看与惦记，组成了这一年的家常。']},
 owl:{name:'猫头鹰',asset:'./assets/owl.webp',color:'#a68a6f',themes:['走过之后，慢慢看清','慢慢读懂，相处的分寸','熟悉的人，也在慢慢认识'],lines:['经历过的事，渐渐有了自己的理解。','有些相处的感受，在这一年里慢慢清晰。','在熟悉的家常里，也看见了彼此新的模样。']},
 penguin:{name:'小企鹅',asset:'./assets/penguin.webp',color:'#81959c',themes:['一步一步，走过这一年','不在身旁，也在心上','把想念，放进日常'],lines:['走得不快，也认真走过了这一年。','相见之外，还有消息与问候，把日子轻轻连着。','那些平安与日常，隔着距离也想说给家人听。']}
};
export const CONTEXTS={personal:'这一年的你',friends:'友情里的你',family:'亲情里的你'};
const modeIndex={personal:0,friends:1,family:2};

// This is an annual narrative metaphor, not a psychometric scale. Only existing,
// answered choices count. Each question contributes at most one signal per animal.
// Empty, skipped, uncertain and “none” answers never produce negative points.
export function buildAnimalResult(mode,draft){
 if(!BANKS[mode])return null;
 const candidates=Object.keys(ANIMALS).map(id=>({id,signals:new Map()}));
 const selectedIndex=(n,...indices)=>choices(mode,draft,n).some(v=>indices.some(i=>BANKS[mode].questions[n-1].options[i]===v));
 const add=(id,n,facet,yes,weight=1)=>{if(yes)candidates.find(c=>c.id===id).signals.set(n,{facet,weight});};
 const use=(id,entries)=>entries.forEach(([n,facet,indices,weight])=>add(id,n,facet,selectedIndex(n,...indices),weight));
 if(mode==='personal'){
  use('fox',[[2,'experience',[0,1,2,3],2],[11,'effort',[2,3]],[15,'insight',[0],2],[17,'investment',[1,2]],[18,'agency',[0,4]]]);
  use('beaver',[[11,'effort',[0,1,5],2],[12,'expectation',[0,1]],[14,'support',[2]],[15,'insight',[3]],[17,'investment',[2,3],2]]);
  use('cat',[[10,'agency',[3,4]],[15,'insight',[2,4],2],[18,'authenticity',[1,2,4],2],[19,'self-knowledge',[0,1]]]);
  use('otter',[[3,'comfort',[0,2,3],2],[4,'feeling',[0,1]],[8,'connection',[3,4]],[17,'investment',[1,4]],[18,'authenticity',[3]]]);
  use('capybara',[[6,'stability',[3,4],2],[10,'agency',[3,4],2],[12,'expectation',[2]],[15,'insight',[4]],[18,'authenticity',[1]]]);
  use('bear',[[3,'comfort',[3]],[8,'connection',[3,4]],[14,'support',[0],2],[17,'investment',[4],2],[18,'authenticity',[3]]]);
  use('owl',[[11,'learning',[2],2],[15,'insight',[3],3],[18,'agency',[2,4]],[19,'self-knowledge',[0,1],2]]);
  use('penguin',[[11,'persistence',[1],2],[12,'expectation',[2],2],[14,'support',[2],3],[16,'unfinished',[1,2]]]);
 }else if(mode==='friends'){
  use('fox',[[1,'change',[1,2]],[3,'memory',[1,2]],[14,'insight',[2]],[16,'experience',[0,1,2,3,4],2],[17,'expression',[1,4]]]);
  use('beaver',[[8,'response',[0],2],[10,'care',[1,2,3,4],2],[17,'expression',[0,1]],[19,'reciprocity',[0],2]]);
  use('cat',[[9,'authenticity',[0]],[13,'pace',[0,2,3,4]],[14,'insight',[1,3,4],2],[17,'expression',[3]],[18,'change',[1,2]]]);
  use('otter',[[3,'memory',[0,1,2,3],2],[4,'detail',[2,3]],[5,'feeling',[0,1],2],[9,'authenticity',[0]],[16,'experience',[1,4]]]);
  use('capybara',[[4,'detail',[1,3],2],[5,'feeling',[1]],[9,'authenticity',[0]],[13,'pace',[0],2],[14,'insight',[0,1]]]);
  use('bear',[[4,'detail',[0,4],2],[6,'sharing',[0]],[8,'response',[0],2],[10,'care',[0,1,4]],[17,'expression',[0,4]]]);
  use('owl',[[13,'pace',[3,4]],[14,'insight',[1,3],3],[18,'change',[1,4],2],[19,'reciprocity',[4],2]]);
  use('penguin',[[2,'contact',[1,2],2],[5,'feeling',[2],2],[11,'distance',[1],3],[14,'insight',[0]],[17,'expression',[4]]]);
 }else{
  use('fox',[[1,'change',[0,1]],[15,'insight',[0,2]],[16,'change',[0,3]],[17,'noticing',[1,3,4],2],[18,'expression',[1,2]]]);
  use('beaver',[[7,'received',[0,1]],[8,'given',[0,2,3],2],[10,'comfort',[4],2],[12,'repair',[1]],[13,'load',[0,3]]]);
  use('cat',[[6,'authenticity',[0]],[9,'expression',[0]],[14,'space',[0,1],2],[15,'insight',[1,2,4],2],[18,'expression',[2,3]]]);
  use('otter',[[3,'memory',[0,1,2,3],2],[4,'care',[3,4]],[5,'feeling',[0,2],2],[7,'received',[0,2]],[10,'comfort',[0,1]]]);
  use('capybara',[[6,'authenticity',[0]],[10,'comfort',[2,3],2],[13,'load',[0]],[14,'space',[0],2],[15,'insight',[1,2,4]]]);
  use('bear',[[4,'care',[3,4]],[7,'received',[0,1,2],2],[8,'given',[0,1,2,4],2],[10,'comfort',[0,1]],[17,'noticing',[0,3]]]);
  use('owl',[[15,'insight',[0,2],3],[16,'change',[3,5]],[17,'noticing',[3,4],2],[18,'expression',[2]]]);
  use('penguin',[[1,'distance',[4],3],[2,'contact',[2,3],2],[3,'memory',[4]],[5,'feeling',[1],2],[8,'care',[4]]]);
 }
 const has=(n,...ix)=>selectedIndex(n,...ix);
 const allowed=id=>{
  if(id==='owl')return mode==='personal'?has(15,3)&&has(19,0,1):mode==='friends'?has(14,1,3)&&(has(18,1,4)||has(19,4)):has(15,0,2)&&has(17,3,4);
  if(id==='penguin')return mode==='personal'?has(11,1)&&has(12,2)&&has(14,2):mode==='friends'?has(2,1,2)&&has(5,2)&&has(11,1):has(1,4)&&has(2,2,3)&&has(5,1);
  if(mode==='personal'&&id==='capybara')return has(6,3,4)&&has(10,3,4);
  if(mode==='personal'&&id==='otter')return has(3,0,2,3)&&has(4,0,1);
  if(mode==='friends'&&id==='capybara')return has(13,0)&&has(9,0);
  if(mode==='friends'&&['bear','beaver'].includes(id))return !has(8,2)&&!has(19,2);
  if(mode==='family'&&id==='beaver')return has(13,0,3)&&has(10,4);
  if(mode==='family'&&id==='capybara')return has(14,0)&&has(6,0);
  if(mode==='family'&&['bear','otter'].includes(id))return !has(9,3)&&!has(13,2)&&has(4,3,4);
  return true;
 };
 const eligible=candidates.filter(c=>c.signals.size>=3&&new Set([...c.signals.values()].map(s=>s.facet)).size>=2&&allowed(c.id));
 eligible.forEach(c=>{c.score=[...c.signals.values()].reduce((sum,s)=>sum+s.weight,0);});
 eligible.sort((a,b)=>b.score-a.score||b.signals.size-a.signals.size);
 const chosen=eligible[0];
 if(!chosen)return null;
 const animal=ANIMALS[chosen.id],index=modeIndex[mode];
 return {id:chosen.id,name:animal.name,asset:animal.asset,color:animal.color,context:CONTEXTS[mode],theme:animal.themes[index],line:animal.lines[index]};
}
