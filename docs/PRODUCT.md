# Trending Autopsy: product brief

Read after CLAUDE.md. Where this file conflicts with docs/PLAN.md on product timing, this file wins. Where anything conflicts with docs/METHODOLOGY.md on study rules (definitions, cohorts, outcomes), METHODOLOGY wins.

## One sentence
A public website where a Solana newsletter writer or researcher can see, right now, which pools are trending on Coingecko, what happened to every pool that trended before, and cite a number about how often trending pools lose their liquidity, backed by a pre-registered, checkable method.

## This is a real product, not a prototype
- The judges ask: would someone use it next week? Build for a stranger opening the URL tomorrow, not for a demo script.
- The Analyst key runs until 31 Dec 2026. Use the whole window to collect real data and ship real versions. Never fabricate, seed or hard-code data to make a screen look full. Empty states say what is missing and why.
- Ship early and keep it live: first public version by 4 Dec 20:00 UTC (target, not verified), then improve in place.

## Who uses it and for what
Reader: Solana newsletter writers and researchers who need a citable number (METHODOLOGY section "Reader"). Secondary: traders curious whether a trending pool is likely to stay liquid. The product gives facts and a measured rate, never advice (no buy/sell, no "safe" or "scam" labels, no invented risk score).

Jobs:
1. "What is trending now, and how old and how liquid is it?"
2. "What happened to pools after they trended?" (every pool, with a permalink)
3. "Give me a number I can quote, with an interval and a method link."
4. "Let me check it": every number links to its definition, its data hash and, for pools, to Solscan.

## What ships (four surfaces, nothing else)
1. **Live board.** Pools currently in the trending list: age, liquidity, 24h volume, small liquidity line, Solscan link. The "change in liquidity since entering the list" figure is withheld until v0.5 is pushed (outcome blackout, below). Shows a "last updated" time and turns visibly stale if data is older than 30 minutes.
2. **Autopsy ledger.** Every pool that entered the top 40 since collection began. For each: entry time, liquidity at each poll (1h, 6h, 24h, 48h, 72h), and a status: alive, collapsed (>=80% liquidity loss, per METHODOLOGY), migrated, unknown, too early to judge. **Until METHODOLOGY v0.5 is committed and pushed (target Sat 5 Dec) every pool shows the single status "tracking".** The other statuses appear after that, for the discovery cohort only. Sortable, filterable by DEX, one permalink per pool.
3. **The finding.** Headline estimate (trending vs matched controls) with confidence interval, cumulative-incidence curves, discovery and confirmation cohorts reported separately, sensitivity table, plain-language limitations. Labelled PROVISIONAL until the confirmation cohort is scored on 14 Dec.
4. **Citation kit.** On every number: "Cite this" with date, version, method link and data hash; downloadable CSV/JSON of derived aggregates (never raw Coingecko responses).

Solana is used visibly: pool and token data are onchain; a random sample of pools is cross-checked against Solana RPC and shown on the site as a "Chain check" table (sample size, matches within the METHODOLOGY tolerance, mismatches listed).

Coingecko is used visibly: trending pools, new pools, multi-pool lookups, pool detail/OHLCV and liquidity events each feed a surface above. "Data by Coingecko API" appears wherever its data is shown.

## Hard constraints (from the rules and the study design)
- **Raw Coingecko responses stay private.** Whether redistribution is allowed is unverified; publish only derived aggregates, hashes and code. The public repo must never contain raw responses. The data store therefore cannot be a public GitHub branch.
- **Confirmation cohort integrity.** Events entering the list 9-11 Dec form the confirmation cohort and are scored once on 14 Dec. Before then no aggregate, chart or text may include their outcomes. Their raw liquidity lines may appear in the ledger, with status "pending confirmation scoring".
- **Outcome blackout (METHODOLOGY, top).** Until v0.5 is committed and pushed, nobody, including us, looks at outcome rates or collapse, drop or migration labels on real data, and the site shows none. The public v0 (4 Dec) shows pools, age, liquidity lines and the status "tracking" only. Outcome-label code is tested on synthetic data until then.
- **No definition changes after seeing outcomes.** Live pre-freeze numbers are labelled provisional. Amendments follow METHODOLOGY's changelog and must precede the data they affect.
- **Key expiry (31 Dec).** The live board and ledger depend on the collector, which depends on the key. After expiry (and until any prize plan is applied, which Coingecko says happens by 15 Jan 2027) live updating stops. The site must then show "collection paused, last updated <time>" and remain a correct, citable archive. Never call the key from the browser; the site reads stored snapshots only.
- **No secrets in the repo, logs, screenshots or Gemini packets.**
- Do not work around rate limits or request extra keys.

## Not building (decided; do not add)
Wallet connect or signing, trading or swaps, alerts or bots, accounts and login, token launches, other chains, AI-written risk verdicts, mobile apps, anything needing webhooks. A weekly auto-written markdown note is a stretch goal only after items 1-4 are live, tested and cited.

## Definition of done (checked against the judging criteria)
| Criterion | Done means |
|---|---|
| Usefulness | Public URL works logged out; two named target-user reviews recorded in docs/EVIDENCE.md ("could you cite this?", "what is misleading?") |
| Coingecko data at work | README lists each endpoint used and the surface it drives; the pipeline runs from stored real snapshots |
| Execution | Clean-clone CI green; README steps work from a fresh clone; `.env.example` present; collector uptime and gap log published |
| Solana integration | Chain check table live on the site; Solscan link on every pool |
| Design and demo | 2-4 real screenshots or GIFs; 3-minute video: question, the live product, the finding with its interval, how it was checked |
| Integrity | No fabricated numbers; every figure traceable to a snapshot hash or a test; docs/EVIDENCE.md lists external evidence and marks pending items as pending |

## Product milestones (UTC)
- Wed 2 Dec 12:00: collector live, real snapshots arriving, schema checked against a real response.
- Thu 3 Dec 18:00: study gate (docs/PLAN.md section 3). No dashboard work before it passes.
- Fri 4 Dec 20:00: **public v0**: live board + ledger on a public URL with real data, labelled provisional.
- Sat 5 Dec: METHODOLOGY v0.5 committed and pushed (target). The outcome blackout ends for the discovery cohort only.
- Sun 6 Dec: finding page (discovery cohort only), curves, methodology page, citation kit.
- Tue 8 Dec: analysis-freeze tag; send two target-user reviews.
- Sat 12 Dec: discovery analysis recorded; real screenshots captured.
- Sun 13 Dec: demo video.
- Mon 14 Dec: confirmation cohort scored once; site and README updated.
- Tue 15 Dec: submit by 12:00; open every link logged out.

If the gate fails, the product stays the same and the list definition falls back as in PLAN (6h or 1h list). Report the numbers honestly.

## Decisions still open (ask the owner, do not assume)
1. Data store for raw and derived data (private; options: private repo, Supabase, other).
2. Host and front-end stack (static site built from derived JSON/Parquet).
3. Whether Helius or another RPC is used for the chain check, and where its key lives.
4. Domain or URL name.
