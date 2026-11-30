// GET /api/spotify-artist?id=SPOTIFY_ARTIST_ID -> { artist, tracks: [{ name, isrc, album_name, release_date }] }
// Paged modes for big catalogs (the browser loops over these):
//   ?id=ARTIST&mode=albums&offset=N  -> { artist, albums: [{ id, name, release_date }], next }
//   ?mode=tracks&albums=ID,ID,...    -> { tracks: [{ album, id, name }] }     (up to 10 releases)
//   ?mode=isrc&ids=ID,ID,...         -> { tracks: [{ id, isrc }] }            (up to 40 tracks)
//   ?mode=search&q=NAME              -> { matches: [{ id, name, followers }] } (exact name matches only)
import { lookupArtist, listAlbums, albumTracks, trackIsrcs, searchArtist, MAX_IDS } from './spotify.js';

const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', ...extra } });
const ID = /^[A-Za-z0-9]{22}$/;
const idList = (v, max) => {
  const ids = String(v || '').split(',').filter(Boolean);
  return ids.length && ids.length <= max && ids.every(x => ID.test(x)) ? ids : null;
};

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const mode = q.get('mode') || '';
  const id = q.get('id') || '';
  let run;
  if (mode === 'tracks') { const ids = idList(q.get('albums'), 10); if (!ids) return json(400, { error: 'bad_id' }); run = () => albumTracks(ids, env); }
  else if (mode === 'isrc') { const ids = idList(q.get('ids'), MAX_IDS); if (!ids) return json(400, { error: 'bad_id' }); run = () => trackIsrcs(ids, env); }
  else if (mode === 'albums') { if (!ID.test(id)) return json(400, { error: 'bad_id' }); const off = Math.max(0, Math.min(1000, parseInt(q.get('offset') || '0', 10) || 0)); run = () => listAlbums(id, env, off); }
  else if (mode === 'search') { const name = (q.get('q') || '').trim(); if (!name || name.length > 100) return json(400, { error: 'bad_query' }); run = () => searchArtist(name, env); }
  else if (!mode) { if (!ID.test(id)) return json(400, { error: 'bad_id' }); run = () => lookupArtist(id, env); }
  else return json(400, { error: 'bad_mode' });
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) return json(503, { error: 'not_configured' });
  try {
    const res = await run();
    if (!res) return json(404, { error: 'artist_not_found' });
    return json(200, res, { 'cache-control': 'public, max-age=3600' });
  } catch (e) {
    console.error('spotify-artist failed:', e.message);
    return json(e.code === 429 ? 429 : 502, { error: e.code === 429 ? 'rate_limited' : 'lookup_failed', detail: String(e.message || '').replace(/[A-Za-z0-9]{32,}/g, '…').slice(0, 160) });
  }
}
