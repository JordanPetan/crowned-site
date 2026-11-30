// Emails a free-report requester the link to their report, through Resend (https://resend.com).
// Needs the Cloudflare secret RESEND_API_KEY and crownedmusic.com verified in Resend. Without the key it does nothing.
const SITE = 'https://crownedmusic.com';
const FROM = 'Crowned <reports@crownedmusic.com>';
const REPLY_TO = 'jordanpetan05@gmail.com';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function reportEmail(entry) {
  const link = SITE + '/report.html?link=' + encodeURIComponent(entry.music_link);
  const name = (entry.artist || '').trim();
  const hi = name ? `Hi ${name},` : 'Hi,';
  const text = `${hi}

Your free Crowned royalty report is ready:
${link}

What's inside:
1. The MLC: every song checked automatically, and which ones aren't registered.
2. ASCAP or BMI: what to look for, with direct links.
3. SoundExchange: where to search for money waiting under your artist name.
4. The AFM & SAG-AFTRA Fund: unclaimed money for players and singers.

The report updates every time you open it, so come back in 1 to 3 months to watch your songs get matched.

Crowned is free, and we never take a cut of your royalties.
Questions? Just reply to this email.

Crowned · ${SITE}
You're getting this because you asked for a free report on ${SITE}.`;

  const html = `<!doctype html><html><body style="margin:0;background:#101113;padding:24px 12px;font-family:Inter,Arial,sans-serif;color:#EDEDE8">
<div style="max-width:560px;margin:0 auto;background:#17181B;border:1px solid #2A2B2E;border-radius:16px;padding:28px">
<p style="margin:0 0 20px;font-size:22px;font-weight:700;letter-spacing:-.5px;color:#EDEDE8">crown<span style="color:#F2C14E">ed</span></p>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6">${esc(hi)}</p>
<p style="margin:0 0 20px;font-size:16px;line-height:1.6">Your free royalty report is ready.</p>
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;background:#F2C14E;color:#101113;text-decoration:none;font-weight:700;font-size:16px;padding:14px 24px;border-radius:999px">Open my report</a></p>
<p style="margin:0 0 8px;font-size:15px;font-weight:600">What's inside</p>
<ol style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.7;color:#B9BAB3">
<li><b style="color:#EDEDE8">The MLC:</b> every song checked automatically, and which ones aren't registered.</li>
<li><b style="color:#EDEDE8">ASCAP or BMI:</b> what to look for, with direct links.</li>
<li><b style="color:#EDEDE8">SoundExchange:</b> where to search for money under your artist name.</li>
<li><b style="color:#EDEDE8">AFM &amp; SAG-AFTRA Fund:</b> unclaimed money for players and singers.</li>
</ol>
<p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#B9BAB3">The report updates every time you open it, so come back in 1 to 3 months to watch your songs get matched. Crowned is free, and we never take a cut of your royalties. Questions? Just reply.</p>
<p style="margin:0;font-size:12px;line-height:1.6;color:#9A9B94">Crowned · <a href="${SITE}" style="color:#9A9B94">crownedmusic.com</a><br>You're getting this because you asked for a free report on crownedmusic.com.</p>
</div></body></html>`;

  return { from: FROM, to: [entry.email], reply_to: REPLY_TO, subject: name ? `${name}: your free royalty report` : 'Your free royalty report', html, text };
}

// Returns 'sent', 'off' (no key), or 'failed: reason'. Never throws.
export async function sendReportEmail(entry, env, fetchFn = fetch) {
  if (!env.RESEND_API_KEY) return 'off';
  try {
    const r = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify(reportEmail(entry)),
    });
    if (r.ok) return 'sent';
    const t = await r.text().catch(() => '');
    console.error('resend failed', r.status, t.slice(0, 200));
    return 'failed: ' + r.status + ' ' + t.replace(/re_[A-Za-z0-9_]+/g, '…').slice(0, 120);
  } catch (e) {
    console.error('resend error', e && e.message);
    return 'failed: ' + String(e && e.message || e).slice(0, 120);
  }
}
