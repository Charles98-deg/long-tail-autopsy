# Window 2: a second, separate study (DRAFT, not yet approved)

Status: **draft for the owner's approval.** It takes effect only once the owner approves it and it is committed, and in any case before window 2 opens on 16 Dec 2026, 00:00 UTC. If it is not approved by then, window 2 does not open and the collector code below must not be deployed.

## Why
The first study (window 1) takes in coins that trend from 8 Dec 19:30 UTC to 11 Dec 23:59:59 UTC. It will hold well under the 100 comparable sets that a firm yes or no needs (amendment item 5), so its 15 Dec result will be an early read. Window 2 repeats the same study on new coins, so the question can be asked again with more data.

## What stays exactly the same
Every rule of `docs/METHODOLOGY.md` (v0.4) and `docs/METHODOLOGY_AMENDMENT_2026-12-07.md`, and the scoring rules in `analysis/scoring.py`: the top-40 entry rule, the main and outside groups, up to three lookalikes, checks at 1, 6, 24, 48 and 72 hours, the 80% collapse rule, the 60-minute retry rule, the call guard, and the claim rule (a directional claim only with at least 100 comparable matched sets and a 95% interval that excludes zero).

## What is different
1. **Entry window:** 16 Dec 2026 00:00:00 UTC to 27 Dec 2026 23:59:59 UTC. Coins first seen between 12 Dec 00:00 and 15 Dec 23:59:59 UTC are in neither window and are never counted. A coin already seen before window 2 opens does not enter again.
2. **Runs** continue until 31 Dec 2026 01:10 UTC, so every window-2 check (the last falls due by 30 Dec 23:59:59) can be taken or retried, and the watcher stops before the CoinGecko hackathon key ends on 31 Dec.
3. **Window 1 is frozen.** From 15 Dec 01:00 UTC, the time its runs were due to stop, nothing the collector does changes a window-1 row. Lookalike censoring ignores listings after that time for window-1 events (`supabase/functions/collector/core/select.ts`).
4. **Counted on its own.** Window 2 is counted once, after 31 Dec 01:10 UTC, with the same written rules, using window-2 events only. It is never pooled with window 1. The counting code for window 2 is committed before any window-2 outcome is looked at, and the 15 Dec count of window 1 is not touched.

## What this costs
Window 2 is one more short window, not a replication across market conditions: late December may trade differently. Lookalikes are still matched on exchange, age and size only. These limits are stated with the result.

Approved by: ______ (owner) on ______
