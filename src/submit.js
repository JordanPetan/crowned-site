import { count } from './events.js';
// POST /api/submit: saves a signup (free check or registration) to Cloudflare KV (binding: SUBMISSIONS).
// Works from plain HTML forms (redirects to /thanks.html) and from JavaScript (returns JSON).
const FORMS = {
  'free-check': ['artist', 'email', 'music_link', 'source'],
  'registration': ['legal_name', 'artist_name', 'email', 'pro', 'mlc', 'soundexchange', 'distributor', 'songs', 'source'],
  'help': ['artist', 'email', 'music_link', 'best_time', 'notes', 'source'], // $20 "register with us" call request
};
const MAX_LEN = { songs: 20000, notes: 2000, source: 120 };
const COUNTER = { 'registration': 'register_submit', 'help': 'help_request' };

async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  const fd = await request.formData();
  const o = {}; for (const [k, v] of fd.entries()) o[k] = typeof v === 'string' ? v : ''; return o;
}

export async function onRequestPost({ request, env }) {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const reply = (ok, status = ok ? 200 : 400) => wantsJson
    ? new Response(JSON.stringify({ ok }), { status, headers: { 'content-type': 'application/json' } })
    : Response.redirect(new URL(ok ? '/thanks.html' : '/#check', request.url).toString(), 303);

  let data;
  try { data = await readBody(request); } catch (e) { return reply(false); }
  const form = data['form-name'];
  if (!FORMS[form]) return reply(false);
  if (data['bot-field']) return reply(true); // honeypot: pretend it worked

  const entry = { form, received: new Date().toISOString() };
  for (const f of FORMS[form]) entry[f] = String(data[f] || '').slice(0, MAX_LEN[f] || 500).trim();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(entry.email)) return reply(false);

  if (!env.SUBMISSIONS) { console.error('SUBMISSIONS KV binding is missing'); return reply(false, 503); }
  const key = `${form}:${entry.received}:${crypto.randomUUID().slice(0, 8)}`;
  await env.SUBMISSIONS.put(key, JSON.stringify(entry));
  await count(env.SUBMISSIONS, COUNTER[form] || 'signup').catch(() => {});
  return reply(true);
}
