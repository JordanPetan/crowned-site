# Crowned

Landing page, instant royalty checker, and registration helper for Crowned. Hosted on Cloudflare Pages; every push to `main` deploys.

## Pages
- `index.html`: landing page with the free-check signup form
- `check.html` + `checker.js`: instant MLC check (credits.fm data, Spotify fallback for newer artists)
- `register.html`: registration checklist builder
- `next.html`: what to do after registering
- `privacy.html`, `terms.html`, `thanks.html`
- `search.js`: site search on every page

## Cloudflare Functions (`functions/`)
- `api/credits/[[path]].js`: proxy to the credits.fm API
- `api/spotify-artist.js`: artist tracks + ISRCs from Spotify (logic in `lib/spotify.js`)
- `api/submit.js`: saves form signups to KV
- `admin.js`: private signups page at `/admin` (password protected), with CSV download

## Cloudflare settings
- KV namespace binding: `SUBMISSIONS`
- Environment variables (secrets): `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, `ADMIN_PASSWORD`
- Build: no build command, output directory `/`

## Tests
`node --test tests/checker.test.js tests/search.test.js tests/spotify-fn.test.mjs tests/functions.test.mjs`
