import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeTextStory, decodeTextStory } from '../share-codec.mjs';
const fixture = () => ({ name: '小林', title: '这一年，我收集了一些光。', theme: 'meadow', note: '下一章，慢慢写。', keywords: ['探索', '微光'], highlights: [{ caption: '完成了一个想做很久的小工具。', image: 'data:image/jpeg;base64,PRIVATE_PHOTO' }, { caption: '也学会给自己留一点休息的时间。', image: '' }], privateScores: [3, 4, 7], rain: '私密反思，绝不能发布。' });
test('public text links round-trip Unicode without photos or private fields', async () => {
  const { capsule } = await encodeTextStory(fixture()), story = await decodeTextStory(capsule);
  assert.equal(story.title, fixture().title); assert.equal(story.highlights.length, 2); assert.equal(story.highlights[0].image, '');
  assert.ok(!JSON.stringify(story).includes('PRIVATE_PHOTO')); assert.equal(story.rain, undefined); assert.equal(story.privateScores, undefined);
});
test('invalid and truncated links fail with readable messages', async () => {
  await assert.rejects(decodeTextStory('javascript:alert(1)'), /格式不正确/);
  const { capsule } = await encodeTextStory(fixture()); await assert.rejects(decodeTextStory(capsule.slice(0, -10)), /不完整/);
});
test('uncompressed links support browsers without compression support', async () => {
  const p = { v: 1, n: '小林', t: '你好，2026', h: ['一个平凡又值得留住的日子。'] };
  const story = await decodeTextStory('j.' + Buffer.from(JSON.stringify(p)).toString('base64url'));
  assert.equal(story.title, p.t); assert.equal(story.highlights[0].caption, p.h[0]);
});
test('a photo without a caption cannot silently become a fake text highlight', async () => {
  const s = fixture(); s.highlights = [{ caption: '', image: 'photo' }]; await assert.rejects(encodeTextStory(s), /至少一句/);
});
test('a gzip expansion is bounded before parsing', async () => {
  const bytes = new Uint8Array(await new Response(new Blob(['x'.repeat(50000)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  const token = 'g.' + Buffer.from(bytes).toString('base64url'); await assert.rejects(decodeTextStory(token), /内容过大/);
});
