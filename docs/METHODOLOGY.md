# Trending Autopsy: Methodology (pre-registration, draft v0.3)

Written 2026-12-01 UTC, **before any data has been collected**. Commit this file first. Later changes go in the Changelog with a date and a reason. After the analysis freeze (2026-12-08 23:59 UTC) the primary outcome, thresholds and matching rules do not change.

Data by Coingecko API.

---

## 1. Question and estimand

Among Solana pools that are young when they enter the top of Coingecko's onchain trending list, how often does liquidity collapse within 72 hours, compared with matched Solana pools that were not on the list?

**Primary estimand.** The difference in 72-hour cumulative probability of liquidity collapse between **trending-list members** and matched non-members (Kaplan-Meier on a fixed poll grid, section 7).

**What "trending" means here.** Coingecko's docs say rankings are determined by user engagement on GeckoTerminal, market activity (volume, transactions) and pool security (liquidity, honeypot checks). So list membership is a **bundle**: popularity plus a safety screen. The estimand is "membership of that bundle", not an effect of attention alone. Section 10 states what that does and does not allow us to say.

**Reader.** Solana newsletter writers and researchers who need a citable number.

## 2. Definitions (fixed now)

| Term | Definition |
|---|---|
| Network | `solana` only |
| Trending | Pool at **rank 1-40 (pages 1 and 2)** of the trending list with `duration=24h`. Why 40: the keyless API is rate-limited, and the same definition must be usable before and after the key arrives. |
| Incident event | First poll after burn-in in which a pool appears in that top 40. |
| Burn-in | First 24 hours of collection. Pools already in the top 40 during burn-in are *prevalent* and excluded. |
| t0 | Timestamp of the incident poll (an upper bound on true entry; section 8). |
| Rank at t0 | Position in the list, 1-40 (used only for the dose-response check). |
| L(t) | The pool's `reserve_in_usd` attribute. It appears in the docs example responses as a string; **a real Solana response has not been seen yet**. |
| Poll grid | Each tracked pool is re-read at t0+1h, +6h, +24h, +48h, +72h. |
| Collapse | At any poll up to +72h, `L <= 0.20 x L(t0)` (a fall of at least 80%). Collapsed pools stop being tracked. |
| Unknown | A pool the API stops returning before its last poll. Section 7. |

**Price vs removal.** Liquidity in USD can fall because the token price falls even if nobody removes liquidity. Outcome 3 in section 6 separates the two where the data allow.

## 3. Data and collection

All times UTC. Every raw response is stored unmodified with URL, parameters, timestamp and a `source` label (`keyless` or `pro`). Derived tables are rebuilt from raw files only. API keys are never stored.

| What | Pro endpoint (key) | Keyless equivalent | Notes (from docs) |
|---|---|---|---|
| Trending, pages 1-10 collected, `duration=24h` (primary definition uses pages 1-2) | `/onchain/networks/solana/trending_pools` | `api.geckoterminal.com/api/v2/networks/solana/trending_pools` | up to 20 pools per page; cache 30 s paid, 60 s keyless |
| Control frame | `.../new_pools` | `.../new_pools` | pools created in the past 48 h; 20 per page; more than 10 pages needs Analyst+; cache 30 s paid |
| Outcome re-polls | `.../pools/multi/{addresses}` (up to **50** addresses, **Analyst+ only**, cache 10 s) | single-pool endpoint (**unverified** whether keyless allows it) | `include_composition=true` can add token balances |
| Price outcome | `.../pools/{pool}/ohlcv/hour` | same, keyless | max 6 months per call; history by plan |
| Removal mechanism | `.../pools/{pool}/liquidity_events` (Analyst+) | none | Solana: PumpSwap and Meteora DAMM v2 only; history from May 2026 |

**Key received 2026-12-01.** The primary source is `pro` (Analyst plan: 500 requests/min and 500,000 calls per the hackathon brief; confirm with the `/key` endpoint, which reports plan, per-minute limit and credits). Keyless is an emergency fallback only: the docs give about 5 calls/min per shared IP and say it is not suitable for scheduled polling. Every snapshot carries its `source` label, and a pre-registered sensitivity check drops any keyless-collected events.

Stored at t0 for every treated and control pool: DEX, pool age, `L`, 1h and 24h volume, 1h transaction count, base and quote token ids, bonding-curve flag, rank (treated only).

## 4. Cohorts

- **Discovery:** incident events from 2026-12-03 12:00 to 2026-12-08 23:59.
- **Confirmation:** incident events from 2026-12-09 00:00 to 2026-12-11 23:59, analysed **once** after 72-hour outcomes complete (2026-12-14 23:59).
- Dates assume the collector is live by 2026-12-02 12:00. A later start shifts all dates by the same amount, recorded in the Changelog.

**Eligibility (treated):** age at t0 within the frame depth A (below); `L(t0) > 0`; not a major pair; not a non-graduated bonding-curve pool (docs: such pools carry a `launchpad_details` object; their liquidity semantics differ).

**Frame depth A.** The control frame (`new_pools`) only shows the newest pools. At the 3 Dec gate, measure how many hours of pool age pages 1-10 of `new_pools` cover (more pages need Analyst+, which we have), and test whether the Analyst+ pools megafilter can reach older pools (its age filter name is **unverified**). **A = the smaller of 48 h and the depth that 95% of snapshots cover.** A is recorded in the Changelog before any outcome is examined.

**Major pairs excluded:** base token SOL, a stablecoin or a liquid staking token, per `config/major_tokens.json` (committed before collection).

**Primary list duration.** `24h` unless the gate finds fewer than 20 incident pools per day in it; then the pre-registered fallback order is `6h`, then `1h`. The chosen duration is recorded in the Changelog at the gate.

## 5. Matched controls

- **Frame:** pools seen in `new_pools` that were never in the top 40 of the list before their pseudo-t0.
- **Pseudo-t0:** an observation of the control at the same age as its matched treated pool; each control used once.
- **Coarsened exact matching** on: DEX (exact; DEXes with fewer than 10 treated pools pooled to `other`); age bin (<1h, 1-6h, 6-24h, 24-48h, truncated to A); liquidity bin (<$10k, $10k-50k, $50k-250k, $250k-1M, >$1M); turnover bin (1h volume / `L`: <0.5, 0.5-2, 2-10, >10).
- Up to 3 controls per treated pool; unmatched treated pools are dropped and counted.
- A control that later enters the top 40 is censored at that moment.
- **Matched set** = one treated pool plus its controls. It is the unit of resampling (section 7).

**Known weakness: pre-screening.** Because trending includes a safety screen, controls that fail that screen would collapse more often for reasons unrelated to attention. Two checks, both reported: (a) **screened controls**: restrict controls to `L >= $10,000` and 1h transactions at or above the treated median (thresholds fixed now, arbitrary, and tested at half and double); (b) dose-response by rank (section 8).

## 6. Outcomes

**Primary (one):** collapse within 72 hours.

**Secondary (exploratory, Holm-adjusted across these three):**
1. Collapse within 24 hours.
2. Hourly-OHLCV close-to-close return t0 to t0+72h, and a fall of at least 90% within 72h.
3. PumpSwap and Meteora DAMM v2 pools only: a collapse is **removal-driven** if remove events in the window total at least 50% of `L(t0)`; otherwise **price-driven**.

**Context only (no test):** 7-day collapse for entries up to 2026-12-08.

## 7. Analysis

1. Kaplan-Meier on the 5-point poll grid; pools lost before the last poll are censored at their last successful poll. Cumulative incidence at 72h = 1 - S. Because polling is discrete, collapse times are known only to the poll interval (interval-censored); the study makes no claim about the hour of collapse.
2. **Primary result:** difference in 72h cumulative incidence with a 95% **cluster bootstrap** interval, resampling matched sets (5,000 resamples, fixed seed). Report both arm probabilities, not only the difference.
3. Cox model stratified by matched set as a robustness check; Wilson intervals for single proportions.
4. **Unknown pools.** Primary: censor at last observation. Bound: count as collapsed at the next scheduled poll. Report both. If more than 15% of tracked pools are Unknown, the headline is labelled data-quality limited.
5. **Claim rule.** A directional claim is made only if the primary interval excludes zero in **both** discovery and confirmation cohorts. Otherwise: "not distinguishable", with the interval.
6. **Minimum size.** Labelled confirmatory only with at least 100 matched sets with 72h follow-up or censoring; otherwise exploratory.

**Calibration (synthetic data, my simulation, 300 replications per scenario).** With 110 matched sets, 3 controls each, control collapse rate 40%: bias about 0; 95% interval coverage 0.93-0.96; false-positive rate 0.05 under no effect; power 0.78 for a planted 15-point difference, 0.32 for 8 points, 0.51 at 60 sets for 15 points. When collapsed pools disappear from the API, the censored estimate of a single arm is biased low (0.346 vs true 0.400 in the simulated informative-loss case); the two bounds in item 4 bracket the truth. The real baseline and loss mechanism are unknown, so these figures describe the method, not the world.

## 8. Sensitivity and identification checks (all reported)

- Collapse thresholds: 50%, 80% (primary), 95% fall.
- Windows: 24h, 72h (primary), 7d.
- List duration: 24h, 6h, 1h.
- Wider list: top 100 and top 200 (pages 1-5 and 1-10) instead of top 40.
- Drop any events first collected with `source = keyless`.
- Screened controls (section 5) at the stated thresholds, half, and double.
- Exclude the top 1% of `L(t0)`; drop each DEX in turn; coarsen or refine matching by one bin.
- Exclude events where the gap since the previous successful trending poll exceeds 15 minutes.
- **Placebo, pre-t0:** compare log(L(t0) / L(first snapshot)) for treated vs controls. A clearly nonzero difference means the groups were already on different paths, and the main result is flagged as not interpretable.
- **Dose-response:** collapse rate against trending rank among treated pools (slope with bootstrap interval).
- **Polling latency:** with a poll gap of g minutes, t0 lags true entry by about g/2 if entry times are uniform (an assumption, not a measurement).

## 9. Freeze and confirmation rules

- Code is tagged `analysis-freeze` on 2026-12-08. After that, only bug fixes recorded in the Changelog with before and after numbers.
- Interim views are labelled "interim" and never include the confirmation cohort.
- Discovery analysis run once on 2026-12-12; confirmation run once on 2026-12-14.
- Each result is published with a data snapshot hash.

## 10. Limitations

- **Not causal.** Membership bundles engagement and a safety screen; matching on observables cannot remove either. The dose-response and placebo checks reduce, not remove, this.
- Population: young Solana pools that reach the top 40 of the 24h list, within the frame depth A. Nothing is claimed about older pools or other chains.
- One 12-day window in December 2026.
- t0 is later than true entry; liquidity may already have moved.
- The liquidity field mixes price and removal effects.
- Volume can be inflated by wash trading.
- Existing studies of newly created pools (for example a Bitquery investigation of Meteora DAMM v2) report very high drain rates among all new pools; this study conditions on pools that survived to trend, so its rates are not comparable to those headlines.
- **Data redistribution.** The access terms forbid sharing the key or reselling Coingecko data. Whether raw API responses may be published (for example for a third-party re-run) is **unverified**; until Coingecko answers, only derived aggregates, hashes and code are published, and raw snapshots stay private.
- **The key expires 2026-12-31.** The public site is built from stored snapshots, not live calls, so it keeps working afterwards.
- Whether the number of young pools in the top 40 is large enough is **unknown until data exist**; the 3 Dec gate decides.

Nothing here is financial advice.

## Changelog

| Date (UTC) | Version | Change | Reason |
|---|---|---|---|
| 2026-12-01 | v0.1 | Drafted | Pre-registration before data |
| 2026-12-01 | v0.2 | Trending = top 40 of the 24h list; fixed 5-point poll grid; collapse by any poll up to 72h; resampling unit = matched set; frame depth A rule; bonding-curve pools excluded; duration fallback rule; pre-screening caveat with screened controls, placebo and dose-response; estimand renamed list membership | Docs read on 2026-12-01: ranking includes engagement and safety screening; keyless limit about 5 calls/min and not for scheduled polling; multi-pool lookup is Analyst+ with up to 50 addresses; new_pools shows only the newest pools |
| 2026-12-01 | v0.3 | Primary source is `pro` (key received); trending pages 1-10 collected with the top-40 definition unchanged; wider-list and drop-keyless sensitivities; frame depth uses Analyst+ pagination and megafilter; data-redistribution and key-expiry limitations | Key arrived before any data were collected; hackathon brief access terms |
