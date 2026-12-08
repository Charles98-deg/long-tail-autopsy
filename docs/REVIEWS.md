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

## Review R2: v0.5 status labels and missed-poll draft (Gemini, 2026-12-02, UNCOMMITTED)

Question sent: "does any label or sentence say more than the v0.4 rule supports?" Packet: `docs/PRODUCT.md` diff + `docs/METHODOLOGY_v0.5_DRAFT.md`. Gemini saw only those two files, not METHODOLOGY.md, so claims about unquoted lines were checked by Claude against the file. Gemini verdict: **fix first**. Nothing below has been applied yet; decisions marked OWNER wait for you.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R2-1 | PRODUCT says "v0.4 wins / adds no definition" but the table relies on the uncommitted missed-poll rule; open item 2 still says v0.4 L43 makes any miss Unknown | high | **Accept.** State that missed-poll rows take effect only when v0.5 is committed; until then v0.4 L43 applies | PRODUCT.md intro, precedence 5 and 6, open item 2 |
| R2-2 | "Result on 14 Dec" conflicts with L82 ("after 72-hour outcomes complete (2026-12-14 23:59)") | high | **Partly accept.** L159 says "confirmation run once on 2026-12-14", so the label has support, but L82 and L159 disagree inside METHODOLOGY (pre-existing). OWNER: choose "Result after 14 Dec" or fix L82/L159 by dated amendment | METHODOLOGY L82, L159; already open item 4 |
| R2-3 | Draft says L129 "already allows" a later event time and calls the change "Unknown handling and censoring only" | high | **Accept.** L129 allows one grid step, not a gap across a missed poll. Reword, and say that primary event counts and times can change for pools that were Unknown | Draft, "Consequence" and Entry 1 |
| R2-4 | Label "No 80% drop" drops the poll-grid qualifier | med | **Accept.** OWNER: "No 80% drop seen" (4 words) | L39 "At a poll" |
| R2-5a | L107 cited without a quote | med | **Reject.** L107 exists and says what PRODUCT says | METHODOLOGY L107 |
| R2-5b | "Outside main group" sentence is written for w < 0.8 but the badge is also given to pools created before S | med | **Accept.** Needs its own sentence for "created before collection start" | PRODUCT table row and note below it |
| R2-6a | "before 72h" excludes the 72h poll | med | **Accept.** Use "through the 72h poll" | L40, L42 |
| R2-6b | A pool drop followed by a data gap is shown as Pool drop only, while L43 and L132 count it Unknown | med | **OWNER.** Display and analysis labels disagree; v0.4 is silent on display | Precedence 5 vs 6 |
| R2-7 | Unquoted L7 date, L32, L85, L158 to L159 | low | **Reject, one wording fix.** L7 contains "(target 2026-12-05)", L158 contains "interim", L159 gives 12 Dec. L32 says "Pools already in the top 40 during burn-in", so reword "already listed in the first 24 hours" to match | METHODOLOGY L7, L32, L158, L159 |
| R2-8 | Data gap sentences (a) and (b) read false for a miss that a later poll resolves; "entry -> latest" uses an arrow while PRODUCT bans arrows | low-med | **Accept (a, b) with R2-1**: they fire only when no later poll succeeds. OWNER: arrow is your own approved wording; keep it, or write "from X to Y". Preview raw pair is already open item 5 | PRODUCT link-preview bullet |
| R2-9 | "last valid reading" is undefined when L is valid and T is missing; "pooled over arms" is not in L132 | low | **Accept.** Define a valid reading as a poll where both L and T are valid; mark the pooled reporting as a new v0.5 rule | Draft Entry 1 |

Disagreements: none that need a test. R2-2 and R2-6b need an owner decision, not evidence.

### R2 owner decisions, applied 2026-12-02 (uncommitted)

- R2-2: label is "Result after 14 Dec". L82 and L159 resolved in favour of L82; scoring run 2026-12-15 00:00 to 06:00 UTC (draft Entry 2). PRODUCT.md lines on the scoring date follow.
- R2-6b: Data gap now ranks above Pool drop only when no later valid reading exists; sentence "A pool drop was seen at [time UTC], then no data."
- R2-4: label is "No 80% drop seen".
- R2-8: link preview reads "Liquidity from $X at entry to $Y now.", no arrow. The design research wireframe still shows the old arrow text; that doc was not edited.
- R2-1, R2-3, R2-5b, R2-6a, R2-7, R2-9: accepted fixes applied (provisional-rule sentence, consequence wording, pre-collection-start sentence, "through the 72h poll", L32 wording, valid-reading definition).

## Review R3: re-review of R2 fixes (Gemini, 2026-12-02, UNCOMMITTED)

Question sent: "is anything still inconsistent with METHODOLOGY v0.4 or the v0.5 draft?" Packet: PRODUCT.md diff, the v0.5 draft, and a copy of METHODOLOGY.md (unchanged vs HEAD). Gemini verdict: **fix first**. No R3 fix has been applied; decisions marked OWNER wait for you. Claude checked each claim against the files.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R3-1 | Hard-constraints bullet still says status "pending confirmation scoring"; the table says "Result after 14 Dec" | high | **Accept.** My R2 edit changed that line's date but not its label | PRODUCT.md line 35 |
| R3-2 | Ledger item says other statuses appear "for the discovery cohort only", but Not in study and Result after 14 Dec show for other pools | high | **Accept.** Reword to "outcome statuses, discovery cohort only" | PRODUCT.md line 24 |
| R3-3 | Not in study omits two L85 rules (age at t0 at most 48 h; composition fields non-missing); "pre-S pools take the badge, not Not in study" overrides ineligibility | high | **Accept.** Add both rules; a pre-S pool that fails any other L85 rule is Not in study | METHODOLOGY L85, L107 |
| R3-4 | A pool under 72h with a missed poll shows Data gap before any later poll can exist | high | **OWNER.** Options: (a) show "72h not complete" and a gap in the liquidity line until the next poll, or (b) "Data gap so far". Not decided by v0.4 or the draft | Precedence 5 vs 7 |
| R3-5 | Cause (c) covers T = 0 only when L is above 20%; T = 0 with L at or below 20% is unaddressed (L45 sentence 1 calls it invalid, but T = 0 also satisfies the collapse test) | med | **Accept as a v0.4 gap, OWNER.** It affects the primary outcome, so decide by dated amendment before data | METHODOLOGY L40, L45 |
| R3-6 | Table hard-codes w below 0.8, top 40 and the 24h list; L95 can switch the w cutoff to 0.5, the list to 6h or 1h, or top 100 | med | **Accept.** Parameterise by the rung chosen at the 3 Dec gate | METHODOLOGY L95 |
| R3-7 | Badge "added to whatever status shows" also lands on Tracking and Not in study | med | **OWNER.** w is allowed during the blackout (L7), so the badge could show on Tracking; confirm | PRODUCT.md badge line |
| R3-8 | Draft says L39 to L42 "not touched", but "valid reading = L and T both valid" could suppress a pool drop seen when L is valid and T is missing | med | **Accept.** State that pool drop and the badge use L-valid polls whatever T is; cite L67 `l_status`/`t_status`; correct the L45 citation for L | Draft Entry 1 |
| R3-9 | The fixed scoring window 15 Dec 00:00 to 06:00 could precede outcome completion if S shifts under L83 | med | **Mostly moot.** L83 says a start after 2026-12-02 18:00 does not push confirmation dates, and it is now past 18:00 UTC. UNVERIFIED until S is recorded in the Changelog; if S is at or before 18:00, revisit | METHODOLOGY L83 |
| R3-10a | "72h not complete" vs "72h read" leaves a gap between 72h elapsing and the +72h sweep running | low | **Accept.** Reword to "72h poll not yet read" | Precedence 7 |
| R3-10b | "v0.4 measures only pool L and token total T" overstates (it also stores B, Q, OHLCV, events) | low | **Accept.** Scope it to "the status rules use only pool L and token total T" | PRODUCT.md section intro |
| R3-10c | METHODOLOGY L11 still says "Data by Coingecko API" while PRODUCT says "Powered by Coingecko" | low | **OWNER.** Already raised on 2 Dec; METHODOLOGY needs a dated changelog line, not a silent edit | METHODOLOGY L11 |

Disagreements: none that need a test. R3-4, R3-5, R3-7 and R3-10c need an owner decision.

### R3 fixes applied 2026-12-02 (uncommitted)

R3-1, R3-2, R3-3, R3-6, R3-8, R3-10a, R3-10b applied as accepted. Owner answers: R3-4 a pool under 72h with a missed poll shows "72h not complete" with a gap in the line (Data gap only after the 72h poll time has passed); R3-5 draft Entry 3 (T = 0 with L <= 0.20 x L(t0) counts as token collapse, with a count and a re-run without them); R3-7 the Outside main group badge shows during the blackout (not on Not in study); R3-10c draft Entry 4 (attribution "Powered by Coingecko", supersedes L11). R3-9 left as moot, UNVERIFIED until S is recorded.

## Review R4: final pass on the full diff (Gemini, 2026-12-02, UNCOMMITTED)

Question sent: "is anything still inconsistent with METHODOLOGY v0.4 or the v0.5 draft?" Packet: full diff of `.gitignore`, `CLAUDE.md` and `docs/PRODUCT.md`, the v0.5 draft, and a copy of METHODOLOGY.md (unchanged vs HEAD). Gemini verdict: **fix first**, with 2 high issues. Stopping rule: R4 is the last Gemini pass; medium and low issues stay open and are not fixed. The two high issues are not covered by the stopping rule, so nothing was changed and the work is **not ready to commit**.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R4-1 | Draft Entry 1 says the "Outside main group" badge "needs only a valid L, whatever T is", but the badge comes from w at entry (needs T(t0)) or from creation before S, not from later polls | high | **Accept (my error).** Proposed fix: say the badge is fixed at t0 from w and creation time, and only the pool drop (L39) uses later L-only readings | Draft Entry 1; METHODOLOGY L44, L85 |
| R4-2 | Precedence 2 says "Fails an L85 rule other than created after S" and omits the L32 burn-in exclusion, which the Not in study row already lists | high | **Accept (my error).** Proposed fix: "Fails an L85 rule other than 'created after S', or was in the top 40 during burn-in (L32)" | PRODUCT.md precedence 2 vs Not in study row |
| R4-3 | Data gap (precedence 5) can fire after t0 + 72h but before the +72h grid poll has run, so a pool may flip briefly | med | **OPEN.** Tie the trigger to the +72h poll having been attempted, or to a lateness cutoff (L55, L67) | PRODUCT.md precedence 5 vs 7 |
| R4-4 | CLAUDE.md and PRODUCT.md treat "Powered by Coingecko" as in force while METHODOLOGY L11 still says "Data by Coingecko API" and the supersession is only a draft entry | med | **OPEN.** Owner decided on 2 Dec; the file wording should say "METHODOLOGY L11 follows with v0.5 Entry 4". Clause 4.4 is still unchecked against the Terms page | CLAUDE.md rule 4; PRODUCT.md; draft Entry 4 |
| R4-5 | PRODUCT.md says public v0 shows "only Tracking" in some places and Tracking plus the badge in others | low | **OPEN.** Align the wording | PRODUCT.md lines on the blackout |
| R4-6 | Entry 3 "re-runs the primary result without them" can mean dropping those events or treating T = 0 as missing (the v0.4 rule) | low | **OPEN, OWNER.** Say which | Draft Entry 3 |
| R4-7 | Events entering after 2026-12-11 23:59 (or before discovery starts on 2026-12-03 12:00) belong to neither cohort in L81 to L82, and PRODUCT.md precedence has no rule for them | low | **OPEN, OWNER.** Gemini rates it low; Claude sees a real v0.4 gap. Needs a status rule or a dated amendment | METHODOLOGY L81, L82 |

Disagreements: none that need a test.

## Review R5: changed hunks only, R4 fixes (Gemini, 2026-12-02, UNCOMMITTED)

Question sent: "do these hunks fix R4-1 and R4-2 without contradicting METHODOLOGY v0.4 or the v0.5 draft?" Packet: `changed_hunks.diff` only (PRODUCT.md, CLAUDE.md, draft), no spec copy, as instructed, so Gemini judged v0.4 only from the quoted lines. Gemini verdict: **fix first**, 1 high. Per the stopping rule no further review round was run and no R5 fix was applied. Status: **not ready to commit**.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R5-1 | Precedence 2 and the pre-S note contradict Entry 5: a pool created before S whose t0 is outside the study window is told both "Not in study" and "not excluded, takes the badge" | high | **Accept (my error).** Proposed fix: add "and t0 is inside the study window" to the pre-S sentence in precedence 2 and to the line below the table | PRODUCT.md precedence 2 and the pre-S note; draft Entry 5 |
| R5-2 | Checking "t0 during burn-in" misses pools that were in the top 40 during burn-in and re-entered later; L32 excludes those pools | med | **Accept.** I dropped that wording in the last round. Proposed fix: restore "or was already in the top 40 during burn-in (L32)" in precedence 2 and the Not in study row | METHODOLOGY L32, L33 definition of incident event |
| R5-3 | Rules 5, 7 and 8 leave a gap: a 72h poll that ran but returned nothing matches none of them cleanly, and rule 5's last sentence still says "Before the 72h poll time" | med | **Accept.** Proposed fix: rule 5 = "the 72h poll has run and its reading is missing, with no later valid reading"; rule 8 = "the 72h poll has run and its reading is valid"; rule 5's last sentence says "Before the 72h poll has run" | PRODUCT.md precedence 5, 7, 8 |
| R5-4 | Entry 5 and PRODUCT hard-code 2026-12-11 23:59 UTC although L83 shifts dates if S is late | med | **Mostly moot.** L83: a start after 2026-12-02 18:00 does not push the confirmation dates, and it is past 18:00 UTC. UNVERIFIED until S is recorded in the Changelog; if S is at or before 18:00, revisit | METHODOLOGY L83 |
| R5-5a | The display rule is in quotation marks, so it reads like literal UI text | low | **OPEN.** Remove the quotes around "Tracking, plus the Outside main group badge where it applies" in prose | PRODUCT.md |
| R5-5b | Precedence 1 shows Tracking for every pool during the blackout, so an L85- or window-excluded pool shows Tracking, not Not in study; the badge rule for them is unclear | low | **OPEN, OWNER.** Decide whether "Not in study: outside the study window" may show during the blackout (it comes from t0 data, not outcomes) | PRODUCT.md precedence 1 vs 2 |

Disagreements: none that need a test. R5-5b needs an owner decision.

### R5 fixes applied 2026-12-02 (uncommitted; no further Gemini round, per owner)

Self-checked against `docs/METHODOLOGY.md` (L32, L36, L83, L85, L107) and the v0.5 draft by reading the lines and grepping PRODUCT.md for each changed phrase.

| ID | Outcome |
|---|---|
| R5-1 | **Fixed.** Precedence 2 and the pre-S note now say a pool created before collection start takes the badge only if it passes every other L85 rule and its t0 is inside the study window. |
| R5-2 | **Fixed.** Precedence 2 and the Not in study row list the L32 burn-in exclusion again (pool-level, including re-entry). The draft's Entry 5 "Not touched" line now says so. UNVERIFIED against L32's intent: L32 says "Pools already in the top 40 during burn-in", and the re-entry reading is mine. |
| R5-3 | **Fixed.** Rule 5 = 72h poll has run, its reading is missing, no later valid reading. Rule 7 = 72h poll not yet run. Rule 8 = 72h poll has run and its reading is valid. Rule 5's last sentence and the Data gap row use the same trigger. Polls after +72h do not exist in the grid (L36), so a valid reading after a missing 72h reading means a successful re-poll of the same grid slot. |
| R5-4 | **RESOLVED (owner, 2 Dec 2026).** S will be after 2026-12-02 18:00 UTC, so under L83 the confirmation dates stay fixed and 2026-12-11 23:59 UTC is correct; the discovery cohort is shortened instead. S gets recorded in the Changelog when the collector starts. |
| R5-5a | **Fixed.** Quote marks removed from the display rule in prose (6 places). |
| R5-5b | **Decided (owner).** "Not in study: outside the study window" may show during the blackout, from t0 data. Precedence 1, the ledger line, the blackout paragraph and the link-preview line now say Not in study pools show that instead of Tracking. |

## R6: live board v0 packet (2 Dec 2026, owner-approved send)

Question sent: "any key leak, raw-data leak, wrong number parsing, outcome-blackout breach, or accessibility failure?" Packet: `board-v0-packet` (diff of poll.py, run_once.py, check_key.py; envfile.py, derive_board.py, verify_board.cjs; site/index.html, style.css, app.js). No data, no key (pattern scan only: 0 hits; an exact-key comparison was blocked by the permission classifier and not run). Gemini verdict: fix first. No key leak, raw-data leak, parsing failure or blackout breach found in what it saw.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R6-1 | Two-line name clamp relies on a hover-only `title` | med | **Downgrade to low, not fixed.** The longest of the 40 real names is 17 characters, so the clamp never triggers on this data; the Solscan link's aria-label carries the full name. Revisit if long names appear. | Measured name lengths in board.json; verify run. |
| R6-2 | `aria-live` on the stamp and the stale banner re-announce every 30 to 60 s | med | **Accept, fixed.** `aria-live` removed from the stamp; the stale banner text is constant and set once. | app.js `tick`; browser run after the change. UNVERIFIED with a real screen reader. |
| R6-3 | Un-hiding a `hidden` `role="status"` element in the same turn as filling it may not be announced | med | **Accept as plausible, fixed.** The two status elements are always rendered (empty, zero size) and only their text changes. | index.html, style.css `:empty` rules. UNVERIFIED with a real screen reader. |
| R6-4 | Stale banner sits outside all landmarks | low | **Accept, fixed.** Moved into `<header>`. | index.html. |
| R6-5 | Fixed px font sizes ignore the browser default size; verify script blind spots (60-Tab cap, width not checked, no assertion that focus leaves the page) | low | **Partly accept.** px sizes are the approved DESIGN.md scale, left as is. Verify-script gaps noted, not fixed. | DESIGN.md type scale. |
| R6-6 | Diff cut off `build_request` and the `check_key` error path, so key handling there is unverified | med | **Resolved by reading the full code.** `build_request` puts the key only in the headers dict; the URL carries params only. `check_key` prints status and the words "Body not printed", never the body. The gap was the packet's, not the code's. | collector/poll.py lines 28-37; scripts/check_key.py failure branch. |
| R6-7 | `urllib` forwards custom headers, including the key header, on a redirect; `_scrub` checks header values only; `run_once` skips the file-mode warning | low | **Accept the redirect point, NOT fixed.** **Moved to the daemon work on 3 Dec (owner decision, 2 Dec).** It changes collector code, so it needs its own test and a second packet. The `_scrub` value-only check is intended (the key is what must not appear). The mode warning is a minor omission, open. | poll.py `default_fetch`. No redirect has been seen from this API. |
| R6-8 | `fmt_usd` buckets before rounding: 999,999,999 shows `$1000.00M`, 999,999.5 shows `$1,000,000`; negative values show a dash with no note | low | **Accept, fixed.** Rounds first, then buckets; negative values keep the exact string and get the note "negative value in the API response", and the not-in-study reason now says "missing, 0 or negative". | Reproduced before the fix (`$1000.00M`); new boundary and negative tests. |

Open: R6-7 moved to the daemon work on 3 Dec (owner). The changes made after this review were sent as the R7 delta.

## R7: delta review of the post-R6 hunks (2 Dec 2026, owner-approved send)

Question sent (same as R6): "any key leak, raw-data leak, wrong number parsing, outcome-blackout breach, or accessibility failure?" Packet: `board-v0-delta/changed_hunks.diff` only (derive_board.py, index.html, style.css, app.js; 102 lines, no data, no key; pattern scan 0 hits). Gemini listed no high issue (2 medium, 1 low) and said parts could not be judged from hunks alone. Its closing line said "fix first"; by the owner's rule (no high issue) this round is **ready to commit**.

| ID | Gemini issue (short) | Sev | Claude decision | Evidence |
|---|---|---|---|---|
| R7-1 | `v < 1000` branch not rounded first: 999.995 shows `$1,000.00` while 1000 shows `$1,000`; the `<$0.01` branch and negatives unchecked | med | **Reject as a defect (cosmetic, value is correct).** Values under $1,000 show cents by design, and 999.995 rounds to $1,000.00 faithfully. Negatives return a dash before the `<$0.01` test (`if v < 0` comes first), and 0.005 to 0.0099 is under a cent, so `<$0.01` is right. | derive_board.py `fmt_usd` lines 39-57; boundary tests for 999.995, 999999.5, 999999999 and negatives pass. |
| R7-2 | Negative and non-finite values: hunks do not show `_dec`, the return dict, or whether exact strings ship | med | **Resolved by reading the full file.** `_dec` rejects NaN and Infinity (`is_finite`); negatives keep the exact string with the note "negative value in the API response"; a negative volume correctly does not make a pool Not in study (the rule is about liquidity). Added a test that NaN, Infinity and -Infinity are rejected. | derive_board.py `_dec`; `test_non_finite_values_are_rejected_not_formatted`; `test_negative_values_keep_the_exact_string_and_get_a_note`. |
| R7-3 | Empty always-rendered status regions may leave a gap; `message()` may accumulate text | low | **Resolved by measurement and reading.** At 375px with a fresh snapshot, `#stale` and `#message` are both 0 px high with 0 margin; `message()` sets `textContent = ""` before appending. | Browser measurement, 2 Dec 23:2x UTC; app.js `message`. UNVERIFIED with a real screen reader (also open under R6-2/R6-3). |

Cannot-judge items (key handling, the rest of the pool dict, row rendering) were covered by R6's full-file packet and by the checks above. Still open from R6: R6-7 (redirect header forwarding in `poll.py`; scheduled with the daemon work on 3 Dec, with its own test and packet) and the screen-reader test. Not committed.

## R8: critique fixes for the live board (2 Dec 2026): APPROVED BY OWNER, NOT BUILT

Source: the Impeccable critique of `site/index.html` (dual-agent, 2 Dec). The owner approved all seven and changed #4 and #5. Nothing here is built; the board as served tonight still has the stale banner, the label above the heading, and the Solscan row. Measurements are from the browser pass (375px): row height 234 px, page 11,521 px, 2 rows per screen, row 40 at 10,922 px.

| # | Sev | Fix (as approved) | Notes |
|---|---|---|---|
| 1 | P1 | Compact two-line row of about 90 px; the whole row is the 44 px tap target to the pool. | Keep the dotted-leader layout from 768 px up if wanted. Row height budget to check after the build. |
| 2 | P1 | Sticky Rank / Newest / Liquidity text toggles, each at least 44 px tall; client-side sort. | The PRD lists sorting for the ledger; scope to be confirmed when building. |
| 3 | P1 | Short "Not in study" badge; drop the repeated "Reason:" line (it wraps and strands one word on 31 rows); one legend line explains the rule. | 30 of 40 pools carry it on tonight's snapshot. |
| 4 | P2 | **Owner version:** a column header "Reported liquidity", a † on PumpSwap and Meteora rows, and one legend line saying what † means (liquidity meaning unverified for those venues). | Replaces the critique's per-row "unverified" marker. Needs the column layout from #1. 22 of 40 pools are PumpSwap tonight. Legend wording to be written from METHODOLOGY's open note on `reserve_in_usd`. |
| 5 | P2 | **Owner version:** in snapshot mode, show the age in the stamp: "Snapshot 21:34 UTC · 1h 48m old", instead of a stale banner. The stale banner returns once the daemon is live. **Also approved (owner, 2 Dec, later):** drop the small label above the heading, and the heading becomes "Trending on Coingecko now". | Supersedes the critique's "fold the banner into a sticky line". "Snapshot mode" = no full collector live (before S). The new heading no longer says Solana; the page's other text and the title tag still do, to be checked when building. Not built tonight. |
| 6 | P2 | Lead with liquidity (heaviest figure), age second, 24h volume lightest. | Typography only, no colour change. |
| 7 | P3 | Solscan as a trailing link inside the row instead of its own 44 px row; a Reload button on the error and missing-snapshot states. | |

Dependencies: #4 and #1 share the row layout, so build them together. #5 needs a rule for what "daemon is live" means in `board.json` (for example a `mode` field written by `derive_board.py`); undecided.

## R7: late-start amendment, draft 1 (7 Dec 2026)

Sent through `gemini_review`, workspace `amend-start-1207`: METHODOLOGY.md, the v0.5 draft and METHODOLOGY_START_DRAFT.md draft 1. Key scan clean. Question: attack the design (selection bias, leakage, artifacts, undeclared changes). Gemini verdict: **fix first**. Decisions below are Claude's; **the owner has not approved them**. Draft 2 has not been re-reviewed.

| # | Issue | Sev | Decision and evidence |
|---|---|---|---|
| R7-1 | Post-entry readings of trending pools let outcomes be inferred before scoring; data-quality counts not stated as pooled | high | **Partly accepted.** Counts pooled over arms restored. Trending pools' own readings stay: L7 allows them and the approved pool screen shows them. Risk stated in item 6 |
| R7-2 | A 10-page megafilter cap, sorted newest first, favours young controls | high | **Accepted.** Cap removed; L101 followed |
| R7-3 | Burn-in removal: age truncation; 6h/1h exclusions silently lost; current sweep not excluded; post-window rule erased; require a prior sweep within 15 min | high | **Mostly accepted** (6h/1h pages kept for exclusion; current-or-earlier; sibling rule; post-window rule; age mix reported). **Rejected:** blocking enrolment after a gap; L150 already tests gaps |
| R7-4 | Without G8, controls are pooled unweighted across 0 to 3 per set; relaxed and all-pool rules inconsistent | high | **Accepted.** Verified in `analysis/estimator.py` `cluster_bootstrap_diff`: counts are summed across sets with no 1/m weight. G8 written into item 18; G9 reporting added |
| R7-5 | Retry rule contradicts L67, retries vanished pools, leaves 1 minute for the last check | high | **Accepted.** Item 14; runs to 15 Dec 01:00, scoring from 01:15 |
| R7-6 | Pre-S pools and an undefined projection could crowd out primary events | high | **Accepted.** Item 15 |
| R7-7 | Secondary outcomes "if time allows" break the freeze and the Holm family | med | **Accepted.** Family is three |
| R7-8 | One window raises false-positive risk; under 100 sets still allowed a claim | med | **Accepted.** Item 5 |
| R7-9 | Undeclared conflicts: logging S after freeze, Entry 2 dry-run, raw-table fields, L164, changelog row | med | **Accepted.** Items 1, 4, 13, 16 and the row |
| R7-10 | `event_id` encoding underspecified | low | **Accepted.** Item 10b |

## R8: amendment draft 2 and the code diff (7 Dec 2026)

Three reviewers: Gemini (`amend-start-1207-r2`, key scan clean), ecc:code-reviewer, ecc:security-reviewer. Verdicts on draft 2: **all three said fix first**. Code: Gemini fix first; code-reviewer ship; security push ship, design fix first. Decisions are Claude's; **the owner has not approved them**.

| # | Finding (who) | Decision |
|---|---|---|
| R8-1 | Stopping checks at collapse forces labels to be computed and leaks them through progress (all three) | Accepted: all five checks always run (items 6, 9) |
| R8-2 | Public control names let anyone rebuild the comparison (security) | Accepted, **changes an approved screen**: count only until scoring (item 6). Owner's call |
| R8-3 | Censoring lists and poll undefined; item 8 contradicted L106 (Gemini, code) | Accepted (item 11) |
| R8-4 | Censoring is informative without IPCW (Gemini) | Partly: no IPCW; sensitivity without censoring (item 11) |
| R8-5 | Control reuse and shared tokens break resampling independence (Gemini, code) | Accepted (item 15) |
| R8-6 | Split cells, retries, run failure, guard, S, run_id ambiguous (Gemini, code) | Accepted (items 1, 8, 16 to 21) |
| R8-7 | Control with no reading drops or under-weights a set (Gemini, code) | Accepted; code and test |
| R8-8 | List-censored controls counted as collapsed in the Unknown bound (Gemini) | Accepted; code and test |
| R8-9 | Missing major-token file silently disables the rule (all three) | Accepted; code and test |
| R8-10 | Graduated launchpad pools wrongly excluded (all three) | Accepted. CoinGecko Pro OpenAPI: `launchpad_details` has a `completed` flag. Whether pool responses send it for graduated pools is **unverified**; the rule is right either way |
| R8-11 | `n_boot` default 2000 against L130's 5,000; poll index and set id unchecked | Accepted; code and tests |
| R8-12 | Undeclared conflicts L147, L149, L150, L131, L134, Holm p-value, scoring script (Gemini, code) | Accepted (items 4, 5, 25 to 30) |
| R8-13 | `probe.yml` uploads a raw response in a public repo (security) | Accepted: upload step removed |
| R8-14 | Anon grants, function invocation secret, key never in URL, no redirects, hash chain, safe view, text-only rendering (security) | Not amendment text. **Required before switch-on** (Step 2). Daily hash publication: not built, not claimed |
| R8-15 | Per-pool liquidity on a public page may be redistribution (security) | Open: permission unverified (L173). Decide at Step 5 |
| R8-16 | Add frailty and loss to the varying-m simulation (Gemini) | Done 8 Dec (R17) |
| R8-17 | Subtractive risk-set rounding in the KM (Gemini) | Rejected: no wrong value shown; hand-worked fractional tests pass |
| R8-18 | `collector/tracker.py` implements none of the new rules (code) | Accepted: not used and not ported as is; stays uncommitted |
| R8-19 | Final round on draft 3: security ship; code ship; amendment fix first with five wording points (sets per outcome, Unknown bound and 15% label, repeated selection baseline, window edge, migration) (code) | All accepted (items 18, 20, 23, 24, 28). Bootstrap p-value of item 25 still to be coded **before the tag** |

## R9: Gemini final gate on draft 3 (7 Dec 2026)

First attempt timed out at 300 s; retried with a smaller packet (`amend-start-1207-r3b`, without the v0.5 draft, sent before the R8-19 wording). Verdict: **fix first**.

| # | Point | Decision |
|---|---|---|
| R9-1 | Entries 1, 3, 4 undefined | Rejected as stated (they are in the committed v0.5 draft, not sent). Commit hash now named |
| R9-2 | Gaps before a later valid check ambiguous | Accepted as a clarification following Entry 1; its contiguous rule rejected |
| R9-3 | Unknown bound and failed requests ambiguous | Accepted: Unknown defined by cause-independent rule; bound before comparability (matches code). Its code change rejected |
| R9-4 | Sets per outcome; migration share | Accepted (items 23, 28) |
| R9-5 | Repeated selection against L106 | Partly: departure declared, sensitivity drops those sets |

These last wordings were **not re-reviewed**. Calibration (300 reps, synthetic, 0 to 3 controls): null bias -0.005, coverage 0.96, false positives 0.04; +15 points bias 0.003, coverage 0.94.

## R10: Gemini on the last edits only (7 Dec 2026)

Packet `amend-start-1207-final`. First pass: points 1, 2, 3, 5 resolved; point 4 not (migration share could be computed three ways). Accepted; its wording applied to items 23 and 28. Second pass on that change only: **VERDICT: ship**, noting one non-blocking phrasing difference ("counted token collapse" against "token collapse" for censored controls).

## R11: two-level call brake, item 21 (7 Dec 2026)

Owner decision: 15,000 a day stops new entries and control searches, keeps due checks; 20,000 stops everything and alerts. This replaces "checks never stop" in the reviewed draft. Packet `amend-brake-1207`, three passes: **fix first** (edges: mid-run checking, pending retries, `/key` denominator, L73), **fix first** (undeclared overrides, restart run, `/key` failure, check order), **ship**. All points accepted; check order changed from address to due time then address. The third prompt told the reviewer that improbable edge cases handled as a reported deviation are not blockers. This item had no separate code-reviewer or security-reviewer pass.

## R12: Step 2 database and helpers (7 Dec 2026)

ecc:code-reviewer, ecc:security-reviewer and Gemini (packet `step2db`): all **fix first**. Accepted and fixed, with tests: a lookalike could be shown as the trending pool; no usable writer account; server key could touch the result table; later functions public by default; append-only triggers could be switched off; skipped and dropped pools had no record; probe events reached the board; unscored result could appear; brake exception unbounded and no alert at exactly 20,000; no hold-back after a 20,000 stop; answers without `data` counted as readings; failed tries not stored; missing columns for S, control selection and censoring.

Rejected: a check run 1 s past the 60 minutes is recorded as missed (item 20 says 60 minutes); lease renewal (the platform stops a run at 150 s, the lease is 170 s).

## R13: Step 2 run logic (7 Dec 2026)

Same three reviewers (packet `step2run`): all **fix first**. Accepted and fixed, with tests: due checks ran after the sweep and could be starved; a bad pool name or address could fail every run; braked and held-back runs could lose their skips; an incomplete sweep could still enrol; partial writes after a kill; calls continued after a 429; password could reach a log; database TLS off; writer could rewrite readings and S; key-bearing bodies would be stored; unrequested checks counted as tries.

Open, not built yet: control selection and censoring (**do not arm before they exist**); the "Not in study: outside the study window" label on the board (Step 3); the owner alert; cron. Arm only when cron is the sole caller, otherwise a manual run could set S. Database TLS is required but the certificate is not verified. `runs.code_sha` is not written; record the commit hash by hand.

Rejected: early cron firing taking the previous slot (the run starts after the trigger; a refused start now writes an alert); two UTC clocks near midnight.

The fixes after R13 have **not been re-reviewed**.

## R14: lookalike search and censoring (7 Dec 2026)

Reviewers: ecc:code-reviewer (fix first) and ecc:security-reviewer (fix first). **Gemini did not review**: the bridge returned 429, quota resets in about 163 hours (about 14 Dec). The fixes below have not been re-reviewed.

Accepted and fixed:
- A new lookalike was not censored by the run that picked it, and a killed run lost censoring. Censoring now runs after the search and looks back over every stored sweep.
- A repeat could run hours later. It now runs only in the next run, and a braked run closes waiting searches.
- One large cell could starve other events. Cells are read once per run, repeats that failed go last, and a time-out is logged as not_asked.
- Base tokens of pools still waiting for an entry reading are now excluded.
- An address spelling "apikey" made the raw-response insert fail. Only key parameters are refused now.
- Finished searches and censoring marks can no longer be rewritten.
- A DEX id that is not a plain id is dropped.
- Weak tests for draw order, probe, repeat grid and list hash were strengthened.

Needs the owner's decision:
- A search now stops and fails after 200 pages. Amendment item 16 says every part is read to its end, so this needs a changelog entry before the freeze.

Open:
- No test yet for: already_a_control and trending_token exclusions, rank order across two events, an interrupted repeat, running out of time mid-search, and "24h top 40 only" censoring.
- Unverified until a real probe: largest cell size, and whether megafilter rows carry launchpad_details.

## R15: re-review of the search fixes, and the frozen statistics (8 Dec 2026)

**Gemini did not review.** The bridge runs Antigravity (`agy`); on 8 Dec it again returned 429, quota resets in about 146 hours. Owner's rule for this case (8 Dec): commit with the two Claude reviews and note the reason.

First re-review of R14's fixes (both: fix first), all accepted and fixed:
- Censoring had no index on the token and would have slowed until runs were killed.
- A search cut off by time was sorted first and starved small ones. Now `cut_off`, sorted last.
- The 200-page stop is now logged as `page_limit` and not repeated.
- An address carrying the key is not stored; the collector account cannot delete the rows a result rests on, and triggers also stop an accidental delete by the database owner (who could still switch them off).

Final round on those fixes and on the statistics (security: ship; code: fix first), accepted and fixed:
- Item 31 now names the run-time limit too, and drops a one-minute case that cannot happen.
- Rounding noise is zero for the interval as well as the p-value (item 32).
- Added `within_polls` for the 24h outcome, so the later script does not invent it.
- `arming` and `sweep_pages` added to the delete refusal.

**The last four fixes were tested but not reviewed again.**

Open:
- A repeat can draw while the current sweep is incomplete (item 15 does not clearly forbid it).
- Pools left `pending` by a killed run sort behind new ones.
- The key-in-URL test proves the alert, not the skipped storage.
- Simulated loss never empties a set, so dropped sets are covered by hand-worked tests only.
- Unverified until a real probe: cell sizes and page times, fractional age filters, `launchpad_details` on megafilter rows.

## R16: check of the last four fixes (8 Dec 2026)

Security: ship. Code: fix first, wording only. Gemini still unavailable (R15).

- Accepted, added to the amendment with the owner's yes: how a later check counts in the 24-hour outcome (item 32), and what the no-control reason codes cover (item 31).
- Accepted: R15 overstated delete protection; wording corrected.
- Open: no test of its own for delete refusal on `sweep_pages` and `arming`.

## R17: calibration rerun before the freeze (8 Dec 2026)

`python -m analysis.known_answer 1000`. Synthetic data only: it describes the method, not real pools.

```
reps=1000; synthetic data only
scenario                            truth    bias  cover  reject | control-arm 72h:  true  censor  as-collapsed
null, no loss, no frailty           0.000  -0.001   0.94    0.06                   0.400   0.400         0.400
null, frailty sd=1.0                0.000  -0.002   0.95    0.05                   0.417   0.418         0.418
+15 pts, no loss                    0.150   0.001   0.95    0.80                   0.400   0.399         0.399
+15 pts, frailty sd=1.0             0.124  -0.001   0.94    0.69                   0.417   0.417         0.417
+15 pts, 10% random loss            0.150  -0.002   0.94    0.75                   0.400   0.400         0.460
+15 pts, 10% INFORMATIVE loss       0.150  -0.008   0.94    0.70                   0.400   0.345         0.415
+8 pts, no loss (underpowered)      0.080   0.001   0.94    0.32                   0.400   0.400         0.400
+15 pts, n=60 sets                  0.150   0.001   0.94    0.51                   0.400   0.400         0.400
0-3 controls per set                truth    bias  cover  reject  p<0.05
null, plain                         0.000  -0.001   0.95    0.05    0.04
null, frailty                       0.000  -0.000   0.96    0.04    0.04
null, 10% loss                      0.000  -0.003   0.94    0.06    0.06
null, frailty + 10% loss            0.000  -0.000   0.95    0.05    0.05
null, frailty + INFORMATIVE loss    0.000   0.000   0.95    0.05    0.05
+15, plain                          0.150   0.002   0.95    0.77    0.77
+15, frailty                        0.130  -0.002   0.95    0.71    0.70
+15, 10% loss                       0.150  -0.000   0.94    0.74    0.73
+15, frailty + 10% loss             0.130  -0.003   0.94    0.66    0.65
+15, frailty + INFORMATIVE loss     0.130  -0.006   0.94    0.63    0.62
```

- No planted effect: rejection 0.04 to 0.06, coverage 0.94 to 0.96.
- +15 points with 0 to 3 controls (147 sets, about 110 comparable): power 0.77 plain, 0.62 to 0.63 (p<0.05) with frailty and informative loss. The study can miss a real 15-point gap.
- Largest bias of the difference: -0.008 (informative loss). One arm alone reads low there (0.345 against 0.400).
