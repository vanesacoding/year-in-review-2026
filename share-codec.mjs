// This capsule contains only explicitly selected public text, never private review data.
const clean = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '';
function textStory(raw) {
  if (!raw || !Array.isArray(raw.highlights)) throw new Error('这个文字故事链接格式不正确。');
  const highlights = raw.highlights.slice(0, 5).map(h => ({ id: '', caption: clean(h?.caption, 100).trim(), image: '' })).filter(h => h.caption);
  if (!highlights.length) throw new Error('文字分享需要至少一句高光文案。可以先给照片配一句话。');
  return { version: 1, name: clean(raw.name, 20), title: clean(raw.title, 30) || '每一束微光，都算数。', note: clean(raw.note, 80), theme: ['sunset', 'midnight', 'meadow'].includes(raw.theme) ? raw.theme : 'sunset', keywords: Array.isArray(raw.keywords) ? raw.keywords.slice(0, 3).map(v => clean(v, 12)) : [], highlights };
}
function base64url(bytes) {
  let str = ''; for (const value of bytes) str += String.fromCharCode(value);
  return btoa(str).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
async function boundedBytes(stream, max) {
  const reader = stream.getReader(), chunks = []; let count = 0;
  try {
    while (true) { const { value, done } = await reader.read(); if (done) break; count += value.length; if (count > max) { await reader.cancel(); throw new Error('这个文字故事链接内容过大。'); } chunks.push(value); }
    const result = new Uint8Array(count); let offset = 0;
    for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length; }
    return result;
  } finally { reader.releaseLock(); }
}
export async function encodeTextStory(raw) {
  const story = textStory(raw);
  const packed = { v: 1, n: story.name, t: story.title, o: story.note, c: story.theme, k: story.keywords, h: story.highlights.map(h => h.caption) };
  let bytes = new TextEncoder().encode(JSON.stringify(packed)), format = 'j';
  if (typeof CompressionStream === 'function') {
    bytes = await boundedBytes(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip')), 12000); format = 'g';
  }
  const capsule = `${format}.${base64url(bytes)}`;
  if (capsule.length > 1800) throw new Error('文字有点长，分享链接装不下了。请缩短一些文案，或下载完整分享网页。');
  return { capsule, story };
}
export async function decodeTextStory(capsule) {
  if (typeof capsule !== 'string' || !/^[gj]\.[A-Za-z0-9_-]{1,1800}$/.test(capsule)) throw new Error('这个文字故事链接格式不正确。');
  try {
    const value = capsule.slice(2).replaceAll('-', '+').replaceAll('_', '/');
    const binary = atob(value + '='.repeat((4 - value.length % 4) % 4));
    let bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    if (capsule.startsWith('g.')) {
      if (typeof DecompressionStream !== 'function') throw new Error('当前浏览器暂不支持这个故事链接，请换一个较新的浏览器打开。');
      bytes = await boundedBytes(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')), 12000);
    }
    const p = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (p.v !== 1 || !Array.isArray(p.h)) throw new Error('这个文字故事链接格式不正确。');
    return textStory({ name: p.n, title: p.t, note: p.o, theme: p.c, keywords: p.k, highlights: p.h.map(caption => ({ caption })) });
  } catch (error) {
    if (error.message?.startsWith('当前浏览器') || error.message?.startsWith('这个文字')) throw error;
    throw new Error('这个文字故事链接可能不完整，请让朋友重新发送。');
  }
}
