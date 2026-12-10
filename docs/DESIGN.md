# DESIGN: the evidence file

> **10 Dec 2026:** the visual direction below (Direction A, light "Manila folder") was replaced by the dark clarity redesign. See `docs/DECISIONS.md` item 24 and `docs/design/clarity-notes.md`.

Status: concept written 9 Dec 2026. Three directions follow in `docs/design/directions/`; the owner picks one, then the chosen tokens are applied to `site/`. Until then `site/` keeps the approved "ledger" look (previous version of this file: git history).

## The idea, in one sentence
**Trending Autopsy is an evidence file: a calm, forensic record where every pool is a numbered case, and the one red-pencil mark on each page is the seal on the verdict, which stays closed until the pre-registered scoring.**

Why this fits: the study asks one narrow question and refuses to give a verdict early. A case file is patient, factual and dated. Red is rare, so when it appears it means something. The red mark says "sealed"; it is never driven by data, so it cannot leak an early answer. (A first draft circled a reading below 80%. Dropped: that would be a per-pool outcome label, which amendment item 6 and line 18 forbid before scoring.)

## Must-haves (these do not change with the direction)
1. **Contrast:** WCAG AA. Text 4.5:1 or better, large text and UI marks 3:1 or better. Ratios are computed, not eyeballed.
2. **Taps:** every tap target at least 44 x 44 px.
3. **Attribution:** "Powered by CoinGecko" on every page, 10 px or larger (`scripts/smoke.sh` checks it).
4. **No fake or early results:** no outcome label, count or comparison before the 15 Dec scoring. Placeholders say "not yet due", never a made-up value. Controls shown as a count only.
5. **Statuses never by colour alone:** every status has a text label and a shape (filled, hollow, dashed, crossed).
6. **Type:** at most two font families, loaded fast (system fonts count as free; any web font is subset, `font-display: swap`, preloaded, under 60 KB total).

## The red-pencil rule
Exactly one red mark per screen, and it is always the seal: a red pencil underline or stamp reading "Overall result sealed until 15 Dec 2026, 01:15 UTC" (or, on a pool page, "No verdict on a single pool"). It is static text, not computed from any reading. Never used for decoration, errors, links or statuses. Red is not used for pool readings at all.

## Check-in dots
Each Board row shows six marks for the checks at entry, 1h, 6h, 24h, 48h, 72h. Filled = read, hollow = not yet due, crossed = missed (request failed). Dots show only that a reading exists, never what it says. A text summary ("3 of 5 read") sits beside them for screen readers and for anyone who cannot tell the shapes apart.

## The three directions
Each one is a token file (colour roles, type scale, one texture, one motion) in `docs/design/directions/`. Previews use the live public board.

## Fixed content (from the contract, not design)
Field names and meanings: `docs/CONTRACT.md`. Design never renames, reorders away or hides a contract field, and never adds a number the contract does not provide.
