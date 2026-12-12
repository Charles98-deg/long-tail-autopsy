# Which rules are in force (12 Dec 2026)

Read these, in this order. Everything else in `docs/` is working notes and history.

| Part | Rules | Counted |
|---|---|---|
| **Window 1** (coins that trended 8 Dec 19:30 to 11 Dec 23:59 UTC) | `docs/METHODOLOGY.md` v0.4, changed by `docs/METHODOLOGY_AMENDMENT_2026-12-07.md` (it wins where they differ). Frozen with tag `analysis-freeze`. | Once, on 15 Dec 2026 between 01:15 and 06:00 UTC. Fewer than 100 matched sets means an early read with no claim either way. Reported on its own, never pooled. |
| **Rolling study 1** (window 2: 15 Dec 01:15 to 27 Dec 23:59 UTC, and later windows under the same file) | The same study rules, plus `docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md` (tag `rolling-rules-v1`), which replaces only the seal, the single count and the claim rule. | Each coin's result is published when its 72 hours end. A scoreboard is written once a day. A firm answer is allowed only at three fixed checks (74, 111 and 148 matched sets), with an error budget spread across them. |

What is published, in one line each:
- **Per coin:** its own dollar readings as they come in; its result and its lookalikes' results once its 72 hours end (window 1: after its count).
- **Overall:** window 1's one result row (15 Dec); the rolling study's daily scoreboard.

Out of date, kept as history: `docs/PLAN.md`, `docs/PRD.md`, `docs/PRODUCT.md` (cohort and status sections), `docs/METHODOLOGY_v0.5_DRAFT.md` (only Entries 1, 3 and 4 were adopted, by item 28), `docs/DESIGN.md`, and the layout section of `CLAUDE.md`.

Why the rules changed: `docs/RULES_REVIEW_2026-12-12.md`.
