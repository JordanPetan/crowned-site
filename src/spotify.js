// Looks up an artist's tracks and ISRCs from the Spotify Web API (client credentials).
// Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET set in the Cloudflare Pages project settings.
const MAX_TRACKS = 60;
const MAX_ALBUM_PAGES = 3;
const PAGE = 10;          // Spotify's development-mode page size limit
const TIME_BUDGET_MS = 8000; // stay under the function timeout
const CONCURRENCY = 2;
const MAX_SUBREQUESTS = 45; // Cloudflare's free plan allows 50 outside requests per visit
let cached = { token: null, exp: 0 };

// Only full dates (YYYY-MM-DD); a year alone would be a guess.
export const dayDate = (d, precision) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && (!precision || precision === 'day')) ? d : null;


async function getToken(fetchFn, id, secret) {
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const r = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded',
      authorization: 'Basic ' + btoa(id + ':' + secret) },
    body: 'grant_type=client_credentials' });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('token_' + r.status + ' ' + t.slice(0, 200)), { code: 502 }); }
  const d = await r.json();
  cached = { token: d.access_token, exp: Date.now() + (d.expires_in - 60) * 1000 };
  return cached.token;
}

async function api(fetchFn, token, path, retried, budget) {
  if (budget) { if (budget.left <= 0) return null; budget.left--; }
  const r = await fetchFn('https://api.spotify.com/v1' + path, { headers: { authorization: 'Bearer ' + token } });
  if (r.status === 429 && !retried) {
    const wait = Math.min(Number(r.headers.get('retry-after') || 2), 5) * 1000;
    await new Promise(res => setTimeout(res, wait));
    return api(fetchFn, token, path, true, budget);
  }
  if (r.status === 404) return null;
  if (r.status === 429) throw Object.assign(new Error('rate_limited'), { code: 429 });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('spotify_' + r.status + ' ' + path.split('?')[0] + ' ' + t.slice(0, 200)), { code: 502 }); }
  return r.json();
}

export async function lookupArtist(artistId, env, fetchFn = fetch) {
  const budget = { left: MAX_SUBREQUESTS - 1 }; // one for the token
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const artist = await api(fetchFn, token, `/artists/${artistId}`, false, budget);
  if (!artist) return null;
  const albums = [];
  const started = Date.now();
  const outOfTime = () => Date.now() - started > TIME_BUDGET_MS || budget.left <= 0;
  let path = `/artists/${artistId}/albums?include_groups=album,single&limit=${PAGE}`;
  for (let i = 0; path && i < MAX_ALBUM_PAGES && !outOfTime(); i++) {
    const page = await api(fetchFn, token, path, false, budget);
    if (!page) break;
    albums.push(...(page.items || []));
    path = page.next ? page.next.replace('https://api.spotify.com/v1', '') : null;
  }
  const trackRefs = [];
  for (const al of albums) {
    if (trackRefs.length >= MAX_TRACKS || outOfTime() || trackRefs.length >= budget.left - 1) break; // save requests for the ISRC lookups
    let tpath = `/albums/${al.id}/tracks?limit=${PAGE}`;
    for (let j = 0; tpath && j < 5 && trackRefs.length < MAX_TRACKS; j++) {
      const t = await api(fetchFn, token, tpath, false, budget);
      for (const tr of (t && t.items) || []) {
        if (trackRefs.length >= MAX_TRACKS) break;
        trackRefs.push({ id: tr.id, name: tr.name, album_name: al.name, release_date: dayDate(al.release_date, al.release_date_precision) });
      }
      tpath = t && t.next ? t.next.replace('https://api.spotify.com/v1', '') : null;
    }
  }
  const out = []; const seen = new Set(); let i = 0;
  async function worker() {
    while (i < trackRefs.length && !outOfTime()) {
      const ref = trackRefs[i++];
      const full = await api(fetchFn, token, `/tracks/${ref.id}`, false, budget);
      const isrc = full && full.external_ids && full.external_ids.isrc && full.external_ids.isrc.toUpperCase();
      if (isrc && !seen.has(isrc)) { seen.add(isrc); out.push({ name: ref.name, isrc, album_name: ref.album_name, release_date: ref.release_date }); }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { artist: artist.name, tracks: out };
}
