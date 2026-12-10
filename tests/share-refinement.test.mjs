import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {blankDraft,blankJournal,BANKS,normalizeJournal} from '../question-model.mjs';
import {ANIMALS,buildAnimalResult} from '../animal-model.mjs';
import {recapParagraphs} from '../share-copy.mjs';
import {scopedAlbum,editPhotoCollection} from '../photo-album.mjs';
import {renderLanding,renderPhotos,renderResult} from '../review-layout.mjs';
const make=(mode,values)=>{const d=blankDraft();for(const[n,indices]of Object.entries(values))d.answers[n]={status:'answered',selected:indices.map(i=>BANKS[mode].questions[n-1].options[i]),note:''};return d;};
test('eight animals include independent reflective and steady/connected routes without new questions',()=>{
 assert.equal(Object.keys(ANIMALS).length,8);
 const cases={personal:{owl:{11:[2],15:[3],19:[0]},penguin:{11:[1],12:[2],14:[2]}},friends:{owl:{14:[3],18:[4],19:[4]},penguin:{2:[2],5:[2],11:[1]}},family:{owl:{15:[2],16:[5],17:[4]},penguin:{1:[4],2:[2],5:[1]}}};
 for(const[mode,animals]of Object.entries(cases))for(const[id,values]of Object.entries(animals))assert.equal(buildAnimalResult(mode,make(mode,values))?.id,id,mode+'/'+id);
 assert.notEqual(buildAnimalResult('friends',make('friends',{5:[2],13:[1],20:[0]}))?.id,'penguin');
});
test('share prose keeps paragraph breaks and punctuation instead of flattening into one block',()=>{
 assert.deepEqual(recapParagraphs('第一段。\n\n第二段。\n第三段。'),['第一段。','第二段。','第三段。']);
 const source='这一年，我记得那些普通的日子。'.repeat(7)+'我说：“先试一点。”';const blocks=recapParagraphs(source);assert.ok(blocks.length>1);assert.equal(blocks.join(''),source);assert.match(blocks.at(-1),/。”$/);
 const many=Array.from({length:20},(_,i)=>'第'+i+'段。');assert.equal(recapParagraphs(many.join('\n')).join('').replace(/ /g,''),many.join(''));
});
test('the old-history entry is absent even when older records exist',()=>{const html=renderLanding(blankJournal(),'personal',{legacy:true});assert.doesNotMatch(html,/以前写下|data-q-action="history"/);});
test('photo collections have independent captions and survive normalization without losing old metadata',()=>{
 const j=blankJournal();j.photos.title='以前的相册标题';j.photos.caption='以前的相册说明';j.photos.items=[{photo:'photo-shared',scopes:['friends','family']}];editPhotoCollection(j.photos,'friends','caption','朋友这一年。');editPhotoCollection(j.photos,'family','caption','家人的日常。');editPhotoCollection(j.photos,'friends','title','同行的画面');
 const restored=normalizeJournal(j);assert.equal(restored.photos.title,'以前的相册标题');assert.equal(restored.photos.caption,'以前的相册说明');assert.equal(scopedAlbum(restored.photos,'friends').caption,'朋友这一年。');assert.equal(scopedAlbum(restored.photos,'family').caption,'家人的日常。');assert.equal(scopedAlbum(restored.photos,'friends').title,'同行的画面');assert.equal(restored.photos.items.length,1);
});
test('photo category leads to its matching review and the default result acknowledges the included photos',()=>{
 const j=blankJournal();j.drafts.friends=make('friends',{2:[2],5:[2],11:[1]});j.photos.items=[{photo:'photo-friend',scopes:['friends']},{photo:'photo-family',scopes:['family']}];const doc=new JSDOM(renderPhotos(j,{scope:'friends',returnMode:'personal'})).window.document;
 assert.match(doc.querySelector('.q-photo-link-note').textContent,/自动收进「同路」/);assert.equal(doc.querySelector('.q-primary').dataset.mode,'friends');assert.equal(doc.querySelector('.q-primary').dataset.qAction,'photos-done');assert.match(renderResult('friends',j.drafts.friends,{journal:j}),/1 张照片/);assert.doesNotMatch(renderResult('personal',make('personal',{1:[0]}),{journal:j}),/1 张照片/);
});
