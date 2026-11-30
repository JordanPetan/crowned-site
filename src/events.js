// POST /api/event {"name": "..."}: counts key moments in the funnel, per day, in KV (key "stats:YYYY-MM-DD").
// No cookies, no IPs, no personal data: just daily totals, shown on /admin.
export const EVENTS = [
  'home_view', 'hero_check', 'check_view', 'check_run', 'check_found_issues', 'check_all_clear', 'check_not_found',
  'report_request', 'register_click', 'register_view', 'register_submit', 'how_view', 'share_click', 'signup',
  'report_view', 'kit_view', 'kit_buy_click', 'kit_paid',
];

export const statsKey = (d = new Date()) => 'stats:' + d.toISOString().slice(0, 10);

export async function count(store, name) {
  if (!store || !EVENTS.includes(name)) return false;
  const key = statsKey();
  let day = {};
  try { day = JSON.parse((await store.get(key)) || '{}'); } catch (e) { day = {}; }
  day[name] = (day[name] || 0) + 1;
  await store.put(key, JSON.stringify(day), { expirationTtl: 60 * 60 * 24 * 400 });
  return true;
}

export async function onRequestPost({ request, env }) {
  let name = '';
  try { name = String((await request.json()).name || ''); } catch (e) { /* ignore */ }
  const ok = await count(env.SUBMISSIONS, name).catch(() => false);
  return new Response(null, { status: ok ? 204 : 400 });
}

export async function recentStats(store, days = 14) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.now() - i * 864e5);
    let v = {};
    try { v = JSON.parse((await store.get(statsKey(d))) || '{}'); } catch (e) { v = {}; }
    out.push({ date: d.toISOString().slice(0, 10), ...v });
  }
  return out;
}
