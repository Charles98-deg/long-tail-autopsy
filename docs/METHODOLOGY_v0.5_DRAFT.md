# METHODOLOGY v0.5: draft changelog entries (NOT COMMITTED, not part of the pre-registration)

Draft started 2026-12-02 UTC. These entries are proposed for `docs/METHODOLOGY.md` § Changelog when v0.5 is committed. Until then v0.4 stands. Each entry must precede the data it affects and goes through Gemini review before the v0.5 commit (CLAUDE.md).

## Entry 1: a missed poll is not Unknown if a later poll succeeds

| Date | Version | Change | Reason |
|---|---|---|---|
| 2026-12-02 (draft) | v0.5 | **Unknown handling and censoring only.** A missed poll followed by a valid later poll is not Unknown; status uses all valid readings; a pool is censored at its last valid reading only when no later poll succeeds. A valid reading is a poll where both L and T are valid (L45; the per-poll `l_status` and `t_status` of L67 record which one failed). A pool drop (L39) needs only a valid L at that poll, whatever T is. The "Outside main group" badge is not read from later polls: it is fixed at t0, from w at entry (needs T(t0), L85) or from the pool being created before S (L107). A pool is censored at the last poll where both were valid. No threshold, cohort or outcome definition changes, but primary event counts and times can change for pools that v0.4 would have called Unknown. | Under v0.4 one missed reading marks a pool Unknown although later readings show its path. Owner decision, 2 Dec 2026, while the outcome blackout is in force and before any outcome has been viewed. |

### v0.4 lines this touches (quoted from `docs/METHODOLOGY.md`, 2 Dec 2026)

- **L43, section 2, "Unknown":** "A pool the API stops returning before its last poll, or a token whose T is not returned at a poll. Section 7." Touched: "a token whose T is not returned at a poll" and "stops returning before its last poll" become Unknown only if no later poll succeeds.
- **L45, section 2, "Valid T":** "T is valid at a poll only if the token is returned and T > 0. **T = 0 while the pool still holds liquidity (L > 0.20 x L(t0)) is treated as missing**, not as collapse." Not changed. A zero-invalid reading is still a missed reading, and the new rule applies to it.
- **L67, section 3:** "A token missing from a response is stored as missing, never as zero, and **missing data is never counted as collapse: it is Unknown** (section 7, item 4)." Touched: the words "it is Unknown" now hold only when no later poll succeeds. Storage is unchanged: `l_status` and `t_status` still record every miss.
- **L129, section 7, item 1:** "Kaplan-Meier on the 5-point poll grid; pools lost before the last poll are censored at their last successful poll." Touched: "lost" now means no later poll succeeds. Censoring at the last successful poll is unchanged.
- **L132, section 7, item 4:** "**Unknown pools.** Primary: censor at last observation. Bound: count as collapsed at the next scheduled poll. Report both. If more than 15% of tracked pools are Unknown, the headline is labelled data-quality limited." Touched: the population of Unknown pools shrinks to pools with no later successful poll, so the 15% test and the bound apply to that set. Missed polls that later resolve are still reported as data-quality counts pooled over arms (a new v0.5 reporting rule; L132 does not say this).

Not touched: the definitions in L39 to L42 (pool drop, token collapse, migration, tracking after a pool drop; L39 simply counts any poll with a valid L), L44 (w), L82 to L87 (cohorts, eligibility, primary cohort), L36 (poll grid). Entry 3 amends L40 and L45 separately.

### Consequence to state, not hide

If both L and T fall to 20% or less during a missed poll and a later poll is valid, the event is registered at the first valid poll that meets the token-collapse rule (L40: "The first such poll is the event time"), so the recorded time can be later than the true one by more than one grid step. L129 allows only the coarsening of one poll interval, so this widening is a consequence of this amendment, not of v0.4. If both recover above the threshold before the next valid poll, the grid never sees the collapse; that limit exists in v0.4 and is not new.

## Entry 2: L82 and L159 conflict on the confirmation scoring run

| Date | Version | Change | Reason |
|---|---|---|---|
| 2026-12-02 (draft) | v0.5 | **Confirmation scoring time only.** L82 and L159 conflict. Resolved in favour of L82: the last confirmation outcomes complete 2026-12-14 23:59 UTC; the single scoring run happens 2026-12-15 between 00:00 and 06:00 UTC. If it fails, the submission states the confirmation result as pending. The scoring script is dry-run on discovery data by 2026-12-12. | A pool entering at 2026-12-11 23:59 has no 72h outcome before 2026-12-14 23:59, so a run "on 2026-12-14" (L159) cannot score it. Owner decision, 2 Dec 2026. |

### v0.4 lines this touches (quoted from `docs/METHODOLOGY.md`, 2 Dec 2026)

- **L82, section 4:** "Confirmation: incident events from 2026-12-09 00:00 to 2026-12-11 23:59, analysed **once** after 72-hour outcomes complete (2026-12-14 23:59)." Touched: adds the run window, 2026-12-15 00:00 to 06:00 UTC.
- **L159, section 9:** "Discovery analysis run once on 2026-12-12; confirmation run once on 2026-12-14." Touched: the confirmation date becomes 2026-12-15 (00:00 to 06:00 UTC). The discovery run on 2026-12-12 is unchanged, and the scoring script is dry-run on discovery data by then.

Not touched: cohort dates, the sealing rule in L7, the confirmation-cohort definition.

## Entry 3: T = 0 with a collapsed pool counts as token collapse

| Date | Version | Change | Reason |
|---|---|---|---|
| 2026-12-02 (draft) | v0.5 | **Primary outcome edge case.** T = 0 with L <= 0.20 x L(t0) counts as token collapse; the analysis reports how many collapses had T = 0 and re-runs the primary result treating T = 0 as missing, as v0.4 L45 does. | v0.4 L45 calls any T = 0 invalid, but T = 0 with the pool at or below 20% of its entry level also satisfies L40's `T <= 0.20 x T(t0)`, so v0.4 is ambiguous there, and treating it as missing could hide real collapses. Owner decision, 2 Dec 2026. |

### v0.4 lines this touches (quoted from `docs/METHODOLOGY.md`, 2 Dec 2026)

- **L40, section 2, "Token collapse (primary)":** "At a poll up to +72h, **both** `L <= 0.20 x L(t0)` **and** `T <= 0.20 x T(t0)`, evaluated on the same poll. The first such poll is the event time." Touched: a reading T = 0 now satisfies the T condition when L <= 0.20 x L(t0).
- **L45, section 2, "Valid T":** "T is valid at a poll only if the token is returned and T > 0. **T = 0 while the pool still holds liquidity (L > 0.20 x L(t0)) is treated as missing**, not as collapse." Touched: the first sentence gains one exception (T = 0 with L <= 0.20 x L(t0)). The second sentence stands: T = 0 with L > 0.20 x L(t0) is still missing.
- **L147, section 8, sensitivity:** "Treat `zero_invalid` T readings as collapse instead of missing (shows how much the section 2 rule matters)." Touched: the amended rule makes collapse the primary treatment for T = 0 with L <= 0.20 x L(t0). The re-run in Entry 3 treats T = 0 as missing, as v0.4 L45 does; that re-run is the sensitivity, and the L147 sensitivity as written is reversed in direction.

Not touched: the pool-drop and migration definitions (L39, L41), thresholds, cohorts.

## Entry 4: attribution wording

| Date | Version | Change | Reason |
|---|---|---|---|
| 2026-12-02 (draft) | v0.5 | **Attribution.** Attribution follows Coingecko API Terms clause 4.4: "Powered by Coingecko". Supersedes L11 wording. | Owner decision, 2 Dec 2026. Clause 4.4 ("Powered by Coingecko", prominent, font size 10 or larger) verified by the owner on 2 Dec 2026 against coingecko.com/en/api_terms, version of 5 Sept 2025. |

### v0.4 lines this touches (quoted from `docs/METHODOLOGY.md`, 2 Dec 2026)

- **L11:** "Data by Coingecko API." Touched: replaced by "Powered by Coingecko".

Not touched: any definition, threshold or cohort.

## Entry 5: the study window

| Date | Version | Change | Reason |
|---|---|---|---|
| 2026-12-02 (draft) | v0.5 | **Study window.** Only events with t0 between the start of discovery and 2026-12-11 23:59 UTC are in the study. Events entering earlier, during burn-in (L32), or later are shown in the ledger as 'Not in study: outside the study window' and are not scored. | v0.4 L81 and L82 define only the discovery and confirmation windows, so events before discovery starts or after 2026-12-11 23:59 UTC belong to neither cohort. Owner decision, 2 Dec 2026. |

### v0.4 lines this touches (quoted from `docs/METHODOLOGY.md`, 2 Dec 2026)

- **L81, section 4:** "Discovery: incident events from 2026-12-03 12:00 to 2026-12-08 23:59." Touched: 2026-12-03 12:00 is "the start of discovery"; it shifts with S under L83.
- **L82, section 4:** "Confirmation: incident events from 2026-12-09 00:00 to 2026-12-11 23:59, analysed **once** after 72-hour outcomes complete (2026-12-14 23:59)." Touched: 2026-12-11 23:59 UTC becomes the end of the study window.
- **L32, section 2, "Burn-in":** "First 24 hours of collection. Pools already in the top 40 during burn-in are *prevalent* and excluded." Touched: burn-in events are now displayed as "Not in study: outside the study window".

Not touched: eligibility (L85), cohort definitions and dates, the analysis rules, and the pool-level reading of L32 (a pool that was in the top 40 during burn-in stays excluded even if it enters the list again inside the window).
