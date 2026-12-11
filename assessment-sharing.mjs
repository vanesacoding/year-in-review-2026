import {buildAssessmentResult} from './assessment-result.mjs';
import {clean} from './assessment-model.mjs';

// A note follows the public postcard. Private radar and full answers never enter it.
export function buildXiaohongshuNote(draft) {
  const result=buildAssessmentResult(draft);
  if(result.empty)throw new Error('先留下一点自己的回答，再分享这一年。');
  const title=result.animal?`我的2026，像${result.animal.name}`:'我的2026年终总结';
  const opening=result.animal?`这一年的我，像一只${result.animal.name}。`:result.title;
  const verdict=result.verdict.replace(/^你/,'我');
  const content=[opening,verdict,result.summary,result.ending,'#年度存档小工具大赏 #我的2026年终总结 #年度小动物 #年终总结'].filter(Boolean).join('\n\n');
  return {title:clean(title,20).trim(),content:clean(content,1000).trim()};
}
