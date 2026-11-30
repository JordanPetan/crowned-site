// Monthly re-checks for Registration Kit buyers (runs daily on a Cloudflare cron; a few kits per run).
// Each kit with an artist link is re-checked about every 30 days, and the buyer gets an email
// when songs get newly matched or new songs show up unregistered.
import Checker from '../public/checker.js';
import { saveKit, sendEmail } from './kit.js';

const SITE = 'https://crownedmusic.com';
const DAY = 864e5;
const PER_RUN = 3; // each check is ~12 outside requests; Cloudflare allows 50 per run on the free plan

export function summarize(rows) {
  const c = { unmatched: 0, no_publisher: 0, ok: 0 }, missing = [];
  for (const r of rows) { c[r.status] = (c[r.status] || 0) + 1; if (r.status === 'unmatched') missing.push(r.isrc); }
  return { counts: c, missing };
}

// What changed since last month, in plain words (empty if nothing worth an email).
export function changes(prev, now) {
  if (!prev) return [];
  const out = [], before = new Set(prev.missing || []), after = new Set(now.missing);
  const fixed = [...before].filter(x => !after.has(x)).length;
  const fresh = [...after].filter(x => !before.has(x)).length;
  if (fixed) out.push(`${fixed} song${fixed > 1 ? 's are' : ' is'} now registered at The MLC`);
  if (fresh) out.push(`${fresh} song${fresh > 1 ? 's' : ''} not found at The MLC yet (new releases need registering too)`);
  return out;
}

function updateEmail(kit, artist, lines, token) {
  const kitLink = SITE + '/register.html?k=' + token, report = SITE + '/report.html?link=' + encodeURIComponent(kit.link);
  const text = `Your monthly Crowned check for ${artist}:\n\n- ${lines.join('\n- ')}\n\nSee every song: ${report}\nYour kit: ${kitLink}\n\nCrowned · ${SITE}\nYou're getting this because you bought the Crowned Registration Kit.`;
  const html = `<!doctype html><html><body style="margin:0;background:#101113;padding:24px 12px;font-family:Inter,Arial,sans-serif;color:#EDEDE8"><div style="max-width:560px;margin:0 auto;background:#17181B;border:1px solid #2A2B2E;border-radius:16px;padding:28px">
<p style="margin:0 0 20px;font-size:22px;font-weight:700">crown<span style="color:#F2C14E">ed</span></p>
<p style="margin:0 0 12px;font-size:16px;line-height:1.6">Your monthly check for <b>${artist.replace(/[<>&"]/g, '')}</b>:</p>
<ul style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.7;color:#B9BAB3">${lines.map(l => `<li>${l}</li>`).join('')}</ul>
<p style="margin:0 0 12px"><a href="${report}" style="display:inline-block;background:#F2C14E;color:#101113;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:999px">See every song</a></p>
<p style="margin:0 0 20px;font-size:14px"><a href="${kitLink}" style="color:#F2C14E">Open your kit</a></p>
<p style="margin:0;font-size:12px;color:#9A9B94">Crowned · crownedmusic.com · You're getting this because you bought the Crowned Registration Kit.</p></div></body></html>`;
  return { from: 'Crowned <reports@crownedmusic.com>', to: [kit.email], reply_to: 'jordanpetan05@gmail.com', subject: `${artist}: your monthly royalty check`, html, text };
}

export async function runMonitor(env, fetchFn = fetch, now = Date.now()) {
  if (!env.SUBMISSIONS) return { checked: 0 };
  const keys = []; let cursor;
  do { const page = await env.SUBMISSIONS.list({ prefix: 'kit:', cursor, limit: 1000 }); keys.push(...page.keys); cursor = page.list_complete ? null : page.cursor; } while (cursor);
  const keyed = (u, o = {}) => fetchFn(u, env.CREDITS_API_KEY ? { ...o, headers: { ...(o.headers || {}), 'x-api-key': env.CREDITS_API_KEY } } : o);
  let checked = 0;
  for (const k of keys) {
    if (checked >= PER_RUN) break;
    let kit; try { kit = JSON.parse((await env.SUBMISSIONS.get(k.name)) || 'null'); } catch (e) { kit = null; }
    if (!kit || !kit.link || !kit.email) continue;
    if (kit.lastCheck && now - Date.parse(kit.lastCheck) < 30 * DAY) continue;
    checked++;
    const token = k.name.slice(4);
    try {
      const res = await Checker.runCheck(kit.link, keyed);
      const snap = summarize(res.rows);
      const lines = changes(kit.lastSnap, snap);
      kit.lastCheck = new Date(now).toISOString(); kit.lastSnap = snap;
      if (lines.length) kit.lastEmail = await sendEmail(env, updateEmail(kit, res.artist || kit.artist || 'your music', lines, token), fetchFn);
      await saveKit(env, token, kit);
    } catch (e) {
      console.error('monitor check failed', token.slice(0, 6), e && e.message);
      kit.lastCheck = new Date(now).toISOString(); await saveKit(env, token, kit); // try again next month
    }
  }
  return { checked };
}
