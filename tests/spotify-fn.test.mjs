import test from 'node:test'; import assert from 'node:assert';
import handler, { lookupArtist, dayDate } from '../netlify/functions/spotify-artist.mjs';
const ID = '1dfeR4HaWDbWqFHLkxsg1d';
const res = (status, body, headers = {}) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body), headers: { get: k => headers[k.toLowerCase()] } });
function mock(log) { return async (url) => { log.push(url);
  if (url.includes('/api/token')) return res(200, { access_token: 'T', expires_in: 3600 });
  if (url.endsWith('/artists/' + ID)) return res(200, { name: 'Small Artist' });
  if (url.includes('/albums?include_groups')) return res(200, { items: [{ id: 'al1', name: 'EP One', release_date: '2024-03-15', release_date_precision: 'day' }, { id: 'al2', name: 'Single', release_date: '2023', release_date_precision: 'year' }], next: null });
  if (url.includes('/albums/al1/tracks')) return res(200, { items: [{ id: 't1', name: 'Song 1' }, { id: 't2', name: 'Song 2' }] });
  if (url.includes('/albums/al2/tracks')) return res(200, { items: [{ id: 't3', name: 'Song 1 (single)' }] });
  if (url.endsWith('/tracks/t1')) return res(200, { external_ids: { isrc: 'qzaaa2400001' } });
  if (url.endsWith('/tracks/t2')) return res(200, { external_ids: { isrc: 'QZAAA2400002' } });
  if (url.endsWith('/tracks/t3')) return res(200, { external_ids: { isrc: 'QZAAA2400001' } }); // same recording
  return res(500, {}); }; }
test('collects tracks with ISRCs, deduped', async () => {
  const log = []; const r = await lookupArtist(ID, { SPOTIFY_CLIENT_ID: 'a', SPOTIFY_CLIENT_SECRET: 'b' }, mock(log));
  assert.equal(r.artist, 'Small Artist');
  assert.deepEqual(r.tracks.map(t => t.isrc).sort(), ['QZAAA2400001', 'QZAAA2400002']);
  assert.ok(r.tracks.every(t => t.release_date === '2024-03-15'));
});
test('handler: bad id and missing config', async () => {
  assert.equal((await handler(new Request('https://x/.netlify/functions/spotify-artist?id=nope'))).status, 400);
  delete process.env.SPOTIFY_CLIENT_ID;
  const r = await handler(new Request('https://x/.netlify/functions/spotify-artist?id=' + ID));
  assert.equal(r.status, 503); assert.equal((await r.json()).error, 'not_configured');
});

test('only full dates are used', () => {
  assert.equal(dayDate('2024-03-15', 'day'), '2024-03-15');
  assert.equal(dayDate('2023', 'year'), null);
  assert.equal(dayDate('2023-05', 'month'), null);
  assert.equal(dayDate(null), null);
});
