// Crowned royalty checker. Runs in the browser; data comes from the free
// credits.fm API (CC-BY 4.0), which mirrors public MLC registration data.
(function (root) {
  'use strict';

  var API = (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) ? '/api/credits' : 'https://api.credits.fm/v1';
  var MAX_TRACKS = 100;     // one batch request
  var ALBUM_PAGE = 10;      // API max per page
  var MAX_PAGES = 10;
  var GET_CONCURRENCY = 3;
  var SPOTIFY_FN = (typeof window !== 'undefined' && window.location && /^https?:/.test(window.location.protocol)) ? '/api/spotify-artist' : null;

  // Returns { platform, kind, id } or null.
  function parseMusicUrl(raw) {
    if (!raw || typeof raw !== 'string') return null;
    var s = raw.trim();
    var m = s.match(/^spotify:(artist|track|album):([A-Za-z0-9]{22})$/);
    if (m) return { platform: 'spotify', kind: m[1], id: m[2] };
    var u;
    try { u = new URL(s); } catch (e) { return null; }
    var host = u.hostname.toLowerCase();
    var parts = u.pathname.split('/').filter(Boolean);
    if (host === 'open.spotify.com' || host === 'spotify.com' || /\.spotify\.com$/.test(host)) {
      for (var i = 0; i < parts.length; i++) {
        if (['artist', 'track', 'album'].indexOf(parts[i]) !== -1 && parts[i + 1]) {
          var id = parts[i + 1];
          if (!/^[A-Za-z0-9]{22}$/.test(id)) return null;
          return { platform: 'spotify', kind: parts[i], id: id };
        }
      }
      return null;
    }
    if (host === 'music.apple.com' || /\.music\.apple\.com$/.test(host)) {
      var kind = ['artist', 'album', 'song'].filter(function (k) { return parts.indexOf(k) !== -1; })[0];
      if (!kind) return null;
      var slug = null;
      if (kind === 'artist') { var si = parts.indexOf('artist') + 1; if (parts[si] && !/^\d+$/.test(parts[si])) { try { slug = decodeURIComponent(parts[si]).replace(/-/g, ' ').trim(); } catch (e) { slug = parts[si].replace(/-/g, ' '); } } }
      return { platform: 'apple', kind: kind, id: parts[parts.length - 1], url: u.toString(), slug: slug };
    }
    return null;
  }

  function dayOnly(d) { return d && /^\d{4}-\d{2}-\d{2}/.test(d) ? String(d).slice(0, 10) : null; }

  function hasPublisher(w) {
    return w && Array.isArray(w.publishers) && w.publishers.length > 0;
  }

  // Turn one ISRC record (or null) into a status row.
  function classifyTrack(track, rec) {
    var row = {
      title: track.name || (rec && (rec.recording_title || rec.song_title)) || 'Untitled',
      isrc: track.isrc,
      release: track.album_name || null,
      date: track.release_date || null,
      creditsUrl: 'https://credits.fm/isrc/' + track.isrc
    };
    var writers = rec && Array.isArray(rec.songwriters) ? rec.songwriters.filter(function (w) { return w && String(w.name || '').trim(); }) : [];
    // The song (composition) counts as registered if the MLC has writers or a song code for it,
    // even when this particular recording isn't linked to it yet.
    var songRegistered = !!rec && (writers.length > 0 || !!rec.mlc_song_code);
    if (!songRegistered) {
      row.status = 'unmatched';
      row.label = 'Not found at the MLC';
      row.detail = 'We couldn’t find a registered song for this recording in the public MLC data. If you wrote it, its songwriter streaming money may be unclaimed. Covers and very new releases can also show up here.';
      return row;
    }
    row.writers = uniqueNames(writers);
    row.mlcUrl = rec.mlc_portal_url || null;
    // "Review" bucket (kept under the no_publisher key for compatibility): registered, but worth a quick look.
    if (rec.match_status !== 'matched') {
      row.status = 'no_publisher';
      row.label = 'Song registered, recording not linked yet';
      row.detail = 'The song is registered at the MLC' + (row.writers.length ? ' (writers: ' + row.writers.join(', ') + ')' : '') + ', but this recording isn’t linked to it in the public data yet. Publishers usually sort this out. If you self-publish, you can claim the match in the MLC portal.';
      return row;
    }
    if (!writers.some(hasPublisher)) {
      row.status = 'no_publisher';
      row.label = 'Registered, no publisher shown';
      row.detail = 'Registered at the MLC with no publisher listed for ' + row.writers.join(', ') + '. That’s normal if you self-publish. If you’re a writer-only member at ASCAP, make sure you’re collecting your publisher share.';
      return row;
    }
    row.status = 'ok';
    row.label = 'Registered and matched';
    row.detail = 'Looks good at the MLC.';
    return row;
  }

  function uniqueNames(writers) {
    var seen = {}, out = [];
    writers.forEach(function (w) {
      var n = titleCase(String(w.name || '').trim()), k = n.replace(/[^a-z]/gi, '').toLowerCase();
      if (n && !seen[k]) { seen[k] = 1; out.push(n); }
    });
    return out;
  }

  function titleCase(s) {
    return String(s).toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  function getJson(fetchFn, url, opts) {
    return fetchFn(url, opts).then(function (r) {
      if (r.status === 404) return null;
      if (r.status === 429) { var e = new Error('rate_limited'); e.code = 429; throw e; }
      if (!r.ok) { var e2 = new Error('http_' + r.status); e2.code = r.status; throw e2; }
      return r.json();
    });
  }

  // Collect an artist's tracks (deduped by ISRC).
  function fetchArtistTracks(fetchFn, spotifyId) {
    var seen = {}, tracks = [], artist = null, incomplete = false;
    function page(offset, n) {
      return getJson(fetchFn, API + '/artist/' + spotifyId + '?limit=' + ALBUM_PAGE + '&offset=' + offset).then(function (d) {
        if (!d) return;
        artist = artist || (d.artist && d.artist.name) || null;
        if (d.pagination && d.pagination.incomplete) incomplete = true;
        var albumDates = {};
        (d.albums || []).forEach(function (a) { var dt = a && (a.release_date || a.date); if (!dt) return; [a.spotify_id, a.id, a.name].forEach(function (k) { if (k) albumDates[k] = dt; }); });
        (d.tracks || []).forEach(function (t) {
          var isrc = t && t.isrc && String(t.isrc).toUpperCase();
          if (!isrc || seen[isrc] || tracks.length >= MAX_TRACKS) return;
          seen[isrc] = true;
          tracks.push({ name: t.name, isrc: isrc, album_name: t.album_name || null, release_date: dayOnly(t.release_date || albumDates[t.album_spotify_id || t.album_id || t.album_name] || null) });
        });
        var p = d.pagination || {};
        if (p.has_more && tracks.length < MAX_TRACKS && n + 1 < MAX_PAGES) {
          return page(p.next_offset != null ? p.next_offset : offset + ALBUM_PAGE, n + 1);
        }
      });
    }
    return page(0, 0).then(function () { return { artist: artist, tracks: tracks, incomplete: incomplete }; });
  }

  // Look up all ISRCs: one batch call, falling back to single lookups.
  function lookupIsrcs(fetchFn, isrcs) {
    return getJson(fetchFn, API + '/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isrcs: isrcs, contribute: false })
    }).then(function (d) {
      if (!d || !d.isrcs) throw new Error('bad_batch');
      var out = {};
      isrcs.forEach(function (c) { out[c] = d.isrcs[c] || d.isrcs[c.toLowerCase()] || null; });
      return out;
    }).catch(function () {
      var out = {}, i = 0;
      function worker() {
        if (i >= isrcs.length) return Promise.resolve();
        var code = isrcs[i++];
        return getJson(fetchFn, API + '/isrc/' + code)
          .then(function (rec) { out[code] = rec; }, function (e) { if (e.code === 429) throw e; out[code] = undefined; })
          .then(worker);
      }
      var ws = [];
      for (var k = 0; k < GET_CONCURRENCY; k++) ws.push(worker());
      return Promise.all(ws).then(function () { return out; });
    });
  }

  // Spotify lookups in small batches, so each request stays under the server's per-visit limit.
  // releases (30 per call) -> track lists (10 releases per call) -> ISRC codes (40 tracks per call).
  function spotifyCatalog(fetchFn, id) {
    var artist = null, albums = [], refs = [], out = [], seen = {}, incomplete = false;
    function albumPage(offset, n) {
      return getJson(fetchFn, SPOTIFY_FN + '?mode=albums&id=' + id + '&offset=' + offset).then(function (d) {
        if (!d) return;
        if (d.artist) artist = d.artist;
        albums = albums.concat(d.albums || []);
        if (d.next != null && n + 1 < 4) return albumPage(d.next, n + 1);
        if (d.next != null) incomplete = true;
      });
    }
    function trackPage(i) {
      if (i >= albums.length) return Promise.resolve();
      if (refs.length >= MAX_TRACKS * 2) { incomplete = true; return Promise.resolve(); }
      var batch = albums.slice(i, i + 10);
      return getJson(fetchFn, SPOTIFY_FN + '?mode=tracks&albums=' + batch.map(function (a) { return a.id; }).join(',')).then(function (d) {
        var byId = {}; batch.forEach(function (a) { byId[a.id] = a; });
        ((d && d.tracks) || []).forEach(function (t) { var a = byId[t.album] || {}; refs.push({ id: t.id, name: t.name, album_name: a.name || null, release_date: a.release_date || null }); });
        return trackPage(i + 10);
      });
    }
    function isrcPage(i) {
      if (i >= refs.length) return Promise.resolve();
      if (out.length >= MAX_TRACKS) { incomplete = true; return Promise.resolve(); }
      var batch = refs.slice(i, i + 40);
      return getJson(fetchFn, SPOTIFY_FN + '?mode=isrc&ids=' + batch.map(function (r) { return r.id; }).join(',')).then(function (d) {
        var codes = {}; ((d && d.tracks) || []).forEach(function (t) { codes[t.id] = t.isrc; });
        batch.forEach(function (r) {
          var isrc = codes[r.id];
          if (!isrc || seen[isrc] || out.length >= MAX_TRACKS) return;
          seen[isrc] = 1; out.push({ name: r.name, isrc: isrc, album_name: r.album_name, release_date: r.release_date });
        });
        return isrcPage(i + 40);
      });
    }
    return albumPage(0, 0).then(function () { return trackPage(0); }).then(function () { return isrcPage(0); })
      .then(function () { return { artist: artist, tracks: out, incomplete: incomplete }; });
  }

  // Resolve a link to { id, artist, tracks, incomplete }. Shared by the checker and the registration page.
  function getCatalog(rawUrl, fetchFn) {
    fetchFn = fetchFn || root.fetch.bind(root);
    var link = parseMusicUrl(rawUrl);
    if (!link) return Promise.reject(userError('That doesn\u2019t look like a Spotify or Apple Music link. Paste the link to your artist page.'));
    var getId;
    if (link.platform === 'spotify' && link.kind === 'artist') {
      getId = Promise.resolve(link.id);
    } else if (link.platform === 'apple') {
      // Apple Music artist links carry the artist's name; album/song links are looked up for theirs.
      // We then find that exact name on Spotify. No exact match (or several) means we ask for the Spotify link.
      var appleFail = userError('We couldn\u2019t match that Apple Music link to one artist. Paste your Spotify artist link instead.');
      var getName = link.kind === 'artist' && link.slug
        ? Promise.resolve(link.slug)
        : getJson(fetchFn, API + '/lookup?url=' + encodeURIComponent(link.url)).then(function (d) { return d && d.artists && d.artists[0]; });
      getId = getName.then(function (name) {
        if (!name || !SPOTIFY_FN) throw appleFail;
        return getJson(fetchFn, SPOTIFY_FN + '?mode=search&q=' + encodeURIComponent(name)).then(function (d) {
          var m = (d && d.matches) || [];
          if (!m.length) throw appleFail;
          // Several profiles can share a name (duplicates, fan pages): take the most-followed, else Spotify's top result.
          var best = m.reduce(function (a, b) { return (b.followers || 0) > (a.followers || 0) ? b : a; }, m[0]);
          return best.id;
        });
      }).catch(function (e) { if (e && e.code === 429) throw e; throw appleFail; });
    } else {
      return Promise.reject(userError('That\u2019s a Spotify ' + link.kind + ' link. Paste your artist page link instead, so we can check all your songs.'));
    }
    return getId.then(function (id) {
      return fetchArtistTracks(fetchFn, id).then(function (cat) {
        cat.id = id;
        if (cat.tracks.length || !SPOTIFY_FN) return cat;
        // Not in the public index (common for newer artists): ask Spotify directly.
        return spotifyCatalog(fetchFn, id).then(function (d) {
          if (!d || !d.tracks.length) return cat;
          return { id: id, artist: d.artist || cat.artist, tracks: d.tracks, incomplete: d.incomplete, viaSpotify: true };
        }, function (e) { if (e.code === 429) throw e; return cat; });
      });
    }).catch(friendly);
  }

  function friendly(e) {
    if (e.userFacing) throw e;
    if (e.code === 429) throw userError('Lots of people are checking right now. Wait a minute and try again.');
    throw userError('Something went wrong reaching the royalty database. Try again in a minute, or request a free manual check.');
  }

  function runCheck(rawUrl, fetchFn) {
    fetchFn = fetchFn || root.fetch.bind(root);
    return getCatalog(rawUrl, fetchFn).then(function (cat) {
      if (!cat.tracks.length) { var nf = userError('We couldn\u2019t find your songs in the public royalty records. That can mean they were never registered, or that the records haven\u2019t caught up with your releases yet. A free full report will tell you for sure.'); nf.notFound = true; nf.artist = cat.artist; nf.artistId = cat.id; throw nf; }
      return lookupIsrcs(fetchFn, cat.tracks.map(function (t) { return t.isrc; })).then(function (recs) {
        var rows = cat.tracks.map(function (t) { return classifyTrack(t, recs[t.isrc]); })
          .filter(function (r, idx) { return recs[cat.tracks[idx].isrc] !== undefined; });
        var order = { unmatched: 0, no_publisher: 1, ok: 2 };
        rows.sort(function (a, b) { return order[a.status] - order[b.status]; });
        var counts = { unmatched: 0, no_publisher: 0, ok: 0 };
        rows.forEach(function (r) { counts[r.status]++; });
        return { artist: cat.artist, artistId: cat.id, rows: rows, counts: counts, incomplete: cat.incomplete, capped: cat.tracks.length >= MAX_TRACKS };
      });
    }).catch(friendly);
  }

  function userError(msg) { var e = new Error(msg); e.userFacing = true; return e; }

  var api = { parseMusicUrl: parseMusicUrl, classifyTrack: classifyTrack, runCheck: runCheck, getCatalog: getCatalog };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CrownedChecker = api;
})(typeof window !== 'undefined' ? window : globalThis);
