# Crowned

Landing page, instant royalty checker, and registration helper for Crowned. Hosted as a Cloudflare Worker with static assets; every push to `main` deploys (`npx wrangler deploy`).

## Pages (`public/`)
- `index.html`: landing page with the free-check signup form
- `check.html` + `checker.js`: instant MLC check (credits.fm data, Spotify fallback for newer artists)
- `register.html`: registration checklist builder
- `how-it-works.html`: every step in detail, payout timeline, 2027 deadline, full FAQ
- `next.html`: what to do after registering
- `privacy.html`, `terms.html`, `thanks.html`
- `search.js`: site search on every page

## Worker (`src/`)
- `worker.js`: routes `/api/*` and `/admin`; everything else is served from `public/`
- `credits-proxy.js`: `/api/credits/*` proxy to the credits.fm API
- `spotify-artist.js` + `spotify.js`: `/api/spotify-artist`, artist tracks + ISRCs from Spotify
- `submit.js`: `/api/submit`, saves form signups to KV
- `admin.js`: private signups page at `/admin` (password protected), with CSV download

## Cloudflare settings
- KV namespace binding: `SUBMISSIONS` (declared in `wrangler.jsonc`, created automatically on deploy)
- Environment variables (secrets): `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `ADMIN_PASSWORD`
- Config: `wrangler.jsonc`

## Tests
`node --test tests/checker.test.js tests/search.test.js tests/spotify-fn.test.mjs tests/functions.test.mjs tests/spotify-paged.test.mjs`
