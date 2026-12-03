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
  var views = { '/': 'home_view', '/index.html': 'home_view', '/check.html': 'check_view', '/register.html': 'register_view', '/how-it-works.html': 'how_view' };
  // Cloudflare serves pages without ".html" too (e.g. /check), so count those as well.
  var view = views[location.pathname] || views[location.pathname + '.html'];
  if (view) track(view);

  // Any element with data-track="event_name" counts when clicked.
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-track]');
    if (el) track(el.getAttribute('data-track'));
  });
})();

// Scroll reveal for every page: blocks rise and sharpen as they come into view (styles in site.css).
(function () {
  'use strict';
  try { if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}
  if (!('IntersectionObserver' in window)) return;
  function run() {
    var root = document.documentElement, items = [].slice.call(document.querySelectorAll('.r'));
    if (items.length < 4) {
      var sel = 'main > section, main > div, body > section, .wrap > section, .card, .hist, .box, h1, h2, footer';
      [].slice.call(document.querySelectorAll(sel)).forEach(function (el) {
        if (el.closest('[hidden], .site-head, form, .cs-ov, [data-no-reveal]')) return;
        if (el.classList.contains('r') || (el.parentElement && el.parentElement.closest('.r')) || el.querySelector('.r')) return;
        el.classList.add('r'); items.push(el);
      });
    }
    if (!items.length) return;
    root.classList.add('rv');
    items.forEach(function (el) {
      if (el.style.transitionDelay) return;
      var sibs = [].filter.call(el.parentNode.children, function (c) { return c.classList.contains('r'); });
      el.style.transitionDelay = Math.min(sibs.indexOf(el), 4) * 80 + 'ms';
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
    requestAnimationFrame(function () { items.forEach(function (el) { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }); });
    // Safety: never leave anything invisible (e.g. printing, odd browsers).
    setTimeout(function () { items.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top < innerHeight) el.classList.add('in'); }); }, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
