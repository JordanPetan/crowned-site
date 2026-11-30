// Proxies /api/credits/* to the credits.fm API so browsers don't hit cross-site limits.
const UPSTREAM = 'https://api.credits.fm/v1/';
const ALLOWED = /^(artist\/[A-Za-z0-9]{22}|isrc\/[A-Za-z0-9]{12}|batch|lookup)$/;

// With a free credits.fm key (Cloudflare secret CREDITS_API_KEY) the limit rises from 15 to 300 lookups a minute.
export async function onRequest({ request, params, env }) {
  const path = (params.path || []).join('/');
  if (!ALLOWED.test(path)) return new Response(JSON.stringify({ error: 'not_allowed' }), { status: 404, headers: { 'content-type': 'application/json' } });
  if (!['GET', 'POST'].includes(request.method)) return new Response(null, { status: 405 });
  const url = UPSTREAM + path + new URL(request.url).search;
  const init = { method: request.method, headers: { accept: 'application/json', 'user-agent': 'Crowned (crowned royalty checker)' } };
  if (env && env.CREDITS_API_KEY) init.headers['x-api-key'] = env.CREDITS_API_KEY;
  if (request.method === 'POST') { init.headers['content-type'] = 'application/json'; init.body = await request.text(); }
  const r = await fetch(url, init);
  const headers = { 'content-type': r.headers.get('content-type') || 'application/json' };
  if (request.method === 'GET' && r.ok) headers['cache-control'] = 'public, max-age=600';
  return new Response(r.body, { status: r.status, headers });
}
