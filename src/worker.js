// Crowned: Cloudflare Worker. Handles /api/* and /admin; everything else is served from ./public.
import { onRequestGet as spotifyArtist } from './spotify-artist.js';
import { onRequestPost as submit } from './submit.js';
import { onRequest as admin } from './admin.js';
import { onRequest as creditsProxy } from './credits-proxy.js';
import { onRequestPost as event } from './events.js';
import { onRequest as kit } from './kit.js';
import { runMonitor } from './monitor.js';

const CANONICAL_HOST = 'crownedmusic.com';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;
    const c = { request, env, ctx, params: {} };
    // One home address: send page visits on the old workers.dev address and www to crownedmusic.com.
    // API calls keep working on every address so nothing in flight breaks.
    if (url.hostname !== CANONICAL_HOST && !p.startsWith('/api/') && (url.hostname.endsWith('.workers.dev') || url.hostname === 'www.' + CANONICAL_HOST)) {
      return Response.redirect('https://' + CANONICAL_HOST + p + url.search, 301);
    }
    try {
      if (p === '/api/health') return new Response(JSON.stringify({ ok: true, version: 3,
        spotify_keys: !!(env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET), admin_password: !!env.ADMIN_PASSWORD, signup_storage: !!env.SUBMISSIONS, credits_key: !!env.CREDITS_API_KEY, email_key: !!env.RESEND_API_KEY, stripe_key: !!env.STRIPE_SECRET_KEY, payment_link: !!env.STRIPE_PAYMENT_LINK }),
        { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
      if (p.startsWith('/api/credits/')) { c.params.path = p.slice('/api/credits/'.length).split('/').filter(Boolean); return await creditsProxy(c); }
      if (p === '/api/spotify-artist') return request.method === 'GET' ? await spotifyArtist(c) : new Response(null, { status: 405 });
      if (p === '/api/event') return request.method === 'POST' ? await event(c) : new Response(null, { status: 405 });
      if (p === '/api/submit') return request.method === 'POST' ? await submit(c) : new Response(null, { status: 405 });
      if (p.startsWith('/api/kit/')) return await kit(c);
      if (p === '/admin' || p === '/admin/') return await admin(c);
      if (p.startsWith('/api/')) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: { 'content-type': 'application/json' } });
    } catch (e) {
      console.error('worker error', p, e && e.message);
      return new Response(JSON.stringify({ error: 'server_error' }), { status: 500, headers: { 'content-type': 'application/json' } });
    }
    return env.ASSETS.fetch(request);
  },
  // Daily cron: monthly re-checks for Registration Kit buyers.
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runMonitor(env).catch(e => console.error('monitor failed', e && e.message)));
  }
};
