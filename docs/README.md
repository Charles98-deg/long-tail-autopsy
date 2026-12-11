# Docs: where to start

The four files that explain the project:

| File | What it is |
|---|---|
| [`METHODOLOGY.md`](METHODOLOGY.md) | The study rules, written and locked before any data came in (git tag `analysis-freeze`). |
| [`METHODOLOGY_AMENDMENT_2026-12-07.md`](METHODOLOGY_AMENDMENT_2026-12-07.md) | The dated rule change of 7 Dec. It wins where the two differ. |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the collector, database and website fit together. |
| [`STATUS.md`](STATUS.md) | What is live now, and how to switch the collector off. |

Also useful: [`CONTRACT.md`](CONTRACT.md) (what the website may read), [`DECISIONS.md`](DECISIONS.md) (decisions and reasons), and the root [`DESIGN.md`](../DESIGN.md) (the current look).

## How many coins the result needs

A firm yes or no on 15 Dec needs at least 100 trending coins with comparison coins (amendment item 5). With fewer, the result is published as an early read and makes no claim either way.

## Working notes

The other files in this folder are working notes from the build: briefs, plans, reviews, research and screenshots (`design/`, `screens/`). They are kept as a record and are not needed to understand or check the study. `docs/DESIGN.md` describes an earlier look and is superseded by the root `DESIGN.md`.

The unused Next.js design-system sketch that lived in `web/` was removed on 11 Dec 2026. The live site is the static site in `site/`.
