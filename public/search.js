// Site search: finds features and answers on the Crowned site.
// Exact matches first, then close matches (typos, similar words), else "no results".
(function (root) {
  'use strict';

  var INDEX = [
    { title: 'Instant royalty check', url: '/check.html', desc: 'Paste your Spotify artist link and see which songs may have unclaimed money.',
      keys: ['check', 'instant check', 'scan', 'audit', 'look up', 'lookup', 'find money', 'unclaimed', 'royalties', 'my songs', 'spotify link', 'results', 'missing money', 'owed', 'black box'] },
    { title: 'Register your songs (free checklist)', url: '/register.html', desc: 'Get a personal, copy-and-paste checklist for every place you need to sign up.',
      keys: ['register', 'registration', 'sign up', 'signup', 'join', 'checklist', 'steps', 'how to register', 'setup', 'set up', 'mlc', 'ascap', 'bmi', 'soundexchange', 'pro'] },
    { title: 'Fill in your songs from Spotify', url: '/register.html#autolink', desc: 'Paste your Spotify link on the registration page and your songs are added for you.',
      keys: ['autofill', 'auto fill', 'import', 'import songs', 'add songs', 'fill in', 'spotify', 'song list', 'catalog'] },
    { title: 'Writers, splits and ISRCs', url: '/register.html', desc: 'Add co-writers and each person’s share. We check the splits add up to 100%.',
      keys: ['split', 'splits', 'co-writer', 'cowriter', 'co writer', 'writer', 'songwriter', 'percentage', 'share', 'isrc', 'code', 'credits'] },
    { title: 'After you register: what\u2019s next', url: '/next.html', desc: 'Finish payment setup, tell your co-writers, and check again in 3 months.',
      keys: ['after', 'after registering', 'after register', 'next', 'next steps', 'whats next', 'what now', 'then what', 'approval', 'approved', 'waiting', 'follow up', 'maintenance'] },
    { title: 'Finish your payment setup', url: '/next.html#now', desc: 'Add your tax form and bank info in each account so payments can reach you.',
      keys: ['payment setup', 'bank', 'direct deposit', 'tax form', 'w-9', 'w9', 'get paid', 'not getting paid', 'payout setup'] },
    { title: 'Tell your co-writers', url: '/next.html#now', desc: 'A ready-made message asking co-writers to register the same splits.',
      keys: ['tell co-writers', 'message co-writer', 'collaborator', 'collab', 'same splits', 'notify'] },
    { title: 'Remind me to check again', url: '/next.html#months', desc: 'Add a calendar reminder for 3 months from now.',
      keys: ['reminder', 'remind me', 'calendar', 'check again later', 'notification', 'alert'] },
    { title: 'Claim back pay', url: '/next.html#months', desc: 'How to find and claim unmatched recordings in The MLC Portal.',
      keys: ['back pay', 'backpay', 'claim', 'past royalties', 'old money', 'retroactive', 'unmatched recordings'] },
    { title: 'Register a new release', url: '/next.html#release', desc: 'Register each new song before it comes out, so money flows from the first stream.',
      keys: ['new release', 'new song', 'upcoming', 'before release', 'releasing', 'single', 'album', 'add a song'] },
    { title: 'Reading your statements', url: '/next.html#release', desc: 'What to look for so you catch registration problems early.',
      keys: ['statement', 'statements', 'royalty statement', 'earnings report', 'zero income', 'missing payments'] },
    { title: 'Split sheet (free)', url: '/split-sheet.html', desc: 'Agree on splits with your co-writers, send it to confirm, and save a signed copy.',
      keys: ['split sheet', 'splitsheet', 'agreement', 'co-writer agreement', 'sign', 'signature', 'who wrote what', 'ownership', 'percent', 'percentages'] },
    { title: 'What are splits?', url: '/register.html', desc: 'Each writer\u2019s share of the song. Most co-writers split evenly, and we fill that in for you.',
      keys: ['what are splits', 'how to split', 'decide splits', 'split evenly', 'even split', 'how much of the song', 'producer share', 'how to figure out splits'] },
    { title: 'When will I get paid?', url: '/how-it-works.html#paid', desc: 'Most artists see money within a few months. Here is what happens week by week.',
      keys: ['when will i get paid', 'how long', 'wait', 'waiting', 'timeline', '3 months', 'three months', 'months', 'when', 'payment schedule', 'how soon'] },
    { title: 'Signed up but not getting paid?', url: '/unpaid.html', desc: 'Already registered with ASCAP, BMI, The MLC or SoundExchange but no money? Find what is holding it up.',
      keys: ['not getting paid', 'not paid', 'no money', 'already registered', 'already signed up', 'missing money', 'money stuck', 'on hold', 'held', 'unpaid', 'zero', 'why no royalties'] },
    { title: 'Save your progress', url: '/register.html', desc: 'The registration page remembers your answers on your device so you can come back later.',
      keys: ['save', 'progress', 'come back', 'later', 'draft', 'resume', 'continue'] },
    { title: 'Email or print your checklist', url: '/register.html', desc: 'Send the checklist to your inbox or save it as a PDF.',
      keys: ['email', 'print', 'pdf', 'download', 'send to myself', 'copy'] },
    { title: 'Your past checks', url: '/check.html#history', desc: 'See songs you\u2019ve already checked, their results, and what changed since last time.',
      keys: ['history', 'past checks', 'previous', 'already checked', 'old results', 'last check', 'saved results', 'my checks', 'compare', 'changes'] },
    { title: 'Share your results', url: '/check.html', desc: 'Get a link to your check that you can text to a bandmate or manager.',
      keys: ['share', 'send', 'link', 'text', 'bandmate', 'manager'] },
    { title: 'Request a full manual check', url: '/#check', desc: 'Free. We check every place your money can hide and send your report within a week.',
      keys: ['manual', 'full check', 'report', 'free check', 'request', 'review', 'help me'] },
    { title: 'Pricing: $19 once, no cut', url: '/#pricing', desc: 'The check is free. Full Recovery is $19 one time ($30 for 25+ songs), paid only after your songs are registered. You keep 100% of your royalties.',
      keys: ['price', 'pricing', 'cost', 'costs', 'fee', 'fees', 'how much', 'pay', '$19', '19', '$30', '30', 'cheap', 'free', 'commission', 'percentage', 'cut'] },
    { title: 'Book a call with us', url: 'mailto:jordanpetan05@gmail.com?subject=Crowned%3A%20help%20me%20register', desc: 'We’ll sign you up together on a 30-minute call.',
      keys: ['call', 'book', 'appointment', 'talk', 'contact', 'help', 'support', 'email us', 'question', 'human'] },
    { title: 'How it works', url: '/how-it-works.html', desc: 'Send a link, get your free report, and we sign you up and claim it.',
      keys: ['how it works', 'how does it work', 'process', 'steps', 'what you do', 'explain'] },
    { title: 'Where your money is hiding', url: '/#where', desc: 'Publishing, streaming, digital radio, and session-player money each need their own sign-up.',
      keys: ['publishing', 'publisher', 'mechanical', 'mechanicals', 'streaming', 'digital radio', 'pandora', 'siriusxm', 'radio', 'session', 'session player', 'afm', 'sag-aftra', 'band', 'performance royalties', 'types of royalties'] },
    { title: 'The 2027 deadline', url: '/how-it-works.html#deadline', desc: 'Unclaimed streaming money is set to start going to the major publishers in 2027.',
      keys: ['2027', 'deadline', 'time limit', 'majors', 'labels', 'market share', 'expire', 'lose money'] },
    { title: 'Doesn’t my distributor already collect this?', url: '/how-it-works.html#faq', desc: 'No. DistroKid, TuneCore and CD Baby collect recording money. Songwriting money needs its own sign-ups.',
      keys: ['distributor', 'distrokid', 'tunecore', 'cd baby', 'unitedmasters', 'amuse', 'ditto', 'already collect', 'already paid'] },
    { title: 'Can I do this myself?', url: '/how-it-works.html#faq', desc: 'Yes. Signing up is free, and our checklist shows exactly where to go.',
      keys: ['myself', 'diy', 'do it myself', 'on my own', 'without you'] },
    { title: 'How much will I get?', url: '/how-it-works.html#faq', desc: 'It depends on your streams and how long your songs have been out.',
      keys: ['how much money', 'amount', 'estimate', 'earnings', 'worth', 'payout'] },
    { title: 'How long until I get paid?', url: '/how-it-works.html#faq', desc: 'Most artists see money within a few months. Each organization pays on its own schedule.',
      keys: ['how long', 'when', 'timeline', 'wait', 'paid', 'payment', 'quarterly'] },
    { title: 'Privacy', url: '/privacy.html', desc: 'What we collect, what we never ask for, and how to delete your info.',
      keys: ['privacy', 'data', 'personal info', 'delete', 'delete my info', 'safe', 'secure', 'ssn', 'social security', 'bank', 'password', 'sell my data'] },
    { title: 'Terms', url: '/terms.html', desc: 'Your rights stay yours. No guarantee of money. Refunds if we haven’t started.',
      keys: ['terms', 'refund', 'guarantee', 'legal', 'contract', 'rights', 'ownership', 'agreement'] },
    { title: 'Guide: register your songs with The MLC', url: '/guides/mlc-registration.html', desc: 'Free, step by step: join The MLC and register your songs for streaming royalties.',
      keys: ['mlc', 'mechanical', 'register', 'ipi', 'self-administered', 'portal', 'streaming royalties', 'how to'] },
    { title: 'Guide: sign up for SoundExchange', url: '/guides/soundexchange.html', desc: 'Digital radio royalties for artists: who registers, and the steps.',
      keys: ['soundexchange', 'pandora', 'siriusxm', 'digital radio', 'featured artist', 'band', 'how to'] },
    { title: 'Guide: the publisher share', url: '/guides/publisher-share.html', desc: 'Why ASCAP writer-only members miss half, and how to set up your own publisher.',
      keys: ['publisher', 'publishing company', 'ascap', 'bmi', 'manuscript', 'half', 'writer share', 'how to'] }
  ];

  var STOP = { the: 1, a: 1, an: 1, to: 1, of: 1, for: 1, and: 1, is: 1, my: 1, i: 1, do: 1, how: 0, can: 1, in: 1, on: 1, it: 1, me: 1, what: 1, does: 1, with: 1, your: 1, you: 1 };

  function norm(s) { return String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9$%\s-]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function tokens(s) { return norm(s).split(/[\s-]+/).filter(function (t) { return t && !STOP[t]; }); }
  function stem(t) { return t.length > 4 ? t.replace(/(ing|ed|es|s)$/, '') : t; }

  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    var prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  function close(a, b) {
    if (a.length < 4 || b.length < 4) return false;
    var d = lev(a, b);
    return d <= (Math.max(a.length, b.length) >= 7 ? 2 : 1);
  }

  // Score one entry. exact = whole-word or phrase hits; fuzzy = typo-level or prefix hits.
  function scoreEntry(entry, q, qt) {
    var exact = 0, fuzzy = 0;
    var hay = [entry.title].concat(entry.keys);
    var words = {};
    hay.concat(entry.desc).forEach(function (h) { tokens(h).forEach(function (w) { words[stem(w)] = 1; words[w] = 1; }); });
    entry.keys.forEach(function (k) { if (norm(k) === q) exact += 10; else if (q.length >= 3 && (' ' + q + ' ').indexOf(' ' + norm(k) + ' ') !== -1) exact += 4; });
    if (norm(entry.title).indexOf(q) !== -1 && q.length >= 3) exact += 6;
    qt.forEach(function (t) {
      var st = stem(t);
      if (words[t] || words[st]) { exact += 2; return; }
      if (t.length >= 4 && Object.keys(words).some(function (w) { return w.indexOf(t) === 0; })) { exact += 1; return; } // still typing
      var best = 0;
      Object.keys(words).forEach(function (w) {
        if (best >= 1) return;
        if (t.length >= 3 && w.indexOf(t) === 0) best = 1;
        else if (close(st, w) || close(t, w)) best = 1;
      });
      fuzzy += best;
    });
    return { exact: exact, fuzzy: fuzzy };
  }

  function search(query) {
    var q = norm(query), qt = tokens(query);
    if (!q) return { kind: 'empty', results: [] };
    if (!qt.length) qt = q.split(' ');
    var scored = INDEX.map(function (e) { var s = scoreEntry(e, q, qt); return { entry: e, exact: s.exact, fuzzy: s.fuzzy }; });
    var exact = scored.filter(function (s) { return s.exact > 0; }).sort(function (a, b) { return (b.exact + b.fuzzy) - (a.exact + a.fuzzy); });
    if (exact.length) return { kind: 'match', results: exact.slice(0, 6).map(function (s) { return s.entry; }) };
    var fuzzy = scored.filter(function (s) { return s.fuzzy > 0; }).sort(function (a, b) { return b.fuzzy - a.fuzzy; });
    if (fuzzy.length) return { kind: 'close', results: fuzzy.slice(0, 4).map(function (s) { return s.entry; }) };
    return { kind: 'none', results: [] };
  }

  var api = { search: search, INDEX: INDEX };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.CrownedSearch = api;

  // ---------- UI ----------
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var css = '.cs-btn{font:inherit;font-size:15px;color:#B9BAB3;background:transparent;border:1px solid #3A3B3F;border-radius:999px;padding:8px 14px;cursor:pointer;display:inline-flex;gap:6px;align-items:center}' +
    '.cs-btn:hover{color:#EDEDE8;border-color:#5A5B5F}' +
    '.cs-ov{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:1000;display:flex;justify-content:center;align-items:flex-start;padding:8vh 16px 16px}' +
    '.cs-box{width:100%;max-width:620px;background:#17181B;border:1px solid #2A2B2E;border-radius:18px;padding:16px;font-family:Inter,system-ui,sans-serif;color:#EDEDE8;max-height:80vh;overflow:auto}' +
    '.cs-in{font:inherit;font-size:18px;width:100%;box-sizing:border-box;color:#EDEDE8;background:#101113;border:1px solid #3A3B3F;border-radius:12px;padding:14px 16px}' +
    '.cs-in:focus{outline:2px solid #F2C14E;outline-offset:1px}' +
    '.cs-lbl{font-size:12px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:#F2C14E;margin:16px 4px 8px}' +
    '.cs-r{display:block;text-decoration:none;color:#EDEDE8;padding:12px;border-radius:12px}' +
    '.cs-r:hover,.cs-r:focus{background:#222327;outline:none}' +
    '.cs-r b{display:block;font-size:16px;font-weight:600}.cs-r span{display:block;font-size:14px;color:#B9BAB3;line-height:1.5;margin-top:2px}' +
    '.cs-none{padding:16px 4px;color:#B9BAB3;line-height:1.6}.cs-none a{color:#F2C14E}' +
    '.cs-x{float:right;background:none;border:0;color:#9A9B94;font-size:14px;cursor:pointer;padding:4px 0 8px}';

  function init() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cs-btn'; btn.setAttribute('aria-label', 'Search the site');
    btn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Search';
    var slot = document.querySelector('header nav') || document.querySelector('header');
    if (slot) slot.appendChild(btn);
    else { btn.style.cssText = 'position:fixed;top:16px;right:16px;z-index:999;background:#17181B'; document.body.appendChild(btn); }

    var ov, input, list, lastFocus;
    function open(prefill) {
      lastFocus = document.activeElement;
      ov = document.createElement('div'); ov.className = 'cs-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Search Crowned');
      ov.innerHTML = '<div class="cs-box"><button type="button" class="cs-x">Close (Esc)</button>' +
        '<input class="cs-in" type="search" placeholder="Search features, e.g. register, pricing, splits" aria-label="Search" autocomplete="off">' +
        '<div class="cs-list" aria-live="polite"></div></div>';
      document.body.appendChild(ov);
      input = ov.querySelector('.cs-in'); list = ov.querySelector('.cs-list');
      input.value = prefill || ''; render(); input.focus();
      input.addEventListener('input', render);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { var first = list.querySelector('.cs-r'); if (first) first.click(); }
        if (e.key === 'ArrowDown') { var f = list.querySelector('.cs-r'); if (f) { e.preventDefault(); f.focus(); } }
      });
      list.addEventListener('keydown', function (e) {
        var items = [].slice.call(list.querySelectorAll('.cs-r')), i = items.indexOf(document.activeElement);
        if (e.key === 'ArrowDown' && i < items.length - 1) { e.preventDefault(); items[i + 1].focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? items[i - 1] : input).focus(); }
      });
      list.addEventListener('click', function (e) { if (e.target.closest('.cs-r')) setTimeout(close, 0); });
      ov.addEventListener('click', function (e) { if (e.target === ov || e.target.classList.contains('cs-x')) close(); });
    }
    function close() { if (ov) { ov.remove(); ov = null; if (lastFocus) lastFocus.focus(); } }
    function item(e) { return '<a class="cs-r" href="' + esc(e.url) + '"><b>' + esc(e.title) + '</b><span>' + esc(e.desc) + '</span></a>'; }
    function render() {
      var r = search(input.value), html;
      if (r.kind === 'empty') html = '<div class="cs-lbl">Popular</div>' + INDEX.filter(function (e) { return /^(Instant royalty check|Register your songs|Pricing|Book a call)/.test(e.title); }).map(item).join('');
      else if (r.kind === 'match') html = '<div class="cs-lbl">' + (r.results.length === 1 ? 'Result' : 'Results') + '</div>' + r.results.map(item).join('');
      else if (r.kind === 'close') html = '<div class="cs-lbl">No exact match. Closest to “' + esc(input.value.trim()) + '”</div>' + r.results.map(item).join('');
      else html = '<div class="cs-none"><b style="color:#EDEDE8">No results found for “' + esc(input.value.trim()) + '”.</b><br>Try words like <i>register</i>, <i>pricing</i>, or <i>splits</i>, or <a href="mailto:jordanpetan05@gmail.com?subject=' + encodeURIComponent('Question about Crowned: ' + input.value.trim()) + '">ask us directly</a>.</div>';
      list.innerHTML = html;
    }
    btn.addEventListener('click', function () { open(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && ov) close();
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      if (e.key === '/' && !ov && !/INPUT|TEXTAREA|SELECT/.test(tag)) { e.preventDefault(); open(); }
    });
    var q = new URLSearchParams(location.search).get('search');
    if (q) open(q);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
