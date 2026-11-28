// GET /api/spotify-artist?id=SPOTIFY_ARTIST_ID -> { artist, tracks: [{ name, isrc, album_name, release_date }] }
import { lookupArtist } from './spotify.js';

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...extra } });

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[A-Za-z0-9]{22}$/.test(id)) return json(400, { error: 'bad_id' });
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) return json(503, { error: 'not_configured' });
  try {
    const res = await lookupArtist(id, env);
    if (!res) return json(404, { error: 'artist_not_found' });
    return json(200, res, { 'cache-control': 'public, max-age=3600' });
  } catch (e) {
    console.error('spotify-artist failed:', e.message);
    return json(e.code === 429 ? 429 : 502, { error: e.code === 429 ? 'rate_limited' : 'lookup_failed', detail: String(e.message || '').replace(/[A-Za-z0-9]{32,}/g, '…').slice(0, 160) });
  }
}
