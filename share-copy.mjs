// Keep the writer's paragraphs. Split only long prose at sentence boundaries;
// the renderer handles line wrapping within each paragraph without losing text.
export function recapParagraphs(value){
 const source=String(value||'').replace(/\r\n?/g,'\n').split(/\n+/).map(s=>s.trim()).filter(Boolean),result=[];
 for(const paragraph of source){
  if(Array.from(paragraph).length<=58){result.push(paragraph);continue;}
  const chars=Array.from(paragraph),sentences=[];let sentence='';
  for(let i=0;i<chars.length;i++){sentence+=chars[i];if(/[。！？]/.test(chars[i])){while(/[”’」』]/.test(chars[i+1]||' '))sentence+=chars[++i];sentences.push(sentence);sentence='';}}
  if(sentence)sentences.push(sentence);
  let block='';for(const part of sentences){if(block&&Array.from(block+part).length>58){result.push(block);block='';}block+=part;}if(block)result.push(block);
 }
 return result.length>8?[...result.slice(0,7),result.slice(7).join(' ')]:result;
}
