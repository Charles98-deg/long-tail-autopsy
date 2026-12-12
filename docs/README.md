# Docs: where to start

Start with [`../RULES.md`](../RULES.md): which rules are in force, for which coins.

The files that explain the project:

| File | What it is |
|---|---|
| [`METHODOLOGY.md`](METHODOLOGY.md) | The study rules, written and locked before any data came in (git tag `analysis-freeze`). |
| [`METHODOLOGY_AMENDMENT_2026-12-07.md`](METHODOLOGY_AMENDMENT_2026-12-07.md) | The dated rule change of 7 Dec. It wins where the two differ. |
| [`METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md`](METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md) | Rolling rules v1 (12 Dec): window 2 onward, per-coin results, daily scoreboard, three fixed checks. Window 1 untouched. |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the collector, database and website fit together. |
| [`STATUS.md`](STATUS.md) | What is live now, and how to switch the collector off. |

Also useful: [`CONTRACT.md`](CONTRACT.md) (what the website may read), [`DECISIONS.md`](DECISIONS.md) (decisions and reasons), and the root [`DESIGN.md`](../DESIGN.md) (the current look).

## How many coins the result needs

Window 1 (counted 15 Dec): a firm yes or no needs at least 100 trending coins with comparison coins (amendment item 5). With fewer, the result is published as an early read and makes no claim either way.

Rolling study (window 2 onward): 148 matched sets, from a power calculation, checked at 74, 111 and 148 (rolling rules items 10 to 12).

## Working notes

The other files in this folder are working notes from the build: briefs, plans, reviews, research and screenshots (`design/`, `screens/`). They are kept as a record and are not needed to understand or check the study. `docs/DESIGN.md` describes an earlier look and is superseded by the root `DESIGN.md`.

The unused Next.js design-system sketch that lived in `web/` was removed on 11 Dec 2026. The live site is the static site in `site/`.
