// Looks up an artist's tracks and ISRCs from the Spotify Web API (client credentials).
// Needs SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET set in Netlify environment variables.
const MAX_TRACKS = 60;
const MAX_ALBUM_PAGES = 10;
const PAGE = 10;          // Spotify's development-mode page size limit
const TIME_BUDGET_MS = 8000; // stay under the function timeout
const CONCURRENCY = 2;
let cached = { token: null, exp: 0 };

// Only full dates (YYYY-MM-DD); a year alone would be a guess.
export const dayDate = (d, precision) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && (!precision || precision === 'day')) ? d : null;

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...extra } });

async function getToken(fetchFn, id, secret) {
  if (cached.token && Date.now() < cached.exp) return cached.token;
  const r = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded',
      authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') },
    body: 'grant_type=client_credentials' });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('token_' + r.status + ' ' + t.slice(0, 200)), { code: 502 }); }
  const d = await r.json();
  cached = { token: d.access_token, exp: Date.now() + (d.expires_in - 60) * 1000 };
  return cached.token;
}

async function api(fetchFn, token, path, retried) {
  const r = await fetchFn('https://api.spotify.com/v1' + path, { headers: { authorization: 'Bearer ' + token } });
  if (r.status === 429 && !retried) {
    const wait = Math.min(Number(r.headers.get('retry-after') || 2), 5) * 1000;
    await new Promise(res => setTimeout(res, wait));
    return api(fetchFn, token, path, true);
  }
  if (r.status === 404) return null;
  if (r.status === 429) throw Object.assign(new Error('rate_limited'), { code: 429 });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw Object.assign(new Error('spotify_' + r.status + ' ' + path.split('?')[0] + ' ' + t.slice(0, 200)), { code: 502 }); }
  return r.json();
}

export async function lookupArtist(artistId, env, fetchFn = fetch) {
  const token = await getToken(fetchFn, env.SPOTIFY_CLIENT_ID, env.SPOTIFY_CLIENT_SECRET);
  const artist = await api(fetchFn, token, `/artists/${artistId}`);
  if (!artist) return null;
  const albums = [];
  const started = Date.now();
  const outOfTime = () => Date.now() - started > TIME_BUDGET_MS;
  let path = `/artists/${artistId}/albums?include_groups=album,single&limit=${PAGE}`;
  for (let i = 0; path && i < MAX_ALBUM_PAGES && !outOfTime(); i++) {
    const page = await api(fetchFn, token, path);
    if (!page) break;
    albums.push(...(page.items || []));
    path = page.next ? page.next.replace('https://api.spotify.com/v1', '') : null;
  }
  const trackRefs = [];
  for (const al of albums) {
    if (trackRefs.length >= MAX_TRACKS || outOfTime()) break;
    let tpath = `/albums/${al.id}/tracks?limit=${PAGE}`;
    for (let j = 0; tpath && j < 5 && trackRefs.length < MAX_TRACKS; j++) {
      const t = await api(fetchFn, token, tpath);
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
      const full = await api(fetchFn, token, `/tracks/${ref.id}`);
      const isrc = full && full.external_ids && full.external_ids.isrc && full.external_ids.isrc.toUpperCase();
      if (isrc && !seen.has(isrc)) { seen.add(isrc); out.push({ name: ref.name, isrc, album_name: ref.album_name, release_date: ref.release_date }); }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { artist: artist.name, tracks: out };
}

export default async (req) => {
  const id = new URL(req.url).searchParams.get('id') || '';
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return json(400, { error: 'bad_id' });
  const env = { SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET };
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) return json(503, { error: 'not_configured' });
  try {
    const res = await lookupArtist(id, env);
    if (!res) return json(404, { error: 'artist_not_found' });
    return json(200, res, { 'netlify-cdn-cache-control': 'public, s-maxage=3600' });
  } catch (e) {
    console.error('spotify-artist failed:', e.message);
    return json(e.code === 429 ? 429 : 502, { error: e.message });
  }
};
