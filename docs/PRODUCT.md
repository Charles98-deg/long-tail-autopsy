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

## What ships (four surfaces plus one feedback item, nothing else)
1. **Live board.** Pools currently in the trending list: age, liquidity, 24h volume, small liquidity line, Solscan link. The "change in liquidity since entering the list" figure is withheld until v0.5 is pushed (outcome blackout, below). Shows a "last updated" time and turns visibly stale if data is older than 30 minutes.
2. **Autopsy ledger.** Every pool that entered the trending list under the definition in force since collection began (top 40 on the 24h list unless the 3 Dec gate falls back, METHODOLOGY L95). For each: entry time, liquidity at each poll (1h, 6h, 24h, 48h, 72h), and a status from the "Status labels for v0.5" table below. **Until METHODOLOGY v0.5 is committed and pushed (target Sat 5 Dec) every pool shows Tracking, plus the Outside main group badge where it applies; pools that are Not in study show that instead.** The outcome statuses appear after that, for the discovery cohort only; "Not in study" and "Result after 14 Dec" show for the other pools. Sortable, filterable by DEX, one permalink per pool.
3. **The finding.** Headline estimate (trending vs matched controls) with confidence interval, cumulative-incidence curves, discovery and confirmation cohorts reported separately, sensitivity table, plain-language limitations. Labelled PROVISIONAL until the confirmation cohort is scored (single run 15 Dec 00:00 to 06:00 UTC, per the v0.5 draft).
4. **Citation kit.** On every number: "Cite this" with date, version, method link and data hash; downloadable CSV/JSON of derived aggregates (never raw Coingecko responses).
5. **Feedback and requests** (decided 2 Dec 2026). A "What's missing?" link and a "Request a custom study (after 15 Dec)" button. See "Decisions approved 2 Dec 2026" below.

Solana is used visibly: pool and token data are onchain; a random sample of pools is cross-checked against Solana RPC and shown on the site as a "Chain check" table (sample size, matches within the METHODOLOGY tolerance, mismatches listed).

Coingecko is used visibly: trending pools, new pools, multi-pool lookups, pool detail/OHLCV and liquidity events each feed a surface above. "Powered by Coingecko" appears on every page, 10px or larger.

## Hard constraints (from the rules and the study design)
- **Raw Coingecko responses stay private.** Whether redistribution is allowed is unverified; publish only derived aggregates, hashes and code. The public repo must never contain raw responses. The data store therefore cannot be a public GitHub branch.
- **Confirmation cohort integrity.** Events entering the list 9-11 Dec form the confirmation cohort and are scored once, on 15 Dec between 00:00 and 06:00 UTC (v0.5 draft; L82 resolved over L159). Before then no aggregate, chart or text may include their outcomes. Their raw liquidity lines may appear in the ledger, with status "Result after 14 Dec".
- **Outcome blackout (METHODOLOGY, top).** Until v0.5 is committed and pushed, nobody, including us, looks at outcome rates or collapse, drop or migration labels on real data, and the site shows none. The public v0 (4 Dec) shows pools, age, liquidity lines and Tracking, plus the Outside main group badge where it applies only; pools that are Not in study show that instead. Outcome-label code is tested on synthetic data until then.
- **No definition changes after seeing outcomes.** Live pre-freeze numbers are labelled provisional. Amendments follow METHODOLOGY's changelog and must precede the data they affect.
- **Key expiry (31 Dec).** The live board and ledger depend on the collector, which depends on the key. After expiry (and until any prize plan is applied, which Coingecko says happens by 15 Jan 2027) live updating stops. The site must then show "collection paused, last updated <time>" and remain a correct, citable archive. Never call the key from the browser; the site reads stored snapshots only.
- **No secrets in the repo, logs, screenshots or Gemini packets.**
- Do not work around rate limits or request extra keys.

## Not building (decided; do not add)
Wallet connect or signing, trading or swaps, alerts or bots, accounts and login, token launches, other chains, AI-written risk verdicts, native mobile apps (the site itself is phone-first), anything needing webhooks. A weekly auto-written markdown note is a stretch goal only after items 1-4 are live, tested and cited.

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
- Tue 15 Dec 00:00 to 06:00 UTC: confirmation cohort scored once (v0.5 draft); then site and README updated, submit by 12:00. If the run fails, the submission states the confirmation result as pending.
- Tue 15 Dec: submit by 12:00; open every link logged out.

If the gate fails, the product stays the same and the list definition falls back as in METHODOLOGY L95 (w >= 0.5, then 6h list, 1h list, top 100). Report the numbers honestly.

## Decisions approved 2 Dec 2026
Companion docs: "PRD" = `docs/Trending Autopsy PRD (how it works, how it can earn).md`; "design research" = `docs/Trending Autopsy design from real data and real traders.md`; "commercial validation" = `docs/Trending Autopsy commercial validation.md`; criteria = `docs/VALIDATION_CRITERIA.md`. METHODOLOGY still wins on study rules.
- **Phone-first.** Design every screen for a 375px-wide screen first. Still no native app.
- **Fifth item.** A "What's missing?" link and a "Request a custom study (after 15 Dec)" button (item 5 above).
- **Attribution.** "Powered by Coingecko" on every page, 10px or larger (API Terms clause 4.4: "Powered by Coingecko", prominent, font size 10 or larger; verified by the owner on 2 Dec 2026 against coingecko.com/en/api_terms, version of 5 Sept 2025). This replaces "Data by Coingecko API" (CLAUDE.md rule 4 updated to match, 2 Dec).
- **Status labels.** Public v0 shows Tracking, plus the Outside main group badge where it applies; pools that are Not in study show that instead. After v0.5 the labels are the "Status labels for v0.5" table below, which replaces option A wording where they differ (owner to confirm). No definition changes; METHODOLOGY v0.4 wins.
- **Link previews.** Each pool page sets link-preview tags: title is the pool name and status; description is "Liquidity from $X at entry to $Y now." then "Facts, not advice" (no arrow). Before v0.5 the status is Tracking, plus the Outside main group badge where it applies; pools that are Not in study show that instead.
- **Performance budget and pass bars.** The ones in the design research doc are approved and fixed (approved 2 Dec 17:33 UTC per that doc). They change only by a dated note with a reason.

## Status labels for v0.5
METHODOLOGY v0.4 wins; line numbers are `docs/METHODOLOGY.md` on 2 Dec 2026. This section adds no definition of its own. **Rows that rely on the draft missed-poll rule are provisional; until v0.5 is committed, v0.4 applies (L43).** Each status names a v0.4 event, and the precedence order only picks which one to show. Rows marked "derived, approved 2 Dec" have no v0.4 line; the owner approved them on 2 Dec 2026. Words: no "rug", "scam", "safe" or "dead"; say what happened, not why; never say where liquidity went, because the status rules use only pool L and token total T. The w cutoff (0.8), the list (24h) and the rank cutoff (top 40) are the v0.4 primary definition; if the 3 Dec gate picks a fallback rung (L95), read them as the values in force. These labels replace option A where they differ: option A's "Liquidity held" and "Moved to another pool" say more than v0.4 supports.

| Status | v0.4 rule (quoted) | Label | Sentence for a trader |
|---|---|---|---|
| Tracking (during blackout) | L7: "Allowed before v0.5: raw per-pool liquidity lines, the status "tracking", event counts, pool ages, w, frame depth, and data-quality counts pooled over both arms" | Tracking | We are still following this pool, and results are not shown yet. |
| Token liquidity collapsed (the primary outcome; provisional v0.5 draft: T = 0 with L at or below 20% also counts) | L40: "At a poll up to +72h, **both** `L <= 0.20 x L(t0)` **and** `T <= 0.20 x T(t0)`, evaluated on the same poll. The first such poll is the event time." | Token liquidity collapsed | At [time UTC], in one reading, this pool's liquidity and its token's total liquidity were both at or below 20% of their levels at entry. |
| Pool drop only (v0.4 "migration"; the label does not say where liquidity went) | L41: "A poll at which there is a pool drop but `T > 0.20 x T(t0)`: the pool lost liquidity, the token did not." L42: "stays tracked (L and T) to +72h, so a later token collapse can still register." | Pool drop only (+ "Still tracking" until 72h) | At [time UTC] this pool's liquidity was at or below 20% of its entry level but its token's total liquidity was not, and we do not know where it went. |
| No 80% drop seen (what was "alive"; **derived, approved 2 Dec**; no v0.4 line: it is "neither L40 nor L39 at any poll") | L39: "At a poll up to +72h, `L <= 0.20 x L(t0)` (a fall of at least 80%)." (absent) | No 80% drop seen | At every poll we read through 72 hours, this pool's liquidity stayed above 20% of its entry level. |
| Data gap (v0.4 "Unknown"; provisional: shown only after the 72h poll has run with its reading missing and no later valid reading; three causes plus one note) | L43: "A pool the API stops returning before its last poll, or a token whose T is not returned at a poll." L45: "**T = 0 while the pool still holds liquidity (L > 0.20 x L(t0)) is treated as missing**, not as collapse." L67: "missing data is never counted as collapse: it is Unknown" | Data gap | (a) Coingecko stopped returning this pool after [time UTC], so we cannot say what happened next. (b) Coingecko did not return this token's total liquidity at [time UTC], so we cannot tell whether it fell. (c) The data source gave 0 for this token's total liquidity at [time UTC] while the pool still held more than 20% of its entry liquidity, so we treat that reading as missing. (d) If a pool drop was seen first: "A pool drop was seen at [time UTC], then no data." |
| 72h not complete (what was "too early"; **derived, approved 2 Dec**; no v0.4 line: from L36 poll grid and L42 "+72h") | L36: "Each tracked pool is re-read at t0+1h, +6h, +24h, +48h, +72h." | 72h not complete | Less than 72 hours have passed since this pool entered the list, so there is no final result yet. |
| Pending confirmation (entered 9 to 11 Dec) | L82: "Confirmation: incident events from 2026-12-09 00:00 to 2026-12-11 23:59, analysed **once** after 72-hour outcomes complete (2026-12-14 23:59)." L159: "confirmation run once on 2026-12-14." L82 and L159 conflict; the v0.5 draft resolves it in favour of L82 (scoring run 2026-12-15, 00:00 to 06:00 UTC). L7: "Confirmation-cohort outcomes stay sealed until their single scoring run regardless." | Result after 14 Dec | This pool entered the list in the confirmation window, 9 to 11 Dec, and its result stays sealed until the single scoring run, which happens after 14 Dec. |
| Outside main group (a badge beside any status except Not in study, including Tracking: it comes from w at entry, which L7 allows; w below 0.8, or pool created before collection start) | L87: "Both arms are restricted to pools with **w >= 0.8** at t0"; "even a full drain of it cannot bring T to 0.20 x T(t0)"; "Reported separately, never pooled: **w >= 0.5** and **all pools**." L107: "Pools created before S (`prevalent`): tracked and reported only as a sensitivity, with selection under the same rules" | Outside main group | (a) w below 0.8: At entry this pool held under 80% of its token's liquidity, so it is outside the main study group, and a full drain of this pool alone cannot show as Token liquidity collapsed. (b) Created before collection start: This pool was created before we began collecting, so it is tracked as a side check and is outside the main study group. |
| Not in study | L45: "A T(t0) that is missing or 0 makes the pool ineligible, and the exclusions are counted." L85: "age at t0 at most 48 h and the pool **created after S** (primary cohort; section 5 covers pools created earlier); `L(t0) > 0`; `T(t0)` valid (section 2) and the composition fields non-missing; not a major pair; not a non-graduated bonding-curve pool". L32: burn-in pools "are *prevalent* and excluded." | Not in study | This pool is not part of the study because [token liquidity at entry was missing or 0 / pool or token composition at entry was missing / liquidity at entry was 0 / it was more than 48 hours old at entry / it entered the list outside the study window: before discovery started or after 11 Dec 23:59 UTC (provisional, v0.5 draft Entry 5) / it was already in the top 40 during the first 24 hours of collection (L32) / it is a major pair / it is on an unfinished bonding curve]. |

Pools created before collection start that pass every other L85 rule and have t0 inside the study window take the "Outside main group" badge with sentence (b), not "Not in study".

**Precedence (display rule only; first match wins):**
1. Blackout active (v0.5 not pushed): **Tracking, plus the Outside main group badge where it applies**, for every pool except those rule 2 marks Not in study. Rule 2 still applies during the blackout (decided 2 Dec 2026): it comes from t0 data, not outcomes, which L7 allows, so those pools show "Not in study" or "Not in study: outside the study window".
2. Fails an L85 rule other than "created after S", or t0 is outside the study window (before the start of discovery or after 2026-12-11 23:59 UTC; provisional, v0.5 draft Entry 5), or the pool was in the top 40 during burn-in (L32, even if it entered the list again later): **Not in study**, shown as "Not in study: outside the study window" for the window cases. A pool created before collection start that passes every other L85 rule and whose t0 is inside the study window is not excluded; it takes the badge below (L107).
3. Entered 9 to 11 Dec and the scoring run has not happened: **Result after 14 Dec**. Raw liquidity lines may still show.
4. A token collapse at any poll: **Token liquidity collapsed**, even before 72h. v0.4 stops tracking there ("Tracking stops at a token collapse or at +72h"), so Collapsed beats 72h not complete.
5. The 72h poll has run and its reading is missing, with no later valid reading (provisional, v0.5 draft): **Data gap**, including a pool that had a pool drop first ("A pool drop was seen at [time UTC], then no data."), as v0.4 L132 counts it Unknown. A missed poll followed by a valid later poll is not a Data gap; status uses all valid readings (`docs/METHODOLOGY_v0.5_DRAFT.md`, not committed). Before the 72h poll has run, a missed poll shows only as a gap in the raw liquidity line (rows 6 and 7 apply).
6. A pool drop at any poll, no collapse, nothing above: **Pool drop only**, "Still tracking" until the 72h poll. It can still become Token liquidity collapsed through the 72h poll.
7. The 72h poll has not yet run, and nothing above applies: **72h not complete**, with any missed poll shown as a gap in the liquidity line.
8. The 72h poll has run, its reading is valid, and nothing above applies: **No 80% drop seen**.

The badge **Outside main group** is added to whatever status shows, including Tracking during the blackout, but not to Not in study. Every status for discovery-cohort pools carries "interim" until the discovery analysis on 12 Dec (L158 to L159).

**Blackout (L7).** Until v0.5 is committed and pushed, every pool shows **Tracking, plus the Outside main group badge where it applies** (pools that are Not in study show that instead, as it comes from t0 data), plus raw liquidity lines, pool age, w and event counts. Per-pool Data gap is blocked (decided 2 Dec): a missed reading shows only as a gap in the raw liquidity line, which L7 allows. v0.4 gives no fixed lift date: it lifts when v0.5 is committed and pushed, with a target of **Sat 5 Dec 2026** (L7). Tie the switch to that pushed commit, never to a calendar date. After it lifts, only discovery-cohort pools show outcome statuses; confirmation-cohort pools stay on "Result after 14 Dec" until their single scoring run, 15 Dec 00:00 to 06:00 UTC (L7, L158 to L159; v0.5 draft).

**Pool-page elements blocked until v0.5:**
- The plain sentence for every status except Tracking. The design research example ("Liquidity fell 91% between entry and the 24h check") is superseded: it reads as a pool-only fall, and Token liquidity collapsed needs both L and T.
- "Pools like it": the "collapsed" count and the rate (the count of earlier trending pools may show). The cut-off of 10 pools is a proposal, not v0.4.
- Link-preview status: the title shows Tracking, plus the Outside main group badge where it applies only; pools that are Not in study show that instead. The description may carry the two raw liquidity values as "from $X at entry to $Y now", with no percentage, arrow or colour.

**Open items for the owner (v0.4 is silent; nothing changed):**
1. **Resolved 2 Dec 2026:** a missed poll followed by a valid later poll is not Unknown; recorded as an amendment in the v0.5 draft changelog (not committed). Original note: v0.4 did not say whether the status recovers.
2. No 80% drop seen with a missing T reading: v0.4 L43 makes it Unknown even if L never fell. This table follows that strict reading.
3. **Resolved 2 Dec 2026:** per-pool Data gap is blocked during the blackout; the status shows Tracking, plus the Outside main group badge where it applies and a missed reading shows as a gap in the raw liquidity line. Pooled gap counts stay allowed.
4. **Resolved 2 Dec 2026:** label is "Result after 14 Dec"; L82 and L159 conflict and the v0.5 draft resolves it in favour of L82 (scoring run 15 Dec 00:00 to 06:00 UTC).
5. The raw entry and latest liquidity pair in the preview lets a reader work out the change. L7 allows raw lines, and PRODUCT withholds only the change figure. Confirm.
6. Option A label wording and the label test in the design research doc must be re-run with these labels.

## Decisions still open (ask the owner, do not assume)
1. Data store for raw and derived data (private; options: private repo, Supabase, other).
2. Host and front-end stack (static site built from derived JSON/Parquet).
3. Whether Helius or another RPC is used for the chain check, and where its key lives.
4. Domain or URL name.
