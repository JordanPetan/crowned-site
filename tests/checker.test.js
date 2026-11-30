const test = require('node:test'), assert = require('node:assert');
const C = require('../public/checker.js');

// Shapes copied from live api.credits.fm responses (Nov 27, 2026).
const matched = { match_status:'matched', recording_title:'Song A', iswc:'T-1',
  songwriters:[{name:'JANE DOE',ipi:'1',role:'ComposerLyricist',publishers:[{name:'PUB',ipi:'2',role:'OriginalPublisher'}]}],
  mlc_song_code:'B1', mlc_portal_url:'https://portal.themlc.com/catalog/work/B1' };
const noPub = { match_status:'matched', songwriters:[{name:'JANE DOE',ipi:'1',role:'ComposerLyricist',publishers:[]}] };
const unmatched = { match_status:'unmatched', recording_title:'Song C', songwriters:[] };
function page(offset, tracks, more){ return { artist:{spotify_id:'x',name:'Jane Doe'}, tracks,
  pagination:{limit:10,offset,returned:tracks.length,has_more:more,next_offset:offset+10,total:30,incomplete:false}, albums:[] }; }
const T = (n,i)=>({name:n,artists:['Jane Doe'],isrc:i,album_name:'EP',in_database:true});
const ID='1dfeR4HaWDbWqFHLkxsg1d';

function mockFetch(routes, log){ return async (url, opts={}) => { log && log.push((opts.method||'GET')+' '+url);
  for (const [re, fn] of routes) if (re.test(url)) { const r = fn(url, opts); return { ok:r.status<400, status:r.status, json:async()=>r.body }; }
  return { ok:false, status:500, json:async()=>({}) }; }; }

test('parses links', () => {
  assert.deepEqual(C.parseMusicUrl('https://open.spotify.com/artist/'+ID+'?si=abc'), {platform:'spotify',kind:'artist',id:ID});
  assert.equal(C.parseMusicUrl('https://open.spotify.com/intl-de/artist/'+ID).id, ID);
  assert.equal(C.parseMusicUrl('spotify:artist:'+ID).kind, 'artist');
  assert.equal(C.parseMusicUrl('https://music.apple.com/us/artist/queen/3296287').platform, 'apple');
  assert.equal(C.parseMusicUrl('hello'), null);
  assert.equal(C.parseMusicUrl('https://youtube.com/x'), null);
});

test('classifies', () => {
  const t = T('A','ISRC00000001');
  assert.equal(C.classifyTrack(t, matched).status, 'ok');
  assert.equal(C.classifyTrack(t, noPub).status, 'no_publisher');
  assert.match(C.classifyTrack(t, noPub).detail, /Jane Doe/);
  assert.equal(C.classifyTrack(t, unmatched).status, 'unmatched');
  assert.equal(C.classifyTrack(t, null).status, 'unmatched');
  // Song registered (writers + song code) but this recording not linked: review, not "not found".
  const songOnly = { match_status:'unmatched', mlc_song_code:'T30176', songwriters:[{name:' BAND',publishers:[{name:'BIG PUB'}]},{name:'A. WRITER',publishers:[]}] };
  assert.equal(C.classifyTrack(t, songOnly).status, 'no_publisher');
  assert.match(C.classifyTrack(t, songOnly).label, /recording not linked/);
  // One co-writer with a publisher is enough: not flagged as "no publisher".
  const partPub = { match_status:'matched', songwriters:[{name:'BAND',publishers:[{name:'BIG PUB'}]},{name:'A. WRITER',publishers:[]}] };
  assert.equal(C.classifyTrack(t, partPub).status, 'ok');
});

test('full run with batch, paging, dedupe, sorting', async () => {
  const log=[];
  const f = mockFetch([
    [/\/artist\/.*offset=0/, ()=>({status:200, body:page(0,[T('A','AAA000000001'),T('B','BBB000000002')],true)})],
    [/\/artist\/.*offset=10/, ()=>({status:200, body:page(10,[T('C','CCC000000003'),T('A dup','AAA000000001')],false)})],
    [/\/batch$/, (u,o)=>{ const b=JSON.parse(o.body); assert.deepEqual(b.isrcs,['AAA000000001','BBB000000002','CCC000000003']);
       return {status:200, body:{isrcs:{AAA000000001:matched, BBB000000002:noPub, CCC000000003:null}}}; }],
  ], log);
  const r = await C.runCheck('https://open.spotify.com/artist/'+ID, f);
  assert.equal(r.artist,'Jane Doe');
  assert.deepEqual(r.counts,{unmatched:1,no_publisher:1,ok:1});
  assert.deepEqual(r.rows.map(x=>x.status),['unmatched','no_publisher','ok']);
  assert.equal(log.filter(l=>l.startsWith('POST')).length,1);
});

test('falls back to single lookups if batch fails (e.g. CORS)', async () => {
  const f = mockFetch([
    [/\/artist\//, ()=>({status:200, body:page(0,[T('A','AAA000000001'),T('B','BBB000000002')],false)})],
    [/\/batch$/, ()=>{ throw new TypeError('Failed to fetch'); }],
    [/\/isrc\/AAA/, ()=>({status:200, body:matched})],
    [/\/isrc\/BBB/, ()=>({status:404, body:{error:'ISRC not found'}})],
  ]);
  const r = await C.runCheck('https://open.spotify.com/artist/'+ID, f);
  assert.deepEqual(r.counts,{unmatched:1,no_publisher:0,ok:1});
});

test('friendly errors', async () => {
  await assert.rejects(C.runCheck('nope', mockFetch([])), /Spotify or Apple Music/);
  await assert.rejects(C.runCheck('https://open.spotify.com/track/'+ID, mockFetch([])), /artist page link/);
  await assert.rejects(C.runCheck('https://open.spotify.com/artist/'+ID, mockFetch([[/artist/,()=>({status:200,body:page(0,[],false)})]])), /never registered/);
  await assert.rejects(C.runCheck('https://open.spotify.com/artist/'+ID, mockFetch([[/artist/,()=>({status:429,body:{}})]])), /Wait a minute/);
  await assert.rejects(C.runCheck('https://open.spotify.com/artist/'+ID, mockFetch([[/artist/,()=>({status:500,body:{}})]])), /Something went wrong/);
});
