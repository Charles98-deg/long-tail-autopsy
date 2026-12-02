# Trending Autopsy: PRD

Dec 2, 2026 · @Shar-le

## Summary

Trending Autopsy is a public, phone-first website plus a pre-registered study. It answers one question for Solana traders and the writers who cover them: when a young pool reaches the top 40 of Coingecko's onchain trending list, does its token lose at least 80% of its liquidity within 72 hours more often than comparable pools that never trended?

The product is a real, shipped tool, not a demo. It shows what is trending now, what happened to every pool that trended before, and a number a writer can quote with an interval and a method link. It gives facts and a measured rate, never buy or sell advice.

As of 2 Dec 2026 the method is published but nothing is collecting yet. The collector, an always-on host and the public site are the work ahead.

**Decision this PRD asks for:** ship the free product first, and treat every revenue path in this document as a hypothesis to test with two or three target readers before anything paid is built.

## Problem and reader

**Readers:** two groups. Solana traders are the larger group. They use it on a phone to check a pool before or after they trade, and they are who we test with first and collect feedback from. Newsletter writers and researchers use it for a citable number. The study's own reader definition in METHODOLOGY does not change.

**The gap (a hypothesis, not yet verified):** trending lists show what is hot now but say nothing about what happened to earlier pools. A writer who wants to say "trending pools often lose their liquidity" has no sourced base rate to point to. Two interviews with target readers, planned before 8 Dec, exist to check this.

The four jobs the product must do:

1. See what is trending now, and how old and how liquid each pool is.
2. See what happened to every pool that trended before, with one permalink per pool.
3. Get a number to quote, with an interval and a link to the method.
4. Check it: every number links to its definition, its data hash and, for pools, to Solscan.

The product never gives advice: no buy or sell calls, no "safe" or "scam" labels, no invented risk score.

## How it works

A single collector turns Coingecko's trending lists into a public record of what happened to every pool that trended.

1. **Sweep.** The collector polls Coingecko's onchain trending lists (24-hour, 6-hour and 1-hour) for Solana.
2. **Snapshot at entry.** When a pool enters the top 40, it records the pool's liquidity and the token's total liquidity across all its pools at that moment, and draws up to three matched controls on the spot.
3. **Follow up.** Each pool and control is re-polled at 1, 6, 24, 48 and 72 hours. Every gap in polling is logged.
4. **Analyse.** The matched study compares collapse rates between trending pools and controls, and writes derived aggregates with data hashes.
5. **Publish.** A static site shows the four surfaces from stored snapshots. A random sample of pools is checked against Solana RPC and shown as the Chain check.

&#91;embedded content: data flow · 5 stages, one privacy boundary\]

Raw Coingecko responses stop at the dashed line. Only derived numbers and their hashes cross it.

## How people use it

Most visitors will come from a link in X, Telegram or a newsletter, on a phone. So every screen is designed for a 375-pixel-wide screen first, and nobody signs up.

| Who | Arrives from | Does | Leaves with |
| --- | --- | --- | --- |
| Trader looking at a trending pool | A link, or the home page | Opens the live board, taps the pool, sees its age and liquidity, and how earlier pools of similar age and size fared | Facts to decide with. No advice |
| Trader after a rug | Pastes the pool or token address into search | Opens that pool's record: liquidity at 1h, 6h, 24h, 48h and 72h, and its status | A permalink to share |
| Newsletter writer or researcher | The finding page, usually on desktop | Reads the headline with its interval, opens the method, copies "Cite this" | One sentence with a number and a link |
| Judge or reviewer | The README | Checks the chain-check table and the Solscan links | Evidence the numbers are real |

**Three flows to design around:**

1. **Paste an address, get the answer.** Every page has a search box that takes a pool or token address. Tickers repeat on Solana, so search by address. If several pools match, list them and let the person pick.
2. **Share a pool's record.** Each pool page sets its link preview to the pool name and status, so a link pasted into X or Telegram shows the result before anyone taps it.
3. **Tell us what's wrong.** A "What's missing?" link on every page opens a three-question form. Next to it is the request-a-study button decided on 2 Dec.

**Feedback loop:** share public v0 with traders through Superteam Nigeria, X and Telegram groups. Read every response, fix the top issue each week and log changes in docs/EVIDENCE.md. Track visits, searches, shares and feedback count. That tells us what to build next, rather than guessing.

## Lessons from Coingecko's case studies

Coingecko's three case studies praise the same things: the answer is on the first screen, every number has a plain meaning, and the data is exact enough to trust. Read 2 Dec 2026.

| Case study | What they did | What Trending Autopsy takes from it |
| --- | --- | --- |
| [Brave Search](https://www.coingecko.com/learn/brave-browser-case-study) | Prices and charts appear right in search results, so nobody opens another tab | The answer comes on the first screen: paste an address, see the pool's record. Link previews carry the status into X and Telegram |
| [ChainGPT](https://www.coingecko.com/learn/chaingpt-case-study) | Pairs each raw number with a plain sentence. Shows a picker when a ticker matches several tokens. Caches frequent requests | One plain sentence per pool, written by fixed rules, not AI (the brief bans AI verdicts). Search by address, with a picker. The site reads stored snapshots and never calls the API live |
| [Summ](https://www.coingecko.com/learn/summ-case-study) | Values each transaction at the exact time and venue, because trust is the product | Exact poll times and pool-level (per-DEX) data on every record. Every number links to its method and data hash |

Each case study also maps endpoints to features and reports results in numbers. The README should do both: a table of endpoint to surface, and real usage numbers after launch. That is the shape of a story Coingecko publishes, which is also a route to partnership.

## The study behind the number

The number comes from a pre-registered matched study (METHODOLOGY v0.4, committed 2 Dec before any data was collected). It is the reason a writer can trust the figure.

- **Event:** a young Solana pool enters the top 40 of Coingecko's onchain trending list.
- **Primary outcome, token collapse:** within 72 hours the pool's liquidity falls to 20% or less of its level at entry, and the token's total liquidity across all its pools falls to 20% or less at the same poll.
- **Migration is reported separately:** if the pool drains but the token's total stays above 20%, liquidity moved to another pool and does not count as collapse.
- **Controls:** pools that never trended, matched on DEX, age and liquidity, chosen at the moment the treated pool enters the list so they cannot be rebuilt later with hindsight. Up to three per event.
- **Two cohorts:** a discovery cohort from collection start to 8 Dec, and a confirmation cohort of events entering the list on 9 to 11 Dec. The confirmation cohort is scored once, on 14 Dec. Until then no aggregate, chart or text may include its outcomes.
- **Fixed rules:** definitions change only by a dated amendment in the methodology changelog, and never after the outcomes they affect are seen.

**What the finding can say:** how often trending pools collapsed compared with matched controls, inside these definitions and these dates.

**What it cannot say:** that trending causes collapse, or anything about pools outside the list definition. A price crash alone can cut USD liquidity on some pool types, so the methodology reports removal-driven and price-driven outcomes beside the headline. The site labels the headline PROVISIONAL until 14 Dec.

A study gate on 3 Dec counts events only. If the top-40 list yields too few, the pre-registered fallback ladder relaxes the list definition (6-hour list, 1-hour list, then top 100) and the numbers are reported as they fall.

## Scope

Four surfaces ship, plus a feedback and request-a-study link, and nothing else. The list is short on purpose: a solo build with a hard deadline of 15 Dec 12:00 UTC.

**Ships**

1. **Live board:** pools currently in the trending list, with age, liquidity, 24h volume and a small liquidity line.
2. **Autopsy ledger:** every pool that entered the top 40 since collection began, with its status at each follow-up poll.
3. **The finding:** the headline estimate against matched controls, with interval, curves, sensitivity table and plain limitations.
4. **Citation kit:** a "Cite this" block on every number, plus downloadable CSV or JSON of derived aggregates.
5. **Feedback and requests:** a "What's missing?" form and a "Request a custom study (after 15 Dec)" button, added 2 Dec. Add both to PRODUCT.md before building them.

Solana is visible in the product through a "Chain check" table, a random sample of pools cross-checked against Solana RPC, and a Solscan link on every pool.

**Deliberately not built:** wallet connect or signing, trading or swaps, alerts or bots, accounts and login, token launches, other chains, AI-written risk verdicts, native mobile apps (the website itself is phone-first), anything that needs webhooks.

**Stretch, only after the four are live and tested:** a weekly auto-written note.

## Design direction

The board and ledger should be dark, dense and calm, the way traders already read GeckoTerminal and DefiLlama. The finding page should be light and editorial, like Our World in Data: one chart, its source and "Cite this". Borrow patterns from these sites, not their branding. Measurements were taken from each live site on 2 Dec 2026.

| Reference | Use it for | What it uses |
| --- | --- | --- |
| [GeckoTerminal Solana pools](https://www.geckoterminal.com/solana/pools) | Board rows traders already know | Black background, Geist Sans, 12px body, 4px spacing unit, Tailwind and shadcn |
| [DefiLlama](https://defillama.com/) | Dense sortable tables with little noise | Near-black #090B0C, Inter at 14px throughout, one blue accent, 6px corners, Tailwind and shadcn |
| [Our World in Data chart page](https://ourworldindata.org/grapher/life-expectancy) | The finding: one chart, its sources, cite and download | Light background, Lato body, Playfair Display headings, one dark-blue link colour, 4px corners |

**Trending Autopsy's own system** (written as DESIGN.md before any screen is built):

- **The 72-hour strip is the signature element.** Each pool gets five marks, for 1h, 6h, 24h, 48h and 72h, showing liquidity at each poll. It fits a 375px screen and makes the product recognisable.
- **Status colours carry meaning only.** Alive, collapsed, migrated, unknown, too early and pending confirmation each get a colour and a text label. Colour is never the only signal.
- **One accent colour of its own.** Not GeckoTerminal's violet or DefiLlama's blue.
- **Tabular figures** for every number, so columns line up.
- **On a phone:** board rows become cards, search stays at the top, tap targets are at least 44px.
- **"Powered by Coingecko"** on every page, at 10px or larger, as API Terms clause 4.4 requires.
- **Empty states say what is missing and why.** No sample rows, ever.

## Requirements and acceptance

Each surface is done only when its acceptance test passes on the public URL, logged out.

| Surface | Must do | Done when |
| --- | --- | --- |
| Live board | Show pools in the trending list with age, liquidity, 24h volume, change in liquidity since entry, Solscan link, a "last updated" time | Data older than 30 minutes is visibly marked stale |
| Autopsy ledger | One row per pool that entered the top 40: entry time, liquidity at 1h, 6h, 24h, 48h, 72h, status (alive, collapsed, migrated, unknown, too early) | Sortable and filterable by DEX; one permalink per pool; confirmation-cohort rows show "pending confirmation scoring" until 14 Dec |
| The finding | Headline estimate with interval, cumulative-incidence curves, discovery and confirmation cohorts separately, sensitivity table, limitations | Labelled PROVISIONAL until 14 Dec; every figure traces to a data hash or a test |
| Citation kit | "Cite this" with date, version, method link and data hash; CSV or JSON of derived aggregates | Never contains raw Coingecko responses |
| Chain check | Random sample of pools cross-checked against Solana RPC | Sample size, matches within tolerance and mismatches listed |

**Always true**

- Empty states say what is missing and why. No fabricated, seeded or hard-coded data.
- "Data by Coingecko API" appears wherever its data is shown. Any score computed here is labelled as ours.
- The browser never calls the Coingecko API. The site reads stored snapshots only.
- After the key expires the site shows "collection paused, last updated \<time>" and stays a correct, citable archive.
- README sections the hackathon kit asks for: how Coingecko API is used, how Solana is used, an `.env.example`, and 2 to 4 real screenshots. (Taken from Claude Code's summary of the kit on 2 Dec; re-check against the kit page.)
- Clean-clone CI passes, and the collector's uptime and gap log is published.

## Operations and constraints

**The collector is the critical path.** On 2 Dec a read-only repo check found five of six collector pieces missing or partial: tokens/multi and composition polling, the re-poll scheduler, megafilter control selection and the budget guard are missing, and the key loader and heartbeat log are partial. Claude Code's own estimate is about 5h45m of build, so collection starts tonight at the earliest. A late start shortens the discovery cohort; the confirmation dates do not move.

**It needs an always-on host.** Each event is re-polled for up to 72 hours, so a laptop that sleeps overnight leaves gaps in the outcome data. The collector runs as one long-running process under systemd with automatic restart. GitHub Actions is ruled out: the repo is public, raw responses must stay private, and cron cannot do timed 72-hour re-polls.

| Host option | Plan listed | Pay with | Refund | Watch out for |
| --- | --- | --- | --- | --- |
| [ExtraVM](https://extravm.com/vps) | 2 GB, 1 core, 30 GB NVMe, $8.00/mo (the 1 GB plan was sold out) | SOL, USDC and 50+ coins, no ID check; also cards | None for crypto; 5 days for card | Crypto confirms in 15 to 30 minutes |
| [Cloudzy](https://cloudzy.com/bitcoin-vps/) | 1 GB, 1 vCPU, 25 GB NVMe, $3.48/mo (50% promo) | BTC, ETH, USDT, cards, PayPal | 14 days, refunded in the coin paid | Crypto needs a one-time identity check; SOL and USDC not listed |
| [AfriCloud](https://africloud.com/ng) | VM1, 1 vCPU, 1 GB; Lagos region; about ₦14,000/mo promo, or about $10/mo (about 10 USDT) | Naira prices shown; crypto accepted | Not confirmed | Naira checkout and uptime not verified |

Prices are as listed on 2 Dec 2026 and unverified at checkout. After buying, test reachability with an unauthenticated request to the Coingecko API from the host before relying on it.

**Budget.** Limits are 500 requests a minute and 500,000 credits a month (from the 1 Dec key check; plan label "Other"). The working ceiling is 15,000 calls a day including MCP calls. The guard stops non-essential polling when under 20% remains and never stops re-polls.

**Privacy.** Raw Coingecko responses stay private because redistribution is unverified. The public repo holds code, derived aggregates and hashes only. The data store is a private location, not a public branch.

**Licence.** The full [Coingecko API Terms](https://www.coingecko.com/en/api_terms) (version of 5 Sept 2025) raise four points that need written answers. Clause 4.1.7(6) requires written consent for public statements about Coingecko's products, and the finding is one. Clause 6.1.1 says cached data should be refreshed every 24 hours, and the study keeps 72 hours of snapshots. Clause 6.2 limits storing and deriving from data. Clause 10.4 requires deleting data on termination. Clause 4.4 requires "Powered by Coingecko" on every page. The email to send, and the clause-by-clause notes, are in [Trending Autopsy: commercial validation](https://claude.ai/artifact/1eKqb26owGfEWL6pUJoaXf). Send it before public v0.

**Key expiry.** The hackathon key runs to 31 Dec 2026. A prize plan, if won, is applied by 15 Jan 2027, so live updating pauses in between and the site must say so.

**Secrets.** The key lives only in a host-only `.env`. It never appears in the repo, logs, screenshots or Gemini review packets.

## Revenue

No revenue path is proven yet. The only money in view is the hackathon prize; every other path below is a hypothesis that needs demand evidence and a licence check first. No prices or market sizes are given because none have been verified.

| Path | Who pays | What is sold | Must be true first | Blocker or unknown |
| --- | --- | --- | --- | --- |
| Hackathon prize | Superteam and Coingecko | Placement. As written in the hackathon brief: 1st $3,000 USDC plus a 1-year API Lite plan (listed value $5,988), 2nd $2,000, 3rd $1,250, 4th and 5th a 1-year Analyst plan with no cash | Meets the judging bar; no leaked key; no fabricated results | One-off. Results 22 Dec; plan applied by 15 Jan 2027; places can go unawarded |
| Commissioned research | A newsletter, launchpad, protocol or fund | A custom cut of the study (one DEX, one launchpad, one period) with a cited written note | The method is credible and the headline finding is public | Demand untested; paid use of Coingecko data needs a licence check |
| Sponsorship | A Solana tooling or infrastructure company | A sponsor slot on the site or the weekly note | A regular audience | No audience yet; the weekly note is only a stretch item |
| Paid updates pack | Newsletters and researchers | Monthly refreshed numbers, per-DEX breakdowns, CSV and ready-to-paste citation text | Data keeps arriving after 31 Dec; people pay for updates once the headline is free | Needs its own Coingecko plan (cost not checked) |
| Data feed of pool statuses | Developers and dashboards | An API of collapsed, migrated and alive statuses | Coingecko grants redistribution rights | Blocked: redistribution and resale need separately agreed rights. Do not build |

**My judgment, not data:** commissioned research and sponsorship are the most plausible. They sell trust and attention rather than Coingecko's data, so they sidestep the redistribution limit. A data product is weakest: a one-time pre-registered finding is worth most the day it is published, and recurring revenue needs recurring value.

**Rules that hold under every path:** credit Coingecko wherever its data is shown, never sell or publish raw responses, and sell analysis and trust, not the underlying data.

**How to test willingness to pay in the two interviews, before building anything paid**

1. Ask what they use today to judge a trending pool, and what, if anything, they pay for it.
2. Ask whether they would cite the headline number, and what would stop them.
3. Ask whether they would sponsor it, or commission a custom cut, and let them name a price first.
4. Set the pass bar before the call, for example whether anyone asks for a price unprompted, so the answer cannot be bent afterwards.

## Success measures and validation

The product is judged against the hackathon criteria, so each criterion gets a concrete, checkable finish line.

| Criterion | Done means |
| --- | --- |
| Usefulness | The public URL works logged out, and two named target readers have answered "could you cite this?" and "what is misleading?", recorded in docs/EVIDENCE.md |
| Coingecko data at work | The README lists each endpoint used and the surface it drives; the pipeline runs from stored real snapshots |
| Execution | Clean-clone CI is green; README steps work from a fresh clone; `.env.example` exists; the uptime and gap log is published |
| Solana integration | The Chain check table is live and every pool links to Solscan |
| Design and demo | 2 to 4 real screenshots; a demo video of 3 minutes or less: question, the live product, the finding with its interval, how it was checked |
| Integrity | No fabricated numbers; every figure traces to a snapshot hash or a test; pending items are marked pending |

**Disqualifiers to guard against:** a leaked API key, fabricated results, or one project entered in several tracks.

**Validation plan**

- Two target-reader reviews, sent on 8 Dec, run by you.
- A 50-pool chain cross-check against Solana RPC, shown on the site.
- An independent check of every headline number by re-running it from the stored snapshot hashes.
- The revenue tests in the previous section, run inside the same two interviews.

## Risks, open decisions and timeline

| Risk | Effect | Response |
| --- | --- | --- |
| Collector goes live late | Shorter discovery cohort; fewer events at the 3 Dec gate | The S rule keeps confirmation dates fixed; the fallback ladder relaxes the list definition |
| Host or network gap | Missing re-polls corrupt 72-hour outcomes | Always-on host, automatic restart, re-poll state saved to disk, published gap log |
| Too few events | Wide intervals | Pre-registered ladder; report the numbers as they fall |
| Price crash mistaken for liquidity removal | The headline could reflect price, not removal | Report the removal-driven outcome beside it |
| Licence limits | Paid use or redistribution may not be allowed | Publish derived aggregates only; confirm commercial rights for this key before charging anyone |
| Key expires 31 Dec | Live updates stop until a prize plan is applied | "Collection paused" state; the archive stays citable |
| Publication-history wording | The v0.4 note says v0.1 to v0.3 were never published, but v0.3 is in the public repo history | A dated correction in the changelog, with no history rewrite (in progress) |
| Solo capacity | Thirteen days, four surfaces, one person | Nothing added to scope |

**Open decisions**

1. Buy the always-on host now (options above).
2. A private data store for raw and derived data: private repo, Supabase or another.
3. Front-end stack and host for the static site.
4. An RPC provider for the chain check, and where its key lives.
5. A domain or URL name.
6. Which revenue path to test first.

**Timeline (UTC)**

&#91;embedded content: timeline · 14 dated items, 3 gates\]

Each gate is pass or fail on a pre-registered rule: the study gate on 3 Dec, the analysis freeze on 8 Dec and the one-time confirmation scoring on 14 Dec.

**Sources**

- [ExtraVM VPS plans](https://extravm.com/vps) and [ExtraVM crypto page](https://extravm.com/crypto-vps), opened 2 Dec 2026
- [Cloudzy Bitcoin VPS](https://cloudzy.com/bitcoin-vps/) and [AfriCloud crypto payments](https://africloud.com/news/crypto-payments-launch), opened 2 Dec 2026
- [AfriCloud Nigeria plans](https://africloud.com/ng) and [Coingecko licence article](https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses), search excerpts only, not opened in full
- Prize and judging facts: docs/HACKATHON\_BRIEF.md in the repo. Product and study rules: docs/PRODUCT.md and docs/METHODOLOGY.md
