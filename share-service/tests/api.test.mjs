import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker, { validateStory } from '../worker/index.js';
function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../drizzle/0000_sessions.sql', import.meta.url), 'utf8'));
  sql.exec(readFileSync(new URL('../drizzle/0001_rate_limits.sql', import.meta.url), 'utf8'));
  const wrap = (query, values = []) => ({ bind: (...args) => wrap(query, args), first: async () => sql.prepare(query).get(...values) || null, run: async () => sql.prepare(query).run(...values) });
  const objects = new Map();
  return { DB: { prepare: query => wrap(query), batch: stmts => Promise.all(stmts.map(s => s.run())) }, BUCKET: { put: async (k, v) => objects.set(k, v), get: async k => objects.has(k) ? { json: async () => JSON.parse(objects.get(k)) } : null, delete: async k => objects.delete(k) }, objects, sql };
}
const story = () => ({ name: '测试', title: '虚构测试故事', theme: 'sunset', highlights: [{ caption: '这一刻，值得记住。', image: '' }], privateScores: [1, 2, 3], rain: '绝不能上传的私密反思' });
const request = (path, { method = 'GET', token, body, origin = 'https://vanesacoding.github.io' } = {}) => new Request('https://stories.test' + path, { method, headers: { Origin: origin, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
const ctx = { waitUntil: promise => promise.catch(() => {}) };
async function create(env) {
  const intent = await worker.fetch(request('/api/session', { method: 'POST', body: {} }), env, ctx); assert.equal(intent.status, 200);
  const { token } = await intent.json(), ownerToken = crypto.randomUUID() + crypto.randomUUID();
  const res = await worker.fetch(request('/api/stories', { method: 'POST', token, body: { story: story(), ownerToken } }), env, ctx);
  assert.equal(res.status, 201); return { ...(await res.json()), ownerToken, uploadToken: token };
}
test('public create/read/revoke removes private fields and enforces ownership', async () => {
  const env = fixture(), r = await create(env);
  const get = await worker.fetch(request(`/api/stories/${r.id}`), env, ctx), value = await get.json();
  assert.equal(get.status, 200); assert.equal(get.headers.get('Cache-Control'), 'no-store');
  assert.equal(value.story.name, '测试'); assert.equal(value.ownerHash, undefined); assert.equal(value.story.privateScores, undefined); assert.equal(value.story.rain, undefined);
  const denied = await worker.fetch(request(`/api/stories/${r.id}`, { method: 'DELETE', token: crypto.randomUUID() + crypto.randomUUID() }), env, ctx); assert.equal(denied.status, 403);
  assert.equal((await worker.fetch(request(`/api/stories/${r.id}`), env, ctx)).status, 200);
  assert.equal((await worker.fetch(request(`/api/stories/${r.id}`, { method: 'DELETE', token: r.ownerToken }), env, ctx)).status, 200);
  assert.equal((await worker.fetch(request(`/api/stories/${r.id}`), env, ctx)).status, 404);
});
test('upload tokens are single-use and unsupported origins cannot publish', async () => {
  const env = fixture(), r = await create(env);
  assert.equal((await worker.fetch(request('/api/stories', { method: 'POST', token: r.uploadToken, body: { story: story(), ownerToken: r.ownerToken } }), env, ctx)).status, 401);
  const denied = await worker.fetch(request('/api/session', { method: 'POST', body: {}, origin: 'https://unrelated.test' }), env, ctx); assert.equal(denied.status, 403); assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
});
test('expired links become unavailable and their stored content is removed', async () => {
  const env = fixture(), r = await create(env), key = `stories/${r.id}`;
  const old = JSON.parse(env.objects.get(key)); old.expiresAt = 1; env.objects.set(key, JSON.stringify(old));
  assert.equal((await worker.fetch(request(`/api/stories/${r.id}`), env, ctx)).status, 410); assert.equal(env.objects.has(key), false);
});
test('anonymous publishing has a persistent rate cap', async () => {
  const env = fixture();
  for (let i = 0; i < 30; i++) assert.equal((await worker.fetch(request('/api/session', { method: 'POST', body: {} }), env, ctx)).status, 200);
  assert.equal((await worker.fetch(request('/api/session', { method: 'POST', body: {} }), env, ctx)).status, 429);
});
test('payload validation rejects active image formats, oversized captions and empty highlights', () => {
  const s = story(); s.highlights[0].image = 'data:image/svg+xml;base64,PHN2Zz4='; assert.throws(() => validateStory(s));
  s.highlights[0] = { caption: 'a'.repeat(101) }; assert.throws(() => validateStory(s));
  s.highlights[0] = { caption: '' }; assert.throws(() => validateStory(s));
});
