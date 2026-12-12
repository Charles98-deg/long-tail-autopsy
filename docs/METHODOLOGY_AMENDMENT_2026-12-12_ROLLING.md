# METHODOLOGY amendment, 2026-12-12: rolling rules v1 (window 2 onward)

Written and committed 12 Dec 2026, before window 2 opens and before the window-1 scoring run. **No outcome of window 1 has been computed or viewed** (amendment of 7 Dec, item 6), and window 2 has no data yet. Owner approval: 12 Dec 2026 ("Build it, your picks"; "Send it to the build"). Tag: `rolling-rules-v1`. The SHA-256 of this file is published in a Solana memo by the owner before window 2 opens (item 14).

Line numbers (L) refer to `docs/METHODOLOGY.md` v0.4; "item" without a date refers to `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`. Plain-language review that led here: `docs/RULES_REVIEW_2026-12-12.md`.

## Window 1 is untouched

1. **Window 1 keeps every rule it had**: entries S to 11 Dec 23:59:59 UTC (item 2), one scoring run on 15 Dec between 01:15 and 06:00 UTC (item 4), the 100-set claim rule (item 5) and the seal until that run (item 6). Nothing below changes its outcome, threshold, cohort, timing or claim.
2. **The window-1 scoring script reads window-1 events only** (`scripts/score.py`: `t0 <= 2026-12-11 23:59:59 UTC` on its database reads). This implements item 2 so that window-2 rows written after 15 Dec 01:15 UTC can never enter the window-1 count or its snapshot hash. Committed before 12 Dec 23:59 UTC as item 4 requires. The scored figures were already limited to window 1 by `analysis/scoring.py` (`in_window`).
3. **Window 1 coin results are published after its count** (item 7), once its result row is public.

## Windows and their rules

4. **Window 2 entry:** from the first scheduled run that starts at or after **15 Dec 2026 01:15:00 UTC** to **27 Dec 2026 23:59:59 UTC**. Coins first seen from 12 Dec 00:00 UTC up to that run are in no window and are never counted. A pool already seen before window 2 opens does not enter again. Runs continue until **31 Dec 2026 01:10 UTC**, before the hackathon key ends, so every window-2 check can be taken or retried.
5. **Same study rules as window 1** for window 2: every rule of L and items 1 to 32 that defines events, eligibility, groups, w, lookalikes (selection, exclusions, draw, censoring), checks, retries, the call guard, outcomes, Unknown, weights, comparable sets and resampling (5,000 resamples, seed 20261215). Only the rules on sealing (item 6), the single count (item 4) and the claim (item 5) are replaced, by items 7 to 13 below. Window 1 is frozen from 15 Dec 01:00 UTC: later listings never censor a window-1 lookalike.
6. **Rolling study 1** is window 2 plus any later window run with this file unchanged. It is one study with one checking plan (items 10 to 12). Any change to a rule starts a new study with a new dated file, committed and tagged before its window opens; a change never takes effect inside a window. Windows 1 and 2 are **never pooled**: window 1 is reported only on its own.

## What is published, and when

7. **Coin results.** A trending coin's result is published once none of its own or its lookalikes' checks is still waiting (after its 72-hour check and its 60-minute retry; in practice within about two hours of t0 + 72 h, as the publishing job runs hourly). It shows the coin and each primary lookalike by address, their dollar liquidity L at each check, and one status each, computed by the frozen rules of `analysis/scoring.py`:
   - "Coin's money fell 80% or more": a counted token collapse (L40, Entry 3), with the check where it was first seen.
   - "Pool fell 80% or more, coin's money held": a counted pool drop classed as migration (item 28).
   - "Pool fell 80% or more, coin-wide unclear": a counted pool drop classed as unclassified or other (item 28).
   - "No 80% drop seen": no counted pool drop, and a valid 72 h reading.
   - "Stopped: it trended" (lookalikes only): censored under item 11.
   - "Not enough data": Unknown under item 24.
   Token totals T stay private (`docs/CONTRACT.md`). A coin result is a fact about one coin, never a verdict on it, and it is never revised.
8. **Before a coin's result is out**, its page shows its own dollar readings so far and the time left until its result. No outcome word is shown before item 7 applies.
9. **Daily scoreboard.** Once a day, starting at 01:15 UTC (the job may run up to 3 hours late), the frozen statistics are run over every rolling-study primary set (main group, w >= 0.8, primary lookalikes) whose coin result is published. A new public row is written each day; rows are never edited. It shows: the weighted 72-hour share of trending coins whose money fell 80% or more, the same for lookalikes, the gap, its 95% range, the number of comparable sets (item 23) and the Unknown shares (item 24), with the label of item 13. The daily 95% range is **descriptive only** and never supports a claim.

## When a firm answer is allowed (replaces item 5 for the rolling study)

10. **Coin count from a power calculation** (`analysis/sequential.py`). Smallest gap worth reporting: 15 percentage points (the effect used to calibrate the method, section 7). Two-sided alpha 0.05, power 0.80, 2 lookalikes per set (cautious: window 1 had 78 lookalikes for 27 sets), Cohen's h, the lookalikes' 72-hour share unknown so the worst of 0.2, 0.3, 0.4, 0.5 and 0.6 is used: **130 sets** for a single test (needed sets: 103, 122, 130, 127, 114). Inflated by 1.022 for the three checks of item 11 and by 1/0.9 for sets that turn out not comparable: **target 148 comparable sets**. A 10-point gap would need 291 sets for a single test and is out of reach in 2026. The formula is the one statsmodels' `NormalIndPower` uses; statsmodels itself could not be installed on the machine that wrote this (no access to the package index), so the standard-library version was checked by hand and is shipped with tests.
11. **Three fixed checks**, at **74, 111 and 148 comparable sets** (50%, 75% and 100% of the target). Each check uses exactly the first N comparable sets of the rolling study in t0 order (ties by event id), on the first daily run that has at least that many. Nothing is decided between checks.
12. **Error budget across the checks:** Lan-DeMets alpha spending with the O'Brien-Fleming-type function (gsDesign `sfLDOF`), two-sided alpha 0.05, symmetric. Boundaries, by numerical integration: **z = 2.963, 2.362 and 2.018**. At check k the bootstrap percentile range is taken at the matching level, **99.695%, 98.182% and 95.641%** (the level whose edges sit at plus or minus z standard errors, z as written) (5,000 resamples, seed 20261215, quantiles at (1 - level) / 2 and (1 + level) / 2). If that range lies wholly above 0, the answer is "trending coins lost their money more often"; wholly below 0, "less often". The first check that crosses ends the test and its answer stands. If no check crosses, the answer after the third is "no difference shown at this size". If the rolling study ends before a check is reached (no key after 31 Dec), that check is never made and the page says so. The 15% Unknown label (item 24) is shown beside any answer.
13. **Labels on the daily scoreboard:** under 30 comparable sets "Too early: shown, not a finding"; from 30 until a check crosses or the third check, "Early read: no claim either way", with the next check's set count; after a crossing, the answer of item 12 with its check and date.

## Proof

14. **Fingerprint on Solana.** The owner posts the SHA-256 of this file, as committed, in a Solana memo before window 2 opens (15 Dec 2026 01:15 UTC). The memo transaction's signature and block time are added to `docs/DECISIONS.md`. Until then the git tag is the only timestamp.
15. **Computed by tested code only.** Coin results and the scoreboard come from `analysis/rolling.py`, committed before window 2 opens, which reuses the frozen per-pool rules of `analysis/scoring.py` and the frozen statistics of `analysis/estimator.py`, and is tested on synthetic data only. It refuses to compute window-1 coin results before the window-1 result row is public.

## Planned after the submission (not rules yet; they come with their own dated file before use)

- A balance table: standardised differences between trending coins and their lookalikes before trending (age and liquidity at entry; 24h volume if it can be read back from the stored responses).
- A placebo test with fake trending moments on coins that never trended.
- One notebook that rebuilds every published number from stored rows. Today the collector stores the raw trending-list and pool responses privately, with their times; it does **not** store swap transactions, so a rebuild from swaps would need new collection.

## What this costs

- One more short window in late December, not a replication across market conditions; lookalikes are still matched on exchange, age and size only, and none of this is cause and effect.
- The target of 148 sets is unlikely to be reached in window 2 alone (about 8 to 11 matched coins a day so far); the 74-set check probably is, the 148-set check needs a later window and a key with the lookalike search.

Nothing here is financial advice. Powered by CoinGecko.
