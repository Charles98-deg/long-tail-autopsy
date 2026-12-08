# Trending Autopsy: Methodology (pre-registration, draft v0.4)

Written 2026-12-01 UTC, amended 2026-12-02 UTC (v0.4), **before any study data has been collected**. Commit this file first. Later changes go in the Changelog with a date and a reason. After the analysis freeze (2026-12-08 23:59 UTC) the primary outcome, thresholds and matching rules do not change.

**Version history.** v0.3 was committed as 4fcfcb2 (2026-12-01 22:14:59 UTC, per git) and pushed to this repository before v0.4 was committed as b892a2e (2026-12-02 01:08:49 UTC, per git) and pushed. GitHub recorded a push-triggered Actions run for 4fcfcb2 at 2026-12-01 22:15:06 UTC and for b892a2e at 2026-12-02 01:08:56 UTC; GitHub's events feed did not list these two pushes, and the repository's visibility at those times was not checked (it is public now). v0.1 and v0.2 were never committed to this repository, and their changelog dates are self-reported. See the Changelog correction of 2026-12-02.

**Outcome blackout.** From the v0.4 commit until v0.5 (the analysis additions) is committed and pushed (target 2026-12-05), nobody, including Claude Code and Gemini, looks at outcome rates, collapse, pool-drop or migration labels, survival curves, or any treated-vs-control comparison of liquidity after t0, on real data. Allowed before v0.5: raw per-pool liquidity lines, the status "tracking", event counts, pool ages, w, frame depth, and data-quality counts pooled over both arms (calls, gaps, missing polls). Code that derives outcome labels is tested on synthetic data only. The public site follows the same rule (docs/PRODUCT.md). Confirmation-cohort outcomes stay sealed until their single scoring run regardless.

**Schema probes are not study data.** Any API response captured before the v0.4 commit (key check, endpoint and schema probes, the first real Solana call) is a schema probe only. It is excluded from the study, from every cohort, and from every reported number. The v0.4 commit message repeats this. The study starts with the first collection run after the v0.4 commit.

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
| Token | The pool's **base token** (`relationships.base_token`) on `solana`. Fixed at t0. |
| T(t) | The token's total liquidity across all its Solana pools, read at each poll: the token-data field `total_reserve_in_usd`. Per the docs it counts **the requested token's side only** (not both sides of a pair), so it is not the same quantity as L. It is used only as a ratio to the same token's own T(t0). |
| Pool drop | At a poll up to +72h, `L <= 0.20 x L(t0)` (a fall of at least 80%). This is the v0.3 "collapse" and is now the **secondary** outcome. |
| Token collapse (primary) | At a poll up to +72h, **both** `L <= 0.20 x L(t0)` **and** `T <= 0.20 x T(t0)`, evaluated on the same poll. The first such poll is the event time. |
| Migration | A poll at which there is a pool drop but `T > 0.20 x T(t0)`: the pool lost liquidity, the token did not. A migration is **not** a token collapse. |
| Tracking after a pool drop | A pool with a pool drop and no token collapse stays tracked (L and T) to +72h, so a later token collapse can still register. Tracking stops at a token collapse or at +72h. |
| Unknown | A pool the API stops returning before its last poll, or a token whose T is not returned at a poll. Section 7. |
| Pool share w | At t0, w = `base_token_liquidity_usd` of the tracked pool (`pools/multi` with `include_composition=true`) divided by T(t0), both read in the same run. Both are one-sided (the base token's USD value), so the ratio is in consistent units. w can exceed 1 by a few percent from timing and pricing differences (probe, section 3); it is not capped. |
| Valid T | T is valid at a poll only if the token is returned and T > 0. **T = 0 while the pool still holds liquidity (L > 0.20 x L(t0)) is treated as missing**, not as collapse. A T(t0) that is missing or 0 makes the pool ineligible, and the exclusions are counted. Why: in the 2026-12-02 probe two tokens returned `total_reserve_in_usd` = 0 while their pools held USD liquidity (one pool held about 40 million). |

**Price vs removal.** Liquidity in USD can fall because the token price falls even if nobody removes liquidity. Outcome 3 in section 6 separates the two where the data allow.

## 3. Data and collection

All times UTC. Every raw response is stored unmodified with URL, parameters, timestamp and a `source` label (`keyless` or `pro`). Derived tables are rebuilt from raw files only. API keys are never stored.

| What | Pro endpoint (key) | Keyless equivalent | Notes (from docs) |
|---|---|---|---|
| Trending, pages 1-10 of **each** of `duration=24h`, `6h` and `1h`, every 15 minutes (primary definition: 24h list, pages 1-2) | `/onchain/networks/solana/trending_pools` | `api.geckoterminal.com/api/v2/networks/solana/trending_pools` | up to 20 pools per page; cache 30 s paid, 60 s keyless. All three durations are collected from the start because the gate may switch the list (section 4) and history cannot be fetched later |
| Control candidates (v0.4) | `/onchain/pools/megafilter` | none | Analyst+; 20 pools per page; filters `networks`, `dexes`, `pool_created_hour_min/max`, `reserve_in_usd_min/max`; cache 30 s. Probe 2026-12-02: filters were exact, paging ended with an empty page, no duplicates, no page cap reached (25 pages read) |
| Coverage audit | `.../new_pools` pages 1-10 every sweep | same | Audit only: compares the newest pools with what megafilter returns. Not a control source. Probe 2026-12-02: megafilter returned 369 of the 372 pools `new_pools` listed for ages 0.05 to 0.2 h (98% overlap) |
| Outcome re-polls | `.../pools/multi/{addresses}` (up to **50** addresses, **Analyst+ only**, cache 10 s) | single-pool endpoint (**unverified** whether keyless allows it) | `include_composition=true` can add token balances |
| Token total liquidity T | `/onchain/networks/solana/tokens/multi/{addresses}` (up to **50** addresses, **Analyst+**, cache 10 s); field `data[].attributes.total_reserve_in_usd` | single-token endpoint `.../tokens/{address}` (same field; keyless use **unverified**) | Endpoint and field confirmed in the docs by the docs MCP on 2026-12-02; a first real Solana response was seen in the 2026-12-02 schema probe (a USD string; see docs/REVIEWS.md, probe pass), and the 0 case above was observed. Docs: the field counts the requested token's side only, across all its pools. Unknown addresses are omitted from the response, not errored. |
| Price outcome | `.../pools/{pool}/ohlcv/hour` | same, keyless | max 6 months per call; history by plan |
| Removal mechanism | `.../pools/{pool}/liquidity_events` (Analyst+) | none | Solana: PumpSwap and Meteora DAMM v2 only; history from May 2026 |

**Key received 2026-12-01.** The primary source is `pro` (Analyst plan: 500 requests/min and 500,000 calls per the hackathon brief; confirm with the `/key` endpoint, which reports plan, per-minute limit and credits). Keyless is an emergency fallback only: the docs give about 5 calls/min per shared IP and say it is not suitable for scheduled polling. Every snapshot carries its `source` label, and a pre-registered sensitivity check drops any keyless-collected events.

Stored at t0 for every treated and control pool: DEX, pool age, `L`, 1h and 24h volume, 1h transaction count, base and quote token ids, bonding-curve flag, rank (treated only), and **T(t0) of the base token**.

**Token liquidity at every poll (v0.4).** At t0 and at every later poll of a tracked pool, the collector also reads T for that pool's base token with the token multi endpoint (deduplicated: several tracked pools sharing a token cost one lookup). The T reading is taken in the same polling run as the pool read, and both carry the same run id. A token missing from a response is stored as missing, never as zero, and **missing data is never counted as collapse: it is Unknown** (section 7, item 4). Also stored: (a) `l_status` and `t_status` per poll (`ok`, `missing`, `zero_invalid`), so Unknown can be split by cause; (b) T of the pool's **quote** token too, whenever the quote token is not in `config/major_tokens.json` (the primary token stays the base token; this only keeps a later orientation rule collectable); (c) the lateness of each grid poll against its scheduled time. A grid poll is the first complete run at or after its scheduled time; a poll more than 30 minutes late is flagged, and a sensitivity drops events with any flagged poll (30 minutes is arbitrary, tested at 15 and 60).

**`include_inactive_source=true` on every `tokens/multi` call.** What the docs say (changelog 2025-12-16, confirmed through the docs MCP on 2026-12-02): the flag is for tokens with no active pools, meaning no valid swap in the past 7 days; when true, the API sources the token's data from the pool with the most recent swap, regardless of age, and adds `last_trade_timestamp`. Two limits, both **unverified for real Solana responses**: (a) the 7-day definition means a token whose swaps stopped inside our 72-hour window is still "active" and is returned either way, so the flag protects against tokens vanishing, not against a fast stop; (b) the docs do not say whether `total_reserve_in_usd` for such a token sums all its pools or reflects only the most-recent-swap pool. `last_trade_timestamp` is stored at every poll. **Probe, 2026-12-02 (32 tokens, one call each way):** `last_trade_timestamp` came back only with the flag (Unix seconds, as a string); `total_reserve_in_usd` was identical with and without it; no token was omitted either way, including four whose last trade was 8 to 29 days earlier. So in this sample the flag changed nothing but the timestamp; these were mostly single-pool tokens, so limit (b) is still not settled. For two pools with no trade for 27 to 29 days, T was 0.2 and 0.5 of the pool's base-side value, so T and the pool figure diverge on stale pools (not an issue for pools in the top 40, whose w was within about 3% of 1 for the single-pool cases seen).

**Pool composition at every poll (v0.4).** Every pool re-poll uses `pools/multi` with `include_composition=true` (docs, 2026-12-02: surfaces base and quote token balance and liquidity). Stored per pool per poll: `base_token_balance`, `quote_token_balance`, `base_token_liquidity_usd`, `quote_token_liquidity_usd`, beside `reserve_in_usd`. Probe, 2026-12-02: the balances were decimal strings in token units (decimals applied; a pool with 3,793 SOL on the quote side showed `quote_token_liquidity_usd` of about 275,000), and `locked_liquidity_percentage` and `pool_fee_percentage` also appear (both stored). `tokens/multi` with `include=top_pools` returned one pool per token, so it cannot count a token's pools; `tokens/{address}/pools` lists them 20 per page.

**Call budget and guard (v0.4).** Hard ceiling **15,000 calls/day**, so a 500,000-call key lasts to 2026-12-31 (29 days x 15,000 = 435,000, with a reserve). Every call counts, including Claude Code's MCP calls and manual probes. The collector cannot see MCP calls, so the daily check is `GET /key` (usage and remaining calls), appended once a day to `data/usage.jsonl`; the key itself is never logged. The 500-requests/minute limit is unverified until `/key` confirms it.

Planning figures, all **unverified** (the event rate is unknown until data exist). Fixed: 3 lists x 10 pages x 96 sweeps = 2,880/day, an hourly `new_pools` coverage audit 10 x 24 = 240/day, `/key` once: about 3,100/day. Per event (section 4): about 8 calls for selection (2 to 3 megafilter pages shared within a sweep, up to 2 `pools/multi` and 2 `tokens/multi` for the candidate walk), plus the grid polls on the treated pool and its controls: up to 40 calls unbatched, fewer when polls due together share a call (50 addresses each). Totals: about 4,600/day at 100 events/day with batching, and about 15,100/day at 250 events/day with none; the ceiling is reached at roughly 245 unbatched events/day. The collector logs actual calls per hour and replaces these figures at the gate.

**Guard.** If `/key` shows remaining calls below 20% of the cap, or the day's own count projects above 15,000, the collector stops non-essential polling and raises an alert. **Re-polls of already-tracked pools are never stopped.** Stop order: (1) the `new_pools` audit and trending pages 6-10; (2) events of types the chosen definition does not use, and `prevalent` pools (section 5); (3) anything else only by a dated Changelog amendment. After the gate, event types the chosen definition does not use are dropped to save calls (Changelog). Every stop is logged with a timestamp, and stopped periods are reported as data-quality counts pooled over arms, never filled in.

## 4. Cohorts

- **Discovery:** incident events from 2026-12-03 12:00 to 2026-12-08 23:59.
- **Confirmation:** incident events from 2026-12-09 00:00 to 2026-12-11 23:59, analysed **once** after 72-hour outcomes complete (2026-12-14 23:59).
- **Collection start S** is the moment the **full** collector goes live: the three-list trending sweep, pool and token composition polling, control selection at t0, and the re-poll scheduler, with its first complete sweep successful. S and the collector commit hash are recorded in the Changelog. Anything captured earlier, or by a partial collector, is probe-only. Dates here assume S = 2026-12-02 12:00. If S is later, the gate and every date shift by the same amount (burn-in ends S + 24 h; the gate runs at S + 30 h), recorded in the Changelog. A late clean start is preferred to an on-time partial one. Default: a start after 2026-12-02 18:00 does not push the confirmation dates further; the discovery cohort is shortened instead, so scoring stays inside the submission deadline.

**Eligibility (treated):** age at t0 at most 48 h and the pool **created after S** (primary cohort; section 5 covers pools created earlier); `L(t0) > 0`; `T(t0)` valid (section 2) and the composition fields non-missing; not a major pair; not a non-graduated bonding-curve pool (docs: such pools carry a `launchpad_details` object; their liquidity semantics differ; none of the 120 pools seen in the 2026-12-02 probe carried it, so the field is untested on real bonding-curve pools).

**Primary cohort (v0.4, decision G1).** Both arms are restricted to pools with **w >= 0.8** at t0 (section 2). Reason: if the tracked pool holds less than 80% of the token's liquidity, even a full drain of it cannot bring T to 0.20 x T(t0), so a rug would be labelled migration. Reported separately, never pooled: **w >= 0.5** and **all pools**. The 3 Dec gate reports how many eligible treated pools pass w >= 0.8. Caveat stated in section 10: at w = 0.8 only a complete drain reaches the threshold, at w = 1 an 80% drain does.

**Age window.** Treated and control pools are 0 to 48 h old at t0 (from `pool_created_at`), in bins <1h, 1-6h, 6-24h, 24-48h. Controls come from the megafilter (section 5), which reaches the whole window (probe 2026-12-02), so the v0.3 rule that measured a frame depth A from `new_pools` is withdrawn.

**Events.** An event is the first entry of a pool into the top K of list d in our sweeps, for d in {24h, 6h, 1h} and K in {40, 100}; its t0 is the sweep run of that entry. The primary definition is (24h, 40). All six event types are collected from S, each with its own selection at t0, because selection cannot be redone later and the ladder below may switch the definition.

**Major pairs excluded:** base token SOL, a stablecoin or a liquid staking token, per `config/major_tokens.json` (committed before collection).

**Gate and fallback ladder (v0.4, fixed before data).** The gate uses event counts only, never outcomes. Events/day = primary-cohort events (eligible, created after S, w >= 0.8, section 2 validity) with t0 in the 24 hours before the gate. If it is below 20, these rungs are tried in order, each added to the ones before, and the first rung that reaches 20/day is chosen: (i) w >= 0.5 in both arms; (ii) the 6h list; (iii) the 1h list; (iv) top 100 instead of top 40. Each rung changes only the cohort definition. If no rung reaches 20/day, rung (iv) stays and the shortfall is reported. The gate report gives the strict count and the relaxed count for every rung, and the number of treated candidates excluded as major pairs. The chosen rung and the counts go in the Changelog before any outcome is viewed. Known bias: created-after-S makes the first day's count low, because only pools younger than the time since S can qualify; the report also gives the count without that rule, for information only, not as a rung.

## 5. Matched controls (v0.4, decision G6 option B)

Controls are chosen **at t0, in the same run as the treated event**, because the frame cannot be rebuilt later: pages 1-10 of `new_pools` cover about 5.5 minutes of pool age (probe 2026-12-02).

- **Candidates:** `pools/megafilter`, network `solana`, the treated pool's DEX (exact), its age bin (`pool_created_hour_min/max`) and its liquidity bin (`reserve_in_usd_min/max`), sorted `pool_created_at_desc`, read page by page until an empty page. Cells held 33 to 58 pools in the probe, so the whole cell is read and page limits do not bias the draw. The default sort `h6_trending` is engagement-ranked and is not used. If a cell reaches 50 pages, its age bin is split in halves, each half is read and sampled separately (stratified), and the split is recorded. Bins: age <1h, 1-6h, 6-24h, 24-48h; liquidity <$10k, $10k-50k, $50k-250k, $250k-1M, >$1M. Turnover is no longer matched on (the megafilter cannot); it is stored and used for adjustment in v0.5. Sort order, 20 per page and the filter names were checked in the docs and in one probe (excluded from the study).
- **Exclusions:** created before S; ever seen in pages 1-5 of any of our three lists in an earlier sweep (a superset of "never in our top 40" that holds for every ladder rung); sharing a base token with any treated pool, the current event or any other tracked treated event (sibling exclusion, G5, moved here because selection cannot be redone); major pairs; and the section 4 rules (`L > 0`, valid T, composition present, not a bonding-curve pool).
- **Draw:** candidate addresses sorted, then shuffled with a PRNG seeded by the event id (`sha256(network:pool:list:K:t0_run_id)`), and walked in batches of 50 through `pools/multi` (composition) and `tokens/multi`. Two sets are filled from the one walk: **primary controls** (first 3 with w >= 0.8) and **relaxed controls** (first 3 with w >= 0.5, used only if the ladder takes rung i). The walk stops after 100 candidates. A treated event with w < 0.5 or invalid T(t0) gets no selection (ineligible under every rung).
- **Recorded per event:** megafilter parameters and sort, pages read, candidate-set size before and after exclusions, a hash of each candidate list (sorted addresses), candidates examined, rejections by reason.
- **Fewer than 3 controls:** the treated event is kept and reported with its control count (a histogram in every table), never silently dropped. A matched set with no control adds nothing to the comparison but stays in the counts.
- **Control clock:** a control's t0 is the treated event's t0 (same run, same calendar time), polled on the same grid. A control is censored when it enters the top K of the chosen list, or when its base token becomes the base token of a pool that enters a list.
- **Pools created before S (`prevalent`):** tracked and reported only as a sensitivity, with selection under the same rules (candidates are still created after S, so matching can fail and the control count shows it).
- **Matched set** = one treated pool plus its controls. It is the unit of resampling (section 7). Equal weighting is v0.5 (G8).

**Known weakness: pre-screening.** Because trending includes a safety screen, controls that fail that screen would collapse more often for reasons unrelated to attention. Two checks, both reported: (a) **screened controls**: restrict controls to `L >= $10,000` and 1h transactions at or above the treated median (thresholds fixed now, arbitrary, and tested at half and double); (b) dose-response by rank (section 8).

## 6. Outcomes

**Primary (one):** **token collapse** within 72 hours (section 2): pool `L <= 0.20 x L(t0)` and token total `T <= 0.20 x T(t0)`, same poll.

**Reported beside the primary, always (not part of the Holm family):** the **pool-level drop** within 72 hours (the v0.3 outcome, includes migration), and the **migration share** (pool drops that are not token collapses, as a count and as a share of pool drops, per arm). Both outcomes are reported for both arms in every cohort and every table.

**Secondary (exploratory, Holm-adjusted across these five):**
1. Token collapse within 24 hours.
2. Hourly-OHLCV close-to-close return t0 to t0+72h, and a fall of at least 90% within 72h.
3. PumpSwap and Meteora DAMM v2 pools only: a collapse is **removal-driven** if remove events in the window total at least 50% of `L(t0)`; otherwise **price-driven**.
4. **Quote-side removal (v0.4).** The pool's quote-token **amount** `Q(t) <= 0.20 x Q(t0)` within 72h, from `quote_token_balance`. It takes the quote token's USD price out of the measure. It does **not** by itself separate removal from a base-token price crash, because on a constant-product pool sellers of the base token also drain the quote side. Reported next to outcome 5 and the primary, never in place of them.
5. **Reserve-product removal (v0.4, added in review; see REVIEWS.md R1).** `sqrt(B(t) x Q(t)) <= 0.20 x sqrt(B(t0) x Q(t0))` within 72h, with B and Q the base and quote balances. On a constant-product pool swaps leave B x Q unchanged (fees aside), so a fall in this quantity points to removal rather than price. It does not hold for concentrated-liquidity pools; whether the relevant DEXes are constant-product is **unverified**.

**Context only (no test):** 7-day collapse for entries up to 2026-12-08.

## 7. Analysis

1. Kaplan-Meier on the 5-point poll grid; pools lost before the last poll are censored at their last successful poll. Cumulative incidence at 72h = 1 - S. Because polling is discrete, collapse times are known only to the poll interval (interval-censored); the study makes no claim about the hour of collapse.
2. **Primary result:** difference in 72h cumulative incidence with a 95% **cluster bootstrap** interval, resampling matched sets (5,000 resamples, fixed seed). Report both arm probabilities, not only the difference.
3. Cox model stratified by matched set as a robustness check; Wilson intervals for single proportions.
4. **Unknown pools.** Primary: censor at last observation. Bound: count as collapsed at the next scheduled poll. Report both. If more than 15% of tracked pools are Unknown, the headline is labelled data-quality limited.
5. **Claim rule.** A directional claim is made only if the primary interval excludes zero in **both** discovery and confirmation cohorts. Otherwise: "not distinguishable", with the interval.
6. **Minimum size.** Labelled confirmatory only with at least 100 matched sets with 72h follow-up or censoring; otherwise exploratory.

**Calibration (synthetic data, simulation, 300 replications per scenario).** With 110 matched sets, 3 controls each, control collapse rate 40%: bias about 0; 95% interval coverage 0.93-0.96; false-positive rate 0.05 under no effect; power 0.78 for a planted 15-point difference, 0.32 for 8 points, 0.51 at 60 sets for 15 points. When collapsed pools disappear from the API, the censored estimate of a single arm is biased low (0.346 vs true 0.400 in the simulated informative-loss case); the two bounds in item 4 bracket the truth. The real baseline and loss mechanism are unknown, so these figures describe the method, not the world.

## 8. Sensitivity and identification checks (all reported)

- Collapse thresholds: 50%, 80% (primary), 95% fall.
- Windows: 24h, 72h (primary), 7d.
- List duration: 24h, 6h, 1h.
- Wider list: top 100 and top 200 (pages 1-5 and 1-10) instead of top 40.
- Drop any events first collected with `source = keyless`.
- Pool share: w >= 0.8 (primary), w >= 0.5, and all pools, each reported for both arms.
- Drop events with any grid poll more than 30 minutes late (also 15 and 60).
- Treat `zero_invalid` T readings as collapse instead of missing (shows how much the section 2 rule matters).
- Screened controls (section 5) at the stated thresholds, half, and double.
- Exclude the top 1% of `L(t0)`; drop each DEX in turn; coarsen or refine matching by one bin.
- Exclude events where the gap since the previous successful trending poll exceeds 15 minutes.
- **Placebo, pre-t0:** compare log(L(t0) / L(first snapshot)) for treated vs controls. A clearly nonzero difference means the groups were already on different paths, and the main result is flagged as not interpretable.
- **Dose-response:** collapse rate against trending rank among treated pools (slope with bootstrap interval).
- **Polling latency:** with a poll gap of g minutes, t0 lags true entry by about g/2 if entry times are uniform (an assumption, not a measurement).

## 9. Freeze and confirmation rules

- Code is tagged `analysis-freeze` on 2026-12-08. After that, only bug fixes recorded in the Changelog with before and after numbers.
- **Outcome blackout (top of file).** No view of outcomes on real data until v0.5 is committed and pushed. After that, interim views of the discovery cohort are labelled "interim"; the confirmation cohort is never included before its single scoring run.
- Discovery analysis run once on 2026-12-12; confirmation run once on 2026-12-14.
- Each result is published with a data snapshot hash.

## 10. Limitations

- **Not causal.** Membership bundles engagement and a safety screen; matching on observables cannot remove either. The dose-response and placebo checks reduce, not remove, this.
- Population: young Solana pools that reach the top 40 of the 24h list (or the ladder-chosen definition), aged 0 to 48 h at t0 and created after the collection start. Nothing is claimed about older pools or other chains.
- One 12-day window in December 2026.
- t0 is later than true entry; liquidity may already have moved.
- The liquidity field mixes price and removal effects. T has the same problem and is one-sided (the token's side of each pool), so a fall in the token's USD price lowers T without any removal. T(t0) in the denominator is the token's own reading, so the ratio is self-consistent, but it is not a both-sides reserve. **Price crash vs removal.** On a constant-product pool (not verified for these DEXes), a base-token price fall by a factor f cuts both L and the base-side value by about sqrt(f) with nothing removed, so a fall of about 96% in price alone gives L and T at 0.20 of their t0 values. The token-level AND rule therefore does **not** separate price crashes from removal: the primary outcome is "liquidity measured in USD collapsed", not "liquidity was removed". Secondary outcomes 4 and 5 (section 6) use recorded balances to approach removal; neither is conclusive.
- **Power depends on w.** Because T counts the token's side across all its pools, the same pool drain moves T less when the pool is a smaller share of the token. At w = 0.8 only a full drain reaches T <= 0.20 x T(t0); at w = 1, an 80% drain does. The w >= 0.5 and all-pool sensitivities show how far this matters. Observed 2026-12-02 on one page of the trending list (a snapshot of already-trending pools, not events): 6 of 20 had w >= 0.8.
- Token-level collapse can miss a real rug when the token's liquidity moves to a pool the API does not return, and can count a migration to an unlisted venue as a collapse. Migration is reported separately for that reason.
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
| 2026-12-02 | v0.4 | **Collection and outcome definitions only.** (1) At each poll, also record the base token's total liquidity T across its Solana pools (`tokens/multi`, `total_reserve_in_usd`; docs-confirmed, real value unverified); call-budget check at 500 RPM (unverified). (2) Primary outcome becomes token collapse: `L <= 0.20 x L(t0)` and `T <= 0.20 x T(t0)`, same poll. Migration = pool drop with T above 0.20 x T(t0). (3) The v0.3 pool-level drop is kept and reported beside it, with the migration share. (4) Pools with a pool drop stay tracked to +72h. (5) `include_inactive_source=true` on every token call, `last_trade_timestamp` stored; missing data is Unknown, never collapse. (6) `include_composition=true` on every pool re-poll; base and quote balances stored. (7) Two secondary outcomes added: quote-side amount fall of at least 80% and reserve-product `sqrt(B x Q)` fall of at least 80% (added in review); Holm family becomes five. (8) The limitation that the primary outcome is USD liquidity and does not separate price crash from removal is stated. (9) Any response captured before this commit is a schema probe only and is excluded from the study. (10) Primary cohort: w >= 0.8 in both arms, with w >= 0.5 and all-pool sensitivities; the gate reports the pass count (review G1). (11) T = 0 with the pool still liquid is missing, not collapse; T(t0) must be valid (review probe, G13). (12) Per-poll `l_status` and `t_status`, quote-token T for non-major quote tokens, poll lateness stored with a 30-minute flag (G9, G10, G13). (13) Outcome blackout until v0.5 is pushed (G11). (14) Controls chosen at t0 from the megafilter (G6 option B): same DEX, age bin and liquidity bin, created after the collection start S, never in pages 1-5 of any of our lists, no base token shared with any treated pool; up to 3 by a draw seeded with the event id; candidate-set size, sort, parameters and list hashes recorded; events with fewer than 3 controls kept and reported with their count; turnover no longer a matching variable; frame depth A and the DEX-pooling rule withdrawn. (15) Collection start S = the full collector going live, with the gate and dates shifting by the same amount; the gate uses event counts only, with the fallback ladder (i) w >= 0.5, (ii) 6h list, (iii) 1h list, (iv) top 100, cumulative, first rung reaching 20 events/day wins; six event types collected from S. (16) Call budget ceiling 15,000/day with the guard and `GET /key` log (data/usage.jsonl). (17) `config/major_tokens.json` rebuilt with sources (SOL, six stablecoins, 245 liquid staking tokens from the Sanctum list); sha256 80ed9c95bf7a038e8d835c9938e162bf6c927c823442cebb045269b844959897 (the file is committed with the mint list and sources before the first run). No data collected yet when committed. **Analysis additions come as v0.5 (target 2026-12-05, before any outcome is viewed and before the 2026-12-08 freeze): competing-risks estimator; power rule from the control-arm rate only; E-value; controls disjoint from the treated tokens (G5); each matched set weighted equally, treated 1 and controls 1/m, with a test of the weighted estimator against a planted-effect simulation (G8); censoring for controls that enter the list, with an IPCW sensitivity (G4); arm-specific Unknown rates and a worst-case bound that imputes collapse only where T is missing (G9); matching order, tie-breaks and DEX pooling on the discovery cohort only (G12); calibration rerun on the v0.4 outcome and the confirmation sample size (G14); placebo window and threshold (G7).** | A pool drop alone mixes rugs with migrations between pools of the same token; the token total separates them. Committed before the first collection run. |
| 2026-12-02 | v0.4 (correction) | Correction (2 Dec 2026): v0.3 was committed (4fcfcb2, 2026-12-01 22:14:59 UTC per git) and pushed to this repository before v0.4 (b892a2e, 2026-12-02 01:08:49 UTC per git); GitHub recorded push-triggered Actions runs for 4fcfcb2 at 2026-12-01 22:15:06 UTC and for b892a2e at 2026-12-02 01:08:56 UTC. v0.1-v0.2 were never committed to this repository. v0.4 changed the primary outcome from pool-level collapse (`L <= 0.20 x L(t0)` at any poll up to +72h) to token collapse (`L <= 0.20 x L(t0)` and `T <= 0.20 x T(t0)` at the same poll). No outcome data existed under either version; Coingecko API calls made before v0.4 (key checks and schema probes) were not saved in the repository or in any dataset and are excluded from the study; aggregate findings from them appear in this document and in docs/REVIEWS.md as design notes, and provenance notes from them appear in config/major_tokens.json. This correction itself changes no definition, threshold or cohort. | The v0.4 top note said v0.1-v0.3 were never published. The git ancestry (4fcfcb2 precedes b892a2e) and GitHub's push-triggered Actions records for each commit contradict that. |
| 2026-12-07 | v0.5 (collection) | Late start with a simplified collector; one sealed cohort scored once. Full text, items 1 to 30, in `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`, which is part of this method and wins over the lines it names. Outcome thresholds do not change. | The full collector of L83 was not running by 2026-12-07. No data had been collected and no outcome viewed. |
| 2026-12-08 | v0.5.1 | Control searches are limited to 200 result pages and by run time, two corner cases of the interval and p-value are fixed, and the treatment of later checks in the 24-hour outcome is stated. Items 31 and 32 of `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`. | An oversized search would otherwise never finish. Decided before collection: no data collected, no outcome viewed. |
| 2026-12-08 | S | **Collection start S = 2026-12-08T19:30:01Z** (amendment item 1), the first scheduled run with all 15 list pages read. Collector code commit `7f2d773`. That commit includes one fix made after the `analysis-freeze` tag and before S: readings with more than 30 decimal places were rejected as missing; up to 100 are now accepted. No threshold, cohort or definition changed. Manual runs before S are probes and are excluded. | Entry allowed after the freeze (item 1). |
