// Crowned: tiny shared helpers. Counts key funnel moments (daily totals only, no cookies or personal data),
// remembers where a visitor first came from so signups can say "Came from: instagram", and fills it into forms.
(function () {
  'use strict';
  function track(name) {
    try {
      var body = JSON.stringify({ name: name });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/event', new Blob([body], { type: 'application/json' }));
      else fetch('/api/event', { method: 'POST', body: body, headers: { 'content-type': 'application/json' }, keepalive: true });
    } catch (e) { /* never block the page */ }
  }
  window.crownedTrack = track;

  // First-touch source: ?ref= or ?utm_source= wins, then the referring site.
  var KEY = 'crowned_source', source = '';
  try {
    var q = new URLSearchParams(location.search);
    var tag = q.get('ref') || q.get('utm_source');
    if (tag) { tag = tag.replace(/[^\w.\-]/g, '').slice(0, 40); if (q.get('utm_campaign')) tag += '/' + q.get('utm_campaign').replace(/[^\w.\-]/g, '').slice(0, 40); }
    var refHost = '';
    if (!tag && document.referrer) { try { refHost = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) {} if (refHost === location.hostname) refHost = ''; }
    source = localStorage.getItem(KEY) || '';
    if (!source && (tag || refHost)) { source = tag || refHost; localStorage.setItem(KEY, source); }
  } catch (e) {}
  window.crownedSource = function () { return source || 'direct'; };
  function fillSource() {
    var inputs = document.querySelectorAll('input[name="source"]');
    for (var i = 0; i < inputs.length; i++) if (!inputs[i].value) inputs[i].value = window.crownedSource();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fillSource); else fillSource();

  // Page views for the pages that matter in the funnel.
  var views = { '/': 'home_view', '/index.html': 'home_view', '/check.html': 'check_view', '/register.html': 'register_view', '/how-it-works.html': 'how_view', '/help.html': 'help_view' };
  // Cloudflare serves pages without ".html" too (e.g. /check), so count those as well.
  var view = views[location.pathname] || views[location.pathname + '.html'];
  if (view) track(view);

  // Any element with data-track="event_name" counts when clicked.
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-track]');
    if (el) track(el.getAttribute('data-track'));
  });
})();
