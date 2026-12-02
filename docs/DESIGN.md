# DESIGN: live board v0

Status: APPROVED by owner 2 Dec 2026 ("the ledger"). Contrast ratios below were computed, not eyeballed.

**Sources.** The design-research doc holds specs and budgets but no measured competitor screens. One fresh look, 2 Dec 21:22 UTC, headless Chrome at 375x812, GeckoTerminal Solana pools: dark purple UI, an intro paragraph and category tiles fill the first screen, an "app install" sheet covers the table, and no trending row is visible. UNVERIFIED beyond that one screenshot.

## Direction: the ledger
A dated printed statement, not a dashboard. Warm paper background, near-black ink, hairline rules, figures in tabular type with dotted leaders. It fits because the reader cites numbers, the screen is dense with plain data, and a light page stays readable on a cheap LCD in daylight. It also looks nothing like the dark purple tools traders already use.

## Colour (HEX, role, contrast)
| Token | HEX | Role | Contrast |
|---|---|---|---|
| paper | #F7F4EC | page | |
| ink | #16130F | text, numbers | 16.9 on paper |
| muted | #5B554B | labels, meta, footer | 6.7 |
| rule | #8C8576 | hairlines, marks | 3.3 (non-text) |
| accent | #0B6B66 | links, focus ring (ours, used nowhere else) | 5.8 |
| tracking | #3B4656 | status "Tracking" (text label, outlined box) | 8.7 |
| stale | #FBE9B0 | stale banner background, ink text on it | 15.3 |
"Not in study" (shown in v0, from t0 data only): dashed outline, ink text, plus a "Reason:" line; never colour alone.
Later statuses (not shown in v0, each text-labelled, never colour alone): collapsed #A12618 (6.8), pool drop #8A5A00 (5.4), data gap #5B554B.

## Type, space, shape
- System UI for words; `ui-monospace` with `font-variant-numeric: tabular-nums` for every number. No web font (budget).
- Scale px: 12 meta and footer, 14 secondary, 16 body and numbers, 20 pool name, 24 page title. Line height 1.4. Nothing under 12.
- Space (4px base): 4, 8, 12, 16, 24, 32. Tap targets at least 44x44.
- Radius 2px. No shadow at all; depth comes from rules.

## Signature element
The ledger stamp and the dotted-leader row. A monospace stamp at the top reads "SNAPSHOT 3 DEC 2026 12:00 UTC, 5 min ago", and each figure sits on a dotted leader: `Liquidity ········ $2.47M`. The rank is a number in the left margin like a line number.

## Motion
None by default. Hover, focus and active change colour only, over at most 120 ms, and `prefers-reduced-motion: reduce` removes even that. Loading is static text, no spinner.

## Rules from the build
Names clamp to two lines with the full name in `title`. A missing value shows a dash plus its reason. Every figure carries its unit. No row is hidden because it looks odd. Footer: "Powered by Coingecko" at 12px, method link, and one line saying this is a snapshot and not yet study data.

## Anti-patterns (not allowed)
Gradients, hero sections, glassmorphism, decorative animation, card shadows, dark-purple crypto styling, icon-only controls, colour as the only status signal, a generic dashboard template with KPI tiles, "safe/scam/rug/dead" words, any advice wording.
