# Crowned

Landing page and instant royalty checker for Crowned (crowned-royalties.netlify.app).

- `index.html`: landing page with the free-check signup form (Netlify Forms)
- `check.html` + `checker.js`: instant MLC check using the free credits.fm API
- `thanks.html`: page shown after signup
- `tests/`: run `node --test tests/checker.test.js tests/spotify-fn.test.mjs tests/search.test.js` to test the checker logic

Pushing to `main` deploys the site on Netlify.

## Spotify lookup (for newer artists)

`netlify/functions/spotify-artist.mjs` pulls an artist's tracks and ISRCs from the Spotify Web API when the artist isn't in the credits.fm index. It needs two Netlify environment variables: `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` (from a free app at developer.spotify.com). Without them, the checker falls back to the registration checklist.
