# Crowned site: working rules

- Log every change. Add a dated line at the top of CHANGELOG.md for each change you make (site, pricing, copy, design, setup, business decisions), and add the same entry as a new top row in the "Crowned changelog" doc: https://claude.ai/artifact/YC7Y6vPLnGD6w4JmpD4eNa
- Pushing to main deploys the live site (Cloudflare Workers Builds) within a couple of minutes.
- Run the tests before pushing: node --test tests/*.test.*
- Design: black + gold "Dark" design (Dec 2026): Inter Tight headings + Inter body, #000 background, gold #e9c873 with gradient gold buttons, lit glass tiles, frosted sticky header. Shared styles live in public/site.css (loaded last on every page); scroll reveals in crowned.js. Minimal text, chic and clear.
- Text: NEVER an overwhelming amount of text, on any change. Headlines a few words, at most one short line under them, no paragraphs on the homepage. When in doubt, cut. Natural musician phrasing, not clipped AI fragments.
- Voice: modeled on high-end tech company language (Apple, Stripe, Spotify): confident, polished, precise, never slangy or low-level, while staying appealing and relatable to musicians (their real terms: catalog, release, ASCAP/BMI, The MLC). Real sentences, not robotic AI patterns (punchy three-beat fragments, slogan triplets, checkmark lists, "No cut, ever"). Check every change against this.
- Price: free check, free full report and free guides; the Registration Kit is $20 one time (Stripe). No other tiers, and nothing that needs manual work (calls, hand-made reports).
