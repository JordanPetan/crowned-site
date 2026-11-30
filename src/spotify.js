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

// ---- Paged lookups for big catalogs ----
// Each call stays inside one visit's outside-request limit. The browser calls these
// in a loop (albums -> album tracks -> ISRCs), so a big catalog is split across visits.
export const MAX_IDS = 40; // ISRC lookups per call (one request each, plus the token)
const rest = p => p ? p.replace('https://api.spotify.com/v1', '') : null;

// Up to 3 pages (30 releases) per call, starting at `offset`.
export async function listAlbums(artistId, env, offset = 0, fetchFn = fetch) {
  const budget = { left: MAX_SUBREQUESTS - 1 };
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const artist = offset === 0 ? await api(fetchFn, token, `/artists/${artistId}`, false, budget) : { name: null };
  if (!artist) return null;
  const albums = [];
  let path = `/artists/${artistId}/albums?include_groups=album,single&limit=${PAGE}&offset=${offset}`;
  let next = null;
  for (let i = 0; path && i < MAX_ALBUM_PAGES; i++) {
    const page = await api(fetchFn, token, path, false, budget);
    if (!page) { path = null; break; }
    for (const al of page.items || []) albums.push({ id: al.id, name: al.name, release_date: dayDate(al.release_date, al.release_date_precision) });
    path = rest(page.next);
  }
  if (path) { const m = /[?&]offset=(\d+)/.exec(path); next = m ? Number(m[1]) : null; }
  return { artist: artist.name, albums, next };
}

// Track ids and names for up to 10 releases.
export async function albumTracks(albumIds, env, fetchFn = fetch) {
  const budget = { left: MAX_SUBREQUESTS - 1 };
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const tracks = [];
  for (const al of albumIds.slice(0, 10)) {
    let tpath = `/albums/${al}/tracks?limit=${PAGE}`;
    for (let j = 0; tpath && j < 5 && budget.left > 0; j++) {
      const t = await api(fetchFn, token, tpath, false, budget);
      for (const tr of (t && t.items) || []) tracks.push({ album: al, id: tr.id, name: tr.name });
      tpath = rest(t && t.next);
    }
  }
  return { tracks };
}

// Artist search by name (used to turn Apple Music links into a Spotify artist). Exact name matches only.
const norm = s => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
export async function searchArtist(name, env, fetchFn = fetch) {
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const d = await api(fetchFn, token, `/search?type=artist&limit=10&q=${encodeURIComponent(String(name).slice(0, 100))}`, false, null);
  const items = (d && d.artists && d.artists.items) || [];
  const exact = items.filter(a => norm(a.name) === norm(name));
  // Keep Spotify's own ranking, plus follower counts when Spotify provides them, so the browser can pick the main profile.
  return { matches: exact.map(a => ({ id: a.id, name: a.name, followers: (a.followers && a.followers.total) || 0 })) };
}

// ISRC codes for up to MAX_IDS tracks.
export async function trackIsrcs(trackIds, env, fetchFn = fetch) {
  const budget = { left: MAX_SUBREQUESTS - 1 };
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const ids = trackIds.slice(0, MAX_IDS); const out = []; let i = 0;
  async function worker() {
    while (i < ids.length) {
      const id = ids[i++];
      const full = await api(fetchFn, token, `/tracks/${id}`, false, budget);
      const isrc = full && full.external_ids && full.external_ids.isrc;
      out.push({ id, isrc: isrc ? isrc.toUpperCase() : null });
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { tracks: out };
}
