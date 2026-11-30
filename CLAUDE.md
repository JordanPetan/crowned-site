# Crowned site: working rules

- Log every change. Add a dated line at the top of CHANGELOG.md for each change you make (site, pricing, copy, design, setup, business decisions), and add the same entry as a new top row in the "Crowned changelog" doc: https://claude.ai/artifact/YC7Y6vPLnGD6w4JmpD4eNa
- Pushing to main deploys the live site (Cloudflare Workers Builds) within a couple of minutes.
- Run the tests before pushing: node --test tests/*.test.*
- Design: keep the original dark + gold look (Space Grotesk + Inter, #101113 / #F2C14E). Less text, chic and clear.
- Price: free check, free full report and free guides; the Registration Kit is $20 one time (Stripe). No other tiers, and nothing that needs manual work (calls, hand-made reports).
