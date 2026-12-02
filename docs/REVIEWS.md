# Reviews log

Every issue from Gemini and from Claude Code, with an accept/reject reason and evidence. Neither model decides a factual dispute: a test, an onchain read or Coingecko's written answer does.

## R1. METHODOLOGY v0.4 (draft, 2026-12-02)

Scope of v0.4: what is collected and how the primary outcome is defined. Analysis additions come as v0.5 before the 2026-12-08 freeze.

### Gemini review

**Status: run 2026-12-02 00:2x UTC** through `gemini_review`, workspace `methodology-v04` (v0.3, v0.4, diff; key scan clean, owner approved the send). Verdict: **fix first**. The prompt was rewritten in session because the saved `gemini_prompt.md` was not found; it sent no conclusions of mine and asked about the 0.20 token-total threshold first. The Claude table below was written before this output. Gemini's output is untrusted: every row is a claim to verify, and "unverified" marks what I have not checked myself.

| # | Gemini issue (section) | Sev | My disposition | What settles it |
|---|---|---|---|---|
| G1 | Pool share w = base-side value of the tracked pool / T(t0). If w < 0.8, a 100% drain of the pool cannot reach T <= 0.20 x T(t0), so a full rug is labelled migration. Matching uses L, not w (s2, s5, s6) | high | **Accept, my miss.** Arithmetic holds. Needs an owner decision before the first run: log w at t0 (collected already) and decide whether the primary stays as is | w distribution, treated vs controls, from first real polls |
| G2 | The AND rule fails both ways; `pools/multi` and `tokens/multi` are separate caches, so same-poll equality can miss or split an event; migration is defined per poll but reported per pool (s2, s3, s6) | high | **Accept in part.** Same run id helps but does not prove sync. Per-poll vs per-pool wording is a real gap | Compare `base_token_liquidity_usd` with `total_reserve_in_usd` on single-pool tokens |
| G3 | The 96% arithmetic holds only for a constant-product pool with a fixed quote price; "factor f" wording is loose; CLMM breaks it sooner; a volatile quote (SOL) changes it (s10) | low / high | **Arithmetic checked: 0.04 gives sqrt = 0.20, correct.** Reject the wording point as cosmetic. Accept the CLMM and quote-price points as unverified | Pool types and quote tokens seen at the gate |
| G4 | Controls censored on entering the top 40 is informative censoring; "at that moment" vs "last poll" is inconsistent (s5, s7) | high | **Accept.** Add IPCW and a no-censor sensitivity in v0.5; fix the wording | Share of controls censored this way |
| G5 | Sibling pools of a treated token can be controls; resampling by matched set ignores shared base tokens (s3, s5, s7) | high | **Accept.** Token-disjoint controls and token-level cluster bootstrap | Share of controls sharing a base token |
| G6 | `new_pools` cadence unspecified; no calendar-time window for pseudo-t0; pools created before collection can have trended before burn-in (s2-s5) | high | **Accept.** Affects collection, so settle before the first run: log `new_pools` cadence, restrict controls to pools created after collection start, add a calendar window | `new_pools` coverage at the gate |
| G7 | Matching on L(t0) and turnover matches post-entry hype; placebo ill-defined if first-snapshot ages differ (s2, s5, s8) | med | **Accept in part.** Fix the placebo window to an equal pre-t0 age | Age at first snapshot, by arm |
| G8 | Unweighted KM with 1 to 3 controls per treated pool; calibration used 3 each (s5, s7) | high | **Accept.** Weight controls 1/k, rerun the simulation with variable k | Simulation |
| G9 | Worst-case Unknown bound counts abandoned old pools after a migration as collapse; the 15% flag ignores arm differences (s2, s3, s7) | high | **Accept.** Arm-specific Unknown rates; split L-missing from T-missing | Unknown rates in the first days |
| G10 | No constraint on the quote token; `base_token` may be SOL on a SOL/meme pool (s2, s4) | med | **Accept.** This is my C3, now with a second case | Quote-token and orientation counts |
| G11 | v0.5 analysis rules are written after Discovery data and interim views exist (s9, Changelog) | high | **Accept, procedural.** Interim views must not show outcomes before v0.5 is committed | Owner rule |
| G12 | Matching order, tie-breaks, age tolerance, DEX pooling cohort, "20 per day" counting are open (s4, s5) | high | **Accept.** Specify, with Discovery-only DEX pooling | Text and code |
| G13 | Open edge cases: poll tolerance, reappearing Unknowns, bound timing, T(t0) > 0, duplicate tokens, outcome 3 wording, "clearly nonzero", pin `major_tokens.json` (many) | med | **Accept.** Codify, pin the file hash | Text |
| G14 | The 3-day confirmation cohort has low joint power; calibration predates v0.4 (s4, s7) | med | **Accept.** Rerun the calibration on the v0.4 outcome and the expected confirmation size | Simulation |
| G15 | Unverified claims the design relies on; call budget omits `new_pools`, OHLCV, liquidity events and uneven batching (s2, s3, s6) | high | **Accept.** The budget gap is real on reading s3 | `/key`, logged calls per minute |
| G16 | Facts stated without an "unverified" tag: `new_pools` 48h depth, `launchpad_details`, composition completeness, T scope, base/quote orientation, keyless parity, OHLCV after a pool dies (s2-s4, s6) | high | **Accept as marking**; each is a probe, not an assumption. Not verified by me | One schema-probe pass |
| G17 | Outcome 4 (Q) breaks on concentrated-liquidity pools and degenerate at Q(t0) = 0 (s6) | med | **Accept as unverified.** Stratify by pool type; require Q(t0) > 0 | DEX types observed |
| G18 | Outcome 5 (sqrt(B x Q)) invalid on CLMM / bounded-range pools (including DAMM v2) and drifts with fees (s3, s6) | high | **Accept as unverified.** Gemini's claim about DAMM v2 is not checked by me. Restrict outcome 5 to verified constant-product DEXes | Pool types; `liquidity_events` as ground truth on PumpSwap |

**Before the first collection run (collection or definition affecting):** G1, G6, G9 (storage), G10, G13 (poll tolerance, T(t0) > 0, major-token hash), G16 (probe pass). The rest are analysis and can wait for v0.5, except G11, which needs a rule now.

### Claude Code review (written before any Gemini output)

| # | Issue | Severity | Evidence or what would settle it | Proposed action |
|---|---|---|---|---|
| C1 | **Corrected after the owner's arithmetic.** I first wrote that a price crash cuts T more than L, so the AND rule leans toward removal. That was wrong. On a constant-product pool both sides hold equal USD value, so a base-price fall by factor f cuts L, the base-side value and therefore T by about sqrt(f); a ~96% price fall alone reaches 0.20 on both. The AND rule does **not** separate price from removal. Holds only if pools are constant-product (**unverified** for PumpSwap, Meteora DAMM v2). | high | Planted price-only fall in simulation (v0.5); real pools' balances once recorded | Accepted. Stated as a limitation in v0.4; balances recorded; secondary outcomes 4 and 5 added |
| C2 | `include_inactive_source` default `false`. **Docs check (2026-12-02):** the flag is for tokens with no valid swap in 7 days and then sources data from the pool with the most recent swap. It does what the owner wants for dead tokens, but (a) the 7-day rule means a stop inside our 72h window is not "inactive", so it prevents vanishing, not fast stops; (b) the docs do not say whether `total_reserve_in_usd` then sums all pools or only that pool. | medium | Real response for one quiet token, with and without the flag (schema probe, excluded from the study) | Accepted: `true` on every token call; both caveats written into v0.4 as unverified |
| C3 | "Token" is the base token. If a pool lists the new token as quote, T tracks the wrong token. Frequency unknown. | medium | Count pools where quote is non-major at t0 | Log the count; pre-register a rule in v0.5 |
| C4 | Section 8 "collapse thresholds 50/80/95%" now has two quantities. It does not say whether the sensitivity applies to L, T, or both. | low | Reading section 8 | One clause: applied jointly to L and T |
| C5 | Same-poll conjunction plus continued tracking: if L recovers after a drop, the event may never register. Not simulated. | low | Known-answer test with a planted recovery | Add to v0.5 simulation |
| C6 | `CLAUDE.md` and `PLAN.md` still state the old pool-level definition ("loses >=80% of its liquidity"). | low | Read both files | Update after v0.4 commit, in a separate docs commit |
| C8 | Quote-side amount (owner's secondary outcome 4) does not by itself isolate removal: on a constant-product pool sellers of the base token drain the quote side, so a ~96% base crash also cuts Q by ~80%. It removes only the quote token's USD price. | medium | Same arithmetic as C1; planted-crash simulation | Kept as requested, with the caveat in the text. I added outcome 5, `sqrt(B x Q)`, which is unchanged by swaps on constant-product pools. Owner may veto 5 |
| C7 | Call budget is a planning figure from assumed treated-pool counts and an unverified 500 RPM. Marked unverified in the text. | info | `/key` output; logged calls/min at the gate | None |

### Owner decisions on Gemini's findings (2026-12-02)

| Issue | Decision | Where it landed |
|---|---|---|
| G1 | Primary cohort w >= 0.8 in both arms; w >= 0.5 and all pools as sensitivities; gate reports the pass count | METHODOLOGY s2, s4, s8, s10 (v0.4) |
| G5, G8 | Not needed before collection. Controls disjoint from treated tokens; equal weight per matched set (treated 1, controls 1/m) with a test | v0.5 list (Changelog) |
| G6 | New pools polled at the trending cadence; primary cohort = pools created after collection start in both arms; controls first seen in new_pools, never trending before the treated t0, pseudo-t0 = treated t0 | **Resolved 2026-12-02, owner chose option B:** controls selected at t0 from the megafilter (same DEX, age bin, liquidity bin; created after collection start; never in pages 1-5 of our lists; no base token shared with any treated pool; up to 3 by a draw seeded with the event id; candidate-set size, sort, parameters and list hash recorded; fewer than 3 controls kept and reported). Collection start = full collector live; gate fallback ladder written before data. Text: METHODOLOGY sections 3 to 5 |
| G11 | Nobody looks at outcome rates or labels until v0.5 is pushed (target Sat 5 Dec); public v0 shows "tracking" only | METHODOLOGY top, s9; PRODUCT hard constraints and milestones |

### Probe pass 2026-12-02 (schema probe, excluded from the study; raw not stored)

Run through the authenticated `coingecko` MCP, because sourcing `.env` in the shell was denied by the permission layer and was not worked around. Only summaries were kept. `scripts/check_key.py` was **not** run, so the plan label and the 500 requests/min limit are still unverified.

| Question | Observed | Settles |
|---|---|---|
| Trending page shape | 20 pools per page; ids `solana_<address>`; `reserve_in_usd` is a string; `pool_created_at` is ISO; no `launchpad_details` on any of 120 pools seen | Schema contract: not yet diffed against `collector/schema.py` |
| `new_pools` depth | 20 pools per page. Page 10 oldest = 0.09 h; page 30 = 0.24 h; page 100 = 0.74 h; page 300 = 2.1 h; page 1000 = 7.65 h. Pages beyond 10 work with this key. About 2,600 new pools per hour | G6, frame depth A |
| Megafilter age filter | `pool_created_hour_min` / `pool_created_hour_max` (docs spec; worked: ages 1.1 to 5.9 h returned for a 1 to 6 h band) | Open item "age filter name": settled |
| Megafilter cells (G6 probe) | pumpswap, age 1-6 h, reserve $10k-50k: 33 pools over 2 pages; 6-24 h: 58 over 3 pages; paging ends with an empty page; no duplicates; filters exact; `pool_created_at_desc` ordering held for every pool. The default sort `h6_trending` gives different first-page medians (tx24 4040 vs 5196), so it is not used | Whole cells are enumerable, so sort and page limits do not bias the draw |
| Megafilter coverage | Ages 0.05-0.2 h: megafilter 369 pools, `new_pools` 372, 365 in both (98% of `new_pools`) | `new_pools` kept only as an hourly coverage audit |
| Mint verification (`config/major_tokens.json`) | SOL, USDC, USDT, PYUSD, USD1, USDG, USDS read onchain through the public RPC (SPL mint, decimals 9 or 6). USDC, USDT, PYUSD, USDG matched an issuer page (Circle docs, Tether, Paxos). USD1 and USDS: no issuer page read, Coingecko record and onchain mint only. 245 liquid staking mints from the Sanctum LST list (sha256 dfd0e32c...), 15 spot-checked against Coingecko symbols | Hash of the config file in the v0.4 changelog |
| Composition fields | `base_token_liquidity_usd`, `quote_token_liquidity_usd`, `base_token_balance`, `quote_token_balance`, plus `locked_liquidity_percentage`, `pool_fee_percentage`; balances in token units | G16, outcomes 4 and 5 inputs |
| w = pool base-side value / T | Single-pool-looking active tokens: 0.90 to 1.02. Multi-pool tokens: 0.08 to 0.79. 6 of 20 on one trending page had w >= 0.8 (a snapshot of already-trending pools, not events). Two stale pools (no trade for 27 to 29 days) had T far from the pool value | G1 units check: consistent to a few percent when active |
| T = 0 | Two tokens returned `total_reserve_in_usd` = 0 while their pools were liquid (one about 40 million) | New "Valid T" rule |
| C2: `include_inactive_source` | No change in T or presence across 32 tokens, four with last trade 8 to 29 days earlier; `last_trade_timestamp` only with the flag | C2 partly settled: harmless; limit (b) not tested on multi-pool inactive tokens |
| `top_pools` | One pool per token only | Cannot count a token's pools this way |

### Disagreements and resolution

Claude C1/C8 and Gemini G3/G17/G18 agree on the constant-product caveat; neither side has checked which DEXes are constant-product. Resolve with the probe pass. Resolve C2 with a real response: one `tokens/multi` call with and without `include_inactive_source` on a pool that has gone quiet. That call is a schema probe and is excluded from the study if made before the v0.4 commit.
