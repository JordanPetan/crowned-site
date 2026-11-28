// Big catalogs: the browser loops over small server calls, and no single call goes over the per-visit limit.
import test from 'node:test'; import assert from 'node:assert';
import { createRequire } from 'node:module';
import { onRequestGet } from '../src/spotify-artist.js';

const ARTIST = '06HL4z0CvFAxyc27GXpf02';
const pad = (s, n = 22) => (s + 'x'.repeat(n)).slice(0, n);
const ALBUMS = Array.from({ length: 45 }, (_, i) => ({ id: pad('alb' + i), name: 'Album ' + i, release_date: '2020-01-0' + (1 + (i % 9)), release_date_precision: 'day' }));
const TRACKS_PER_ALBUM = 13;
const trackId = (a, t) => pad('t' + a + 'n' + t);

const res = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body), headers: { get: () => null } });
function spotifyMock(counter) {
  return async (url) => {
    counter.n++;
    const u = new URL(url);
    if (u.pathname.endsWith('/api/token')) return res(200, { access_token: 'T', expires_in: 3600 });
    if (u.pathname === '/v1/artists/' + ARTIST) return res(200, { name: 'Big Artist' });
    if (u.pathname === '/v1/artists/' + ARTIST + '/albums') {
      const off = Number(u.searchParams.get('offset') || 0), lim = Number(u.searchParams.get('limit'));
      const items = ALBUMS.slice(off, off + lim);
      const next = off + lim < ALBUMS.length ? `https://api.spotify.com/v1/artists/${ARTIST}/albums?include_groups=album,single&limit=${lim}&offset=${off + lim}` : null;
      return res(200, { items, next });
    }
    let m = /^\/v1\/albums\/(\w+)\/tracks$/.exec(u.pathname);
    if (m) {
      const a = ALBUMS.findIndex(x => x.id === m[1]);
      const off = Number(u.searchParams.get('offset') || 0), lim = Number(u.searchParams.get('limit'));
      const all = Array.from({ length: TRACKS_PER_ALBUM }, (_, t) => ({ id: trackId(a, t), name: `Song ${a}-${t}` }));
      const next = off + lim < all.length ? `https://api.spotify.com/v1/albums/${m[1]}/tracks?limit=${lim}&offset=${off + lim}` : null;
      return res(200, { items: all.slice(off, off + lim), next });
    }
    m = /^\/v1\/tracks\/(\w+)$/.exec(u.pathname);
    if (m) return res(200, { external_ids: { isrc: 'us' + m[1].slice(0, 10) } });
    return res(500, {});
  };
}

test('big catalog comes back in full, and every server call stays under the limit', async () => {
  const env = { SPOTIFY_CLIENT_ID: 'a', SPOTIFY_CLIENT_SECRET: 'b' };
  const realFetch = globalThis.fetch;
  let maxPerCall = 0, calls = 0;
  // The browser's fetch: our API routes run the real handler with a fresh request counter each time.
  const browserFetch = async (url) => {
    const u = new URL(url, 'https://crowned.test');
    if (u.pathname.startsWith('/api/credits/')) return res(200, { artist: { name: 'Big Artist' }, tracks: [], albums: [], pagination: { has_more: false } });
    if (u.pathname === '/api/spotify-artist') {
      const counter = { n: 0 }; calls++;
      globalThis.fetch = spotifyMock(counter);
      try { return await onRequestGet({ request: new Request(u.toString()), env }); }
      finally { globalThis.fetch = realFetch; maxPerCall = Math.max(maxPerCall, counter.n); }
    }
    throw new Error('unexpected ' + url);
  };
  globalThis.window = { location: { protocol: 'https:' } };
  const require = createRequire(import.meta.url);
  delete require.cache[require.resolve('../public/checker.js')];
  const checker = require('../public/checker.js');
  delete globalThis.window;
  const cat = await checker.getCatalog('https://open.spotify.com/artist/' + ARTIST, browserFetch);
  assert.equal(cat.artist, 'Big Artist');
  assert.equal(cat.tracks.length, 100, 'should reach the 100-song cap');
  assert.equal(new Set(cat.tracks.map(t => t.isrc)).size, 100);
  assert.ok(cat.tracks.every(t => t.album_name && t.name));
  assert.ok(maxPerCall <= 46, 'one call made ' + maxPerCall + ' outside requests');
  assert.ok(calls < 20, 'too many calls: ' + calls);
});

test('paged modes reject bad input', async () => {
  const env = { SPOTIFY_CLIENT_ID: 'a', SPOTIFY_CLIENT_SECRET: 'b' };
  const get = q => onRequestGet({ request: new Request('https://x/api/spotify-artist?' + q), env });
  assert.equal((await get('mode=isrc&ids=bad')).status, 400);
  assert.equal((await get('mode=tracks&albums=' + Array(11).fill(pad('a')).join(','))).status, 400);
  assert.equal((await get('mode=albums&id=nope')).status, 400);
  assert.equal((await get('mode=weird&id=' + ARTIST)).status, 400);
});
