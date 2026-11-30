// The $20 Registration Kit: payment check (Stripe) and kit access.
//   GET  /api/kit/config          -> { paymentLink }            (STRIPE_PAYMENT_LINK, a Cloudflare variable)
//   POST /api/kit/claim {session} -> { ok, token, email }       (after Stripe sends the buyer back)
//   GET  /api/kit/me?k=TOKEN      -> { ok, email }              (does this kit link work?)
// Needs the Cloudflare secret STRIPE_SECRET_KEY (a restricted key that can read Checkout Sessions).
// KV keys: "kit:<token>" -> kit record, "kitsession:<stripe session id>" -> token.
import { count } from './events.js';

const SITE = 'https://crownedmusic.com';
const PRICE_CENTS = 2000;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const TOKEN = /^[a-f0-9]{32}$/;
const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

export async function getKit(env, token) {
  if (!env.SUBMISSIONS || !TOKEN.test(String(token || ''))) return null;
  try { return JSON.parse((await env.SUBMISSIONS.get('kit:' + token)) || 'null'); } catch (e) { return null; }
}
export async function saveKit(env, token, kit) { await env.SUBMISSIONS.put('kit:' + token, JSON.stringify(kit)); }

async function stripeSession(env, id, fetchFn) {
  const r = await fetchFn('https://api.stripe.com/v1/checkout/sessions/' + encodeURIComponent(id), { headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY } });
  if (!r.ok) { console.error('stripe session lookup failed', r.status); return null; }
  return r.json();
}

function kitEmail(email, token) {
  const link = SITE + '/register.html?k=' + token;
  const text = `Thanks for getting the Crowned Registration Kit.

Your kit is here (bookmark it, this link is yours):
${link}

It walks you through every sign-up step by step, with your songs filled in. Most artists finish in under an hour.

We'll re-check your songs every month and email you when they get matched, or if a new release isn't registered.

Questions? Just reply to this email.

Crowned · ${SITE}`;
  const html = `<!doctype html><html><body style="margin:0;background:#101113;padding:24px 12px;font-family:Inter,Arial,sans-serif;color:#EDEDE8">
<div style="max-width:560px;margin:0 auto;background:#17181B;border:1px solid #2A2B2E;border-radius:16px;padding:28px">
<p style="margin:0 0 20px;font-size:22px;font-weight:700;color:#EDEDE8">crown<span style="color:#F2C14E">ed</span></p>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6">Thanks for getting the Registration Kit.</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.6">It walks you through every sign-up step by step, with your songs filled in. Most artists finish in under an hour.</p>
<p style="margin:0 0 24px"><a href="${link}" style="display:inline-block;background:#F2C14E;color:#101113;text-decoration:none;font-weight:700;font-size:16px;padding:14px 24px;border-radius:999px">Open my kit</a></p>
<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#B9BAB3">Bookmark that link, it's yours. We'll re-check your songs every month and email you when they get matched, or if a new release isn't registered. Questions? Just reply.</p>
<p style="margin:0;font-size:12px;color:#9A9B94">Crowned · <a href="${SITE}" style="color:#9A9B94">crownedmusic.com</a></p></div></body></html>`;
  return { from: 'Crowned <reports@crownedmusic.com>', to: [email], reply_to: 'jordanpetan05@gmail.com', subject: 'Your Crowned Registration Kit', html, text };
}

export async function sendEmail(env, msg, fetchFn = fetch) {
  if (!env.RESEND_API_KEY) return 'off';
  try {
    const r = await fetchFn('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(msg) });
    return r.ok ? 'sent' : 'failed: ' + r.status;
  } catch (e) { return 'failed: ' + String(e && e.message || e).slice(0, 80); }
}

export async function onRequest({ request, env }, fetchFn = fetch) {
  const url = new URL(request.url);
  const p = url.pathname;
  if (p === '/api/kit/config') return json(200, { paymentLink: env.STRIPE_PAYMENT_LINK || null, price: PRICE_CENTS / 100 });

  if (p === '/api/kit/me') {
    const kit = await getKit(env, url.searchParams.get('k'));
    return kit ? json(200, { ok: true, email: kit.email || '' }) : json(404, { ok: false });
  }

  if (p === '/api/kit/claim' && request.method === 'POST') {
    if (!env.STRIPE_SECRET_KEY || !env.SUBMISSIONS) return json(503, { ok: false, error: 'not_configured' });
    let session = '';
    try { session = String((await request.json()).session || ''); } catch (e) { /* ignore */ }
    if (!SESSION.test(session)) return json(400, { ok: false, error: 'bad_session' });
    // Already claimed? Return the same kit (refreshing the page is safe).
    const existing = await env.SUBMISSIONS.get('kitsession:' + session);
    if (existing) { const kit = await getKit(env, existing); return json(200, { ok: true, token: existing, email: (kit && kit.email) || '' }); }
    const s = await stripeSession(env, session, fetchFn);
    if (!s || s.payment_status !== 'paid' || !(s.amount_total >= PRICE_CENTS)) return json(402, { ok: false, error: 'not_paid' });
    const token = crypto.randomUUID().replace(/-/g, '');
    const email = (s.customer_details && s.customer_details.email) || s.customer_email || '';
    const kit = { email, created: new Date().toISOString(), session, amount: s.amount_total, livemode: !!s.livemode };
    await saveKit(env, token, kit);
    await env.SUBMISSIONS.put('kitsession:' + session, token);
    await count(env.SUBMISSIONS, 'kit_paid').catch(() => {});
    if (email) { kit.emailed = await sendEmail(env, kitEmail(email, token), fetchFn); await saveKit(env, token, kit); }
    return json(200, { ok: true, token, email });
  }
  return json(404, { error: 'not_found' });
}
