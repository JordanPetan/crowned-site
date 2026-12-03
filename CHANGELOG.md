# Crowned changelog

Every change to Crowned, newest first. The same log, easier to read, is at
https://claude.ai/artifact/YC7Y6vPLnGD6w4JmpD4eNa

Dates from 2026-11-27 on come from this repo's commit history; earlier entries come from planning chats.

## 2026-12-02
- Functionality audit: walked every flow end to end with a test browser (homepage link box -> instant check -> results -> report email -> full report; homepage report form -> report; report -> kit paywall -> Stripe return -> kit unlock with songs filled in -> checklist; not-found artist; Not getting paid; split sheet; After you register). All pass, no script errors.
- Kit: if checkout isn't available, the buy button now sends people to the free guides with a short note, instead of a dead "Coming soon" button.
- Accuracy: check page no longer mentions a "full manual check" (we don't do manual work; it now points to the free full report); site search now says refunds are within 14 days, matching the terms.
- Emails (report, kit, monthly re-check) restyled to the new black + gold look and Crowned wordmark.
- Homepage: "Free to check, with results in about a minute."; hero line says "checks your catalog" instead of "scans your entire catalog". Share button on results is now a secondary button.
- Copy: homepage re-voiced in polished tech-company language ("Crowned scans your entire catalog for the songwriter royalties your distributor never collects."; "Your royalties flow through four separate organizations."; "Built by a working musician."; "Get your complete royalty report."). Voice rule in CLAUDE.md updated.
- Copy: homepage rewritten in a casual musician voice ("Your streams earned more than your distro pays out. Let's find the rest."; steps mention your whole catalog; tile names ASCAP / BMI, The MLC, SoundExchange, AFM & SAG-AFTRA Fund; founder tile "Made by a musician, for musicians." with a line from Jordan). Removed "No cut, ever" everywhere (terms now say "No percentage") and the checkmark trust list. Voice rule added to CLAUDE.md.
- Homepage: headline back to "Your music. Your money. Go get it." (sub: "We find the royalties your distributor doesn't pay you."). The $20 price is off the landing page (now shown only after more clicks: kit page, check results, How it works); pricing tile is "Free to check. No cut, ever." and the nav Pricing link is gone.
- Copy: homepage cut back to the essentials (one short line under the headline, 2-4 word steps, no paragraphs). Pricing: "Free to check. $20 to register." / "Publishing companies keep 15-20%. We take nothing." New standing rule in CLAUDE.md: never an overwhelming amount of text.
- Setup: browsers now re-check pages on every visit (Cache-Control: max-age=0, must-revalidate), so site updates show right away instead of an old cached copy.
- Copy: homepage rewritten in plainer musician language with full sentences instead of clipped fragments. New headline "Get the royalties your songs already earned."; explains that distributors only pay for the recording; four-places tile names Publisher share, Streaming mechanicals, Digital radio, Session players; pricing now "The check is free. Registering is $20, one time." (dropped "Not 20% forever").
- Design: new site-wide "Dark" design (picked from the Claude Design mockups). Black background, metallic gold accents, lit glass tiles, frosted sticky header, Inter Tight + Inter. New shared stylesheet public/site.css applied to every page; new crown logo.
- Homepage rebuilt with far less text: "Find your missing royalties.", one link box, an example report (songs tagged Unclaimed / Paid), 3 steps, "We check every place money hides", "100% of your royalties stay yours", "$20 once. Not 20% forever.", and the free report form. The 2027 deadline is now a small link above the headline.
- Motion: blocks on every page rise and sharpen into view while scrolling (off with Reduce Motion).
- Phones/iPads: headers stay on one line, link box stacks, no sideways scrolling; checked every page at 390, 820 and 1440 px.
- Fixes: garbled "Â·" on the check page's kit button; guide steps showed bold words on their own lines; site search's "Where your money is hiding" now opens How it works.

## 2026-11-29
- Pricing: $20 Registration Kit (one time, Stripe). The guided checklist (register.html) is now the kit: songs filled in, every step in order, split sheets, co-writer message, plus monthly automatic re-checks emailed to the buyer. Free stays free: instant check, full report and guides. Positioning everywhere: registering yourself is free and doable; the kit makes it easy; publishing companies charge up to 5x more upfront and keep 15-20%.
- Backend: /api/kit/config, /api/kit/claim (confirms the Stripe Checkout Session is paid, creates the kit, emails the kit link), /api/kit/me; kit.html return page; daily cron runs monthly re-checks (a few kits per run). Needs STRIPE_SECRET_KEY (secret) and STRIPE_PAYMENT_LINK (text). Admin shows kits sold and kit funnel counts.
- Fix: How it works no longer says we check every system automatically (only The MLC is automatic; the report points to the rest). The results box no longer says "Want us to fix it?".
- Terms (kit price, 14-day refund) and privacy (Stripe, Resend, monthly re-checks) updated.
- Free report email: when someone asks for their report, Crowned emails them the link from reports@crownedmusic.com through Resend (free tier). Turns on when the RESEND_API_KEY secret is set; /admin shows each request's email status and an "Open their report" link; /api/health shows email_key.
- Report: grammar fix in the to-do list ("fills it in" for one song).
- Free full report is now automatic: new /report.html builds it instantly (MLC check of every song, plus personal steps and official lookup links for ASCAP/BMI, SoundExchange and the AFM & SAG-AFTRA Fund, and a to-do list). The homepage form and the email box on check results open it right away instead of promising a report "within a week". Removed the dollar-estimate promise (the report doesn't estimate amounts). New funnel count: "Full reports opened".
- Fix: dashboard variables were wiped on each GitHub deploy (the credits key disappeared); wrangler now keeps them ("keep_vars": true). Key re-added as a Secret.
- Setup: credits.fm API key added as the CREDITS_API_KEY secret (lookup limit 15 -> 300 a minute; /api/health shows credits_key: true). Site submitted to Google Search Console with its sitemap.
- Fix: the floating "Check my songs free" button on phones showed in a plain serif font; the homepage now sets its font page-wide. Full test pass done on crownedmusic.com: all pages load, Spotify and Apple Music checks, error messages, free report form, DIY checklist, not-getting-paid tool, split sheet, site search, redirects, phone layout.
- Domain: crownedmusic.com is live (bought on Cloudflare, connected as a Worker custom domain). Canonical links, share previews, sitemap and robots point to it; the old workers.dev address and www redirect there (API calls still work on every address).
- Fix: Apple Music artist links never worked (the data source only reads album/song links). They now match the artist's exact name on Spotify (the most-followed profile if several share the name), and ask for the Spotify link if there's no exact match.
- Fix: dead source links in the publisher-share guide (two BMI pages, one Audiomack page) replaced with BMI's current Royalty Policy Manual.
- Ready for a free credits.fm API key (Cloudflare secret CREDITS_API_KEY), which raises the lookup limit from 15 to 300 a minute; /api/health shows whether it's set.
- Pricing: Crowned is free for now. Removed every $20 mention and the paid help/call boxes (homepage, results, checklist, After you register, Not getting paid, guides, How it works, terms, site search). Pricing section now shows two $0 cards: Free Check and Registration checklist. The free full report stays.
- Search: homepage title now says what Crowned is ("Free check for unclaimed music royalties"); added an IndexNow key so Bing and others can be told about new pages.
- Reverted: removed the $20 call page (/help.html) and its backend form type and counters. Pricing, the DIY checklist page, How it works and the results "Want us to fix it?" button are back to how they were before. The checker accuracy fixes and the removed manual-check header link stay.
- Checker accuracy: a song now counts as registered when the MLC data has its writers or song code, even if this recording isn't linked yet (was wrongly "not registered"; e.g. Radiohead showed 64/100 "need attention"). "No publisher" only when no writer has one. Those cases moved to a "registered, worth a quick look" bucket that no longer counts as needing attention. Softer, honest wording on results and the not-found message.
- Product: new /help.html, a real way to book the $20 "register with us" call (was only a mailto at the bottom of the DIY checklist). Results now offer two clear choices: "Book a $20 call" or "Do it myself, free". Homepage pricing explains the call and links to both; register.html is labeled as the free do-it-yourself path; How it works step 1 no longer describes the DIY form.
- Backend: "help" form type saved to KV, shown on /admin as "$20 call request"; new funnel counts (help_click, help_view, help_request).
- Check page: removed the "Get a full manual check" header link. The free full report itself is unchanged.
- Fix: page-view counts now work on the clean URLs Cloudflare serves (/check, /register), so check-page visits get counted.
- Copy: homepage hero now says what Crowned does ("Crowned finds unclaimed royalties from your songs and registers them for you, for $20 once."); "unclaimed song money" -> "unclaimed royalties" in the 2027 banner; section title "4 places royalties go unclaimed"; step 3 "We register your songs".
- Outreach: 8 ready-to-paste helpful Reddit comments (common royalty questions, no links) added to the growth plan doc.
- Outreach: 4 ready-to-paste Reddit posts added to the growth plan doc (WATMM, musicmarketing, chicagomusic, Songwriting).
- Outreach: 10 personal email drafts in Gmail to small Chicago artists with public booking emails (not sent; need a mailing address in the signature first).
- Project: started this changelog (here and in the Crowned changelog doc).
- Design: back to the original dark + gold look (Space Grotesk/Inter). Shorter copy; sections blend with soft gradients; content eases in on scroll (off with reduced motion); phone header on one line.
- Design: tried a serif "premium" redesign (Bodoni Moda, plum + gold, animated example check, scroll-filled trail). Rejected and rolled back the same day.
- Pricing: one flat $20 one-time price; removed the $30 big-catalog tier everywhere.
- How it works: wider page, two columns on iPad/desktop. All pages checked at iPhone, iPad and desktop widths.
- Guides: added /guides/mlc-registration, /guides/soundexchange, /guides/publisher-share; guide links moved to the footer.
- Accuracy: only ASCAP writer-only members miss the publisher half (BMI pays both shares to self-published writers).
- Growth: launch kit added to the growth plan doc (artist DMs, studio pitch, Reddit post, video scripts).

## 2026-11-28
- Growth: Growth & Conversion Plan doc (funnel audit, business model, channels, 30-day plan).
- Conversion: hero link box, trust lines, founder note, sticky phone CTA; one-field email capture on every instant-check result.
- Tracking: /api/event daily funnel counts and first-touch "source" on signups, shown on /admin.
- Sharing/SEO: thank-you share prompt, og.png, OG tags, FAQ schema, sitemap.xml, robots.txt.
- Checker: Spotify fallback pages across several small requests (up to 100 songs) instead of stopping around 17.
- Pricing: $40 -> $19 one time + $30 for 25+ songs (later replaced by $20 flat).
- Content: shorter homepage; new how-it-works.html (steps, payout timeline, 2027 deadline, FAQ).
- Setup: GitHub push access approved (push to main deploys via Cloudflare); Cloudflare connector connected.
- Business model: considered contingency pricing; stayed with a one-time fee.
- Payouts: pay after registration, payout timeline, unpaid.html checker, progress emails on /admin.
- Registration: even co-writer splits by default, live total, split-sheet.html.
- Fixes: iOS date inputs, hidden buttons, blank co-writer message, checker CTA wrap.

## 2026-11-27
- Hosting: moved from Netlify (credits used up) to Cloudflare Workers at crowned.jordanpetan05.workers.dev; KV signups, private /admin, /api/health.
- Checker: Spotify lookups within Cloudflare's 50-request limit and Spotify rate limits; error logging.
- Content: hero "Your Music. Your Money. Go Get It."; automatic release dates.
- Registration: next.html (after-you-register guide).
- Checker: past checks + changes, site search, shareable results, prefilled registration, Spotify fallback for newer artists, credits.fm proxy.
- Legal: register.html checklist, privacy.html, terms.html.
- Launch: landing page, signup form, instant royalty checker.

## Before the site (November 2026)
- Pricing: $40 one-time main tier (cap: under $50).
- Brand: renamed Backpay -> Crowned; tagline "Don't let the labels cash your checks."
- 2026-11-16: first checker built (Spotify/Apple Music link -> MLC match status -> report); Netlify hosting set up.
- 2026-11-16: $99 setup fee cut to $29; only Spotify and Apple Music links supported.
- 2026-11-16: idea chosen (unclaimed royalty recovery for indie musicians); business plan and first landing page.
