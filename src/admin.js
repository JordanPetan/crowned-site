import { recentStats } from './events.js';
// /admin: private list of signups. Protected by the ADMIN_PASSWORD setting (any username).
// Ready-made progress emails, so artists see progress long before the first payment.
function updates(d, origin) {
  const name = (d.artist || d.artist_name || '').trim() || 'there';
  const sign = '\n\nJordan\nCrowned';
  const mk = (label, subject, body) => ({ label, href: `mailto:${d.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`Hi ${name},\n\n${body}${sign}`)}` });
  return [
    mk('Registered', 'Your songs are registered', 'Good news: your accounts are set up and your songs are registered. Next, each organization reviews and approves your account, usually within a few weeks. I\u2019ll let you know as each one comes through.'),
    mk('Approved', 'Your accounts are approved', 'Your accounts are approved. Now your songs get matched to your recordings, which usually takes 1 to 3 months. You can watch them turn green by re-running your check: ' + origin + '/check.html#history'),
    mk('Matched', 'Your songs are matched', 'Your songs are now matched, so money can reach you. First payments usually arrive within a few months, often with back pay. Make sure your bank details and tax form are in each account so nothing gets held.'),
    mk('Check-in', 'Quick check-in on your royalties', 'Just checking in. Everything is moving along. Royalties take a few months for everyone, even the biggest artists. Reply anytime if you have questions.'),
  ];
}
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function authorized(request, env) {
  if (!env.ADMIN_PASSWORD) return false;
  const h = request.headers.get('authorization') || '';
  if (!h.startsWith('Basic ')) return false;
  try { const pass = atob(h.slice(6)).split(':').slice(1).join(':'); return pass === env.ADMIN_PASSWORD; } catch (e) { return false; }
}
const denied = env => new Response(env.ADMIN_PASSWORD ? 'Sign in to see signups.' : 'Set ADMIN_PASSWORD in Cloudflare to turn on this page.', {
  status: 401, headers: { 'www-authenticate': 'Basic realm="Crowned signups", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8' } });

export async function onRequest({ request, env }) {
  if (!authorized(request, env)) return denied(env);
  const store = env.SUBMISSIONS;
  if (!store) return new Response('The SUBMISSIONS storage is not connected yet.', { status: 503 });

  const url = new URL(request.url);
  if (request.method === 'POST') { // delete one entry (privacy requests)
    const fd = await request.formData(); const key = fd.get('delete');
    if (key) await store.delete(String(key));
    return Response.redirect(url.origin + '/admin', 303);
  }

  const keys = []; let cursor;
  do { const page = await store.list({ cursor, limit: 1000 }); keys.push(...page.keys); cursor = page.list_complete ? null : page.cursor; } while (cursor && keys.length < 2000);
  const kitsSold = keys.filter(k => k.name.startsWith('kit:')).length;
  keys.splice(0, keys.length, ...keys.filter(k => !k.name.startsWith('stats:') && !k.name.startsWith('kit')));
  keys.sort((a, b) => (a.name < b.name ? 1 : -1)); // keys contain the date; newest first
  const shown = keys.slice(0, 300);
  const rows = await Promise.all(shown.map(async k => ({ key: k.name, data: JSON.parse((await store.get(k.name)) || '{}') })));

  if (url.searchParams.get('format') === 'csv') {
    const cols = ['received', 'form', 'artist', 'artist_name', 'legal_name', 'email', 'music_link', 'distributor', 'pro', 'mlc', 'soundexchange', 'songs', 'source'];
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = [cols.join(',')].concat(rows.map(r => cols.map(c => q(r.data[c])).join(','))).join('\n');
    return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="crowned-signups.csv"' } });
  }

  const card = r => {
    const d = r.data, name = d.artist || d.artist_name || '(no name)';
    const when = new Date(d.received).toLocaleString('en-US', { timeZone: 'America/Chicago', dateStyle: 'medium', timeStyle: 'short' });
    const details = d.form === 'registration'
      ? `<div>Legal name: ${esc(d.legal_name)}</div><div>Distributor: ${esc(d.distributor || 'not given')}</div><div>ASCAP/BMI: ${esc(d.pro)} · MLC: ${esc(d.mlc)} · SoundExchange: ${esc(d.soundexchange)}</div><pre>${esc(d.songs)}</pre>`
      : `${d.source ? `<div class="dim">Came from: ${esc(d.source)}</div>` : ''}<div>Music: ${d.music_link ? `<a href="${esc(d.music_link)}" target="_blank" rel="noopener">${esc(d.music_link)}</a>` : ''}</div>${d.music_link ? `<div><a href="/report.html?link=${encodeURIComponent(d.music_link)}" target="_blank" rel="noopener">Open their report</a>${d.emailed ? ` <span class="dim">· Report email: ${esc(d.emailed)}</span>` : ''}</div>` : ''}`;
    return `<div class="c"><div class="top"><b>${esc(name)}</b><span class="tag ${d.form === 'registration' ? 'reg' : ''}">${d.form === 'registration' ? 'Registration' : 'Free check'}</span></div>
      <div class="dim">${esc(when)} · <a href="mailto:${esc(d.email)}">${esc(d.email)}</a></div>${details}
      <div class="upd">Send update: ${updates(d, url.origin).map(u => `<a href="${esc(u.href)}">${esc(u.label)}</a>`).join(' ')}</div>
      <form method="post" onsubmit="return confirm('Delete this signup for good?')"><input type="hidden" name="delete" value="${esc(r.key)}"><button>Delete</button></form></div>`;
  };
  const stats = await recentStats(store, 14);
  const sum = k => stats.reduce((n, d) => n + (d[k] || 0), 0);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '\u2013');
  const funnel = [
    ['Homepage visits', 'home_view'], ['Instant check page visits', 'check_view'], ['Checks run', 'check_run'],
    ['Checks that found issues', 'check_found_issues'], ['Free report requests (from check)', 'report_request'], ['Full reports opened', 'report_view'],
    ['Kit page views (not bought yet)', 'kit_view'], ['Clicked "Get the kit"', 'kit_buy_click'], ['Kits sold', 'kit_paid'],
    ['Clicked "Register"', 'register_click'], ['Free check signups (all forms)', 'signup'], ['Registration forms sent', 'register_submit'],
    ['Shares', 'share_click'],
  ];
  const statsHtml = `<div class="c"><b>Last 14 days</b><table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:14px">${funnel.map(([label, k]) => `<tr><td style="padding:4px 0;color:#B9BAB3">${label}</td><td style="text-align:right;font-weight:600">${sum(k)}</td></tr>`).join('')}</table>
    <div class="dim" style="margin-top:8px">Visit \u2192 check: ${pct(sum('check_run'), sum('home_view') + sum('check_view'))} \u00b7 Check \u2192 report request: ${pct(sum('report_request'), sum('check_run'))} \u00b7 Visit \u2192 signup: ${pct(sum('signup'), sum('home_view'))}</div></div>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Signups | Crowned</title>
<style>body{margin:0;background:#101113;color:#EDEDE8;font-family:Inter,system-ui,sans-serif}.w{max-width:760px;margin:0 auto;padding:24px}a{color:#F2C14E}
.c{background:#17181B;border:1px solid #2A2B2E;border-radius:14px;padding:16px;margin-top:12px;line-height:1.6;font-size:15px}.top{display:flex;justify-content:space-between;gap:8px;align-items:center}
.dim{color:#9A9B94;font-size:14px}.tag{font-size:12px;font-weight:600;padding:3px 10px;border-radius:99px;background:#2A2B2E}.tag.reg{background:#F2C14E;color:#101113}
.upd{margin-top:10px;font-size:13px;color:#9A9B94}.upd a{margin-right:10px}pre{white-space:pre-wrap;background:#101113;border:1px solid #2A2B2E;border-radius:10px;padding:10px;font-size:13px}button{font:inherit;font-size:13px;color:#9A9B94;background:none;border:1px solid #3A3B3F;border-radius:99px;padding:5px 12px;margin-top:10px;cursor:pointer}</style></head>
<body><div class="w"><h1 style="margin:8px 0 4px">Signups</h1><p class="dim">${keys.length} total${keys.length > shown.length ? `, showing newest ${shown.length}` : ''} · Registration Kits sold: ${kitsSold} ·<a href="/admin?format=csv">Download spreadsheet (CSV)</a></p>
${statsHtml}
${rows.length ? rows.map(card).join('') : '<p class="dim">No signups yet. They’ll show up here.</p>'}</div></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
