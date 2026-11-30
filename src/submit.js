import { count } from './events.js';
import { sendReportEmail } from './email.js';
import { getKit, saveKit } from './kit.js';
// POST /api/submit: saves a signup (free check or registration) to Cloudflare KV (binding: SUBMISSIONS).
// Works from plain HTML forms (redirects to /thanks.html) and from JavaScript (returns JSON).
const FORMS = {
  'free-check': ['artist', 'email', 'music_link', 'source'],
  'registration': ['legal_name', 'artist_name', 'email', 'pro', 'mlc', 'soundexchange', 'distributor', 'songs', 'source', 'link', 'kit'],
};
const MAX_LEN = { songs: 20000, source: 120 };

async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return await request.json();
  const fd = await request.formData();
  const o = {}; for (const [k, v] of fd.entries()) o[k] = typeof v === 'string' ? v : ''; return o;
}

export async function onRequestPost({ request, env }) {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  let next = '/thanks.html'; // plain-form success page; free-check requests go straight to their report
  let emailed; // free-check only: 'sent', 'off' or 'failed: ...'
  const reply = (ok, status = ok ? 200 : 400) => wantsJson
    ? new Response(JSON.stringify(emailed === undefined ? { ok } : { ok, emailed }), { status, headers: { 'content-type': 'application/json' } })
    : Response.redirect(new URL(ok ? next : '/#check', request.url).toString(), 303);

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
  await count(env.SUBMISSIONS, form === 'registration' ? 'register_submit' : 'signup').catch(() => {});
  // Kit buyers: remember their artist link so the monthly re-check knows what to look at.
  if (form === 'registration' && entry.kit) {
    const kitRec = await getKit(env, entry.kit);
    if (kitRec) {
      if (/^https?:\/\//.test(entry.link)) kitRec.link = entry.link;
      kitRec.artist = entry.artist_name || kitRec.artist; kitRec.email = kitRec.email || entry.email;
      await saveKit(env, entry.kit, kitRec).catch(() => {});
    }
  }
  if (form === 'free-check' && /^https?:\/\//.test(entry.music_link)) {
    next = '/report.html?link=' + encodeURIComponent(entry.music_link);
    emailed = await sendReportEmail(entry, env);
    if (emailed !== 'off') await env.SUBMISSIONS.put(key, JSON.stringify({ ...entry, emailed })).catch(() => {});
  }
  return reply(true);
}
