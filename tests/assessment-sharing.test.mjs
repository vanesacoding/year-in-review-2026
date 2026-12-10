import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {blankAssessment,QUESTIONS} from '../assessment-model.mjs';
import {buildXiaohongshuNote} from '../assessment-sharing.mjs';
import {renderResult} from '../assessment-views.mjs';

function draft(){const d=blankAssessment();for(const[n,ii]of Object.entries({3:[2],7:[0],9:[3],10:[0]}))d.answers[n]={status:'answered',selected:ii.map(i=>QUESTIONS[n-1].options[i]),note:''};return d;}

test('Xiaohongshu note follows the public card and never carries private radar or original answers',()=>{
 const d=draft();d.answers[3].note='仅留在私人记录的一句话';d.summary='我想留在公开卡片上的话。';d.ending='慢慢收好这一年。';
 const copy=buildXiaohongshuNote(d);assert.equal(copy.title,'我的2026，像猫头鹰');assert.match(copy.content,/我把走过的经历，慢慢读成了自己的答案。/);assert.ok(copy.content.includes(d.summary));assert.ok(copy.content.includes(d.ending));assert.match(copy.content,/#我的2026年终总结/);assert.doesNotMatch(copy.content,/仅留在私人记录|很不满意|年度雷达|联结|自主/);assert.ok([...copy.title].length<=20);assert.ok([...copy.content].length<=1000);
});
test('sparse answers can share an honest recap without inventing an animal, while empty records cannot share',()=>{
 const d=blankAssessment();assert.throws(()=>buildXiaohongshuNote(d),/先留下/);d.answers[1]={status:'answered',selected:['欣喜','疲惫']};const copy=buildXiaohongshuNote(d);assert.equal(copy.title,'我的2026年终总结');assert.match(copy.content,/欣喜、疲惫/);assert.doesNotMatch(copy.content,/像一只/);
});
test('native results offer one primary share action and keep saving and tool-card sharing inside More',()=>{
 const doc=new JSDOM(renderResult(draft(),{native:true})).window.document;assert.equal(doc.querySelectorAll('.q-primary').length,1);assert.equal(doc.querySelector('.q-primary').dataset.meAction,'share-xhs');assert.equal(doc.querySelector('.q-primary').textContent,'分享到小红书');assert.ok(doc.querySelector('.q-more [data-me-action=save-image]'));assert.ok(doc.querySelector('.q-more [data-me-action=share-tool]'));assert.equal(doc.querySelector('.q-more').open,false);
 const web=new JSDOM(renderResult(draft())).window.document;assert.equal(web.querySelector('.q-primary').dataset.meAction,'save-image');assert.equal(web.querySelector('[data-me-action=share-xhs]'),null);assert.equal(web.querySelector('[data-me-action=share-tool]'),null);
});
