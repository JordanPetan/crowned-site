import test from 'node:test'; import assert from 'node:assert';
import { onRequestPost as submit } from '../src/submit.js';
import { onRequest as admin } from '../src/admin.js';
import { onRequest as proxy } from '../src/credits-proxy.js';
import { reportEmail, sendReportEmail } from '../src/email.js';
import { onRequest as kitApi } from '../src/kit.js';
import { summarize, changes } from '../src/monitor.js';

test('kit: unlocks only after Stripe says paid, and only once', async () => {
  const m = new Map(), store = { m, put: async (k, v) => m.set(k, v), get: async k => m.get(k) ?? null, delete: async k => m.delete(k), list: async () => ({ keys: [...m.keys()].map(name => ({ name })), list_complete: true }) };
  const env = { SUBMISSIONS: store, STRIPE_SECRET_KEY: 'rk_test', STRIPE_PAYMENT_LINK: 'https://buy.stripe.com/x' };
  const req = (path, body) => new Request('https://site.test' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  assert.equal((await (await kitApi({ request: req('/api/kit/config'), env })).json()).paymentLink, 'https://buy.stripe.com/x');
  assert.equal((await kitApi({ request: req('/api/kit/claim', { session: 'nope' }), env })).status, 400);
  const unpaid = async () => ({ ok: true, json: async () => ({ payment_status: 'unpaid', amount_total: 2000 }) });
  assert.equal((await kitApi({ request: req('/api/kit/claim', { session: 'cs_test_abcdefghijkl' }), env }, unpaid)).status, 402);
  let calls = 0; const paid = async () => { calls++; return { ok: true, json: async () => ({ payment_status: 'paid', amount_total: 2000, customer_details: { email: 'a@b.com' } }) }; };
  const r1 = await (await kitApi({ request: req('/api/kit/claim', { session: 'cs_test_abcdefghijkl' }), env }, paid)).json();
  assert.ok(r1.ok && /^[a-f0-9]{32}$/.test(r1.token)); assert.equal(r1.email, 'a@b.com');
  const r2 = await (await kitApi({ request: req('/api/kit/claim', { session: 'cs_test_abcdefghijkl' }), env }, paid)).json();
  assert.equal(r2.token, r1.token); assert.equal(calls, 1); // second claim reuses the kit without asking Stripe again
  assert.equal((await kitApi({ request: req('/api/kit/me?k=' + r1.token), env })).status, 200);
  assert.equal((await kitApi({ request: req('/api/kit/me?k=' + 'f'.repeat(32)), env })).status, 404);
});

test('monitor: reports newly registered and newly missing songs', () => {
  const a = summarize([{ status: 'unmatched', isrc: 'A' }, { status: 'unmatched', isrc: 'B' }, { status: 'ok', isrc: 'C' }]);
  const b = summarize([{ status: 'ok', isrc: 'A' }, { status: 'unmatched', isrc: 'B' }, { status: 'unmatched', isrc: 'D' }]);
  assert.deepEqual(changes(null, a), []);
  const lines = changes(a, b);
  assert.match(lines[0], /1 song is now registered/); assert.match(lines[1], /1 song not found/);
  assert.deepEqual(changes(b, b), []);
});

test('report email: link, escaping, and send paths', async () => {
  const e = reportEmail({ artist: 'Jane <b>', email: 'j@x.com', music_link: 'https://open.spotify.com/artist/abc' });
  assert.deepEqual(e.to, ['j@x.com']);
  assert.match(e.text, /crownedmusic\.com\/report\.html\?link=https%3A%2F%2Fopen\.spotify\.com%2Fartist%2Fabc/);
  assert.ok(!e.html.includes('<b>Jane') && e.html.includes('Jane &lt;b&gt;'));
  assert.equal(await sendReportEmail({ email: 'j@x.com', music_link: 'https://x' }, {}), 'off');
  let sent; const ok = await sendReportEmail({ email: 'j@x.com', music_link: 'https://x' }, { RESEND_API_KEY: 'k' }, async (u, o) => { sent = { u, o }; return { ok: true }; });
  assert.equal(ok, 'sent'); assert.equal(sent.u, 'https://api.resend.com/emails'); assert.equal(sent.o.headers.authorization, 'Bearer k');
  const bad = await sendReportEmail({ email: 'j@x.com', music_link: 'https://x' }, { RESEND_API_KEY: 'k' }, async () => ({ ok: false, status: 403, text: async () => 'domain not verified' }));
  assert.match(bad, /^failed: 403/);
});

const signups = store => [...store.m.keys()].filter(k => !k.startsWith('stats:'));
function kv() { const m = new Map(); return { m,
  put: async (k, v) => m.set(k, v), get: async k => m.get(k) ?? null, delete: async k => m.delete(k),
  list: async () => ({ keys: [...m.keys()].map(name => ({ name })), list_complete: true }) }; }
const form = (o, accept) => new Request('https://site.test/api/submit', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', ...(accept ? { accept } : {}) }, body: new URLSearchParams(o).toString() });

test('free-check form saves and redirects to the report', async () => {
  const store = kv();
  const r = await submit({ request: form({ 'form-name': 'free-check', artist: 'Janey', email: 'j@x.com', music_link: 'https://open.spotify.com/artist/x', extra: 'ignored' }), env: { SUBMISSIONS: store } });
  assert.equal(r.status, 303); assert.equal(r.headers.get('location'), 'https://site.test/report.html?link=' + encodeURIComponent('https://open.spotify.com/artist/x'));
  const saved = JSON.parse(store.m.get(signups(store)[0]));
  assert.equal(saved.artist, 'Janey'); assert.equal(saved.extra, undefined);
});
test('registration via JS gets JSON; honeypot and bad email handled', async () => {
  const store = kv();
  const ok = await submit({ request: form({ 'form-name': 'registration', legal_name: 'Jane', artist_name: 'Janey', email: 'j@x.com', songs: '1. Song' }, 'application/json'), env: { SUBMISSIONS: store } });
  assert.deepEqual(await ok.json(), { ok: true });
  const bot = await submit({ request: form({ 'form-name': 'free-check', email: 'b@x.com', 'bot-field': 'spam' }, 'application/json'), env: { SUBMISSIONS: store } });
  assert.deepEqual(await bot.json(), { ok: true });
  const bad = await submit({ request: form({ 'form-name': 'free-check', email: 'nope' }, 'application/json'), env: { SUBMISSIONS: store } });
  assert.equal(bad.status, 400);
  const unknown = await submit({ request: form({ 'form-name': 'other', email: 'j@x.com' }, 'application/json'), env: { SUBMISSIONS: store } });
  assert.equal(unknown.status, 400);
  assert.equal(signups(store).length, 1);
  assert.equal(JSON.parse(store.m.get([...store.m.keys()].find(k => k.startsWith('stats:')))).register_submit, 1);
});
test('missing storage reports failure instead of losing signups silently', async () => {
  const r = await submit({ request: form({ 'form-name': 'free-check', email: 'j@x.com' }, 'application/json'), env: {} });
  assert.equal(r.status, 503);
});
test('admin requires the password, lists, exports, deletes', async () => {
  const store = kv(); const env = { SUBMISSIONS: store, ADMIN_PASSWORD: 'pw' };
  await submit({ request: form({ 'form-name': 'free-check', artist: 'Janey <b>', email: 'j@x.com' }), env });
  assert.equal((await admin({ request: new Request('https://site.test/admin'), env })).status, 401);
  assert.equal((await admin({ request: new Request('https://site.test/admin', { headers: { authorization: 'Basic ' + btoa('me:wrong') } }), env })).status, 401);
  const auth = { authorization: 'Basic ' + btoa('me:pw') };
  const page = await (await admin({ request: new Request('https://site.test/admin', { headers: auth }), env })).text();
  assert.match(page, /Janey &lt;b&gt;/); assert.match(page, /1 total/); assert.match(page, /Send update/); assert.match(page, /subject=Your%20songs%20are%20registered/);
  const csv = await (await admin({ request: new Request('https://site.test/admin?format=csv', { headers: auth }), env })).text();
  assert.match(csv, /"Janey <b>"/);
  const key = signups(store)[0];
  const del = await admin({ request: new Request('https://site.test/admin', { method: 'POST', headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' }, body: 'delete=' + encodeURIComponent(key) }), env });
  assert.equal(del.status, 303); assert.equal(signups(store).length, 0);
  assert.equal((await admin({ request: new Request('https://site.test/admin'), env: { SUBMISSIONS: store } })).status, 401); // no password set = locked
});
test('credits proxy only forwards allowed paths', async () => {
  const calls = []; const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push([url, init.method]); return new Response('{"ok":1}', { status: 200, headers: { 'content-type': 'application/json' } }); };
  try {
    const r = await proxy({ request: new Request('https://site.test/api/credits/artist/1dfeR4HaWDbWqFHLkxsg1d?limit=10&offset=0'), params: { path: ['artist', '1dfeR4HaWDbWqFHLkxsg1d'] } });
    assert.equal(r.status, 200); assert.equal(calls[0][0], 'https://api.credits.fm/v1/artist/1dfeR4HaWDbWqFHLkxsg1d?limit=10&offset=0');
    const b = await proxy({ request: new Request('https://site.test/api/credits/batch', { method: 'POST', body: '{"isrcs":[]}' }), params: { path: ['batch'] } });
    assert.equal(b.status, 200); assert.equal(calls[1][1], 'POST');
    const no = await proxy({ request: new Request('https://site.test/api/credits/admin/secret'), params: { path: ['admin', 'secret'] } });
    assert.equal(no.status, 404); assert.equal(calls.length, 2);
  } finally { globalThis.fetch = orig; }
});

import worker from '../src/worker.js';
test('worker routes api paths and falls back to static files', async () => {
  const assets = { fetch: async req => new Response('asset:' + new URL(req.url).pathname) };
  const env = { ASSETS: assets };
  assert.equal(await (await worker.fetch(new Request('https://s.test/check.html'), env)).text(), 'asset:/check.html');
  assert.equal((await worker.fetch(new Request('https://s.test/api/spotify-artist?id=bad'), env)).status, 400);
  assert.equal((await worker.fetch(new Request('https://s.test/api/nope'), env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://s.test/admin'), env)).status, 401);
  const r = await worker.fetch(new Request('https://s.test/api/submit', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }, body: 'form-name=free-check&email=j@x.com' }), env);
  assert.equal(r.status, 503); // no storage in this test env
});

import { onRequestPost as event, EVENTS } from '../src/events.js';
test('event counter: known names counted per day, unknown rejected, stats hidden from signups', async () => {
  const store = kv(); const env = { SUBMISSIONS: store, ADMIN_PASSWORD: 'pw' };
  const post = name => event({ request: new Request('https://site.test/api/event', { method: 'POST', body: JSON.stringify({ name }) }), env });
  assert.equal((await post('check_run')).status, 204);
  assert.equal((await post('check_run')).status, 204);
  assert.equal((await post('evil')).status, 400);
  const day = JSON.parse([...store.m.values()][0]);
  assert.equal(day.check_run, 2); assert.ok(EVENTS.includes('signup'));
  const page = await (await admin({ request: new Request('https://site.test/admin', { headers: { authorization: 'Basic ' + btoa('me:pw') } }), env })).text();
  assert.match(page, /0 total/); assert.match(page, /Checks run<\/td><td[^>]*>2</);
});
