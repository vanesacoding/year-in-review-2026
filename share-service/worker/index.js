const FRONTEND = 'https://vanesacoding.github.io/year-in-review-2026/';
const ALLOWED_ORIGINS = new Set(['https://vanesacoding.github.io', 'http://127.0.0.1:4186', 'http://localhost:4186']);
const MAX_BODY = 2700000;
const NINETY_DAYS = 90 * 86400000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const OWNER_TOKEN = /^[a-f0-9-]{72}$/;
class ApiError extends Error { constructor(status, message) { super(message); this.status = status; } }
const sha = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, '0')).join('');
const bearer = request => (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
async function limitedJSON(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new ApiError(415, '请使用 JSON 格式提交。');
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) throw new ApiError(413, '照片过大，请减少片段后再试。');
  if (!request.body) throw new ApiError(400, '没有收到故事内容。');
  const reader = request.body.getReader(); let size = 0; const chunks = [];
  while (true) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > MAX_BODY) { await reader.cancel(); throw new ApiError(413, '照片过大，请减少片段后再试。'); } chunks.push(value); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const part of chunks) { bytes.set(part, offset); offset += part.length; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new ApiError(400, '故事内容格式不正确。'); }
}
export function validateStory(raw) {
  if (!raw || !Array.isArray(raw.highlights) || raw.highlights.length < 1 || raw.highlights.length > 5) throw new ApiError(400, '请保留 1–5 个高光片段。');
  const string = (v, max) => {
    if (v !== undefined && typeof v !== 'string') throw new ApiError(400, '故事中的文字格式不正确。');
    if ((v || '').length > max) throw new ApiError(400, '文字超过了允许的长度。');
    return (v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
  };
  const highlights = raw.highlights.map(h => {
    if (!h || typeof h !== 'object') throw new ApiError(400, '片段格式不正确。');
    const caption = string(h.caption, 100), image = h.image || '';
    if (typeof image !== 'string' || image.length > 530000) throw new ApiError(400, '有一张照片超过分享大小限制。');
    if (image) {
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(image)) throw new ApiError(400, '照片格式不正确，请重新选择照片。');
      let bytes; try { bytes = atob(image.slice(23)); } catch { throw new ApiError(400, '照片编码不正确。'); }
      if (bytes.charCodeAt(0) !== 255 || bytes.charCodeAt(1) !== 216 || bytes.charCodeAt(bytes.length - 2) !== 255 || bytes.charCodeAt(bytes.length - 1) !== 217) throw new ApiError(400, '照片编码不正确。');
    }
    if (!caption && !image) throw new ApiError(400, '每个片段需要一张照片或一句话。');
    return { id: crypto.randomUUID(), caption, image };
  });
  return { version: 1, year: 2026, name: string(raw.name, 20), title: string(raw.title, 30) || '每一束微光，都算数。', note: string(raw.note, 80), theme: ['sunset', 'midnight', 'meadow'].includes(raw.theme) ? raw.theme : 'sunset', keywords: Array.isArray(raw.keywords) ? raw.keywords.slice(0, 3).map(v => string(v, 12)) : [], highlights };
}
async function consumeRate(env, bucket, max, expires) {
  const result = await env.DB.prepare('INSERT INTO rate_limits (bucket, count, expires_at) VALUES (?1, 1, ?2) ON CONFLICT(bucket) DO UPDATE SET count = count + 1 WHERE count < ?3 RETURNING count').bind(bucket, expires, max).first();
  if (!result) throw new ApiError(429, '今天的发布次数已用完，请明天再来。草稿会留在本机。');
}
async function session(request, env, ctx) {
  await limitedJSON(request);
  const now = Date.now(), day = new Date(now).toISOString().slice(0, 10);
  const address = request.headers.get('CF-Connecting-IP') || request.headers.get('x-real-ip') || 'unknown';
  const ipHash = await sha(`jiannian:${day}:${address}`);
  await consumeRate(env, `${day}:${ipHash}`, 30, now + 2 * 86400000);
  await consumeRate(env, `all:${day}`, 500, now + 2 * 86400000);
  const token = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare('INSERT INTO upload_sessions (token_hash, expires_at) VALUES (?1, ?2)').bind(await sha(token), now + 900000).run();
  ctx.waitUntil(env.DB.batch([
    env.DB.prepare('DELETE FROM upload_sessions WHERE token_hash IN (SELECT token_hash FROM upload_sessions WHERE expires_at < ?1 LIMIT 100)').bind(now),
    env.DB.prepare('DELETE FROM rate_limits WHERE bucket IN (SELECT bucket FROM rate_limits WHERE expires_at < ?1 LIMIT 100)').bind(now)
  ]));
  return json({ token, expiresIn: 900 });
}
async function publish(request, env) {
  const auth = bearer(request);
  if (!OWNER_TOKEN.test(auth)) throw new ApiError(401, '发布凭证已过期，请重新点击发布。');
  const session = await env.DB.prepare('SELECT expires_at FROM upload_sessions WHERE token_hash = ?1').bind(await sha(auth)).first();
  if (!session || session.expires_at < Date.now()) throw new ApiError(401, '发布凭证已过期，请重新点击发布。');
  const body = await limitedJSON(request), story = validateStory(body.story);
  if (!OWNER_TOKEN.test(body.ownerToken || '')) throw new ApiError(400, '撤回凭据格式不正确。');
  const used = await env.DB.prepare('DELETE FROM upload_sessions WHERE token_hash = ?1 AND expires_at >= ?2 RETURNING token_hash').bind(await sha(auth), Date.now()).first();
  if (!used) throw new ApiError(401, '发布凭证已使用，请重新点击发布。');
  const id = crypto.randomUUID(), createdAt = Date.now(), expiresAt = createdAt + NINETY_DAYS;
  await env.BUCKET.put(`stories/${id}`, JSON.stringify({ story, ownerHash: await sha(body.ownerToken), createdAt, expiresAt }), { httpMetadata: { contentType: 'application/json' } });
  return json({ id, expiresAt: new Date(expiresAt).toISOString(), url: `${FRONTEND}?story=${id}` }, 201);
}
async function getStory(id, env) {
  const object = await env.BUCKET.get(`stories/${id}`);
  if (!object) throw new ApiError(404, '这份故事已被撤回，或还没有发布。');
  const stored = await object.json();
  if (stored.expiresAt < Date.now()) { await env.BUCKET.delete(`stories/${id}`); throw new ApiError(410, '这份年度故事已过有效期。'); }
  return json({ id, story: stored.story, expiresAt: new Date(stored.expiresAt).toISOString() });
}
async function revoke(id, request, env) {
  const auth = bearer(request);
  if (!OWNER_TOKEN.test(auth)) throw new ApiError(401, '需要发布时保留的撤回凭据。');
  const object = await env.BUCKET.get(`stories/${id}`);
  if (!object) return json({ revoked: true });
  const stored = await object.json();
  if (await sha(auth) !== stored.ownerHash) throw new ApiError(403, '只有持有这份故事撤回凭据的人可以撤回。');
  await env.BUCKET.delete(`stories/${id}`);
  return json({ revoked: true });
}
async function route(request, env, ctx) {
  const url = new URL(request.url), origin = request.headers.get('Origin');
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (url.pathname === '/health') return json({ ok: true, service: 'jiannian-stories', version: 1 });
  if (url.pathname === '/') return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>见年 · 高光分享</title><style>body{background:#f5f2ea;color:#40513d;font-family:system-ui,sans-serif;max-width:560px;margin:15vh auto;padding:25px;line-height:1.9}a{color:#ba4d30}h1{font-weight:500}</style><h1>见年 · 年度高光分享</h1><p>给每一种努力生活的方式，留一页。你的高光故事，从这里出发。</p><a href="${FRONTEND}">打开 2026 年度回顾</a></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (['POST', 'DELETE'].includes(request.method) && !ALLOWED_ORIGINS.has(origin)) throw new ApiError(403, '请从见年页面进行这项操作。');
  if (!env.DB || !env.BUCKET) throw new ApiError(503, '分享存储暂时没有准备好，请稍后重试。');
  if (url.pathname === '/api/session' && request.method === 'POST') return session(request, env, ctx);
  if (url.pathname === '/api/stories' && request.method === 'POST') return publish(request, env);
  const match = url.pathname.match(/^\/api\/stories\/([^/]+)$/);
  if (match && UUID.test(match[1])) {
    if (request.method === 'GET') return getStory(match[1], env);
    if (request.method === 'DELETE') return revoke(match[1], request, env);
  }
  throw new ApiError(404, '没有找到这个故事。');
}
export default {
  async fetch(request, env, ctx) {
    let response;
    try { response = await route(request, env, ctx); }
    catch (error) { response = json({ error: error instanceof ApiError ? error.message : '分享服务暂时繁忙，请稍后再试。' }, error.status || 500); }
    const origin = request.headers.get('Origin'), headers = new Headers(response.headers);
    if (ALLOWED_ORIGINS.has(origin)) { headers.set('Access-Control-Allow-Origin', origin); headers.set('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS'); headers.set('Access-Control-Allow-Headers', 'Content-Type,Authorization'); headers.set('Access-Control-Max-Age', '600'); }
    headers.set('Vary', 'Origin'); headers.set('X-Content-Type-Options', 'nosniff'); headers.set('Referrer-Policy', 'no-referrer');
    return new Response(response.body, { status: response.status, headers });
  }
};
