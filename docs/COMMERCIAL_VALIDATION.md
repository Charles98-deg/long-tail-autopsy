# Trending Autopsy: commercial validation

Dec 2, 2026 · @Shar-le

**Answer:** there may be a buyer, but it isn't traders, and nobody has paid yet, so the price is still unknown. The likeliest buyer is Coingecko itself, then research desks and compliance teams. Before any of that, get Coingecko's written answer. Four clauses in its API Terms conflict with the current design. One forbids public statements about Coingecko's products without written consent, and that affects public v0 on Fri 4 Dec, not just revenue.

Only three kinds of evidence would settle it: Coingecko's written reply, a paid pilot at a stated price ($300 test price), and interviewees describing money they already spent on this problem. Before 15 Dec this costs about 2 hours: one email, plus eight questions added to the two reader reviews already planned.

## Buyer map

Coingecko has the most direct stake. Its own docs say the trending ranking weighs "pool security (liquidity, honeypot checks)", and your study tests whether that filter works. Traders lose the most money but already get rug checks for free. Launchpads may treat a collapse ranking as a threat rather than a product.

| Buyer | What a post-trending collapse costs them | Their current alternative | Cost of that alternative |
| --- | --- | --- | --- |
| [Coingecko / GeckoTerminal](https://docs.coingecko.com/reference/trending-pools-network) | Credibility of a list it says screens for pool security. A third-party site says marketers sell campaigns to push pools onto it (**unverified**) | In-house research team. It already published a Pump.fun memecoin lifespan study | Unknown |
| Research desks and analysts | Time spent building the number themselves | Build it on [Dune](https://dune.com/pricing) | Dune Analyst $65/mo, Plus $349/mo, plus analyst hours (unknown) |
| Exchanges and compliance teams | Reputation and regulatory exposure from listing tokens that rug. [Solidus Labs](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance) pitches its Solana rug report at institutions | Security APIs or compliance vendors | [GoPlus](https://gopluslabs.io/en/security-api) $199 to $3,499/mo. Solidus price not public |
| Wallets, bots and trading apps | Users who lose money and leave | Per-token security scores | [Solsniffer API](https://www.solsniffer.com/api-service) $47 to $997/mo |
| Launchpads (pump.fun, Raydium LaunchLab and bonk.fun, Meteora DBC) | User trust and fee revenue. A secondary source puts pump.fun's Q4-to-date fees at $97.0M (**unverified**) | Unknown | Unknown |
| Solana newsletters, such as Blockworks' Lightspeed | Credibility after featuring a token that rugs | Free rug checkers and the writer's own time | $0 in tools. Time unknown |
| Traders | The money in the pool | RugCheck, Solsniffer and GoPlus free tiers | $0 |

No buyer above has told us they would pay. Every row is a hypothesis for the test plan below.

## Competitor teardown

Every paid competitor sells a score for one token before a trade. None sells a measured outcome after a ranking event, compared with similar pools. Prices are from each vendor's own page, read 2 Dec 2026.

| Product | What it sells | To whom | Price |
| --- | --- | --- | --- |
| [Solsniffer](https://www.solsniffer.com/api-service) | 0 to 100 security score from 20+ indicators; liquidity, top holders | Apps that integrate token checks (B2C and B2B) | Free 100 calls/mo; $47 (5,000 calls), $197 (30,000), $997 (230,000); Enterprise on request |
| [GoPlus Security](https://gopluslabs.io/en/security-api) | Multi-chain token, address and transaction security API; rug-pull detection in beta | Wallets and developers | Free 150K compute units/mo; $199, $399, $799, $1,899, $3,499/mo; Enterprise on request |
| [RugCheck](https://rugcheck.xyz/) | Solana token risk scanner | Traders; dApps via API | Site free. Its own X post (Jan 2025) says the API is free with no key. Paid tiers seen only second-hand (**unverified**) |
| [Coingecko Research](https://www.coingecko.com/research) | Free reports, including a Pump.fun memecoin lifespan study | Coingecko's audience; marketing | Free |
| [Solidus Labs](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance) | Market-abuse monitoring; free Solana rug-pull report | Exchanges and institutions | Not public |
| [Dune](https://dune.com/pricing) | A platform where anyone could build this study | Analysts and data teams | Free; Analyst $65/mo; Plus $349/mo; Enterprise custom |

**The job none of them does:** follow every pool that enters a trending list, record its liquidity at fixed times for 72 hours, and compare it with matched pools that did not trend. The method is fixed before the data comes in, and each pool keeps a public record. Closest on topic is Coingecko's lifespan study, which covers Pump.fun tokens in general, not trending ones. My search was not exhaustive.

## Licence answer

Coingecko's terms let you charge for a product built on its API, but four clauses put the current design at risk. Settle them in writing before taking money. Source: [Coingecko API Terms](https://www.coingecko.com/en/api_terms), "Latest Version: 5 Sept 2025", read 2 Dec 2026. Clauses are paraphrased with their numbers; read the originals before acting. I am not a lawyer.

| Clause | What it says | What it means for Trending Autopsy |
| --- | --- | --- |
| 4.1.1 | Your licence's scope depends on the plan you pick, as described on the pricing page | The hackathon key's plan label was "Other". Its scope is **unverified** |
| 4.1.6 | You may charge for products that incorporate the API, but are "not permitted to sell, rent, lease, sub-license, re-distribute or syndicate access" to it without a signed agreement | Paid studies and reports: allowed in principle. A data feed or API resale: blocked. The pricing page lists a redistribution licence only under Enterprise |
| 6.1.1 | If you must cache or store Data, you should refresh the cache at least every 24 hours | **Conflict.** The study stores snapshots for 72 hours and keeps an archive |
| 6.2 | Unless the terms allow it, you may not store or derive from the Data, including hashed data | **Conflict.** The design publishes derived aggregates and data hashes |
| 4.1.7(6) | No public statements about Coingecko or its products without prior written consent | **Biggest risk.** The headline finding is a public statement about Coingecko's trending list |
| 4.4 | Show "Powered by Coingecko" prominently, font size 10 or larger | Easy. Add it to every surface |
| 7.1 | If others use your product, you need a binding user agreement and privacy policy | Needed before any paid customer |
| 10.4 | On termination, delete all stored Data and certify it if asked; survives termination with 6.2 | Unclear whether key expiry on 31 Dec counts as termination. If it does, the archive must go |

The hackathon may already count as written consent for the study itself. That is **unverified**: nothing I read says so.

### Email to send Coingecko

Send from the address registered to your hackathon key. Keep the reply, and commit a summary to the repo.

> Subject: Long Tail hackathon entry: licence questions before publishing
>
> Hi Coingecko team,
>
> I'm building Trending Autopsy for the Long Tail hackathon (Analytics, Data & Media track). It tracks Solana pools after they enter the onchain trending list. It compares how often their liquidity collapses within 72 hours with matched pools that did not trend. I want to follow your API Terms (version of 5 Sept 2025) exactly, so I have six questions:
>
> 1. Does the hackathon key carry a commercial licence, and which plan's scope applies to it?
> 2. Clause 4.1.7(6) requires written consent for public statements about Coingecko's products. May I publish findings about the trending list, with "Powered by Coingecko" attribution? If so, does this email thread count as that consent?
> 3. Clauses 6.1.1 and 6.2: may I store pool snapshots for up to 72 hours per pool, and keep them privately afterwards to reproduce the study?
> 4. May I publish derived aggregates (counts, rates, intervals) and hashes of my private snapshots? I will never publish raw API responses.
> 5. When the key expires on 31 Dec 2026, must I delete the stored snapshots under clause 10.4, or may I keep them privately so the published study stays checkable?
> 6. After the hackathon, may I sell custom studies built the same way on a paid Analyst plan? Or does that need a separate agreement?
>
> Thank you, Charles (Shar-le)

## Test plan

Before 15 Dec, do only two things: send the Coingecko email, and add the script below to the two reader reviews already planned for 8 Dec. Run everything else after you submit.

### Target buyers

These are organisations, not people. Find the right person through the route listed, and record each contact in your notes before the call.

| # | Organisation | Why they might pay | Person to look for | Route |
| --- | --- | --- | --- | --- |
| 1 | Coingecko (Research or GeckoTerminal) | Tests the security filter on its own trending list | Research lead or GeckoTerminal product lead | The hackathon: ask the Superteam organisers for an intro after submitting |
| 2 | Solidus Labs | Already sells Solana rug research to institutions | Research or partnerships lead | X, or the contact form on its site |
| 3 | Blockworks' Lightspeed newsletter | Covers Solana memecoins weekly | The newsletter's writer | X DM, citing a specific past edition |
| 4 | pump.fun | Largest Solana launchpad by fees (secondary source, unverified) | Growth or trust and safety lead | X; Superteam Nigeria may know someone |
| 5 | Raydium LaunchLab and bonk.fun | Second by fees (secondary source, unverified) | Growth lead | X or Discord |
| 6 | Meteora (DBC, used by Bags, Believe and Jupiter Studio) | White-label launch curve for several apps | Business development lead | X or Discord |
| 7 | Solsniffer | Could add an outcome measure to its score | Founder or API lead | Telegram group or its email on the API page |
| 8 | A Solana research desk you can reach through Superteam Nigeria | Needs citable numbers for reports | An analyst who has published Solana memecoin work | Ask Superteam Nigeria for one name |

### Interview script (past behaviour only)

Don't pitch until the last question. Don't ask "would you". Write down their exact words.

1. Tell me about the last time a token you covered, listed or launched lost its liquidity soon after it got attention. What happened next?
2. What did that cost you: money, time, users or reputation? Roughly how much?
3. What did you do to find out how often this happens? Who did the work?
4. What tools or data did you pay for to answer it? What did they cost?
5. Where did that answer fall short?
6. Have you ever cited a number about rug pulls or trending tokens? Where did it come from?
7. Who else in your organisation cares about this, and who signs off on spending?
8. *(Only now)* I can run this study on the pools you choose, compared with matched pools. Would you pay $300 for a first one, delivered in 5 working days?

### Concierge pilot offer

- **What:** one custom study. The buyer names a set of pools (for example their launches, or a date range). You deliver a 72-hour outcome table compared with matched controls, the method note and the intervals.
- **Price: $300, as a test price.** It is a starting point to learn from, not a market estimate. For scale: one month of Dune Plus, the tool an analyst would use to build this themselves, costs $349, before their time.
- **Conditions:** sold only after Coingecko confirms in writing that paid studies are allowed, and on a paid Coingecko plan. No raw Coingecko data goes to the buyer.

### Smoke-test button

- **Where:** under the finding on public v0.
- **Wording:** "Need this for your own pools? Request a custom study (after 15 Dec)." It opens a short form: organisation, role, what they want measured.
- **Measure:** unique visitors to the finding page, button clicks and completed requests, counted with a privacy-friendly analytics tool, from public v0 until 15 Jan 2027.
- **Scope change:** this adds a form to a product brief that says "nothing else". Decided 2 Dec: it ships on public v0. First add it to PRODUCT.md as a fifth item, then build it in Claude Code with a Gemini review. Not built yet.

## Pass and kill criteria

Three gates, all dated, written before any call. These thresholds are my proposal. Change them now if you disagree, but once the file is committed, don't change them. The file is `docs/VALIDATION_CRITERIA.md`.

| Gate | Pass | Kill | Deadline |
| --- | --- | --- | --- |
| 0. Licence | Coingecko confirms in writing that findings may be published and paid studies are allowed, and names the plan | A no, or no reply | 15 Jan 2027 |
| 1. Problem | At least 2 of 6 to 8 interviewees describe a past case where they spent money or staff time getting this number | 0 do | 15 Jan 2027 |
| 2. Money | At least 1 paid pilot at $300 or more, or a signed letter of intent naming a price | None | 31 Jan 2027 |
| Smoke test (signal only) | 3 or more completed requests from different organisations | No threshold: traffic unknown | 15 Jan 2027 |

If a gate fails, the project stays a free archive and portfolio piece. That is a real result, not a failure of the study.

## Unit economics

At the $300 test price, you need about one study every two months to cover running costs. Those costs are $137/mo on monthly billing, or $111.20/mo with Coingecko billed yearly. Your own time is not counted.

| Cost after 31 Dec | Monthly billing | Yearly billing |
| --- | --- | --- |
| [Coingecko Analyst](https://www.coingecko.com/en/api/pricing) (500 calls/min, commercial licence) | $129.00 | $103.20 ($1,238.40 upfront) |
| VPS (ExtraVM 2 GB, listed price) | $8.00 | $8.00 |
| **Total per month** | **$137.00** | **$111.20** |
| Studies at $300 needed to break even | 0.46/mo (1 every 2.2 months) | 0.37/mo (5 per year) |

- **Cheaper plan, unverified:** Basic is $35/mo ($29 billed yearly). I couldn't confirm that it includes the megafilter endpoint the control selection needs. Check before relying on it.
- **If you win:** a prize plan is applied by 15 Jan 2027. Its length and tier are in the hackathon terms, which I haven't re-checked here.
- **Paying in crypto:** Coingecko accepts crypto only for Analyst and above, on yearly billing.

To break even from the smoke test, visitors needed per month = 137 ÷ (300 × request rate × close rate). Both rates are unknown until the button has run.

## Two scenarios

Either result is publishable, because the method was fixed in advance. What changes is who buys and how hard the licence question bites.

|  | A: trending pools collapse more | B: no clear difference |
| --- | --- | --- |
| Headline | Trending pools collapse more often than similar pools, with an interval | Trending pools collapse about as often as similar pools; the base rate itself is the number |
| Newsletters | Likely to cite it | Less likely |
| Coingecko | A public finding against its own list. Written consent under clause 4.1.7(6) becomes essential. Pitch: a private monitor that helps fix the security filter | Supports its filter claim. Pitch: a co-published study |
| Launchpads | Defensive. A per-launchpad breakdown reads as a threat | Neutral. Pitch: "your launches vs everyone else's" studies |
| Compliance and exchanges | Strongest pitch: listing risk after trending | Pitch moves to the base rate for young pools |
| What to sell | The ledger and the alarm | The method, and custom comparisons |
| Risk | Being read as an attack on the sponsor of the hackathon | Being read as "nothing found" |

The study's fallback ladder covers a third case, too few events. Then the result is a smaller, labelled pilot and the commercial test waits for more data.

## Sources

Primary pages opened on 2 Dec 2026:

- [Coingecko API Terms](https://www.coingecko.com/en/api_terms) (version of 5 Sept 2025)
- [Coingecko API pricing](https://www.coingecko.com/en/api/pricing) and [Coingecko API FAQ](https://www.coingecko.com/en/api)
- [Coingecko docs: Trending Pools by Network](https://docs.coingecko.com/reference/trending-pools-network)
- [Solsniffer API](https://www.solsniffer.com/api-service)
- [GoPlus Security API](https://gopluslabs.io/en/security-api)
- [Dune pricing](https://dune.com/pricing)
- [Solidus Labs Solana rug-pull report](https://www.soliduslabs.com/reports/solana-rug-pulls-pump-dumps-crypto-compliance)

Secondary or search excerpts only. Treat these as **unverified**:

- [Dexterminal on GeckoTerminal trending services](https://dexterminal.app/learn/geckoterminal-trending-service/) (the claim that marketers sell trending campaigns)
- [pumpfunnews: State of pump.fun Q4 2026](https://pumpfunnews.com/reports/state-of-q4-2026/) (launchpad fees)
- [RugCheck on X, Jan 2025](https://x.com/Rugcheckxyz/status/1875266458642780429) (free API)
- [Coingecko Research](https://www.coingecko.com/research) (lifespan study title)
- [Blockworks Lightspeed newsletter](https://blockworks.com/tag/lightspeed-newsletter)

Still unknown: what any buyer pays today for this answer, the hackathon key's licence scope, and whether Coingecko's Basic plan covers megafilter.
